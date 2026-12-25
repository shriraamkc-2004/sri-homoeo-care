import type { ClinicStoreState, UserAccount } from "@/lib/clinic-store";

/**
 * In-memory Bearer session token store.
 * Intentionally kept strictly in JS runtime memory (never written to localStorage/sessionStorage).
 */
let activeBearerToken: string | null = null;
let hasServerCookieSession = false;
let lastPersistenceMode: "postgresql" | "memory" | "offline" = "memory";
let lastServerUpdatedAt: string | null = null;

export function getServerSessionToken(): string | null {
  return activeBearerToken;
}

export function hasActiveServerSession(): boolean {
  return Boolean(activeBearerToken || hasServerCookieSession);
}

export function setServerSessionToken(token: string | null) {
  activeBearerToken = token && token.trim().length > 0 ? token.trim() : null;
  if (activeBearerToken) {
    hasServerCookieSession = true;
  }
}

export function clearServerSessionToken() {
  activeBearerToken = null;
  hasServerCookieSession = false;
  lastServerUpdatedAt = null;
}

export function getServerPersistenceMode(): "postgresql" | "memory" | "offline" {
  return lastPersistenceMode;
}

export function getServerAuthHeaders(includeJson = true): Record<string, string> {
  const headers: Record<string, string> = {
    "x-requested-with": "sri-homoeo-care",
  };
  if (includeJson) {
    headers["content-type"] = "application/json";
  }
  if (activeBearerToken) {
    headers["authorization"] = `Bearer ${activeBearerToken}`;
  }
  return headers;
}

function buildHeaders(includeJson = true): HeadersInit {
  return getServerAuthHeaders(includeJson);
}

export interface ServerAuthResult {
  ok: boolean;
  user?: UserAccount | undefined;
  token?: string | undefined;
  error?: string | undefined;
  status?: number | undefined;
  networkError?: boolean | undefined;
}

export async function serverLogin(
  identifier: string,
  password: string,
  rememberMe = true,
): Promise<ServerAuthResult> {
  if (typeof window === "undefined") {
    return { ok: false, networkError: true };
  }
  try {
    const res = await fetch("/api/auth/session", {
      method: "POST",
      cache: "no-store",
      credentials: "same-origin",
      headers: buildHeaders(true),
      body: JSON.stringify({
        action: "login",
        identifier,
        password,
        rememberMe,
      }),
    });
    const payload = (await res.json().catch(() => ({}))) as {
      ok?: boolean;
      token?: string;
      user?: UserAccount;
      error?: string;
    };

    if (!res.ok || !payload.ok || !payload.token || !payload.user) {
      return {
        ok: false,
        status: res.status,
        error: payload.error ?? "Invalid credentials.",
      };
    }

    setServerSessionToken(payload.token);
    return {
      ok: true,
      status: res.status,
      token: payload.token,
      user: payload.user,
    };
  } catch {
    return { ok: false, networkError: true };
  }
}

export async function serverLoginWithFirebaseGoogle(
  idToken: string,
  rememberMe = true,
): Promise<ServerAuthResult> {
  if (typeof window === "undefined") {
    return { ok: false, networkError: true };
  }
  try {
    const res = await fetch("/api/auth/session", {
      method: "POST",
      cache: "no-store",
      credentials: "same-origin",
      headers: buildHeaders(true),
      body: JSON.stringify({
        action: "firebase_google",
        idToken,
        rememberMe,
      }),
    });
    const payload = (await res.json().catch(() => ({}))) as {
      ok?: boolean;
      token?: string;
      user?: UserAccount;
      error?: string;
    };

    if (!res.ok || !payload.ok || !payload.token || !payload.user) {
      return {
        ok: false,
        status: res.status,
        error: payload.error ?? "Google sign-in verification failed.",
      };
    }

    setServerSessionToken(payload.token);
    return {
      ok: true,
      status: res.status,
      token: payload.token,
      user: payload.user,
    };
  } catch {
    return { ok: false, networkError: true };
  }
}

