import { useState } from "react";
import {
  Activity,
  CalendarCheck2,
  CalendarClock,
  FileDown,
  FileText,
  History,
  Plus,
  ShieldAlert,
  ShieldCheck,
  X,
} from "lucide-react";
import { toast } from "sonner";
import type { Locale } from "@/lib/i18n";
import {
  formatSlotRange,
  type AppointmentEntity,
  type PrescriptionVersion,
} from "@/lib/clinic-store";
import { downloadPatientHistoryPdf } from "@/lib/prescription-pdf";
import type { DailyVitalsEntry } from "@/lib/daily-vitals";
import { Button } from "@/components/ui/button";

interface PatientHealthSummaryProps {
  profileLabel: string;
  patientId?: string | undefined;
  patientContact?: string | undefined;
  allergies?: string[] | undefined;
  onUpdateAllergies?: ((next: string[]) => void) | undefined;
  appointments: AppointmentEntity[];
  upcomingSlots: AppointmentEntity[];
  prescriptions: { appt: AppointmentEntity; rx: PrescriptionVersion }[];
  trackedVitals?: DailyVitalsEntry[] | undefined;
  latestTriageVitals?:
    | {
        bp?: string | undefined;
        temperature?: string | undefined;
        pulse?: string | undefined;
        recordedAt?: string | undefined;
      }
    | undefined;
  compositeWellnessScore: number;
  latestWellnessDate: string;
  locale: Locale;
}

function formatClinicalDate(isoDate: string): string {
  try {
    const parsed = isoDate.includes("T")
      ? new Date(isoDate)
      : new Date(`${isoDate}T12:00:00+05:30`);
    return parsed.toLocaleDateString("en-IN", {
      timeZone: "Asia/Kolkata",
      day: "numeric",
      month: "short",
      year: "numeric",
    });
  } catch {
    return isoDate;
  }
}

