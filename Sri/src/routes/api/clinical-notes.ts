import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";

const JSON_HEADERS = {
  "content-type": "application/json; charset=utf-8",
  "cache-control": "no-store",
};

interface PatientClinicalNoteRecord {
  id: string;
  userId: string;
  profileId: string;
  content: string;
  urgent: boolean;
  savedAt: string;
}

interface DbNoteRow {
  id: string;
  content: string;
  urgent: boolean;
  saved_at: string;
}

// Server-side in-memory fallback store when external PostgreSQL is not configured
const fallbackNotesStore = new Map<string, PatientClinicalNoteRecord[]>();

function makeProfileBucketKey(userId: string, profileId: string): string {
  return `${userId}::${profileId}`;
}

const CreateNoteSchema = z.object({
  id: z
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
  content: z.string().trim().min(1).max(2000),
  urgent: z.boolean().optional().default(false),
});

const DeleteNoteSchema = z.object({
  id: z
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
});

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export const Route = (createFileRoute as any)("/api/clinical-notes")({
  server: {
    handlers: {
      GET: async ({ request }: { request: Request }) => {
        const { extractBearerSession } = await import("@/lib/server-clinic-db");
        const session = extractBearerSession(request);
        if (!session) {
          return new Response(JSON.stringify({ ok: false, error: "Authentication required." }), {
            status: 401,
            headers: JSON_HEADERS,
          });
        }

        const url = new URL(request.url);
        const userId = url.searchParams.get("userId")?.trim() ?? "";
        const profileId = url.searchParams.get("profileId")?.trim() ?? "";

        if (!/^[a-zA-Z0-9_-]{3,80}$/.test(userId) || !/^[a-zA-Z0-9_-]{3,80}$/.test(profileId)) {
          return new Response(
            JSON.stringify({ ok: false, error: "Valid userId and profileId are required." }),
            { status: 400, headers: JSON_HEADERS },
          );
        }

        const isAllowed =
          session.role === "doctor" || (session.role === "patient" && session.userId === userId);
        if (!isAllowed) {
          return new Response(
            JSON.stringify({
              ok: false,
              error:
                "Forbidden: clinical notes are restricted to the patient and attending doctor.",
            }),
            { status: 403, headers: JSON_HEADERS },
          );
        }

        let source: "postgres" | "server_store" = "server_store";
        let notes: PatientClinicalNoteRecord[] = [];

        try {
          const { query, testDbConnection } = await import("@/lib/postgres");
          const conn = await testDbConnection();
          if (conn.success) {
            const rows = await query<DbNoteRow>(
              `SELECT id, content, urgent, saved_at
               FROM patient_clinical_notes
               WHERE patient_user_id = ?
                 AND profile_id = ?
               ORDER BY saved_at DESC
               LIMIT 20`,
              [userId, profileId],
            );
            notes = rows.map((row) => ({
              id: row.id,
              userId,
              profileId,
              content: row.content,
              urgent: Boolean(row.urgent),
              savedAt: row.saved_at,
            }));
            source = "postgres";
          }
        } catch {
          source = "server_store";
        }

        const bucketKey = makeProfileBucketKey(userId, profileId);
        const cached = fallbackNotesStore.get(bucketKey) ?? [];
        if (notes.length === 0 && cached.length > 0) {
          notes = cached;
        }

        return new Response(JSON.stringify({ ok: true, source, notes }), {
          status: 200,
          headers: JSON_HEADERS,
        });
      },

      POST: async ({ request }: { request: Request }) => {
        const [{ verifySameOriginRequest }, { extractBearerSession }] = await Promise.all([
          import("@/lib/push-scheduler-engine"),
          import("@/lib/server-clinic-db"),
        ]);
        if (!verifySameOriginRequest(request)) {
          return new Response(
            JSON.stringify({ ok: false, error: "Cross-origin clinical note update rejected." }),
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

        const parsed = CreateNoteSchema.safeParse(rawBody);
        if (!parsed.success) {
          return new Response(
            JSON.stringify({
              ok: false,
              error: "Invalid clinical note payload.",
              issues: parsed.error.issues.map((i) => i.message),
            }),
            { status: 400, headers: JSON_HEADERS },
          );
        }

        const { id, userId, profileId, content, urgent } = parsed.data;
        const isAllowed =
          session.role === "doctor" || (session.role === "patient" && session.userId === userId);
        if (!isAllowed) {
          return new Response(
            JSON.stringify({
              ok: false,
              error: "Forbidden: cannot modify another patient's notes.",
            }),
            { status: 403, headers: JSON_HEADERS },
          );
        }
        const savedAt = new Date().toISOString();
        let persistedTo: "postgres" | "server_store" = "server_store";

        try {
          const { query, testDbConnection } = await import("@/lib/postgres");
          const conn = await testDbConnection();
          if (conn.success) {
            await query(
              `INSERT INTO patient_clinical_notes
                 (id, patient_user_id, profile_id, content, urgent, saved_at)
               VALUES (?, ?, ?, ?, ?, ?)
               ON CONFLICT (id)
               DO UPDATE SET content = EXCLUDED.content, urgent = EXCLUDED.urgent, saved_at = EXCLUDED.saved_at`,
              [id, userId, profileId, content, urgent, savedAt],
            );
            persistedTo = "postgres";
          }
        } catch {
          persistedTo = "server_store";
        }

        const bucketKey = makeProfileBucketKey(userId, profileId);
        const existing = fallbackNotesStore.get(bucketKey) ?? [];
        const record: PatientClinicalNoteRecord = {
          id,
          userId,
          profileId,
          content,
          urgent,
          savedAt,
        };
        const updated = [record, ...existing.filter((item) => item.id !== id)].slice(0, 20);
        fallbackNotesStore.set(bucketKey, updated);

        return new Response(JSON.stringify({ ok: true, persistedTo, note: record }), {
          status: 200,
          headers: JSON_HEADERS,
        });
      },

      DELETE: async ({ request }: { request: Request }) => {
        const [{ verifySameOriginRequest }, { extractBearerSession }] = await Promise.all([
          import("@/lib/push-scheduler-engine"),
          import("@/lib/server-clinic-db"),
        ]);
        if (!verifySameOriginRequest(request)) {
          return new Response(
            JSON.stringify({ ok: false, error: "Cross-origin clinical note delete rejected." }),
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

        const parsed = DeleteNoteSchema.safeParse(rawBody);
        if (!parsed.success) {
          return new Response(JSON.stringify({ ok: false, error: "Invalid delete request." }), {
            status: 400,
            headers: JSON_HEADERS,
          });
        }

        const { id, userId, profileId } = parsed.data;
        const isAllowed =
          session.role === "doctor" || (session.role === "patient" && session.userId === userId);
        if (!isAllowed) {
          return new Response(
            JSON.stringify({
              ok: false,
              error: "Forbidden: cannot delete another patient's notes.",
            }),
            { status: 403, headers: JSON_HEADERS },
          );
        }
        try {
          const { query, testDbConnection } = await import("@/lib/postgres");
          const conn = await testDbConnection();
          if (conn.success) {
            await query(
              `DELETE FROM patient_clinical_notes
               WHERE id = ? AND patient_user_id = ? AND profile_id = ?`,
              [id, userId, profileId],
            );
          }
        } catch {
          // Graceful fallback to server store
        }

        const bucketKey = makeProfileBucketKey(userId, profileId);
        const existing = fallbackNotesStore.get(bucketKey) ?? [];
        fallbackNotesStore.set(
          bucketKey,
          existing.filter((item) => item.id !== id),
        );

        return new Response(JSON.stringify({ ok: true, deletedId: id }), {
          status: 200,
          headers: JSON_HEADERS,
        });
      },
    },
  },
});
