import { useMemo, useState } from "react";
import {
  CheckCircle2,
  Download,
  KeyRound,
  Laptop,
  Lock,
  MessageSquare,
  Receipt,
  Search,
  Send,
  ShieldCheck,
  UserCheck,
  XCircle,
} from "lucide-react";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { toast } from "sonner";
import type { Locale } from "@/lib/i18n";
import {
  clinicActions,
  CLINIC_UPI_ID,
  formatSlotRange,
  useClinicStore,
  type AppointmentEntity,
  type ConsultationFeeMethod,
  type ConsultationFeeStatus,
  type SupportTicketStatus,
  type UserAccount,
} from "@/lib/clinic-store";
import { downloadInvoiceReceiptPdf } from "@/lib/prescription-pdf";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

function escapeCsvCell(value: string | number | undefined | null): string {
  const str = String(value ?? "");
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

/* -------------------------------------------------------------------------- */
/* 1. ADMIN BILLING RECONCILIATION, PHARMACY LEDGER & FEEDBACK MODERATION     */
/* -------------------------------------------------------------------------- */

export function AdminBillingFeedbackPanel({
  locale,
  onOpenFeedbackVault,
}: {
  locale: Locale;
  onOpenFeedbackVault?: () => void;
}) {
  const store = useClinicStore();
  const isTa = locale === "ta";

  const [feeFilter, setFeeFilter] = useState<"all" | "Paid" | "Pending">("all");
  const [methodDrafts, setMethodDrafts] = useState<Record<string, ConsultationFeeMethod>>({});

  const activeAppointments = useMemo(
    () =>
      store.appointments
        .filter((a) => a.status !== "Cancelled")
        .sort((a, b) => `${b.date}T${b.slotTime}`.localeCompare(`${a.date}T${a.slotTime}`)),
    [store.appointments],
  );

  const filteredAppointments = useMemo(() => {
    if (feeFilter === "all") return activeAppointments;
    if (feeFilter === "Paid") {
      return activeAppointments.filter((a) => a.consultationFeeStatus === "Paid");
    }
    return activeAppointments.filter((a) => a.consultationFeeStatus !== "Paid");
  }, [activeAppointments, feeFilter]);

  const totals = useMemo(() => {
    let consultPaid = 0;
    let consultPending = 0;
    for (const a of activeAppointments) {
      if (a.consultationFeeStatus === "Paid") consultPaid += a.consultationFeeAmount;
      else consultPending += a.consultationFeeAmount;
    }
    const pharmacyRevenue = store.deliveries.reduce((sum, d) => sum + d.totalAmount, 0);
    return { consultPaid, consultPending, pharmacyRevenue };
  }, [activeAppointments, store.deliveries]);

  const sealedFeedbackCount = useMemo(
    () => store.appointments.filter((a) => Boolean(a.feedback)).length,
    [store.appointments],
  );

  const revenueChartData = useMemo(() => {
    const byDate = new Map<string, { date: string; collected: number; pending: number }>();
    for (const appt of activeAppointments) {
      const existing = byDate.get(appt.date) ?? {
        date: appt.date.slice(5),
        collected: 0,
        pending: 0,
      };
      if (appt.consultationFeeStatus === "Paid") {
        existing.collected += appt.consultationFeeAmount;
      } else {
        existing.pending += appt.consultationFeeAmount;
      }
      byDate.set(appt.date, existing);
    }
    return Array.from(byDate.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .slice(-7)
      .map(([, v]) => v);
  }, [activeAppointments]);

  const handleRecordPayment = (appt: AppointmentEntity, status: ConsultationFeeStatus) => {
    const method = methodDrafts[appt.id] ?? appt.consultationFeeMethod ?? "UPI";
    clinicActions.recordConsultationPayment(
      appt.id,
      status,
      appt.consultationFeeAmount,
      method,
      "admin",
    );
    toast.success(`Fee updated: ${status}`, {
      description: `${appt.token} (${appt.patientName}) · ₹${appt.consultationFeeAmount} via ${method}.`,
    });
  };

  const handleDownloadReceipt = (appt: AppointmentEntity) => {
    const invNo = `INV-${appt.date.replace(/-/g, "")}-${appt.token}`;
    downloadInvoiceReceiptPdf({
      invoiceNumber: invNo,
      invoiceDate: appt.date,
      paidAt: appt.consultationFeeRecordedAt ?? appt.createdAt,
      patientName: appt.patientName,
      patientContact: appt.patientMobile,
      token: appt.token,
      category: "Consultation",
      description: `Online Classical Homoeopathic Consultation — ${appt.reason}`,
      assignedDoctor: "Dr. Sriindhuja C (BHMS, MSc Psychology · Reg. 9496)",
      paymentMethod: appt.consultationFeeMethod ?? "UPI",
      paymentReference: invNo,
      lineItems: [
        {
          label: `Online Consultation (${appt.date}, ${formatSlotRange(appt.slotTime)})`,
          amount: appt.consultationFeeAmount,
        },
      ],
      totalAmount: appt.consultationFeeAmount,
    });
    toast.success("Receipt PDF downloaded", { description: `${invNo}.pdf` });
  };

  const handleExportBillingCsv = () => {
    const headers = [
      "Category",
      "Reference / Token",
      "Date",
      "Patient Name",
      "Amount (INR)",
      "Status",
      "Payment Method",
    ];
    const consultRows = activeAppointments.map((a) => [
      "Consultation",
      a.token,
      a.date,
      a.patientName,
      a.consultationFeeAmount,
      a.consultationFeeStatus,
      a.consultationFeeMethod ?? "Pending",
    ]);
    const pharmacyRows = store.deliveries.map((d) => [
      "Pharmacy Courier",
      d.paymentRef ?? d.token,
      d.createdAt.slice(0, 10),
      d.patientName,
      d.totalAmount,
      d.stage,
      d.paymentMethod ?? "Online",
    ]);

    const csv = [
      headers.map(escapeCsvCell).join(","),
      ...[...consultRows, ...pharmacyRows].map((r) => r.map(escapeCsvCell).join(",")),
    ].join("\n");

    const filename = `SriHomoeoCare_Billing_Ledger_${new Date().toISOString().slice(0, 10)}.csv`;
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = filename;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);

    toast.success("Billing Ledger CSV Exported", { description: filename });
  };

  return (
    <div className="space-y-6">
      {/* Revenue Summary Strip */}
      <div className="grid gap-4 sm:grid-cols-3">
        <div className="clinical-hairline-card p-5">
          <p className="text-xs font-medium text-muted-foreground">Consultation Fees Collected</p>
          <p className="tabular-clinical mt-1.5 font-display text-2xl font-bold text-foreground">
            ₹{totals.consultPaid.toLocaleString("en-IN")}
          </p>
          <p className="mt-1 font-mono text-[11px] text-primary">UPI: {CLINIC_UPI_ID}</p>
        </div>
        <div className="clinical-hairline-card p-5">
          <p className="text-xs font-medium text-muted-foreground">Pending Consultation Fees</p>
          <p className="tabular-clinical mt-1.5 font-display text-2xl font-bold text-amber-700 dark:text-amber-400">
            ₹{totals.consultPending.toLocaleString("en-IN")}
          </p>
          <p className="mt-1 text-xs text-muted-foreground">Awaiting post-call settlement</p>
        </div>
        <div className="clinical-hairline-card p-5">
          <p className="text-xs font-medium text-muted-foreground">
            Pharmacy &amp; Courier Collected
          </p>
          <p className="tabular-clinical mt-1.5 font-display text-2xl font-bold text-emerald-700 dark:text-emerald-400">
            ₹{totals.pharmacyRevenue.toLocaleString("en-IN")}
          </p>
          <p className="tabular-clinical mt-1 text-xs text-muted-foreground">
            Across {store.deliveries.length} remedy dispatch order(s)
          </p>
        </div>
      </div>

      {/* Consultation Fee Reconciliation Table */}
      <section className="clinical-hairline-card p-5 sm:p-6 space-y-4">
        <div className="flex flex-col gap-3 border-b border-border pb-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="font-display text-lg font-bold text-foreground">
              {isTa ? "ஆலோசனைக் கட்டணப் பதிவேடு" : "Consultation Fee Reconciliation"}
            </h2>
            <p className="text-xs text-muted-foreground">
              Mark post-consultation UPI, Bank Transfer, or Cash settlements and generate patient
              receipts.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex items-center gap-1 rounded-[8px] border border-border bg-secondary/60 p-1">
              {(
                [
                  ["all", "All"],
                  ["Pending", "Pending"],
                  ["Paid", "Paid"],
                ] as const
              ).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setFeeFilter(key)}
                  className={cn(
                    "rounded-[6px] px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer",
                    feeFilter === key
                      ? "bg-card text-foreground shadow-xs"
                      : "text-muted-foreground hover:text-foreground",
                  )}
                >
                  {label}
                </button>
              ))}
            </div>
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={handleExportBillingCsv}
              className="whitespace-nowrap shrink-0"
            >
              <Download className="h-3.5 w-3.5 text-primary" />
              <span>Export Ledger CSV</span>
            </Button>
          </div>
        </div>

        <div className="divide-y divide-border">
          {filteredAppointments.map((appt) => {
            const isPaid = appt.consultationFeeStatus === "Paid";
            const methodVal = methodDrafts[appt.id] ?? appt.consultationFeeMethod ?? "UPI";
            return (
              <div
                key={appt.id}
                className="flex flex-col gap-3 py-3.5 first:pt-0 last:pb-0 lg:flex-row lg:items-center lg:justify-between"
              >
                <div className="min-w-0 space-y-0.5">
                  <div className="tabular-clinical flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                    <span className="font-mono font-bold text-primary">{appt.token}</span>
                    <span aria-hidden="true">·</span>
                    <span>
                      {appt.date} ({formatSlotRange(appt.slotTime)})
                    </span>
                    <span aria-hidden="true">·</span>
                    <span
                      className={cn(
                        "font-semibold",
                        isPaid
                          ? "text-emerald-700 dark:text-emerald-400"
                          : "text-amber-700 dark:text-amber-400",
                      )}
                    >
                      {appt.consultationFeeStatus}
                    </span>
                    {appt.consultationFeeMethod && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span>{appt.consultationFeeMethod}</span>
                      </>
                    )}
                  </div>
                  <p className="text-sm font-semibold text-foreground">
                    {appt.patientName}{" "}
                    <span className="tabular-clinical font-mono text-xs text-muted-foreground">
                      · ₹{appt.consultationFeeAmount}
                    </span>
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  {!isPaid ? (
                    <>
                      <select
                        aria-label={`Payment method for ${appt.token}`}
                        value={methodVal}
                        onChange={(e) =>
                          setMethodDrafts((prev) => ({
                            ...prev,
                            [appt.id]: e.target.value as ConsultationFeeMethod,
                          }))
                        }
                        className="h-8 rounded-[6px] border border-input bg-background px-2 text-xs text-foreground"
                      >
                        <option value="UPI">UPI</option>
                        <option value="Bank Transfer">Bank Transfer</option>
                        <option value="Cash">Cash</option>
                      </select>
                      <Button
                        type="button"
                        size="sm"
                        onClick={() => handleRecordPayment(appt, "Paid")}
                        className="btn-mayfly h-8 px-3 text-xs whitespace-nowrap"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        <span>Mark Paid</span>
                      </Button>
                    </>
                  ) : (
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => handleDownloadReceipt(appt)}
                      className="h-8 px-2.5 text-xs whitespace-nowrap"
                    >
                      <Receipt className="h-3.5 w-3.5 text-primary" />
                      <span>Receipt PDF</span>
                    </Button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Daily Consultation Fee Collection Analytics Chart */}
      <section className="clinical-hairline-card p-5 sm:p-6 space-y-4">
        <div className="border-b border-border pb-3">
          <h2 className="font-display text-base font-bold text-foreground">
            {isTa
              ? "தினசரி ஆலோசனைக் கட்டண வருவாய் பகுப்பாய்வு"
              : "Daily Consultation Revenue Analytics (INR)"}
          </h2>
          <p className="mt-0.5 text-xs text-muted-foreground">
            Collected vs. pending consultation fees across recent evening clinic sessions.
          </p>
        </div>

        <div className="h-56 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={revenueChartData} margin={{ top: 8, right: 12, left: -12, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
              <XAxis
                dataKey="date"
                tick={{ fontSize: 11, fill: "var(--muted-foreground)" }}
                axisLine={false}
                tickLine={false}
              />
              <YAxis
                tick={{ fontSize: 11, fill: "var(--muted-foreground)" }}
                axisLine={false}
                tickLine={false}
              />
              <Tooltip
                contentStyle={{
                  backgroundColor: "var(--popover)",
                  border: "1px solid var(--border)",
                  borderRadius: "8px",
                  fontSize: "12px",
                  color: "var(--popover-foreground)",
                }}
              />
              <Bar dataKey="collected" name="Collected (₹)" fill="#B58A4A" radius={[4, 4, 0, 0]} />
              <Bar dataKey="pending" name="Pending (₹)" fill="#CBD5E1" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </section>

      {/* Doctor-Only Patient Feedback Confidentiality Pointer */}
      <section className="clinical-hairline-card p-5 sm:p-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[10px] border border-primary/25 bg-accent/50 text-primary">
              <Lock className="h-4 w-4" aria-hidden="true" />
            </div>
            <div className="space-y-1">
              <h2 className="font-display text-base font-bold text-foreground">
                {isTa
                  ? "நோயாளி கருத்துகள் · மருத்துவர் மட்டுமே பார்க்க முடியும்"
                  : "Patient Feedback Vault · Doctor-Only Access"}
              </h2>
              <p className="text-xs leading-relaxed text-muted-foreground">
                {isTa
                  ? `மொத்தம் ${sealedFeedbackCount} இரகசிய நோயாளி மதிப்புரைகள் பதிவு செய்யப்பட்டுள்ளன. இவை டாக்டர் ஸ்ரீஇந்துஜா சி அவர்களுக்கு மட்டுமே தனிப்பட்ட முறையில் தெரியும்.`
                  : `${sealedFeedbackCount} private patient review(s) are sealed in the Doctor-Only Feedback Vault. Review contents and ratings are hidden from general administrative billing views and are accessible exclusively to Dr. Sriindhuja C.`}
              </p>
            </div>
          </div>

          {onOpenFeedbackVault && (
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={onOpenFeedbackVault}
              className="whitespace-nowrap shrink-0"
            >
              <Lock className="h-3.5 w-3.5 text-primary" />
              <span>{isTa ? "கருத்து பெட்டகத்தை திற" : "Open Doctor Feedback Vault"}</span>
            </Button>
          )}
        </div>
      </section>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* 2. ADMIN SUPPORT, IDENTITY VERIFICATION, AUDIT LOG & SECURITY CONSOLE      */
/* -------------------------------------------------------------------------- */

const TICKET_STATUSES: SupportTicketStatus[] = [
  "Submitted",
  "In Progress",
  "Waiting for Patient",
  "Resolved",
  "Closed",
];

export function AdminGovernancePanel({
  adminUser,
  locale,
}: {
  adminUser: UserAccount;
  locale: Locale;
}) {
  const store = useClinicStore();
  const isTa = locale === "ta";

  const [ticketFilter, setTicketFilter] = useState<"open" | "all">("open");
  const [replyDrafts, setReplyDrafts] = useState<Record<string, string>>({});
  const [auditRoleFilter, setAuditRoleFilter] = useState<"all" | "admin" | "doctor" | "patient">(
    "all",
  );
  const [auditQuery, setAuditQuery] = useState("");

  const visibleTickets = useMemo(() => {
    return store.tickets.filter((t) =>
      ticketFilter === "open" ? t.status !== "Resolved" && t.status !== "Closed" : true,
    );
  }, [store.tickets, ticketFilter]);

  const filteredAuditLogs = useMemo(() => {
    const q = auditQuery.trim().toLowerCase();
    return store.auditLogs.filter((entry) => {
      if (auditRoleFilter !== "all" && entry.actorRole !== auditRoleFilter) return false;
      if (!q) return true;
      return (
        entry.action.toLowerCase().includes(q) ||
        entry.actorName.toLowerCase().includes(q) ||
        entry.details.toLowerCase().includes(q)
      );
    });
  }, [store.auditLogs, auditRoleFilter, auditQuery]);

  const handleSendTicketReply = (ticketId: string, status: SupportTicketStatus) => {
    const reply = (replyDrafts[ticketId] ?? "").trim();
    clinicActions.replyAndUpdateTicket(ticketId, status, reply || undefined, "admin");
    setReplyDrafts((prev) => ({ ...prev, [ticketId]: "" }));
    toast.success(`Ticket updated (${status})`);
  };

  const handleExportAuditCsv = () => {
    const headers = ["Timestamp", "Actor", "Role", "Action", "Details"];
    const rows = filteredAuditLogs.map((e) => [
      e.timestamp,
      e.actorName,
      e.actorRole,
      e.action,
      e.details,
    ]);
    const csv = [
      headers.map(escapeCsvCell).join(","),
      ...rows.map((r) => r.map(escapeCsvCell).join(",")),
    ].join("\n");

    const filename = `SriHomoeoCare_Audit_Trail_${new Date().toISOString().slice(0, 10)}.csv`;
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = filename;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);

    toast.success("Audit Log CSV Exported", { description: filename });
  };

  return (
    <div className="space-y-6">
      {/* Identity Verification Queue: DOB Corrections & Account Recovery */}
      <div className="grid gap-6 xl:grid-cols-2 items-stretch">
        {/* DOB Correction Approvals */}
        <section className="clinical-hairline-card p-5 sm:p-6 space-y-4">
          <div className="border-b border-border pb-3">
            <h2 className="flex items-center gap-2 font-display text-base font-bold text-foreground">
              <UserCheck className="h-4 w-4 text-primary" aria-hidden="true" />
              <span>DOB Correction Requests ({store.dobRequests.length})</span>
            </h2>
            <p className="text-xs text-muted-foreground">
              Verify patient date-of-birth correction requests to keep clinical age calculations
              accurate.
            </p>
          </div>

          {store.dobRequests.length === 0 ? (
            <p className="py-6 text-center text-xs text-muted-foreground">
              No date-of-birth correction requests pending.
            </p>
          ) : (
            <div className="divide-y divide-border text-xs">
              {store.dobRequests.map((req) => (
                <div key={req.id} className="space-y-2 py-3 first:pt-0 last:pb-0">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-semibold text-foreground">{req.patientName}</span>
                    <span
                      className={cn(
                        "font-semibold",
                        req.status === "Pending"
                          ? "text-amber-700 dark:text-amber-400"
                          : req.status === "Approved"
                            ? "text-emerald-700 dark:text-emerald-400"
                            : "text-crimson",
                      )}
                    >
                      {req.status}
                    </span>
                  </div>
                  <p className="tabular-clinical text-muted-foreground">
                    {req.currentDob} →{" "}
                    <strong className="text-foreground">{req.requestedDob}</strong> · {req.reason}
                  </p>
                  {req.status === "Pending" && (
                    <div className="flex items-center gap-2 pt-1">
                      <Button
                        type="button"
                        size="sm"
                        onClick={() => {
                          clinicActions.reviewDobCorrection(req.id, "Approved");
                          toast.success(`Approved DOB update for ${req.patientName}`);
                        }}
                        className="btn-mayfly h-7 px-2.5 text-xs whitespace-nowrap"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        <span>Approve</span>
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() => {
                          clinicActions.reviewDobCorrection(req.id, "Rejected");
                          toast.warning(`Rejected DOB update for ${req.patientName}`);
                        }}
                        className="h-7 px-2.5 text-xs text-crimson hover:text-crimson whitespace-nowrap"
                      >
                        <XCircle className="h-3.5 w-3.5" />
                        <span>Reject</span>
                      </Button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Account Recovery Verifications */}
        <section className="clinical-hairline-card p-5 sm:p-6 space-y-4">
          <div className="border-b border-border pb-3">
            <h2 className="flex items-center gap-2 font-display text-base font-bold text-foreground">
              <KeyRound className="h-4 w-4 text-primary" aria-hidden="true" />
              <span>Account Recovery Requests ({store.recoveryRequests.length})</span>
            </h2>
            <p className="text-xs text-muted-foreground">
              Approve or reject verified patient contact recovery requests.
            </p>
          </div>

          {store.recoveryRequests.length === 0 ? (
            <p className="py-6 text-center text-xs text-muted-foreground">
              No account recovery verifications in queue.
            </p>
          ) : (
            <div className="divide-y divide-border text-xs">
              {store.recoveryRequests.map((req) => (
                <div key={req.id} className="space-y-2 py-3 first:pt-0 last:pb-0">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-semibold text-foreground">{req.fullName}</span>
                    <span
                      className={cn(
                        "font-semibold",
                        req.status === "Pending"
                          ? "text-amber-700 dark:text-amber-400"
                          : req.status === "Verified & Approved"
                            ? "text-emerald-700 dark:text-emerald-400"
                            : "text-crimson",
                      )}
                    >
                      {req.status}
                    </span>
                  </div>
                  <p className="tabular-clinical text-muted-foreground">
                    Previous: {req.previousContact} · New: {req.newMobile} / {req.newEmail}
                  </p>
                  <p className="text-foreground/90">{req.identityNote}</p>
                  {req.status === "Pending" && (
                    <div className="flex items-center gap-2 pt-1">
                      <Button
                        type="button"
                        size="sm"
                        onClick={() => {
                          clinicActions.reviewRecoveryRequest(req.id, "Verified & Approved");
                          toast.success(`Verified account recovery for ${req.fullName}`);
                        }}
                        className="btn-mayfly h-7 px-2.5 text-xs whitespace-nowrap"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        <span>Verify &amp; Approve</span>
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() => {
                          clinicActions.reviewRecoveryRequest(req.id, "Rejected");
                          toast.warning(`Rejected recovery request for ${req.fullName}`);
                        }}
                        className="h-7 px-2.5 text-xs text-crimson hover:text-crimson whitespace-nowrap"
                      >
                        <XCircle className="h-3.5 w-3.5" />
                        <span>Reject</span>
                      </Button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      {/* Support & Refill Ticket Desk */}
      <section className="clinical-hairline-card p-5 sm:p-6 space-y-4">
        <div className="flex flex-col gap-3 border-b border-border pb-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="flex items-center gap-2 font-display text-lg font-bold text-foreground">
              <MessageSquare className="h-4 w-4 text-primary" aria-hidden="true" />
              <span>
                {isTa ? "நோயாளி உதவி & மறுநிரப்பு டிக்கெட்டுகள்" : "Patient Support & Refill Desk"}
              </span>
            </h2>
            <p className="text-xs text-muted-foreground">
              Reply as Clinic Administration and track ticket resolution across delivery, billing,
              and account queries.
            </p>
          </div>
          <div className="inline-flex items-center gap-1 rounded-[8px] border border-border bg-secondary/60 p-1">
            <button
              type="button"
              onClick={() => setTicketFilter("open")}
              className={cn(
                "rounded-[6px] px-2.5 py-1 text-xs font-medium cursor-pointer",
                ticketFilter === "open"
                  ? "bg-card text-foreground shadow-xs"
                  : "text-muted-foreground hover:text-foreground",
              )}
            >
              Open Only
            </button>
            <button
              type="button"
              onClick={() => setTicketFilter("all")}
              className={cn(
                "rounded-[6px] px-2.5 py-1 text-xs font-medium cursor-pointer",
                ticketFilter === "all"
                  ? "bg-card text-foreground shadow-xs"
                  : "text-muted-foreground hover:text-foreground",
              )}
            >
              All Tickets ({store.tickets.length})
            </button>
          </div>
        </div>

        {visibleTickets.length === 0 ? (
          <p className="py-8 text-center text-xs text-muted-foreground">
            No support tickets match this filter.
          </p>
        ) : (
          <div className="divide-y divide-border">
            {visibleTickets.map((ticket) => (
              <article key={ticket.id} className="space-y-3 py-4 first:pt-0 last:pb-0">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div className="tabular-clinical flex flex-wrap items-center gap-2 text-muted-foreground">
                    <span className="font-mono font-bold text-primary">{ticket.ticketCode}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-semibold text-foreground">{ticket.patientName}</span>
                    <span aria-hidden="true">·</span>
                    <span>{ticket.topic}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-semibold text-foreground">{ticket.status}</span>
                  </div>

                  <select
                    aria-label={`Change status for ${ticket.ticketCode}`}
                    value={ticket.status}
                    onChange={(e) =>
                      handleSendTicketReply(ticket.id, e.target.value as SupportTicketStatus)
                    }
                    className="h-7 rounded-[6px] border border-input bg-background px-2 text-xs"
                  >
                    {TICKET_STATUSES.map((st) => (
                      <option key={st} value={st}>
                        {st}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1 text-xs">
                  <p className="font-semibold text-foreground">{ticket.subject}</p>
                  <p className="text-muted-foreground leading-relaxed">{ticket.description}</p>
                </div>

                {ticket.replies.length > 0 && (
                  <div className="space-y-1.5 rounded-[8px] border border-border bg-surface/55 p-3 text-xs">
                    {ticket.replies.map((rep) => (
                      <div key={rep.id}>
                        <span className="font-semibold text-foreground">{rep.sender}:</span>{" "}
                        <span className="text-muted-foreground">{rep.message}</span>
                      </div>
                    ))}
                  </div>
                )}

                <div className="flex flex-col gap-2 sm:flex-row">
                  <input
                    type="text"
                    value={replyDrafts[ticket.id] ?? ""}
                    onChange={(e) =>
                      setReplyDrafts((prev) => ({ ...prev, [ticket.id]: e.target.value }))
                    }
                    placeholder="Write administrative reply or dispatch update..."
                    className="h-8 flex-1 rounded-[8px] border border-input bg-background px-3 text-xs"
                  />
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => handleSendTicketReply(ticket.id, "In Progress")}
                    className="h-8 px-3 text-xs whitespace-nowrap shrink-0"
                  >
                    <Send className="h-3.5 w-3.5 text-primary" />
                    <span>Send Reply</span>
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    onClick={() => handleSendTicketReply(ticket.id, "Resolved")}
                    className="btn-mayfly h-8 px-3 text-xs whitespace-nowrap shrink-0"
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    <span>Resolve</span>
                  </Button>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

      {/* Immutable Audit Trail */}
      <section className="clinical-hairline-card p-5 sm:p-6 space-y-4">
        <div className="flex flex-col gap-3 border-b border-border pb-4 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <h2 className="flex items-center gap-2 font-display text-lg font-bold text-foreground">
              <ShieldCheck className="h-4 w-4 text-primary" aria-hidden="true" />
              <span>Clinic-Wide Immutable Audit Trail ({filteredAuditLogs.length})</span>
            </h2>
            <p className="text-xs text-muted-foreground">
              Chronological governance log of every clinical, billing, pharmacy, and account
              security action.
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
                value={auditQuery}
                onChange={(e) => setAuditQuery(e.target.value)}
                placeholder="Search action or actor..."
                className="h-8 w-44 rounded-[8px] border border-input bg-background pr-2.5 pl-8 text-xs"
              />
            </div>

            <div className="inline-flex items-center gap-1 rounded-[8px] border border-border bg-secondary/60 p-1">
              {(["all", "admin", "doctor", "patient"] as const).map((role) => (
                <button
                  key={role}
                  type="button"
                  onClick={() => setAuditRoleFilter(role)}
                  className={cn(
                    "rounded-[6px] px-2 py-1 text-xs font-medium capitalize cursor-pointer",
                    auditRoleFilter === role
                      ? "bg-card text-foreground shadow-xs"
                      : "text-muted-foreground hover:text-foreground",
                  )}
                >
                  {role}
                </button>
              ))}
            </div>

            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={handleExportAuditCsv}
              className="h-8 px-2.5 text-xs whitespace-nowrap shrink-0"
            >
              <Download className="h-3.5 w-3.5 text-primary" />
              <span>Export Audit CSV</span>
            </Button>
          </div>
        </div>

        <div className="max-h-80 overflow-y-auto divide-y divide-border text-xs">
          {filteredAuditLogs.slice(0, 40).map((log) => (
            <div
              key={log.id}
              className="flex flex-col gap-1 py-2.5 sm:flex-row sm:items-center sm:justify-between"
            >
              <div className="min-w-0">
                <span className="font-mono font-semibold text-primary">{log.action}</span>
                <span className="mx-1.5 text-muted-foreground">·</span>
                <span className="font-medium text-foreground">{log.actorName}</span>
                <span className="mx-1.5 text-muted-foreground">({log.actorRole})</span>
                <p className="text-muted-foreground">{log.details}</p>
              </div>
              <span className="tabular-clinical font-mono text-[11px] text-muted-foreground shrink-0">
                {new Date(log.timestamp).toLocaleString("en-IN", {
                  month: "short",
                  day: "numeric",
                  hour: "2-digit",
                  minute: "2-digit",
                })}
              </span>
            </div>
          ))}
        </div>
      </section>

      {/* Admin Trusted Workstations Security */}
      <section className="clinical-hairline-card p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-3">
          <div>
            <h2 className="flex items-center gap-2 font-display text-base font-bold text-foreground">
              <Laptop className="h-4 w-4 text-primary" aria-hidden="true" />
              <span>Admin Session Security &amp; Trusted Workstations</span>
            </h2>
            <p className="text-xs text-muted-foreground">
              Manage authenticated workstations for {adminUser.email}.
            </p>
          </div>
          {adminUser.trustedDevices.length > 1 && (
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => {
                clinicActions.revokeAllOtherDevices(adminUser.id);
                toast.info("Revoked all other admin sessions.");
              }}
              className="whitespace-nowrap"
            >
              Revoke Other Sessions
            </Button>
          )}
        </div>

        <div className="divide-y divide-border text-xs">
          {adminUser.trustedDevices.map((dev) => (
            <div
              key={dev.id}
              className="flex flex-wrap items-center justify-between gap-2 py-2.5 first:pt-0 last:pb-0"
            >
              <div>
                <p className="font-semibold text-foreground">
                  {dev.deviceName}{" "}
                  {dev.isCurrent && (
                    <span className="font-normal text-primary">· Current Session</span>
                  )}
                </p>
                <p className="tabular-clinical text-muted-foreground">
                  {dev.browser} · {dev.location}
                </p>
              </div>
              {!dev.isCurrent && (
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    clinicActions.revokeDevice(adminUser.id, dev.id);
                    toast.info(`Revoked ${dev.deviceName}`);
                  }}
                  className="h-7 px-2.5 text-xs text-crimson hover:text-crimson"
                >
                  Revoke
                </Button>
              )}
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
