import { useMemo, useState } from "react";
import {
  Calendar,
  CalendarCheck2,
  CalendarPlus,
  Clock,
  ExternalLink,
  Phone,
  PhoneCall,
  Video,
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
  type AppointmentEntity,
  type CallChannel,
  type MinorProfile,
  type UserAccount,
} from "@/lib/clinic-store";
import { scheduleConsultationPushReminder } from "@/services/consultation-push-service";
import {
  triggerAppointmentConfirmationSms,
  type SmsConfirmationDispatchResponse,
} from "@/services/sms-booking-service";
import { cn } from "@/lib/utils";

interface BookConsultationCardProps {
  activeUser: UserAccount;
  activeMember: MinorProfile | null;
  profileLabel: string;
  locale: Locale;
  onOpenFullBookingModal: () => void;
  onBooked?: (appointment: AppointmentEntity) => void;
}

const CALL_CHANNEL_OPTIONS: {
  value: CallChannel;
  label: string;
  labelTa: string;
  icon: typeof Video;
}[] = [
  { value: "whatsapp_video", label: "WhatsApp Video", labelTa: "WhatsApp காணொளி", icon: Video },
  { value: "whatsapp_voice", label: "WhatsApp Voice", labelTa: "WhatsApp குரல்", icon: PhoneCall },
  { value: "cellular_phone", label: "Phone Call", labelTa: "தொலைபேசி", icon: Phone },
];

