import { useState } from "react";
import {
  CheckCircle2,
  Download,
  ExternalLink,
  FileText,
  Lock,
  Pill,
  Printer,
  ShieldCheck,
  X,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import {
  formatSlotRange,
  type AppointmentEntity,
  type PrescriptionVersion,
} from "@/lib/clinic-store";
import { CLINIC_WHATSAPP_DISPLAY } from "@/components/clinic/clinical-primitives";
import { quickPrintPrescription } from "@/components/clinic/prescription-print-portal";
import { cn } from "@/lib/utils";

interface PrescriptionPreviewPanelProps {
  appointment: AppointmentEntity;
  prescription: PrescriptionVersion;
  onDownloadPdf: () => void;
  onOpenFullViewer: () => void;
  onClose: () => void;
}

type PreviewTab = "summary" | "remedies" | "guidance";
type ZoomLevel = 90 | 100 | 115;

const ZOOM_STEPS: readonly ZoomLevel[] = [90, 100, 115];

export function PrescriptionPreviewPanel({
  appointment,
  prescription,
  onDownloadPdf,
  onOpenFullViewer,
  onClose,
}: PrescriptionPreviewPanelProps) {
  const [activeTab, setActiveTab] = useState<PreviewTab>("summary");
  const [zoom, setZoom] = useState<ZoomLevel>(100);

  const issuedDateLabel = new Date(prescription.issuedAt).toLocaleString("en-IN", {
    timeZone: "Asia/Kolkata",
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });

  const stepZoom = (dir: -1 | 1) => {
    const idx = ZOOM_STEPS.indexOf(zoom);
    const next = ZOOM_STEPS[Math.max(0, Math.min(ZOOM_STEPS.length - 1, idx + dir))];
    if (next) setZoom(next);
  };

  return (
    <div
      aria-label={`PDF prescription preview for ${appointment.token} version ${prescription.version}`}
      className="clinical-hairline-card animate-clinical-in mt-3 overflow-hidden border-primary/45 bg-card"
    >
      {/* Interactive Preview Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2.5 border-b border-border bg-surface px-4 py-2.5">
        <div className="flex items-center gap-2 min-w-0">
          <FileText className="h-4 w-4 shrink-0 text-primary" />
          <span className="truncate font-display text-xs font-bold text-foreground">
            Interactive PDF Preview · {appointment.token}_Prescription_v{prescription.version}.pdf
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Section Switcher Tabs */}
          <div
            role="tablist"
            aria-label="Prescription preview sections"
            className="inline-flex items-center rounded-[7px] border border-border bg-card p-0.5"
          >
            {(
              [
                { id: "summary", label: "Summary" },
                { id: "remedies", label: `Remedies (${prescription.remedies.length})` },
                { id: "guidance", label: "Guidance" },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={activeTab === tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={cn(
                  "h-7 rounded-[5px] px-2 text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer",
                  activeTab === tab.id
                    ? "bg-primary text-primary-foreground shadow-xs"
                    : "text-muted-foreground hover:text-foreground",
                )}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {/* Zoom Controls */}
          <div className="inline-flex items-center gap-1 rounded-[7px] border border-border bg-card px-1 py-0.5">
            <button
              type="button"
              onClick={() => stepZoom(-1)}
              disabled={zoom === 90}
              aria-label="Zoom out preview"
              className="inline-flex h-6 w-6 items-center justify-center rounded-[5px] text-muted-foreground hover:text-foreground disabled:opacity-40 cursor-pointer"
            >
              <ZoomOut className="h-3.5 w-3.5" />
            </button>
            <span className="tabular-clinical px-1 font-mono text-[11px] font-semibold text-foreground">
              {zoom}%
            </span>
            <button
              type="button"
              onClick={() => stepZoom(1)}
              disabled={zoom === 115}
              aria-label="Zoom in preview"
              className="inline-flex h-6 w-6 items-center justify-center rounded-[5px] text-muted-foreground hover:text-foreground disabled:opacity-40 cursor-pointer"
            >
              <ZoomIn className="h-3.5 w-3.5" />
            </button>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close prescription preview"
            className="inline-flex h-7 w-7 items-center justify-center rounded-[7px] border border-border bg-card text-muted-foreground hover:text-foreground cursor-pointer"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* Document Sheet Surface */}
      <div
        className={cn(
          "p-4 sm:p-5 transition-all",
          zoom === 90 && "text-[11px]",
          zoom === 100 && "text-xs",
          zoom === 115 && "text-sm",
        )}
      >
        {/* Clinical Letterhead Strip */}
        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-border pb-3.5">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-[8px] border border-border bg-white p-0.5">
              <img
                src="/sri-homeo-care-logo.png"
                alt="Sri Homoeo Care"
                className="h-full w-full object-contain"
              />
            </div>
            <div>
              <p className="font-display font-bold text-foreground">
                Sri Homoeo Care — Digital Prescription
              </p>
              <p className="text-[11px] text-muted-foreground">
                Dr. Sriindhuja C · BHMS, MSc (Psychology) · Reg. No: 9496 ·{" "}
                {CLINIC_WHATSAPP_DISPLAY}
              </p>
            </div>
          </div>
          <div className="text-right">
            <p className="tabular-clinical font-mono font-bold text-primary">
              {appointment.token} · v{prescription.version}
            </p>
            <p className="tabular-clinical text-[11px] text-muted-foreground">{issuedDateLabel}</p>
          </div>
        </div>

        {/* Tab 1: Executive Summary Before Download */}
        {activeTab === "summary" && (
          <div className="mt-4 space-y-3.5">
            <div className="grid gap-3 rounded-[8px] border border-border bg-surface/65 p-3 sm:grid-cols-3">
              <div>
                <span className="block text-[10px] font-medium text-muted-foreground">Patient</span>
                <span className="mt-0.5 block font-semibold text-foreground">
                  {appointment.patientName} ({appointment.patientAge}y · {appointment.patientGender}
                  )
                </span>
              </div>
              <div>
                <span className="block text-[10px] font-medium text-muted-foreground">
                  Consultation Slot
                </span>
                <span className="tabular-clinical mt-0.5 block font-semibold text-foreground">
                  {appointment.date} · {formatSlotRange(appointment.slotTime)}
                </span>
              </div>
              <div>
                <span className="block text-[10px] font-medium text-muted-foreground">
                  Prescription Status
                </span>
                <span className="mt-0.5 inline-flex items-center gap-1 font-semibold text-success">
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  <span>
                    {prescription.isCurrent ? "Current Signed Version" : "Archived Version"}
                  </span>
                </span>
              </div>
            </div>

            <div>
              <p className="font-semibold text-foreground">Chief Consultation Reason</p>
              <p className="mt-0.5 text-muted-foreground">{appointment.reason}</p>
            </div>

            {appointment.patientVisibleSummary && (
              <div>
                <p className="font-semibold text-foreground">Doctor Consultation Summary</p>
                <p className="mt-0.5 leading-relaxed text-muted-foreground">
                  {appointment.patientVisibleSummary}
                </p>
              </div>
            )}

            <div>
              <p className="font-semibold text-foreground">
                Prescribed Remedies At-a-Glance ({prescription.remedies.length})
              </p>
              <ul className="mt-1.5 divide-y divide-border/70 rounded-[8px] border border-border bg-surface/40">
                {prescription.remedies.map((rem) => (
                  <li
                    key={rem.id}
                    className="flex flex-wrap items-center justify-between gap-2 px-3 py-2"
                  >
                    <span className="inline-flex items-center gap-1.5 font-semibold text-foreground">
                      <Pill className="h-3.5 w-3.5 text-primary" />
                      <span>{rem.remedyName}</span>
                      <span className="tabular-clinical font-mono text-primary">{rem.potency}</span>
                    </span>
                    <span className="tabular-clinical text-muted-foreground">
                      {rem.frequency} · {rem.duration}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        )}

        {/* Tab 2: Detailed Remedies & Dosage Schedule */}
        {activeTab === "remedies" && (
          <div className="mt-4 space-y-2.5">
            {prescription.remedies.map((rem, idx) => (
              <div key={rem.id} className="rounded-[8px] border border-border bg-surface/55 p-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-display font-bold text-foreground">
                    {idx + 1}. {rem.remedyName}{" "}
                    <span className="tabular-clinical font-mono text-primary">{rem.potency}</span>
                  </span>
                  <span className="tabular-clinical font-mono text-[11px] font-semibold text-muted-foreground">
                    {rem.duration}
                  </span>
                </div>
                <p className="mt-1 text-muted-foreground">
                  <strong className="text-foreground">Form &amp; Schedule:</strong> {rem.form} ·{" "}
                  {rem.frequency}
                </p>
                {rem.instructions && (
                  <p className="mt-1 leading-relaxed text-muted-foreground">
                    <strong className="text-foreground">Dosage Guidance:</strong> {rem.instructions}
                  </p>
                )}
              </div>
            ))}
          </div>
        )}

        {/* Tab 3: Dietary Guidance & Digital Verification */}
        {activeTab === "guidance" && (
          <div className="mt-4 space-y-3">
            <div className="rounded-[8px] border border-border bg-surface/55 p-3">
              <p className="font-semibold text-foreground">
                Dietary Guidelines &amp; Remedy Storage
              </p>
              {prescription.dietaryGuidelines.length > 0 ? (
                <ul className="mt-1.5 list-disc space-y-1 pl-4 leading-relaxed text-muted-foreground">
                  {prescription.dietaryGuidelines.map((line, i) => (
                    <li key={i}>{line}</li>
                  ))}
                </ul>
              ) : (
                <p className="mt-1 leading-relaxed text-muted-foreground">
                  Maintain a 20–30 minute gap before and after remedies from coffee, strong mint, or
                  camphor. Store globules in a cool, dry place away from direct sunlight.
                </p>
              )}
              {prescription.patientSummaryNote && (
                <p className="mt-2.5 border-t border-border/70 pt-2 text-muted-foreground">
                  <strong className="text-foreground">Patient Care Note:</strong>{" "}
                  {prescription.patientSummaryNote}
                </p>
              )}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 rounded-[8px] border border-primary/30 bg-accent/40 p-3">
              <div className="flex items-center gap-2">
                <ShieldCheck className="h-4 w-4 text-primary shrink-0" />
                <div>
                  <p className="font-semibold text-foreground">
                    Digitally Signed by {prescription.issuedBy}
                  </p>
                  <p className="tabular-clinical text-[11px] text-muted-foreground">
                    Reg. No: 9496 · Permanent Non-Deletable Record
                  </p>
                </div>
              </div>
              <span className="inline-flex items-center gap-1 text-[11px] font-medium text-muted-foreground">
                <Lock className="h-3 w-3 text-primary" />
                <span>PDF 1.4 Verified</span>
              </span>
            </div>
          </div>
        )}
      </div>

      {/* Preview Footer Actions */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border bg-surface/70 px-4 py-2.5">
        <button
          type="button"
          onClick={onOpenFullViewer}
          className="inline-flex items-center gap-1 text-xs font-medium text-muted-foreground transition-colors hover:text-foreground cursor-pointer"
        >
          <ExternalLink className="h-3.5 w-3.5 text-primary" />
          <span>Open Full-Screen Rx Sheet</span>
        </button>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onClose}
            className="btn-eagle-outline inline-flex h-8 items-center rounded-[8px] border border-border bg-card px-3 text-xs font-medium text-foreground cursor-pointer"
          >
            Close Preview
          </button>
          <button
            type="button"
            onClick={() => quickPrintPrescription(appointment, prescription)}
            className="btn-eagle-outline inline-flex h-8 items-center gap-1.5 rounded-[8px] border border-border bg-card px-3 text-xs font-medium text-foreground whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Printer className="h-3.5 w-3.5 text-primary" />
            <span>Quick Print</span>
          </button>
          <button
            type="button"
            onClick={onDownloadPdf}
            className="btn-mayfly inline-flex h-8 items-center gap-1.5 rounded-[8px] bg-primary px-3.5 text-xs font-semibold text-primary-foreground whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Download className="h-3.5 w-3.5" />
            <span>Download Rx PDF</span>
          </button>
        </div>
      </div>
    </div>
  );
}
