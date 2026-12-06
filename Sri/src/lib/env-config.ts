/**
 * Centralized Server-Side Integration Environment Configuration
 *
 * All external service credentials are read strictly from server-side `process.env`.
 * Leave keys unset during local preview — every module automatically falls back
 * gracefully until live credentials are supplied in `.env` or deployment Secrets.
 */

function readServerEnv(name: string): string | undefined {
  if (typeof process === "undefined" || !process.env) return undefined;
  const val = process.env[name]?.trim();
  return val && val.length > 0 ? val : undefined;
}

export function getServerIntegrationConfig() {
  const databaseUrl = readServerEnv("DATABASE_URL");
  const sqlHost = readServerEnv("SQL_HOST") ?? readServerEnv("PGHOST");
  const sqlDbName = readServerEnv("SQL_DB_NAME") ?? readServerEnv("PGDATABASE");
  const sqlUser = readServerEnv("SQL_USER") ?? readServerEnv("PGUSER");
  const sqlPassword = readServerEnv("SQL_PASSWORD") ?? readServerEnv("PGPASSWORD");
  const sqlConfigured = Boolean(databaseUrl || (sqlHost && sqlDbName && sqlUser && sqlPassword));
  const whatsappToken = readServerEnv("WHATSAPP_CLOUD_API_TOKEN");
  const whatsappPhoneId = readServerEnv("WHATSAPP_PHONE_NUMBER_ID");
  const fast2smsApiKey = readServerEnv("FAST2SMS_API_KEY");
  const smsProvider = readServerEnv("SMS_PROVIDER") ?? (fast2smsApiKey ? "fast2sms" : undefined);
  const smsProviderApiUrl = readServerEnv("SMS_PROVIDER_API_URL");
  const smsAccountSid = readServerEnv("SMS_ACCOUNT_SID");
  const smsSenderId = readServerEnv("SMS_SENDER_ID") ?? "SRIHMC";
  const smsOtpKey =
    fast2smsApiKey ?? readServerEnv("SMS_OTP_API_KEY") ?? readServerEnv("SMS_PROVIDER_API_KEY");
  const fast2smsOtpRoute = readServerEnv("FAST2SMS_OTP_ROUTE")?.toLowerCase() === "q" ? "q" : "otp";
  const msg91OtpTemplateId = readServerEnv("MSG91_OTP_TEMPLATE_ID");
  const rawLeadMins = Number(readServerEnv("SMS_REMINDER_LEAD_MINUTES") ?? "30");
  const smsReminderLeadMinutes =
    Number.isFinite(rawLeadMins) && rawLeadMins >= 5 && rawLeadMins <= 180
      ? Math.round(rawLeadMins)
      : 30;
  const emailProvider = readServerEnv("EMAIL_PROVIDER") ?? "resend";
  const emailFrom =
    readServerEnv("EMAIL_FROM") ??
    readServerEnv("RESEND_FROM") ??
    "Sri Homoeo Care <onboarding@resend.dev>";
  const emailApiKey = readServerEnv("RESEND_API_KEY") ?? readServerEnv("EMAIL_PROVIDER_API_KEY");
  const razorpayKeyId = readServerEnv("RAZORPAY_KEY_ID");
  const razorpayKeySecret = readServerEnv("RAZORPAY_KEY_SECRET");
  const razorpayKeyMode: "live" | "test" | "unconfigured" =
    !razorpayKeyId || !razorpayKeySecret
      ? "unconfigured"
      : razorpayKeyId.startsWith("rzp_live_")
        ? "live"
        : "test";
  const googleMapsApiKey = readServerEnv("GOOGLE_MAPS_API_KEY");
  const googleFitClientId = readServerEnv("GOOGLE_FIT_CLIENT_ID");
  const googleFitClientSecret = readServerEnv("GOOGLE_FIT_CLIENT_SECRET");
  const vapidPublicKey = readServerEnv("VAPID_PUBLIC_KEY");
  const vapidPrivateKey = readServerEnv("VAPID_PRIVATE_KEY");

  const normalizedSmsProvider = smsProvider?.toLowerCase();
  const smsConfigured = Boolean(
    smsOtpKey &&
    ((normalizedSmsProvider === "twilio" && smsAccountSid) ||
      normalizedSmsProvider === "fast2sms" ||
      normalizedSmsProvider === "msg91" ||
      normalizedSmsProvider === "2factor" ||
      normalizedSmsProvider === "2factor.in" ||
      smsProviderApiUrl),
  );

  return {
    database: {
      host: sqlHost,
      name: sqlDbName,
      configured: sqlConfigured,
    },
    whatsapp: {
      token: whatsappToken,
      phoneNumberId: whatsappPhoneId,
      configured: Boolean(whatsappToken && whatsappPhoneId),
    },
    sms: {
      provider: smsProvider,
      apiUrl: smsProviderApiUrl,
      accountSid: smsAccountSid,
      senderId: smsSenderId,
      apiKey: smsOtpKey,
      fast2smsOtpRoute,
      msg91OtpTemplateId,
      reminderLeadMinutes: smsReminderLeadMinutes,
      configured: smsConfigured,
    },
    smsOtp: {
      apiKey: smsOtpKey,
      configured: smsConfigured,
    },
    email: {
      provider: emailProvider,
      from: emailFrom,
      apiKey: emailApiKey,
      configured: Boolean(emailApiKey),
    },
    payments: {
      keyId: razorpayKeyId,
      keySecret: razorpayKeySecret,
      keyMode: razorpayKeyMode,
      configured: Boolean(razorpayKeyId && razorpayKeySecret),
    },
    maps: {
      apiKey: googleMapsApiKey,
      configured: Boolean(googleMapsApiKey),
    },
    googleFit: {
      clientId: googleFitClientId,
      clientSecret: googleFitClientSecret,
      configured: Boolean(googleFitClientId && googleFitClientSecret),
    },
    webPush: {
      publicKey: vapidPublicKey,
      privateKey: vapidPrivateKey,
      configured: Boolean(vapidPublicKey && vapidPrivateKey),
    },
  };
}
