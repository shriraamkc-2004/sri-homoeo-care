import { useEffect, useMemo, useState } from "react";
import { CalendarPlus, Clock, ExternalLink, Phone, Radio, Video } from "lucide-react";
import type { Locale } from "@/lib/i18n";
import { formatSlotRange, type AppointmentEntity } from "@/lib/clinic-store";
import { Button } from "@/components/ui/button";
import {
  buildClinicWhatsAppUrl,
  CLINIC_WHATSAPP_DISPLAY,
  QueueStatusLabel,
} from "@/components/clinic/clinical-primitives";
import { CalendarSyncMenu } from "@/components/clinic/calendar-sync-menu";
import { cn } from "@/lib/utils";

interface VideoCountdownTimerProps {
  upcomingSlots: AppointmentEntity[];
  locale: Locale;
  onOpenBooking: () => void;
}

interface CountdownParts {
  totalSeconds: number;
  days: number;
  hours: number;
  minutes: number;
  seconds: number;
}

function getTargetTimestampMs(appt: AppointmentEntity): number {
  return new Date(`${appt.date}T${appt.slotTime}:00+05:30`).getTime();
}

function computeCountdown(targetMs: number, nowMs: number): CountdownParts {
  const diffSec = Math.max(0, Math.floor((targetMs - nowMs) / 1000));
  const days = Math.floor(diffSec / 86_400);
  const hours = Math.floor((diffSec % 86_400) / 3600);
  const minutes = Math.floor((diffSec % 3600) / 60);
  const seconds = diffSec % 60;
  return { totalSeconds: diffSec, days, hours, minutes, seconds };
}

function pad2(n: number): string {
  return String(n).padStart(2, "0");
}

