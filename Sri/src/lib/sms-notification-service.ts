import { getServerIntegrationConfig } from "@/lib/env-config";

export type SmsEventType =
  "appointment_confirmation" | "appointment_reminder" | "queue_position_update" | "auth_otp";

export type OtpSmsPurpose = "signup_mobile" | "signup_email" | "password_recovery";

export interface BookingSmsPayload {
  appointmentId: string;
  patientName: string;
  patientMobile: string;
  token: string;
  date: string;
  slotTime: string;
  callChannel: "whatsapp_video" | "whatsapp_voice" | "cellular_phone";
  reason?: string | undefined;
}

export interface AppointmentReminderSmsPayload extends BookingSmsPayload {
  minutesBefore: number;
}

export interface QueuePositionSmsPayload {
  appointmentId: string;
  patientName: string;
  patientMobile: string;
  token: string;
  date: string;
  slotTime: string;
  queuePosition: number;
  estimatedWaitMinutes: number;
  currentServingToken?: string | undefined;
  checkedInViaQr?: boolean | undefined;
}

export type ClinicSmsDispatchPayload =
  | ({ eventType: "appointment_confirmation" } & BookingSmsPayload)
  | ({ eventType: "appointment_reminder" } & AppointmentReminderSmsPayload)
  | ({ eventType: "queue_position_update" } & QueuePositionSmsPayload);

export interface BookingSmsResult {
  ok: boolean;
  delivered: boolean;
  eventType: SmsEventType;
  mode: "live_provider" | "provider_pending" | "provider_error";
  provider: string;
  messageId: string;
  maskedRecipient: string;
  previewMessage: string;
  sentAt: string;
  error?: string | undefined;
}

export interface OtpDeliveryResult {
  ok: boolean;
  delivered: boolean;
  channel: "sms" | "email";
  mode: "live_provider" | "provider_pending" | "provider_error";
  provider: string;
  messageId: string;
  maskedRecipient: string;
  sentAt: string;
  error?: string | undefined;
}

export interface SmsServerDispatchLogEntry {
  messageId: string;
  eventType: SmsEventType;
  token: string;
  patientName: string;
  maskedRecipient: string;
  mode: BookingSmsResult["mode"];
  provider: string;
  previewMessage: string;
  sentAt: string;
}

export interface SmsProviderPublicStatus {
  configured: boolean;
  provider: string;
  senderId: string;
  reminderLeadMinutes: number;
  gatewayMode:
    "twilio_rest" | "fast2sms_api" | "msg91_api" | "2factor_api" | "http_gateway" | "env_pending";
  emailOtp: {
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
    MSG91_OTP_TEMPLATE_ID: boolean;
    EMAIL_PROVIDER_API_KEY: boolean;
    EMAIL_FROM: boolean;
  };
  supportedEvents: SmsEventType[];
  recentDispatches: SmsServerDispatchLogEntry[];
}

const recentServerDispatches: SmsServerDispatchLogEntry[] = [];

function recordServerDispatch(entry: SmsServerDispatchLogEntry) {
  recentServerDispatches.unshift(entry);
  if (recentServerDispatches.length > 50) {
    recentServerDispatches.length = 50;
  }
}

function formatSlotRangeServer(slotTime: string): string {
  const [hStr, mStr] = slotTime.split(":");
  const h = Number(hStr ?? 18);
  const m = Number(mStr ?? 0);
  const endMinutes = h * 60 + m + 15;
  const endH = Math.floor(endMinutes / 60);
  const endM = endMinutes % 60;
  const to12h = (hr: number, mn: number) => {
    const suffix = hr >= 12 ? "PM" : "AM";
    const h12 = hr % 12 === 0 ? 12 : hr % 12;
    return `${h12}:${String(mn).padStart(2, "0")} ${suffix}`;
  };
  return `${to12h(h, m)} - ${to12h(endH, endM)}`;
}

function formatChannelLabel(channel: BookingSmsPayload["callChannel"]): string {
  if (channel === "whatsapp_video") return "WhatsApp Video";
  if (channel === "whatsapp_voice") return "WhatsApp Voice";
  return "Phone Call";
}

