import { createFileRoute } from "@tanstack/react-router";

const JSON_HEADERS = {
  "content-type": "application/json; charset=utf-8",
  "cache-control": "no-store",
};

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export const Route = (createFileRoute as any)("/api/notifications/sms-config")({
  server: {
    handlers: {
      GET: async ({ request }: { request: Request }) => {
        const [{ getSmsProviderPublicStatus }, { extractBearerSession }] = await Promise.all([
          import("@/lib/sms-notification-service"),
          import("@/lib/server-clinic-db"),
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
        const status = getSmsProviderPublicStatus();
        return new Response(JSON.stringify({ ok: true, ...status }), {
          status: 200,
          headers: JSON_HEADERS,
        });
      },
    },
  },
});
