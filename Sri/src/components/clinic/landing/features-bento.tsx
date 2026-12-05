import { useState } from "react";
import {
  Activity,
  Code2,
  Database,
  HardDrive,
  Plus,
  ScanLine,
  Server,
  ShieldCheck,
  Stethoscope,
  Terminal,
} from "lucide-react";
import type { Locale } from "@/lib/i18n";
import { cn } from "@/lib/utils";

interface FeaturesBentoProps {
  locale: Locale;
  liveTokenShort: string;
}

/* Corner Bracket Accents matching ForgeUI feature03 — adapted to Warm Ivory & Charcoal + Metallic Gold */
function CornerBrackets() {
  return (
    <>
      <div className="pointer-events-none absolute top-0 left-0 z-20 h-4 w-4 border-t-2 border-l-2 border-border transition-colors duration-300 group-hover:border-primary" />
      <div className="pointer-events-none absolute top-0 right-0 z-20 h-4 w-4 border-t-2 border-r-2 border-border transition-colors duration-300 group-hover:border-primary" />
      <div className="pointer-events-none absolute bottom-0 left-0 z-20 h-4 w-4 border-b-2 border-l-2 border-border transition-colors duration-300 group-hover:border-primary" />
      <div className="pointer-events-none absolute right-0 bottom-0 z-20 h-4 w-4 border-r-2 border-b-2 border-border transition-colors duration-300 group-hover:border-primary" />
    </>
  );
}

const LOG_ENTRIES = [
  { time: "18:02:14", code: "200", method: "POST", path: "/patient/token_03/session_init" },
  { time: "18:05:40", code: "200", method: "GET", path: "/intake/psychological_mapping" },
  { time: "18:14:05", code: "201", method: "PUT", path: "/prescription/vault/encrypt_and_sign" },
  { time: "18:15:22", code: "200", method: "POST", path: "/courier/safe_home_dispatch" },
  { time: "18:16:01", code: "200", method: "GET", path: "/companion_app/sync/token_#04" },
] as const;

const EQUALIZER_BARS = [
  { anim: "anim-bar-1", delay: "0.1s", strong: true },
  { anim: "anim-bar-2", delay: "0.4s", strong: false },
  { anim: "anim-bar-3", delay: "0.7s", strong: false },
  { anim: "anim-bar-4", delay: "0.2s", strong: true },
  { anim: "anim-bar-1", delay: "0.9s", strong: false },
  { anim: "anim-bar-3", delay: "0.3s", strong: false },
  { anim: "anim-bar-2", delay: "1.1s", strong: true },
  { anim: "anim-bar-4", delay: "0.5s", strong: false },
  { anim: "anim-bar-1", delay: "1.3s", strong: false },
  { anim: "anim-bar-3", delay: "0.6s", strong: true },
  { anim: "anim-bar-2", delay: "0.15s", strong: false },
  { anim: "anim-bar-4", delay: "0.85s", strong: false },
  { anim: "anim-bar-1", delay: "0.35s", strong: true },
  { anim: "anim-bar-3", delay: "1.05s", strong: false },
  { anim: "anim-bar-2", delay: "0.55s", strong: true },
  { anim: "anim-bar-4", delay: "0.25s", strong: false },
] as const;

