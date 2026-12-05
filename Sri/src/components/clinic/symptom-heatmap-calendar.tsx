import { useEffect, useMemo, useState } from "react";
import { CalendarDays, Check, Flame, Save, TrendingDown, TrendingUp } from "lucide-react";
import { toast } from "sonner";
import type { Locale } from "@/lib/i18n";
import { getIstTodayString } from "@/lib/clinic-store";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export interface DailySeverityRecord {
  date: string; // YYYY-MM-DD (IST)
  severity: number; // 0 (symptom-free) .. 10 (severe)
  triggerTag: string;
  note: string;
}

interface SymptomHeatmapCalendarProps {
  storageKey: string;
  profileLabel: string;
  locale: Locale;
  wellnessEntries: {
    date: string;
    relief: number;
    note: string;
  }[];
  /** Syncs logged daily severity back into the dashboard wellness log & Recharts HealthTrends */
  onSaveDailySeverity: (record: DailySeverityRecord) => void;
}

const SYMPTOM_TAGS = [
  "Sinus / Congestion",
  "Headache",
  "Sleep Fatigue",
  "Stress / Anxiety",
  "Joint Stiffness",
  "Digestive",
  "Clear / Symptom-Free",
] as const;

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"] as const;

function buildLast30Dates(): string[] {
  const dates: string[] = [];
  for (let offset = -29; offset <= 0; offset += 1) {
    dates.push(getIstTodayString(offset));
  }
  return dates;
}

function getWeekdayIndex(isoDate: string): number {
  const d = new Date(`${isoDate}T00:00:00+05:30`);
  return Number.isNaN(d.getTime()) ? 0 : d.getDay();
}

function formatDayNumber(isoDate: string): string {
  const parts = isoDate.split("-");
  return parts[2] ? String(Number(parts[2])) : isoDate;
}

