import { useEffect, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  UserPlus,
  X,
} from "lucide-react";
import {
  calculateAgeFromDob,
  clinicActions,
  validateComplexPassword,
  type UserAccount,
} from "@/lib/clinic-store";
import { Button } from "@/components/ui/button";
import { ClinicalSpinner, TactileCheckbox } from "@/components/clinic/clinical-primitives";
import { UiverseAuthButton } from "@/components/clinic/uiverse-auth-button";
import { cn } from "@/lib/utils";
import { signInWithPopup } from "firebase/auth";
import { auth, googleAuthProvider } from "@/lib/firebase";
import {
  pullServerClinicState,
  pushServerClinicState,
  serverLogin,
  serverLoginWithFirebaseGoogle,
  serverRegisterPatient,
  serverRequestRecoveryOtp,
  serverRequestSignupDualOtp,
  serverResetPasswordWithOtp,
  serverVerifyRecoveryOtp,
  serverVerifySignupDualOtp,
  type OtpDeliveryChannelStatus,
} from "@/services/clinic-sync-service";

interface AuthModalProps {
  open: boolean;
  initialTab: "signin" | "signup";
  onClose: () => void;
  onAuthenticated: (user: UserAccount) => void;
}

type AuthTab = "signin" | "signup" | "recovery";

