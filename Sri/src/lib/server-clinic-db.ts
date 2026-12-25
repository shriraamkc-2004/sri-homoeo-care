import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { and, eq, sql } from "drizzle-orm";
import { db, isCloudSqlConfigured } from "../../../src/db/index.ts";
import {
  clinicAuthAccounts,
  clinicPaymentOrders,
  clinicStateSnapshots,
} from "../../../src/db/schema.ts";
import { getOrCreateUser } from "../../../src/db/users.ts";
import { hashPassword, isHashedPassword, verifyPassword } from "@/lib/security";
import type { ClinicStoreState, PortalRole, UserAccount } from "@/lib/clinic-store";

/**
 * Sri Homoeo Care — Server-Side PostgreSQL Persistence & Auth Session Engine
 *
 * - Persists clinic state, scrypt-hashed auth accounts, and Razorpay payment orders in PostgreSQL
 *   whenever `SQL_HOST`, `SQL_DB_NAME`, `SQL_USER`, and `SQL_PASSWORD` are configured.
 * - Falls back cleanly to server-side in-memory storage during local preview without DB credentials.
 * - Signs short-lived Bearer tokens with HMAC-SHA256 (`AUTH_SESSION_SECRET` or ephemeral boot secret).
 * - Enforces strict role-based read redaction and write guards so patients never access other
 *   patients' records, clinical notes, or doctor-only feedback.
 */

export interface AuthSessionPayload {
  sid: string;
  userId: string;
  role: PortalRole;
  email: string;
  fullName: string;
  persistent: boolean;
  /** null for doctor sessions that remain valid until explicit sign-out */
  exp: number | null;
}

export interface PersistedAuthAccount {
  id: string;
  role: PortalRole;
  fullName: string;
  username?: string | undefined;
  email: string;
  mobile: string;
  passwordHash: string;
  profile: Omit<UserAccount, "password">;
}

// Server-only precomputed scrypt hashes for initial clinic accounts (zero plaintext credentials in client bundles)
const DEFAULT_DOCTOR_USERNAME = "doctor";
const DEFAULT_ADMIN_USERNAME = "7845250204";
const INITIAL_SERVER_PASSWORD_HASHES: Readonly<Record<string, string>> = {
  "usr-admin-01":
    "scrypt:5196b812aae3936d5acc2dd83a8fd8b5:4546c4c1680ebded01c5d3395001bfe18e9cf130da9cc92697d39657403f6ebe40114da057236c24b9b85daa19d366532cee49eb7acb851d2bfad6cd14304032",
  "usr-doctor-01":
    "scrypt:0c29e8274f2fd9b313b00c8abb93a7bc:7b2e544e0f1a646257c67b02649a89de3989000fb0cd56ac1aaddc9c1610ce2718a8f0933f2f9984a8df96876d7c64e47b6d124e876e5d224b0df8b000faa9dd",
  "usr-patient-preview":
    "scrypt:f7c357a96593fd524e14c8fccffb67cc:151f54a18d4c4c44c748afc2da4bb7a404324afbdbe3559d14f6f651798c89f0884bc05b1247e3294f0d7681189f9d0532b0e38fb01660bb2f8a8d7969c71762",
};

function getEffectiveDoctorUsername(): string {
  const fromEnv = process.env["DOCTOR_LOGIN_USERNAME"]?.trim();
  return fromEnv && fromEnv.length >= 2 ? fromEnv.toLowerCase() : DEFAULT_DOCTOR_USERNAME;
}

function getEffectiveAdminUsername(): string {
  const fromEnv = process.env["ADMIN_LOGIN_USERNAME"]?.trim();
  return fromEnv && fromEnv.length >= 2 ? fromEnv.toLowerCase() : DEFAULT_ADMIN_USERNAME;
}

// Ephemeral in-memory signing secret fallback when AUTH_SESSION_SECRET is unset
const EPHEMERAL_SESSION_SECRET = randomBytes(32).toString("hex");
const STANDARD_SESSION_TTL_MS = 12 * 60 * 60 * 1000; // 12 hours for non-persistent standard sessions
const EXTENDED_SESSION_TTL_MS = 30 * 24 * 60 * 60 * 1000; // 30 days for optional patient remember-me
const DOCTOR_COOKIE_MAX_AGE_SEC = 10 * 365 * 24 * 60 * 60; // 10 years (until explicit logout)
export const SESSION_COOKIE_NAME = "shc_session";

// Server-side revocation set so explicit logout immediately invalidates persistent doctor tokens
const revokedSessionIds = new Set<string>();

function getSessionSecret(): string {
  const fromEnv = process.env["AUTH_SESSION_SECRET"]?.trim();
  return fromEnv && fromEnv.length >= 16 ? fromEnv : EPHEMERAL_SESSION_SECRET;
}

function base64UrlEncode(input: string): string {
  return Buffer.from(input, "utf8").toString("base64url");
}

function base64UrlDecode(input: string): string {
  return Buffer.from(input, "base64url").toString("utf8");
}

export function issueSessionToken(
  account: {
    id: string;
    role: PortalRole;
    email: string;
    fullName: string;
  },
  options?: { rememberMe?: boolean | undefined },
): string {
  // Doctor sessions stay active until explicit manual sign-out (no 30-day limit)
  const isDoctorPersistent = account.role === "doctor";
  const ttlMs = options?.rememberMe ? EXTENDED_SESSION_TTL_MS : STANDARD_SESSION_TTL_MS;
  const payload: AuthSessionPayload = {
    sid: randomBytes(16).toString("hex"),
    userId: account.id,
    role: account.role,
    email: account.email,
    fullName: account.fullName,
    persistent: isDoctorPersistent,
    exp: isDoctorPersistent ? null : Date.now() + ttlMs,
  };
  const encoded = base64UrlEncode(JSON.stringify(payload));
  const sig = createHmac("sha256", getSessionSecret()).update(encoded).digest("base64url");
  return `${encoded}.${sig}`;
}

export function revokeSessionToken(session: AuthSessionPayload | null | undefined) {
  if (session?.sid) {
    revokedSessionIds.add(session.sid);
  }
}

export function buildSessionSetCookieHeader(
  request: Request,
  token: string,
  role: PortalRole,
  rememberMe = true,
): string {
  const isSecure =
    request.url.startsWith("https://") || request.headers.get("x-forwarded-proto") === "https";
  const maxAge =
    role === "doctor"
      ? DOCTOR_COOKIE_MAX_AGE_SEC
      : rememberMe
        ? Math.floor(EXTENDED_SESSION_TTL_MS / 1000)
        : Math.floor(STANDARD_SESSION_TTL_MS / 1000);
  const sameSite = isSecure ? "SameSite=None; Secure; Partitioned" : "SameSite=Lax";
  return `${SESSION_COOKIE_NAME}=${encodeURIComponent(token)}; Path=/; HttpOnly; Max-Age=${maxAge}; ${sameSite}`;
}

export function buildClearSessionCookieHeader(request: Request): string {
  const isSecure =
    request.url.startsWith("https://") || request.headers.get("x-forwarded-proto") === "https";
  const sameSite = isSecure ? "SameSite=None; Secure; Partitioned" : "SameSite=Lax";
  return `${SESSION_COOKIE_NAME}=; Path=/; HttpOnly; Max-Age=0; ${sameSite}`;
}