export function normalizeE164IndianPhone(rawPhone: string): string {
  const stripped = rawPhone.replace(/[^\d+]/g, "");
  if (stripped.startsWith("+")) return stripped;
  const digits = stripped.replace(/\D/g, "");
  if (digits.length === 10) return `+91${digits}`;
  if (digits.length === 12 && digits.startsWith("91")) return `+${digits}`;
  return `+${digits}`;
}

export function extractIndianTenDigitPhone(rawPhone: string): string {
  const digits = rawPhone.replace(/\D/g, "");
  if (digits.length === 12 && digits.startsWith("91")) return digits.slice(2);
  if (digits.length > 10) return digits.slice(-10);
  return digits;
}

export function maskPhoneNumber(rawPhone: string): string {
  const normalized = normalizeE164IndianPhone(rawPhone);
  if (normalized.length <= 6) return normalized;
  const prefix = normalized.slice(0, 3);
  const tail = normalized.slice(-4);
  return `${prefix} ******${tail}`;
}

function maskEmailForDelivery(rawEmail: string): string {
  const trimmed = rawEmail.trim().toLowerCase();
  const atIndex = trimmed.indexOf("@");
  if (atIndex <= 1) return trimmed;
  const local = trimmed.slice(0, atIndex);
  const domain = trimmed.slice(atIndex + 1);
  return `${local.slice(0, Math.min(2, local.length))}***@${domain}`;
}

/**
 * Validates that a configured custom SMS provider gateway URL uses HTTPS
 * and does not target loopback, link-local cloud metadata, or private RFC1918 hosts.
 */
export function validateSmsGatewayUrl(rawUrl: string): { valid: boolean; reason?: string } {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    return { valid: false, reason: "Invalid SMS gateway URL format." };
  }

  if (parsed.protocol !== "https:") {
    return { valid: false, reason: "SMS gateway URL must use https://." };
  }

  const host = parsed.hostname.toLowerCase();
  const blockedExact = new Set([
    "localhost",
    "0.0.0.0",
    "::1",
    "[::1]",
    "metadata.google.internal",
    "metadata",
  ]);
  if (blockedExact.has(host) || host.endsWith(".local") || host.endsWith(".internal")) {
    return { valid: false, reason: "Loopback or metadata host is not permitted for SMS gateway." };
  }

  // Block private / link-local IPv4 ranges
  const ipv4Match = host.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
  if (ipv4Match) {
    const a = Number(ipv4Match[1]);
    const b = Number(ipv4Match[2]);
    if (
      a === 127 ||
      a === 10 ||
      a === 0 ||
      (a === 169 && b === 254) ||
      (a === 172 && b >= 16 && b <= 31) ||
      (a === 192 && b === 168) ||
      (a === 100 && b >= 64 && b <= 127)
    ) {
      return { valid: false, reason: "Private or link-local IP is not permitted for SMS gateway." };
    }
  }

  return { valid: true };
}