export function VideoCountdownTimer({
  upcomingSlots,
  locale,
  onOpenBooking,
}: VideoCountdownTimerProps) {
  const [nowMs, setNowMs] = useState<number | null>(null);

  // Prioritize next upcoming WhatsApp Video consultation; fall back to next upcoming online consultation
  const targetAppt = useMemo(() => {
    const videoAppt = upcomingSlots.find((a) => a.callChannel === "whatsapp_video");
    return videoAppt ?? upcomingSlots[0] ?? null;
  }, [upcomingSlots]);

  useEffect(() => {
    if (!targetAppt) return;
    setNowMs(Date.now());
    const interval = window.setInterval(() => {
      setNowMs(Date.now());
    }, 1000);
    return () => window.clearInterval(interval);
  }, [targetAppt]);

  if (!targetAppt) {
    return (
      <section
        aria-label={
          locale === "ta" ? "காணொளி ஆலோசனை கவுண்டவுன்" : "Upcoming Video Consultation Countdown"
        }
        className="clinical-hairline-card grid items-center gap-4 p-5 sm:p-6 lg:grid-cols-12"
      >
        <div className="flex items-start gap-3 lg:col-span-8">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[10px] border border-primary/35 bg-accent/60 text-primary">
            <Video className="h-5 w-5" />
          </span>
          <div className="min-w-0">
            <p className="font-mono text-[11px] font-semibold uppercase tracking-wider text-primary">
              {locale === "ta" ? "காணொளி ஆலோசனை நேரம்" : "Video Consultation Countdown"}
            </p>
            <h2 className="mt-0.5 font-display text-base font-bold text-foreground">
              {locale === "ta"
                ? "வரவிருக்கும் காணொளி ஆலோசனை எதுவும் இல்லை"
                : "No upcoming video consultation scheduled"}
            </h2>
            <p className="mt-0.5 text-xs text-muted-foreground">
              {locale === "ta"
                ? "மாலை 6:00–8:00 IST நேரத்தில் 15-நிமிட ஆலோசனையை முன்பதிவு செய்யுங்கள்."
                : "Reserve an evening 15-minute video slot (6:00–8:00 PM IST) to start your live countdown."}
            </p>
          </div>
        </div>
        <div className="flex items-center justify-center sm:justify-end lg:col-span-4">
          <Button
            size="sm"
            onClick={onOpenBooking}
            className="btn-mayfly w-full justify-center sm:w-auto lg:w-full"
          >
            <CalendarPlus className="h-4 w-4 shrink-0" />
            <span>{locale === "ta" ? "ஆலோசனை முன்பதிவு" : "Book Consultation"}</span>
          </Button>
        </div>
      </section>
    );
  }

  const targetMs = getTargetTimestampMs(targetAppt);
  const countdown = nowMs !== null ? computeCountdown(targetMs, nowMs) : null;
  const isLiveNow =
    targetAppt.status === "In Consultation" || (countdown !== null && countdown.totalSeconds === 0);
  const isStartingSoon = !isLiveNow && countdown !== null && countdown.totalSeconds <= 15 * 60;
  const isVideo = targetAppt.callChannel === "whatsapp_video";

  const timeUnits =
    countdown === null
      ? [
          { value: "--", label: locale === "ta" ? "மணி" : "Hrs" },
          { value: "--", label: locale === "ta" ? "நிமி" : "Min" },
          { value: "--", label: locale === "ta" ? "விநா" : "Sec" },
        ]
      : countdown.days > 0
        ? [
            { value: pad2(countdown.days), label: locale === "ta" ? "நாள்" : "Days" },
            { value: pad2(countdown.hours), label: locale === "ta" ? "மணி" : "Hrs" },
            { value: pad2(countdown.minutes), label: locale === "ta" ? "நிமி" : "Min" },
            { value: pad2(countdown.seconds), label: locale === "ta" ? "விநா" : "Sec" },
          ]
        : [
            { value: pad2(countdown.hours), label: locale === "ta" ? "மணி" : "Hrs" },
            { value: pad2(countdown.minutes), label: locale === "ta" ? "நிமி" : "Min" },
            { value: pad2(countdown.seconds), label: locale === "ta" ? "விநா" : "Sec" },
          ];

  return (
    <section
      aria-label={
        locale === "ta" ? "வரவிருக்கும் காணொளி ஆலோசனை கவுண்டவுன்" : "Live Video Consultation Countdown"
      }
      className={cn(
        "clinical-hairline-card p-5 sm:p-6",
        isLiveNow && "border-success/55",
        isStartingSoon && "border-primary/60",
      )}
    >
      <div className="flex flex-col justify-between gap-5 lg:flex-row lg:items-center">
        {/* Left: Consultation Context */}
        <div className="space-y-1.5 min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span
              className={cn(
                "inline-flex items-center gap-1.5 font-mono text-[11px] font-semibold uppercase tracking-[0.14em]",
                isLiveNow ? "text-success" : "text-primary",
              )}
            >
              {isLiveNow ? (
                <Radio className="h-3.5 w-3.5 animate-pulse" />
              ) : isVideo ? (
                <Video className="h-3.5 w-3.5" />
              ) : (
                <Phone className="h-3.5 w-3.5" />
              )}
              <span>
                {isLiveNow
                  ? locale === "ta"
                    ? "ஆலோசனை இப்போது தயாராக உள்ளது"
                    : "Video Session Ready Now"
                  : isStartingSoon
                    ? locale === "ta"
                      ? "விரைவில் தொடங்குகிறது · தயாராக இருங்கள்"
                      : "Starting Soon · Prepare Audio & Video"
                    : locale === "ta"
                      ? "அடுத்த காணொளி ஆலோசனை கவுண்டவுன்"
                      : "Next Video Consultation Countdown"}
              </span>
            </span>
            <QueueStatusLabel status={targetAppt.status} />
          </div>

          <h2 className="font-display text-lg font-bold text-foreground sm:text-xl">
            <span className="tabular-clinical font-mono text-primary">{targetAppt.token}</span>
            <span className="mx-2 text-border">·</span>
            <span>{targetAppt.reason}</span>
          </h2>

          <p className="tabular-clinical flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
            <span className="inline-flex items-center gap-1 font-medium text-foreground">
              <Clock className="h-3.5 w-3.5 text-primary" />
              {targetAppt.date} · {formatSlotRange(targetAppt.slotTime)}
            </span>
            <span>·</span>
            <span>Dr. Sriindhuja C (Reg. 9496)</span>
            <span>·</span>
            <span className="font-mono text-primary">{CLINIC_WHATSAPP_DISPLAY}</span>
          </p>
        </div>

        {/* Center/Right: Tabular-Clinical Precision Live Countdown + Join CTA */}
        <div className="flex flex-wrap items-center gap-4 shrink-0">
          <div
            role="timer"
            aria-live="polite"
            aria-atomic="true"
            className="flex items-center gap-2"
          >
            {timeUnits.map((unit, idx) => (
              <div key={unit.label} className="flex items-center gap-2">
                {idx > 0 && (
                  <span
                    aria-hidden="true"
                    className="tabular-clinical font-mono text-lg font-bold text-muted-foreground"
                  >
                    :
                  </span>
                )}
                <div
                  className={cn(
                    "min-w-[54px] rounded-[10px] border px-2.5 py-2 text-center",
                    isLiveNow
                      ? "border-success/40 bg-success-bg"
                      : isStartingSoon
                        ? "border-primary/45 bg-accent/65"
                        : "border-border bg-surface",
                  )}
                >
                  <span
                    className={cn(
                      "tabular-clinical block font-mono text-xl font-bold leading-none sm:text-2xl",
                      isLiveNow ? "text-success" : "text-foreground",
                    )}
                  >
                    {unit.value}
                  </span>
                  <span className="mt-1 block font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
                    {unit.label}
                  </span>
                </div>
              </div>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <CalendarSyncMenu appointment={targetAppt} locale={locale} placement="bottom" />

            <a
              href={buildClinicWhatsAppUrl(
                `Hello Dr. Sriindhuja C, I am joining my upcoming consultation Token ${targetAppt.token} (${targetAppt.date} ${formatSlotRange(targetAppt.slotTime)}).`,
              )}
              target="_blank"
              rel="noopener noreferrer"
              className="btn-mayfly inline-flex h-11 items-center gap-2 rounded-[10px] bg-primary px-4 text-xs font-semibold text-primary-foreground whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <Video className="h-4 w-4" />
              <span>
                {isLiveNow
                  ? locale === "ta"
                    ? "காணொளியில் இணைக"
                    : "Join Video Call"
                  : locale === "ta"
                    ? "WhatsApp தயார்"
                    : "Open WhatsApp"}
              </span>
              <ExternalLink className="h-3.5 w-3.5" />
            </a>
          </div>
        </div>
      </div>
    </section>
  );
}
