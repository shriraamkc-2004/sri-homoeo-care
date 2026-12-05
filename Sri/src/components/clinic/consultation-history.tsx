import { useEffect, useMemo, useState } from "react";
import {
  Calendar,
  Clock,
  Download,
  Eye,
  FileText,
  History,
  Phone,
  Pill,
  Printer,
  Search,
  User,
  Video,
} from "lucide-react";
import { toast } from "sonner";
import {
  formatSlotRange,
  type AppointmentEntity,
  type PrescriptionVersion,
} from "@/lib/clinic-store";
import { downloadPrescriptionPdf } from "@/lib/prescription-pdf";
import { quickPrintPrescription } from "@/components/clinic/prescription-print-portal";
import { EmptyStateCard, QueueStatusLabel } from "@/components/clinic/clinical-primitives";
import { PrescriptionPreviewPanel } from "@/components/clinic/prescription-preview-panel";
import { cn } from "@/lib/utils";

interface ConsultationHistoryProps {
  appointments: AppointmentEntity[];
  profileLabel?: string | undefined;
  showPatientBadge?: boolean | undefined;
  onOpenPrescription: (appt: AppointmentEntity, rx: PrescriptionVersion) => void;
}

type HistoryFilter = "all" | "completed" | "cancelled";

export function ConsultationHistory({
  appointments,
  profileLabel,
  showPatientBadge = false,
  onOpenPrescription,
}: ConsultationHistoryProps) {
  const [filter, setFilter] = useState<HistoryFilter>("all");
  const [query, setQuery] = useState("");
  const [previewRxId, setPreviewRxId] = useState<string | null>(null);

  useEffect(() => {
    setPreviewRxId(null);
  }, [profileLabel]);

  // Strictly past / concluded consultations (never accesses privateClinicalNotes)
  const pastAppointments = useMemo(() => {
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

  const filteredAppointments = useMemo(() => {
    const q = query.trim().toLowerCase();
    return pastAppointments.filter((appt) => {
      if (
        filter === "completed" &&
        appt.status !== "Completed" &&
        appt.status !== "Prescription Ready"
      ) {
        return false;
      }
      if (filter === "cancelled" && appt.status !== "Cancelled" && appt.status !== "No-Show") {
        return false;
      }
      if (!q) return true;
      const remedyNames = appt.prescriptions
        .flatMap((rx) => rx.remedies.map((r) => r.remedyName))
        .join(" ")
        .toLowerCase();
      return (
        appt.token.toLowerCase().includes(q) ||
        appt.reason.toLowerCase().includes(q) ||
        appt.patientName.toLowerCase().includes(q) ||
        appt.date.includes(q) ||
        remedyNames.includes(q)
      );
    });
  }, [pastAppointments, filter, query]);

  const handleDownloadPdf = (appt: AppointmentEntity, rx: PrescriptionVersion) => {
    downloadPrescriptionPdf(appt, rx);
    toast.success(`Downloaded ${appt.token}_Prescription_v${rx.version}.pdf`);
  };

  return (
    <section aria-label="Consultation History" className="space-y-4">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
        <div>
          <div className="flex flex-wrap items-center gap-2 text-xs font-semibold uppercase tracking-wider text-primary">
            <History className="h-3.5 w-3.5" />
            <span>Archive & Records</span>
            {profileLabel && (
              <>
                <span className="text-border">·</span>
                <span className="normal-case font-medium text-foreground">{profileLabel}</span>
              </>
            )}
          </div>
          <h2 className="mt-0.5 font-display text-lg font-bold text-foreground">
            Consultation History
          </h2>
          <p className="text-xs text-muted-foreground">
            Review past consultations, inspect versioned prescriptions, and export signed PDFs
          </p>
        </div>

        {/* Search + Filter Controls */}
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search token, reason, remedy…"
              aria-label="Search consultation history"
              className="h-9 w-52 rounded-[8px] border border-input bg-card pl-8 pr-3 text-xs text-foreground placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            />
          </div>

          <div
            role="tablist"
            aria-label="Filter consultation history"
            className="inline-flex items-center rounded-[8px] border border-border bg-surface p-0.5"
          >
            {(
              [
                { id: "all", label: "All" },
                { id: "completed", label: "Completed" },
                { id: "cancelled", label: "Cancelled" },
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
                    "h-8 rounded-[6px] px-2.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0",
                    active
                      ? "bg-card text-foreground shadow-xs border border-border/80"
                      : "text-muted-foreground hover:text-foreground",
                  )}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {filteredAppointments.length === 0 ? (
        <div className="clinical-hairline-card p-4">
          <EmptyStateCard
            icon={<Calendar className="h-5 w-5" />}
            title="No matching consultations in history"
            description="Completed consultations, doctor visit summaries, and downloadable PDF prescriptions appear here automatically after your evening session."
          />
        </div>
      ) : (
        <div className="space-y-3.5">
          {filteredAppointments.map((appt) => (
            <article key={appt.id} className="clinical-hairline-card p-5">
              {/* Top Row: Token, Date, Reason, Status */}
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="flex items-start gap-3 min-w-0">
                  <div className="flex flex-col items-center justify-center rounded-[10px] border border-border bg-surface px-3 py-2 text-center shrink-0">
                    <span className="font-mono text-[10px] uppercase text-muted-foreground">
                      Token
                    </span>
                    <span className="tabular-clinical font-mono text-sm font-bold text-primary">
                      {appt.token}
                    </span>
                  </div>

                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="font-display text-base font-bold text-foreground">
                        {appt.reason}
                      </h3>
                      <QueueStatusLabel status={appt.status} />
                      {showPatientBadge && (
                        <span className="inline-flex items-center gap-1 rounded-[6px] border border-primary/30 bg-accent/60 px-2 py-0.5 text-[11px] font-semibold text-foreground">
                          <User className="h-3 w-3 text-primary" />
                          <span>{appt.patientName}</span>
                        </span>
                      )}
                    </div>
                    <p className="tabular-clinical mt-1 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                      <span className="inline-flex items-center gap-1 font-medium text-foreground">
                        <Clock className="h-3.5 w-3.5 text-primary" />
                        {appt.date} · {formatSlotRange(appt.slotTime)}
                      </span>
                      <span>·</span>
                      <span className="inline-flex items-center gap-1 capitalize">
                        {appt.callChannel === "whatsapp_video" ? (
                          <Video className="h-3.5 w-3.5 text-success" />
                        ) : (
                          <Phone className="h-3.5 w-3.5 text-primary" />
                        )}
                        {appt.callChannel.replace("_", " ")}
                      </span>
                      <span>·</span>
                      <span>Dr. Sriindhuja C (Reg. 9496)</span>
                    </p>
                  </div>
                </div>
              </div>

              {/* Patient-Visible Clinical Summary (NEVER privateClinicalNotes) */}
              {appt.patientVisibleSummary && (
                <p className="mt-3.5 rounded-[8px] border border-border/80 bg-surface/75 px-3.5 py-2.5 text-xs leading-relaxed text-muted-foreground">
                  <strong className="text-foreground">Consultation Summary:</strong>{" "}
                  {appt.patientVisibleSummary}
                </p>
              )}

              {/* Associated Digital Prescriptions with Direct PDF Download */}
              {appt.prescriptions.length > 0 ? (
                <div className="mt-4 space-y-2 border-t border-border/70 pt-3.5">
                  <p className="font-mono text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                    Associated Digital Prescriptions ({appt.prescriptions.length})
                  </p>
                  <div className="space-y-2.5">
                    {appt.prescriptions.map((rx) => {
                      const isPreviewOpen = previewRxId === rx.id;
                      return (
                        <div key={rx.id}>
                          <div className="flex flex-col justify-between gap-3 rounded-[8px] border border-border bg-surface/60 px-3.5 py-2.5 sm:flex-row sm:items-center">
                            <div className="flex items-start gap-2.5 min-w-0">
                              <Pill className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                              <div className="min-w-0">
                                <div className="flex flex-wrap items-center gap-1.5">
                                  <span className="tabular-clinical font-mono text-xs font-bold text-foreground">
                                    Prescription v{rx.version}
                                  </span>
                                  <span
                                    className={cn(
                                      "rounded-[6px] border px-1.5 py-0.5 text-[10px] font-semibold",
                                      rx.isCurrent
                                        ? "border-success/35 bg-success-bg text-success"
                                        : "border-border bg-card text-muted-foreground",
                                    )}
                                  >
                                    {rx.isCurrent ? "Current" : "Archived"}
                                  </span>
                                </div>
                                <p className="mt-0.5 truncate text-xs text-muted-foreground">
                                  {rx.remedies
                                    .map((r) => `${r.remedyName} ${r.potency}`)
                                    .join(" · ")}
                                </p>
                              </div>
                            </div>

                            <div className="flex flex-wrap items-center gap-2 shrink-0">
                              <button
                                type="button"
                                aria-expanded={isPreviewOpen}
                                onClick={() => setPreviewRxId(isPreviewOpen ? null : rx.id)}
                                className={cn(
                                  "btn-eagle-outline inline-flex h-8 items-center gap-1.5 rounded-[8px] border px-3 text-xs font-medium transition-colors cursor-pointer",
                                  isPreviewOpen
                                    ? "border-primary bg-accent/65 text-primary"
                                    : "border-border bg-card text-foreground",
                                )}
                              >
                                <Eye className="h-3.5 w-3.5 text-primary" />
                                <span>{isPreviewOpen ? "Hide Preview" : "Preview PDF"}</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => onOpenPrescription(appt, rx)}
                                className="btn-eagle-outline inline-flex h-8 items-center gap-1.5 rounded-[8px] border border-border bg-card px-3 text-xs font-medium text-foreground cursor-pointer"
                              >
                                <FileText className="h-3.5 w-3.5 text-primary" />
                                <span>Full Sheet</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDownloadPdf(appt, rx)}
                                className="btn-mayfly inline-flex h-8 items-center gap-1.5 rounded-[8px] bg-primary px-3 text-xs font-semibold text-primary-foreground whitespace-nowrap shrink-0 cursor-pointer"
                              >
                                <Download className="h-3.5 w-3.5" />
                                <span>Download Rx PDF</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => quickPrintPrescription(appt, rx)}
                                className="btn-eagle-outline inline-flex h-8 items-center gap-1.5 rounded-[8px] border border-border bg-card px-3 text-xs font-medium text-foreground whitespace-nowrap shrink-0 cursor-pointer"
                              >
                                <Printer className="h-3.5 w-3.5 text-primary" />
                                <span>Quick Print</span>
                              </button>
                            </div>
                          </div>

                          {isPreviewOpen && (
                            <PrescriptionPreviewPanel
                              appointment={appt}
                              prescription={rx}
                              onDownloadPdf={() => handleDownloadPdf(appt, rx)}
                              onOpenFullViewer={() => onOpenPrescription(appt, rx)}
                              onClose={() => setPreviewRxId(null)}
                            />
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              ) : (
                <div className="mt-3.5 border-t border-border/70 pt-3 text-xs text-muted-foreground">
                  No digital prescription attached to this appointment record.
                </div>
              )}
            </article>
          ))}
        </div>
      )}
    </section>
  );
}
