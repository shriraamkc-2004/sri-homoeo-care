import { eq } from "drizzle-orm";
import { db, isCloudSqlConfigured } from "./index.ts";
import { users } from "./schema.ts";

export interface CloudSqlUserRecord {
  id: number;
  uid: string;
  email: string;
  displayName: string | null;
  role: string;
  createdAt: Date;
  updatedAt: Date;
}

export async function getOrCreateUser(
  uid: string,
  email: string,
  displayName?: string | null,
  role = "patient",
): Promise<CloudSqlUserRecord | null> {
  if (!isCloudSqlConfigured()) return null;
  try {
    const normalizedEmail = email.trim().toLowerCase();

    const existingByUid = await db
      .select()
      .from(users)
      .where(eq(users.uid, uid))
      .limit(1);
    if (existingByUid[0]) {
      const updated = await db
        .update(users)
        .set({
          email: normalizedEmail,
          ...(displayName ? { displayName } : {}),
          updatedAt: new Date(),
        })
        .where(eq(users.id, existingByUid[0].id))
        .returning();
      return updated[0] ?? existingByUid[0];
    }

    const existingByEmail = await db
      .select()
      .from(users)
      .where(eq(users.email, normalizedEmail))
      .limit(1);
    if (existingByEmail[0]) {
      const updated = await db
        .update(users)
        .set({
          uid,
          ...(displayName ? { displayName } : {}),
          updatedAt: new Date(),
        })
        .where(eq(users.id, existingByEmail[0].id))
        .returning();
      return updated[0] ?? existingByEmail[0];
    }

    const result = await db
      .insert(users)
      .values({
        uid,
        email: normalizedEmail,
        displayName: displayName ?? null,
        role,
      })
      .onConflictDoUpdate({
        target: users.uid,
        set: {
          email: normalizedEmail,
          ...(displayName ? { displayName } : {}),
          updatedAt: new Date(),
        },
      })
      .returning();

    return result[0] ?? null;
  } catch (error) {
    console.warn(
      "Database user upsert skipped:",
      error instanceof Error ? error.message : error,
    );
    return null;
  }
}

export async function getUserByUid(
  uid: string,
): Promise<CloudSqlUserRecord | null> {
  if (!isCloudSqlConfigured()) return null;
  try {
    const rows = await db
      .select()
      .from(users)
      .where(eq(users.uid, uid))
      .limit(1);
    return rows[0] ?? null;
  } catch (error) {
    console.error("Database user lookup failed:", error);
    throw new Error("Unable to load user profile right now.", { cause: error });
  }
}
