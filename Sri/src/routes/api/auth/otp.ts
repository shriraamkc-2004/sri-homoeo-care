import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";

const JSON_HEADERS = {
  "content-type": "application/json; charset=utf-8",
  "cache-control": "no-store",
};

const OtpActionSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("request_signup_dual"),
    mobile: z.string().trim().min(8).max(24),
    email: z.string().trim().email().max(160),
  }),
  z.object({
    action: z.literal("verify_signup_dual"),
    mobile: z.string().trim().min(8).max(24),
    email: z.string().trim().email().max(160),
    mobileChallengeId: z.string().trim().min(8).max(80),
    emailChallengeId: z.string().trim().min(8).max(80),
    mobileOtp: z
      .string()
      .trim()
      .regex(/^\d{6}$/, "Mobile OTP must be 6 digits."),
    emailOtp: z
      .string()
      .trim()
      .regex(/^\d{6}$/, "Email OTP must be 6 digits."),
  }),
  z.object({
    action: z.literal("request_recovery"),
    identifier: z.string().trim().min(5).max(160),
  }),
  z.object({
    action: z.literal("verify_recovery"),
    identifier: z.string().trim().min(5).max(160),
    challengeId: z.string().trim().min(8).max(80),
    otp: z
      .string()
      .trim()
      .regex(/^\d{6}$/, "Recovery OTP must be 6 digits."),
  }),
]);

