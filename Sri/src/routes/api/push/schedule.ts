import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";

const JSON_HEADERS = {
  "content-type": "application/json; charset=utf-8",
  "cache-control": "no-store",
};

const ScheduleActionSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("schedule"),
    appointmentId: z
      .string()
      .min(3)
      .max(80)
      .regex(/^[a-zA-Z0-9_-]+$/),
    userId: z
      .string()
      .min(3)
      .max(80)
      .regex(/^[a-zA-Z0-9_-]+$/),
    profileId: z
      .string()
      .min(3)
      .max(80)
      .regex(/^[a-zA-Z0-9_-]+$/),
    patientName: z.string().min(1).max(120),
    token: z
      .string()
      .min(3)
      .max(24)
      .regex(/^[A-Z0-9-]+$/),
    date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    slotTime: z.string().regex(/^\d{2}:\d{2}$/),
    callChannel: z.enum(["whatsapp_video", "whatsapp_voice", "cellular_phone"]),
  }),
  z.object({
    action: z.literal("cancel"),
    appointmentId: z
      .string()
      .min(3)
      .max(80)
      .regex(/^[a-zA-Z0-9_-]+$/),
    userId: z
      .string()
      .min(3)
      .max(80)
      .regex(/^[a-zA-Z0-9_-]+$/),
  }),
]);

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export const Route = (createFileRoute as any)("/api/push/schedule")({
  server: {
    handlers: {
      GET: async ({ request }: { request: Request }) => {
        const [{ listRemindersForUser, getVapidPublicConfig }, { extractBearerSession }] =
          await Promise.all([
            import("@/lib/push-scheduler-engine"),
            import("@/lib/server-clinic-db"),
          ]);
        const session = extractBearerSession(request);
        if (!session) {
          return new Response(JSON.stringify({ ok: false, error: "Authentication required." }), {
            status: 401,
            headers: JSON_HEADERS,
          });
        }
        const url = new URL(request.url);
        const userId = url.searchParams.get("userId")?.trim() ?? "";
        const profileId = url.searchParams.get("profileId")?.trim() || undefined;

        if (!/^[a-zA-Z0-9_-]{3,80}$/.test(userId)) {
          return new Response(
            JSON.stringify({ ok: false, error: "Valid userId query parameter is required." }),
            { status: 400, headers: JSON_HEADERS },
          );
        }

        if (session.role === "patient" && session.userId !== userId) {
          return new Response(JSON.stringify({ ok: false, error: "Forbidden." }), {
            status: 403,
            headers: JSON_HEADERS,
          });
        }

        if (profileId && !/^[a-zA-Z0-9_-]{3,80}$/.test(profileId)) {
          return new Response(
            JSON.stringify({ ok: false, error: "Invalid profileId query parameter." }),
            { status: 400, headers: JSON_HEADERS },
          );
        }

        const vapid = getVapidPublicConfig();
        const reminders = listRemindersForUser(userId, profileId);

        return new Response(
          JSON.stringify({
            ok: true,
            minutesBefore: 30,
            vapidConfigured: vapid.configured,
            reminders,
          }),
          { status: 200, headers: JSON_HEADERS },
        );
      },

      POST: async ({ request }: { request: Request }) => {
        const [
          { cancelReminderJob, scheduleReminderJob, verifySameOriginRequest },
          { extractBearerSession },
        ] = await Promise.all([
          import("@/lib/push-scheduler-engine"),
          import("@/lib/server-clinic-db"),
        ]);

        if (!verifySameOriginRequest(request)) {
          return new Response(
            JSON.stringify({ ok: false, error: "Cross-origin reminder scheduling rejected." }),
            { status: 403, headers: JSON_HEADERS },
          );
        }

        const session = extractBearerSession(request);
        if (!session) {
          return new Response(JSON.stringify({ ok: false, error: "Authentication required." }), {
            status: 401,
            headers: JSON_HEADERS,
          });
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

        const parsed = ScheduleActionSchema.safeParse(rawBody);
        if (!parsed.success) {
          return new Response(
            JSON.stringify({
              ok: false,
              error: "Invalid reminder schedule payload.",
              issues: parsed.error.issues.map((i) => i.message),
            }),
            { status: 400, headers: JSON_HEADERS },
          );
        }

        if (session.role === "patient" && session.userId !== parsed.data.userId) {
          return new Response(JSON.stringify({ ok: false, error: "Forbidden." }), {
            status: 403,
            headers: JSON_HEADERS,
          });
        }

        if (parsed.data.action === "cancel") {
          const cancelled = cancelReminderJob(parsed.data.appointmentId, parsed.data.userId);
          return new Response(
            JSON.stringify({
              ok: true,
              cancelled: Boolean(cancelled),
              reminder: cancelled,
            }),
            { status: 200, headers: JSON_HEADERS },
          );
        }

        const reminder = scheduleReminderJob({
          appointmentId: parsed.data.appointmentId,
          userId: parsed.data.userId,
          profileId: parsed.data.profileId,
          patientName: parsed.data.patientName,
          token: parsed.data.token,
          date: parsed.data.date,
          slotTime: parsed.data.slotTime,
          callChannel: parsed.data.callChannel,
        });

        return new Response(
          JSON.stringify({
            ok: true,
            reminder,
          }),
          { status: 200, headers: JSON_HEADERS },
        );
      },
    },
  },
});