export function FeaturesBento({ locale, liveTokenShort }: FeaturesBentoProps) {
  const [activeCodeTab, setActiveCodeTab] = useState<"intake" | "repertory">("intake");

  return (
    <section id="features" className="relative isolate z-10 scroll-mt-20 py-20 sm:py-24">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        {/* Section Header */}
        <div className="mx-auto mb-14 max-w-3xl text-center">
          <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-border bg-card px-3.5 py-1 font-mono text-[11px] font-semibold uppercase tracking-[0.14em] text-primary">
            <span>
              {locale === "ta" ? "மருத்துவக் கட்டமைப்பு & பராமரிப்பு" : "Clinical Architecture & Care"}
            </span>
          </div>
          <h2 className="mb-4 font-display text-3xl font-bold tracking-tight text-foreground sm:text-4xl lg:text-5xl">
            {locale === "ta"
              ? "முழுமையான பராமரிப்பு, அக்கறையுடன் இணைக்கப்பட்டது."
              : "Comprehensive care, thoughtfully connected."}
          </h2>
          <p className="text-base text-muted-foreground sm:text-lg">
            {locale === "ta"
              ? "பாரம்பரிய ஹோமியோபதி மற்றும் உளவியல் ஆழத்துடன் நிகழ்நேர டிஜிட்டல் வசதி."
              : "Blending classical homoeopathy with psychological depth, backed by real-time digital convenience."}
          </p>
        </div>

        {/* Exact ForgeUI feature03 5-Card Grid in Warm Ivory / Deep Charcoal + Metallic Gold */}
        <div className="mx-auto grid w-full max-w-7xl grid-cols-1 gap-4 md:grid-cols-6">
          {/* ================= CARD 1: CLINICAL ARCHITECTURE (md:col-span-2) ================= */}
          <div className="group relative col-span-1 min-h-[340px] md:col-span-2">
            <CornerBrackets />
            <div className="relative flex h-full w-full flex-col overflow-hidden border border-dashed border-border bg-card/85 transition-colors duration-300 group-hover:border-primary/50">
              <div className="shrink-0 px-6 pt-6 pb-4">
                <div className="mb-2.5 flex items-center gap-3">
                  <div className="rounded-[8px] border border-border bg-surface p-2 text-primary shadow-xs">
                    <Stethoscope className="h-4 w-4" />
                  </div>
                  <h3 className="font-mono text-xs font-bold uppercase tracking-wider text-foreground">
                    {locale === "ta" ? "மருத்துவ ஆலோசனை கட்டமைப்பு" : "Clinical Architecture"}
                  </h3>
                </div>
                <p className="text-sm leading-relaxed text-muted-foreground">
                  {locale === "ta"
                    ? "நோயின் மூலக்காரணத்தை கண்டறிந்து மனநலத்துடன் கூடிய விரிவான தனிப்பயனாக்கப்பட்ட சிகிச்சை."
                    : "Personalised case taking synthesising classical Hahnemannian repertory analysis with psychological root cause exploration."}
                </p>
              </div>

              {/* Interactive Code Editor Visual */}
              <div className="mt-auto flex-1 border-t border-border bg-surface/85 p-4 font-mono text-[10px]">
                <div
                  className="mb-3 flex gap-1 border-b border-border pb-2"
                  role="tablist"
                  aria-label="Clinical protocol tabs"
                >
                  <button
                    type="button"
                    role="tab"
                    aria-selected={activeCodeTab === "intake"}
                    onClick={() => setActiveCodeTab("intake")}
                    className={cn(
                      "flex items-center gap-1.5 rounded-[6px] border px-2.5 py-1 transition-all",
                      activeCodeTab === "intake"
                        ? "border-primary/40 bg-card text-foreground font-semibold"
                        : "border-transparent text-muted-foreground hover:text-foreground",
                    )}
                  >
                    <Code2 className="h-3 w-3 text-primary" />
                    <span>case_intake.ts</span>
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={activeCodeTab === "repertory"}
                    onClick={() => setActiveCodeTab("repertory")}
                    className={cn(
                      "flex items-center gap-1.5 rounded-[6px] border px-2.5 py-1 transition-all",
                      activeCodeTab === "repertory"
                        ? "border-primary/40 bg-card text-foreground font-semibold"
                        : "border-transparent text-muted-foreground hover:text-foreground",
                    )}
                  >
                    <Terminal className="h-3 w-3 text-primary" />
                    <span>repertory.ts</span>
                  </button>
                </div>

                <div className="flex gap-3">
                  <div className="flex flex-col gap-1.5 text-right text-muted-foreground/50 select-none">
                    <span>1</span>
                    <span>2</span>
                    <span>3</span>
                    <span>4</span>
                    <span>5</span>
                  </div>
                  <div className="flex min-w-0 flex-1 flex-col gap-1.5 leading-4">
                    {activeCodeTab === "intake" ? (
                      <>
                        <div>
                          <span className="font-bold text-primary">const</span>{" "}
                          <span className="text-muted-foreground">
                            consultation = new ClinicalIntake({"{"}
                          </span>
                        </div>
                        <div className="ml-3 truncate text-muted-foreground">
                          doctor:{" "}
                          <span className="text-foreground">"Dr. Sriindhuja C · BHMS, MSc"</span>,
                        </div>
                        <div className="ml-3 truncate text-muted-foreground/80">
                          // Mind-body root synthesis
                        </div>
                        <div className="ml-3 flex items-center text-muted-foreground">
                          remedy:{" "}
                          <span className="ml-1 truncate text-foreground">
                            "Classical Minimum Dose"
                          </span>
                          <span className="ml-1 inline-block h-3 w-1.5 animate-pulse bg-primary" />
                        </div>
                        <span className="font-bold text-primary">{"});"}</span>
                      </>
                    ) : (
                      <>
                        <div>
                          <span className="font-bold text-primary">const</span>{" "}
                          <span className="text-muted-foreground">
                            remedyMatch = analyzeRepertory({"{"}
                          </span>
                        </div>
                        <div className="ml-3 truncate text-muted-foreground">
                          mind: <span className="text-foreground">"Emotional & sleep rubrics"</span>
                          ,
                        </div>
                        <div className="ml-3 truncate text-muted-foreground">
                          totality: <span className="text-foreground">"Hahnemannian Organon"</span>,
                        </div>
                        <div className="ml-3 flex items-center text-muted-foreground">
                          potency:{" "}
                          <span className="ml-1 truncate text-foreground">
                            "30CH / 200CH / LM Scale"
                          </span>
                          <span className="ml-1 inline-block h-3 w-1.5 animate-pulse bg-primary" />
                        </div>
                        <span className="font-bold text-primary">{"});"}</span>
                      </>
                    )}
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* ================= CARD 2: LIVE QUEUE & TRIAGE · SONAR RADAR (md:col-span-2) ================= */}
          <div className="group relative col-span-1 min-h-[340px] md:col-span-2">
            <CornerBrackets />
            <div className="relative flex h-full w-full flex-col overflow-hidden border border-dashed border-border bg-card/85 transition-colors duration-300 group-hover:border-primary/50">
              <div className="shrink-0 px-6 pt-6 pb-4">
                <div className="mb-2.5 flex items-center gap-3">
                  <div className="rounded-[8px] border border-border bg-surface p-2 text-primary shadow-xs">
                    <ScanLine className="h-4 w-4" />
                  </div>
                  <h3 className="font-mono text-xs font-bold uppercase tracking-wider text-foreground">
                    {locale === "ta" ? "நேரலை வரிசை & டோக்கன்" : "Live Queue & Triage"}
                  </h3>
                </div>
                <p className="text-sm leading-relaxed text-muted-foreground">
                  {locale === "ta"
                    ? "வீட்டிலிருந்தபடியே உங்கள் டோக்கன் எண்ணையும் உத்தேச காத்திருப்பு நேரத்தையும் துல்லியமாகக் கண்காணிக்கலாம்."
                    : "Real-time evening consultation slot sequence with live token tracker and estimated wait times."}
                </p>
              </div>

              {/* Rotating Gold Radar Sweep + 4 Sonar Circles */}
              <div className="relative mt-auto flex min-h-[190px] flex-1 items-center justify-center overflow-hidden border-t border-border bg-surface/80">
                <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
                  <div
                    className="animate-rotate-light h-[230px] w-[230px] rounded-full"
                    style={{
                      background:
                        "conic-gradient(from 0deg at 50% 50%, transparent 0%, transparent 72%, color-mix(in oklch, var(--primary) 16%, transparent) 90%, color-mix(in oklch, var(--primary) 34%, transparent) 100%)",
                    }}
                  />
                </div>

                {/* 4 Concentric Sonar Rings */}
                <div
                  className="animate-sonar-4 pointer-events-none absolute rounded-full border border-border/80 bg-card/35"
                  style={{ height: 224, width: 224 }}
                />
                <div
                  className="animate-sonar-3 pointer-events-none absolute rounded-full border border-primary/25 bg-card/45"
                  style={{ height: 176, width: 176 }}
                />
                <div
                  className="animate-sonar-2 pointer-events-none absolute rounded-full border border-primary/35 bg-card/55"
                  style={{ height: 128, width: 128 }}
                />
                <div
                  className="animate-sonar-1 pointer-events-none absolute rounded-full border border-primary/50 bg-card/70"
                  style={{ height: 84, width: 84 }}
                />

                {/* Centered Shield Token Badge */}
                <div className="relative z-10 flex flex-col items-center justify-center rounded-[10px] border border-primary/45 bg-card/95 px-4 py-3 shadow-md backdrop-blur-sm">
                  <ShieldCheck className="h-7 w-7 text-primary" />
                  <div className="mt-1 flex items-center gap-1.5">
                    <span className="h-1.5 w-1.5 rounded-full bg-success" />
                    <span className="tabular-clinical font-mono text-[10px] font-bold uppercase tracking-wider text-foreground">
                      {liveTokenShort} SERVING
                    </span>
                  </div>
                  <span className="tabular-clinical mt-0.5 font-mono text-[9px] text-primary">
                    Est. wait ~10 mins
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* ================= CARD 3: RX VAULT & COURIER DISPENSARY (md:col-span-2) ================= */}
          <div className="group relative col-span-1 min-h-[340px] md:col-span-2">
            <CornerBrackets />
            <div className="relative flex h-full w-full flex-col overflow-hidden border border-dashed border-border bg-card/85 transition-colors duration-300 group-hover:border-primary/50">
              <div className="shrink-0 px-6 pt-6 pb-4">
                <div className="mb-2.5 flex items-center gap-3">
                  <div className="rounded-[8px] border border-border bg-surface p-2 text-primary shadow-xs">
                    <Server className="h-4 w-4" />
                  </div>
                  <h3 className="font-mono text-xs font-bold uppercase tracking-wider text-foreground">
                    {locale === "ta" ? "மருந்து பெட்டகம் & கூரியர்" : "Rx Vault & Courier"}
                  </h3>
                </div>
                <p className="text-sm leading-relaxed text-muted-foreground">
                  {locale === "ta"
                    ? "உங்கள் மருத்துவக் குறிப்புகள் மற்றும் மருந்து சீட்டுகள் பாதுகாப்பாக சேமிக்கப்பட்டு கூரியர் மூலம் அனுப்பப்படும்."
                    : "Encrypted digital prescriptions and tamper-proof courier dispatch with real-time delivery tracking."}
                </p>
              </div>

              {/* 3-Blade Dispensary Rack with Sequential LEDs */}
              <div className="mt-auto flex flex-1 flex-col justify-center gap-2 border-t border-border bg-surface/85 p-4">
                <div className="mb-0.5 flex items-center justify-between px-1">
                  <div className="flex gap-1.5">
                    <span className="animate-led-1 h-1.5 w-1.5 rounded-full bg-primary" />
                    <span className="animate-led-2 h-1.5 w-1.5 rounded-full bg-success" />
                  </div>
                  <span className="font-mono text-[9px] text-muted-foreground">
                    DISPENSARY_VAULT_01
                  </span>
                </div>

                {(
                  [
                    {
                      rx: "Rx #1042 · Arnica Mont. 200CH",
                      badge: "DISPATCHED",
                      led: "animate-led-1 bg-success",
                      tone: "text-success border-success/30 bg-success-bg",
                    },
                    {
                      rx: "Rx #1043 · Kali Phos 6X",
                      badge: "PREPARING",
                      led: "animate-led-2 bg-primary",
                      tone: "text-primary border-primary/35 bg-accent",
                    },
                    {
                      rx: "Rx #1044 · Nux Vomica 200CH",
                      badge: "VERIFIED",
                      led: "animate-led-3 bg-info",
                      tone: "text-info border-info/30 bg-info-bg",
                    },
                  ] as const
                ).map((blade) => (
                  <div
                    key={blade.rx}
                    className="flex items-center justify-between gap-2 rounded-[8px] border border-border bg-card px-3 py-2.5 shadow-xs transition-colors group-hover:border-primary/35"
                  >
                    <div className="flex min-w-0 items-center gap-2.5">
                      <span className={cn("h-1.5 w-1.5 shrink-0 rounded-full", blade.led)} />
                      <span className="truncate font-mono text-[10px] font-medium text-foreground">
                        {blade.rx}
                      </span>
                    </div>
                    <div className="flex shrink-0 items-center gap-1.5">
                      <span
                        className={cn(
                          "rounded-[6px] border px-1.5 py-0.5 font-mono text-[8px] font-semibold",
                          blade.tone,
                        )}
                      >
                        {blade.badge}
                      </span>
                      <HardDrive className="h-3 w-3 text-muted-foreground" />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* ================= CARD 4: PATIENT CARE ECOSYSTEM · EQUALIZER + LOG STREAM (md:col-span-3) ================= */}
          <div className="group relative col-span-1 min-h-[340px] md:col-span-3">
            <CornerBrackets />
            <div className="relative flex h-full w-full flex-col overflow-hidden border border-dashed border-border bg-card/85 transition-colors duration-300 group-hover:border-primary/50">
              <div className="shrink-0 px-6 pt-6 pb-4">
                <div className="mb-2.5 flex items-center gap-3">
                  <div className="rounded-[8px] border border-border bg-surface p-2 text-primary shadow-xs">
                    <Activity className="h-4 w-4" />
                  </div>
                  <h3 className="font-mono text-xs font-bold uppercase tracking-wider text-foreground">
                    {locale === "ta" ? "நோயாளி செயலிகள் & தளம்" : "Patient Care Ecosystem"}
                  </h3>
                </div>
                <p className="text-sm leading-relaxed text-muted-foreground">
                  {locale === "ta"
                    ? "ஆண்ட்ராய்டு செயலி மற்றும் இணைய தளம் மூலம் நேரடி ஆலோசனை, டோக்கன் மற்றும் மருந்து சீட்டுகளைப் பெறலாம்."
                    : "Dedicated Android smartphone app and synchronized web portal for seamless queue tracking and encrypted consultation access."}
                </p>
              </div>

              <div className="mt-auto flex flex-1 flex-col border-t border-border bg-surface/80">
                {/* 16 Animated Equalizer Telemetry Bars */}
                <div className="flex h-20 w-full items-end justify-between gap-1.5 border-b border-border px-5 pt-4 pb-2">
                  {EQUALIZER_BARS.map((bar, idx) => (
                    <div
                      key={idx}
                      style={{ animationDelay: bar.delay }}
                      className={cn(
                        "w-full rounded-t-xs",
                        bar.anim,
                        bar.strong ? "bg-primary/70" : "bg-primary/25",
                      )}
                    />
                  ))}
                </div>

                {/* Infinite Upward Scrolling Live Clinical Log Stream */}
                <div className="flex flex-1 flex-col bg-card/90 p-3.5 font-mono text-[10px]">
                  <div className="mb-2 flex items-center justify-between text-muted-foreground">
                    <span className="inline-flex items-center gap-1.5">
                      <Terminal className="h-3 w-3 text-primary" />
                      LOG_STREAM
                    </span>
                    <span className="inline-flex items-center gap-1 font-semibold text-success">
                      <span className="h-1.5 w-1.5 rounded-full bg-success" />
                      LIVE
                    </span>
                  </div>

                  <div className="relative h-24 overflow-hidden">
                    <div className="pointer-events-none absolute inset-x-0 top-0 z-10 h-4 bg-gradient-to-b from-card to-transparent" />
                    <div className="pointer-events-none absolute inset-x-0 bottom-0 z-10 h-4 bg-gradient-to-t from-card to-transparent" />

                    <div className="animate-log-stream flex flex-col gap-1.5">
                      {[...LOG_ENTRIES, ...LOG_ENTRIES].map((entry, idx) => (
                        <div key={idx} className="flex items-center gap-2 text-muted-foreground">
                          <span className="tabular-clinical text-muted-foreground/70">
                            {entry.time}
                          </span>
                          <span className="font-bold text-success">{entry.code}</span>
                          <span className="font-semibold text-primary">{entry.method}</span>
                          <span className="truncate text-foreground/80">{entry.path}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* ================= CARD 5: CLASSICAL DISPENSARY · STORAGE POOL (md:col-span-3) ================= */}
          <div className="group relative col-span-1 min-h-[340px] md:col-span-3">
            <CornerBrackets />
            <div className="relative flex h-full w-full flex-col overflow-hidden border border-dashed border-border bg-card/85 transition-colors duration-300 group-hover:border-primary/50">
              <div className="shrink-0 px-6 pt-6 pb-4">
                <div className="mb-2.5 flex items-center gap-3">
                  <div className="rounded-[8px] border border-border bg-surface p-2 text-primary shadow-xs">
                    <Database className="h-4 w-4" />
                  </div>
                  <h3 className="font-mono text-xs font-bold uppercase tracking-wider text-foreground">
                    {locale === "ta" ? "பாரம்பரிய மருந்தக இருப்பு" : "Classical Dispensary"}
                  </h3>
                </div>
                <p className="text-sm leading-relaxed text-muted-foreground">
                  {locale === "ta"
                    ? "தூய சுக்ரோஸ் உருண்டைகளில் ஹானிமானிய முறைப்படி தயார் செய்யப்படும் மென்மையான மருந்துகள்."
                    : "Pure sucrose globules medicated with classical Hahnemannian potencies, prepared fresh for each individualised prescription."}
                </p>
              </div>

              <div className="mt-auto flex flex-1 flex-col justify-between gap-3 border-t border-border bg-surface/85 p-4">
                <div className="flex items-center justify-between border-b border-border pb-2">
                  <span className="inline-flex items-center gap-2 font-mono text-[10px] text-muted-foreground">
                    <HardDrive className="h-3 w-3 text-primary" />
                    STORAGE_POOL_01 · MEDICINE_VAULT
                  </span>
                  <div className="flex gap-1.5">
                    <span className="h-1.5 w-1.5 rounded-full bg-primary" />
                    <span className="h-1.5 w-1.5 rounded-full bg-border" />
                  </div>
                </div>

                <div className="space-y-3">
                  <div className="space-y-1">
                    <div className="flex justify-between font-mono text-[10px]">
                      <span className="text-foreground">/potencies/centesimal_200ch</span>
                      <span className="tabular-clinical text-primary">84% In Stock</span>
                    </div>
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-secondary">
                      <div className="h-full rounded-full bg-primary" style={{ width: "84%" }} />
                    </div>
                    <div className="flex justify-between font-mono text-[9px] text-muted-foreground">
                      <span>2,400 / 3,000 Globule Vials</span>
                      <span>BATCH #SHC-92</span>
                    </div>
                  </div>

                  <div className="space-y-1">
                    <div className="flex justify-between font-mono text-[10px]">
                      <span className="text-foreground">/tinctures/lm_and_mother_solutions</span>
                      <span className="tabular-clinical text-primary">62% In Stock</span>
                    </div>
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-secondary">
                      <div className="h-full rounded-full bg-primary/75" style={{ width: "62%" }} />
                    </div>
                    <div className="flex justify-between font-mono text-[9px] text-muted-foreground">
                      <span>1,860 / 3,000 Standard Dilutions</span>
                      <span>BATCH #SHC-88</span>
                    </div>
                  </div>
                </div>

                <div className="rounded-[8px] border border-dashed border-primary/40 bg-card/85 p-2.5">
                  <div className="flex items-center gap-2 font-mono text-[10px] text-foreground">
                    <Plus className="h-3 w-3 shrink-0 text-primary" />
                    <span className="truncate">
                      PREPARING_NEW_BATCH… (Gentle Classical Dilutions · All Ages)
                    </span>
                  </div>
                  <div className="mt-1.5 h-1 w-2/3 animate-pulse rounded-full bg-primary/45" />
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