export function verifySessionTokenString(
  token: string | null | undefined,
): AuthSessionPayload | null {
  if (!token) return null;
  const parts = token.split(".");
  if (parts.length !== 2) return null;
  const [encoded, providedSig] = parts;
  if (!encoded || !providedSig) return null;

  const expectedSig = createHmac("sha256", getSessionSecret()).update(encoded).digest("base64url");
  const providedBuf = Buffer.from(providedSig, "utf8");
  const expectedBuf = Buffer.from(expectedSig, "utf8");
  if (providedBuf.length !== expectedBuf.length || !timingSafeEqual(providedBuf, expectedBuf)) {
    return null;
  }

  try {
    const parsed = JSON.parse(base64UrlDecode(encoded)) as AuthSessionPayload;
    if (!parsed.userId || !parsed.role) return null;
    if (parsed.sid && revokedSessionIds.has(parsed.sid)) return null;
    // Doctor persistent sessions have exp === null and stay valid until explicit sign-out
    if (parsed.exp !== null) {
      if (typeof parsed.exp !== "number" || Date.now() > parsed.exp) return null;
    } else if (parsed.role !== "doctor") {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

function readCookieValue(cookieHeader: string, name: string): string | null {
  if (!cookieHeader) return null;
  const prefix = `${name}=`;
  for (const rawPart of cookieHeader.split(";")) {
    const part = rawPart.trim();
    if (part.startsWith(prefix)) {
      try {
        return decodeURIComponent(part.slice(prefix.length));
      } catch {
        return part.slice(prefix.length);
      }
    }
  }
  return null;
}

export function extractBearerSession(request: Request): AuthSessionPayload | null {
  const authHeader = request.headers.get("authorization") ?? "";
  if (authHeader.toLowerCase().startsWith("bearer ")) {
    const token = authHeader.slice(7).trim();
    const verified = verifySessionTokenString(token);
    if (verified) return verified;
  }
  const cookieToken = readCookieValue(request.headers.get("cookie") ?? "", SESSION_COOKIE_NAME);
  if (cookieToken) {
    return verifySessionTokenString(cookieToken);
  }
  return null;
}

/* -------------------------------------------------------------------------- */
/* PostgreSQL Table Bootstrap + In-Memory Fallback                            */
/* -------------------------------------------------------------------------- */

let serverMemorySnapshot: { state: ClinicStoreState; updatedAt: string } | null = null;
const serverMemoryAccounts = new Map<string, PersistedAuthAccount>();

/**
 * Checks whether Cloud SQL runtime credentials are present.
 * Schema tables are provisioned via Drizzle Kit (`UpdateSchema`), never via runtime DDL.
 */
export async function ensureClinicServerTables(): Promise<boolean> {
  return isCloudSqlConfigured();
}

function stripUserPassword(user: UserAccount): Omit<UserAccount, "password"> {
  const { password: _omitted, ...safeUser } = user;
  void _omitted;
  return safeUser;
}

function getEffectiveSeedPasswordHash(user: UserAccount): string {
  if (user.role === "doctor") {
    const envPw = process.env["DOCTOR_LOGIN_PASSWORD"]?.trim();
    if (envPw && envPw.length >= 8) return hashPassword(envPw);
  }
  if (user.role === "admin") {
    const envPw = process.env["ADMIN_LOGIN_PASSWORD"]?.trim();
    if (envPw && envPw.length >= 8) return hashPassword(envPw);
  }
  const serverHash = INITIAL_SERVER_PASSWORD_HASHES[user.id];
  if (serverHash) return serverHash;
  if (isHashedPassword(user.password)) return user.password;
  if (user.password && user.password.length >= 8) return hashPassword(user.password);
  return hashPassword(randomBytes(24).toString("hex"));
}

/**
 * Ensures initial clinic accounts exist in the server auth store with scrypt password hashes.
 */
export async function syncSeedAccountsToServer(seedUsers: UserAccount[]): Promise<void> {
  const pgReady = await ensureClinicServerTables();
  const adminUsername = getEffectiveAdminUsername();

  for (const user of seedUsers) {
    const passwordHash = getEffectiveSeedPasswordHash(user);
    const resolvedUsername =
      user.role === "admin" ? adminUsername : user.username?.trim().toLowerCase() || undefined;
    const resolvedMobile =
      user.role === "admin" && user.id === "usr-admin-01" ? "+917845250204" : user.mobile;
    const safeProfile: Omit<UserAccount, "password"> = {
      ...stripUserPassword(user),
      username: resolvedUsername,
      mobile: resolvedMobile,
    };

    if (!serverMemoryAccounts.has(user.id)) {
      serverMemoryAccounts.set(user.id, {
        id: user.id,
        role: user.role,
        fullName: user.fullName,
        username: resolvedUsername,
        email: user.email.toLowerCase(),
        mobile: resolvedMobile,
        passwordHash,
        profile: safeProfile,
      });
    } else if (user.role === "admin") {
      const existingMem = serverMemoryAccounts.get(user.id)!;
      if (existingMem.username !== resolvedUsername || existingMem.mobile === "+919840053971") {
        serverMemoryAccounts.set(user.id, {
          ...existingMem,
          username: resolvedUsername,
          mobile: resolvedMobile,
          profile: { ...existingMem.profile, username: resolvedUsername, mobile: resolvedMobile },
        });
      }
    }

    if (pgReady) {
      try {
        await db
          .insert(clinicAuthAccounts)
          .values({
            id: user.id,
            email: user.email.toLowerCase(),
            mobile: resolvedMobile,
            fullName: user.fullName,
            role: user.role,
            passwordHash,
            profileJson: safeProfile,
            updatedAt: new Date(),
          })
          .onConflictDoNothing({ target: clinicAuthAccounts.id });

        if (user.id === "usr-admin-01") {
          await db
            .update(clinicAuthAccounts)
            .set({
              mobile: resolvedMobile,
              passwordHash,
              profileJson: safeProfile,
              updatedAt: new Date(),
            })
            .where(
              and(
                eq(clinicAuthAccounts.id, "usr-admin-01"),
                eq(clinicAuthAccounts.mobile, "+919840053971"),
              ),
            );
        }
      } catch (error) {
        console.error("Seed account sync failed:", error);
      }
    }
  }
}

export async function authenticateServerAccount(
  identifier: string,
  password: string,
  seedUsers: UserAccount[],
): Promise<{
  ok: boolean;
  account?: PersistedAuthAccount;
  error?: string;
}> {
  await syncSeedAccountsToServer(seedUsers);
  const pgReady = await ensureClinicServerTables();

  const normalized = identifier.trim().toLowerCase();
  const digits = normalized.replace(/\D/g, "").slice(-10);
  const adminUsername = getEffectiveAdminUsername();
  const doctorUsername = getEffectiveDoctorUsername();
  const isAdminUsernameMatch = normalized === adminUsername;
  const isDoctorUsernameMatch = normalized === doctorUsername;

  let found: PersistedAuthAccount | null = null;

  if (pgReady) {
    try {
      const rows = await db
        .select()
        .from(clinicAuthAccounts)
        .where(
          sql`LOWER(${clinicAuthAccounts.email}) = ${normalized}
            OR LOWER(${clinicAuthAccounts.fullName}) = ${normalized}
            OR LOWER(COALESCE(${clinicAuthAccounts.profileJson}->>'username', '')) = ${normalized}
            OR (${isAdminUsernameMatch} = TRUE AND ${clinicAuthAccounts.role} = 'admin')
            OR (${isDoctorUsernameMatch} = TRUE AND ${clinicAuthAccounts.role} = 'doctor')
            OR (LENGTH(${digits}) = 10 AND RIGHT(REGEXP_REPLACE(COALESCE(${clinicAuthAccounts.mobile}, ''), '[^0-9]', '', 'g'), 10) = ${digits})`,
        )
        .limit(1);
      const row = rows[0];
      if (row) {
        const profile = row.profileJson as Omit<UserAccount, "password">;
        found = {
          id: row.id,
          role: row.role as PortalRole,
          fullName: row.fullName,
          username:
            profile?.username ??
            (row.role === "admin"
              ? adminUsername
              : row.role === "doctor"
                ? doctorUsername
                : undefined),
          email: row.email,
          mobile: row.mobile ?? "",
          passwordHash: row.passwordHash,
          profile,
        };
      }
    } catch (error) {
      console.error("Database account lookup failed:", error);
    }
  }

  if (!found) {
    for (const acc of serverMemoryAccounts.values()) {
      const accDigits = acc.mobile.replace(/\D/g, "").slice(-10);
      const emailPrefix = acc.email.split("@")[0]?.toLowerCase() ?? "";
      const accUsername = acc.username?.toLowerCase() ?? "";
      if (
        acc.email.toLowerCase() === normalized ||
        (accUsername && accUsername === normalized) ||
        (acc.role === "admin" && isAdminUsernameMatch) ||
        (acc.role === "doctor" && isDoctorUsernameMatch) ||
        emailPrefix === normalized ||
        acc.fullName.toLowerCase() === normalized ||
        (digits.length === 10 && accDigits === digits)
      ) {
        found = acc;
        break;
      }
    }
  }

  if (!found) {
    return { ok: false, error: "Invalid clinic credentials." };
  }

  // Env override takes precedence for doctor/admin staff accounts
  if (found.role === "doctor" && process.env["DOCTOR_LOGIN_PASSWORD"]?.trim()) {
    const expected = Buffer.from(process.env["DOCTOR_LOGIN_PASSWORD"].trim(), "utf8");
    const given = Buffer.from(password, "utf8");
    if (expected.length === given.length && timingSafeEqual(expected, given)) {
      return { ok: true, account: found };
    }
    return { ok: false, error: "Invalid clinic credentials." };
  }
  if (found.role === "admin" && process.env["ADMIN_LOGIN_PASSWORD"]?.trim()) {
    const expected = Buffer.from(process.env["ADMIN_LOGIN_PASSWORD"].trim(), "utf8");
    const given = Buffer.from(password, "utf8");
    if (expected.length === given.length && timingSafeEqual(expected, given)) {
      return { ok: true, account: found };
    }
    return { ok: false, error: "Invalid clinic credentials." };
  }

  if (!verifyPassword(password, found.passwordHash)) {
    return { ok: false, error: "Invalid clinic credentials." };
  }

  return { ok: true, account: found };
}

export async function registerPatientServerAccount(
  user: UserAccount,
  rawPassword: string,
  seedUsers: UserAccount[],
): Promise<{ ok: boolean; account?: PersistedAuthAccount; error?: string }> {
  await syncSeedAccountsToServer(seedUsers);
  const pgReady = await ensureClinicServerTables();

  const normalizedEmail = user.email.trim().toLowerCase();
  const safeUser: Omit<UserAccount, "password"> = {
    ...stripUserPassword(user),
    role: "patient", // Enforce patient-only self-registration on the server
    email: normalizedEmail,
  };

  let passwordHash: string;
  try {
    passwordHash = hashPassword(rawPassword);
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Password does not meet security policy.",
    };
  }

  if (pgReady) {
    try {
      const existing = await db
        .select({ id: clinicAuthAccounts.id })
        .from(clinicAuthAccounts)
        .where(sql`LOWER(${clinicAuthAccounts.email}) = ${normalizedEmail}`)
        .limit(1);
      if (existing.length > 0) {
        return { ok: false, error: "An account with this email already exists." };
      }

      await db.insert(clinicAuthAccounts).values({
        id: safeUser.id,
        email: normalizedEmail,
        mobile: safeUser.mobile,
        fullName: safeUser.fullName,
        role: "patient",
        passwordHash,
        profileJson: safeUser,
        updatedAt: new Date(),
      });
    } catch (error) {
      console.error("Database patient registration failed:", error);
      return { ok: false, error: "Unable to create patient account right now. Please try again." };
    }
  } else {
    for (const acc of serverMemoryAccounts.values()) {
      if (acc.email.toLowerCase() === normalizedEmail) {
        return { ok: false, error: "An account with this email already exists." };
      }
    }
  }

  const account: PersistedAuthAccount = {
    id: safeUser.id,
    role: "patient",
    fullName: safeUser.fullName,
    email: normalizedEmail,
    mobile: safeUser.mobile,
    passwordHash,
    profile: safeUser,
  };
  serverMemoryAccounts.set(account.id, account);

  try {
    const existingSnap = serverMemorySnapshot;
    if (existingSnap) {
      const hasUser = existingSnap.state.users.some((u) => u.id === safeUser.id);
      if (!hasUser) {
        const nextSnap: ClinicStoreState = {
          ...existingSnap.state,
          users: [...existingSnap.state.users, { ...safeUser, password: "" }],
        };
        await saveClinicSnapshot(nextSnap);
      }
    } else if (pgReady) {
      const rows = await db
        .select({ payload: clinicStateSnapshots.payload })
        .from(clinicStateSnapshots)
        .where(eq(clinicStateSnapshots.id, "primary"))
        .limit(1);
      const snapPayload = rows[0]?.payload as ClinicStoreState | undefined;
      if (snapPayload) {
        const hasUser = snapPayload.users.some((u) => u.id === safeUser.id);
        if (!hasUser) {
          await saveClinicSnapshot({
            ...snapPayload,
            users: [...snapPayload.users, { ...safeUser, password: "" }],
          });
        }
      }
    }
  } catch {
    // Non-fatal: client push /api/clinic/state will also merge ownIncomingUser cleanly
  }

  return { ok: true, account };
}

/**
 * Looks up a safe user profile (password stripped) for session restoration across page reloads.
 */
export async function getServerAccountProfileById(
  userId: string,
): Promise<Omit<UserAccount, "password"> | null> {
  const fromMemory = serverMemoryAccounts.get(userId);
  if (fromMemory) {
    return fromMemory.profile;
  }

  const pgReady = await ensureClinicServerTables();
  if (pgReady) {
    try {
      const rows = await db
        .select({ profileJson: clinicAuthAccounts.profileJson })
        .from(clinicAuthAccounts)
        .where(eq(clinicAuthAccounts.id, userId))
        .limit(1);
      if (rows[0]?.profileJson) {
        return rows[0].profileJson as Omit<UserAccount, "password">;
      }
    } catch (error) {
      console.warn(
        "Session profile lookup fell back to snapshot:",
        error instanceof Error ? error.message : error,
      );
    }
  }

  const snapUser = serverMemorySnapshot?.state.users.find((u) => u.id === userId);
  if (snapUser) {
    return stripUserPassword(snapUser);
  }
  return null;
}

async function ensureUserPresentInClinicSnapshot(
  safeUser: Omit<UserAccount, "password">,
  pgReady: boolean,
): Promise<void> {
  try {
    const existingSnap = serverMemorySnapshot;
    if (existingSnap) {
      const hasUser = existingSnap.state.users.some((u) => u.id === safeUser.id);
      if (!hasUser) {
        await saveClinicSnapshot({
          ...existingSnap.state,
          users: [...existingSnap.state.users, { ...safeUser, password: "" }],
        });
      }
      return;
    }

    if (pgReady) {
      const rows = await db
        .select({ payload: clinicStateSnapshots.payload })
        .from(clinicStateSnapshots)
        .where(eq(clinicStateSnapshots.id, "primary"))
        .limit(1);
      const snapPayload = rows[0]?.payload as ClinicStoreState | undefined;
      if (snapPayload && !snapPayload.users.some((u) => u.id === safeUser.id)) {
        await saveClinicSnapshot({
          ...snapPayload,
          users: [...snapPayload.users, { ...safeUser, password: "" }],
        });
      }
    }
  } catch {
    // Non-fatal: client push /api/clinic/state will also merge ownIncomingUser cleanly
  }
}

/**
 * Links or registers a Firebase Google Sign-In user in Cloud SQL (`users` + `clinic_auth_accounts`)
 * and ensures their patient profile is present in `clinic_state_snapshots` for reload persistence.
 */
export async function authenticateOrRegisterFirebaseGoogleUser(
  firebaseUser: {
    uid: string;
    email: string;
    name?: string | undefined;
  },
  seedUsers: UserAccount[],
): Promise<{ ok: boolean; account?: PersistedAuthAccount; error?: string }> {
  await syncSeedAccountsToServer(seedUsers);
  const pgReady = await ensureClinicServerTables();
  const normalizedEmail = firebaseUser.email.trim().toLowerCase();
  const displayName = firebaseUser.name?.trim() || normalizedEmail.split("@")[0] || "Clinic User";

  if (pgReady) {
    try {
      await getOrCreateUser(firebaseUser.uid, normalizedEmail, displayName, "patient");
    } catch (error) {
      // Non-fatal: keep Google login resilient during transient Cloud SQL cold starts
      console.warn(
        "Non-fatal Firebase users table sync warning:",
        error instanceof Error ? error.message : error,
      );
    }
  }

  // 1. Check if a clinic account already exists for this Firebase UID or email
  let found: PersistedAuthAccount | null = null;
  if (pgReady) {
    try {
      const rows = await db
        .select()
        .from(clinicAuthAccounts)
        .where(
          sql`${clinicAuthAccounts.firebaseUid} = ${firebaseUser.uid}
            OR LOWER(${clinicAuthAccounts.email}) = ${normalizedEmail}`,
        )
        .limit(1);
      const row = rows[0];
      if (row) {
        const profile = row.profileJson as Omit<UserAccount, "password">;
        found = {
          id: row.id,
          role: row.role as PortalRole,
          fullName: row.fullName,
          username: profile?.username,
          email: row.email,
          mobile: row.mobile ?? "",
          passwordHash: row.passwordHash,
          profile,
        };
        if (!row.firebaseUid) {
          await db
            .update(clinicAuthAccounts)
            .set({ firebaseUid: firebaseUser.uid, updatedAt: new Date() })
            .where(eq(clinicAuthAccounts.id, row.id));
        }
      }
    } catch (error) {
      console.warn(
        "Firebase account lookup fell back to memory cache:",
        error instanceof Error ? error.message : error,
      );
    }
  }

  if (!found) {
    for (const acc of serverMemoryAccounts.values()) {
      if (acc.email.toLowerCase() === normalizedEmail) {
        found = acc;
        break;
      }
    }
  }

  if (found) {
    serverMemoryAccounts.set(found.id, found);
    await ensureUserPresentInClinicSnapshot(found.profile, pgReady);
    return { ok: true, account: found };
  }

  // 2. Provision a new patient profile linked to this Firebase UID
  const nowIso = new Date().toISOString();
  const newUserId = `usr-fb-${firebaseUser.uid.slice(0, 12)}`;
  const placeholderHash = hashPassword(`Fb#${randomBytes(16).toString("hex")}A1!`);
  const safeProfile: Omit<UserAccount, "password"> = {
    id: newUserId,
    role: "patient",
    fullName: displayName,
    dob: "1995-01-01",
    gender: "Prefer not to say",
    mobile: "",
    email: normalizedEmail,
    preferredLanguage: "en",
    addresses: [],
    minorProfiles: [],
    trustedDevices: [],
    consents: {
      termsAcceptedAt: nowIso,
      privacyAcceptedAt: nowIso,
      telehealthDisclaimerAt: nowIso,
      dataProcessingAt: nowIso,
      marketingOptIn: false,
      marketingUpdatedAt: nowIso,
    },
    notificationPrefs: {
      whatsapp: true,
      sms: true,
      email: true,
      inApp: true,
      push: true,
    },
    mobileVerified: false,
    emailVerified: true,
    noShowCount: 0,
    createdAt: nowIso,
  };

  let persistedAccount: PersistedAuthAccount = {
    id: newUserId,
    role: "patient",
    fullName: displayName,
    email: normalizedEmail,
    mobile: "",
    passwordHash: placeholderHash,
    profile: safeProfile,
  };

  if (pgReady) {
    try {
      const inserted = await db
        .insert(clinicAuthAccounts)
        .values({
          id: newUserId,
          firebaseUid: firebaseUser.uid,
          email: normalizedEmail,
          mobile: "",
          fullName: displayName,
          role: "patient",
          passwordHash: placeholderHash,
          profileJson: safeProfile,
          updatedAt: new Date(),
        })
        .onConflictDoUpdate({
          target: clinicAuthAccounts.email,
          set: {
            firebaseUid: firebaseUser.uid,
            updatedAt: new Date(),
          },
        })
        .returning();

      const row = inserted[0];
      if (row) {
        const rowProfile = row.profileJson as Omit<UserAccount, "password">;
        persistedAccount = {
          id: row.id,
          role: row.role as PortalRole,
          fullName: row.fullName,
          username: rowProfile?.username,
          email: row.email,
          mobile: row.mobile ?? "",
          passwordHash: row.passwordHash,
          profile: rowProfile,
        };
      }
    } catch (error) {
      console.warn(
        "Firebase patient DB persistence fell back to memory cache:",
        error instanceof Error ? error.message : error,
      );
    }
  }

  serverMemoryAccounts.set(persistedAccount.id, persistedAccount);
  await ensureUserPresentInClinicSnapshot(persistedAccount.profile, pgReady);
  return { ok: true, account: persistedAccount };
}

export async function verifyDoctorPasswordServer(
  password: string,
  seedUsers: UserAccount[],
): Promise<boolean> {
  const doctorSeed = seedUsers.find((u) => u.role === "doctor");
  if (!doctorSeed) return false;
  const res = await authenticateServerAccount(doctorSeed.email, password, seedUsers);
  return res.ok && res.account?.role === "doctor";
}

export async function changeServerAccountPassword(
  userId: string,
  currentPassword: string,
  newPassword: string,
  seedUsers: UserAccount[],
): Promise<{ ok: boolean; error?: string }> {
  await syncSeedAccountsToServer(seedUsers);
  const pgReady = await ensureClinicServerTables();

  let target: PersistedAuthAccount | null = serverMemoryAccounts.get(userId) ?? null;

  if (pgReady) {
    try {
      const rows = await db
        .select()
        .from(clinicAuthAccounts)
        .where(eq(clinicAuthAccounts.id, userId))
        .limit(1);
      const row = rows[0];
      if (row) {
        const profile = row.profileJson as Omit<UserAccount, "password">;
        target = {
          id: row.id,
          role: row.role as PortalRole,
          fullName: row.fullName,
          username: profile?.username,
          email: row.email,
          mobile: row.mobile ?? "",
          passwordHash: row.passwordHash,
          profile,
        };
      }
    } catch (error) {
      console.error("Database account lookup failed:", error);
    }
  }

  if (!target) {
    return { ok: false, error: "Account not found." };
  }

  if (target.role === "admin" && process.env["ADMIN_LOGIN_PASSWORD"]?.trim()) {
    return {
      ok: false,
      error:
        "Admin password is managed by the ADMIN_LOGIN_PASSWORD server secret. Update it in your deployment environment variables.",
    };
  }
  if (target.role === "doctor" && process.env["DOCTOR_LOGIN_PASSWORD"]?.trim()) {
    return {
      ok: false,
      error:
        "Doctor password is managed by the DOCTOR_LOGIN_PASSWORD server secret. Update it in your deployment environment variables.",
    };
  }

  if (!verifyPassword(currentPassword, target.passwordHash)) {
    return { ok: false, error: "Current password is incorrect." };
  }

  let nextHash: string;
  try {
    nextHash = hashPassword(newPassword);
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "New password does not meet security policy.",
    };
  }

  const updated: PersistedAuthAccount = {
    ...target,
    passwordHash: nextHash,
  };
  serverMemoryAccounts.set(userId, updated);

  if (pgReady) {
    try {
      await db
        .update(clinicAuthAccounts)
        .set({ passwordHash: nextHash, updatedAt: new Date() })
        .where(eq(clinicAuthAccounts.id, userId));
    } catch (error) {
      console.error("Password update failed:", error);
      return { ok: false, error: "Unable to save updated password right now." };
    }
  }

  return { ok: true };
}

export async function resetServerAccountPasswordByIdentifier(
  identifier: string,
  newPassword: string,
  seedUsers: UserAccount[],
): Promise<{ ok: boolean; error?: string }> {
  await syncSeedAccountsToServer(seedUsers);
  const pgReady = await ensureClinicServerTables();

  const normalized = identifier.trim().toLowerCase();
  const digits = normalized.replace(/\D/g, "").slice(-10);

  let target: PersistedAuthAccount | null = null;

  if (pgReady) {
    try {
      const rows = await db
        .select()
        .from(clinicAuthAccounts)
        .where(
          sql`LOWER(${clinicAuthAccounts.email}) = ${normalized}
            OR (LENGTH(${digits}) = 10 AND RIGHT(REGEXP_REPLACE(COALESCE(${clinicAuthAccounts.mobile}, ''), '[^0-9]', '', 'g'), 10) = ${digits})`,
        )
        .limit(1);
      const row = rows[0];
      if (row) {
        const profile = row.profileJson as Omit<UserAccount, "password">;
        target = {
          id: row.id,
          role: row.role as PortalRole,
          fullName: row.fullName,
          username: profile?.username,
          email: row.email,
          mobile: row.mobile ?? "",
          passwordHash: row.passwordHash,
          profile,
        };
      }
    } catch (error) {
      console.error("Recovery account lookup failed:", error);
    }
  }

  if (!target) {
    for (const acc of serverMemoryAccounts.values()) {
      const accDigits = acc.mobile.replace(/\D/g, "").slice(-10);
      if (
        acc.email.toLowerCase() === normalized ||
        (digits.length === 10 && accDigits === digits)
      ) {
        target = acc;
        break;
      }
    }
  }

  if (!target) {
    return { ok: false, error: "No clinic account found for that mobile number or email." };
  }

  if (target.role === "admin" && process.env["ADMIN_LOGIN_PASSWORD"]?.trim()) {
    return {
      ok: false,
      error: "Admin password is managed by the ADMIN_LOGIN_PASSWORD server environment variable.",
    };
  }
  if (target.role === "doctor" && process.env["DOCTOR_LOGIN_PASSWORD"]?.trim()) {
    return {
      ok: false,
      error: "Doctor password is managed by the DOCTOR_LOGIN_PASSWORD server environment variable.",
    };
  }

  let nextHash: string;
  try {
    nextHash = hashPassword(newPassword);
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "New password does not meet security policy.",
    };
  }

  serverMemoryAccounts.set(target.id, {
    ...target,
    passwordHash: nextHash,
  });

  if (pgReady) {
    try {
      await db
        .update(clinicAuthAccounts)
        .set({ passwordHash: nextHash, updatedAt: new Date() })
        .where(eq(clinicAuthAccounts.id, target.id));
    } catch (error) {
      console.error("Recovery password update failed:", error);
      return { ok: false, error: "Unable to save new password right now." };
    }
  }

  return { ok: true };
}

