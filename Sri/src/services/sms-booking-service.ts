import { toast } from "sonner";
import {
  clinicActions,
  computeLiveQueuePosition,
  type AppointmentEntity,
  type SmsAutomationSettings,
} from "@/lib/clinic-store";
import { getServerAuthHeaders } from "@/services/clinic-sync-service";

export type SmsEventType =
  "appointment_confirmation" | "appointment_reminder" | "queue_position_update" | "auth_otp";

export interface SmsConfirmationDispatchResponse {
  ok: boolean;
  delivered: boolean;
  eventType?: SmsEventType | undefined;
  mode: "live_provider" | "provider_pending" | "provider_error";
  provider: string;
  messageId: string;
  maskedRecipient: string;
  previewMessage: string;
  sentAt: string;
  error?: string | undefined;
}

export interface SmsProviderConfigStatusResponse {
  ok: boolean;
  configured: boolean;
  provider: string;
  senderId: string;
  reminderLeadMinutes: number;
  gatewayMode:
    "twilio_rest" | "fast2sms_api" | "msg91_api" | "2factor_api" | "http_gateway" | "env_pending";
  emailOtp?: {
    configured: boolean;
    provider: string;
    from: string;
  };
  envReadiness: {
    SMS_PROVIDER: boolean;
    SMS_SENDER_ID: boolean;
    SMS_OTP_API_KEY: boolean;
    SMS_ACCOUNT_SID: boolean;
    SMS_PROVIDER_API_URL: boolean;
    MSG91_OTP_TEMPLATE_ID?: boolean;
    EMAIL_PROVIDER_API_KEY?: boolean;
    EMAIL_FROM?: boolean;
  };
  supportedEvents: SmsEventType[];
  recentDispatches: {
    messageId: string;
    eventType: SmsEventType;
    token: string;
    patientName: string;
    maskedRecipient: string;
    mode: "live_provider" | "provider_pending" | "provider_error";
    provider: string;
    previewMessage: string;
    sentAt: string;
  }[];
}

const REMINDER_SENT_STORAGE_KEY = "shc_sms_reminders_sent_v1";

function loadSentReminderKeys(): Set<string> {
  if (typeof window === "undefined") return new Set();
  try {
    const raw = window.localStorage.getItem(REMINDER_SENT_STORAGE_KEY);
    if (!raw) return new Set();
    const parsed = JSON.parse(raw) as string[];
    return new Set(Array.isArray(parsed) ? parsed : []);
  } catch {
    return new Set();
  }
}

function markReminderSent(key: string) {
  if (typeof window === "undefined") return;
  try {
    const keys = loadSentReminderKeys();
    keys.add(key);
    window.localStorage.setItem(
      REMINDER_SENT_STORAGE_KEY,
      JSON.stringify(Array.from(keys).slice(-100)),
    );
  } catch {
    // Ignore storage quota errors
  }
}

function recordDispatchToClinicStore(
  eventType: SmsEventType,
  appointment: AppointmentEntity,
  data: SmsConfirmationDispatchResponse,
) {
  clinicActions.recordSmsDispatch({
    id: data.messageId || `sms-${Date.now()}`,
    eventType,
    appointmentId: appointment.id,
    token: appointment.token,
    patientName: appointment.patientName,
    maskedRecipient: data.maskedRecipient,
    mode: data.mode,
    provider: data.provider,
    previewMessage: data.previewMessage,
    sentAt: data.sentAt,
    error: data.error,
  });
}

/**
 * Fetches read-only SMS provider configuration status from the server route.
 * Never returns API keys or credentials.
 */
export async function fetchSmsProviderStatus(): Promise<SmsProviderConfigStatusResponse | null> {
  try {
    const response = await fetch("/api/notifications/sms-config", {
      method: "GET",
      credentials: "same-origin",
      headers: { Accept: "application/json", ...getServerAuthHeaders(false) },
    });
    if (!response.ok) return null;
    return (await response.json()) as SmsProviderConfigStatusResponse;
  } catch {
    return null;
  }
}

/**
 * Automatically triggers a confirmation SMS through the backend SMS provider route
 * right after an appointment is successfully scheduled.
 */