export function getSmsProviderPublicStatus(): SmsProviderPublicStatus {
  const config = getServerIntegrationConfig();
  const {
    provider,
    apiUrl,
    accountSid,
    senderId,
    apiKey,
    msg91OtpTemplateId,
    reminderLeadMinutes,
    configured,
  } = config.sms;
  const normalizedProvider = provider?.toLowerCase();

  let gatewayMode: SmsProviderPublicStatus["gatewayMode"] = "env_pending";
  if (normalizedProvider === "twilio" && accountSid && apiKey && senderId) {
    gatewayMode = "twilio_rest";
  } else if (normalizedProvider === "fast2sms" && apiKey) {
    gatewayMode = "fast2sms_api";
  } else if (normalizedProvider === "msg91" && apiKey) {
    gatewayMode = "msg91_api";
  } else if ((normalizedProvider === "2factor" || normalizedProvider === "2factor.in") && apiKey) {
    gatewayMode = "2factor_api";
  } else if (apiUrl && apiKey) {
    gatewayMode = "http_gateway";
  }

  return {
    configured,
    provider: normalizedProvider || "unconfigured",
    senderId,
    reminderLeadMinutes,
    gatewayMode,
    emailOtp: {
      configured: config.email.configured,
      provider: config.email.provider,
      from: config.email.from,
    },
    envReadiness: {
      SMS_PROVIDER: Boolean(provider),
      SMS_SENDER_ID: Boolean(senderId),
      SMS_OTP_API_KEY: Boolean(apiKey),
      SMS_ACCOUNT_SID: Boolean(accountSid),
      SMS_PROVIDER_API_URL: Boolean(apiUrl),
      MSG91_OTP_TEMPLATE_ID: Boolean(msg91OtpTemplateId),
      EMAIL_PROVIDER_API_KEY: Boolean(config.email.apiKey),
      EMAIL_FROM: Boolean(process.env["EMAIL_FROM"]?.trim() || process.env["RESEND_FROM"]?.trim()),
    },
    supportedEvents: [
      "auth_otp",
      "appointment_confirmation",
      "appointment_reminder",
      "queue_position_update",
    ],
    recentDispatches: recentServerDispatches.slice(0, 25),
  };
}

export function composeBookingConfirmationSms(payload: BookingSmsPayload): string {
  const slotRange = formatSlotRangeServer(payload.slotTime);
  const channel = formatChannelLabel(payload.callChannel);
  return (
    `Sri Homoeo Care: Appointment CONFIRMED for ${payload.patientName}. ` +
    `Token ${payload.token} on ${payload.date} (${slotRange} IST) via ${channel} ` +
    `with Dr. Sriindhuja C (Reg. 9496). WhatsApp Desk: +91 63854 86319.`
  );
}

export function composeAppointmentReminderSms(payload: AppointmentReminderSmsPayload): string {
  const slotRange = formatSlotRangeServer(payload.slotTime);
  const channel = formatChannelLabel(payload.callChannel);
  return (
    `Sri Homoeo Care Reminder: ${payload.patientName}, your consultation (Token ${payload.token}) ` +
    `starts in ~${payload.minutesBefore} mins (${payload.date}, ${slotRange} IST via ${channel}) ` +
    `with Dr. Sriindhuja C (Reg. 9496). Scan clinic arrival QR or stay ready on ${channel}.`
  );
}

export function composeQueuePositionUpdateSms(payload: QueuePositionSmsPayload): string {
  const servingNote = payload.currentServingToken
    ? ` Now serving ${payload.currentServingToken}.`
    : "";
  const qrPrefix = payload.checkedInViaQr ? "QR Check-In Confirmed! " : "Queue Update: ";

  if (payload.queuePosition <= 1) {
    return (
      `Sri Homoeo Care ${qrPrefix}Token ${payload.token} (${payload.patientName}) is NEXT (#1 in digital queue, ` +
      `est. wait ~${Math.max(0, payload.estimatedWaitMinutes)} min).${servingNote} ` +
      `Dr. Sriindhuja C (Reg. 9496) will call you shortly.`
    );
  }

  return (
    `Sri Homoeo Care ${qrPrefix}Token ${payload.token} (${payload.patientName}) is currently #${payload.queuePosition} ` +
    `in Dr. Sriindhuja C's digital queue (est. wait ~${payload.estimatedWaitMinutes} mins).${servingNote} ` +
    `Desk: +91 63854 86319.`
  );
}

export function composeOtpSmsBody(otpCode: string, purpose: OtpSmsPurpose): string {
  const label =
    purpose === "password_recovery" ? "password recovery" : "patient account verification";
  return (
    `Sri Homoeo Care: Your 6-digit OTP for ${label} is ${otpCode}. ` +
    `Valid for 5 minutes. Do not share this code with anyone.`
  );
}

function composeSmsBody(payload: ClinicSmsDispatchPayload): string {
  if (payload.eventType === "appointment_reminder") {
    return composeAppointmentReminderSms(payload);
  }
  if (payload.eventType === "queue_position_update") {
    return composeQueuePositionUpdateSms(payload);
  }
  return composeBookingConfirmationSms(payload);
}

