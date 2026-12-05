import { useMemo, useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  CreditCard,
  Download,
  ExternalLink,
  Receipt,
  Truck,
  User,
} from "lucide-react";
import { toast } from "sonner";
import type { Locale } from "@/lib/i18n";
import {
  clinicActions,
  type AppointmentEntity,
  type ConsultationFeeStatus,
  type MedicineDeliveryOrder,
} from "@/lib/clinic-store";
import { downloadInvoiceReceiptPdf, type InvoiceReceiptLineItem } from "@/lib/prescription-pdf";
import { initiateRazorpayInvoicePayment } from "@/services/razorpay-payment-service";
import { buildClinicWhatsAppUrl, EmptyStateCard } from "@/components/clinic/clinical-primitives";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

interface PatientBillingProps {
  appointments: AppointmentEntity[];
  deliveries: MedicineDeliveryOrder[];
  profileLabel: string;
  patientContact?: string | undefined;
  showPatientBadge?: boolean | undefined;
  locale: Locale;
}

type BillingFilter = "all" | "paid" | "pending";

interface UnifiedInvoiceRecord {
  id: string;
  appointmentId?: string | undefined;
  deliveryId?: string | undefined;
  invoiceNumber: string;
  date: string;
  paidAt?: string | undefined;
  category: "Consultation" | "Medicine Delivery";
  patientName: string;
  token: string;
  description: string;
  assignedDoctor: string;
  status: ConsultationFeeStatus;
  amount: number;
  paymentMethod: string;
  paymentReference?: string | undefined;
  lineItems: InvoiceReceiptLineItem[];
}

function formatInr(amount: number): string {
  return `₹${amount.toLocaleString("en-IN")}`;
}

function formatInvoiceDate(dateStr: string): string {
  try {
    const parsed = dateStr.includes("T")
      ? new Date(dateStr)
      : new Date(`${dateStr}T12:00:00+05:30`);
    return parsed.toLocaleDateString("en-IN", {
      timeZone: "Asia/Kolkata",
      day: "numeric",
      month: "short",
      year: "numeric",
    });
  } catch {
    return dateStr;
  }
}

