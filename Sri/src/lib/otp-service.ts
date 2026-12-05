import { createHmac, randomBytes, randomInt, timingSafeEqual } from "node:crypto";
import { maskPhoneNumber, normalizeE164IndianPhone } from "@/lib/sms-notification-service";

/**
 * Sri Homoeo Care — Server-Side Cryptographic OTP Challenge & Verification Engine
 *
 * Security properties:
 * - 6-digit OTPs generated with Node `crypto.randomInt` (CSPRNG).
 * - Only salted HMAC-SHA256 digests are retained in memory (never plaintext OTPs).
 * - Constant-time verification (`crypto.timingSafeEqual`).
 * - 5-minute TTL, max 5 attempts per challenge, 30-second resend cooldown, single-use invalidation.
 * - Issues short-lived, single-use signed verification proof tokens bound to exact purpose + target(s)
 *   so registration and password reset endpoints enforce genuine server-side OTP verification.
 */

export type OtpChannel = "sms" | "email";
export type OtpPurpose = "signup_mobile" | "signup_email" | "password_recovery";
export type VerificationTokenPurpose = "signup_dual" | "password_recovery";

export const OTP_TTL_MS = 5 * 60 * 1000;
export const OTP_MAX_ATTEMPTS = 5;
export const OTP_RESEND_COOLDOWN_MS = 30 * 1000;
export const OTP_VERIFICATION_TOKEN_TTL_MS = 10 * 60 * 1000;

const EPHEMERAL_OTP_SECRET = randomBytes(32).toString("hex");

function getOtpHmacSecret(): string {
  const fromEnv =
    process.env["OTP_HMAC_SECRET"]?.trim() || process.env["AUTH_SESSION_SECRET"]?.trim();
  return fromEnv && fromEnv.length >= 16 ? fromEnv : EPHEMERAL_OTP_SECRET;
}

interface StoredOtpChallenge {
  challengeId: string;
  purpose: OtpPurpose;
  channel: OtpChannel;
  normalizedTarget: string;
  salt: string;
  codeHash: string;
  createdAt: number;
  expiresAt: number;
  attempts: number;
  maxAttempts: number;
  consumed: boolean;
}

const activeChallenges = new Map<string, StoredOtpChallenge>();
const latestChallengeByTargetKey = new Map<string, string>();
const consumedProofTokenIds = new Set<string>();

// Periodic cleanup of expired challenges to prevent unbounded memory growth
setInterval(() => {
  const now = Date.now();
  for (const [id, entry] of activeChallenges.entries()) {
    if (entry.expiresAt <= now || entry.consumed) {
      activeChallenges.delete(id);
    }
  }
}, 60_000).unref?.();

export function normalizeOtpTarget(channel: OtpChannel, rawTarget: string): string {
  if (channel === "email") {
    return rawTarget.trim().toLowerCase();
  }
  return normalizeE164IndianPhone(rawTarget);
}

export function maskEmailAddress(rawEmail: string): string {
  const trimmed = rawEmail.trim().toLowerCase();
  const atIndex = trimmed.indexOf("@");
  if (atIndex <= 1) return trimmed;
  const local = trimmed.slice(0, atIndex);
  const domain = trimmed.slice(atIndex + 1);
  const visible = local.slice(0, Math.min(2, local.length));
  return `${visible}***@${domain}`;
}

export function maskOtpTarget(channel: OtpChannel, rawTarget: string): string {
  return channel === "email" ? maskEmailAddress(rawTarget) : maskPhoneNumber(rawTarget);
}

export function detectRecoveryChannel(identifier: string): OtpChannel {
  return identifier.includes("@") ? "email" : "sms";
}

export function generateSixDigitOtp(): string {
  return String(randomInt(100_000, 1_000_000));
}

function hashOtpCode(challengeId: string, salt: string, code: string): string {
  return createHmac("sha256", getOtpHmacSecret())
    .update(`${challengeId}:${salt}:${code}`)
    .digest("hex");
}

function buildTargetKey(
  purpose: OtpPurpose,
  channel: OtpChannel,
  normalizedTarget: string,
): string {
  return `${purpose}:${channel}:${normalizedTarget}`;
}

export interface CreateOtpChallengeResult {
  ok: boolean;
  challengeId?: string | undefined;
  code?: string | undefined;
  normalizedTarget?: string | undefined;
  maskedTarget?: string | undefined;
  expiresInSec?: number | undefined;
  cooldownSec?: number | undefined;
  retryAfterSec?: number | undefined;
  error?: string | undefined;
}

