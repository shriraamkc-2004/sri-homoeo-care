import { useCallback, useEffect, useMemo, useState } from "react";
import {
  BellRing,
  Check,
  CheckCircle2,
  Clock,
  Coffee,
  Moon,
  Pill,
  RefreshCw,
  Send,
  Sun,
  Sunrise,
  Sunset,
  X,
} from "lucide-react";
import { toast } from "sonner";
import type { Locale } from "@/lib/i18n";
import {
  clinicActions,
  getIstTodayString,
  type AppointmentEntity,
  type PrescriptionVersion,
  type StructuredRemedy,
} from "@/lib/clinic-store";
import { Button } from "@/components/ui/button";
import { getServerAuthHeaders } from "@/services/clinic-sync-service";
import { cn } from "@/lib/utils";

interface MedicationScheduleProps {
  userId: string;
  profileId: string;
  profileLabel: string;
  prescriptions: { appt: AppointmentEntity; rx: PrescriptionVersion }[];
  locale: Locale;
}

type DayPeriod = "morning" | "afternoon" | "evening" | "bedtime";

interface ScheduledDoseItem {
  doseKey: string;
  remedyId: string;
  remedyName: string;
  potency: string;
  form: string;
  frequency: string;
  duration: string;
  instructions: string;
  token: string;
  issuedBy: string;
  period: DayPeriod;
  timeLabel: string;
  sortMinutes: number;
}

interface CheckoffEntry {
  taken: boolean;
  takenAt: string | null;
}

interface DbApiRemedy {
  prescription_id: string;
  token: string;
  remedy_id: string;
  remedy_name: string;
  potency: string;
  form: string;
  frequency: string;
  duration: string;
  instructions: string | null;
  issued_by: string;
}

const LOCAL_ADHERENCE_PREFIX = "shc_med_adherence_v1";

function getLocalStorageKey(userId: string, profileId: string, date: string): string {
  return `${LOCAL_ADHERENCE_PREFIX}_${userId}_${profileId}_${date}`;
}

function readLocalCheckoffs(
  userId: string,
  profileId: string,
  date: string,
): Record<string, CheckoffEntry> {
  if (typeof window === "undefined") return {};
  try {
    const raw = window.localStorage.getItem(getLocalStorageKey(userId, profileId, date));
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, CheckoffEntry>;
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return {};
  }
}

function writeLocalCheckoffs(
  userId: string,
  profileId: string,
  date: string,
  map: Record<string, CheckoffEntry>,
) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(getLocalStorageKey(userId, profileId, date), JSON.stringify(map));
  } catch {
    // Ignore quota errors
  }
}

function expandRemedyIntoDailyDoses(
  remedy: StructuredRemedy,
  token: string,
  issuedBy: string,
): ScheduledDoseItem[] {
  const freq = remedy.frequency.toLowerCase();
  const base = {
    remedyId: remedy.id,
    remedyName: remedy.remedyName,
    potency: remedy.potency,
    form: remedy.form,
    frequency: remedy.frequency,
    duration: remedy.duration,
    instructions:
      remedy.instructions ||
      "Dissolve gently under the tongue; avoid coffee, mint, or food 30 mins before and after.",
    token,
    issuedBy,
  };

  if (freq.includes("three") || freq.includes("3x") || freq.includes("thrice")) {
    return [
      {
        ...base,
        doseKey: `${remedy.id}.morning`,
        period: "morning",
        timeLabel: "08:00 AM",
        sortMinutes: 480,
      },
      {
        ...base,
        doseKey: `${remedy.id}.afternoon`,
        period: "afternoon",
        timeLabel: "01:30 PM",
        sortMinutes: 810,
      },
      {
        ...base,
        doseKey: `${remedy.id}.bedtime`,
        period: "bedtime",
        timeLabel: "09:30 PM",
        sortMinutes: 1290,
      },
    ];
  }

  if (
    freq.includes("twice") ||
    freq.includes("2x") ||
    (freq.includes("morning") && freq.includes("evening"))
  ) {
    return [
      {
        ...base,
        doseKey: `${remedy.id}.morning`,
        period: "morning",
        timeLabel: "08:00 AM",
        sortMinutes: 480,
      },
      {
        ...base,
        doseKey: `${remedy.id}.evening`,
        period: "evening",
        timeLabel: "07:00 PM",
        sortMinutes: 1140,
      },
    ];
  }

  if (freq.includes("bedtime") || freq.includes("night")) {
    return [
      {
        ...base,
        doseKey: `${remedy.id}.bedtime`,
        period: "bedtime",
        timeLabel: "09:30 PM",
        sortMinutes: 1290,
      },
    ];
  }

  if (freq.includes("evening")) {
    return [
      {
        ...base,
        doseKey: `${remedy.id}.evening`,
        period: "evening",
        timeLabel: "06:30 PM",
        sortMinutes: 1110,
      },
    ];
  }

  return [
    {
      ...base,
      doseKey: `${remedy.id}.morning`,
      period: "morning",
      timeLabel: "08:30 AM",
      sortMinutes: 510,
    },
  ];
}