export async function serverLogout(): Promise<void> {
  if (typeof window === "undefined") return;
  try {
    await fetch("/api/auth/session", {
      method: "POST",
      cache: "no-store",
      credentials: "same-origin",
      headers: buildHeaders(true),
      body: JSON.stringify({ action: "logout" }),
    });
  } catch {
    // Ignore offline logout error
  } finally {
    clearServerSessionToken();
  }
}

export async function serverRegisterPatient(
  user: UserAccount,
  password: string,
  otpVerificationToken: string,
): Promise<ServerAuthResult> {
  if (typeof window === "undefined") {
    return { ok: false, networkError: true };
  }
  try {
    const res = await fetch("/api/auth/session", {
      method: "POST",
      cache: "no-store",
      credentials: "same-origin",
      headers: buildHeaders(true),
      body: JSON.stringify({
        action: "register",
        password,
        otpVerificationToken,
        ...(user.emergencyContact
          ? {
              guardian: {
                name: user.emergencyContact.name,
                relationship: user.emergencyContact.relationship,
                mobile: user.emergencyContact.mobile,
              },
            }
          : {}),
        user: {
          id: user.id,
          fullName: user.fullName,
          dob: user.dob,
          gender: user.gender,
          mobile: user.mobile,
          email: user.email,
          preferredLanguage: user.preferredLanguage,
          marketingOptIn: user.consents.marketingOptIn,
        },
      }),
    });
    const payload = (await res.json().catch(() => ({}))) as {
      ok?: boolean;
      token?: string;
      user?: UserAccount;
      error?: string;
    };

    if (!res.ok || !payload.ok || !payload.token) {
      return {
        ok: false,
        status: res.status,
        error: payload.error ?? "Server registration failed.",
      };
    }

    setServerSessionToken(payload.token);
    return {
      ok: true,
      status: res.status,
      token: payload.token,
      user: payload.user,
    };
  } catch {
    return { ok: false, networkError: true };
  }
}

export interface OtpDeliveryChannelStatus {
  mode: "live_provider" | "provider_pending" | "provider_error";
  provider: string;
  delivered: boolean;
}

export interface SignupDualOtpRequestResult {
  ok: boolean;
  mobileChallengeId?: string | undefined;
  emailChallengeId?: string | undefined;
  maskedMobile?: string | undefined;
  maskedEmail?: string | undefined;
  expiresInSec?: number | undefined;
  cooldownSec?: number | undefined;
  retryAfterSec?: number | undefined;
  smsDelivery?: OtpDeliveryChannelStatus | undefined;
  emailDelivery?: OtpDeliveryChannelStatus | undefined;
  sandboxPreview?: { mobileOtp?: string; emailOtp?: string } | undefined;
  error?: string | undefined;
  networkError?: boolean | undefined;
}

export async function serverRequestSignupDualOtp(
  mobile: string,
  email: string,
): Promise<SignupDualOtpRequestResult> {
  if (typeof window === "undefined") return { ok: false, networkError: true };
  try {
    const res = await fetch("/api/auth/otp", {
      method: "POST",
      cache: "no-store",
      credentials: "same-origin",
      headers: buildHeaders(true),
      body: JSON.stringify({ action: "request_signup_dual", mobile, email }),
    });
    const payload = (await res.json().catch(() => ({}))) as SignupDualOtpRequestResult;
    return {
      ...payload,
      ok: Boolean(res.ok && payload.ok),
      error: payload.error ?? (!res.ok ? "Could not send verification OTPs." : undefined),
    };
  } catch {
    return { ok: false, networkError: true, error: "Could not reach OTP server." };
  }
}

