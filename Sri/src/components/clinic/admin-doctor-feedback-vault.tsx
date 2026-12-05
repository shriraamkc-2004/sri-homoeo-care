import { useMemo, useState } from "react";
import {
  CheckCircle2,
  Download,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  MessageSquareHeart,
  Search,
  ShieldCheck,
  Star,
  Unlock,
} from "lucide-react";
import { toast } from "sonner";
import type { Locale } from "@/lib/i18n";
import {
  clinicActions,
  formatSlotRange,
  useClinicStore,
  type AppointmentEntity,
  type UserAccount,
} from "@/lib/clinic-store";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { serverVerifyDoctorVault } from "@/services/clinic-sync-service";

interface AdminDoctorFeedbackVaultProps {
  activeUser: UserAccount;
  locale: Locale;
}

type StarFilter = "all" | "5" | "4" | "3_or_less";
type ReviewStatusFilter = "all" | "unreviewed" | "reviewed";

function escapeCsvCell(value: string | number | undefined | null): string {
  const str = String(value ?? "");
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function AdminDoctorFeedbackVault({ activeUser, locale }: AdminDoctorFeedbackVaultProps) {
  const store = useClinicStore();
  const isTa = locale === "ta";

  // Strict Doctor-Only Visibility: automatically unlocked ONLY for activeUser.role === "doctor".
  // Non-doctor admin staff CANNOT read any review text or ratings unless Dr. Sriindhuja C unlocks the vault in-session.
  const isDoctorAccount = activeUser.role === "doctor";
  const [doctorVerifiedSession, setDoctorVerifiedSession] = useState(false);
  const [passwordInput, setPasswordInput] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [unlocking, setUnlocking] = useState(false);
  const [unlockError, setUnlockError] = useState<string | null>(null);

  const [query, setQuery] = useState("");
  const [starFilter, setStarFilter] = useState<StarFilter>("all");
  const [statusFilter, setStatusFilter] = useState<ReviewStatusFilter>("all");
  const [reflectionDrafts, setReflectionDrafts] = useState<Record<string, string>>({});

  const canViewReviews = isDoctorAccount || doctorVerifiedSession;

  const feedbackAppointments = useMemo(
    () =>
      store.appointments
        .filter(
          (a): a is AppointmentEntity & { feedback: NonNullable<AppointmentEntity["feedback"]> } =>
            Boolean(a.feedback),
        )
        .sort((a, b) => b.feedback.submittedAt.localeCompare(a.feedback.submittedAt)),
    [store.appointments],
  );

  const metrics = useMemo(() => {
    const total = feedbackAppointments.length;
    if (total === 0) {
      return { total: 0, avgConsult: 0, avgPlatform: 0, unreviewed: 0 };
    }
    let consultSum = 0;
    let platformSum = 0;
    let unreviewed = 0;
    for (const appt of feedbackAppointments) {
      consultSum += appt.feedback.consultationRating;
      platformSum += appt.feedback.platformRating;
      if (!appt.feedback.doctorReviewedAt) unreviewed++;
    }
    return {
      total,
      avgConsult: Number((consultSum / total).toFixed(1)),
      avgPlatform: Number((platformSum / total).toFixed(1)),
      unreviewed,
    };
  }, [feedbackAppointments]);

  const filteredReviews = useMemo(() => {
    if (!canViewReviews) return [];
    const q = query.trim().toLowerCase();
    return feedbackAppointments.filter((appt) => {
      const fb = appt.feedback;
      if (starFilter === "5" && fb.consultationRating !== 5) return false;
      if (starFilter === "4" && fb.consultationRating !== 4) return false;
      if (starFilter === "3_or_less" && fb.consultationRating > 3) return false;
      if (statusFilter === "unreviewed" && fb.doctorReviewedAt) return false;
      if (statusFilter === "reviewed" && !fb.doctorReviewedAt) return false;
      if (!q) return true;
      return (
        appt.patientName.toLowerCase().includes(q) ||
        appt.token.toLowerCase().includes(q) ||
        appt.reason.toLowerCase().includes(q) ||
        fb.comment.toLowerCase().includes(q) ||
        (fb.highlights ?? []).some((h) => h.toLowerCase().includes(q))
      );
    });
  }, [canViewReviews, feedbackAppointments, query, starFilter, statusFilter]);

  const handleDoctorUnlock = async (e: React.FormEvent) => {
    e.preventDefault();
    setUnlockError(null);
    if (!passwordInput.trim()) {
      setUnlockError("Enter Dr. Sriindhuja C's clinician password to unlock.");
      return;
    }

    setUnlocking(true);
    try {
      const serverCheck = await serverVerifyDoctorVault(passwordInput);
      if (serverCheck.ok) {
        // Record audit trail locally too (best-effort)
        clinicActions.verifyDoctorFeedbackAccess(passwordInput);
        setDoctorVerifiedSession(true);
        setPasswordInput("");
        toast.success("Doctor-Only Feedback Vault Unlocked", {
          description: "Verified as Dr. Sriindhuja C (Reg. No: 9496). Lock when stepping away.",
        });
        return;
      }

      if (!serverCheck.networkError) {
        setUnlockError(serverCheck.error ?? "Invalid doctor credentials.");
        return;
      }

      // Offline fallback when server is unreachable
      const res = clinicActions.verifyDoctorFeedbackAccess(passwordInput);
      if (!res.ok) {
        setUnlockError(res.error ?? "Verification failed.");
        return;
      }
      setDoctorVerifiedSession(true);
      setPasswordInput("");
      toast.success("Doctor-Only Feedback Vault Unlocked", {
        description: "Verified as Dr. Sriindhuja C (Reg. No: 9496). Lock when stepping away.",
      });
    } finally {
      setUnlocking(false);
    }
  };

  const handleExportDoctorFeedbackCsv = () => {
    if (!canViewReviews || feedbackAppointments.length === 0) return;

    const headers = [
      "Token",
      "Consultation Date",
      "Patient Name",
      "Reason",
      "Consultation Rating (/5)",
      "Platform Rating (/5)",
      "Highlights",
      "Private Patient Comment",
      "Submitted At",
      "Doctor Reviewed At",
      "Doctor Private Reflection",
    ];

    const rows = filteredReviews.map((appt) => [
      appt.token,
      appt.date,
      appt.patientName,
      appt.reason,
      appt.feedback.consultationRating,
      appt.feedback.platformRating,
      (appt.feedback.highlights ?? []).join("; "),
      appt.feedback.comment,
      appt.feedback.submittedAt,
      appt.feedback.doctorReviewedAt ?? "Pending Review",
      appt.feedback.doctorPrivateReflection ?? "",
    ]);

    const csv = [
      headers.map(escapeCsvCell).join(","),
      ...rows.map((r) => r.map(escapeCsvCell).join(",")),
    ].join("\n");

    const filename = `SriHomoeoCare_DoctorOnly_Feedback_${new Date().toISOString().slice(0, 10)}.csv`;
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = filename;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);

    toast.success("Doctor-Only Feedback CSV Exported", { description: filename });
  };

  // ==================== LOCKED VIEW FOR NON-DOCTOR ADMIN STAFF ====================
  if (!canViewReviews) {
    return (
      <section
        aria-label="Restricted Doctor-Only Patient Feedback Vault"
        className="clinical-hairline-card p-6 sm:p-8"
      >
        <div className="mx-auto max-w-xl space-y-6">
          <div className="space-y-2 text-center">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-[12px] border border-primary/35 bg-accent/60 text-primary">
              <Lock className="h-6 w-6" aria-hidden="true" />
            </div>
            <h2 className="font-display text-xl font-bold text-foreground">
              {isTa ? "மருத்துவர்-மட்டும் ரகசிய கருத்துப் பெட்டகம்" : "Doctor-Only Patient Feedback Vault"}
            </h2>
            <p className="text-xs leading-relaxed text-muted-foreground sm:text-sm">
              Post-consultation patient reviews are strictly confidential and accessible{" "}
              <strong className="text-foreground">only to Dr. Sriindhuja C (Reg. No: 9496)</strong>.
              Non-doctor administrative accounts cannot read review ratings, patient comments, or
              clinical reflections.
            </p>
          </div>

          <div className="rounded-[10px] border border-border bg-surface/65 p-4 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-semibold text-foreground">Sealed Patient Reviews</span>
              <span className="tabular-clinical font-mono font-bold text-primary">
                {feedbackAppointments.length} encrypted submission
                {feedbackAppointments.length === 1 ? "" : "s"}
              </span>
            </div>
            <p className="mt-1.5 text-muted-foreground">
              To inspect confidential feedback inside the Admin Dashboard, sign in with Dr.
              Sriindhuja C&apos;s doctor account or verify her clinician password below.
            </p>
          </div>

          <form onSubmit={handleDoctorUnlock} className="space-y-3.5">
            <div className="space-y-1.5">
              <label
                htmlFor="doctor-vault-password"
                className="block text-xs font-semibold text-foreground"
              >
                Dr. Sriindhuja C — Clinician Verification Password
              </label>
              <div className="relative">
                <input
                  id="doctor-vault-password"
                  type={showPassword ? "text" : "password"}
                  autoComplete="current-password"
                  value={passwordInput}
                  onChange={(e) => {
                    setPasswordInput(e.target.value);
                    if (unlockError) setUnlockError(null);
                  }}
                  placeholder="Enter Dr. Sriindhuja C's account password"
                  className="h-10 w-full rounded-[8px] border border-input bg-background pr-10 pl-3 text-sm text-foreground focus:border-primary focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={showPassword ? "Hide password" : "Show password"}
                  className="absolute top-1/2 right-2.5 -translate-y-1/2 text-muted-foreground hover:text-foreground cursor-pointer"
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
              {unlockError && (
                <p role="alert" className="text-xs font-medium text-crimson">
                  {unlockError}
                </p>
              )}
            </div>

            <Button type="submit" disabled={unlocking} className="btn-mayfly w-full">
              <KeyRound className="h-4 w-4" />
              <span>
                {unlocking
                  ? "Verifying Doctor Credentials…"
                  : "Verify Doctor Identity & Unlock Vault"}
              </span>
            </Button>
          </form>

          <p className="text-center text-[11px] text-muted-foreground">
            Every unlock event is recorded in the Clinic-Wide Immutable Audit Trail under Dr.
            Sriindhuja C&apos;s clinician credentials.
          </p>
        </div>
      </section>
    );
  }

  // ==================== UNLOCKED DOCTOR-ONLY FEEDBACK VAULT ====================
  return (
    <div className="space-y-6">
      {/* Active Doctor Access Bar */}
      <div className="clinical-hairline-card flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-2.5 text-xs">
          <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-success" aria-hidden="true" />
          <div>
            <p className="font-semibold text-foreground">
              Doctor-Only Confidentiality Active · Dr. Sriindhuja C (Reg. No: 9496)
            </p>
            <p className="text-muted-foreground">
              These post-consultation reviews are sealed from patients, the public website, and
              non-doctor admin staff.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={handleExportDoctorFeedbackCsv}
            disabled={feedbackAppointments.length === 0}
            className="whitespace-nowrap shrink-0"
          >
            <Download className="h-3.5 w-3.5 text-primary" />
            <span>Export Private CSV</span>
          </Button>
          {!isDoctorAccount && (
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => {
                setDoctorVerifiedSession(false);
                toast.info("Doctor-Only Feedback Vault locked.");
              }}
              className="whitespace-nowrap shrink-0 text-crimson hover:text-crimson"
            >
              <Lock className="h-3.5 w-3.5" />
              <span>Lock Vault</span>
            </Button>
          )}
        </div>
      </div>

      {/* 4-Column Doctor Feedback KPI Strip */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="clinical-hairline-card p-5">
          <p className="text-xs font-medium text-muted-foreground">Total Private Reviews</p>
          <p className="tabular-clinical mt-1.5 font-display text-2xl font-bold text-foreground">
            {metrics.total}
          </p>
          <p className="mt-1 text-xs text-muted-foreground">Doctor-only visibility</p>
        </div>
        <div className="clinical-hairline-card p-5">
          <p className="text-xs font-medium text-muted-foreground">Avg. Consultation Care</p>
          <p className="tabular-clinical mt-1.5 font-display text-2xl font-bold text-primary">
            {metrics.total > 0 ? `${metrics.avgConsult} / 5` : "—"}
          </p>
          <p className="mt-1 text-xs text-muted-foreground">Clinical listening &amp; guidance</p>
        </div>
        <div className="clinical-hairline-card p-5">
          <p className="text-xs font-medium text-muted-foreground">Avg. Platform Experience</p>
          <p className="tabular-clinical mt-1.5 font-display text-2xl font-bold text-foreground">
            {metrics.total > 0 ? `${metrics.avgPlatform} / 5` : "—"}
          </p>
          <p className="mt-1 text-xs text-muted-foreground">Booking, queue &amp; call flow</p>
        </div>
        <div className="clinical-hairline-card p-5">
          <p className="text-xs font-medium text-muted-foreground">Awaiting Doctor Review</p>
          <p className="tabular-clinical mt-1.5 font-display text-2xl font-bold text-amber-700 dark:text-amber-400">
            {metrics.unreviewed}
          </p>
          <p className="mt-1 text-xs text-muted-foreground">Unacknowledged submissions</p>
        </div>
      </div>

      {/* Main Confidential Feedback Feed */}
      <section className="clinical-hairline-card p-5 sm:p-6 space-y-5">
        <div className="flex flex-col gap-3 border-b border-border pb-4 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <h2 className="flex items-center gap-2 font-display text-lg font-bold text-foreground">
              <Unlock className="h-4 w-4 text-primary" aria-hidden="true" />
              <span>
                {isTa ? "நோயாளி ஆலோசனை மதிப்பாய்வுகள்" : "Confidential Patient Consultation Reviews"} (
                {filteredReviews.length})
              </span>
            </h2>
            <p className="text-xs text-muted-foreground">
              Read private post-consultation feedback, record internal reflections, and mark reviews
              acknowledged.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search
                className="pointer-events-none absolute top-2.5 left-2.5 h-3.5 w-3.5 text-muted-foreground"
                aria-hidden="true"
              />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search patient, token, comment..."
                className="h-8 w-52 rounded-[8px] border border-input bg-background pr-2.5 pl-8 text-xs"
              />
            </div>

            <div className="inline-flex items-center gap-1 rounded-[8px] border border-border bg-secondary/60 p-1">
              {(
                [
                  ["all", "All Stars"],
                  ["5", "5★"],
                  ["4", "4★"],
                  ["3_or_less", "≤3★"],
                ] as const
              ).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setStarFilter(key)}
                  className={cn(
                    "rounded-[6px] px-2 py-1 text-xs font-medium whitespace-nowrap cursor-pointer",
                    starFilter === key
                      ? "bg-card text-foreground shadow-xs"
                      : "text-muted-foreground hover:text-foreground",
                  )}
                >
                  {label}
                </button>
              ))}
            </div>

            <div className="inline-flex items-center gap-1 rounded-[8px] border border-border bg-secondary/60 p-1">
              {(
                [
                  ["all", "All"],
                  ["unreviewed", "Unread"],
                  ["reviewed", "Reviewed"],
                ] as const
              ).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setStatusFilter(key)}
                  className={cn(
                    "rounded-[6px] px-2 py-1 text-xs font-medium whitespace-nowrap cursor-pointer",
                    statusFilter === key
                      ? "bg-card text-foreground shadow-xs"
                      : "text-muted-foreground hover:text-foreground",
                  )}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {filteredReviews.length === 0 ? (
          <div className="py-12 text-center text-xs text-muted-foreground">
            <MessageSquareHeart
              className="mx-auto mb-2.5 h-6 w-6 text-primary/70"
              aria-hidden="true"
            />
            <p className="font-medium text-foreground">
              No private patient reviews match this filter.
            </p>
            <p className="mt-1">
              Reviews submitted through the Patient Feedback Portal appear here exclusively for Dr.
              Sriindhuja C.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-border">
            {filteredReviews.map((appt) => {
              const fb = appt.feedback;
              const draftNote = reflectionDrafts[appt.id] ?? fb.doctorPrivateReflection ?? "";
              return (
                <article key={appt.id} className="space-y-3 py-5 first:pt-0 last:pb-0">
                  <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
                    <div className="space-y-1 text-xs">
                      <div className="tabular-clinical flex flex-wrap items-center gap-2 text-muted-foreground">
                        <span className="font-semibold text-foreground">{appt.patientName}</span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono font-bold text-primary">{appt.token}</span>
                        <span aria-hidden="true">·</span>
                        <span>
                          {appt.date} ({formatSlotRange(appt.slotTime)})
                        </span>
                        <span aria-hidden="true">·</span>
                        <span
                          className={cn(
                            "font-semibold",
                            fb.doctorReviewedAt
                              ? "text-emerald-700 dark:text-emerald-400"
                              : "text-amber-700 dark:text-amber-400",
                          )}
                        >
                          {fb.doctorReviewedAt ? "Reviewed by Doctor" : "New Review"}
                        </span>
                      </div>

                      <p className="text-xs text-muted-foreground">
                        Consultation: <strong className="text-foreground">{appt.reason}</strong>
                      </p>
                    </div>

                    <div className="tabular-clinical flex flex-wrap items-center gap-3 text-xs shrink-0">
                      <span className="inline-flex items-center gap-1 font-mono font-bold text-foreground">
                        <Star
                          className="h-3.5 w-3.5 fill-primary text-primary"
                          aria-hidden="true"
                        />
                        <span>Care {fb.consultationRating}/5</span>
                      </span>
                      <span className="text-muted-foreground">·</span>
                      <span className="font-mono font-semibold text-muted-foreground">
                        Platform {fb.platformRating}/5
                      </span>
                    </div>
                  </div>

                  {fb.highlights && fb.highlights.length > 0 && (
                    <p className="text-xs text-primary">Highlights: {fb.highlights.join(" · ")}</p>
                  )}

                  <p className="rounded-[8px] border border-border bg-surface/55 p-3.5 text-xs leading-relaxed text-foreground">
                    &ldquo;{fb.comment}&rdquo;
                  </p>

                  {/* Doctor Private Reflection & Acknowledge Bar */}
                  <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                    <input
                      type="text"
                      value={draftNote}
                      onChange={(e) =>
                        setReflectionDrafts((prev) => ({ ...prev, [appt.id]: e.target.value }))
                      }
                      placeholder="Optional doctor-only reflection or follow-up reminder..."
                      className="h-8 flex-1 rounded-[8px] border border-input bg-background px-3 text-xs text-foreground"
                    />
                    <Button
                      type="button"
                      size="sm"
                      onClick={() => {
                        clinicActions.markFeedbackReviewedByDoctor(appt.id, draftNote);
                        toast.success(`Review marked acknowledged (${appt.token})`);
                      }}
                      className="btn-mayfly h-8 px-3 text-xs whitespace-nowrap shrink-0"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      <span>{fb.doctorReviewedAt ? "Update Note" : "Mark Reviewed"}</span>
                    </Button>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
