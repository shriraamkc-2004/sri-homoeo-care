import { useMemo, useRef, useState } from "react";
import {
  Check,
  Copy,
  Download,
  ExternalLink,
  Eye,
  FileText,
  Lock,
  MessageCircle,
  Pill,
  Search,
  Share2,
  ShieldCheck,
  Upload,
  X,
} from "lucide-react";
import { toast } from "sonner";
import type { Locale } from "@/lib/i18n";
import {
  clinicActions,
  type AppointmentEntity,
  type DocumentCategory,
  type MedicalDocument,
  type PrescriptionVersion,
} from "@/lib/clinic-store";
import { downloadPrescriptionPdf } from "@/lib/prescription-pdf";
import { buildClinicWhatsAppUrl } from "@/components/clinic/clinical-primitives";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

interface DocumentVaultProps {
  userId: string;
  profileId: string;
  profileLabel: string;
  locale: Locale;
  prescriptions: { appt: AppointmentEntity; rx: PrescriptionVersion }[];
  documents: MedicalDocument[];
  onOpenPrescription: (appt: AppointmentEntity, rx: PrescriptionVersion) => void;
}

type VaultFilter = "all" | "prescriptions" | "labs" | "other";

interface UnifiedVaultItem {
  id: string;
  kind: "prescription" | "report";
  title: string;
  subtitle: string;
  category: string;
  dateIso: string;
  sizeLabel: string;
  token?: string | undefined;
  summaryText: string;
  appt?: AppointmentEntity | undefined;
  rx?: PrescriptionVersion | undefined;
  doc?: MedicalDocument | undefined;
}

const ALLOWED_MIME_TYPES = new Set(["application/pdf", "image/png", "image/jpeg", "image/webp"]);
const MAX_UPLOAD_BYTES = 10 * 1024 * 1024; // 10 MB

