import {
  ArrowRight,
  CheckCircle2,
  FileText,
  Info,
  ShieldCheck,
  Smartphone,
  Video,
} from "lucide-react";
import { COPY, type Locale } from "@/lib/i18n";
import { Button } from "@/components/ui/button";
import { ButtonWithIcon } from "@/components/ui/button-witn-icon";
import { ClinicalTooltip } from "@/components/clinic/clinical-primitives";

export interface LandingHeroProps {
  locale: Locale;
  liveTokenShort: string;
  nextTokenShort: string;
  estWaitLabel: string;
  activeSlotLabel: string;
  onOpenBooking: () => void;
  onOpenInstall: () => void;
}

const CARE_STAGES = ["1. Booked", "2. Queued", "3. In Call", "4. Rx Ready", "5. Courier"] as const;

export function LandingHero({
  locale,
  liveTokenShort,
  nextTokenShort,
  estWaitLabel,
  activeSlotLabel,
  onOpenBooking,
  onOpenInstall,
}: LandingHeroProps) {
  const t = COPY[locale];

  return (
    <section
      id="about"
      className="clinical-hero-ambient relative isolate z-10 w-full overflow-hidden pt-12 pb-12 lg:pt-20 lg:pb-16"
    >
      <div className="relative mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="grid items-center gap-12 lg:grid-cols-12">
          {/* Left Narrative Column */}
          <div className="z-20 flex flex-col items-center text-center lg:col-span-6 lg:items-start lg:text-left">
            {/* Rotating Gold Border-Light Eyebrow */}
            <div className="mb-6 inline-flex">
              <div className="relative inline-flex overflow-hidden rounded-full p-[1.5px] shadow-xs">
                <span
                  aria-hidden="true"
                  className="animate-rotate-light absolute inset-[-1000%]"
                  style={{
                    background:
                      "conic-gradient(from 0deg at 50% 50%, transparent 0%, transparent 62%, color-mix(in oklch, var(--primary) 55%, transparent) 82%, var(--primary) 100%)",
                  }}
                />
                <span className="relative inline-flex items-center gap-2 rounded-full border border-border/70 bg-card px-3.5 py-1.5 text-xs font-medium text-foreground">
                  <span>{t.heroEyebrow}</span>
                </span>
              </div>
            </div>

            {/* Display Headline */}
            <h1 className="font-display text-[clamp(2.35rem,4.6vw,3.75rem)] leading-[1.06] font-bold tracking-tight text-foreground text-balance">
              <span className="block">{t.heroHeadlineLine1}</span>
              <span className="block text-primary">{t.heroHeadlineLine2}</span>
            </h1>

            {/* Sub-headline */}
            <p className="mt-5 max-w-lg text-sm leading-relaxed text-muted-foreground sm:text-base">
              {t.heroSubtitle}
            </p>

            {/* Practitioner Credentials & Evening Schedule */}
            <div className="mt-5 flex flex-col items-center gap-1 lg:items-start">
              <div className="flex flex-wrap items-center justify-center gap-1.5 text-sm font-semibold text-foreground lg:justify-start">
                <span>{t.doctorName}</span>
                <span aria-hidden="true" className="text-muted-foreground">
                  ·
                </span>
                <span>{t.doctorCredentials}</span>
                <ClinicalTooltip content="Registered Homoeopathic Practitioner · Tamil Nadu Homoeopathy Medical Council Reg. No. 9496 · BHMS, MSc (Psychology).">
                  <button
                    type="button"
                    aria-label="Practitioner registration details"
                    className="inline-flex h-5 w-5 items-center justify-center rounded-full text-primary hover:bg-secondary"
                  >
                    <Info className="h-3.5 w-3.5" />
                  </button>
                </ClinicalTooltip>
              </div>
              <p className="tabular-clinical font-mono text-xs text-primary">
                {t.heroScheduleLine}
              </p>
            </div>

            {/* Primary & Secondary CTAs — shadcnspace ButtonWithIcon (Gold Theme) + Android APK Drawer Trigger */}
            <div className="mt-7 flex flex-wrap items-center justify-center gap-3.5 lg:justify-start">
              <ButtonWithIcon type="button" onClick={onOpenBooking}>
                {t.heroBookCta}
              </ButtonWithIcon>

              <Button
                size="lg"
                variant="outline"
                onClick={onOpenInstall}
                className="rounded-full whitespace-nowrap shrink-0"
              >
                <Smartphone className="h-4 w-4 text-primary" />
                <span>{t.heroApkCta}</span>
              </Button>
            </div>

            {/* 3-Column Evening Clinic Summary Strip */}
            <div className="mt-7 grid w-full max-w-md grid-cols-3 divide-x divide-border rounded-[12px] border border-border bg-card/80 shadow-xs">
              <div className="px-3 py-3 text-center">
                <span className="tabular-clinical block font-display text-sm font-bold text-foreground sm:text-base">
                  6–8 PM
                </span>
                <span className="mt-0.5 block text-[11px] text-primary">
                  {locale === "ta" ? "தினமும் · IST" : "Daily · IST"}
                </span>
              </div>
              <div className="px-3 py-3 text-center">
                <span className="tabular-clinical block font-display text-sm font-bold text-foreground sm:text-base">
                  15 min
                </span>
                <span className="mt-0.5 block text-[11px] text-primary">
                  {locale === "ta" ? "1 நோயாளி / நேரம்" : "1 patient / slot"}
                </span>
              </div>
              <div className="px-3 py-3 text-center">
                <span className="block font-display text-sm font-bold text-foreground sm:text-base">
                  EN · தமிழ்
                </span>
                <span className="mt-0.5 block text-[11px] text-primary">
                  {locale === "ta" ? "இருமொழி சேவை" : "Bilingual Care"}
                </span>
              </div>
            </div>

            {/* Restored Bordered Hero Capability Chips (Seamless Flow) */}
            <div className="mt-5 flex w-full flex-wrap items-center justify-center gap-2 lg:justify-start">
              {t.heroTrustChips.map((chip, idx) => (
                <span
                  key={chip}
                  className="inline-flex items-center gap-1.5 rounded-full border border-border bg-card/85 px-3 py-1.5 text-xs font-medium text-foreground/90 transition-colors hover:border-primary/45"
                >
                  {idx === 0 && <span className="h-1.5 w-1.5 rounded-full bg-primary" />}
                  {idx === 1 && <span className="h-1.5 w-1.5 rounded-full bg-success" />}
                  {idx === 2 && <Smartphone className="h-3 w-3 text-primary" />}
                  <span>{chip}</span>
                </span>
              ))}
            </div>
          </div>

          {/* Right Column: 3D Perspective-Tilted Live Evening Queue Console */}
          <div
            className="relative z-10 flex w-full justify-center lg:col-span-6"
            style={{ perspective: "1200px" }}
          >
            <div className="hero-console-tilt relative w-full max-w-md rounded-2xl border border-border bg-surface/90 p-3 shadow-2xl sm:max-w-lg">
              <div className="relative overflow-hidden rounded-xl border border-border bg-card p-5 text-foreground">
                {/* Console Top Header */}
                <div className="flex items-center justify-between gap-3 border-b border-border pb-3.5">
                  <div className="flex min-w-0 items-center gap-2.5">
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-[8px] border border-border bg-white p-0.5 shadow-xs">
                      <img
                        src="/sri-homeo-care-logo.png"
                        alt="Sri Homoeo Care"
                        referrerPolicy="no-referrer"
                        className="h-full w-full object-contain"
                      />
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="truncate text-xs font-bold text-foreground">
                          {t.doctorName}
                        </span>
                        <span className="font-mono text-[10px] font-semibold uppercase tracking-wider text-success">
                          · LIVE RADAR
                        </span>
                      </div>
                      <p className="tabular-clinical truncate font-mono text-[10px] text-muted-foreground">
                        Evening Clinic · 6:00–8:00 PM IST
                      </p>
                    </div>
                  </div>
                  <span className="tabular-clinical shrink-0 rounded-[6px] border border-border bg-surface px-2 py-0.5 font-mono text-[11px] font-semibold text-primary">
                    Token {liveTokenShort}
                  </span>
                </div>

                {/* Active Serving Token Panel */}
                <div className="my-4 rounded-xl border border-primary/35 bg-surface/90 p-4">
                  <div className="flex items-center justify-between gap-3">
                    <div>
                      <span className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
                        {locale === "ta" ? "தற்போது ஆலோசனையில் உள்ளவர்" : "Active In Session"}
                      </span>
                      <div className="mt-1 flex items-baseline gap-2.5">
                        <span className="tabular-clinical font-mono text-3xl font-extrabold tracking-tight text-foreground">
                          {liveTokenShort}
                        </span>
                        <span className="text-xs font-semibold text-success">
                          {locale === "ta" ? "ஆலோசனையில்" : "In Consultation"}
                        </span>
                      </div>
                      <p className="tabular-clinical mt-1 font-mono text-[11px] text-muted-foreground">
                        {activeSlotLabel}
                      </p>
                    </div>

                    <div className="text-right">
                      <span className="block font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
                        {locale === "ta" ? "அடுத்தவர்" : "Next Up"}
                      </span>
                      <span className="tabular-clinical mt-0.5 block font-mono text-base font-bold text-foreground">
                        {nextTokenShort}
                      </span>
                      <span className="tabular-clinical mt-1 inline-block rounded-[6px] border border-success/35 bg-success-bg px-2 py-0.5 font-mono text-[10px] font-semibold text-success">
                        {estWaitLabel}
                      </span>
                    </div>
                  </div>

                  {/* 5-Stage Care Journey Progress Track */}
                  <div className="mt-4 border-t border-border pt-3">
                    <div className="flex items-center justify-between gap-1 text-[10px] font-medium text-muted-foreground">
                      {CARE_STAGES.map((stage, idx) => (
                        <span
                          key={stage}
                          className={
                            idx <= 2 ? "font-semibold text-primary" : "text-muted-foreground"
                          }
                        >
                          {stage}
                        </span>
                      ))}
                    </div>
                    <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-border/70">
                      <div className="h-full w-3/5 rounded-full bg-primary transition-all duration-500" />
                    </div>
                  </div>
                </div>

                {/* Evening Sequence Stream */}
                <div className="space-y-2 text-xs">
                  <div className="flex items-center justify-between px-1 text-[11px] font-medium text-muted-foreground">
                    <span>{locale === "ta" ? "இன்றைய டோக்கன் வரிசை" : "Evening Sequence"}</span>
                    <span className="tabular-clinical font-mono text-[10px]">Slot: 15 mins</span>
                  </div>

                  <div className="flex items-center justify-between rounded-[8px] border border-border bg-surface/65 p-2.5">
                    <div className="flex items-center gap-2">
                      <span className="tabular-clinical font-mono text-[11px] font-bold text-muted-foreground">
                        #01
                      </span>
                      <span className="text-[11px] text-muted-foreground">
                        Intake & History Evaluated
                      </span>
                    </div>
                    <span className="inline-flex items-center gap-1 text-[10px] font-medium text-muted-foreground">
                      <CheckCircle2 className="h-3.5 w-3.5 text-success" />
                      Completed
                    </span>
                  </div>

                  <div className="flex items-center justify-between rounded-[8px] border border-border bg-surface/65 p-2.5">
                    <div className="flex items-center gap-2">
                      <span className="tabular-clinical font-mono text-[11px] font-bold text-muted-foreground">
                        #02
                      </span>
                      <span className="text-[11px] text-muted-foreground">
                        Constitutional Repertory
                      </span>
                    </div>
                    <span className="inline-flex items-center gap-1 text-[10px] font-medium text-muted-foreground">
                      <CheckCircle2 className="h-3.5 w-3.5 text-success" />
                      Completed
                    </span>
                  </div>

                  <div className="flex items-center justify-between rounded-[8px] border border-primary/50 bg-accent/60 p-2.5 shadow-xs">
                    <div className="flex items-center gap-2">
                      <span className="tabular-clinical font-mono text-[11px] font-bold text-primary">
                        {liveTokenShort}
                      </span>
                      <span className="text-[11px] font-semibold text-foreground">
                        Psychological Intake & Video
                      </span>
                    </div>
                    <span className="text-[10px] font-semibold text-success">In Consult</span>
                  </div>
                </div>

                {/* Bottom Action & Encryption Footer */}
                <div className="mt-3.5 flex items-center justify-between border-t border-border pt-3 text-[11px] text-muted-foreground">
                  <span className="inline-flex items-center gap-1.5">
                    <Video className="h-3.5 w-3.5 text-primary" />
                    <span>End-to-End Encrypted</span>
                  </span>
                  <button
                    type="button"
                    onClick={onOpenBooking}
                    className="inline-flex items-center gap-1 font-semibold text-primary transition-colors hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    <span>{locale === "ta" ? "டோக்கன் பெறுக" : "Get your token"}</span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                </div>

                <div className="mt-2.5 flex items-center justify-between text-[10px] text-muted-foreground">
                  <span className="inline-flex items-center gap-1.5">
                    <ShieldCheck className="h-3.5 w-3.5 text-primary" />
                    <span>Rx Vault Encrypted</span>
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <FileText className="h-3.5 w-3.5 text-primary" />
                    <span>PDF Generation Instant</span>
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