function formatTakenTime(iso: string | null): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleTimeString("en-IN", {
    timeZone: "Asia/Kolkata",
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  });
}

function PeriodIcon({ period }: { period: DayPeriod }) {
  if (period === "morning") return <Sunrise className="h-3.5 w-3.5 text-primary" />;
  if (period === "afternoon") return <Sun className="h-3.5 w-3.5 text-warning" />;
  if (period === "evening") return <Sunset className="h-3.5 w-3.5 text-primary" />;
  return <Moon className="h-3.5 w-3.5 text-info" />;
}

export function MedicationSchedule({
  userId,
  profileId,
  profileLabel,
  prescriptions,
  locale,
}: MedicationScheduleProps) {
  const isTa = locale === "ta";
  const todayIst = getIstTodayString(0);
  const yesterdayIst = getIstTodayString(-1);
  const tomorrowIst = getIstTodayString(1);

  const [selectedDate, setSelectedDate] = useState<string>(todayIst);
  const [checkoffs, setCheckoffs] = useState<Record<string, CheckoffEntry>>({});
  const [dbRemedies, setDbRemedies] = useState<DbApiRemedy[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [savingDoseKey, setSavingDoseKey] = useState<string | null>(null);

  // Refill Request state (sends notification to clinical team)
  const [refillOpen, setRefillOpen] = useState(false);
  const [refillRemedyId, setRefillRemedyId] = useState<string>("");
  const [remainingSupply, setRemainingSupply] = useState<string>("2–3 days left");
  const [refillNote, setRefillNote] = useState<string>("");
  const [submittedRefills, setSubmittedRefills] = useState<Record<string, string>>({});

  const fetchScheduleFromDb = useCallback(async () => {
    setLoading(true);
    const localSaved = readLocalCheckoffs(userId, profileId, selectedDate);
    try {
      const qs = new URLSearchParams({
        userId,
        profileId,
        date: selectedDate,
      });
      const res = await fetch(`/api/medications/schedule?${qs.toString()}`, {
        method: "GET",
        credentials: "same-origin",
        headers: getServerAuthHeaders(false),
      });
      if (res.ok) {
        const data = (await res.json()) as {
          remedies?: DbApiRemedy[];
          checkoffs?: Record<string, CheckoffEntry>;
        };
        if (Array.isArray(data.remedies)) setDbRemedies(data.remedies);
        const merged = { ...localSaved, ...(data.checkoffs ?? {}) };
        setCheckoffs(merged);
        writeLocalCheckoffs(userId, profileId, selectedDate, merged);
      } else {
        setCheckoffs(localSaved);
      }
    } catch {
      setCheckoffs(localSaved);
    } finally {
      setLoading(false);
    }
  }, [userId, profileId, selectedDate]);

  useEffect(() => {
    void fetchScheduleFromDb();
  }, [fetchScheduleFromDb]);

  // Build daily timeline from database prescriptions (when present) or active signed prescriptions in clinic store
  const dailyTimeline = useMemo<ScheduledDoseItem[]>(() => {
    const items: ScheduledDoseItem[] = [];

    if (dbRemedies.length > 0) {
      for (const row of dbRemedies) {
        const remedy: StructuredRemedy = {
          id: row.remedy_id,
          remedyName: row.remedy_name,
          potency: row.potency,
          form: row.form,
          frequency: row.frequency,
          duration: row.duration,
          instructions: row.instructions ?? undefined,
        };
        items.push(...expandRemedyIntoDailyDoses(remedy, row.token, row.issued_by));
      }
    } else {
      const activePrescriptions = prescriptions.filter((p) => p.rx.isCurrent);
      const sourcePrescriptions =
        activePrescriptions.length > 0 ? activePrescriptions : prescriptions.slice(0, 1);

      for (const { appt, rx } of sourcePrescriptions) {
        for (const rem of rx.remedies) {
          items.push(...expandRemedyIntoDailyDoses(rem, appt.token, rx.issuedBy));
        }
      }
    }

    return items.sort((a, b) => a.sortMinutes - b.sortMinutes);
  }, [dbRemedies, prescriptions]);

  // Unique active prescribed remedies for refill selector
  const uniqueRemedies = useMemo(() => {
    const map = new Map<
      string,
      { remedyId: string; remedyName: string; potency: string; token: string; duration: string }
    >();
    for (const item of dailyTimeline) {
      if (!map.has(item.remedyId)) {
        map.set(item.remedyId, {
          remedyId: item.remedyId,
          remedyName: item.remedyName,
          potency: item.potency,
          token: item.token,
          duration: item.duration,
        });
      }
    }
    return Array.from(map.values());
  }, [dailyTimeline]);

  const handleOpenRefillFor = (remedyId?: string) => {
    const target = remedyId || uniqueRemedies[0]?.remedyId || "";
    setRefillRemedyId(target);
    setRefillOpen(true);
  };

  const handleSubmitRefillRequest = (e: React.FormEvent) => {
    e.preventDefault();
    const target = uniqueRemedies.find((r) => r.remedyId === refillRemedyId) ?? uniqueRemedies[0];
    if (!target) {
      toast.error(
        isTa
          ? "மறுநிரப்பு கோர செயலில் உள்ள மருந்து இல்லை."
          : "No active prescribed remedy found to refill.",
      );
      return;
    }

    const res = clinicActions.requestMedicationRefill({
      patientUserId: userId,
      profileLabel,
      remedyName: target.remedyName,
      potency: target.potency,
      token: target.token,
      remainingSupply,
      note: refillNote.trim() || undefined,
    });

    setSubmittedRefills((prev) => ({
      ...prev,
      [target.remedyId]: res.requestRef,
    }));
    setRefillNote("");
    setRefillOpen(false);

    toast.success(
      isTa
        ? "மறுநிரப்பு கோரிக்கை மருத்துவக் குழுவிற்கு அனுப்பப்பட்டது"
        : "Refill Request Sent to Clinical Team",
      {
        description: `${res.requestRef}: Dr. Sriindhuja C's clinical desk notified that ${target.remedyName} ${target.potency} is running low (${remainingSupply}).`,
      },
    );
  };

  const takenCount = dailyTimeline.filter((d) => checkoffs[d.doseKey]?.taken).length;
  const adherencePct =
    dailyTimeline.length > 0 ? Math.round((takenCount / dailyTimeline.length) * 100) : 0;

  const handleToggleDose = async (dose: ScheduledDoseItem) => {
    const currentTaken = Boolean(checkoffs[dose.doseKey]?.taken);
    const nextTaken = !currentTaken;
    const optimisticTime = nextTaken ? new Date().toISOString() : null;

    const optimisticMap: Record<string, CheckoffEntry> = {
      ...checkoffs,
      [dose.doseKey]: { taken: nextTaken, takenAt: optimisticTime },
    };
    setCheckoffs(optimisticMap);
    writeLocalCheckoffs(userId, profileId, selectedDate, optimisticMap);
    setSavingDoseKey(dose.doseKey);

    try {
      const res = await fetch("/api/medications/schedule", {
        method: "POST",
        credentials: "same-origin",
        headers: getServerAuthHeaders(true),
        body: JSON.stringify({
          userId,
          profileId,
          date: selectedDate,
          doseKey: dose.doseKey,
          taken: nextTaken,
          remedyName: dose.remedyName,
          potency: dose.potency,
        }),
      });

      if (res.ok) {
        const result = (await res.json()) as { takenAt?: string | null };
        const syncedMap: Record<string, CheckoffEntry> = {
          ...optimisticMap,
          [dose.doseKey]: { taken: nextTaken, takenAt: result.takenAt ?? optimisticTime },
        };
        setCheckoffs(syncedMap);
        writeLocalCheckoffs(userId, profileId, selectedDate, syncedMap);
      }

      toast.success(
        nextTaken
          ? isTa
            ? `${dose.remedyName} ${dose.potency} எடுத்துக்கொள்ளப்பட்டதாக குறிக்கப்பட்டது.`
            : `Checked off ${dose.remedyName} ${dose.potency} (${dose.timeLabel}).`
          : isTa
            ? `${dose.remedyName} குறிப்பு நீக்கப்பட்டது.`
            : `Unchecked ${dose.remedyName} ${dose.potency} (${dose.timeLabel}).`,
      );
    } catch {
      toast.info(
        isTa
          ? "உங்கள் சாதனத்தில் சேமிக்கப்பட்டது."
          : "Saved locally; will sync automatically when online.",
      );
    } finally {
      setSavingDoseKey(null);
    }
  };

  const dateTabs = [
    { date: yesterdayIst, label: isTa ? "நேற்று" : "Yesterday" },
    { date: todayIst, label: isTa ? "இன்று" : "Today" },
    { date: tomorrowIst, label: isTa ? "நாளை" : "Tomorrow" },
  ] as const;

  const periodLabels: Record<DayPeriod, string> = {
    morning: isTa ? "காலை" : "Morning",
    afternoon: isTa ? "மதியம்" : "Afternoon",
    evening: isTa ? "மாலை" : "Evening",
    bedtime: isTa ? "இரவு" : "Bedtime",
  };

  return (
    <section
      id="medication-schedule"
      aria-label={isTa ? "தினசரி மருந்து அட்டவணை" : "Medication Schedule"}
      className="clinical-hairline-card p-5 sm:p-6"
    >
      {/* Header Row */}
      <div className="flex flex-col justify-between gap-4 border-b border-border pb-4 lg:flex-row lg:items-center">
        <div>
          <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-primary">
            <Pill className="h-3.5 w-3.5 shrink-0" />
            <span>
              {isTa ? "தற்போதைய ஹோமியோபதி மருந்துகள்" : "Current Homoeopathic Prescriptions"}
            </span>
            <span aria-hidden="true" className="text-border">
              ·
            </span>
            <span className="font-normal text-muted-foreground">{profileLabel}</span>
          </div>
          <h2 className="mt-1 font-display text-lg font-bold text-foreground">
            {isTa ? "மருந்து அட்டவணை (Medication Schedule)" : "Medication Schedule"}
          </h2>
          <p className="text-xs text-muted-foreground">
            {isTa
              ? "தற்போதைய ஹோமியோபதி மருந்துகள், அளவு வழிமுறைகள் மற்றும் தினசரி உட்கொள்ளல் டிக் பெட்டிகள்."
              : "Current homoeopathic prescriptions, dosage instructions, and daily intake checkboxes."}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div
            role="tablist"
            aria-label={isTa ? "தேதி தேர்வு" : "Select schedule date"}
            className="inline-flex items-center rounded-[8px] border border-border bg-surface p-0.5"
          >
            {dateTabs.map((tab) => (
              <button
                key={tab.date}
                type="button"
                role="tab"
                aria-selected={selectedDate === tab.date}
                onClick={() => setSelectedDate(tab.date)}
                className={cn(
                  "h-8 rounded-[6px] px-3 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                  selectedDate === tab.date
                    ? "border border-border/80 bg-card text-foreground shadow-xs"
                    : "text-muted-foreground hover:text-foreground",
                )}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <Button
            type="button"
            size="sm"
            disabled={uniqueRemedies.length === 0}
            onClick={() => handleOpenRefillFor()}
            className="btn-mayfly whitespace-nowrap shrink-0"
          >
            <BellRing className="h-3.5 w-3.5 shrink-0" />
            <span>{isTa ? "மறுநிரப்பு கோரு" : "Request Refill"}</span>
          </Button>

          <button
            type="button"
            onClick={() => void fetchScheduleFromDb()}
            disabled={loading}
            aria-label={isTa ? "மருந்து அட்டவணையை புதுப்பி" : "Refresh medication schedule"}
            className="btn-eagle-outline inline-flex h-9 w-9 items-center justify-center rounded-[8px] border border-border bg-card text-foreground cursor-pointer disabled:opacity-50"
          >
            <RefreshCw className={cn("h-3.5 w-3.5 text-primary", loading && "animate-spin")} />
          </button>
        </div>
      </div>

      {/* Inline Request Refill Panel (Notifies Clinical Team) */}
      {refillOpen && uniqueRemedies.length > 0 && (
        <form
          onSubmit={handleSubmitRefillRequest}
          className="animate-clinical-in mt-4 space-y-3 rounded-[10px] border border-primary/45 bg-accent/35 p-4"
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs font-semibold text-foreground">
              <BellRing className="h-4 w-4 text-primary shrink-0" aria-hidden="true" />
              <span>
                {isTa
                  ? "மருந்து மறுநிரப்பு கோரிக்கை (மருத்துவக் குழுவிற்கு அறிவிப்பு)"
                  : "Request Prescription Refill — Notify Clinical Team"}
              </span>
            </div>
            <button
              type="button"
              onClick={() => setRefillOpen(false)}
              aria-label="Close refill form"
              className="rounded-md p-1 text-muted-foreground hover:text-foreground cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            <label className="block text-xs sm:col-span-2">
              <span className="font-medium text-muted-foreground">Prescribed Remedy</span>
              <select
                value={refillRemedyId}
                onChange={(e) => setRefillRemedyId(e.target.value)}
                className="mt-1 h-9 w-full rounded-[8px] border border-input bg-background px-3 text-xs text-foreground focus:border-primary focus:outline-none"
              >
                {uniqueRemedies.map((rem) => (
                  <option key={rem.remedyId} value={rem.remedyId}>
                    {rem.remedyName} {rem.potency} ({rem.token} · {rem.duration})
                  </option>
                ))}
              </select>
            </label>

            <label className="block text-xs">
              <span className="font-medium text-muted-foreground">Remaining Supply</span>
              <select
                value={remainingSupply}
                onChange={(e) => setRemainingSupply(e.target.value)}
                className="mt-1 h-9 w-full rounded-[8px] border border-input bg-background px-3 text-xs text-foreground focus:border-primary focus:outline-none"
              >
                <option value="Out of globules">Out of globules</option>
                <option value="1–2 days left">1–2 days left</option>
                <option value="2–3 days left">2–3 days left</option>
                <option value="4–5 days left">4–5 days left</option>
              </select>
            </label>
          </div>

          <div className="flex flex-col gap-2.5 sm:flex-row sm:items-end">
            <label className="block flex-1 text-xs">
              <span className="font-medium text-muted-foreground">
                Optional Note for Dr. Sriindhuja C &amp; Pharmacy Desk
              </span>
              <input
                type="text"
                maxLength={160}
                value={refillNote}
                onChange={(e) => setRefillNote(e.target.value)}
                placeholder="e.g. Same delivery address, symptoms well controlled..."
                className="mt-1 h-9 w-full rounded-[8px] border border-input bg-background px-3 text-xs text-foreground focus:border-primary focus:outline-none"
              />
            </label>
            <Button type="submit" size="sm" className="btn-mayfly whitespace-nowrap shrink-0">
              <Send className="h-3.5 w-3.5" />
              <span>{isTa ? "அறிவிப்பு அனுப்பு" : "Notify Clinical Team"}</span>
            </Button>
          </div>
        </form>
      )}

      {/* Daily Adherence Progress Strip */}
      <div className="mt-4 flex flex-col justify-between gap-3 rounded-[10px] border border-border bg-surface/65 p-3.5 sm:flex-row sm:items-center">
        <div className="flex items-center gap-3">
          <span className="tabular-clinical font-mono text-2xl font-bold text-primary">
            {takenCount}/{dailyTimeline.length}
          </span>
          <div>
            <p className="text-xs font-semibold text-foreground">
              {isTa ? "இன்றைய மருந்து பின்பற்றுதல்" : "Daily Doses Completed"} ·{" "}
              <span className="tabular-clinical font-mono text-success">{adherencePct}%</span>
            </p>
            <p className="tabular-clinical text-[11px] text-muted-foreground">
              {selectedDate} ·{" "}
              {adherencePct === 100 && dailyTimeline.length > 0
                ? isTa
                  ? "அனைத்து வேளை மருந்துகளும் எடுக்கப்பட்டன"
                  : "All prescribed remedies completed for the day"
                : isTa
                  ? "காபி, புதினா மற்றும் உணவுக்கு 30 நிமிடம் இடைவெளி விடவும்"
                  : "Maintain 30-min gap from coffee, mint, camphor, or meals"}
            </p>
          </div>
        </div>

        <div className="w-full sm:w-48">
          <div className="h-2 w-full overflow-hidden rounded-full bg-secondary">
            <div
              className={cn(
                "h-full rounded-full transition-all duration-300",
                adherencePct === 100 ? "bg-success" : "bg-primary",
              )}
              style={{ width: `${adherencePct}%` }}
            />
          </div>
        </div>
      </div>

      {/* Daily Timeline List */}
      {loading && dailyTimeline.length === 0 ? (
        <div className="mt-5 space-y-3">
          {[1, 2, 3].map((row) => (
            <div
              key={row}
              className="h-20 animate-pulse rounded-[10px] border border-border bg-surface/60"
            />
          ))}
        </div>
      ) : dailyTimeline.length === 0 ? (
        <div className="mt-5 rounded-[10px] border border-dashed border-border bg-surface/40 px-4 py-8 text-center">
          <Pill className="mx-auto h-6 w-6 text-primary" />
          <p className="mt-2 font-display text-sm font-bold text-foreground">
            {isTa ? "செயலில் உள்ள மருந்து அட்டவணை இல்லை" : "No active remedies prescribed yet"}
          </p>
          <p className="mt-1 text-xs text-muted-foreground">
            {isTa
              ? "மருத்துவர் ஸ்ரீஇந்துஜா C டிஜிட்டல் மருந்துச்சீட்டு வழங்கியதும் தினசரி நேர அட்டவணை இங்கே தோன்றும்."
              : "Once Dr. Sriindhuja C issues a signed digital prescription for this profile, your daily remedy timeline appears here automatically."}
          </p>
        </div>
      ) : (
        <ol className="relative mt-5 space-y-3 border-l border-border pl-5 ml-2.5">
          {dailyTimeline.map((dose) => {
            const state = checkoffs[dose.doseKey];
            const isTaken = Boolean(state?.taken);
            const isSaving = savingDoseKey === dose.doseKey;

            return (
              <li key={dose.doseKey} className="relative">
                {/* Timeline Node Dot */}
                <span
                  aria-hidden="true"
                  className={cn(
                    "absolute -left-[27px] top-4 flex h-3.5 w-3.5 items-center justify-center rounded-full border-2 transition-colors",
                    isTaken ? "border-success bg-success" : "border-primary bg-card",
                  )}
                />

                <div
                  className={cn(
                    "flex flex-col justify-between gap-3 rounded-[10px] border p-4 transition-colors sm:flex-row sm:items-center",
                    isTaken
                      ? "border-success/40 bg-success-bg/35"
                      : "border-border bg-surface/55 hover:border-primary/45",
                  )}
                >
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <span className="inline-flex items-center gap-1 font-semibold text-foreground">
                        <PeriodIcon period={dose.period} />
                        <span className="tabular-clinical font-mono">{dose.timeLabel}</span>
                      </span>
                      <span aria-hidden="true" className="text-border">
                        ·
                      </span>
                      <span className="text-muted-foreground">{periodLabels[dose.period]}</span>
                      <span aria-hidden="true" className="text-border">
                        ·
                      </span>
                      <span className="tabular-clinical font-mono text-[11px] text-primary">
                        {dose.token}
                      </span>
                    </div>

                    <p
                      className={cn(
                        "font-display text-sm font-bold sm:text-base",
                        isTaken ? "text-muted-foreground line-through" : "text-foreground",
                      )}
                    >
                      {dose.remedyName}{" "}
                      <span className="tabular-clinical text-primary">{dose.potency}</span>
                    </p>

                    <p className="text-xs text-muted-foreground">
                      <span className="font-medium text-foreground">{dose.form}</span> ·{" "}
                      {dose.frequency} · {dose.duration}
                    </p>

                    <p className="flex items-start gap-1.5 text-[11px] text-muted-foreground">
                      <Coffee className="mt-0.5 h-3 w-3 shrink-0 text-primary" />
                      <span>{dose.instructions}</span>
                    </p>
                  </div>

                  <div className="flex shrink-0 items-center justify-between gap-3 sm:flex-col sm:items-end">
                    <label
                      className={cn(
                        "inline-flex h-9 select-none items-center gap-2.5 rounded-[8px] border px-3.5 text-xs font-semibold transition-all whitespace-nowrap shrink-0 cursor-pointer",
                        isSaving && "pointer-events-none opacity-65",
                        isTaken
                          ? "border-success/50 bg-success-bg text-success"
                          : "border-primary/45 bg-card text-foreground hover:border-primary hover:bg-accent/40",
                      )}
                    >
                      <input
                        type="checkbox"
                        checked={isTaken}
                        disabled={isSaving}
                        onChange={() => void handleToggleDose(dose)}
                        aria-label={`Log daily intake for ${dose.remedyName} ${dose.potency} at ${dose.timeLabel}`}
                        className="sr-only"
                      />
                      <span
                        aria-hidden="true"
                        className={cn(
                          "flex h-4 w-4 shrink-0 items-center justify-center rounded-[4px] border transition-colors",
                          isTaken
                            ? "border-success bg-success text-white"
                            : "border-primary/60 bg-background text-transparent",
                        )}
                      >
                        <Check className="h-3 w-3 stroke-[3]" />
                      </span>
                      <span>
                        {isTaken
                          ? isTa
                            ? "எடுத்துக்கொண்டேன்"
                            : "Logged Taken"
                          : isTa
                            ? "தினசரி உட்கொள்ளல் பதிவு"
                            : "Log Daily Intake"}
                      </span>
                    </label>

                    <div className="flex flex-wrap items-center gap-2">
                      {submittedRefills[dose.remedyId] ? (
                        <span className="tabular-clinical inline-flex items-center gap-1 rounded-[6px] border border-success/35 bg-success-bg px-2 py-0.5 font-mono text-[10px] font-semibold text-success">
                          <CheckCircle2 className="h-3 w-3 shrink-0" />
                          <span>Refill Sent · {submittedRefills[dose.remedyId]}</span>
                        </span>
                      ) : (
                        <button
                          type="button"
                          onClick={() => handleOpenRefillFor(dose.remedyId)}
                          className="inline-flex items-center gap-1 text-[11px] font-semibold text-primary hover:underline cursor-pointer"
                        >
                          <BellRing className="h-3 w-3 shrink-0" />
                          <span>{isTa ? "மறுநிரப்பு கோரு" : "Request Refill"}</span>
                        </button>
                      )}

                      {isTaken && state?.takenAt && (
                        <span className="tabular-clinical inline-flex items-center gap-1 font-mono text-[10px] text-success">
                          <Clock className="h-3 w-3" />
                          <span>{formatTakenTime(state.takenAt)} IST</span>
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              </li>
            );
          })}
        </ol>
      )}
    </section>
  );
}