export async function serverVerifySignupDualOtp(params: {
  mobile: string;
  email: string;
  mobileChallengeId: string;
  emailChallengeId: string;
  mobileOtp: string;
  emailOtp: string;
}): Promise<{
  ok: boolean;
  verified?: boolean | undefined;
  verificationToken?: string | undefined;
  error?: string | undefined;
  networkError?: boolean | undefined;
}> {
  if (typeof window === "undefined") return { ok: false, networkError: true };
  try {
    const res = await fetch("/api/auth/otp", {
      method: "POST",
      cache: "no-store",
      credentials: "same-origin",
      headers: buildHeaders(true),
      body: JSON.stringify({ action: "verify_signup_dual", ...params }),
    });
    const payload = (await res.json().catch(() => ({}))) as {
      ok?: boolean;
      verified?: boolean;
      verificationToken?: string;
      error?: string;
    };
    return {
      ok: Boolean(res.ok && payload.ok && payload.verified && payload.verificationToken),
      verified: payload.verified,
      verificationToken: payload.verificationToken,
      error: payload.error ?? (!res.ok ? "OTP verification failed." : undefined),
    };
  } catch {
    return { ok: false, networkError: true, error: "Could not reach OTP server." };
  }
}

export interface RecoveryOtpRequestResult {
  ok: boolean;
  challengeId?: string | undefined;
  channel?: "sms" | "email" | undefined;
  maskedTarget?: string | undefined;
  expiresInSec?: number | undefined;
  cooldownSec?: number | undefined;
  retryAfterSec?: number | undefined;
  delivery?: OtpDeliveryChannelStatus | undefined;
  sandboxPreviewCode?: string | undefined;
  error?: string | undefined;
  networkError?: boolean | undefined;
}

export async function serverRequestRecoveryOtp(
  identifier: string,
): Promise<RecoveryOtpRequestResult> {
  if (typeof window === "undefined") return { ok: false, networkError: true };
  try {
    const res = await fetch("/api/auth/otp", {
      method: "POST",
      cache: "no-store",
      credentials: "same-origin",
      headers: buildHeaders(true),
      body: JSON.stringify({ action: "request_recovery", identifier }),
    });
    const payload = (await res.json().catch(() => ({}))) as RecoveryOtpRequestResult;
    return {
      ...payload,
      ok: Boolean(res.ok && payload.ok),
      error: payload.error ?? (!res.ok ? "Could not send recovery OTP." : undefined),
    };
  } catch {
    return { ok: false, networkError: true, error: "Could not reach OTP server." };
  }
}

export async function serverVerifyRecoveryOtp(params: {
  identifier: string;
  challengeId: string;
  otp: string;
}): Promise<{
  ok: boolean;
  verified?: boolean | undefined;
  verificationToken?: string | undefined;
  error?: string | undefined;
  networkError?: boolean | undefined;
}> {
  if (typeof window === "undefined") return { ok: false, networkError: true };
  try {
    const res = await fetch("/api/auth/otp", {
      method: "POST",
      cache: "no-store",
      credentials: "same-origin",
      headers: buildHeaders(true),
      body: JSON.stringify({ action: "verify_recovery", ...params }),
    });
    const payload = (await res.json().catch(() => ({}))) as {
      ok?: boolean;
      verified?: boolean;
      verificationToken?: string;
      error?: string;
    };
    return {
      ok: Boolean(res.ok && payload.ok && payload.verified && payload.verificationToken),
      verified: payload.verified,
      verificationToken: payload.verificationToken,
      error: payload.error ?? (!res.ok ? "Recovery OTP verification failed." : undefined),
    };
  } catch {
    return { ok: false, networkError: true, error: "Could not reach OTP server." };
  }
}