/* -------------------------------------------------------------------------- */
/* Clinic Workspace Snapshot Persistence (Cloud SQL + Server Memory)          */
/* -------------------------------------------------------------------------- */

export async function loadClinicSnapshot(defaultStateFactory: () => ClinicStoreState): Promise<{
  state: ClinicStoreState;
  persistence: "postgresql" | "memory";
  updatedAt: string;
}> {
  const pgReady = await ensureClinicServerTables();
  if (pgReady) {
    try {
      const rows = await db
        .select({
          payload: clinicStateSnapshots.payload,
          updatedAt: clinicStateSnapshots.updatedAt,
        })
        .from(clinicStateSnapshots)
        .where(eq(clinicStateSnapshots.id, "primary"))
        .limit(1);
      if (rows[0]?.payload) {
        const snapState = rows[0].payload as ClinicStoreState;
        const updatedAt =
          rows[0].updatedAt instanceof Date
            ? rows[0].updatedAt.toISOString()
            : String(rows[0].updatedAt);
        serverMemorySnapshot = { state: snapState, updatedAt };
        return { state: snapState, persistence: "postgresql", updatedAt };
      }

      const initial = defaultStateFactory();
      const nowIso = new Date().toISOString();
      await db
        .insert(clinicStateSnapshots)
        .values({
          id: "primary",
          payload: initial,
          updatedAt: new Date(),
        })
        .onConflictDoNothing({ target: clinicStateSnapshots.id });
      serverMemorySnapshot = { state: initial, updatedAt: nowIso };
      return { state: initial, persistence: "postgresql", updatedAt: nowIso };
    } catch (error) {
      const msg = error instanceof Error ? error.message : String(error);
      console.warn("Clinic snapshot read fell back to memory cache:", msg);
    }
  }

  if (!serverMemorySnapshot) {
    serverMemorySnapshot = {
      state: defaultStateFactory(),
      updatedAt: new Date().toISOString(),
    };
  }
  return {
    state: serverMemorySnapshot.state,
    persistence: "memory",
    updatedAt: serverMemorySnapshot.updatedAt,
  };
}