interface RawSmsTransportResult {
  ok: boolean;
  delivered: boolean;
  mode: "live_provider" | "provider_pending" | "provider_error";
  provider: string;
  messageId: string;
  error?: string | undefined;
}

async function sendViaConfiguredSmsProvider(params: {
  recipientE164: string;
  message: string;
  eventType: SmsEventType;
  otpCode?: string | undefined;
  metadata?: Record<string, unknown> | undefined;
  fallbackPrefix: string;
}): Promise<RawSmsTransportResult> {
  const config = getServerIntegrationConfig();
  const { provider, apiUrl, accountSid, senderId, apiKey, fast2smsOtpRoute, msg91OtpTemplateId } =
    config.sms;
  const normalizedProvider = provider?.toLowerCase();

  // 1. Native Twilio REST API
  if (normalizedProvider === "twilio" && accountSid && apiKey && senderId) {
    try {
      const twilioUrl = `https://api.twilio.com/2010-04-01/Accounts/${encodeURIComponent(accountSid)}/Messages.json`;
      const formBody = new URLSearchParams({
        To: params.recipientE164,
        From: senderId,
        Body: params.message,
      });
      const authHeader = `Basic ${Buffer.from(`${accountSid}:${apiKey}`).toString("base64")}`;

      const response = await fetch(twilioUrl, {
        method: "POST",
        headers: {
          Authorization: authHeader,
          "Content-Type": "application/x-www-form-urlencoded",
        },
        body: formBody.toString(),
        signal: AbortSignal.timeout(12_000),
      });
      const data = (await response.json().catch(() => ({}))) as { sid?: string; message?: string };
      if (!response.ok) {
        return {
          ok: false,
          delivered: false,
          mode: "provider_error",
          provider: "twilio",
          messageId: `SMS-ERR-${Date.now()}`,
          error: data.message ?? `Twilio responded with HTTP ${response.status}.`,
        };
      }
      return {
        ok: true,
        delivered: true,
        mode: "live_provider",
        provider: "twilio",
        messageId: data.sid ?? `TW-${Date.now()}`,
      };
    } catch (err) {
      return {
        ok: false,
        delivered: false,
        mode: "provider_error",
        provider: "twilio",
        messageId: `SMS-ERR-${Date.now()}`,
        error: err instanceof Error ? err.message : "Network error reaching Twilio.",
      };
    }
  }

  // 2. Native Fast2SMS (India — supports instant OTP route & Quick SMS route)
  if (normalizedProvider === "fast2sms" && apiKey) {
    const numbers = extractIndianTenDigitPhone(params.recipientE164);
    if (numbers.length !== 10) {
      return {
        ok: false,
        delivered: false,
        mode: "provider_error",
        provider: "fast2sms",
        messageId: `SMS-ERR-${Date.now()}`,
        error: "Fast2SMS requires a 10-digit Indian mobile number.",
      };
    }
    try {
      const endpoint = apiUrl || "https://www.fast2sms.com/dev/bulkV2";
      const urlCheck = validateSmsGatewayUrl(endpoint);
      if (!urlCheck.valid) {
        return {
          ok: false,
          delivered: false,
          mode: "provider_error",
          provider: "fast2sms",
          messageId: `SMS-ERR-${Date.now()}`,
          error: urlCheck.reason ?? "Blocked SMS gateway URL.",
        };
      }

      const fast2smsBody =
        params.otpCode && fast2smsOtpRoute === "otp"
          ? {
              route: "otp",
              variables_values: params.otpCode,
              flash: "0",
              numbers,
            }
          : {
              route: "q",
              message: params.message,
              language: "english",
              flash: "0",
              numbers,
            };

      const response = await fetch(endpoint, {
        method: "POST",
        headers: {
          authorization: apiKey,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(fast2smsBody),
        signal: AbortSignal.timeout(12_000),
      });
      const data = (await response.json().catch(() => ({}))) as {
        return?: boolean;
        request_id?: string;
        message?: string | string[];
      };

      if (!response.ok || data.return === false) {
        const msg = Array.isArray(data.message) ? data.message.join("; ") : data.message;
        return {
          ok: false,
          delivered: false,
          mode: "provider_error",
          provider: "fast2sms",
          messageId: `SMS-ERR-${Date.now()}`,
          error: msg ?? `Fast2SMS responded with HTTP ${response.status}.`,
        };
      }
      return {
        ok: true,
        delivered: true,
        mode: "live_provider",
        provider: "fast2sms",
        messageId: data.request_id ?? `F2S-${Date.now()}`,
      };
    } catch (err) {
      return {
        ok: false,
        delivered: false,
        mode: "provider_error",
        provider: "fast2sms",
        messageId: `SMS-ERR-${Date.now()}`,
        error: err instanceof Error ? err.message : "Network error reaching Fast2SMS.",
      };
    }
  }

  // 3. Native MSG91 (India — OTP API v5 + Flow API v5)
  if (normalizedProvider === "msg91" && apiKey) {
    const mobileDigits = params.recipientE164.replace(/\D/g, "");
    try {
      const endpoint = params.otpCode
        ? "https://control.msg91.com/api/v5/otp"
        : apiUrl || "https://control.msg91.com/api/v5/flow/";
      const urlCheck = validateSmsGatewayUrl(endpoint);
      if (!urlCheck.valid) {
        return {
          ok: false,
          delivered: false,
          mode: "provider_error",
          provider: "msg91",
          messageId: `SMS-ERR-${Date.now()}`,
          error: urlCheck.reason ?? "Blocked SMS gateway URL.",
        };
      }

      const payloadBody = params.otpCode
        ? {
            mobile: mobileDigits,
            otp: params.otpCode,
            ...(msg91OtpTemplateId ? { template_id: msg91OtpTemplateId } : {}),
          }
        : {
            ...(msg91OtpTemplateId ? { template_id: msg91OtpTemplateId } : {}),
            sender: senderId,
            short_url: "0",
            recipients: [
              {
                mobiles: mobileDigits,
                message: params.message,
              },
            ],
          };

      const response = await fetch(endpoint, {
        method: "POST",
        headers: {
          authkey: apiKey,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(payloadBody),
        signal: AbortSignal.timeout(12_000),
      });
      const data = (await response.json().catch(() => ({}))) as {
        type?: string;
        request_id?: string;
        message?: string;
      };
      if (!response.ok || data.type === "error") {
        return {
          ok: false,
          delivered: false,
          mode: "provider_error",
          provider: "msg91",
          messageId: `SMS-ERR-${Date.now()}`,
          error: data.message ?? `MSG91 responded with HTTP ${response.status}.`,
        };
      }
      return {
        ok: true,
        delivered: true,
        mode: "live_provider",
        provider: "msg91",
        messageId: data.request_id ?? `MSG91-${Date.now()}`,
      };
    } catch (err) {
      return {
        ok: false,
        delivered: false,
        mode: "provider_error",
        provider: "msg91",
        messageId: `SMS-ERR-${Date.now()}`,
        error: err instanceof Error ? err.message : "Network error reaching MSG91.",
      };
    }
  }

  // 3b. Native 2Factor.in (India — Custom OTP SMS + Transactional SMS API v1)
  if ((normalizedProvider === "2factor" || normalizedProvider === "2factor.in") && apiKey) {
    const mobileDigits = params.recipientE164.replace(/\D/g, "");
    const tenDigitMobile = mobileDigits.slice(-10);
    if (tenDigitMobile.length < 10) {
      return {
        ok: false,
        delivered: false,
        mode: "provider_error",
        provider: "2factor",
        messageId: `SMS-ERR-${Date.now()}`,
        error: "2Factor.in requires a valid 10-digit Indian mobile number.",
      };
    }

    try {
      let response: Response;
      if (params.otpCode) {
        const otpTemplate = process.env["TWOFACTOR_OTP_TEMPLATE"]?.trim();
        const templateSegment = otpTemplate ? `/${encodeURIComponent(otpTemplate)}` : "";
        const endpoint = `https://2factor.in/API/V1/${encodeURIComponent(apiKey)}/SMS/${encodeURIComponent(params.recipientE164)}/${encodeURIComponent(params.otpCode)}${templateSegment}`;
        response = await fetch(endpoint, {
          method: "GET",
          signal: AbortSignal.timeout(12_000),
        });
      } else {
        const endpoint = `https://2factor.in/API/V1/${encodeURIComponent(apiKey)}/ADDON_SERVICES/SEND/TSMS`;
        response = await fetch(endpoint, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            From: senderId,
            To: tenDigitMobile,
            Msg: params.message,
          }),
          signal: AbortSignal.timeout(12_000),
        });
      }

      const data = (await response.json().catch(() => ({}))) as {
        Status?: string;
        Details?: string;
      };
      if (!response.ok || data.Status?.toLowerCase() !== "success") {
        return {
          ok: false,
          delivered: false,
          mode: "provider_error",
          provider: "2factor",
          messageId: `SMS-ERR-${Date.now()}`,
          error: data.Details ?? `2Factor.in responded with HTTP ${response.status}.`,
        };
      }
      return {
        ok: true,
        delivered: true,
        mode: "live_provider",
        provider: "2factor",
        messageId: data.Details ?? `2FACTOR-${Date.now()}`,
      };
    } catch {
      return {
        ok: false,
        delivered: false,
        mode: "provider_error",
        provider: "2factor",
        messageId: `SMS-ERR-${Date.now()}`,
        error: "Network error reaching 2Factor.in SMS gateway.",
      };
    }
  }

  // 4. Validated Custom HTTPS SMS Gateway
  if (apiUrl && apiKey) {
    const urlCheck = validateSmsGatewayUrl(apiUrl);
    if (!urlCheck.valid) {
      return {
        ok: false,
        delivered: false,
        mode: "provider_error",
        provider: normalizedProvider || "custom_sms_gateway",
        messageId: `SMS-ERR-${Date.now()}`,
        error: urlCheck.reason ?? "Blocked SMS gateway URL.",
      };
    }

    try {
      const response = await fetch(apiUrl, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${apiKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          to: params.recipientE164,
          senderId,
          message: params.message,
          template: params.eventType,
          ...(params.metadata ? { metadata: params.metadata } : {}),
        }),
        signal: AbortSignal.timeout(12_000),
      });
      const data = (await response.json().catch(() => ({}))) as {
        id?: string;
        messageId?: string;
        request_id?: string;
        error?: string;
      };
      if (!response.ok) {
        return {
          ok: false,
          delivered: false,
          mode: "provider_error",
          provider: normalizedProvider || "custom_sms_gateway",
          messageId: `SMS-ERR-${Date.now()}`,
          error: data.error ?? `SMS gateway responded with HTTP ${response.status}.`,
        };
      }
      return {
        ok: true,
        delivered: true,
        mode: "live_provider",
        provider: normalizedProvider || "custom_sms_gateway",
        messageId: data.messageId ?? data.request_id ?? data.id ?? `SMS-${Date.now()}`,
      };
    } catch (err) {
      return {
        ok: false,
        delivered: false,
        mode: "provider_error",
        provider: normalizedProvider || "custom_sms_gateway",
        messageId: `SMS-ERR-${Date.now()}`,
        error: err instanceof Error ? err.message : "Network error reaching SMS gateway.",
      };
    }
  }

  // 5. No live SMS credentials configured yet — structured pending fallback
  return {
    ok: true,
    delivered: false,
    mode: "provider_pending",
    provider: normalizedProvider || "configured_via_env",
    messageId: `${params.fallbackPrefix}-${Date.now().toString().slice(-6)}`,
  };
}