export async function serverResetPasswordWithOtp(params: {
  identifier: string;
  newPassword: string;
  otpVerificationToken: string;
}): Promise<{ ok: boolean; error?: string | undefined; networkError?: boolean | undefined }> {
  if (typeof window === "undefined") return { ok: false, networkError: true };
  try {
    const res = await fetch("/api/auth/session", {
      method: "POST",
      cache: "no-store",
      credentials: "same-origin",
      headers: buildHeaders(true),
      body: JSON.stringify({
        action: "reset_password_otp",
        identifier: params.identifier,
        newPassword: params.newPassword,
        otpVerificationToken: params.otpVerificationToken,
      }),
    });
    const payload = (await res.json().catch(() => ({}))) as {
      ok?: boolean;
      error?: string;
    };
    return {
      ok: Boolean(res.ok && payload.ok),
      error: payload.error ?? (!res.ok ? "Could not reset password on server." : undefined),
    };
  } catch {
    return { ok: false, networkError: true, error: "Could not reach server." };
  }
}

export async function serverVerifyDoctorVault(
  password: string,
): Promise<{ ok: boolean; error?: string | undefined; networkError?: boolean | undefined }> {
  if (typeof window === "undefined") {
    return { ok: false, networkError: true };
  }
  try {
    const res = await fetch("/api/auth/session", {
      method: "POST",
      cache: "no-store",
      credentials: "same-origin",
      headers: buildHeaders(true),
      body: JSON.stringify({
        action: "verify_doctor_vault",
        password,
      }),
    });
    const payload = (await res.json().catch(() => ({}))) as {
      ok?: boolean;
      error?: string;
    };
    return {
      ok: Boolean(res.ok && payload.ok),
      error: payload.error,
    };
  } catch {
    return { ok: false, networkError: true };
  }
}

export async function serverRestoreSession(): Promise<{
  ok: boolean;
  authenticated: boolean;
  session?: {
    userId: string;
    role: "patient" | "doctor" | "admin";
    email: string;
    fullName: string;
    persistent: boolean;
    exp: number | null;
  } | null;
  user?: UserAccount | null;
}> {
  if (typeof window === "undefined") {
    return { ok: false, authenticated: false, session: null, user: null };
  }
  try {
    const res = await fetch("/api/auth/session", {
      method: "GET",
      cache: "no-store",
      credentials: "same-origin",
      headers: buildHeaders(false),
    });
    if (!res.ok) {
      return { ok: false, authenticated: false, session: null, user: null };
    }
    const payload = (await res.json().catch(() => ({}))) as {
      ok?: boolean;
      authenticated?: boolean;
      session?: {
        userId: string;
        role: "patient" | "doctor" | "admin";
        email: string;
        fullName: string;
        persistent: boolean;
        exp: number | null;
      } | null;
      user?: UserAccount | null;
    };
    if (payload.authenticated) {
      hasServerCookieSession = true;
    }
    return {
      ok: Boolean(payload.ok),
      authenticated: Boolean(payload.authenticated),
      session: payload.session ?? null,
      user: payload.user ?? null,
    };
  } catch {
    return { ok: false, authenticated: false, session: null, user: null };
  }
}

export async function serverChangePassword(
  currentPassword: string,
  newPassword: string,
): Promise<{ ok: boolean; error?: string | undefined; networkError?: boolean | undefined }> {
  if (typeof window === "undefined") {
    return { ok: false, networkError: true };
  }
  try {
    const res = await fetch("/api/auth/session", {
      method: "POST",
      cache: "no-store",
      credentials: "same-origin",
      headers: buildHeaders(true),
      body: JSON.stringify({
        action: "change_password",
        currentPassword,
        newPassword,
      }),
    });
    const payload = (await res.json().catch(() => ({}))) as {
      ok?: boolean;
      error?: string;
    };
    return {
      ok: Boolean(res.ok && payload.ok),
      error: payload.error,
    };
  } catch {
    return { ok: false, networkError: true };
  }
}

export interface AdminSystemCheckItem {
  id: string;
  label: string;
  requiredForProd: boolean;
  configured: boolean;
  detail: string;
  envVars: string[];
}