export function createOtpChallenge(params: {
  purpose: OtpPurpose;
  channel: OtpChannel;
  target: string;
  nowMs?: number | undefined;
}): CreateOtpChallengeResult {
  const now = params.nowMs ?? Date.now();
  const normalizedTarget = normalizeOtpTarget(params.channel, params.target);

  if (params.channel === "email") {
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedTarget)) {
      return { ok: false, error: "Enter a valid email address for OTP verification." };
    }
  } else {
    const digits = normalizedTarget.replace(/\D/g, "");
    if (digits.length < 10 || digits.length > 15) {
      return { ok: false, error: "Enter a valid 10-digit mobile number for SMS OTP." };
    }
  }

  const targetKey = buildTargetKey(params.purpose, params.channel, normalizedTarget);
  const prevId = latestChallengeByTargetKey.get(targetKey);
  if (prevId) {
    const prev = activeChallenges.get(prevId);
    if (prev && !prev.consumed && now - prev.createdAt < OTP_RESEND_COOLDOWN_MS) {
      const retryAfterSec = Math.max(
        1,
        Math.ceil((OTP_RESEND_COOLDOWN_MS - (now - prev.createdAt)) / 1000),
      );
      return {
        ok: false,
        retryAfterSec,
        error: `Please wait ${retryAfterSec}s before requesting a new OTP.`,
      };
    }
    if (prev) {
      prev.consumed = true;
    }
  }

  const challengeId = `otp_${randomBytes(12).toString("hex")}`;
  const salt = randomBytes(16).toString("hex");
  const code = generateSixDigitOtp();
  const codeHash = hashOtpCode(challengeId, salt, code);

  activeChallenges.set(challengeId, {
    challengeId,
    purpose: params.purpose,
    channel: params.channel,
    normalizedTarget,
    salt,
    codeHash,
    createdAt: now,
    expiresAt: now + OTP_TTL_MS,
    attempts: 0,
    maxAttempts: OTP_MAX_ATTEMPTS,
    consumed: false,
  });
  latestChallengeByTargetKey.set(targetKey, challengeId);

  return {
    ok: true,
    challengeId,
    code,
    normalizedTarget,
    maskedTarget: maskOtpTarget(params.channel, normalizedTarget),
    expiresInSec: Math.floor(OTP_TTL_MS / 1000),
    cooldownSec: Math.floor(OTP_RESEND_COOLDOWN_MS / 1000),
  };
}

export interface VerifyOtpChallengeResult {
  ok: boolean;
  normalizedTarget?: string | undefined;
  channel?: OtpChannel | undefined;
  attemptsRemaining?: number | undefined;
  locked?: boolean | undefined;
  expired?: boolean | undefined;
  error?: string | undefined;
}

export function verifyOtpChallenge(params: {
  challengeId: string;
  code: string;
  expectedPurpose: OtpPurpose;
  expectedTarget?: string | undefined;
  consumeOnSuccess?: boolean | undefined;
  nowMs?: number | undefined;
}): VerifyOtpChallengeResult {
  const now = params.nowMs ?? Date.now();
  const entry = activeChallenges.get(params.challengeId);
  if (!entry || entry.purpose !== params.expectedPurpose) {
    return { ok: false, error: "OTP session not found or already used. Please request a new OTP." };
  }

  if (entry.consumed) {
    return {
      ok: false,
      error: "This OTP has already been used or locked. Please request a new OTP.",
    };
  }

  if (now > entry.expiresAt) {
    entry.consumed = true;
    return { ok: false, expired: true, error: "OTP has expired. Please request a new code." };
  }

  if (params.expectedTarget) {
    const normalizedExpected = normalizeOtpTarget(entry.channel, params.expectedTarget);
    if (normalizedExpected !== entry.normalizedTarget) {
      return { ok: false, error: "OTP does not match the entered contact details." };
    }
  }

  const trimmedCode = params.code.trim();
  if (!/^\d{6}$/.test(trimmedCode)) {
    return {
      ok: false,
      attemptsRemaining: Math.max(0, entry.maxAttempts - entry.attempts),
      error: "Enter a valid 6-digit numeric OTP.",
    };
  }

  const candidateHash = hashOtpCode(entry.challengeId, entry.salt, trimmedCode);
  const candidateBuf = Buffer.from(candidateHash, "hex");
  const expectedBuf = Buffer.from(entry.codeHash, "hex");

  const matched =
    candidateBuf.length === expectedBuf.length && timingSafeEqual(candidateBuf, expectedBuf);

  if (!matched) {
    entry.attempts += 1;
    const remaining = Math.max(0, entry.maxAttempts - entry.attempts);
    if (remaining <= 0) {
      entry.consumed = true;
      return {
        ok: false,
        attemptsRemaining: 0,
        locked: true,
        error: "Too many incorrect OTP attempts. Please request a fresh OTP.",
      };
    }
    return {
      ok: false,
      attemptsRemaining: remaining,
      error: `Incorrect OTP. ${remaining} attempt${remaining === 1 ? "" : "s"} remaining.`,
    };
  }

  if (params.consumeOnSuccess !== false) {
    entry.consumed = true;
  }

  return {
    ok: true,
    normalizedTarget: entry.normalizedTarget,
    channel: entry.channel,
  };
}

