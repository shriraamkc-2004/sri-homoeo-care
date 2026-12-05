import React from "react";
import {
  formatSlotRange,
  type AppointmentEntity,
  type PrescriptionVersion,
} from "@/lib/clinic-store";
import { CLINIC_WHATSAPP_DISPLAY } from "@/components/clinic/clinical-primitives";
import "./prescription-sheet.css";

interface PrescriptionSheetProps {
  appointment: AppointmentEntity;
  prescription: PrescriptionVersion;
  logoSrc?: string;
  doctorName?: string;
  qualification?: string;
  registrationNumber?: string;
  phone?: string;
  instagram?: string;
  email?: string;
  onClose?: () => void;
  onDownloadPdf?: () => void;
  onPrint?: () => void;
}

export default function PrescriptionSheet({
  appointment,
  prescription,
  logoSrc = "/sri-homeo-care-logo.png",
  doctorName = "Dr. SRIINDHUJA C",
  qualification = "BHMS, M.Sc. (Psy)",
  registrationNumber = "9496",
  phone = CLINIC_WHATSAPP_DISPLAY,
  instagram = "srihomoeocare",
  email = "srihomoeoclinic@outlook.com",
  onClose,
  onDownloadPdf,
  onPrint,
}: PrescriptionSheetProps) {
  const verificationCode = `SHC-RX-${appointment.date.replace(/-/g, "")}-${appointment.token}-V${prescription.version}`;
  const issuedDateStr = new Date(prescription.issuedAt).toLocaleString("en-IN", {
    timeZone: "Asia/Kolkata",
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });

  return (
    <div className="shc-prescription-wrapper">
      <div className="shc-prescription-sheet">
        {/* HEADER */}
        <header className="shc-prescription-header">
          <div className="shc-brand-section">
            <img src={logoSrc} alt="Sri Homoeo Care Emblem" className="shc-brand-logo" />

            <div className="shc-brand-name">
              <h1>SRI HOMOEO</h1>
              <h2>CARE</h2>
              <p>Cure at the Core</p>
            </div>
          </div>

          <div className="shc-doctor-section">
            <h2>{doctorName}</h2>
            <p>{qualification}</p>
            <span>Regd. No.: {registrationNumber}</span>
          </div>
        </header>

        {/* CONTACT DETAILS */}
        <section className="shc-contact-section">
          <span>☎ {phone}</span>
          <span>◎ {instagram}</span>
          <span>✉ {email}</span>
        </section>

        {/* SERVICES */}
        <section className="shc-services-bar">
          <span>✦ Classical Homoeopathic Consultation</span>
          <span>✦ Constitutional Care</span>
          <span>✦ Psychosomatic Support</span>
        </section>

        {/* PATIENT DETAILS */}
        <section className="shc-patient-details">
          <div className="shc-patient-left">
            <div className="shc-field-row">
              <span className="shc-label">Patient Name:</span>
              <span className="shc-val">{appointment.patientName}</span>
            </div>

            <div className="shc-field-row">
              <span className="shc-label">Age / Gender:</span>
              <span className="shc-val">
                {appointment.patientAge} yrs / {appointment.patientGender}
              </span>
            </div>

            <div className="shc-field-row">
              <span className="shc-label">Phone Number:</span>
              <span className="shc-val font-mono">{appointment.patientMobile}</span>
            </div>
          </div>

          <div className="shc-patient-right">
            <div className="shc-field-row">
              <span className="shc-label">Date &amp; Slot:</span>
              <span className="shc-val font-mono">
                {appointment.date} · {formatSlotRange(appointment.slotTime)}
              </span>
            </div>

            <div className="shc-field-row">
              <span className="shc-label">Token / Ref:</span>
              <span className="shc-val font-mono">
                {appointment.token} (v{prescription.version})
              </span>
            </div>

            <div className="shc-field-row">
              <span className="shc-label">Verification:</span>
              <span className="shc-val font-mono text-[11px] text-primary">{verificationCode}</span>
            </div>
          </div>
        </section>

        {/* PRESCRIPTION AREA */}
        <main className="shc-prescription-body">
          <div className="shc-rx-heading">
            <span>Rx</span>
          </div>

          <img src={logoSrc} alt="" aria-hidden="true" className="shc-watermark-logo" />

          <div className="shc-remedies-container">
            {prescription.remedies.length === 0 ? (
              <p className="py-6 text-center italic text-muted-foreground">
                No remedies prescribed in this version.
              </p>
            ) : (
              <table className="shc-remedy-table">
                <thead>
                  <tr>
                    <th className="w-10">#</th>
                    <th>Remedy &amp; Potency</th>
                    <th className="w-24">Form</th>
                    <th className="w-36">Frequency</th>
                    <th className="w-24">Duration</th>
                  </tr>
                </thead>
                <tbody>
                  {prescription.remedies.map((rem, idx) => (
                    <tr key={rem.id}>
                      <td className="text-center font-bold">{idx + 1}</td>
                      <td>
                        <span className="font-bold text-foreground">{rem.remedyName}</span>{" "}
                        <span className="tabular-clinical font-semibold text-primary">
                          {rem.potency}
                        </span>
                        {rem.instructions && (
                          <p className="mt-1 text-xs italic text-muted-foreground">
                            Note: {rem.instructions}
                          </p>
                        )}
                      </td>
                      <td>{rem.form}</td>
                      <td className="font-medium">{rem.frequency}</td>
                      <td>{rem.duration}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}

            {prescription.patientSummaryNote?.trim() && (
              <div className="mt-4 rounded-[8px] border border-border bg-surface/50 p-3 text-xs">
                <strong className="text-foreground">Physician Clinical Advice:</strong>
                <p className="mt-1 whitespace-pre-wrap text-muted-foreground">
                  {prescription.patientSummaryNote}
                </p>
              </div>
            )}
          </div>
        </main>

        {/* BOTTOM SECTION */}
        <footer className="shc-prescription-footer">
          <div className="shc-general-advice">
            <h3>General &amp; Dietary Guidance</h3>
            <ul>
              <li>Take medicines as prescribed on clean tongue.</li>
              <li>Maintain 30-minute gap before and after from coffee, mint, or food.</li>
              <li>Store remedies in a cool, dry place away from strong odors.</li>
              <li>
                Issued on {issuedDateStr} by {prescription.issuedBy}.
              </li>
            </ul>
          </div>

          <div className="shc-signature">
            <div className="shc-sig-line"></div>
            <strong>Dr. Sriindhuja C</strong>
            <p className="text-[10px] text-muted-foreground">Reg. No: 9496</p>
          </div>
        </footer>

        {/* BRAND FOOTER */}
        <div className="shc-brand-footer">
          <span>✦</span>
          SRI HOMOEO CARE
          <span>|</span>
          Cure at the Core
          <span>✦</span>
        </div>
      </div>

      {/* PRINT / DOWNLOAD CONTROLS */}
      <div className="shc-print-controls no-print">
        {onPrint && (
          <button type="button" onClick={onPrint} className="shc-btn-primary">
            Print Prescription
          </button>
        )}
        {onDownloadPdf && (
          <button type="button" onClick={onDownloadPdf} className="shc-btn-secondary">
            Download A4 PDF
          </button>
        )}
        {onClose && (
          <button type="button" onClick={onClose} className="shc-btn-outline">
            Close Preview
          </button>
        )}
      </div>
    </div>
  );
}
