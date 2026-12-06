import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";

const JSON_HEADERS = {
  "content-type": "application/json; charset=utf-8",
  "cache-control": "no-store",
};

function normalizeLast10Digits(phone: string): string {
  const digits = phone.replace(/\D/g, "");
  return digits.length >= 10 ? digits.slice(-10) : digits;
}

const BookingSmsSchema = z.object({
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
  callChannel: z.enum(["whatsapp_video", "whatsapp_voice", "cellular_phone"]),
  reason: z.string().max(180).optional(),
});

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export const Route = (createFileRoute as any)("/api/notifications/sms-booking-confirmation")({
  server: {
    handlers: {
      POST: async ({ request }: { request: Request }) => {
        const [
          { verifySameOriginRequest },
          { sendBookingConfirmationSms },
          { extractBearerSession, loadClinicSnapshot },
          { clinicActions },
          { checkRateLimit },
          { logAuditEvent },
        ] = await Promise.all([
          import("@/lib/push-scheduler-engine"),
          import("@/lib/sms-notification-service"),
          import("@/lib/server-clinic-db"),
          import("@/lib/clinic-store"),
          import("@/lib/rate-limit"),
          import("@/lib/audit-logger"),
        ]);

        if (!verifySameOriginRequest(request)) {
          return new Response(
            JSON.stringify({ ok: false, error: "Cross-origin SMS request rejected." }),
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

        const rate = checkRateLimit(`api-sms-confirm:${session.userId}`, 15, 10 * 60 * 1000);
        if (!rate.allowed) {
          return new Response(
            JSON.stringify({
              ok: false,
              error: `SMS rate limit reached. Retry in ${rate.retryAfterSec}s.`,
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

        const parsed = BookingSmsSchema.safeParse(rawBody);
        if (!parsed.success) {
          return new Response(
            JSON.stringify({
              ok: false,
              error: "Invalid appointment SMS confirmation payload.",
              issues: parsed.error.issues.map((i) => i.message),
            }),
            { status: 400, headers: JSON_HEADERS },
          );
        }

        // Prevent arbitrary recipient SMS abuse by verifying patient ownership on the server
        if (session.role === "patient") {
          const snapshot = await loadClinicSnapshot(() => clinicActions.getState());
          const ownUser = snapshot.state.users.find((u) => u.id === session.userId);
          const requestedDigits = normalizeLast10Digits(parsed.data.patientMobile);
          const ownDigits = ownUser?.mobile ? normalizeLast10Digits(ownUser.mobile) : "";
          const ownsAppointment = snapshot.state.appointments.some(
            (a) => a.id === parsed.data.appointmentId && a.patientUserId === session.userId,
          );

          if (!requestedDigits || requestedDigits !== ownDigits || !ownsAppointment) {
            logAuditEvent({
              category: "dispatch",
              action: "sms_booking_confirmation_forbidden",
              actor: { id: session.userId, role: session.role },
              status: "denied",
              resource: { type: "appointment", id: parsed.data.appointmentId },
            });
            return new Response(
              JSON.stringify({
                ok: false,
                error:
                  "Forbidden: booking confirmation SMS can only be sent to your own registered mobile number.",
              }),
              { status: 403, headers: JSON_HEADERS },
            );
          }
        }

        const result = await sendBookingConfirmationSms(parsed.data);

        return new Response(JSON.stringify(result), {
          status: result.ok ? 200 : 502,
          headers: JSON_HEADERS,
        });
      },
    },
  },
});
