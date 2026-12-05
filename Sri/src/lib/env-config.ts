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
  const databaseUrl =
    readServerEnv("DATABASE_URL") ??
    readServerEnv("POSTGRES_URL") ??
    readServerEnv("POSTGRESQL_URL");
  const whatsappToken = readServerEnv("WHATSAPP_CLOUD_API_TOKEN");
  const whatsappPhoneId = readServerEnv("WHATSAPP_PHONE_NUMBER_ID");
  const smsProvider = readServerEnv("SMS_PROVIDER");
  const smsProviderApiUrl = readServerEnv("SMS_PROVIDER_API_URL");
  const smsAccountSid = readServerEnv("SMS_ACCOUNT_SID");
  const smsSenderId = readServerEnv("SMS_SENDER_ID") ?? "SRIHMC";
  const smsOtpKey = readServerEnv("SMS_OTP_API_KEY");
  const msg91OtpTemplateId = readServerEnv("MSG91_OTP_TEMPLATE_ID");
  const rawLeadMins = Number(readServerEnv("SMS_REMINDER_LEAD_MINUTES") ?? "30");
  const smsReminderLeadMinutes =
    Number.isFinite(rawLeadMins) && rawLeadMins >= 5 && rawLeadMins <= 180
      ? Math.round(rawLeadMins)
      : 30;
  const emailProvider = readServerEnv("EMAIL_PROVIDER") ?? "resend";
  const emailFrom = readServerEnv("EMAIL_FROM") ?? "Sri Homoeo Care <onboarding@resend.dev>";
  const emailApiKey = readServerEnv("EMAIL_PROVIDER_API_KEY");
  const razorpayKeyId = readServerEnv("RAZORPAY_KEY_ID");
  const razorpayKeySecret = readServerEnv("RAZORPAY_KEY_SECRET");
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
      smsProviderApiUrl),
  );

  return {
    database: {
      url: databaseUrl,
      configured: Boolean(databaseUrl),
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