export async function triggerAppointmentConfirmationSms(
  appointment: AppointmentEntity,
  options?: { silentToast?: boolean },
): Promise<SmsConfirmationDispatchResponse | null> {
  const settings = clinicActions.getState().smsAutomation;
  if (!settings.enabled || !settings.autoBookingConfirmation) {
    return null;
  }

  try {
    const response = await fetch("/api/notifications/sms-dispatch", {
      method: "POST",
      credentials: "same-origin",
      headers: getServerAuthHeaders(true),
      body: JSON.stringify({
        eventType: "appointment_confirmation",
        appointmentId: appointment.id,
        patientName: appointment.patientName,
        patientMobile: appointment.patientMobile,
        token: appointment.token,
        date: appointment.date,
        slotTime: appointment.slotTime,
        callChannel: appointment.callChannel,
        reason: appointment.reason,
      }),
    });

    const data = (await response
      .json()
      .catch(() => null)) as SmsConfirmationDispatchResponse | null;
    if (!data) return null;

    recordDispatchToClinicStore("appointment_confirmation", appointment, data);

    if (!options?.silentToast) {
      if (data.delivered && data.mode === "live_provider") {
        toast.success("Confirmation SMS Sent", {
          description: `Sent to ${data.maskedRecipient} for Token ${appointment.token} (${appointment.date}).`,
        });
      } else if (data.ok && data.mode === "provider_pending") {
        toast.info("Automated SMS Confirmation Queued", {
          description: `Prepared for ${data.maskedRecipient} (${appointment.token}). Live carrier delivery activates once SMS provider env keys are configured.`,
        });
      } else if (!data.ok) {
        toast.warning("SMS Confirmation Delayed", {
          description: data.error ?? "Appointment confirmed, but SMS gateway could not be reached.",
        });
      }
    }

    return data;
  } catch {
    return null;
  }
}

/**
 * Sends an automated appointment reminder SMS ahead of the scheduled evening slot.
 */
export async function triggerAppointmentReminderSms(
  appointment: AppointmentEntity,
  minutesBefore = 30,
  options?: { silentToast?: boolean },
): Promise<SmsConfirmationDispatchResponse | null> {
  try {
    const response = await fetch("/api/notifications/sms-dispatch", {
      method: "POST",
      credentials: "same-origin",
      headers: getServerAuthHeaders(true),
      body: JSON.stringify({
        eventType: "appointment_reminder",
        appointmentId: appointment.id,
        patientName: appointment.patientName,
        patientMobile: appointment.patientMobile,
        token: appointment.token,
        date: appointment.date,
        slotTime: appointment.slotTime,
        callChannel: appointment.callChannel,
        minutesBefore: Math.max(5, Math.min(180, Math.round(minutesBefore))),
        reason: appointment.reason,
      }),
    });

    const data = (await response
      .json()
      .catch(() => null)) as SmsConfirmationDispatchResponse | null;
    if (!data) return null;

    recordDispatchToClinicStore("appointment_reminder", appointment, data);

    if (!options?.silentToast) {
      if (data.delivered && data.mode === "live_provider") {
        toast.success("Appointment Reminder SMS Sent", {
          description: `Sent to ${data.maskedRecipient} for ${appointment.token} (${minutesBefore} min prior).`,
        });
      } else if (data.ok && data.mode === "provider_pending") {
        toast.info("Appointment Reminder SMS Queued", {
          description: `Prepared for ${data.maskedRecipient} (${appointment.token}) via server SMS route.`,
        });
      } else if (!data.ok) {
        toast.warning("Reminder SMS Delayed", {
          description: data.error ?? "Unable to reach configured SMS gateway.",
        });
      }
    }

    return data;
  } catch {
    return null;
  }
}

/**
 * Sends a live digital queue position & estimated wait time SMS to a patient's mobile.
 */
export async function triggerQueuePositionUpdateSms(
  appointment: AppointmentEntity,
  queuePosition: number,
  estimatedWaitMinutes: number,
  currentServingToken?: string,
  options?: { checkedInViaQr?: boolean; silentToast?: boolean },
): Promise<SmsConfirmationDispatchResponse | null> {
  try {
    const response = await fetch("/api/notifications/sms-dispatch", {
      method: "POST",
      credentials: "same-origin",
      headers: getServerAuthHeaders(true),
      body: JSON.stringify({
        eventType: "queue_position_update",
        appointmentId: appointment.id,
        patientName: appointment.patientName,
        patientMobile: appointment.patientMobile,
        token: appointment.token,
        date: appointment.date,
        slotTime: appointment.slotTime,
        queuePosition: Math.max(1, Math.min(50, Math.round(queuePosition))),
        estimatedWaitMinutes: Math.max(0, Math.min(240, Math.round(estimatedWaitMinutes))),
        ...(currentServingToken ? { currentServingToken } : {}),
        ...(options?.checkedInViaQr ? { checkedInViaQr: true } : {}),
      }),
    });

    const data = (await response
      .json()
      .catch(() => null)) as SmsConfirmationDispatchResponse | null;
    if (!data) return null;

    recordDispatchToClinicStore("queue_position_update", appointment, data);

    if (!options?.silentToast) {
      if (data.delivered && data.mode === "live_provider") {
        toast.success(`Queue Position SMS Sent (#${queuePosition})`, {
          description: `Notified ${appointment.patientName} (${data.maskedRecipient}) · ~${estimatedWaitMinutes} min wait.`,
        });
      } else if (data.ok && data.mode === "provider_pending") {
        toast.info(`Queue Update SMS Prepared (#${queuePosition})`, {
          description: `Token ${appointment.token} (${data.maskedRecipient}) · ~${estimatedWaitMinutes} min wait.`,
        });
      } else if (!data.ok) {
        toast.warning("Queue SMS Failed", {
          description: data.error ?? "Could not dispatch queue update SMS.",
        });
      }
    }

    return data;
  } catch {
    return null;
  }
}

