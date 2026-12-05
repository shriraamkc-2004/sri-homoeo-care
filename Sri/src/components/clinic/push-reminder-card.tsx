import { useEffect, useState } from "react";
import {
  Bell,
  BellOff,
  BellRing,
  CheckCheck,
  CheckCircle2,
  Clock,
  Send,
  Smartphone,
} from "lucide-react";
import { toast } from "sonner";
import type { Locale } from "@/lib/i18n";
import {
  clinicActions,
  formatSlotRange,
  type AppointmentEntity,
  type NotificationItem,
  type UserAccount,
} from "@/lib/clinic-store";
import {
  getBrowserNotificationPermission,
  loadLocalScheduledReminders,
  requestMobilePushPermission,
  sendInstantReminderPreview,
  syncUpcomingConsultationReminders,
  type ClientScheduledReminder,
  type PushPermissionState,
} from "@/lib/push-notification-service";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

interface PushReminderCardProps {
  activeUser: UserAccount;
  upcomingSlots: AppointmentEntity[];
  allUpcomingUserSlots: AppointmentEntity[];
  profileFilterId: string | null;
  notifications: NotificationItem[];
  locale: Locale;
}

function formatIstDateTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleString("en-IN", {
    timeZone: "Asia/Kolkata",
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  });
}

function formatRelativeUntil(iso: string, nowMs: number | null): string | null {
  if (nowMs === null) return null;
  const targetMs = new Date(iso).getTime();
  if (Number.isNaN(targetMs)) return null;
  const diffMs = targetMs - nowMs;
  if (diffMs <= 0) return "Ready now";
  const totalMins = Math.ceil(diffMs / 60_000);
  if (totalMins < 60) return `in ${totalMins}m`;
  const hrs = Math.floor(totalMins / 60);
  const mins = totalMins % 60;
  if (hrs < 24) return mins > 0 ? `in ${hrs}h ${mins}m` : `in ${hrs}h`;
  const days = Math.floor(hrs / 24);
  return `in ${days}d ${hrs % 24}h`;
}

