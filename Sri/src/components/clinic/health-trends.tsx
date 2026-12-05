import { useId, useMemo, useState } from "react";
import {
  Area,
  AreaChart,
  CartesianGrid,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Activity, HeartPulse, TrendingDown, TrendingUp } from "lucide-react";
import type { Locale } from "@/lib/i18n";
import { getIstTodayString } from "@/lib/clinic-store";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export interface HealthTrendPoint {
  id: string;
  date: string;
  energy: number;
  sleep: number;
  calm: number;
  relief: number;
  note: string;
}

interface HealthTrendsProps {
  entries: HealthTrendPoint[];
  locale?: Locale;
  profileLabel?: string;
  onLogCheckIn?: () => void;
}

type ChartMode = "severity" | "markers";
type TimeframeWindow = "all" | "30d" | "14d";
type MarkerKey = "symptomSeverity" | "energy" | "calm" | "sleep";

interface ChartDatum {
  dateLabel: string;
  fullDate: string;
  symptomSeverity: number;
  energy: number;
  sleep: number;
  calm: number;
  relief: number;
  note: string;
}

interface TooltipPayloadItem {
  dataKey?: string;
  name?: string;
  value?: number;
  color?: string;
  payload?: ChartDatum;
}

interface ClinicalTooltipProps {
  active?: boolean;
  payload?: TooltipPayloadItem[];
  locale: Locale;
}

function formatShortDate(isoDate: string, locale: Locale): string {
  const parsed = new Date(`${isoDate}T00:00:00+05:30`);
  if (Number.isNaN(parsed.getTime())) return isoDate;
  return parsed.toLocaleDateString(locale === "ta" ? "ta-IN" : "en-IN", {
    timeZone: "Asia/Kolkata",
    day: "numeric",
    month: "short",
  });
}

function getSeverityBand(severity: number, isTa: boolean): { label: string; toneClass: string } {
  if (severity <= 3) {
    return {
      label: isTa ? "லேசான நிலை (0–3)" : "Mild Zone (0–3)",
      toneClass: "text-success",
    };
  }
  if (severity <= 6) {
    return {
      label: isTa ? "மிதமான நிலை (4–6)" : "Moderate Zone (4–6)",
      toneClass: "text-warning",
    };
  }
  return {
    label: isTa ? "உயர்ந்த நிலை (7–10)" : "Elevated Zone (7–10)",
    toneClass: "text-crimson",
  };
}

function ClinicalTrendTooltip({ active, payload, locale }: ClinicalTooltipProps) {
  if (!active || !payload || payload.length === 0) return null;
  const datum = payload[0]?.payload;
  if (!datum) return null;
  const isTa = locale === "ta";
  const band = getSeverityBand(datum.symptomSeverity, isTa);

  return (
    <div className="max-w-xs rounded-[10px] border border-border bg-popover p-3 text-xs text-popover-foreground shadow-lg">
      <div className="flex items-center justify-between gap-3 border-b border-border/80 pb-2">
        <span className="tabular-clinical font-mono font-semibold text-foreground">
          {datum.fullDate}
        </span>
        <span className={cn("font-semibold", band.toneClass)}>{band.label}</span>
      </div>

      <div className="mt-2 space-y-1.5">
        {payload.map((entry) => {
          const key = entry.dataKey ?? entry.name ?? "";
          const swatchClass =
            key === "symptomSeverity"
              ? "bg-chart-2"
              : key === "energy"
                ? "bg-chart-1"
                : key === "calm"
                  ? "bg-chart-3"
                  : "bg-chart-4";
          return (
            <div key={key} className="flex items-center justify-between gap-4">
              <span className="inline-flex items-center gap-1.5 text-muted-foreground">
                <span className={cn("h-2 w-2 rounded-full shrink-0", swatchClass)} />
                <span>{entry.name}</span>
              </span>
              <span className="tabular-clinical font-mono font-semibold text-foreground">
                {entry.value ?? "—"} / 10
              </span>
            </div>
          );
        })}
      </div>

      {datum.note && (
        <p className="mt-2.5 border-t border-border/70 pt-2 text-[11px] leading-snug text-muted-foreground">
          {datum.note}
        </p>
      )}
    </div>
  );
}

