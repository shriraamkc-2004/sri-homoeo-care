import { useMemo, useState } from "react";
import {
  AlertTriangle,
  CalendarOff,
  Clock3,
  Plus,
  RefreshCw,
  Search,
  ShieldAlert,
  UserCheck,
  Users,
  UserX,
  XCircle,
} from "lucide-react";
import { toast } from "sonner";
import type { Locale } from "@/lib/i18n";
import {
  calculateAgeFromDob,
  clinicActions,
  EVENING_SLOTS,
  formatSlotRange,
  getIstTodayString,
  useClinicStore,
  type CancellationReason,
  type UserAccount,
} from "@/lib/clinic-store";
import { PatientDemographics } from "@/components/clinic/patient-demographics";
import { getPatientInitials, usePatientPhoto } from "@/lib/patient-photos";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

/* -------------------------------------------------------------------------- */
/* 1. ADMIN SCHEDULE, EVENING ROSTER & EMERGENCY OVERRIDE PANEL               */
/* -------------------------------------------------------------------------- */

export function AdminSchedulePanel({ locale }: { locale: Locale }) {
  const store = useClinicStore();
  const isTa = locale === "ta";
  const todayIst = getIstTodayString(0);

  const [inspectDate, setInspectDate] = useState(todayIst);
  const [blockDate, setBlockDate] = useState(getIstTodayString(2));
  const [blockReason, setBlockReason] = useState("Clinic Holiday / Administrative Leave");

  const [emgName, setEmgName] = useState("");
  const [emgMobile, setEmgMobile] = useState("+91");
  const [emgAge, setEmgAge] = useState("32");
  const [emgSlot, setEmgSlot] = useState<string>("18:00");
  const [emgReason, setEmgReason] = useState("");

  const [rescheduleApptId, setRescheduleApptId] = useState<string | null>(null);
  const [rescheduleDate, setRescheduleDate] = useState(getIstTodayString(1));
  const [rescheduleSlot, setRescheduleSlot] = useState<string>("18:30");

  const dateAppointments = useMemo(
    () =>
      store.appointments
        .filter((a) => a.date === inspectDate)
        .sort((a, b) => a.slotTime.localeCompare(b.slotTime)),
    [store.appointments, inspectDate],
  );

  const isDateBlocked = useMemo(
    () => store.unavailableDates.some((d) => d.date === inspectDate),
    [store.unavailableDates, inspectDate],
  );

  const handleInsertEmergency = (e: React.FormEvent) => {
    e.preventDefault();
    if (!emgName.trim() || !emgReason.trim()) {
      toast.error("Enter patient name and urgent reason to insert SHC-EMG.");
      return;
    }
    clinicActions.insertEmergencySlot({
      patientName: emgName.trim(),
      patientMobile: emgMobile.trim() || "+919800000000",
      patientAge: Math.max(1, Number(emgAge) || 30),
      date: inspectDate,
      slotTime: emgSlot,
      reason: emgReason.trim(),
      actorRole: "admin",
    });
    toast.success("Emergency Token SHC-EMG Inserted", {
      description: `${emgName.trim()} added on ${inspectDate} (${formatSlotRange(emgSlot)}).`,
    });
    setEmgName("");
    setEmgMobile("+91");
    setEmgReason("");
  };

  return (
    <div className="space-y-6">
      {/* 8-Slot Evening Roster Inspector */}
      <section className="clinical-hairline-card p-5 sm:p-6 space-y-5">
        <div className="flex flex-col gap-3 border-b border-border pb-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="font-display text-lg font-bold text-foreground">
              {isTa
                ? "மாலை ஆலோசனை அட்டவணை கட்டுப்பாடு"
                : "Evening Consultation Roster (6:00 – 8:00 PM IST)"}
            </h2>
            <p className="text-xs text-muted-foreground">
              Inspect booked tokens, reschedule appointments, or cancel slots on behalf of clinic
              operations.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <input
              type="date"
              value={inspectDate}
              onChange={(e) => setInspectDate(e.target.value)}
              className="h-9 rounded-[8px] border border-input bg-background px-3 text-xs text-foreground"
            />
            {isDateBlocked && (
              <span className="text-xs font-semibold text-crimson">Date Blocked</span>
            )}
          </div>
        </div>

        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {EVENING_SLOTS.map((slot) => {
            const booked = dateAppointments.find(
              (a) => a.slotTime === slot.time && a.status !== "Cancelled",
            );
            const isMoving = booked && rescheduleApptId === booked.id;

            return (
              <div
                key={slot.time}
                className={cn(
                  "rounded-[10px] border p-3.5 space-y-2.5",
                  booked ? "border-primary/40 bg-accent/25" : "border-border bg-surface/40",
                )}
              >
                <div className="tabular-clinical flex items-center justify-between text-xs">
                  <span className="font-mono font-semibold text-foreground">{slot.label}</span>
                  <span
                    className={
                      booked ? "font-mono font-bold text-primary" : "text-muted-foreground"
                    }
                  >
                    {booked ? booked.token : "Open"}
                  </span>
                </div>

                {booked ? (
                  <div className="space-y-2 text-xs">
                    <div>
                      <p className="font-semibold text-foreground">{booked.patientName}</p>
                      <p className="tabular-clinical text-[11px] text-muted-foreground">
                        {booked.status} · {booked.patientMobile}
                      </p>
                      <p className="mt-0.5 line-clamp-1 text-[11px] text-muted-foreground">
                        {booked.reason}
                      </p>
                    </div>

                    {booked.status !== "Completed" && booked.status !== "Prescription Ready" && (
                      <div className="flex flex-wrap items-center gap-1.5 pt-1">
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          onClick={() => {
                            if (isMoving) {
                              setRescheduleApptId(null);
                            } else {
                              setRescheduleApptId(booked.id);
                              setRescheduleDate(booked.date);
                              setRescheduleSlot(booked.slotTime);
                            }
                          }}
                          className="h-7 px-2 text-[11px] whitespace-nowrap"
                        >
                          <RefreshCw className="h-3 w-3 text-primary" />
                          <span>Move</span>
                        </Button>
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          onClick={() => {
                            const reason: CancellationReason = "Unavailable at time";
                            clinicActions.cancelAppointment(
                              booked.id,
                              reason,
                              "Cancelled via Admin Operations Console",
                            );
                            toast.warning(`Cancelled ${booked.token} (${booked.patientName}).`);
                          }}
                          className="h-7 px-2 text-[11px] text-crimson hover:text-crimson whitespace-nowrap"
                        >
                          <XCircle className="h-3 w-3" />
                          <span>Cancel</span>
                        </Button>
                      </div>
                    )}

                    {isMoving && (
                      <div className="space-y-2 rounded-[8px] border border-border bg-card p-2.5">
                        <input
                          type="date"
                          min={todayIst}
                          value={rescheduleDate}
                          onChange={(e) => setRescheduleDate(e.target.value)}
                          className="h-7 w-full rounded-[6px] border border-input bg-background px-2 text-[11px]"
                        />
                        <select
                          value={rescheduleSlot}
                          onChange={(e) => setRescheduleSlot(e.target.value)}
                          className="h-7 w-full rounded-[6px] border border-input bg-background px-2 text-[11px]"
                        >
                          {EVENING_SLOTS.map((s) => (
                            <option key={s.time} value={s.time}>
                              {s.label}
                            </option>
                          ))}
                        </select>
                        <Button
                          type="button"
                          size="sm"
                          onClick={() => {
                            const res = clinicActions.rescheduleAppointment(
                              booked.id,
                              rescheduleDate,
                              rescheduleSlot,
                              "Unavailable at time",
                              "admin",
                            );
                            if (!res.ok) {
                              toast.error(res.error ?? "Unable to move slot.");
                              return;
                            }
                            setRescheduleApptId(null);
                            toast.success(
                              `Moved ${booked.patientName} to ${rescheduleDate} ${rescheduleSlot}`,
                            );
                          }}
                          className="btn-mayfly h-7 w-full text-[11px]"
                        >
                          Confirm Move
                        </Button>
                      </div>
                    )}
                  </div>
                ) : (
                  <p className="text-[11px] text-muted-foreground">Available for online booking</p>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* Emergency Override + Blocked Dates Split */}
      <div className="grid gap-6 xl:grid-cols-2 items-stretch">
        {/* Insert Emergency Override Slot (SHC-EMG) */}
        <section className="clinical-hairline-card p-5 sm:p-6 space-y-4">
          <div className="border-b border-border pb-3">
            <h3 className="font-display text-base font-bold text-foreground">
              Insert Emergency Consultation Token (SHC-EMG)
            </h3>
            <p className="text-xs text-muted-foreground">
              Add an urgent priority slot directly onto {inspectDate} even when regular slots are
              full.
            </p>
          </div>

          <form onSubmit={handleInsertEmergency} className="space-y-3 text-xs">
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="space-y-1">
                <span className="font-medium text-foreground">Patient Full Name</span>
                <input
                  type="text"
                  required
                  value={emgName}
                  onChange={(e) => setEmgName(e.target.value)}
                  placeholder="Full name"
                  className="h-9 w-full rounded-[8px] border border-input bg-background px-3 text-xs"
                />
              </label>
              <label className="space-y-1">
                <span className="font-medium text-foreground">Mobile / WhatsApp</span>
                <input
                  type="tel"
                  required
                  value={emgMobile}
                  onChange={(e) => setEmgMobile(e.target.value)}
                  placeholder="+91 98765 43210"
                  className="h-9 w-full rounded-[8px] border border-input bg-background px-3 font-mono text-xs"
                />
              </label>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <label className="space-y-1">
                <span className="font-medium text-foreground">Age (Years)</span>
                <input
                  type="number"
                  min={1}
                  max={110}
                  value={emgAge}
                  onChange={(e) => setEmgAge(e.target.value)}
                  className="h-9 w-full rounded-[8px] border border-input bg-background px-3 text-xs"
                />
              </label>
              <label className="space-y-1">
                <span className="font-medium text-foreground">Target Evening Slot</span>
                <select
                  value={emgSlot}
                  onChange={(e) => setEmgSlot(e.target.value)}
                  className="h-9 w-full rounded-[8px] border border-input bg-background px-3 text-xs"
                >
                  {EVENING_SLOTS.map((s) => (
                    <option key={s.time} value={s.time}>
                      {s.label}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <label className="block space-y-1">
              <span className="font-medium text-foreground">Urgent Reason / Chief Complaint</span>
              <input
                type="text"
                required
                value={emgReason}
                onChange={(e) => setEmgReason(e.target.value)}
                placeholder="e.g. Acute high fever / pediatric earache"
                className="h-9 w-full rounded-[8px] border border-input bg-background px-3 text-xs"
              />
            </label>

            <Button type="submit" size="sm" className="btn-mayfly whitespace-nowrap">
              <Plus className="h-3.5 w-3.5" />
              <span>Insert SHC-EMG on {inspectDate}</span>
            </Button>
          </form>
        </section>

        {/* Clinic Leave / Blocked Dates & Evening Waitlist */}
        <section className="clinical-hairline-card p-5 sm:p-6 space-y-5">
          <div className="border-b border-border pb-3">
            <h3 className="font-display text-base font-bold text-foreground">
              Clinic Availability &amp; Blocked Dates
            </h3>
            <p className="text-xs text-muted-foreground">
              Close or reopen online evening booking dates and monitor the waitlist.
            </p>
          </div>

          <div className="flex flex-col gap-2 sm:flex-row">
            <input
              type="date"
              min={todayIst}
              value={blockDate}
              onChange={(e) => setBlockDate(e.target.value)}
              className="h-9 rounded-[8px] border border-input bg-background px-2.5 text-xs"
            />
            <input
              type="text"
              value={blockReason}
              onChange={(e) => setBlockReason(e.target.value)}
              placeholder="Reason (e.g. Clinic Holiday)"
              className="h-9 flex-1 rounded-[8px] border border-input bg-background px-3 text-xs"
            />
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => {
                if (!blockDate) return;
                clinicActions.toggleUnavailableDate(blockDate, blockReason, "admin");
                toast.success(`Updated clinic availability for ${blockDate}`);
              }}
              className="h-9 whitespace-nowrap shrink-0"
            >
              <CalendarOff className="h-3.5 w-3.5 text-primary" />
              <span>Block / Unblock</span>
            </Button>
          </div>

          <div className="space-y-2 text-xs">
            <p className="font-semibold text-foreground">
              Blocked Dates ({store.unavailableDates.length})
            </p>
            {store.unavailableDates.length === 0 ? (
              <p className="text-muted-foreground">All upcoming evening dates are open.</p>
            ) : (
              <div className="divide-y divide-border rounded-[8px] border border-border">
                {store.unavailableDates.map((d) => (
                  <div key={d.date} className="flex items-center justify-between gap-2 px-3 py-2">
                    <span className="tabular-clinical">
                      <strong className="font-mono text-foreground">{d.date}</strong> · {d.reason} (
                      {d.setBy})
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        clinicActions.toggleUnavailableDate(d.date, d.reason, "admin");
                        toast.info(`Reopened ${d.date}`);
                      }}
                      className="text-primary hover:underline cursor-pointer"
                    >
                      Reopen
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="space-y-2 border-t border-border pt-4 text-xs">
            <p className="flex items-center gap-1.5 font-semibold text-foreground">
              <Clock3 className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
              <span>Evening Waitlist ({store.waitlist.length})</span>
            </p>
            {store.waitlist.length === 0 ? (
              <p className="text-muted-foreground">No patients currently on the waitlist.</p>
            ) : (
              <div className="divide-y divide-border rounded-[8px] border border-border">
                {store.waitlist.map((w) => (
                  <div key={w.id} className="flex items-center justify-between gap-2 px-3 py-2">
                    <div>
                      <p className="font-medium text-foreground">{w.patientName}</p>
                      <p className="tabular-clinical font-mono text-[11px] text-muted-foreground">
                        {w.date} · Joined{" "}
                        {new Date(w.joinedAt).toLocaleTimeString("en-IN", {
                          hour: "2-digit",
                          minute: "2-digit",
                        })}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        clinicActions.leaveWaitlist(w.id);
                        toast.info(`Removed ${w.patientName} from waitlist`);
                      }}
                      className="text-xs font-medium text-muted-foreground hover:text-crimson cursor-pointer"
                    >
                      Remove
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* 2. ADMIN PATIENTS & ACCOUNTS DIRECTORY (STRICTLY EXCLUDES PRIVATE NOTES)   */
/* -------------------------------------------------------------------------- */

function PatientThumb({ patientId, fullName }: { patientId: string; fullName: string }) {
  const photo = usePatientPhoto(patientId);
  return (
    <div className="h-10 w-10 shrink-0 overflow-hidden rounded-[8px] border border-border bg-surface">
      {photo ? (
        <img
          src={photo.dataUrl}
          alt={`${fullName} profile`}
          className="h-full w-full object-cover"
        />
      ) : (
        <div className="flex h-full w-full items-center justify-center bg-accent/55 font-display text-xs font-bold text-primary">
          {getPatientInitials(fullName)}
        </div>
      )}
    </div>
  );
}

interface AdminPatientsPanelProps {
  adminUser: UserAccount;
  locale: Locale;
  focusedPatientId?: string | null;
}

export function AdminPatientsPanel({
  adminUser,
  locale,
  focusedPatientId,
}: AdminPatientsPanelProps) {
  const store = useClinicStore();
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | "active" | "deactivated">("all");
  const [selectedUserId, setSelectedUserId] = useState<string | null>(focusedPatientId ?? null);

  const patientAccounts = useMemo(
    () => store.users.filter((u) => u.role === "patient"),
    [store.users],
  );

  const filteredAccounts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const qDigits = searchQuery.replace(/\D/g, "");
    return patientAccounts.filter((u) => {
      if (statusFilter === "active" && u.deactivated) return false;
      if (statusFilter === "deactivated" && !u.deactivated) return false;
      if (!q) return true;
      const phoneMatch = qDigits.length >= 3 && u.mobile.replace(/\D/g, "").includes(qDigits);
      const dependentMatch = u.minorProfiles.some((m) => m.fullName.toLowerCase().includes(q));
      return (
        u.fullName.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q) ||
        u.mobile.toLowerCase().includes(q) ||
        phoneMatch ||
        dependentMatch
      );
    });
  }, [patientAccounts, searchQuery, statusFilter]);

  const effectiveSelectedId =
    selectedUserId ?? focusedPatientId ?? filteredAccounts[0]?.id ?? patientAccounts[0]?.id ?? null;

  const selectedPatient = useMemo(
    () => patientAccounts.find((u) => u.id === effectiveSelectedId) ?? null,
    [patientAccounts, effectiveSelectedId],
  );

  const selectedPatientAppointments = useMemo(() => {
    if (!selectedPatient) return [];
    return store.appointments
      .filter((a) => a.patientUserId === selectedPatient.id)
      .sort((a, b) => `${b.date}T${b.slotTime}`.localeCompare(`${a.date}T${a.slotTime}`));
  }, [store.appointments, selectedPatient]);

  const selectedPatientDeliveries = useMemo(() => {
    if (!selectedPatient) return [];
    return store.deliveries.filter((d) => d.patientUserId === selectedPatient.id);
  }, [store.deliveries, selectedPatient]);

  return (
    <div className="space-y-6">
      <div className="grid gap-6 xl:grid-cols-12 items-start">
        {/* Patient Accounts Directory */}
        <section className="clinical-hairline-card p-5 space-y-4 xl:col-span-5">
          <div className="space-y-2 border-b border-border pb-3">
            <h2 className="font-display text-base font-bold text-foreground">
              Registered Patient Accounts ({patientAccounts.length})
            </h2>
            <div className="relative">
              <Search
                className="pointer-events-none absolute top-2.5 left-3 h-3.5 w-3.5 text-muted-foreground"
                aria-hidden="true"
              />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Filter by name, phone, email, or dependent..."
                className="h-9 w-full rounded-[8px] border border-input bg-background pr-3 pl-9 text-xs text-foreground"
              />
            </div>
            <div className="inline-flex items-center gap-1 rounded-[8px] border border-border bg-secondary/60 p-1">
              {(
                [
                  ["all", "All"],
                  ["active", "Active"],
                  ["deactivated", "Deactivated"],
                ] as const
              ).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setStatusFilter(key)}
                  className={cn(
                    "rounded-[6px] px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer",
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

          {filteredAccounts.length === 0 ? (
            <p className="py-8 text-center text-xs text-muted-foreground">
              No patient accounts match this filter.
            </p>
          ) : (
            <div className="divide-y divide-border">
              {filteredAccounts.map((patient) => {
                const active = selectedPatient?.id === patient.id;
                const age = calculateAgeFromDob(patient.dob);
                return (
                  <button
                    key={patient.id}
                    type="button"
                    onClick={() => setSelectedUserId(patient.id)}
                    className={cn(
                      "flex w-full items-center gap-3 py-3 text-left transition-colors cursor-pointer",
                      active ? "bg-accent/35 px-2.5 -mx-2.5 rounded-[8px]" : "hover:bg-surface/60",
                    )}
                  >
                    <PatientThumb patientId={patient.id} fullName={patient.fullName} />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="truncate font-display text-sm font-bold text-foreground">
                          {patient.fullName}
                        </span>
                        <span
                          className={cn(
                            "text-[11px] font-semibold shrink-0",
                            patient.deactivated
                              ? "text-crimson"
                              : "text-emerald-700 dark:text-emerald-400",
                          )}
                        >
                          {patient.deactivated ? "Deactivated" : "Active"}
                        </span>
                      </div>
                      <p className="tabular-clinical truncate text-[11px] text-muted-foreground">
                        {age}y · {patient.gender} · {patient.mobile}
                      </p>
                      <p className="tabular-clinical text-[11px] text-muted-foreground">
                        {patient.minorProfiles.length} linked family · No-shows:{" "}
                        {patient.noShowCount}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </section>

        {/* Non-Private Account Details Inspector */}
        <section className="clinical-hairline-card p-5 sm:p-6 space-y-5 xl:col-span-7">
          {selectedPatient ? (
            <>
              <div className="flex flex-col gap-3 border-b border-border pb-4 sm:flex-row sm:items-start sm:justify-between">
                <div className="flex items-start gap-3">
                  <PatientThumb
                    patientId={selectedPatient.id}
                    fullName={selectedPatient.fullName}
                  />
                  <div className="space-y-1">
                    <div className="tabular-clinical flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                      <span className="font-mono font-semibold text-primary">
                        {selectedPatient.id}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span
                        className={
                          selectedPatient.deactivated
                            ? "font-semibold text-crimson"
                            : "font-semibold text-emerald-700 dark:text-emerald-400"
                        }
                      >
                        {selectedPatient.deactivated ? "Deactivated Account" : "Active Account"}
                      </span>
                    </div>
                    <h3 className="font-display text-lg font-bold text-foreground">
                      {selectedPatient.fullName}
                    </h3>
                    <p className="tabular-clinical text-xs text-muted-foreground">
                      Age: {calculateAgeFromDob(selectedPatient.dob)} yrs (DOB:{" "}
                      {selectedPatient.dob}) · Gender: {selectedPatient.gender} ·{" "}
                      {selectedPatient.mobile} · {selectedPatient.email}
                    </p>
                  </div>
                </div>

                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    clinicActions.togglePatientAccountStatus(selectedPatient.id);
                    toast.info(
                      selectedPatient.deactivated
                        ? `Reactivated ${selectedPatient.fullName}`
                        : `Deactivated ${selectedPatient.fullName}`,
                    );
                  }}
                  className={cn(
                    "whitespace-nowrap shrink-0",
                    selectedPatient.deactivated
                      ? "text-emerald-700 dark:text-emerald-400"
                      : "text-crimson hover:text-crimson",
                  )}
                >
                  {selectedPatient.deactivated ? (
                    <>
                      <UserCheck className="h-3.5 w-3.5" />
                      <span>Reactivate Account</span>
                    </>
                  ) : (
                    <>
                      <UserX className="h-3.5 w-3.5" />
                      <span>Deactivate Account</span>
                    </>
                  )}
                </Button>
              </div>

              {/* Clinical Privacy Notice */}
              <div className="flex items-center gap-2 text-xs text-muted-foreground">
                <ShieldAlert className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
                <span>
                  Admin view is restricted to operational metadata, appointments, billing, and
                  deliveries. Private doctor clinical notes remain strictly isolated.
                </span>
              </div>

              {/* Linked Family Profiles */}
              <div className="space-y-2">
                <h4 className="flex items-center gap-1.5 text-xs font-semibold text-foreground">
                  <Users className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
                  <span>Linked Family Profiles ({selectedPatient.minorProfiles.length})</span>
                </h4>
                {selectedPatient.minorProfiles.length === 0 ? (
                  <p className="text-xs text-muted-foreground">No linked family dependents.</p>
                ) : (
                  <div className="divide-y divide-border rounded-[8px] border border-border text-xs">
                    {selectedPatient.minorProfiles.map((dep) => (
                      <div
                        key={dep.id}
                        className="flex flex-wrap items-center justify-between gap-2 px-3 py-2"
                      >
                        <div>
                          <span className="font-semibold text-foreground">{dep.fullName}</span>
                          <span className="mx-1.5 text-muted-foreground">·</span>
                          <span className="text-muted-foreground">{dep.relationship}</span>
                        </div>
                        <span className="tabular-clinical text-muted-foreground">
                          {calculateAgeFromDob(dep.dob)} yrs · {dep.gender} · DOB {dep.dob}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Consultation & Fee History */}
              <div className="space-y-2">
                <h4 className="text-xs font-semibold text-foreground">
                  Consultation &amp; Billing History ({selectedPatientAppointments.length})
                </h4>
                {selectedPatientAppointments.length === 0 ? (
                  <p className="text-xs text-muted-foreground">No appointments booked yet.</p>
                ) : (
                  <div className="divide-y divide-border rounded-[8px] border border-border text-xs">
                    {selectedPatientAppointments.slice(0, 5).map((appt) => (
                      <div
                        key={appt.id}
                        className="flex flex-wrap items-center justify-between gap-2 px-3 py-2"
                      >
                        <div className="min-w-0">
                          <span className="font-mono font-semibold text-primary">{appt.token}</span>
                          <span className="mx-1.5 text-muted-foreground">·</span>
                          <span className="font-medium text-foreground">{appt.patientName}</span>
                          <span className="mx-1.5 text-muted-foreground">·</span>
                          <span className="tabular-clinical text-muted-foreground">
                            {appt.date} {formatSlotRange(appt.slotTime)}
                          </span>
                        </div>
                        <span className="tabular-clinical text-muted-foreground">
                          {appt.status} · ₹{appt.consultationFeeAmount} (
                          {appt.consultationFeeStatus})
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Delivery Orders Summary */}
              {selectedPatientDeliveries.length > 0 && (
                <div className="space-y-2">
                  <h4 className="text-xs font-semibold text-foreground">
                    Pharmacy Deliveries ({selectedPatientDeliveries.length})
                  </h4>
                  <div className="divide-y divide-border rounded-[8px] border border-border text-xs">
                    {selectedPatientDeliveries.map((del) => (
                      <div
                        key={del.id}
                        className="flex flex-wrap items-center justify-between gap-2 px-3 py-2"
                      >
                        <span>
                          <strong className="font-mono text-primary">{del.token}</strong> ·{" "}
                          {del.stage}
                        </span>
                        <span className="tabular-clinical font-mono text-muted-foreground">
                          ₹{del.totalAmount} · {del.trackingNumber ?? "Tracking pending"}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {selectedPatient.noShowCount > 0 && (
                <p className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-700 dark:text-amber-400">
                  <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>
                    Account has {selectedPatient.noShowCount} recorded no-show consultation(s).
                  </span>
                </p>
              )}
            </>
          ) : (
            <p className="py-10 text-center text-xs text-muted-foreground">
              Select a patient account from the directory to inspect operational records.
            </p>
          )}
        </section>
      </div>

      {/* Clinic-Wide Demographics Doughnut Chart + Admin/Clinician Profile Photo Assignment */}
      <PatientDemographics
        activeUser={adminUser}
        locale={locale}
        selectedPatientId={selectedPatient?.id}
        selectedPatientName={selectedPatient?.fullName}
        selectedPatientAge={selectedPatient ? calculateAgeFromDob(selectedPatient.dob) : undefined}
        selectedPatientGender={selectedPatient?.gender}
      />
    </div>
  );
}