export async function saveClinicSnapshot(
  nextState: ClinicStoreState,
): Promise<{ persistence: "postgresql" | "memory"; updatedAt: string }> {
  const nowIso = new Date().toISOString();
  serverMemorySnapshot = { state: nextState, updatedAt: nowIso };

  const pgReady = await ensureClinicServerTables();
  if (pgReady) {
    try {
      await db
        .insert(clinicStateSnapshots)
        .values({
          id: "primary",
          payload: nextState,
          updatedAt: new Date(),
        })
        .onConflictDoUpdate({
          target: clinicStateSnapshots.id,
          set: {
            payload: nextState,
            updatedAt: new Date(),
          },
        });
      return { persistence: "postgresql", updatedAt: nowIso };
    } catch (error) {
      const msg = error instanceof Error ? error.message : String(error);
      console.warn("Clinic snapshot save fell back to memory cache:", msg);
    }
  }

  return { persistence: "memory", updatedAt: nowIso };
}

export function computeOccupiedSlotsByDate(
  appointments: ClinicStoreState["appointments"],
): Record<string, string[]> {
  const map: Record<string, Set<string>> = {};
  for (const appt of appointments) {
    if (appt.status === "Cancelled" || !appt.date || !appt.slotTime) continue;
    let set = map[appt.date];
    if (!set) {
      set = new Set<string>();
      map[appt.date] = set;
    }
    set.add(appt.slotTime);
  }
  const result: Record<string, string[]> = {};
  for (const [date, set] of Object.entries(map)) {
    result[date] = Array.from(set).sort();
  }
  return result;
}

