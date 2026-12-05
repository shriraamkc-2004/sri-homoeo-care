import { useState } from "react";
import {
  Activity,
  ArrowRight,
  ArrowUp,
  Baby,
  Brain,
  Calendar,
  CheckCircle2,
  FlaskConical,
  Heart,
  Leaf,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Stethoscope,
} from "lucide-react";
import { COPY, type Locale, type SpecialtyId } from "@/lib/i18n";
import type { UserAccount } from "@/lib/clinic-store";
import { Button } from "@/components/ui/button";
import {
  buildClinicWhatsAppUrl,
  SocialFooterButtons,
} from "@/components/clinic/clinical-primitives";
import { LandingHeader } from "@/components/clinic/landing/header";
import { LandingHero } from "@/components/clinic/landing/hero";
import {
  LiveQueueIndicator,
  useLiveQueueMetrics,
} from "@/components/clinic/landing/live-queue-indicator";
import { AndroidInstallDrawer } from "@/components/clinic/landing/android-install-drawer";
import { FeaturesBento } from "@/components/clinic/landing/features-bento";
import { HowItWorks } from "@/components/clinic/landing/how-it-works";
import { FaqSection } from "@/components/clinic/landing/faq-section";
import { TestimonialsMarquee } from "@/components/clinic/landing/testimonials-marquee";
import { cn } from "@/lib/utils";

interface PublicWebsiteProps {
  locale: Locale;
  onChangeLocale: (locale: Locale) => void;
  activeUser: UserAccount | null;
  onOpenAuth: (tab: "signin" | "signup") => void;
  onOpenBooking: () => void;
  onOpenWorkspace: () => void;
  onSignOut: () => void;
}

const SPECIALTY_ICONS: Record<SpecialtyId, typeof Sparkles> = {
  classical: Sparkles,
  psychosomatic: Brain,
  chronic: Activity,
  pediatric: Baby,
  womens: Heart,
  lifestyle: Leaf,
};

