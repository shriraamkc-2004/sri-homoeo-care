import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import {
  formatSlotRange,
  type AppointmentEntity,
  type PrescriptionVersion,
} from "@/lib/clinic-store";
import { CLINIC_WHATSAPP_DISPLAY } from "@/components/clinic/clinical-primitives";
import {
  formatTriageSummaryLine,
  getTriageFlagLabel,
  loadLatestTriageVitals,
  type TriageVitalsRecord,
} from "@/components/clinic/triage-assessment-modal";

interface QuickPrintPayload {
  appointment: AppointmentEntity;
  prescription: PrescriptionVersion;
  triageVitals: TriageVitalsRecord | null;
  printedAt: string;
}

const PRINT_RX_EVENT = "shc-quick-print-rx";

function formatIstDateTime(iso: string): string {
  try {
    return new Date(iso).toLocaleString("en-IN", {
      timeZone: "Asia/Kolkata",
      day: "2-digit",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch {
    return iso;
  }
}

function getChannelLabel(channel: AppointmentEntity["callChannel"]): string {
  if (channel === "whatsapp_video") return "WhatsApp Video";
  if (channel === "whatsapp_voice") return "WhatsApp Voice";
  return "Cellular Phone";
}

/**
 * Triggers direct printer output for a single official Sri Homoeo Care prescription
 * using the print-media query (@media print) without opening popups.
 */
export function quickPrintPrescription(
  appointment: AppointmentEntity,
  prescription: PrescriptionVersion,
  options?: { triageVitals?: TriageVitalsRecord | null | undefined },
): void {
  if (typeof window === "undefined") return;

  const resolvedPatientId = appointment.profileId || appointment.patientUserId;
  const resolvedVitals =
    options?.triageVitals !== undefined
      ? options.triageVitals
      : loadLatestTriageVitals(resolvedPatientId);

  const payload: QuickPrintPayload = {
    appointment,
    prescription,
    triageVitals: resolvedVitals,
    printedAt: new Date().toISOString(),
  };

  window.dispatchEvent(new CustomEvent<QuickPrintPayload>(PRINT_RX_EVENT, { detail: payload }));
}

/**
 * Global print-only portal mounted at the document root.
 * Hidden on screen via `.shc-rx-print-root` and formatted cleanly for A4 direct printer output via `@media print`.
 */
export function PrescriptionPrintPortal() {
  const [mounted, setMounted] = useState(false);
  const [payload, setPayload] = useState<QuickPrintPayload | null>(null);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (typeof window === "undefined") return;

    let fallbackTimer: number | null = null;

    const cleanupBodyClass = () => {
      document.body.classList.remove("shc-printing-rx");
      if (fallbackTimer !== null) {
        window.clearTimeout(fallbackTimer);
        fallbackTimer = null;
      }
    };

    const handleQuickPrint = (event: Event) => {
      const custom = event as CustomEvent<QuickPrintPayload>;
      if (!custom.detail) return;
      setPayload(custom.detail);
      document.body.classList.add("shc-printing-rx");

      // Wait two animation frames so React flushes the portal DOM before opening the print dialog
      window.requestAnimationFrame(() => {
        window.requestAnimationFrame(() => {
          window.print();
        });
      });

      // Fallback cleanup in environments where `afterprint` may not fire
      if (fallbackTimer !== null) {
        window.clearTimeout(fallbackTimer);
      }
      fallbackTimer = window.setTimeout(cleanupBodyClass, 15000);
    };

    window.addEventListener(PRINT_RX_EVENT, handleQuickPrint);
    window.addEventListener("afterprint", cleanupBodyClass);

    return () => {
      window.removeEventListener(PRINT_RX_EVENT, handleQuickPrint);
      window.removeEventListener("afterprint", cleanupBodyClass);
      cleanupBodyClass();
    };
  }, []);

  if (!mounted || !payload || typeof document === "undefined") return null;

  const { appointment, prescription, triageVitals, printedAt } = payload;
  const verificationCode = `SHC-RX-${appointment.date.replace(/-/g, "")}-${appointment.token}-V${prescription.version}`;
  const hasKnownAllergies =
    Boolean(appointment.allergies?.trim()) &&
    !/^(none|no|nil|n\/a|none known|no known allergies)$/i.test(appointment.allergies.trim());

  const sheet = (
    <div className="shc-rx-print-root" aria-hidden="true">
      <article className="shc-rx-print-sheet">
        {/* Top Accent Bar & Official Clinic Letterhead */}
        <header className="shc-rx-print-header">
          <div className="shc-rx-print-brand">
            <img
              src="/sri-homeo-care-logo.png"
              alt="Sri Homoeo Care"
              className="shc-rx-print-logo"
            />
            <div>
              <h1 className="shc-rx-print-clinic-name">SRI HOMOEO CARE</h1>
              <p className="shc-rx-print-tagline">
                Cure at the Core · Classical Constitutional Homoeopathy
              </p>
              <p className="shc-rx-print-meta">
                100% Online Consultation Clinic · Daily Evening Hours: 6:00 PM – 8:00 PM IST
              </p>
            </div>
          </div>

          <div className="shc-rx-print-clinician">
            <p className="shc-rx-print-doctor">Dr. Sriindhuja C</p>
            <p className="shc-rx-print-cred">BHMS, MSc (Psychology)</p>
            <p className="shc-rx-print-reg">Medical Reg. No: 9496</p>
            <p className="shc-rx-print-meta">WhatsApp: {CLINIC_WHATSAPP_DISPLAY}</p>
            <p className="shc-rx-print-meta">Portal: srihomoeocare.in</p>
          </div>
        </header>

        {/* Document Classification & Reference Strip */}
        <div className="shc-rx-print-docbar">
          <div>
            <strong>OFFICIAL CLINICAL PRESCRIPTION</strong>
            <span> · Version v{prescription.version}</span>
            <span> ({prescription.isCurrent ? "Current Signed Version" : "Archived Version"})</span>
          </div>
          <div className="shc-rx-print-mono">
            Ref: {verificationCode} · Issued {formatIstDateTime(prescription.issuedAt)}
          </div>
        </div>

        {/* Patient & Consultation Details Grid */}
        <section className="shc-rx-print-grid">
          <div className="shc-rx-print-field">
            <span className="shc-rx-print-label">Patient Name</span>
            <span className="shc-rx-print-value">{appointment.patientName}</span>
          </div>
          <div className="shc-rx-print-field">
            <span className="shc-rx-print-label">Age / Gender</span>
            <span className="shc-rx-print-value">
              {appointment.patientAge} yrs · {appointment.patientGender}
            </span>
          </div>
          <div className="shc-rx-print-field">
            <span className="shc-rx-print-label">Contact</span>
            <span className="shc-rx-print-value shc-rx-print-mono">
              {appointment.patientMobile}
            </span>
          </div>
          <div className="shc-rx-print-field">
            <span className="shc-rx-print-label">Consultation Token</span>
            <span className="shc-rx-print-value shc-rx-print-mono">{appointment.token}</span>
          </div>
          <div className="shc-rx-print-field">
            <span className="shc-rx-print-label">Consultation Date &amp; Slot</span>
            <span className="shc-rx-print-value shc-rx-print-mono">
              {appointment.date} · {formatSlotRange(appointment.slotTime)}
            </span>
          </div>
          <div className="shc-rx-print-field">
            <span className="shc-rx-print-label">Consultation Mode</span>
            <span className="shc-rx-print-value">{getChannelLabel(appointment.callChannel)}</span>
          </div>
        </section>

        {/* Chief Complaint, Allergies & Triage Vitals */}
        <section className="shc-rx-print-clinical-strip">
          <p>
            <strong>Chief Complaint:</strong> {appointment.reason}
          </p>
          {hasKnownAllergies && (
            <p className="shc-rx-print-allergy">
              <strong>Known Allergies:</strong> {appointment.allergies}
            </p>
          )}
          {triageVitals && (
            <p className="shc-rx-print-mono">
              <strong>Recorded Triage Vitals:</strong> {formatTriageSummaryLine(triageVitals)} ·
              Priority: {triageVitals.priority}
              {triageVitals.flags && triageVitals.flags.length > 0
                ? ` · Flags: ${triageVitals.flags.map((f) => getTriageFlagLabel(f)).join(", ")}`
                : ""}
            </p>
          )}
        </section>

        {/* Prescribed Homoeopathic Remedies Table */}
        <section className="shc-rx-print-section">
          <h2 className="shc-rx-print-heading">Rx — Prescribed Homoeopathic Remedies</h2>
          <table className="shc-rx-print-table">
            <thead>
              <tr>
                <th className="w-[6%]">#</th>
                <th className="w-[26%]">Remedy &amp; Potency</th>
                <th className="w-[20%]">Form</th>
                <th className="w-[28%]">Dosage &amp; Frequency</th>
                <th className="w-[20%]">Duration</th>
              </tr>
            </thead>
            <tbody>
              {prescription.remedies.map((rem, index) => (
                <tr key={rem.id}>
                  <td className="shc-rx-print-mono">{index + 1}</td>
                  <td>
                    <div className="shc-rx-print-remedy-name">
                      {rem.remedyName} <span className="shc-rx-print-mono">{rem.potency}</span>
                    </div>
                    {rem.instructions && (
                      <div className="shc-rx-print-remedy-note">{rem.instructions}</div>
                    )}
                  </td>
                  <td>{rem.form}</td>
                  <td>{rem.frequency}</td>
                  <td className="shc-rx-print-mono">{rem.duration}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>

        {/* Dietary Guidelines & Remedy Handling */}
        <section className="shc-rx-print-section">
          <h2 className="shc-rx-print-heading">Dietary Precautions &amp; Remedy Handling</h2>
          <ul className="shc-rx-print-list">
            {(prescription.dietaryGuidelines.length > 0
              ? prescription.dietaryGuidelines
              : [
                  "Maintain a 20–30 minute buffer before and after remedies from coffee, strong mint, or camphor.",
                  "Allow globules to dissolve gently under a clean tongue without chewing.",
                  "Store remedies tightly capped in a cool, dry place away from direct sunlight and strong aromas.",
                ]
            ).map((line, idx) => (
              <li key={idx}>{line}</li>
            ))}
          </ul>
        </section>

        {/* Patient-Visible Advice & Consultation Summary (NEVER prints privateClinicalNotes) */}
        {(prescription.patientSummaryNote || appointment.patientVisibleSummary) && (
          <section className="shc-rx-print-section">
            <h2 className="shc-rx-print-heading">Clinical Advice &amp; Follow-Up Instructions</h2>
            {prescription.patientSummaryNote && (
              <p className="shc-rx-print-body">{prescription.patientSummaryNote}</p>
            )}
            {appointment.patientVisibleSummary && (
              <p className="shc-rx-print-body">
                <strong>Visit Summary:</strong> {appointment.patientVisibleSummary}
              </p>
            )}
          </section>
        )}

        {/* Digital Signature & Print Verification Footer */}
        <footer className="shc-rx-print-footer">
          <div>
            <p className="shc-rx-print-meta">
              Digitally Verified Record · Non-Deletable Clinical Audit Copy
            </p>
            <p className="shc-rx-print-meta shc-rx-print-mono">
              Ref: {verificationCode} · Printed: {formatIstDateTime(printedAt)}
            </p>
          </div>
          <div className="shc-rx-print-signature">
            <p className="shc-rx-print-sig-name">Dr. Sriindhuja C</p>
            <p className="shc-rx-print-meta">BHMS, MSc (Psychology) · Reg. No: 9496</p>
            <p className="shc-rx-print-meta">Authorized Digital Signature · Sri Homoeo Care</p>
          </div>
        </footer>
      </article>
    </div>
  );

  return createPortal(sheet, document.body);
}
