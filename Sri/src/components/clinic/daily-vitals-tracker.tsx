import { useEffect, useMemo, useState } from "react";
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Activity, FileDown, HeartPulse, Plus, Scale, Thermometer } from "lucide-react";
import { toast } from "sonner";
import type { Locale } from "@/lib/i18n";
import { getIstTodayString } from "@/lib/clinic-store";
import {
  getSeedVitalsEntries,
  loadVitalsEntries,
  saveVitalsEntries,
  type DailyVitalsEntry,
} from "@/lib/daily-vitals";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

interface DailyVitalsTrackerProps {
  storageKey: string;
  profileLabel: string;
  locale: Locale;
  onDownloadHealthPdf?: (() => void) | undefined;
}

type VitalsChartMetric = "severity" | "bp" | "weight";

function formatAxisDate(isoDate: string): string {
  try {
    const d = new Date(`${isoDate}T12:00:00+05:30`);
    return d.toLocaleDateString("en-IN", {
      timeZone: "Asia/Kolkata",
      day: "numeric",
      month: "short",
    });
  } catch {
    return isoDate;
  }
}

function getSeverityDescriptor(
  score: number,
  isTa: boolean,
): { label: string; colorClass: string } {
  if (score <= 3) {
    return {
      label: isTa ? "லேசான" : "Mild",
      colorClass: "text-success",
    };
  }
  if (score <= 6) {
    return {
      label: isTa ? "மிதமான" : "Moderate",
      colorClass: "text-primary",
    };
  }
  return {
    label: isTa ? "தீவிரமான" : "Severe",
    colorClass: "text-crimson",
  };
}

interface CustomTooltipProps {
  active?: boolean;
  payload?: { name?: string; value?: number; color?: string; payload?: { fullDate?: string } }[];
  metric: VitalsChartMetric;
}

function VitalsChartTooltip({ active, payload, metric }: CustomTooltipProps) {
  if (!active || !payload || payload.length === 0) return null;
  const fullDate = payload[0]?.payload?.fullDate ?? "";

  return (
    <div className="rounded-[10px] border border-border bg-popover px-3.5 py-2.5 text-xs text-popover-foreground shadow-lg">
      <p className="tabular-clinical font-mono text-[11px] font-semibold text-primary">
        {fullDate}
      </p>
      <div className="mt-1 space-y-0.5">
        {payload.map((entry) => (
          <p key={entry.name} className="tabular-clinical flex items-center justify-between gap-3">
            <span className="text-muted-foreground">{entry.name}:</span>
            <span className="font-mono font-bold text-foreground">
              {entry.value}
              {metric === "weight" ? " kg" : metric === "bp" ? " mmHg" : " / 10"}
            </span>
          </p>
        ))}
      </div>
    </div>
  );
}

