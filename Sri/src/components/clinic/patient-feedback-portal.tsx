import { useEffect, useMemo, useState } from "react";
import {
  Calendar,
  CheckCircle2,
  Edit3,
  Lock,
  MessageSquareHeart,
  Send,
  ShieldCheck,
  Star,
} from "lucide-react";
import { toast } from "sonner";
import type { Locale } from "@/lib/i18n";
import { clinicActions, formatSlotRange, type AppointmentEntity } from "@/lib/clinic-store";
import { Button } from "@/components/ui/button";
import { EmptyStateCard } from "@/components/clinic/clinical-primitives";
import { cn } from "@/lib/utils";

interface PatientFeedbackPortalProps {
  appointments: AppointmentEntity[];
  profileLabel: string;
  locale: Locale;
  onOpenBooking?: () => void;
}

const FEEDBACK_HIGHLIGHTS = [
  "Attentive Listening",
  "Clear Remedy Plan",
  "Punctual Evening Slot",
  "Gentle Constitutional Approach",
  "Smooth Call Quality",
  "Helpful Follow-Up Guidance",
] as const;

const RATING_LABELS: Record<number, { en: string; ta: string }> = {
  1: { en: "Needs Attention", ta: "மேம்பாடு தேவை" },
  2: { en: "Fair", ta: "சராசரி" },
  3: { en: "Good", ta: "நல்லது" },
  4: { en: "Very Good", ta: "மிக நல்லது" },
  5: { en: "Exceptional Care", ta: "சிறப்பான கவனிப்பு" },
};

function StarRatingInput({
  label,
  helper,
  value,
  onChange,
  locale,
}: {
  label: string;
  helper: string;
  value: number;
  onChange: (next: number) => void;
  locale: Locale;
}) {
  const [hovered, setHovered] = useState<number | null>(null);
  const displayValue = hovered ?? value;
  const ratingCopy = RATING_LABELS[displayValue] ?? RATING_LABELS[5]!;

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <div>
          <span className="block text-xs font-semibold text-foreground">{label}</span>
          <span className="text-[11px] text-muted-foreground">{helper}</span>
        </div>
        <span className="tabular-clinical font-mono text-xs font-semibold text-primary">
          {displayValue}/5 · {locale === "ta" ? ratingCopy.ta : ratingCopy.en}
        </span>
      </div>

      <div
        role="radiogroup"
        aria-label={label}
        className="flex items-center gap-1.5"
        onMouseLeave={() => setHovered(null)}
      >
        {[1, 2, 3, 4, 5].map((star) => {
          const active = star <= displayValue;
          return (
            <button
              key={star}
              type="button"
              role="radio"
              aria-checked={value === star}
              aria-label={`${star} out of 5 stars`}
              onMouseEnter={() => setHovered(star)}
              onClick={() => onChange(star)}
              className={cn(
                "inline-flex h-10 w-10 items-center justify-center rounded-[8px] border transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                active
                  ? "border-primary/50 bg-accent/65 text-primary"
                  : "border-border bg-background text-muted-foreground hover:border-primary/40 hover:text-foreground",
              )}
            >
              <Star
                className={cn("h-4.5 w-4.5 transition-transform", active && "fill-primary")}
                aria-hidden="true"
              />
            </button>
          );
        })}
      </div>
    </div>
  );
}

