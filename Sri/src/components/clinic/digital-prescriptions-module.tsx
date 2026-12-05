import { useMemo, useState } from "react";
import { CheckCircle2, Download, Eye, FileText, Package, Pill, Search } from "lucide-react";
import { toast } from "sonner";
import type { Locale } from "@/lib/i18n";
import {
  clinicActions,
  type AppointmentEntity,
  type MedicineDeliveryOrder,
  type PrescriptionVersion,
} from "@/lib/clinic-store";
import { EmptyStateCard } from "@/components/clinic/clinical-primitives";
import { cn } from "@/lib/utils";

export interface PrescriptionEntryPair {
  appt: AppointmentEntity;
  rx: PrescriptionVersion;
}

interface DigitalPrescriptionsModuleProps {
  prescriptions: PrescriptionEntryPair[];
  deliveries: MedicineDeliveryOrder[];
  locale: Locale;
  onOpenPrescription: (pair: PrescriptionEntryPair) => void;
  onDownloadPrescription: (appt: AppointmentEntity, rx: PrescriptionVersion) => void;
}

export function DigitalPrescriptionsModule({
  prescriptions,
  deliveries,
  locale,
  onOpenPrescription,
  onDownloadPrescription,
}: DigitalPrescriptionsModuleProps) {
  const isTa = locale === "ta";
  const [query, setQuery] = useState("");

  const filteredPrescriptions = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return prescriptions;
    return prescriptions.filter(({ appt, rx }) => {
      const remediesText = rx.remedies
        .map((r) => `${r.remedyName} ${r.potency} ${r.frequency}`)
        .join(" ")
        .toLowerCase();
      return (
        appt.token.toLowerCase().includes(q) ||
        appt.reason.toLowerCase().includes(q) ||
        rx.issuedBy.toLowerCase().includes(q) ||
        remediesText.includes(q)
      );
    });
  }, [prescriptions, query]);

  return (
    <section
      id="digital-prescriptions-module"
      aria-label={isTa ? "டிஜிட்டல் மருந்துச் சீட்டுகள்" : "Digital Prescriptions"}
      className="clinical-hairline-card flex flex-col p-5 lg:col-span-5"
    >
      {/* Header */}
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="font-display text-lg font-bold text-foreground">
            {isTa ? "டிஜிட்டல் மருந்துச் சீட்டுகள்" : "Digital Prescriptions"}
          </h2>
          <p className="mt-0.5 text-xs text-muted-foreground">
            {isTa
              ? "மருத்துவமனை லெட்டர்ஹெட் PDF பதிவிறக்கம் & மருந்து அட்டவணை"
              : "Signed digital prescriptions with downloadable clinic letterhead PDFs"}
          </p>
        </div>
        <span className="tabular-clinical font-mono text-xs font-semibold text-primary whitespace-nowrap shrink-0">
          {prescriptions.length} {isTa ? "சீட்டுகள்" : prescriptions.length === 1 ? "Rx" : "Rx"}
        </span>
      </div>

      {/* Optional Filter Input when multiple prescriptions exist */}
      {prescriptions.length > 1 && (
        <div className="relative mt-3.5">
          <Search
            className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground"
            aria-hidden="true"
          />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={
              isTa ? "மருந்து அல்லது டோக்கன் தேடுக..." : "Filter by remedy or token (e.g. SHC-001)..."
            }
            className="h-9 w-full rounded-[8px] border border-border bg-surface/70 pr-3 pl-8 text-xs text-foreground placeholder:text-muted-foreground/75 focus:border-primary focus:bg-card focus:outline-none focus:ring-2 focus:ring-ring/40"
          />
        </div>
      )}

      {/* Scrollable Prescription List */}
      {prescriptions.length === 0 ? (
        <div className="mt-4">
          <EmptyStateCard
            icon={<FileText className="h-5 w-5" />}
            title={isTa ? "மருந்துச் சீட்டுகள் இன்னும் இல்லை" : "No prescriptions issued yet"}
            description={
              isTa
                ? "ஆலோசனைக்குப் பிறகு மருத்துவர் ஸ்ரீஇந்துஜா வழங்கும் டிஜிட்டல் மருந்துச் சீட்டுகள் இங்கே தோன்றும்."
                : "Signed digital prescriptions from Dr. Sriindhuja C appear here immediately after your consultation."
            }
          />
        </div>
      ) : filteredPrescriptions.length === 0 ? (
        <div className="mt-4 rounded-[10px] border border-border bg-surface/60 p-5 text-center text-xs text-muted-foreground">
          <p>No prescriptions match &ldquo;{query}&rdquo;.</p>
          <button
            type="button"
            onClick={() => setQuery("")}
            className="mt-1.5 font-semibold text-primary underline cursor-pointer"
          >
            Clear filter
          </button>
        </div>
      ) : (
        <div
          role="region"
          aria-label="Recent prescriptions list"
          className="mt-4 max-h-[460px] divide-y divide-border/80 overflow-y-auto pr-1"
        >
          {filteredPrescriptions.map(({ appt, rx }) => {
            const linkedDelivery = deliveries.find(
              (d) => d.prescriptionId === rx.id || d.appointmentId === appt.id,
            );
            return (
              <article key={rx.id} className="py-4 first:pt-1 last:pb-1">
                <div className="flex items-start gap-2.5">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[8px] border border-primary/30 bg-accent/60 text-primary">
                    <Pill className="h-4 w-4" aria-hidden="true" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5 text-xs">
                      <span className="tabular-clinical font-mono font-bold text-primary">
                        {appt.token} · v{rx.version}
                      </span>
                      <span aria-hidden="true" className="text-border">
                        ·
                      </span>
                      <span
                        className={cn(
                          "font-semibold",
                          rx.isCurrent ? "text-success" : "text-muted-foreground",
                        )}
                      >
                        {rx.isCurrent ? "Current Rx" : "Archived"}
                      </span>
                    </div>

                    <p className="mt-1 truncate text-xs font-semibold text-foreground sm:text-sm">
                      {rx.remedies.map((r) => `${r.remedyName} ${r.potency}`).join(" · ")}
                    </p>

                    <p className="mt-0.5 text-[11px] text-muted-foreground">
                      {rx.issuedBy} ·{" "}
                      <span className="tabular-clinical font-mono">
                        {new Date(rx.issuedAt).toLocaleDateString("en-IN", {
                          timeZone: "Asia/Kolkata",
                          day: "numeric",
                          month: "short",
                          year: "numeric",
                        })}
                      </span>
                    </p>
                  </div>
                </div>

                {linkedDelivery && (
                  <div className="mt-2.5 flex items-center justify-between rounded-[8px] border border-border bg-surface px-3 py-1.5 text-[11px]">
                    <span className="inline-flex items-center gap-1.5 text-muted-foreground">
                      <Package className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
                      <span>Medicine Courier</span>
                    </span>
                    <span className="font-semibold text-foreground">{linkedDelivery.stage}</span>
                  </div>
                )}

                <div className="mt-3 flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => onDownloadPrescription(appt, rx)}
                    className="btn-mayfly inline-flex h-8 items-center gap-1.5 rounded-[8px] bg-primary px-3 text-xs font-semibold text-primary-foreground whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    <Download className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    <span>{isTa ? "லெட்டர்ஹெட் PDF" : "Letterhead PDF"}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => onOpenPrescription({ appt, rx })}
                    className="btn-eagle-outline inline-flex h-8 items-center gap-1.5 rounded-[8px] border border-border bg-card px-3 text-xs font-medium text-foreground whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <Eye className="h-3.5 w-3.5 text-primary shrink-0" aria-hidden="true" />
                    <span>{isTa ? "முன்னோட்டம்" : "View Rx"}</span>
                  </button>

                  {rx.acknowledgedAt ? (
                    <span className="ml-auto inline-flex items-center gap-1 text-[11px] font-medium text-success">
                      <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>{isTa ? "பெறப்பட்டது" : "Acknowledged"}</span>
                    </span>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        clinicActions.acknowledgePrescription(appt.id, rx.id);
                        toast.success("Prescription receipt acknowledged.");
                      }}
                      className="ml-auto text-xs font-semibold text-primary hover:underline cursor-pointer"
                    >
                      {isTa ? "உறுதிசெய்" : "Acknowledge"}
                    </button>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
