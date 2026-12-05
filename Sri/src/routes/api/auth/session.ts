import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";

const JSON_HEADERS = {
  "content-type": "application/json; charset=utf-8",
  "cache-control": "no-store",
};

const AuthActionSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("login"),
    identifier: z.string().trim().min(2).max(160),
    password: z.string().min(1).max(128),
    rememberMe: z.boolean().optional(),
  }),
  z.object({
    action: z.literal("register"),
    password: z.string().min(8).max(128),
    otpVerificationToken: z.string().trim().min(16).max(600),
    guardian: z
      .object({
        name: z.string().trim().min(2).max(120),
        relationship: z.string().trim().min(2).max(60),
        mobile: z.string().trim().min(8).max(24),
      })
      .optional(),
    user: z.object({
      id: z.string().min(3).max(80),
      fullName: z.string().trim().min(2).max(120),
      dob: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
      gender: z.enum(["Male", "Female", "Other", "Prefer not to say"]),
      mobile: z.string().trim().min(8).max(24),
      email: z.string().trim().email().max(160),
      preferredLanguage: z.enum(["en", "ta"]),
      marketingOptIn: z.boolean().optional(),
    }),
  }),
  z.object({
    action: z.literal("reset_password_otp"),
    identifier: z.string().trim().min(5).max(160),
    newPassword: z.string().min(8).max(128),
    otpVerificationToken: z.string().trim().min(16).max(600),
  }),
  z.object({
    action: z.literal("verify_doctor_vault"),
    password: z.string().min(1).max(128),
  }),
  z.object({
    action: z.literal("change_password"),
    currentPassword: z.string().min(1).max(128),
    newPassword: z.string().min(8).max(128),
  }),
  z.object({
    action: z.literal("logout"),
  }),
  z.object({
    action: z.literal("submit_recovery"),
    fullName: z.string().trim().min(2).max(120),
    previousContact: z.string().trim().min(3).max(160),
    newMobile: z.string().trim().min(8).max(24),
    newEmail: z.string().trim().max(160).optional().default(""),
    identityNote: z.string().trim().max(500).optional().default(""),
  }),
]);

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export const Route = (createFileRoute as any)("/api/auth/session")({
  server: {
    handlers: {
      GET: async ({ request }: { request: Request }) => {
        const [{ extractBearerSession, ensureClinicServerTables }] = await Promise.all([
          import("@/lib/server-clinic-db"),
        ]);
        const session = extractBearerSession(request);
        const pgReady = await ensureClinicServerTables();
        return new Response(
          JSON.stringify({
            ok: true,
            authenticated: Boolean(session),
            session: session ?? null,
            persistence: pgReady ? "postgresql" : "memory",
          }),
          { status: 200, headers: JSON_HEADERS },
        );
      },
      POST: async ({ request }: { request: Request }) => {
        const [
          { verifySameOriginRequest },
          { checkRateLimit },
          {
            authenticateServerAccount,
            buildClearSessionCookieHeader,
            buildSessionSetCookieHeader,
            changeServerAccountPassword,
            extractBearerSession,
            issueSessionToken,
            registerPatientServerAccount,
            resetServerAccountPasswordByIdentifier,
            revokeSessionToken,
            verifyDoctorPasswordServer,
          },
          { clinicActions, calculateAgeFromDob },
          { consumeOtpVerificationToken, detectRecoveryChannel },
        ] = await Promise.all([
          import("@/lib/push-scheduler-engine"),
          import("@/lib/rate-limit"),
          import("@/lib/server-clinic-db"),
          import("@/lib/clinic-store"),
          import("@/lib/otp-service"),
        ]);

        if (!verifySameOriginRequest(request)) {
          return new Response(
            JSON.stringify({ ok: false, error: "Cross-origin authentication rejected." }),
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

        const parsed = AuthActionSchema.safeParse(rawBody);
        if (!parsed.success) {
          return new Response(
            JSON.stringify({
              ok: false,
              error: "Invalid authentication request.",
              issues: parsed.error.issues.map((i) => i.message),
            }),
            { status: 400, headers: JSON_HEADERS },
          );
        }

        const seedUsers = clinicActions.getState().users;

        if (parsed.data.action === "login") {
          const rate = checkRateLimit(
            `api-login:${parsed.data.identifier.toLowerCase()}`,
            12,
            15 * 60 * 1000,
          );
          if (!rate.allowed) {
            return new Response(
              JSON.stringify({
                ok: false,
                error: `Too many login attempts. Retry in ${rate.retryAfterSec}s.`,
              }),
              { status: 429, headers: JSON_HEADERS },
            );
          }

          const authRes = await authenticateServerAccount(
            parsed.data.identifier,
            parsed.data.password,
            seedUsers,
          );
          if (!authRes.ok || !authRes.account) {
            return new Response(
              JSON.stringify({ ok: false, error: authRes.error ?? "Invalid credentials." }),
              { status: 401, headers: JSON_HEADERS },
            );
          }

          const token = issueSessionToken(authRes.account, {
            rememberMe: parsed.data.rememberMe ?? true,
          });
          const setCookie = buildSessionSetCookieHeader(
            request,
            token,
            authRes.account.role,
            parsed.data.rememberMe ?? true,
          );
          return new Response(
            JSON.stringify({
              ok: true,
              token,
              persistent: authRes.account.role === "doctor",
              user: authRes.account.profile,
            }),
            {
              status: 200,
              headers: {
                ...JSON_HEADERS,
                "set-cookie": setCookie,
              },
            },
          );
        }

        if (parsed.data.action === "logout") {
          const activeSession = extractBearerSession(request);
          revokeSessionToken(activeSession);
          return new Response(JSON.stringify({ ok: true, signedOut: true }), {
            status: 200,
            headers: {
              ...JSON_HEADERS,
              "set-cookie": buildClearSessionCookieHeader(request),
            },
          });
        }

        if (parsed.data.action === "verify_doctor_vault") {
          const rate = checkRateLimit("api-doctor-vault", 10, 15 * 60 * 1000);
          if (!rate.allowed) {
            return new Response(
              JSON.stringify({ ok: false, error: "Too many verification attempts." }),
              { status: 429, headers: JSON_HEADERS },
            );
          }
          const verified = await verifyDoctorPasswordServer(parsed.data.password, seedUsers);
          return new Response(
            JSON.stringify({
              ok: verified,
              error: verified ? undefined : "Invalid doctor credentials.",
            }),
            { status: verified ? 200 : 401, headers: JSON_HEADERS },
          );
        }

        if (parsed.data.action === "change_password") {
          const activeSession = extractBearerSession(request);
          if (!activeSession) {
            return new Response(
              JSON.stringify({ ok: false, error: "Sign in required to change password." }),
              { status: 401, headers: JSON_HEADERS },
            );
          }
          const rate = checkRateLimit(`api-change-pw:${activeSession.userId}`, 6, 15 * 60 * 1000);
          if (!rate.allowed) {
            return new Response(
              JSON.stringify({
                ok: false,
                error: `Too many password attempts. Retry in ${rate.retryAfterSec}s.`,
              }),
              { status: 429, headers: JSON_HEADERS },
            );
          }
          const changed = await changeServerAccountPassword(
            activeSession.userId,
            parsed.data.currentPassword,
            parsed.data.newPassword,
            seedUsers,
          );
          return new Response(JSON.stringify(changed), {
            status: changed.ok ? 200 : 400,
            headers: JSON_HEADERS,
          });
        }

        if (parsed.data.action === "submit_recovery") {
          const rate = checkRateLimit(
            `api-recovery:${parsed.data.newMobile.toLowerCase()}`,
            6,
            15 * 60 * 1000,
          );
          if (!rate.allowed) {
            return new Response(
              JSON.stringify({
                ok: false,
                error: `Too many recovery submissions. Retry in ${rate.retryAfterSec}s.`,
              }),
              { status: 429, headers: JSON_HEADERS },
            );
          }

          const { loadClinicSnapshot, saveClinicSnapshot } = await import("@/lib/server-clinic-db");
          const current = await loadClinicSnapshot(() => clinicActions.getState());
          const nowRecIso = new Date().toISOString();
          const reqId = `rec-${Date.now()}`;
          const rec = {
            id: reqId,
            fullName: parsed.data.fullName,
            previousContact: parsed.data.previousContact,
            newMobile: parsed.data.newMobile,
            newEmail: parsed.data.newEmail,
            identityNote:
              parsed.data.identityNote || "Patient lost access to prior mobile & email.",
            status: "Pending" as const,
            createdAt: nowRecIso,
          };
          const adminUser = current.state.users.find((u) => u.role === "admin");
          const nextNotifs = adminUser
            ? [
                {
                  id: `not-${Date.now()}-rec`,
                  userId: adminUser.id,
                  category: "Security" as const,
                  title: "Account Recovery Request",
                  message: `${rec.fullName} requested manual recovery (${rec.previousContact} -> ${rec.newMobile}).`,
                  read: false,
                  channelUsed: "In-App",
                  createdAt: nowRecIso,
                },
                ...current.state.notifications,
              ].slice(0, 300)
            : current.state.notifications;

          await saveClinicSnapshot({
            ...current.state,
            recoveryRequests: [rec, ...current.state.recoveryRequests],
            notifications: nextNotifs,
            auditLogs: [
              {
                id: `aud-${Date.now()}-rec`,
                actorId: "system",
                actorName: rec.fullName,
                actorRole: "system" as const,
                action: "ADMIN_RECOVERY_REQUESTED",
                details: `Manual identity recovery submitted for ${rec.previousContact}`,
                timestamp: nowRecIso,
              },
              ...current.state.auditLogs,
            ].slice(0, 300),
          });

          return new Response(JSON.stringify({ ok: true, id: reqId }), {
            status: 201,
            headers: JSON_HEADERS,
          });
        }

        if (parsed.data.action === "reset_password_otp") {
          const rate = checkRateLimit(
            `api-reset-pw:${parsed.data.identifier.toLowerCase()}`,
            8,
            15 * 60 * 1000,
          );
          if (!rate.allowed) {
            return new Response(
              JSON.stringify({
                ok: false,
                error: `Too many password reset attempts. Retry in ${rate.retryAfterSec}s.`,
              }),
              { status: 429, headers: JSON_HEADERS },
            );
          }

          const channel = detectRecoveryChannel(parsed.data.identifier);
          const tokenCheck = consumeOtpVerificationToken({
            token: parsed.data.otpVerificationToken,
            expectedPurpose: "password_recovery",
            ...(channel === "email"
              ? { expectedEmail: parsed.data.identifier }
              : { expectedMobile: parsed.data.identifier }),
          });
          if (!tokenCheck.ok) {
            return new Response(
              JSON.stringify({
                ok: false,
                error: tokenCheck.error ?? "Recovery OTP verification required.",
              }),
              { status: 400, headers: JSON_HEADERS },
            );
          }

          const resetRes = await resetServerAccountPasswordByIdentifier(
            parsed.data.identifier,
            parsed.data.newPassword,
            seedUsers,
          );
          return new Response(JSON.stringify(resetRes), {
            status: resetRes.ok ? 200 : 400,
            headers: JSON_HEADERS,
          });
        }

        // Patient-only self-registration (requires verified dual Mobile + Email OTP proof token)
        const nowIso = new Date().toISOString();
        const u = parsed.data.user;
        const otpProof = consumeOtpVerificationToken({
          token: parsed.data.otpVerificationToken,
          expectedPurpose: "signup_dual",
          expectedMobile: u.mobile,
          expectedEmail: u.email,
        });
        if (!otpProof.ok) {
          return new Response(
            JSON.stringify({
              ok: false,
              error: otpProof.error ?? "Dual Mobile & Email OTP verification is required.",
            }),
            { status: 400, headers: JSON_HEADERS },
          );
        }
        const guardian = parsed.data.guardian;
        const age = calculateAgeFromDob(u.dob);
        const minorProfiles =
          age < 18 && guardian
            ? [
                {
                  id: `minor-${Date.now()}`,
                  fullName: u.fullName,
                  dob: u.dob,
                  gender: u.gender,
                  relationship: guardian.relationship,
                  guardianConsentAt: nowIso,
                  handoverNotified: false,
                },
              ]
            : [];

        const regRes = await registerPatientServerAccount(
          {
            id: u.id,
            role: "patient",
            fullName: age < 18 && guardian ? guardian.name : u.fullName,
            dob: age < 18 ? "1990-01-01" : u.dob,
            gender: u.gender,
            mobile: u.mobile,
            email: u.email,
            password: "",
            preferredLanguage: u.preferredLanguage,
            addresses: [],
            emergencyContact: guardian
              ? {
                  name: guardian.name,
                  relationship: guardian.relationship,
                  mobile: guardian.mobile,
                }
              : undefined,
            minorProfiles,
            trustedDevices: [],
            consents: {
              termsAcceptedAt: nowIso,
              privacyAcceptedAt: nowIso,
              telehealthDisclaimerAt: nowIso,
              dataProcessingAt: nowIso,
              marketingOptIn: Boolean(u.marketingOptIn),
              marketingUpdatedAt: nowIso,
            },
            notificationPrefs: {
              whatsapp: true,
              sms: true,
              email: true,
              inApp: true,
              push: true,
            },
            mobileVerified: true,
            emailVerified: true,
            noShowCount: 0,
            createdAt: nowIso,
          },
          parsed.data.password,
          seedUsers,
        );

        if (!regRes.ok || !regRes.account) {
          return new Response(
            JSON.stringify({ ok: false, error: regRes.error ?? "Registration failed." }),
            { status: 400, headers: JSON_HEADERS },
          );
        }

        const token = issueSessionToken(regRes.account, { rememberMe: true });
        const setCookie = buildSessionSetCookieHeader(request, token, regRes.account.role, true);
        return new Response(
          JSON.stringify({
            ok: true,
            token,
            user: regRes.account.profile,
          }),
          {
            status: 201,
            headers: {
              ...JSON_HEADERS,
              "set-cookie": setCookie,
            },
          },
        );
      },
    },
  },
});
