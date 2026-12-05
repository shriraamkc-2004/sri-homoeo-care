import { useState } from "react";
import { Download, Laptop, Save, ShieldCheck, Trash2 } from "lucide-react";
import { toast } from "sonner";
import type { Locale } from "@/lib/i18n";
import {
  clinicActions,
  formatSlotRange,
  getIstTodayString,
  useClinicStore,
  type UserAccount,
} from "@/lib/clinic-store";
import { TactileSwitch } from "@/components/clinic/clinical-primitives";
import { Button } from "@/components/ui/button";

interface DoctorProfileSettingsProps {
  doctor: UserAccount;
  locale: Locale;
  onChangeLocale: (locale: Locale) => void;
}

function escapeCsvCell(value: string | number | undefined | null): string {
  const str = String(value ?? "");
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function downloadCsvFile(filename: string, headers: string[], rows: (string | number)[][]) {
  const csvContent = [
    headers.map(escapeCsvCell).join(","),
    ...rows.map((r) => r.map(escapeCsvCell).join(",")),
  ].join("\n");

  const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function DoctorProfileSettings({
  doctor,
  locale,
  onChangeLocale,
}: DoctorProfileSettingsProps) {
  const store = useClinicStore();
  const isTa = locale === "ta";

  const [fullName, setFullName] = useState(doctor.fullName);
  const [occupation, setOccupation] = useState(
    doctor.occupation ?? "Consultant Homoeopath · BHMS, MSc (Psychology)",
  );
  const [mobile, setMobile] = useState(doctor.mobile);
  const [email, setEmail] = useState(doctor.email);
  const [preferredLanguage, setPreferredLanguage] = useState<"en" | "ta">(doctor.preferredLanguage);

  const handleSaveProfile = (e: React.FormEvent) => {
    e.preventDefault();
    if (!fullName.trim()) {
      toast.error("Clinician name cannot be empty.");
      return;
    }
    clinicActions.updateUserProfile(doctor.id, {
      fullName: fullName.trim(),
      occupation: occupation.trim(),
      mobile: mobile.trim(),
      email: email.trim().toLowerCase(),
      preferredLanguage,
    });
    if (preferredLanguage !== locale) {
      onChangeLocale(preferredLanguage);
    }
    toast.success("Doctor Profile Updated", {
      description: "Credentials, contact details, and workspace language saved.",
    });
  };

  const handleExportRosterCsv = () => {
    const today = getIstTodayString(0);
    const headers = [
      "Token",
      "Date (IST)",
      "Slot",
      "Patient Name",
      "Age",
      "Gender",
      "Mobile",
      "Channel",
      "Status",
      "Reason",
      "Prescriptions Count",
    ];
    const rows = store.appointments.map((a) => [
      a.token,
      a.date,
      formatSlotRange(a.slotTime),
      a.patientName,
      a.patientAge,
      a.patientGender,
      a.patientMobile,
      a.callChannel,
      a.status,
      a.reason,
      a.prescriptions.length,
    ]);
    downloadCsvFile(`SriHomoeoCare_Consultation_Roster_${today}.csv`, headers, rows);
    toast.success("Consultation Roster CSV Exported", {
      description: `${rows.length} appointments exported (private clinical notes excluded).`,
    });
  };

  return (
    <div className="space-y-6">
      {/* Top 2-Column Split: Clinician Credentials + Notification Channels */}
      <div className="grid gap-6 lg:grid-cols-12 items-start">
        <section className="clinical-hairline-card p-5 sm:p-6 space-y-5 lg:col-span-7">
          <div className="border-b border-border pb-4">
            <h2 className="font-display text-lg font-bold text-foreground">
              {isTa ? "மருத்துவர் சுயவிவரம் & தகுதிகள்" : "Clinician Profile & Credentials"}
            </h2>
            <p className="mt-0.5 text-xs text-muted-foreground">
              Registered Classical Homoeopathy Desk · Reg. No: 9496 · Evening Hours 6:00–8:00 PM
              IST.
            </p>
          </div>

          <form onSubmit={handleSaveProfile} className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="block text-xs">
                <span className="font-semibold text-foreground">Clinician Display Name *</span>
                <input
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  className="mt-1 h-9 w-full rounded-[8px] border border-input bg-background px-3 text-xs text-foreground focus:border-primary focus:outline-none"
                />
              </label>

              <label className="block text-xs">
                <span className="font-semibold text-foreground">Medical Registration Number</span>
                <input
                  type="text"
                  readOnly
                  value="Reg. No: 9496 (Verified)"
                  className="tabular-clinical mt-1 h-9 w-full rounded-[8px] border border-border bg-secondary/50 px-3 font-mono text-xs text-muted-foreground"
                />
              </label>

              <label className="block text-xs sm:col-span-2">
                <span className="font-semibold text-foreground">
                  Qualifications &amp; Specialization
                </span>
                <input
                  type="text"
                  value={occupation}
                  onChange={(e) => setOccupation(e.target.value)}
                  className="mt-1 h-9 w-full rounded-[8px] border border-input bg-background px-3 text-xs text-foreground focus:border-primary focus:outline-none"
                />
              </label>

              <label className="block text-xs">
                <span className="font-semibold text-foreground">Clinic WhatsApp / Mobile</span>
                <input
                  type="tel"
                  value={mobile}
                  onChange={(e) => setMobile(e.target.value)}
                  className="tabular-clinical mt-1 h-9 w-full rounded-[8px] border border-input bg-background px-3 font-mono text-xs text-foreground focus:border-primary focus:outline-none"
                />
              </label>

              <label className="block text-xs">
                <span className="font-semibold text-foreground">Clinical Email</span>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="mt-1 h-9 w-full rounded-[8px] border border-input bg-background px-3 text-xs text-foreground focus:border-primary focus:outline-none"
                />
              </label>

              <label className="block text-xs">
                <span className="font-semibold text-foreground">Preferred Console Language</span>
                <select
                  value={preferredLanguage}
                  onChange={(e) => setPreferredLanguage(e.target.value as "en" | "ta")}
                  className="mt-1 h-9 w-full rounded-[8px] border border-input bg-background px-2.5 text-xs text-foreground focus:border-primary focus:outline-none"
                >
                  <option value="en">English</option>
                  <option value="ta">தமிழ் (Tamil)</option>
                </select>
              </label>
            </div>

            <div className="flex justify-end pt-2">
              <Button type="submit" size="sm" className="btn-mayfly whitespace-nowrap">
                <Save className="h-3.5 w-3.5" />
                <span>Save Clinician Profile</span>
              </Button>
            </div>
          </form>
        </section>

        <section className="clinical-hairline-card p-5 sm:p-6 space-y-4 lg:col-span-5">
          <div className="border-b border-border pb-3">
            <h3 className="font-display text-base font-bold text-foreground">
              Alert &amp; Dispatch Channels
            </h3>
            <p className="mt-0.5 text-xs text-muted-foreground">
              Control how new bookings, medication refill alerts, and queue updates notify you.
            </p>
          </div>

          <div className="divide-y divide-border">
            <TactileSwitch
              checked={doctor.notificationPrefs.whatsapp}
              onChange={(val) =>
                clinicActions.updateNotificationPrefs(doctor.id, { whatsapp: val })
              }
              label="WhatsApp Clinical Alerts"
              description="Instant evening booking and patient arrival pings."
            />
            <TactileSwitch
              checked={doctor.notificationPrefs.sms}
              onChange={(val) => clinicActions.updateNotificationPrefs(doctor.id, { sms: val })}
              label="SMS Fallback Notifications"
              description="Triggered via configured SMS provider when offline."
            />
            <TactileSwitch
              checked={doctor.notificationPrefs.email}
              onChange={(val) => clinicActions.updateNotificationPrefs(doctor.id, { email: val })}
              label="Email Daily Roster Summary"
              description="Evening appointment manifest & refill summary."
            />
            <TactileSwitch
              checked={doctor.notificationPrefs.inApp}
              onChange={(val) => clinicActions.updateNotificationPrefs(doctor.id, { inApp: val })}
              label="In-App Refill & Queue Bell"
              description="Real-time alerts inside the Doctor Clinical Console."
            />
          </div>
        </section>
      </div>

      {/* Clinical Data Exports & Workstation Sessions */}
      <div className="grid gap-6 lg:grid-cols-2 items-start">
        <section className="clinical-hairline-card p-5 sm:p-6 space-y-4">
          <div className="border-b border-border pb-3">
            <h3 className="font-display text-base font-bold text-foreground">
              Clinical Consultation Exports
            </h3>
            <p className="mt-0.5 text-xs text-muted-foreground">
              Export your clinical consultation roster for practice review. Private doctor notes are
              strictly excluded; financial fee ledgers are exported from the Admin Console.
            </p>
          </div>

          <div className="space-y-3">
            <div className="flex items-center justify-between gap-3 rounded-[8px] border border-border bg-surface/50 p-3.5">
              <div>
                <p className="text-xs font-semibold text-foreground">
                  Complete Consultation Roster (CSV)
                </p>
                <p className="tabular-clinical text-[11px] text-muted-foreground">
                  {store.appointments.length} total appointments · tokens, dates, slots, statuses
                </p>
              </div>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={handleExportRosterCsv}
                className="whitespace-nowrap shrink-0"
              >
                <Download className="h-3.5 w-3.5 text-primary" />
                <span>Export CSV</span>
              </Button>
            </div>
          </div>
        </section>

        <section className="clinical-hairline-card p-5 sm:p-6 space-y-4">
          <div className="flex items-center justify-between gap-2 border-b border-border pb-3">
            <div>
              <h3 className="font-display text-base font-bold text-foreground">
                Active Clinician Workstations
              </h3>
              <p className="mt-0.5 text-xs text-muted-foreground">
                Manage trusted browsers with access to isolated patient case rubrics.
              </p>
            </div>
            {doctor.trustedDevices.length > 1 && (
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => {
                  clinicActions.revokeAllOtherDevices(doctor.id);
                  toast.success("All other clinician sessions revoked.");
                }}
                className="h-8 text-xs whitespace-nowrap"
              >
                Sign Out Others
              </Button>
            )}
          </div>

          <div className="divide-y divide-border text-xs">
            {doctor.trustedDevices.map((dev) => (
              <div
                key={dev.id}
                className="flex items-center justify-between gap-3 py-3 first:pt-0 last:pb-0"
              >
                <div className="flex items-start gap-2.5 min-w-0">
                  <Laptop className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                  <div className="min-w-0">
                    <p className="font-semibold text-foreground">
                      {dev.deviceName}{" "}
                      {dev.isCurrent && (
                        <span className="ml-1 font-normal text-success">· Current session</span>
                      )}
                    </p>
                    <p className="tabular-clinical text-[11px] text-muted-foreground">
                      {dev.browser} · {dev.location} ·{" "}
                      {new Date(dev.lastActiveAt).toLocaleString("en-IN")}
                    </p>
                  </div>
                </div>

                {!dev.isCurrent ? (
                  <button
                    type="button"
                    onClick={() => {
                      clinicActions.revokeDevice(doctor.id, dev.id);
                      toast.success(`Revoked session on ${dev.deviceName}.`);
                    }}
                    className="inline-flex items-center gap-1 font-medium text-crimson hover:underline whitespace-nowrap"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    <span>Revoke</span>
                  </button>
                ) : (
                  <ShieldCheck className="h-4 w-4 shrink-0 text-success" aria-label="Verified" />
                )}
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
