import { useMemo, useState } from "react";
import {
  AlertTriangle,
  Clock,
  ExternalLink,
  FileDown,
  MapPin,
  MessageCircle,
  Navigation,
  Phone,
  Search,
  Send,
  ShieldAlert,
  X,
} from "lucide-react";
import { toast } from "sonner";
import type { Locale } from "@/lib/i18n";
import type { AppointmentEntity, MedicalDocument, PrescriptionVersion } from "@/lib/clinic-store";
import { downloadPrescriptionPdf } from "@/lib/prescription-pdf";
import {
  buildClinicWhatsAppUrl,
  CLINIC_WHATSAPP_DISPLAY,
} from "@/components/clinic/clinical-primitives";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

interface QuickActionsRowProps {
  profileLabel: string;
  locale: Locale;
  latestPrescriptionPair?: { appt: AppointmentEntity; rx: PrescriptionVersion } | undefined;
  latestDocument?: MedicalDocument | undefined;
  nextAppointmentToken?: string | undefined;
  onLogUrgentSymptom: (summary: string) => void;
}

interface PharmacyLocation {
  id: string;
  name: string;
  city: string;
  address: string;
  hours: string;
  phone: string;
  stockHighlights: string;
  coords: { x: number; y: number };
  mapsQuery: string;
  isClinicDispatch?: boolean;
}

const VERIFIED_HOMOEOPATHY_PHARMACIES: PharmacyLocation[] = [
  {
    id: "shc-dispatch",
    name: "Sri Homoeo Care Central Remedy Dispatch",
    city: "Online / Pan-India",
    address: "Direct sealed constitutional remedy courier from Dr. Sriindhuja C's clinic desk",
    hours: "Mon–Sun · Dispatch within 24 hrs of Rx",
    phone: CLINIC_WHATSAPP_DISPLAY,
    stockHighlights: "Constitutional dilutions (30C–10M), medicated globules, mother tinctures",
    coords: { x: 52, y: 46 },
    mapsQuery: "Chennai Tamil Nadu Homoeopathic Pharmacy",
    isClinicDispatch: true,
  },
  {
    id: "ph-chennai-anna",
    name: "Schwabe & SBL Homoeo Dispensary — Anna Nagar",
    city: "Chennai",
    address: "2nd Avenue, Anna Nagar East, Chennai, Tamil Nadu 600102",
    hours: "9:00 AM – 9:00 PM IST",
    phone: "+91 44 2621 4480",
    stockHighlights: "German & Indian dilutions, biochemic tablets, LM potencies",
    coords: { x: 73, y: 58 },
    mapsQuery: "Homoeopathic Pharmacy Anna Nagar Chennai",
  },
  {
    id: "ph-coimbatore",
    name: "RS Puram Classical Homoeo Medicals",
    city: "Coimbatore",
    address: "DB Road, R.S. Puram, Coimbatore, Tamil Nadu 641002",
    hours: "9:30 AM – 8:30 PM IST",
    phone: "+91 422 254 3190",
    stockHighlights: "Centicimal & LM potencies, pediatric globules, external tinctures",
    coords: { x: 38, y: 74 },
    mapsQuery: "Homoeopathic Pharmacy RS Puram Coimbatore",
  },
  {
    id: "ph-madurai",
    name: "Meenakshi Homoeo Pharmacy — KK Nagar",
    city: "Madurai",
    address: "80 Feet Road, KK Nagar, Madurai, Tamil Nadu 625020",
    hours: "9:00 AM – 8:30 PM IST",
    phone: "+91 452 258 7721",
    stockHighlights: "Dilutions, biochemic tissue salts, SBL & Dr. Reckeweg stock",
    coords: { x: 54, y: 82 },
    mapsQuery: "Homoeopathic Pharmacy KK Nagar Madurai",
  },
  {
    id: "ph-bengaluru",
    name: "Indiranagar Homoeopathic Pharmacy",
    city: "Bengaluru",
    address: "100 Feet Road, Indiranagar, Bengaluru, Karnataka 560038",
    hours: "9:30 AM – 9:00 PM IST",
    phone: "+91 80 2528 6410",
    stockHighlights: "Full classical repertory stock, Dr. Willmar Schwabe & SBL",
    coords: { x: 35, y: 40 },
    mapsQuery: "Homoeopathic Pharmacy Indiranagar Bengaluru",
  },
];