export function consumeChallengeById(challengeId: string) {
  const entry = activeChallenges.get(challengeId);
  if (entry) {
    entry.consumed = true;
  }
}

interface VerificationTokenPayload {
  jti: string;
  purpose: VerificationTokenPurpose;
  mobile?: string | undefined;
  email?: string | undefined;
  exp: number;
}

export function issueOtpVerificationToken(params: {
  purpose: VerificationTokenPurpose;
  mobile?: string | undefined;
  email?: string | undefined;
  nowMs?: number | undefined;
}): string {
  const now = params.nowMs ?? Date.now();
  const payload: VerificationTokenPayload = {
    jti: randomBytes(12).toString("hex"),
    purpose: params.purpose,
    ...(params.mobile ? { mobile: normalizeOtpTarget("sms", params.mobile) } : {}),
    ...(params.email ? { email: normalizeOtpTarget("email", params.email) } : {}),
    exp: now + OTP_VERIFICATION_TOKEN_TTL_MS,
  };
  const encoded = Buffer.from(JSON.stringify(payload), "utf8").toString("base64url");
  const sig = createHmac("sha256", getOtpHmacSecret()).update(encoded).digest("base64url");
  return `vtok_${encoded}.${sig}`;
}

export function consumeOtpVerificationToken(params: {
  token: string;
  expectedPurpose: VerificationTokenPurpose;
  expectedMobile?: string | undefined;
  expectedEmail?: string | undefined;
  nowMs?: number | undefined;
}): {
  ok: boolean;
  mobile?: string | undefined;
  email?: string | undefined;
  error?: string | undefined;
} {
  const now = params.nowMs ?? Date.now();
  if (!params.token || !params.token.startsWith("vtok_")) {
    return { ok: false, error: "Invalid OTP verification token." };
  }

  const raw = params.token.slice(5);
  const dotIdx = raw.indexOf(".");
  if (dotIdx <= 0) {
    return { ok: false, error: "Malformed OTP verification token." };
  }

  const encoded = raw.slice(0, dotIdx);
  const providedSig = raw.slice(dotIdx + 1);
  const expectedSig = createHmac("sha256", getOtpHmacSecret()).update(encoded).digest("base64url");

  const providedBuf = Buffer.from(providedSig, "utf8");
  const expectedBuf = Buffer.from(expectedSig, "utf8");
  if (providedBuf.length !== expectedBuf.length || !timingSafeEqual(providedBuf, expectedBuf)) {
    return { ok: false, error: "OTP verification signature is invalid." };
  }

  let parsed: VerificationTokenPayload;
  try {
    parsed = JSON.parse(
      Buffer.from(encoded, "base64url").toString("utf8"),
    ) as VerificationTokenPayload;
  } catch {
    return { ok: false, error: "Corrupted OTP verification token." };
  }

  if (parsed.purpose !== params.expectedPurpose) {
    return { ok: false, error: "OTP verification token purpose mismatch." };
  }
  if (typeof parsed.exp !== "number" || now > parsed.exp) {
    return { ok: false, error: "OTP verification session expired. Please verify OTP again." };
  }
  if (consumedProofTokenIds.has(parsed.jti)) {
    return { ok: false, error: "OTP verification token has already been used." };
  }

  if (params.expectedMobile) {
    const normMobile = normalizeOtpTarget("sms", params.expectedMobile);
    if (parsed.mobile !== normMobile) {
      return { ok: false, error: "Verified mobile number does not match registration details." };
    }
  }
  if (params.expectedEmail) {
    const normEmail = normalizeOtpTarget("email", params.expectedEmail);
    if (parsed.email !== normEmail) {
      return { ok: false, error: "Verified email address does not match registration details." };
    }
  }

  consumedProofTokenIds.add(parsed.jti);
  if (consumedProofTokenIds.size > 5000) {
    const first = consumedProofTokenIds.values().next().value;
    if (first) consumedProofTokenIds.delete(first);
  }

  return {
    ok: true,
    mobile: parsed.mobile,
    email: parsed.email,
  };
}

export function clearOtpStoreForTests() {
  activeChallenges.clear();
  latestChallengeByTargetKey.clear();
  consumedProofTokenIds.clear();
}
