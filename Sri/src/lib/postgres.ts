import type pg from "pg";

/**
 * Sri Homoeo Care — PostgreSQL pool for Voroa / Neon / Supabase
 * Lazily loads Node's `pg` driver on the server only so client bundles never pull in Node Buffer/net.
 * query() accepts MySQL-style "?" placeholders and converts to $1, $2, ...
 */

function isServerRuntime(): boolean {
  return typeof window === "undefined" && typeof process !== "undefined";
}

function isProduction(): boolean {
  if (!isServerRuntime()) return false;
  return (
    process.env["NODE_ENV"] === "production" ||
    process.env["VERCEL"] === "1" ||
    Boolean(process.env["CF_PAGES"])
  );
}

const PLACEHOLDER_HOSTS = new Set([
  "host",
  "your-host",
  "your_host",
  "db-host",
  "db_host",
  "postgres-host",
  "placeholder",
  "example.com",
  "db.example.com",
]);

function isPlaceholderHostname(hostname: string | undefined | null): boolean {
  const clean = (hostname ?? "").trim().toLowerCase();
  if (!clean) return true;
  if (PLACEHOLDER_HOSTS.has(clean)) return true;
  if (clean.startsWith("<") || clean.endsWith(">") || clean.includes("your-")) return true;
  return false;
}

function resolveConnectionString(): string | undefined {
  if (!isServerRuntime()) return undefined;
  const raw = (
    process.env["DATABASE_URL"] ||
    process.env["POSTGRES_URL"] ||
    process.env["POSTGRESQL_URL"] ||
    ""
  ).trim();
  if (!raw) return undefined;
  try {
    const parsed = new URL(raw);
    if (isPlaceholderHostname(parsed.hostname)) {
      return undefined;
    }
    return raw;
  } catch {
    return undefined;
  }
}

function resolveConfig(): pg.PoolConfig | null {
  if (!isServerRuntime()) return null;

  const connectionString = resolveConnectionString();
  if (connectionString) return { connectionString };

  const host = (process.env["PGHOST"] || process.env["POSTGRES_HOST"] || "").trim();
  const port = Number(process.env["PGPORT"] || process.env["POSTGRES_PORT"] || 5432);
  const user = (process.env["PGUSER"] || process.env["POSTGRES_USER"] || "").trim();
  const password = process.env["PGPASSWORD"] || process.env["POSTGRES_PASSWORD"] || "";
  const database = process.env["PGDATABASE"] || process.env["POSTGRES_DB"] || "sri_homoeo_clinic";

  // Without a valid non-placeholder connection config, fall back cleanly instead of hanging or failing DNS
  if ((!host && !user) || (host && isPlaceholderHostname(host))) {
    return null;
  }

  if (isProduction() && (!user || password === "")) {
    return null;
  }

  const cfg: pg.PoolConfig = {
    host: host || "localhost",
    port,
    user: user || "postgres",
    password,
    database,
  };

  const useSsl = process.env["PGSSL"] === "true" || process.env["POSTGRES_SSL"] === "true";
  if (useSsl) {
    cfg.ssl = { rejectUnauthorized: process.env["PGSSL_REJECT_UNAUTHORIZED"] !== "false" };
  }

  return cfg;
}

export function isPostgresConfigured(): boolean {
  return resolveConfig() !== null;
}

const mockPool = {
  query: async () => ({ rows: [] }),
  connect: async () => ({
    query: async () => ({ rows: [] }),
    release: () => {},
  }),
} as unknown as pg.Pool;

let pool: pg.Pool | null = null;
let usingMockPool = false;
let isConnected = false;

async function getPoolAsync(): Promise<pg.Pool> {
  if (!pool) {
    const cfg = resolveConfig();
    if (!cfg) {
      usingMockPool = true;
      pool = mockPool;
      return pool;
    }
    try {
      const pgModule = await import("pg");
      const PoolCtor = pgModule.default?.Pool ?? pgModule.Pool;
      pool = new PoolCtor({
        ...cfg,
        max: 10,
        idleTimeoutMillis: 60_000,
        connectionTimeoutMillis: 10_000,
      });
    } catch {
      usingMockPool = true;
      pool = mockPool;
    }
  }
  return pool;
}

export function getPool(): pg.Pool {
  return pool ?? mockPool;
}

/** Convert `?` placeholders to Postgres `$1..$n` and normalize common MySQL SQL. */
export function toPostgresSql(sql: string): string {
  let i = 0;
  let out = sql.replace(/\?/g, () => `$${++i}`);
  out = out.replace(/IFNULL\s*\(/gi, "COALESCE(");
  out = out.replace(/TIME_FORMAT\s*\(\s*([^,]+),\s*'%H:%i'\s*\)/gi, "to_char($1, 'HH24:MI')");
  out = out.replace(/\bTRUE\b/g, "TRUE");
  out = out.replace(/\bFALSE\b/g, "FALSE");
  return out;
}

export async function query<T = Record<string, unknown>>(
  sql: string,
  params: unknown[] = [],
): Promise<T[]> {
  const text = toPostgresSql(sql);
  try {
    const p = await getPoolAsync();
    if (usingMockPool) {
      return [];
    }
    const result = await p.query(text, params);
    return result.rows as T[];
  } catch (error) {
    console.error(
      "[Postgres Query Error]:",
      error instanceof Error ? error.message : "query failed",
    );
    throw error;
  }
}

export async function testDbConnection(): Promise<{ success: boolean; message: string }> {
  try {
    const p = await getPoolAsync();
    if (usingMockPool) {
      isConnected = false;
      return {
        success: false,
        message: "Database not configured — running with in-memory mock fallback.",
      };
    }
    await p.query("SELECT 1 AS connected");
    isConnected = true;
    return { success: true, message: "Connected to PostgreSQL successfully." };
  } catch (error: unknown) {
    isConnected = false;
    const message = error instanceof Error ? error.message : "Unreachable";
    return { success: false, message: `PostgreSQL Error: ${message}` };
  }
}

// Back-compat aliases used by older imports
export const testMySqlConnection = testDbConnection;
export const getMySqlPool = getPool;
export { isConnected as isDbConnected };