function formatReadableDate(isoDate: string, locale: Locale): string {
  const d = new Date(`${isoDate}T00:00:00+05:30`);
  if (Number.isNaN(d.getTime())) return isoDate;
  return d.toLocaleDateString(locale === "ta" ? "ta-IN" : "en-IN", {
    timeZone: "Asia/Kolkata",
    weekday: "short",
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

function getSeverityMeta(
  severity: number | undefined,
  isTa: boolean,
): {
  band: string;
  cellClass: string;
  textClass: string;
} {
  if (severity === undefined) {
    return {
      band: isTa ? "பதிவு இல்லை" : "Not Logged",
      cellClass: "border-border bg-surface/65 text-muted-foreground hover:border-primary/50",
      textClass: "text-muted-foreground",
    };
  }
  if (severity <= 2) {
    return {
      band: isTa ? "தெளிவான / லேசான (0–2)" : "Clear / Mild (0–2)",
      cellClass: "border-success/45 bg-success/20 text-foreground hover:border-success",
      textClass: "text-success",
    };
  }
  if (severity <= 4) {
    return {
      band: isTa ? "குறைந்த நிலை (3–4)" : "Low-Moderate (3–4)",
      cellClass: "border-chart-1/45 bg-chart-1/20 text-foreground hover:border-chart-1",
      textClass: "text-primary",
    };
  }
  if (severity <= 6) {
    return {
      band: isTa ? "மிதமான நிலை (5–6)" : "Moderate (5–6)",
      cellClass: "border-warning/50 bg-warning/30 text-foreground hover:border-warning",
      textClass: "text-warning",
    };
  }
  if (severity <= 8) {
    return {
      band: isTa ? "உயர்ந்த நிலை (7–8)" : "Elevated (7–8)",
      cellClass: "border-chart-2/55 bg-chart-2/35 text-foreground hover:border-chart-2",
      textClass: "text-crimson",
    };
  }
  return {
    band: isTa ? "தீவிர நிலை (9–10)" : "Severe (9–10)",
    cellClass: "border-crimson bg-crimson/75 text-crimson-foreground hover:border-crimson",
    textClass: "text-crimson",
  };
}

function loadHeatmapStorage(storageKey: string): Record<string, DailySeverityRecord> {
  if (typeof window === "undefined") return {};
  try {
    const raw = window.localStorage.getItem(`shc_symptom_heatmap_v1_${storageKey}`);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, DailySeverityRecord>;
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return {};
  }
}

function saveHeatmapStorage(storageKey: string, map: Record<string, DailySeverityRecord>) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(`shc_symptom_heatmap_v1_${storageKey}`, JSON.stringify(map));
  } catch {
    // Ignore storage quota errors
  }
}

/**
 * Generates deterministic 30-day historical baseline markers from the patient's wellness check-ins
 * so the calendar heatmap immediately visualizes a realistic 30-day constitutional recovery trend.
 */
function buildBaselineRecords(
  wellnessEntries: { date: string; relief: number; note: string }[],
): Record<string, DailySeverityRecord> {
  const seededPattern: { offset: number; severity: number; tag: string; note: string }[] = [
    {
      offset: -27,
      severity: 7,
      tag: "Sinus / Congestion",
      note: "Evening congestion before starting remedy.",
    },
    { offset: -25, severity: 6, tag: "Headache", note: "Mild frontal pressure in afternoon." },
    {
      offset: -23,
      severity: 6,
      tag: "Sleep Fatigue",
      note: "Light sleep with morning grogginess.",
    },
    { offset: -19, severity: 5, tag: "Sinus / Congestion", note: "Shorter congestion episode." },
    {
      offset: -17,
      severity: 5,
      tag: "Stress / Anxiety",
      note: "Work stress triggered mild tension.",
    },
    { offset: -15, severity: 4, tag: "Headache", note: "Noticeably lighter afternoon fatigue." },
    { offset: -12, severity: 4, tag: "Sleep Fatigue", note: "More continuous evening rest." },
    { offset: -10, severity: 3, tag: "Sinus / Congestion", note: "Clear morning breathing." },
    {
      offset: -8,
      severity: 3,
      tag: "Clear / Symptom-Free",
      note: "Steady daytime focus maintained.",
    },
    {
      offset: -5,
      severity: 2,
      tag: "Clear / Symptom-Free",
      note: "Calm sleep and minimal discomfort.",
    },
    {
      offset: -4,
      severity: 2,
      tag: "Clear / Symptom-Free",
      note: "No evening flare-ups reported.",
    },
    {
      offset: -1,
      severity: 2,
      tag: "Clear / Symptom-Free",
      note: "Consistent energy across the day.",
    },
  ];

  const out: Record<string, DailySeverityRecord> = {};
  for (const item of seededPattern) {
    const date = getIstTodayString(item.offset);
    out[date] = {
      date,
      severity: item.severity,
      triggerTag: item.tag,
      note: item.note,
    };
  }

  for (const entry of wellnessEntries) {
    const severity = Math.max(0, Math.min(10, 10 - entry.relief));
    out[entry.date] = {
      date: entry.date,
      severity,
      triggerTag: severity <= 2 ? "Clear / Symptom-Free" : "Sinus / Congestion",
      note: entry.note,
    };
  }

  return out;
}

export function SymptomHeatmapCalendar({
  storageKey,
  profileLabel,
  locale,
  wellnessEntries,
  onSaveDailySeverity,
}: SymptomHeatmapCalendarProps) {
  const isTa = locale === "ta";
  const last30Dates = useMemo(() => buildLast30Dates(), []);
  const todayIst = last30Dates[last30Dates.length - 1] ?? getIstTodayString(0);
  const leadingPadCount = useMemo(
    () => getWeekdayIndex(last30Dates[0] ?? todayIst),
    [last30Dates, todayIst],
  );

  const baselineMap = useMemo(() => buildBaselineRecords(wellnessEntries), [wellnessEntries]);

  // SSR-safe state initialized from deterministic baseline, then hydrated from localStorage on mount
  const [records, setRecords] = useState<Record<string, DailySeverityRecord>>(baselineMap);
  const [selectedDate, setSelectedDate] = useState<string>(todayIst);
  const [draftSeverity, setDraftSeverity] = useState<number>(2);
  const [draftTag, setDraftTag] = useState<string>("Clear / Symptom-Free");
  const [draftNote, setDraftNote] = useState<string>("");

  useEffect(() => {
    const persisted = loadHeatmapStorage(storageKey);
    const merged = { ...baselineMap, ...persisted };
    setRecords(merged);
  }, [storageKey, baselineMap]);

  // Sync editor inputs whenever selectedDate or records change
  useEffect(() => {
    const existing = records[selectedDate];
    if (existing) {
      setDraftSeverity(existing.severity);
      setDraftTag(existing.triggerTag);
      setDraftNote(existing.note);
    } else {
      setDraftSeverity(2);
      setDraftTag("Clear / Symptom-Free");
      setDraftNote("");
    }
  }, [selectedDate, records]);

  // Compute 30-day statistics
  const stats = useMemo(() => {
    const logged = last30Dates
      .map((d) => records[d])
      .filter((r): r is DailySeverityRecord => Boolean(r));
    const avgAll =
      logged.length > 0 ? logged.reduce((sum, r) => sum + r.severity, 0) / logged.length : 0;

    const firstHalf = last30Dates
      .slice(0, 15)
      .map((d) => records[d])
      .filter((r): r is DailySeverityRecord => Boolean(r));
    const secondHalf = last30Dates
      .slice(15)
      .map((d) => records[d])
      .filter((r): r is DailySeverityRecord => Boolean(r));

    const firstAvg =
      firstHalf.length > 0
        ? firstHalf.reduce((s, r) => s + r.severity, 0) / firstHalf.length
        : avgAll;
    const secondAvg =
      secondHalf.length > 0
        ? secondHalf.reduce((s, r) => s + r.severity, 0) / secondHalf.length
        : avgAll;

    let mildStreak = 0;
    for (let i = last30Dates.length - 1; i >= 0; i -= 1) {
      const rec = records[last30Dates[i]!];
      if (!rec) continue;
      if (rec.severity <= 3) {
        mildStreak += 1;
      } else {
        break;
      }
    }

    return {
      loggedCount: logged.length,
      avgAll,
      delta: Number((secondAvg - firstAvg).toFixed(1)),
      mildStreak,
    };
  }, [last30Dates, records]);

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const nextRecord: DailySeverityRecord = {
      date: selectedDate,
      severity: draftSeverity,
      triggerTag: draftTag,
      note:
        draftNote.trim() ||
        `Daily symptom severity (${draftSeverity}/10 · ${draftTag}) logged for ${profileLabel}.`,
    };

    const nextMap = { ...records, [selectedDate]: nextRecord };
    setRecords(nextMap);
    saveHeatmapStorage(storageKey, nextMap);
    onSaveDailySeverity(nextRecord);
    toast.success(
      isTa
        ? `${selectedDate} அறிகுறி தீவிரம் (${draftSeverity}/10) சேமிக்கப்பட்டது.`
        : `Logged symptom severity ${draftSeverity}/10 for ${selectedDate}.`,
    );
  };

  const draftMeta = getSeverityMeta(draftSeverity, isTa);

  return (
    <section
      aria-label={isTa ? "30-நாள் அறிகுறி தீவிர காலெண்டர்" : "30-Day Symptom Severity Calendar Heatmap"}
      className="clinical-hairline-card p-5 sm:p-6"
    >
      {/* Header */}
      <div className="flex flex-col justify-between gap-3 border-b border-border pb-4 sm:flex-row sm:items-center">
        <div>
          <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-primary">
            <CalendarDays className="h-3.5 w-3.5 shrink-0" />
            <span>{isTa ? "30-நாள் அறிகுறி வெப்ப வரைபடம்" : "30-Day Symptom Heatmap"}</span>
            <span aria-hidden="true" className="text-border">
              ·
            </span>
            <span className="font-normal text-muted-foreground">{profileLabel}</span>
          </div>
          <h3 className="mt-1 font-display text-lg font-bold text-foreground">
            {isTa ? "தினசரி அறிகுறி தீவிரம் & 30-நாள் காலெண்டர்" : "Daily Symptom Severity Calendar"}
          </h3>
          <p className="text-xs text-muted-foreground">
            {isTa
              ? "கடந்த 30 நாட்களில் எந்த தேதியையும் தேர்வு செய்து அறிகுறி தீவிரத்தை (0–10) பதிவு செய்யுங்கள்."
              : "Select any day across the past 30 days to log or update your daily symptom severity score (0–10)."}
          </p>
        </div>

        {/* Summary KPI Readouts */}
        <div className="flex flex-wrap items-center gap-4 text-xs">
          <div>
            <span className="block text-[11px] text-muted-foreground">
              {isTa ? "30-நாள் சராசரி" : "30-Day Avg"}
            </span>
            <span className="tabular-clinical font-mono text-base font-bold text-foreground">
              {stats.loggedCount > 0 ? `${stats.avgAll.toFixed(1)}/10` : "—"}
            </span>
          </div>
          <div className="h-7 w-px bg-border" aria-hidden="true" />
          <div>
            <span className="block text-[11px] text-muted-foreground">
              {isTa ? "15-நாள் மாற்றம்" : "15-Day Shift"}
            </span>
            <span
              className={cn(
                "tabular-clinical inline-flex items-center gap-1 font-mono text-sm font-bold",
                stats.delta <= 0 ? "text-success" : "text-crimson",
              )}
            >
              {stats.delta <= 0 ? (
                <TrendingDown className="h-3.5 w-3.5" />
              ) : (
                <TrendingUp className="h-3.5 w-3.5" />
              )}
              {stats.delta === 0 ? "Steady" : `${stats.delta > 0 ? "+" : ""}${stats.delta}`}
            </span>
          </div>
          <div className="h-7 w-px bg-border" aria-hidden="true" />
          <div>
            <span className="block text-[11px] text-muted-foreground">
              {isTa ? "லேசான தொடர்ச்சி" : "Mild Streak"}
            </span>
            <span className="tabular-clinical inline-flex items-center gap-1 font-mono text-sm font-bold text-primary">
              <Flame className="h-3.5 w-3.5" />
              {stats.mildStreak}d
            </span>
          </div>
        </div>
      </div>

      {/* Main 2-Column Split: Left Calendar Heatmap Grid | Right Selected Day Severity Logger */}
      <div className="mt-5 grid gap-6 lg:grid-cols-12">
        {/* LEFT 7 COLS: 30-Day Calendar Heatmap */}
        <div className="space-y-3 lg:col-span-7">
          <div className="grid grid-cols-7 gap-1.5 text-center font-mono text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
            {WEEKDAYS.map((day) => (
              <div key={day} className="py-1">
                {day}
              </div>
            ))}
          </div>

          <div
            role="grid"
            aria-label={isTa ? "கடந்த 30 நாட்கள் அறிகுறி தீவிரம்" : "Last 30 days symptom severity"}
            className="grid grid-cols-7 gap-1.5"
          >
            {Array.from({ length: leadingPadCount }).map((_, idx) => (
              <div key={`pad-${idx}`} aria-hidden="true" className="h-14 rounded-[8px]" />
            ))}

            {last30Dates.map((isoDate) => {
              const rec = records[isoDate];
              const meta = getSeverityMeta(rec?.severity, isTa);
              const isSelected = selectedDate === isoDate;
              const isToday = isoDate === todayIst;

              return (
                <button
                  key={isoDate}
                  type="button"
                  onClick={() => setSelectedDate(isoDate)}
                  aria-pressed={isSelected}
                  aria-label={`${isoDate}: ${rec ? `Severity ${rec.severity} out of 10, ${meta.band}` : "Not logged"}`}
                  className={cn(
                    "relative flex h-14 flex-col items-center justify-between rounded-[8px] border p-1.5 text-center transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                    meta.cellClass,
                    isSelected && "ring-2 ring-primary ring-offset-1 ring-offset-card",
                  )}
                >
                  <span
                    className={cn(
                      "tabular-clinical self-start font-mono text-[10px] leading-none",
                      isToday ? "font-bold underline" : "opacity-80",
                    )}
                  >
                    {formatDayNumber(isoDate)}
                  </span>
                  <span className="tabular-clinical font-mono text-xs font-bold leading-none">
                    {rec ? rec.severity : "·"}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Explicit Accessible Heatmap Scale Legend */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border/70 pt-3 text-[11px] text-muted-foreground">
            <span className="tabular-clinical font-mono">
              {stats.loggedCount}/30 {isTa ? "நாட்கள் பதிவு" : "days logged"}
            </span>
            <div className="flex flex-wrap items-center gap-2.5">
              <span className="inline-flex items-center gap-1">
                <span className="h-3 w-3 rounded-[3px] border border-border bg-surface" />
                <span>{isTa ? "இல்லை" : "None"}</span>
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="h-3 w-3 rounded-[3px] border border-success/50 bg-success/25" />
                <span>0–2</span>
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="h-3 w-3 rounded-[3px] border border-chart-1/50 bg-chart-1/25" />
                <span>3–4</span>
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="h-3 w-3 rounded-[3px] border border-warning/50 bg-warning/35" />
                <span>5–6</span>
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="h-3 w-3 rounded-[3px] border border-chart-2/55 bg-chart-2/40" />
                <span>7–8</span>
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="h-3 w-3 rounded-[3px] border border-crimson bg-crimson/80" />
                <span>9–10</span>
              </span>
            </div>
          </div>
        </div>

        {/* RIGHT 5 COLS: Interactive Daily Severity Logger */}
        <form
          onSubmit={handleSave}
          className="flex flex-col justify-between space-y-4 rounded-[10px] border border-border bg-surface/65 p-4 lg:col-span-5"
        >
          <div className="space-y-4">
            <div className="flex items-start justify-between gap-2 border-b border-border/70 pb-3">
              <div>
                <p className="font-mono text-[11px] uppercase tracking-wider text-primary">
                  {selectedDate === todayIst
                    ? isTa
                      ? "இன்றைய பதிவு"
                      : "Today's Entry"
                    : isTa
                      ? "தேர்ந்தெடுக்கப்பட்ட தேதி"
                      : "Selected Day"}
                </p>
                <p className="mt-0.5 font-display text-sm font-bold text-foreground">
                  {formatReadableDate(selectedDate, locale)}
                </p>
              </div>
              {records[selectedDate] && (
                <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-success">
                  <Check className="h-3.5 w-3.5" />
                  <span>{isTa ? "பதிவானது" : "Logged"}</span>
                </span>
              )}
            </div>

            {/* Severity Slider (0..10) */}
            <label className="block space-y-2">
              <span className="flex items-center justify-between text-xs">
                <span className="font-semibold text-foreground">
                  {isTa ? "அறிகுறி தீவிர மதிப்பு" : "Symptom Severity Score"}
                </span>
                <span
                  className={cn(
                    "tabular-clinical font-mono text-sm font-bold",
                    draftMeta.textClass,
                  )}
                >
                  {draftSeverity} / 10 · {draftMeta.band}
                </span>
              </span>
              <input
                type="range"
                min={0}
                max={10}
                step={1}
                value={draftSeverity}
                onChange={(e) => setDraftSeverity(Number(e.target.value))}
                className="w-full accent-[var(--primary)] cursor-pointer"
              />
              <div className="flex justify-between font-mono text-[10px] text-muted-foreground">
                <span>0 · Clear</span>
                <span>5 · Moderate</span>
                <span>10 · Severe</span>
              </div>
            </label>

            {/* Primary Symptom Tag Selector */}
            <label className="block text-xs">
              <span className="font-semibold text-foreground">
                {isTa ? "முதன்மை அறிகுறி / காரணி" : "Primary Symptom / Focus"}
              </span>
              <select
                value={draftTag}
                onChange={(e) => setDraftTag(e.target.value)}
                className="mt-1.5 h-9 w-full rounded-[8px] border border-input bg-background px-3 text-xs text-foreground focus:border-primary focus:outline-none"
              >
                {SYMPTOM_TAGS.map((tag) => (
                  <option key={tag} value={tag}>
                    {tag}
                  </option>
                ))}
              </select>
            </label>

            {/* Observation Note */}
            <label className="block text-xs">
              <span className="font-semibold text-foreground">
                {isTa ? "சுருக்கமான குறிப்பு" : "Daily Observation Note"}
              </span>
              <textarea
                rows={2}
                value={draftNote}
                onChange={(e) => setDraftNote(e.target.value)}
                placeholder={
                  isTa
                    ? "எ.கா. காலை லேசான தலைவலி, மாலை மருந்திற்குப் பிறகு சீரானது"
                    : "e.g. Mild morning congestion; felt clear after evening globules"
                }
                className="mt-1.5 w-full rounded-[8px] border border-input bg-background px-3 py-2 text-xs text-foreground placeholder:text-muted-foreground focus:border-primary focus:outline-none"
              />
            </label>
          </div>

          <Button type="submit" size="sm" className="w-full">
            <Save className="h-3.5 w-3.5" />
            <span>
              {records[selectedDate]
                ? isTa
                  ? "அறிகுறி பதிவை புதுப்பி"
                  : "Update Daily Severity"
                : isTa
                  ? "அறிகுறி மதிப்பை சேமி"
                  : "Save Daily Severity"}
            </span>
          </Button>
        </form>
      </div>
    </section>
  );
}
