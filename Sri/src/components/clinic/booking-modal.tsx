import { useEffect, useMemo, useState } from "react";
import {
  AlertCircle,
  Calendar as CalendarIcon,
  CheckCircle2,
  Clock,
  CreditCard,
  Download,
  FileUp,
  Phone,
  PhoneCall,
  ShieldCheck,
  Timer,
  Trash2,
  Users,
  Video,
  X,
} from "lucide-react";
import {
  calculateAgeFromDob,
  clinicActions,
  DOCUMENT_CATEGORIES,
  EVENING_SLOTS,
  formatSlotRange,
  getIstTodayString,
  useClinicStore,
  type AppointmentEntity,
  type CallChannel,
  type DocumentCategory,
  type MedicalDocument,
  type UserAccount,
} from "@/lib/clinic-store";
import { usePatientProfile } from "@/lib/profile-context";
import { initiateRazorpayInvoicePayment } from "@/services/razorpay-payment-service";
import { Button } from "@/components/ui/button";
import {
  ChannelRadioCard,
  StorageGauge,
  UploadProgressBar,
} from "@/components/clinic/clinical-primitives";
import { cn } from "@/lib/utils";

interface BookingModalProps {
  open: boolean;
  activeUser: UserAccount | null;
  onClose: () => void;
  onOpenWorkspace?: () => void;
  onRequireSignIn: () => void;
  onBookingComplete?: (appointment: AppointmentEntity) => void;
}

interface PendingUpload {
  localId: string;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  category: DocumentCategory;
}

const MAX_FILE_BYTES = 10 * 1024 * 1024;
const MAX_FILES = 10;

