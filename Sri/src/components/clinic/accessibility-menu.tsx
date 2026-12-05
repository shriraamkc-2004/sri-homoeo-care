import { useEffect, useId, useRef, useState } from "react";
import { Contrast, Minus, Plus, RotateCcw, Type } from "lucide-react";
import type { Locale } from "@/lib/i18n";
import { useTheme, type FontScale } from "@/lib/theme-context";
import { cn } from "@/lib/utils";

interface AccessibilityMenuProps {
  locale: Locale;
  compact?: boolean;
}

const FONT_SCALE_OPTIONS: readonly {
  value: FontScale;
  shortLabel: string;
  pctLabel: string;
  enLabel: string;
  taLabel: string;
}[] = [
  {
    value: "default",
    shortLabel: "A",
    pctLabel: "100%",
    enLabel: "Standard",
    taLabel: "இயல்பு",
  },
  {
    value: "large",
    shortLabel: "A+",
    pctLabel: "112%",
    enLabel: "Large",
    taLabel: "பெரியது",
  },
  {
    value: "xlarge",
    shortLabel: "A++",
    pctLabel: "125%",
    enLabel: "Extra Large",
    taLabel: "மிகப் பெரியது",
  },
];

export function AccessibilityMenu({ locale, compact = false }: AccessibilityMenuProps) {
  const { fontScale, highContrast, setFontScale, toggleHighContrast, resetAccessibility } =
    useTheme();
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const panelId = useId();
  const isTa = locale === "ta";
  const isModified = fontScale !== "default" || highContrast;

  useEffect(() => {
    if (!open) return;
    const handleOutsideClick = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", handleOutsideClick);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleOutsideClick);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [open]);

  const currentScaleIndex = FONT_SCALE_OPTIONS.findIndex((opt) => opt.value === fontScale);
  const currentScaleOption = FONT_SCALE_OPTIONS[currentScaleIndex] ?? FONT_SCALE_OPTIONS[0]!;

  const stepFontScale = (delta: -1 | 1) => {
    const nextIdx = Math.max(0, Math.min(FONT_SCALE_OPTIONS.length - 1, currentScaleIndex + delta));
    const nextOpt = FONT_SCALE_OPTIONS[nextIdx];
    if (nextOpt) setFontScale(nextOpt.value);
  };

  const activeButtonTag =
    fontScale !== "default" && highContrast
      ? `${currentScaleOption.shortLabel}·HC`
      : fontScale !== "default"
        ? currentScaleOption.shortLabel
        : highContrast
          ? "HC"
          : isTa
            ? "அணுகல்"
            : "Aa";

  return (
    <div ref={containerRef} className="relative inline-flex shrink-0">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-expanded={open}
        aria-haspopup="dialog"
        aria-controls={panelId}
        aria-label={
          isTa
            ? `அணுகல்தன்மை அமைப்புகள் — எழுத்து அளவு ${currentScaleOption.pctLabel}, உயர் மாறுபாடு ${highContrast ? "இயக்கப்பட்டது" : "நிறுத்தப்பட்டது"}`
            : `Accessibility controls — font size ${currentScaleOption.pctLabel}, high contrast ${highContrast ? "on" : "off"}`
        }
        title={isTa ? "அணுகல்தன்மை (எழுத்து அளவு / மாறுபாடு)" : "Accessibility (Text Size & Contrast)"}
        className={cn(
          "btn-eagle-outline inline-flex h-9 items-center justify-center gap-1.5 rounded-[10px] border bg-card text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
          compact ? "w-9 px-0" : "px-2.5",
          isModified || open
            ? "border-primary text-primary bg-accent/55"
            : "border-border text-foreground",
        )}
      >
        <Contrast className="h-4 w-4 shrink-0" aria-hidden="true" />
        {!compact && <span className="hidden xl:inline">{activeButtonTag}</span>}
      </button>

      {open && (
        <div
          id={panelId}
          role="dialog"
          aria-label={isTa ? "அணுகல்தன்மை விருப்பங்கள்" : "Accessibility Options"}
          className="animate-clinical-in absolute right-0 top-full z-50 mt-2 w-72 max-w-[calc(100vw-2rem)] rounded-[10px] border border-border bg-popover p-4 text-popover-foreground shadow-xl sm:w-80"
        >
          <div className="flex items-start justify-between gap-2 border-b border-border/80 pb-3">
            <div>
              <h2 className="font-display text-sm font-bold text-foreground">
                {isTa ? "வாசிப்பு மற்றும் அணுகல்தன்மை" : "Readability & Accessibility"}
              </h2>
              <p className="mt-0.5 text-[11px] text-muted-foreground">
                {isTa
                  ? "எழுத்து அளவு மற்றும் உயர் மாறுபாட்டை தனிப்பயனாக்கவும்"
                  : "Adjust text size and contrast for comfortable reading"}
              </p>
            </div>
            {isModified && (
              <button
                type="button"
                onClick={resetAccessibility}
                className="inline-flex items-center gap-1 rounded-[7px] border border-border bg-surface px-2 py-1 text-[11px] font-medium text-foreground transition-colors hover:border-primary/60 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <RotateCcw className="h-3 w-3 text-primary" />
                <span>{isTa ? "மீட்டமை" : "Reset"}</span>
              </button>
            )}
          </div>

          {/* Font Size Control */}
          <div className="mt-3.5 space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="inline-flex items-center gap-1.5 font-semibold text-foreground">
                <Type className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
                <span>{isTa ? "எழுத்து அளவு" : "Global Font Size"}</span>
              </span>
              <div className="inline-flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => stepFontScale(-1)}
                  disabled={currentScaleIndex <= 0}
                  aria-label={isTa ? "எழுத்து அளவைக் குறை" : "Decrease font size"}
                  className="inline-flex h-6 w-6 items-center justify-center rounded-[6px] border border-border bg-surface text-foreground transition-colors hover:border-primary/60 disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <Minus className="h-3 w-3" />
                </button>
                <span className="tabular-clinical min-w-[38px] text-center text-[11px] font-semibold text-primary">
                  {currentScaleOption.pctLabel}
                </span>
                <button
                  type="button"
                  onClick={() => stepFontScale(1)}
                  disabled={currentScaleIndex >= FONT_SCALE_OPTIONS.length - 1}
                  aria-label={isTa ? "எழுத்து அளவை அதிகரி" : "Increase font size"}
                  className="inline-flex h-6 w-6 items-center justify-center rounded-[6px] border border-border bg-surface text-foreground transition-colors hover:border-primary/60 disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <Plus className="h-3 w-3" />
                </button>
              </div>
            </div>

            <div
              role="radiogroup"
              aria-label={isTa ? "எழுத்து அளவு தேர்வு" : "Font size selection"}
              className="grid grid-cols-3 gap-1.5 rounded-[10px] border border-border bg-surface p-1"
            >
              {FONT_SCALE_OPTIONS.map((option) => {
                const active = fontScale === option.value;
                return (
                  <button
                    key={option.value}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    onClick={() => setFontScale(option.value)}
                    className={cn(
                      "flex flex-col items-center justify-center rounded-[7px] px-2 py-2 text-center transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                      active
                        ? "bg-primary text-primary-foreground shadow-xs"
                        : "text-foreground hover:bg-card",
                    )}
                  >
                    <span className="font-display text-xs font-bold leading-none">
                      {option.shortLabel}
                    </span>
                    <span
                      className={cn(
                        "mt-1 text-[10px] font-medium leading-none",
                        active ? "text-primary-foreground/90" : "text-muted-foreground",
                      )}
                    >
                      {isTa ? option.taLabel : option.enLabel}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* High-Contrast Switch */}
          <div className="mt-4 flex items-center justify-between gap-3 rounded-[10px] border border-border bg-surface p-3">
            <div className="min-w-0">
              <p className="text-xs font-semibold text-foreground">
                {isTa ? "உயர் மாறுபாடு பயன்முறை" : "High-Contrast Mode"}
              </p>
              <p className="mt-0.5 text-[11px] leading-snug text-muted-foreground">
                {isTa
                  ? "கூர்மையான எழுத்துக்கள் மற்றும் தெளிவான எல்லைகள்"
                  : "Stronger text contrast & crisp clinical borders"}
              </p>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={highContrast}
              aria-label={isTa ? "உயர் மாறுபாடு பயன்முறையை மாற்று" : "Toggle high-contrast mode"}
              onClick={toggleHighContrast}
              className={cn(
                "relative inline-flex h-6 w-11 shrink-0 items-center rounded-full border transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                highContrast ? "border-primary bg-primary" : "border-border bg-secondary",
              )}
            >
              <span
                className={cn(
                  "inline-block h-4 w-4 rounded-full transition-transform duration-150",
                  highContrast
                    ? "translate-x-5.5 bg-primary-foreground"
                    : "translate-x-1 bg-foreground",
                )}
              />
            </button>
          </div>

          <p
            aria-live="polite"
            className="mt-3 flex items-center justify-between border-t border-border/70 pt-2.5 text-[11px] text-muted-foreground"
          >
            <span>
              {isTa ? "செயலில்:" : "Active:"}{" "}
              <strong className="font-semibold text-foreground">
                {currentScaleOption.pctLabel}
              </strong>
              {" · "}
              <strong className="font-semibold text-foreground">
                {highContrast
                  ? isTa
                    ? "உயர் மாறுபாடு"
                    : "High Contrast"
                  : isTa
                    ? "இயல்பு மாறுபாடு"
                    : "Standard Contrast"}
              </strong>
            </span>
          </p>
        </div>
      )}
    </div>
  );
}
