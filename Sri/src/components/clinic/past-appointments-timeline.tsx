import { useMemo, useState } from "react";
import {
  Calendar,
  Clock,
  FileText,
  History,
  Phone,
  Search,
  Stethoscope,
  User,
  Video,
} from "lucide-react";
import type { Locale } from "@/lib/i18n";
import {
  formatSlotRange,
  type AppointmentEntity,
  type PrescriptionVersion,
} from "@/lib/clinic-store";
import { EmptyStateCard, QueueStatusLabel } from "@/components/clinic/clinical-primitives";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

interface PastAppointmentsTimelineProps {
  appointments: AppointmentEntity[];
  profileLabel: string;
  showPatientBadge?: boolean | undefined;
  locale: Locale;
  onOpenPrescription?: ((appt: AppointmentEntity, rx: PrescriptionVersion) => void) | undefined;
}

type TimelineFilter = "all" | "completed" | "cancelled";

function formatVisitDateHeading(isoDate: string, locale: Locale): string {
  try {
    const parsed = new Date(`${isoDate}T12:00:00+05:30`);
    return parsed.toLocaleDateString(locale === "ta" ? "ta-IN" : "en-IN", {
      timeZone: "Asia/Kolkata",
      weekday: "short",
      day: "numeric",
      month: "short",
      year: "numeric",
    });
  } catch {
    return isoDate;
  }
}