/**
 * Dispatches an automated clinic SMS (booking confirmation, appointment reminder, or
 * live queue position update) through the server-configured SMS provider
 * (Twilio, Fast2SMS, MSG91, or validated custom HTTPS gateway).
 */
export async function dispatchClinicSms(
  payload: ClinicSmsDispatchPayload,
): Promise<BookingSmsResult> {
  const recipient = normalizeE164IndianPhone(payload.patientMobile);
  const maskedRecipient = maskPhoneNumber(recipient);
  const message = composeSmsBody(payload);
  const sentAt = new Date().toISOString();

  const fallbackPrefix =
    payload.eventType === "queue_position_update"
      ? `SMS-QPOS-${payload.token}`
      : payload.eventType === "appointment_reminder"
        ? `SMS-REM-${payload.token}`
        : `SMS-QUEUED-${payload.token}`;

  const transport = await sendViaConfiguredSmsProvider({
    recipientE164: recipient,
    message,
    eventType: payload.eventType,
    fallbackPrefix,
    metadata: {
      appointmentId: payload.appointmentId,
      token: payload.token,
      date: payload.date,
      slotTime: payload.slotTime,
      ...(payload.eventType === "queue_position_update"
        ? {
            queuePosition: payload.queuePosition,
            estimatedWaitMinutes: payload.estimatedWaitMinutes,
          }
        : {}),
      ...(payload.eventType === "appointment_reminder"
        ? { minutesBefore: payload.minutesBefore }
        : {}),
    },
  });

  const result: BookingSmsResult = {
    ok: transport.ok,
    delivered: transport.delivered,
    eventType: payload.eventType,
    mode: transport.mode,
    provider: transport.provider,
    messageId: transport.messageId,
    maskedRecipient,
    previewMessage: message,
    sentAt,
    ...(transport.error ? { error: transport.error } : {}),
  };

  recordServerDispatch({
    messageId: result.messageId,
    eventType: payload.eventType,
    token: payload.token,
    patientName: payload.patientName,
    maskedRecipient,
    mode: result.mode,
    provider: result.provider,
    previewMessage: message,
    sentAt,
  });

  return result;
}

