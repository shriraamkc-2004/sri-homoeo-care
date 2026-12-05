import { useState } from "react";
import {
  CheckCircle2,
  HeadphonesIcon,
  MapPin,
  Package,
  PhoneCall,
  Send,
  Shield,
  Truck,
} from "lucide-react";
import { toast } from "sonner";
import type { Locale } from "@/lib/i18n";
import {
  clinicActions,
  useClinicStore,
  type AppointmentEntity,
  type DeliveryStage,
  type MedicineDeliveryOrder,
  type PrescriptionVersion,
  type SupportTicket,
  type UserAccount,
} from "@/lib/clinic-store";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

interface PatientCareSettingsSectionProps {
  activeUser: UserAccount;
  prescriptions: { appt: AppointmentEntity; rx: PrescriptionVersion }[];
  deliveries: MedicineDeliveryOrder[];
  locale: Locale;
}

const DELIVERY_STAGES: DeliveryStage[] = [
  "Request Received",
  "Delivery Fee Paid",
  "Preparing Remedies",
  "Dispatched",
  "Out for Delivery",
  "Delivered",
];

type CareTab = "delivery" | "account" | "support";

export function PatientCareSettingsSection({
  activeUser,
  prescriptions,
  deliveries,
  locale,
}: PatientCareSettingsSectionProps) {
  const store = useClinicStore();
  const isTa = locale === "ta";

  const [activeTab, setActiveTab] = useState<CareTab>("delivery");
  const [selectedRxId, setSelectedRxId] = useState<string>(prescriptions[0]?.rx.id ?? "");
  const [paymentMethod, setPaymentMethod] = useState<"UPI" | "Card" | "NetBanking">("UPI");

  // Support ticket state
  const [ticketTopic, setTicketTopic] = useState<SupportTicket["topic"]>("Delivery");
  const [ticketSubject, setTicketSubject] = useState("");
  const [ticketDesc, setTicketDesc] = useState("");

  const userTickets = store.tickets.filter((t) => t.patientUserId === activeUser.id);
  const defaultAddress =
    activeUser.addresses.find((a) => a.isDefault) ?? activeUser.addresses[0] ?? null;

  const handleRequestCourierDelivery = (e: React.FormEvent) => {
    e.preventDefault();
    const pair = prescriptions.find((p) => p.rx.id === selectedRxId) ?? prescriptions[0];
    if (!pair) {
      toast.error(
        isTa
          ? "மருந்து கூரியர் கோர கையொப்பமிட்ட மருந்துச் சீட்டு தேவை."
          : "A signed digital prescription is required to request doorstep courier delivery.",
      );
      return;
    }

    const deliveryAddress = defaultAddress ?? {
      id: `addr-default-${Date.now()}`,
      label: "Home",
      doorNo: "14",
      street: "Gandhi Road",
      town: "Tirupattur",
      city: "Tirupattur",
      state: "Tamil Nadu",
      pinCode: "635601",
      isDefault: true,
    };

    const order = clinicActions.createPaidDeliveryOrder({
      appointmentId: pair.appt.id,
      prescriptionId: pair.rx.id,
      patientUserId: activeUser.id,
      patientName: pair.appt.patientName,
      token: pair.appt.token,
      address: deliveryAddress,
      remedies: pair.rx.remedies,
      remediesCost: Math.max(250, pair.rx.remedies.length * 180),
      packagingFee: 40,
      courierCharge: 80,
      paymentMethod,
    });

    toast.success(isTa ? "மருந்து கூரியர் பதிவு செய்யப்பட்டது" : "Medicine Delivery Requested", {
      description: `Ref ${order.paymentRef} · Token ${pair.appt.token} queued for pharmacy dispatch.`,
    });
  };

  const handleSubmitSupportTicket = (e: React.FormEvent) => {
    e.preventDefault();
    if (!ticketSubject.trim() || !ticketDesc.trim()) {
      toast.error("Enter both a subject and message for the clinic desk.");
      return;
    }
    clinicActions.createSupportTicket({
      patientUserId: activeUser.id,
      patientName: activeUser.fullName,
      topic: ticketTopic,
      subject: ticketSubject.trim(),
      description: ticketDesc.trim(),
    });
    setTicketSubject("");
    setTicketDesc("");
    toast.success("Support Ticket Submitted", {
      description: "The Sri Homoeo Care clinic desk will respond shortly.",
    });
  };

  return (
    <section
      id="delivery-and-settings"
      aria-label={isTa ? "மருந்து விநியோகம் & கணக்கு அமைப்புகள்" : "Medicine Delivery & Care Settings"}
      className="clinical-hairline-card p-5 sm:p-6"
    >
      {/* Header & Section Tabs */}
      <div className="flex flex-col justify-between gap-4 border-b border-border pb-4 lg:flex-row lg:items-center">
        <div>
          <div className="flex items-center gap-2 text-xs font-semibold text-primary">
            <Truck className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>
              {isTa ? "மருந்து விநியோகம், பாதுகாப்பு & உதவி" : "Pharmacy Courier, Account & Support"}
            </span>
          </div>
          <h2 className="mt-1 font-display text-lg font-bold text-foreground">
            {isTa ? "மருந்து விநியோகம் & கணக்கு மேலாண்மை" : "Medicine Delivery & Account Preferences"}
          </h2>
          <p className="text-xs text-muted-foreground">
            {isTa
              ? "கூரியர் நிலையை கண்காணிக்கவும், முகவரி & அவசர தொடர்பை பார்க்கவும், அல்லது உதவி கோரவும்."
              : "Track doorstep remedy courier stages, review saved addresses & trusted devices, or reach clinic support."}
          </p>
        </div>

        <div
          role="tablist"
          aria-label="Care settings sections"
          className="inline-flex flex-wrap items-center gap-1 rounded-[8px] border border-border bg-surface p-0.5"
        >
          {(
            [
              { id: "delivery", en: "Medicine Delivery", ta: "மருந்து கூரியர்", icon: Package },
              { id: "account", en: "Address & Security", ta: "முகவரி & பாதுகாப்பு", icon: Shield },
              { id: "support", en: "Clinic Support", ta: "உதவி மையம்", icon: HeadphonesIcon },
            ] as const
          ).map(({ id, en, ta, icon: Icon }) => (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={activeTab === id}
              onClick={() => setActiveTab(id)}
              className={cn(
                "inline-flex h-8 items-center gap-1.5 rounded-[6px] px-3 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer",
                activeTab === id
                  ? "border border-border/80 bg-card text-foreground shadow-xs"
                  : "text-muted-foreground hover:text-foreground",
              )}
            >
              <Icon className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
              <span>{isTa ? ta : en}</span>
            </button>
          ))}
        </div>
      </div>

      {/* TAB 1: MEDICINE DELIVERY TRACKER & NEW COURIER REQUEST */}
      {activeTab === "delivery" && (
        <div className="mt-5 grid gap-5 lg:grid-cols-12">
          <div className="space-y-3 lg:col-span-7">
            <h3 className="text-xs font-semibold text-foreground">
              {isTa ? "செயலில் உள்ள கூரியர் ஆர்டர்கள்" : "Active Pharmacy Dispatches"}
            </h3>
            {deliveries.length === 0 ? (
              <div className="rounded-[10px] border border-dashed border-border bg-surface/45 px-4 py-7 text-center text-xs text-muted-foreground">
                No doorstep courier dispatches yet. Request delivery from any signed digital
                prescription on the right.
              </div>
            ) : (
              deliveries.map((order) => {
                const stageIndex = Math.max(0, DELIVERY_STAGES.indexOf(order.stage));
                const progressPct = Math.round(((stageIndex + 1) / DELIVERY_STAGES.length) * 100);
                return (
                  <article
                    key={order.id}
                    className="rounded-[10px] border border-border bg-surface/55 p-4"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                      <span className="tabular-clinical font-mono font-bold text-primary">
                        {order.token} · {order.paymentRef}
                      </span>
                      <span className="font-semibold text-foreground">{order.stage}</span>
                    </div>
                    <p className="mt-1 text-xs text-muted-foreground">
                      {order.packingChecklist.length > 0
                        ? order.packingChecklist.map((r) => r.remedyName).join(", ")
                        : `Prescription ${order.prescriptionId}`}
                    </p>
                    <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-secondary">
                      <div
                        className="h-full rounded-full bg-primary transition-all duration-300"
                        style={{ width: `${progressPct}%` }}
                      />
                    </div>
                    <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-[11px] text-muted-foreground">
                      <span>
                        {order.address.city}, {order.address.state} · {order.address.pinCode}
                      </span>
                      <span className="tabular-clinical font-mono">
                        ₹{order.totalAmount} ({order.paymentMethod})
                      </span>
                    </div>
                  </article>
                );
              })
            )}
          </div>

          <form
            onSubmit={handleRequestCourierDelivery}
            className="space-y-3.5 rounded-[10px] border border-border bg-surface/55 p-4 lg:col-span-5"
          >
            <h3 className="text-xs font-semibold text-foreground">
              {isTa ? "புதிய மருந்து கூரியர் கோரிக்கை" : "Request Pan-India Remedy Dispatch"}
            </h3>
            <label className="block text-xs">
              <span className="font-medium text-muted-foreground">Select Signed Prescription</span>
              <select
                value={selectedRxId}
                onChange={(e) => setSelectedRxId(e.target.value)}
                className="mt-1 h-9 w-full rounded-[8px] border border-input bg-background px-3 text-xs text-foreground focus:border-primary focus:outline-none"
              >
                {prescriptions.length === 0 ? (
                  <option value="">No signed prescriptions yet</option>
                ) : (
                  prescriptions.map(({ appt, rx }) => (
                    <option key={rx.id} value={rx.id}>
                      {appt.token} · v{rx.version} ({rx.remedies.length} remedies · {appt.date})
                    </option>
                  ))
                )}
              </select>
            </label>

            <label className="block text-xs">
              <span className="font-medium text-muted-foreground">Payment Mode</span>
              <select
                value={paymentMethod}
                onChange={(e) => setPaymentMethod(e.target.value as "UPI" | "Card" | "NetBanking")}
                className="mt-1 h-9 w-full rounded-[8px] border border-input bg-background px-3 text-xs text-foreground focus:border-primary focus:outline-none"
              >
                <option value="UPI">UPI</option>
                <option value="Card">Debit / Credit Card</option>
                <option value="NetBanking">NetBanking</option>
              </select>
            </label>

            {defaultAddress && (
              <p className="text-[11px] leading-relaxed text-muted-foreground">
                <strong className="text-foreground">Dispatch Address:</strong>{" "}
                {defaultAddress.doorNo}, {defaultAddress.street}, {defaultAddress.city},{" "}
                {defaultAddress.state} – {defaultAddress.pinCode}
              </p>
            )}

            <Button
              type="submit"
              size="sm"
              disabled={prescriptions.length === 0}
              className="btn-mayfly w-full justify-center"
            >
              <Truck className="h-3.5 w-3.5" />
              <span>{isTa ? "கூரியர் ஆர்டர் செய்" : "Request Doorstep Dispatch"}</span>
            </Button>
          </form>
        </div>
      )}

      {/* TAB 2: ADDRESSES, EMERGENCY CONTACT & TRUSTED DEVICES */}
      {activeTab === "account" && (
        <div className="mt-5 grid gap-4 md:grid-cols-3">
          <div className="rounded-[10px] border border-border bg-surface/55 p-4">
            <h3 className="flex items-center gap-1.5 text-xs font-semibold text-foreground">
              <MapPin className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
              <span>Saved Delivery Addresses</span>
            </h3>
            {activeUser.addresses.length === 0 ? (
              <p className="mt-2 text-xs text-muted-foreground">No saved delivery address yet.</p>
            ) : (
              <ul className="mt-2.5 space-y-2 text-xs text-muted-foreground">
                {activeUser.addresses.map((addr) => (
                  <li key={addr.id} className="rounded-[8px] border border-border bg-card p-2.5">
                    <p className="font-semibold text-foreground">
                      {addr.label} {addr.isDefault ? "· Default" : ""}
                    </p>
                    <p className="mt-0.5 text-[11px]">
                      {addr.doorNo}, {addr.street}, {addr.city}, {addr.state} – {addr.pinCode}
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="rounded-[10px] border border-border bg-surface/55 p-4">
            <h3 className="flex items-center gap-1.5 text-xs font-semibold text-foreground">
              <PhoneCall className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
              <span>Emergency Contact</span>
            </h3>
            {activeUser.emergencyContact ? (
              <div className="mt-2.5 space-y-1 text-xs">
                <p className="font-semibold text-foreground">{activeUser.emergencyContact.name}</p>
                <p className="text-muted-foreground">
                  Relationship: {activeUser.emergencyContact.relationship}
                </p>
                <p className="tabular-clinical font-mono text-primary">
                  {activeUser.emergencyContact.mobile}
                </p>
              </div>
            ) : (
              <p className="mt-2 text-xs text-muted-foreground">
                Add an emergency contact during your next consultation booking.
              </p>
            )}
          </div>

          <div className="rounded-[10px] border border-border bg-surface/55 p-4">
            <h3 className="flex items-center gap-1.5 text-xs font-semibold text-foreground">
              <Shield className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
              <span>Trusted Devices ({activeUser.trustedDevices.length}/5)</span>
            </h3>
            <ul className="mt-2.5 space-y-2 text-xs">
              {activeUser.trustedDevices.slice(0, 3).map((dev) => (
                <li
                  key={dev.id}
                  className="flex items-center justify-between gap-2 rounded-[8px] border border-border bg-card px-2.5 py-2"
                >
                  <div className="min-w-0">
                    <p className="truncate font-semibold text-foreground">{dev.deviceName}</p>
                    <p className="truncate text-[11px] text-muted-foreground">{dev.location}</p>
                  </div>
                  {dev.isCurrent && <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-success" />}
                </li>
              ))}
            </ul>
          </div>
        </div>
      )}

      {/* TAB 3: CLINIC SUPPORT DESK */}
      {activeTab === "support" && (
        <div className="mt-5 grid gap-5 lg:grid-cols-12">
          <form
            onSubmit={handleSubmitSupportTicket}
            className="space-y-3 rounded-[10px] border border-border bg-surface/55 p-4 lg:col-span-6"
          >
            <h3 className="text-xs font-semibold text-foreground">Submit Clinic Support Request</h3>
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="block text-xs">
                <span className="font-medium text-muted-foreground">Topic</span>
                <select
                  value={ticketTopic}
                  onChange={(e) => setTicketTopic(e.target.value as SupportTicket["topic"])}
                  className="mt-1 h-9 w-full rounded-[8px] border border-input bg-background px-3 text-xs text-foreground"
                >
                  <option value="Appointment">Appointment</option>
                  <option value="Prescription">Prescription</option>
                  <option value="Delivery">Delivery</option>
                  <option value="Account">Account</option>
                  <option value="Bug / Feature Feedback">Feedback</option>
                </select>
              </label>
              <label className="block text-xs">
                <span className="font-medium text-muted-foreground">Subject *</span>
                <input
                  type="text"
                  required
                  value={ticketSubject}
                  onChange={(e) => setTicketSubject(e.target.value)}
                  placeholder="e.g. Courier tracking question"
                  className="mt-1 h-9 w-full rounded-[8px] border border-input bg-background px-3 text-xs text-foreground"
                />
              </label>
            </div>
            <label className="block text-xs">
              <span className="font-medium text-muted-foreground">Message *</span>
              <textarea
                rows={3}
                required
                value={ticketDesc}
                onChange={(e) => setTicketDesc(e.target.value)}
                placeholder="Share your appointment token or delivery reference..."
                className="mt-1 w-full rounded-[8px] border border-input bg-background px-3 py-2 text-xs text-foreground"
              />
            </label>
            <Button type="submit" size="sm" className="btn-mayfly">
              <Send className="h-3.5 w-3.5" />
              <span>Submit Support Ticket</span>
            </Button>
          </form>

          <div className="space-y-2.5 lg:col-span-6">
            <h3 className="text-xs font-semibold text-foreground">
              Recent Support Tickets ({userTickets.length})
            </h3>
            {userTickets.length === 0 ? (
              <p className="rounded-[10px] border border-dashed border-border bg-surface/40 px-4 py-6 text-center text-xs text-muted-foreground">
                No open support tickets.
              </p>
            ) : (
              <div className="divide-y divide-border rounded-[10px] border border-border">
                {userTickets.slice(0, 4).map((t) => (
                  <div key={t.id} className="p-3 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-foreground">{t.subject}</span>
                      <span className="font-mono text-[11px] text-primary">{t.status}</span>
                    </div>
                    <p className="mt-0.5 text-[11px] text-muted-foreground">{t.description}</p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