/**
 * Strict role-based redaction before returning clinic state over HTTP.
 * Strips every user's password and enforces patient isolation, clinical note privacy,
 * and doctor-only feedback visibility.
 */
export function sanitizeClinicStateForSession(
  full: ClinicStoreState,
  session: AuthSessionPayload | null,
): Partial<ClinicStoreState> {
  const occupiedSlotsByDate = computeOccupiedSlotsByDate(full.appointments);
  const pausedSlotTimesByDate = full.pausedSlotTimesByDate ?? {};

  // Unauthenticated public visitor: ONLY non-PII slot occupancy & clinic unavailable dates
  if (!session) {
    return {
      unavailableDates: full.unavailableDates,
      pausedSlotTimesByDate,
      occupiedSlotsByDate,
      tokenCountersByDate: full.tokenCountersByDate,
      appointments: full.appointments.map((a) => ({
        ...a,
        patientUserId: "redacted",
        profileId: "redacted",
        patientName: "Booked Slot",
        patientAge: 0,
        patientGender: "Redacted",
        patientMobile: "",
        patientEmail: "",
        reason: "",
        symptoms: "",
        duration: "",
        currentMedications: "",
        allergies: "",
        patientNote: undefined,
        emergencyContact: undefined,
        attachedDocumentIds: [],
        privateClinicalNotes: "",
        patientVisibleSummary: "",
        prescriptions: [],
        feedback: undefined,
      })),
    };
  }

  const sanitizedUsers: UserAccount[] = full.users.map((u) => ({
    ...u,
    password: "",
  }));

  if (session.role === "doctor") {
    return {
      ...full,
      activeUserId: session.userId,
      users: sanitizedUsers,
      occupiedSlotsByDate,
      pausedSlotTimesByDate,
    };
  }

  if (session.role === "admin") {
    return {
      ...full,
      activeUserId: session.userId,
      users: sanitizedUsers,
      occupiedSlotsByDate,
      pausedSlotTimesByDate,
      appointments: full.appointments.map((a) => ({
        ...a,
        // Admins never receive doctor's private clinical notes or doctor-only feedback text
        privateClinicalNotes: "",
        feedback: a.feedback
          ? {
              consultationRating: 0,
              platformRating: 0,
              comment: "",
              doctorOnlyVisibility: true,
              submittedAt: a.feedback.submittedAt,
            }
          : undefined,
      })),
    };
  }

  // Patient role: strict isolation to own userId + anonymized slot occupancy for other patients
  const ownWellness = full.wellnessLogsByUser?.[session.userId];
  const ownVitals = full.vitalsLogsByUser?.[session.userId];
  const ownAdherence = full.medicationAdherenceByUser?.[session.userId];

  return {
    ...full,
    activeUserId: session.userId,
    users: sanitizedUsers.filter((u) => u.id === session.userId),
    occupiedSlotsByDate,
    pausedSlotTimesByDate,
    appointments: full.appointments
      .filter((a) => a.patientUserId === session.userId)
      .map((a) => ({
        ...a,
        privateClinicalNotes: "",
      })),
    documents: full.documents.filter((d) => d.patientUserId === session.userId),
    waitlist: full.waitlist.filter((w) => w.patientUserId === session.userId),
    deliveries: full.deliveries.filter((d) => d.patientUserId === session.userId),
    notifications: full.notifications.filter((n) => n.userId === session.userId),
    tickets: full.tickets.filter((t) => t.patientUserId === session.userId),
    dobRequests: full.dobRequests.filter((r) => r.patientUserId === session.userId),
    recoveryRequests: [],
    auditLogs: [],
    wellnessLogsByUser: ownWellness ? { [session.userId]: ownWellness } : {},
    vitalsLogsByUser: ownVitals ? { [session.userId]: ownVitals } : {},
    medicationAdherenceByUser: ownAdherence ? { [session.userId]: ownAdherence } : {},
  };
}

