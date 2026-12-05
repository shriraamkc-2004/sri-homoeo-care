import { useEffect, useState } from "react";
import { Check, CheckCircle2, Copy, Download, ShieldCheck, Smartphone, X } from "lucide-react";
import { toast } from "sonner";
import { COPY, type Locale } from "@/lib/i18n";
import { Button } from "@/components/ui/button";

export interface AndroidInstallDrawerProps {
  open: boolean;
  locale: Locale;
  onClose: () => void;
}

interface ApkReleaseInfo {
  available: boolean;
  filename?: string;
  packageId?: string;
  version: string;
  minAndroid: string;
  signed?: boolean;
  sizeMb?: string;
  sha256?: string;
  downloadUrl: string;
}

export function AndroidInstallDrawer({ open, locale, onClose }: AndroidInstallDrawerProps) {
  const t = COPY[locale];
  const isTa = locale === "ta";
  const [apkInfo, setApkInfo] = useState<ApkReleaseInfo | null>(null);
  const [copiedHash, setCopiedHash] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const [downloadProgress, setDownloadProgress] = useState<number | null>(null);
  const [downloadError, setDownloadError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onKeyDown);

    let cancelled = false;
    fetch("/api/downloads/apk-info", { cache: "no-store", credentials: "include" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: ApkReleaseInfo | null) => {
        if (!cancelled && data) {
          setApkInfo(data);
        }
      })
      .catch(() => {
        // Keep fallback metadata
      });

    return () => {
      cancelled = true;
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [open, onClose]);

  if (!open) return null;

  const isAvailable = apkInfo ? apkInfo.available : true;
  const downloadUrl = apkInfo?.downloadUrl ?? "/api/downloads/Sri-Homoeo-Care-v2.2.0.apk";
  const versionLabel = apkInfo?.version ?? "2.2.0";
  const sizeLabel = apkInfo?.sizeMb ? `${apkInfo.sizeMb} MB` : null;
  const sha256 = apkInfo?.sha256 ?? null;
  const targetFilename = `Sri-Homoeo-Care-v${versionLabel}.apk`;

  const handleCopySha = async () => {
    if (!sha256) return;
    try {
      await navigator.clipboard.writeText(sha256);
      setCopiedHash(true);
      toast.success(isTa ? "SHA-256 குறியீடு நகலெடுக்கப்பட்டது." : "SHA-256 checksum copied.");
      window.setTimeout(() => setCopiedHash(false), 1800);
    } catch {
      toast.error("Unable to copy checksum.");
    }
  };

  const handleVerifiedApkDownload = async () => {
    if (downloading) return;
    setDownloading(true);
    setDownloadProgress(0);
    setDownloadError(null);

    try {
      const res = await fetch(downloadUrl, {
        method: "GET",
        credentials: "include",
        cache: "no-store",
      });

      const contentType = (res.headers.get("content-type") ?? "").toLowerCase();
      if (!res.ok || contentType.includes("text/html")) {
        throw new Error(
          "Preview session blocked direct binary transfer. Open the published app URL directly in Chrome on your phone (not inside the Dev iframe) and tap Download.",
        );
      }

      const total = Number(res.headers.get("content-length") ?? "0");
      const chunks: BlobPart[] = [];
      let received = 0;

      if (res.body) {
        const reader = res.body.getReader();
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          if (value && value.byteLength > 0) {
            chunks.push(new Uint8Array(value));
            received += value.byteLength;
            if (total > 0) {
              setDownloadProgress(Math.min(99, Math.round((received / total) * 100)));
            }
          }
        }
      } else {
        const buf = await res.arrayBuffer();
        received = buf.byteLength;
        chunks.push(buf);
      }

      if (received < 100_000) {
        throw new Error(
          `Received ${Math.round(received / 1024)} KB instead of the full 3.1 MB APK (likely an auth redirect page). Open the published app URL directly in mobile Chrome to download.`,
        );
      }

      const blob = new Blob(chunks, { type: "application/vnd.android.package-archive" });
      const headBytes = new Uint8Array(await blob.slice(0, 2).arrayBuffer());
      if (headBytes[0] !== 0x50 || headBytes[1] !== 0x4b) {
        throw new Error(
          "Downloaded response is not a valid Android APK package. Open the published web URL directly in Chrome and try again.",
        );
      }

      setDownloadProgress(100);
      const blobUrl = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = blobUrl;
      link.download = targetFilename;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(blobUrl), 60_000);

      toast.success(isTa ? "Android APK பதிவிறக்கம் முடிந்தது" : "Android APK ready to install", {
        description: `${targetFilename} · ${(received / (1024 * 1024)).toFixed(2)} MB verified`,
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : "Unable to download APK.";
      setDownloadError(message);
      toast.error(isTa ? "APK பதிவிறக்க முடியவில்லை" : "APK Download Blocked", {
        description: message,
      });
    } finally {
      setDownloading(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end"
      role="dialog"
      aria-modal="true"
      aria-labelledby="android-install-drawer-title"
    >
      {/* Backdrop */}
      <button
        type="button"
        aria-label="Close Android installation drawer"
        onClick={onClose}
        className="fixed inset-0 bg-black/60 backdrop-blur-xs transition-opacity"
      />

      {/* Slide-over Drawer Panel */}
      <aside className="animate-clinical-in relative z-10 flex h-full w-full max-w-lg flex-col border-l border-border bg-card text-foreground shadow-2xl">
        {/* Drawer Header */}
        <div className="flex items-start justify-between gap-4 border-b border-border bg-surface/85 px-6 py-5">
          <div className="min-w-0">
            <p className="inline-flex items-center gap-1.5 font-mono text-[11px] font-semibold uppercase tracking-[0.14em] text-primary">
              <Smartphone className="h-3.5 w-3.5" />
              <span>{t.installEyebrow}</span>
            </p>
            <h2
              id="android-install-drawer-title"
              className="mt-1 font-display text-xl font-bold tracking-tight text-foreground"
            >
              {t.installTitle}
            </h2>
            <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
              {t.installSubtitle}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close drawer"
            className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] border border-border bg-card text-muted-foreground transition-colors hover:border-primary/50 hover:text-foreground"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Drawer Scrollable Body */}
        <div className="flex-1 space-y-6 overflow-y-auto px-6 py-6">
          {/* Android-Only Notice */}
          <div className="rounded-[10px] border border-primary/35 bg-accent/55 p-4 text-xs leading-relaxed font-medium text-foreground">
            {t.installAndroidOnlyBanner}
          </div>

          {/* Installation Action & Signed Build Status Card */}
          <div className="rounded-[12px] border border-border bg-surface p-5">
            <div className="flex items-start gap-3">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[10px] border border-primary/30 bg-card text-primary shadow-xs">
                <Smartphone className="h-5 w-5" />
              </span>
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="font-display text-sm font-bold text-foreground">
                    Sri Homoeo Care · Android APK
                  </h3>
                  <span className="inline-flex items-center gap-1 font-mono text-[10px] font-semibold text-success">
                    <ShieldCheck className="h-3.5 w-3.5" />
                    <span>{t.installStatusTitle}</span>
                  </span>
                </div>
                <p className="mt-1.5 text-xs leading-relaxed text-muted-foreground">
                  {t.installStatusBody}
                </p>
              </div>
            </div>

            {/* Primary Verified APK Download Button */}
            <div className="mt-5 flex flex-col gap-2.5">
              {isAvailable ? (
                <button
                  type="button"
                  disabled={downloading}
                  onClick={() => void handleVerifiedApkDownload()}
                  className="btn-mayfly inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-[10px] bg-primary px-4 text-sm font-semibold text-primary-foreground shadow-sm disabled:opacity-75"
                >
                  <Download className="h-4 w-4" />
                  <span>
                    {downloading
                      ? isTa
                        ? `பதிவிறக்குகிறது... ${downloadProgress ?? 0}%`
                        : `Downloading Verified APK… ${downloadProgress ?? 0}%`
                      : isTa
                        ? `Android APK பதிவிறக்கம் (v${versionLabel})`
                        : `Download Android APK (v${versionLabel}${sizeLabel ? ` · ${sizeLabel}` : ""})`}
                  </span>
                </button>
              ) : (
                <button
                  type="button"
                  disabled
                  className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-[10px] border border-border bg-muted px-4 text-sm font-semibold text-muted-foreground cursor-not-allowed"
                >
                  <Download className="h-4 w-4" />
                  <span>{isTa ? "APK தயாராகிறது..." : "Preparing Signed APK…"}</span>
                </button>
              )}

              {downloadError && (
                <div className="rounded-[8px] border border-destructive/40 bg-destructive/10 p-3 text-xs leading-relaxed text-destructive">
                  {downloadError}
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-muted-foreground">
                <span className="font-mono">
                  {isTa
                    ? "நேரடி கையொப்பமிடப்பட்ட APK · com.srihomeoclinic.app"
                    : "Verified binary · com.srihomeoclinic.app (v2/v3 signed)"}
                </span>
                {isAvailable && (
                  <a
                    href={downloadUrl}
                    download={targetFilename}
                    className="font-medium text-primary underline underline-offset-2 hover:text-primary/80"
                  >
                    {isTa ? "நேரடி இணைப்பு" : "Direct link"}
                  </a>
                )}
              </div>
            </div>

            {/* Technical Metadata */}
            <dl className="mt-4 space-y-1.5 border-t border-border pt-3.5 font-mono text-[11px] text-muted-foreground">
              <div className="flex items-center justify-between gap-2">
                <span>
                  {isTa
                    ? `பதிப்பு: v${versionLabel} (Android 7.0+)`
                    : `Release: v${versionLabel} (${apkInfo?.minAndroid ?? "Android 7.0+ / API 24+"})`}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span>
                  {sizeLabel
                    ? isTa
                      ? `கோப்பு அளவு: ${sizeLabel}`
                      : `Package Size: ${sizeLabel}`
                    : t.installMetaSize}
                </span>
              </div>
              <div className="flex items-start justify-between gap-2">
                <span className="break-all">
                  {sha256 ? `SHA-256: ${sha256}` : t.installMetaHash}
                </span>
                {sha256 && (
                  <button
                    type="button"
                    onClick={() => void handleCopySha()}
                    aria-label="Copy SHA-256 checksum"
                    className="inline-flex shrink-0 items-center gap-1 rounded-[6px] border border-border bg-card px-2 py-0.5 text-[10px] font-medium text-foreground hover:border-primary/50"
                  >
                    {copiedHash ? (
                      <Check className="h-3 w-3 text-success" />
                    ) : (
                      <Copy className="h-3 w-3 text-primary" />
                    )}
                    <span>{copiedHash ? "Copied" : "Copy"}</span>
                  </button>
                )}
              </div>
            </dl>
          </div>

          {/* Step-by-Step Android Setup Guide */}
          <div>
            <div className="mb-3 flex items-center justify-between">
              <h3 className="font-display text-sm font-bold text-foreground">
                {isTa ? "3-படி நிறுவல் வழிகாட்டி" : "3-Step Android Setup Guide"}
              </h3>
              <span className="inline-flex items-center gap-1 text-[11px] font-medium text-success">
                <ShieldCheck className="h-3.5 w-3.5" />
                <span>Android 7.0+</span>
              </span>
            </div>

            <ol className="space-y-3">
              {t.installSteps.map((step) => (
                <li
                  key={step.num}
                  className="flex items-start gap-3.5 rounded-[10px] border border-border bg-surface/55 p-4"
                >
                  <span className="tabular-clinical flex h-7 w-7 shrink-0 items-center justify-center rounded-[8px] bg-primary/15 font-mono text-xs font-bold text-primary">
                    {step.num}
                  </span>
                  <div className="min-w-0">
                    <h4 className="text-sm font-semibold text-foreground">{step.title}</h4>
                    <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                      {step.body}
                    </p>
                  </div>
                </li>
              ))}
            </ol>
          </div>

          {/* Security & Sync Reassurance */}
          <div className="rounded-[10px] border border-border bg-surface/65 p-4">
            <ul className="space-y-2 text-xs text-muted-foreground">
              <li className="flex items-start gap-2">
                <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-success" />
                <span>
                  {isTa
                    ? "இணையதளம் மற்றும் Android செயலியில் ஒரே கணக்கு மூலம் உள்நுழையலாம்."
                    : "Same account syncs seamlessly across the web portal and Android app."}
                </span>
              </li>
              <li className="flex items-start gap-2">
                <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-success" />
                <span>
                  {isTa
                    ? "நேரலை டோக்கன் வரிசை, மருந்துச் சீட்டு PDF மற்றும் கூரியர் கண்காணிப்பு அடங்கும்."
                    : "Includes live evening token tracker, prescription vault PDFs, and courier updates."}
                </span>
              </li>
            </ul>
          </div>
        </div>

        {/* Drawer Footer */}
        <div className="flex items-center justify-between gap-3 border-t border-border bg-surface/85 px-6 py-4">
          <span className="font-mono text-[11px] text-muted-foreground">
            Online only · 6:00–8:00 PM IST
          </span>
          <Button variant="outline" size="sm" onClick={onClose}>
            {isTa ? "மூடு" : "Close"}
          </Button>
        </div>
      </aside>
    </div>
  );
}
