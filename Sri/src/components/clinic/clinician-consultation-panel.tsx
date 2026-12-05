import { useEffect, useMemo, useState } from "react";
import {
  CheckCircle2,
  ClipboardEdit,
  FilePlus2,
  HeartPulse,
  Lock,
  Pill,
  ShieldAlert,
  Stethoscope,
} from "lucide-react";
import { toast } from "sonner";
import type { Locale } from "@/lib/i18n";
import {
  clinicActions,
  formatSlotRange,
  useClinicStore,
  type UserAccount,
} from "@/lib/clinic-store";
import type { IndexedPatientRecord } from "@/components/clinic/patient-record-search-bar";
import { PatientHealthSummary } from "@/components/clinic/patient-health-summary";
import { ClinicalNotesCard } from "@/components/clinic/clinical-notes-card";
import {
  loadStoredPatientAllergies,
  parseAllergyStrings,
  saveStoredPatientAllergies,
} from "@/lib/patient-allergies";
import { getPatientInitials, usePatientPhoto } from "@/lib/patient-photos";
import {
  formatTriageSummaryLine,
  getTriageFlagLabel,
  loadLatestTriageVitals,
  subscribeTriageVitals,
  TriageAssessmentModal,
  type TriageVitalsRecord,
} from "@/components/clinic/triage-assessment-modal";
import { QuickTriageSection } from "@/components/clinic/quick-triage-section";
import { Button } from "@/components/ui/button";

interface ClinicianConsultationPanelProps {
  clinician: UserAccount;
  selectedPatient: IndexedPatientRecord;
  locale: Locale;
}

type GatedEditor = "prescription" | "history" | null;