export function AuthModal({ open, initialTab, onClose, onAuthenticated }: AuthModalProps) {
  const [tab, setTab] = useState<AuthTab>(initialTab);
  const [submitting, setSubmitting] = useState(false);
  const [googleSubmitting, setGoogleSubmitting] = useState(false);

  // Sign In State (Manual credentials only — ZERO quick-login demo buttons)
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);
  const [authError, setAuthError] = useState<string | null>(null);
  const [lockedUntil, setLockedUntil] = useState<number | null>(null);
  const [lockTick, setLockTick] = useState(0);

  // Sign Up State (Patient-only registration — Dual OTP verification stays in Sign Up)
  const [regName, setRegName] = useState("");
  const [regDob, setRegDob] = useState("");
  const [regGender, setRegGender] = useState<"Male" | "Female" | "Other" | "Prefer not to say">(
    "Female",
  );
  const [regMobile, setRegMobile] = useState("");
  const [regEmail, setRegEmail] = useState("");
  const [regPassword, setRegPassword] = useState("");
  const [regShowPassword, setRegShowPassword] = useState(false);
  const [regLanguage, setRegLanguage] = useState<"en" | "ta">("en");
  const [guardianName, setGuardianName] = useState("");
  const [guardianRelation, setGuardianRelation] = useState("Parent");
  const [guardianMobile, setGuardianMobile] = useState("");
  const [guardianConsent, setGuardianConsent] = useState(false);
  const [consentTerms, setConsentTerms] = useState(false);
  const [consentTelehealth, setConsentTelehealth] = useState(false);
  const [consentMarketing, setConsentMarketing] = useState(false);
  const [regStep, setRegStep] = useState<"details" | "dual_otp">("details");
  const [mobileOtp, setMobileOtp] = useState("");
  const [emailOtp, setEmailOtp] = useState("");
  const [mobileChallengeId, setMobileChallengeId] = useState("");
  const [emailChallengeId, setEmailChallengeId] = useState("");
  const [signupMaskedMobile, setSignupMaskedMobile] = useState("");
  const [signupMaskedEmail, setSignupMaskedEmail] = useState("");
  const [signupOtpCooldown, setSignupOtpCooldown] = useState(0);
  const [sendingSignupOtp, setSendingSignupOtp] = useState(false);
  const [signupSmsDelivery, setSignupSmsDelivery] = useState<OtpDeliveryChannelStatus | null>(null);
  const [signupEmailDelivery, setSignupEmailDelivery] = useState<OtpDeliveryChannelStatus | null>(
    null,
  );
  const [signupSandboxPreview, setSignupSandboxPreview] = useState<{
    mobileOtp?: string;
    emailOtp?: string;
  } | null>(null);
  const [regError, setRegError] = useState<string | null>(null);

  // Password Reset & Manual Admin Recovery State
  const [recMode, setRecMode] = useState<"otp" | "manual">("otp");
  const [recIdentifier, setRecIdentifier] = useState("");
  const [recOtpSent, setRecOtpSent] = useState(false);
  const [recCooldown, setRecCooldown] = useState(0);
  const [sendingRecOtp, setSendingRecOtp] = useState(false);
  const [recChallengeId, setRecChallengeId] = useState("");
  const [recChannel, setRecChannel] = useState<"sms" | "email">("sms");
  const [recMaskedTarget, setRecMaskedTarget] = useState("");
  const [recDelivery, setRecDelivery] = useState<OtpDeliveryChannelStatus | null>(null);
  const [recSandboxCode, setRecSandboxCode] = useState<string | null>(null);
  const [recOtp, setRecOtp] = useState("");
  const [recNewPassword, setRecNewPassword] = useState("");
  const [recMessage, setRecMessage] = useState<string | null>(null);
  const [recError, setRecError] = useState<string | null>(null);

  const [manualName, setManualName] = useState("");
  const [manualPrevContact, setManualPrevContact] = useState("");
  const [manualNewMobile, setManualNewMobile] = useState("");
  const [manualNewEmail, setManualNewEmail] = useState("");
  const [manualNote, setManualNote] = useState("");
  const [manualSubmitted, setManualSubmitted] = useState(false);

  useEffect(() => {
    if (open) {
      setTab(initialTab);
      setAuthError(null);
      setRegStep("details");
      setRegError(null);
      setMobileOtp("");
      setEmailOtp("");
      setMobileChallengeId("");
      setEmailChallengeId("");
      setSignupSandboxPreview(null);
      setRecError(null);
      setRecMessage(null);
      setRecOtpSent(false);
      setRecChallengeId("");
      setRecSandboxCode(null);
      setRecOtp("");
    }
  }, [open, initialTab]);

  useEffect(() => {
    if (!lockedUntil || lockedUntil <= Date.now()) return;
    const interval = window.setInterval(() => setLockTick((t) => t + 1), 1000);
    return () => window.clearInterval(interval);
  }, [lockedUntil]);

  useEffect(() => {
    if (recCooldown <= 0) return;
    const timer = window.setTimeout(() => setRecCooldown((c) => Math.max(0, c - 1)), 1000);
    return () => window.clearTimeout(timer);
  }, [recCooldown]);

  useEffect(() => {
    if (signupOtpCooldown <= 0) return;
    const timer = window.setTimeout(() => setSignupOtpCooldown((c) => Math.max(0, c - 1)), 1000);
    return () => window.clearTimeout(timer);
  }, [signupOtpCooldown]);

  if (!open) return null;

  const regAge = regDob ? calculateAgeFromDob(regDob) : null;
  const isMinor = regAge !== null && regAge < 18;
  const pwCheck = validateComplexPassword(regPassword);
  const recPwCheck = validateComplexPassword(recNewPassword);

  const lockSecondsLeft =
    lockedUntil && lockedUntil > Date.now() ? Math.ceil((lockedUntil - Date.now()) / 1000) : 0;
  void lockTick;

  const handleSignInSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    if (!identifier.trim() || !password) {
      setAuthError("Enter your username, mobile number, or email and password.");
      return;
    }
    setSubmitting(true);
    try {
      const serverRes = await serverLogin(identifier, password, rememberMe);
      if (serverRes.ok && serverRes.user) {
        const pulled = await pullServerClinicState();
        if (pulled.ok && pulled.state) {
          clinicActions.hydrateFromServer(pulled.state, serverRes.user, true);
        } else {
          clinicActions.hydrateFromServer({}, serverRes.user, true);
        }
        setLockedUntil(null);
        clinicActions.completeSignIn(serverRes.user.id, rememberMe);
        const hydratedUser =
          clinicActions.getState().users.find((u) => u.id === serverRes.user!.id) ?? serverRes.user;
        onAuthenticated(hydratedUser);
        return;
      }

      // If the server explicitly rejected credentials or rate-limited, surface the server response
      if (!serverRes.networkError) {
        setAuthError(serverRes.error ?? "Invalid credentials.");
        return;
      }

      // Offline fallback only when the backend API is unreachable
      const res = clinicActions.attemptSignIn(identifier, password, rememberMe);
      if (!res.ok) {
        setAuthError(res.error ?? "Unable to sign in.");
        if (res.lockedUntil) setLockedUntil(res.lockedUntil);
        return;
      }
      setLockedUntil(null);
      if (res.user) {
        clinicActions.completeSignIn(res.user.id, rememberMe);
        onAuthenticated(res.user);
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleGoogleSignIn = async () => {
    const setActiveError = (msg: string | null) => {
      if (tab === "signup") {
        setRegError(msg);
      } else {
        setAuthError(msg);
      }
    };

    setAuthError(null);
    setRegError(null);
    setGoogleSubmitting(true);
    try {
      const credential = await signInWithPopup(auth, googleAuthProvider);
      const idToken = await credential.user.getIdToken(true);
      const serverRes = await serverLoginWithFirebaseGoogle(idToken, rememberMe);
      if (!serverRes.ok || !serverRes.user) {
        setActiveError(serverRes.error ?? "Google sign-in could not be verified.");
        return;
      }

      const pulled = await pullServerClinicState();
      clinicActions.hydrateFromServer(
        pulled.ok && pulled.state ? pulled.state : {},
        serverRes.user,
        true,
      );
      setLockedUntil(null);
      clinicActions.completeSignIn(serverRes.user.id, rememberMe);
      const hydratedUser =
        clinicActions.getState().users.find((u) => u.id === serverRes.user!.id) ?? serverRes.user;
      onAuthenticated(hydratedUser);
    } catch (err) {
      const code = (err as { code?: string } | null)?.code;
      if (code === "auth/popup-closed-by-user" || code === "auth/cancelled-popup-request") {
        setActiveError("Google sign-in popup was closed before completing.");
      } else if (code === "auth/popup-blocked") {
        setActiveError(
          "Your browser blocked the Google sign-in popup. Please allow popups for this site and try again.",
        );
      } else if (code === "auth/unauthorized-domain") {
        const host = typeof window !== "undefined" ? window.location.hostname : "this domain";
        setActiveError(
          `Domain "${host}" is not authorized in Firebase Authentication yet. Add it under Firebase Console → Authentication → Settings → Authorized domains.`,
        );
      } else if (code === "auth/operation-not-allowed") {
        setActiveError("Google Sign-In is not enabled in Firebase Authentication settings yet.");
      } else if (code === "auth/network-request-failed") {
        setActiveError(
          "Network error contacting Google Sign-In. Please check your connection and try again.",
        );
      } else if (code === "auth/account-exists-with-different-credential") {
        setActiveError(
          "An account already exists with this email using a different sign-in method.",
        );
      } else {
        setActiveError("Unable to complete Google sign-in. Please try again.");
      }
    } finally {
      setGoogleSubmitting(false);
    }
  };

  const dispatchSignupDualOtps = async (): Promise<boolean> => {
    setSendingSignupOtp(true);
    setRegError(null);
    try {
      const otpRes = await serverRequestSignupDualOtp(regMobile.trim(), regEmail.trim());
      if (!otpRes.ok || !otpRes.mobileChallengeId || !otpRes.emailChallengeId) {
        if (otpRes.retryAfterSec) {
          setSignupOtpCooldown(otpRes.retryAfterSec);
        }
        setRegError(otpRes.error ?? "Unable to dispatch verification OTPs. Please try again.");
        return false;
      }

      setMobileChallengeId(otpRes.mobileChallengeId);
      setEmailChallengeId(otpRes.emailChallengeId);
      setSignupMaskedMobile(otpRes.maskedMobile ?? regMobile);
      setSignupMaskedEmail(otpRes.maskedEmail ?? regEmail);
      setSignupSmsDelivery(otpRes.smsDelivery ?? null);
      setSignupEmailDelivery(otpRes.emailDelivery ?? null);
      setSignupSandboxPreview(otpRes.sandboxPreview ?? null);
      setSignupOtpCooldown(otpRes.cooldownSec ?? 30);
      setMobileOtp("");
      setEmailOtp("");
      return true;
    } finally {
      setSendingSignupOtp(false);
    }
  };

  const handleProceedToDualOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setRegError(null);
    if (!regName.trim() || !regDob || !regMobile.trim() || !regEmail.trim()) {
      setRegError("Complete all required patient details.");
      return;
    }
    if (regMobile.replace(/\D/g, "").length < 10) {
      setRegError("Enter a valid 10-digit Indian mobile number.");
      return;
    }
    if (!pwCheck.valid) {
      setRegError("Password must meet all 5 complexity rules.");
      return;
    }
    if (isMinor) {
      if (!guardianName.trim() || guardianMobile.replace(/\D/g, "").length < 10) {
        setRegError(
          "Guardian full name and 10-digit mobile number are required for patients under 18.",
        );
        return;
      }
      if (!guardianConsent) {
        setRegError("Parent / Legal Guardian medical consent is mandatory for minor patients.");
        return;
      }
    }
    if (!consentTerms || !consentTelehealth) {
      setRegError("Mandatory clinical, privacy, and telehealth consents must be accepted.");
      return;
    }

    const sent = await dispatchSignupDualOtps();
    if (sent) {
      setRegStep("dual_otp");
    }
  };

  const handleCompleteRegistration = async (e: React.FormEvent) => {
    e.preventDefault();
    setRegError(null);
    if (!/^\d{6}$/.test(mobileOtp.trim()) || !/^\d{6}$/.test(emailOtp.trim())) {
      setRegError("Enter both 6-digit OTP codes (Mobile SMS and Email) to verify your account.");
      return;
    }
    if (!mobileChallengeId || !emailChallengeId) {
      setRegError("OTP session expired. Click Resend OTPs to receive fresh verification codes.");
      return;
    }

    setSubmitting(true);
    try {
      const verifyRes = await serverVerifySignupDualOtp({
        mobile: regMobile.trim(),
        email: regEmail.trim(),
        mobileChallengeId,
        emailChallengeId,
        mobileOtp: mobileOtp.trim(),
        emailOtp: emailOtp.trim(),
      });

      if (!verifyRes.ok || !verifyRes.verificationToken) {
        setRegError(verifyRes.error ?? "Invalid or expired OTP codes. Please check and try again.");
        return;
      }

      const res = clinicActions.registerPatient({
        fullName: regName,
        dob: regDob,
        gender: regGender,
        mobile: regMobile,
        email: regEmail,
        password: regPassword,
        preferredLanguage: regLanguage,
        marketingOptIn: consentMarketing,
        ...(isMinor
          ? {
              guardian: {
                name: guardianName,
                relationship: guardianRelation,
                mobile: guardianMobile,
              },
            }
          : {}),
      });

      if (!res.ok || !res.user) {
        setRegError(res.error ?? "Registration failed.");
        setRegStep("details");
        return;
      }

      // Register patient account on server with scrypt hashing + verified OTP proof token
      const serverReg = await serverRegisterPatient(
        res.user,
        regPassword,
        verifyRes.verificationToken,
      );
      if (!serverReg.ok && !serverReg.networkError) {
        setRegError(serverReg.error ?? "Could not complete server registration.");
        return;
      }
      if (serverReg.ok) {
        void pushServerClinicState(clinicActions.getState());
      }

      onAuthenticated(res.user);
    } finally {
      setSubmitting(false);
    }
  };

  const handleRequestRecoveryOtp = async () => {
    setRecError(null);
    setRecMessage(null);
    const trimmed = recIdentifier.trim();
    if (!trimmed) {
      setRecError("Enter your registered mobile number or email address.");
      return;
    }
    setSendingRecOtp(true);
    try {
      const res = await serverRequestRecoveryOtp(trimmed);
      if (!res.ok || !res.challengeId) {
        if (res.retryAfterSec) setRecCooldown(res.retryAfterSec);
        setRecError(res.error ?? "Could not send recovery OTP.");
        return;
      }
      setRecChallengeId(res.challengeId);
      setRecChannel(res.channel ?? (trimmed.includes("@") ? "email" : "sms"));
      setRecMaskedTarget(res.maskedTarget ?? trimmed);
      setRecDelivery(res.delivery ?? null);
      setRecSandboxCode(res.sandboxPreviewCode ?? null);
      setRecOtpSent(true);
      setRecOtp("");
      setRecCooldown(res.cooldownSec ?? 30);
    } finally {
      setSendingRecOtp(false);
    }
  };

  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setRecError(null);
    setRecMessage(null);
    if (!/^\d{6}$/.test(recOtp.trim())) {
      setRecError("Enter the 6-digit recovery OTP.");
      return;
    }
    if (!recChallengeId) {
      setRecError("Request a recovery OTP first.");
      return;
    }
    if (!recPwCheck.valid) {
      setRecError("New password must satisfy all 5 complexity rules.");
      return;
    }

    setSubmitting(true);
    try {
      const verifyRes = await serverVerifyRecoveryOtp({
        identifier: recIdentifier.trim(),
        challengeId: recChallengeId,
        otp: recOtp.trim(),
      });
      if (!verifyRes.ok || !verifyRes.verificationToken) {
        setRecError(verifyRes.error ?? "Invalid or expired recovery OTP.");
        return;
      }

      const serverReset = await serverResetPasswordWithOtp({
        identifier: recIdentifier.trim(),
        newPassword: recNewPassword,
        otpVerificationToken: verifyRes.verificationToken,
      });

      if (!serverReset.ok && !serverReset.networkError) {
        setRecError(serverReset.error ?? "Could not update password on server.");
        return;
      }

      // Sync local store password state cleanly too
      clinicActions.resetPassword(recIdentifier.trim(), recNewPassword);

      setRecMessage(
        "Password updated securely via server-verified OTP. You may now sign in with your new password.",
      );
      setRecOtpSent(false);
      setRecChallengeId("");
      setRecSandboxCode(null);
      setRecOtp("");
      setRecNewPassword("");
    } finally {
      setSubmitting(false);
    }
  };

  const handleManualRecoverySubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!manualName.trim() || !manualPrevContact.trim() || !manualNewMobile.trim()) return;
    clinicActions.submitAccountRecoveryRequest({
      fullName: manualName.trim(),
      previousContact: manualPrevContact.trim(),
      newMobile: manualNewMobile.trim(),
      newEmail: manualNewEmail.trim(),
      identityNote: manualNote.trim() || "Patient lost access to prior mobile & email.",
    });
    setManualSubmitted(true);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="auth-modal-heading"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs"
    >
      <div className="animate-clinical-in relative max-h-[92vh] w-full max-w-xl overflow-y-auto rounded-[10px] border border-border bg-card shadow-2xl">
        {/* Modal Header */}
        <div className="sticky top-0 z-10 flex items-center justify-between gap-4 border-b border-border bg-card/95 px-6 py-4 backdrop-blur-xs">
          <div className="flex items-center gap-3 min-w-0">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-[8px] border border-border bg-white p-1">
              <img
                src="/sri-homeo-care-logo.png"
                alt="Sri Homoeo Care"
                className="h-full w-full object-contain"
              />
            </div>
            <div className="min-w-0">
              <h2
                id="auth-modal-heading"
                className="font-display text-base font-bold text-foreground"
              >
                Sri Homoeo Care Portal Access
              </h2>
              <p className="truncate text-xs text-muted-foreground">
                Encrypted patient, doctor & pharmacy sign-in
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close authentication modal"
            className="inline-flex h-8 w-8 items-center justify-center rounded-[8px] border border-border bg-surface text-muted-foreground hover:text-foreground"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Navigation Tabs */}
        <div
          className={cn(
            "grid gap-1 border-b border-border bg-surface/70 p-2",
            initialTab === "signin" ? "grid-cols-2" : "grid-cols-2",
          )}
        >
          {initialTab === "signin" ? (
            <>
              <button
                type="button"
                onClick={() => {
                  setTab("signin");
                  setAuthError(null);
                }}
                className={cn(
                  "flex items-center justify-center gap-1.5 rounded-[8px] px-3 py-2 text-xs font-semibold transition-colors",
                  tab === "signin"
                    ? "bg-card text-foreground border border-border shadow-xs"
                    : "text-muted-foreground hover:text-foreground",
                )}
              >
                <Lock className={cn("h-3.5 w-3.5", tab === "signin" && "text-primary")} />
                <span>Sign In</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setTab("recovery");
                  setRecError(null);
                  setRecMessage(null);
                }}
                className={cn(
                  "flex items-center justify-center gap-1.5 rounded-[8px] px-3 py-2 text-xs font-semibold transition-colors",
                  tab === "recovery"
                    ? "bg-card text-foreground border border-border shadow-xs"
                    : "text-muted-foreground hover:text-foreground",
                )}
              >
                <KeyRound className={cn("h-3.5 w-3.5", tab === "recovery" && "text-primary")} />
                <span>Recovery</span>
              </button>
            </>
          ) : (
            <>
              <button
                type="button"
                onClick={() => {
                  setTab("signup");
                  setRegError(null);
                }}
                className={cn(
                  "flex items-center justify-center gap-1.5 rounded-[8px] px-3 py-2 text-xs font-semibold transition-colors col-span-2",
                  tab === "signup"
                    ? "bg-card text-foreground border border-border shadow-xs"
                    : "text-muted-foreground hover:text-foreground",
                )}
              >
                <UserPlus className="h-3.5 w-3.5 text-primary" />
                <span>Patient Sign Up</span>
              </button>
            </>
          )}
        </div>

        <div className="p-6">
          {tab === "signin" ? (
            /* ==================== MANUAL SIGN IN (USERNAME + PASSWORD ONLY) ==================== */
            <form onSubmit={handleSignInSubmit} className="space-y-4">
              {lockSecondsLeft > 0 && (
                <div
                  role="alert"
                  className="flex items-start gap-3 rounded-[10px] border border-crimson/40 bg-crimson/10 p-3.5 text-xs text-foreground"
                >
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-crimson" />
                  <div>
                    <p className="font-semibold text-crimson">
                      Temporary 15-Minute Security Lockout
                    </p>
                    <p className="mt-0.5 text-muted-foreground">
                      5 consecutive failed password attempts detected. Try again in{" "}
                      <span className="tabular-clinical font-mono font-semibold text-foreground">
                        {Math.floor(lockSecondsLeft / 60)}:
                        {String(lockSecondsLeft % 60).padStart(2, "0")}
                      </span>{" "}
                      or reset via the Recovery tab.
                    </p>
                  </div>
                </div>
              )}

              <div>
                <label htmlFor="signin-id" className="block text-xs font-semibold text-foreground">
                  Username, Mobile Number or Email
                </label>
                <input
                  id="signin-id"
                  type="text"
                  autoComplete="username"
                  value={identifier}
                  onChange={(e) => setIdentifier(e.target.value)}
                  placeholder="Enter username, mobile number, or email"
                  className="mt-1.5 h-11 w-full rounded-[10px] border border-input bg-background px-3.5 text-sm text-foreground placeholder:text-muted-foreground focus:border-primary focus:outline-none"
                />
              </div>

              <div>
                <div className="flex items-center justify-between">
                  <label
                    htmlFor="signin-pw"
                    className="block text-xs font-semibold text-foreground"
                  >
                    Password
                  </label>
                  <button
                    type="button"
                    onClick={() => setTab("recovery")}
                    className="text-xs font-medium text-primary hover:underline"
                  >
                    Forgot password?
                  </button>
                </div>
                <div className="relative mt-1.5">
                  <input
                    id="signin-pw"
                    type={showPassword ? "text" : "password"}
                    autoComplete="current-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter your password"
                    className="h-11 w-full rounded-[10px] border border-input bg-background px-3.5 pr-10 text-sm text-foreground placeholder:text-muted-foreground focus:border-primary focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    aria-label={showPassword ? "Hide password" : "Show password"}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              <TactileCheckbox
                id="remember-me-until-logout"
                checked={rememberMe}
                onChange={setRememberMe}
                label="Keep this device signed in until I sign out"
                sublabel="Doctor login stays active until manual logout (no 30-day expiry) with remote session revocation."
              />

              {authError && (
                <p
                  role="alert"
                  className="rounded-[8px] border border-crimson/35 bg-crimson/10 px-3 py-2 text-xs font-medium text-crimson"
                >
                  {authError}
                </p>
              )}

              <UiverseAuthButton
                type="submit"
                className="w-full"
                disabled={submitting || lockSecondsLeft > 0}
              >
                {submitting ? <ClinicalSpinner label="Verifying credentials…" /> : "Sign In"}
              </UiverseAuthButton>

              <div className="relative flex items-center py-1">
                <div className="grow border-t border-border" />
                <span className="mx-3 shrink-0 text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
                  or
                </span>
                <div className="grow border-t border-border" />
              </div>

              <Button
                type="button"
                variant="outline"
                disabled={submitting || googleSubmitting}
                onClick={() => void handleGoogleSignIn()}
                className="h-11 w-full justify-center gap-2.5 rounded-[10px] border-border bg-background text-sm font-semibold text-foreground hover:bg-surface"
              >
                {googleSubmitting ? (
                  <ClinicalSpinner label="Signing in with Google…" />
                ) : (
                  <>
                    <svg className="h-4 w-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                      <path
                        fill="#4285F4"
                        d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                      />
                      <path
                        fill="#34A853"
                        d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                      />
                      <path
                        fill="#FBBC05"
                        d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
                      />
                      <path
                        fill="#EA4335"
                        d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
                      />
                    </svg>
                    <span>Continue with Google</span>
                  </>
                )}
              </Button>

              <div className="rounded-[10px] border border-border bg-surface p-3.5 text-[11px] leading-relaxed text-muted-foreground">
                <p className="font-semibold text-foreground">Role-Based Access Notice</p>
                <p className="mt-1">
                  Patient accounts may self-register via Sign Up or Google Sign-In. Doctor and Admin
                  credentials are provisioned exclusively by the clinic and require manual sign-in.
                </p>
              </div>
            </form>
          ) : tab === "signup" ? (
            /* ==================== PATIENT-ONLY SIGN UP ==================== */
            regStep === "details" ? (
              <form onSubmit={handleProceedToDualOtp} className="space-y-4">
                <p className="text-xs text-muted-foreground">
                  Public registration is strictly for patients (and parents/guardians registering a
                  child under 18).
                </p>

                <Button
                  type="button"
                  variant="outline"
                  disabled={submitting || googleSubmitting || sendingSignupOtp}
                  onClick={() => void handleGoogleSignIn()}
                  className="h-11 w-full justify-center gap-2.5 rounded-[10px] border-border bg-background text-sm font-semibold text-foreground hover:bg-surface"
                >
                  {googleSubmitting ? (
                    <ClinicalSpinner label="Signing up with Google…" />
                  ) : (
                    <>
                      <svg className="h-4 w-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                        <path
                          fill="#4285F4"
                          d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                        />
                        <path
                          fill="#34A853"
                          d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                        />
                        <path
                          fill="#FBBC05"
                          d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
                        />
                        <path
                          fill="#EA4335"
                          d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
                        />
                      </svg>
                      <span>Sign up quickly with Google</span>
                    </>
                  )}
                </Button>

                {regError && (
                  <p
                    role="alert"
                    className="rounded-[8px] border border-crimson/35 bg-crimson/10 px-3 py-2 text-xs font-medium text-crimson"
                  >
                    {regError}
                  </p>
                )}

                <div className="relative flex items-center py-0.5">
                  <div className="grow border-t border-border" />
                  <span className="mx-3 shrink-0 text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
                    or register with email &amp; mobile OTP
                  </span>
                  <div className="grow border-t border-border" />
                </div>

                <div className="grid gap-3.5 sm:grid-cols-2">
                  <div className="sm:col-span-2">
                    <label
                      htmlFor="reg-name"
                      className="block text-xs font-semibold text-foreground"
                    >
                      Patient Full Name *
                    </label>
                    <input
                      id="reg-name"
                      type="text"
                      value={regName}
                      onChange={(e) => setRegName(e.target.value)}
                      placeholder="Full legal name"
                      className="mt-1 h-10 w-full rounded-[10px] border border-input bg-background px-3 text-sm text-foreground focus:border-primary focus:outline-none"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="reg-dob"
                      className="block text-xs font-semibold text-foreground"
                    >
                      Date of Birth *
                    </label>
                    <input
                      id="reg-dob"
                      type="date"
                      value={regDob}
                      max={new Date().toISOString().split("T")[0]}
                      onChange={(e) => setRegDob(e.target.value)}
                      className="tabular-clinical mt-1 h-10 w-full rounded-[10px] border border-input bg-background px-3 text-sm text-foreground focus:border-primary focus:outline-none"
                    />
                    {regAge !== null && (
                      <p className="mt-1 text-[11px] text-primary">
                        Calculated age: {regAge} years{" "}
                        {isMinor ? "(Minor — Guardian required)" : ""}
                      </p>
                    )}
                  </div>

                  <div>
                    <label
                      htmlFor="reg-gender"
                      className="block text-xs font-semibold text-foreground"
                    >
                      Gender *
                    </label>
                    <select
                      id="reg-gender"
                      value={regGender}
                      onChange={(e) =>
                        setRegGender(
                          e.target.value as "Male" | "Female" | "Other" | "Prefer not to say",
                        )
                      }
                      className="mt-1 h-10 w-full rounded-[10px] border border-input bg-background px-3 text-sm text-foreground focus:border-primary focus:outline-none"
                    >
                      <option value="Female">Female</option>
                      <option value="Male">Male</option>
                      <option value="Other">Other</option>
                      <option value="Prefer not to say">Prefer not to say</option>
                    </select>
                  </div>

                  <div>
                    <label
                      htmlFor="reg-mobile"
                      className="block text-xs font-semibold text-foreground"
                    >
                      Mobile Number (WhatsApp / OTP) *
                    </label>
                    <input
                      id="reg-mobile"
                      type="tel"
                      value={regMobile}
                      onChange={(e) => setRegMobile(e.target.value)}
                      placeholder="+91 98765 43210"
                      className="mt-1 h-10 w-full rounded-[10px] border border-input bg-background px-3 text-sm text-foreground focus:border-primary focus:outline-none"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="reg-email"
                      className="block text-xs font-semibold text-foreground"
                    >
                      Email Address *
                    </label>
                    <input
                      id="reg-email"
                      type="email"
                      value={regEmail}
                      onChange={(e) => setRegEmail(e.target.value)}
                      placeholder="patient@example.com"
                      className="mt-1 h-10 w-full rounded-[10px] border border-input bg-background px-3 text-sm text-foreground focus:border-primary focus:outline-none"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="reg-lang"
                      className="block text-xs font-semibold text-foreground"
                    >
                      Preferred Language
                    </label>
                    <select
                      id="reg-lang"
                      value={regLanguage}
                      onChange={(e) => setRegLanguage(e.target.value as "en" | "ta")}
                      className="mt-1 h-10 w-full rounded-[10px] border border-input bg-background px-3 text-sm text-foreground focus:border-primary focus:outline-none"
                    >
                      <option value="en">English</option>
                      <option value="ta">தமிழ் (Tamil)</option>
                    </select>
                  </div>

                  <div>
                    <label htmlFor="reg-pw" className="block text-xs font-semibold text-foreground">
                      Password *
                    </label>
                    <div className="relative mt-1">
                      <input
                        id="reg-pw"
                        type={regShowPassword ? "text" : "password"}
                        value={regPassword}
                        onChange={(e) => setRegPassword(e.target.value)}
                        placeholder="Min 8 chars, Aa1!"
                        className="h-10 w-full rounded-[10px] border border-input bg-background px-3 pr-9 text-sm text-foreground focus:border-primary focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => setRegShowPassword((v) => !v)}
                        aria-label="Toggle password visibility"
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground"
                      >
                        {regShowPassword ? (
                          <EyeOff className="h-4 w-4" />
                        ) : (
                          <Eye className="h-4 w-4" />
                        )}
                      </button>
                    </div>
                  </div>
                </div>

                {/* Live 5-Rule Password Complexity Meter */}
                <div className="rounded-[10px] border border-border bg-surface p-3">
                  <p className="text-[11px] font-semibold text-foreground">Password Requirements</p>
                  <div className="mt-2 grid grid-cols-2 gap-1.5 text-[11px] sm:grid-cols-3">
                    {(
                      [
                        { ok: pwCheck.rules.length, text: "8+ characters" },
                        { ok: pwCheck.rules.upper, text: "Uppercase (A-Z)" },
                        { ok: pwCheck.rules.lower, text: "Lowercase (a-z)" },
                        { ok: pwCheck.rules.number, text: "Number (0-9)" },
                        { ok: pwCheck.rules.special, text: "Special (!@#$)" },
                      ] as const
                    ).map((r) => (
                      <span
                        key={r.text}
                        className={cn(
                          "inline-flex items-center gap-1",
                          r.ok ? "text-success font-medium" : "text-muted-foreground",
                        )}
                      >
                        <CheckCircle2 className="h-3 w-3 shrink-0" />
                        <span>{r.text}</span>
                      </span>
                    ))}
                  </div>
                </div>

                {/* Automatic Minor (<18) Guardian Consent Trigger */}
                {isMinor && (
                  <div className="space-y-3 rounded-[10px] border border-primary/40 bg-accent/55 p-4">
                    <p className="text-xs font-bold text-foreground">
                      Minor Patient Detected (Under 18) — Guardian Details Required
                    </p>
                    <div className="grid gap-3 sm:grid-cols-3">
                      <input
                        type="text"
                        value={guardianName}
                        onChange={(e) => setGuardianName(e.target.value)}
                        placeholder="Guardian Full Name *"
                        className="h-10 rounded-[10px] border border-input bg-background px-3 text-xs text-foreground"
                      />
                      <select
                        value={guardianRelation}
                        onChange={(e) => setGuardianRelation(e.target.value)}
                        className="h-10 rounded-[10px] border border-input bg-background px-3 text-xs text-foreground"
                      >
                        <option value="Parent">Parent</option>
                        <option value="Legal Guardian">Legal Guardian</option>
                      </select>
                      <input
                        type="tel"
                        value={guardianMobile}
                        onChange={(e) => setGuardianMobile(e.target.value)}
                        placeholder="Guardian Mobile *"
                        className="h-10 rounded-[10px] border border-input bg-background px-3 text-xs text-foreground"
                      />
                    </div>
                    <TactileCheckbox
                      id="guardian-consent"
                      checked={guardianConsent}
                      onChange={setGuardianConsent}
                      required
                      label="I confirm I am the parent or legal guardian and consent to online homoeopathic consultation for this minor."
                    />
                  </div>
                )}

                {/* Mandatory & Optional Consents */}
                <div className="space-y-2">
                  <TactileCheckbox
                    id="consent-terms"
                    checked={consentTerms}
                    onChange={setConsentTerms}
                    required
                    label="I accept the Terms of Service, Privacy Policy, and Medical Data Processing Notice."
                    sublabel="Required for clinical record creation and encrypted document storage."
                  />
                  <TactileCheckbox
                    id="consent-telehealth"
                    checked={consentTelehealth}
                    onChange={setConsentTelehealth}
                    required
                    label="I understand consultations are strictly online and NOT for medical emergencies."
                    sublabel="For acute or life-threatening symptoms, seek immediate hospital care."
                  />
                  <TactileCheckbox
                    id="consent-marketing"
                    checked={consentMarketing}
                    onChange={setConsentMarketing}
                    label="Optional: Receive clinic health notices & seasonal wellness updates"
                    sublabel="Unchecked by default. You may revoke this anytime in Security & Privacy."
                  />
                </div>

                {regError && (
                  <p role="alert" className="text-xs font-medium text-crimson">
                    {regError}
                  </p>
                )}

                <UiverseAuthButton type="submit" className="w-full" disabled={sendingSignupOtp}>
                  {sendingSignupOtp ? (
                    <ClinicalSpinner label="Sending Mobile & Email OTPs…" />
                  ) : (
                    "Continue to Mobile & Email OTP Verification"
                  )}
                </UiverseAuthButton>
              </form>
            ) : (
              /* Dual Mobile + Email OTP Step (Server-Verified HMAC Challenges) */
              <form onSubmit={handleCompleteRegistration} className="space-y-4">
                <div className="rounded-[10px] border border-primary/35 bg-accent/55 p-4 text-xs leading-relaxed text-foreground space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="font-semibold">Server-Verified Dual Contact OTP</p>
                    <span className="font-mono text-[11px] text-primary">
                      Expires in 5 min · Max 5 tries
                    </span>
                  </div>
                  <p className="text-muted-foreground">
                    Enter the 6-digit OTPs issued for{" "}
                    <strong className="font-mono text-foreground">
                      {signupMaskedMobile || regMobile}
                    </strong>{" "}
                    and{" "}
                    <strong className="font-mono text-foreground">
                      {signupMaskedEmail || regEmail}
                    </strong>
                    .
                  </p>
                  <div className="flex flex-wrap gap-3 text-[11px] text-muted-foreground">
                    <span>
                      SMS:{" "}
                      <strong className="text-foreground">
                        {signupSmsDelivery?.delivered
                          ? `Live (${signupSmsDelivery.provider})`
                          : "Sandbox Preview"}
                      </strong>
                    </span>
                    <span>
                      Email:{" "}
                      <strong className="text-foreground">
                        {signupEmailDelivery?.delivered
                          ? `Live (${signupEmailDelivery.provider})`
                          : "Sandbox Preview"}
                      </strong>
                    </span>
                  </div>
                  {signupSandboxPreview &&
                    (signupSandboxPreview.mobileOtp || signupSandboxPreview.emailOtp) && (
                      <div
                        data-testid="signup-otp-sandbox-preview"
                        className="mt-2 rounded-[8px] border border-border bg-background/90 px-3 py-2 text-[11px] text-foreground"
                      >
                        <p className="font-semibold text-primary">
                          Sandbox Verification Codes (Live SMS/Email keys not configured yet)
                        </p>
                        <div className="mt-1 flex flex-wrap gap-4 font-mono">
                          {signupSandboxPreview.mobileOtp && (
                            <span>
                              Mobile OTP:{" "}
                              <strong data-testid="sandbox-mobile-otp">
                                {signupSandboxPreview.mobileOtp}
                              </strong>
                            </span>
                          )}
                          {signupSandboxPreview.emailOtp && (
                            <span>
                              Email OTP:{" "}
                              <strong data-testid="sandbox-email-otp">
                                {signupSandboxPreview.emailOtp}
                              </strong>
                            </span>
                          )}
                        </div>
                      </div>
                    )}
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="otp-mobile"
                      className="block text-xs font-semibold text-foreground"
                    >
                      Mobile SMS OTP (6 digits)
                    </label>
                    <input
                      id="otp-mobile"
                      type="text"
                      inputMode="numeric"
                      autoComplete="one-time-code"
                      maxLength={6}
                      value={mobileOtp}
                      onChange={(e) => setMobileOtp(e.target.value.replace(/\D/g, ""))}
                      placeholder="6-digit SMS OTP"
                      className="tabular-clinical mt-1.5 h-11 w-full rounded-[10px] border border-input bg-background px-3 font-mono text-base tracking-[0.25em] text-foreground"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="otp-email"
                      className="block text-xs font-semibold text-foreground"
                    >
                      Email OTP (6 digits)
                    </label>
                    <input
                      id="otp-email"
                      type="text"
                      inputMode="numeric"
                      maxLength={6}
                      value={emailOtp}
                      onChange={(e) => setEmailOtp(e.target.value.replace(/\D/g, ""))}
                      placeholder="6-digit Email OTP"
                      className="tabular-clinical mt-1.5 h-11 w-full rounded-[10px] border border-input bg-background px-3 font-mono text-base tracking-[0.25em] text-foreground"
                    />
                  </div>
                </div>

                {regError && (
                  <p
                    role="alert"
                    className="rounded-[8px] border border-crimson/35 bg-crimson/10 px-3 py-2 text-xs font-medium text-crimson"
                  >
                    {regError}
                  </p>
                )}

                <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
                  <div className="flex items-center gap-2">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => setRegStep("details")}
                    >
                      Edit Details
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={sendingSignupOtp || signupOtpCooldown > 0}
                      onClick={() => void dispatchSignupDualOtps()}
                    >
                      {sendingSignupOtp
                        ? "Resending…"
                        : signupOtpCooldown > 0
                          ? `Resend (${signupOtpCooldown}s)`
                          : "Resend OTPs"}
                    </Button>
                  </div>
                  <UiverseAuthButton type="submit" size="compact" disabled={submitting}>
                    {submitting ? (
                      <ClinicalSpinner label="Verifying OTPs…" />
                    ) : (
                      "Verify & Create Patient Account"
                    )}
                  </UiverseAuthButton>
                </div>
              </form>
            )
          ) : (
            /* ==================== PASSWORD RESET & ADMIN MANUAL RECOVERY ==================== */
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setRecMode("otp")}
                  className={cn(
                    "rounded-[10px] border px-3 py-2 text-xs font-semibold",
                    recMode === "otp"
                      ? "border-primary bg-accent text-foreground"
                      : "border-border bg-surface text-muted-foreground",
                  )}
                >
                  OTP Password Reset
                </button>
                <button
                  type="button"
                  onClick={() => setRecMode("manual")}
                  className={cn(
                    "rounded-[10px] border px-3 py-2 text-xs font-semibold",
                    recMode === "manual"
                      ? "border-primary bg-accent text-foreground"
                      : "border-border bg-surface text-muted-foreground",
                  )}
                >
                  Lost Mobile & Email?
                </button>
              </div>

              {recMode === "otp" ? (
                <form onSubmit={handleResetPassword} className="space-y-3.5">
                  <div>
                    <label htmlFor="rec-id" className="block text-xs font-semibold text-foreground">
                      Registered Mobile or Email
                    </label>
                    <div className="mt-1.5 flex gap-2">
                      <input
                        id="rec-id"
                        type="text"
                        value={recIdentifier}
                        onChange={(e) => setRecIdentifier(e.target.value)}
                        placeholder="patient@example.com or +91..."
                        className="h-10 flex-1 rounded-[10px] border border-input bg-background px-3 text-sm text-foreground"
                      />
                      <Button
                        type="button"
                        variant="outline"
                        disabled={!recIdentifier.trim() || recCooldown > 0 || sendingRecOtp}
                        onClick={() => void handleRequestRecoveryOtp()}
                      >
                        {sendingRecOtp
                          ? "Sending…"
                          : recCooldown > 0
                            ? `Resend (${recCooldown}s)`
                            : recOtpSent
                              ? "Resend OTP"
                              : "Send OTP"}
                      </Button>
                    </div>
                  </div>

                  {recOtpSent && (
                    <>
                      <div className="rounded-[10px] border border-primary/35 bg-accent/50 p-3 text-xs text-foreground space-y-1">
                        <p className="font-semibold">
                          Recovery OTP issued via {recChannel === "email" ? "Email" : "SMS"} to{" "}
                          <span className="font-mono">{recMaskedTarget || recIdentifier}</span>
                        </p>
                        <p className="text-[11px] text-muted-foreground">
                          {recDelivery?.delivered
                            ? `Delivered live via ${recDelivery.provider}. Valid for 5 minutes.`
                            : "Preview sandbox active (live provider env keys not configured yet)."}
                        </p>
                        {recSandboxCode && (
                          <p
                            data-testid="recovery-otp-sandbox-preview"
                            className="mt-1 rounded-[6px] border border-border bg-background px-2.5 py-1.5 font-mono text-xs text-foreground"
                          >
                            Sandbox Recovery OTP:{" "}
                            <strong data-testid="sandbox-recovery-otp">{recSandboxCode}</strong>
                          </p>
                        )}
                      </div>

                      <div>
                        <label
                          htmlFor="rec-otp"
                          className="block text-xs font-semibold text-foreground"
                        >
                          6-Digit Recovery OTP
                        </label>
                        <input
                          id="rec-otp"
                          type="text"
                          inputMode="numeric"
                          maxLength={6}
                          value={recOtp}
                          onChange={(e) => setRecOtp(e.target.value.replace(/\D/g, ""))}
                          placeholder="Enter 6 digits"
                          className="tabular-clinical mt-1 h-10 w-full rounded-[10px] border border-input bg-background px-3 font-mono text-sm tracking-[0.25em] text-foreground"
                        />
                      </div>
                      <div>
                        <label
                          htmlFor="rec-new-pw"
                          className="block text-xs font-semibold text-foreground"
                        >
                          New Complex Password
                        </label>
                        <input
                          id="rec-new-pw"
                          type="password"
                          value={recNewPassword}
                          onChange={(e) => setRecNewPassword(e.target.value)}
                          placeholder="Min 8 chars with A-Z, a-z, 0-9, symbol"
                          className="mt-1 h-10 w-full rounded-[10px] border border-input bg-background px-3 text-sm text-foreground"
                        />
                      </div>
                      <Button type="submit" className="w-full" disabled={submitting}>
                        {submitting ? "Verifying OTP & Updating Password…" : "Reset Password"}
                      </Button>
                    </>
                  )}

                  {recError && (
                    <p
                      role="alert"
                      className="rounded-[8px] border border-crimson/35 bg-crimson/10 px-3 py-2 text-xs font-medium text-crimson"
                    >
                      {recError}
                    </p>
                  )}
                  {recMessage && (
                    <p
                      role="status"
                      className="rounded-[8px] border border-success/35 bg-success-bg px-3 py-2 text-xs font-medium text-success"
                    >
                      {recMessage}
                    </p>
                  )}
                </form>
              ) : manualSubmitted ? (
                <div className="rounded-[10px] border border-success/35 bg-success-bg p-4 text-xs">
                  <p className="font-semibold text-success">Manual Identity Recovery Submitted</p>
                  <p className="mt-1 text-foreground">
                    Clinic Administration will verify your identity and contact your new mobile or
                    email to restore access safely.
                  </p>
                </div>
              ) : (
                <form onSubmit={handleManualRecoverySubmit} className="space-y-3">
                  <p className="text-xs text-muted-foreground">
                    If you lost access to both your registered mobile and email, submit an Admin
                    Manual Identity Verification request.
                  </p>
                  <input
                    type="text"
                    required
                    value={manualName}
                    onChange={(e) => setManualName(e.target.value)}
                    placeholder="Full Legal Name *"
                    className="h-10 w-full rounded-[10px] border border-input bg-background px-3 text-sm text-foreground"
                  />
                  <input
                    type="text"
                    required
                    value={manualPrevContact}
                    onChange={(e) => setManualPrevContact(e.target.value)}
                    placeholder="Previous Mobile or Email *"
                    className="h-10 w-full rounded-[10px] border border-input bg-background px-3 text-sm text-foreground"
                  />
                  <div className="grid gap-3 sm:grid-cols-2">
                    <input
                      type="tel"
                      required
                      value={manualNewMobile}
                      onChange={(e) => setManualNewMobile(e.target.value)}
                      placeholder="New Reachable Mobile *"
                      className="h-10 w-full rounded-[10px] border border-input bg-background px-3 text-sm text-foreground"
                    />
                    <input
                      type="email"
                      value={manualNewEmail}
                      onChange={(e) => setManualNewEmail(e.target.value)}
                      placeholder="New Reachable Email"
                      className="h-10 w-full rounded-[10px] border border-input bg-background px-3 text-sm text-foreground"
                    />
                  </div>
                  <textarea
                    rows={2}
                    value={manualNote}
                    onChange={(e) => setManualNote(e.target.value)}
                    placeholder="Optional verification detail (DOB, last consultation date, or token)"
                    className="w-full rounded-[10px] border border-input bg-background p-3 text-sm text-foreground"
                  />
                  <Button type="submit" className="w-full">
                    Submit Admin Recovery Request
                  </Button>
                </form>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
