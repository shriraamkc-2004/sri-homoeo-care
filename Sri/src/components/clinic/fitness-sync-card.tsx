import { useEffect, useRef, useState } from "react";
import {
  Activity,
  CheckCircle2,
  Copy,
  Footprints,
  HeartPulse,
  Link2,
  Moon,
  RefreshCw,
  Smartphone,
  Unlink,
  Upload,
} from "lucide-react";
import { toast } from "sonner";
import type { Locale } from "@/lib/i18n";
import {
  loadSyncedFitness,
  mapFitnessDaysToWellness,
  parseFitnessCsvOrJson,
  saveSyncedFitness,
  type FitnessProvider,
  type FitnessSyncSummary,
  type MappedWellnessPoint,
  type SyncedFitnessDay,
} from "@/lib/fitness-sync";
import { cn } from "@/lib/utils";

interface FitnessSyncCardProps {
  userId: string;
  locale: Locale;
  onMergeSyncedTrends: (entries: MappedWellnessPoint[]) => void;
}

interface GoogleFitAuthUrlResponse {
  configured: boolean;
  url?: string;
  callbackUrl?: string;
  message?: string;
}

export function FitnessSyncCard({ userId, locale, onMergeSyncedTrends }: FitnessSyncCardProps) {
  const isTa = locale === "ta";
  const [summary, setSummary] = useState<FitnessSyncSummary | null>(null);
  useEffect(() => {
    setSummary(loadSyncedFitness(userId));
  }, [userId]);
  const [googleFitConnected, setGoogleFitConnected] = useState(false);
  const [syncingGoogle, setSyncingGoogle] = useState(false);
  const [googleSetupInfo, setGoogleSetupInfo] = useState<{
    callbackUrl: string;
    message: string;
  } | null>(null);
  const [showAppleGuide, setShowAppleGuide] = useState(false);
  const [importingFile, setImportingFile] = useState<FitnessProvider | null>(null);

  const appleInputRef = useRef<HTMLInputElement | null>(null);
  const googleInputRef = useRef<HTMLInputElement | null>(null);

  const fetchGoogleFitMetrics = async (silentIfUnauth = false) => {
    setSyncingGoogle(true);
    try {
      const res = await fetch("/api/fitness/google-fit/sync", { credentials: "include" });
      if (res.status === 401) {
        setGoogleFitConnected(false);
        if (!silentIfUnauth) {
          toast.info(
            isTa
              ? "Google Fit இணைப்பு காலாவதியானது. மீண்டும் இணைக்கவும்."
              : "Google Fit session expired. Please reconnect.",
          );
        }
        return;
      }
      const data = (await res.json()) as {
        connected?: boolean;
        syncedAt?: string;
        days?: SyncedFitnessDay[];
        error?: string;
      };
      if (!res.ok || !data.connected) {
        throw new Error(data.error ?? "Unable to fetch Google Fit activity data.");
      }

      setGoogleFitConnected(true);
      const nextSummary: FitnessSyncSummary = {
        provider: "google_fit",
        syncedAt: data.syncedAt ?? new Date().toISOString(),
        days: data.days ?? [],
      };
      setSummary(nextSummary);
      saveSyncedFitness(userId, nextSummary);
      if (nextSummary.days.length > 0) {
        toast.success(
          isTa
            ? `Google Fit இலிருந்து ${nextSummary.days.length} நாட்கள் தரவு ஒத்திசைக்கப்பட்டது.`
            : `Synced ${nextSummary.days.length} days of biometrics from Google Fit.`,
        );
      } else {
        toast.info(
          isTa
            ? "Google Fit இணைக்கப்பட்டது, கடந்த 7 நாட்களில் பதிவுகள் இல்லை."
            : "Connected to Google Fit. No step or sleep sessions recorded in the past 7 days.",
        );
      }
    } catch (err) {
      if (!silentIfUnauth) {
        toast.error(err instanceof Error ? err.message : "Google Fit sync failed.");
      }
    } finally {
      setSyncingGoogle(false);
    }
  };

  // Listen for OAuth popup completion via postMessage
  useEffect(() => {
    const handleMessage = (event: MessageEvent) => {
      const origin = event.origin;
      if (!origin.endsWith(".run.app") && !origin.includes("localhost")) {
        return;
      }
      if (event.data?.type === "GOOGLE_FIT_OAUTH_SUCCESS") {
        setGoogleSetupInfo(null);
        void fetchGoogleFitMetrics(false);
      } else if (event.data?.type === "GOOGLE_FIT_OAUTH_ERROR") {
        toast.error(String(event.data?.detail ?? "Google Fit authorization was cancelled."));
      }
    };
    window.addEventListener("message", handleMessage);
    return () => window.removeEventListener("message", handleMessage);
  }, []);

  const handleConnectGoogleFit = async () => {
    setSyncingGoogle(true);
    try {
      const res = await fetch("/api/fitness/google-fit/auth-url");
      const data = (await res.json()) as GoogleFitAuthUrlResponse;

      if (!data.configured || !data.url) {
        const fallbackCallback =
          data.callbackUrl ?? `${window.location.origin}/api/fitness/google-fit/callback`;
        setGoogleSetupInfo({
          callbackUrl: fallbackCallback,
          message:
            data.message ??
            "Configure GOOGLE_FIT_CLIENT_ID and GOOGLE_FIT_CLIENT_SECRET to enable live OAuth, or upload your Google Fit CSV/JSON export below.",
        });
        toast.info(
          isTa
            ? "Google Fit OAuth அமைப்பு விவரங்கள் கீழே காட்டப்பட்டுள்ளன."
            : "Google Fit OAuth credentials not set yet — view setup details or import a Google Fit CSV/JSON export.",
        );
        return;
      }

      const popup = window.open(data.url, "google_fit_oauth", "width=560,height=680");
      if (!popup) {
        toast.info(
          isTa
            ? "பாப்-அப் தடுக்கப்பட்டது. இந்தத் தளத்தில் பாப்-அப்களை அனுமதிக்கவும்."
            : "Popup was blocked by your browser. Please allow popups for this site and retry.",
        );
      }
    } catch {
      toast.error("Unable to initialize Google Fit OAuth flow.");
    } finally {
      setSyncingGoogle(false);
    }
  };

  const handleDisconnectGoogleFit = async () => {
    await fetch("/api/fitness/google-fit/sync", { method: "DELETE", credentials: "include" });
    setGoogleFitConnected(false);
    if (summary?.provider === "google_fit") {
      setSummary(null);
      saveSyncedFitness(userId, null);
    }
    toast.info(isTa ? "Google Fit இணைப்பு துண்டிக்கப்பட்டது." : "Disconnected from Google Fit.");
  };

  const handleFileImport = async (file: File, provider: FitnessProvider) => {
    setImportingFile(provider);
    try {
      const text = await file.text();
      const days = parseFitnessCsvOrJson(text, provider, file.name);
      const nextSummary: FitnessSyncSummary = {
        provider,
        syncedAt: new Date().toISOString(),
        days,
      };
      setSummary(nextSummary);
      saveSyncedFitness(userId, nextSummary);
      const mapped = mapFitnessDaysToWellness(days);
      onMergeSyncedTrends(mapped);
      toast.success(
        isTa
          ? `${days.length} நாட்கள் உடல்நலத் தரவு வெற்றிகரமாக ஒத்திசைக்கப்பட்டது.`
          : `Imported ${days.length} days from ${provider === "apple_health" ? "Apple HealthKit" : "Google Fit"} into Health Trends.`,
      );
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not parse fitness export file.");
    } finally {
      setImportingFile(null);
    }
  };

  const handleMergeExisting = () => {
    if (!summary || summary.days.length === 0) return;
    const mapped = mapFitnessDaysToWellness(summary.days);
    onMergeSyncedTrends(mapped);
    toast.success(
      isTa
        ? `${mapped.length} நாட்கள் சுகாதார போக்கு வரைபடத்தில் சேர்க்கப்பட்டன.`
        : `Merged ${mapped.length} synced days into your Health Trends chart.`,
    );
  };

  const avgSteps =
    summary && summary.days.length > 0
      ? Math.round(summary.days.reduce((acc, d) => acc + d.steps, 0) / summary.days.length)
      : null;

  const avgSleep =
    summary && summary.days.length > 0
      ? (summary.days.reduce((acc, d) => acc + d.sleepHours, 0) / summary.days.length).toFixed(1)
      : null;

  const hrDays = summary ? summary.days.filter((d) => d.avgHeartRate !== null) : [];
  const avgHr =
    hrDays.length > 0
      ? Math.round(hrDays.reduce((acc, d) => acc + (d.avgHeartRate ?? 0), 0) / hrDays.length)
      : null;

  return (
    <section
      aria-label="Third-Party Fitness App Sync"
      className="clinical-hairline-card overflow-hidden p-5 sm:p-6"
    >
      {/* Header */}
      <div className="flex flex-col justify-between gap-3 border-b border-border pb-4 sm:flex-row sm:items-center">
        <div>
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-primary">
            <Link2 className="h-3.5 w-3.5" />
            <span>{isTa ? "உடல்நல செயலி ஒத்திசைவு" : "Connected Health & Fitness Sync"}</span>
          </div>
          <h3 className="mt-0.5 font-display text-lg font-bold text-foreground">
            {isTa
              ? "Apple HealthKit & Google Fit ஒத்திசைவு"
              : "Sync with Apple HealthKit or Google Fit"}
          </h3>
          <p className="text-xs text-muted-foreground">
            {isTa
              ? "தினசரி நடை, தூக்கம் மற்றும் இதயத் துடிப்புத் தரவை உங்கள் சுகாதார போக்குகளுடன் இணைக்கவும்."
              : "Bring daily steps, sleep duration, and heart rate directly into your longitudinal Health Trends."}
          </p>
        </div>

        {summary && (
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-success">
              <CheckCircle2 className="h-3.5 w-3.5" />
              <span>
                {summary.provider === "apple_health" ? "Apple HealthKit" : "Google Fit"} ·{" "}
                <span className="tabular-clinical">{summary.days.length}d</span>
              </span>
            </span>
            <button
              type="button"
              onClick={handleMergeExisting}
              className="btn-eagle-outline inline-flex h-8 items-center gap-1.5 rounded-[8px] border border-border bg-surface px-3 text-xs font-medium text-foreground cursor-pointer"
            >
              <RefreshCw className="h-3 w-3 text-primary" />
              <span>{isTa ? "வரைபடத்தில் சேர்" : "Apply to Trends"}</span>
            </button>
          </div>
        )}
      </div>

      {/* Dual Provider Grid (Hairline separated, single elevation) */}
      <div className="mt-4 grid gap-4 md:grid-cols-2">
        {/* Provider 1: Google Fit API */}
        <div className="flex flex-col justify-between rounded-[10px] border border-border bg-surface/60 p-4">
          <div>
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[8px] border border-border bg-card text-primary">
                  <Activity className="h-4 w-4" />
                </span>
                <div>
                  <h4 className="font-display text-sm font-bold text-foreground">
                    Google Fit REST API
                  </h4>
                  <p className="text-[11px] text-muted-foreground">
                    Steps · Sleep Segments · Heart Rate (OAuth 2.0)
                  </p>
                </div>
              </div>
              {googleFitConnected && (
                <span className="text-[11px] font-semibold text-success">Connected</span>
              )}
            </div>

            <p className="mt-3 text-xs leading-relaxed text-muted-foreground">
              {isTa
                ? "உங்கள் Google கணக்கு வழியாக கடந்த 7 நாட்களின் நடை, தூக்கம் மற்றும் இதயத் துடிப்புத் தரவை நேரடியாகப் பெறுங்கள் அல்லது Google Takeout CSV/JSON கோப்பைப் பதிவேற்றுங்கள்."
                : "Authorize read-only access to pull your last 7 days of daily steps, sleep, and heart rate directly from Google Fit, or import a Google Fit CSV/JSON export."}
            </p>
          </div>

          <div className="mt-4 space-y-2.5">
            <div className="flex flex-wrap items-center gap-2">
              {googleFitConnected ? (
                <>
                  <button
                    type="button"
                    disabled={syncingGoogle}
                    onClick={() => void fetchGoogleFitMetrics(false)}
                    className="btn-mayfly inline-flex h-8 items-center gap-1.5 rounded-[8px] bg-primary px-3 text-xs font-semibold text-primary-foreground cursor-pointer disabled:opacity-60"
                  >
                    <RefreshCw className={cn("h-3.5 w-3.5", syncingGoogle && "animate-spin")} />
                    <span>{syncingGoogle ? "Syncing…" : "Sync Last 7 Days"}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleDisconnectGoogleFit()}
                    className="btn-eagle-outline inline-flex h-8 items-center gap-1.5 rounded-[8px] border border-border bg-card px-3 text-xs font-medium text-foreground cursor-pointer"
                  >
                    <Unlink className="h-3.5 w-3.5 text-crimson" />
                    <span>Disconnect</span>
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  disabled={syncingGoogle}
                  onClick={() => void handleConnectGoogleFit()}
                  className="btn-mayfly inline-flex h-8 items-center gap-1.5 rounded-[8px] bg-primary px-3 text-xs font-semibold text-primary-foreground cursor-pointer disabled:opacity-60"
                >
                  <Link2 className="h-3.5 w-3.5" />
                  <span>
                    {syncingGoogle
                      ? isTa
                        ? "இணைக்கிறது…"
                        : "Connecting…"
                      : isTa
                        ? "Google Fit இணை"
                        : "Connect Google Fit"}
                  </span>
                </button>
              )}

              <input
                ref={googleInputRef}
                type="file"
                accept=".csv,.json"
                className="sr-only"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) void handleFileImport(file, "google_fit");
                  e.target.value = "";
                }}
              />
              <button
                type="button"
                disabled={importingFile === "google_fit"}
                onClick={() => googleInputRef.current?.click()}
                className="btn-eagle-outline inline-flex h-8 items-center gap-1.5 rounded-[8px] border border-border bg-card px-3 text-xs font-medium text-foreground cursor-pointer"
              >
                <Upload className="h-3.5 w-3.5 text-primary" />
                <span>{importingFile === "google_fit" ? "Parsing…" : "Import CSV / JSON"}</span>
              </button>
            </div>

            {googleSetupInfo && (
              <div className="rounded-[8px] border border-border bg-card p-3 text-[11px] leading-relaxed text-muted-foreground">
                <p className="font-semibold text-foreground">OAuth Callback Configuration</p>
                <p className="mt-0.5">{googleSetupInfo.message}</p>
                <div className="mt-2 flex items-center justify-between gap-2 rounded-[6px] border border-border bg-surface px-2.5 py-1.5">
                  <code className="tabular-clinical truncate font-mono text-[10px] text-foreground">
                    {googleSetupInfo.callbackUrl}
                  </code>
                  <button
                    type="button"
                    onClick={() => {
                      void navigator.clipboard?.writeText(googleSetupInfo.callbackUrl);
                      toast.success("Callback URL copied.");
                    }}
                    className="inline-flex shrink-0 items-center gap-1 font-medium text-primary hover:underline cursor-pointer"
                  >
                    <Copy className="h-3 w-3" />
                    <span>Copy</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Provider 2: Apple HealthKit */}
        <div className="flex flex-col justify-between rounded-[10px] border border-border bg-surface/60 p-4">
          <div>
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[8px] border border-border bg-card text-crimson">
                  <HeartPulse className="h-4 w-4" />
                </span>
                <div>
                  <h4 className="font-display text-sm font-bold text-foreground">
                    Apple HealthKit (iOS)
                  </h4>
                  <p className="text-[11px] text-muted-foreground">
                    HKStepCount · HKSleepAnalysis · HKHeartRate
                  </p>
                </div>
              </div>
              <span className="text-[11px] font-medium text-muted-foreground">On-Device Parse</span>
            </div>

            <p className="mt-3 text-xs leading-relaxed text-muted-foreground">
              {isTa
                ? "Apple Health செயலியிலிருந்து ஏற்றுமதி செய்யப்பட்ட export.xml அல்லது CSV கோப்பைப் பதிவேற்றவும். உங்கள் தரவு உங்கள் உலாவியிலேயே பாதுகாப்பாகப் பகுப்பாய்வு செய்யப்படும்."
                : "Apple HealthKit restricts direct browser API access on iOS. Upload your Apple Health export.xml (or CSV) — parsed 100% locally in your browser with zero third-party upload."}
            </p>
          </div>

          <div className="mt-4 space-y-2.5">
            <div className="flex flex-wrap items-center gap-2">
              <input
                ref={appleInputRef}
                type="file"
                accept=".xml,.csv,.json"
                className="sr-only"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) void handleFileImport(file, "apple_health");
                  e.target.value = "";
                }}
              />
              <button
                type="button"
                disabled={importingFile === "apple_health"}
                onClick={() => appleInputRef.current?.click()}
                className="btn-mayfly inline-flex h-8 items-center gap-1.5 rounded-[8px] bg-primary px-3 text-xs font-semibold text-primary-foreground cursor-pointer disabled:opacity-60"
              >
                <Upload className="h-3.5 w-3.5" />
                <span>
                  {importingFile === "apple_health"
                    ? "Parsing XML…"
                    : isTa
                      ? "Apple Health export.xml பதிவேற்று"
                      : "Import Apple Health (.xml / .csv)"}
                </span>
              </button>

              <button
                type="button"
                onClick={() => setShowAppleGuide((prev) => !prev)}
                className="btn-eagle-outline inline-flex h-8 items-center gap-1.5 rounded-[8px] border border-border bg-card px-3 text-xs font-medium text-foreground cursor-pointer"
              >
                <Smartphone className="h-3.5 w-3.5 text-primary" />
                <span>{showAppleGuide ? "Hide iPhone Steps" : "How to Export on iPhone"}</span>
              </button>
            </div>

            {showAppleGuide && (
              <ol className="list-decimal space-y-1 rounded-[8px] border border-border bg-card py-2.5 pr-3 pl-7 text-[11px] text-muted-foreground">
                <li>Open the Apple Health app on your iPhone and tap your profile avatar.</li>
                <li>Scroll down and tap Export All Health Data, then unzip export.zip.</li>
                <li>
                  Select export.xml above to merge steps, sleep, and heart rate into Health Trends.
                </li>
              </ol>
            )}
          </div>
        </div>
      </div>

      {/* Synced Biometrics Summary Strip (only shown when real data has been synced) */}
      {summary && summary.days.length > 0 && (
        <div className="mt-4 grid gap-3 border-t border-border/80 pt-4 sm:grid-cols-3">
          <div className="flex items-center justify-between rounded-[10px] border border-border bg-surface/65 px-3.5 py-2.5">
            <div>
              <span className="block text-[11px] text-muted-foreground">Avg Daily Steps</span>
              <span className="tabular-clinical mt-0.5 block text-base font-bold text-foreground">
                {avgSteps !== null ? avgSteps.toLocaleString("en-IN") : "—"}
              </span>
            </div>
            <Footprints className="h-4 w-4 text-primary" />
          </div>

          <div className="flex items-center justify-between rounded-[10px] border border-border bg-surface/65 px-3.5 py-2.5">
            <div>
              <span className="block text-[11px] text-muted-foreground">Avg Sleep Duration</span>
              <span className="tabular-clinical mt-0.5 block text-base font-bold text-foreground">
                {avgSleep !== null ? `${avgSleep} hrs` : "—"}
              </span>
            </div>
            <Moon className="h-4 w-4 text-info" />
          </div>

          <div className="flex items-center justify-between rounded-[10px] border border-border bg-surface/65 px-3.5 py-2.5">
            <div>
              <span className="block text-[11px] text-muted-foreground">Avg Heart Rate</span>
              <span className="tabular-clinical mt-0.5 block text-base font-bold text-foreground">
                {avgHr !== null ? `${avgHr} bpm` : "—"}
              </span>
            </div>
            <HeartPulse className="h-4 w-4 text-crimson" />
          </div>
        </div>
      )}
    </section>
  );
}