export function DailyVitalsTracker({
  storageKey,
  profileLabel,
  locale,
  onDownloadHealthPdf,
}: DailyVitalsTrackerProps) {
  const isTa = locale === "ta";
  const todayIst = getIstTodayString(0);

  const [entries, setEntries] = useState<DailyVitalsEntry[]>(() => getSeedVitalsEntries());
  const [activeMetric, setActiveMetric] = useState<VitalsChartMetric>("severity");

  // Daily log form inputs
  const [logDate, setLogDate] = useState<string>(todayIst);
  const [weightInput, setWeightInput] = useState<string>("");
  const [systolicInput, setSystolicInput] = useState<string>("");
  const [diastolicInput, setDiastolicInput] = useState<string>("");
  const [severityInput, setSeverityInput] = useState<number>(3);
  const [includeSeverity, setIncludeSeverity] = useState<boolean>(true);

  useEffect(() => {
    setEntries(loadVitalsEntries(storageKey));
  }, [storageKey]);

  const sortedEntries = useMemo(
    () => [...entries].sort((a, b) => a.date.localeCompare(b.date)),
    [entries],
  );

  const chartData = useMemo(() => {
    return sortedEntries
      .filter((entry) => {
        if (activeMetric === "weight") return typeof entry.weightKg === "number";
        if (activeMetric === "bp") {
          return typeof entry.systolicBp === "number" && typeof entry.diastolicBp === "number";
        }
        return typeof entry.symptomSeverity === "number";
      })
      .map((entry) => ({
        dateLabel: formatAxisDate(entry.date),
        fullDate: entry.date,
        weightKg: entry.weightKg,
        systolicBp: entry.systolicBp,
        diastolicBp: entry.diastolicBp,
        symptomSeverity: entry.symptomSeverity,
      }));
  }, [sortedEntries, activeMetric]);

  const latestWeight = [...sortedEntries].reverse().find((e) => typeof e.weightKg === "number");
  const latestBp = [...sortedEntries]
    .reverse()
    .find((e) => typeof e.systolicBp === "number" && typeof e.diastolicBp === "number");
  const latestSeverity = [...sortedEntries]
    .reverse()
    .find((e) => typeof e.symptomSeverity === "number");

  const handleLogReading = (e: React.FormEvent) => {
    e.preventDefault();

    const parsedWeight = weightInput.trim() ? Number(weightInput.trim()) : undefined;
    const parsedSys = systolicInput.trim() ? Number(systolicInput.trim()) : undefined;
    const parsedDia = diastolicInput.trim() ? Number(diastolicInput.trim()) : undefined;

    if (parsedWeight !== undefined) {
      if (!Number.isFinite(parsedWeight) || parsedWeight < 5 || parsedWeight > 250) {
        toast.error("Enter a valid weight between 5 and 250 kg.");
        return;
      }
    }

    if (parsedSys !== undefined || parsedDia !== undefined) {
      if (
        parsedSys === undefined ||
        parsedDia === undefined ||
        !Number.isFinite(parsedSys) ||
        !Number.isFinite(parsedDia) ||
        parsedSys < 60 ||
        parsedSys > 240 ||
        parsedDia < 40 ||
        parsedDia > 150 ||
        parsedSys <= parsedDia
      ) {
        toast.error(
          "Enter valid Blood Pressure values (e.g. 120 / 80 mmHg, systolic > diastolic).",
        );
        return;
      }
    }

    if (parsedWeight === undefined && parsedSys === undefined && !includeSeverity) {
      toast.error("Enter weight, blood pressure, or enable symptom severity before logging.");
      return;
    }

    const nextEntries = (() => {
      const byDate = new Map<string, DailyVitalsEntry>();
      for (const item of entries) {
        byDate.set(item.date, item);
      }
      const existing = byDate.get(logDate);
      byDate.set(logDate, {
        date: logDate,
        weightKg: parsedWeight ?? existing?.weightKg,
        systolicBp: parsedSys ?? existing?.systolicBp,
        diastolicBp: parsedDia ?? existing?.diastolicBp,
        symptomSeverity: includeSeverity ? severityInput : existing?.symptomSeverity,
      });
      return Array.from(byDate.values())
        .sort((a, b) => a.date.localeCompare(b.date))
        .slice(-30);
    })();

    setEntries(nextEntries);
    saveVitalsEntries(storageKey, nextEntries);
    setWeightInput("");
    setSystolicInput("");
    setDiastolicInput("");

    // Switch chart automatically if user logged only one specific vital
    if (parsedWeight !== undefined && parsedSys === undefined && !includeSeverity) {
      setActiveMetric("weight");
    } else if (parsedSys !== undefined && parsedWeight === undefined && !includeSeverity) {
      setActiveMetric("bp");
    }

    const loggedParts: string[] = [];
    if (parsedWeight !== undefined) loggedParts.push(`${parsedWeight} kg`);
    if (parsedSys !== undefined && parsedDia !== undefined) {
      loggedParts.push(`BP ${parsedSys}/${parsedDia} mmHg`);
    }
    if (includeSeverity) loggedParts.push(`Severity ${severityInput}/10`);

    toast.success(isTa ? "தினசரி உடல்நல அளவு பதிவு செய்யப்பட்டது" : "Daily Health Log Saved", {
      description: `${logDate}: ${loggedParts.join(" · ")} recorded for ${profileLabel}.`,
    });
  };

  const severityMeta = getSeverityDescriptor(severityInput, isTa);

  return (
    <section
      id="daily-vitals-tracker"
      aria-label={isTa ? "தினசரி உடல்நலக் கண்காணிப்பு" : "Daily Health & Vitals Tracker"}
      className="clinical-hairline-card p-5 sm:p-6"
    >
      {/* Header & Chart Metric Tabs */}
      <div className="flex flex-col justify-between gap-4 border-b border-border pb-4 lg:flex-row lg:items-center">
        <div>
          <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-primary">
            <HeartPulse className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>{isTa ? "தினசரி உடல்நல பதிவு" : "Daily Weight, BP & Symptom Severity"}</span>
            <span aria-hidden="true" className="text-border">
              ·
            </span>
            <span className="font-normal text-muted-foreground">{profileLabel}</span>
          </div>
          <h2 className="mt-1 font-display text-lg font-bold text-foreground">
            {isTa ? "உடல்நலக் கண்காணிப்பு (Health Tracker)" : "Daily Health Vitals & Symptom Scale"}
          </h2>
          <p className="text-xs text-muted-foreground">
            {isTa
              ? "உங்கள் எடை, இரத்த அழுத்தம் அல்லது அறிகுறி தீவிர அளவை (1–10) தினமும் பதிவு செய்து கோட்டு வரைபடத்தில் காணுங்கள்."
              : "Log daily weight, blood pressure, or symptom severity (1–10) and track trends in a clean line chart."}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 self-start lg:self-auto">
          <div
            role="tablist"
            aria-label="Select health metric chart"
            className="inline-flex flex-wrap rounded-[8px] border border-border bg-surface p-0.5"
          >
            {(
              [
                { id: "severity", en: "Symptom Severity (1–10)", ta: "அறிகுறி (1–10)" },
                { id: "bp", en: "Blood Pressure", ta: "இரத்த அழுத்தம்" },
                { id: "weight", en: "Weight (kg)", ta: "எடை (kg)" },
              ] as const
            ).map((tab) => {
              const active = activeMetric === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setActiveMetric(tab.id)}
                  className={cn(
                    "h-8 rounded-[6px] px-3 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer",
                    active
                      ? "border border-border/80 bg-card text-foreground shadow-xs"
                      : "text-muted-foreground hover:text-foreground",
                  )}
                >
                  {isTa ? tab.ta : tab.en}
                </button>
              );
            })}
          </div>

          {onDownloadHealthPdf && (
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={onDownloadHealthPdf}
              className="whitespace-nowrap shrink-0"
            >
              <FileDown className="h-3.5 w-3.5 text-primary shrink-0" />
              <span>{isTa ? "முழு PDF" : "Download Health PDF"}</span>
            </Button>
          )}
        </div>
      </div>

      {/* Latest Readings Strip */}
      <div className="mt-4 grid gap-3 sm:grid-cols-3">
        <div className="rounded-[10px] border border-border bg-surface/55 px-4 py-3">
          <div className="flex items-center justify-between text-xs text-muted-foreground">
            <span>{isTa ? "அறிகுறி தீவிரம்" : "Symptom Severity"}</span>
            <Thermometer className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
          </div>
          <p className="tabular-clinical mt-1 font-mono text-lg font-bold text-foreground">
            {latestSeverity?.symptomSeverity !== undefined
              ? `${latestSeverity.symptomSeverity} / 10`
              : "—"}
          </p>
          <p className="tabular-clinical text-[11px] text-muted-foreground">
            {latestSeverity ? `Logged ${latestSeverity.date}` : "No reading yet"}
          </p>
        </div>

        <div className="rounded-[10px] border border-border bg-surface/55 px-4 py-3">
          <div className="flex items-center justify-between text-xs text-muted-foreground">
            <span>{isTa ? "இரத்த அழுத்தம்" : "Blood Pressure"}</span>
            <Activity className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
          </div>
          <p className="tabular-clinical mt-1 font-mono text-lg font-bold text-foreground">
            {latestBp?.systolicBp !== undefined && latestBp?.diastolicBp !== undefined
              ? `${latestBp.systolicBp}/${latestBp.diastolicBp}`
              : "—"}{" "}
            <span className="font-sans text-xs font-normal text-muted-foreground">mmHg</span>
          </p>
          <p className="tabular-clinical text-[11px] text-muted-foreground">
            {latestBp ? `Logged ${latestBp.date}` : "No reading yet"}
          </p>
        </div>

        <div className="rounded-[10px] border border-border bg-surface/55 px-4 py-3">
          <div className="flex items-center justify-between text-xs text-muted-foreground">
            <span>{isTa ? "உடல் எடை" : "Body Weight"}</span>
            <Scale className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
          </div>
          <p className="tabular-clinical mt-1 font-mono text-lg font-bold text-foreground">
            {latestWeight?.weightKg !== undefined ? `${latestWeight.weightKg.toFixed(1)}` : "—"}{" "}
            <span className="font-sans text-xs font-normal text-muted-foreground">kg</span>
          </p>
          <p className="tabular-clinical text-[11px] text-muted-foreground">
            {latestWeight ? `Logged ${latestWeight.date}` : "No reading yet"}
          </p>
        </div>
      </div>

      {/* Main Layout: Left 7 Cols Simple Line Chart + Right 5 Cols Daily Log Form */}
      <div className="mt-5 grid gap-5 lg:grid-cols-12">
        {/* Simple Recharts Line Chart */}
        <div className="rounded-[10px] border border-border bg-surface/40 p-4 lg:col-span-7">
          <div className="mb-3 flex items-center justify-between gap-2 text-xs">
            <span className="font-display font-bold text-foreground">
              {activeMetric === "severity"
                ? isTa
                  ? "அறிகுறி தீவிரம் (1–10) போக்கு"
                  : "Symptom Severity Trend (1–10)"
                : activeMetric === "bp"
                  ? isTa
                    ? "இரத்த அழுத்தம் (mmHg) போக்கு"
                    : "Blood Pressure Trend (Systolic / Diastolic)"
                  : isTa
                    ? "உடல் எடை (kg) போக்கு"
                    : "Body Weight Trend (kg)"}
            </span>
            <span className="tabular-clinical font-mono text-[11px] text-muted-foreground">
              {chartData.length} {chartData.length === 1 ? "entry" : "entries"}
            </span>
          </div>

          <div className="h-60 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={chartData} margin={{ top: 8, right: 14, left: -12, bottom: 2 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
                <XAxis
                  dataKey="dateLabel"
                  tick={{ fill: "var(--muted-foreground)", fontSize: 11 }}
                  tickLine={false}
                  axisLine={{ stroke: "var(--border)" }}
                />
                <YAxis
                  domain={
                    activeMetric === "severity"
                      ? [1, 10]
                      : activeMetric === "bp"
                        ? [50, 160]
                        : ["dataMin - 2", "dataMax + 2"]
                  }
                  tick={{ fill: "var(--muted-foreground)", fontSize: 11 }}
                  tickLine={false}
                  axisLine={false}
                />
                <Tooltip content={<VitalsChartTooltip metric={activeMetric} />} />

                {activeMetric === "severity" && (
                  <Line
                    type="monotone"
                    dataKey="symptomSeverity"
                    name="Symptom Severity"
                    stroke="var(--chart-2)"
                    strokeWidth={2.5}
                    dot={{ r: 4, fill: "var(--chart-2)", stroke: "var(--card)", strokeWidth: 2 }}
                    activeDot={{ r: 6 }}
                  />
                )}

                {activeMetric === "weight" && (
                  <Line
                    type="monotone"
                    dataKey="weightKg"
                    name="Weight"
                    stroke="var(--chart-1)"
                    strokeWidth={2.5}
                    dot={{ r: 4, fill: "var(--chart-1)", stroke: "var(--card)", strokeWidth: 2 }}
                    activeDot={{ r: 6 }}
                  />
                )}

                {activeMetric === "bp" && (
                  <>
                    <Line
                      type="monotone"
                      dataKey="systolicBp"
                      name="Systolic BP"
                      stroke="var(--chart-1)"
                      strokeWidth={2.5}
                      dot={{ r: 4, fill: "var(--chart-1)", stroke: "var(--card)", strokeWidth: 2 }}
                      activeDot={{ r: 6 }}
                    />
                    <Line
                      type="monotone"
                      dataKey="diastolicBp"
                      name="Diastolic BP"
                      stroke="var(--chart-3)"
                      strokeWidth={2.25}
                      dot={{ r: 4, fill: "var(--chart-3)", stroke: "var(--card)", strokeWidth: 2 }}
                      activeDot={{ r: 6 }}
                    />
                  </>
                )}
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Daily Entry Form */}
        <form
          onSubmit={handleLogReading}
          className="space-y-3.5 rounded-[10px] border border-border bg-surface/55 p-4 lg:col-span-5"
        >
          <div className="flex items-center justify-between gap-2">
            <h3 className="font-display text-sm font-bold text-foreground">
              {isTa ? "இன்றைய அளவுகளைப் பதிவு செய்" : "Log Daily Reading"}
            </h3>
            <span className="text-[11px] text-muted-foreground">Any or all metrics</span>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <label className="block text-xs">
              <span className="font-medium text-muted-foreground">Date</span>
              <input
                type="date"
                max={todayIst}
                value={logDate}
                onChange={(e) => setLogDate(e.target.value)}
                className="tabular-clinical mt-1 h-9 w-full rounded-[8px] border border-input bg-background px-2.5 text-xs text-foreground focus:border-primary focus:outline-none"
              />
            </label>

            <label className="block text-xs">
              <span className="font-medium text-muted-foreground">Weight (kg)</span>
              <input
                type="number"
                step="0.1"
                min={5}
                max={250}
                value={weightInput}
                onChange={(e) => setWeightInput(e.target.value)}
                placeholder="e.g. 63.5"
                className="tabular-clinical mt-1 h-9 w-full rounded-[8px] border border-input bg-background px-2.5 text-xs text-foreground placeholder:text-muted-foreground focus:border-primary focus:outline-none"
              />
            </label>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <label className="block text-xs">
              <span className="font-medium text-muted-foreground">Systolic BP (mmHg)</span>
              <input
                type="number"
                min={60}
                max={240}
                value={systolicInput}
                onChange={(e) => setSystolicInput(e.target.value)}
                placeholder="e.g. 120"
                className="tabular-clinical mt-1 h-9 w-full rounded-[8px] border border-input bg-background px-2.5 text-xs text-foreground placeholder:text-muted-foreground focus:border-primary focus:outline-none"
              />
            </label>

            <label className="block text-xs">
              <span className="font-medium text-muted-foreground">Diastolic BP (mmHg)</span>
              <input
                type="number"
                min={40}
                max={150}
                value={diastolicInput}
                onChange={(e) => setDiastolicInput(e.target.value)}
                placeholder="e.g. 80"
                className="tabular-clinical mt-1 h-9 w-full rounded-[8px] border border-input bg-background px-2.5 text-xs text-foreground placeholder:text-muted-foreground focus:border-primary focus:outline-none"
              />
            </label>
          </div>

          {/* Symptom Severity Scale (1-10) */}
          <div className="rounded-[8px] border border-border bg-card p-3">
            <div className="flex items-center justify-between gap-2 text-xs">
              <label className="inline-flex items-center gap-2 font-medium text-foreground cursor-pointer">
                <input
                  type="checkbox"
                  checked={includeSeverity}
                  onChange={(e) => setIncludeSeverity(e.target.checked)}
                  className="h-3.5 w-3.5 accent-[var(--primary)]"
                />
                <span>{isTa ? "அறிகுறி தீவிர அளவு (1–10)" : "Symptom Severity Scale (1–10)"}</span>
              </label>
              <span className={cn("tabular-clinical font-mono font-bold", severityMeta.colorClass)}>
                {severityInput}/10 · {severityMeta.label}
              </span>
            </div>

            <input
              type="range"
              min={1}
              max={10}
              step={1}
              disabled={!includeSeverity}
              value={severityInput}
              onChange={(e) => setSeverityInput(Number(e.target.value))}
              aria-label="Symptom severity scale from 1 to 10"
              className="mt-2.5 w-full accent-[var(--primary)] disabled:opacity-45"
            />
            <div className="mt-1 flex justify-between font-mono text-[10px] text-muted-foreground">
              <span>1 · Minimal</span>
              <span>5 · Moderate</span>
              <span>10 · Severe</span>
            </div>
          </div>

          <Button type="submit" size="sm" className="btn-mayfly w-full justify-center">
            <Plus className="h-3.5 w-3.5" />
            <span>{isTa ? "தினசரி அளவைச் சேமி" : "Log Daily Health Entry"}</span>
          </Button>
        </form>
      </div>
    </section>
  );
}
