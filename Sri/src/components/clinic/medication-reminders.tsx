import { useEffect, useMemo, useRef, useState } from "react";
import { Bell, BellOff, BellRing, Clock, Pill, Plus, Send, Trash2 } from "lucide-react";
import { toast } from "sonner";
import type { Locale } from "@/lib/i18n";
import type { AppointmentEntity, PrescriptionVersion } from "@/lib/clinic-store";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

type ReminderCadence = "daily" | "weekly" | "custom";

export interface MedicationReminderRule {
  id: string;
  remedyName: string;
  potency: string;
  dosageNote: string;
  cadence: ReminderCadence;
  time: string; // HH:MM (24h)
  secondTime?: string | undefined; // Optional second daily/custom dose time
  weekDays: number[]; // 0=Sun..6=Sat (used when cadence === "weekly")
  customIntervalDays: number; // Used when cadence === "custom"
  channelBrowserPush: boolean;
  channelInAppToast: boolean;
  enabled: boolean;
  createdAt: string;
  lastTriggeredKey?: string | undefined;
}

interface MedicationRemindersProps {
  userId: string;
  profileId: string;
  profileLabel: string;
  prescriptions: { appt: AppointmentEntity; rx: PrescriptionVersion }[];
  locale: Locale;
}

const STORAGE_PREFIX = "shc_medication_reminders_v1";

const WEEKDAY_LABELS: { day: number; en: string; ta: string }[] = [
  { day: 1, en: "Mon", ta: "தி" },
  { day: 2, en: "Tue", ta: "செ" },
  { day: 3, en: "Wed", ta: "பு" },
  { day: 4, en: "Thu", ta: "வி" },
  { day: 5, en: "Fri", ta: "வெ" },
  { day: 6, en: "Sat", ta: "ச" },
  { day: 0, en: "Sun", ta: "ஞா" },
];

function getStorageKey(userId: string, profileId: string): string {
  return `${STORAGE_PREFIX}_${userId}_${profileId}`;
}

