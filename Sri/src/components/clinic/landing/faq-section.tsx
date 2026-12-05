import { useMemo, useState } from "react";
import { ChevronDown, ExternalLink, MessageCircle, Search, X } from "lucide-react";
import { COPY, type FaqCategory, type Locale } from "@/lib/i18n";
import { buildClinicWhatsAppUrl } from "@/components/clinic/clinical-primitives";
import { cn } from "@/lib/utils";

export interface FaqAccordionItem {
  id: string;
  category: FaqCategory;
  question: string;
  answer: string;
}

interface FaqSectionProps {
  locale: Locale;
  /** Optional dynamic override list; defaults to localized clinic FAQs */
  items?: readonly FaqAccordionItem[];
}

export function FaqSection({ locale, items }: FaqSectionProps) {
  const t = COPY[locale];
  const faqItems = items ?? t.faqs;
  const isTa = locale === "ta";

  const [faqCategory, setFaqCategory] = useState<"all" | FaqCategory>("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [openIds, setOpenIds] = useState<string[]>(() =>
    faqItems[0] ? [faqItems[0].id] : ["faq-g1"],
  );
  const [showAllInCategory, setShowAllInCategory] = useState(false);

  const normalizedQuery = searchQuery.trim().toLowerCase();

  const matchingFaqs = useMemo(() => {
    return faqItems.filter((item) => {
      const matchesCat = faqCategory === "all" || item.category === faqCategory;
      if (!matchesCat) return false;
      if (!normalizedQuery) return true;
      return (
        item.question.toLowerCase().includes(normalizedQuery) ||
        item.answer.toLowerCase().includes(normalizedQuery)
      );
    });
  }, [faqItems, faqCategory, normalizedQuery]);

  const visibleFaqs =
    faqCategory === "all" && !normalizedQuery && !showAllInCategory
      ? matchingFaqs.slice(0, 6)
      : matchingFaqs;

  const toggleItem = (id: string) => {
    setOpenIds((prev) => (prev.includes(id) ? prev.filter((item) => item !== id) : [id]));
  };

  const allVisibleOpen =
    visibleFaqs.length > 0 && visibleFaqs.every((item) => openIds.includes(item.id));

  const toggleExpandAll = () => {
    if (allVisibleOpen) {
      setOpenIds([]);
    } else {
      setOpenIds(visibleFaqs.map((item) => item.id));
    }
  };

  const categoryLabels: Record<FaqCategory, string> = {
    general: t.faqChips.general,
    slots: t.faqChips.slots,
    medicine: t.faqChips.medicine,
  };

  return (
    <section id="faq" className="scroll-mt-20 py-20 sm:py-24">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 items-start gap-10 lg:grid-cols-12 lg:gap-12">
          {/* Left Sticky Column */}
          <div className="space-y-6 lg:sticky lg:top-24 lg:col-span-5">
            <div className="flex items-center gap-2 text-xs font-semibold text-primary">
              <span>{t.faqEyebrow}</span>
              <span aria-hidden="true" className="text-border">
                ·
              </span>
              <span className="tabular-clinical font-normal text-muted-foreground">
                {matchingFaqs.length} {isTa ? "கேள்விகள்" : "answers"}
              </span>
            </div>

            <div>
              <h2 className="font-display text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
                {t.faqTitle}
              </h2>
              <p className="mt-3 text-sm leading-relaxed text-muted-foreground sm:text-base">
                {t.faqSubtitle}
              </p>
            </div>

            {/* Dynamic Question Filter Search */}
            <div className="relative">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
                aria-hidden="true"
              />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                aria-label={isTa ? "கேள்விகளைத் தேடு" : "Filter frequently asked questions"}
                placeholder={
                  isTa
                    ? "கேள்விகளைத் தேடுங்கள் (எ.கா. மருந்து, நேரம்)..."
                    : "Filter questions (e.g. slots, medicine, follow-up)..."
                }
                className="h-10 w-full rounded-[10px] border border-input bg-card pl-9 pr-9 text-xs text-foreground placeholder:text-muted-foreground focus:border-primary focus:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:text-sm"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery("")}
                  aria-label={isTa ? "தேடலை அழி" : "Clear search"}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-md p-1 text-muted-foreground hover:text-foreground cursor-pointer"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>

            {/* Interactive Category Filter Segmented Buttons */}
            <div
              className="flex flex-wrap gap-1.5"
              role="tablist"
              aria-label={isTa ? "கேள்வி வகைகள்" : "FAQ Categories"}
            >
              {(
                [
                  { id: "all", label: isTa ? "அனைத்து கேள்விகள்" : "All Questions" },
                  { id: "general", label: t.faqChips.general },
                  { id: "slots", label: t.faqChips.slots },
                  { id: "medicine", label: t.faqChips.medicine },
                ] as const
              ).map((chip) => {
                const active = faqCategory === chip.id;
                return (
                  <button
                    key={chip.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => {
                      setFaqCategory(chip.id);
                      setShowAllInCategory(false);
                      const nextList =
                        chip.id === "all"
                          ? faqItems
                          : faqItems.filter((f) => f.category === chip.id);
                      setOpenIds(nextList[0] ? [nextList[0].id] : []);
                    }}
                    className={cn(
                      "min-h-[36px] rounded-[8px] border px-3.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                      active
                        ? "border-primary bg-primary text-primary-foreground shadow-xs"
                        : "border-border bg-card text-muted-foreground hover:border-primary/45 hover:text-foreground",
                    )}
                  >
                    {chip.label}
                  </button>
                );
              })}
            </div>

            {/* Direct WhatsApp Assistance Card */}
            <div className="clinical-hairline-card space-y-3 p-5">
              <div className="flex items-center gap-2 text-sm font-bold text-foreground">
                <MessageCircle className="h-4 w-4 text-success" />
                <span>
                  {isTa ? "இன்னும் சந்தேகம் உள்ளதா? தொடர்பு கொள்க" : "Still need help? Contact us."}
                </span>
              </div>
              <p className="text-xs leading-relaxed text-muted-foreground">{t.faqGuidanceBody}</p>
              <a
                href={buildClinicWhatsAppUrl(
                  "Hello Dr. Sriindhuja C, I have a question about online consultations.",
                )}
                target="_blank"
                rel="noopener noreferrer"
                className="btn-mayfly inline-flex items-center gap-1.5 rounded-[10px] bg-primary px-4 py-2 text-xs font-semibold text-primary-foreground"
              >
                <span>{t.faqGuidanceCta}</span>
                <ExternalLink className="h-3.5 w-3.5" />
              </a>
            </div>
          </div>

          {/* Right Accessible Accordion List */}
          <div className="space-y-3 lg:col-span-7">
            <div className="flex items-center justify-between gap-2 pb-1 text-xs text-muted-foreground">
              <span className="tabular-clinical">
                {isTa
                  ? `${visibleFaqs.length} / ${matchingFaqs.length} கேள்விகள் காட்டப்படுகின்றன`
                  : `Showing ${visibleFaqs.length} of ${matchingFaqs.length} questions`}
              </span>
              {visibleFaqs.length > 1 && (
                <button
                  type="button"
                  onClick={toggleExpandAll}
                  className="font-semibold text-primary hover:underline cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded-sm px-1"
                >
                  {allVisibleOpen
                    ? isTa
                      ? "அனைத்தையும் சுருக்கு"
                      : "Collapse all"
                    : isTa
                      ? "அனைத்தையும் விரிவாக்கு"
                      : "Expand all"}
                </button>
              )}
            </div>

            {visibleFaqs.length === 0 ? (
              <div className="clinical-hairline-card p-6 text-center">
                <p className="font-display text-sm font-bold text-foreground">
                  {isTa ? "பொருந்தும் கேள்விகள் இல்லை" : "No matching questions found"}
                </p>
                <p className="mt-1 text-xs text-muted-foreground">
                  {isTa
                    ? "வேறு வார்த்தையை முயற்சிக்கவும் அல்லது WhatsApp மூலம் நேரடியாகக் கேட்கவும்."
                    : "Try a different keyword or reach out to our clinic desk on WhatsApp."}
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery("");
                    setFaqCategory("all");
                  }}
                  className="mt-3 text-xs font-semibold text-primary hover:underline cursor-pointer"
                >
                  {isTa ? "வடிப்பான்களை மீட்டமை" : "Reset filters"}
                </button>
              </div>
            ) : (
              visibleFaqs.map((faq, idx) => {
                const isOpen = openIds.includes(faq.id);
                const triggerId = `faq-trigger-${faq.id}`;
                const panelId = `faq-panel-${faq.id}`;
                return (
                  <article
                    key={faq.id}
                    className={cn(
                      "clinical-hairline-card overflow-hidden transition-colors duration-200",
                      isOpen && "border-primary/50",
                    )}
                  >
                    <h3>
                      <button
                        id={triggerId}
                        type="button"
                        aria-expanded={isOpen}
                        aria-controls={panelId}
                        onClick={() => toggleItem(faq.id)}
                        className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring sm:px-6 sm:py-5"
                      >
                        <div className="min-w-0 space-y-1">
                          <div className="flex items-center gap-2 text-[11px] text-muted-foreground">
                            <span className="tabular-clinical font-mono text-primary">
                              {String(idx + 1).padStart(2, "0")}
                            </span>
                            <span aria-hidden="true">·</span>
                            <span>{categoryLabels[faq.category]}</span>
                          </div>
                          <span className="block font-display text-sm font-semibold leading-snug text-foreground sm:text-base">
                            {faq.question}
                          </span>
                        </div>
                        <span
                          className={cn(
                            "flex h-7 w-7 shrink-0 items-center justify-center rounded-full border transition-transform duration-200",
                            isOpen
                              ? "rotate-180 border-primary bg-primary text-primary-foreground"
                              : "border-border bg-surface text-muted-foreground",
                          )}
                        >
                          <ChevronDown className="h-4 w-4" />
                        </span>
                      </button>
                    </h3>

                    <div
                      id={panelId}
                      role="region"
                      aria-labelledby={triggerId}
                      className={cn(
                        "grid transition-all duration-200 ease-out",
                        isOpen ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0",
                      )}
                    >
                      <div className="overflow-hidden">
                        <div className="border-t border-border/60 px-5 pt-3.5 pb-5 text-xs leading-relaxed text-muted-foreground sm:px-6 sm:text-sm">
                          <p>{faq.answer}</p>
                        </div>
                      </div>
                    </div>
                  </article>
                );
              })
            )}

            {faqCategory === "all" && !normalizedQuery && matchingFaqs.length > 6 && (
              <div className="pt-2 text-center sm:text-left">
                <button
                  type="button"
                  onClick={() => setShowAllInCategory((prev) => !prev)}
                  className="btn-eagle-outline inline-flex h-9 items-center gap-2 rounded-[10px] border border-border bg-card px-4 text-xs font-semibold text-foreground transition-colors hover:border-primary/50 hover:text-primary cursor-pointer"
                >
                  <span>
                    {showAllInCategory
                      ? isTa
                        ? "குறைவான கேள்விகளைக் காட்டு"
                        : "Show fewer questions"
                      : isTa
                        ? `அனைத்து ${matchingFaqs.length} கேள்விகளையும் காண்க`
                        : `Show all ${matchingFaqs.length} questions`}
                  </span>
                  <ChevronDown
                    className={cn(
                      "h-3.5 w-3.5 text-primary transition-transform",
                      showAllInCategory && "rotate-180",
                    )}
                  />
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
