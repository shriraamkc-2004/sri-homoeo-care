import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";

const JSON_HEADERS = {
  "content-type": "application/json; charset=utf-8",
  "cache-control": "no-store",
};

const BaseAppointmentFields = {
  appointmentId: z
    .string()
    .min(3)
    .max(80)
    .regex(/^[a-zA-Z0-9_-]+$/),
  patientName: z.string().min(1).max(120),
  patientMobile: z
    .string()
    .min(8)
    .max(24)
    .regex(/^[+\d\s()-]+$/),
  token: z
    .string()
    .min(3)
    .max(24)
    .regex(/^[A-Z0-9-]+$/),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  slotTime: z.string().regex(/^\d{2}:\d{2}$/),
};

const SmsDispatchSchema = z.discriminatedUnion("eventType", [
  z.object({
    eventType: z.literal("appointment_confirmation"),
    ...BaseAppointmentFields,
    callChannel: z.enum(["whatsapp_video", "whatsapp_voice", "cellular_phone"]),
    reason: z.string().max(180).optional(),
  }),
  z.object({
    eventType: z.literal("appointment_reminder"),
    ...BaseAppointmentFields,
    callChannel: z.enum(["whatsapp_video", "whatsapp_voice", "cellular_phone"]),
    minutesBefore: z.number().int().min(5).max(180),
    reason: z.string().max(180).optional(),
  }),
  z.object({
    eventType: z.literal("queue_position_update"),
    ...BaseAppointmentFields,
    queuePosition: z.number().int().min(1).max(50),
    estimatedWaitMinutes: z.number().int().min(0).max(240),
    currentServingToken: z
      .string()
      .min(3)
      .max(24)
      .regex(/^[A-Z0-9-]+$/)
      .optional(),
    checkedInViaQr: z.boolean().optional(),
  }),
]);

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export const Route = (createFileRoute as any)("/api/notifications/sms-dispatch")({
  server: {
    handlers: {
      POST: async ({ request }: { request: Request }) => {
        const [
          { verifySameOriginRequest },
          { dispatchClinicSms },
          { extractBearerSession },
          { checkRateLimit },
        ] = await Promise.all([
          import("@/lib/push-scheduler-engine"),
          import("@/lib/sms-notification-service"),
          import("@/lib/server-clinic-db"),
          import("@/lib/rate-limit"),
        ]);

        if (!verifySameOriginRequest(request)) {
          return new Response(
            JSON.stringify({ ok: false, error: "Cross-origin SMS dispatch rejected." }),
            { status: 403, headers: JSON_HEADERS },
          );
        }

        const session = extractBearerSession(request);
        if (!session) {
          return new Response(
            JSON.stringify({ ok: false, error: "Authentication required for SMS dispatch." }),
            { status: 401, headers: JSON_HEADERS },
          );
        }

        const rate = checkRateLimit(`api-sms:${session.userId}`, 30, 10 * 60 * 1000);
        if (!rate.allowed) {
          return new Response(
            JSON.stringify({
              ok: false,
              error: `SMS dispatch rate limit reached. Retry in ${rate.retryAfterSec}s.`,
            }),
            { status: 429, headers: JSON_HEADERS },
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

        const parsed = SmsDispatchSchema.safeParse(rawBody);
        if (!parsed.success) {
          return new Response(
            JSON.stringify({
              ok: false,
              error: "Invalid SMS dispatch payload.",
              issues: parsed.error.issues.map((i) => i.message),
            }),
            { status: 400, headers: JSON_HEADERS },
          );
        }

        const result = await dispatchClinicSms(parsed.data);

        return new Response(JSON.stringify(result), {
          status: result.ok ? 200 : 502,
          headers: JSON_HEADERS,
        });
      },
    },
  },
});