function format12HourTime(hhmm: string): string {
  const [hStr, mStr] = hhmm.split(":");
  const h = Number(hStr);
  const m = Number(mStr);
  if (Number.isNaN(h) || Number.isNaN(m)) return hhmm;
  const suffix = h >= 12 ? "PM" : "AM";
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${String(h12).padStart(2, "0")}:${String(m).padStart(2, "0")} ${suffix}`;
}

function buildDefaultReminders(
  prescriptions: { appt: AppointmentEntity; rx: PrescriptionVersion }[],
): MedicationReminderRule[] {
  const currentRx = prescriptions.find((p) => p.rx.isCurrent) ?? prescriptions[0];
  if (currentRx && currentRx.rx.remedies.length > 0) {
    return currentRx.rx.remedies.slice(0, 2).map((rem, idx) => {
      const freqLower = rem.frequency.toLowerCase();
      const isWeekly =
        freqLower.includes("week") || rem.potency.includes("1M") || rem.potency.includes("10M");
      const isTwice = freqLower.includes("twice") || freqLower.includes("2x");
      return {
        id: `rem-seed-${rem.id}-${idx}`,
        remedyName: rem.remedyName,
        potency: rem.potency,
        dosageNote:
          rem.instructions ||
          `${rem.form} · ${rem.frequency} (keep 30 min gap from food, coffee, or mint)`,
        cadence: isWeekly ? "weekly" : "daily",
        time: idx === 0 ? "08:00" : "21:30",
        secondTime: isTwice ? "19:30" : undefined,
        weekDays: isWeekly ? [0] : [1, 2, 3, 4, 5, 6, 0],
        customIntervalDays: 3,
        channelBrowserPush: true,
        channelInAppToast: true,
        enabled: true,
        createdAt: new Date().toISOString(),
      };
    });
  }

  return [
    {
      id: "rem-default-1",
      remedyName: "Nux Vomica",
      potency: "30C",
      dosageNote: "4 globules sublingually · 30 min away from coffee, mint, or food",
      cadence: "daily",
      time: "08:00",
      weekDays: [1, 2, 3, 4, 5, 6, 0],
      customIntervalDays: 3,
      channelBrowserPush: true,
      channelInAppToast: true,
      enabled: true,
      createdAt: new Date().toISOString(),
    },
    {
      id: "rem-default-2",
      remedyName: "Sulphur",
      potency: "200C",
      dosageNote: "4 globules sublingually · Weekly constitutional dose on empty stomach",
      cadence: "weekly",
      time: "21:30",
      weekDays: [0],
      customIntervalDays: 7,
      channelBrowserPush: true,
      channelInAppToast: true,
      enabled: true,
      createdAt: new Date().toISOString(),
    },
  ];
}

function loadReminders(
  userId: string,
  profileId: string,
  fallback: MedicationReminderRule[],
): MedicationReminderRule[] {
  if (typeof window === "undefined") return fallback;
  try {
    const raw = window.localStorage.getItem(getStorageKey(userId, profileId));
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as MedicationReminderRule[];
    return Array.isArray(parsed) ? parsed : fallback;
  } catch {
    return fallback;
  }
}

function saveReminders(userId: string, profileId: string, list: MedicationReminderRule[]) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(getStorageKey(userId, profileId), JSON.stringify(list));
  } catch {
    // Ignore storage quota errors
  }
}

function getBrowserNotificationPermission(): NotificationPermission | "unsupported" {
  if (typeof window === "undefined" || !("Notification" in window)) return "unsupported";
  return window.Notification.permission;
}

export function MedicationRemindersCard({
  userId,
  profileId,
  profileLabel,
  prescriptions,
  locale,
}: MedicationRemindersProps) {
  const isTa = locale === "ta";

  const prescribedOptions = useMemo(() => {
    const seen = new Set<string>();
    const options: { label: string; remedyName: string; potency: string; note: string }[] = [];
    for (const { rx } of prescriptions) {
      for (const rem of rx.remedies) {
        const key = `${rem.remedyName}|${rem.potency}`;
        if (seen.has(key)) continue;
        seen.add(key);
        options.push({
          label: `${rem.remedyName} ${rem.potency}`,
          remedyName: rem.remedyName,
          potency: rem.potency,
          note: rem.instructions || `${rem.form} · ${rem.frequency}`,
        });
      }
    }
    return options;
  }, [prescriptions]);

  const [reminders, setReminders] = useState<MedicationReminderRule[]>(() =>
    loadReminders(userId, profileId, buildDefaultReminders(prescriptions)),
  );
  const [composerOpen, setComposerOpen] = useState(false);
  const [permission, setPermission] = useState<NotificationPermission | "unsupported">("default");

  // New reminder form state
  const [remedyName, setRemedyName] = useState(prescribedOptions[0]?.remedyName ?? "");
  const [potency, setPotency] = useState(prescribedOptions[0]?.potency ?? "200C");
  const [dosageNote, setDosageNote] = useState(
    prescribedOptions[0]?.note ?? "4 globules sublingually · 30 min away from coffee or mint",
  );
  const [cadence, setCadence] = useState<ReminderCadence>("daily");
  const [primaryTime, setPrimaryTime] = useState("08:00");
  const [secondTime, setSecondTime] = useState("");
  const [weekDays, setWeekDays] = useState<number[]>([1, 4]); // Mon & Thu default for weekly
  const [customIntervalDays, setCustomIntervalDays] = useState<number>(3);
  const [channelBrowserPush, setChannelBrowserPush] = useState(true);
  const [channelInAppToast, setChannelInAppToast] = useState(true);

  const triggeredKeysRef = useRef<Set<string>>(new Set());

  // Sync reminders whenever active patient/family profile changes
  useEffect(() => {
    const defaults = buildDefaultReminders(prescriptions);
    setReminders(loadReminders(userId, profileId, defaults));
  }, [userId, profileId, prescriptions]);

  // Hydrate browser notification permission on client
  useEffect(() => {
    setPermission(getBrowserNotificationPermission());
  }, []);

  const persistList = (next: MedicationReminderRule[]) => {
    setReminders(next);
    saveReminders(userId, profileId, next);
  };

  const fireMedicationTrigger = (rule: MedicationReminderRule, isTest = false) => {
    const title = isTa
      ? `மருந்து நினைவூட்டல்: ${rule.remedyName} ${rule.potency}`
      : `Medication Reminder: ${rule.remedyName} ${rule.potency}`;
    const body = `${profileLabel} · ${format12HourTime(rule.time)} — ${rule.dosageNote}`;

    if (rule.channelInAppToast || isTest) {
      toast.info(title, {
        description: body,
        duration: 6000,
      });
    }

    if (
      (rule.channelBrowserPush || isTest) &&
      typeof window !== "undefined" &&
      "Notification" in window &&
      window.Notification.permission === "granted"
    ) {
      try {
        new window.Notification(title, {
          body,
          icon: "/sri-homeo-care-logo.png",
          tag: `shc-med-${rule.id}`,
        });
      } catch {
        // Fallback already shown via toast
      }
    }
  };

  // Live background scheduler: checks every 30s if any enabled Daily/Weekly/Custom reminder matches current time
  useEffect(() => {
    if (typeof window === "undefined") return;

    const checkDueReminders = () => {
      const now = new Date();
      const hh = String(now.getHours()).padStart(2, "0");
      const mm = String(now.getMinutes()).padStart(2, "0");
      const currentHHMM = `${hh}:${mm}`;
      const todayKey = now.toISOString().slice(0, 10);
      const currentDayOfWeek = now.getDay();

      for (const rule of reminders) {
        if (!rule.enabled) continue;
        const timesToCheck = [rule.time, rule.secondTime].filter(Boolean) as string[];
        if (!timesToCheck.includes(currentHHMM)) continue;

        let dueToday = false;
        if (rule.cadence === "daily") {
          dueToday = true;
        } else if (rule.cadence === "weekly") {
          dueToday = rule.weekDays.includes(currentDayOfWeek);
        } else {
          const created = new Date(rule.createdAt);
          const diffDays = Math.max(
            0,
            Math.floor((now.getTime() - created.getTime()) / (24 * 60 * 60 * 1000)),
          );
          dueToday = diffDays % Math.max(1, rule.customIntervalDays) === 0;
        }

        if (!dueToday) continue;

        const dedupeKey = `${rule.id}_${todayKey}_${currentHHMM}`;
        if (triggeredKeysRef.current.has(dedupeKey)) continue;
        triggeredKeysRef.current.add(dedupeKey);
        fireMedicationTrigger(rule, false);
      }
    };

    const timer = window.setInterval(checkDueReminders, 30_000);
    return () => window.clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reminders, profileLabel, isTa]);

  const handleRequestNotificationPermission = async () => {
    if (typeof window === "undefined" || !("Notification" in window)) {
      toast.info(
        isTa
          ? "இந்த உலாவியில் நேரடி அறிவிப்புகள் இல்லை; ஆப் அறிவிப்புகள் இயங்கும்."
          : "Browser notifications are unavailable here; in-app alerts remain active.",
      );
      return;
    }
    try {
      const result = await window.Notification.requestPermission();
      setPermission(result);
      if (result === "granted") {
        toast.success(isTa ? "மருந்து அறிவிப்புகள் இயக்கப்பட்டன" : "Medication Alerts Enabled", {
          description: isTa
            ? "குறிப்பிட்ட நேரத்தில் உலாவியில் நினைவூட்டல் தோன்றும்."
            : "Scheduled homoeopathic dose reminders will now trigger browser alerts.",
        });
      } else {
        toast.info(isTa ? "உலாவி அறிவிப்பு அனுமதிக்கப்படவில்லை" : "Browser Alerts Blocked", {
          description: isTa
            ? "ஆப் உள்ளே நினைவூட்டல்கள் தொடர்ந்து காட்டப்படும்."
            : "In-app clinical reminder toasts will still notify you on schedule.",
        });
      }
    } catch {
      toast.error("Unable to update notification permission.");
    }
  };

  const handleToggleWeekday = (day: number) => {
    setWeekDays((prev) => {
      if (prev.includes(day)) {
        return prev.length > 1 ? prev.filter((d) => d !== day) : prev;
      }
      return [...prev, day];
    });
  };

  const handleCreateReminder = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedName = remedyName.trim();
    if (!trimmedName) {
      toast.error(isTa ? "மருந்தின் பெயரை உள்ளிடவும்." : "Enter or select a prescribed remedy name.");
      return;
    }

    const created: MedicationReminderRule = {
      id: `rem-${Date.now()}`,
      remedyName: trimmedName,
      potency: potency.trim() || "30C",
      dosageNote:
        dosageNote.trim() ||
        "Dissolve under tongue; avoid coffee, mint, or meals 30 min before/after.",
      cadence,
      time: primaryTime || "08:00",
      secondTime: secondTime.trim() || undefined,
      weekDays: cadence === "weekly" ? weekDays : [1, 2, 3, 4, 5, 6, 0],
      customIntervalDays: Math.max(1, Math.min(30, Number(customIntervalDays) || 2)),
      channelBrowserPush,
      channelInAppToast,
      enabled: true,
      createdAt: new Date().toISOString(),
    };

    persistList([created, ...reminders]);
    setComposerOpen(false);
    toast.success(isTa ? "மருந்து நினைவூட்டல் சேமிக்கப்பட்டது" : "Medication Reminder Scheduled", {
      description: `${created.remedyName} ${created.potency} · ${describeSchedule(created, isTa)}`,
    });
  };

  const handleToggleEnabled = (id: string) => {
    const next = reminders.map((r) => (r.id === id ? { ...r, enabled: !r.enabled } : r));
    persistList(next);
    const updated = next.find((r) => r.id === id);
    if (updated) {
      toast.info(
        updated.enabled
          ? `${updated.remedyName} reminder resumed.`
          : `${updated.remedyName} reminder paused.`,
      );
    }
  };

  const handleDeleteReminder = (id: string) => {
    const target = reminders.find((r) => r.id === id);
    persistList(reminders.filter((r) => r.id !== id));
    if (target) {
      toast.info(`Removed reminder for ${target.remedyName} ${target.potency}.`);
    }
  };

  const activeCount = reminders.filter((r) => r.enabled).length;

  return (
    <section
      id="medication-reminders"
      aria-label={isTa ? "மருந்து நினைவூட்டல்கள்" : "Medication Reminders"}
      className="clinical-hairline-card p-5 sm:p-6"
    >
      {/* Header Row */}
      <div className="flex flex-col justify-between gap-4 border-b border-border pb-4 lg:flex-row lg:items-center">
        <div>
          <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-primary">
            <BellRing className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>{isTa ? "மருந்து நினைவூட்டல்கள்" : "Medication Reminders"}</span>
            <span aria-hidden="true" className="text-border">
              ·
            </span>
            <span className="tabular-clinical font-normal text-muted-foreground">
              {profileLabel} · {activeCount} {isTa ? "செயலில்" : "active"}
            </span>
          </div>
          <h2 className="mt-1 font-display text-lg font-bold text-foreground">
            {isTa
              ? "தினசரி, வாராந்திர & தனிப்பயன் மருந்து அட்டவணை"
              : "Daily, Weekly & Custom Remedy Schedules"}
          </h2>
          <p className="text-xs text-muted-foreground">
            {isTa
              ? "உங்கள் ஹோமியோபதி மருந்துகளுக்கு சரியான நேர அறிவிப்புகளை அமைத்து நிர்வகிக்கவும்."
              : "Configure recurring schedules for your prescribed homoeopathic remedies with live notification triggers."}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {permission !== "granted" && permission !== "unsupported" && (
            <Button
              size="sm"
              variant="outline"
              onClick={() => void handleRequestNotificationPermission()}
              className="whitespace-nowrap shrink-0"
            >
              <Bell className="h-3.5 w-3.5 text-primary" />
              <span>{isTa ? "உலாவி அறிவிப்பை இயக்கு" : "Enable Browser Alerts"}</span>
            </Button>
          )}
          <Button
            size="sm"
            onClick={() => setComposerOpen((v) => !v)}
            className="btn-mayfly whitespace-nowrap shrink-0"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>
              {composerOpen
                ? isTa
                  ? "படிவத்தை மூடு"
                  : "Close Form"
                : isTa
                  ? "புதிய நினைவூட்டல்"
                  : "Add Reminder"}
            </span>
          </Button>
        </div>
      </div>

      {/* Add New Reminder Composer */}
      {composerOpen && (
        <form
          onSubmit={handleCreateReminder}
          className="animate-clinical-in mt-4 space-y-4 rounded-[10px] border border-primary/35 bg-surface/65 p-4 sm:p-5"
        >
          {/* Prescribed Remedy Quick-Fill Row */}
          {prescribedOptions.length > 0 && (
            <div className="space-y-1.5">
              <span className="block text-[11px] font-semibold text-muted-foreground">
                {isTa
                  ? "பரிந்துரைக்கப்பட்ட மருந்துகளில் இருந்து தேர்ந்தெடு"
                  : "Quick-select from active prescriptions"}
              </span>
              <div className="flex flex-wrap gap-1.5">
                {prescribedOptions.map((opt) => (
                  <button
                    key={opt.label}
                    type="button"
                    onClick={() => {
                      setRemedyName(opt.remedyName);
                      setPotency(opt.potency);
                      setDosageNote(opt.note);
                    }}
                    className={cn(
                      "rounded-[8px] border px-2.5 py-1 text-xs font-medium transition-colors cursor-pointer",
                      remedyName === opt.remedyName && potency === opt.potency
                        ? "border-primary bg-accent text-foreground"
                        : "border-border bg-card text-muted-foreground hover:text-foreground",
                    )}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>
          )}

          <div className="grid gap-3.5 sm:grid-cols-3">
            <label className="block text-xs sm:col-span-2">
              <span className="font-semibold text-foreground">
                {isTa ? "மருந்தின் பெயர் *" : "Homoeopathic Remedy *"}
              </span>
              <input
                type="text"
                required
                value={remedyName}
                onChange={(e) => setRemedyName(e.target.value)}
                placeholder="e.g. Natrum Muriaticum, Kali Phos"
                className="mt-1 h-9 w-full rounded-[8px] border border-input bg-background px-3 text-xs text-foreground focus:border-primary focus:outline-none"
              />
            </label>
            <label className="block text-xs">
              <span className="font-semibold text-foreground">
                {isTa ? "வீரியம் (Potency)" : "Potency"}
              </span>
              <input
                type="text"
                value={potency}
                onChange={(e) => setPotency(e.target.value)}
                placeholder="30C / 200C / 6X / 1M"
                className="mt-1 h-9 w-full rounded-[8px] border border-input bg-background px-3 text-xs text-foreground focus:border-primary focus:outline-none"
              />
            </label>
          </div>

          {/* Schedule Cadence Segmented Control */}
          <div className="grid gap-3.5 sm:grid-cols-12">
            <div className="sm:col-span-5">
              <span className="block text-xs font-semibold text-foreground">
                {isTa ? "அட்டவணை வகை" : "Schedule Frequency"}
              </span>
              <div
                role="radiogroup"
                aria-label="Reminder schedule cadence"
                className="mt-1 grid grid-cols-3 gap-1 rounded-[8px] border border-border bg-card p-1"
              >
                {(
                  [
                    { id: "daily", en: "Daily", ta: "தினசரி" },
                    { id: "weekly", en: "Weekly", ta: "வாராந்திர" },
                    { id: "custom", en: "Custom", ta: "தனிப்பயன்" },
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    role="radio"
                    aria-checked={cadence === opt.id}
                    onClick={() => setCadence(opt.id)}
                    className={cn(
                      "h-7 rounded-[6px] text-xs font-semibold transition-colors cursor-pointer",
                      cadence === opt.id
                        ? "bg-primary text-primary-foreground shadow-xs"
                        : "text-muted-foreground hover:text-foreground",
                    )}
                  >
                    {isTa ? opt.ta : opt.en}
                  </button>
                ))}
              </div>
            </div>

            <label className="block text-xs sm:col-span-3">
              <span className="font-semibold text-foreground">
                {isTa ? "முதன்மை நேரம்" : "Primary Time"}
              </span>
              <input
                type="time"
                required
                value={primaryTime}
                onChange={(e) => setPrimaryTime(e.target.value)}
                className="tabular-clinical mt-1 h-9 w-full rounded-[8px] border border-input bg-background px-2.5 font-mono text-xs text-foreground focus:border-primary focus:outline-none"
              />
            </label>

            <label className="block text-xs sm:col-span-4">
              <span className="font-semibold text-foreground">
                {isTa ? "இரண்டாம் வேளை (விருப்பம்)" : "Second Dose Time (Optional)"}
              </span>
              <input
                type="time"
                value={secondTime}
                onChange={(e) => setSecondTime(e.target.value)}
                className="tabular-clinical mt-1 h-9 w-full rounded-[8px] border border-input bg-background px-2.5 font-mono text-xs text-foreground focus:border-primary focus:outline-none"
              />
            </label>
          </div>

          {/* Weekly Day Picker */}
          {cadence === "weekly" && (
            <div className="space-y-1.5">
              <span className="block text-xs font-semibold text-foreground">
                {isTa ? "வாரத்தின் நாட்களைத் தேர்ந்தெடு" : "Select Days of the Week"}
              </span>
              <div className="flex flex-wrap gap-1.5">
                {WEEKDAY_LABELS.map((d) => {
                  const selected = weekDays.includes(d.day);
                  return (
                    <button
                      key={d.day}
                      type="button"
                      aria-pressed={selected}
                      onClick={() => handleToggleWeekday(d.day)}
                      className={cn(
                        "h-8 min-w-[44px] rounded-[8px] border px-2.5 text-xs font-semibold transition-colors cursor-pointer",
                        selected
                          ? "border-primary bg-primary text-primary-foreground"
                          : "border-border bg-card text-muted-foreground hover:text-foreground",
                      )}
                    >
                      {isTa ? d.ta : d.en}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Custom Day Interval */}
          {cadence === "custom" && (
            <div className="flex flex-wrap items-center gap-3 text-xs">
              <label className="inline-flex items-center gap-2 font-semibold text-foreground">
                <span>{isTa ? "ஒவ்வொரு" : "Repeat every"}</span>
                <input
                  type="number"
                  min={1}
                  max={30}
                  value={customIntervalDays}
                  onChange={(e) => setCustomIntervalDays(Number(e.target.value))}
                  className="tabular-clinical h-8 w-16 rounded-[8px] border border-input bg-background px-2 text-center font-mono text-xs text-foreground focus:border-primary focus:outline-none"
                />
                <span>{isTa ? "நாட்களுக்கு ஒருமுறை" : "days"}</span>
              </label>
              <span className="text-[11px] text-muted-foreground">
                {isTa
                  ? "(உயர் வீரிய மருந்துகளுக்கு 2, 3, 7 அல்லது 14 நாள் இடைவெளி)"
                  : "(Ideal for alternate-day, 3-day, or bi-weekly higher potencies)"}
              </span>
            </div>
          )}

          {/* Dosage Note & Trigger Channels */}
          <div className="grid gap-3.5 sm:grid-cols-12 sm:items-end">
            <label className="block text-xs sm:col-span-7">
              <span className="font-semibold text-foreground">
                {isTa ? "மருந்து குறிப்பு" : "Dosage Instruction"}
              </span>
              <input
                type="text"
                value={dosageNote}
                onChange={(e) => setDosageNote(e.target.value)}
                placeholder="e.g. 4 globules under tongue · avoid coffee/mint 30m"
                className="mt-1 h-9 w-full rounded-[8px] border border-input bg-background px-3 text-xs text-foreground focus:border-primary focus:outline-none"
              />
            </label>

            <div className="flex flex-wrap items-center justify-end gap-3 sm:col-span-5">
              <label className="inline-flex items-center gap-1.5 text-xs text-foreground cursor-pointer">
                <input
                  type="checkbox"
                  checked={channelInAppToast}
                  onChange={(e) => setChannelInAppToast(e.target.checked)}
                  className="h-3.5 w-3.5 accent-[var(--primary)]"
                />
                <span>{isTa ? "ஆப் அலர்ட்" : "In-App Toast"}</span>
              </label>
              <label className="inline-flex items-center gap-1.5 text-xs text-foreground cursor-pointer">
                <input
                  type="checkbox"
                  checked={channelBrowserPush}
                  onChange={(e) => setChannelBrowserPush(e.target.checked)}
                  className="h-3.5 w-3.5 accent-[var(--primary)]"
                />
                <span>{isTa ? "உலாவி அறிவிப்பு" : "Browser Push"}</span>
              </label>
              <Button type="submit" size="sm" className="btn-mayfly">
                {isTa ? "நினைவூட்டலை சேமி" : "Save Schedule"}
              </Button>
            </div>
          </div>
        </form>
      )}

      {/* Scheduled Reminders List */}
      {reminders.length === 0 ? (
        <div className="mt-4 rounded-[10px] border border-dashed border-border bg-surface/40 px-4 py-7 text-center">
          <Pill className="mx-auto h-5 w-5 text-primary" aria-hidden="true" />
          <p className="mt-2 font-display text-sm font-bold text-foreground">
            {isTa
              ? "மருந்து நினைவூட்டல்கள் எதுவும் அமைக்கப்படவில்லை"
              : "No medication reminders configured yet"}
          </p>
          <p className="mt-1 text-xs text-muted-foreground">
            {isTa
              ? "தினசரி, வாராந்திர அல்லது தனிப்பயன் நினைவூட்டலை சேர்க்க 'புதிய நினைவூட்டல்' பொத்தானை அழுத்தவும்."
              : "Click Add Reminder to schedule daily, weekly, or custom notification triggers for your remedies."}
          </p>
        </div>
      ) : (
        <div className="mt-4 divide-y divide-border rounded-[10px] border border-border">
          {reminders.map((rule) => (
            <div
              key={rule.id}
              className={cn(
                "flex flex-col justify-between gap-3 p-4 transition-colors sm:flex-row sm:items-center",
                rule.enabled ? "bg-card" : "bg-surface/45 opacity-75",
              )}
            >
              <div className="min-w-0 space-y-1">
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <span className="font-display text-sm font-bold text-foreground">
                    {rule.remedyName}{" "}
                    <span className="tabular-clinical text-primary">{rule.potency}</span>
                  </span>
                  <span aria-hidden="true" className="text-border">
                    ·
                  </span>
                  <span className="tabular-clinical inline-flex items-center gap-1 font-mono text-[11px] font-semibold text-foreground">
                    <Clock className="h-3 w-3 text-primary" aria-hidden="true" />
                    {describeSchedule(rule, isTa)}
                  </span>
                </div>
                <p className="text-xs text-muted-foreground">{rule.dosageNote}</p>
                <p className="text-[11px] text-muted-foreground">
                  {isTa ? "அறிவிப்பு வழி:" : "Trigger:"}{" "}
                  {[
                    rule.channelInAppToast ? (isTa ? "ஆப் அலர்ட்" : "In-App Toast") : null,
                    rule.channelBrowserPush ? (isTa ? "உலாவி அறிவிப்பு" : "Browser Alert") : null,
                  ]
                    .filter(Boolean)
                    .join(" + ") || "In-App Toast"}{" "}
                  ·{" "}
                  <span
                    className={rule.enabled ? "font-medium text-success" : "text-muted-foreground"}
                  >
                    {rule.enabled ? (isTa ? "செயலில்" : "Active") : isTa ? "நிறுத்தப்பட்டது" : "Paused"}
                  </span>
                </p>
              </div>

              <div className="flex shrink-0 flex-wrap items-center gap-2">
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => fireMedicationTrigger(rule, true)}
                  className="whitespace-nowrap"
                >
                  <Send className="h-3 w-3 text-primary" />
                  <span>{isTa ? "சோதனை" : "Test Alert"}</span>
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  aria-pressed={rule.enabled}
                  onClick={() => handleToggleEnabled(rule.id)}
                  className="whitespace-nowrap"
                >
                  {rule.enabled ? (
                    <>
                      <BellOff className="h-3.5 w-3.5 text-muted-foreground" />
                      <span>{isTa ? "நிறுத்து" : "Pause"}</span>
                    </>
                  ) : (
                    <>
                      <Bell className="h-3.5 w-3.5 text-primary" />
                      <span>{isTa ? "இயக்கு" : "Resume"}</span>
                    </>
                  )}
                </Button>
                <button
                  type="button"
                  onClick={() => handleDeleteReminder(rule.id)}
                  aria-label={`Remove reminder for ${rule.remedyName}`}
                  className="inline-flex h-8 w-8 items-center justify-center rounded-[8px] border border-border bg-surface text-muted-foreground transition-colors hover:border-crimson/40 hover:text-crimson cursor-pointer"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}

function describeSchedule(rule: MedicationReminderRule, isTa: boolean): string {
  const times = [
    format12HourTime(rule.time),
    rule.secondTime ? format12HourTime(rule.secondTime) : null,
  ]
    .filter(Boolean)
    .join(" & ");

  if (rule.cadence === "daily") {
    return `${isTa ? "தினசரி" : "Daily"} · ${times}`;
  }
  if (rule.cadence === "weekly") {
    const daysText = WEEKDAY_LABELS.filter((d) => rule.weekDays.includes(d.day))
      .map((d) => (isTa ? d.ta : d.en))
      .join(", ");
    return `${isTa ? "வாராந்திர" : "Weekly"} (${daysText}) · ${times}`;
  }
  return `${isTa ? `ஒவ்வொரு ${rule.customIntervalDays} நாட்களுக்கும்` : `Every ${rule.customIntervalDays} days`} · ${times}`;
}