function downloadIcsFile(appt: AppointmentEntity) {
  const startDt = `${appt.date.replace(/-/g, "")}T${appt.slotTime.replace(":", "")}00`;
  const [hhStr, mmStr] = appt.slotTime.split(":");
  const endMinutes = Number(hhStr) * 60 + Number(mmStr) + 15;
  const endHh = String(Math.floor(endMinutes / 60)).padStart(2, "0");
  const endMm = String(endMinutes % 60).padStart(2, "0");
  const endDt = `${appt.date.replace(/-/g, "")}T${endHh}${endMm}00`;

  const ics = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Sri Homoeo Care//Online Consultation//EN",
    "BEGIN:VEVENT",
    `UID:${appt.id}@srihomoeocare.in`,
    `DTSTART;TZID=Asia/Kolkata:${startDt}`,
    `DTEND;TZID=Asia/Kolkata:${endDt}`,
    `SUMMARY:Sri Homoeo Care Consultation (${appt.token})`,
    `DESCRIPTION:Online consultation with Dr. Sriindhuja C (BHMS, MSc Psychology). Channel: ${appt.callChannel}. Please keep your phone ready; doctor initiates call.`,
    "LOCATION:Online (WhatsApp / Phone)",
    "END:VEVENT",
    "END:VCALENDAR",
  ].join("\r\n");

  const blob = new Blob([ics], { type: "text/calendar;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `${appt.token}_${appt.date}.ics`;
  a.click();
  URL.revokeObjectURL(url);
}

function buildGoogleCalendarUrl(appt: AppointmentEntity): string {
  const start = new Date(`${appt.date}T${appt.slotTime}:00+05:30`);
  const end = new Date(start.getTime() + 15 * 60_000);
  const fmt = (d: Date) =>
    d
      .toISOString()
      .replace(/[-:]/g, "")
      .replace(/\.\d{3}Z$/, "Z");
  const params = new URLSearchParams({
    action: "TEMPLATE",
    text: `Sri Homoeo Care Online Consultation (${appt.token})`,
    dates: `${fmt(start)}/${fmt(end)}`,
    details: `Online consultation with Dr. Sriindhuja C (BHMS, MSc Psychology · Reg. 9496). Token: ${appt.token}.`,
    location: "Online (WhatsApp Video / Voice / Phone)",
  });
  return `https://calendar.google.com/calendar/render?${params.toString()}`;
}

export function BookingModal({
  open,
  activeUser,
  onClose,
  onOpenWorkspace,
  onRequireSignIn,
  onBookingComplete,
}: BookingModalProps) {
  const store = useClinicStore();
  const { bookingProfileId } = usePatientProfile();
  const todayIst = getIstTodayString(0);

  const [selectedDate, setSelectedDate] = useState(todayIst);
  const [selectedSlot, setSelectedSlot] = useState<string | null>(null);
  const [step, setStep] = useState<"slot" | "intake" | "confirmed">("slot");
  const [holdExpiredModal, setHoldExpiredModal] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState(300);

  // Profile Selection (Self or Linked Family Member)
  const [selectedProfileId, setSelectedProfileId] = useState<string>(
    bookingProfileId ?? activeUser?.id ?? "",
  );

  // Intake Form
  const [callChannel, setCallChannel] = useState<CallChannel>("whatsapp_video");
  const [reason, setReason] = useState("");
  const [symptoms, setSymptoms] = useState("");
  const [duration, setDuration] = useState("");
  const [medications, setMedications] = useState("");
  const [allergies, setAllergies] = useState("");
  const [patientNote, setPatientNote] = useState("");
  const [emergencyName, setEmergencyName] = useState("");
  const [emergencyRelation, setEmergencyRelation] = useState("");
  const [emergencyMobile, setEmergencyMobile] = useState("");

  // Medical Report Uploader (@forgeui/recordimport)
  const [uploadCategory, setUploadCategory] = useState<DocumentCategory>("Laboratory Reports");
  const [uploads, setUploads] = useState<PendingUpload[]>([]);
  const [uploadBusy, setUploadBusy] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [confirmedAppt, setConfirmedAppt] = useState<AppointmentEntity | null>(null);
  const [payingBooking, setPayingBooking] = useState(false);

  useEffect(() => {
    if (open) {
      setSelectedDate(todayIst);
      setSelectedSlot(null);
      setStep("slot");
      setHoldExpiredModal(false);
      setFormError(null);
      setConfirmedAppt(null);
      setSelectedProfileId(bookingProfileId ?? store.activeMinorProfileId ?? activeUser?.id ?? "");
      if (activeUser?.emergencyContact) {
        setEmergencyName(activeUser.emergencyContact.name);
        setEmergencyRelation(activeUser.emergencyContact.relationship);
        setEmergencyMobile(activeUser.emergencyContact.mobile);
      }
    }
  }, [open, activeUser, bookingProfileId, store.activeMinorProfileId, todayIst]);

  // Live 05:00 Slot Hold Countdown
  useEffect(() => {
    if (!open || step !== "intake" || !store.activeHold) return;
    const tick = () => {
      const remain = Math.max(0, Math.ceil((store.activeHold!.expiresAt - Date.now()) / 1000));
      setSecondsLeft(remain);
      if (remain <= 0) {
        clinicActions.releaseSlotHold();
        setHoldExpiredModal(true);
      }
    };
    tick();
    const id = window.setInterval(tick, 1000);
    return () => window.clearInterval(id);
  }, [open, step, store.activeHold]);

  // Generate 28-day IST Calendar Window
  const calendarDays = useMemo(() => {
    return Array.from({ length: 28 }, (_, idx) => {
      const dateStr = getIstTodayString(idx - 2);
      const isPast = dateStr < todayIst;
      const unavailable = store.unavailableDates.find((u) => u.date === dateStr);
      const apptTimes = store.appointments
        .filter((a) => a.date === dateStr && a.status !== "Cancelled")
        .map((a) => a.slotTime);
      const occupiedSet = new Set([...apptTimes, ...(store.occupiedSlotsByDate?.[dateStr] ?? [])]);
      const pausedSet = new Set(store.pausedSlotTimesByDate?.[dateStr] ?? []);
      const unavailableSlots = new Set([...occupiedSet, ...pausedSet]);
      const bookedCount = unavailableSlots.size;
      const isFull = bookedCount >= EVENING_SLOTS.length;
      const dObj = new Date(`${dateStr}T12:00:00+05:30`);
      return {
        dateStr,
        dayNum: dObj.getDate(),
        weekday: dObj.toLocaleDateString("en-IN", { weekday: "short", timeZone: "Asia/Kolkata" }),
        monthShort: dObj.toLocaleDateString("en-IN", { month: "short", timeZone: "Asia/Kolkata" }),
        isPast,
        unavailableReason: unavailable?.reason,
        bookedCount,
        isFull,
      };
    });
  }, [
    store.appointments,
    store.unavailableDates,
    store.occupiedSlotsByDate,
    store.pausedSlotTimesByDate,
    todayIst,
  ]);

  if (!open) return null;

  const selectedDayInfo = calendarDays.find((d) => d.dateStr === selectedDate);
  const pausedForSelectedDate = new Set(store.pausedSlotTimesByDate?.[selectedDate] ?? []);
  const takenSlots = new Set([
    ...store.appointments
      .filter((a) => a.date === selectedDate && a.status !== "Cancelled")
      .map((a) => a.slotTime),
    ...(store.occupiedSlotsByDate?.[selectedDate] ?? []),
    ...pausedForSelectedDate,
  ]);
  const allFull = takenSlots.size >= EVENING_SLOTS.length && !selectedDayInfo?.unavailableReason;

  const activeProfile = (() => {
    if (!activeUser) return null;
    if (selectedProfileId && selectedProfileId !== activeUser.id) {
      const minor = activeUser.minorProfiles.find((m) => m.id === selectedProfileId);
      if (minor) {
        return {
          id: minor.id,
          name: minor.fullName,
          age: calculateAgeFromDob(minor.dob),
          gender: minor.gender,
          isMinor: true,
        };
      }
    }
    return {
      id: activeUser.id,
      name: activeUser.fullName,
      age: calculateAgeFromDob(activeUser.dob),
      gender: activeUser.gender,
      isMinor: false,
    };
  })();

  const userWaitlistForDate = activeUser
    ? store.waitlist.filter((w) => w.date === selectedDate)
    : [];
  const myWaitlistIndex = activeProfile
    ? userWaitlistForDate.findIndex((w) => w.profileId === activeProfile.id)
    : -1;
  const myWaitlistEntry = myWaitlistIndex >= 0 ? userWaitlistForDate[myWaitlistIndex] : undefined;

  const handleLockSlotAndProceed = (slotTime: string) => {
    setFormError(null);
    if (!activeUser) {
      onRequireSignIn();
      return;
    }
    if (activeUser.role !== "patient") {
      setFormError("Only patient accounts can self-book online consultation slots.");
      return;
    }
    setSelectedSlot(slotTime);
    clinicActions.startSlotHold(selectedDate, slotTime, activeUser.id);
    setSecondsLeft(300);
    setStep("intake");
  };

  const handleFilePick = (e: React.ChangeEvent<HTMLInputElement>) => {
    setFormError(null);
    const files = Array.from(e.target.files ?? []);
    if (files.length === 0) return;
    if (uploads.length + files.length > MAX_FILES) {
      setFormError(`Maximum ${MAX_FILES} medical documents allowed per booking.`);
      return;
    }
    const valid: PendingUpload[] = [];
    for (const file of files) {
      const allowed =
        file.type === "application/pdf" || file.type === "image/jpeg" || file.type === "image/png";
      if (!allowed) {
        setFormError(`Unsupported file "${file.name}". Only PDF, JPG, and PNG files are accepted.`);
        return;
      }
      if (file.size > MAX_FILE_BYTES) {
        setFormError(`"${file.name}" exceeds the 10 MB per-file limit.`);
        return;
      }
      valid.push({
        localId: `up-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        fileName: file.name,
        mimeType: file.type,
        sizeBytes: file.size,
        category: uploadCategory,
      });
    }
    setUploadBusy(true);
    setTimeout(() => {
      setUploads((prev) => [...prev, ...valid]);
      setUploadBusy(false);
    }, 350);
    e.target.value = "";
  };

  const handleConfirmBooking = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    if (!activeUser || !activeProfile || !selectedSlot || payingBooking) return;
    if (!reason.trim() || !symptoms.trim() || !duration.trim()) {
      setFormError(
        "Please enter your consultation reason, primary symptoms, and symptom duration.",
      );
      return;
    }

    const consultationFeeInr = 250;
    setPayingBooking(true);
    try {
      const outcome = await initiateRazorpayInvoicePayment({
        amountInr: consultationFeeInr,
        category: "Consultation",
        referenceId: `BOOK-${activeProfile.id}-${selectedDate}-${selectedSlot}`,
        patientName: activeProfile.name,
        patientEmail: activeUser.email,
        patientContact: activeUser.mobile,
        token: "PENDING",
        description: `Consultation · ${selectedDate} (${formatSlotRange(selectedSlot)})`,
      });

      if (outcome.status === "dismissed") {
        setFormError(
          "Payment cancelled. Please complete the ₹250 consultation fee payment to receive your token.",
        );
        return;
      }

      if (outcome.status !== "verified_paid") {
        setFormError(outcome.message);
        return;
      }

      const docsToSave: Omit<MedicalDocument, "id" | "appointmentId" | "uploadedAt">[] =
        uploads.map((u) => ({
          patientUserId: activeUser.id,
          profileId: activeProfile.id,
          fileName: u.fileName,
          mimeType: u.mimeType,
          sizeBytes: u.sizeBytes,
          category: u.category,
          source: "patient_upload",
          previewNote: `Uploaded during intake for ${selectedDate} (${formatSlotRange(selectedSlot)})`,
        }));

      const res = clinicActions.bookAppointment({
        patientUserId: activeUser.id,
        profileId: activeProfile.id,
        patientName: activeProfile.name,
        patientAge: activeProfile.age,
        patientGender: activeProfile.gender,
        patientMobile: activeUser.mobile,
        patientEmail: activeUser.email,
        date: selectedDate,
        slotTime: selectedSlot,
        callChannel,
        reason: reason.trim(),
        symptoms: symptoms.trim(),
        duration: duration.trim(),
        currentMedications: medications.trim() || "None reported",
        allergies: allergies.trim() || "None known",
        ...(patientNote.trim() ? { patientNote: patientNote.trim() } : {}),
        ...(emergencyName.trim() && emergencyMobile.trim()
          ? {
              emergencyContact: {
                name: emergencyName.trim(),
                relationship: emergencyRelation.trim() || "Family",
                mobile: emergencyMobile.trim(),
              },
            }
          : {}),
        attachedDocuments: docsToSave,
      });

      if (!res.ok || !res.appointment) {
        setFormError(res.error ?? "Unable to confirm slot.");
        return;
      }

      clinicActions.recordVerifiedOnlinePayment({
        appointmentId: res.appointment.id,
        amount: consultationFeeInr,
        orderId: outcome.orderId,
        paymentId: outcome.paymentId,
      });

      setConfirmedAppt(res.appointment);
      setStep("confirmed");
      onBookingComplete?.(res.appointment);
    } finally {
      setPayingBooking(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="booking-modal-heading"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs"
    >
      <div className="animate-clinical-in relative max-h-[94vh] w-full max-w-3xl overflow-y-auto rounded-[10px] border border-border bg-card shadow-2xl">
        {/* Header */}
        <div className="sticky top-0 z-10 flex items-center justify-between gap-4 border-b border-border bg-card/95 px-6 py-4 backdrop-blur-xs">
          <div>
            <h2
              id="booking-modal-heading"
              className="font-display text-lg font-bold text-foreground"
            >
              Book 15-Minute Online Consultation
            </h2>
            <p className="text-xs text-muted-foreground">
              Dr. Sriindhuja C · Daily 6:00 PM – 8:00 PM IST · No prepayment required
            </p>
          </div>

          <div className="flex items-center gap-3">
            {step === "intake" && (
              <div className="inline-flex items-center gap-1.5 rounded-[8px] border border-primary/40 bg-accent px-3 py-1.5 text-xs font-semibold text-foreground">
                <Timer className="h-3.5 w-3.5 text-crimson" />
                <span className="tabular-clinical font-mono">
                  {String(Math.floor(secondsLeft / 60)).padStart(2, "0")}:
                  {String(secondsLeft % 60).padStart(2, "0")}
                </span>
                <span className="hidden text-muted-foreground sm:inline">slot hold</span>
              </div>
            )}
            <button
              type="button"
              onClick={() => {
                clinicActions.releaseSlotHold();
                onClose();
              }}
              aria-label="Close booking modal"
              className="inline-flex h-8 w-8 items-center justify-center rounded-[8px] border border-border bg-surface text-muted-foreground hover:text-foreground"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Hold Expired Interstitial */}
        {holdExpiredModal && (
          <div className="border-b border-crimson/35 bg-crimson/10 p-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-start gap-2.5">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-crimson" />
                <div>
                  <p className="text-sm font-semibold text-crimson">5-Minute Slot Hold Expired</p>
                  <p className="text-xs text-foreground">
                    Your temporary reservation was released back to the evening queue. Please pick
                    an available slot again.
                  </p>
                </div>
              </div>
              <Button
                size="sm"
                onClick={() => {
                  setHoldExpiredModal(false);
                  setSelectedSlot(null);
                  setStep("slot");
                }}
              >
                Choose Slot Again
              </Button>
            </div>
          </div>
        )}

        <div className="p-6">
          {/* ==================== STEP 1: IST CALENDAR & 8 EVENING SLOTS ==================== */}
          {step === "slot" && (
            <div className="space-y-6">
              {!activeUser && (
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-[10px] border border-primary/35 bg-accent/60 p-4 text-xs">
                  <p className="text-foreground">
                    Sign in or create a patient account to lock a 15-minute evening slot with a
                    5-minute reservation hold.
                  </p>
                  <Button size="sm" onClick={onRequireSignIn}>
                    Sign In / Register
                  </Button>
                </div>
              )}

              {/* Profile Selector for Self or Linked Family Members */}
              {activeUser &&
                activeUser.role === "patient" &&
                activeUser.minorProfiles.length > 0 && (
                  <div>
                    <p className="text-xs font-semibold text-foreground">
                      Booking For (Self or Family Member)
                    </p>
                    <div className="mt-2 flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => setSelectedProfileId(activeUser.id)}
                        className={cn(
                          "rounded-[10px] border px-3.5 py-2 text-xs font-semibold",
                          selectedProfileId === activeUser.id
                            ? "border-primary bg-accent text-foreground"
                            : "border-border bg-surface text-muted-foreground",
                        )}
                      >
                        {activeUser.fullName} (Self)
                      </button>
                      {activeUser.minorProfiles.map((m) => (
                        <button
                          key={m.id}
                          type="button"
                          onClick={() => setSelectedProfileId(m.id)}
                          className={cn(
                            "rounded-[10px] border px-3.5 py-2 text-xs font-semibold",
                            selectedProfileId === m.id
                              ? "border-primary bg-accent text-foreground"
                              : "border-border bg-surface text-muted-foreground",
                          )}
                        >
                          {m.fullName} ({m.relationship} · {calculateAgeFromDob(m.dob)}y)
                        </button>
                      ))}
                    </div>
                  </div>
                )}

              {/* Monthly IST Calendar Strip */}
              <div>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="inline-flex items-center gap-1.5 text-xs font-semibold text-foreground">
                    <CalendarIcon className="h-3.5 w-3.5 text-primary" />
                    <span>Select Consultation Date (IST)</span>
                  </p>
                  <div className="flex flex-wrap items-center gap-3 text-[11px] text-muted-foreground">
                    <span className="inline-flex items-center gap-1">
                      <span className="h-2.5 w-2.5 rounded-xs bg-primary" /> Available
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <span className="h-2.5 w-2.5 rounded-xs bg-crimson" /> Full / Unavailable
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <span className="h-2.5 w-2.5 rounded-xs bg-border" /> Past
                    </span>
                  </div>
                </div>

                <div className="mt-3 grid grid-cols-4 gap-2 sm:grid-cols-7">
                  {calendarDays.map((day) => {
                    const selected = day.dateStr === selectedDate;
                    const blocked = Boolean(day.unavailableReason);
                    return (
                      <button
                        key={day.dateStr}
                        type="button"
                        disabled={day.isPast}
                        onClick={() => {
                          setSelectedDate(day.dateStr);
                          setFormError(null);
                        }}
                        className={cn(
                          "flex flex-col items-center rounded-[10px] border px-2 py-2.5 text-center transition-colors",
                          day.isPast &&
                            "cursor-not-allowed border-border/50 bg-secondary/40 text-muted-foreground/50",
                          !day.isPast &&
                            selected &&
                            "border-primary bg-primary text-primary-foreground",
                          !day.isPast &&
                            !selected &&
                            (blocked || day.isFull) &&
                            "border-crimson/35 bg-crimson/8 text-foreground hover:border-crimson",
                          !day.isPast &&
                            !selected &&
                            !blocked &&
                            !day.isFull &&
                            "border-border bg-card text-foreground hover:border-primary/60",
                        )}
                      >
                        <span className="text-[10px] opacity-80">{day.weekday}</span>
                        <span className="tabular-clinical text-sm font-bold">{day.dayNum}</span>
                        <span className="text-[10px] opacity-80">
                          {blocked ? "Closed" : day.isFull ? "Full" : `${8 - day.bookedCount} left`}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Doctor Unavailable Notice */}
              {selectedDayInfo?.unavailableReason ? (
                <div className="rounded-[10px] border border-crimson/35 bg-crimson/10 p-5 text-sm">
                  <p className="font-semibold text-crimson">Doctor Unavailable on {selectedDate}</p>
                  <p className="mt-1 text-xs text-foreground">
                    {selectedDayInfo.unavailableReason}. Please select another evening date on the
                    IST calendar.
                  </p>
                </div>
              ) : (
                /* Strict 8 Evening Slots Grid */
                <div>
                  <div className="flex items-center justify-between">
                    <p className="inline-flex items-center gap-1.5 text-xs font-semibold text-foreground">
                      <Clock className="h-3.5 w-3.5 text-primary" />
                      <span>Evening Slots for {selectedDate} (6:00 PM – 8:00 PM IST)</span>
                    </p>
                    <span className="tabular-clinical text-xs text-muted-foreground">
                      {8 - takenSlots.size} / 8 available
                    </span>
                  </div>

                  <div className="mt-3 grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
                    {EVENING_SLOTS.map((slot) => {
                      const paused = pausedForSelectedDate.has(slot.time);
                      const booked = takenSlots.has(slot.time);
                      return (
                        <button
                          key={slot.time}
                          type="button"
                          disabled={booked}
                          onClick={() => handleLockSlotAndProceed(slot.time)}
                          className={cn(
                            "rounded-[10px] border p-3.5 text-left transition-all",
                            booked
                              ? "cursor-not-allowed border-border bg-secondary/50 text-muted-foreground line-through"
                              : "border-border bg-card hover:border-primary hover:bg-accent/55",
                          )}
                        >
                          <p className="tabular-clinical text-xs font-bold text-foreground">
                            {slot.label}
                          </p>
                          <p className="mt-1 text-[11px] text-muted-foreground">
                            {paused
                              ? "Paused by Clinic"
                              : booked
                                ? "Reserved (1/1)"
                                : "15-min slot · Hold 5m"}
                          </p>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Waiting List Panel when all 8 slots are full */}
              {allFull && activeUser && activeProfile && (
                <div className="rounded-[10px] border border-primary/40 bg-accent/60 p-5">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <p className="inline-flex items-center gap-1.5 text-sm font-bold text-foreground">
                        <Users className="h-4 w-4 text-primary" />
                        <span>All 8 Evening Slots Are Full — Join Waiting List</span>
                      </p>
                      <p className="mt-1 text-xs text-muted-foreground">
                        If a confirmed slot is cancelled, the next waiting patient gets a 15-minute
                        claim window via WhatsApp & in-app alert.
                      </p>
                    </div>
                    {myWaitlistEntry ? (
                      <div className="flex items-center gap-2">
                        <span className="tabular-clinical rounded-[8px] border border-primary/35 bg-card px-3 py-1.5 text-xs font-semibold text-primary">
                          Position #{myWaitlistIndex + 1}
                        </span>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => clinicActions.leaveWaitlist(myWaitlistEntry.id)}
                        >
                          Leave Waitlist
                        </Button>
                      </div>
                    ) : (
                      <Button
                        size="sm"
                        onClick={() =>
                          clinicActions.joinWaitlist(
                            selectedDate,
                            activeUser.id,
                            activeProfile.id,
                            activeProfile.name,
                          )
                        }
                      >
                        Join Waiting List
                      </Button>
                    )}
                  </div>
                </div>
              )}

              {formError && <p className="text-xs font-medium text-crimson">{formError}</p>}
            </div>
          )}

          {/* ==================== STEP 2: PRE-CONSULTATION INTAKE & REPORT UPLOAD ==================== */}
          {step === "intake" && selectedSlot && activeProfile && (
            <form onSubmit={handleConfirmBooking} className="space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-[10px] border border-border bg-surface px-4 py-3 text-xs">
                <div>
                  <span className="font-semibold text-foreground">{activeProfile.name}</span>
                  <span className="mx-2 text-muted-foreground">·</span>
                  <span className="tabular-clinical font-semibold text-primary">
                    {selectedDate} · {formatSlotRange(selectedSlot)}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    clinicActions.releaseSlotHold();
                    setStep("slot");
                  }}
                  className="font-semibold text-primary hover:underline"
                >
                  Change slot
                </button>
              </div>

              {/* Call Channel Radio Selection (young-horse-7) */}
              <div>
                <p className="text-xs font-semibold text-foreground">
                  Preferred Online Consultation Channel *
                </p>
                <p className="mt-0.5 text-[11px] text-muted-foreground">
                  Dr. Sriindhuja C will initiate your call at your slot time (maximum 2 call
                  attempts).
                </p>
                <div className="mt-2.5 grid gap-2.5 sm:grid-cols-3" role="radiogroup">
                  <ChannelRadioCard
                    selected={callChannel === "whatsapp_video"}
                    onSelect={() => setCallChannel("whatsapp_video")}
                    title="WhatsApp Video"
                    subtitle="Recommended for visual review"
                    icon={<Video className="h-4 w-4 text-primary" />}
                  />
                  <ChannelRadioCard
                    selected={callChannel === "whatsapp_voice"}
                    onSelect={() => setCallChannel("whatsapp_voice")}
                    title="WhatsApp Voice"
                    subtitle="Audio call on registered number"
                    icon={<PhoneCall className="h-4 w-4 text-primary" />}
                  />
                  <ChannelRadioCard
                    selected={callChannel === "cellular_phone"}
                    onSelect={() => setCallChannel("cellular_phone")}
                    title="Phone Call"
                    subtitle="Standard cellular voice call"
                    icon={<Phone className="h-4 w-4 text-primary" />}
                  />
                </div>
              </div>

              {/* Clinical Intake Fields */}
              <div className="grid gap-3.5 sm:grid-cols-2">
                <div className="sm:col-span-2">
                  <label
                    htmlFor="intake-reason"
                    className="block text-xs font-semibold text-foreground"
                  >
                    Primary Reason for Consultation *
                  </label>
                  <input
                    id="intake-reason"
                    type="text"
                    required
                    value={reason}
                    onChange={(e) => setReason(e.target.value)}
                    placeholder="e.g. Recurring migraine, skin flare-up, seasonal allergy, stress & sleep"
                    className="mt-1 h-10 w-full rounded-[10px] border border-input bg-background px-3 text-sm text-foreground focus:border-primary focus:outline-none"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label
                    htmlFor="intake-symptoms"
                    className="block text-xs font-semibold text-foreground"
                  >
                    Current Symptoms & Triggers *
                  </label>
                  <textarea
                    id="intake-symptoms"
                    rows={3}
                    required
                    value={symptoms}
                    onChange={(e) => setSymptoms(e.target.value)}
                    placeholder="Describe timing, aggravating factors, sleep/appetite changes…"
                    className="mt-1 w-full rounded-[10px] border border-input bg-background p-3 text-sm text-foreground focus:border-primary focus:outline-none"
                  />
                </div>

                <div>
                  <label
                    htmlFor="intake-duration"
                    className="block text-xs font-semibold text-foreground"
                  >
                    Symptom Duration *
                  </label>
                  <input
                    id="intake-duration"
                    type="text"
                    required
                    value={duration}
                    onChange={(e) => setDuration(e.target.value)}
                    placeholder="e.g. 2 weeks, 6 months, 2 years"
                    className="mt-1 h-10 w-full rounded-[10px] border border-input bg-background px-3 text-sm text-foreground"
                  />
                </div>

                <div>
                  <label
                    htmlFor="intake-meds"
                    className="block text-xs font-semibold text-foreground"
                  >
                    Current Medications
                  </label>
                  <input
                    id="intake-meds"
                    type="text"
                    value={medications}
                    onChange={(e) => setMedications(e.target.value)}
                    placeholder="Any ongoing prescriptions or supplements"
                    className="mt-1 h-10 w-full rounded-[10px] border border-input bg-background px-3 text-sm text-foreground"
                  />
                </div>

                <div>
                  <label
                    htmlFor="intake-allergies"
                    className="block text-xs font-semibold text-foreground"
                  >
                    Known Allergies
                  </label>
                  <input
                    id="intake-allergies"
                    type="text"
                    value={allergies}
                    onChange={(e) => setAllergies(e.target.value)}
                    placeholder="Food, dust, drug, or environmental sensitivities"
                    className="mt-1 h-10 w-full rounded-[10px] border border-input bg-background px-3 text-sm text-foreground"
                  />
                </div>

                <div>
                  <label
                    htmlFor="intake-note"
                    className="block text-xs font-semibold text-foreground"
                  >
                    Optional Note for Doctor
                  </label>
                  <input
                    id="intake-note"
                    type="text"
                    value={patientNote}
                    onChange={(e) => setPatientNote(e.target.value)}
                    placeholder="Preferred language or specific question"
                    className="mt-1 h-10 w-full rounded-[10px] border border-input bg-background px-3 text-sm text-foreground"
                  />
                </div>
              </div>

              {/* Optional Emergency Contact */}
              <div className="rounded-[10px] border border-border bg-surface p-4">
                <p className="text-xs font-semibold text-foreground">
                  Optional Emergency Contact (Private — Used Only for Urgent Safety Needs)
                </p>
                <div className="mt-2.5 grid gap-2.5 sm:grid-cols-3">
                  <input
                    type="text"
                    value={emergencyName}
                    onChange={(e) => setEmergencyName(e.target.value)}
                    placeholder="Contact Name"
                    className="h-9 rounded-[8px] border border-input bg-background px-3 text-xs text-foreground"
                  />
                  <input
                    type="text"
                    value={emergencyRelation}
                    onChange={(e) => setEmergencyRelation(e.target.value)}
                    placeholder="Relationship"
                    className="h-9 rounded-[8px] border border-input bg-background px-3 text-xs text-foreground"
                  />
                  <input
                    type="tel"
                    value={emergencyMobile}
                    onChange={(e) => setEmergencyMobile(e.target.value)}
                    placeholder="Mobile Number"
                    className="h-9 rounded-[8px] border border-input bg-background px-3 text-xs text-foreground"
                  />
                </div>
              </div>

              {/* Categorized Medical Report Uploader (@forgeui/recordimport) */}
              <div className="space-y-3 rounded-[10px] border border-border bg-surface p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="text-xs font-semibold text-foreground">
                      Upload Medical Reports (PDF, JPG, PNG · Max 10 MB/file · Up to 10 files)
                    </p>
                    <p className="text-[11px] text-muted-foreground">
                      Uploaded medical documents are retained securely for clinical continuity.
                    </p>
                  </div>
                  <select
                    aria-label="Document category"
                    value={uploadCategory}
                    onChange={(e) => setUploadCategory(e.target.value as DocumentCategory)}
                    className="h-9 rounded-[8px] border border-input bg-background px-2.5 text-xs text-foreground"
                  >
                    {DOCUMENT_CATEGORIES.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                </div>

                <label className="flex cursor-pointer items-center justify-center gap-2 rounded-[10px] border border-dashed border-primary/45 bg-card px-4 py-4 text-xs font-semibold text-foreground transition-colors hover:bg-accent/40">
                  <FileUp className="h-4 w-4 text-primary" />
                  <span>Select PDF / JPG / PNG Reports for “{uploadCategory}”</span>
                  <input
                    type="file"
                    accept=".pdf,image/jpeg,image/png"
                    multiple
                    onChange={handleFilePick}
                    className="sr-only"
                  />
                </label>

                <UploadProgressBar active={uploadBusy} />
                <StorageGauge
                  label="Attached Files"
                  current={uploads.length}
                  max={MAX_FILES}
                  unit="files"
                />

                {uploads.length > 0 && (
                  <ul className="space-y-1.5">
                    {uploads.map((u) => (
                      <li
                        key={u.localId}
                        className="flex items-center justify-between gap-2 rounded-[8px] border border-border bg-card px-3 py-2 text-xs"
                      >
                        <div className="min-w-0">
                          <p className="truncate font-medium text-foreground">{u.fileName}</p>
                          <p className="text-[11px] text-muted-foreground">
                            {u.category} · {(u.sizeBytes / 1024).toFixed(0)} KB
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            setUploads((prev) => prev.filter((item) => item.localId !== u.localId))
                          }
                          aria-label={`Remove ${u.fileName}`}
                          className="text-muted-foreground hover:text-crimson"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              {formError && (
                <p role="alert" className="text-xs font-medium text-crimson">
                  {formError}
                </p>
              )}

              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-4">
                <p className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
                  <ShieldCheck className="h-4 w-4 text-primary" />
                  <span>Consultation fee: ₹250 via Razorpay. Token issued upon payment.</span>
                </p>
                <Button type="submit" size="lg" disabled={holdExpiredModal || payingBooking}>
                  <CreditCard className="mr-2 h-4 w-4" />
                  {payingBooking ? "Processing Payment…" : "Pay ₹250 & Confirm Token"}
                </Button>
              </div>
            </form>
          )}

          {/* ==================== STEP 3: SEQUENTIAL SHC TOKEN CONFIRMATION ==================== */}
          {step === "confirmed" && confirmedAppt && (
            <div className="space-y-5 text-center">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-success-bg text-success">
                <CheckCircle2 className="h-6 w-6" />
              </div>

              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.14em] text-primary">
                  Online Consultation Confirmed
                </p>
                <p className="tabular-clinical mt-2 font-mono text-4xl font-bold tracking-tight text-foreground">
                  {confirmedAppt.token}
                </p>
                <p className="mt-2 text-sm text-muted-foreground">
                  {confirmedAppt.date} · {formatSlotRange(confirmedAppt.slotTime)} ·{" "}
                  <span className="font-medium text-foreground">{confirmedAppt.patientName}</span>
                </p>
              </div>

              <div className="mx-auto max-w-lg rounded-[10px] border border-border bg-surface p-4 text-left text-xs leading-relaxed text-muted-foreground">
                <p className="font-semibold text-foreground">What happens next?</p>
                <ul className="mt-2 list-disc space-y-1 pl-4">
                  <li>
                    Dr. Sriindhuja C will call you via{" "}
                    <strong className="text-foreground">
                      {confirmedAppt.callChannel.replace("_", " ")}
                    </strong>{" "}
                    at your scheduled slot time.
                  </li>
                  <li>
                    An automated SMS confirmation with Token{" "}
                    <strong className="font-mono text-foreground">{confirmedAppt.token}</strong> has
                    been triggered to{" "}
                    <strong className="tabular-clinical text-foreground">
                      {confirmedAppt.patientMobile}
                    </strong>{" "}
                    via the clinic SMS provider.
                  </li>
                  <li>
                    A 30-minute mobile push reminder is automatically scheduled for your device and
                    Patient Portal ahead of your IST slot.
                  </li>
                  <li>
                    You can reschedule (up to 2 times) or cancel up to 2 hours prior from your
                    Patient Workspace.
                  </li>
                </ul>
              </div>

              <div className="flex flex-wrap items-center justify-center gap-3">
                <Button variant="outline" onClick={() => downloadIcsFile(confirmedAppt)}>
                  <Download className="h-4 w-4 text-primary" />
                  <span>Download .ics Calendar</span>
                </Button>
                <a
                  href={buildGoogleCalendarUrl(confirmedAppt)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn-eagle-outline inline-flex h-10 items-center gap-2 rounded-[10px] border border-border bg-card px-4 text-sm font-semibold text-foreground"
                >
                  <CalendarIcon className="h-4 w-4 text-primary" />
                  <span>Add to Google Calendar</span>
                </a>
                <Button onClick={onOpenWorkspace ?? onClose}>Open Patient Workspace</Button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
