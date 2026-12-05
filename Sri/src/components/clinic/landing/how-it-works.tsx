import { useEffect, useState } from "react";
import {
  ArrowRight,
  Brain,
  Calendar,
  Check,
  Clock,
  Cpu,
  FileText,
  FlaskConical,
  Folder,
  HeartPulse,
  Loader2,
  Package,
  Pill,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Video,
} from "lucide-react";
import { COPY, type Locale } from "@/lib/i18n";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

interface HowItWorksProps {
  locale: Locale;
  onOpenBooking: () => void;
}

export function HowItWorks({ locale, onOpenBooking }: HowItWorksProps) {
  const t = COPY[locale];

  // Card 1: Automated 4-stage intake pipeline loop
  const [cycleStep, setCycleStep] = useState(0);
  useEffect(() => {
    const timer = window.setInterval(() => {
      setCycleStep((prev) => (prev + 1) % 4);
    }, 850);
    return () => window.clearInterval(timer);
  }, []);

  // Card 3: Synchronized Structured Output flow highlight (hover/click selectable)
  const [activeOutputIdx, setActiveOutputIdx] = useState(0);
  const [outputHoverIdx, setOutputHoverIdx] = useState<number | null>(null);
  useEffect(() => {
    if (outputHoverIdx !== null) return;
    const timer = window.setInterval(() => {
      setActiveOutputIdx((prev) => (prev + 1) % 5);
    }, 1500);
    return () => window.clearInterval(timer);
  }, [outputHoverIdx]);
  const highlightedOutputIdx = outputHoverIdx ?? activeOutputIdx;

  // Card 2: Expandable Event Log Stream with animated gliding cursor
  const [isLogsExpanded, setIsLogsExpanded] = useState(true);
  const [isPaused, setIsPaused] = useState(false);
  const [cursorPos, setCursorPos] = useState({ top: 148, left: 248 });
  const [isCursorClicking, setIsCursorClicking] = useState(false);
  const [isClearPressed, setIsClearPressed] = useState(false);
  const [isPillPressed, setIsPillPressed] = useState(false);

  useEffect(() => {
    if (isPaused) return;
    let mounted = true;
    const timeouts: number[] = [];

    const runCycle = () => {
      timeouts.push(
        window.setTimeout(() => {
          if (!mounted || isPaused) return;
          setCursorPos({ top: 148, left: 248 });
        }, 1200),
      );
      timeouts.push(
        window.setTimeout(() => {
          if (!mounted || isPaused) return;
          setIsCursorClicking(true);
          setIsClearPressed(true);
        }, 2300),
      );
      timeouts.push(
        window.setTimeout(() => {
          if (!mounted || isPaused) return;
          setIsCursorClicking(false);
          setIsClearPressed(false);
          setIsLogsExpanded(false);
        }, 2550),
      );
      timeouts.push(
        window.setTimeout(() => {
          if (!mounted || isPaused) return;
          setCursorPos({ top: 76, left: 162 });
        }, 3400),
      );
      timeouts.push(
        window.setTimeout(() => {
          if (!mounted || isPaused) return;
          setIsCursorClicking(true);
          setIsPillPressed(true);
        }, 4400),
      );
      timeouts.push(
        window.setTimeout(() => {
          if (!mounted || isPaused) return;
          setIsCursorClicking(false);
          setIsPillPressed(false);
          setIsLogsExpanded(true);
        }, 4650),
      );
      timeouts.push(
        window.setTimeout(() => {
          if (!mounted || isPaused) return;
          setCursorPos({ top: 20, left: 280 });
        }, 5200),
      );
    };

    runCycle();
    const interval = window.setInterval(() => {
      if (!isPaused) runCycle();
    }, 6200);

    return () => {
      mounted = false;
      window.clearInterval(interval);
      timeouts.forEach((id) => window.clearTimeout(id));
    };
  }, [isPaused]);

  const handleManualToggle = (expand: boolean) => {
    setIsLogsExpanded(expand);
    setIsPaused(true);
    window.setTimeout(() => setIsPaused(false), 6000);
  };

  const events = [
    {
      id: 1,
      title: locale === "ta" ? "நேரலை டோக்கன் உறுதி" : "Consultation Slot Confirmed",
      sub:
        locale === "ta"
          ? "டோக்கன் SHC-004 · மாலை 6:00–8:00 IST"
          : "Token SHC-004 · Daily 6:00–8:00 PM IST",
      time: "Just now",
      icon: Calendar,
    },
    {
      id: 2,
      title: locale === "ta" ? "காணொளி அறை தயார்" : "Virtual Room Ready",
      sub: locale === "ta" ? "பாதுகாப்பான 1-on-1 இணைப்பு" : "Private encrypted WhatsApp channel",
      time: "8s ago",
      icon: Video,
    },
    {
      id: 3,
      title: locale === "ta" ? "முன்விவரங்கள் ஆய்வு முடிந்தது" : "Pre-Case Notes Evaluated",
      sub: locale === "ta" ? "டாக்டர் ஸ்ரீஇந்துஜா சி மதிப்பாய்வு" : "Dr. Sriindhuja C reviewed history",
      time: "15s ago",
      icon: ShieldCheck,
    },
  ] as const;

  const cardLayouts = [
    { top: 6, scale: "scale-100", zIndex: 15, delay: "delay-100" },
    { top: 50, scale: "scale-[0.97]", zIndex: 10, delay: "delay-150" },
    { top: 94, scale: "scale-[0.94]", zIndex: 5, delay: "delay-200" },
  ] as const;

  return (
    <section
      id="how-it-works"
      className="relative isolate z-10 scroll-mt-20 overflow-hidden py-20 sm:py-24"
    >
      <div className="relative mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        {/* Section Header */}
        <div className="mx-auto mb-14 max-w-3xl text-center sm:mb-16">
          <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-border bg-surface px-3.5 py-1 font-mono text-[11px] font-semibold uppercase tracking-[0.14em] text-primary">
            <span>{t.howEyebrow}</span>
          </div>
          <h2 className="mb-3 font-display text-3xl font-bold tracking-tight text-foreground sm:text-4xl lg:text-5xl">
            {t.howTitle}
          </h2>
          <p className="mx-auto max-w-xl text-sm leading-relaxed text-muted-foreground sm:text-base">
            {t.howSubtitle}
          </p>
        </div>

        {/* 2x2 Divided Grid Container — ForgeUI feature01 + export-flow + model-mesh */}
        <div className="mx-auto max-w-5xl divide-y divide-border overflow-hidden rounded-[12px] border border-border bg-card shadow-lg">
          {/* ROW 1 */}
          <div className="grid grid-cols-1 divide-y divide-border md:grid-cols-2 md:divide-x md:divide-y-0">
            {/* ================= CARD 1: AUTOMATED 3-STAGE DATA PIPELINE ================= */}
            <div className="flex min-h-[360px] flex-col justify-between bg-surface/40 p-6 sm:p-8">
              <div className="relative flex h-52 w-full flex-col justify-center overflow-hidden">
                <div className="mx-auto flex w-full max-w-[360px] items-center justify-between gap-1.5">
                  {/* Left Input Node */}
                  <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-[12px] border-2 border-primary bg-card shadow-sm">
                    <Folder className="h-6 w-6 text-primary" />
                  </div>

                  {/* 4 Animated Gold Pipeline Beams */}
                  <div className="flex items-center gap-1">
                    <div className="animate-pipeline-beam-1 h-4 w-1.5 rounded-xs bg-primary" />
                    <div className="animate-pipeline-beam-2 h-4 w-1.5 rounded-xs bg-primary" />
                    <div className="animate-pipeline-beam-3 h-4 w-1.5 rounded-xs bg-primary" />
                    <div className="animate-pipeline-beam-4 h-4 w-1.5 rounded-xs bg-primary" />
                  </div>

                  {/* Center Checklist Pipeline Card */}
                  <div className="flex w-40 shrink-0 flex-col divide-y divide-border overflow-hidden rounded-[10px] border border-border bg-card shadow-md sm:w-44">
                    <div className="flex items-center justify-between bg-surface px-3 py-2 text-[11px]">
                      <span className="flex min-w-0 items-center gap-1.5 font-medium text-foreground">
                        <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin text-primary" />
                        <span className="truncate">
                          {locale === "ta" ? "ஆய்வு நடக்கிறது" : "Data Pipeline"}
                        </span>
                      </span>
                      <span className="tabular-clinical rounded-[5px] border border-primary/35 bg-accent px-1.5 py-0.5 font-mono text-[9px] font-semibold text-primary">
                        {cycleStep >= 3 ? "3/3" : `${cycleStep + 1}/3`}
                      </span>
                    </div>

                    {[
                      {
                        label: locale === "ta" ? "அறிகுறிகள்" : "Filter Symptoms",
                        doneAt: 1,
                        activeAt: 0,
                      },
                      {
                        label: locale === "ta" ? "மனநிலை ஆய்வு" : "Transform Mind",
                        doneAt: 2,
                        activeAt: 1,
                      },
                      {
                        label: locale === "ta" ? "காரணி தீர்வு" : "Refine Potency",
                        doneAt: 3,
                        activeAt: 2,
                      },
                    ].map((row) => {
                      const done = cycleStep >= row.doneAt;
                      const active = cycleStep === row.activeAt;
                      return (
                        <div
                          key={row.label}
                          className="flex items-center justify-between px-3 py-2 text-[11px] font-medium text-foreground"
                        >
                          <span className="truncate text-muted-foreground">{row.label}</span>
                          <span className="relative flex h-5 w-5 items-center justify-center">
                            <svg width="20" height="20" className="-rotate-90" aria-hidden="true">
                              <circle
                                cx="10"
                                cy="10"
                                r="5"
                                stroke="currentColor"
                                strokeWidth="1.8"
                                fill="transparent"
                                strokeDasharray="32"
                                strokeDashoffset={done ? 0 : active ? 14 : 32}
                                className="text-primary transition-all duration-500 ease-out"
                              />
                              <circle
                                cx="10"
                                cy="10"
                                r="5"
                                fill="currentColor"
                                className={cn(
                                  "text-primary transition-opacity duration-300",
                                  done ? "opacity-100" : "opacity-0",
                                )}
                              />
                            </svg>
                            <Check
                              className={cn(
                                "absolute h-2.5 w-2.5 stroke-[3.5] text-primary-foreground transition-opacity duration-300",
                                done ? "opacity-100" : "opacity-0",
                              )}
                            />
                          </span>
                        </div>
                      );
                    })}
                  </div>

                  {/* Animated Dashed Connector */}
                  <div className="flex w-5 items-center justify-center">
                    <svg
                      width="20"
                      height="2"
                      className="overflow-visible text-primary"
                      aria-hidden="true"
                    >
                      <line
                        x1="0"
                        y1="1"
                        x2="20"
                        y2="1"
                        stroke="currentColor"
                        strokeWidth="1.5"
                        strokeDasharray="3 3"
                        className="animate-dash-flow"
                      />
                    </svg>
                  </div>

                  {/* Right Synthesis Node */}
                  <div
                    className={cn(
                      "flex h-14 w-14 shrink-0 items-center justify-center rounded-[12px] border bg-card transition-all duration-500",
                      cycleStep >= 3
                        ? "scale-105 border-primary shadow-md"
                        : "scale-100 border-border",
                    )}
                  >
                    <Brain className="h-6 w-6 text-primary" />
                  </div>
                </div>
              </div>

              <div className="border-t border-border pt-4">
                <div className="mb-1.5 flex items-center justify-between">
                  <h3 className="font-display text-base font-bold text-foreground">
                    {t.steps[0]!.title}
                  </h3>
                  <span className="font-mono text-xs text-muted-foreground">01</span>
                </div>
                <p className="text-xs leading-relaxed text-muted-foreground">{t.steps[0]!.body}</p>
                <p className="mt-3 inline-flex items-center gap-1.5 font-mono text-[11px] text-primary">
                  <Clock className="h-3 w-3" />
                  <span>{t.steps[0]!.meta}</span>
                </p>
              </div>
            </div>

            {/* ================= CARD 2: AUTOMATED CASCADING EVENT STACK + GLIDING CURSOR ================= */}
            <div
              className="flex min-h-[360px] flex-col justify-between bg-surface/40 p-6 sm:p-8"
              onMouseEnter={() => setIsPaused(true)}
              onMouseLeave={() => setIsPaused(false)}
            >
              <div className="relative flex h-52 w-full flex-col items-center justify-center overflow-hidden">
                <div className="relative h-48 w-full max-w-[330px]">
                  {events.map((ev, idx) => {
                    const IconComp = ev.icon;
                    const layout = cardLayouts[idx]!;
                    return (
                      <div
                        key={ev.id}
                        style={{ top: `${layout.top}px`, zIndex: layout.zIndex }}
                        className={cn(
                          "absolute inset-x-0 mx-auto flex origin-top items-center justify-between rounded-[10px] border border-border bg-card px-3 py-2 shadow-sm transition-all duration-300 ease-out",
                          layout.scale,
                          isLogsExpanded
                            ? `translate-y-0 opacity-100 ${layout.delay}`
                            : "pointer-events-none -translate-y-4 scale-90 opacity-0",
                        )}
                      >
                        <div className="flex min-w-0 items-center gap-2.5">
                          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[8px] border border-border bg-surface text-primary">
                            <IconComp className="h-4 w-4" />
                          </div>
                          <div className="min-w-0">
                            <p className="truncate text-xs font-semibold text-foreground">
                              {ev.title}
                            </p>
                            <p className="truncate text-[10px] text-muted-foreground">{ev.sub}</p>
                          </div>
                        </div>
                        <span className="ml-2 shrink-0 font-mono text-[10px] text-muted-foreground">
                          {ev.time}
                        </span>
                      </div>
                    );
                  })}

                  {/* Expanded Bottom Control Bar */}
                  <div
                    className={cn(
                      "absolute inset-x-0 bottom-1 z-20 mx-auto flex h-9 w-full items-center justify-between rounded-[10px] border border-border bg-card px-3 shadow-xs transition-all duration-300",
                      isLogsExpanded
                        ? "translate-y-0 scale-100 opacity-100"
                        : "pointer-events-none translate-y-2 scale-95 opacity-0",
                    )}
                  >
                    <span className="inline-flex items-center gap-2 text-xs font-medium text-foreground">
                      <span className="h-2 w-2 rounded-full bg-success" />
                      <span>{locale === "ta" ? "3 நேரலை நிகழ்வுகள்" : "3 active events"}</span>
                    </span>
                    <button
                      type="button"
                      onClick={() => handleManualToggle(false)}
                      className={cn(
                        "rounded-[6px] border border-border px-2.5 py-1 text-xs font-medium transition-all",
                        isClearPressed
                          ? "scale-95 bg-primary text-primary-foreground"
                          : "bg-surface text-foreground hover:border-primary/50",
                      )}
                    >
                      {locale === "ta" ? "அகற்று" : "Clear logs"}
                    </button>
                  </div>

                  {/* Collapsed Centered Pill */}
                  <button
                    type="button"
                    onClick={() => handleManualToggle(true)}
                    className={cn(
                      "absolute inset-x-0 top-[74px] z-20 mx-auto flex h-9 w-44 items-center justify-center gap-2 rounded-full border border-primary/40 bg-card px-4 text-xs font-medium text-foreground shadow-md transition-all duration-300 hover:border-primary",
                      !isLogsExpanded
                        ? `scale-100 opacity-100 delay-150 ${isPillPressed ? "scale-95 bg-accent" : ""}`
                        : "pointer-events-none scale-90 opacity-0",
                    )}
                  >
                    <span className="h-2 w-2 rounded-full bg-success" />
                    <span>{locale === "ta" ? "3 நேரலை நிகழ்வுகள்" : "3 active events"}</span>
                  </button>

                  {/* Animated Gliding Pointer Cursor */}
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute z-30 transition-all duration-700 ease-in-out"
                    style={{
                      top: `${cursorPos.top}px`,
                      left: `${cursorPos.left}px`,
                      transform: isCursorClicking ? "scale(0.82)" : "scale(1)",
                      opacity: isPaused ? 0 : 1,
                    }}
                  >
                    <svg
                      width="20"
                      height="20"
                      viewBox="0 0 24 24"
                      fill="none"
                      className="drop-shadow-md"
                    >
                      <path
                        d="M5 3L19 14.5L12.5 15.5L16 22L13 23.5L9.5 17L5 20.5V3Z"
                        fill="var(--foreground)"
                        stroke="var(--card)"
                        strokeWidth="1.5"
                        strokeLinejoin="round"
                      />
                    </svg>
                  </div>
                </div>
              </div>

              <div className="border-t border-border pt-4">
                <div className="mb-1.5 flex items-center justify-between">
                  <h3 className="font-display text-base font-bold text-foreground">
                    {t.steps[1]!.title}
                  </h3>
                  <span className="font-mono text-xs text-muted-foreground">02</span>
                </div>
                <p className="text-xs leading-relaxed text-muted-foreground">{t.steps[1]!.body}</p>
                <p className="mt-3 inline-flex items-center gap-1.5 font-mono text-[11px] text-primary">
                  <span className="h-1.5 w-1.5 rounded-full bg-primary" />
                  <span>{t.steps[1]!.meta}</span>
                </p>
              </div>
            </div>
          </div>

          {/* ROW 2 */}
          <div className="grid grid-cols-1 divide-y divide-border md:grid-cols-2 md:divide-x md:divide-y-0">
            {/* ================= CARD 3: STRUCTURED OUTPUT FLOW (@forgeui/export-flow) ================= */}
            <div className="flex min-h-[360px] flex-col justify-between bg-surface/40 p-6 sm:p-8">
              <div className="relative flex h-52 w-full flex-col items-center justify-center overflow-hidden">
                <div className="relative mx-auto flex h-[196px] w-full max-w-[350px] flex-col justify-between">
                  {/* Unified Geometrically Aligned SVG: viewBox 350x132 matches 5-col centers at 35, 105, 175, 245, 315 */}
                  <div className="pointer-events-none relative h-[132px] w-full">
                    <svg
                      className="h-full w-full overflow-visible"
                      viewBox="0 0 350 132"
                      preserveAspectRatio="none"
                      fill="none"
                      aria-hidden="true"
                    >
                      <defs>
                        <linearGradient
                          id="shc-beam-gold-v"
                          gradientUnits="userSpaceOnUse"
                          x1="0"
                          y1="0"
                          x2="0"
                          y2="132"
                        >
                          <stop offset="0%" stopColor="var(--primary)" stopOpacity="0.55" />
                          <stop offset="50%" stopColor="var(--primary)" stopOpacity="1" />
                          <stop offset="100%" stopColor="var(--gold)" stopOpacity="1" />
                        </linearGradient>
                      </defs>

                      {/* Base Hairline Tracks: 3 Top Inflow Lines + 5 Symmetrical Lower Branches */}
                      <g
                        stroke="currentColor"
                        strokeWidth="1.25"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        className="text-border"
                      >
                        <path d="M 167 0 V 44" vectorEffect="non-scaling-stroke" />
                        <path d="M 175 0 V 44" vectorEffect="non-scaling-stroke" />
                        <path d="M 183 0 V 44" vectorEffect="non-scaling-stroke" />

                        <path
                          d="M 175 72 V 90 Q 175 98 167 98 H 43 Q 35 98 35 106 V 132"
                          vectorEffect="non-scaling-stroke"
                        />
                        <path
                          d="M 175 72 V 90 Q 175 98 167 98 H 113 Q 105 98 105 106 V 132"
                          vectorEffect="non-scaling-stroke"
                        />
                        <path d="M 175 72 V 132" vectorEffect="non-scaling-stroke" />
                        <path
                          d="M 175 72 V 90 Q 175 98 183 98 H 237 Q 245 98 245 106 V 132"
                          vectorEffect="non-scaling-stroke"
                        />
                        <path
                          d="M 175 72 V 90 Q 175 98 183 98 H 307 Q 315 98 315 106 V 132"
                          vectorEffect="non-scaling-stroke"
                        />
                      </g>

                      {/* Active Branch Highlight Track */}
                      {(() => {
                        const branchPaths = [
                          "M 175 72 V 90 Q 175 98 167 98 H 43 Q 35 98 35 106 V 132",
                          "M 175 72 V 90 Q 175 98 167 98 H 113 Q 105 98 105 106 V 132",
                          "M 175 72 V 132",
                          "M 175 72 V 90 Q 175 98 183 98 H 237 Q 245 98 245 106 V 132",
                          "M 175 72 V 90 Q 175 98 183 98 H 307 Q 315 98 315 106 V 132",
                        ] as const;
                        return (
                          <path
                            d={branchPaths[highlightedOutputIdx]!}
                            stroke="var(--primary)"
                            strokeOpacity="0.4"
                            strokeWidth="1.75"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            vectorEffect="non-scaling-stroke"
                          />
                        );
                      })()}

                      {/* Animated Forward Gold Flow Pulses (exact pathLength=100, dashoffset 24 -> -102) */}
                      <g
                        stroke="url(#shc-beam-gold-v)"
                        strokeWidth="2.4"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      >
                        <path
                          d="M 167 0 V 44"
                          pathLength={100}
                          vectorEffect="non-scaling-stroke"
                          className="shc-flow-beam shc-flow-top-1"
                        />
                        <path
                          d="M 175 0 V 44"
                          pathLength={100}
                          vectorEffect="non-scaling-stroke"
                          className="shc-flow-beam shc-flow-top-2"
                        />
                        <path
                          d="M 183 0 V 44"
                          pathLength={100}
                          vectorEffect="non-scaling-stroke"
                          className="shc-flow-beam shc-flow-top-3"
                        />

                        <path
                          d="M 175 72 V 90 Q 175 98 167 98 H 43 Q 35 98 35 106 V 132"
                          pathLength={100}
                          vectorEffect="non-scaling-stroke"
                          className="shc-flow-beam shc-flow-branch-1"
                        />
                        <path
                          d="M 175 72 V 90 Q 175 98 167 98 H 113 Q 105 98 105 106 V 132"
                          pathLength={100}
                          vectorEffect="non-scaling-stroke"
                          className="shc-flow-beam shc-flow-branch-2"
                        />
                        <path
                          d="M 175 72 V 132"
                          pathLength={100}
                          vectorEffect="non-scaling-stroke"
                          className="shc-flow-beam shc-flow-branch-3"
                        />
                        <path
                          d="M 175 72 V 90 Q 175 98 183 98 H 237 Q 245 98 245 106 V 132"
                          pathLength={100}
                          vectorEffect="non-scaling-stroke"
                          className="shc-flow-beam shc-flow-branch-4"
                        />
                        <path
                          d="M 175 72 V 90 Q 175 98 183 98 H 307 Q 315 98 315 106 V 132"
                          pathLength={100}
                          vectorEffect="non-scaling-stroke"
                          className="shc-flow-beam shc-flow-branch-5"
                        />
                      </g>
                    </svg>

                    {/* Center Floating Structured Output Pill locked cleanly over y=44..72 */}
                    <div className="pointer-events-none absolute top-[40px] left-1/2 z-10 inline-flex -translate-x-1/2 items-center gap-2 rounded-full border border-primary/70 bg-card px-3.5 py-1.5 text-xs font-semibold text-foreground shadow-md whitespace-nowrap">
                      <FileText className="h-3.5 w-3.5 text-primary" />
                      <span>{locale === "ta" ? "டிஜிட்டல் மருந்துச் சீட்டு" : "Structured Output"}</span>
                    </div>
                  </div>

                  {/* 5 Bottom Clinical Output Nodes — Exact 5-Column Alignment + Active Label */}
                  <div className="grid w-full grid-cols-5 items-start justify-items-center gap-1">
                    {(
                      [
                        {
                          label: locale === "ta" ? "வழக்கு சுருக்கம்" : "Case Summary",
                          short: locale === "ta" ? "சுருக்கம்" : "Summary",
                          icon: FileText,
                        },
                        {
                          label: locale === "ta" ? "வீரியம் தேர்வு" : "Potency Map",
                          short: locale === "ta" ? "வீரியம்" : "Potency",
                          icon: FlaskConical,
                        },
                        {
                          label: locale === "ta" ? "மருந்து அளவு" : "Dosage Sheet",
                          short: locale === "ta" ? "அளவு" : "Dosage",
                          icon: Pill,
                        },
                        {
                          label: locale === "ta" ? "உணவு முறை" : "Diet Guide",
                          short: locale === "ta" ? "உணவு" : "Diet",
                          icon: Sparkles,
                        },
                        {
                          label: locale === "ta" ? "தொடர் ஆலோசனை" : "Follow-up",
                          short: locale === "ta" ? "தொடர்ச்சி" : "Follow-up",
                          icon: Calendar,
                        },
                      ] as const
                    ).map(({ label, short, icon: DocIcon }, idx) => {
                      const isActive = highlightedOutputIdx === idx;
                      return (
                        <button
                          key={label}
                          type="button"
                          title={label}
                          aria-label={label}
                          onMouseEnter={() => setOutputHoverIdx(idx)}
                          onMouseLeave={() => setOutputHoverIdx(null)}
                          onClick={() => setActiveOutputIdx(idx)}
                          className="group flex flex-col items-center gap-1 focus-visible:outline-none"
                        >
                          <span
                            className={cn(
                              "flex h-10 w-10 items-center justify-center rounded-[10px] border transition-all duration-300",
                              isActive
                                ? "-translate-y-0.5 border-primary bg-accent text-primary shadow-sm"
                                : "border-border bg-card text-muted-foreground group-hover:border-primary/60 group-hover:text-primary",
                            )}
                          >
                            <DocIcon className="h-4 w-4" />
                          </span>
                          <span
                            className={cn(
                              "font-mono text-[9px] font-medium transition-colors duration-200 whitespace-nowrap",
                              isActive ? "text-primary" : "text-muted-foreground/80",
                            )}
                          >
                            {short}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              <div className="border-t border-border pt-4">
                <div className="mb-1.5 flex items-center justify-between">
                  <h3 className="font-display text-base font-bold text-foreground">
                    {t.steps[2]!.title}
                  </h3>
                  <span className="font-mono text-xs text-muted-foreground">03</span>
                </div>
                <p className="text-xs leading-relaxed text-muted-foreground">{t.steps[2]!.body}</p>
                <p className="mt-3 inline-flex items-center gap-1.5 font-mono text-[11px] text-primary">
                  <Video className="h-3 w-3" />
                  <span>{t.steps[2]!.meta}</span>
                </p>
              </div>
            </div>

            {/* ================= CARD 4: MODEL MESH ORBITAL HUB (@forgeui/model-mesh) ================= */}
            <div className="flex min-h-[360px] flex-col justify-between bg-surface/40 p-6 sm:p-8">
              <div className="relative flex h-52 w-full items-center justify-center overflow-hidden">
                <div className="relative mx-auto h-[210px] w-full max-w-[330px] overflow-hidden select-none">
                  {/* 3 Concentric Pulsing Rings */}
                  {[
                    { size: 196, offset: 98, anim: "animate-mm-ring-1", opacity: 0.45 },
                    { size: 146, offset: 73, anim: "animate-mm-ring-2", opacity: 0.6 },
                    { size: 96, offset: 48, anim: "animate-mm-ring-3", opacity: 0.8 },
                  ].map((ring) => (
                    <div
                      key={ring.size}
                      className={cn(
                        "pointer-events-none absolute inset-x-0 top-1/2 mx-auto rounded-full border border-border bg-card/40",
                        ring.anim,
                      )}
                      style={{
                        height: `${ring.size}px`,
                        width: `${ring.size}px`,
                        marginTop: `-${ring.offset}px`,
                        opacity: ring.opacity,
                      }}
                    />
                  ))}

                  {/* Left SVG Curved Particle Beams */}
                  <div className="pointer-events-none absolute top-0 left-6 h-full w-[120px]">
                    <svg className="h-full w-full text-border" viewBox="0 0 70 90" fill="none">
                      <g stroke="currentColor" strokeWidth="0.5">
                        <path d="M 30 3.4 h 13 q 4 0 8 4 l 24 28" />
                        <path d="M 5 44.8 h 60" />
                        <path d="M 30 86.2 h 13 q 4 0 8 -4 l 24 -28" />
                      </g>
                      <g mask="url(#shc-mm-1)">
                        <circle
                          className="meshline mm-line-1"
                          cx="0"
                          cy="0"
                          r="12"
                          fill="url(#shc-mm-gold)"
                        />
                      </g>
                      <g mask="url(#shc-mm-2)">
                        <circle
                          className="meshline mm-line-2"
                          cx="0"
                          cy="0"
                          r="12"
                          fill="url(#shc-mm-gold)"
                        />
                      </g>
                      <g mask="url(#shc-mm-3)">
                        <circle
                          className="meshline mm-line-3"
                          cx="0"
                          cy="0"
                          r="12"
                          fill="url(#shc-mm-gold)"
                        />
                      </g>
                      <defs>
                        <mask id="shc-mm-1">
                          <path
                            d="M 30 3.4 h 13 q 4 0 8 4 l 24 28"
                            strokeWidth="0.8"
                            stroke="white"
                          />
                        </mask>
                        <mask id="shc-mm-2">
                          <path d="M 5 44.8 h 60" strokeWidth="0.8" stroke="white" />
                        </mask>
                        <mask id="shc-mm-3">
                          <path
                            d="M 30 86.2 h 13 q 4 0 8 -4 l 24 -28"
                            strokeWidth="0.8"
                            stroke="white"
                          />
                        </mask>
                        <radialGradient id="shc-mm-gold" fx="1">
                          <stop offset="0%" stopColor="#c6973f" />
                          <stop offset="40%" stopColor="#e5be6a" />
                          <stop offset="100%" stopColor="transparent" />
                        </radialGradient>
                      </defs>
                    </svg>
                  </div>

                  {/* Right SVG Curved Particle Beams */}
                  <div className="pointer-events-none absolute top-0 right-6 h-full w-[120px]">
                    <svg className="h-full w-full text-border" viewBox="0 0 70 90" fill="none">
                      <g stroke="currentColor" strokeWidth="0.5">
                        <path d="M 40 3.4 h -13 q -4 0 -8 4 l -24 28" />
                        <path d="M 65 44.8 h -60" />
                        <path d="M 40 86.2 h -13 q -4 0 -8 -4 l -24 -28" />
                      </g>
                      <g mask="url(#shc-mm-4)">
                        <circle
                          className="meshline mm-line-4"
                          cx="0"
                          cy="0"
                          r="12"
                          fill="url(#shc-mm-gold-2)"
                        />
                      </g>
                      <g mask="url(#shc-mm-5)">
                        <circle
                          className="meshline mm-line-5"
                          cx="0"
                          cy="0"
                          r="12"
                          fill="url(#shc-mm-gold-2)"
                        />
                      </g>
                      <g mask="url(#shc-mm-6)">
                        <circle
                          className="meshline mm-line-6"
                          cx="0"
                          cy="0"
                          r="12"
                          fill="url(#shc-mm-gold-2)"
                        />
                      </g>
                      <defs>
                        <mask id="shc-mm-4">
                          <path
                            d="M 40 3.4 h -13 q -4 0 -8 4 l -24 28"
                            strokeWidth="0.8"
                            stroke="white"
                          />
                        </mask>
                        <mask id="shc-mm-5">
                          <path d="M 65 44.8 h -60" strokeWidth="0.8" stroke="white" />
                        </mask>
                        <mask id="shc-mm-6">
                          <path
                            d="M 40 86.2 h -13 q -4 0 -8 -4 l -24 -28"
                            strokeWidth="0.8"
                            stroke="white"
                          />
                        </mask>
                        <radialGradient id="shc-mm-gold-2" fx="1">
                          <stop offset="0%" stopColor="#c6973f" />
                          <stop offset="40%" stopColor="#e5be6a" />
                          <stop offset="100%" stopColor="transparent" />
                        </radialGradient>
                      </defs>
                    </svg>
                  </div>

                  {/* 6 Outer Satellite Clinical Nodes */}
                  {[
                    { cls: "top-1/2 left-1", icon: FlaskConical, title: "Remedy Potency Engine" },
                    { cls: "top-1/2 right-1", icon: Smartphone, title: "Android Companion App" },
                    { cls: "top-9 left-9", icon: Video, title: "WhatsApp Video Call" },
                    { cls: "top-9 right-9", icon: Package, title: "Doorstep Courier Dispatch" },
                    { cls: "bottom-0 left-9", icon: Pill, title: "Sucrose Globules Prep" },
                    { cls: "bottom-0 right-9", icon: HeartPulse, title: "Follow-Up Care Sync" },
                  ].map(({ cls, icon: SatIcon, title }) => (
                    <div
                      key={title}
                      title={title}
                      className={cn(
                        "absolute z-10 -mt-5 flex h-10 w-10 items-center justify-center rounded-full border border-border bg-card text-primary shadow-sm transition-transform hover:scale-110 hover:border-primary",
                        cls,
                      )}
                    >
                      <SatIcon className="h-4 w-4" />
                    </div>
                  ))}

                  {/* Center Pulsing Hub */}
                  <div
                    title="Sri Homoeo Care Orchestrator"
                    className="animate-mm-hub absolute inset-x-0 top-1/2 z-10 mx-auto -mt-[34px] flex h-[68px] w-[68px] items-center justify-center rounded-full border-2 border-primary/50 bg-card text-primary shadow-md"
                  >
                    <Cpu className="h-7 w-7 text-primary" />
                  </div>
                </div>
              </div>

              <div className="border-t border-border pt-4">
                <div className="mb-1.5 flex items-center justify-between">
                  <h3 className="font-display text-base font-bold text-foreground">
                    {t.steps[3]!.title}
                  </h3>
                  <span className="font-mono text-xs text-muted-foreground">04</span>
                </div>
                <p className="text-xs leading-relaxed text-muted-foreground">{t.steps[3]!.body}</p>
                <p className="mt-3 inline-flex items-center gap-1.5 font-mono text-[11px] text-primary">
                  <Package className="h-3 w-3" />
                  <span>{t.steps[3]!.meta}</span>
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Bottom CTA */}
        <div className="mt-12 text-center">
          <Button size="lg" onClick={onOpenBooking}>
            <span>{t.howCta}</span>
            <ArrowRight className="h-4 w-4" />
          </Button>
        </div>
      </div>
    </section>
  );
}
