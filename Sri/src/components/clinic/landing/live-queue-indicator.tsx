import { useEffect, useState } from "react";
import { ArrowRight, Clock, Radio, Users } from "lucide-react";
import type { Locale } from "@/lib/i18n";
import {
  EVENING_SLOTS,
  getIstTodayString,
  SSR_SEED_IST_DATE,
  useClinicStore,
  type AppointmentEntity,
} from "@/lib/clinic-store";

export interface LiveQueueMetrics {
  currentToken: string;
  currentTokenShort: string;
  nextToken: string;
  nextTokenShort: string;
  waitingCount: number;
  openSlotsCount: number;
  estimatedWaitMinutes: number;
  estimatedWaitLabel: string;
  activeSlotLabel: string;
  isSessionLive: boolean;
}

const CALL_CHANNEL_LABELS: Record<AppointmentEntity["callChannel"], string> = {
  whatsapp_video: "WhatsApp Video",
  whatsapp_voice: "WhatsApp Voice",
  cellular_phone: "Phone Call",
};

export function useLiveQueueMetrics(): LiveQueueMetrics {
  const store = useClinicStore();
  const [todayIst, setTodayIst] = useState<string>(SSR_SEED_IST_DATE);

  useEffect(() => {
    setTodayIst(getIstTodayString(0));
  }, []);

  const todayAppointments = store.appointments
    .filter((a) => a.date === todayIst && a.status !== "Cancelled")
    .sort((a, b) => a.slotTime.localeCompare(b.slotTime));

  const inConsult = todayAppointments.find((a) => a.status === "In Consultation");
  const waitingList = todayAppointments.filter(
    (a) => a.status === "Waiting" || a.status === "Booked" || a.status === "Rescheduled",
  );

  const nextAppt = waitingList[0] ?? null;
  const bookedSlotCount = new Set(todayAppointments.map((a) => a.slotTime)).size;
  const openSlotsCount = Math.max(0, EVENING_SLOTS.length - bookedSlotCount);

  const currentToken = inConsult?.token ?? nextAppt?.token ?? "SHC-003";
  const currentTokenShort = currentToken.replace("SHC-0", "#").replace("SHC-", "#");

  const nextToken =
    nextAppt && nextAppt.token !== currentToken
      ? nextAppt.token
      : `SHC-${String(Math.min(EVENING_SLOTS.length, bookedSlotCount + 1)).padStart(3, "0")}`;
  const nextTokenShort = nextToken.replace("SHC-0", "#").replace("SHC-", "#");

  // Estimate wait dynamically: active session remaining (~10 min) + 15 min per queued patient ahead
  const waitingCount = waitingList.length;
  const estimatedWaitMinutes = inConsult
    ? Math.max(10, 10 + Math.max(0, waitingCount - 1) * 15)
    : waitingCount > 0
      ? waitingCount * 15
      : 0;

  const estimatedWaitLabel =
    estimatedWaitMinutes > 0 ? `~${estimatedWaitMinutes}m wait` : "Immediate";

  const activeSlotLabel = inConsult
    ? `Slot: ${formatTime12h(inConsult.slotTime)} · ${CALL_CHANNEL_LABELS[inConsult.callChannel]}`
    : "Slot: 06:30 PM · WhatsApp Video";

  return {
    currentToken,
    currentTokenShort,
    nextToken,
    nextTokenShort,
    waitingCount,
    openSlotsCount,
    estimatedWaitMinutes,
    estimatedWaitLabel,
    activeSlotLabel,
    isSessionLive: Boolean(inConsult) || waitingCount > 0,
  };
}