export function ClinicianConsultationPanel({
  clinician,
  selectedPatient,
  locale,
}: ClinicianConsultationPanelProps) {
  const store = useClinicStore();

  // Pull live reactive appointments & prescriptions for this selected patient from clinicStore
  const liveAppointments = useMemo(() => {
    return store.appointments
      .filter((a) =>
        selectedPatient.isDependent
          ? a.patientUserId === selectedPatient.accountUserId && a.profileId === selectedPatient.id
          : a.patientUserId === selectedPatient.accountUserId &&
            (!a.profileId || a.profileId === selectedPatient.accountUserId),
      )
      .sort((a, b) => `${b.date}T${b.slotTime}`.localeCompare(`${a.date}T${a.slotTime}`));
  }, [store.appointments, selectedPatient]);

  const livePrescriptions = useMemo(
    () => liveAppointments.flatMap((appt) => appt.prescriptions.map((rx) => ({ appt, rx }))),
    [liveAppointments],
  );

  const upcomingSlots = useMemo(
    () =>
      liveAppointments.filter(
        (a) =>
          a.status === "Booked" ||
          a.status === "Waiting" ||
          a.status === "In Consultation" ||
          a.status === "Rescheduled",
      ),
    [liveAppointments],
  );

  const targetAppt = upcomingSlots[0] ?? liveAppointments[0] ?? null;

  const [triageVitals, setTriageVitals] = useState<TriageVitalsRecord | null>(null);
  const [triageModalOpen, setTriageModalOpen] = useState(false);
  const [pendingAction, setPendingAction] = useState<GatedEditor>(null);
  const [activeEditor, setActiveEditor] = useState<GatedEditor>(null);
  const [incomingTriageSnippet, setIncomingTriageSnippet] = useState<{
    id: string;
    text: string;
  } | null>(null);

  // Update Prescription draft fields
  const [rxRemedyName, setRxRemedyName] = useState("Natrum Muriaticum");
  const [rxPotency, setRxPotency] = useState("200C");
  const [rxForm, setRxForm] = useState("4 globules (Size 30)");
  const [rxFrequency, setRxFrequency] = useState("Twice daily (Morning & Evening)");
  const [rxDuration, setRxDuration] = useState("14 days");
  const [rxNote, setRxNote] = useState(
    "Dissolve gently under tongue; avoid coffee, mint, or camphor 30 mins before/after.",
  );

  // Update Patient History draft fields
  const [historySymptoms, setHistorySymptoms] = useState(targetAppt?.symptoms ?? "");
  const [historySummary, setHistorySummary] = useState(targetAppt?.patientVisibleSummary ?? "");

  const patientPhoto = usePatientPhoto(selectedPatient.id);
  const allergyScopeKey = `${selectedPatient.accountUserId}::${selectedPatient.id}`;
  const baselinePatientAllergies = useMemo(() => {
    const sources: (string | undefined)[] = [];
    const ownerAccount = store.users.find((u) => u.id === selectedPatient.accountUserId);
    if (selectedPatient.isDependent && ownerAccount) {
      const dependent = ownerAccount.minorProfiles.find((m) => m.id === selectedPatient.id);
      if (dependent?.knownAllergies) sources.push(dependent.knownAllergies);
    }
    for (const appt of liveAppointments) {
      if (appt.allergies) sources.push(appt.allergies);
    }
    return parseAllergyStrings(sources);
  }, [store.users, selectedPatient, liveAppointments]);

  const [storedAllergiesOverride, setStoredAllergiesOverride] = useState<string[] | null>(null);

  // Hydrate persisted triage vitals & allergies whenever selected patient changes
  useEffect(() => {
    setTriageVitals(loadLatestTriageVitals(selectedPatient.id));
    setStoredAllergiesOverride(loadStoredPatientAllergies(allergyScopeKey));
    setActiveEditor(null);
    setPendingAction(null);
    return subscribeTriageVitals(selectedPatient.id, (updated) => {
      setTriageVitals(updated);
    });
  }, [selectedPatient.id, allergyScopeKey]);

  const patientAllergies = storedAllergiesOverride ?? baselinePatientAllergies;

  const handleUpdatePatientAllergies = (next: string[]) => {
    setStoredAllergiesOverride(next);
    saveStoredPatientAllergies(allergyScopeKey, next);
  };

  useEffect(() => {
    setHistorySymptoms(targetAppt?.symptoms ?? "");
    setHistorySummary(targetAppt?.patientVisibleSummary ?? "");
  }, [targetAppt?.id, targetAppt?.symptoms, targetAppt?.patientVisibleSummary]);

  // Enforce Triage Assessment gate before opening Update Prescription or Update History
  const handleRequestGatedAction = (action: Exclude<GatedEditor, null>) => {
    if (!triageVitals) {
      setPendingAction(action);
      setTriageModalOpen(true);
      toast.info("Triage Assessment Required", {
        description: `Enter baseline BP, temperature, and pulse for ${selectedPatient.fullName} first.`,
      });
      return;
    }
    setActiveEditor((prev) => (prev === action ? null : action));
  };

  const handleTriageCompleted = (vitals: TriageVitalsRecord) => {
    setTriageVitals(vitals);
    setTriageModalOpen(false);
    if (pendingAction) {
      setActiveEditor(pendingAction);
      setPendingAction(null);
    }
  };

  const handleSubmitPrescription = (e: React.FormEvent) => {
    e.preventDefault();
    if (!triageVitals) {
      handleRequestGatedAction("prescription");
      return;
    }
    if (!targetAppt) {
      toast.error("No consultation visit found for this patient to attach a prescription.");
      return;
    }
    if (!rxRemedyName.trim()) {
      toast.error("Enter a remedy name.");
      return;
    }

    clinicActions.issuePrescription(targetAppt.id, {
      remedies: [
        {
          id: `rem-${Date.now()}`,
          remedyName: rxRemedyName.trim(),
          potency: rxPotency.trim() || "200C",
          form: rxForm.trim() || "4 globules",
          frequency: rxFrequency.trim() || "Once daily",
          duration: rxDuration.trim() || "14 days",
          instructions: rxNote.trim() || undefined,
        },
      ],
      dietaryGuidelines: [
        "Avoid coffee, raw onion, mint, and camphor within 30 minutes of remedy.",
        "Maintain regular hydration and sleep schedule.",
      ],
      patientSummaryNote: `${rxNote.trim()} (Triage Vitals: ${formatTriageSummaryLine(triageVitals)})`,
    });

    setActiveEditor(null);
    toast.success("Prescription Updated", {
      description: `${rxRemedyName.trim()} ${rxPotency.trim()} issued for ${selectedPatient.fullName} (${targetAppt.token}).`,
    });
  };

  const handleSubmitHistoryUpdate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!triageVitals) {
      handleRequestGatedAction("history");
      return;
    }
    if (!targetAppt) {
      toast.error("No consultation visit available to update history.");
      return;
    }
    if (!historySummary.trim()) {
      toast.error("Enter an updated clinical history summary.");
      return;
    }

    clinicActions.updatePatientHistorySummary(targetAppt.id, {
      symptoms: historySymptoms.trim(),
      patientVisibleSummary: historySummary.trim(),
      triageSummaryLine: formatTriageSummaryLine(triageVitals),
    });

    setActiveEditor(null);
    toast.success("Patient History Updated", {
      description: `Clinical history saved for ${selectedPatient.fullName} (${targetAppt.token}).`,
    });
  };

  return (
    <div className="space-y-6">
      {/* Patient Identity + Triage Gate Header Card */}
      <div className="clinical-hairline-card animate-clinical-in space-y-5 p-5 sm:p-6">
        <div className="flex flex-col justify-between gap-4 border-b border-border pb-4 lg:flex-row lg:items-center">
          <div className="flex items-center gap-3.5 min-w-0">
            <div className="h-12 w-12 shrink-0 overflow-hidden rounded-[10px] border border-primary/40 bg-surface">
              {patientPhoto ? (
                <img
                  src={patientPhoto.dataUrl}
                  alt={`${selectedPatient.fullName} profile photo`}
                  className="h-full w-full object-cover"
                />
              ) : (
                <div className="flex h-full w-full items-center justify-center bg-accent/55 font-display text-sm font-bold text-primary">
                  {getPatientInitials(selectedPatient.fullName)}
                </div>
              )}
            </div>
            <div className="min-w-0">
              <p className="tabular-clinical font-mono text-xs font-semibold text-primary">
                {selectedPatient.displayId} · {selectedPatient.relationship}
              </p>
              <h2 className="mt-0.5 truncate font-display text-xl font-bold text-foreground">
                {selectedPatient.fullName}
              </h2>
              <p className="tabular-clinical text-xs text-muted-foreground">
                {selectedPatient.age}y · {selectedPatient.gender} · {selectedPatient.contact} ·{" "}
                {selectedPatient.email}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              size="sm"
              variant={triageVitals ? "outline" : "default"}
              onClick={() => {
                setPendingAction(null);
                setTriageModalOpen(true);
              }}
              className={triageVitals ? "whitespace-nowrap" : "btn-mayfly whitespace-nowrap"}
            >
              <HeartPulse className="h-3.5 w-3.5" />
              <span>{triageVitals ? "Re-Assess Triage Vitals" : "Start Triage Assessment"}</span>
            </Button>

            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => handleRequestGatedAction("prescription")}
              className="whitespace-nowrap"
            >
              {triageVitals ? (
                <FilePlus2 className="h-3.5 w-3.5 text-primary" />
              ) : (
                <Lock className="h-3.5 w-3.5 text-muted-foreground" />
              )}
              <span>Update Prescription</span>
            </Button>

            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => handleRequestGatedAction("history")}
              className="whitespace-nowrap"
            >
              {triageVitals ? (
                <ClipboardEdit className="h-3.5 w-3.5 text-primary" />
              ) : (
                <Lock className="h-3.5 w-3.5 text-muted-foreground" />
              )}
              <span>Update Patient History</span>
            </Button>
          </div>
        </div>

        {/* Triage Verification Strip */}
        {triageVitals ? (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-[10px] border border-success/35 bg-success-bg/45 px-4 py-2.5 text-xs">
            <div className="flex flex-wrap items-center gap-2">
              <CheckCircle2 className="h-4 w-4 shrink-0 text-success" aria-hidden="true" />
              <span className="font-semibold text-foreground">Triage Verified:</span>
              <span className="tabular-clinical font-mono font-semibold text-foreground">
                {formatTriageSummaryLine(triageVitals)}
              </span>
              <span aria-hidden="true" className="text-border">
                ·
              </span>
              <span className="text-muted-foreground">Priority: {triageVitals.priority}</span>
              {triageVitals.flags && triageVitals.flags.length > 0 && (
                <>
                  <span aria-hidden="true" className="text-border">
                    ·
                  </span>
                  <span className="font-semibold text-crimson">
                    Flags:{" "}
                    {triageVitals.flags
                      .map((f) => getTriageFlagLabel(f, locale === "ta"))
                      .join(", ")}
                  </span>
                </>
              )}
            </div>
            <span className="text-[11px] font-medium text-success">
              Prescription &amp; History editing unlocked
            </span>
          </div>
        ) : (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-[10px] border border-primary/35 bg-accent/50 px-4 py-2.5 text-xs">
            <div className="flex items-center gap-2">
              <ShieldAlert className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
              <span className="text-foreground">
                <strong>Triage Assessment Required:</strong> Record BP, Temperature, and Pulse
                before updating this patient&apos;s prescription or clinical history.
              </span>
            </div>
          </div>
        )}

        {/* Unlocked Update Prescription Form */}
        {activeEditor === "prescription" && triageVitals && (
          <form
            onSubmit={handleSubmitPrescription}
            className="animate-clinical-in space-y-3.5 rounded-[10px] border border-primary/40 bg-surface/65 p-4"
          >
            <div className="flex items-center justify-between gap-2 border-b border-border pb-2.5">
              <div className="flex items-center gap-2 text-xs font-semibold text-primary">
                <Pill className="h-4 w-4" />
                <span>
                  Update Digital Prescription
                  {targetAppt
                    ? ` · ${targetAppt.token} (${targetAppt.date} ${formatSlotRange(targetAppt.slotTime)})`
                    : ""}
                </span>
              </div>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => setActiveEditor(null)}
              >
                Close
              </Button>
            </div>

            <div className="grid gap-3 sm:grid-cols-3">
              <label className="block text-xs sm:col-span-2">
                <span className="font-semibold text-foreground">Remedy Name *</span>
                <input
                  type="text"
                  required
                  value={rxRemedyName}
                  onChange={(e) => setRxRemedyName(e.target.value)}
                  className="mt-1 h-9 w-full rounded-[8px] border border-input bg-background px-3 text-xs text-foreground focus:border-primary focus:outline-none"
                />
              </label>
              <label className="block text-xs">
                <span className="font-semibold text-foreground">Potency *</span>
                <input
                  type="text"
                  required
                  value={rxPotency}
                  onChange={(e) => setRxPotency(e.target.value)}
                  className="mt-1 h-9 w-full rounded-[8px] border border-input bg-background px-3 text-xs text-foreground focus:border-primary focus:outline-none"
                />
              </label>
              <label className="block text-xs">
                <span className="font-semibold text-foreground">Form</span>
                <input
                  type="text"
                  value={rxForm}
                  onChange={(e) => setRxForm(e.target.value)}
                  className="mt-1 h-9 w-full rounded-[8px] border border-input bg-background px-3 text-xs text-foreground focus:border-primary focus:outline-none"
                />
              </label>
              <label className="block text-xs">
                <span className="font-semibold text-foreground">Frequency</span>
                <input
                  type="text"
                  value={rxFrequency}
                  onChange={(e) => setRxFrequency(e.target.value)}
                  className="mt-1 h-9 w-full rounded-[8px] border border-input bg-background px-3 text-xs text-foreground focus:border-primary focus:outline-none"
                />
              </label>
              <label className="block text-xs">
                <span className="font-semibold text-foreground">Duration</span>
                <input
                  type="text"
                  value={rxDuration}
                  onChange={(e) => setRxDuration(e.target.value)}
                  className="mt-1 h-9 w-full rounded-[8px] border border-input bg-background px-3 text-xs text-foreground focus:border-primary focus:outline-none"
                />
              </label>
            </div>

            <label className="block text-xs">
              <span className="font-semibold text-foreground">
                Clinical Guidance / Instructions
              </span>
              <textarea
                rows={2}
                value={rxNote}
                onChange={(e) => setRxNote(e.target.value)}
                className="mt-1 w-full rounded-[8px] border border-input bg-background px-3 py-2 text-xs text-foreground focus:border-primary focus:outline-none"
              />
            </label>

            <div className="flex justify-end gap-2">
              <Button type="submit" size="sm" className="btn-mayfly">
                <Stethoscope className="h-3.5 w-3.5" />
                <span>Sign &amp; Issue Prescription</span>
              </Button>
            </div>
          </form>
        )}

        {/* Unlocked Update Patient History Form */}
        {activeEditor === "history" && triageVitals && (
          <form
            onSubmit={handleSubmitHistoryUpdate}
            className="animate-clinical-in space-y-3.5 rounded-[10px] border border-primary/40 bg-surface/65 p-4"
          >
            <div className="flex items-center justify-between gap-2 border-b border-border pb-2.5">
              <div className="flex items-center gap-2 text-xs font-semibold text-primary">
                <ClipboardEdit className="h-4 w-4" />
                <span>
                  Update Patient Clinical History
                  {targetAppt ? ` · ${targetAppt.token} (${targetAppt.date})` : ""}
                </span>
              </div>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => setActiveEditor(null)}
              >
                Close
              </Button>
            </div>

            <label className="block text-xs">
              <span className="font-semibold text-foreground">Documented Symptoms</span>
              <input
                type="text"
                value={historySymptoms}
                onChange={(e) => setHistorySymptoms(e.target.value)}
                placeholder="e.g. Mild frontal headache, improved sleep onset"
                className="mt-1 h-9 w-full rounded-[8px] border border-input bg-background px-3 text-xs text-foreground focus:border-primary focus:outline-none"
              />
            </label>

            <label className="block text-xs">
              <span className="font-semibold text-foreground">Updated History Summary *</span>
              <textarea
                rows={3}
                required
                value={historySummary}
                onChange={(e) => setHistorySummary(e.target.value)}
                placeholder="Document follow-up clinical impression, response to constitutional remedy, and next steps..."
                className="mt-1 w-full rounded-[8px] border border-input bg-background px-3 py-2 text-xs text-foreground focus:border-primary focus:outline-none"
              />
            </label>

            <div className="flex justify-end gap-2">
              <Button type="submit" size="sm" className="btn-mayfly">
                <CheckCircle2 className="h-3.5 w-3.5" />
                <span>Save History Update</span>
              </Button>
            </div>
          </form>
        )}

        {/* Patient Health Summary with Crimson Allergy Alert Badge & Export Patient History PDF */}
        <PatientHealthSummary
          profileLabel={selectedPatient.fullName}
          patientId={selectedPatient.displayId}
          patientContact={selectedPatient.contact}
          allergies={patientAllergies}
          onUpdateAllergies={handleUpdatePatientAllergies}
          appointments={liveAppointments}
          upcomingSlots={upcomingSlots}
          prescriptions={livePrescriptions}
          compositeWellnessScore={78}
          latestWellnessDate={liveAppointments[0]?.date ?? "Active Care"}
          locale={locale}
        />
      </div>

      {/* Quick Triage: Inline Vitals (BP, SpO2, Pulse) & Immediate Triage Flags directly above Notes */}
      <QuickTriageSection
        patientId={selectedPatient.id}
        patientName={selectedPatient.fullName}
        appointmentToken={targetAppt?.token}
        recordedBy={clinician.fullName}
        latestVitals={triageVitals}
        locale={locale}
        onVitalsSaved={(vitals) => setTriageVitals(vitals)}
        onInsertIntoNotes={(text) => setIncomingTriageSnippet({ id: `qt-${Date.now()}`, text })}
      />

      {/* Rich-Text Clinical Notes for Doctor Consultation Documentation */}
      <ClinicalNotesCard
        userId={selectedPatient.accountUserId}
        profileId={selectedPatient.id}
        profileLabel={selectedPatient.fullName}
        nextAppointmentToken={targetAppt?.token}
        nextAppointmentDate={targetAppt?.date}
        locale={locale}
        authorRole="clinician"
        authorName={`${clinician.fullName} (Reg. 9496)`}
        latestTriageVitals={triageVitals}
        incomingTriageSnippet={incomingTriageSnippet}
        onOpenTriageModal={() => {
          setPendingAction(null);
          setTriageModalOpen(true);
        }}
      />

      {/* Triage Assessment Modal */}
      <TriageAssessmentModal
        open={triageModalOpen}
        patientId={selectedPatient.id}
        patientName={selectedPatient.fullName}
        recordedBy={clinician.fullName}
        pendingActionLabel={
          pendingAction === "prescription"
            ? "Update Prescription"
            : pendingAction === "history"
              ? "Update Patient History"
              : undefined
        }
        initialVitals={triageVitals}
        locale={locale}
        onClose={() => {
          setTriageModalOpen(false);
          setPendingAction(null);
        }}
        onComplete={handleTriageCompleted}
      />
    </div>
  );
}
