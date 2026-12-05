import { useEffect, useId, useMemo, useRef, useState } from "react";
import {
  ArrowRight,
  BookOpen,
  Building2,
  Calendar,
  ExternalLink,
  Search,
  Sparkles,
  Stethoscope,
  X,
} from "lucide-react";
import { COPY, type Locale, type SpecialtyId } from "@/lib/i18n";
import {
  buildClinicWhatsAppUrl,
  CLINIC_WHATSAPP_DISPLAY,
} from "@/components/clinic/clinical-primitives";
import { cn } from "@/lib/utils";

type SearchCategory = "all" | "clinics" | "treatments" | "help";

interface SearchResultItem {
  id: string;
  category: Exclude<SearchCategory, "all">;
  title: string;
  subtitle: string;
  keywords: string;
  detail?: string;
  sectionId?: string;
  specialtyId?: SpecialtyId;
  externalHref?: string;
  actionType?: "section" | "install" | "booking" | "external" | "article";
}

interface GlobalSearchProps {
  locale: Locale;
  compact?: boolean | undefined;
  onSelectSpecialty?: ((specialtyId: SpecialtyId) => void) | undefined;
  onOpenInstall?: (() => void) | undefined;
  onOpenBooking?: (() => void) | undefined;
}

export function GlobalSearch({
  locale,
  compact = false,
  onSelectSpecialty,
  onOpenInstall,
  onOpenBooking,
}: GlobalSearchProps) {
  const t = COPY[locale];
  const isTa = locale === "ta";
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<SearchCategory>("all");
  const [expandedArticleId, setExpandedArticleId] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const dialogId = useId();

  // Global Cmd+K / Ctrl+K shortcut
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setOpen((prev) => !prev);
      } else if (event.key === "Escape" && open) {
        setOpen(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open]);

  useEffect(() => {
    if (open) {
      window.setTimeout(() => inputRef.current?.focus(), 20);
    } else {
      setQuery("");
      setExpandedArticleId(null);
    }
  }, [open]);

  const indexItems = useMemo<SearchResultItem[]>(() => {
    const clinicItems: SearchResultItem[] = [
      {
        id: "clinic-main",
        category: "clinics",
        title: isTa
          ? "ஸ்ரீ ஹோமியோ கேர் — ஆன்லைன் மாலை மருத்துவமனை"
          : "Sri Homoeo Care — Online Evening Clinic",
        subtitle: isTa
          ? "டாக்டர் ஸ்ரீஇந்துஜா C · BHMS, MSc (உளவியல்) · பதிவு எண்: 9496 · தினமும் மாலை 6–8 IST"
          : "Dr. Sriindhuja C · BHMS, MSc (Psychology) · Reg. No: 9496 · Daily 6:00–8:00 PM IST",
        keywords: "clinic doctor sriindhuja 9496 online evening timing ist homoeopathy homeopathy",
        sectionId: "about",
        actionType: "section",
      },
      {
        id: "clinic-whatsapp",
        category: "clinics",
        title: isTa ? "நேரடி வாட்ஸ்அப் மருத்துவமனை உதவி" : "Direct WhatsApp Clinic Desk",
        subtitle: `${CLINIC_WHATSAPP_DISPLAY} · ${isTa ? "வீடியோ & குரல் ஆலோசனை" : "1-on-1 WhatsApp Video & Voice Consultations"}`,
        keywords: "whatsapp phone call video voice contact number 6385486319 desk support",
        externalHref: buildClinicWhatsAppUrl(),
        actionType: "external",
      },
      {
        id: "clinic-queue",
        category: "clinics",
        title: isTa ? "நேரலை டோக்கன் வரிசை & காத்திருப்பு நேரம்" : "Live Queue & Evening Token Radar",
        subtitle: isTa
          ? "15 நிமிட தனிப்பட்ட டோக்கன் நிலை மற்றும் மதிப்பிடப்பட்ட காத்திருப்பு"
          : "Real-time 15-minute slot sequence, active token number, and estimated wait",
        keywords: "live queue token wait time radar slot schedule evening",
        sectionId: "live-queue",
        actionType: "section",
      },
      {
        id: "clinic-courier",
        category: "clinics",
        title: isTa ? "இந்தியா முழுவதும் மருந்து கூரியர்" : "Pan-India Medicine Courier & Rx Vault",
        subtitle: isTa
          ? "24–48 மணி நேரத்தில் பாதுகாப்பான ஹோமியோபதி மருந்து விநியோகம்"
          : "24–48h tamper-proof doorstep dispatch with signed digital prescriptions",
        keywords: "pharmacy medicine delivery courier dispatch india prescription vault",
        sectionId: "features",
        actionType: "section",
      },
      {
        id: "clinic-android",
        category: "clinics",
        title: isTa ? "ஆண்ட்ராய்டு துணை செயலி (APK)" : "Android Companion App & Setup Guide",
        subtitle: isTa
          ? "ஆண்ட்ராய்டு போன்களுக்கான நேரடி APK நிறுவல் வழிகாட்டி"
          : "Direct Android smartphone APK download and step-by-step setup drawer",
        keywords: "android apk app mobile install download phone companion",
        actionType: "install",
      },
    ];

    const treatmentItems: SearchResultItem[] = t.specialties.map((spec) => ({
      id: `treatment-${spec.id}`,
      category: "treatments",
      title: spec.title,
      subtitle: `${spec.motto} · ${spec.potencySpectrum}`,
      detail: spec.description,
      keywords: [
        spec.tabLabel,
        spec.eyebrow,
        spec.title,
        spec.description,
        spec.repertoryScope,
        spec.potencySpectrum,
        ...spec.hallmarks,
      ].join(" "),
      sectionId: "specialties",
      specialtyId: spec.id,
      actionType: "section",
    }));

    const helpItems: SearchResultItem[] = t.faqs.map((faq) => ({
      id: `help-${faq.id}`,
      category: "help",
      title: faq.question,
      subtitle: faq.answer,
      detail: faq.answer,
      keywords: `${faq.category} ${faq.question} ${faq.answer}`,
      sectionId: "faq",
      actionType: "article",
    }));

    return [...clinicItems, ...treatmentItems, ...helpItems];
  }, [isTa, t.faqs, t.specialties]);

  const filteredItems = useMemo(() => {
    const q = query.trim().toLowerCase();
    return indexItems.filter((item) => {
      if (category !== "all" && item.category !== category) return false;
      if (!q) return true;
      return (
        item.title.toLowerCase().includes(q) ||
        item.subtitle.toLowerCase().includes(q) ||
        item.keywords.toLowerCase().includes(q)
      );
    });
  }, [indexItems, category, query]);

  const navigateToSection = (sectionId: string) => {
    const el = document.getElementById(sectionId);
    if (el) {
      el.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  };

  const handleSelectItem = (item: SearchResultItem) => {
    if (item.actionType === "article") {
      setExpandedArticleId((prev) => (prev === item.id ? null : item.id));
      return;
    }
    if (item.actionType === "install" && onOpenInstall) {
      setOpen(false);
      onOpenInstall();
      return;
    }
    if (item.actionType === "booking" && onOpenBooking) {
      setOpen(false);
      onOpenBooking();
      return;
    }
    if (item.specialtyId && onSelectSpecialty) {
      onSelectSpecialty(item.specialtyId);
    }
    setOpen(false);
    if (item.sectionId) {
      window.setTimeout(() => navigateToSection(item.sectionId!), 60);
    }
  };

  const categoryTabs: { id: SearchCategory; label: string }[] = [
    { id: "all", label: isTa ? "அனைத்தும்" : "All" },
    { id: "clinics", label: isTa ? "மருத்துவமனை" : "Clinics" },
    { id: "treatments", label: isTa ? "சிகிச்சைகள்" : "Treatments" },
    { id: "help", label: isTa ? "உதவி கட்டுரைகள்" : "Help Articles" },
  ];

  const getCategoryIcon = (cat: SearchResultItem["category"]) => {
    if (cat === "clinics") return <Building2 className="h-4 w-4 text-primary" />;
    if (cat === "treatments") return <Stethoscope className="h-4 w-4 text-primary" />;
    return <BookOpen className="h-4 w-4 text-primary" />;
  };

  const getCategoryLabel = (cat: SearchResultItem["category"]) => {
    if (cat === "clinics") return isTa ? "மருத்துவமனை" : "Clinic";
    if (cat === "treatments") return isTa ? "சிகிச்சை" : "Treatment";
    return isTa ? "உதவி" : "Help";
  };

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-controls={dialogId}
        aria-label={
          isTa
            ? "மருத்துவமனை, சிகிச்சைகள் மற்றும் உதவி கட்டுரைகளைத் தேடு"
            : "Search clinics, treatments, and help articles"
        }
        className={cn(
          "btn-eagle-outline inline-flex h-9 items-center justify-center gap-2 rounded-[10px] border border-border bg-card text-xs font-medium text-muted-foreground transition-colors hover:text-foreground whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
          compact ? "w-9 px-0" : "px-2.5 xl:px-3",
        )}
      >
        <Search className="h-3.5 w-3.5 text-primary shrink-0" aria-hidden="true" />
        {!compact && (
          <>
            <span className="hidden xl:inline">{isTa ? "தேடு…" : "Search…"}</span>
            <kbd className="tabular-clinical hidden rounded-[5px] border border-border bg-surface px-1.5 py-0.5 font-mono text-[10px] font-semibold text-muted-foreground xl:inline">
              ⌘K
            </kbd>
          </>
        )}
      </button>

      {open && (
        <div
          role="dialog"
          id={dialogId}
          aria-modal="true"
          aria-label={isTa ? "உலகளாவிய மருத்துவத் தேடல்" : "Global clinical search"}
          onClick={(e) => {
            if (e.target === e.currentTarget) setOpen(false);
          }}
          className="fixed inset-0 z-50 flex items-start justify-center bg-black/55 px-4 pt-16 pb-8 backdrop-blur-xs sm:pt-24"
        >
          <div className="clinical-hairline-card animate-clinical-in w-full max-w-2xl overflow-hidden bg-popover text-popover-foreground shadow-2xl">
            {/* Search Input Header */}
            <div className="flex items-center gap-3 border-b border-border bg-card px-4 py-3">
              <Search className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
              <input
                ref={inputRef}
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={
                  isTa
                    ? "மருத்துவமனை, சிகிச்சைகள் (PCOS, ஒற்றைத் தலைவலி) அல்லது உதவி தேடுங்கள்…"
                    : "Search clinics, treatments (PCOS, migraine, stress) or help articles…"
                }
                aria-label={isTa ? "தேடல் உள்ளீடு" : "Search query"}
                className="h-8 flex-1 bg-transparent text-sm text-foreground placeholder:text-muted-foreground focus:outline-none"
              />
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label={isTa ? "தேடலை மூடு" : "Close search"}
                className="inline-flex h-8 w-8 items-center justify-center rounded-[8px] border border-border bg-surface text-muted-foreground transition-colors hover:text-foreground cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Category Filter Tabs */}
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border/80 bg-surface/70 px-4 py-2.5">
              <div role="tablist" aria-label="Search categories" className="flex flex-wrap gap-1">
                {categoryTabs.map((tab) => {
                  const active = category === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      onClick={() => setCategory(tab.id)}
                      className={cn(
                        "h-7 rounded-[7px] px-2.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer",
                        active
                          ? "bg-primary text-primary-foreground shadow-xs"
                          : "text-muted-foreground hover:bg-card hover:text-foreground",
                      )}
                    >
                      {tab.label}
                    </button>
                  );
                })}
              </div>
              <span className="tabular-clinical text-[11px] text-muted-foreground">
                {filteredItems.length} {isTa ? "முடிவுகள்" : "results"}
              </span>
            </div>

            {/* Results List */}
            <div className="max-h-[58vh] overflow-y-auto p-2.5">
              {filteredItems.length === 0 ? (
                <div className="px-4 py-10 text-center">
                  <Sparkles className="mx-auto h-5 w-5 text-primary" />
                  <p className="mt-2 font-display text-sm font-semibold text-foreground">
                    {isTa
                      ? "பொருந்தும் முடிவுகள் இல்லை"
                      : "No matching clinics, treatments, or articles"}
                  </p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    {isTa
                      ? "வேறு வார்த்தையை முயற்சிக்கவும் அல்லது நேரடியாக வாட்ஸ்அப்பில் கேளுங்கள்."
                      : "Try another term like Classical, Psychosomatic, Pediatric, Queue, or WhatsApp."}
                  </p>
                </div>
              ) : (
                <ul className="space-y-1">
                  {filteredItems.map((item) => {
                    const isExpanded = expandedArticleId === item.id;
                    if (item.actionType === "external" && item.externalHref) {
                      return (
                        <li key={item.id}>
                          <a
                            href={item.externalHref}
                            target="_blank"
                            rel="noopener noreferrer"
                            onClick={() => setOpen(false)}
                            className="flex items-start justify-between gap-3 rounded-[9px] border border-transparent px-3 py-2.5 transition-colors hover:border-border hover:bg-surface"
                          >
                            <div className="flex items-start gap-3 min-w-0">
                              <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-[8px] border border-border bg-card">
                                {getCategoryIcon(item.category)}
                              </span>
                              <div className="min-w-0">
                                <p className="text-xs font-semibold text-foreground">
                                  {item.title}
                                </p>
                                <p className="mt-0.5 truncate text-[11px] text-muted-foreground">
                                  {item.subtitle}
                                </p>
                              </div>
                            </div>
                            <span className="inline-flex shrink-0 items-center gap-1 text-[11px] font-medium text-primary">
                              <span>{getCategoryLabel(item.category)}</span>
                              <ExternalLink className="h-3 w-3" />
                            </span>
                          </a>
                        </li>
                      );
                    }

                    return (
                      <li key={item.id}>
                        <div className="rounded-[9px] border border-transparent transition-colors hover:border-border hover:bg-surface">
                          <button
                            type="button"
                            onClick={() => handleSelectItem(item)}
                            className="flex w-full items-start justify-between gap-3 px-3 py-2.5 text-left cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded-[9px]"
                          >
                            <div className="flex items-start gap-3 min-w-0">
                              <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-[8px] border border-border bg-card">
                                {getCategoryIcon(item.category)}
                              </span>
                              <div className="min-w-0">
                                <p className="text-xs font-semibold text-foreground">
                                  {item.title}
                                </p>
                                <p className="mt-0.5 line-clamp-1 text-[11px] text-muted-foreground">
                                  {item.subtitle}
                                </p>
                              </div>
                            </div>
                            <span className="inline-flex shrink-0 items-center gap-1 pt-0.5 text-[11px] font-medium text-primary">
                              <span>{getCategoryLabel(item.category)}</span>
                              <ArrowRight className="h-3 w-3" />
                            </span>
                          </button>

                          {isExpanded && item.detail && (
                            <div className="border-t border-border/70 px-3 pt-2.5 pb-3 text-xs leading-relaxed text-muted-foreground">
                              <p>{item.detail}</p>
                              <div className="mt-2.5 flex flex-wrap items-center gap-3">
                                {item.sectionId && (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setOpen(false);
                                      window.setTimeout(
                                        () => navigateToSection(item.sectionId!),
                                        60,
                                      );
                                    }}
                                    className="text-xs font-semibold text-primary hover:underline cursor-pointer"
                                  >
                                    {isTa ? "FAQ பகுதிக்குச் செல் →" : "Jump to Help & FAQ →"}
                                  </button>
                                )}
                                {onOpenBooking && (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setOpen(false);
                                      onOpenBooking();
                                    }}
                                    className="inline-flex items-center gap-1 text-xs font-semibold text-foreground hover:text-primary cursor-pointer"
                                  >
                                    <Calendar className="h-3 w-3 text-primary" />
                                    <span>{isTa ? "ஆலோசனை முன்பதிவு" : "Book Consultation"}</span>
                                  </button>
                                )}
                              </div>
                            </div>
                          )}
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>

            {/* Footer Quick Bar */}
            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border bg-surface/75 px-4 py-2 text-[11px] text-muted-foreground">
              <span>
                {isTa
                  ? "டாக்டர் ஸ்ரீஇந்துஜா C · பதிவு எண்: 9496 · மாலை 6–8 IST"
                  : "Dr. Sriindhuja C · Reg. No: 9496 · Online Evening Clinic 6:00–8:00 PM IST"}
              </span>
              <span className="tabular-clinical font-mono">ESC to close</span>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
