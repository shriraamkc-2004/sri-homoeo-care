import { Heart, Star } from "lucide-react";
import { COPY, type Locale, type TestimonialItem } from "@/lib/i18n";

interface TestimonialsMarqueeProps {
  locale: Locale;
}

function TestimonialCard({ item }: { item: TestimonialItem }) {
  return (
    <figure className="clinical-hairline-card p-5 shadow-xs sm:p-6">
      <div className="flex items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[10px] border border-primary/35 bg-accent font-mono text-xs font-bold text-primary">
            {item.initials}
          </span>
          <div className="min-w-0">
            <h4 className="truncate text-sm font-semibold text-foreground">{item.name}</h4>
            <p className="truncate font-mono text-xs text-primary">{item.handle}</p>
          </div>
        </div>

        {/* 5-Star Patient Rating */}
        <div
          className="flex shrink-0 items-center gap-0.5 text-primary"
          aria-label="5 out of 5 stars"
        >
          {Array.from({ length: 5 }).map((_, starIdx) => (
            <Star
              key={starIdx}
              className="h-3.5 w-3.5 fill-current stroke-current"
              aria-hidden="true"
            />
          ))}
        </div>
      </div>

      <blockquote className="mt-3.5 text-sm leading-relaxed text-muted-foreground">
        “{item.quote}”
      </blockquote>

      <figcaption className="mt-3.5 flex items-center justify-between text-[11px] text-muted-foreground">
        <span className="font-mono text-primary/90">{item.badgeLabel}</span>
        <span className="tabular-clinical font-mono">5.0</span>
      </figcaption>
    </figure>
  );
}

export function TestimonialsMarquee({ locale }: TestimonialsMarqueeProps) {
  const t = COPY[locale];

  // Split 9 patient stories into 3 smooth vertical marquee columns
  const col1 = t.testimonials.slice(0, 3);
  const col2 = t.testimonials.slice(3, 6);
  const col3 = t.testimonials.slice(6, 9);

  return (
    <section
      id="testimonials"
      className="relative isolate z-10 w-full scroll-mt-20 overflow-hidden py-20 sm:py-28"
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        {/* Section Header */}
        <div className="mx-auto mb-12 max-w-3xl text-center sm:mb-16">
          <div className="mb-4 inline-flex items-center gap-1.5 rounded-full border border-border bg-card px-3.5 py-1 font-mono text-[11px] font-semibold uppercase tracking-[0.14em] text-primary">
            <Heart className="h-3.5 w-3.5 text-crimson" />
            <span>{t.testimonialsEyebrow}</span>
          </div>
          <h2 className="mb-4 font-display text-3xl font-bold tracking-tight text-foreground sm:text-4xl lg:text-5xl">
            {locale === "ta" ? "எங்கள் நோயாளிகளின் கருத்துக்கள்" : "Words from our patients"}
          </h2>
          <p className="mx-auto max-w-2xl text-sm leading-relaxed text-muted-foreground sm:text-base">
            {t.testimonialsSubtitle}
          </p>

          {/* Aggregate Patient Rating Summary */}
          <div className="mt-5 inline-flex items-center gap-2.5 rounded-full border border-border bg-card/85 px-4 py-1.5 text-xs">
            <div className="flex items-center gap-0.5 text-primary" aria-hidden="true">
              {Array.from({ length: 5 }).map((_, i) => (
                <Star key={i} className="h-3.5 w-3.5 fill-current stroke-current" />
              ))}
            </div>
            <span className="tabular-clinical font-mono font-semibold text-foreground">
              5.0 / 5
            </span>
            <span className="text-muted-foreground">
              {locale === "ta" ? "சரிபார்க்கப்பட்ட ஆலோசனைகள்" : "Verified Online Consultations"}
            </span>
          </div>
        </div>

        {/* 3-Column Infinite Vertical Scrolling Marquee with Seamless Background Fade */}
        <div className="relative h-[560px] overflow-hidden sm:h-[600px]">
          <div className="pointer-events-none absolute inset-x-0 top-0 z-10 h-28 bg-gradient-to-b from-background via-background/85 to-transparent" />
          <div className="pointer-events-none absolute inset-x-0 bottom-0 z-10 h-28 bg-gradient-to-t from-background via-background/85 to-transparent" />

          <div className="grid h-full grid-cols-1 items-start gap-4 md:grid-cols-2 lg:grid-cols-3 lg:gap-6">
            {/* Column 1: Scrolling Up */}
            <div className="animate-marquee-vertical-1 flex flex-col gap-4">
              {[...col1, ...col1].map((item, idx) => (
                <TestimonialCard key={`col1-${idx}`} item={item} />
              ))}
            </div>

            {/* Column 2: Scrolling Down (Reverse) */}
            <div className="animate-marquee-vertical-2 hidden flex-col gap-4 md:flex">
              {[...col2, ...col2].map((item, idx) => (
                <TestimonialCard key={`col2-${idx}`} item={item} />
              ))}
            </div>

            {/* Column 3: Scrolling Up */}
            <div className="animate-marquee-vertical-3 hidden flex-col gap-4 lg:flex">
              {[...col3, ...col3].map((item, idx) => (
                <TestimonialCard key={`col3-${idx}`} item={item} />
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