export function HealthTrends({
  entries,
  locale = "en",
  profileLabel,
  onLogCheckIn,
}: HealthTrendsProps) {
  const isTa = locale === "ta";
  const gradientPrefix = useId().replace(/:/g, "");
  const severityGradientId = `${gradientPrefix}-severity-fill`;
  const energyGradientId = `${gradientPrefix}-energy-fill`;

  const [mode, setMode] = useState<ChartMode>("severity");
  const [timeframe, setTimeframe] = useState<TimeframeWindow>("all");
  const [visibleSeries, setVisibleSeries] = useState<Record<MarkerKey, boolean>>({
    symptomSeverity: true,
    energy: true,
    calm: true,
    sleep: true,
  });

  const sortedEntries = useMemo(
    () => [...entries].sort((a, b) => a.date.localeCompare(b.date)),
    [entries],
  );

  const filteredEntries = useMemo(() => {
    if (timeframe === "all") return sortedEntries;
    const cutoff = getIstTodayString(timeframe === "30d" ? -30 : -14);
    const inRange = sortedEntries.filter((entry) => entry.date >= cutoff);
    return inRange.length > 0 ? inRange : sortedEntries;
  }, [sortedEntries, timeframe]);

  const data: ChartDatum[] = useMemo(() => {
    return filteredEntries.map((e) => ({
      dateLabel: formatShortDate(e.date, locale),
      fullDate: e.date,
      // Lower symptom severity = stronger clinical relief (0 = symptom-free, 10 = severe)
      symptomSeverity: Math.max(0, Math.min(10, 10 - e.relief)),
      energy: e.energy,
      sleep: e.sleep,
      calm: e.calm,
      relief: e.relief,
      note: e.note,
    }));
  }, [filteredEntries, locale]);

  const firstPoint = data[0];
  const latestPoint = data[data.length - 1];
  const severityDelta =
    firstPoint && latestPoint ? latestPoint.symptomSeverity - firstPoint.symptomSeverity : 0;
  const energyDelta = firstPoint && latestPoint ? latestPoint.energy - firstPoint.energy : 0;
  const peakSeverity = data.reduce((acc, item) => Math.max(acc, item.symptomSeverity), 0);
  const currentBand = latestPoint ? getSeverityBand(latestPoint.symptomSeverity, isTa) : null;

  const toggleSeries = (key: MarkerKey) => {
    setVisibleSeries((prev) => {
      const next = { ...prev, [key]: !prev[key] };
      // Ensure at least one series remains visible
      const activeCount = Object.values(next).filter(Boolean).length;
      if (activeCount === 0) return prev;
      return next;
    });
  };

  const markerLegendItems: readonly {
    key: MarkerKey;
    label: string;
    swatchClass: string;
    shownInSeverityMode: boolean;
  }[] = [
    {
      key: "symptomSeverity",
      label: isTa ? "அறிகுறி தீவிரம்" : "Symptom Severity",
      swatchClass: "bg-chart-2",
      shownInSeverityMode: true,
    },
    {
      key: "energy",
      label: isTa ? "ஆற்றல் & உற்சாகம்" : "Energy & Vitality",
      swatchClass: "bg-chart-1",
      shownInSeverityMode: true,
    },
    {
      key: "calm",
      label: isTa ? "மன அமைதி" : "Emotional Calm",
      swatchClass: "bg-chart-3",
      shownInSeverityMode: false,
    },
    {
      key: "sleep",
      label: isTa ? "உறக்கத் தரம்" : "Sleep Quality",
      swatchClass: "bg-chart-4",
      shownInSeverityMode: false,
    },
  ];

  return (
    <section
      id="health-trends"
      aria-label={isTa ? "ஆரோக்கிய போக்குகள்" : "Health Trends"}
      className="clinical-hairline-card p-5 sm:p-6"
    >
      <div className="flex flex-col justify-between gap-4 border-b border-border pb-4 lg:flex-row lg:items-center">
        <div>
          <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-primary">
            <Activity className="h-3.5 w-3.5 shrink-0" />
            <span>{isTa ? "ஆரோக்கிய போக்குகள்" : "Health Trends"}</span>
            <span aria-hidden="true" className="text-border">
              ·
            </span>
            <span className="font-normal text-muted-foreground">
              {profileLabel
                ? isTa
                  ? `${profileLabel} · வரலாற்று அறிகுறி குறியீடுகள்`
                  : `${profileLabel} · Historical Symptom Markers`
                : isTa
                  ? "வரலாற்று அறிகுறி குறியீடுகள்"
                  : "Historical Symptom Markers"}
            </span>
          </div>
          <h3 className="mt-1 font-display text-lg font-bold text-foreground">
            {mode === "severity"
              ? isTa
                ? "காலப்போக்கில் அறிகுறி தீவிரம்"
                : "Symptom Severity Over Time"
              : isTa
                ? "அனைத்து உடல்நல குறியீடுகள்"
                : "All Constitutional Markers Over Time"}
          </h3>
          <p className="text-xs text-muted-foreground">
            {mode === "severity"
              ? isTa
                ? "குறைந்த மதிப்புகள் சிறந்த நிவாரணத்தைக் குறிக்கின்றன (0 = அறிகுறியற்றது, 10 = தீவிரம்)."
                : "Lower severity scores indicate progressive constitutional relief (0 = clear, 10 = severe)."
              : isTa
                ? "பதிவுசெய்யப்பட்ட பரிசோதனைகளில் அறிகுறி தீவிரம், ஆற்றல், மன அமைதி மற்றும் உறக்கத்தை ஒப்பிடுங்கள்."
                : "Compare Symptom Severity against Energy, Emotional Calm, and Sleep Quality across logs."}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 self-start lg:self-auto">
          {/* Timeframe Selector */}
          <div
            role="radiogroup"
            aria-label={isTa ? "கால வரம்பு" : "Chart timeframe"}
            className="inline-flex items-center rounded-[8px] border border-border bg-surface p-0.5"
          >
            {(
              [
                { value: "all", en: "All", ta: "அனைத்தும்" },
                { value: "30d", en: "30d", ta: "30 நா" },
                { value: "14d", en: "14d", ta: "14 நா" },
              ] as const
            ).map((opt) => (
              <button
                key={opt.value}
                type="button"
                role="radio"
                aria-checked={timeframe === opt.value}
                onClick={() => setTimeframe(opt.value)}
                className={cn(
                  "h-8 rounded-[6px] px-2.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                  timeframe === opt.value
                    ? "border border-border/80 bg-card text-foreground shadow-xs"
                    : "text-muted-foreground hover:text-foreground",
                )}
              >
                {isTa ? opt.ta : opt.en}
              </button>
            ))}
          </div>

          {/* Chart Mode Tabs */}
          <div
            role="tablist"
            aria-label={isTa ? "வரைபடக் காட்சி" : "Health trends chart view"}
            className="inline-flex items-center rounded-[8px] border border-border bg-surface p-0.5"
          >
            <button
              type="button"
              role="tab"
              aria-selected={mode === "severity"}
              onClick={() => setMode("severity")}
              className={cn(
                "h-8 rounded-[6px] px-3 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                mode === "severity"
                  ? "border border-border/80 bg-card text-foreground shadow-xs"
                  : "text-muted-foreground hover:text-foreground",
              )}
            >
              {isTa ? "அறிகுறி தீவிரம்" : "Symptom Severity"}
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === "markers"}
              onClick={() => setMode("markers")}
              className={cn(
                "h-8 rounded-[6px] px-3 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                mode === "markers"
                  ? "border border-border/80 bg-card text-foreground shadow-xs"
                  : "text-muted-foreground hover:text-foreground",
              )}
            >
              {isTa ? "அனைத்து குறியீடுகள்" : "All Markers"}
            </button>
          </div>
        </div>
      </div>

      {/* Key Longitudinal Delta Readouts */}
      <div className="mt-4 grid gap-3 sm:grid-cols-3">
        <div className="rounded-[10px] border border-border bg-surface/65 px-3.5 py-2.5">
          <div className="flex items-center justify-between gap-2 text-[11px] text-muted-foreground">
            <span>{isTa ? "தற்போதைய அறிகுறி தீவிரம்" : "Current Symptom Severity"}</span>
            {currentBand && (
              <span className={cn("font-semibold", currentBand.toneClass)}>
                {currentBand.label}
              </span>
            )}
          </div>
          <div className="mt-1 flex items-baseline justify-between gap-2">
            <span className="tabular-clinical text-lg font-bold text-foreground">
              {latestPoint ? `${latestPoint.symptomSeverity} / 10` : "—"}
            </span>
            <span
              className={cn(
                "tabular-clinical inline-flex items-center gap-1 text-[11px] font-semibold",
                severityDelta <= 0 ? "text-success" : "text-crimson",
              )}
            >
              {severityDelta <= 0 ? (
                <TrendingDown className="h-3.5 w-3.5" />
              ) : (
                <TrendingUp className="h-3.5 w-3.5" />
              )}
              {severityDelta === 0
                ? isTa
                  ? "நிலையானது"
                  : "Steady"
                : `${severityDelta > 0 ? "+" : ""}${severityDelta} ${isTa ? "மாற்றம்" : "vs baseline"}`}
            </span>
          </div>
        </div>

        <div className="rounded-[10px] border border-border bg-surface/65 px-3.5 py-2.5">
          <span className="block text-[11px] text-muted-foreground">
            {isTa ? "ஆற்றல் & உற்சாகம்" : "Energy & Vitality"}
          </span>
          <div className="mt-1 flex items-baseline justify-between gap-2">
            <span className="tabular-clinical text-lg font-bold text-foreground">
              {latestPoint ? `${latestPoint.energy} / 10` : "—"}
            </span>
            <span
              className={cn(
                "tabular-clinical inline-flex items-center gap-1 text-[11px] font-semibold",
                energyDelta >= 0 ? "text-success" : "text-crimson",
              )}
            >
              <TrendingUp className="h-3.5 w-3.5" />
              {energyDelta === 0
                ? isTa
                  ? "நிலையானது"
                  : "Steady"
                : `${energyDelta > 0 ? "+" : ""}${energyDelta} pts`}
            </span>
          </div>
        </div>

        <div className="rounded-[10px] border border-border bg-surface/65 px-3.5 py-2.5">
          <span className="block text-[11px] text-muted-foreground">
            {isTa ? "உச்ச தீவிரம் · பதிவுகள்" : "Peak Severity · Check-Ins"}
          </span>
          <div className="mt-1 flex items-baseline justify-between gap-2">
            <span className="tabular-clinical text-lg font-bold text-primary">
              {data.length > 0 ? `${peakSeverity} / 10` : "—"}
            </span>
            <span className="tabular-clinical font-mono text-[11px] text-muted-foreground">
              {data.length} {isTa ? "பதிவுகள்" : data.length === 1 ? "log" : "logs"}
            </span>
          </div>
        </div>
      </div>

      {/* Recharts Visualization Mapped Strictly to Theme CSS Variables */}
      {data.length === 0 ? (
        <div className="mt-5 flex flex-col items-center justify-center rounded-[10px] border border-dashed border-border bg-surface/40 px-4 py-10 text-center">
          <HeartPulse className="h-6 w-6 text-primary" />
          <p className="mt-2 font-display text-sm font-bold text-foreground">
            {isTa ? "இன்னும் அறிகுறி பதிவுகள் இல்லை" : "No symptom severity markers recorded yet"}
          </p>
          <p className="mt-1 max-w-sm text-xs text-muted-foreground">
            {isTa
              ? "உங்கள் அறிகுறி முன்னேற்றத்தை வரைபடத்தில் காண முதல் நலப் பதிவை சேர்க்கவும்."
              : "Record your first wellness check-in to plot historical symptom severity and constitutional markers."}
          </p>
          {onLogCheckIn && (
            <Button size="sm" onClick={onLogCheckIn} className="mt-4">
              <HeartPulse className="h-3.5 w-3.5" />
              <span>{isTa ? "நலப் பதிவை சேர்" : "Log First Check-In"}</span>
            </Button>
          )}
        </div>
      ) : (
        <div className="mt-5 h-64 w-full sm:h-72">
          <ResponsiveContainer width="100%" height="100%">
            {mode === "severity" ? (
              <AreaChart data={data} margin={{ top: 14, right: 16, left: -16, bottom: 2 }}>
                <defs>
                  <linearGradient id={severityGradientId} x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="var(--chart-2)" stopOpacity={0.28} />
                    <stop offset="95%" stopColor="var(--chart-2)" stopOpacity={0.02} />
                  </linearGradient>
                  <linearGradient id={energyGradientId} x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="var(--chart-1)" stopOpacity={0.22} />
                    <stop offset="95%" stopColor="var(--chart-1)" stopOpacity={0.02} />
                  </linearGradient>
                </defs>
                <CartesianGrid
                  strokeDasharray="3 3"
                  vertical={false}
                  stroke="var(--border)"
                  strokeOpacity={0.8}
                />
                <XAxis
                  dataKey="dateLabel"
                  tick={{ fill: "var(--muted-foreground)", fontSize: 11 }}
                  axisLine={{ stroke: "var(--border)" }}
                  tickLine={false}
                />
                <YAxis
                  domain={[0, 10]}
                  ticks={[0, 2, 4, 6, 8, 10]}
                  tick={{ fill: "var(--muted-foreground)", fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                />
                <ReferenceLine
                  y={3}
                  stroke="var(--success)"
                  strokeDasharray="4 4"
                  strokeOpacity={0.75}
                  label={{
                    value: isTa ? "லேசான இலக்கு (≤3)" : "Target Mild Relief (≤3)",
                    position: "insideTopRight",
                    fill: "var(--success)",
                    fontSize: 10,
                  }}
                />
                <Tooltip content={<ClinicalTrendTooltip locale={locale} />} />
                {visibleSeries.symptomSeverity && (
                  <Area
                    type="monotone"
                    dataKey="symptomSeverity"
                    name={isTa ? "அறிகுறி தீவிரம்" : "Symptom Severity"}
                    stroke="var(--chart-2)"
                    strokeWidth={2.5}
                    fill={`url(#${severityGradientId})`}
                    dot={{ r: 4, fill: "var(--card)", stroke: "var(--chart-2)", strokeWidth: 2 }}
                    activeDot={{ r: 6, fill: "var(--chart-2)" }}
                  />
                )}
                {visibleSeries.energy && (
                  <Area
                    type="monotone"
                    dataKey="energy"
                    name={isTa ? "ஆற்றல் & உற்சாகம்" : "Energy & Vitality"}
                    stroke="var(--chart-1)"
                    strokeWidth={2}
                    fill={`url(#${energyGradientId})`}
                    dot={{ r: 3.5, fill: "var(--card)", stroke: "var(--chart-1)", strokeWidth: 2 }}
                    activeDot={{ r: 5, fill: "var(--chart-1)" }}
                  />
                )}
              </AreaChart>
            ) : (
              <LineChart data={data} margin={{ top: 14, right: 16, left: -16, bottom: 2 }}>
                <CartesianGrid
                  strokeDasharray="3 3"
                  vertical={false}
                  stroke="var(--border)"
                  strokeOpacity={0.8}
                />
                <XAxis
                  dataKey="dateLabel"
                  tick={{ fill: "var(--muted-foreground)", fontSize: 11 }}
                  axisLine={{ stroke: "var(--border)" }}
                  tickLine={false}
                />
                <YAxis
                  domain={[0, 10]}
                  ticks={[0, 2, 4, 6, 8, 10]}
                  tick={{ fill: "var(--muted-foreground)", fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                />
                <ReferenceLine
                  y={3}
                  stroke="var(--success)"
                  strokeDasharray="4 4"
                  strokeOpacity={0.65}
                />
                <Tooltip content={<ClinicalTrendTooltip locale={locale} />} />
                {visibleSeries.symptomSeverity && (
                  <Line
                    type="monotone"
                    dataKey="symptomSeverity"
                    name={isTa ? "அறிகுறி தீவிரம்" : "Symptom Severity"}
                    stroke="var(--chart-2)"
                    strokeWidth={2.5}
                    dot={{ r: 3.5, fill: "var(--card)", stroke: "var(--chart-2)", strokeWidth: 2 }}
                    activeDot={{ r: 6, fill: "var(--chart-2)" }}
                  />
                )}
                {visibleSeries.energy && (
                  <Line
                    type="monotone"
                    dataKey="energy"
                    name={isTa ? "ஆற்றல் & உற்சாகம்" : "Energy & Vitality"}
                    stroke="var(--chart-1)"
                    strokeWidth={2}
                    dot={{ r: 3.5, fill: "var(--card)", stroke: "var(--chart-1)", strokeWidth: 2 }}
                    activeDot={{ r: 5, fill: "var(--chart-1)" }}
                  />
                )}
                {visibleSeries.calm && (
                  <Line
                    type="monotone"
                    dataKey="calm"
                    name={isTa ? "மன அமைதி" : "Emotional Calm"}
                    stroke="var(--chart-3)"
                    strokeWidth={2}
                    dot={{ r: 3.5, fill: "var(--card)", stroke: "var(--chart-3)", strokeWidth: 2 }}
                    activeDot={{ r: 5, fill: "var(--chart-3)" }}
                  />
                )}
                {visibleSeries.sleep && (
                  <Line
                    type="monotone"
                    dataKey="sleep"
                    name={isTa ? "உறக்கத் தரம்" : "Sleep Quality"}
                    stroke="var(--chart-4)"
                    strokeWidth={2}
                    dot={{ r: 3.5, fill: "var(--card)", stroke: "var(--chart-4)", strokeWidth: 2 }}
                    activeDot={{ r: 5, fill: "var(--chart-4)" }}
                  />
                )}
              </LineChart>
            )}
          </ResponsiveContainer>
        </div>
      )}

      {/* Interactive Theme-Mapped Series Legend */}
      <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-border/70 pt-3 text-xs">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          {markerLegendItems
            .filter((item) => mode === "markers" || item.shownInSeverityMode)
            .map((item) => {
              const active = visibleSeries[item.key];
              return (
                <button
                  key={item.key}
                  type="button"
                  aria-pressed={active}
                  onClick={() => toggleSeries(item.key)}
                  className={cn(
                    "inline-flex items-center gap-1.5 rounded-[6px] px-1.5 py-0.5 text-xs transition-opacity cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                    active
                      ? "font-medium text-foreground opacity-100"
                      : "text-muted-foreground line-through opacity-50 hover:opacity-80",
                  )}
                >
                  <span className={cn("h-2.5 w-2.5 rounded-full shrink-0", item.swatchClass)} />
                  <span>{item.label}</span>
                </button>
              );
            })}
        </div>
        <span className="text-[11px] text-muted-foreground">
          {isTa ? "குறியீடுகளை மறைக்க/காட்ட கிளிக் செய்யவும்" : "Click markers to toggle series"}
        </span>
      </div>
    </section>
  );
}
