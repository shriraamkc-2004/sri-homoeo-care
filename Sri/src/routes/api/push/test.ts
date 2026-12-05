import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";

const JSON_HEADERS = {
  "content-type": "application/json; charset=utf-8",
  "cache-control": "no-store",
};

const TestPushBodySchema = z.object({
  userId: z
    .string()
    .min(3)
    .max(80)
    .regex(/^[a-zA-Z0-9_-]+$/),
  token: z
    .string()
    .min(3)
    .max(24)
    .regex(/^[A-Z0-9-]+$/)
    .default("SHC-001"),
  patientName: z.string().min(1).max(120).default("Patient"),
  slotLabel: z.string().min(3).max(60).default("6:30 – 6:45 PM IST"),
});

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export const Route = (createFileRoute as any)("/api/push/test")({
  server: {
    handlers: {
      POST: async ({ request }: { request: Request }) => {
        const [
          { getVapidPublicConfig, listUserPushSubscriptions, verifySameOriginRequest },
          { extractBearerSession },
        ] = await Promise.all([
          import("@/lib/push-scheduler-engine"),
          import("@/lib/server-clinic-db"),
        ]);

        if (!verifySameOriginRequest(request)) {
          return new Response(
            JSON.stringify({ ok: false, error: "Cross-origin test push rejected." }),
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

        const parsed = TestPushBodySchema.safeParse(rawBody);
        if (!parsed.success) {
          return new Response(
            JSON.stringify({ ok: false, error: "Invalid test push parameters." }),
            { status: 400, headers: JSON_HEADERS },
          );
        }

        const { userId, token, patientName, slotLabel } = parsed.data;
        if (session.role === "patient" && session.userId !== userId) {
          return new Response(JSON.stringify({ ok: false, error: "Forbidden." }), {
            status: 403,
            headers: JSON_HEADERS,
          });
        }
        const subscriptions = listUserPushSubscriptions(userId);
        const vapid = getVapidPublicConfig();

        return new Response(
          JSON.stringify({
            ok: true,
            dispatchedAt: new Date().toISOString(),
            registeredDevices: subscriptions.length,
            vapidConfigured: vapid.configured,
            notification: {
              title: `30-Min Consultation Reminder · ${token}`,
              body: `${patientName}: Your online consultation with Dr. Sriindhuja C starts in 30 minutes (${slotLabel}).`,
              minutesBefore: 30,
            },
          }),
          { status: 200, headers: JSON_HEADERS },
        );
      },
    },
  },
});
