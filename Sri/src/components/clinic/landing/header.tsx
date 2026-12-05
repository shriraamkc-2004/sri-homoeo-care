import { useEffect, useState } from "react";
import { Download, Languages, Menu, X } from "lucide-react";
import { COPY, type Locale, type SpecialtyId } from "@/lib/i18n";
import type { UserAccount } from "@/lib/clinic-store";
import { Button } from "@/components/ui/button";
import { ThemeSwitcher } from "@/components/clinic/clinical-primitives";
import { AccessibilityMenu } from "@/components/clinic/accessibility-menu";
import { GlobalSearch } from "@/components/clinic/global-search";
import { UiverseAuthButton } from "@/components/clinic/uiverse-auth-button";
import { cn } from "@/lib/utils";

export interface LandingHeaderProps {
  locale: Locale;
  onChangeLocale: (locale: Locale) => void;
  activeUser: UserAccount | null;
  onOpenAuth: (tab: "signin" | "signup") => void;
  onOpenInstall: () => void;
  onOpenWorkspace: () => void;
  onSignOut: () => void;
  onSelectSpecialty?: (specialtyId: SpecialtyId) => void;
  onOpenBooking?: () => void;
}

const SECTION_IDS = ["about", "features", "how-it-works", "faq", "testimonials"] as const;

export function LanguageSwitcher({
  locale,
  onChangeLocale,
  compact = false,
}: {
  locale: Locale;
  onChangeLocale: (locale: Locale) => void;
  compact?: boolean;
}) {
  return (
    <div
      role="radiogroup"
      aria-label="Language selection — English or Tamil"
      className="inline-flex h-9 items-center gap-0.5 rounded-[10px] border border-border bg-card p-0.5 shrink-0"
    >
      {!compact && (
        <span
          className="hidden items-center pl-2 pr-1 text-primary xl:inline-flex"
          aria-hidden="true"
        >
          <Languages className="h-3.5 w-3.5" />
        </span>
      )}
      <button
        type="button"
        role="radio"
        aria-checked={locale === "en"}
        lang="en"
        onClick={() => onChangeLocale("en")}
        className={cn(
          "inline-flex h-7 items-center rounded-[7px] px-2.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
          locale === "en"
            ? "bg-primary text-primary-foreground shadow-xs"
            : "text-muted-foreground hover:text-foreground",
        )}
      >
        EN
      </button>
      <button
        type="button"
        role="radio"
        aria-checked={locale === "ta"}
        lang="ta"
        onClick={() => onChangeLocale("ta")}
        className={cn(
          "inline-flex h-7 items-center rounded-[7px] px-2.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
          locale === "ta"
            ? "bg-primary text-primary-foreground shadow-xs"
            : "text-muted-foreground hover:text-foreground",
        )}
      >
        தமிழ்
      </button>
    </div>
  );
}