export function BookConsultationCard({
  activeUser,
  activeMember,
  profileLabel,
  locale,
  onOpenFullBookingModal,
  onBooked,
}: BookConsultationCardProps) {
  const isTa = locale === "ta";
  const store = useClinicStore();
  const todayIst = getIstTodayString(0);
  const maxDateIst = getIstTodayString(30);

  const [selectedDate, setSelectedDate] = useState<string>(() => getIstTodayString(1));
  const [selectedSlot, setSelectedSlot] = useState<string>("");
  const [callChannel, setCallChannel] = useState<CallChannel>("whatsapp_video");
  const [reason, setReason] = useState<string>("");
  const [lastBooked, setLastBooked] = useState<AppointmentEntity | null>(null);
  const [smsStatus, setSmsStatus] = useState<SmsConfirmationDispatchResponse | null>(null);

  // Quick 5-day date strip starting from today (IST)
  const quickDates = useMemo(() => {
    return [0, 1, 2, 3, 4].map((offset) => {
      const iso = getIstTodayString(offset);
      const dateObj = new Date(`${iso}T12:00:00+05:30`);
      const dayLabel =
        offset === 0
          ? isTa
            ? "இன்று"
            : "Today"
          : offset === 1
            ? isTa
              ? "நாளை"
              : "Tomorrow"
            : dateObj.toLocaleDateString("en-IN", { weekday: "short", timeZone: "Asia/Kolkata" });
      const shortDate = dateObj.toLocaleDateString("en-IN", {
        day: "numeric",
        month: "short",
        timeZone: "Asia/Kolkata",
      });
      const isUnavailable = store.unavailableDates.some((d) => d.date === iso);
      const bookedCount = store.appointments.filter(
        (a) => a.date === iso && a.status !== "Cancelled",
      ).length;
      return {
        iso,
        dayLabel,
        shortDate,
        isUnavailable,
        openCount: isUnavailable ? 0 : Math.max(0, EVENING_SLOTS.length - bookedCount),
      };
    });
  }, [store.appointments, store.unavailableDates, isTa]);

  const dateUnavailable = useMemo(
    () => store.unavailableDates.find((d) => d.date === selectedDate),
    [store.unavailableDates, selectedDate],
  );

  const slotAvailability = useMemo(() => {
    const taken = new Set(
      store.appointments
        .filter((a) => a.date === selectedDate && a.status !== "Cancelled")
        .map((a) => a.slotTime),
    );
    return EVENING_SLOTS.map((slot) => ({
      ...slot,
      available: !dateUnavailable && !taken.has(slot.time),
    }));
  }, [store.appointments, selectedDate, dateUnavailable]);

  const openSlotCount = slotAvailability.filter((s) => s.available).length;
  const effectiveSlot =
    slotAvailability.find((s) => s.time === selectedSlot && s.available)?.time ??
    slotAvailability.find((s) => s.available)?.time ??
    "";

  const handleQuickSchedule = (e: React.FormEvent) => {
    e.preventDefault();

    if (!selectedDate) {
      toast.error(isTa ? "தயவுசெய்து தேதியைத் தேர்ந்தெடுக்கவும்." : "Please pick a consultation date.");
      return;
    }

    if (dateUnavailable) {
      toast.error(
        isTa
          ? "இந்தத் தேதியில் மருத்துவர் கிடைக்கவில்லை. வேறு தேதியைத் தேர்ந்தெடுக்கவும்."
          : "Dr. Sriindhuja C is unavailable on this date. Please choose another date.",
      );
      return;
    }

    if (!effectiveSlot) {
      toast.error(
        isTa
          ? "இந்தத் தேதியில் அனைத்து நேரங்களும் நிரம்பியுள்ளன."
          : "All 8 evening slots are full for this date. Try the next evening.",
      );
      return;
    }

    const targetProfileId = activeMember ? activeMember.id : activeUser.id;
    const targetName = activeMember ? activeMember.fullName : activeUser.fullName;
    const targetAge = activeMember
      ? calculateAgeFromDob(activeMember.dob)
      : calculateAgeFromDob(activeUser.dob);
    const targetGender = activeMember ? activeMember.gender : activeUser.gender;
    const targetAllergies = activeMember?.knownAllergies ?? "None reported";
    const cleanReason =
      reason.trim() || (isTa ? "தொடர் ஹோமியோபதி ஆலோசனை" : "Constitutional Homoeopathic Follow-up");

    const res = clinicActions.bookAppointment({
      patientUserId: activeUser.id,
      profileId: targetProfileId,
      patientName: targetName,
      patientAge: targetAge,
      patientGender: targetGender,
      patientMobile: activeUser.mobile,
      patientEmail: activeUser.email,
      date: selectedDate,
      slotTime: effectiveSlot,
      callChannel,
      reason: cleanReason,
      symptoms: cleanReason,
      duration: "Ongoing follow-up",
      currentMedications: "As per clinic prescription",
      allergies: targetAllergies,
      attachedDocuments: [],
    });

    if (!res.ok || !res.appointment) {
      toast.error(res.error ?? "Unable to schedule this slot.");
      return;
    }

    setLastBooked(res.appointment);
    setSmsStatus(null);
    setReason("");
    void scheduleConsultationPushReminder(res.appointment);
    void triggerAppointmentConfirmationSms(res.appointment).then((smsRes) => {
      if (smsRes) setSmsStatus(smsRes);
    });
    toast.success(
      isTa
        ? `${res.appointment.token} முன்பதிவு உறுதிசெய்யப்பட்டது (${res.appointment.date} · ${formatSlotRange(res.appointment.slotTime)}).`
        : `Booked ${res.appointment.token} for ${targetName} on ${res.appointment.date} (${formatSlotRange(res.appointment.slotTime)}).`,
    );
    onBooked?.(res.appointment);
  };

  return (
    <section
      id="book-consultation-card"
      aria-label={isTa ? "ஆலோசனை முன்பதிவு" : "Book Consultation"}
      className="clinical-hairline-card p-5 sm:p-6"
    >
      {/* Header */}
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-start">
        <div className="min-w-0">
          <div className="flex items-center gap-2 text-xs font-semibold text-primary">
            <CalendarPlus className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>
              {isTa ? "நேரடி 15-நிமிட ஆன்லைன் முன்பதிவு" : "Instant 15-Min Online Scheduling"}
            </span>
          </div>
          <h2 className="mt-1 font-display text-lg font-bold text-foreground sm:text-xl">
            {isTa ? "ஆலோசனை முன்பதிவு" : "Book Consultation"}
          </h2>
          <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">
            {isTa
              ? `${profileLabel} சுயவிவரத்திற்கு தேதியைத் தேர்ந்தெடுத்து மாலை 6:00–8:00 IST நேரத்தை உறுதிசெய்யுங்கள்.`
              : `Pick a date and 15-minute evening slot (6:00–8:00 PM IST) for ${profileLabel}. Newly booked slots sync immediately to your dashboard.`}
          </p>
        </div>

        <button
          type="button"
          onClick={onOpenFullBookingModal}
          className="btn-eagle-outline inline-flex h-8 items-center gap-1.5 rounded-[8px] border border-border bg-card px-3 text-xs font-medium text-foreground whitespace-nowrap shrink-0 cursor-pointer"
        >
          <span>{isTa ? "முழு படிவம் & அறிக்கை இணைப்பு" : "Full Intake & Reports"}</span>
          <ExternalLink className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
        </button>
      </div>

      {/* Booking Form Grid */}
      <form onSubmit={handleQuickSchedule} className="mt-5 grid gap-5 lg:grid-cols-12">
        {/* Left 5 Cols: Date Picker + Quick IST Date Strip */}
        <div className="space-y-3 lg:col-span-5">
          <div>
            <label
              htmlFor="dashboard-booking-date"
              className="flex items-center justify-between text-xs font-semibold text-foreground"
            >
              <span className="inline-flex items-center gap-1.5">
                <Calendar className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
                <span>{isTa ? "ஆலோசனை தேதி (IST)" : "Select Date (IST)"}</span>
              </span>
              <span className="tabular-clinical font-mono text-[11px] font-medium text-muted-foreground">
                {openSlotCount}/8 {isTa ? "காலி" : "open"}
              </span>
            </label>
            <input
              id="dashboard-booking-date"
              type="date"
              min={todayIst}
              max={maxDateIst}
              value={selectedDate}
              onChange={(e) => {
                setSelectedDate(e.target.value);
                setSelectedSlot("");
              }}
              className="tabular-clinical mt-1.5 h-10 w-full rounded-[10px] border border-input bg-surface/70 px-3 text-sm font-medium text-foreground transition-colors focus:border-primary focus:bg-card focus:outline-none focus:ring-2 focus:ring-ring/40"
            />
          </div>

          {/* Quick 5-day IST date selector */}
          <div className="grid grid-cols-5 gap-1.5">
            {quickDates.map((d) => {
              const active = selectedDate === d.iso;
              return (
                <button
                  key={d.iso}
                  type="button"
                  onClick={() => {
                    setSelectedDate(d.iso);
                    setSelectedSlot("");
                  }}
                  className={cn(
                    "flex flex-col items-center rounded-[8px] border px-1.5 py-2 text-center transition-colors cursor-pointer",
                    active
                      ? "border-primary bg-accent/70 text-foreground"
                      : "border-border bg-surface/60 text-muted-foreground hover:border-primary/45 hover:text-foreground",
                  )}
                >
                  <span className="text-[10px] font-semibold leading-tight">{d.dayLabel}</span>
                  <span className="tabular-clinical mt-0.5 font-mono text-[11px] font-bold text-foreground">
                    {d.shortDate.split(" ")[0]}
                  </span>
                  <span
                    className={cn(
                      "tabular-clinical mt-0.5 font-mono text-[9px]",
                      d.openCount > 0 ? "text-success" : "text-crimson",
                    )}
                  >
                    {d.openCount > 0 ? `${d.openCount} open` : "Full"}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Consultation Reason */}
          <div>
            <label
              htmlFor="dashboard-booking-reason"
              className="block text-xs font-semibold text-foreground"
            >
              {isTa ? "ஆலோசனை காரணம் / அறிகுறி" : "Primary Focus / Symptom"}
            </label>
            <input
              id="dashboard-booking-reason"
              type="text"
              maxLength={140}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder={
                isTa
                  ? "எ.கா: தூக்கக் குறைபாடு, ஒற்றைத் தலைவலி தொடர் ஆலோசனை..."
                  : "e.g., Migraine follow-up, sleep review, skin flare check..."
              }
              className="mt-1.5 h-10 w-full rounded-[10px] border border-input bg-surface/70 px-3 text-xs text-foreground placeholder:text-muted-foreground/75 focus:border-primary focus:bg-card focus:outline-none focus:ring-2 focus:ring-ring/40 sm:text-sm"
            />
          </div>
        </div>

        {/* Right 7 Cols: 15-Min Evening Slot Picker + Channel + Submit */}
        <div className="flex flex-col justify-between gap-4 lg:col-span-7">
          <div>
            <div className="flex items-center justify-between text-xs font-semibold text-foreground">
              <span className="inline-flex items-center gap-1.5">
                <Clock className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
                <span>
                  {isTa
                    ? "மாலை 15-நிமிட நேரங்கள் (6:00–8:00 PM IST)"
                    : "Evening 15-Min Slots (6:00–8:00 PM IST)"}
                </span>
              </span>
              {dateUnavailable && (
                <span className="font-medium text-crimson">Doctor unavailable</span>
              )}
            </div>

            <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-4">
              {slotAvailability.map((slot) => {
                const isSelected = effectiveSlot === slot.time && slot.available;
                return (
                  <button
                    key={slot.time}
                    type="button"
                    disabled={!slot.available}
                    onClick={() => setSelectedSlot(slot.time)}
                    className={cn(
                      "tabular-clinical flex h-10 flex-col items-center justify-center rounded-[8px] border px-2 font-mono text-xs transition-colors",
                      !slot.available
                        ? "cursor-not-allowed border-border/60 bg-muted/60 text-muted-foreground/60 line-through"
                        : isSelected
                          ? "cursor-pointer border-primary bg-primary text-primary-foreground font-semibold shadow-xs"
                          : "cursor-pointer border-border bg-card text-foreground hover:border-primary/60 hover:bg-surface",
                    )}
                  >
                    <span>{slot.label.replace(" PM IST", " PM")}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Call Channel + Confirm Action */}
          <div className="flex flex-col gap-3 border-t border-border/80 pt-3.5 sm:flex-row sm:items-end sm:justify-between">
            <div className="space-y-1.5">
              <span className="block text-xs font-semibold text-foreground">
                {isTa ? "அழைப்பு முறை" : "Call Channel"}
              </span>
              <div className="flex flex-wrap items-center gap-1.5">
                {CALL_CHANNEL_OPTIONS.map(({ value, label, labelTa, icon: Icon }) => {
                  const active = callChannel === value;
                  return (
                    <button
                      key={value}
                      type="button"
                      onClick={() => setCallChannel(value)}
                      className={cn(
                        "inline-flex h-8 items-center gap-1.5 rounded-[8px] border px-2.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer",
                        active
                          ? "border-primary bg-accent/70 text-foreground font-semibold"
                          : "border-border bg-surface/60 text-muted-foreground hover:text-foreground",
                      )}
                    >
                      <Icon className={cn("h-3.5 w-3.5", active && "text-primary")} />
                      <span>{isTa ? labelTa : label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <button
              type="submit"
              disabled={!effectiveSlot || Boolean(dateUnavailable)}
              className="btn-mayfly inline-flex h-10 items-center justify-center gap-2 rounded-[10px] bg-primary px-5 text-xs font-semibold text-primary-foreground whitespace-nowrap shrink-0 cursor-pointer disabled:cursor-not-allowed disabled:opacity-55 sm:text-sm"
            >
              <CalendarCheck2 className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{isTa ? "ஆலோசனையை உறுதிசெய்" : "Schedule Consultation"}</span>
            </button>
          </div>
        </div>
      </form>

      {/* Instant Link Back to Patient Dashboard Upcoming Slots upon Booking */}
      {lastBooked && (
        <div className="mt-4 space-y-2 rounded-[10px] border border-success/40 bg-success-bg px-4 py-3 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2 text-foreground">
              <CalendarCheck2 className="h-4 w-4 shrink-0 text-success" aria-hidden="true" />
              <span className="font-semibold">
                {isTa ? "முன்பதிவு உறுதிசெய்யப்பட்டது:" : "Confirmed in Patient Dashboard:"}
              </span>
              <span className="tabular-clinical font-mono font-bold text-primary">
                {lastBooked.token}
              </span>
              <span aria-hidden="true">·</span>
              <span className="tabular-clinical">
                {lastBooked.date} · {formatSlotRange(lastBooked.slotTime)}
              </span>
            </div>
            <a
              href="#upcoming-consultations"
              className="font-semibold text-primary underline underline-offset-4 hover:opacity-80 whitespace-nowrap"
            >
              {isTa ? "வரவிருக்கும் நேரங்களைக் காண்க →" : "View in Upcoming Slots →"}
            </a>
          </div>
          {smsStatus && (
            <p className="border-t border-success/25 pt-2 text-[11px] text-foreground/85">
              <strong className="text-success">
                {smsStatus.delivered ? "SMS Sent:" : "Automated SMS Queued:"}
              </strong>{" "}
              Confirmation {smsStatus.delivered ? "delivered" : "prepared"} for{" "}
              <span className="tabular-clinical font-mono">{smsStatus.maskedRecipient}</span> (Ref{" "}
              <span className="font-mono">{smsStatus.messageId}</span>).
            </p>
          )}
        </div>
      )}
    </section>
  );
}
