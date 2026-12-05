import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";

const JSON_HEADERS = {
  "content-type": "application/json; charset=utf-8",
  "cache-control": "no-store",
};

interface MedicationCheckoffRecord {
  doseKey: string;
  userId: string;
  profileId: string;
  date: string;
  taken: boolean;
  takenAt: string | null;
  remedyName: string;
  potency: string;
}

interface DbRemedyRow {
  prescription_id: string;
  appointment_id: string;
  token: string;
  remedy_id: string;
  remedy_name: string;
  potency: string;
  form: string;
  frequency: string;
  duration: string;
  instructions: string | null;
  issued_at: string;
  issued_by: string;
}

interface DbAdherenceRow {
  dose_key: string;
  taken: boolean;
  taken_at: string | null;
}

// Server-side in-memory adherence persistence fallback when external PostgreSQL is not configured
const fallbackAdherenceStore = new Map<string, MedicationCheckoffRecord>();

function makeStoreKey(userId: string, profileId: string, date: string, doseKey: string): string {
  return `${userId}::${profileId}::${date}::${doseKey}`;
}

const CheckoffPostSchema = z.object({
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
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  doseKey: z
    .string()
    .min(3)
    .max(120)
    .regex(/^[a-zA-Z0-9_.:-]+$/),
  taken: z.boolean(),
  remedyName: z.string().min(1).max(120),
  potency: z.string().min(1).max(40),
});

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export const Route = (createFileRoute as any)("/api/medications/schedule")({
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
        const date = url.searchParams.get("date")?.trim() ?? "";

        if (!/^[a-zA-Z0-9_-]{3,80}$/.test(userId)) {
          return new Response(
            JSON.stringify({ ok: false, error: "Valid userId query parameter is required." }),
            { status: 400, headers: JSON_HEADERS },
          );
        }

        if (session.role !== "doctor" && session.userId !== userId) {
          return new Response(
            JSON.stringify({
              ok: false,
              error: "Forbidden: cannot access another patient's medication schedule.",
            }),
            { status: 403, headers: JSON_HEADERS },
          );
        }

        if (profileId && !/^[a-zA-Z0-9_-]{3,80}$/.test(profileId)) {
          return new Response(
            JSON.stringify({ ok: false, error: "Invalid profileId query parameter." }),
            { status: 400, headers: JSON_HEADERS },
          );
        }

        if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
          return new Response(
            JSON.stringify({ ok: false, error: "Valid date (YYYY-MM-DD) is required." }),
            { status: 400, headers: JSON_HEADERS },
          );
        }

        let dbSource: "postgres" | "clinic_store_sync" = "clinic_store_sync";
        let dbRemedies: DbRemedyRow[] = [];
        const checkoffs: Record<string, { taken: boolean; takenAt: string | null }> = {};

        try {
          const { query, testDbConnection } = await import("@/lib/postgres");
          const conn = await testDbConnection();
          if (conn.success) {
            dbSource = "postgres";
            dbRemedies = await query<DbRemedyRow>(
              `SELECT
                 p.id AS prescription_id,
                 a.id AS appointment_id,
                 a.token,
                 r.id AS remedy_id,
                 r.remedy_name,
                 r.potency,
                 r.form,
                 r.frequency,
                 r.duration,
                 r.instructions,
                 p.issued_at,
                 p.issued_by
               FROM prescriptions p
               INNER JOIN appointments a ON a.id = p.appointment_id
               INNER JOIN prescription_remedies r ON r.prescription_id = p.id
               WHERE a.patient_user_id = ?
                 AND (? = '' OR a.profile_id = ?)
                 AND p.is_current = TRUE
               ORDER BY p.issued_at DESC`,
              [userId, profileId, profileId],
            );

            const adherenceRows = await query<DbAdherenceRow>(
              `SELECT dose_key, taken, taken_at
               FROM medication_adherence_logs
               WHERE patient_user_id = ?
                 AND (? = '' OR profile_id = ?)
                 AND log_date = ?`,
              [userId, profileId, profileId, date],
            );

            for (const row of adherenceRows) {
              checkoffs[row.dose_key] = {
                taken: Boolean(row.taken),
                takenAt: row.taken_at,
              };
            }
          }
        } catch {
          // Graceful fallback when tables are not yet migrated or DB is unconfigured
          dbSource = "clinic_store_sync";
        }

        // Merge any server-cached checkoffs for this user/profile/date
        for (const rec of fallbackAdherenceStore.values()) {
          if (
            rec.userId === userId &&
            rec.date === date &&
            (!profileId || rec.profileId === profileId)
          ) {
            if (!checkoffs[rec.doseKey]) {
              checkoffs[rec.doseKey] = { taken: rec.taken, takenAt: rec.takenAt };
            }
          }
        }

        return new Response(
          JSON.stringify({
            ok: true,
            source: dbSource,
            date,
            remedies: dbRemedies,
            checkoffs,
          }),
          { status: 200, headers: JSON_HEADERS },
        );
      },

      POST: async ({ request }: { request: Request }) => {
        const [{ verifySameOriginRequest }, { extractBearerSession }] = await Promise.all([
          import("@/lib/push-scheduler-engine"),
          import("@/lib/server-clinic-db"),
        ]);

        if (!verifySameOriginRequest(request)) {
          return new Response(
            JSON.stringify({ ok: false, error: "Cross-origin medication update rejected." }),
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

        const parsed = CheckoffPostSchema.safeParse(rawBody);
        if (!parsed.success) {
          return new Response(
            JSON.stringify({
              ok: false,
              error: "Invalid medication check-off payload.",
              issues: parsed.error.issues.map((i) => i.message),
            }),
            { status: 400, headers: JSON_HEADERS },
          );
        }

        const { userId, profileId, date, doseKey, taken, remedyName, potency } = parsed.data;
        if (session.role !== "doctor" && session.userId !== userId) {
          return new Response(
            JSON.stringify({
              ok: false,
              error: "Forbidden: cannot update another patient's adherence log.",
            }),
            { status: 403, headers: JSON_HEADERS },
          );
        }
        const takenAt = taken ? new Date().toISOString() : null;
        let persistedTo: "postgres" | "server_store" = "server_store";

        try {
          const { query, testDbConnection } = await import("@/lib/postgres");
          const conn = await testDbConnection();
          if (conn.success) {
            await query(
              `INSERT INTO medication_adherence_logs
                 (patient_user_id, profile_id, log_date, dose_key, remedy_name, potency, taken, taken_at)
               VALUES (?, ?, ?, ?, ?, ?, ?, ?)
               ON CONFLICT (patient_user_id, profile_id, log_date, dose_key)
               DO UPDATE SET taken = EXCLUDED.taken, taken_at = EXCLUDED.taken_at`,
              [userId, profileId, date, doseKey, remedyName, potency, taken, takenAt],
            );
            persistedTo = "postgres";
          }
        } catch {
          persistedTo = "server_store";
        }

        const key = makeStoreKey(userId, profileId, date, doseKey);
        fallbackAdherenceStore.set(key, {
          doseKey,
          userId,
          profileId,
          date,
          taken,
          takenAt,
          remedyName,
          potency,
        });

        return new Response(
          JSON.stringify({
            ok: true,
            persistedTo,
            doseKey,
            taken,
            takenAt,
          }),
          { status: 200, headers: JSON_HEADERS },
        );
      },
    },
  },
});