export function PatientBilling({
  appointments,
  deliveries,
  profileLabel,
  patientContact,
  showPatientBadge = false,
  locale,
}: PatientBillingProps) {
  const isTa = locale === "ta";
  const [filter, setFilter] = useState<BillingFilter>("all");
  const [payingInvoiceId, setPayingInvoiceId] = useState<string | null>(null);

  // Build unified chronological invoice ledger from consultations + medicine courier orders
  const invoices = useMemo<UnifiedInvoiceRecord[]>(() => {
    const items: UnifiedInvoiceRecord[] = [];

    for (const appt of appointments) {
      if (appt.status === "Cancelled" && appt.consultationFeeStatus !== "Paid") continue;
      const numericToken = appt.token.replace(/[^0-9]/g, "") || appt.id.slice(-3);
      const compactDate = appt.date.replace(/-/g, "");
      const doctorName =
        appt.prescriptions[0]?.issuedBy ?? "Dr. Sriindhuja C, BHMS, MSc (Psychology) (Reg. 9496)";

      items.push({
        id: `inv-appt-${appt.id}`,
        appointmentId: appt.id,
        invoiceNumber: `INV-CON-${compactDate}-${numericToken}`,
        date: appt.date,
        paidAt: appt.consultationFeeRecordedAt,
        category: "Consultation",
        patientName: appt.patientName,
        token: appt.token,
        description: `Online Consultation — ${appt.reason}`,
        assignedDoctor: doctorName,
        status: appt.consultationFeeStatus,
        amount: appt.consultationFeeAmount,
        paymentMethod: appt.consultationFeeMethod ?? "UPI",
        paymentReference: appt.consultationFeeStatus === "Paid" ? `SHC-${appt.token}` : undefined,
        lineItems: [
          {
            label: `Online Homoeopathic Consultation (${appt.token})`,
            amount: appt.consultationFeeAmount,
          },
        ],
      });
    }

    for (const order of deliveries) {
      const orderDate = (order.paidAt ?? order.createdAt).slice(0, 10);
      const compactDate = orderDate.replace(/-/g, "");
      const isPaid = Boolean(
        order.paidAt || order.paymentRef || order.stage !== "Request Received",
      );

      items.push({
        id: `inv-del-${order.id}`,
        deliveryId: order.id,
        invoiceNumber: `INV-RX-${compactDate}-${order.id.slice(-4).toUpperCase()}`,
        date: orderDate,
        paidAt: order.paidAt,
        category: "Medicine Delivery",
        patientName: order.patientName,
        token: order.token,
        description: `Remedy Dispatch & Courier (${order.packingChecklist.length || 1} remedy item${order.packingChecklist.length === 1 ? "" : "s"})`,
        assignedDoctor: "Dr. Sriindhuja C — Sri Homoeo Care Pharmacy",
        status: isPaid ? "Paid" : "Pending",
        amount: order.totalAmount,
        paymentMethod: order.paymentMethod ?? "UPI",
        paymentReference: order.paymentRef,
        lineItems: [
          { label: "Homoeopathic Remedies", amount: order.remediesCost },
          { label: "Protective Packaging", amount: order.packagingFee },
          { label: "Pan-India Courier Charge", amount: order.courierCharge },
        ],
      });
    }

    return items.sort((a, b) => b.date.localeCompare(a.date));
  }, [appointments, deliveries]);

  const filteredInvoices = useMemo(() => {
    if (filter === "paid") return invoices.filter((inv) => inv.status === "Paid");
    if (filter === "pending") return invoices.filter((inv) => inv.status !== "Paid");
    return invoices;
  }, [invoices, filter]);

  const summary = useMemo(() => {
    let totalPaid = 0;
    let totalPending = 0;
    let paidCount = 0;
    for (const inv of invoices) {
      if (inv.status === "Paid") {
        totalPaid += inv.amount;
        paidCount += 1;
      } else {
        totalPending += inv.amount;
      }
    }
    return { totalPaid, totalPending, paidCount, totalCount: invoices.length };
  }, [invoices]);

  const handleDownloadReceipt = (inv: UnifiedInvoiceRecord) => {
    const filename = downloadInvoiceReceiptPdf({
      invoiceNumber: inv.invoiceNumber,
      invoiceDate: inv.date,
      paidAt: inv.paidAt,
      patientName: inv.patientName,
      patientContact,
      token: inv.token,
      category: inv.category,
      description: inv.description,
      assignedDoctor: inv.assignedDoctor,
      paymentMethod: inv.paymentMethod,
      paymentReference: inv.paymentReference,
      lineItems: inv.lineItems,
      totalAmount: inv.amount,
    });
    toast.success(isTa ? "ரசீது பதிவிறக்கம் செய்யப்பட்டது" : "Receipt Downloaded", {
      description: `${filename} (${formatInr(inv.amount)} · ${inv.invoiceNumber}) saved to your device.`,
    });
  };

  const handlePayOnline = async (inv: UnifiedInvoiceRecord) => {
    setPayingInvoiceId(inv.id);
    try {
      const outcome = await initiateRazorpayInvoicePayment({
        amountInr: inv.amount,
        category: inv.category,
        referenceId: inv.invoiceNumber,
        appointmentId: inv.appointmentId,
        deliveryId: inv.deliveryId,
        patientName: inv.patientName,
        patientContact,
        token: inv.token,
        description: inv.description,
      });

      if (outcome.status === "verified_paid") {
        clinicActions.recordVerifiedOnlinePayment({
          appointmentId: inv.appointmentId,
          deliveryId: inv.deliveryId,
          amount: inv.amount,
          orderId: outcome.orderId,
          paymentId: outcome.paymentId,
        });
        toast.success(isTa ? "ஆன்லைன் கட்டணம் வெற்றிகரமாக சரிபார்க்கப்பட்டது" : "Online Payment Verified", {
          description: `${inv.invoiceNumber} settled (${formatInr(inv.amount)} · Ref ${outcome.paymentId}). Your PDF receipt is ready.`,
        });
        return;
      }

      if (outcome.status === "provider_pending") {
        toast.info(
          isTa ? "ஆன்லைன் கட்டண இணைப்பு தயார் நிலையில் உள்ளது" : "Online Gateway Pending Configuration",
          {
            description: outcome.message,
          },
        );
        return;
      }

      if (outcome.status === "dismissed") {
        toast.message(isTa ? "கட்டண சாளரம் மூடப்பட்டது" : "Checkout Cancelled", {
          description: outcome.message,
        });
        return;
      }

      toast.error(isTa ? "ஆன்லைன் கட்டணம் தோல்வியடைந்தது" : "Payment Failed", {
        description: outcome.message,
      });
    } finally {
      setPayingInvoiceId(null);
    }
  };

  return (
    <section
      id="patient-billing"
      aria-label={isTa ? "நோயாளி கட்டணம் & ரசீதுகள்" : "Patient Billing"}
      className="clinical-hairline-card p-5 sm:p-6"
    >
      {/* Header & Filter Tabs */}
      <div className="flex flex-col justify-between gap-4 border-b border-border pb-4 lg:flex-row lg:items-center">
        <div>
          <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-primary">
            <Receipt className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>{isTa ? "கட்டணங்கள் & ரசீதுகள்" : "Invoices & Payment Receipts"}</span>
            <span aria-hidden="true" className="text-border">
              ·
            </span>
            <span className="font-normal text-muted-foreground">{profileLabel}</span>
          </div>
          <h2 className="mt-1 font-display text-lg font-bold text-foreground">
            {isTa ? "நோயாளி கட்டண விவரம் (Patient Billing)" : "Patient Billing"}
          </h2>
          <p className="text-xs text-muted-foreground">
            {isTa
              ? "ஆலோசனை & மருந்து கூரியர் ரசீதுகளின் நிலையைப் பார்த்து PDF ரசீதைப் பதிவிறக்கவும்."
              : "Review recent consultation and remedy invoices, verify payment status, and download official PDF receipts."}
          </p>
        </div>

        <div
          role="tablist"
          aria-label="Filter patient invoices"
          className="inline-flex self-start rounded-[8px] border border-border bg-surface p-0.5 lg:self-auto"
        >
          {(
            [
              {
                id: "all",
                en: `All (${summary.totalCount})`,
                ta: `அனைத்தும் (${summary.totalCount})`,
              },
              {
                id: "paid",
                en: `Paid (${summary.paidCount})`,
                ta: `செலுத்தியவை (${summary.paidCount})`,
              },
              {
                id: "pending",
                en: `Pending (${summary.totalCount - summary.paidCount})`,
                ta: `நிலுவை (${summary.totalCount - summary.paidCount})`,
              },
            ] as const
          ).map((tab) => {
            const active = filter === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setFilter(tab.id)}
                className={cn(
                  "h-8 rounded-[6px] px-3 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer",
                  active
                    ? "border border-border/80 bg-card text-foreground shadow-xs"
                    : "text-muted-foreground hover:text-foreground",
                )}
              >
                {isTa ? tab.ta : tab.en}
              </button>
            );
          })}
        </div>
      </div>

      {/* Billing Summary Metrics */}
      <div className="mt-4 grid gap-3 sm:grid-cols-3">
        <div className="rounded-[10px] border border-border bg-surface/60 px-4 py-3">
          <span className="text-[11px] font-medium text-muted-foreground">
            {isTa ? "மொத்தம் செலுத்தியது" : "Total Settled"}
          </span>
          <p className="tabular-clinical mt-1 font-mono text-lg font-bold text-success">
            {formatInr(summary.totalPaid)}
          </p>
        </div>
        <div className="rounded-[10px] border border-border bg-surface/60 px-4 py-3">
          <span className="text-[11px] font-medium text-muted-foreground">
            {isTa ? "நிலுவைத் தொகை" : "Pending Balance"}
          </span>
          <p
            className={cn(
              "tabular-clinical mt-1 font-mono text-lg font-bold",
              summary.totalPending > 0 ? "text-crimson" : "text-foreground",
            )}
          >
            {formatInr(summary.totalPending)}
          </p>
        </div>
        <div className="rounded-[10px] border border-border bg-surface/60 px-4 py-3">
          <span className="text-[11px] font-medium text-muted-foreground">
            {isTa ? "ரசீதுகள்" : "Recent Invoices"}
          </span>
          <p className="tabular-clinical mt-1 font-mono text-lg font-bold text-foreground">
            {summary.totalCount}{" "}
            <span className="font-sans text-xs font-normal text-muted-foreground">
              ({summary.paidCount} {isTa ? "செலுத்தியவை" : "paid"})
            </span>
          </p>
        </div>
      </div>

      {/* Invoice Ledger List */}
      <div className="mt-4">
        {filteredInvoices.length === 0 ? (
          <EmptyStateCard
            icon={<CreditCard className="h-5 w-5" />}
            title={isTa ? "பொருந்தும் ரசீதுகள் இல்லை" : "No matching invoices found"}
            description={
              isTa
                ? "ஆலோசனைகள் மற்றும் மருந்து கூரியர் கட்டண ரசீதுகள் இங்கே தானாகப் பதிவு செய்யப்படும்."
                : "Consultation fee invoices and medicine delivery receipts will appear here automatically."
            }
          />
        ) : (
          <div className="divide-y divide-border rounded-[10px] border border-border bg-card">
            {filteredInvoices.map((inv) => {
              const isPaid = inv.status === "Paid";
              const isPartial = inv.status === "Partially Paid";

              return (
                <article
                  key={inv.id}
                  className="flex flex-col justify-between gap-3.5 p-4 transition-colors hover:bg-surface/45 sm:flex-row sm:items-center"
                >
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="tabular-clinical font-mono text-xs font-bold text-primary">
                        {inv.invoiceNumber}
                      </span>

                      {/* Payment Status Badge */}
                      <span
                        className={cn(
                          "inline-flex items-center gap-1 rounded-[6px] border px-2 py-0.5 text-[11px] font-semibold",
                          isPaid
                            ? "border-success/40 bg-success-bg text-success"
                            : isPartial
                              ? "border-primary/40 bg-accent/60 text-primary"
                              : "border-crimson/40 bg-crimson/10 text-crimson",
                        )}
                      >
                        {isPaid ? (
                          <CheckCircle2 className="h-3 w-3 shrink-0" aria-hidden="true" />
                        ) : isPartial ? (
                          <Clock className="h-3 w-3 shrink-0" aria-hidden="true" />
                        ) : (
                          <AlertCircle className="h-3 w-3 shrink-0" aria-hidden="true" />
                        )}
                        <span>{inv.status}</span>
                      </span>

                      <span className="inline-flex items-center gap-1 text-[11px] text-muted-foreground">
                        {inv.category === "Medicine Delivery" ? (
                          <Truck className="h-3 w-3 text-primary" aria-hidden="true" />
                        ) : (
                          <CreditCard className="h-3 w-3 text-primary" aria-hidden="true" />
                        )}
                        <span>{inv.category}</span>
                      </span>

                      {showPatientBadge && (
                        <span className="inline-flex items-center gap-1 rounded-[6px] border border-primary/30 bg-accent/55 px-1.5 py-0.5 text-[10px] font-semibold text-foreground">
                          <User className="h-2.5 w-2.5 text-primary" aria-hidden="true" />
                          <span>{inv.patientName}</span>
                        </span>
                      )}
                    </div>

                    <p className="truncate text-sm font-semibold text-foreground">
                      {inv.description}
                    </p>

                    <p className="tabular-clinical flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-muted-foreground">
                      <span>{formatInvoiceDate(inv.date)}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono text-foreground/80">Token {inv.token}</span>
                      <span aria-hidden="true">·</span>
                      <span>
                        {isPaid
                          ? `${inv.paymentMethod}${inv.paymentReference ? ` · Ref ${inv.paymentReference}` : ""}`
                          : isTa
                            ? "ஆலோசனைக்கு முன்/பின் UPI வழியாக செலுத்தலாம்"
                            : "Settle via Clinic UPI / Bank Transfer"}
                      </span>
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-3 sm:justify-end shrink-0">
                    <div className="text-left sm:text-right">
                      <p className="tabular-clinical font-mono text-base font-bold text-foreground">
                        {formatInr(inv.amount)}
                      </p>
                      <p className="text-[10px] text-muted-foreground">
                        {isPaid ? (isTa ? "செலுத்தப்பட்டது" : "Settled") : isTa ? "நிலுவை" : "Due"}
                      </p>
                    </div>

                    {isPaid ? (
                      <Button
                        type="button"
                        size="sm"
                        onClick={() => handleDownloadReceipt(inv)}
                        className="btn-mayfly whitespace-nowrap shrink-0"
                      >
                        <Download className="h-3.5 w-3.5 shrink-0" />
                        <span>{isTa ? "ரசீது பதிவிறக்கு" : "Download Receipt"}</span>
                      </Button>
                    ) : (
                      <div className="flex flex-wrap items-center gap-2">
                        <Button
                          type="button"
                          size="sm"
                          disabled={payingInvoiceId === inv.id}
                          onClick={() => void handlePayOnline(inv)}
                          className="btn-mayfly whitespace-nowrap shrink-0"
                        >
                          <CreditCard className="h-3.5 w-3.5 shrink-0" />
                          <span>
                            {payingInvoiceId === inv.id
                              ? isTa
                                ? "தொடர்கிறது…"
                                : "Opening…"
                              : isTa
                                ? "ஆன்லைனில் செலுத்து"
                                : "Pay Online"}
                          </span>
                        </Button>
                        <a
                          href={buildClinicWhatsAppUrl(
                            `Hello Sri Homoeo Care Desk, I would like to complete payment for Invoice ${inv.invoiceNumber} (Token ${inv.token}, Amount ${formatInr(inv.amount)}).`,
                          )}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="btn-eagle-outline inline-flex h-8 items-center gap-1.5 rounded-[8px] border border-border bg-surface px-3 text-xs font-medium text-foreground whitespace-nowrap shrink-0"
                        >
                          <span>{isTa ? "கிளினிக் உதவி" : "Clinic Desk"}</span>
                          <ExternalLink className="h-3 w-3 text-primary" />
                        </a>
                      </div>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}