function formatTime12h(slotTime: string): string {
  const [hStr, mStr] = slotTime.split(":");
  const h = Number(hStr ?? "18");
  const m = mStr ?? "00";
  const suffix = h >= 12 ? "PM" : "AM";
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${String(h12).padStart(2, "0")}:${m} ${suffix}`;
}

export function LiveQueueIndicator({
  locale,
  metrics,
  onOpenBooking,
}: {
  locale: Locale;
  metrics: LiveQueueMetrics;
  onOpenBooking: () => void;
}) {
  return (
    <section
      id="live-queue"
      aria-label={locale === "ta" ? "நேரலை வரிசை நிலை" : "Live Queue Status"}
      className="scroll-mt-20 py-4"
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="clinical-hairline-card flex flex-col justify-between gap-4 px-4 py-3.5 sm:px-5 lg:flex-row lg:items-center">
          {/* Left: Live Queue Status Badge */}
          <div className="flex items-center gap-3">
            <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] border border-primary/35 bg-accent/65 text-primary">
              <Radio className="h-4 w-4" />
            </span>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="relative flex h-2 w-2 shrink-0">
                  <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-success opacity-75" />
                  <span className="relative inline-flex h-2 w-2 rounded-full bg-success" />
                </span>
                <span className="font-mono text-[11px] font-semibold uppercase tracking-[0.14em] text-primary">
                  {locale === "ta" ? "நேரலை வரிசை · LIVE QUEUE" : "Live Queue · Evening Clinic"}
                </span>
              </div>
              <p className="tabular-clinical mt-0.5 text-xs text-muted-foreground">
                {locale === "ta"
                  ? "மாலை 6:00–8:00 IST · 15-நிமிட தனிப்பட்ட டோக்கன்கள்"
                  : "6:00–8:00 PM IST · 15-min sequential tokens · Reg. No: 9496"}
              </p>
            </div>
          </div>

          {/* Center: Tabular-Clinical Real-Time Queue Telemetry */}
          <div className="grid grid-cols-2 gap-3 border-t border-border/70 pt-3 sm:grid-cols-4 lg:border-t-0 lg:border-l lg:pt-0 lg:pl-6">
            <div>
              <span className="block text-[10px] font-medium uppercase tracking-wider text-muted-foreground">
                {locale === "ta" ? "தற்போதைய டோக்கன்" : "Current Token"}
              </span>
              <span className="tabular-clinical mt-0.5 block text-sm font-bold text-primary sm:text-base">
                {metrics.currentToken}
              </span>
            </div>

            <div>
              <span className="block text-[10px] font-medium uppercase tracking-wider text-muted-foreground">
                {locale === "ta" ? "அடுத்த டோக்கன்" : "Next Up"}
              </span>
              <span className="tabular-clinical mt-0.5 block text-sm font-bold text-foreground sm:text-base">
                {metrics.nextToken}
              </span>
            </div>

            <div>
              <span className="flex items-center gap-1 text-[10px] font-medium uppercase tracking-wider text-muted-foreground">
                <Clock className="h-3 w-3 text-primary" />
                <span>{locale === "ta" ? "காத்திருப்பு நேரம்" : "Est. Wait"}</span>
              </span>
              <span className="tabular-clinical mt-0.5 block text-sm font-bold text-success sm:text-base">
                {metrics.estimatedWaitMinutes > 0
                  ? `${metrics.estimatedWaitMinutes} min`
                  : locale === "ta"
                    ? "உடனடி"
                    : "Ready Now"}
              </span>
            </div>

            <div>
              <span className="flex items-center gap-1 text-[10px] font-medium uppercase tracking-wider text-muted-foreground">
                <Users className="h-3 w-3 text-primary" />
                <span>{locale === "ta" ? "காலி இடங்கள்" : "Open Today"}</span>
              </span>
              <span className="tabular-clinical mt-0.5 block text-sm font-bold text-foreground sm:text-base">
                {metrics.openSlotsCount} / {EVENING_SLOTS.length}
              </span>
            </div>
          </div>

          {/* Right: Direct Booking Trigger */}
          <button
            type="button"
            onClick={onOpenBooking}
            className="btn-eagle-outline inline-flex h-10 items-center justify-center gap-2 rounded-[10px] border border-primary/40 bg-accent/50 px-4 text-xs font-semibold text-foreground whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <span>{locale === "ta" ? "அடுத்த டோக்கன் பெறுக" : "Claim Next Token"}</span>
            <ArrowRight className="h-3.5 w-3.5 text-primary" />
          </button>
        </div>
      </div>
    </section>
  );
}