function mergeArrayById<T extends { id: string }>(preferred: T[] | undefined, existing: T[]): T[] {
  if (!Array.isArray(preferred)) return existing;
  const seen = new Set<string>();
  const out: T[] = [];
  for (const item of preferred) {
    if (!item?.id || seen.has(item.id)) continue;
    seen.add(item.id);
    out.push(item);
  }
  for (const item of existing) {
    if (!item?.id || seen.has(item.id)) continue;
    seen.add(item.id);
    out.push(item);
  }
  return out;
}

const DELIVERY_STAGE_ORDER: Record<string, number> = {
  "Request Received": 0,
  "Delivery Fee Paid": 1,
  "Preparing Remedies": 2,
  Dispatched: 3,
  "Out for Delivery": 4,
  Delivered: 5,
};

/**
 * Safely merges client state mutations into the canonical server snapshot according
 * to the authenticated caller's role, preventing privilege escalation or cross-patient tampering
 * while avoiding concurrent write loss between Web and Android APK.
 */
export function mergeClinicStateForSession(
  current: ClinicStoreState,
  incoming: Partial<ClinicStoreState>,
  session: AuthSessionPayload,
): ClinicStoreState {
  if (session.role === "doctor") {
    const incomingUsers = incoming.users ?? current.users;
    const mergedUsers = mergeArrayById(incomingUsers, current.users).map((u) => {
      const existing = current.users.find((cu) => cu.id === u.id);
      return { ...u, password: existing?.password ?? "" };
    });
    const mergedAppts = mergeArrayById(incoming.appointments, current.appointments).map((a) => {
      const existing = current.appointments.find((ca) => ca.id === a.id);
      if (!existing) return a;
      // Preserve patient acknowledgements on prescriptions
      const ackByRxId = new Map(
        existing.prescriptions.map((p) => [p.id, p.acknowledgedAt] as const),
      );
      return {
        ...a,
        prescriptions: a.prescriptions.map((p) => ({
          ...p,
          acknowledgedAt: p.acknowledgedAt ?? ackByRxId.get(p.id),
        })),
      };
    });

    return {
      ...current,
      ...incoming,
      users: mergedUsers,
      appointments: mergedAppts,
      documents: mergeArrayById(incoming.documents, current.documents),
      deliveries: mergeArrayById(incoming.deliveries, current.deliveries),
      tickets: mergeArrayById(incoming.tickets, current.tickets),
      notifications: mergeArrayById(incoming.notifications, current.notifications),
      dobRequests: mergeArrayById(incoming.dobRequests, current.dobRequests),
      recoveryRequests: mergeArrayById(incoming.recoveryRequests, current.recoveryRequests),
      auditLogs: mergeArrayById(incoming.auditLogs, current.auditLogs).slice(0, 300),
      pausedSlotTimesByDate: incoming.pausedSlotTimesByDate ?? current.pausedSlotTimesByDate ?? {},
      wellnessLogsByUser: {
        ...(current.wellnessLogsByUser ?? {}),
        ...(incoming.wellnessLogsByUser ?? {}),
      },
      vitalsLogsByUser: {
        ...(current.vitalsLogsByUser ?? {}),
        ...(incoming.vitalsLogsByUser ?? {}),
      },
      medicationAdherenceByUser: {
        ...(current.medicationAdherenceByUser ?? {}),
        ...(incoming.medicationAdherenceByUser ?? {}),
      },
      activeUserId: current.activeUserId,
    };
  }

  if (session.role === "admin") {
    const incomingUsers = incoming.users ?? current.users;
    const mergedUsers = mergeArrayById(incomingUsers, current.users).map((u) => {
      const existing = current.users.find((cu) => cu.id === u.id);
      return { ...u, password: existing?.password ?? "" };
    });
    const preservedAppointments = mergeArrayById(incoming.appointments, current.appointments).map(
      (a) => {
        const existing = current.appointments.find((ca) => ca.id === a.id);
        return {
          ...a,
          // Preserve doctor's private clinical notes, prescriptions, and doctor-only feedback text
          privateClinicalNotes: existing?.privateClinicalNotes ?? "",
          prescriptions:
            existing && existing.prescriptions.length > (a.prescriptions?.length ?? 0)
              ? existing.prescriptions
              : a.prescriptions,
          feedback: existing?.feedback ?? a.feedback,
        };
      },
    );
    return {
      ...current,
      ...incoming,
      users: mergedUsers,
      appointments: preservedAppointments,
      documents: mergeArrayById(incoming.documents, current.documents),
      deliveries: mergeArrayById(incoming.deliveries, current.deliveries),
      tickets: mergeArrayById(incoming.tickets, current.tickets),
      notifications: mergeArrayById(incoming.notifications, current.notifications),
      dobRequests: mergeArrayById(incoming.dobRequests, current.dobRequests),
      recoveryRequests: mergeArrayById(incoming.recoveryRequests, current.recoveryRequests),
      auditLogs: mergeArrayById(incoming.auditLogs, current.auditLogs).slice(0, 300),
      pausedSlotTimesByDate: incoming.pausedSlotTimesByDate ?? current.pausedSlotTimesByDate ?? {},
      activeUserId: current.activeUserId,
    };
  }

  // Patient role: only merge records strictly owned by session.userId
  const ownIncomingUser = incoming.users?.find((u) => u.id === session.userId);
  const existingUserIdx = current.users.findIndex((u) => u.id === session.userId);
  let nextUsers: UserAccount[];
  if (ownIncomingUser && existingUserIdx === -1) {
    nextUsers = [
      ...current.users,
      {
        ...ownIncomingUser,
        id: session.userId,
        role: "patient" as const,
        password: "",
      },
    ];
  } else {
    nextUsers = current.users.map((u) => {
      if (u.id !== session.userId || !ownIncomingUser) return u;
      return {
        ...u,
        ...ownIncomingUser,
        id: u.id,
        role: "patient" as const, // Prevent role escalation
        password: u.password,
      };
    });
  }

  const otherAppointments = current.appointments.filter((a) => a.patientUserId !== session.userId);
  const pausedByDate = current.pausedSlotTimesByDate ?? {};
  const existingOwnAppointments = current.appointments.filter(
    (a) => a.patientUserId === session.userId,
  );
  const incomingOwnAppointments = (incoming.appointments ?? []).filter(
    (a) => a.patientUserId === session.userId,
  );

  // Merge by ID while preserving clinical/doctor-owned fields and preventing double-booking
  const mergedOwnApptById = new Map<string, ClinicStoreState["appointments"][number]>();
  for (const existing of existingOwnAppointments) {
    mergedOwnApptById.set(existing.id, existing);
  }
  for (const a of incomingOwnAppointments) {
    const existing = mergedOwnApptById.get(a.id);
    if (!existing) {
      // Guard new booking against another patient's active slot or paused slot
      const slotTakenByOther = otherAppointments.some(
        (oa) => oa.date === a.date && oa.slotTime === a.slotTime && oa.status !== "Cancelled",
      );
      const slotPaused = pausedByDate[a.date]?.includes(a.slotTime) ?? false;
      if (slotTakenByOther || slotPaused) {
        continue;
      }
      mergedOwnApptById.set(a.id, {
        ...a,
        patientUserId: session.userId,
        privateClinicalNotes: "",
        prescriptions: [],
      });
      continue;
    }

    // For existing appointments: merge patient-allowed edits while preserving clinician fields
    const ackByRxId = new Map(a.prescriptions.map((p) => [p.id, p.acknowledgedAt] as const));
    const mergedRx = existing.prescriptions.map((ep) => ({
      ...ep,
      acknowledgedAt: ackByRxId.get(ep.id) ?? ep.acknowledgedAt,
    }));

    // If rescheduling to another date/slot, verify slot isn't held by another patient
    let nextDate = a.date;
    let nextSlot = a.slotTime;
    let nextStatus = a.status;
    let nextRescheduleCount = a.rescheduleCount;
    if (a.date !== existing.date || a.slotTime !== existing.slotTime) {
      const conflict = otherAppointments.some(
        (oa) => oa.date === a.date && oa.slotTime === a.slotTime && oa.status !== "Cancelled",
      );
      if (conflict || pausedByDate[a.date]?.includes(a.slotTime)) {
        nextDate = existing.date;
        nextSlot = existing.slotTime;
        nextStatus = existing.status;
        nextRescheduleCount = existing.rescheduleCount;
      }
    }

    // Patient can submit/update feedback, but cannot unset admin moderation or doctor review metadata
    const mergedFeedback = a.feedback
      ? {
          ...a.feedback,
          doctorOnlyVisibility: true,
          doctorReviewedAt: existing.feedback?.doctorReviewedAt ?? a.feedback.doctorReviewedAt,
          doctorPrivateReflection:
            existing.feedback?.doctorPrivateReflection ?? a.feedback.doctorPrivateReflection,
          hiddenByAdmin: existing.feedback?.hiddenByAdmin ?? a.feedback.hiddenByAdmin,
        }
      : existing.feedback;

    mergedOwnApptById.set(a.id, {
      ...existing,
      date: nextDate,
      slotTime: nextSlot,
      token: existing.token,
      status:
        existing.status === "Prescription Ready" || existing.status === "Completed"
          ? existing.status
          : nextStatus,
      rescheduleCount: nextRescheduleCount,
      cancellationReason: a.cancellationReason ?? existing.cancellationReason,
      cancellationNote: a.cancellationNote ?? existing.cancellationNote,
      cancelledAt: a.cancelledAt ?? existing.cancelledAt,
      checkedInAt: a.checkedInAt ?? existing.checkedInAt,
      checkedInVia: a.checkedInVia ?? existing.checkedInVia,
      checkInDeskCode: a.checkInDeskCode ?? existing.checkInDeskCode,
      privateClinicalNotes: existing.privateClinicalNotes ?? "",
      patientVisibleSummary: existing.patientVisibleSummary,
      prescriptions: mergedRx,
      consultationFeeStatus: existing.consultationFeeStatus,
      consultationFeeMethod: existing.consultationFeeMethod,
      consultationFeeRecordedAt: existing.consultationFeeRecordedAt,
      feedback: mergedFeedback,
    });
  }
  const mergedOwnAppointments = Array.from(mergedOwnApptById.values());

  const otherDocs = current.documents.filter((d) => d.patientUserId !== session.userId);
  const existingOwnDocs = current.documents.filter((d) => d.patientUserId === session.userId);
  const incomingOwnDocs = (incoming.documents ?? []).filter(
    (d) => d.patientUserId === session.userId,
  );
  const ownDocs = mergeArrayById(incomingOwnDocs, existingOwnDocs);

  const otherDeliveries = current.deliveries.filter((d) => d.patientUserId !== session.userId);
  const existingOwnDeliveries = current.deliveries.filter(
    (d) => d.patientUserId === session.userId,
  );
  const incomingOwnDeliveries = (incoming.deliveries ?? []).filter(
    (d) => d.patientUserId === session.userId,
  );
  const ownDeliveries = mergeArrayById(incomingOwnDeliveries, existingOwnDeliveries).map((d) => {
    const existing = existingOwnDeliveries.find((ed) => ed.id === d.id);
    if (!existing) return d;
    // Never allow stale client delivery push to regress Admin packing/dispatch stages
    const incomingRank = DELIVERY_STAGE_ORDER[d.stage] ?? 0;
    const existingRank = DELIVERY_STAGE_ORDER[existing.stage] ?? 0;
    if (existingRank >= incomingRank) {
      return {
        ...d,
        stage: existing.stage,
        packingChecklist: existing.packingChecklist,
        courierPartner: existing.courierPartner ?? d.courierPartner,
        trackingNumber: existing.trackingNumber ?? d.trackingNumber,
        dispatchedAt: existing.dispatchedAt ?? d.dispatchedAt,
        deliveredAt: existing.deliveredAt ?? d.deliveredAt,
      };
    }
    return d;
  });

  const otherTickets = current.tickets.filter((t) => t.patientUserId !== session.userId);
  const existingOwnTickets = current.tickets.filter((t) => t.patientUserId === session.userId);
  const incomingOwnTickets = (incoming.tickets ?? []).filter(
    (t) => t.patientUserId === session.userId,
  );
  const ownTickets = mergeArrayById(incomingOwnTickets, existingOwnTickets).map((t) => {
    const existing = existingOwnTickets.find((et) => et.id === t.id);
    if (!existing) return t;
    // Keep union of replies & most recent updatedAt
    const mergedReplies = mergeArrayById(t.replies, existing.replies).sort((a, b) =>
      a.at.localeCompare(b.at),
    );
    const keepExistingStatus = existing.updatedAt > t.updatedAt;
    return {
      ...t,
      status: keepExistingStatus ? existing.status : t.status,
      updatedAt: keepExistingStatus ? existing.updatedAt : t.updatedAt,
      replies: mergedReplies,
    };
  });

  const otherWaitlist = current.waitlist.filter((w) => w.patientUserId !== session.userId);
  const ownWaitlist = Array.isArray(incoming.waitlist)
    ? incoming.waitlist.filter((w) => w.patientUserId === session.userId)
    : current.waitlist.filter((w) => w.patientUserId === session.userId);

  const otherNotifications = current.notifications.filter((n) => n.userId !== session.userId);
  const existingOwnNotifs = current.notifications.filter((n) => n.userId === session.userId);
  const incomingOwnNotifs = (incoming.notifications ?? []).filter(
    (n) => n.userId === session.userId,
  );
  const ownNotifications = mergeArrayById(incomingOwnNotifs, existingOwnNotifs).map((n) => {
    const existing = existingOwnNotifs.find((en) => en.id === n.id);
    return existing ? { ...n, read: Boolean(n.read || existing.read) } : n;
  });

  const otherDobReqs = current.dobRequests.filter((r) => r.patientUserId !== session.userId);
  const existingOwnDobReqs = current.dobRequests.filter((r) => r.patientUserId === session.userId);
  const incomingOwnDobReqs = (incoming.dobRequests ?? []).filter(
    (r) => r.patientUserId === session.userId,
  );
  const ownDobReqs = mergeArrayById(incomingOwnDobReqs, existingOwnDobReqs).map((r) => {
    const existing = existingOwnDobReqs.find((er) => er.id === r.id);
    if (existing && existing.status !== "Pending") {
      return existing;
    }
    return r;
  });

  // Allow patient pushes to append clinician/admin notifications triggered by their booking/refill/delivery
  const otherNewStaffNotifs = (incoming.notifications ?? []).filter(
    (n) => n.userId !== session.userId && !otherNotifications.some((on) => on.id === n.id),
  );

  // Merge non-blocking token counter updates (always take max count per date)
  const mergedCounters: Record<string, number> = { ...current.tokenCountersByDate };
  for (const [dateKey, val] of Object.entries(incoming.tokenCountersByDate ?? {})) {
    if (typeof val === "number") {
      mergedCounters[dateKey] = Math.max(mergedCounters[dateKey] ?? 0, val);
    }
  }

  return {
    ...current,
    users: nextUsers,
    tokenCountersByDate: mergedCounters,
    appointments: [...mergedOwnAppointments, ...otherAppointments],
    documents: [...ownDocs, ...otherDocs],
    deliveries: [...ownDeliveries, ...otherDeliveries],
    tickets: [...ownTickets, ...otherTickets],
    waitlist: [...ownWaitlist, ...otherWaitlist],
    notifications: [...ownNotifications, ...otherNewStaffNotifs, ...otherNotifications].slice(
      0,
      300,
    ),
    dobRequests: [...ownDobReqs, ...otherDobReqs],
    wellnessLogsByUser: {
      ...(current.wellnessLogsByUser ?? {}),
      ...(incoming.wellnessLogsByUser?.[session.userId]
        ? { [session.userId]: incoming.wellnessLogsByUser[session.userId]! }
        : {}),
    },
    vitalsLogsByUser: {
      ...(current.vitalsLogsByUser ?? {}),
      ...(incoming.vitalsLogsByUser?.[session.userId]
        ? { [session.userId]: incoming.vitalsLogsByUser[session.userId]! }
        : {}),
    },
    medicationAdherenceByUser: {
      ...(current.medicationAdherenceByUser ?? {}),
      ...(incoming.medicationAdherenceByUser?.[session.userId]
        ? { [session.userId]: incoming.medicationAdherenceByUser[session.userId]! }
        : {}),
    },
  };
}

