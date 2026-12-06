import { createFileRoute } from "@tanstack/react-router";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export const Route = (createFileRoute as any)("/api/health")({
  server: {
    handlers: {
      GET: async ({ request }: { request: Request }) => {
        const started = Date.now();
        const url = new URL(request.url);
        const probe = url.searchParams.get("probe");

        const { getRuntimeMetrics } = await import("@/lib/production-guard");

        // Fast liveness probe (?probe=live) — zero DB round-trip for container orchestrators / load balancers
        if (probe === "live") {
          return new Response(
            JSON.stringify({
              ok: true,
              probe: "live",
              service: "sri-homoeo-care",
              version: "2.2.0",
              uptimeSec: typeof process !== "undefined" ? Math.floor(process.uptime()) : 0,
              time: new Date().toISOString(),
            }),
            {
              status: 200,
              headers: {
                "content-type": "application/json; charset=utf-8",
                "cache-control": "no-store",
              },
            },
          );
        }

        let db: { success: boolean; message: string } = {
          success: false,
          message: "not_checked",
        };
        let isDbConfigured = false;
        try {
          const { isPostgresConfigured, testDbConnection } = await import("@/lib/postgres");
          isDbConfigured = isPostgresConfigured();
          db = await testDbConnection();
        } catch {
          db = {
            success: false,
            message: "db_connection_error",
          };
        }

        const isProduction = process.env["NODE_ENV"] === "production";
        const body = {
          ok: !isDbConfigured || db.success,
          probe: "ready",
          service: "sri-homoeo-care",
          version: "2.2.0",
          engine: "postgresql",
          persistence: db.success
            ? "postgresql"
            : isDbConfigured
              ? "postgresql_degraded"
              : "memory_fallback",
          time: new Date().toISOString(),
          uptimeSec: typeof process !== "undefined" ? Math.floor(process.uptime()) : 0,
          latencyMs: Date.now() - started,
          database: db.success ? "up" : isDbConfigured ? "down" : "not_configured",
          ...(!isProduction ? { databaseDetail: db.message } : {}),
          metrics: getRuntimeMetrics(),
        };

        const status = isDbConfigured && !db.success ? 503 : 200;
        return new Response(JSON.stringify(body), {
          status,
          headers: {
            "content-type": "application/json; charset=utf-8",
            "cache-control": "no-store",
          },
        });
      },
    },
  },
});