export function PatientFeedbackPortal({
  appointments,
  profileLabel,
  locale,
  onOpenBooking,
}: PatientFeedbackPortalProps) {
  const isTa = locale === "ta";

  // Eligible consultations for post-consultation feedback (strictly this patient's completed visits)
  const completedConsultations = useMemo(
    () =>
      appointments
        .filter((a) => a.status === "Completed" || a.status === "Prescription Ready")
        .sort((a, b) => `${b.date}T${b.slotTime}`.localeCompare(`${a.date}T${a.slotTime}`)),
    [appointments],
  );

  const awaitingReviewCount = useMemo(
    () => completedConsultations.filter((a) => !a.feedback).length,
    [completedConsultations],
  );

  // Default to the most recent consultation awaiting feedback, otherwise the latest completed one
  const defaultAppointmentId = useMemo(() => {
    const unreviewed = completedConsultations.find((a) => !a.feedback);
    return unreviewed?.id ?? completedConsultations[0]?.id ?? null;
  }, [completedConsultations]);

  const [selectedApptId, setSelectedApptId] = useState<string | null>(defaultAppointmentId);
  const [editingSubmitted, setEditingSubmitted] = useState(false);

  const selectedAppt = useMemo(
    () =>
      completedConsultations.find((a) => a.id === selectedApptId) ??
      completedConsultations[0] ??
      null,
    [completedConsultations, selectedApptId],
  );

  const [consultationRating, setConsultationRating] = useState<number>(5);
  const [platformRating, setPlatformRating] = useState<number>(5);
  const [selectedHighlights, setSelectedHighlights] = useState<string[]>([]);
  const [comment, setComment] = useState("");
  const [formError, setFormError] = useState<string | null>(null);

  // Sync draft form when user selects a different consultation
  useEffect(() => {
    if (!selectedAppt) return;
    if (selectedAppt.feedback) {
      setConsultationRating(selectedAppt.feedback.consultationRating);
      setPlatformRating(selectedAppt.feedback.platformRating);
      setSelectedHighlights(selectedAppt.feedback.highlights ?? []);
      setComment(selectedAppt.feedback.comment);
      setEditingSubmitted(false);
    } else {
      setConsultationRating(5);
      setPlatformRating(5);
      setSelectedHighlights([]);
      setComment("");
      setEditingSubmitted(true);
    }
    setFormError(null);
  }, [selectedAppt]);

  const toggleHighlight = (label: string) => {
    setSelectedHighlights((prev) =>
      prev.includes(label) ? prev.filter((item) => item !== label) : [...prev, label],
    );
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedAppt) return;
    const trimmed = comment.trim();
    if (trimmed.length < 10) {
      setFormError(
        isTa
          ? "தயவுசெய்து குறைந்தது 10 எழுத்துகள் கொண்ட கருத்தை எழுதவும்."
          : "Please share at least a brief note (10+ characters) about your consultation experience.",
      );
      return;
    }

    const isUpdate = Boolean(selectedAppt.feedback);
    clinicActions.submitFeedback(
      selectedAppt.id,
      consultationRating,
      platformRating,
      trimmed,
      selectedHighlights,
    );
    setFormError(null);
    setEditingSubmitted(false);

    toast.success(
      isTa
        ? "உங்கள் தனிப்பட்ட கருத்து மருத்துவருக்கு அனுப்பப்பட்டது"
        : isUpdate
          ? "Confidential Feedback Updated"
          : "Confidential Feedback Submitted",
      {
        description: isTa
          ? `${selectedAppt.token} · மருத்துவர் ஸ்ரீஇந்துஜாவுக்கு மட்டுமே தெரியும்.`
          : `${selectedAppt.token} · Delivered privately to Dr. Sriindhuja C inside the restricted Admin Feedback Vault.`,
      },
    );
  };

  return (
    <section
      id="patient-feedback-portal"
      aria-label={isTa ? "நோயாளி கருத்துப் போர்டல்" : "Patient Feedback Portal"}
      className="clinical-hairline-card p-5 sm:p-6 space-y-5"
    >
      {/* Section Header */}
      <div className="flex flex-col gap-3 border-b border-border pb-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0">
          <p className="text-xs text-muted-foreground">
            {profileLabel} ·{" "}
            {isTa
              ? "மருத்துவருக்கு மட்டுமே தெரியும் தனிப்பட்ட கருத்து"
              : "Private Post-Consultation Review"}
          </p>
          <h2 className="mt-0.5 flex items-center gap-2 font-display text-lg font-bold text-foreground sm:text-xl">
            <MessageSquareHeart className="h-5 w-5 text-primary shrink-0" aria-hidden="true" />
            <span>{isTa ? "நோயாளி கருத்துப் போர்டல்" : "Patient Feedback Portal"}</span>
          </h2>
        </div>

        <div className="tabular-clinical flex flex-wrap items-center gap-2 text-xs text-muted-foreground shrink-0">
          <span>
            {completedConsultations.length}{" "}
            {isTa
              ? "முடிந்த ஆலோசனைகள்"
              : completedConsultations.length === 1
                ? "completed visit"
                : "completed visits"}
          </span>
          <span aria-hidden="true">·</span>
          <span
            className={
              awaitingReviewCount > 0 ? "font-semibold text-primary" : "text-success font-medium"
            }
          >
            {awaitingReviewCount > 0
              ? isTa
                ? `${awaitingReviewCount} கருத்து நிலுவையில்`
                : `${awaitingReviewCount} awaiting review`
              : isTa
                ? "அனைத்தும் பதிவு செய்யப்பட்டது"
                : "All consultations reviewed"}
          </span>
        </div>
      </div>

      {/* Doctor-Only Confidentiality Assurance Strip */}
      <div className="flex items-start gap-3 rounded-[10px] border border-primary/30 bg-surface/75 p-3.5 text-xs">
        <Lock className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
        <div className="space-y-0.5 leading-relaxed">
          <p className="font-semibold text-foreground">
            {isTa
              ? "மருத்துவர்-மட்டும் ரகசிய மதிப்பாய்வு"
              : "Strictly Confidential — Visible Only to Dr. Sriindhuja C"}
          </p>
          <p className="text-muted-foreground">
            {isTa
              ? "இங்கே நீங்கள் சமர்ப்பிக்கும் மதிப்பாய்வுகள் மருத்துவர் ஸ்ரீஇந்துஜா சி அவர்களுக்கு மட்டுமே நிர்வாகப் பலகையில் (Admin Dashboard) காட்டப்படும். பொது இணையதளத்திலோ பிற நோயாளிகளுக்கோ ஒருபோதும் வெளியிடப்படாது."
              : "Reviews submitted here are encrypted in the Doctor-Only Feedback Vault inside the Admin Dashboard and can only be viewed by Dr. Sriindhuja C. They are never published publicly or shared with other patients or non-doctor staff."}
          </p>
        </div>
      </div>

      {completedConsultations.length === 0 ? (
        <EmptyStateCard
          icon={<MessageSquareHeart className="h-5 w-5" />}
          title={isTa ? "மதிப்பாய்வு செய்ய முடிந்த ஆலோசனைகள் இல்லை" : "No completed consultations yet"}
          description={
            isTa
              ? "உங்கள் ஆலோசனை முடிந்து மருந்துச் சீட்டு தயாரானதும், இங்கே மருத்துவருக்குத் தனிப்பட்ட முறையில் கருத்தைப் பகிரலாம்."
              : "Once your online evening consultation with Dr. Sriindhuja C is completed, you can share confidential feedback directly with her here."
          }
          action={
            onOpenBooking ? (
              <Button size="sm" onClick={onOpenBooking} className="btn-mayfly">
                <Calendar className="h-3.5 w-3.5" />
                <span>{isTa ? "ஆலோசனை முன்பதிவு" : "Book Evening Consultation"}</span>
              </Button>
            ) : undefined
          }
        />
      ) : (
        <div className="grid gap-6 lg:grid-cols-12 items-start">
          {/* Left 5 Columns: Select Completed Consultation */}
          <div className="space-y-2.5 lg:col-span-5">
            <p className="text-xs font-semibold text-foreground">
              {isTa ? "1. ஆலோசனையைத் தேர்ந்தெடுக்கவும்" : "1. Select a Completed Consultation"}
            </p>
            <div className="divide-y divide-border rounded-[10px] border border-border bg-card overflow-hidden">
              {completedConsultations.map((appt) => {
                const isSelected = selectedAppt?.id === appt.id;
                const hasFeedback = Boolean(appt.feedback);
                return (
                  <button
                    key={appt.id}
                    type="button"
                    onClick={() => setSelectedApptId(appt.id)}
                    aria-pressed={isSelected}
                    className={cn(
                      "flex w-full flex-col gap-1 p-3.5 text-left transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring",
                      isSelected ? "bg-accent/55" : "hover:bg-surface/70",
                    )}
                  >
                    <div className="tabular-clinical flex flex-wrap items-center justify-between gap-2 text-xs">
                      <span className="font-mono font-bold text-primary">{appt.token}</span>
                      <span
                        className={cn(
                          "font-medium",
                          hasFeedback ? "text-success" : "text-amber-700 dark:text-amber-400",
                        )}
                      >
                        {hasFeedback
                          ? isTa
                            ? "சமர்ப்பிக்கப்பட்டது"
                            : "Review Submitted"
                          : isTa
                            ? "கருத்து நிலுவையில்"
                            : "Awaiting Review"}
                      </span>
                    </div>

                    <p className="text-xs font-semibold text-foreground line-clamp-1">
                      {appt.reason}
                    </p>

                    <div className="tabular-clinical flex flex-wrap items-center gap-1.5 text-[11px] text-muted-foreground">
                      <span>{appt.date}</span>
                      <span aria-hidden="true">·</span>
                      <span>{formatSlotRange(appt.slotTime)}</span>
                      <span aria-hidden="true">·</span>
                      <span>{appt.patientName}</span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Right 7 Columns: Review Submission Form or Submitted Receipt */}
          <div className="lg:col-span-7">
            {selectedAppt && selectedAppt.feedback && !editingSubmitted ? (
              <div className="space-y-4 rounded-[10px] border border-border bg-surface/55 p-5">
                <div className="flex flex-wrap items-start justify-between gap-3 border-b border-border pb-3.5">
                  <div className="space-y-1">
                    <div className="flex items-center gap-1.5 text-xs font-semibold text-success">
                      <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                      <span>
                        {isTa
                          ? "மருத்துவருக்குத் தனிப்பட்ட முறையில் அனுப்பப்பட்டது"
                          : "Submitted Privately to Dr. Sriindhuja C"}
                      </span>
                    </div>
                    <p className="tabular-clinical text-xs text-muted-foreground">
                      {selectedAppt.token} · {selectedAppt.date} · Submitted{" "}
                      {new Date(selectedAppt.feedback.submittedAt).toLocaleDateString("en-IN", {
                        timeZone: "Asia/Kolkata",
                        day: "numeric",
                        month: "short",
                        year: "numeric",
                      })}
                    </p>
                  </div>

                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => setEditingSubmitted(true)}
                    className="h-8 px-3 text-xs whitespace-nowrap"
                  >
                    <Edit3 className="h-3.5 w-3.5 text-primary" />
                    <span>{isTa ? "கருத்தைத் திருத்து" : "Edit Your Review"}</span>
                  </Button>
                </div>

                <div className="grid gap-3 sm:grid-cols-2 text-xs">
                  <div className="rounded-[8px] border border-border bg-card p-3">
                    <span className="text-muted-foreground">Consultation Care</span>
                    <p className="tabular-clinical mt-1 flex items-center gap-1.5 font-mono text-sm font-bold text-foreground">
                      <Star className="h-4 w-4 fill-primary text-primary" aria-hidden="true" />
                      <span>{selectedAppt.feedback.consultationRating} / 5</span>
                    </p>
                  </div>
                  <div className="rounded-[8px] border border-border bg-card p-3">
                    <span className="text-muted-foreground">Online Clinic Experience</span>
                    <p className="tabular-clinical mt-1 flex items-center gap-1.5 font-mono text-sm font-bold text-foreground">
                      <Star className="h-4 w-4 fill-primary text-primary" aria-hidden="true" />
                      <span>{selectedAppt.feedback.platformRating} / 5</span>
                    </p>
                  </div>
                </div>

                {selectedAppt.feedback.highlights &&
                  selectedAppt.feedback.highlights.length > 0 && (
                    <p className="text-xs text-muted-foreground">
                      <strong className="text-foreground">Highlights:</strong>{" "}
                      {selectedAppt.feedback.highlights.join(" · ")}
                    </p>
                  )}

                <div className="rounded-[8px] border border-border bg-card p-3.5 text-xs">
                  <span className="block font-semibold text-foreground">Your Private Note</span>
                  <p className="mt-1.5 leading-relaxed text-muted-foreground">
                    {selectedAppt.feedback.comment}
                  </p>
                </div>

                <p className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
                  <ShieldCheck className="h-3.5 w-3.5 text-primary shrink-0" aria-hidden="true" />
                  <span>
                    {selectedAppt.feedback.doctorReviewedAt
                      ? `Acknowledged by Dr. Sriindhuja C on ${new Date(selectedAppt.feedback.doctorReviewedAt).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })}.`
                      : "Queued securely in Dr. Sriindhuja C's restricted Feedback Vault."}
                  </span>
                </p>
              </div>
            ) : selectedAppt ? (
              <form
                onSubmit={handleSubmit}
                className="space-y-5 rounded-[10px] border border-border bg-surface/45 p-5"
              >
                <div className="border-b border-border pb-3">
                  <p className="text-xs font-semibold text-foreground">
                    {isTa ? "2. உங்கள் அனுபவத்தைப் பகிரவும்" : "2. Share Your Consultation Experience"}
                  </p>
                  <p className="tabular-clinical mt-0.5 text-xs text-muted-foreground">
                    Reviewing <strong className="text-foreground">{selectedAppt.token}</strong> ·{" "}
                    {selectedAppt.date} ({formatSlotRange(selectedAppt.slotTime)}) ·{" "}
                    {selectedAppt.reason}
                  </p>
                </div>

                <div className="grid gap-5 sm:grid-cols-2">
                  <StarRatingInput
                    label={isTa ? "மருத்துவ ஆலோசனைத் தரம்" : "Consultation & Clinical Care"}
                    helper={
                      isTa ? "மருத்துவரின் கவனிப்பு & விளக்கம்" : "Attentiveness, clarity & remedy plan"
                    }
                    value={consultationRating}
                    onChange={setConsultationRating}
                    locale={locale}
                  />
                  <StarRatingInput
                    label={isTa ? "ஆன்லைன் தளம் & முன்பதிவு" : "Online Clinic Experience"}
                    helper={
                      isTa ? "முன்பதிவு, வரிசை & அழைப்புத் தரம்" : "Booking flow, queue & call quality"
                    }
                    value={platformRating}
                    onChange={setPlatformRating}
                    locale={locale}
                  />
                </div>

                {/* Interactive Highlight Toggles */}
                <div className="space-y-2">
                  <span className="block text-xs font-semibold text-foreground">
                    {isTa
                      ? "எது உங்களுக்கு மிகவும் உதவியாக இருந்தது? (விருப்பம்)"
                      : "What stood out most? (Optional)"}
                  </span>
                  <div className="flex flex-wrap gap-2">
                    {FEEDBACK_HIGHLIGHTS.map((tag) => {
                      const active = selectedHighlights.includes(tag);
                      return (
                        <button
                          key={tag}
                          type="button"
                          aria-pressed={active}
                          onClick={() => toggleHighlight(tag)}
                          className={cn(
                            "h-8 rounded-[8px] border px-3 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer",
                            active
                              ? "border-primary bg-primary text-primary-foreground"
                              : "border-border bg-card text-foreground hover:border-primary/50",
                          )}
                        >
                          {tag}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Private Written Review */}
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <label
                      htmlFor="patient-feedback-comment"
                      className="font-semibold text-foreground"
                    >
                      {isTa
                        ? "மருத்துவருக்கான உங்கள் தனிப்பட்ட கருத்து *"
                        : "Your Private Review for Dr. Sriindhuja C *"}
                    </label>
                    <span className="tabular-clinical font-mono text-[11px] text-muted-foreground">
                      {comment.length} / 600
                    </span>
                  </div>
                  <textarea
                    id="patient-feedback-comment"
                    rows={4}
                    maxLength={600}
                    value={comment}
                    onChange={(e) => {
                      setComment(e.target.value);
                      if (formError) setFormError(null);
                    }}
                    placeholder={
                      isTa
                        ? "ஆலோசனை, மருந்து விளக்கம் அல்லது மேம்படுத்த வேண்டிய விஷயங்களை இங்கே எழுதவும்..."
                        : "Share how the consultation went, clarity of your remedy instructions, or anything Dr. Sriindhuja C can improve..."
                    }
                    className="w-full rounded-[10px] border border-input bg-background p-3 text-xs leading-relaxed text-foreground placeholder:text-muted-foreground focus:border-primary focus:outline-none focus:ring-2 focus:ring-ring/35"
                  />
                  {formError && (
                    <p role="alert" className="text-xs font-medium text-crimson">
                      {formError}
                    </p>
                  )}
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                  <span className="inline-flex items-center gap-1.5 text-[11px] text-muted-foreground">
                    <Lock className="h-3.5 w-3.5 text-primary shrink-0" aria-hidden="true" />
                    <span>Doctor-only visibility enforced</span>
                  </span>

                  <div className="flex items-center gap-2">
                    {selectedAppt.feedback && (
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() => setEditingSubmitted(false)}
                      >
                        Cancel
                      </Button>
                    )}
                    <Button type="submit" size="sm" className="btn-mayfly whitespace-nowrap">
                      <Send className="h-3.5 w-3.5" />
                      <span>
                        {selectedAppt.feedback
                          ? isTa
                            ? "கருத்தைப் புதுப்பி"
                            : "Update Private Review"
                          : isTa
                            ? "மருத்துவருக்கு அனுப்பு"
                            : "Submit Private Review"}
                      </span>
                    </Button>
                  </div>
                </div>
              </form>
            ) : null}
          </div>
        </div>
      )}
    </section>
  );
}
