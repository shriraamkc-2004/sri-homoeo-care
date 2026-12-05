import { useMemo, useState } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { BarChart3, PieChart as PieChartIcon } from "lucide-react";
import type { Locale } from "@/lib/i18n";
import { EVENING_SLOTS, type AppointmentEntity } from "@/lib/clinic-store";
import { cn } from "@/lib/utils";

interface TodaysPatientStatsProps {
  appointments: AppointmentEntity[];
  todayDate: string;
  locale: Locale;
}

type ChartMode = "donut" | "bar";
type StatsScope = "today" | "all";

interface StatDatum {
  key: string;
  name: string;
  value: number;
  color: string;
}

const SEEN_COLOR = "#16A34A";
const QUEUE_COLOR = "#B58A4A";
const TOTAL_COLOR = "#52524E";
const MISSED_COLOR = "#DC2626";

export function TodaysPatientStats({ appointments, todayDate, locale }: TodaysPatientStatsProps) {
  const isTa = locale === "ta";
  const [chartMode, setChartMode] = useState<ChartMode>("donut");
  const [scope, setScope] = useState<StatsScope>("today");

  const stats = useMemo(() => {
    const scoped =
      scope === "today"
        ? appointments.filter((a) => a.date === todayDate && a.status !== "Cancelled")
        : appointments.filter((a) => a.status !== "Cancelled");

    let seen = 0;
    let remainingInQueue = 0;
    let noShow = 0;

    for (const appt of scoped) {
      if (appt.status === "Completed" || appt.status === "Prescription Ready") {
        seen += 1;
      } else if (appt.status === "No-Show") {
        noShow += 1;
      } else {
        remainingInQueue += 1;
      }
    }

    const totalConsultations = scoped.length;
    const completionPct =
      totalConsultations > 0 ? Math.round((seen / totalConsultations) * 100) : 0;

    return {
      seen,
      remainingInQueue,
      noShow,
      totalConsultations,
      completionPct,
    };
  }, [appointments, todayDate, scope]);

  const donutData = useMemo<StatDatum[]>(() => {
    const items: StatDatum[] = [
      {
        key: "seen",
        name: isTa ? "பரிசோதிக்கப்பட்டோர்" : "Patients Seen",
        value: stats.seen,
        color: SEEN_COLOR,
      },
      {
        key: "queue",
        name: isTa ? "வரிசையில் மீதமுள்ளோர்" : "Remaining in Queue",
        value: stats.remainingInQueue,
        color: QUEUE_COLOR,
      },
    ];
    if (stats.noShow > 0) {
      items.push({
        key: "noshow",
        name: isTa ? "வராதவர்கள்" : "No-Show",
        value: stats.noShow,
        color: MISSED_COLOR,
      });
    }
    return items.filter((d) => d.value > 0);
  }, [stats, isTa]);

  const barData = useMemo<StatDatum[]>(
    () => [
      {
        key: "seen",
        name: isTa ? "பரிசோதிக்கப்பட்டோர்" : "Patients Seen",
        value: stats.seen,
        color: SEEN_COLOR,
      },
      {
        key: "queue",
        name: isTa ? "வரிசையில் உள்ளோர்" : "In Queue",
        value: stats.remainingInQueue,
        color: QUEUE_COLOR,
      },
      {
        key: "total",
        name: isTa ? "மொத்த ஆலோசனைகள்" : "Total Consultations",
        value: stats.totalConsultations,
        color: TOTAL_COLOR,
      },
    ],
    [stats, isTa],
  );

  return (
    <section id="todays-patient-stats" className="clinical-hairline-card p-5 sm:p-6 space-y-5">
      {/* Header Row */}
      <div className="flex flex-col gap-3 border-b border-border pb-4 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <h2 className="font-display text-base font-bold text-foreground">
            {isTa ? "இன்றைய நோயாளி புள்ளிவிவரங்கள்" : "Today's Patient Stats"}
          </h2>
          <p className="tabular-clinical mt-0.5 text-xs text-muted-foreground">
            {scope === "today"
              ? `${todayDate} · 6:00 – 8:00 PM IST · ${stats.totalConsultations} of ${EVENING_SLOTS.length} evening slots scheduled`
              : `All Clinic Sessions · ${stats.totalConsultations} active consultations recorded`}
          </p>
        </div>

        {/* Interactive Controls: Scope Toggle + Donut/Bar Switcher */}
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <div
            role="group"
            aria-label="Stats timeframe"
            className="inline-flex items-center gap-1 rounded-[8px] border border-border bg-secondary/60 p-1"
          >
            <button
              type="button"
              onClick={() => setScope("today")}
              className={cn(
                "rounded-[6px] px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap",
                scope === "today"
                  ? "bg-card text-foreground shadow-xs"
                  : "text-muted-foreground hover:text-foreground",
              )}
            >
              {isTa ? "இன்று" : "Today"}
            </button>
            <button
              type="button"
              onClick={() => setScope("all")}
              className={cn(
                "rounded-[6px] px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap",
                scope === "all"
                  ? "bg-card text-foreground shadow-xs"
                  : "text-muted-foreground hover:text-foreground",
              )}
            >
              {isTa ? "அனைத்தும்" : "All Visits"}
            </button>
          </div>

          <div
            role="group"
            aria-label="Chart visualization type"
            className="inline-flex items-center gap-1 rounded-[8px] border border-border bg-secondary/60 p-1"
          >
            <button
              type="button"
              onClick={() => setChartMode("donut")}
              className={cn(
                "inline-flex items-center gap-1.5 rounded-[6px] px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap",
                chartMode === "donut"
                  ? "bg-card text-foreground shadow-xs"
                  : "text-muted-foreground hover:text-foreground",
              )}
            >
              <PieChartIcon className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Donut</span>
            </button>
            <button
              type="button"
              onClick={() => setChartMode("bar")}
              className={cn(
                "inline-flex items-center gap-1.5 rounded-[6px] px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap",
                chartMode === "bar"
                  ? "bg-card text-foreground shadow-xs"
                  : "text-muted-foreground hover:text-foreground",
              )}
            >
              <BarChart3 className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Bar</span>
            </button>
          </div>
        </div>
      </div>

      {/* Main Visualization + Structured Tabular Breakdown */}
      <div className="grid gap-6 lg:grid-cols-12 items-center">
        {/* Chart Area (Left 7 Columns) */}
        <div className="lg:col-span-7">
          {stats.totalConsultations === 0 ? (
            <div className="flex h-56 flex-col items-center justify-center rounded-[10px] border border-dashed border-border bg-surface/40 px-4 text-center">
              <p className="text-sm font-semibold text-foreground">
                {isTa
                  ? "இன்று ஆலோசனைகள் எதுவும் பதிவாகவில்லை"
                  : "No consultations scheduled yet for today"}
              </p>
              <p className="mt-1 text-xs text-muted-foreground">
                Switch to &ldquo;All Visits&rdquo; above to view clinic-wide completion statistics.
              </p>
            </div>
          ) : chartMode === "donut" ? (
            <div className="relative h-56 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={donutData}
                    dataKey="value"
                    nameKey="name"
                    cx="50%"
                    cy="50%"
                    innerRadius={62}
                    outerRadius={88}
                    paddingAngle={donutData.length > 1 ? 3 : 0}
                    stroke="var(--card)"
                    strokeWidth={2}
                  >
                    {donutData.map((entry) => (
                      <Cell key={entry.key} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip
                    contentStyle={{
                      backgroundColor: "var(--popover)",
                      border: "1px solid var(--border)",
                      borderRadius: "8px",
                      fontSize: "12px",
                      color: "var(--popover-foreground)",
                    }}
                    formatter={(value: number, name: string) => [
                      `${value} patient${value === 1 ? "" : "s"}`,
                      name,
                    ]}
                  />
                </PieChart>
              </ResponsiveContainer>
              {/* Centered Donut Readout */}
              <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
                <span className="tabular-clinical font-display text-2xl font-bold text-foreground">
                  {stats.totalConsultations}
                </span>
                <span className="text-[11px] font-medium text-muted-foreground">
                  {isTa ? "மொத்தம்" : "Total"}
                </span>
              </div>
            </div>
          ) : (
            <div className="h-56 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={barData}
                  margin={{ top: 12, right: 16, left: -16, bottom: 4 }}
                  barSize={44}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
                  <XAxis
                    dataKey="name"
                    tick={{ fontSize: 11, fill: "var(--muted-foreground)" }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <YAxis
                    allowDecimals={false}
                    tick={{ fontSize: 11, fill: "var(--muted-foreground)" }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <Tooltip
                    cursor={{ fill: "var(--accent)", opacity: 0.25 }}
                    contentStyle={{
                      backgroundColor: "var(--popover)",
                      border: "1px solid var(--border)",
                      borderRadius: "8px",
                      fontSize: "12px",
                      color: "var(--popover-foreground)",
                    }}
                    formatter={(value: number, name: string) => [
                      `${value} consultation${value === 1 ? "" : "s"}`,
                      name,
                    ]}
                  />
                  <Bar dataKey="value" radius={[6, 6, 0, 0]}>
                    {barData.map((entry) => (
                      <Cell key={entry.key} fill={entry.color} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        {/* Clean Tabular Breakdown List (Right 5 Columns, zero nested cards) */}
        <div className="divide-y divide-border lg:col-span-5">
          <div className="flex items-center justify-between py-3 first:pt-0">
            <div className="flex items-center gap-2.5">
              <span
                aria-hidden="true"
                className="h-2.5 w-2.5 shrink-0 rounded-[3px]"
                style={{ backgroundColor: SEEN_COLOR }}
              />
              <div>
                <p className="text-xs font-semibold text-foreground">
                  {isTa ? "பரிசோதிக்கப்பட்ட நோயாளிகள்" : "Patients Seen"}
                </p>
                <p className="text-[11px] text-muted-foreground">Completed or Prescription Ready</p>
              </div>
            </div>
            <span className="tabular-clinical font-mono text-lg font-bold text-foreground">
              {stats.seen}
            </span>
          </div>

          <div className="flex items-center justify-between py-3">
            <div className="flex items-center gap-2.5">
              <span
                aria-hidden="true"
                className="h-2.5 w-2.5 shrink-0 rounded-[3px]"
                style={{ backgroundColor: QUEUE_COLOR }}
              />
              <div>
                <p className="text-xs font-semibold text-foreground">
                  {isTa ? "வரிசையில் மீதமுள்ளோர்" : "Remaining in Queue"}
                </p>
                <p className="text-[11px] text-muted-foreground">
                  Booked, Waiting, or In Consultation
                </p>
              </div>
            </div>
            <span className="tabular-clinical font-mono text-lg font-bold text-foreground">
              {stats.remainingInQueue}
            </span>
          </div>

          <div className="flex items-center justify-between py-3">
            <div className="flex items-center gap-2.5">
              <span
                aria-hidden="true"
                className="h-2.5 w-2.5 shrink-0 rounded-[3px]"
                style={{ backgroundColor: TOTAL_COLOR }}
              />
              <div>
                <p className="text-xs font-semibold text-foreground">
                  {isTa ? "மொத்த ஆலோசனைகள்" : "Total Consultations"}
                </p>
                <p className="tabular-clinical text-[11px] text-muted-foreground">
                  Completion rate: {stats.completionPct}%
                  {stats.noShow > 0 ? ` · ${stats.noShow} no-show` : ""}
                </p>
              </div>
            </div>
            <span className="tabular-clinical font-mono text-lg font-bold text-primary">
              {stats.totalConsultations}
            </span>
          </div>
        </div>
      </div>
    </section>
  );
}