/**
 * Dispatches a 6-digit authentication OTP SMS through the configured provider
 * (Twilio, Fast2SMS OTP route, MSG91 OTP API, or custom HTTPS gateway).
 * Never logs the plaintext OTP code into server dispatch history.
 */
export async function dispatchOtpSms(params: {
  recipientPhone: string;
  otpCode: string;
  purpose: OtpSmsPurpose;
}): Promise<OtpDeliveryResult> {
  const recipientE164 = normalizeE164IndianPhone(params.recipientPhone);
  const maskedRecipient = maskPhoneNumber(recipientE164);
  const message = composeOtpSmsBody(params.otpCode, params.purpose);
  const sentAt = new Date().toISOString();

  const transport = await sendViaConfiguredSmsProvider({
    recipientE164,
    message,
    eventType: "auth_otp",
    otpCode: params.otpCode,
    fallbackPrefix: "SMS-OTP",
    metadata: { purpose: params.purpose },
  });

  const purposeLabel =
    params.purpose === "password_recovery" ? "Password Recovery OTP" : "Patient Sign-Up OTP";
  recordServerDispatch({
    messageId: transport.messageId,
    eventType: "auth_otp",
    token: "OTP-SMS",
    patientName: purposeLabel,
    maskedRecipient,
    mode: transport.mode,
    provider: transport.provider,
    previewMessage: `Sri Homoeo Care ${purposeLabel} dispatched (6-digit code redacted for security).`,
    sentAt,
  });

  return {
    ok: transport.ok,
    delivered: transport.delivered,
    channel: "sms",
    mode: transport.mode,
    provider: transport.provider,
    messageId: transport.messageId,
    maskedRecipient,
    sentAt,
    ...(transport.error ? { error: transport.error } : {}),
  };
}

