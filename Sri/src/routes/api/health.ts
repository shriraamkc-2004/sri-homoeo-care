import { createFileRoute } from "@tanstack/react-router";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export const Route = (createFileRoute as any)("/api/health")({
  server: {
    handlers: {
      GET: async () => {
        const started = Date.now();
        let db: { success: boolean; message: string } = {
          success: false,
          message: "not_checked",
        };
        let isDbConfigured = false;
        try {
          const { isPostgresConfigured, testDbConnection } = await import("@/lib/postgres");
          isDbConfigured = isPostgresConfigured();
          db = await testDbConnection();
        } catch (error) {
          db = {
            success: false,
            message: error instanceof Error ? error.message : "db_error",
          };
        }

        const body = {
          ok: !isDbConfigured || db.success,
          service: "sri-homoeo-care",
          version: "1.3.0",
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
          databaseDetail: db.message,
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
