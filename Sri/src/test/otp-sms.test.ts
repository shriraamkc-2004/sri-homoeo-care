import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  clearOtpStoreForTests,
  consumeOtpVerificationToken,
  createOtpChallenge,
  detectRecoveryChannel,
  generateSixDigitOtp,
  issueOtpVerificationToken,
  maskEmailAddress,
  OTP_MAX_ATTEMPTS,
  OTP_RESEND_COOLDOWN_MS,
  OTP_TTL_MS,
  verifyOtpChallenge,
} from "@/lib/otp-service";
import { getServerIntegrationConfig } from "@/lib/env-config";
import { getPaymentOrderServer, recordPaymentOrderServer } from "@/lib/server-clinic-db";
import {
  composeOtpSmsBody,
  dispatchOtpEmail,
  dispatchOtpSms,
  extractIndianTenDigitPhone,
  getSmsProviderPublicStatus,
  maskPhoneNumber,
  normalizeE164IndianPhone,
  validateSmsGatewayUrl,
} from "@/lib/sms-notification-service";

describe("Server-side OTP challenge & verification engine", () => {
  beforeEach(() => {
    clearOtpStoreForTests();
  });

  it("generates 6-digit numeric OTPs", () => {
    for (let i = 0; i < 20; i++) {
      const code = generateSixDigitOtp();
      expect(code).toMatch(/^\d{6}$/);
    }
  });

  it("creates and verifies a valid SMS OTP challenge once (single-use)", () => {
    const t0 = 1_750_000_000_000;
    const issued = createOtpChallenge({
      purpose: "signup_mobile",
      channel: "sms",
      target: "98765 43210",
      nowMs: t0,
    });
    expect(issued.ok).toBe(true);
    expect(issued.challengeId).toBeTruthy();
    expect(issued.code).toMatch(/^\d{6}$/);
    expect(issued.normalizedTarget).toBe("+919876543210");
    expect(issued.maskedTarget).toBe("+91 ******3210");

    const ok = verifyOtpChallenge({
      challengeId: issued.challengeId!,
      code: issued.code!,
      expectedPurpose: "signup_mobile",
      expectedTarget: "+91 9876543210",
      nowMs: t0 + 10_000,
    });
    expect(ok.ok).toBe(true);
    expect(ok.normalizedTarget).toBe("+919876543210");

    // Reusing the same OTP must fail
    const replay = verifyOtpChallenge({
      challengeId: issued.challengeId!,
      code: issued.code!,
      expectedPurpose: "signup_mobile",
      expectedTarget: "9876543210",
      nowMs: t0 + 15_000,
    });
    expect(replay.ok).toBe(false);
  });

  it("rejects wrong OTP codes and locks challenge after max attempts", () => {
    const t0 = 1_750_000_000_000;
    const issued = createOtpChallenge({
      purpose: "password_recovery",
      channel: "email",
      target: "Patient@Example.com",
      nowMs: t0,
    });
    expect(issued.ok).toBe(true);
    const wrongCode = issued.code === "000000" ? "999999" : "000000";

    for (let attempt = 1; attempt < OTP_MAX_ATTEMPTS; attempt++) {
      const res = verifyOtpChallenge({
        challengeId: issued.challengeId!,
        code: wrongCode,
        expectedPurpose: "password_recovery",
        expectedTarget: "patient@example.com",
        nowMs: t0 + attempt * 1000,
      });
      expect(res.ok).toBe(false);
      expect(res.attemptsRemaining).toBe(OTP_MAX_ATTEMPTS - attempt);
      expect(res.locked).toBeFalsy();
    }

    // Final failed attempt locks the challenge
    const finalFail = verifyOtpChallenge({
      challengeId: issued.challengeId!,
      code: wrongCode,
      expectedPurpose: "password_recovery",
      expectedTarget: "patient@example.com",
      nowMs: t0 + 10_000,
    });
    expect(finalFail.ok).toBe(false);
    expect(finalFail.locked).toBe(true);

    // Even the real code must now fail because challenge is locked
    const afterLock = verifyOtpChallenge({
      challengeId: issued.challengeId!,
      code: issued.code!,
      expectedPurpose: "password_recovery",
      expectedTarget: "patient@example.com",
      nowMs: t0 + 11_000,
    });
    expect(afterLock.ok).toBe(false);
  });

  it("rejects expired OTP challenges after 5 minutes", () => {
    const t0 = 1_750_000_000_000;
    const issued = createOtpChallenge({
      purpose: "signup_email",
      channel: "email",
      target: "arun@example.com",
      nowMs: t0,
    });
    const expired = verifyOtpChallenge({
      challengeId: issued.challengeId!,
      code: issued.code!,
      expectedPurpose: "signup_email",
      expectedTarget: "arun@example.com",
      nowMs: t0 + OTP_TTL_MS + 1,
    });
    expect(expired.ok).toBe(false);
    expect(expired.expired).toBe(true);
  });

  it("enforces resend cooldown and invalidates old OTP when re-issued", () => {
    const t0 = 1_750_000_000_000;
    const first = createOtpChallenge({
      purpose: "signup_mobile",
      channel: "sms",
      target: "9876543210",
      nowMs: t0,
    });
    expect(first.ok).toBe(true);

    // Immediate resend blocked
    const tooSoon = createOtpChallenge({
      purpose: "signup_mobile",
      channel: "sms",
      target: "+919876543210",
      nowMs: t0 + 5_000,
    });
    expect(tooSoon.ok).toBe(false);
    expect(tooSoon.retryAfterSec).toBeGreaterThan(0);

    // Resend after cooldown succeeds and invalidates first challenge
    const second = createOtpChallenge({
      purpose: "signup_mobile",
      channel: "sms",
      target: "9876543210",
      nowMs: t0 + OTP_RESEND_COOLDOWN_MS + 1000,
    });
    expect(second.ok).toBe(true);

    const oldVerify = verifyOtpChallenge({
      challengeId: first.challengeId!,
      code: first.code!,
      expectedPurpose: "signup_mobile",
      expectedTarget: "9876543210",
      nowMs: t0 + OTP_RESEND_COOLDOWN_MS + 2000,
    });
    expect(oldVerify.ok).toBe(false);
  });

  it("issues single-use signed verification tokens bound to exact purpose and targets", () => {
    const t0 = 1_750_000_000_000;
    const token = issueOtpVerificationToken({
      purpose: "signup_dual",
      mobile: "9876543210",
      email: "Patient@Example.com",
      nowMs: t0,
    });

    // Wrong email must be rejected
    const wrongTarget = consumeOtpVerificationToken({
      token,
      expectedPurpose: "signup_dual",
      expectedMobile: "+919876543210",
      expectedEmail: "other@example.com",
      nowMs: t0 + 1000,
    });
    expect(wrongTarget.ok).toBe(false);

    // Tampered token must be rejected
    const tampered = consumeOtpVerificationToken({
      token: `${token}x`,
      expectedPurpose: "signup_dual",
      expectedMobile: "+919876543210",
      expectedEmail: "patient@example.com",
      nowMs: t0 + 1000,
    });
    expect(tampered.ok).toBe(false);

    // Matching target succeeds once
    const valid = consumeOtpVerificationToken({
      token,
      expectedPurpose: "signup_dual",
      expectedMobile: "+91 98765 43210",
      expectedEmail: "patient@example.com",
      nowMs: t0 + 2000,
    });
    expect(valid.ok).toBe(true);

    // Replay of consumed token must fail
    const replay = consumeOtpVerificationToken({
      token,
      expectedPurpose: "signup_dual",
      expectedMobile: "+919876543210",
      expectedEmail: "patient@example.com",
      nowMs: t0 + 3000,
    });
    expect(replay.ok).toBe(false);
  });

  it("detects recovery channel and masks email/phone cleanly", () => {
    expect(detectRecoveryChannel("patient@srihomoeocare.in")).toBe("email");
    expect(detectRecoveryChannel("+91 98765 43210")).toBe("sms");
    expect(maskEmailAddress("priya.nair@example.com")).toBe("pr***@example.com");
    expect(normalizeE164IndianPhone("98765 43210")).toBe("+919876543210");
    expect(extractIndianTenDigitPhone("+91 98765-43210")).toBe("9876543210");
    expect(maskPhoneNumber("9876543210")).toBe("+91 ******3210");
  });
});