/**
 * Automatically broadcasts updated queue position SMS notifications to the top N waiting
 * patients whenever the doctor advances the digital queue (start / complete / no-show).
 */
export async function notifyWaitingQueuePositionsSms(
  appointments: AppointmentEntity[],
  date: string,
  options?: { force?: boolean; silentToast?: boolean },
): Promise<number> {
  const settings = clinicActions.getState().smsAutomation;
  if (!options?.force && (!settings.enabled || !settings.autoQueuePositionUpdates)) {
    return 0;
  }

  const waiting = appointments
    .filter((a) => a.date === date && (a.status === "Waiting" || a.status === "Booked"))
    .sort((a, b) => {
      const aW = a.status === "Waiting" ? 0 : 1;
      const bW = b.status === "Waiting" ? 0 : 1;
      if (aW !== bW) return aW - bW;
      if (a.checkedInAt && b.checkedInAt) {
        const cmp = a.checkedInAt.localeCompare(b.checkedInAt);
        if (cmp !== 0) return cmp;
      }
      return a.slotTime.localeCompare(b.slotTime);
    })
    .slice(0, Math.max(1, settings.notifyTopNInQueue));

  let dispatched = 0;
  for (const appt of waiting) {
    const info = computeLiveQueuePosition(appointments, appt.id, date);
    if (info.position >= 1) {
      const res = await triggerQueuePositionUpdateSms(
        appt,
        info.position,
        info.estimatedWaitMinutes,
        info.currentServingToken,
        { silentToast: true },
      );
      if (res?.ok) dispatched++;
    }
  }

  if (dispatched > 0 && !options?.silentToast) {
    toast.info(`Queue Position SMS Updates Dispatched (${dispatched})`, {
      description: `Updated the next ${dispatched} patient(s) in today's digital queue.`,
    });
  }
  return dispatched;
}

/**
 * Background scheduler that checks upcoming consultations every 60 seconds and
 * automatically triggers appointment reminder SMS when an appointment enters the
 * configured reminder lead window (default 30 min prior in IST).
 */
export function startBackgroundSmsReminderService(
  getAppointments: () => AppointmentEntity[],
  getSettings: () => SmsAutomationSettings,
): () => void {
  if (typeof window === "undefined") return () => {};

  const evaluate = () => {
    const settings = getSettings();
    if (!settings.enabled || !settings.autoAppointmentReminder) return;

    const sentKeys = loadSentReminderKeys();
    const nowMs = Date.now();
    const leadMs = settings.reminderLeadMinutes * 60_000;

    for (const appt of getAppointments()) {
      if (appt.status !== "Booked" && appt.status !== "Waiting" && appt.status !== "Rescheduled") {
        continue;
      }

      const dedupeKey = `${appt.id}::${appt.date}::${appt.slotTime}`;
      if (sentKeys.has(dedupeKey)) continue;

      const slotStartMs = Date.parse(`${appt.date}T${appt.slotTime}:00+05:30`);
      if (Number.isNaN(slotStartMs)) continue;

      const diffMs = slotStartMs - nowMs;
      if (diffMs > 0 && diffMs <= leadMs) {
        markReminderSent(dedupeKey);
        const minsRemaining = Math.max(5, Math.round(diffMs / 60_000));
        void triggerAppointmentReminderSms(appt, minsRemaining, { silentToast: true });
      }
    }
  };

  evaluate();
  const intervalId = window.setInterval(evaluate, 60_000);
  return () => window.clearInterval(intervalId);
}