export function PatientHealthSummary({
  profileLabel,
  patientId,
  patientContact,
  allergies = [],
  onUpdateAllergies,
  appointments,
  upcomingSlots,
  prescriptions,
  trackedVitals,
  latestTriageVitals,
  compositeWellnessScore,
  latestWellnessDate,
  locale,
}: PatientHealthSummaryProps) {
  const isTa = locale === "ta";
  const [editingAllergies, setEditingAllergies] = useState(false);
  const [draftAllergy, setDraftAllergy] = useState("");

  // Most recent completed consultation (chronologically latest)
  const lastCompletedConsultation = appointments
    .filter((a) => a.status === "Completed")
    .sort((a, b) => `${b.date}T${b.slotTime}`.localeCompare(`${a.date}T${a.slotTime}`))[0];

  // Next scheduled follow-up consultation
  const nextFollowUp = upcomingSlots[0];

  // Current active prescription
  const activePrescription = prescriptions.find(({ rx }) => rx.isCurrent) ?? prescriptions[0];

  const hasCriticalAllergies = allergies.length > 0;

  const handleAddAllergy = (e: React.FormEvent) => {
    e.preventDefault();
    if (!onUpdateAllergies) return;
    const cleaned = draftAllergy.trim();
    if (!cleaned) return;
    const exists = allergies.some((a) => a.toLowerCase() === cleaned.toLowerCase());
    if (exists) {
      toast.info(isTa ? "இந்த ஒவ்வாமை ஏற்கனவே பட்டியலில் உள்ளது." : "This allergy is already listed.");
      return;
    }
    onUpdateAllergies([...allergies, cleaned]);
    setDraftAllergy("");
    toast.warning(isTa ? "ஒவ்வாமை எச்சரிக்கை சேர்க்கப்பட்டது" : "Allergy Alert Added", {
      description: `${cleaned} flagged on ${profileLabel}'s clinical summary.`,
    });
  };

  const handleRemoveAllergy = (target: string) => {
    if (!onUpdateAllergies) return;
    onUpdateAllergies(allergies.filter((a) => a !== target));
    toast.info(isTa ? "ஒவ்வாமை நீக்கப்பட்டது" : "Allergy Removed", {
      description: `${target} removed from ${profileLabel}'s allergy alert list.`,
    });
  };

  const handleExportPatientHistory = () => {
    const filename = downloadPatientHistoryPdf({
      patientName: profileLabel,
      patientId,
      patientContact,
      allergies,
      appointments,
      prescriptions,
      trackedVitals,
      latestTriageVitals,
      compositeWellnessScore,
      latestWellnessDate,
    });
    const vitalsCount = trackedVitals?.length ?? 0;
    toast.success(
      isTa ? "முழு உடல்நல வரலாறு PDF பதிவிறக்கம் ஆனது" : "Complete Health History PDF Downloaded",
      {
        description: isTa
          ? `${filename} (${appointments.length} ஆலோசனைகள், ${prescriptions.length} மருந்துச் சீட்டுகள், ${vitalsCount} உடல்நல அளவுகள்) சேமிக்கப்பட்டது.`
          : `${filename} saved with ${appointments.length} appointment log${appointments.length === 1 ? "" : "s"}, ${prescriptions.length} prescription${prescriptions.length === 1 ? "" : "s"}, and ${vitalsCount} tracked vital${vitalsCount === 1 ? "" : "s"}.`,
      },
    );
  };

  return (
    <div
      id="patient-health-summary"
      aria-label={isTa ? "நோயாளி நலச் சுருக்கம்" : "Patient Health Summary"}
      className="space-y-3"
    >
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="font-display text-sm font-bold text-foreground sm:text-base">
            {isTa ? "நோயாளி நலச் சுருக்கம்" : "Patient Health Summary"}
          </h2>
          <span className="text-xs text-muted-foreground">
            {profileLabel} · {isTa ? "நேரடி மருத்துவ விவரம்" : "Live clinical snapshot"}
          </span>

          {/* Prominent Crimson Allergy Alert Badge */}
          {hasCriticalAllergies ? (
            <span
              role="status"
              aria-live="polite"
              className="inline-flex items-center gap-1.5 rounded-[7px] border border-crimson bg-crimson px-2.5 py-1 text-[11px] font-bold tracking-wide text-white shadow-xs"
            >
              <ShieldAlert className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span className="uppercase">{isTa ? "ஒவ்வாமை எச்சரிக்கை" : "Allergy Alert"}</span>
              <span className="tabular-clinical rounded-[4px] bg-white/20 px-1.5 py-0.2 font-mono text-[10px]">
                {allergies.length}
              </span>
            </span>
          ) : (
            <span className="inline-flex items-center gap-1 rounded-[7px] border border-border bg-surface px-2 py-0.5 text-[11px] font-medium text-muted-foreground">
              <ShieldCheck className="h-3 w-3 text-success" aria-hidden="true" />
              <span>{isTa ? "தெரிந்த ஒவ்வாமை இல்லை (NKDA)" : "No Known Allergies (NKDA)"}</span>
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {onUpdateAllergies && (
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => setEditingAllergies((v) => !v)}
              className={
                hasCriticalAllergies
                  ? "border-crimson/40 text-crimson hover:bg-crimson/10 whitespace-nowrap shrink-0"
                  : "whitespace-nowrap shrink-0"
              }
            >
              <ShieldAlert className="h-3.5 w-3.5 shrink-0" />
              <span>
                {editingAllergies
                  ? isTa
                    ? "முடிந்தது"
                    : "Done"
                  : isTa
                    ? "ஒவ்வாமை திருத்து"
                    : "Manage Allergies"}
              </span>
            </Button>
          )}

          <Button
            type="button"
            size="sm"
            onClick={handleExportPatientHistory}
            className="btn-mayfly whitespace-nowrap shrink-0"
          >
            <FileDown className="h-3.5 w-3.5 shrink-0" />
            <span>{isTa ? "நோயாளி வரலாறு (PDF)" : "Export Patient History"}</span>
          </Button>
        </div>
      </div>

      {/* Prominent Crimson Safety Alert Strip when critical allergies exist or editor is open */}
      {(hasCriticalAllergies || editingAllergies) && (
        <div
          role="alert"
          className="rounded-[10px] border-2 border-crimson/65 bg-crimson/10 px-4 py-3 text-xs"
        >
          <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-[6px] bg-crimson px-2 py-0.5 font-mono text-[10px] font-bold uppercase tracking-wider text-white">
                <ShieldAlert className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>{isTa ? "மருத்துவ பாதுகாப்பு எச்சரிக்கை" : "Critical Allergy Alert"}</span>
              </span>
              {hasCriticalAllergies ? (
                <div className="flex flex-wrap items-center gap-1.5">
                  {allergies.map((allergen) => (
                    <span
                      key={allergen}
                      className="inline-flex items-center gap-1.5 rounded-[6px] border border-crimson/45 bg-card px-2.5 py-0.5 font-semibold text-crimson"
                    >
                      <span>{allergen}</span>
                      {editingAllergies && onUpdateAllergies && (
                        <button
                          type="button"
                          onClick={() => handleRemoveAllergy(allergen)}
                          aria-label={`Remove allergy ${allergen}`}
                          className="rounded p-0.5 text-crimson/80 hover:bg-crimson/15 hover:text-crimson cursor-pointer"
                        >
                          <X className="h-3 w-3" />
                        </button>
                      )}
                    </span>
                  ))}
                </div>
              ) : (
                <span className="font-medium text-foreground">
                  {isTa
                    ? "தற்போது எந்த ஒவ்வாமையும் பதிவு செய்யப்படவில்லை."
                    : "No critical allergies recorded yet. Add any drug, food, or environmental sensitivities below."}
                </span>
              )}
            </div>

            <span className="shrink-0 text-[11px] font-medium text-crimson">
              {isTa ? "ஆலோசனையின் போது மருத்துவர் சரிபார்க்கவும்" : "Verify before prescribing or dosing"}
            </span>
          </div>

          {editingAllergies && onUpdateAllergies && (
            <form
              onSubmit={handleAddAllergy}
              className="mt-3 flex flex-col gap-2 border-t border-crimson/25 pt-3 sm:flex-row sm:items-center"
            >
              <input
                type="text"
                value={draftAllergy}
                onChange={(e) => setDraftAllergy(e.target.value)}
                placeholder={
                  isTa
                    ? "எ.கா. பெனிசிலின், தூசி, குளிர் காற்று, வேர்க்கடலை..."
                    : "e.g. Penicillin, Dust mites, Sulfa drugs, Cold damp weather..."
                }
                aria-label="Add critical allergy"
                className="h-9 flex-1 rounded-[8px] border border-crimson/40 bg-background px-3 text-xs text-foreground placeholder:text-muted-foreground focus:border-crimson focus:outline-none"
              />
              <Button
                type="submit"
                size="sm"
                className="bg-crimson text-white hover:bg-crimson/90 whitespace-nowrap shrink-0"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>{isTa ? "ஒவ்வாமை சேர்" : "Flag Allergy"}</span>
              </Button>
            </form>
          )}
        </div>
      )}

      <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
        {/* Card 1: Last Consultation Date */}
        <article className="clinical-hairline-card flex flex-col justify-between p-4">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-muted-foreground">
              {isTa ? "கடைசி ஆலோசனை தேதி" : "Last Consultation Date"}
            </span>
            <History className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
          </div>
          <p className="tabular-clinical mt-2 font-mono text-lg font-bold text-foreground sm:text-xl">
            {lastCompletedConsultation
              ? formatClinicalDate(lastCompletedConsultation.date)
              : isTa
                ? "இன்னும் இல்லை"
                : "No prior visit"}
          </p>
          <p className="mt-1 truncate text-xs text-muted-foreground">
            {lastCompletedConsultation
              ? `${lastCompletedConsultation.token} · ${lastCompletedConsultation.reason}`
              : isTa
                ? "உங்கள் முதல் ஆன்லைன் ஆலோசனையைத் தொடங்குங்கள்"
                : "First online consultation awaiting completion"}
          </p>
        </article>

        {/* Card 2: Upcoming Follow-up */}
        <article className="clinical-hairline-card flex flex-col justify-between p-4">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-muted-foreground">
              {isTa ? "வரவிருக்கும் தொடர் ஆலோசனை" : "Upcoming Follow-up"}
            </span>
            <CalendarClock className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
          </div>
          <p className="tabular-clinical mt-2 font-mono text-lg font-bold text-primary sm:text-xl">
            {nextFollowUp
              ? formatClinicalDate(nextFollowUp.date)
              : isTa
                ? "முன்பதிவு இல்லை"
                : "Not scheduled"}
          </p>
          <div className="mt-1 flex items-center justify-between gap-2 text-xs text-muted-foreground">
            <span className="tabular-clinical truncate">
              {nextFollowUp
                ? `${nextFollowUp.token} · ${formatSlotRange(nextFollowUp.slotTime)}`
                : isTa
                  ? "மாலை 6:00–8:00 IST"
                  : "6:00–8:00 PM IST open"}
            </span>
            <a
              href={nextFollowUp ? "#upcoming-consultations" : "#book-consultation-card"}
              className="shrink-0 font-semibold text-primary hover:underline"
            >
              {nextFollowUp ? (isTa ? "காண்க" : "View") : isTa ? "பதிவு" : "Book"}
            </a>
          </div>
        </article>

        {/* Card 3: Digital Prescriptions */}
        <article className="clinical-hairline-card flex flex-col justify-between p-4">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-muted-foreground">
              {isTa ? "டிஜிட்டல் மருந்துச் சீட்டுகள்" : "Digital Prescriptions"}
            </span>
            <FileText className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
          </div>
          <p className="tabular-clinical mt-2 font-mono text-lg font-bold text-foreground sm:text-xl">
            {prescriptions.length}{" "}
            <span className="font-sans text-xs font-medium text-muted-foreground">
              {isTa ? "கையொப்பமிட்டவை" : prescriptions.length === 1 ? "signed Rx" : "signed Rx"}
            </span>
          </p>
          <div className="mt-1 flex items-center justify-between gap-2 text-xs text-muted-foreground">
            <span className="truncate">
              {activePrescription
                ? `${activePrescription.appt.token} · v${activePrescription.rx.version} (${activePrescription.rx.remedies.length} remedies)`
                : isTa
                  ? "ஆலோசனைக்குப் பின் கிடைக்கும்"
                  : "Issued right after consultation"}
            </span>
            {prescriptions.length > 0 && (
              <a
                href="#digital-prescriptions-module"
                className="shrink-0 font-semibold text-primary hover:underline"
              >
                {isTa ? "பட்டியல்" : "List"}
              </a>
            )}
          </div>
        </article>

        {/* Card 4: Constitutional Wellness */}
        <article className="clinical-hairline-card flex flex-col justify-between p-4">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-muted-foreground">
              {isTa ? "ஒட்டுமொத்த ஆரோக்கியம்" : "Constitutional Wellness"}
            </span>
            <Activity className="h-4 w-4 shrink-0 text-success" aria-hidden="true" />
          </div>
          <p className="tabular-clinical mt-2 font-mono text-lg font-bold text-success sm:text-xl">
            {compositeWellnessScore}%
          </p>
          <p className="mt-1 flex items-center gap-1.5 text-xs text-muted-foreground">
            <CalendarCheck2 className="h-3.5 w-3.5 shrink-0 text-success" aria-hidden="true" />
            <span className="tabular-clinical truncate">
              {isTa ? "கடைசி பதிவு:" : "Logged"} {latestWellnessDate}
            </span>
          </p>
        </article>
      </div>
    </div>
  );
}
