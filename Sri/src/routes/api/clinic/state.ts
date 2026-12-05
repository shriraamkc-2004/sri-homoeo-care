import { createFileRoute } from "@tanstack/react-router";
import type { ClinicStoreState } from "@/lib/clinic-store";

const JSON_HEADERS = {
  "content-type": "application/json; charset=utf-8",
  "cache-control": "no-store",
};

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export const Route = (createFileRoute as any)("/api/clinic/state")({
  server: {
    handlers: {
      GET: async ({ request }: { request: Request }) => {
        const [
          { extractBearerSession, loadClinicSnapshot, sanitizeClinicStateForSession },
          { clinicActions },
        ] = await Promise.all([import("@/lib/server-clinic-db"), import("@/lib/clinic-store")]);

        const session = extractBearerSession(request);
        const loaded = await loadClinicSnapshot(() => clinicActions.getState());
        const url = new URL(request.url);
        const sinceParam = url.searchParams.get("since")?.trim();

        if (sinceParam && sinceParam === loaded.updatedAt) {
          return new Response(
            JSON.stringify({
              ok: true,
              changed: false,
              persistence: loaded.persistence,
              updatedAt: loaded.updatedAt,
              authenticated: Boolean(session),
            }),
            { status: 200, headers: JSON_HEADERS },
          );
        }

        const sanitized = sanitizeClinicStateForSession(loaded.state, session);

        return new Response(
          JSON.stringify({
            ok: true,
            changed: true,
            persistence: loaded.persistence,
            updatedAt: loaded.updatedAt,
            authenticated: Boolean(session),
            state: sanitized,
          }),
          { status: 200, headers: JSON_HEADERS },
        );
      },

      PUT: async ({ request }: { request: Request }) => {
        const [
          { verifySameOriginRequest },
          {
            extractBearerSession,
            loadClinicSnapshot,
            mergeClinicStateForSession,
            sanitizeClinicStateForSession,
            saveClinicSnapshot,
          },
          { clinicActions },
        ] = await Promise.all([
          import("@/lib/push-scheduler-engine"),
          import("@/lib/server-clinic-db"),
          import("@/lib/clinic-store"),
        ]);

        if (!verifySameOriginRequest(request)) {
          return new Response(
            JSON.stringify({ ok: false, error: "Cross-origin clinic sync rejected." }),
            { status: 403, headers: JSON_HEADERS },
          );
        }

        const session = extractBearerSession(request);
        if (!session) {
          return new Response(
            JSON.stringify({ ok: false, error: "Authentication required to sync clinic state." }),
            { status: 401, headers: JSON_HEADERS },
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

        if (!rawBody || typeof rawBody !== "object") {
          return new Response(JSON.stringify({ ok: false, error: "Missing state payload." }), {
            status: 400,
            headers: JSON_HEADERS,
          });
        }

        const incoming = (rawBody as { state?: Partial<ClinicStoreState> }).state;
        if (!incoming || typeof incoming !== "object") {
          return new Response(JSON.stringify({ ok: false, error: "Invalid clinic state patch." }), {
            status: 400,
            headers: JSON_HEADERS,
          });
        }

        const current = await loadClinicSnapshot(() => clinicActions.getState());
        const merged = mergeClinicStateForSession(current.state, incoming, session);
        const saved = await saveClinicSnapshot(merged);
        const sanitized = sanitizeClinicStateForSession(merged, session);

        return new Response(
          JSON.stringify({
            ok: true,
            persistence: saved.persistence,
            updatedAt: saved.updatedAt,
            state: sanitized,
          }),
          { status: 200, headers: JSON_HEADERS },
        );
      },
    },
  },
});
