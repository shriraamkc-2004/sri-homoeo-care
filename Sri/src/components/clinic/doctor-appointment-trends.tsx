import { useMemo } from "react";
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { Locale } from "@/lib/i18n";
import { getIstTodayString, type AppointmentEntity } from "@/lib/clinic-store";

interface DoctorAppointmentTrendsProps {
  appointments: AppointmentEntity[];
  locale: Locale;
}

interface DailyTrendPoint {
  date: string;
  label: string;
  total: number;
  completed: number;
  activeQueue: number;
}

function formatAxisLabel(isoDate: string): string {
  try {
    return new Date(`${isoDate}T12:00:00+05:30`).toLocaleDateString("en-IN", {
      timeZone: "Asia/Kolkata",
      day: "numeric",
      month: "short",
    });
  } catch {
    return isoDate.slice(5);
  }
}

const TOTAL_LINE_COLOR = "#B58A4A";
const COMPLETED_LINE_COLOR = "#16A34A";

export function DoctorAppointmentTrends({ appointments, locale }: DoctorAppointmentTrendsProps) {
  const isTa = locale === "ta";

  const { chartData, summary } = useMemo(() => {
    const days: DailyTrendPoint[] = [];

    for (let offset = -6; offset <= 0; offset += 1) {
      const dateStr = getIstTodayString(offset);
      const dayAppts = appointments.filter((a) => a.date === dateStr && a.status !== "Cancelled");

      let completed = 0;
      let activeQueue = 0;
      for (const appt of dayAppts) {
        if (appt.status === "Completed" || appt.status === "Prescription Ready") {
          completed += 1;
        } else if (appt.status !== "No-Show") {
          activeQueue += 1;
        }
      }

      days.push({
        date: dateStr,
        label: offset === 0 ? (isTa ? "இன்று" : "Today") : formatAxisLabel(dateStr),
        total: dayAppts.length,
        completed,
        activeQueue,
      });
    }

    const totalSevenDays = days.reduce((sum, d) => sum + d.total, 0);
    const completedSevenDays = days.reduce((sum, d) => sum + d.completed, 0);
    const avgPerDay = (totalSevenDays / 7).toFixed(1);
    const peakPoint = days.reduce((best, cur) => (cur.total >= best.total ? cur : best), days[0]!);

    return {
      chartData: days,
      summary: {
        totalSevenDays,
        completedSevenDays,
        avgPerDay,
        peakLabel: peakPoint.total > 0 ? `${peakPoint.label} (${peakPoint.total})` : "—",
      },
    };
  }, [appointments, isTa]);

  return (
    <section
      id="appointment-trends-7d"
      className="clinical-hairline-card flex flex-col justify-between p-5 sm:p-6 space-y-5"
    >
      {/* Header Row */}
      <div className="flex flex-col gap-2 border-b border-border pb-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="font-display text-base font-bold text-foreground">
            {isTa ? "கடந்த 7 நாட்கள் ஆலோசனை போக்கு" : "7-Day Patient Appointment Trends"}
          </h2>
          <p className="tabular-clinical mt-0.5 text-xs text-muted-foreground">
            {summary.totalSevenDays} consultations · {summary.avgPerDay}/day avg · Peak:{" "}
            {summary.peakLabel}
          </p>
        </div>

        {/* Clean Unboxed Legend */}
        <div className="flex items-center gap-4 text-xs text-muted-foreground shrink-0">
          <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
            <span
              aria-hidden="true"
              className="h-2.5 w-2.5 rounded-[3px]"
              style={{ backgroundColor: TOTAL_LINE_COLOR }}
            />
            <span>{isTa ? "மொத்தம்" : "Total"}</span>
          </span>
          <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
            <span
              aria-hidden="true"
              className="h-2.5 w-2.5 rounded-[3px]"
              style={{ backgroundColor: COMPLETED_LINE_COLOR }}
            />
            <span>{isTa ? "முடிந்தது" : "Completed"}</span>
          </span>
        </div>
      </div>

      {/* Recharts LineChart */}
      <div className="h-56 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={chartData} margin={{ top: 10, right: 16, left: -16, bottom: 4 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
            <XAxis
              dataKey="label"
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
              contentStyle={{
                backgroundColor: "var(--popover)",
                border: "1px solid var(--border)",
                borderRadius: "8px",
                fontSize: "12px",
                color: "var(--popover-foreground)",
              }}
              formatter={(value: number, name: string) => [
                `${value} appointment${value === 1 ? "" : "s"}`,
                name,
              ]}
            />
            <Line
              type="monotone"
              dataKey="total"
              name={isTa ? "மொத்த ஆலோசனைகள்" : "Total Appointments"}
              stroke={TOTAL_LINE_COLOR}
              strokeWidth={2.5}
              dot={{ r: 3.5, fill: TOTAL_LINE_COLOR, strokeWidth: 0 }}
              activeDot={{ r: 5 }}
            />
            <Line
              type="monotone"
              dataKey="completed"
              name={isTa ? "முடிந்த ஆலோசனைகள்" : "Completed / Rx Ready"}
              stroke={COMPLETED_LINE_COLOR}
              strokeWidth={2.2}
              strokeDasharray="4 3"
              dot={{ r: 3, fill: COMPLETED_LINE_COLOR, strokeWidth: 0 }}
              activeDot={{ r: 5 }}
            />
          </LineChart>
        </ResponsiveContainer>
      </div>
    </section>
  );
}
