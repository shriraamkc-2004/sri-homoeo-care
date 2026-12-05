import { useMemo, useState } from "react";
import { CheckCircle2, CheckSquare, Download, MapPin, Package, Square, Truck } from "lucide-react";
import { toast } from "sonner";
import type { Locale } from "@/lib/i18n";
import {
  clinicActions,
  useClinicStore,
  type DeliveryStage,
  type MedicineDeliveryOrder,
} from "@/lib/clinic-store";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const DELIVERY_STAGES: DeliveryStage[] = [
  "Request Received",
  "Delivery Fee Paid",
  "Preparing Remedies",
  "Dispatched",
  "Out for Delivery",
  "Delivered",
];

const COURIER_PARTNERS = [
  "India Post Speed Post",
  "DTDC Express",
  "Blue Dart",
  "Professional Couriers",
  "ST Courier (Tamil Nadu)",
] as const;

type PharmacyFilter = "all" | "packing" | "transit" | "delivered";

interface AdminPharmacyPanelProps {
  locale: Locale;
}

function escapeCsvCell(value: string | number | undefined | null): string {
  const str = String(value ?? "");
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function getNextStage(current: DeliveryStage): DeliveryStage | null {
  const idx = DELIVERY_STAGES.indexOf(current);
  if (idx === -1 || idx >= DELIVERY_STAGES.length - 1) return null;
  return DELIVERY_STAGES[idx + 1] ?? null;
}

export function AdminPharmacyPanel({ locale }: AdminPharmacyPanelProps) {
  const store = useClinicStore();
  const isTa = locale === "ta";
  const [filter, setFilter] = useState<PharmacyFilter>("all");
  const [courierDrafts, setCourierDrafts] = useState<Record<string, string>>({});
  const [trackingDrafts, setTrackingDrafts] = useState<Record<string, string>>({});

  const counts = useMemo(() => {
    let packing = 0;
    let transit = 0;
    let delivered = 0;
    for (const d of store.deliveries) {
      if (d.stage === "Delivered") delivered++;
      else if (d.stage === "Dispatched" || d.stage === "Out for Delivery") transit++;
      else packing++;
    }
    return { total: store.deliveries.length, packing, transit, delivered };
  }, [store.deliveries]);

  const filteredDeliveries = useMemo(() => {
    return store.deliveries.filter((d) => {
      if (filter === "packing") {
        return (
          d.stage === "Request Received" ||
          d.stage === "Delivery Fee Paid" ||
          d.stage === "Preparing Remedies"
        );
      }
      if (filter === "transit") {
        return d.stage === "Dispatched" || d.stage === "Out for Delivery";
      }
      if (filter === "delivered") {
        return d.stage === "Delivered";
      }
      return true;
    });
  }, [store.deliveries, filter]);

  const handleToggleChecklistItem = (order: MedicineDeliveryOrder, remedyIndex: number) => {
    const nextChecklist = order.packingChecklist.map((item, idx) =>
      idx === remedyIndex ? { ...item, packed: !item.packed } : item,
    );
    const allPacked = nextChecklist.length > 0 && nextChecklist.every((i) => i.packed);
    const nextStage: DeliveryStage =
      allPacked && (order.stage === "Request Received" || order.stage === "Delivery Fee Paid")
        ? "Preparing Remedies"
        : order.stage;

    clinicActions.updateDeliveryOrder(order.id, {
      packingChecklist: nextChecklist,
      stage: nextStage,
    });
    toast.success("Packing checklist updated", {
      description: `${order.patientName} (${order.token}) · ${nextChecklist.filter((i) => i.packed).length}/${nextChecklist.length} remedies packed.`,
    });
  };

  const handleSaveDispatchDetails = (order: MedicineDeliveryOrder, targetStage?: DeliveryStage) => {
    const courierPartner = (
      courierDrafts[order.id] ??
      order.courierPartner ??
      COURIER_PARTNERS[0]
    ).trim();
    const trackingNumber = (trackingDrafts[order.id] ?? order.trackingNumber ?? "").trim();
    const stageToApply = targetStage ?? order.stage;

    if ((stageToApply === "Dispatched" || stageToApply === "Out for Delivery") && !trackingNumber) {
      toast.error("Enter a courier tracking ID before marking Dispatched.");
      return;
    }

    clinicActions.updateDeliveryOrder(order.id, {
      courierPartner,
      trackingNumber: trackingNumber || undefined,
      stage: stageToApply,
    });

    toast.success(`Parcel updated: ${stageToApply}`, {
      description: `${order.patientName} (${order.token})${trackingNumber ? ` · ${courierPartner}: ${trackingNumber}` : ""}`,
    });
  };

  const handleExportPackingSlip = (order: MedicineDeliveryOrder) => {
    const lines = [
      "SRI HOMOEO CARE — HOMOEOPATHIC PHARMACY DISPATCH PACKING SLIP",
      "Consultant: Dr. Sriindhuja C (BHMS, MSc Psychology) · Reg. No: 9496",
      "---------------------------------------------------------------",
      `Order ID: ${order.id}`,
      `Payment Ref: ${order.paymentRef ?? "Pending"} (${order.paymentMethod ?? "Online"})`,
      `Consultation Token: ${order.token}`,
      `Patient Name: ${order.patientName}`,
      `Current Stage: ${order.stage}`,
      `Courier Partner: ${order.courierPartner ?? "Unassigned"}`,
      `Tracking Number: ${order.trackingNumber ?? "Not assigned yet"}`,
      "",
      "DELIVERY ADDRESS:",
      `${order.address.label}`,
      `${order.address.doorNo}, ${order.address.street}`,
      `${order.address.town}, ${order.address.city}, ${order.address.state} - ${order.address.pinCode}`,
      "",
      "REMEDY PACKING CHECKLIST:",
      ...order.packingChecklist.map(
        (item, idx) => `${idx + 1}. [${item.packed ? "PACKED" : "PENDING"}] ${item.remedyName}`,
      ),
      "",
      `Remedies Cost: INR ${order.remediesCost}`,
      `Packaging Fee: INR ${order.packagingFee}`,
      `Courier Charge: INR ${order.courierCharge}`,
      `TOTAL PAID: INR ${order.totalAmount}`,
    ].join("\n");

    const filename = `SriHomoeoCare_PackingSlip_${order.token}_${order.id}.txt`;
    const blob = new Blob([lines], { type: "text/plain;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = filename;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);

    toast.success("Packing slip downloaded", { description: filename });
  };

  const handleExportDispatchCsv = () => {
    if (store.deliveries.length === 0) {
      toast.info("No pharmacy delivery orders to export.");
      return;
    }

    const headers = [
      "Order ID",
      "Token",
      "Patient Name",
      "Stage",
      "Remedies",
      "Courier Partner",
      "Tracking Number",
      "City",
      "PIN Code",
      "Payment Method",
      "Payment Ref",
      "Total Amount (INR)",
      "Created At",
    ];
    const rows = store.deliveries.map((d) => [
      d.id,
      d.token,
      d.patientName,
      d.stage,
      d.packingChecklist
        .map((p) => `${p.remedyName} (${p.packed ? "Packed" : "Pending"})`)
        .join("; "),
      d.courierPartner ?? "",
      d.trackingNumber ?? "",
      d.address.city,
      d.address.pinCode,
      d.paymentMethod ?? "",
      d.paymentRef ?? "",
      d.totalAmount,
      d.createdAt,
    ]);

    const csv = [
      headers.map(escapeCsvCell).join(","),
      ...rows.map((r) => r.map(escapeCsvCell).join(",")),
    ].join("\n");

    const filename = `SriHomoeoCare_Pharmacy_Dispatch_${new Date().toISOString().slice(0, 10)}.csv`;
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = filename;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);

    toast.success("Pharmacy Dispatch CSV Exported", { description: filename });
  };

  return (
    <div className="space-y-6">
      {/* Pharmacy Pipeline Summary Bar */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="clinical-hairline-card p-5">
          <p className="text-xs font-medium text-muted-foreground">Total Remedy Orders</p>
          <p className="tabular-clinical mt-1.5 font-display text-2xl font-bold text-foreground">
            {counts.total}
          </p>
          <p className="mt-1 text-xs text-muted-foreground">Doorstep homoeopathic parcels</p>
        </div>
        <div className="clinical-hairline-card p-5">
          <p className="text-xs font-medium text-muted-foreground">Awaiting Packing</p>
          <p className="tabular-clinical mt-1.5 font-display text-2xl font-bold text-amber-700 dark:text-amber-400">
            {counts.packing}
          </p>
          <p className="mt-1 text-xs text-muted-foreground">Verify globules &amp; seal</p>
        </div>
        <div className="clinical-hairline-card p-5">
          <p className="text-xs font-medium text-muted-foreground">Dispatched / In Transit</p>
          <p className="tabular-clinical mt-1.5 font-display text-2xl font-bold text-primary">
            {counts.transit}
          </p>
          <p className="mt-1 text-xs text-muted-foreground">Courier tracking active</p>
        </div>
        <div className="clinical-hairline-card p-5">
          <p className="text-xs font-medium text-muted-foreground">Delivered to Patients</p>
          <p className="tabular-clinical mt-1.5 font-display text-2xl font-bold text-emerald-700 dark:text-emerald-400">
            {counts.delivered}
          </p>
          <p className="mt-1 text-xs text-muted-foreground">Fulfilled completely</p>
        </div>
      </div>

      {/* Main Pharmacy Fulfillment Queue */}
      <section className="clinical-hairline-card p-5 sm:p-6 space-y-5">
        <div className="flex flex-col gap-3 border-b border-border pb-4 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <h2 className="font-display text-lg font-bold text-foreground">
              {isTa ? "மருந்தகம் & கூரியர் அனுப்புதல் மேசை" : "Pharmacy Packing & Courier Dispatch Desk"}
            </h2>
            <p className="text-xs text-muted-foreground">
              Verify each prescribed homoeopathic remedy, assign courier tracking IDs, and advance
              delivery stages.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div
              role="group"
              aria-label="Filter pharmacy orders"
              className="inline-flex items-center gap-1 rounded-[8px] border border-border bg-secondary/60 p-1"
            >
              {(
                [
                  ["all", `All (${counts.total})`],
                  ["packing", `Needs Packing (${counts.packing})`],
                  ["transit", `In Transit (${counts.transit})`],
                  ["delivered", `Delivered (${counts.delivered})`],
                ] as const
              ).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setFilter(key)}
                  className={cn(
                    "tabular-clinical rounded-[6px] px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer",
                    filter === key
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
              onClick={handleExportDispatchCsv}
              className="whitespace-nowrap shrink-0"
            >
              <Download className="h-3.5 w-3.5 text-primary" />
              <span>Export Dispatch CSV</span>
            </Button>
          </div>
        </div>

        {filteredDeliveries.length === 0 ? (
          <div className="py-12 text-center text-xs text-muted-foreground">
            <Package className="mx-auto mb-2.5 h-6 w-6 text-primary/70" aria-hidden="true" />
            <p className="font-medium text-foreground">No pharmacy orders in this stage.</p>
            <p className="mt-1">
              Paid patient medicine delivery requests will appear here automatically for packing and
              dispatch.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-border">
            {filteredDeliveries.map((order) => {
              const packedCount = order.packingChecklist.filter((i) => i.packed).length;
              const totalChecklist = order.packingChecklist.length;
              const nextStage = getNextStage(order.stage);
              const courierVal =
                courierDrafts[order.id] ?? order.courierPartner ?? COURIER_PARTNERS[0];
              const trackingVal = trackingDrafts[order.id] ?? order.trackingNumber ?? "";

              return (
                <article key={order.id} className="space-y-4 py-5 first:pt-0 last:pb-0">
                  <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
                    <div className="min-w-0 space-y-1">
                      <div className="tabular-clinical flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                        <span className="font-mono font-bold text-primary">{order.token}</span>
                        <span aria-hidden="true">·</span>
                        <span
                          className={cn(
                            "font-semibold",
                            order.stage === "Delivered"
                              ? "text-emerald-700 dark:text-emerald-400"
                              : order.stage === "Dispatched" || order.stage === "Out for Delivery"
                                ? "text-primary"
                                : "text-amber-700 dark:text-amber-400",
                          )}
                        >
                          {order.stage}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>Ref: {order.paymentRef ?? "Pending"}</span>
                        <span aria-hidden="true">·</span>
                        <span>
                          Total: ₹{order.totalAmount.toLocaleString("en-IN")} (
                          {order.paymentMethod ?? "Online"})
                        </span>
                      </div>

                      <h3 className="font-display text-base font-bold text-foreground">
                        {order.patientName}
                      </h3>

                      <p className="inline-flex items-start gap-1.5 text-xs text-muted-foreground">
                        <MapPin
                          className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary"
                          aria-hidden="true"
                        />
                        <span>
                          {order.address.doorNo}, {order.address.street}, {order.address.town},{" "}
                          {order.address.city}, {order.address.state} — {order.address.pinCode}
                        </span>
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() => handleExportPackingSlip(order)}
                        className="h-8 px-2.5 text-xs whitespace-nowrap"
                      >
                        <Download className="h-3.5 w-3.5 text-primary" />
                        <span>Packing Slip</span>
                      </Button>

                      {nextStage && (
                        <Button
                          type="button"
                          size="sm"
                          onClick={() => handleSaveDispatchDetails(order, nextStage)}
                          className="btn-mayfly h-8 px-3 text-xs whitespace-nowrap"
                        >
                          <Truck className="h-3.5 w-3.5" />
                          <span>Advance to {nextStage}</span>
                        </Button>
                      )}
                    </div>
                  </div>

                  {/* Two-column Packing Checklist + Courier Dispatch Controls */}
                  <div className="grid gap-4 lg:grid-cols-2">
                    {/* Remedy Packing Checklist */}
                    <div className="rounded-[10px] border border-border bg-surface/55 p-3.5 space-y-2.5">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-semibold text-foreground">
                          Remedy Packing Checklist
                        </span>
                        <span className="tabular-clinical font-mono text-[11px] text-primary">
                          {packedCount}/{totalChecklist} packed
                        </span>
                      </div>
                      <div className="space-y-1.5">
                        {order.packingChecklist.map((item, idx) => (
                          <button
                            key={`${order.id}-rem-${idx}`}
                            type="button"
                            onClick={() => handleToggleChecklistItem(order, idx)}
                            className="flex w-full items-center gap-2 rounded-[6px] px-2 py-1.5 text-left text-xs transition-colors hover:bg-card cursor-pointer"
                          >
                            {item.packed ? (
                              <CheckSquare className="h-4 w-4 shrink-0 text-emerald-700 dark:text-emerald-400" />
                            ) : (
                              <Square className="h-4 w-4 shrink-0 text-muted-foreground" />
                            )}
                            <span
                              className={cn(
                                "flex-1",
                                item.packed
                                  ? "text-muted-foreground line-through"
                                  : "font-medium text-foreground",
                              )}
                            >
                              {item.remedyName}
                            </span>
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* Courier & Stage Update Form */}
                    <div className="rounded-[10px] border border-border bg-surface/55 p-3.5 space-y-3">
                      <span className="block text-xs font-semibold text-foreground">
                        Courier Partner, Tracking &amp; Stage Control
                      </span>
                      <div className="grid gap-2.5 sm:grid-cols-2">
                        <label className="space-y-1 text-[11px] text-muted-foreground">
                          <span>Courier Partner</span>
                          <select
                            value={courierVal}
                            onChange={(e) =>
                              setCourierDrafts((prev) => ({ ...prev, [order.id]: e.target.value }))
                            }
                            className="h-8 w-full rounded-[6px] border border-input bg-background px-2 text-xs text-foreground"
                          >
                            {COURIER_PARTNERS.map((partner) => (
                              <option key={partner} value={partner}>
                                {partner}
                              </option>
                            ))}
                          </select>
                        </label>
                        <label className="space-y-1 text-[11px] text-muted-foreground">
                          <span>Tracking Number</span>
                          <input
                            type="text"
                            value={trackingVal}
                            onChange={(e) =>
                              setTrackingDrafts((prev) => ({ ...prev, [order.id]: e.target.value }))
                            }
                            placeholder="e.g. TN984512304IN"
                            className="h-8 w-full rounded-[6px] border border-input bg-background px-2.5 font-mono text-xs text-foreground"
                          />
                        </label>
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
                        <select
                          aria-label={`Select stage for order ${order.token}`}
                          value={order.stage}
                          onChange={(e) =>
                            handleSaveDispatchDetails(order, e.target.value as DeliveryStage)
                          }
                          className="h-8 rounded-[6px] border border-input bg-background px-2 text-xs text-foreground"
                        >
                          {DELIVERY_STAGES.map((st) => (
                            <option key={st} value={st}>
                              {st}
                            </option>
                          ))}
                        </select>

                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          onClick={() => handleSaveDispatchDetails(order)}
                          className="h-8 px-3 text-xs whitespace-nowrap"
                        >
                          <CheckCircle2 className="h-3.5 w-3.5 text-primary" />
                          <span>Save Courier Info</span>
                        </Button>
                      </div>
                    </div>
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
