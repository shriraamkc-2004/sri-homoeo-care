import { useCallback, useEffect, useMemo, useState } from "react";
import {
  BellRing,
  CheckCircle2,
  Clock,
  MessageSquare,
  Radio,
  RefreshCw,
  Send,
  ShieldCheck,
  SlidersHorizontal,
  Users,
} from "lucide-react";
import { toast } from "sonner";
import type { Locale } from "@/lib/i18n";
import {
  clinicActions,
  formatSlotRange,
  getIstTodayString,
  useClinicStore,
  type SmsDispatchRecord,
} from "@/lib/clinic-store";
import {
  fetchSmsProviderStatus,
  notifyWaitingQueuePositionsSms,
  triggerAppointmentReminderSms,
  triggerQueuePositionUpdateSms,
  type SmsEventType,
  type SmsProviderConfigStatusResponse,
} from "@/services/sms-booking-service";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

interface AdminSmsAutomationPanelProps {
  locale: Locale;
  actorRole?: "admin" | "doctor";
}

function eventTypeLabel(eventType: SmsEventType): string {
  if (eventType === "auth_otp") return "Auth OTP (Code Redacted)";
  if (eventType === "appointment_reminder") return "Appointment Reminder";
  if (eventType === "queue_position_update") return "Queue Position Update";
  return "Booking Confirmation";
}

