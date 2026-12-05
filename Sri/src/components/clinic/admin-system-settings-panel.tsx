import { useCallback, useEffect, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Database,
  Download,
  Eye,
  EyeOff,
  KeyRound,
  RefreshCw,
  Server,
  ShieldCheck,
} from "lucide-react";
import { toast } from "sonner";
import type { Locale } from "@/lib/i18n";
import {
  getIstTodayString,
  useClinicStore,
  validateComplexPassword,
  type UserAccount,
} from "@/lib/clinic-store";
import {
  fetchAdminSystemStatus,
  serverChangePassword,
  type AdminSystemStatusResponse,
} from "@/services/clinic-sync-service";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

interface AdminSystemSettingsPanelProps {
  activeUser: UserAccount;
  locale: Locale;
}

function escapeCsvCell(value: string | number | undefined | null): string {
  const str = String(value ?? "");
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function triggerCsvDownload(
  filename: string,
  headers: string[],
  rows: (string | number | undefined | null)[][],
) {
  const csv = [
    headers.map(escapeCsvCell).join(","),
    ...rows.map((r) => r.map(escapeCsvCell).join(",")),
  ].join("\n");
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function formatUptime(uptimeSec: number): string {
  const hours = Math.floor(uptimeSec / 3600);
  const mins = Math.floor((uptimeSec % 3600) / 60);
  const secs = uptimeSec % 60;
  if (hours > 0) return `${hours}h ${mins}m`;
  if (mins > 0) return `${mins}m ${secs}s`;
  return `${secs}s`;
}

export function AdminSystemSettingsPanel({ activeUser, locale }: AdminSystemSettingsPanelProps) {
  const store = useClinicStore();
  const isTa = locale === "ta";
  const todayIst = getIstTodayString(0);

  const [status, setStatus] = useState<AdminSystemStatusResponse | null>(null);
  const [loadingStatus, setLoadingStatus] = useState(true);
  const [statusError, setStatusError] = useState<string | null>(null);

  // Admin Password Rotation State
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showCurrent, setShowCurrent] = useState(false);
  const [showNew, setShowNew] = useState(false);
  const [savingPassword, setSavingPassword] = useState(false);
  const [passwordFeedback, setPasswordFeedback] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  const pwCheck = validateComplexPassword(newPassword);

  const loadSystemStatus = useCallback(async () => {
    setLoadingStatus(true);
    setStatusError(null);
    const data = await fetchAdminSystemStatus();
    if (data) {
      setStatus(data);
    } else {
      setStatusError(
        "Unable to load live server readiness diagnostics. Sign in again if your session expired.",
      );
    }
    setLoadingStatus(false);
  }, []);

  useEffect(() => {
    void loadSystemStatus();
  }, [loadSystemStatus]);

  const handlePasswordChange = async (e: React.FormEvent) => {
    e.preventDefault();
    setPasswordFeedback(null);

    if (!currentPassword) {
      setPasswordFeedback({ type: "error", text: "Enter your current password." });
      return;
    }
    if (!pwCheck.valid) {
      setPasswordFeedback({
        type: "error",
        text: "New password must meet all 5 complexity rules.",
      });
      return;
    }
    if (newPassword !== confirmPassword) {
      setPasswordFeedback({
        type: "error",
        text: "New password and confirmation do not match.",
      });
      return;
    }
    if (newPassword === currentPassword) {
      setPasswordFeedback({
        type: "error",
        text: "Choose a new password different from your current password.",
      });
      return;
    }

    setSavingPassword(true);
    try {
      const res = await serverChangePassword(currentPassword, newPassword);
      if (!res.ok) {
        setPasswordFeedback({
          type: "error",
          text: res.error ?? "Could not update password on server.",
        });
        return;
      }
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      setPasswordFeedback({
        type: "success",
        text: "Password updated and stored with scrypt hashing. Use your new password on next sign-in.",
      });
      toast.success("Account password rotated", {
        description: "Updated securely in server authentication records.",
      });
    } finally {
      setSavingPassword(false);
    }
  };

  const handleExportPharmacyCsv = () => {
    const filename = `SriHomoeoCare_Pharmacy_Orders_${todayIst}.csv`;
    triggerCsvDownload(
      filename,
      [
        "Order ID",
        "Token",
        "Patient Name",
        "Stage",
        "Courier",
        "Tracking Number",
        "Total (INR)",
        "Created At",
      ],
      store.deliveries.map((d) => [
        d.id,
        d.token,
        d.patientName,
        d.stage,
        d.courierPartner ?? "",
        d.trackingNumber ?? "",
        d.totalAmount,
        d.createdAt,
      ]),
    );
    toast.success("Pharmacy Dispatch CSV Exported", {
      description: `${filename} (${store.deliveries.length} orders)`,
    });
  };

  const handleExportAuditCsv = () => {
    const filename = `SriHomoeoCare_Audit_Log_${todayIst}.csv`;
    triggerCsvDownload(
      filename,
      ["Event ID", "Timestamp", "Actor Role", "Actor Name", "Action", "Details"],
      store.auditLogs.map((l) => [
        l.id,
        l.timestamp,
        l.actorRole,
        l.actorName,
        l.action,
        l.details,
      ]),
    );
    toast.success("Governance Audit Trail Exported", {
      description: `${filename} (${store.auditLogs.length} events)`,
    });
  };

  const handleExportAppointmentsCsv = () => {
    const filename = `SriHomoeoCare_Appointments_Ledger_${todayIst}.csv`;
    triggerCsvDownload(
      filename,
      [
        "Token",
        "Date",
        "Slot",
        "Patient Name",
        "Age",
        "Gender",
        "Mobile",
        "Status",
        "Fee (INR)",
        "Fee Status",
        "Fee Method",
      ],
      store.appointments.map((a) => [
        a.token,
        a.date,
        a.slotTime,
        a.patientName,
        a.patientAge,
        a.patientGender,
        a.patientMobile,
        a.status,
        a.consultationFeeAmount,
        a.consultationFeeStatus,
        a.consultationFeeMethod ?? "",
      ]),
    );
    toast.success("Appointments & Fee Ledger Exported", {
      description: `${filename} (${store.appointments.length} visits · private clinical notes excluded)`,
    });
  };

  return (
    <div className="space-y-6">
      {/* 1. Admin Identity & Credential Rotation */}
      <div className="grid gap-6 xl:grid-cols-12 items-start">
        <section className="clinical-hairline-card p-5 sm:p-6 space-y-4 xl:col-span-5">
          <div className="flex items-start justify-between gap-3 border-b border-border pb-3">
            <div>
              <h2 className="font-display text-base font-bold text-foreground">
                {isTa ? "நிர்வாக கணக்கு விவரங்கள்" : "Admin Account Identity"}
              </h2>
              <p className="text-xs text-muted-foreground">
                Server-verified role credentials &amp; active session metadata.
              </p>
            </div>
            <ShieldCheck className="h-5 w-5 shrink-0 text-primary" />
          </div>

          <dl className="divide-y divide-border text-xs">
            <div className="flex items-center justify-between py-2.5 first:pt-0">
              <dt className="text-muted-foreground">Admin Username</dt>
              <dd className="tabular-clinical font-mono font-semibold text-foreground">
                {activeUser.username ?? status?.runtime.adminUsernameConfigured ?? "7845250204"}
              </dd>
            </div>
            <div className="flex items-center justify-between py-2.5">
              <dt className="text-muted-foreground">Display Name</dt>
              <dd className="font-medium text-foreground">{activeUser.fullName}</dd>
            </div>
            <div className="flex items-center justify-between py-2.5">
              <dt className="text-muted-foreground">Role Access</dt>
              <dd className="font-mono uppercase text-[11px] font-semibold text-primary">
                {activeUser.role}
              </dd>
            </div>
            <div className="flex items-center justify-between py-2.5">
              <dt className="text-muted-foreground">Operations Email</dt>
              <dd className="font-mono text-foreground">{activeUser.email}</dd>
            </div>
            <div className="flex items-center justify-between py-2.5">
              <dt className="text-muted-foreground">Password Storage</dt>
              <dd className="text-success font-medium">Server scrypt + HMAC session</dd>
            </div>
            <div className="flex items-center justify-between py-2.5 last:pb-0">
              <dt className="text-muted-foreground">Persistence Engine</dt>
              <dd className="tabular-clinical font-mono text-foreground">
                {status
                  ? status.runtime.persistence === "postgresql"
                    ? `PostgreSQL (${status.runtime.dbLatencyMs} ms)`
                    : "Server Memory Fallback"
                  : "Checking…"}
              </dd>
            </div>
          </dl>
        </section>

        {/* Change Admin Password Form */}
        <section className="clinical-hairline-card p-5 sm:p-6 space-y-4 xl:col-span-7">
          <div className="flex items-start justify-between gap-3 border-b border-border pb-3">
            <div>
              <h2 className="font-display text-base font-bold text-foreground">
                {isTa ? "கடவுச்சொல் மாற்றம்" : "Rotate Account Password"}
              </h2>
              <p className="text-xs text-muted-foreground">
                Updates your salted scrypt password hash directly on the server. Set{" "}
                <code className="font-mono text-[11px] text-foreground">ADMIN_LOGIN_PASSWORD</code>{" "}
                in environment secrets to lock credentials across deployments.
              </p>
            </div>
            <KeyRound className="h-5 w-5 shrink-0 text-primary" />
          </div>

          <form onSubmit={handlePasswordChange} className="space-y-3.5">
            <div>
              <label htmlFor="adm-cur-pw" className="block text-xs font-semibold text-foreground">
                Current Password
              </label>
              <div className="relative mt-1">
                <input
                  id="adm-cur-pw"
                  type={showCurrent ? "text" : "password"}
                  autoComplete="current-password"
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  placeholder="Enter current password"
                  className="h-10 w-full rounded-[8px] border border-input bg-background px-3 pr-9 text-sm text-foreground focus:border-primary focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowCurrent((v) => !v)}
                  aria-label="Toggle current password visibility"
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                >
                  {showCurrent ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label htmlFor="adm-new-pw" className="block text-xs font-semibold text-foreground">
                  New Complex Password
                </label>
                <div className="relative mt-1">
                  <input
                    id="adm-new-pw"
                    type={showNew ? "text" : "password"}
                    autoComplete="new-password"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="Min 8 chars, Aa1@"
                    className="h-10 w-full rounded-[8px] border border-input bg-background px-3 pr-9 text-sm text-foreground focus:border-primary focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setShowNew((v) => !v)}
                    aria-label="Toggle new password visibility"
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                  >
                    {showNew ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>
              <div>
                <label htmlFor="adm-cnf-pw" className="block text-xs font-semibold text-foreground">
                  Confirm New Password
                </label>
                <input
                  id="adm-cnf-pw"
                  type={showNew ? "text" : "password"}
                  autoComplete="new-password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Re-enter new password"
                  className="mt-1 h-10 w-full rounded-[8px] border border-input bg-background px-3 text-sm text-foreground focus:border-primary focus:outline-none"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-1.5 rounded-[8px] border border-border bg-surface p-3 text-[11px] sm:grid-cols-3">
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

            {passwordFeedback && (
              <p
                role="alert"
                className={cn(
                  "rounded-[8px] border px-3 py-2 text-xs font-medium",
                  passwordFeedback.type === "success"
                    ? "border-success/35 bg-success-bg text-success"
                    : "border-crimson/35 bg-crimson/10 text-crimson",
                )}
              >
                {passwordFeedback.text}
              </p>
            )}

            <div className="flex justify-end">
              <Button
                type="submit"
                size="sm"
                disabled={savingPassword}
                className="btn-mayfly whitespace-nowrap"
              >
                {savingPassword ? "Updating Password…" : "Update Server Password"}
              </Button>
            </div>
          </form>
        </section>
      </div>

      {/* 2. Production Deployment & Infrastructure Readiness */}
      <section className="clinical-hairline-card p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-border pb-3">
          <div>
            <div className="flex items-center gap-2">
              <Server className="h-4 w-4 text-primary" />
              <h2 className="font-display text-base font-bold text-foreground">
                Production Deployment Readiness
              </h2>
            </div>
            <p className="mt-0.5 text-xs text-muted-foreground">
              Live server-side verification of database connectivity, signing secrets, and optional
              clinic integrations.
            </p>
          </div>
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => void loadSystemStatus()}
            disabled={loadingStatus}
            className="whitespace-nowrap shrink-0"
          >
            <RefreshCw
              className={cn("h-3.5 w-3.5 text-primary", loadingStatus && "animate-spin")}
            />
            <span>{loadingStatus ? "Checking…" : "Re-run Checks"}</span>
          </Button>
        </div>

        {statusError && (
          <div className="flex items-center gap-2 rounded-[8px] border border-crimson/35 bg-crimson/10 p-3 text-xs text-crimson">
            <AlertTriangle className="h-4 w-4 shrink-0" />
            <span>{statusError}</span>
          </div>
        )}

        {status && (
          <>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <div className="rounded-[8px] border border-border bg-surface p-3.5">
                <p className="text-[11px] text-muted-foreground">Runtime Mode</p>
                <p className="tabular-clinical mt-1 font-mono text-sm font-bold text-foreground uppercase">
                  {status.runtime.nodeEnv}
                </p>
                <p className="tabular-clinical mt-0.5 text-[11px] text-muted-foreground">
                  Uptime: {formatUptime(status.runtime.uptimeSec)}
                </p>
              </div>
              <div className="rounded-[8px] border border-border bg-surface p-3.5">
                <p className="text-[11px] text-muted-foreground">Database Engine</p>
                <p className="tabular-clinical mt-1 font-mono text-sm font-bold text-foreground">
                  {status.runtime.persistence === "postgresql" ? "PostgreSQL" : "Memory Fallback"}
                </p>
                <p className="tabular-clinical mt-0.5 text-[11px] text-muted-foreground">
                  Probe: {status.runtime.dbLatencyMs} ms
                </p>
              </div>
              <div className="rounded-[8px] border border-border bg-surface p-3.5">
                <p className="text-[11px] text-muted-foreground">Checks Configured</p>
                <p className="tabular-clinical mt-1 font-mono text-sm font-bold text-foreground">
                  {status.summary.configuredCount} / {status.summary.totalChecks}
                </p>
                <p className="mt-0.5 text-[11px] text-muted-foreground">
                  Core &amp; optional gateways
                </p>
              </div>
              <div className="rounded-[8px] border border-border bg-surface p-3.5">
                <p className="text-[11px] text-muted-foreground">Production Core Status</p>
                <p
                  className={cn(
                    "mt-1 font-mono text-sm font-bold",
                    status.summary.requiredReady ? "text-success" : "text-primary",
                  )}
                >
                  {status.summary.requiredReady ? "All Core Secrets Set" : "Env Vars Pending"}
                </p>
                <p className="mt-0.5 text-[11px] text-muted-foreground">
                  Health probe: <code className="font-mono">/api/health</code>
                </p>
              </div>
            </div>

            <div className="divide-y divide-border rounded-[8px] border border-border">
              {status.checks.map((item) => (
                <div
                  key={item.id}
                  className="flex flex-col gap-2 px-4 py-3 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="min-w-0 space-y-0.5">
                    <div className="flex flex-wrap items-center gap-2">
                      {item.configured ? (
                        <CheckCircle2 className="h-4 w-4 shrink-0 text-success" />
                      ) : (
                        <AlertTriangle
                          className={cn(
                            "h-4 w-4 shrink-0",
                            item.requiredForProd ? "text-primary" : "text-muted-foreground",
                          )}
                        />
                      )}
                      <span className="text-xs font-semibold text-foreground">{item.label}</span>
                      <span className="font-mono text-[10px] uppercase tracking-wide text-muted-foreground">
                        {item.requiredForProd ? "Required for Prod" : "Optional"}
                      </span>
                    </div>
                    <p className="pl-6 text-xs text-muted-foreground">{item.detail}</p>
                  </div>
                  <div className="pl-6 sm:pl-0 sm:text-right shrink-0">
                    <p
                      className={cn(
                        "font-mono text-[11px] font-semibold",
                        item.configured ? "text-success" : "text-muted-foreground",
                      )}
                    >
                      {item.configured ? "ACTIVE" : "STANDBY"}
                    </p>
                    <p className="font-mono text-[10px] text-muted-foreground">
                      {item.envVars.join(" · ")}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </>
        )}
      </section>

      {/* 3. Operational Data Exports & Backup */}
      <section className="clinical-hairline-card p-5 sm:p-6 space-y-4">
        <div className="flex items-center gap-2 border-b border-border pb-3">
          <Database className="h-4 w-4 text-primary" />
          <div>
            <h2 className="font-display text-base font-bold text-foreground">
              Operational CSV Exports &amp; Compliance Snapshots
            </h2>
            <p className="text-xs text-muted-foreground">
              Download sanitized clinic ledgers for accounting and compliance. Private physician
              notes are always excluded.
            </p>
          </div>
        </div>

        <div className="grid gap-3 md:grid-cols-3">
          <div className="flex flex-col justify-between gap-3 rounded-[8px] border border-border bg-surface p-4">
            <div>
              <p className="text-xs font-semibold text-foreground">Appointments &amp; Fee Ledger</p>
              <p className="tabular-clinical mt-1 text-[11px] text-muted-foreground">
                {store.appointments.length} consultation records with token, slot, status, and fee
                reconciliation.
              </p>
            </div>
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={handleExportAppointmentsCsv}
              className="w-full justify-center whitespace-nowrap"
            >
              <Download className="h-3.5 w-3.5 text-primary" />
              <span>Export Appointments CSV</span>
            </Button>
          </div>

          <div className="flex flex-col justify-between gap-3 rounded-[8px] border border-border bg-surface p-4">
            <div>
              <p className="text-xs font-semibold text-foreground">Pharmacy &amp; Courier Orders</p>
              <p className="tabular-clinical mt-1 text-[11px] text-muted-foreground">
                {store.deliveries.length} remedy dispatch orders with courier tracking and order
                totals.
              </p>
            </div>
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={handleExportPharmacyCsv}
              className="w-full justify-center whitespace-nowrap"
            >
              <Download className="h-3.5 w-3.5 text-primary" />
              <span>Export Pharmacy CSV</span>
            </Button>
          </div>

          <div className="flex flex-col justify-between gap-3 rounded-[8px] border border-border bg-surface p-4">
            <div>
              <p className="text-xs font-semibold text-foreground">Immutable Audit Trail</p>
              <p className="tabular-clinical mt-1 text-[11px] text-muted-foreground">
                {store.auditLogs.length} timestamped security, identity, and operational audit
                entries.
              </p>
            </div>
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={handleExportAuditCsv}
              className="w-full justify-center whitespace-nowrap"
            >
              <Download className="h-3.5 w-3.5 text-primary" />
              <span>Export Audit Log CSV</span>
            </Button>
          </div>
        </div>
      </section>
    </div>
  );
}