export interface AdminSystemStatusResponse {
  ok: boolean;
  checkedAt: string;
  runtime: {
    nodeEnv: string;
    uptimeSec: number;
    persistence: "postgresql" | "memory";
    dbLatencyMs: number;
    adminUsernameConfigured: string;
  };
  summary: {
    configuredCount: number;
    totalChecks: number;
    requiredReady: boolean;
  };
  checks: AdminSystemCheckItem[];
}

export async function fetchAdminSystemStatus(): Promise<AdminSystemStatusResponse | null> {
  if (typeof window === "undefined") return null;
  try {
    const res = await fetch("/api/admin/system-status", {
      method: "GET",
      cache: "no-store",
      credentials: "same-origin",
      headers: buildHeaders(false),
    });
    if (!res.ok) return null;
    const data = (await res.json().catch(() => null)) as AdminSystemStatusResponse | null;
    return data?.ok ? data : null;
  } catch {
    return null;
  }
}

export interface PullStateResult {
  ok: boolean;
  changed?: boolean | undefined;
  updatedAt?: string | undefined;
  authenticated: boolean;
  persistence: "postgresql" | "memory" | "offline";
  state?: Partial<ClinicStoreState> | undefined;
}

export async function pullServerClinicState(onlyIfChanged = false): Promise<PullStateResult> {
  if (typeof window === "undefined") {
    return { ok: false, authenticated: false, persistence: "offline" };
  }
  try {
    const querySuffix =
      onlyIfChanged && lastServerUpdatedAt
        ? `?since=${encodeURIComponent(lastServerUpdatedAt)}`
        : "";
    const res = await fetch(`/api/clinic/state${querySuffix}`, {
      method: "GET",
      cache: "no-store",
      credentials: "same-origin",
      headers: buildHeaders(false),
    });
    if (!res.ok) {
      return { ok: false, authenticated: false, persistence: "offline" };
    }
    const payload = (await res.json()) as {
      ok?: boolean;
      changed?: boolean;
      updatedAt?: string;
      authenticated?: boolean;
      persistence?: "postgresql" | "memory";
      state?: Partial<ClinicStoreState>;
    };
    if (payload.persistence) {
      lastPersistenceMode = payload.persistence;
    }
    if (payload.updatedAt) {
      lastServerUpdatedAt = payload.updatedAt;
    }
    if (payload.authenticated) {
      hasServerCookieSession = true;
    }
    return {
      ok: Boolean(payload.ok),
      changed: payload.changed ?? true,
      updatedAt: payload.updatedAt,
      authenticated: Boolean(payload.authenticated),
      persistence: payload.persistence ?? "memory",
      state: payload.state,
    };
  } catch {
    lastPersistenceMode = "offline";
    return { ok: false, authenticated: false, persistence: "offline" };
  }
}

export async function pushServerClinicState(
  state: ClinicStoreState,
): Promise<{ ok: boolean; persistence?: "postgresql" | "memory" | undefined }> {
  if (typeof window === "undefined" || !hasActiveServerSession()) {
    return { ok: false };
  }
  try {
    // Never transmit raw passwords in clinic state sync payloads
    const sanitizedState: Partial<ClinicStoreState> = {
      ...state,
      users: state.users.map((u) => ({ ...u, password: "" })),
    };

    const res = await fetch("/api/clinic/state", {
      method: "PUT",
      cache: "no-store",
      credentials: "same-origin",
      headers: buildHeaders(true),
      body: JSON.stringify({ state: sanitizedState }),
    });
    if (!res.ok) {
      return { ok: false };
    }
    const payload = (await res.json().catch(() => ({}))) as {
      ok?: boolean;
      updatedAt?: string;
      persistence?: "postgresql" | "memory";
    };
    if (payload.persistence) {
      lastPersistenceMode = payload.persistence;
    }
    if (payload.updatedAt) {
      lastServerUpdatedAt = payload.updatedAt;
    }
    return { ok: Boolean(payload.ok), persistence: payload.persistence };
  } catch {
    return { ok: false };
  }
}