const URGENT_SYMPTOM_TYPES = [
  "Sudden Fever / Chills",
  "Severe Migraine / Vertigo",
  "Acute Skin Flare / Rash",
  "Sleep / Anxiety Distress",
  "Remedy Reaction Question",
] as const;

function downloadClinicalDocumentFallback(doc: MedicalDocument, profileLabel: string) {
  const content = [
    "SRI HOMOEO CARE — CLINICAL DOCUMENT RECORD",
    "Dr. Sriindhuja C, BHMS, MSc (Psychology) · Reg. No: 9496",
    "------------------------------------------------------------",
    `Patient Profile : ${profileLabel}`,
    `File Name       : ${doc.fileName}`,
    `Category        : ${doc.category}`,
    `Uploaded At     : ${new Date(doc.uploadedAt).toLocaleString("en-IN", { timeZone: "Asia/Kolkata" })}`,
    `Summary Note    : ${doc.previewNote ?? "Clinical report archived in patient document vault."}`,
    "------------------------------------------------------------",
    `WhatsApp Clinic Desk: ${CLINIC_WHATSAPP_DISPLAY} · Daily 6:00–8:00 PM IST`,
  ].join("\n");

  const blob = new Blob([content], { type: "text/plain;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = `${doc.fileName.replace(/\.[^.]+$/, "")}_VaultRecord.txt`;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function QuickActionsRow({
  profileLabel,
  locale,
  latestPrescriptionPair,
  latestDocument,
  nextAppointmentToken,
  onLogUrgentSymptom,
}: QuickActionsRowProps) {
  const isTa = locale === "ta";

  // Urgent Symptom Modal state
  const [urgentModalOpen, setUrgentModalOpen] = useState(false);
  const [urgentCategory, setUrgentCategory] = useState<string>(URGENT_SYMPTOM_TYPES[0]);
  const [urgentSeverity, setUrgentSeverity] = useState<"moderate" | "high">("high");
  const [urgentDetails, setUrgentDetails] = useState("");

  // Pharmacy Map Modal state
  const [pharmacyModalOpen, setPharmacyModalOpen] = useState(false);
  const [pharmacyQuery, setPharmacyQuery] = useState("");
  const [selectedPharmacyId, setSelectedPharmacyId] = useState<string>(
    VERIFIED_HOMOEOPATHY_PHARMACIES[0]?.id ?? "shc-dispatch",
  );

  const filteredPharmacies = useMemo(() => {
    const q = pharmacyQuery.trim().toLowerCase();
    if (!q) return VERIFIED_HOMOEOPATHY_PHARMACIES;
    return VERIFIED_HOMOEOPATHY_PHARMACIES.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        p.city.toLowerCase().includes(q) ||
        p.address.toLowerCase().includes(q),
    );
  }, [pharmacyQuery]);

  const activePharmacy =
    filteredPharmacies.find((p) => p.id === selectedPharmacyId) ??
    filteredPharmacies[0] ??
    VERIFIED_HOMOEOPATHY_PHARMACIES[0];

  const handleDownloadLatestReport = () => {
    if (latestPrescriptionPair) {
      downloadPrescriptionPdf(latestPrescriptionPair.appt, latestPrescriptionPair.rx);
      toast.success(
        isTa
          ? `${latestPrescriptionPair.appt.token} சமீபத்திய மருந்துச் சீட்டு PDF பதிவிறக்கப்பட்டது.`
          : `Downloaded latest signed Rx (${latestPrescriptionPair.appt.token} v${latestPrescriptionPair.rx.version}).`,
      );
      return;
    }

    if (latestDocument) {
      downloadClinicalDocumentFallback(latestDocument, profileLabel);
      toast.success(
        isTa
          ? `${latestDocument.fileName} அறிக்கை பதிவிறக்கப்பட்டது.`
          : `Downloaded latest clinical report (${latestDocument.fileName}).`,
      );
      return;
    }

    toast.info(
      isTa
        ? `${profileLabel} சுயவிவரத்தில் இன்னும் அறிக்கைகள் எதுவும் இல்லை.`
        : `No signed prescriptions or reports found yet for ${profileLabel}.`,
    );
  };

  const handleSubmitUrgentSymptom = (e: React.FormEvent) => {
    e.preventDefault();
    const detailText = urgentDetails.trim();
    if (!detailText) {
      toast.error(
        isTa
          ? "தயவுசெய்து அவசர அறிகுறியை சுருக்கமாக விளக்கவும்."
          : "Please describe the urgent symptom briefly before submitting.",
      );
      return;
    }

    const formatted = `${urgentCategory} (${urgentSeverity === "high" ? "High Priority" : "Moderate Flare"}): ${detailText}`;
    onLogUrgentSymptom(formatted);
    toast.success(
      isTa
        ? "அவசர அறிகுறி உங்கள் மருத்துவக் குறிப்புகளில் சேர்க்கப்பட்டது."
        : "Urgent symptom logged to your Clinical Notes for Dr. Sriindhuja C.",
    );
    setUrgentDetails("");
    setUrgentModalOpen(false);
  };

  const urgentWhatsAppUrl = buildClinicWhatsAppUrl(
    [
      `URGENT SYMPTOM REPORT — Sri Homoeo Care`,
      `Patient: ${profileLabel}${nextAppointmentToken ? ` · Token ${nextAppointmentToken}` : ""}`,
      `Category: ${urgentCategory} (${urgentSeverity === "high" ? "High Priority" : "Moderate"})`,
      `Details: ${urgentDetails.trim() || "Requesting guidance from Dr. Sriindhuja C."}`,
    ].join("\n"),
  );

  return (
    <>
      <section
        aria-label={isTa ? "விரைவுச் செயல்கள்" : "Quick Actions"}
        className="clinical-hairline-card p-4 sm:p-5"
      >
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
          <div>
            <h2 className="font-display text-sm font-bold text-foreground sm:text-base">
              {isTa ? "விரைவுச் செயல்கள்" : "Quick Actions"}
            </h2>
            <p className="text-xs text-muted-foreground">
              {isTa
                ? `${profileLabel} பராமரிப்புக்கான உடனடி மருத்துவக் கருவிகள்`
                : `One-tap care tools for ${profileLabel}`}
            </p>
          </div>

          <div className="grid grid-cols-1 gap-2.5 sm:flex sm:flex-wrap sm:items-center">
            <button
              type="button"
              onClick={() => setUrgentModalOpen(true)}
              className="btn-mayfly inline-flex h-10 items-center justify-center gap-2 rounded-[10px] border border-crimson/40 bg-crimson px-4 text-xs font-semibold text-white whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
            >
              <AlertTriangle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>{isTa ? "அவசர அறிகுறி அறிவிப்பு" : "Report Urgent Symptom"}</span>
            </button>

            <button
              type="button"
              onClick={handleDownloadLatestReport}
              className="btn-mayfly inline-flex h-10 items-center justify-center gap-2 rounded-[10px] bg-primary px-4 text-xs font-semibold text-primary-foreground whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
            >
              <FileDown className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>{isTa ? "சமீபத்திய அறிக்கை பதிவிறக்கம்" : "Download Latest Report"}</span>
            </button>

            <button
              type="button"
              onClick={() => setPharmacyModalOpen(true)}
              className="btn-mayfly inline-flex h-10 items-center justify-center gap-2 rounded-[10px] border border-primary/45 bg-surface px-4 text-xs font-semibold text-foreground hover:border-primary whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
            >
              <MapPin className="h-3.5 w-3.5 shrink-0 text-primary" aria-hidden="true" />
              <span>{isTa ? "மருந்தக வரைபடம்" : "View Pharmacy Map"}</span>
            </button>
          </div>
        </div>
      </section>

      {/* ==================== MODAL 1: REPORT URGENT SYMPTOM ==================== */}
      {urgentModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="urgent-symptom-dialog-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-background/80 p-4 backdrop-blur-xs"
        >
          <div className="clinical-hairline-card animate-clinical-in max-h-[90vh] w-full max-w-lg overflow-y-auto p-5 shadow-2xl sm:p-6">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="inline-flex items-center gap-1.5 text-xs font-semibold text-crimson">
                  <ShieldAlert className="h-4 w-4" />
                  <span>{isTa ? "உடனடி அறிகுறி பதிவு" : "Priority Symptom Triage"}</span>
                </p>
                <h3
                  id="urgent-symptom-dialog-title"
                  className="mt-1 font-display text-lg font-bold text-foreground"
                >
                  {isTa ? "அவசர அறிகுறியைப் புகாரளி" : "Report Urgent Symptom"}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setUrgentModalOpen(false)}
                aria-label="Close urgent symptom dialog"
                className="inline-flex h-8 w-8 items-center justify-center rounded-[8px] border border-border bg-surface text-muted-foreground hover:text-foreground cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Emergency Safety Disclaimer */}
            <div className="mt-3 rounded-[10px] border border-crimson/35 bg-crimson/8 px-3.5 py-2.5 text-xs leading-relaxed text-foreground">
              <span className="font-semibold text-crimson">Medical Emergency Notice:</span> Sri
              Homoeo Care is an online evening consultation clinic. For chest pain, severe breathing
              difficulty, fainting, or acute trauma, call{" "}
              <span className="tabular-clinical font-mono font-bold">108</span> or go to the nearest
              emergency hospital immediately.
            </div>

            <form onSubmit={handleSubmitUrgentSymptom} className="mt-4 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-foreground">
                  {isTa ? "அறிகுறி வகை" : "Symptom Category"}
                </label>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {URGENT_SYMPTOM_TYPES.map((type) => (
                    <button
                      key={type}
                      type="button"
                      onClick={() => setUrgentCategory(type)}
                      className={cn(
                        "rounded-[8px] border px-2.5 py-1.5 text-xs font-medium transition-colors cursor-pointer",
                        urgentCategory === type
                          ? "border-crimson/60 bg-crimson/12 text-foreground font-semibold"
                          : "border-border bg-surface text-muted-foreground hover:text-foreground",
                      )}
                    >
                      {type}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-foreground">
                  {isTa ? "தீவிர நிலை" : "Urgency Level"}
                </label>
                <div className="mt-2 grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setUrgentSeverity("moderate")}
                    className={cn(
                      "rounded-[8px] border px-3 py-2 text-xs font-medium transition-colors cursor-pointer",
                      urgentSeverity === "moderate"
                        ? "border-warning bg-warning/15 text-foreground font-semibold"
                        : "border-border bg-surface text-muted-foreground",
                    )}
                  >
                    Moderate Flare (Same-Day Review)
                  </button>
                  <button
                    type="button"
                    onClick={() => setUrgentSeverity("high")}
                    className={cn(
                      "rounded-[8px] border px-3 py-2 text-xs font-medium transition-colors cursor-pointer",
                      urgentSeverity === "high"
                        ? "border-crimson bg-crimson/15 text-foreground font-semibold"
                        : "border-border bg-surface text-muted-foreground",
                    )}
                  >
                    High Priority (Alert Clinic Desk)
                  </button>
                </div>
              </div>

              <div>
                <label
                  htmlFor="urgent-symptom-details"
                  className="block text-xs font-semibold text-foreground"
                >
                  {isTa ? "அறிகுறி விவரம்" : "Observation & Onset Time"}
                </label>
                <textarea
                  id="urgent-symptom-details"
                  rows={3}
                  required
                  maxLength={500}
                  value={urgentDetails}
                  onChange={(e) => setUrgentDetails(e.target.value)}
                  placeholder="Describe onset time, temperature or intensity, and last homoeopathic dose taken..."
                  className="mt-1.5 w-full rounded-[10px] border border-border bg-surface/70 px-3 py-2.5 text-sm text-foreground placeholder:text-muted-foreground/75 focus:border-primary focus:outline-none focus:ring-2 focus:ring-ring/40"
                />
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border pt-4">
                <a
                  href={urgentWhatsAppUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn-eagle-outline inline-flex h-9 items-center gap-1.5 rounded-[10px] border border-border bg-card px-3 text-xs font-medium text-foreground whitespace-nowrap"
                >
                  <MessageCircle className="h-3.5 w-3.5 text-success" />
                  <span>WhatsApp Desk ({CLINIC_WHATSAPP_DISPLAY})</span>
                </a>

                <div className="flex items-center gap-2">
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => setUrgentModalOpen(false)}
                  >
                    Cancel
                  </Button>
                  <Button
                    type="submit"
                    size="sm"
                    className="btn-mayfly bg-crimson text-white hover:bg-crimson/90"
                  >
                    <Send className="h-3.5 w-3.5" />
                    <span>Log to Clinical Notes</span>
                  </Button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ==================== MODAL 2: HOMOEOPATHIC PHARMACY & DISPATCH MAP ==================== */}
      {pharmacyModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="pharmacy-map-dialog-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-background/80 p-4 backdrop-blur-xs"
        >
          <div className="clinical-hairline-card animate-clinical-in max-h-[90vh] w-full max-w-3xl overflow-y-auto p-5 shadow-2xl sm:p-6">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="inline-flex items-center gap-1.5 text-xs font-semibold text-primary">
                  <MapPin className="h-4 w-4" />
                  <span>
                    {isTa
                      ? "ஹோமியோபதி மருந்தக வலையமைப்பு"
                      : "Homoeopathic Pharmacy & Dispatch Locator"}
                  </span>
                </p>
                <h3
                  id="pharmacy-map-dialog-title"
                  className="mt-1 font-display text-lg font-bold text-foreground"
                >
                  {isTa ? "மருந்தக வரைபடம் & மருந்து விநியோகம்" : "Pharmacy Map & Remedy Dispatch"}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setPharmacyModalOpen(false)}
                aria-label="Close pharmacy map dialog"
                className="inline-flex h-8 w-8 items-center justify-center rounded-[8px] border border-border bg-surface text-muted-foreground hover:text-foreground cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Search Filter */}
            <div className="relative mt-4">
              <Search
                className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-muted-foreground"
                aria-hidden="true"
              />
              <input
                type="search"
                value={pharmacyQuery}
                onChange={(e) => setPharmacyQuery(e.target.value)}
                placeholder={
                  isTa
                    ? "நகரம் அல்லது மருந்தகப் பெயரைத் தேடுங்கள் (Chennai, Coimbatore, Madurai...)"
                    : "Filter by city or dispensary name (Chennai, Coimbatore, Madurai, Bengaluru)..."
                }
                className="h-10 w-full rounded-[10px] border border-border bg-surface/70 pr-3 pl-9 text-sm text-foreground placeholder:text-muted-foreground/75 focus:border-primary focus:outline-none focus:ring-2 focus:ring-ring/40"
              />
            </div>

            <div className="mt-4 grid gap-4 lg:grid-cols-12">
              {/* Interactive Regional Pin Map */}
              <div className="relative overflow-hidden rounded-[10px] border border-border bg-surface p-4 lg:col-span-6">
                <div className="flex items-center justify-between text-[11px] text-muted-foreground">
                  <span className="font-mono font-semibold text-foreground">
                    South India Dispensary Network
                  </span>
                  <span className="tabular-clinical font-mono">
                    {filteredPharmacies.length} locations
                  </span>
                </div>

                <div className="relative mt-3 h-60 w-full overflow-hidden rounded-[8px] border border-border/80 bg-card">
                  {/* Subtle Coordinate Grid & Regional Contours */}
                  <svg
                    viewBox="0 0 100 100"
                    className="h-full w-full text-border"
                    aria-hidden="true"
                  >
                    <defs>
                      <pattern
                        id="ph-grid"
                        width="12.5"
                        height="12.5"
                        patternUnits="userSpaceOnUse"
                      >
                        <path
                          d="M 12.5 0 L 0 0 0 12.5"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="0.35"
                          opacity="0.55"
                        />
                      </pattern>
                    </defs>
                    <rect width="100" height="100" fill="url(#ph-grid)" />
                    <path
                      d="M 18 15 Q 52 10 82 28 Q 88 58 64 88 Q 42 94 24 72 Q 14 48 18 15 Z"
                      fill="currentColor"
                      opacity="0.14"
                    />
                    {/* Corridor lines connecting central dispatch */}
                    {filteredPharmacies.map((ph) =>
                      ph.isClinicDispatch ? null : (
                        <line
                          key={`line-${ph.id}`}
                          x1="52"
                          y1="46"
                          x2={ph.coords.x}
                          y2={ph.coords.y}
                          stroke="var(--primary)"
                          strokeWidth="0.5"
                          strokeDasharray="1.8 1.8"
                          opacity="0.55"
                        />
                      ),
                    )}
                  </svg>

                  {/* Interactive Pin Buttons */}
                  {filteredPharmacies.map((ph) => {
                    const selected = activePharmacy?.id === ph.id;
                    return (
                      <button
                        key={ph.id}
                        type="button"
                        onClick={() => setSelectedPharmacyId(ph.id)}
                        style={{ left: `${ph.coords.x}%`, top: `${ph.coords.y}%` }}
                        aria-label={`Select ${ph.name} in ${ph.city}`}
                        className={cn(
                          "absolute -translate-x-1/2 -translate-y-1/2 flex items-center gap-1 rounded-full border px-2 py-1 text-[10px] font-semibold shadow-sm transition-transform cursor-pointer",
                          selected
                            ? "z-20 scale-110 border-primary bg-primary text-primary-foreground"
                            : "z-10 border-border bg-card/95 text-foreground hover:border-primary/60",
                        )}
                      >
                        <MapPin className="h-3 w-3 shrink-0" />
                        <span className="whitespace-nowrap">{ph.city.split(" /")[0]}</span>
                      </button>
                    );
                  })}
                </div>

                {/* Selected Pharmacy Details */}
                {activePharmacy && (
                  <div className="mt-3 space-y-2 border-t border-border pt-3 text-xs">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="font-display text-sm font-bold text-foreground">
                          {activePharmacy.name}
                        </p>
                        <p className="mt-0.5 text-muted-foreground">{activePharmacy.address}</p>
                      </div>
                    </div>
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-muted-foreground">
                      <span className="inline-flex items-center gap-1">
                        <Clock className="h-3.5 w-3.5 text-primary" />
                        {activePharmacy.hours}
                      </span>
                      <span className="tabular-clinical inline-flex items-center gap-1 font-mono text-foreground">
                        <Phone className="h-3.5 w-3.5 text-primary" />
                        {activePharmacy.phone}
                      </span>
                    </div>
                    <p className="text-[11px] text-muted-foreground">
                      <span className="font-semibold text-foreground">Available stock:</span>{" "}
                      {activePharmacy.stockHighlights}
                    </p>
                    <div className="flex flex-wrap items-center gap-2 pt-1">
                      <a
                        href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(activePharmacy.mapsQuery)}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="btn-mayfly inline-flex h-8 items-center gap-1.5 rounded-[8px] bg-primary px-3 text-xs font-semibold text-primary-foreground whitespace-nowrap"
                      >
                        <Navigation className="h-3.5 w-3.5" />
                        <span>Open in Google Maps</span>
                        <ExternalLink className="h-3 w-3" />
                      </a>
                      <a
                        href={buildClinicWhatsAppUrl(
                          `Hello Dr. Sriindhuja C, I would like doorstep homoeopathic remedy dispatch for ${profileLabel}.`,
                        )}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="btn-eagle-outline inline-flex h-8 items-center gap-1.5 rounded-[8px] border border-border bg-card px-3 text-xs font-medium text-foreground whitespace-nowrap"
                      >
                        <MessageCircle className="h-3.5 w-3.5 text-success" />
                        <span>Request Clinic Courier</span>
                      </a>
                    </div>
                  </div>
                )}
              </div>

              {/* Directory List */}
              <div className="flex flex-col divide-y divide-border overflow-hidden rounded-[10px] border border-border bg-card lg:col-span-6">
                {filteredPharmacies.length === 0 ? (
                  <div className="flex flex-1 flex-col items-center justify-center p-6 text-center text-xs text-muted-foreground">
                    <p>No dispensaries matched &ldquo;{pharmacyQuery}&rdquo;.</p>
                    <button
                      type="button"
                      onClick={() => setPharmacyQuery("")}
                      className="mt-2 font-semibold text-primary underline cursor-pointer"
                    >
                      Show all locations
                    </button>
                  </div>
                ) : (
                  filteredPharmacies.map((ph) => {
                    const selected = activePharmacy?.id === ph.id;
                    return (
                      <button
                        key={ph.id}
                        type="button"
                        onClick={() => setSelectedPharmacyId(ph.id)}
                        className={cn(
                          "w-full p-3.5 text-left transition-colors cursor-pointer",
                          selected ? "bg-surface" : "hover:bg-surface/60",
                        )}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-display text-xs font-bold text-foreground sm:text-sm">
                            {ph.name}
                          </span>
                          <span className="font-mono text-[11px] font-semibold text-primary whitespace-nowrap">
                            {ph.city}
                          </span>
                        </div>
                        <p className="mt-0.5 text-xs text-muted-foreground">{ph.address}</p>
                        <p className="mt-1 tabular-clinical font-mono text-[11px] text-muted-foreground">
                          {ph.hours}
                        </p>
                      </button>
                    );
                  })
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
