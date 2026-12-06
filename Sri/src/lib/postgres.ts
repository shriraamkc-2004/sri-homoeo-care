import type pg from "pg";
import { createPool, isCloudSqlConfigured } from "../../../src/db/index.ts";

/**
 * Sri Homoeo Care — Cloud SQL PostgreSQL Pool Bridge
 *
 * Uses the Object Method (`SQL_HOST`, `SQL_USER`, `SQL_PASSWORD`, `SQL_DB_NAME`)
 * via the shared Drizzle/pg connection pool in `src/db/index.ts`.
 * No eager startup probes or reconnect loops.
 */

export function isPostgresConfigured(): boolean {
  return isCloudSqlConfigured();
}

const mockPool = {
  query: async () => ({ rows: [] }),
  connect: async () => ({
    query: async () => ({ rows: [] }),
    release: () => {},
  }),
} as unknown as pg.Pool;

let isConnected = false;

export function getPool(): pg.Pool {
  if (!isCloudSqlConfigured()) return mockPool;
  return createPool();
}

export function toPostgresSql(sql: string): string {
  let i = 0;
  let out = sql.replace(/\?/g, () => `$${++i}`);
  out = out.replace(/IFNULL\s*\(/gi, "COALESCE(");
  out = out.replace(/TIME_FORMAT\s*\(\s*([^,]+),\s*'%H:%i'\s*\)/gi, "to_char($1, 'HH24:MI')");
  return out;
}

export async function query<T = Record<string, unknown>>(
  sql: string,
  params: unknown[] = [],
): Promise<T[]> {
  if (!isCloudSqlConfigured()) return [];
  const text = toPostgresSql(sql);
  try {
    const p = createPool();
    const result = await p.query(text, params);
    isConnected = true;
    return result.rows as T[];
  } catch (error) {
    console.error("Database query failed:", error);
    throw new Error("Database query failed. Please try again later.", { cause: error });
  }
}

export async function testDbConnection(): Promise<{ success: boolean; message: string }> {
  if (!isCloudSqlConfigured()) {
    isConnected = false;
    return {
      success: false,
      message: "Cloud SQL environment variables are not configured in this environment.",
    };
  }
  try {
    const p = createPool();
    await p.query("SELECT 1 AS connected");
    isConnected = true;
    return { success: true, message: "Connected to Cloud SQL PostgreSQL." };
  } catch (error: unknown) {
    isConnected = false;
    console.error("Database connectivity check failed:", error);
    return { success: false, message: "Database temporarily unavailable." };
  }
}

export const testMySqlConnection = testDbConnection;
export const getMySqlPool = getPool;
export { isConnected as isDbConnected };
