import { createFileRoute } from "@tanstack/react-router";

const JSON_HEADERS = {
  "content-type": "application/json; charset=utf-8",
  "cache-control": "no-store",
};

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export const Route = (createFileRoute as any)("/api/admin/system-status")({
  server: {
    handlers: {
      GET: async ({ request }: { request: Request }) => {
        const [{ extractBearerSession }, { getServerIntegrationConfig }, { testDbConnection }] =
          await Promise.all([
            import("@/lib/server-clinic-db"),
            import("@/lib/env-config"),
            import("@/lib/postgres"),
          ]);

        const session = extractBearerSession(request);
        if (!session) {
          return new Response(JSON.stringify({ ok: false, error: "Authentication required." }), {
            status: 401,
            headers: JSON_HEADERS,
          });
        }
        if (session.role !== "admin" && session.role !== "doctor") {
          return new Response(
            JSON.stringify({ ok: false, error: "Admin or clinician role required." }),
            { status: 403, headers: JSON_HEADERS },
          );
        }

        const started = Date.now();
        const db = await testDbConnection();
        const dbLatencyMs = Date.now() - started;
        const cfg = getServerIntegrationConfig();

        const hasSessionSecret = Boolean(
          process.env["AUTH_SESSION_SECRET"] &&
          process.env["AUTH_SESSION_SECRET"].trim().length >= 16,
        );
        const hasAdminEnvPassword = Boolean(
          process.env["ADMIN_LOGIN_PASSWORD"] &&
          process.env["ADMIN_LOGIN_PASSWORD"].trim().length >= 8,
        );
        const hasDoctorEnvPassword = Boolean(
          process.env["DOCTOR_LOGIN_PASSWORD"] &&
          process.env["DOCTOR_LOGIN_PASSWORD"].trim().length >= 8,
        );
        const hasAppUrl = Boolean(process.env["APP_URL"]?.trim());
        const uptimeKey = (process.env["UPTIMEROBOT_MONITOR_API_KEY"] ?? "").trim();
        let uptimeDetail =
          "Optional: add UPTIMEROBOT_MONITOR_API_KEY in server env to display live UptimeRobot status";
        let uptimeConfigured = false;
        if (uptimeKey) {
          uptimeConfigured = true;
          try {
            const urRes = await fetch("https://api.uptimerobot.com/v2/getMonitors", {
              method: "POST",
              headers: { "content-type": "application/x-www-form-urlencoded" },
              body: new URLSearchParams({
                api_key: uptimeKey,
                format: "json",
                all_time_uptime_ratio: "1",
              }),
              signal: AbortSignal.timeout(5_000),
            });
            const urData = (await urRes.json().catch(() => ({}))) as {
              stat?: string;
              monitors?: Array<{
                friendly_name?: string;
                status?: number;
                all_time_uptime_ratio?: string;
              }>;
            };
            const m = urData.monitors?.[0];
            if (urRes.ok && urData.stat === "ok" && m) {
              const stateLabel = m.status === 2 ? "Up" : m.status === 9 ? "Down" : "Checking";
              uptimeDetail = `${m.friendly_name ?? "Monitor"}: ${stateLabel}${m.all_time_uptime_ratio ? ` (${m.all_time_uptime_ratio}% uptime)` : ""}`;
            } else {
              uptimeDetail = "UptimeRobot key configured (waiting for monitor telemetry)";
            }
          } catch {
            uptimeDetail = "UptimeRobot key configured (monitor API unreachable right now)";
          }
        }

        const checks = [
          {
            id: "database",
            label: "Cloud SQL PostgreSQL Persistence",
            requiredForProd: true,
            configured: db.success,
            detail: db.success
              ? `Connected (${dbLatencyMs} ms)`
              : "Using server memory fallback until Cloud SQL runtime variables are available",
            envVars: ["SQL_HOST", "SQL_DB_NAME", "SQL_USER", "SQL_PASSWORD"],
          },
          {
            id: "session_secret",
            label: "Session Signing Secret",
            requiredForProd: true,
            configured: hasSessionSecret,
            detail: hasSessionSecret
              ? "Persistent HMAC-SHA256 secret configured"
              : "Using ephemeral boot secret (sessions reset on server restart)",
            envVars: ["AUTH_SESSION_SECRET"],
          },
          {
            id: "staff_credentials",
            label: "Admin & Doctor Env Overrides",
            requiredForProd: false,
            configured: hasAdminEnvPassword && hasDoctorEnvPassword,
            detail:
              hasAdminEnvPassword && hasDoctorEnvPassword
                ? "Staff passwords managed via server Secrets"
                : "Using scrypt-hashed clinic credentials (set env vars to override)",
            envVars: ["ADMIN_LOGIN_USERNAME", "ADMIN_LOGIN_PASSWORD", "DOCTOR_LOGIN_PASSWORD"],
          },
          {
            id: "razorpay",
            label: "Razorpay Payment Gateway",
            requiredForProd: false,
            configured: cfg.payments.configured,
            detail: cfg.payments.configured
              ? `Active (${cfg.payments.keyMode === "live" ? "Live Mode" : "Test Mode"} · Orders API & HMAC verification ready)`
              : "Clinic Desk UPI/Cash settlement active; add keys for Razorpay Checkout",
            envVars: ["RAZORPAY_KEY_ID", "RAZORPAY_KEY_SECRET"],
          },
          {
            id: "sms",
            label: "SMS & OTP Gateway (Fast2SMS / MSG91 / Twilio)",
            requiredForProd: false,
            configured: cfg.sms.configured,
            detail: cfg.sms.configured
              ? `Active (${cfg.sms.provider ?? "fast2sms"} · Sender ${cfg.sms.senderId})`
              : "Server OTP & clinic SMS staged in sandbox mode; add FAST2SMS_API_KEY for live carrier dispatch",
            envVars: ["FAST2SMS_API_KEY", "SMS_PROVIDER", "SMS_OTP_API_KEY", "SMS_SENDER_ID"],
          },
          {
            id: "email_otp",
            label: "Email OTP Delivery (Resend)",
            requiredForProd: false,
            configured: cfg.email.configured,
            detail: cfg.email.configured
              ? `Active (${cfg.email.provider} · ${cfg.email.from})`
              : "Sandbox email OTP active; add RESEND_API_KEY for live inbox delivery",
            envVars: ["RESEND_API_KEY", "EMAIL_FROM"],
          },
          {
            id: "whatsapp",
            label: "WhatsApp Cloud API",
            requiredForProd: false,
            configured: cfg.whatsapp.configured,
            detail: cfg.whatsapp.configured
              ? "Cloud API token & Phone ID configured"
              : "Direct wa.me clinic links active; add Cloud API keys for automated messages",
            envVars: ["WHATSAPP_CLOUD_API_TOKEN", "WHATSAPP_PHONE_NUMBER_ID"],
          },
          {
            id: "web_push",
            label: "Web Push (VAPID 30-Min Alerts)",
            requiredForProd: false,
            configured: cfg.webPush.configured,
            detail: cfg.webPush.configured
              ? "VAPID keys configured for background device push"
              : "Service Worker local alerts active; add VAPID keys for closed-tab push",
            envVars: ["VAPID_PUBLIC_KEY", "VAPID_PRIVATE_KEY", "VAPID_SUBJECT"],
          },
          {
            id: "app_url",
            label: "Canonical Production URL",
            requiredForProd: true,
            configured: hasAppUrl,
            detail: hasAppUrl
              ? "Configured for OAuth callbacks and external links"
              : "Using request origin; set APP_URL in production deployment",
            envVars: ["APP_URL"],
          },
          {
            id: "uptime_monitor",
            label: "UptimeRobot Keep-Alive Monitor",
            requiredForProd: false,
            configured: uptimeConfigured,
            detail: uptimeDetail,
            envVars: ["UPTIMEROBOT_MONITOR_API_KEY"],
          },
        ];

        const configuredCount = checks.filter((c) => c.configured).length;
        const requiredReady = checks.filter((c) => c.requiredForProd).every((c) => c.configured);

        return new Response(
          JSON.stringify({
            ok: true,
            checkedAt: new Date().toISOString(),
            runtime: {
              nodeEnv: process.env["NODE_ENV"] ?? "development",
              uptimeSec: Math.floor(process.uptime()),
              persistence: db.success ? "postgresql" : "memory",
              dbLatencyMs,
              adminUsernameConfigured: process.env["ADMIN_LOGIN_USERNAME"]?.trim() || "7845250204",
            },
            summary: {
              configuredCount,
              totalChecks: checks.length,
              requiredReady,
            },
            checks,
          }),
          { status: 200, headers: JSON_HEADERS },
        );
      },
    },
  },
});