export function LandingHeader({
  locale,
  onChangeLocale,
  activeUser,
  onOpenAuth,
  onOpenInstall,
  onOpenWorkspace,
  onSignOut,
  onSelectSpecialty,
  onOpenBooking,
}: LandingHeaderProps) {
  const t = COPY[locale];
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [activeSection, setActiveSection] = useState<string>("about");

  useEffect(() => {
    const onScroll = () => {
      setScrolled(window.scrollY > 15);
      const pos = window.scrollY + 150;
      for (const id of SECTION_IDS) {
        const el = document.getElementById(id);
        if (el && pos >= el.offsetTop && pos < el.offsetTop + el.offsetHeight) {
          setActiveSection(id);
          break;
        }
      }
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    onScroll();
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  const navLinks = [
    { id: "about", label: locale === "ta" ? "முகப்பு" : "Home" },
    { id: "features", label: t.navFeatures },
    { id: "how-it-works", label: t.navHow },
    { id: "faq", label: locale === "ta" ? "கேள்விகள்" : "FAQ" },
    { id: "testimonials", label: locale === "ta" ? "கருத்துக்கள்" : "Testimonials" },
  ] as const;

  const handleNavClick = (id: string) => {
    setActiveSection(id);
    setMobileMenuOpen(false);
  };

  return (
    <header
      className={cn(
        "sticky top-0 z-40 w-full border-b transition-all duration-200 backdrop-blur-md",
        scrolled
          ? "border-border bg-background/95 py-2.5 shadow-xs"
          : "border-border/75 bg-background/85 py-3",
      )}
    >
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
        {/* Zone 1: Brand Lockup */}
        <a
          href="#about"
          onClick={() => handleNavClick("about")}
          className="group flex shrink-0 items-center gap-2.5 rounded-[10px] py-0.5 whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <span className="flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-[9px] border border-border bg-white p-0.5 shadow-xs transition-transform duration-200 group-hover:scale-105">
            <img
              src="/sri-homeo-care-logo.png"
              alt="Sri Homoeo Care"
              referrerPolicy="no-referrer"
              className="h-full w-full object-contain"
            />
          </span>
          <div className="flex flex-col">
            <span className="font-display text-sm font-bold tracking-tight text-foreground sm:text-base whitespace-nowrap leading-tight">
              {t.brandName}
            </span>
            <span className="tabular-clinical font-mono text-[10px] text-primary whitespace-nowrap leading-tight">
              {t.slogan}
            </span>
          </div>
        </a>

        {/* Zone 2: Primary Section Navigation Links + Android APK Drawer Trigger */}
        <nav aria-label="Primary" className="hidden items-center gap-1 lg:flex">
          {navLinks.map((nav) => {
            const isActive = activeSection === nav.id;
            return (
              <a
                key={nav.id}
                href={`#${nav.id}`}
                onClick={() => handleNavClick(nav.id)}
                aria-current={isActive ? "page" : undefined}
                className={cn(
                  "relative rounded-[8px] px-3 py-1.5 text-sm font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                  isActive
                    ? "text-foreground after:absolute after:inset-x-3 after:bottom-0.5 after:h-[2px] after:rounded-full after:bg-primary"
                    : "text-muted-foreground hover:text-foreground",
                )}
              >
                {nav.label}
              </a>
            );
          })}
          <button
            type="button"
            onClick={onOpenInstall}
            className="inline-flex items-center gap-1.5 rounded-[8px] px-3 py-1.5 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <Download className="h-3.5 w-3.5 text-primary" />
            <span>{locale === "ta" ? "Android APK" : "Android APK"}</span>
          </button>
        </nav>

        {/* Zone 3: Desktop Controls — Search, Language (EN / தமிழ்), Accessibility, Theme Switch, Sign In & Sign Up */}
        <div className="hidden shrink-0 items-center gap-2 lg:flex">
          <GlobalSearch
            locale={locale}
            onSelectSpecialty={onSelectSpecialty}
            onOpenInstall={onOpenInstall}
            onOpenBooking={onOpenBooking}
          />
          <LanguageSwitcher locale={locale} onChangeLocale={onChangeLocale} />
          <AccessibilityMenu locale={locale} />
          <ThemeSwitcher compact />

          {activeUser ? (
            <>
              <Button size="sm" onClick={onOpenWorkspace} className="whitespace-nowrap shrink-0">
                {t.openWorkspace}
              </Button>
              <Button
                size="sm"
                variant="outline"
                onClick={onSignOut}
                className="whitespace-nowrap shrink-0"
              >
                {t.signOut}
              </Button>
            </>
          ) : (
            <>
              <UiverseAuthButton size="compact" onClick={() => onOpenAuth("signin")}>
                {locale === "ta" ? t.signIn : "Sign In"}
              </UiverseAuthButton>
              <UiverseAuthButton size="compact" onClick={() => onOpenAuth("signup")}>
                {locale === "ta" ? t.signUp : "Sign Up"}
              </UiverseAuthButton>
            </>
          )}
        </div>

        {/* Mobile Header Controls */}
        <div className="flex shrink-0 items-center gap-1.5 lg:hidden">
          <GlobalSearch
            locale={locale}
            compact
            onSelectSpecialty={onSelectSpecialty}
            onOpenInstall={onOpenInstall}
            onOpenBooking={onOpenBooking}
          />
          <LanguageSwitcher locale={locale} onChangeLocale={onChangeLocale} compact />
          <AccessibilityMenu locale={locale} compact />
          <ThemeSwitcher compact />
          <button
            type="button"
            onClick={() => setMobileMenuOpen((v) => !v)}
            aria-expanded={mobileMenuOpen}
            aria-controls="mobile-primary-nav"
            aria-label="Toggle navigation menu"
            className="inline-flex h-10 w-10 items-center justify-center rounded-[10px] border border-border bg-card text-foreground"
          >
            {mobileMenuOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
          </button>
        </div>
      </div>

      {/* Responsive Mobile Navigation Drawer */}
      {mobileMenuOpen && (
        <div
          id="mobile-primary-nav"
          className="animate-clinical-in border-t border-border bg-card px-4 py-4 shadow-lg lg:hidden"
        >
          <div className="flex flex-col gap-1.5">
            {navLinks.map((nav) => {
              const isActive = activeSection === nav.id;
              return (
                <a
                  key={nav.id}
                  href={`#${nav.id}`}
                  onClick={() => handleNavClick(nav.id)}
                  className={cn(
                    "flex min-h-[44px] items-center justify-between rounded-[10px] px-3 text-sm font-medium transition-colors",
                    isActive
                      ? "bg-surface font-semibold text-primary"
                      : "text-foreground hover:bg-secondary",
                  )}
                >
                  <span>{nav.label}</span>
                </a>
              );
            })}

            <button
              type="button"
              onClick={() => {
                setMobileMenuOpen(false);
                onOpenInstall();
              }}
              className="flex min-h-[44px] items-center justify-between rounded-[10px] px-3 text-left text-sm font-medium text-foreground hover:bg-secondary"
            >
              <span className="inline-flex items-center gap-2">
                <Download className="h-4 w-4 text-primary" />
                <span>Android APK</span>
              </span>
              <span className="font-mono text-[11px] font-semibold text-primary">
                {locale === "ta" ? "நிறுவல் வழிகாட்டி" : "Setup Guide"}
              </span>
            </button>

            <div className="mt-2 flex flex-col gap-2.5 border-t border-border pt-3">
              <ThemeSwitcher />

              {activeUser ? (
                <div className="grid grid-cols-2 gap-2">
                  <Button
                    onClick={() => {
                      setMobileMenuOpen(false);
                      onOpenWorkspace();
                    }}
                  >
                    {t.openWorkspace}
                  </Button>
                  <Button
                    variant="outline"
                    onClick={() => {
                      setMobileMenuOpen(false);
                      onSignOut();
                    }}
                  >
                    {t.signOut}
                  </Button>
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-2">
                  <UiverseAuthButton
                    size="compact"
                    className="w-full"
                    onClick={() => {
                      setMobileMenuOpen(false);
                      onOpenAuth("signin");
                    }}
                  >
                    {locale === "ta" ? t.signIn : "Sign In"}
                  </UiverseAuthButton>
                  <UiverseAuthButton
                    size="compact"
                    className="w-full"
                    onClick={() => {
                      setMobileMenuOpen(false);
                      onOpenAuth("signup");
                    }}
                  >
                    {locale === "ta" ? t.signUp : "Sign Up"}
                  </UiverseAuthButton>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </header>
  );
}