/**
 * Dispatches a 6-digit authentication OTP Email via Resend API when EMAIL_PROVIDER_API_KEY
 * is configured, or returns a clean `provider_pending` status for sandbox preview.
 */
export async function dispatchOtpEmail(params: {
  recipientEmail: string;
  otpCode: string;
  purpose: OtpSmsPurpose;
}): Promise<OtpDeliveryResult> {
  const config = getServerIntegrationConfig();
  const recipient = params.recipientEmail.trim().toLowerCase();
  const maskedRecipient = maskEmailForDelivery(recipient);
  const sentAt = new Date().toISOString();

  if (!config.email.configured || !config.email.apiKey) {
    return {
      ok: true,
      delivered: false,
      channel: "email",
      mode: "provider_pending",
      provider: "resend_env_pending",
      messageId: `EMAIL-OTP-${Date.now().toString().slice(-6)}`,
      maskedRecipient,
      sentAt,
    };
  }

  const purposeTitle =
    params.purpose === "password_recovery"
      ? "Password Recovery Verification Code"
      : "Patient Account Verification Code";

  const textBody =
    `Sri Homoeo Care — ${purposeTitle}\n\n` +
    `Your 6-digit verification code is: ${params.otpCode}\n\n` +
    `This code expires in 5 minutes and can only be used once.\n` +
    `If you did not request this code, please ignore this email.\n\n` +
    `Sri Homoeo Care · Dr. Sriindhuja C (BHMS, M.Sc. Psy · Reg. 9496)`;

  const htmlBody = [
    `<div style="font-family:Inter,Arial,sans-serif;max-width:520px;margin:0 auto;padding:24px;color:#1f2937;background:#ffffff;border:1px solid #e5e7eb;border-radius:10px;">`,
    `<p style="margin:0 0 8px;font-size:12px;font-weight:700;letter-spacing:0.08em;color:#064522;text-transform:uppercase;">Sri Homoeo Care</p>`,
    `<h2 style="margin:0 0 12px;font-size:18px;color:#111827;">${purposeTitle}</h2>`,
    `<p style="margin:0 0 16px;font-size:14px;line-height:1.5;color:#4b5563;">Use the 6-digit verification code below to complete your request. It is valid for <strong>5 minutes</strong>.</p>`,
    `<div style="margin:16px 0;padding:16px;text-align:center;background:#fbf9f0;border:1px solid #e8d49b;border-radius:8px;font-family:monospace;font-size:28px;font-weight:700;letter-spacing:0.3em;color:#064522;">${params.otpCode}</div>`,
    `<p style="margin:16px 0 0;font-size:12px;color:#6b7280;">Do not share this code with anyone. Clinic staff will never ask you for your OTP.</p>`,
    `</div>`,
  ].join("");

  try {
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${config.email.apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: config.email.from,
        to: [recipient],
        subject: `Sri Homoeo Care — ${purposeTitle}`,
        text: textBody,
        html: htmlBody,
      }),
      signal: AbortSignal.timeout(12_000),
    });

    const data = (await response.json().catch(() => ({}))) as {
      id?: string;
      message?: string;
      error?: { message?: string };
    };

    if (!response.ok) {
      return {
        ok: false,
        delivered: false,
        channel: "email",
        mode: "provider_error",
        provider: config.email.provider,
        messageId: `EMAIL-ERR-${Date.now()}`,
        maskedRecipient,
        sentAt,
        error:
          data.error?.message ??
          data.message ??
          `Email provider responded with HTTP ${response.status}.`,
      };
    }

    return {
      ok: true,
      delivered: true,
      channel: "email",
      mode: "live_provider",
      provider: config.email.provider,
      messageId: data.id ?? `RESEND-${Date.now()}`,
      maskedRecipient,
      sentAt,
    };
  } catch (err) {
    return {
      ok: false,
      delivered: false,
      channel: "email",
      mode: "provider_error",
      provider: config.email.provider,
      messageId: `EMAIL-ERR-${Date.now()}`,
      maskedRecipient,
      sentAt,
      error: err instanceof Error ? err.message : "Network error reaching Email OTP provider.",
    };
  }
}

/**
 * Backwards-compatible wrapper for booking confirmation SMS dispatches.
 */
export async function sendBookingConfirmationSms(
  payload: BookingSmsPayload,
): Promise<BookingSmsResult> {
  return dispatchClinicSms({
    eventType: "appointment_confirmation",
    ...payload,
  });
}