export function PublicWebsite({
  locale,
  onChangeLocale,
  activeUser,
  onOpenAuth,
  onOpenBooking,
  onOpenWorkspace,
  onSignOut,
}: PublicWebsiteProps) {
  const t = COPY[locale];
  const liveQueue = useLiveQueueMetrics();

  const [installDrawerOpen, setInstallDrawerOpen] = useState(false);
  const [activeSpecialtyId, setActiveSpecialtyId] = useState<SpecialtyId>("classical");

  const activeSpecialty =
    t.specialties.find((s) => s.id === activeSpecialtyId) ?? t.specialties[0]!;
  const ActiveSpecIcon = SPECIALTY_ICONS[activeSpecialty.id];

  const liveTokenShort = liveQueue.currentTokenShort;

  const openInstallDrawer = () => {
    setInstallDrawerOpen(true);
  };

  return (
    <div
      className={cn(
        "min-h-screen bg-background text-foreground selection:bg-primary/25",
        locale === "ta" && "font-tamil",
      )}
    >
      {/* ==================== 1. RESPONSIVE HEADER ==================== */}
      <LandingHeader
        locale={locale}
        onChangeLocale={onChangeLocale}
        activeUser={activeUser}
        onOpenAuth={onOpenAuth}
        onOpenInstall={openInstallDrawer}
        onOpenWorkspace={onOpenWorkspace}
        onSignOut={onSignOut}
        onSelectSpecialty={setActiveSpecialtyId}
        onOpenBooking={onOpenBooking}
      />

      <main id="top">
        {/* ==================== 2. HERO SECTION ==================== */}
        <LandingHero
          locale={locale}
          liveTokenShort={liveQueue.currentTokenShort}
          nextTokenShort={liveQueue.nextTokenShort}
          estWaitLabel={liveQueue.estimatedWaitLabel}
          activeSlotLabel={liveQueue.activeSlotLabel}
          onOpenBooking={onOpenBooking}
          onOpenInstall={openInstallDrawer}
        />

        {/* ==================== 2B. DYNAMIC LIVE QUEUE STATUS INDICATOR ==================== */}
        <LiveQueueIndicator locale={locale} metrics={liveQueue} onOpenBooking={onOpenBooking} />

        {/* ==================== 3. CLINICAL SPECIALTIES (6 INTERACTIVE TABS) ==================== */}
        <section id="specialties" className="scroll-mt-20 py-16 sm:py-24">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="mx-auto max-w-3xl text-center">
              <div className="inline-flex items-center gap-1.5 rounded-full border border-border bg-surface px-3.5 py-1 font-mono text-[11px] font-semibold uppercase tracking-[0.14em] text-primary">
                <Stethoscope className="h-3.5 w-3.5" />
                <span>{t.specialtiesEyebrow}</span>
              </div>
              <h2 className="mt-4 font-display text-3xl font-bold tracking-tight text-foreground sm:text-4xl lg:text-[42px]">
                {t.specialtiesTitle}
              </h2>
              <p className="mt-3 text-base leading-relaxed text-muted-foreground">
                {t.specialtiesSubtitle}
              </p>
            </div>

            <div
              role="tablist"
              aria-label="Clinical Specialties"
              className="mt-9 flex flex-wrap items-center justify-center gap-2"
            >
              {t.specialties.map((spec) => {
                const Icon = SPECIALTY_ICONS[spec.id];
                const active = spec.id === activeSpecialty.id;
                return (
                  <button
                    key={spec.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setActiveSpecialtyId(spec.id)}
                    className={cn(
                      "inline-flex items-center gap-2 rounded-full border px-4 py-2 text-xs font-semibold transition-all whitespace-nowrap shrink-0",
                      active
                        ? "border-primary bg-primary text-primary-foreground shadow-xs"
                        : "border-border bg-card text-foreground hover:border-primary/50 hover:bg-surface",
                    )}
                  >
                    <Icon
                      className={cn(
                        "h-3.5 w-3.5",
                        active ? "text-primary-foreground" : "text-primary",
                      )}
                    />
                    <span>{spec.tabLabel}</span>
                  </button>
                );
              })}
            </div>

            <div
              key={activeSpecialty.id}
              className="animate-clinical-in clinical-hairline-card mx-auto mt-8 max-w-5xl p-6 sm:p-8 lg:p-10"
            >
              <div className="grid gap-8 lg:grid-cols-12">
                <div className="flex flex-col justify-between lg:col-span-7">
                  <div>
                    <div className="flex items-start gap-4">
                      <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-[10px] border border-primary/35 bg-accent/65 text-primary">
                        <ActiveSpecIcon className="h-5 w-5" />
                      </div>
                      <div>
                        <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.14em] text-primary">
                          {activeSpecialty.eyebrow}
                        </p>
                        <h3 className="mt-1 font-display text-2xl font-bold text-foreground">
                          {activeSpecialty.title}
                        </h3>
                      </div>
                    </div>

                    <p className="mt-5 border-l-2 border-primary pl-3.5 font-mono text-xs text-primary">
                      {activeSpecialty.motto}
                    </p>

                    <p className="mt-4 text-sm leading-relaxed text-muted-foreground sm:text-[15px]">
                      {activeSpecialty.description}
                    </p>
                  </div>

                  <div className="mt-7">
                    <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
                      THERAPEUTIC HALLMARKS
                    </p>
                    <ul className="mt-3 grid gap-3 sm:grid-cols-2">
                      {activeSpecialty.hallmarks.map((point) => (
                        <li
                          key={point}
                          className="flex items-start gap-2 text-xs leading-5 text-foreground"
                        >
                          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-success" />
                          <span>{point}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>

                <div className="flex flex-col justify-between rounded-[10px] border border-border bg-surface/85 p-6 lg:col-span-5">
                  <div className="space-y-5">
                    <div>
                      <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
                        POTENCY SPECTRUM
                      </p>
                      <p className="mt-1.5 font-mono text-xs font-semibold leading-relaxed text-foreground">
                        {activeSpecialty.potencySpectrum}
                      </p>
                    </div>

                    <div className="border-t border-border pt-4">
                      <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
                        REPERTORY & REMEDY SCOPE
                      </p>
                      <p className="mt-1.5 text-xs leading-relaxed text-foreground/90">
                        {activeSpecialty.repertoryScope}
                      </p>
                    </div>

                    <div className="grid grid-cols-2 gap-3 border-t border-border pt-4 text-xs">
                      <span className="inline-flex items-center gap-1.5 text-foreground">
                        <FlaskConical className="h-3.5 w-3.5 shrink-0 text-primary" />
                        <span>{activeSpecialty.markerLeft}</span>
                      </span>
                      <span className="inline-flex items-center gap-1.5 text-foreground">
                        <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-success" />
                        <span>{activeSpecialty.markerRight}</span>
                      </span>
                    </div>
                  </div>

                  <Button onClick={onOpenBooking} size="lg" className="mt-6 w-full">
                    <Calendar className="h-4 w-4" />
                    <span>{t.specialtyCta}</span>
                    <ArrowRight className="h-4 w-4" />
                  </Button>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* ==================== 4. FEATURES BENTO (ForgeUI feature03 · 5 Animated Cards) ==================== */}
        <FeaturesBento locale={locale} liveTokenShort={liveTokenShort} />

        {/* ==================== 5. HOW IT WORKS (ForgeUI feature01 + export-flow + model-mesh) ==================== */}
        <HowItWorks locale={locale} onOpenBooking={onOpenBooking} />

        {/* ==================== 6. FAQ ACCORDION SECTION ==================== */}
        <FaqSection locale={locale} />

        {/* ==================== 7. TESTIMONIALS VERTICAL MARQUEE WITH STAR RATINGS ==================== */}
        <TestimonialsMarquee locale={locale} />

        {/* ==================== 9. FINAL CTA BANNER (FinalCTA Reference) ==================== */}
        <section className="relative isolate z-10 w-full overflow-hidden py-20 sm:py-24">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="clinical-cta-ambient relative mx-auto max-w-5xl overflow-hidden rounded-3xl border border-primary/35 p-8 text-center shadow-xl sm:p-14 md:p-16">
              {/* Top Brand Badge */}
              <div className="mb-6 flex justify-center">
                <div className="inline-flex items-center gap-3 rounded-2xl border border-border bg-card p-2 pr-5 shadow-sm">
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-border bg-white p-1">
                    <img
                      src="/sri-homeo-care-logo.png"
                      alt="Sri Homoeo Care"
                      className="h-full w-full object-contain"
                    />
                  </div>
                  <div className="text-left">
                    <span className="block font-display text-sm font-bold leading-tight text-foreground">
                      {t.brandName}
                    </span>
                    <span className="block text-[11px] font-medium text-primary">{t.slogan}</span>
                  </div>
                </div>
              </div>

              {/* Headline */}
              <h2 className="mx-auto max-w-2xl font-display text-3xl font-bold leading-tight tracking-tight text-foreground sm:text-4xl md:text-5xl">
                {t.finalCtaTitle}
              </h2>

              {/* Subtitle */}
              <p className="mx-auto mt-4 max-w-xl text-sm leading-relaxed text-muted-foreground sm:text-base">
                {t.finalCtaSubtitle}
              </p>

              {/* Doctor Info */}
              <div className="mt-6 flex flex-wrap items-center justify-center gap-2 text-xs font-medium text-foreground">
                <span>{t.doctorName}</span>
                <span className="text-muted-foreground">·</span>
                <span className="text-muted-foreground">
                  BHMS, MSc (Psychology) · Reg. No: 9496
                </span>
                <span className="text-muted-foreground">·</span>
                <span className="font-semibold text-success">Online Only</span>
              </div>

              {/* Dual Action Buttons */}
              <div className="mt-8 flex flex-wrap items-center justify-center gap-4">
                <Button size="lg" onClick={onOpenBooking}>
                  <Calendar className="h-4 w-4" />
                  <span>{t.heroBookCta}</span>
                </Button>
                <Button size="lg" variant="outline" onClick={openInstallDrawer}>
                  <Smartphone className="h-4 w-4 text-primary" />
                  <span>{t.heroApkCta}</span>
                </Button>
              </div>

              {/* Trust Markers */}
              <div className="mt-10 flex flex-wrap items-center justify-center gap-6 border-t border-border/80 pt-6 text-xs text-muted-foreground">
                <span className="inline-flex items-center gap-1.5">
                  <ShieldCheck className="h-4 w-4 text-success" />
                  <span>{t.finalCtaTrust[0]}</span>
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Heart className="h-4 w-4 text-crimson" />
                  <span>{t.finalCtaTrust[1]}</span>
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-1.5 w-1.5 rounded-full bg-primary" />
                  <span>{t.finalCtaTrust[2]}</span>
                </span>
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* ==================== 10. FOOTER (ForgeUI footer01 2-Sided Layout · WhatsApp & Instagram ONLY) ==================== */}
      <footer className="w-full border-t border-border bg-surface/90 pt-16 pb-12 text-foreground">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="mb-14 flex flex-col items-start justify-between gap-12 md:flex-row">
            {/* Brand & Left Column */}
            <div className="max-w-sm space-y-4">
              <div className="flex items-center gap-3.5">
                <div className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-border bg-white p-1 shadow-xs sm:h-14 sm:w-14">
                  <img
                    src="/sri-homeo-care-logo.png"
                    alt="Sri Homoeo Care"
                    className="h-full w-full object-contain"
                  />
                </div>
                <div>
                  <span className="block font-display text-lg font-bold leading-tight text-foreground">
                    {t.brandName}
                  </span>
                  <span className="mt-1 block text-xs font-medium text-primary">{t.slogan}</span>
                </div>
              </div>

              <p className="text-sm leading-relaxed text-muted-foreground">{t.footerBio}</p>
              <p className="font-mono text-xs text-foreground">{t.footerHours}</p>
              <p className="text-[11px] leading-relaxed text-muted-foreground">
                {t.footerDisclaimer}
              </p>

              {/* Strictly WhatsApp + Instagram ONLY */}
              <div className="pt-2">
                <SocialFooterButtons />
              </div>
            </div>

            {/* Right Navigation Columns: Explore & Resources */}
            <div className="flex gap-16 sm:gap-24 md:gap-28">
              <div>
                <h3 className="mb-4 font-display text-sm font-semibold text-foreground">
                  {locale === "ta" ? "ஆராய்க" : "Explore"}
                </h3>
                <ul className="space-y-3 text-sm text-muted-foreground">
                  <li>
                    <a href="#about" className="transition-colors hover:text-primary">
                      {t.navAbout}
                    </a>
                  </li>
                  <li>
                    <a href="#features" className="transition-colors hover:text-primary">
                      {t.navFeatures}
                    </a>
                  </li>
                  <li>
                    <a href="#how-it-works" className="transition-colors hover:text-primary">
                      {t.navHow}
                    </a>
                  </li>
                  <li>
                    <button
                      type="button"
                      onClick={openInstallDrawer}
                      className="text-left transition-colors hover:text-primary"
                    >
                      {locale === "ta" ? "செயலி நிறுவல் (APK)" : "Installation (APK)"}
                    </button>
                  </li>
                </ul>
              </div>

              <div>
                <h3 className="mb-4 font-display text-sm font-semibold text-foreground">
                  {locale === "ta" ? "வளங்கள்" : "Resources"}
                </h3>
                <ul className="space-y-3 text-sm text-muted-foreground">
                  <li>
                    <a href="#faq" className="transition-colors hover:text-primary">
                      {locale === "ta" ? "அடிக்கடி கேட்கப்படும் கேள்விகள்" : "FAQ"}
                    </a>
                  </li>
                  <li>
                    <button
                      type="button"
                      onClick={() => onOpenAuth("signin")}
                      className="text-left transition-colors hover:text-primary"
                    >
                      {locale === "ta" ? "நோயாளி உள்நுழைவு" : "Sign in"}
                    </button>
                  </li>
                  <li>
                    <button
                      type="button"
                      onClick={() => onOpenAuth("signup")}
                      className="text-left transition-colors hover:text-primary"
                    >
                      {locale === "ta" ? "புதிய பதிவு" : "Sign up"}
                    </button>
                  </li>
                  <li>
                    <a
                      href={buildClinicWhatsAppUrl(
                        "Hello Dr. Sriindhuja C, I would like to consult with you.",
                      )}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="transition-colors hover:text-primary"
                    >
                      {locale === "ta" ? "தொடர்பு கொள்க" : "Contact"}
                    </a>
                  </li>
                </ul>
              </div>
            </div>
          </div>

          {/* Bottom Sub-Footer */}
          <div className="flex flex-col items-center justify-between gap-4 border-t border-border pt-8 text-xs text-muted-foreground sm:flex-row">
            <p>{t.footerCopyright}</p>
            <div className="flex flex-wrap items-center justify-center gap-5">
              <a href="#faq" className="transition-colors hover:text-foreground">
                {locale === "ta" ? "தனியுரிமைக் கொள்கை" : "Privacy Policy"}
              </a>
              <a href="#faq" className="transition-colors hover:text-foreground">
                {locale === "ta" ? "சேவை விதிமுறைகள்" : "Terms of Service"}
              </a>
              <a href="#faq" className="transition-colors hover:text-foreground">
                {locale === "ta" ? "குக்கீகள்" : "Cookies"}
              </a>
              <span className="hidden text-border md:inline">·</span>
              <span className="hidden font-mono text-primary md:inline">
                {locale === "ta"
                  ? "ஆன்லைன் மட்டுமே · மாலை 6:00–8:00 IST"
                  : "Online only · 6:00–8:00 PM IST"}
              </span>
            </div>
          </div>
        </div>
      </footer>

      {/* Scroll-to-Top Action (positioned cleanly above persistent Booking FAB) */}
      <a
        href="#top"
        aria-label="Scroll back to top"
        className="fixed right-5 bottom-20 z-30 inline-flex h-10 w-10 items-center justify-center rounded-full border border-border bg-card/95 text-foreground shadow-md backdrop-blur-xs transition-colors hover:border-primary hover:text-primary sm:right-6 sm:bottom-22"
      >
        <ArrowUp className="h-4 w-4" />
      </a>

      {/* Slide-Over Android APK Setup & Installation Drawer */}
      <AndroidInstallDrawer
        open={installDrawerOpen}
        locale={locale}
        onClose={() => setInstallDrawerOpen(false)}
      />
    </div>
  );
}