export function PushReminderCard({
  activeUser,
  upcomingSlots,
  allUpcomingUserSlots,
  profileFilterId,
  notifications,
  locale,
}: PushReminderCardProps) {
  const [permission, setPermission] = useState<PushPermissionState>("default");
  const [scheduledReminders, setScheduledReminders] = useState<ClientScheduledReminder[]>([]);
  const [busyEnabling, setBusyEnabling] = useState(false);
  const [busyTesting, setBusyTesting] = useState(false);
  const [activeTab, setActiveTab] = useState<"reminders" | "inbox">("reminders");
  const [nowMs, setNowMs] = useState<number | null>(null);

  const pushEnabled = activeUser.notificationPrefs.push && permission === "granted";
  const unreadCount = notifications.filter((n) => !n.read).length;

  // Live relative countdown ticker hydrated strictly after mount (SSR-safe)
  useEffect(() => {
    setNowMs(Date.now());
    const id = window.setInterval(() => setNowMs(Date.now()), 30_000);
    return () => window.clearInterval(id);
  }, []);

  // Hydrate browser permission and sync 30-min reminders cleanly after mount (SSR-safe)
  useEffect(() => {
    setPermission(getBrowserNotificationPermission());
    setScheduledReminders(loadLocalScheduledReminders(activeUser.id, profileFilterId));

    let cancelled = false;
    void syncUpcomingConsultationReminders(allUpcomingUserSlots).then((synced) => {
      if (cancelled) return;
      const filtered = profileFilterId
        ? synced.filter((r) => r.profileId === profileFilterId)
        : synced;
      setScheduledReminders(filtered);
    });

    return () => {
      cancelled = true;
    };
  }, [activeUser.id, profileFilterId, allUpcomingUserSlots]);

  const handleToggleMobilePush = async () => {
    if (pushEnabled) {
      clinicActions.updateNotificationPrefs(activeUser.id, { push: false });
      toast.info(
        locale === "ta"
          ? "மொபைல் புஷ் நினைவூட்டல்கள் இடைநிறுத்தப்பட்டன. ஆப் அறிவிப்புகள் தொடரும்."
          : "Mobile push banners paused. In-app reminders remain active.",
      );
      return;
    }

    setBusyEnabling(true);
    try {
      const result = await requestMobilePushPermission(activeUser.id);
      setPermission(result.permission);
      if (result.ok) {
        const synced = await syncUpcomingConsultationReminders(allUpcomingUserSlots);
        setScheduledReminders(
          profileFilterId ? synced.filter((r) => r.profileId === profileFilterId) : synced,
        );
        toast.success(result.message);
      } else {
        toast.warning(result.message);
      }
    } finally {
      setBusyEnabling(false);
    }
  };

  const handleSendTestAlert = async (targetAppt?: AppointmentEntity | null) => {
    setBusyTesting(true);
    try {
      const nextAppt = targetAppt ?? upcomingSlots[0] ?? allUpcomingUserSlots[0] ?? null;
      const res = await sendInstantReminderPreview(activeUser.id, nextAppt);
      toast.success(res.message);
    } finally {
      setBusyTesting(false);
    }
  };

  return (
    <section
      id="push-reminders"
      aria-label={
        locale === "ta" ? "30-நிமிட மொபைல் புஷ் நினைவூட்டல்கள்" : "30-Minute Mobile Push Reminders"
      }
      className="clinical-hairline-card scroll-mt-20 p-5 sm:p-6"
    >
      <div className="flex flex-col justify-between gap-4 border-b border-border/80 pb-4 lg:flex-row lg:items-center">
        <div className="flex items-start gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[10px] border border-primary/35 bg-accent/65 text-primary">
            {pushEnabled ? <BellRing className="h-4 w-4" /> : <Bell className="h-4 w-4" />}
          </span>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="font-display text-base font-bold text-foreground">
                {locale === "ta"
                  ? "30-நிமிட முன் ஆலோசனை மொபைல் அலர்ட்கள்"
                  : "30-Minute Consultation Push Alerts"}
              </h2>
              <span
                className={cn(
                  "inline-flex items-center gap-1 rounded-[6px] border px-2 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wider",
                  pushEnabled
                    ? "border-success/35 bg-success-bg text-success"
                    : "border-border bg-surface text-muted-foreground",
                )}
              >
                <Smartphone className="h-3 w-3" />
                <span>
                  {pushEnabled
                    ? locale === "ta"
                      ? "இயக்கத்தில் உள்ளது"
                      : "Mobile Push Active"
                    : permission === "denied"
                      ? locale === "ta"
                        ? "தடுக்கப்பட்டது"
                        : "Browser Blocked"
                      : locale === "ta"
                        ? "ஆப் அலர்ட் மட்டும்"
                        : "In-App Only"}
                </span>
              </span>
            </div>
            <p className="mt-0.5 text-xs text-muted-foreground">
              {locale === "ta"
                ? "உங்கள் ஆன்லைன் ஆலோசனைக்கு 30 நிமிடங்களுக்கு முன் தானியங்கி மொபைல் மற்றும் போர்டல் நினைவூட்டல் அனுப்பப்படும்."
                : "Backend-scheduled mobile Service Worker alerts fire automatically 30 minutes before every booked IST slot."}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <Button
            size="sm"
            variant={pushEnabled ? "outline" : "default"}
            disabled={busyEnabling}
            onClick={handleToggleMobilePush}
          >
            {pushEnabled ? (
              <>
                <BellOff className="h-3.5 w-3.5" />
                <span>{locale === "ta" ? "புஷ் நிறுத்து" : "Pause Mobile Push"}</span>
              </>
            ) : (
              <>
                <BellRing className="h-3.5 w-3.5" />
                <span>
                  {busyEnabling
                    ? "Activating..."
                    : locale === "ta"
                      ? "மொபைல் அலர்ட் இயக்கு"
                      : "Enable 30-Min Push"}
                </span>
              </>
            )}
          </Button>

          <Button
            size="sm"
            variant="outline"
            disabled={busyTesting}
            onClick={() => void handleSendTestAlert()}
          >
            <Send className="h-3.5 w-3.5 text-primary" />
            <span>
              {busyTesting ? "Sending..." : locale === "ta" ? "சோதனை அலர்ட்" : "Test Alert"}
            </span>
          </Button>
        </div>
      </div>

      {/* Sub-Tabs: Scheduled 30-Min Queue vs Existing Clinic Notification Inbox */}
      <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
        <div
          role="tablist"
          aria-label="Notification Views"
          className="inline-flex rounded-[8px] border border-border bg-surface p-0.5 text-xs"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "reminders"}
            onClick={() => setActiveTab("reminders")}
            className={cn(
              "rounded-[6px] px-3 py-1.5 font-semibold transition-colors cursor-pointer",
              activeTab === "reminders"
                ? "bg-card text-foreground shadow-2xs"
                : "text-muted-foreground hover:text-foreground",
            )}
          >
            {locale === "ta" ? "திட்டமிடப்பட்ட 30-நிமிட அலர்ட்கள்" : "Scheduled 30-Min Queue"} (
            {scheduledReminders.length})
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "inbox"}
            onClick={() => setActiveTab("inbox")}
            className={cn(
              "inline-flex items-center gap-1.5 rounded-[6px] px-3 py-1.5 font-semibold transition-colors cursor-pointer",
              activeTab === "inbox"
                ? "bg-card text-foreground shadow-2xs"
                : "text-muted-foreground hover:text-foreground",
            )}
          >
            <span>{locale === "ta" ? "அறிவிப்புகள்" : "Clinic Alerts"}</span>
            {unreadCount > 0 && (
              <span className="tabular-clinical rounded-full bg-primary px-1.5 py-0.2 font-mono text-[10px] font-bold text-primary-foreground">
                {unreadCount}
              </span>
            )}
          </button>
        </div>

        {activeTab === "inbox" && unreadCount > 0 && (
          <button
            type="button"
            onClick={() => {
              clinicActions.markAllNotificationsRead(activeUser.id);
              toast.info("All clinic notifications marked as read.");
            }}
            className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline cursor-pointer"
          >
            <CheckCheck className="h-3.5 w-3.5" />
            <span>Mark all read</span>
          </button>
        )}
      </div>

      {/* TAB 1: SCHEDULED 30-MINUTE REMINDERS */}
      {activeTab === "reminders" ? (
        scheduledReminders.length === 0 ? (
          <div className="mt-4 rounded-[10px] border border-dashed border-border bg-surface/50 px-4 py-5 text-center text-xs text-muted-foreground">
            {locale === "ta"
              ? "இந்த சுயவிவரத்திற்கு வரவிருக்கும் 30-நிமிட நினைவூட்டல்கள் எதுவும் இல்லை. புதிய ஆலோசனை முன்பதிவு செய்தவுடன் தானாக திட்டமிடப்படும்."
              : "No active 30-minute push reminders queued for this profile yet. Booking any evening slot schedules one automatically."}
          </div>
        ) : (
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            {scheduledReminders.map((rem) => (
              <div
                key={rem.id}
                className="flex flex-col justify-between gap-2.5 rounded-[10px] border border-border bg-surface/75 p-3.5 text-xs"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="tabular-clinical font-mono font-bold text-primary">
                        {rem.token}
                      </span>
                      <span className="text-border">·</span>
                      <span className="font-semibold text-foreground">{rem.patientName}</span>
                    </div>
                    <p className="tabular-clinical mt-0.5 text-[11px] text-muted-foreground">
                      Slot: {rem.date} · {formatSlotRange(rem.slotTime)}
                    </p>
                  </div>

                  <span
                    className={cn(
                      "rounded-[6px] border px-2 py-0.5 font-mono text-[10px] font-semibold uppercase",
                      rem.status === "scheduled"
                        ? "border-primary/35 bg-accent/65 text-primary"
                        : rem.status === "dispatched"
                          ? "border-success/35 bg-success-bg text-success"
                          : "border-border bg-card text-muted-foreground",
                    )}
                  >
                    {rem.status === "scheduled"
                      ? "T-30m Queued"
                      : rem.status === "dispatched"
                        ? "Alert Window"
                        : rem.status}
                  </span>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border/70 pt-2 text-[11px]">
                  <span className="tabular-clinical inline-flex items-center gap-1.5 font-medium text-foreground">
                    <Clock className="h-3.5 w-3.5 text-primary" />
                    <span>
                      Push fires: {formatIstDateTime(rem.notifyAtIso)} IST
                      {rem.status === "scheduled" && formatRelativeUntil(rem.notifyAtIso, nowMs)
                        ? ` (${formatRelativeUntil(rem.notifyAtIso, nowMs)})`
                        : ""}
                    </span>
                  </span>
                  <div className="flex items-center gap-2">
                    {rem.backendSynced && (
                      <span className="inline-flex items-center gap-1 text-success">
                        <CheckCircle2 className="h-3 w-3" />
                        <span>Synced</span>
                      </span>
                    )}
                    <button
                      type="button"
                      disabled={busyTesting}
                      onClick={() => {
                        const matched =
                          allUpcomingUserSlots.find((a) => a.id === rem.appointmentId) ?? null;
                        void handleSendTestAlert(matched);
                      }}
                      className="font-semibold text-primary hover:underline cursor-pointer disabled:opacity-50"
                    >
                      Trigger Now
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )
      ) : (
        /* TAB 2: EXISTING CLINIC NOTIFICATION SYSTEM */
        <div className="mt-4 space-y-2">
          {notifications.length === 0 ? (
            <p className="rounded-[10px] border border-dashed border-border bg-surface/50 px-4 py-5 text-center text-xs text-muted-foreground">
              No recent notifications for this account.
            </p>
          ) : (
            notifications.slice(0, 5).map((item) => (
              <div
                key={item.id}
                className={cn(
                  "flex items-start justify-between gap-3 rounded-[10px] border px-3.5 py-3 text-xs",
                  item.read ? "border-border bg-surface/50" : "border-primary/40 bg-accent/35",
                )}
              >
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-semibold text-foreground">{item.title}</span>
                    <span className="rounded-[5px] border border-border bg-card px-1.5 py-0.5 font-mono text-[10px] text-muted-foreground">
                      {item.channelUsed}
                    </span>
                  </div>
                  <p className="mt-1 leading-relaxed text-muted-foreground">{item.message}</p>
                  <p className="tabular-clinical mt-1 font-mono text-[10px] text-muted-foreground">
                    {formatIstDateTime(item.createdAt)} IST
                  </p>
                </div>

                {!item.read && (
                  <button
                    type="button"
                    onClick={() => clinicActions.markNotificationRead(item.id)}
                    className="shrink-0 text-[11px] font-semibold text-primary hover:underline cursor-pointer"
                  >
                    Mark read
                  </button>
                )}
              </div>
            ))
          )}
        </div>
      )}
    </section>
  );
}