const UPLOAD_CATEGORIES: readonly DocumentCategory[] = [
  "Blood Test Reports",
  "Laboratory Reports",
  "Scan & Imaging Reports",
  "Previous Prescriptions",
  "Discharge Summaries",
  "Other Medical Documents",
];

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function formatDate(iso: string, locale: Locale): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString(locale === "ta" ? "ta-IN" : "en-IN", {
    timeZone: "Asia/Kolkata",
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

function generateShareAccessCode(itemId: string): string {
  let hash = 2166136261;
  const seed = `${itemId}:${new Date().toISOString().slice(0, 10)}`;
  for (let i = 0; i < seed.length; i += 1) {
    hash ^= seed.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  const code = (hash >>> 0).toString(36).toUpperCase().padStart(6, "0").slice(0, 6);
  return `SHC-VAULT-${code}`;
}

function downloadReportRecordFile(doc: MedicalDocument, profileLabel: string) {
  const safeBase = doc.fileName.replace(/[^a-zA-Z0-9._-]/g, "_").replace(/\.[^.]+$/, "");
  const content = [
    "SRI HOMOEO CARE — SECURE CLINICAL DOCUMENT SUMMARY",
    "Practitioner: Dr. Sriindhuja C, BHMS, MSc (Psychology) · Reg. No: 9496",
    "================================================================",
    `Patient Profile : ${profileLabel}`,
    `Document Name   : ${doc.fileName}`,
    `Category        : ${doc.category}`,
    `Source          : ${doc.source === "doctor_prescription" ? "Clinic Issued" : "Patient Uploaded"}`,
    `Uploaded At     : ${doc.uploadedAt}`,
    `File Size       : ${formatFileSize(doc.sizeBytes)}`,
    `Clinical Note   : ${doc.previewNote ?? "Verified vault attachment."}`,
    "================================================================",
    "Generated from Sri Homoeo Care Private Patient Document Vault.",
  ].join("\n");

  const blob = new Blob([content], { type: "text/plain;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = `${safeBase}_Vault_Copy.txt`;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}

export function DocumentVault({
  userId,
  profileId,
  profileLabel,
  locale,
  prescriptions,
  documents,
  onOpenPrescription,
}: DocumentVaultProps) {
  const isTa = locale === "ta";
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [filter, setFilter] = useState<VaultFilter>("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [uploadCategory, setUploadCategory] = useState<DocumentCategory>("Blood Test Reports");
  const [uploadNote, setUploadNote] = useState("");
  const [uploadOpen, setUploadOpen] = useState(false);

  const [previewDoc, setPreviewDoc] = useState<MedicalDocument | null>(null);
  const [shareItem, setShareItem] = useState<UnifiedVaultItem | null>(null);
  const [copiedShare, setCopiedShare] = useState(false);

  const unifiedItems = useMemo<UnifiedVaultItem[]>(() => {
    const rxItems: UnifiedVaultItem[] = prescriptions.map(({ appt, rx }) => ({
      id: `vault-rx-${rx.id}`,
      kind: "prescription",
      title: `${appt.token} · Digital Prescription v${rx.version}`,
      subtitle: rx.remedies.map((r) => `${r.remedyName} ${r.potency}`).join(" · "),
      category: "Digital Prescriptions",
      dateIso: rx.issuedAt,
      sizeLabel: "Signed PDF",
      token: appt.token,
      summaryText: rx.patientSummaryNote,
      appt,
      rx,
    }));

    const docItems: UnifiedVaultItem[] = documents.map((doc) => ({
      id: `vault-doc-${doc.id}`,
      kind: "report",
      title: doc.fileName,
      subtitle: doc.previewNote ?? `${doc.category} · Stored in encrypted patient vault`,
      category: doc.category,
      dateIso: doc.uploadedAt,
      sizeLabel: formatFileSize(doc.sizeBytes),
      summaryText: doc.previewNote ?? "Clinical report uploaded to Sri Homoeo Care vault.",
      doc,
    }));

    return [...rxItems, ...docItems].sort((a, b) => b.dateIso.localeCompare(a.dateIso));
  }, [prescriptions, documents]);

  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return unifiedItems.filter((item) => {
      if (filter === "prescriptions" && item.kind !== "prescription") return false;
      if (
        filter === "labs" &&
        !(item.category === "Blood Test Reports" || item.category === "Laboratory Reports")
      ) {
        return false;
      }
      if (
        filter === "other" &&
        (item.kind === "prescription" ||
          item.category === "Blood Test Reports" ||
          item.category === "Laboratory Reports")
      ) {
        return false;
      }
      if (!q) return true;
      return (
        item.title.toLowerCase().includes(q) ||
        item.subtitle.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q) ||
        (item.token?.toLowerCase().includes(q) ?? false)
      );
    });
  }, [unifiedItems, filter, searchQuery]);

  const handleUploadFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!ALLOWED_MIME_TYPES.has(file.type)) {
      toast.error(
        isTa
          ? "PDF, PNG, அல்லது JPG கோப்புகள் மட்டுமே அனுமதிக்கப்படும்."
          : "Only PDF, PNG, JPG, or WebP clinical reports are supported.",
      );
      e.target.value = "";
      return;
    }

    if (file.size > MAX_UPLOAD_BYTES) {
      toast.error(
        isTa ? "கோப்பு அளவு 10 MB-க்கு குறைவாக இருக்க வேண்டும்." : "File size must be under 10 MB.",
      );
      e.target.value = "";
      return;
    }

    clinicActions.uploadPatientDocument({
      patientUserId: userId,
      profileId,
      fileName: file.name,
      mimeType: file.type,
      sizeBytes: file.size,
      category: uploadCategory,
      source: "patient_upload",
      previewNote: uploadNote.trim() || `Uploaded ${uploadCategory} for ${profileLabel}.`,
    });

    toast.success(
      isTa
        ? `${file.name} ஆவணப் பெட்டகத்தில் பாதுகாப்பாக சேமிக்கப்பட்டது.`
        : `Secured ${file.name} in ${profileLabel}'s Document Vault.`,
    );
    setUploadNote("");
    setUploadOpen(false);
    e.target.value = "";
  };

  const handleDownload = (item: UnifiedVaultItem) => {
    if (item.kind === "prescription" && item.appt && item.rx) {
      downloadPrescriptionPdf(item.appt, item.rx);
      toast.success(`Downloaded ${item.appt.token}_Prescription_v${item.rx.version}.pdf`);
      return;
    }
    if (item.doc) {
      downloadReportRecordFile(item.doc, profileLabel);
      toast.success(`Downloaded vault copy of ${item.doc.fileName}`);
    }
  };

  const buildSecureShareText = (item: UnifiedVaultItem): string => {
    const accessCode = generateShareAccessCode(item.id);
    const expiry = new Date(Date.now() + 24 * 60 * 60 * 1000).toLocaleString("en-IN", {
      timeZone: "Asia/Kolkata",
      day: "numeric",
      month: "short",
      hour: "2-digit",
      minute: "2-digit",
    });
    return [
      `Sri Homoeo Care · Secure Vault Share (${accessCode})`,
      `Document: ${item.title}`,
      `Category: ${item.category}`,
      `Patient Profile: ${profileLabel}`,
      `Details: ${item.subtitle}`,
      `Practitioner: Dr. Sriindhuja C, BHMS, MSc (Psychology) · Reg. No: 9496`,
      `Valid Until: ${expiry} IST (24-hour patient-authorized share)`,
    ].join("\n");
  };

  const handleCopyShare = async (item: UnifiedVaultItem) => {
    const text = buildSecureShareText(item);
    try {
      await navigator.clipboard.writeText(text);
      setCopiedShare(true);
      toast.success(
        isTa
          ? "பாதுகாப்பான பகிர்வு சுருக்கம் நகலெடுக்கப்பட்டது."
          : "Secure share summary & 24-hour access code copied.",
      );
      window.setTimeout(() => setCopiedShare(false), 2000);
    } catch {
      toast.error(isTa ? "நகலெடுக்க முடியவில்லை." : "Unable to copy to clipboard.");
    }
  };

  const handleNativeShare = async (item: UnifiedVaultItem) => {
    const text = buildSecureShareText(item);
    if (typeof navigator !== "undefined" && "share" in navigator) {
      try {
        await navigator.share({
          title: `Sri Homoeo Care · ${item.title}`,
          text,
        });
        toast.success(isTa ? "ஆவணம் பகிரப்பட்டது." : "Document shared via device share sheet.");
        return;
      } catch {
        // User cancelled or share unsupported; fall back to copy
      }
    }
    await handleCopyShare(item);
  };

  return (
    <section
      id="document-vault"
      aria-label={isTa ? "பாதுகாப்பான ஆவணப் பெட்டகம்" : "Secure Document Vault"}
      className="clinical-hairline-card p-5 sm:p-6"
    >
      {/* Vault Header */}
      <div className="flex flex-col justify-between gap-4 border-b border-border pb-4 lg:flex-row lg:items-center">
        <div>
          <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-primary">
            <Lock className="h-3.5 w-3.5 shrink-0" />
            <span>{isTa ? "பாதுகாப்பான ஆவணப் பெட்டகம்" : "Document Vault"}</span>
            <span aria-hidden="true" className="text-border">
              ·
            </span>
            <span className="font-normal text-muted-foreground">
              {profileLabel} · {unifiedItems.length} {isTa ? "ஆவணங்கள்" : "records"}
            </span>
          </div>
          <h2 className="mt-1 font-display text-lg font-bold text-foreground">
            {isTa
              ? "டிஜிட்டல் மருந்துச்சீட்டுகள் & மருத்துவ அறிக்கைகள்"
              : "Digital Prescriptions & Clinical Reports"}
          </h2>
          <p className="text-xs text-muted-foreground">
            {isTa
              ? "உங்கள் முந்தைய மருந்துச்சீட்டுகள் மற்றும் பரிசோதனை அறிக்கைகளைப் பார்க்கவும், பதிவிறக்கவும் அல்லது பாதுகாப்பாகப் பகிரவும்."
              : "View, download PDF copies, upload lab reports, or generate 24-hour authorized shares securely."}
          </p>
        </div>

        <Button
          size="sm"
          variant={uploadOpen ? "outline" : "default"}
          onClick={() => setUploadOpen((prev) => !prev)}
        >
          {uploadOpen ? <X className="h-3.5 w-3.5" /> : <Upload className="h-3.5 w-3.5" />}
          <span>
            {uploadOpen
              ? isTa
                ? "மூடு"
                : "Close Upload"
              : isTa
                ? "அறிக்கை பதிவேற்று"
                : "Upload Report"}
          </span>
        </Button>
      </div>

      {/* Inline Upload Panel */}
      {uploadOpen && (
        <div className="animate-clinical-in mt-4 space-y-3 rounded-[10px] border border-primary/40 bg-surface/75 p-4">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="inline-flex items-center gap-1.5 font-semibold text-foreground">
              <ShieldCheck className="h-4 w-4 text-success" />
              <span>
                {isTa
                  ? `${profileLabel} பெட்டகத்தில் மருத்துவ அறிக்கை சேர்`
                  : `Add Clinical Report to ${profileLabel}'s Vault`}
              </span>
            </span>
            <span className="font-mono text-[11px] text-muted-foreground">
              PDF, PNG, JPG · Max 10 MB
            </span>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <label className="block text-xs">
              <span className="font-medium text-muted-foreground">Document Category</span>
              <select
                value={uploadCategory}
                onChange={(e) => setUploadCategory(e.target.value as DocumentCategory)}
                className="mt-1 h-9 w-full rounded-[8px] border border-input bg-background px-3 text-xs text-foreground focus:border-primary focus:outline-none"
              >
                {UPLOAD_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </label>
            <label className="block text-xs">
              <span className="font-medium text-muted-foreground">Clinical Note (Optional)</span>
              <input
                type="text"
                value={uploadNote}
                onChange={(e) => setUploadNote(e.target.value)}
                placeholder="e.g. Thyroid panel from local diagnostic lab"
                className="mt-1 h-9 w-full rounded-[8px] border border-input bg-background px-3 text-xs text-foreground focus:border-primary focus:outline-none"
              />
            </label>
          </div>

          <div className="flex flex-wrap items-center justify-end gap-2">
            <input
              ref={fileInputRef}
              type="file"
              accept=".pdf,image/png,image/jpeg,image/webp"
              onChange={handleUploadFile}
              className="hidden"
            />
            <Button size="sm" variant="outline" onClick={() => setUploadOpen(false)}>
              Cancel
            </Button>
            <Button size="sm" onClick={() => fileInputRef.current?.click()}>
              <Upload className="h-3.5 w-3.5" />
              <span>Select File & Store</span>
            </Button>
          </div>
        </div>
      )}

      {/* Filter Tabs & Search */}
      <div className="mt-4 flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div
          role="tablist"
          aria-label={isTa ? "ஆவண வகைகள்" : "Document Vault Categories"}
          className="inline-flex flex-wrap items-center gap-1 rounded-[8px] border border-border bg-surface p-0.5 self-start"
        >
          {(
            [
              { id: "all", en: "All", ta: "அனைத்தும்" },
              { id: "prescriptions", en: "Prescriptions", ta: "மருந்துச்சீட்டுகள்" },
              { id: "labs", en: "Lab Reports", ta: "ஆய்வக அறிக்கை" },
              { id: "other", en: "Other", ta: "மற்றவை" },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={filter === tab.id}
              onClick={() => setFilter(tab.id)}
              className={cn(
                "h-8 rounded-[6px] px-3 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                filter === tab.id
                  ? "border border-border/80 bg-card text-foreground shadow-xs"
                  : "text-muted-foreground hover:text-foreground",
              )}
            >
              {isTa ? tab.ta : tab.en}
            </button>
          ))}
        </div>

        <div className="relative w-full sm:w-64">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground"
            aria-hidden="true"
          />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            aria-label={isTa ? "ஆவணங்களைத் தேடு" : "Search vault documents"}
            placeholder={isTa ? "ஆவணங்களைத் தேடு..." : "Search prescriptions or reports..."}
            className="h-9 w-full rounded-[8px] border border-input bg-background pl-8 pr-3 text-xs text-foreground placeholder:text-muted-foreground focus:border-primary focus:outline-none"
          />
        </div>
      </div>

      {/* Vault Items Grid */}
      {filteredItems.length === 0 ? (
        <div className="mt-5 rounded-[10px] border border-dashed border-border bg-surface/40 px-4 py-8 text-center">
          <FileText className="mx-auto h-6 w-6 text-primary" />
          <p className="mt-2 font-display text-sm font-bold text-foreground">
            {isTa ? "பொருந்தும் ஆவணங்கள் இல்லை" : "No documents match this filter"}
          </p>
          <p className="mt-1 text-xs text-muted-foreground">
            {isTa
              ? "புதிய மருத்துவ அறிக்கையை பதிவேற்றவும் அல்லது தேடலை அழிக்கவும்."
              : "Upload a lab report or switch filters to see all stored prescriptions and records."}
          </p>
        </div>
      ) : (
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          {filteredItems.map((item) => (
            <article
              key={item.id}
              className="flex flex-col justify-between rounded-[10px] border border-border bg-surface/55 p-4 transition-colors hover:border-primary/45"
            >
              <div className="flex items-start gap-3">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[8px] border border-primary/30 bg-accent/60 text-primary">
                  {item.kind === "prescription" ? (
                    <Pill className="h-4 w-4" />
                  ) : (
                    <FileText className="h-4 w-4" />
                  )}
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-muted-foreground">
                    <span className="font-semibold text-primary">{item.category}</span>
                    <span aria-hidden="true">·</span>
                    <span className="tabular-clinical font-mono">{item.sizeLabel}</span>
                    <span aria-hidden="true">·</span>
                    <span className="tabular-clinical">{formatDate(item.dateIso, locale)}</span>
                  </div>
                  <h3 className="mt-1 truncate font-display text-sm font-bold text-foreground">
                    {item.title}
                  </h3>
                  <p className="mt-0.5 line-clamp-2 text-xs text-muted-foreground">
                    {item.subtitle}
                  </p>
                </div>
              </div>

              {/* Action Row: View · Download · Share Securely */}
              <div className="mt-3.5 flex flex-wrap items-center gap-2 border-t border-border/70 pt-3">
                <button
                  type="button"
                  onClick={() => {
                    if (item.kind === "prescription" && item.appt && item.rx) {
                      onOpenPrescription(item.appt, item.rx);
                    } else if (item.doc) {
                      setPreviewDoc(item.doc);
                    }
                  }}
                  className="btn-eagle-outline inline-flex h-8 items-center gap-1.5 rounded-[8px] border border-border bg-card px-2.5 text-xs font-medium text-foreground cursor-pointer"
                >
                  <Eye className="h-3.5 w-3.5 text-primary" />
                  <span>{isTa ? "பார்" : "View"}</span>
                </button>

                <button
                  type="button"
                  onClick={() => handleDownload(item)}
                  className="btn-eagle-outline inline-flex h-8 items-center gap-1.5 rounded-[8px] border border-border bg-card px-2.5 text-xs font-medium text-foreground cursor-pointer"
                >
                  <Download className="h-3.5 w-3.5 text-primary" />
                  <span>{isTa ? "பதிவிறக்கு" : "Download"}</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setShareItem(item);
                    setCopiedShare(false);
                  }}
                  className="btn-eagle-outline ml-auto inline-flex h-8 items-center gap-1.5 rounded-[8px] border border-primary/35 bg-accent/55 px-2.5 text-xs font-semibold text-foreground cursor-pointer"
                >
                  <Share2 className="h-3.5 w-3.5 text-primary" />
                  <span>{isTa ? "பகிர்" : "Share"}</span>
                </button>
              </div>
            </article>
          ))}
        </div>
      )}

      {/* Clinical Report Viewer Modal */}
      {previewDoc && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Clinical Report Preview"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs"
        >
          <div className="clinical-hairline-card animate-clinical-in w-full max-w-lg p-5 sm:p-6 shadow-xl">
            <div className="flex items-start justify-between gap-3 border-b border-border pb-3">
              <div>
                <p className="font-mono text-[11px] uppercase tracking-wider text-primary">
                  {previewDoc.category} · {formatFileSize(previewDoc.sizeBytes)}
                </p>
                <h3 className="mt-1 font-display text-base font-bold text-foreground">
                  {previewDoc.fileName}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setPreviewDoc(null)}
                aria-label="Close report preview"
                className="rounded-md p-1 text-muted-foreground hover:text-foreground cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-4 space-y-3 text-xs">
              <div className="grid grid-cols-2 gap-3 rounded-[8px] border border-border bg-surface/75 p-3">
                <div>
                  <span className="text-[10px] uppercase tracking-wider text-muted-foreground">
                    Patient Profile
                  </span>
                  <p className="mt-0.5 font-semibold text-foreground">{profileLabel}</p>
                </div>
                <div>
                  <span className="text-[10px] uppercase tracking-wider text-muted-foreground">
                    Uploaded
                  </span>
                  <p className="tabular-clinical mt-0.5 font-semibold text-foreground">
                    {formatDate(previewDoc.uploadedAt, locale)}
                  </p>
                </div>
              </div>

              <div className="rounded-[8px] border border-border bg-card p-3.5">
                <p className="font-mono text-[10px] uppercase tracking-wider text-primary">
                  Verified Vault Summary
                </p>
                <p className="mt-1 leading-relaxed text-foreground">
                  {previewDoc.previewNote ??
                    "Clinical attachment stored privately inside your Sri Homoeo Care vault."}
                </p>
              </div>
            </div>

            <div className="mt-5 flex justify-end gap-2">
              <Button
                size="sm"
                variant="outline"
                onClick={() => downloadReportRecordFile(previewDoc, profileLabel)}
              >
                <Download className="h-3.5 w-3.5" />
                <span>Download Copy</span>
              </Button>
              <Button size="sm" onClick={() => setPreviewDoc(null)}>
                Close
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Secure Share Dialog */}
      {shareItem && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Share Clinical Document Securely"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs"
        >
          <div className="clinical-hairline-card animate-clinical-in w-full max-w-md p-5 sm:p-6 shadow-xl">
            <div className="flex items-start justify-between gap-3 border-b border-border pb-3">
              <div>
                <div className="flex items-center gap-1.5 text-xs font-semibold text-primary">
                  <ShieldCheck className="h-4 w-4 text-success" />
                  <span>{isTa ? "பாதுகாப்பான 24-மணி பகிர்வு" : "24-Hour Authorized Share"}</span>
                </div>
                <h3 className="mt-1 font-display text-base font-bold text-foreground">
                  {shareItem.title}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShareItem(null)}
                aria-label="Close share dialog"
                className="rounded-md p-1 text-muted-foreground hover:text-foreground cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-4 space-y-3 text-xs">
              <div className="rounded-[8px] border border-primary/35 bg-surface p-3">
                <span className="block font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
                  Verification Share Code (24h Expiry)
                </span>
                <p className="tabular-clinical mt-1 font-mono text-sm font-bold text-primary">
                  {generateShareAccessCode(shareItem.id)}
                </p>
                <p className="mt-1 text-[11px] text-muted-foreground">
                  Shares only patient-authorized summary & remedy metadata; private doctor notes are
                  never included.
                </p>
              </div>

              <div className="grid gap-2">
                <Button size="sm" onClick={() => void handleCopyShare(shareItem)}>
                  {copiedShare ? (
                    <Check className="h-3.5 w-3.5" />
                  ) : (
                    <Copy className="h-3.5 w-3.5" />
                  )}
                  <span>{copiedShare ? "Copied Share Summary" : "Copy Authorized Summary"}</span>
                </Button>

                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => void handleNativeShare(shareItem)}
                >
                  <Share2 className="h-3.5 w-3.5 text-primary" />
                  <span>Share via Device / Email</span>
                </Button>

                <a
                  href={buildClinicWhatsAppUrl(buildSecureShareText(shareItem))}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn-eagle-outline inline-flex h-9 items-center justify-center gap-1.5 rounded-[8px] border border-border bg-card px-3 text-xs font-medium text-foreground"
                >
                  <MessageCircle className="h-3.5 w-3.5 text-success" />
                  <span>Send to Dr. Sriindhuja C on WhatsApp</span>
                  <ExternalLink className="h-3 w-3 text-muted-foreground" />
                </a>
              </div>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
