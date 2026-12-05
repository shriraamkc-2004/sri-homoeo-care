import { useMemo, useState } from "react";
import { CalendarOff, Trash2 } from "lucide-react";
import { toast } from "sonner";
import type { Locale } from "@/lib/i18n";
import {
  clinicActions,
  EVENING_SLOTS,
  formatSlotRange,
  getIstTodayString,
  useClinicStore,
  type AppointmentEntity,
} from "@/lib/clinic-store";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

/* ==================== DOCTOR SCHEDULE & EVENING AVAILABILITY PANEL ==================== */

interface DoctorSchedulePanelProps {
  locale: Locale;
  onSelectAppointmentForChart: (appt: AppointmentEntity) => void;
}

export function DoctorSchedulePanel({
  locale,
  onSelectAppointmentForChart,
}: DoctorSchedulePanelProps) {
  const store = useClinicStore();
  const isTa = locale === "ta";
  const today = getIstTodayString(0);
  const tomorrow = getIstTodayString(1);

  const [selectedDate, setSelectedDate] = useState(today);
  const [blockDate, setBlockDate] = useState(getIstTodayString(2));
  const [blockReason, setBlockReason] = useState("Academic CME / Doctor Leave");

  const isSelectedDateBlocked = store.unavailableDates.find((d) => d.date === selectedDate);
  const pausedForDate = useMemo(
    () => new Set(store.pausedSlotTimesByDate?.[selectedDate] ?? []),
    [store.pausedSlotTimesByDate, selectedDate],
  );

  const slotsForDate = useMemo(() => {
    const dayAppointments = store.appointments.filter(
      (a) => a.date === selectedDate && a.status !== "Cancelled",
    );
    return EVENING_SLOTS.map((slot) => {
      const booking = dayAppointments.find((a) => a.slotTime === slot.time) ?? null;
      const paused = pausedForDate.has(slot.time);
      return { ...slot, booking, paused };
    });
  }, [store.appointments, pausedForDate, selectedDate]);

  const emergencySlotsForDate = useMemo(
    () =>
      store.appointments.filter(
        (a) => a.date === selectedDate && a.token === "SHC-EMG" && a.status !== "Cancelled",
      ),
    [store.appointments, selectedDate],
  );

  const handleToggleBlockDate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!blockDate) return;
    const alreadyBlocked = store.unavailableDates.some((d) => d.date === blockDate);
    clinicActions.toggleUnavailableDate(blockDate, blockReason.trim(), "doctor");
    toast.success(
      alreadyBlocked ? `Re-opened evening slots for ${blockDate}` : `Blocked ${blockDate}`,
      {
        description: alreadyBlocked
          ? "Patients can now book 6:00–8:00 PM IST consultations on this date."
          : blockReason.trim() || "Doctor marked unavailable.",
      },
    );
  };

  const bookedCount = slotsForDate.filter((s) => s.booking !== null).length;

  return (
    <div className="space-y-6">
      {/* Evening Slot Grid Inspector (6:00 – 8:00 PM IST) */}
      <section className="clinical-hairline-card p-5 sm:p-6 space-y-5">
        <div className="flex flex-col gap-3 border-b border-border pb-4 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <h2 className="font-display text-lg font-bold text-foreground">
              {isTa
                ? "மாலை ஆலோசனை அட்டவணை (6:00 – 8:00 PM IST)"
                : "Evening Consultation Roster (6:00 – 8:00 PM IST)"}
            </h2>
            <p className="tabular-clinical mt-0.5 text-xs text-muted-foreground">
              {selectedDate} · {bookedCount} of {EVENING_SLOTS.length} standard slots booked
              {isSelectedDateBlocked
                ? ` · Marked Unavailable (${isSelectedDateBlocked.reason})`
                : ""}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex items-center gap-1 rounded-[8px] border border-border bg-secondary/60 p-1">
              <button
                type="button"
                onClick={() => setSelectedDate(today)}
                className={cn(
                  "rounded-[6px] px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap",
                  selectedDate === today
                    ? "bg-card text-foreground shadow-xs"
                    : "text-muted-foreground hover:text-foreground",
                )}
              >
                Today
              </button>
              <button
                type="button"
                onClick={() => setSelectedDate(tomorrow)}
                className={cn(
                  "rounded-[6px] px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap",
                  selectedDate === tomorrow
                    ? "bg-card text-foreground shadow-xs"
                    : "text-muted-foreground hover:text-foreground",
                )}
              >
                Tomorrow
              </button>
            </div>

            <input
              type="date"
              aria-label="Inspect schedule date"
              value={selectedDate}
              onChange={(e) => setSelectedDate(e.target.value)}
              className="h-9 rounded-[8px] border border-input bg-background px-2.5 text-xs text-foreground focus:border-primary focus:outline-none"
            />
          </div>
        </div>

        {/* 8-Slot Grid */}
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {slotsForDate.map((slot) => {
            const appt = slot.booking;
            const paused = slot.paused;
            return (
              <div
                key={slot.time}
                className={cn(
                  "flex flex-col justify-between rounded-[10px] border p-4 transition-colors",
                  appt
                    ? "border-primary/40 bg-accent/25"
                    : isSelectedDateBlocked || paused
                      ? "border-border bg-secondary/40 opacity-80"
                      : "border-border bg-background",
                )}
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="tabular-clinical font-mono text-xs font-semibold text-foreground">
                      {slot.label}
                    </span>
                    <span
                      className={cn(
                        "tabular-clinical text-[11px] font-semibold",
                        appt
                          ? "text-primary"
                          : isSelectedDateBlocked || paused
                            ? "text-crimson"
                            : "text-success",
                      )}
                    >
                      {appt
                        ? appt.token
                        : isSelectedDateBlocked
                          ? "Closed"
                          : paused
                            ? "Paused"
                            : "Open"}
                    </span>
                  </div>

                  {appt ? (
                    <div className="mt-2.5 space-y-1">
                      <p className="truncate text-sm font-semibold text-foreground">
                        {appt.patientName}
                      </p>
                      <p className="tabular-clinical text-[11px] text-muted-foreground">
                        {appt.patientAge}y · {appt.status}
                      </p>
                      <p className="line-clamp-2 text-[11px] text-muted-foreground">
                        {appt.reason}
                      </p>
                    </div>
                  ) : (
                    <p className="mt-3 text-xs text-muted-foreground">
                      {isSelectedDateBlocked
                        ? "Evening session blocked."
                        : paused
                          ? "Paused on Web & Android booking grids."
                          : "Available for online consultation booking."}
                    </p>
                  )}
                </div>

                {appt ? (
                  <div className="mt-3 pt-2.5 border-t border-border/60">
                    <button
                      type="button"
                      onClick={() => onSelectAppointmentForChart(appt)}
                      className="text-xs font-semibold text-primary hover:underline"
                    >
                      Open Patient Chart →
                    </button>
                  </div>
                ) : (
                  !isSelectedDateBlocked && (
                    <div className="mt-3 pt-2.5 border-t border-border/60">
                      <button
                        type="button"
                        onClick={() => {
                          clinicActions.toggleSlotPause(selectedDate, slot.time, "doctor");
                          toast.info(
                            paused
                              ? `Resumed ${slot.label} for ${selectedDate}`
                              : `Paused ${slot.label} for ${selectedDate}`,
                          );
                        }}
                        className="text-xs font-semibold text-primary hover:underline"
                      >
                        {paused ? "Resume Slot" : "Pause Slot"}
                      </button>
                    </div>
                  )
                )}
              </div>
            );
          })}
        </div>

        {/* Read-only Emergency Overrides placed by Clinic Administration */}
        {emergencySlotsForDate.length > 0 && (
          <div className="border-t border-border pt-4">
            <p className="text-xs font-semibold text-crimson">
              Priority Emergency Consultations ({emergencySlotsForDate.length})
            </p>
            <div className="mt-2 divide-y divide-border">
              {emergencySlotsForDate.map((emg) => (
                <div key={emg.id} className="flex items-center justify-between gap-3 py-2 text-xs">
                  <span>
                    <strong className="font-mono text-crimson">{emg.token}</strong> ·{" "}
                    <strong className="text-foreground">{emg.patientName}</strong> (
                    {formatSlotRange(emg.slotTime)}) — {emg.reason}
                  </span>
                  <button
                    type="button"
                    onClick={() => onSelectAppointmentForChart(emg)}
                    className="font-semibold text-primary hover:underline whitespace-nowrap"
                  >
                    Open Chart
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}
      </section>

      {/* Doctor Personal Leave & Availability Dates */}
      <section className="clinical-hairline-card p-5 sm:p-6 space-y-4">
        <div className="border-b border-border pb-3">
          <h3 className="font-display text-base font-bold text-foreground">
            {isTa ? "மருத்துவர் விடுமுறை & முடக்கப்பட்ட தேதிகள்" : "Doctor Leave & Unavailable Dates"}
          </h3>
          <p className="mt-0.5 text-xs text-muted-foreground">
            Mark dates when Dr. Sriindhuja C is unavailable for evening consultations. Emergency
            slot overrides and waitlist management are handled in the Admin Console.
          </p>
        </div>

        <form onSubmit={handleToggleBlockDate} className="flex flex-col gap-2.5 sm:flex-row">
          <input
            type="date"
            required
            value={blockDate}
            onChange={(e) => setBlockDate(e.target.value)}
            className="h-9 rounded-[8px] border border-input bg-background px-2.5 text-xs text-foreground focus:border-primary focus:outline-none"
          />
          <input
            type="text"
            value={blockReason}
            onChange={(e) => setBlockReason(e.target.value)}
            placeholder="Reason (e.g. CME Conference / Personal Leave)"
            className="h-9 flex-1 rounded-[8px] border border-input bg-background px-3 text-xs text-foreground focus:border-primary focus:outline-none"
          />
          <Button type="submit" size="sm" variant="outline" className="h-9 whitespace-nowrap">
            <CalendarOff className="h-3.5 w-3.5 text-primary" />
            <span>Block Date</span>
          </Button>
        </form>

        {store.unavailableDates.length === 0 ? (
          <p className="py-4 text-xs text-muted-foreground">
            No blocked dates configured. All upcoming evening sessions are open.
          </p>
        ) : (
          <div className="divide-y divide-border">
            {store.unavailableDates.map((d) => (
              <div key={d.date} className="flex items-center justify-between gap-3 py-2.5 text-xs">
                <div>
                  <p className="tabular-clinical font-mono font-semibold text-foreground">
                    {d.date}
                  </p>
                  <p className="text-muted-foreground">{d.reason}</p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    clinicActions.toggleUnavailableDate(d.date, "", "doctor");
                    toast.success(`Restored evening clinic availability for ${d.date}`);
                  }}
                  className="inline-flex items-center gap-1 font-medium text-crimson hover:underline whitespace-nowrap"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  <span>Re-open</span>
                </button>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
