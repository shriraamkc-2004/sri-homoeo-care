import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import * as schema from "./schema.ts";

declare global {
  var _postgresPool: Pool | undefined;
}

function readDbEnv(primary: string, fallback?: string): string | undefined {
  if (typeof process === "undefined" || !process.env) return undefined;
  const primaryVal = process.env[primary]?.trim();
  if (primaryVal) return primaryVal;
  if (fallback) {
    const fallbackVal = process.env[fallback]?.trim();
    if (fallbackVal) return fallbackVal;
  }
  return undefined;
}

export function isCloudSqlConfigured(): boolean {
  if (typeof process === "undefined" || !process.env) return false;
  if (process.env["DATABASE_URL"]?.trim()) return true;
  return Boolean(
    readDbEnv("SQL_HOST", "PGHOST") &&
    readDbEnv("SQL_USER", "PGUSER") &&
    readDbEnv("SQL_PASSWORD", "PGPASSWORD") &&
    readDbEnv("SQL_DB_NAME", "PGDATABASE"),
  );
}

export const createPool = (): Pool => {
  if (!globalThis._postgresPool) {
    const connectionString = readDbEnv("DATABASE_URL");
    const rawPort = Number(readDbEnv("SQL_PORT", "PGPORT"));
    const sslFlag = readDbEnv("SQL_SSL", "PGSSL")?.toLowerCase();
    const useSsl =
      sslFlag === "true" || sslFlag === "1" || sslFlag === "require";
    const rejectUnauthorized =
      readDbEnv(
        "SQL_SSL_REJECT_UNAUTHORIZED",
        "PGSSL_REJECT_UNAUTHORIZED",
      )?.toLowerCase() !== "false";
    const maxPool = Math.max(
      2,
      Math.min(50, Number(process.env["SQL_POOL_MAX"] || 10) || 10),
    );
    globalThis._postgresPool = new Pool({
      ...(connectionString
        ? { connectionString }
        : {
            host: readDbEnv("SQL_HOST", "PGHOST"),
            ...(Number.isFinite(rawPort) && rawPort > 0
              ? { port: rawPort }
              : {}),
            user: readDbEnv("SQL_USER", "PGUSER"),
            password: readDbEnv("SQL_PASSWORD", "PGPASSWORD"),
            database: readDbEnv("SQL_DB_NAME", "PGDATABASE"),
          }),
      ...(useSsl ? { ssl: { rejectUnauthorized } } : {}),
      max: maxPool,
      idleTimeoutMillis: 10_000,
      connectionTimeoutMillis: 30_000,
      keepAlive: true,
      keepAliveInitialDelayMillis: 5_000,
    });

    globalThis._postgresPool.on("error", (err) => {
      const msg = err instanceof Error ? err.message : String(err);
      if (/terminated|reset|closed|timeout/i.test(msg)) {
        console.warn("Idle SQL pool client recycled after disconnect:", msg);
      } else {
        console.warn("Idle SQL pool client error:", msg);
      }
    });
  }
  return globalThis._postgresPool;
};

const pool = createPool();

export const db = drizzle(pool, { schema });
export { pool };