describe("SMS & Email OTP gateway validation and redaction", () => {
  const savedEnv = { ...process.env };

  afterEach(() => {
    for (const key of [
      "SMS_PROVIDER",
      "FAST2SMS_API_KEY",
      "FAST2SMS_OTP_ROUTE",
      "SMS_OTP_API_KEY",
      "SMS_PROVIDER_API_KEY",
      "SMS_ACCOUNT_SID",
      "SMS_SENDER_ID",
      "SMS_PROVIDER_API_URL",
      "MSG91_OTP_TEMPLATE_ID",
      "RESEND_API_KEY",
      "RESEND_FROM",
      "EMAIL_PROVIDER_API_KEY",
      "EMAIL_FROM",
      "RAZORPAY_KEY_ID",
      "RAZORPAY_KEY_SECRET",
    ]) {
      if (savedEnv[key] === undefined) {
        delete process.env[key];
      } else {
        process.env[key] = savedEnv[key];
      }
    }
  });

  it("blocks insecure or private/metadata URLs in validateSmsGatewayUrl", () => {
    expect(validateSmsGatewayUrl("https://www.fast2sms.com/dev/bulkV2").valid).toBe(true);
    expect(validateSmsGatewayUrl("https://control.msg91.com/api/v5/otp").valid).toBe(true);
    expect(validateSmsGatewayUrl("http://www.fast2sms.com/dev/bulkV2").valid).toBe(false);
    expect(validateSmsGatewayUrl("https://localhost/sms").valid).toBe(false);
    expect(validateSmsGatewayUrl("https://127.0.0.1/sms").valid).toBe(false);
    expect(validateSmsGatewayUrl("https://169.254.169.254/latest/meta-data").valid).toBe(false);
    expect(validateSmsGatewayUrl("https://10.0.0.5/sms").valid).toBe(false);
    expect(validateSmsGatewayUrl("https://192.168.1.2/sms").valid).toBe(false);
    expect(validateSmsGatewayUrl("https://172.16.0.1/sms").valid).toBe(false);
  });

  it("detects Fast2SMS, MSG91, Twilio, and Email OTP readiness from env", () => {
    delete process.env["SMS_PROVIDER"];
    delete process.env["SMS_OTP_API_KEY"];
    delete process.env["SMS_ACCOUNT_SID"];
    delete process.env["SMS_PROVIDER_API_URL"];
    delete process.env["EMAIL_PROVIDER_API_KEY"];

    expect(getSmsProviderPublicStatus().gatewayMode).toBe("env_pending");
    expect(getSmsProviderPublicStatus().emailOtp.configured).toBe(false);

    process.env["SMS_PROVIDER"] = "fast2sms";
    process.env["SMS_OTP_API_KEY"] = "test_key_placeholder";
    expect(getSmsProviderPublicStatus().gatewayMode).toBe("fast2sms_api");
    expect(getSmsProviderPublicStatus().configured).toBe(true);

    process.env["SMS_PROVIDER"] = "msg91";
    expect(getSmsProviderPublicStatus().gatewayMode).toBe("msg91_api");

    process.env["SMS_PROVIDER"] = "2factor";
    expect(getSmsProviderPublicStatus().gatewayMode).toBe("2factor_api");
    expect(getSmsProviderPublicStatus().configured).toBe(true);

    process.env["SMS_PROVIDER"] = "twilio";
    process.env["SMS_ACCOUNT_SID"] = "AC00000000000000000000000000000000";
    expect(getSmsProviderPublicStatus().gatewayMode).toBe("twilio_rest");

    process.env["EMAIL_PROVIDER_API_KEY"] = "re_test_placeholder";
    expect(getSmsProviderPublicStatus().emailOtp.configured).toBe(true);
  });

  it("dispatches sandbox OTP SMS & Email without leaking the OTP code into dispatch logs", async () => {
    delete process.env["SMS_PROVIDER"];
    delete process.env["SMS_OTP_API_KEY"];
    delete process.env["SMS_PROVIDER_API_URL"];
    delete process.env["EMAIL_PROVIDER_API_KEY"];

    const secretOtp = "847291";
    expect(composeOtpSmsBody(secretOtp, "signup_mobile")).toContain(secretOtp);

    const smsRes = await dispatchOtpSms({
      recipientPhone: "9876543210",
      otpCode: secretOtp,
      purpose: "signup_mobile",
    });
    expect(smsRes.ok).toBe(true);
    expect(smsRes.mode).toBe("provider_pending");
    expect(smsRes.maskedRecipient).toBe("+91 ******3210");

    // Verify recentDispatches redacted the 6-digit OTP code
    const status = getSmsProviderPublicStatus();
    const latest = status.recentDispatches[0];
    expect(latest?.eventType).toBe("auth_otp");
    expect(latest?.previewMessage).not.toContain(secretOtp);

    const emailRes = await dispatchOtpEmail({
      recipientEmail: "priya@example.com",
      otpCode: secretOtp,
      purpose: "signup_email",
    });
    expect(emailRes.ok).toBe(true);
    expect(emailRes.mode).toBe("provider_pending");
    expect(emailRes.maskedRecipient).toBe("pr***@example.com");
  });

  it("auto-selects Fast2SMS from FAST2SMS_API_KEY, activates Resend from RESEND_API_KEY, and detects Razorpay keyMode", async () => {
    delete process.env["SMS_PROVIDER"];
    delete process.env["SMS_OTP_API_KEY"];
    delete process.env["SMS_PROVIDER_API_KEY"];
    delete process.env["FAST2SMS_API_KEY"];
    delete process.env["RESEND_API_KEY"];
    delete process.env["EMAIL_PROVIDER_API_KEY"];
    delete process.env["RAZORPAY_KEY_ID"];
    delete process.env["RAZORPAY_KEY_SECRET"];

    expect(getServerIntegrationConfig().payments.keyMode).toBe("unconfigured");

    // FAST2SMS_API_KEY alone activates fast2sms_api
    process.env["FAST2SMS_API_KEY"] = "fast2sms_placeholder_key";
    expect(getSmsProviderPublicStatus().gatewayMode).toBe("fast2sms_api");
    expect(getSmsProviderPublicStatus().provider).toBe("fast2sms");

    // RESEND_API_KEY alone activates email OTP
    process.env["RESEND_API_KEY"] = "re_placeholder_key";
    expect(getSmsProviderPublicStatus().emailOtp.configured).toBe(true);

    // Razorpay test vs live keyMode detection
    process.env["RAZORPAY_KEY_ID"] = "rzp_test_placeholder";
    process.env["RAZORPAY_KEY_SECRET"] = "secret_placeholder";
    expect(getServerIntegrationConfig().payments.configured).toBe(true);
    expect(getServerIntegrationConfig().payments.keyMode).toBe("test");

    process.env["RAZORPAY_KEY_ID"] = "rzp_live_placeholder";
    expect(getServerIntegrationConfig().payments.keyMode).toBe("live");

    // Server payment order cache tracks userId and amountInr
    await recordPaymentOrderServer({
      orderId: "order_test_9991",
      appointmentId: "appt-test-1",
      userId: "usr-patient-1",
      amountInr: 300,
      status: "created",
      mode: "live_provider",
    });
    const stored = await getPaymentOrderServer("order_test_9991");
    expect(stored?.userId).toBe("usr-patient-1");
    expect(stored?.amountInr).toBe(300);
    expect(stored?.status).toBe("created");
  });
});