export function PastAppointmentsTimeline({
  appointments,
  profileLabel,
  showPatientBadge = false,
  locale,
  onOpenPrescription,
}: PastAppointmentsTimelineProps) {
  const isTa = locale === "ta";
  const [filter, setFilter] = useState<TimelineFilter>("all");
  const [query, setQuery] = useState("");

  // Strictly concluded / past consultations (NEVER accesses privateClinicalNotes)
  const pastVisits = useMemo(() => {
    return appointments
      .filter(
        (a) =>
          a.status === "Completed" ||
          a.status === "Prescription Ready" ||
          a.status === "Cancelled" ||
          a.status === "No-Show",
      )
      .sort((a, b) => `${b.date}T${b.slotTime}`.localeCompare(`${a.date}T${a.slotTime}`));
  }, [appointments]);

  const filteredVisits = useMemo(() => {
    const q = query.trim().toLowerCase();
    return pastVisits.filter((visit) => {
      if (
        filter === "completed" &&
        visit.status !== "Completed" &&
        visit.status !== "Prescription Ready"
      ) {
        return false;
      }
      if (filter === "cancelled" && visit.status !== "Cancelled" && visit.status !== "No-Show") {
        return false;
      }
      if (!q) return true;
      const assignedDoctor =
        visit.prescriptions[0]?.issuedBy ?? "Dr. Sriindhuja C (BHMS, MSc Psychology)";
      return (
        visit.date.toLowerCase().includes(q) ||
        visit.reason.toLowerCase().includes(q) ||
        visit.token.toLowerCase().includes(q) ||
        assignedDoctor.toLowerCase().includes(q) ||
        visit.patientName.toLowerCase().includes(q)
      );
    });
  }, [pastVisits, filter, query]);

  return (
    <section
      id="past-appointments"
      aria-label={isTa ? "முந்தைய ஆலோசனைகள் காலவரிசை" : "Past Appointments Timeline"}
      className="clinical-hairline-card p-5 sm:p-6"
    >
      {/* Header & Controls */}
      <div className="flex flex-col justify-between gap-4 border-b border-border pb-4 lg:flex-row lg:items-center">
        <div>
          <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-primary">
            <History className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>{isTa ? "காலவரிசை பதிவு" : "Chronological Visit Timeline"}</span>
            <span aria-hidden="true" className="text-border">
              ·
            </span>
            <span className="font-normal text-muted-foreground">{profileLabel}</span>
          </div>
          <h2 className="mt-1 font-display text-lg font-bold text-foreground">
            {isTa ? "முந்தைய ஆலோசனைகள் (Past Appointments)" : "Past Appointments"}
          </h2>
          <p className="text-xs text-muted-foreground">
            {isTa
              ? "முந்தைய ஆலோசனை தேதிகள், வருகைக்கான காரணம் மற்றும் நியமிக்கப்பட்ட மருத்துவர் விவரங்கள்."
              : "Complete timeline of previous visit dates, consultation reasons, and assigned practitioner."}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={isTa ? "தேதி, காரணம், மருத்துவர்..." : "Filter by date, reason, doctor…"}
              aria-label="Filter past appointments timeline"
              className="h-9 w-52 rounded-[8px] border border-input bg-background pl-8 pr-3 text-xs text-foreground placeholder:text-muted-foreground focus:border-primary focus:outline-none"
            />
          </div>

          <div
            role="tablist"
            aria-label="Filter past appointments"
            className="inline-flex rounded-[8px] border border-border bg-surface p-0.5"
          >
            {(
              [
                { id: "all", en: "All", ta: "அனைத்தும்" },
                { id: "completed", en: "Completed", ta: "முடிந்தவை" },
                { id: "cancelled", en: "Cancelled", ta: "ரத்தானவை" },
              ] as const
            ).map((tab) => {
              const active = filter === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setFilter(tab.id)}
                  className={cn(
                    "h-8 rounded-[6px] px-2.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer",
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
        </div>
      </div>

      {/* Vertical Timeline View */}
      <div className="mt-5">
        {filteredVisits.length === 0 ? (
          <EmptyStateCard
            icon={<Calendar className="h-5 w-5" />}
            title={isTa ? "முந்தைய ஆலோசனைகள் இல்லை" : "No past appointments found"}
            description={
              isTa
                ? "முடிந்த ஆலோசனைகள் அவற்றின் தேதி, காரணம் மற்றும் மருத்துவருடன் இங்கே காலவரிசையில் தோன்றும்."
                : "Completed consultations appear here in chronological order with visit date, reason, and assigned doctor."
            }
          />
        ) : (
          <ol className="relative ml-3 space-y-5 border-l-2 border-border pl-6">
            {filteredVisits.map((visit, idx) => {
              const isCompleted =
                visit.status === "Completed" || visit.status === "Prescription Ready";
              const assignedDoctor =
                visit.prescriptions[0]?.issuedBy ??
                "Dr. Sriindhuja C, BHMS, MSc (Psychology) · Reg. No: 9496";
              const primaryRx =
                visit.prescriptions.find((rx) => rx.isCurrent) ?? visit.prescriptions[0];

              return (
                <li key={visit.id} className="relative">
                  {/* Timeline Node Dot */}
                  <span
                    aria-hidden="true"
                    className={cn(
                      "absolute -left-[33px] top-1.5 flex h-4 w-4 items-center justify-center rounded-full border-2 bg-card",
                      isCompleted
                        ? idx === 0
                          ? "border-primary"
                          : "border-success"
                        : "border-muted-foreground/60",
                    )}
                  >
                    <span
                      className={cn(
                        "h-2 w-2 rounded-full",
                        isCompleted
                          ? idx === 0
                            ? "bg-primary"
                            : "bg-success"
                          : "bg-muted-foreground/50",
                      )}
                    />
                  </span>

                  {/* Timeline Entry Card */}
                  <article className="rounded-[10px] border border-border bg-surface/50 p-4 transition-colors hover:border-primary/40">
                    {/* Top Meta Bar: Visit Date + Time + Token + Status */}
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2 text-xs">
                        <time
                          dateTime={visit.date}
                          className="tabular-clinical inline-flex items-center gap-1.5 font-mono font-bold text-primary"
                        >
                          <Calendar className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                          <span>{formatVisitDateHeading(visit.date, locale)}</span>
                        </time>
                        <span aria-hidden="true" className="text-border">
                          ·
                        </span>
                        <span className="tabular-clinical inline-flex items-center gap-1 text-muted-foreground">
                          <Clock className="h-3 w-3 shrink-0" aria-hidden="true" />
                          <span>{formatSlotRange(visit.slotTime)} IST</span>
                        </span>
                        <span aria-hidden="true" className="text-border">
                          ·
                        </span>
                        <span className="tabular-clinical font-mono text-[11px] font-semibold text-foreground/85">
                          {visit.token}
                        </span>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        {showPatientBadge && (
                          <span className="inline-flex items-center gap-1 rounded-[6px] border border-primary/30 bg-accent/55 px-2 py-0.5 text-[10px] font-semibold text-foreground">
                            <User className="h-3 w-3 text-primary" aria-hidden="true" />
                            <span>{visit.patientName}</span>
                          </span>
                        )}
                        <QueueStatusLabel status={visit.status} />
                      </div>
                    </div>

                    {/* Core Timeline Content: Reason for Visit & Assigned Doctor */}
                    <div className="mt-3 grid gap-3 sm:grid-cols-12 sm:items-end">
                      <div className="space-y-1.5 sm:col-span-8">
                        <div>
                          <span className="font-mono text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                            {isTa ? "வருகைக்கான காரணம்" : "Reason for Visit"}
                          </span>
                          <h3 className="mt-0.5 font-display text-sm font-bold text-foreground sm:text-base">
                            {visit.reason}
                          </h3>
                        </div>

                        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
                          <span className="inline-flex items-center gap-1.5 font-medium text-foreground">
                            <Stethoscope
                              className="h-3.5 w-3.5 shrink-0 text-primary"
                              aria-hidden="true"
                            />
                            <span>
                              {isTa ? "மருத்துவர்:" : "Assigned Doctor:"} {assignedDoctor}
                            </span>
                          </span>
                          <span className="inline-flex items-center gap-1 capitalize">
                            {visit.callChannel === "whatsapp_video" ? (
                              <Video className="h-3.5 w-3.5 text-success" aria-hidden="true" />
                            ) : (
                              <Phone className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
                            )}
                            <span>{visit.callChannel.replace(/_/g, " ")}</span>
                          </span>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 sm:col-span-4 sm:justify-end">
                        {primaryRx && onOpenPrescription && (
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            onClick={() => onOpenPrescription(visit, primaryRx)}
                            className="whitespace-nowrap shrink-0"
                          >
                            <FileText className="h-3.5 w-3.5 text-primary" />
                            <span>{isTa ? "மருந்துச் சீட்டு" : `View Rx v${primaryRx.version}`}</span>
                          </Button>
                        )}
                      </div>
                    </div>

                    {visit.patientVisibleSummary && (
                      <p className="mt-3 border-t border-border/70 pt-2.5 text-xs leading-relaxed text-muted-foreground">
                        <strong className="text-foreground">
                          {isTa ? "மருத்துவர் குறிப்பு:" : "Visit Note:"}
                        </strong>{" "}
                        {visit.patientVisibleSummary}
                      </p>
                    )}
                  </article>
                </li>
              );
            })}
          </ol>
        )}
      </div>
    </section>
  );
}