/* -------------------------------------------------------------------------- */
/* Payment Order Persistence Helper (Razorpay + PostgreSQL)                   */
/* -------------------------------------------------------------------------- */

export interface ServerPaymentOrderRecord {
  orderId: string;
  appointmentId?: string | undefined;
  deliveryId?: string | undefined;
  userId: string;
  amountInr: number;
  status: string;
  paymentId?: string | undefined;
  mode: string;
  updatedAt: string;
}

const paymentOrderCache = new Map<string, ServerPaymentOrderRecord>();

export async function recordPaymentOrderServer(order: {
  orderId: string;
  appointmentId?: string | undefined;
  deliveryId?: string | undefined;
  userId: string;
  amountInr: number;
  status: string;
  paymentId?: string | undefined;
  mode: string;
}): Promise<void> {
  const existing = paymentOrderCache.get(order.orderId);
  paymentOrderCache.set(order.orderId, {
    orderId: order.orderId,
    appointmentId: order.appointmentId ?? existing?.appointmentId,
    deliveryId: order.deliveryId ?? existing?.deliveryId,
    userId: order.userId,
    amountInr: order.amountInr,
    status: order.status,
    paymentId: order.paymentId ?? existing?.paymentId,
    mode: order.mode,
    updatedAt: new Date().toISOString(),
  });
  if (paymentOrderCache.size > 500) {
    const oldestKey = paymentOrderCache.keys().next().value;
    if (oldestKey) paymentOrderCache.delete(oldestKey);
  }

  const pgReady = await ensureClinicServerTables();
  if (!pgReady) return;
  try {
    await db
      .insert(clinicPaymentOrders)
      .values({
        orderId: order.orderId,
        appointmentId: order.appointmentId ?? null,
        deliveryId: order.deliveryId ?? null,
        userId: order.userId,
        amountInr: order.amountInr,
        currency: "INR",
        status: order.status,
        paymentId: order.paymentId ?? null,
        mode: order.mode,
        updatedAt: new Date(),
      })
      .onConflictDoUpdate({
        target: clinicPaymentOrders.orderId,
        set: {
          status: order.status,
          ...(order.paymentId ? { paymentId: order.paymentId } : {}),
          updatedAt: new Date(),
        },
      });
  } catch (error) {
    console.error("Failed to record payment order in Cloud SQL:", error);
  }
}

export async function getPaymentOrderServer(
  orderId: string,
): Promise<ServerPaymentOrderRecord | null> {
  const cached = paymentOrderCache.get(orderId);
  if (cached) return cached;

  const pgReady = await ensureClinicServerTables();
  if (!pgReady) return null;

  try {
    const rows = await db
      .select()
      .from(clinicPaymentOrders)
      .where(eq(clinicPaymentOrders.orderId, orderId))
      .limit(1);

    const row = rows[0];
    if (!row) return null;

    const record: ServerPaymentOrderRecord = {
      orderId: row.orderId,
      appointmentId: row.appointmentId ?? undefined,
      deliveryId: row.deliveryId ?? undefined,
      userId: row.userId,
      amountInr: Number(row.amountInr),
      status: row.status,
      paymentId: row.paymentId ?? undefined,
      mode: row.mode,
      updatedAt:
        row.updatedAt instanceof Date ? row.updatedAt.toISOString() : String(row.updatedAt),
    };
    paymentOrderCache.set(orderId, record);
    return record;
  } catch (error) {
    console.error("Failed to load payment order from Cloud SQL:", error);
    return null;
  }
}