function getClientIp(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) {
    const first = forwarded.split(",")[0]?.trim();
    if (first) return first;
  }
  return request.headers.get("x-real-ip")?.trim() || "local";
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export const Route = (createFileRoute as any)("/api/auth/otp")({
  server: {
    handlers: {
      POST: async ({ request }: { request: Request }) => {
        const [
          { verifySameOriginRequest },
          { checkRateLimit },
          {
            consumeChallengeById,
            createOtpChallenge,
            detectRecoveryChannel,
            issueOtpVerificationToken,
            verifyOtpChallenge,
          },
          { dispatchOtpEmail, dispatchOtpSms },
        ] = await Promise.all([
          import("@/lib/push-scheduler-engine"),
          import("@/lib/rate-limit"),
          import("@/lib/otp-service"),
          import("@/lib/sms-notification-service"),
        ]);

        if (!verifySameOriginRequest(request)) {
          return new Response(
            JSON.stringify({ ok: false, error: "Cross-origin OTP request rejected." }),
            { status: 403, headers: JSON_HEADERS },
          );
        }

        let rawBody: unknown;
        try {
          rawBody = await request.json();
        } catch {
          return new Response(JSON.stringify({ ok: false, error: "Invalid JSON payload." }), {
            status: 400,
            headers: JSON_HEADERS,
          });
        }

        const parsed = OtpActionSchema.safeParse(rawBody);
        if (!parsed.success) {
          return new Response(
            JSON.stringify({
              ok: false,
              error: parsed.error.issues[0]?.message ?? "Invalid OTP request.",
            }),
            { status: 400, headers: JSON_HEADERS },
          );
        }

        const clientIp = getClientIp(request);

        /* ------------------ 1. Request Dual Sign-Up OTP ------------------ */
        if (parsed.data.action === "request_signup_dual") {
          const ipRate = checkRateLimit(`otp-req-ip:${clientIp}`, 12, 15 * 60 * 1000);
          if (!ipRate.allowed) {
            return new Response(
              JSON.stringify({
                ok: false,
                error: `Too many OTP requests from this network. Retry in ${ipRate.retryAfterSec}s.`,
              }),
              { status: 429, headers: JSON_HEADERS },
            );
          }

          const targetRate = checkRateLimit(
            `otp-signup:${parsed.data.email.toLowerCase()}`,
            6,
            15 * 60 * 1000,
          );
          if (!targetRate.allowed) {
            return new Response(
              JSON.stringify({
                ok: false,
                error: `Too many verification requests for this account. Retry in ${targetRate.retryAfterSec}s.`,
              }),
              { status: 429, headers: JSON_HEADERS },
            );
          }

          const mobileChallenge = createOtpChallenge({
            purpose: "signup_mobile",
            channel: "sms",
            target: parsed.data.mobile,
          });
          if (!mobileChallenge.ok || !mobileChallenge.challengeId || !mobileChallenge.code) {
            return new Response(
              JSON.stringify({
                ok: false,
                retryAfterSec: mobileChallenge.retryAfterSec,
                error: mobileChallenge.error ?? "Unable to issue mobile SMS OTP.",
              }),
              { status: mobileChallenge.retryAfterSec ? 429 : 400, headers: JSON_HEADERS },
            );
          }

          const emailChallenge = createOtpChallenge({
            purpose: "signup_email",
            channel: "email",
            target: parsed.data.email,
          });
          if (!emailChallenge.ok || !emailChallenge.challengeId || !emailChallenge.code) {
            consumeChallengeById(mobileChallenge.challengeId);
            return new Response(
              JSON.stringify({
                ok: false,
                retryAfterSec: emailChallenge.retryAfterSec,
                error: emailChallenge.error ?? "Unable to issue email OTP.",
              }),
              { status: emailChallenge.retryAfterSec ? 429 : 400, headers: JSON_HEADERS },
            );
          }

          const [smsDelivery, emailDelivery] = await Promise.all([
            dispatchOtpSms({
              recipientPhone: parsed.data.mobile,
              otpCode: mobileChallenge.code,
              purpose: "signup_mobile",
            }),
            dispatchOtpEmail({
              recipientEmail: parsed.data.email,
              otpCode: emailChallenge.code,
              purpose: "signup_email",
            }),
          ]);

          if (smsDelivery.mode === "provider_error" || emailDelivery.mode === "provider_error") {
            return new Response(
              JSON.stringify({
                ok: false,
                error:
                  smsDelivery.error ||
                  emailDelivery.error ||
                  "Configured OTP provider failed to deliver code. Check server credentials.",
                smsDelivery,
                emailDelivery,
              }),
              { status: 502, headers: JSON_HEADERS },
            );
          }

          // Only include sandboxPreview codes when the respective live provider is NOT configured
          const sandboxPreview: { mobileOtp?: string; emailOtp?: string } = {};
          if (smsDelivery.mode === "provider_pending") {
            sandboxPreview.mobileOtp = mobileChallenge.code;
          }
          if (emailDelivery.mode === "provider_pending") {
            sandboxPreview.emailOtp = emailChallenge.code;
          }

          return new Response(
            JSON.stringify({
              ok: true,
              mobileChallengeId: mobileChallenge.challengeId,
              emailChallengeId: emailChallenge.challengeId,
              maskedMobile: mobileChallenge.maskedTarget,
              maskedEmail: emailChallenge.maskedTarget,
              expiresInSec: mobileChallenge.expiresInSec,
              cooldownSec: mobileChallenge.cooldownSec,
              smsDelivery: {
                mode: smsDelivery.mode,
                provider: smsDelivery.provider,
                delivered: smsDelivery.delivered,
              },
              emailDelivery: {
                mode: emailDelivery.mode,
                provider: emailDelivery.provider,
                delivered: emailDelivery.delivered,
              },
              ...(Object.keys(sandboxPreview).length > 0 ? { sandboxPreview } : {}),
            }),
            { status: 200, headers: JSON_HEADERS },
          );
        }

        /* ------------------ 2. Verify Dual Sign-Up OTP ------------------ */
        if (parsed.data.action === "verify_signup_dual") {
          const ipRate = checkRateLimit(`otp-verify-ip:${clientIp}`, 25, 15 * 60 * 1000);
          if (!ipRate.allowed) {
            return new Response(
              JSON.stringify({
                ok: false,
                error: `Too many verification attempts. Retry in ${ipRate.retryAfterSec}s.`,
              }),
              { status: 429, headers: JSON_HEADERS },
            );
          }

          const mobileRes = verifyOtpChallenge({
            challengeId: parsed.data.mobileChallengeId,
            code: parsed.data.mobileOtp,
            expectedPurpose: "signup_mobile",
            expectedTarget: parsed.data.mobile,
            consumeOnSuccess: false,
          });

          const emailRes = verifyOtpChallenge({
            challengeId: parsed.data.emailChallengeId,
            code: parsed.data.emailOtp,
            expectedPurpose: "signup_email",
            expectedTarget: parsed.data.email,
            consumeOnSuccess: false,
          });

          if (!mobileRes.ok || !emailRes.ok) {
            const parts: string[] = [];
            if (!mobileRes.ok) parts.push(`Mobile OTP: ${mobileRes.error}`);
            if (!emailRes.ok) parts.push(`Email OTP: ${emailRes.error}`);
            return new Response(
              JSON.stringify({
                ok: false,
                error: parts.join(" "),
                mobileError: mobileRes.ok ? undefined : mobileRes.error,
                emailError: emailRes.ok ? undefined : emailRes.error,
              }),
              { status: 400, headers: JSON_HEADERS },
            );
          }

          // Both verified cleanly — consume both challenges atomically and issue signed proof token
          consumeChallengeById(parsed.data.mobileChallengeId);
          consumeChallengeById(parsed.data.emailChallengeId);

          const verificationToken = issueOtpVerificationToken({
            purpose: "signup_dual",
            mobile: parsed.data.mobile,
            email: parsed.data.email,
          });

          return new Response(
            JSON.stringify({
              ok: true,
              verified: true,
              verificationToken,
            }),
            { status: 200, headers: JSON_HEADERS },
          );
        }

        /* ------------------ 3. Request Password Recovery OTP ------------------ */
        if (parsed.data.action === "request_recovery") {
          const ipRate = checkRateLimit(`otp-rec-ip:${clientIp}`, 10, 15 * 60 * 1000);
          if (!ipRate.allowed) {
            return new Response(
              JSON.stringify({
                ok: false,
                error: `Too many recovery OTP requests. Retry in ${ipRate.retryAfterSec}s.`,
              }),
              { status: 429, headers: JSON_HEADERS },
            );
          }

          const channel = detectRecoveryChannel(parsed.data.identifier);
          const challenge = createOtpChallenge({
            purpose: "password_recovery",
            channel,
            target: parsed.data.identifier,
          });
          if (!challenge.ok || !challenge.challengeId || !challenge.code) {
            return new Response(
              JSON.stringify({
                ok: false,
                retryAfterSec: challenge.retryAfterSec,
                error: challenge.error ?? "Unable to issue recovery OTP.",
              }),
              { status: challenge.retryAfterSec ? 429 : 400, headers: JSON_HEADERS },
            );
          }

          const delivery =
            channel === "email"
              ? await dispatchOtpEmail({
                  recipientEmail: parsed.data.identifier,
                  otpCode: challenge.code,
                  purpose: "password_recovery",
                })
              : await dispatchOtpSms({
                  recipientPhone: parsed.data.identifier,
                  otpCode: challenge.code,
                  purpose: "password_recovery",
                });

          if (delivery.mode === "provider_error") {
            return new Response(
              JSON.stringify({
                ok: false,
                error: delivery.error ?? "Configured OTP provider failed to send recovery code.",
                delivery,
              }),
              { status: 502, headers: JSON_HEADERS },
            );
          }

          return new Response(
            JSON.stringify({
              ok: true,
              challengeId: challenge.challengeId,
              channel,
              maskedTarget: challenge.maskedTarget,
              expiresInSec: challenge.expiresInSec,
              cooldownSec: challenge.cooldownSec,
              delivery: {
                mode: delivery.mode,
                provider: delivery.provider,
                delivered: delivery.delivered,
              },
              ...(delivery.mode === "provider_pending"
                ? { sandboxPreviewCode: challenge.code }
                : {}),
            }),
            { status: 200, headers: JSON_HEADERS },
          );
        }

        /* ------------------ 4. Verify Password Recovery OTP ------------------ */
        const ipRate = checkRateLimit(`otp-rec-verify-ip:${clientIp}`, 20, 15 * 60 * 1000);
        if (!ipRate.allowed) {
          return new Response(
            JSON.stringify({
              ok: false,
              error: `Too many recovery verification attempts. Retry in ${ipRate.retryAfterSec}s.`,
            }),
            { status: 429, headers: JSON_HEADERS },
          );
        }

        const verifyRes = verifyOtpChallenge({
          challengeId: parsed.data.challengeId,
          code: parsed.data.otp,
          expectedPurpose: "password_recovery",
          expectedTarget: parsed.data.identifier,
        });

        if (!verifyRes.ok) {
          return new Response(
            JSON.stringify({
              ok: false,
              error: verifyRes.error ?? "Invalid recovery OTP.",
              attemptsRemaining: verifyRes.attemptsRemaining,
              locked: verifyRes.locked,
              expired: verifyRes.expired,
            }),
            { status: 400, headers: JSON_HEADERS },
          );
        }

        const channel = verifyRes.channel ?? detectRecoveryChannel(parsed.data.identifier);
        const verificationToken = issueOtpVerificationToken({
          purpose: "password_recovery",
          ...(channel === "email"
            ? { email: parsed.data.identifier }
            : { mobile: parsed.data.identifier }),
        });

        return new Response(
          JSON.stringify({
            ok: true,
            verified: true,
            verificationToken,
          }),
          { status: 200, headers: JSON_HEADERS },
        );
      },
    },
  },
});