export function AdminSmsAutomationPanel({
  locale,
  actorRole = "admin",
}: AdminSmsAutomationPanelProps) {
  const store = useClinicStore();
  const isTa = locale === "ta";
  const todayIst = getIstTodayString(0);

  const [serverStatus, setServerStatus] = useState<SmsProviderConfigStatusResponse | null>(null);
  const [loadingStatus, setLoadingStatus] = useState(true);
  const [sendingReminders, setSendingReminders] = useState(false);
  const [broadcastingQueue, setBroadcastingQueue] = useState(false);
  const [testMobile, setTestMobile] = useState("+919876543210");
  const [testEventType, setTestEventType] = useState<
    "appointment_reminder" | "queue_position_update"
  >("queue_position_update");
  const [sendingTest, setSendingTest] = useState(false);

  const loadProviderStatus = useCallback(async () => {
    setLoadingStatus(true);
    try {
      const res = await fetchSmsProviderStatus();
      setServerStatus(res);
    } finally {
      setLoadingStatus(false);
    }
  }, []);

  useEffect(() => {
    void loadProviderStatus();
  }, [loadProviderStatus]);

  const todaysActiveAppointments = useMemo(
    () =>
      store.appointments
        .filter(
          (a) =>
            a.date === todayIst &&
            (a.status === "Booked" || a.status === "Waiting" || a.status === "Rescheduled"),
        )
        .sort((a, b) => a.slotTime.localeCompare(b.slotTime)),
    [store.appointments, todayIst],
  );

  // Merge client dispatch history and server dispatch log (deduplicated by messageId)
  const combinedDispatchLog = useMemo(() => {
    const byId = new Map<string, SmsDispatchRecord>();
    for (const item of store.smsDispatchHistory) {
      byId.set(item.id, item);
    }
    if (serverStatus?.recentDispatches) {
      for (const srv of serverStatus.recentDispatches) {
        if (!byId.has(srv.messageId)) {
          byId.set(srv.messageId, {
            id: srv.messageId,
            eventType: srv.eventType,
            appointmentId: srv.token,
            token: srv.token,
            patientName: srv.patientName,
            maskedRecipient: srv.maskedRecipient,
            mode: srv.mode,
            provider: srv.provider,
            previewMessage: srv.previewMessage,
            sentAt: srv.sentAt,
          });
        }
      }
    }
    return Array.from(byId.values())
      .sort((a, b) => b.sentAt.localeCompare(a.sentAt))
      .slice(0, 30);
  }, [store.smsDispatchHistory, serverStatus]);

  const settings = store.smsAutomation;

  const handleBatchRemindersToday = async () => {
    if (todaysActiveAppointments.length === 0) {
      toast.info("No active appointments scheduled for today.");
      return;
    }
    setSendingReminders(true);
    try {
      let count = 0;
      for (const appt of todaysActiveAppointments) {
        const res = await triggerAppointmentReminderSms(appt, settings.reminderLeadMinutes, {
          silentToast: true,
        });
        if (res?.ok) count++;
      }
      toast.success(`Dispatched ${count} Appointment Reminder SMS`, {
        description: `Sent ${settings.reminderLeadMinutes}-min reminder alerts for today's evening roster (${todayIst}).`,
      });
      void loadProviderStatus();
    } finally {
      setSendingReminders(false);
    }
  };

  const handleBroadcastLiveQueue = async () => {
    setBroadcastingQueue(true);
    try {
      const count = await notifyWaitingQueuePositionsSms(store.appointments, todayIst, {
        force: true,
      });
      if (count === 0) {
        toast.info("No waiting patients in today's digital queue right now.");
      }
      void loadProviderStatus();
    } finally {
      setBroadcastingQueue(false);
    }
  };

  const handleSendTestSms = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = testMobile.trim();
    if (!/^[+\d\s()-]{8,24}$/.test(cleaned)) {
      toast.error("Enter a valid mobile number (e.g., +91 98765 43210).");
      return;
    }

    setSendingTest(true);
    try {
      const sampleAppt = todaysActiveAppointments[0] ?? {
        id: `test-${Date.now()}`,
        token: "SHC-001",
        date: todayIst,
        slotTime: "18:30",
        patientUserId: "usr-test",
        profileId: "usr-test",
        patientName: "Clinic Test Patient",
        patientAge: 34,
        patientGender: "Female",
        patientMobile: cleaned,
        patientEmail: "test@srihomoeocare.in",
        callChannel: "whatsapp_video" as const,
        reason: "SMS Provider Verification",
        symptoms: "",
        duration: "",
        currentMedications: "",
        allergies: "",
        attachedDocumentIds: [],
        status: "Waiting" as const,
        rescheduleCount: 0,
        callAttempts: [],
        privateClinicalNotes: "",
        patientVisibleSummary: "",
        prescriptions: [],
        consultationFeeAmount: 300,
        consultationFeeStatus: "Pending" as const,
        createdAt: new Date().toISOString(),
      };

      const targetAppt = { ...sampleAppt, patientMobile: cleaned };

      if (testEventType === "appointment_reminder") {
        await triggerAppointmentReminderSms(targetAppt, settings.reminderLeadMinutes);
      } else {
        await triggerQueuePositionUpdateSms(targetAppt, 1, 15, "SHC-001", {
          checkedInViaQr: true,
        });
      }
      void loadProviderStatus();
    } finally {
      setSendingTest(false);
    }
  };

  const envVars = [
    {
      name: "FAST2SMS_API_KEY / SMS_OTP_API_KEY",
      present: serverStatus?.envReadiness.SMS_OTP_API_KEY ?? false,
      note: "Fast2SMS Dev API key (auto-selects Fast2SMS) or MSG91 / Twilio key",
    },
    {
      name: "SMS_PROVIDER",
      present: serverStatus?.envReadiness.SMS_PROVIDER ?? false,
      note: "2factor, fast2sms (auto when FAST2SMS_API_KEY is set), msg91, twilio, or custom",
    },
    {
      name: "SMS_SENDER_ID",
      present: serverStatus?.envReadiness.SMS_SENDER_ID ?? false,
      note: `Active sender ID: ${serverStatus?.senderId ?? "SRIHMC"}`,
    },
    {
      name: "RESEND_API_KEY / EMAIL_PROVIDER_API_KEY",
      present: serverStatus?.envReadiness.EMAIL_PROVIDER_API_KEY ?? false,
      note: serverStatus?.emailOtp?.configured
        ? `Email OTP live via ${serverStatus.emailOtp.provider}`
        : "Resend API key for live Email OTP (Sign Up & Recovery)",
    },
    {
      name: "EMAIL_FROM",
      present: serverStatus?.envReadiness.EMAIL_FROM ?? false,
      note: `Active sender: ${serverStatus?.emailOtp?.from ?? "Sri Homoeo Care <onboarding@resend.dev>"}`,
    },
    {
      name: "SMS_ACCOUNT_SID",
      present: serverStatus?.envReadiness.SMS_ACCOUNT_SID ?? false,
      note: "Optional — required only when SMS_PROVIDER=twilio",
    },
    {
      name: "MSG91_OTP_TEMPLATE_ID",
      present: serverStatus?.envReadiness.MSG91_OTP_TEMPLATE_ID ?? false,
      note: "Optional DLT template ID for MSG91 v5 OTP/Flow API",
    },
  ];

  return (
    <div className="space-y-6">
      {/* Top 4-Column SMS Gateway Status Strip */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="clinical-hairline-card p-5">
          <p className="text-xs font-medium text-muted-foreground">Server SMS Gateway</p>
          <p
            className={cn(
              "mt-1.5 font-display text-xl font-bold",
              serverStatus?.configured
                ? "text-emerald-700 dark:text-emerald-400"
                : "text-amber-700 dark:text-amber-400",
            )}
          >
            {loadingStatus
              ? "Checking..."
              : serverStatus?.configured
                ? "Live Carrier Ready"
                : "Env Keys Pending"}
          </p>
          <p className="mt-1 font-mono text-[11px] text-muted-foreground">
            Mode: {serverStatus?.gatewayMode ?? "env_pending"}
          </p>
        </div>

        <div className="clinical-hairline-card p-5">
          <p className="text-xs font-medium text-muted-foreground">Provider &amp; Sender ID</p>
          <p className="mt-1.5 font-display text-xl font-bold uppercase text-foreground">
            {serverStatus?.senderId ?? "SRIHMC"}
          </p>
          <p className="mt-1 text-xs text-muted-foreground capitalize">
            Provider: {serverStatus?.provider ?? "configured via .env"}
          </p>
        </div>

        <div className="clinical-hairline-card p-5">
          <p className="text-xs font-medium text-muted-foreground">Auto Reminder Window</p>
          <p className="tabular-clinical mt-1.5 font-display text-xl font-bold text-foreground">
            {settings.autoAppointmentReminder
              ? `${settings.reminderLeadMinutes} min prior`
              : "Paused"}
          </p>
          <p className="mt-1 text-xs text-muted-foreground">
            {todaysActiveAppointments.length} active slot(s) today ({todayIst})
          </p>
        </div>

        <div className="clinical-hairline-card p-5">
          <p className="text-xs font-medium text-muted-foreground">Queue Position Alerts</p>
          <p className="tabular-clinical mt-1.5 font-display text-xl font-bold text-primary">
            {settings.autoQueuePositionUpdates
              ? `Top ${settings.notifyTopNInQueue} in Queue`
              : "Manual"}
          </p>
          <p className="tabular-clinical mt-1 text-xs text-muted-foreground">
            {combinedDispatchLog.length} recent SMS event(s) logged
          </p>
        </div>
      </div>

      {/* Main Split: Automation Rules & Batch Controls (Left) + Server Provider Readiness & Test Dispatch (Right) */}
      <div className="grid gap-6 xl:grid-cols-12 items-start">
        {/* Automation Controls & Batch Dispatch */}
        <section className="clinical-hairline-card p-5 sm:p-6 space-y-5 xl:col-span-7">
          <div className="flex flex-col gap-2 border-b border-border pb-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="flex items-center gap-2 font-display text-base font-bold text-foreground">
                <SlidersHorizontal className="h-4 w-4 text-primary" aria-hidden="true" />
                <span>
                  {isTa
                    ? "தானியங்கி SMS நினைவூட்டல் & வரிசை அமைப்புகள்"
                    : "Automated SMS Reminders & Queue Updates"}
                </span>
              </h2>
              <p className="text-xs text-muted-foreground">
                Configure automatic SMS triggers for bookings, pre-consultation reminders, QR
                check-in, and queue progression.
              </p>
            </div>
            <label className="inline-flex items-center gap-2 text-xs font-semibold text-foreground cursor-pointer whitespace-nowrap shrink-0">
              <input
                type="checkbox"
                checked={settings.enabled}
                onChange={(e) =>
                  clinicActions.updateSmsAutomation({ enabled: e.target.checked }, actorRole)
                }
                className="h-4 w-4 accent-primary"
              />
              <span>Automation {settings.enabled ? "Active" : "Paused"}</span>
            </label>
          </div>

          <div className="divide-y divide-border text-xs">
            {/* 1. Booking Confirmations */}
            <div className="flex items-center justify-between gap-4 py-3 first:pt-0">
              <div>
                <p className="font-semibold text-foreground">Instant Booking Confirmation SMS</p>
                <p className="text-muted-foreground">
                  Send token number, IST slot window, and consultation channel right when a slot is
                  booked.
                </p>
              </div>
              <input
                type="checkbox"
                aria-label="Enable booking confirmation SMS"
                disabled={!settings.enabled}
                checked={settings.autoBookingConfirmation}
                onChange={(e) =>
                  clinicActions.updateSmsAutomation(
                    { autoBookingConfirmation: e.target.checked },
                    actorRole,
                  )
                }
                className="h-4 w-4 accent-primary shrink-0 cursor-pointer"
              />
            </div>

            {/* 2. Appointment Reminders */}
            <div className="flex flex-col gap-3 py-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <p className="font-semibold text-foreground">
                  Automated Pre-Consultation Appointment Reminders
                </p>
                <p className="text-muted-foreground">
                  Automatically alert patients before their scheduled 15-minute evening slot begins.
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <select
                  aria-label="SMS reminder lead time"
                  disabled={!settings.enabled || !settings.autoAppointmentReminder}
                  value={settings.reminderLeadMinutes}
                  onChange={(e) =>
                    clinicActions.updateSmsAutomation(
                      { reminderLeadMinutes: Number(e.target.value) },
                      actorRole,
                    )
                  }
                  className="h-8 rounded-[6px] border border-input bg-background px-2 text-xs text-foreground"
                >
                  <option value={15}>15 min before</option>
                  <option value={30}>30 min before</option>
                  <option value={45}>45 min before</option>
                  <option value={60}>60 min before</option>
                </select>
                <input
                  type="checkbox"
                  aria-label="Enable automated appointment reminder SMS"
                  disabled={!settings.enabled}
                  checked={settings.autoAppointmentReminder}
                  onChange={(e) =>
                    clinicActions.updateSmsAutomation(
                      { autoAppointmentReminder: e.target.checked },
                      actorRole,
                    )
                  }
                  className="h-4 w-4 accent-primary cursor-pointer"
                />
              </div>
            </div>

            {/* 3. Live Digital Queue Position Updates */}
            <div className="flex flex-col gap-3 py-3 last:pb-0 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <p className="font-semibold text-foreground">
                  Automated Digital Queue Position Updates
                </p>
                <p className="text-muted-foreground">
                  Notify waiting patients via SMS on QR arrival check-in and whenever Dr. Sriindhuja
                  C advances the queue.
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <select
                  aria-label="Number of upcoming queue patients to notify"
                  disabled={!settings.enabled || !settings.autoQueuePositionUpdates}
                  value={settings.notifyTopNInQueue}
                  onChange={(e) =>
                    clinicActions.updateSmsAutomation(
                      { notifyTopNInQueue: Number(e.target.value) },
                      actorRole,
                    )
                  }
                  className="h-8 rounded-[6px] border border-input bg-background px-2 text-xs text-foreground"
                >
                  <option value={1}>Next #1 only</option>
                  <option value={3}>Top 3 waiting</option>
                  <option value={5}>Top 5 waiting</option>
                </select>
                <input
                  type="checkbox"
                  aria-label="Enable automated queue position SMS updates"
                  disabled={!settings.enabled}
                  checked={settings.autoQueuePositionUpdates}
                  onChange={(e) =>
                    clinicActions.updateSmsAutomation(
                      { autoQueuePositionUpdates: e.target.checked },
                      actorRole,
                    )
                  }
                  className="h-4 w-4 accent-primary cursor-pointer"
                />
              </div>
            </div>
          </div>

          {/* Instant Operational Broadcast Triggers */}
          <div className="flex flex-wrap items-center gap-2.5 border-t border-border pt-4">
            <Button
              type="button"
              size="sm"
              disabled={sendingReminders}
              onClick={() => void handleBatchRemindersToday()}
              className="btn-mayfly whitespace-nowrap shrink-0"
            >
              <BellRing className="h-3.5 w-3.5" />
              <span>
                {sendingReminders
                  ? "Sending Reminders..."
                  : `Send Today's Reminders (${todaysActiveAppointments.length})`}
              </span>
            </Button>

            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={broadcastingQueue}
              onClick={() => void handleBroadcastLiveQueue()}
              className="whitespace-nowrap shrink-0"
            >
              <Users className="h-3.5 w-3.5 text-primary" />
              <span>
                {broadcastingQueue ? "Broadcasting..." : "Broadcast Live Queue Positions"}
              </span>
            </Button>
          </div>
        </section>

        {/* Server Provider Readiness + Verification Test Dispatch */}
        <section className="clinical-hairline-card p-5 sm:p-6 space-y-5 xl:col-span-5">
          <div className="flex items-start justify-between gap-2 border-b border-border pb-4">
            <div>
              <h2 className="flex items-center gap-2 font-display text-base font-bold text-foreground">
                <ShieldCheck className="h-4 w-4 text-primary" aria-hidden="true" />
                <span>Server Provider Configuration</span>
              </h2>
              <p className="text-xs text-muted-foreground">
                Read-only environment status. All SMS keys stay strictly on the server in{" "}
                <code className="font-mono text-[11px]">.env</code>.
              </p>
            </div>
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => void loadProviderStatus()}
              aria-label="Refresh server SMS configuration status"
              className="h-8 px-2.5 shrink-0"
            >
              <RefreshCw
                className={cn("h-3.5 w-3.5 text-primary", loadingStatus && "animate-spin")}
              />
            </Button>
          </div>

          <div className="divide-y divide-border text-xs">
            {envVars.map((item) => (
              <div
                key={item.name}
                className="flex items-center justify-between gap-3 py-2 first:pt-0 last:pb-0"
              >
                <div className="min-w-0">
                  <p className="font-mono font-semibold text-foreground">{item.name}</p>
                  <p className="truncate text-[11px] text-muted-foreground">{item.note}</p>
                </div>
                <span
                  className={cn(
                    "font-mono text-[11px] font-semibold whitespace-nowrap shrink-0",
                    item.present
                      ? "text-emerald-700 dark:text-emerald-400"
                      : "text-muted-foreground",
                  )}
                >
                  {item.present ? "Configured" : "Not Set"}
                </span>
              </div>
            ))}
          </div>

          {/* Dispatch Verification Test SMS */}
          <form
            onSubmit={(e) => void handleSendTestSms(e)}
            className="space-y-3 rounded-[10px] border border-border bg-surface/55 p-3.5"
          >
            <p className="flex items-center gap-1.5 text-xs font-semibold text-foreground">
              <Radio className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
              <span>Test SMS Route &amp; Template</span>
            </p>
            <div className="grid gap-2 sm:grid-cols-2">
              <input
                type="tel"
                value={testMobile}
                onChange={(e) => setTestMobile(e.target.value)}
                placeholder="+91 98765 43210"
                aria-label="Test recipient mobile number"
                className="h-8 rounded-[6px] border border-input bg-background px-2.5 font-mono text-xs text-foreground"
              />
              <select
                value={testEventType}
                onChange={(e) =>
                  setTestEventType(
                    e.target.value as "appointment_reminder" | "queue_position_update",
                  )
                }
                aria-label="Test SMS event template"
                className="h-8 rounded-[6px] border border-input bg-background px-2 text-xs text-foreground"
              >
                <option value="queue_position_update">Queue Position Update</option>
                <option value="appointment_reminder">Appointment Reminder</option>
              </select>
            </div>
            <Button
              type="submit"
              size="sm"
              disabled={sendingTest}
              className="btn-mayfly h-8 w-full justify-center text-xs"
            >
              <Send className="h-3.5 w-3.5" />
              <span>{sendingTest ? "Dispatching Test SMS..." : "Send Verification SMS"}</span>
            </Button>
          </form>
        </section>
      </div>

      {/* Recent SMS Dispatch Log */}
      <section className="clinical-hairline-card p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-3">
          <div>
            <h2 className="flex items-center gap-2 font-display text-base font-bold text-foreground">
              <MessageSquare className="h-4 w-4 text-primary" aria-hidden="true" />
              <span>Recent Automated SMS Dispatches ({combinedDispatchLog.length})</span>
            </h2>
            <p className="text-xs text-muted-foreground">
              Recipient numbers are automatically masked. Live carrier IDs appear once Twilio or
              HTTP SMS gateway env variables are configured.
            </p>
          </div>
          {todaysActiveAppointments.length > 0 && (
            <span className="tabular-clinical font-mono text-[11px] text-muted-foreground">
              Next Slot: {todaysActiveAppointments[0]!.token} ·{" "}
              {formatSlotRange(todaysActiveAppointments[0]!.slotTime)}
            </span>
          )}
        </div>

        {combinedDispatchLog.length === 0 ? (
          <p className="py-8 text-center text-xs text-muted-foreground">
            No SMS alerts dispatched yet in this session. Send a test SMS, check in via QR, or
            trigger today&apos;s reminders above.
          </p>
        ) : (
          <div className="divide-y divide-border text-xs">
            {combinedDispatchLog.map((entry) => (
              <div key={entry.id} className="space-y-1.5 py-3 first:pt-0 last:pb-0">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="tabular-clinical flex flex-wrap items-center gap-2 text-muted-foreground">
                    <span className="font-mono font-bold text-primary">{entry.token}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-semibold text-foreground">
                      {eventTypeLabel(entry.eventType)}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{entry.patientName}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono">{entry.maskedRecipient}</span>
                  </div>
                  <div className="tabular-clinical flex items-center gap-2 shrink-0">
                    <span
                      className={cn(
                        "inline-flex items-center gap-1 font-semibold",
                        entry.mode === "live_provider"
                          ? "text-emerald-700 dark:text-emerald-400"
                          : entry.mode === "provider_error"
                            ? "text-crimson"
                            : "text-amber-700 dark:text-amber-400",
                      )}
                    >
                      {entry.mode === "live_provider" ? (
                        <CheckCircle2 className="h-3.5 w-3.5" />
                      ) : (
                        <Clock className="h-3.5 w-3.5" />
                      )}
                      <span>
                        {entry.mode === "live_provider"
                          ? "Delivered"
                          : entry.mode === "provider_error"
                            ? "Gateway Error"
                            : "Queued (Env Pending)"}
                      </span>
                    </span>
                    <span className="font-mono text-[11px] text-muted-foreground">
                      {new Date(entry.sentAt).toLocaleTimeString("en-IN", {
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                    </span>
                  </div>
                </div>
                <p className="rounded-[8px] border border-border/80 bg-surface/50 px-3 py-2 text-foreground/90 leading-relaxed">
                  {entry.previewMessage}
                </p>
                {entry.error && <p className="text-crimson">{entry.error}</p>}
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
