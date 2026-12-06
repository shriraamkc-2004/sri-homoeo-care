import { createFileRoute } from "@tanstack/react-router";
import type { SyncedFitnessDay } from "@/lib/fitness-sync";

const COOKIE_NAME = "shc_gfit_token";

function readCookieToken(request: Request): string | null {
  const cookieHeader = request.headers.get("cookie") ?? "";
  for (const part of cookieHeader.split(";")) {
    const [key, ...rest] = part.trim().split("=");
    if (key === COOKIE_NAME && rest.length > 0) {
      return decodeURIComponent(rest.join("="));
    }
  }
  const auth = request.headers.get("authorization");
  if (auth && auth.toLowerCase().startsWith("bearer ")) {
    return auth.slice(7).trim();
  }
  return null;
}

interface FitAggregateResponse {
  bucket?: Array<{
    startTimeMillis?: string;
    dataset?: Array<{
      dataSourceId?: string;
      point?: Array<{
        startTimeNanos?: string;
        endTimeNanos?: string;
        value?: Array<{ intVal?: number; fpVal?: number }>;
      }>;
    }>;
  }>;
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export const Route = (createFileRoute as any)("/api/fitness/google-fit/sync")({
  server: {
    handlers: {
      GET: async ({ request }: { request: Request }) => {
        const accessToken = readCookieToken(request);
        if (!accessToken) {
          return new Response(JSON.stringify({ connected: false, days: [] }), {
            status: 401,
            headers: {
              "content-type": "application/json; charset=utf-8",
              "cache-control": "no-store",
            },
          });
        }

        const nowMs = Date.now();
        const sevenDaysAgoMs = nowMs - 7 * 24 * 60 * 60 * 1000;

        try {
          const res = await fetch(
            "https://www.googleapis.com/fitness/v1/users/me/dataset:aggregate",
            {
              method: "POST",
              headers: {
                authorization: `Bearer ${accessToken}`,
                "content-type": "application/json",
              },
              body: JSON.stringify({
                aggregateBy: [
                  { dataTypeName: "com.google.step_count.delta" },
                  { dataTypeName: "com.google.heart_rate.bpm" },
                  { dataTypeName: "com.google.sleep.segment" },
                  { dataTypeName: "com.google.active_minutes" },
                ],
                bucketByTime: { durationMillis: 86_400_000 },
                startTimeMillis: sevenDaysAgoMs,
                endTimeMillis: nowMs,
              }),
              signal: AbortSignal.timeout(15_000),
            },
          );

          if (!res.ok) {
            return new Response(
              JSON.stringify({
                connected: false,
                error: "Google Fit API returned an error. Please reconnect your account.",
              }),
              {
                status: res.status === 401 ? 401 : 502,
                headers: {
                  "content-type": "application/json; charset=utf-8",
                  "cache-control": "no-store",
                },
              },
            );
          }

          const payload = (await res.json()) as FitAggregateResponse;
          const days: SyncedFitnessDay[] = [];

          for (const bucket of payload.bucket ?? []) {
            const startMs = Number(bucket.startTimeMillis ?? 0);
            if (!Number.isFinite(startMs) || startMs <= 0) continue;
            const date = new Date(startMs).toISOString().slice(0, 10);

            let steps = 0;
            let hrSum = 0;
            let hrCount = 0;
            let sleepMs = 0;
            let activeMinutes = 0;

            for (const dataset of bucket.dataset ?? []) {
              const sourceId = (dataset.dataSourceId ?? "").toLowerCase();
              for (const point of dataset.point ?? []) {
                const firstVal = point.value?.[0];
                if (sourceId.includes("step_count")) {
                  steps += Number(firstVal?.intVal ?? firstVal?.fpVal ?? 0);
                } else if (sourceId.includes("heart_rate")) {
                  const bpm = Number(firstVal?.fpVal ?? firstVal?.intVal ?? 0);
                  if (bpm > 30 && bpm < 220) {
                    hrSum += bpm;
                    hrCount += 1;
                  }
                } else if (sourceId.includes("sleep")) {
                  const sNs = Number(point.startTimeNanos ?? 0);
                  const eNs = Number(point.endTimeNanos ?? 0);
                  if (eNs > sNs) {
                    sleepMs += (eNs - sNs) / 1_000_000;
                  }
                } else if (sourceId.includes("active_minutes")) {
                  activeMinutes += Number(firstVal?.intVal ?? firstVal?.fpVal ?? 0);
                }
              }
            }

            days.push({
              date,
              source: "google_fit",
              steps: Math.round(steps),
              sleepHours: Number((sleepMs / 3_600_000).toFixed(1)),
              avgHeartRate: hrCount > 0 ? Math.round(hrSum / hrCount) : null,
              activeMinutes: Math.round(activeMinutes),
            });
          }

          return new Response(
            JSON.stringify({
              connected: true,
              syncedAt: new Date().toISOString(),
              days,
            }),
            {
              status: 200,
              headers: {
                "content-type": "application/json; charset=utf-8",
                "cache-control": "no-store",
              },
            },
          );
        } catch (err) {
          return new Response(
            JSON.stringify({
              connected: false,
              error: err instanceof Error ? err.message : "Failed to reach Google Fit API.",
            }),
            {
              status: 500,
              headers: {
                "content-type": "application/json; charset=utf-8",
                "cache-control": "no-store",
              },
            },
          );
        }
      },

      DELETE: async ({ request }: { request: Request }) => {
        const { verifySameOriginRequest } = await import("@/lib/push-scheduler-engine");
        if (!verifySameOriginRequest(request)) {
          return new Response(
            JSON.stringify({ ok: false, error: "Cross-origin disconnect rejected." }),
            {
              status: 403,
              headers: {
                "content-type": "application/json; charset=utf-8",
                "cache-control": "no-store",
              },
            },
          );
        }
        return new Response(JSON.stringify({ disconnected: true }), {
          status: 200,
          headers: {
            "content-type": "application/json; charset=utf-8",
            "cache-control": "no-store",
            "set-cookie": `${COOKIE_NAME}=; HttpOnly; Secure; SameSite=None; Partitioned; Path=/; Max-Age=0`,
          },
        });
      },
    },
  },
});
