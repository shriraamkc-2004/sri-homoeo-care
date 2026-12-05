import { useEffect, useMemo, useRef, useState } from "react";
import {
  CalendarPlus,
  CopyPlus,
  Download,
  Eye,
  FilePlus2,
  FolderOpen,
  HeartPulse,
  Layers,
  Lock,
  Pill,
  Plus,
  Printer,
  Save,
  ShieldCheck,
  Trash2,
} from "lucide-react";
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { toast } from "sonner";
import type { Locale } from "@/lib/i18n";
import {
  clinicActions,
  COMMON_REMEDIES,
  DEFAULT_DIETARY_CHECKLIST,
  EVENING_SLOTS,
  formatSlotRange,
  getIstTodayString,
  useClinicStore,
  type AppointmentEntity,
  type CallChannel,
  type PrescriptionVersion,
  type StructuredRemedy,
  type UserAccount,
} from "@/lib/clinic-store";
import { triggerAppointmentConfirmationSms } from "@/services/sms-booking-service";
import type { IndexedPatientRecord } from "@/components/clinic/patient-record-search-bar";
import { ClinicianConsultationPanel } from "@/components/clinic/clinician-consultation-panel";
import {
  formatTriageSummaryLine,
  getTriageFlagLabel,
  loadLatestTriageVitals,
  subscribeTriageVitals,
  TriageAssessmentModal,
  type TriageVitalsRecord,
} from "@/components/clinic/triage-assessment-modal";
import { downloadPrescriptionPdf } from "@/lib/prescription-pdf";
import { quickPrintPrescription } from "@/components/clinic/prescription-print-portal";
import { useDailyVitals } from "@/lib/daily-vitals";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

interface DoctorPatientDossierProps {
  doctor: UserAccount;
  selectedPatient: IndexedPatientRecord;
  focusedAppointmentId?: string | null | undefined;
  revealTrigger?: number | undefined;
  overlayPreviousNotesEnabled?: boolean | undefined;
  overlayReferenceAppointmentId?: string | null | undefined;
  onToggleOverlayPreviousNotes?: ((enabled?: boolean) => void) | undefined;
  onSelectOverlayReferenceAppointment?: ((appointmentId: string) => void) | undefined;
  locale: Locale;
}

const POTENCY_OPTIONS = [
  "6C",
  "30C",
  "200C",
  "1M",
  "10M",
  "6X",
  "12X",
  "30X",
  "Mother Tincture (Q)",
  "LM1",
];

const FORM_OPTIONS = [
  "Sugar Globules (No. 30)",
  "Biochemic Tablets",
  "Liquid Dilution Drops",
  "Mother Tincture Drops",
  "Trituration Powder",
];

const FREQUENCY_PRESETS = [
  "4 globules twice daily before meals",
  "4 globules once daily (Morning empty stomach)",
  "4 globules once daily at bedtime",
  "2 tablets twice daily after meals",
  "10 drops in warm water twice daily",
  "SOS — 4 globules during acute episodes",
];

function createEmptyRemedy(name = ""): StructuredRemedy {
  return {
    id: `rem-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    remedyName: name,
    potency: "200C",
    form: "Sugar Globules (No. 30)",
    frequency: FREQUENCY_PRESETS[0] ?? "4 globules twice daily before meals",
    duration: "14 Days",
    instructions: "Allow to dissolve gently under clean tongue.",
  };
}

function formatShortDate(iso: string): string {
  try {
    return new Date(`${iso}T12:00:00+05:30`).toLocaleDateString("en-IN", {
      timeZone: "Asia/Kolkata",
      day: "numeric",
      month: "short",
    });
  } catch {
    return iso;
  }
}

export function DoctorPatientDossier({
  doctor,
  selectedPatient,
  focusedAppointmentId,
  revealTrigger = 0,
  overlayPreviousNotesEnabled,
  overlayReferenceAppointmentId,
  onToggleOverlayPreviousNotes,
  onSelectOverlayReferenceAppointment,
  locale,
}: DoctorPatientDossierProps) {
  const store = useClinicStore();
  const isTa = locale === "ta";
  const dossierContainerRef = useRef<HTMLDivElement | null>(null);
  const [isDossierVisible, setIsDossierVisible] = useState(false);
  const [localOverlayEnabled, setLocalOverlayEnabled] = useState(false);
  const [localOverlayApptId, setLocalOverlayApptId] = useState<string | null>(null);

  const isOverlayActive = overlayPreviousNotesEnabled ?? localOverlayEnabled;
  const handleToggleOverlay = () => {
    if (onToggleOverlayPreviousNotes) {
      onToggleOverlayPreviousNotes(!isOverlayActive);
    } else {
      setLocalOverlayEnabled((prev) => !prev);
    }
  };

  // Scroll-triggered reveal when reaching DoctorPatientDossier via viewport scroll or auto-scroll
  useEffect(() => {
    const node = dossierContainerRef.current;
    if (!node || typeof IntersectionObserver === "undefined") {
      setIsDossierVisible(true);
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            setIsDossierVisible(true);
          }
        }
      },
      {
        threshold: 0.06,
        rootMargin: "0px 0px -32px 0px",
      },
    );

    observer.observe(node);
    return () => observer.disconnect();
  }, [selectedPatient.id]);

  // Smooth fade & slide-up re-trigger when user clicks 'Work on Visit' or 'Notes & Rx Composer'
  useEffect(() => {
    if (revealTrigger <= 0) return;
    setIsDossierVisible(false);
    const frameId = window.requestAnimationFrame(() => {
      const timerId = window.setTimeout(() => {
        setIsDossierVisible(true);
      }, 45);
      return () => window.clearTimeout(timerId);
    });
    return () => window.cancelAnimationFrame(frameId);
  }, [revealTrigger]);

  // Reactive appointments for this exact patient or linked family dependent
  const patientAppointments = useMemo(() => {
    return store.appointments
      .filter((a) =>
        selectedPatient.isDependent
          ? a.patientUserId === selectedPatient.accountUserId && a.profileId === selectedPatient.id
          : a.patientUserId === selectedPatient.accountUserId &&
            (!a.profileId || a.profileId === selectedPatient.accountUserId),
      )
      .sort((a, b) => `${b.date}T${b.slotTime}`.localeCompare(`${a.date}T${a.slotTime}`));
  }, [store.appointments, selectedPatient]);

  const [activeApptId, setActiveApptId] = useState<string>(
    focusedAppointmentId ?? patientAppointments[0]?.id ?? "",
  );

  useEffect(() => {
    if (focusedAppointmentId && patientAppointments.some((a) => a.id === focusedAppointmentId)) {
      setActiveApptId(focusedAppointmentId);
    } else if (!patientAppointments.some((a) => a.id === activeApptId)) {
      setActiveApptId(patientAppointments[0]?.id ?? "");
    }
  }, [focusedAppointmentId, patientAppointments, activeApptId]);

  const activeAppointment: AppointmentEntity | null =
    patientAppointments.find((a) => a.id === activeApptId) ?? patientAppointments[0] ?? null;

  // Candidate historical/other visits available to overlay alongside the active visit being edited
  const comparisonCandidates = useMemo(() => {
    if (!activeAppointment) return [];
    return patientAppointments.filter((a) => a.id !== activeAppointment.id);
  }, [patientAppointments, activeAppointment]);

  // Resolve the selected historical visit to overlay alongside the current visit
  const overlayAppointment: AppointmentEntity | null = useMemo(() => {
    if (!activeAppointment || comparisonCandidates.length === 0) return null;
    const requestedId = overlayReferenceAppointmentId ?? localOverlayApptId;
    if (requestedId) {
      const matched = comparisonCandidates.find((a) => a.id === requestedId);
      if (matched) return matched;
    }
    // Default to the most recent visit immediately preceding the active visit chronologically
    const activeIndexInDesc = patientAppointments.findIndex((a) => a.id === activeAppointment.id);
    const immediatePrevious =
      activeIndexInDesc >= 0 ? patientAppointments[activeIndexInDesc + 1] : null;
    return immediatePrevious ?? comparisonCandidates[0] ?? null;
  }, [
    activeAppointment,
    comparisonCandidates,
    overlayReferenceAppointmentId,
    localOverlayApptId,
    patientAppointments,
  ]);

  const handleChangeOverlayApptId = (nextId: string) => {
    if (onSelectOverlayReferenceAppointment) {
      onSelectOverlayReferenceAppointment(nextId);
    } else {
      setLocalOverlayApptId(nextId);
    }
  };

  // Log clinical dossier access once per patient switch
  useEffect(() => {
    clinicActions.logDoctorRecordAccess(selectedPatient.accountUserId, selectedPatient.fullName);
  }, [selectedPatient.accountUserId, selectedPatient.id, selectedPatient.fullName]);

  // Dual-lane isolated clinical notes state (Doctor-Only Private vs Patient-Visible Summary)
  const [privateNotesDraft, setPrivateNotesDraft] = useState(
    activeAppointment?.privateClinicalNotes ?? "",
  );
  const [patientSummaryDraft, setPatientSummaryDraft] = useState(
    activeAppointment?.patientVisibleSummary ?? "",
  );

  useEffect(() => {
    setPrivateNotesDraft(activeAppointment?.privateClinicalNotes ?? "");
    setPatientSummaryDraft(activeAppointment?.patientVisibleSummary ?? "");
  }, [
    activeAppointment?.id,
    activeAppointment?.privateClinicalNotes,
    activeAppointment?.patientVisibleSummary,
  ]);

  // Multi-remedy Prescription Composer state (respects Triage Assessment gate)
  const [triageVitals, setTriageVitals] = useState<TriageVitalsRecord | null>(() =>
    loadLatestTriageVitals(selectedPatient.id),
  );
  const [triageModalOpen, setTriageModalOpen] = useState(false);
  const [composerOpen, setComposerOpen] = useState(false);
  const [remedyRows, setRemedyRows] = useState<StructuredRemedy[]>([
    createEmptyRemedy("Natrum Muriaticum"),
  ]);
  const [selectedGuidelines, setSelectedGuidelines] = useState<string[]>([
    ...DEFAULT_DIETARY_CHECKLIST.slice(0, 3),
  ]);
  const [rxAdvice, setRxAdvice] = useState(
    "Follow evening rest routine and keep 30-minute buffer from coffee, mint, or camphor. Review progress in 14 days.",
  );

  useEffect(() => {
    setTriageVitals(loadLatestTriageVitals(selectedPatient.id));
    setComposerOpen(false);
    return subscribeTriageVitals(selectedPatient.id, (updated) => {
      setTriageVitals(updated);
    });
  }, [selectedPatient.id]);

  // Patient's home-tracked Daily Vitals & Symptom Severity (exact same storage namespace as Patient Dashboard)
  const dailyVitalsKey = selectedPatient.isDependent
    ? `${selectedPatient.accountUserId}__${selectedPatient.id}`
    : selectedPatient.accountUserId;
  const dailyVitals = useDailyVitals(dailyVitalsKey);
  const latestHomeVital = dailyVitals[dailyVitals.length - 1] ?? null;
  const [vitalsMetric, setVitalsMetric] = useState<"severity" | "bp" | "weight">("severity");

  // Doctor Follow-Up Consultation Scheduler state
  const [followUpOpen, setFollowUpOpen] = useState(false);
  const [followUpDate, setFollowUpDate] = useState(getIstTodayString(14));
  const [followUpSlot, setFollowUpSlot] = useState<string>("18:30");
  const [followUpChannel, setFollowUpChannel] = useState<CallChannel>("whatsapp_video");
  const [followUpReason, setFollowUpReason] = useState("14-Day Constitutional Follow-Up Review");

  const occupiedSlotsOnFollowUpDate = useMemo(() => {
    return new Set(
      store.appointments
        .filter((a) => a.date === followUpDate && a.status !== "Cancelled")
        .map((a) => a.slotTime),
    );
  }, [store.appointments, followUpDate]);

  const handleScheduleFollowUp = (e: React.FormEvent) => {
    e.preventDefault();
    const res = clinicActions.bookAppointment({
      patientUserId: selectedPatient.accountUserId,
      profileId: selectedPatient.id,
      patientName: selectedPatient.fullName,
      patientAge: selectedPatient.age,
      patientGender: selectedPatient.gender,
      patientMobile: selectedPatient.contact,
      patientEmail: selectedPatient.email,
      date: followUpDate,
      slotTime: followUpSlot,
      callChannel: followUpChannel,
      reason: followUpReason.trim() || "Constitutional Follow-Up Review",
      symptoms: activeAppointment?.symptoms || "Scheduled follow-up assessment",
      duration: activeAppointment?.duration || "Follow-up",
      currentMedications: activeAppointment?.currentMedications || "Ongoing homoeopathic course",
      allergies: activeAppointment?.allergies || "None known",
      attachedDocuments: [],
    });

    if (!res.ok || !res.appointment) {
      toast.error(res.error ?? "Unable to schedule follow-up slot.");
      return;
    }

    void triggerAppointmentConfirmationSms(res.appointment);
    setFollowUpOpen(false);
    toast.success(`Follow-Up Scheduled · ${res.appointment.token}`, {
      description: `${selectedPatient.fullName} booked for ${followUpDate} (${formatSlotRange(followUpSlot)}) · Confirmation SMS queued.`,
    });
  };

  // Uploaded lab reports & previous prescriptions for this patient
  const patientDocuments = useMemo(
    () =>
      store.documents
        .filter(
          (d) =>
            d.patientUserId === selectedPatient.accountUserId &&
            (!d.profileId || d.profileId === selectedPatient.id),
        )
        .sort((a, b) => b.uploadedAt.localeCompare(a.uploadedAt)),
    [store.documents, selectedPatient],
  );

  const allPrescriptions = useMemo(() => {
    const list: { appt: AppointmentEntity; rx: PrescriptionVersion }[] = [];
    for (const appt of patientAppointments) {
      for (const rx of appt.prescriptions) {
        list.push({ appt, rx });
      }
    }
    return list.sort((a, b) => b.rx.issuedAt.localeCompare(a.rx.issuedAt));
  }, [patientAppointments]);

  const handleSaveDualNotes = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeAppointment) {
      toast.error("No consultation visit selected to attach notes.");
      return;
    }
    clinicActions.saveDoctorNotes(
      activeAppointment.id,
      privateNotesDraft.trim(),
      patientSummaryDraft.trim(),
    );
    toast.success("Dual-Lane Clinical Notes Saved", {
      description: `Private clinical rubrics remain isolated; patient summary synced for ${activeAppointment.token}.`,
    });
  };

  const handleOpenPrescriptionComposer = () => {
    const freshTriage = loadLatestTriageVitals(selectedPatient.id);
    setTriageVitals(freshTriage);
    if (!freshTriage) {
      setTriageModalOpen(true);
      toast.info("Triage Assessment Required", {
        description: `Record BP, temperature, and pulse for ${selectedPatient.fullName} before composing a digital prescription.`,
      });
      return;
    }
    setComposerOpen((prev) => !prev);
  };

  const handleAddQuickRemedy = (remedyName: string) => {
    setRemedyRows((prev) => {
      if (prev.length === 1 && !prev[0]?.remedyName.trim()) {
        return [{ ...prev[0]!, remedyName }];
      }
      return [...prev, createEmptyRemedy(remedyName)];
    });
  };

  const handleToggleGuideline = (item: string) => {
    setSelectedGuidelines((prev) =>
      prev.includes(item) ? prev.filter((g) => g !== item) : [...prev, item],
    );
  };

  const handleIssueMultiRemedyRx = (e: React.FormEvent) => {
    e.preventDefault();
    const freshTriage = loadLatestTriageVitals(selectedPatient.id);
    setTriageVitals(freshTriage);
    if (!freshTriage) {
      setTriageModalOpen(true);
      return;
    }
    if (!activeAppointment) {
      toast.error("Select a consultation visit first.");
      return;
    }
    const validRemedies = remedyRows.filter((r) => r.remedyName.trim().length > 0);
    if (validRemedies.length === 0) {
      toast.error("Add at least one homoeopathic remedy.");
      return;
    }

    clinicActions.issuePrescription(activeAppointment.id, {
      remedies: validRemedies.map((r) => ({
        ...r,
        remedyName: r.remedyName.trim(),
        potency: r.potency.trim() || "200C",
        form: r.form.trim() || "Sugar Globules (No. 30)",
        frequency: r.frequency.trim() || "Twice daily",
        duration: r.duration.trim() || "14 Days",
        instructions: r.instructions?.trim() || undefined,
      })),
      dietaryGuidelines:
        selectedGuidelines.length > 0 ? selectedGuidelines : DEFAULT_DIETARY_CHECKLIST.slice(0, 3),
      patientSummaryNote: `${rxAdvice.trim()} (Triage Vitals: ${formatTriageSummaryLine(freshTriage)})`,
    });

    setComposerOpen(false);
    toast.success("Digital Prescription Signed & Issued", {
      description: `${validRemedies.length} remedies issued for ${selectedPatient.fullName} (${activeAppointment.token}). Patient notified.`,
    });
  };

  return (
    <div
      ref={dossierContainerRef}
      data-dossier-visible={isDossierVisible ? "true" : "false"}
      className={cn(
        "space-y-6 transform-gpu transition-[opacity,transform] duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] motion-reduce:transition-none motion-reduce:transform-none",
        isDossierVisible ? "opacity-100 translate-y-0" : "opacity-0 translate-y-6",
      )}
    >
      {/* Core Clinician Consultation Panel (Triage Gate, Crimson Allergy Alert, Health Summary + PDF, Rich-Text Clinical Notes) */}
      <ClinicianConsultationPanel
        clinician={doctor}
        selectedPatient={selectedPatient}
        locale={locale}
      />

      {/* Consultation Selector Strip when patient has multiple visits */}
      {patientAppointments.length > 0 && (
        <section className="clinical-hairline-card p-5 sm:p-6 space-y-5">
          <div className="flex flex-col gap-3 border-b border-border pb-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h3 className="font-display text-base font-bold text-foreground">
                {isTa
                  ? "மருத்துவர் தனிப்பட்ட குறிப்புகள் & விரிவான மருந்து சீட்டு"
                  : "Doctor-Isolated Case Notes & Multi-Remedy Prescription Desk"}
              </h3>
              <p className="mt-0.5 text-xs text-muted-foreground">
                {activeAppointment
                  ? `Active Visit: ${activeAppointment.token} · ${activeAppointment.date} · ${formatSlotRange(activeAppointment.slotTime)} · ${activeAppointment.status}`
                  : "Select a consultation visit below to document isolated rubrics or issue a versioned prescription."}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {patientAppointments.length > 1 && (
                <select
                  aria-label="Select consultation visit"
                  value={activeAppointment?.id ?? ""}
                  onChange={(e) => setActiveApptId(e.target.value)}
                  className="h-9 rounded-[8px] border border-input bg-background px-3 text-xs font-medium text-foreground focus:border-primary focus:outline-none"
                >
                  {patientAppointments.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.token} · {a.date} ({a.status})
                    </option>
                  ))}
                </select>
              )}

              {patientAppointments.length > 1 && (
                <Button
                  type="button"
                  size="sm"
                  variant={isOverlayActive ? "default" : "outline"}
                  onClick={handleToggleOverlay}
                  className={cn("whitespace-nowrap shrink-0", isOverlayActive && "btn-mayfly")}
                >
                  <Layers className="h-3.5 w-3.5" />
                  <span>
                    {isTa
                      ? "முந்தைய வருகை ஒப்பீடு"
                      : isOverlayActive
                        ? "Hide Previous Visit Overlay"
                        : "Overlay Previous Visit Notes"}
                  </span>
                </Button>
              )}

              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => setFollowUpOpen((prev) => !prev)}
                className="whitespace-nowrap shrink-0"
              >
                <CalendarPlus className="h-3.5 w-3.5 text-primary" />
                <span>{followUpOpen ? "Close Follow-Up" : "Schedule Follow-Up"}</span>
              </Button>

              <Button
                type="button"
                size="sm"
                onClick={handleOpenPrescriptionComposer}
                className="btn-mayfly whitespace-nowrap shrink-0"
              >
                {triageVitals ? (
                  <FilePlus2 className="h-3.5 w-3.5" />
                ) : (
                  <Lock className="h-3.5 w-3.5" />
                )}
                <span>{composerOpen ? "Close Rx Composer" : "Compose Multi-Remedy Rx"}</span>
              </Button>
            </div>
          </div>

          {/* Inline Doctor Follow-Up Appointment Scheduler */}
          {followUpOpen && (
            <form
              onSubmit={handleScheduleFollowUp}
              className="animate-clinical-in space-y-3.5 rounded-[10px] border border-primary/40 bg-surface/55 p-4"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-2.5">
                <p className="text-xs font-semibold text-foreground">
                  Schedule Follow-Up Evening Slot for {selectedPatient.fullName}
                </p>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setFollowUpDate(getIstTodayString(7))}
                    className="rounded-[6px] border border-border bg-background px-2 py-1 text-[11px] font-medium hover:border-primary/50"
                  >
                    +7 Days
                  </button>
                  <button
                    type="button"
                    onClick={() => setFollowUpDate(getIstTodayString(14))}
                    className="rounded-[6px] border border-border bg-background px-2 py-1 text-[11px] font-medium hover:border-primary/50"
                  >
                    +14 Days
                  </button>
                  <button
                    type="button"
                    onClick={() => setFollowUpDate(getIstTodayString(30))}
                    className="rounded-[6px] border border-border bg-background px-2 py-1 text-[11px] font-medium hover:border-primary/50"
                  >
                    +30 Days
                  </button>
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                <label className="block text-xs">
                  <span className="font-medium text-foreground">Follow-Up Date (IST) *</span>
                  <input
                    type="date"
                    required
                    min={getIstTodayString(0)}
                    value={followUpDate}
                    onChange={(e) => setFollowUpDate(e.target.value)}
                    className="mt-1 h-9 w-full rounded-[8px] border border-input bg-background px-2.5 text-xs text-foreground focus:border-primary focus:outline-none"
                  />
                </label>

                <label className="block text-xs">
                  <span className="font-medium text-foreground">Evening Slot *</span>
                  <select
                    value={followUpSlot}
                    onChange={(e) => setFollowUpSlot(e.target.value)}
                    className="mt-1 h-9 w-full rounded-[8px] border border-input bg-background px-2.5 text-xs text-foreground focus:border-primary focus:outline-none"
                  >
                    {EVENING_SLOTS.map((s) => {
                      const taken = occupiedSlotsOnFollowUpDate.has(s.time);
                      return (
                        <option key={s.time} value={s.time} disabled={taken}>
                          {s.label} {taken ? "(Booked)" : ""}
                        </option>
                      );
                    })}
                  </select>
                </label>

                <label className="block text-xs">
                  <span className="font-medium text-foreground">Call Channel</span>
                  <select
                    value={followUpChannel}
                    onChange={(e) => setFollowUpChannel(e.target.value as CallChannel)}
                    className="mt-1 h-9 w-full rounded-[8px] border border-input bg-background px-2.5 text-xs text-foreground focus:border-primary focus:outline-none"
                  >
                    <option value="whatsapp_video">WhatsApp Video</option>
                    <option value="whatsapp_voice">WhatsApp Voice</option>
                    <option value="cellular_phone">Cellular Phone</option>
                  </select>
                </label>

                <label className="block text-xs">
                  <span className="font-medium text-foreground">Follow-Up Focus</span>
                  <input
                    type="text"
                    value={followUpReason}
                    onChange={(e) => setFollowUpReason(e.target.value)}
                    className="mt-1 h-9 w-full rounded-[8px] border border-input bg-background px-3 text-xs text-foreground focus:border-primary focus:outline-none"
                  />
                </label>
              </div>

              <div className="flex justify-end gap-2">
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => setFollowUpOpen(false)}
                >
                  Cancel
                </Button>
                <Button type="submit" size="sm" className="btn-mayfly whitespace-nowrap">
                  <CalendarPlus className="h-3.5 w-3.5" />
                  <span>Confirm Follow-Up &amp; Send SMS</span>
                </Button>
              </div>
            </form>
          )}

          {/* Synced Quick Triage Vitals & Flags Summary Strip directly above Dual-Lane Notes */}
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-[8px] border border-border bg-surface/55 px-3.5 py-2.5 text-xs">
            <div className="flex flex-wrap items-center gap-2 min-w-0">
              <HeartPulse className="h-3.5 w-3.5 shrink-0 text-primary" aria-hidden="true" />
              {triageVitals ? (
                <>
                  <span className="font-semibold text-foreground">Quick Triage:</span>
                  <span className="tabular-clinical font-mono text-foreground">
                    {formatTriageSummaryLine(triageVitals)}
                  </span>
                  <span aria-hidden="true" className="text-border">
                    ·
                  </span>
                  <span className="text-muted-foreground">{triageVitals.priority}</span>
                  {triageVitals.flags && triageVitals.flags.length > 0 && (
                    <>
                      <span aria-hidden="true" className="text-border">
                        ·
                      </span>
                      <span className="font-semibold text-crimson">
                        {triageVitals.flags.map((f) => getTriageFlagLabel(f, isTa)).join(" · ")}
                      </span>
                    </>
                  )}
                </>
              ) : (
                <span className="text-muted-foreground">
                  No consultation vitals recorded yet — record BP, SpO2, Pulse &amp; triage flags in{" "}
                  <strong className="font-semibold text-foreground">Quick Triage</strong> above.
                </span>
              )}
            </div>
            <button
              type="button"
              onClick={() => {
                document
                  .getElementById("quick-triage")
                  ?.scrollIntoView({ behavior: "smooth", block: "center" });
              }}
              className="text-xs font-semibold text-primary hover:underline whitespace-nowrap shrink-0 cursor-pointer"
            >
              {triageVitals ? "Edit Quick Triage ↑" : "Record Quick Triage ↑"}
            </button>
          </div>

          {/* Side-by-Side Previous Visit Notes & Symptoms Overlay for Longitudinal Reference */}
          {isOverlayActive && activeAppointment && (
            <div className="animate-clinical-in rounded-[10px] border border-primary/45 bg-accent/15 p-4 space-y-4">
              <div className="flex flex-col gap-2.5 border-b border-border/70 pb-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="space-y-0.5">
                  <p className="inline-flex items-center gap-1.5 font-display text-xs font-bold text-foreground">
                    <Layers className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
                    <span>
                      {isTa
                        ? "நீண்டகால ஒப்பீடு: முந்தைய வருகை குறிப்புகள் vs தற்போதைய வருகை"
                        : "Longitudinal Reference Overlay: Previous Visit Findings Alongside Current Visit"}
                    </span>
                  </p>
                  <p className="tabular-clinical text-[11px] text-muted-foreground">
                    {overlayAppointment
                      ? `Comparing Reference Visit (${overlayAppointment.token} · ${overlayAppointment.date}) alongside Active Visit (${activeAppointment.token} · ${activeAppointment.date})`
                      : "Only one consultation visit exists for this patient so far."}
                  </p>
                </div>

                {comparisonCandidates.length > 0 && overlayAppointment && (
                  <div className="flex flex-wrap items-center gap-2">
                    <label
                      htmlFor="dossier-overlay-visit-select"
                      className="text-[11px] font-medium text-muted-foreground whitespace-nowrap"
                    >
                      Reference Visit:
                    </label>
                    <select
                      id="dossier-overlay-visit-select"
                      value={overlayAppointment.id}
                      onChange={(e) => handleChangeOverlayApptId(e.target.value)}
                      className="h-8 rounded-[6px] border border-input bg-background px-2.5 text-xs font-medium text-foreground focus:border-primary focus:outline-none"
                    >
                      {comparisonCandidates.map((cand) => (
                        <option key={cand.id} value={cand.id}>
                          {cand.token} · {cand.date} — {cand.reason.slice(0, 32)}
                        </option>
                      ))}
                    </select>
                  </div>
                )}
              </div>

              {!overlayAppointment ? (
                <p className="text-xs text-muted-foreground">
                  No prior consultation visit is available to overlay for {selectedPatient.fullName}
                  .
                </p>
              ) : (
                <div className="grid gap-4 lg:grid-cols-2">
                  {/* Left Column: Selected Previous Visit Symptoms, Rubrics & Prescriptions */}
                  <div className="rounded-[8px] border border-border bg-card/90 p-3.5 space-y-3 text-xs">
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border/60 pb-2">
                      <div className="tabular-clinical flex flex-wrap items-center gap-1.5">
                        <span className="font-display font-bold text-foreground">
                          Reference Visit
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono font-bold text-primary">
                          {overlayAppointment.token}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="text-muted-foreground">{overlayAppointment.date}</span>
                      </div>
                      <span className="text-[11px] font-medium text-muted-foreground">
                        {overlayAppointment.status}
                      </span>
                    </div>

                    <div className="space-y-1.5">
                      <p className="leading-relaxed text-muted-foreground">
                        <strong className="font-semibold text-foreground">Chief Complaint:</strong>{" "}
                        {overlayAppointment.reason}
                      </p>
                      <p className="leading-relaxed text-muted-foreground">
                        <strong className="font-semibold text-foreground">
                          Symptoms &amp; Modalities:
                        </strong>{" "}
                        {overlayAppointment.symptoms || "None recorded"}
                        {overlayAppointment.duration ? ` (${overlayAppointment.duration})` : ""}
                      </p>
                      <p className="text-muted-foreground">
                        <strong className="font-semibold text-foreground">Medications:</strong>{" "}
                        {overlayAppointment.currentMedications || "None reported"} ·{" "}
                        <strong className="font-semibold text-foreground">Allergies:</strong>{" "}
                        {overlayAppointment.allergies || "None known"}
                      </p>
                    </div>

                    <div className="grid gap-2.5 border-t border-border/60 pt-2.5 sm:grid-cols-2">
                      <div className="rounded-[6px] border border-border bg-surface/55 p-2.5 space-y-1">
                        <div className="flex items-center justify-between gap-1">
                          <p className="inline-flex items-center gap-1 text-[11px] font-semibold text-crimson">
                            <Lock className="h-3 w-3" aria-hidden="true" />
                            <span>Previous Private Rubrics</span>
                          </p>
                          {overlayAppointment.privateClinicalNotes && (
                            <button
                              type="button"
                              onClick={() => {
                                const prefix = `[Ref ${overlayAppointment.token} · ${overlayAppointment.date}]: ${overlayAppointment.privateClinicalNotes}`;
                                setPrivateNotesDraft((prev) =>
                                  prev.trim() ? `${prev.trim()}\n\n${prefix}` : prefix,
                                );
                                toast.success("Appended previous rubrics to current draft");
                              }}
                              className="inline-flex items-center gap-1 text-[10px] font-semibold text-primary hover:underline cursor-pointer"
                              title="Append these previous rubrics into the current private notes draft"
                            >
                              <CopyPlus className="h-3 w-3" />
                              <span>Cite</span>
                            </button>
                          )}
                        </div>
                        <p className="text-[11px] leading-relaxed text-foreground/90 whitespace-pre-wrap">
                          {overlayAppointment.privateClinicalNotes ||
                            "No private rubric notes recorded on this visit."}
                        </p>
                      </div>

                      <div className="rounded-[6px] border border-border bg-surface/55 p-2.5 space-y-1">
                        <div className="flex items-center justify-between gap-1">
                          <p className="inline-flex items-center gap-1 text-[11px] font-semibold text-primary">
                            <Eye className="h-3 w-3" aria-hidden="true" />
                            <span>Previous Visit Summary</span>
                          </p>
                          {overlayAppointment.patientVisibleSummary && (
                            <button
                              type="button"
                              onClick={() => {
                                const prefix = `Follow-up to ${overlayAppointment.date} (${overlayAppointment.token}): ${overlayAppointment.patientVisibleSummary}`;
                                setPatientSummaryDraft((prev) =>
                                  prev.trim() ? `${prev.trim()}\n\n${prefix}` : prefix,
                                );
                                toast.success("Appended previous summary context to current draft");
                              }}
                              className="inline-flex items-center gap-1 text-[10px] font-semibold text-primary hover:underline cursor-pointer"
                              title="Append previous visit summary context into current summary draft"
                            >
                              <CopyPlus className="h-3 w-3" />
                              <span>Cite</span>
                            </button>
                          )}
                        </div>
                        <p className="text-[11px] leading-relaxed text-foreground/90 whitespace-pre-wrap">
                          {overlayAppointment.patientVisibleSummary ||
                            "No patient-visible summary recorded on this visit."}
                        </p>
                      </div>
                    </div>

                    {overlayAppointment.prescriptions.length > 0 && (
                      <div className="border-t border-border/60 pt-2 space-y-1">
                        <p className="inline-flex items-center gap-1 text-[11px] font-semibold text-foreground">
                          <Pill className="h-3 w-3 text-primary" aria-hidden="true" />
                          <span>Remedies Prescribed on {overlayAppointment.token}:</span>
                        </p>
                        <ul className="space-y-0.5 text-[11px] text-muted-foreground">
                          {overlayAppointment.prescriptions
                            .filter((rx) => rx.isCurrent)
                            .flatMap((rx) => rx.remedies)
                            .map((rem) => (
                              <li key={rem.id}>
                                <strong className="font-semibold text-foreground">
                                  {rem.remedyName} {rem.potency}
                                </strong>{" "}
                                ({rem.form}) — {rem.frequency} · {rem.duration}
                              </li>
                            ))}
                        </ul>
                      </div>
                    )}
                  </div>

                  {/* Right Column: Current Active Visit Symptoms & Findings Being Edited */}
                  <div className="rounded-[8px] border border-primary/50 bg-card p-3.5 space-y-3 text-xs">
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border/60 pb-2">
                      <div className="tabular-clinical flex flex-wrap items-center gap-1.5">
                        <span className="font-display font-bold text-primary">
                          Current Active Visit (Editing)
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono font-bold text-foreground">
                          {activeAppointment.token}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="text-muted-foreground">{activeAppointment.date}</span>
                      </div>
                      <span className="text-[11px] font-semibold text-primary">
                        {activeAppointment.status}
                      </span>
                    </div>

                    <div className="space-y-1.5">
                      <p className="leading-relaxed text-muted-foreground">
                        <strong className="font-semibold text-foreground">Chief Complaint:</strong>{" "}
                        {activeAppointment.reason}
                      </p>
                      <p className="leading-relaxed text-muted-foreground">
                        <strong className="font-semibold text-foreground">
                          Symptoms &amp; Modalities:
                        </strong>{" "}
                        {activeAppointment.symptoms || "None recorded"}
                        {activeAppointment.duration ? ` (${activeAppointment.duration})` : ""}
                      </p>
                      <p className="text-muted-foreground">
                        <strong className="font-semibold text-foreground">Medications:</strong>{" "}
                        {activeAppointment.currentMedications || "None reported"} ·{" "}
                        <strong className="font-semibold text-foreground">Allergies:</strong>{" "}
                        {activeAppointment.allergies || "None known"}
                      </p>
                    </div>

                    <div className="grid gap-2.5 border-t border-border/60 pt-2.5 sm:grid-cols-2">
                      <div className="rounded-[6px] border border-primary/30 bg-surface/40 p-2.5 space-y-1">
                        <p className="inline-flex items-center gap-1 text-[11px] font-semibold text-crimson">
                          <Lock className="h-3 w-3" aria-hidden="true" />
                          <span>Active Rubric Draft (Live Preview)</span>
                        </p>
                        <p className="text-[11px] leading-relaxed text-foreground/90 whitespace-pre-wrap">
                          {privateNotesDraft.trim() ||
                            "No private rubric notes entered yet for this active visit."}
                        </p>
                      </div>

                      <div className="rounded-[6px] border border-primary/30 bg-surface/40 p-2.5 space-y-1">
                        <p className="inline-flex items-center gap-1 text-[11px] font-semibold text-primary">
                          <Eye className="h-3 w-3" aria-hidden="true" />
                          <span>Active Summary Draft (Live Preview)</span>
                        </p>
                        <p className="text-[11px] leading-relaxed text-foreground/90 whitespace-pre-wrap">
                          {patientSummaryDraft.trim() ||
                            "No patient-visible summary entered yet for this active visit."}
                        </p>
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Dual-Lane Isolated Notes Form */}
          <form onSubmit={handleSaveDualNotes} className="space-y-4">
            <div className="grid gap-4 lg:grid-cols-2">
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <label
                    htmlFor="doctor-private-notes"
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-foreground"
                  >
                    <Lock className="h-3.5 w-3.5 text-crimson" aria-hidden="true" />
                    <span>Private Clinical Notes (Constitutional Rubrics)</span>
                  </label>
                  <span className="text-[11px] font-medium text-crimson">
                    Doctor-Only · Hidden from Patient &amp; PDFs
                  </span>
                </div>
                <textarea
                  id="doctor-private-notes"
                  rows={4}
                  value={privateNotesDraft}
                  onChange={(e) => setPrivateNotesDraft(e.target.value)}
                  placeholder="Document constitutional rubrics, mental generals, thermal modalities, miasmatic assessment, and remedy differentials..."
                  className="w-full rounded-[8px] border border-border bg-surface/65 px-3.5 py-2.5 text-xs leading-relaxed text-foreground focus:border-primary focus:outline-none"
                />
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <label
                    htmlFor="doctor-patient-summary"
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-foreground"
                  >
                    <Eye className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
                    <span>Patient-Visible Visit Summary</span>
                  </label>
                  <span className="text-[11px] font-medium text-muted-foreground">
                    Visible in Patient Portal &amp; History PDF
                  </span>
                </div>
                <textarea
                  id="doctor-patient-summary"
                  rows={4}
                  value={patientSummaryDraft}
                  onChange={(e) => setPatientSummaryDraft(e.target.value)}
                  placeholder="Write clear recovery observations, lifestyle adjustments, and follow-up interval visible to the patient..."
                  className="w-full rounded-[8px] border border-border bg-background px-3.5 py-2.5 text-xs leading-relaxed text-foreground focus:border-primary focus:outline-none"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <p className="text-[11px] text-muted-foreground">
                Strict Clinical Privacy Boundary: Only the right-hand summary is ever shared with{" "}
                <span className="font-medium text-foreground">{selectedPatient.fullName}</span>.
              </p>
              <Button type="submit" size="sm" variant="outline" className="whitespace-nowrap">
                <Save className="h-3.5 w-3.5 text-primary" />
                <span>Save Dual Notes</span>
              </Button>
            </div>
          </form>

          {/* Multi-Remedy Digital Prescription Composer (Triage-Gated) */}
          {composerOpen && triageVitals && activeAppointment && (
            <form
              onSubmit={handleIssueMultiRemedyRx}
              className="animate-clinical-in space-y-5 border-t border-border pt-5"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h4 className="font-display text-sm font-bold text-foreground">
                    Versioned Digital Prescription Composer (Next: v
                    {activeAppointment.prescriptions.length + 1})
                  </h4>
                  <p className="tabular-clinical mt-0.5 text-xs text-muted-foreground">
                    Triage Verified: {formatTriageSummaryLine(triageVitals)} · Signed by Dr.
                    Sriindhuja C (Reg. 9496)
                  </p>
                </div>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => setRemedyRows((prev) => [...prev, createEmptyRemedy("")])}
                  className="whitespace-nowrap"
                >
                  <Plus className="h-3.5 w-3.5 text-primary" />
                  <span>Add Remedy Row</span>
                </Button>
              </div>

              {/* Classical Homoeopathic Quick Remedy Palette */}
              <div className="space-y-2">
                <p className="text-xs font-medium text-muted-foreground">
                  Quick Remedy Palette (click to append):
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {COMMON_REMEDIES.slice(0, 12).map((name) => (
                    <button
                      key={name}
                      type="button"
                      onClick={() => handleAddQuickRemedy(name)}
                      className="rounded-[8px] border border-border bg-background px-2.5 py-1 text-xs font-medium text-foreground transition-colors hover:border-primary/50 hover:bg-accent/50 whitespace-nowrap"
                    >
                      + {name}
                    </button>
                  ))}
                </div>
              </div>

              {/* Structured Remedy Rows */}
              <div className="divide-y divide-border rounded-[10px] border border-border bg-surface/40">
                {remedyRows.map((row, index) => (
                  <div key={row.id} className="space-y-3 p-4">
                    <div className="flex items-center justify-between gap-2">
                      <span className="tabular-clinical text-xs font-semibold text-primary">
                        Remedy {index + 1}
                      </span>
                      {remedyRows.length > 1 && (
                        <button
                          type="button"
                          onClick={() =>
                            setRemedyRows((prev) => prev.filter((item) => item.id !== row.id))
                          }
                          className="inline-flex items-center gap-1 text-xs font-medium text-crimson hover:underline"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          <span>Remove</span>
                        </button>
                      )}
                    </div>

                    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                      <label className="block text-xs sm:col-span-2">
                        <span className="font-medium text-foreground">Remedy Name *</span>
                        <input
                          type="text"
                          required
                          value={row.remedyName}
                          onChange={(e) => {
                            const val = e.target.value;
                            setRemedyRows((prev) =>
                              prev.map((m) => (m.id === row.id ? { ...m, remedyName: val } : m)),
                            );
                          }}
                          placeholder="e.g. Natrum Muriaticum"
                          className="mt-1 h-9 w-full rounded-[8px] border border-input bg-background px-3 text-xs text-foreground focus:border-primary focus:outline-none"
                        />
                      </label>

                      <label className="block text-xs">
                        <span className="font-medium text-foreground">Potency *</span>
                        <select
                          value={row.potency}
                          onChange={(e) => {
                            const val = e.target.value;
                            setRemedyRows((prev) =>
                              prev.map((m) => (m.id === row.id ? { ...m, potency: val } : m)),
                            );
                          }}
                          className="mt-1 h-9 w-full rounded-[8px] border border-input bg-background px-2.5 text-xs text-foreground focus:border-primary focus:outline-none"
                        >
                          {POTENCY_OPTIONS.map((p) => (
                            <option key={p} value={p}>
                              {p}
                            </option>
                          ))}
                        </select>
                      </label>

                      <label className="block text-xs">
                        <span className="font-medium text-foreground">Form</span>
                        <select
                          value={row.form}
                          onChange={(e) => {
                            const val = e.target.value;
                            setRemedyRows((prev) =>
                              prev.map((m) => (m.id === row.id ? { ...m, form: val } : m)),
                            );
                          }}
                          className="mt-1 h-9 w-full rounded-[8px] border border-input bg-background px-2.5 text-xs text-foreground focus:border-primary focus:outline-none"
                        >
                          {FORM_OPTIONS.map((f) => (
                            <option key={f} value={f}>
                              {f}
                            </option>
                          ))}
                        </select>
                      </label>

                      <label className="block text-xs sm:col-span-2">
                        <span className="font-medium text-foreground">Dosage &amp; Frequency</span>
                        <input
                          type="text"
                          value={row.frequency}
                          onChange={(e) => {
                            const val = e.target.value;
                            setRemedyRows((prev) =>
                              prev.map((m) => (m.id === row.id ? { ...m, frequency: val } : m)),
                            );
                          }}
                          className="mt-1 h-9 w-full rounded-[8px] border border-input bg-background px-3 text-xs text-foreground focus:border-primary focus:outline-none"
                        />
                      </label>

                      <label className="block text-xs">
                        <span className="font-medium text-foreground">Duration</span>
                        <input
                          type="text"
                          value={row.duration}
                          onChange={(e) => {
                            const val = e.target.value;
                            setRemedyRows((prev) =>
                              prev.map((m) => (m.id === row.id ? { ...m, duration: val } : m)),
                            );
                          }}
                          className="mt-1 h-9 w-full rounded-[8px] border border-input bg-background px-3 text-xs text-foreground focus:border-primary focus:outline-none"
                        />
                      </label>

                      <label className="block text-xs">
                        <span className="font-medium text-foreground">Special Note</span>
                        <input
                          type="text"
                          value={row.instructions ?? ""}
                          onChange={(e) => {
                            const val = e.target.value;
                            setRemedyRows((prev) =>
                              prev.map((m) => (m.id === row.id ? { ...m, instructions: val } : m)),
                            );
                          }}
                          className="mt-1 h-9 w-full rounded-[8px] border border-input bg-background px-3 text-xs text-foreground focus:border-primary focus:outline-none"
                        />
                      </label>
                    </div>
                  </div>
                ))}
              </div>

              {/* Classical Homoeopathic Dietary Checklist */}
              <div className="space-y-2">
                <p className="text-xs font-semibold text-foreground">
                  Dietary &amp; Remedy Handling Guidelines
                </p>
                <div className="grid gap-2 sm:grid-cols-2">
                  {DEFAULT_DIETARY_CHECKLIST.map((guideline) => {
                    const checked = selectedGuidelines.includes(guideline);
                    return (
                      <label
                        key={guideline}
                        className="flex cursor-pointer items-start gap-2.5 rounded-[8px] border border-border bg-background p-2.5 text-xs text-foreground hover:border-primary/40"
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => handleToggleGuideline(guideline)}
                          className="mt-0.5 h-4 w-4 accent-primary"
                        />
                        <span className="leading-snug">{guideline}</span>
                      </label>
                    );
                  })}
                </div>
              </div>

              <label className="block text-xs">
                <span className="font-semibold text-foreground">
                  Clinical Advice &amp; Follow-Up Instructions
                </span>
                <textarea
                  rows={2}
                  value={rxAdvice}
                  onChange={(e) => setRxAdvice(e.target.value)}
                  className="mt-1 w-full rounded-[8px] border border-input bg-background px-3 py-2 text-xs text-foreground focus:border-primary focus:outline-none"
                />
              </label>

              <div className="flex flex-wrap items-center justify-end gap-2">
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => setComposerOpen(false)}
                >
                  Cancel
                </Button>
                <Button type="submit" size="sm" className="btn-mayfly whitespace-nowrap">
                  <ShieldCheck className="h-3.5 w-3.5" />
                  <span>
                    Sign &amp; Issue Prescription v{activeAppointment.prescriptions.length + 1}
                  </span>
                </Button>
              </div>
            </form>
          )}
        </section>
      )}

      {/* Patient Home-Tracked Vitals & Symptom Severity Monitor (Read-Only Clinician View) */}
      <section className="clinical-hairline-card p-5 sm:p-6 space-y-5">
        <div className="flex flex-col gap-3 border-b border-border pb-4 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <h3 className="font-display text-base font-bold text-foreground">
              {isTa
                ? "நோயாளி தினசரி உடல்நலப் பதிவுகள் (வீட்டு கண்காணிப்பு)"
                : "Patient Home-Tracked Vitals & Symptom Trend"}
            </h3>
            <p className="mt-0.5 text-xs text-muted-foreground">
              Live daily logs submitted by {selectedPatient.fullName} from the Patient Dashboard
              {latestHomeVital
                ? ` · Latest: Severity ${latestHomeVital.symptomSeverity ?? "—"}/10 · BP ${
                    latestHomeVital.systolicBp && latestHomeVital.diastolicBp
                      ? `${latestHomeVital.systolicBp}/${latestHomeVital.diastolicBp} mmHg`
                      : "—"
                  } · Weight ${latestHomeVital.weightKg ? `${latestHomeVital.weightKg} kg` : "—"}`
                : "."}
            </p>
          </div>

          <div className="inline-flex items-center gap-1 rounded-[8px] border border-border bg-secondary/60 p-1 shrink-0">
            {(
              [
                ["severity", "Severity (1-10)"],
                ["bp", "Blood Pressure"],
                ["weight", "Weight (kg)"],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setVitalsMetric(key)}
                className={cn(
                  "rounded-[6px] px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap",
                  vitalsMetric === key
                    ? "bg-card text-foreground shadow-xs"
                    : "text-muted-foreground hover:text-foreground",
                )}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        <div className="h-56 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart
              data={dailyVitals.map((v) => ({
                label: formatShortDate(v.date),
                severity: v.symptomSeverity ?? null,
                systolic: v.systolicBp ?? null,
                diastolic: v.diastolicBp ?? null,
                weight: v.weightKg ?? null,
              }))}
              margin={{ top: 8, right: 16, left: -12, bottom: 4 }}
            >
              <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
              <XAxis
                dataKey="label"
                tick={{ fontSize: 11, fill: "var(--muted-foreground)" }}
                axisLine={false}
                tickLine={false}
              />
              <YAxis
                domain={vitalsMetric === "severity" ? [0, 10] : ["auto", "auto"]}
                tick={{ fontSize: 11, fill: "var(--muted-foreground)" }}
                axisLine={false}
                tickLine={false}
              />
              <Tooltip
                contentStyle={{
                  backgroundColor: "var(--popover)",
                  border: "1px solid var(--border)",
                  borderRadius: "8px",
                  fontSize: "12px",
                  color: "var(--popover-foreground)",
                }}
              />
              {vitalsMetric === "severity" && (
                <Line
                  type="monotone"
                  dataKey="severity"
                  name="Symptom Severity (1-10)"
                  stroke="#B58A4A"
                  strokeWidth={2.5}
                  dot={{ r: 3.5, fill: "#B58A4A" }}
                  activeDot={{ r: 5 }}
                  connectNulls
                />
              )}
              {vitalsMetric === "bp" && (
                <>
                  <Line
                    type="monotone"
                    dataKey="systolic"
                    name="Systolic BP (mmHg)"
                    stroke="#DC2626"
                    strokeWidth={2.2}
                    dot={{ r: 3.5, fill: "#DC2626" }}
                    connectNulls
                  />
                  <Line
                    type="monotone"
                    dataKey="diastolic"
                    name="Diastolic BP (mmHg)"
                    stroke="#B58A4A"
                    strokeWidth={2.2}
                    dot={{ r: 3.5, fill: "#B58A4A" }}
                    connectNulls
                  />
                </>
              )}
              {vitalsMetric === "weight" && (
                <Line
                  type="monotone"
                  dataKey="weight"
                  name="Weight (kg)"
                  stroke="#16A34A"
                  strokeWidth={2.5}
                  dot={{ r: 3.5, fill: "#16A34A" }}
                  connectNulls
                />
              )}
            </LineChart>
          </ResponsiveContainer>
        </div>
      </section>

      {/* Two-Column Split: Issued Prescriptions Archive & Uploaded Medical Reports */}
      <div className="grid gap-6 lg:grid-cols-2 items-start">
        {/* Issued Digital Prescriptions */}
        <section className="clinical-hairline-card p-5 sm:p-6 space-y-4">
          <div className="flex items-center justify-between border-b border-border pb-3">
            <h3 className="font-display text-base font-bold text-foreground">
              Issued Digital Prescriptions
            </h3>
            <span className="tabular-clinical text-xs text-muted-foreground">
              {allPrescriptions.length} total
            </span>
          </div>

          {allPrescriptions.length === 0 ? (
            <div className="py-8 text-center text-xs text-muted-foreground">
              <Pill className="mx-auto mb-2 h-5 w-5 text-primary/70" />
              No prescriptions issued yet for {selectedPatient.fullName}.
            </div>
          ) : (
            <div className="divide-y divide-border">
              {allPrescriptions.map(({ appt, rx }) => (
                <div key={rx.id} className="space-y-2 py-3.5 first:pt-0 last:pb-0">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="tabular-clinical text-xs font-semibold text-foreground">
                        {appt.token} · Prescription v{rx.version}
                        <span className="ml-2 font-normal text-muted-foreground">
                          {rx.isCurrent ? "Current" : "Archived"}
                        </span>
                      </p>
                      <p className="tabular-clinical mt-0.5 text-[11px] text-muted-foreground">
                        Issued {new Date(rx.issuedAt).toLocaleDateString("en-IN")} ·{" "}
                        {rx.remedies.length} remedies
                        {rx.acknowledgedAt ? " · Viewed by patient" : ""}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() => {
                          downloadPrescriptionPdf(appt, rx);
                          toast.success("Prescription PDF Downloaded", {
                            description: `${appt.token}_Prescription_v${rx.version}.pdf`,
                          });
                        }}
                        className="h-8 px-2.5 text-xs whitespace-nowrap shrink-0"
                      >
                        <Download className="h-3.5 w-3.5 text-primary" />
                        <span>Download Rx PDF</span>
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() => quickPrintPrescription(appt, rx, { triageVitals })}
                        className="h-8 px-2.5 text-xs whitespace-nowrap shrink-0"
                      >
                        <Printer className="h-3.5 w-3.5 text-primary" />
                        <span>Quick Print</span>
                      </Button>
                    </div>
                  </div>

                  <ul className="space-y-1 text-xs text-muted-foreground">
                    {rx.remedies.map((rem) => (
                      <li key={rem.id} className="leading-snug">
                        <span className="font-medium text-foreground">
                          {rem.remedyName} {rem.potency}
                        </span>{" "}
                        — {rem.frequency} ({rem.duration})
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Uploaded Medical Documents & Lab Reports */}
        <section className="clinical-hairline-card p-5 sm:p-6 space-y-4">
          <div className="flex items-center justify-between border-b border-border pb-3">
            <h3 className="font-display text-base font-bold text-foreground">
              Patient Uploaded Reports &amp; Vault
            </h3>
            <span className="tabular-clinical text-xs text-muted-foreground">
              {patientDocuments.length} files
            </span>
          </div>

          {patientDocuments.length === 0 ? (
            <div className="py-8 text-center text-xs text-muted-foreground">
              <FolderOpen className="mx-auto mb-2 h-5 w-5 text-primary/70" />
              No uploaded laboratory reports or documents for this profile yet.
            </div>
          ) : (
            <div className="divide-y divide-border">
              {patientDocuments.map((doc) => (
                <div
                  key={doc.id}
                  className="flex items-start justify-between gap-3 py-3 first:pt-0 last:pb-0"
                >
                  <div className="min-w-0">
                    <p className="truncate text-xs font-semibold text-foreground">{doc.fileName}</p>
                    <p className="tabular-clinical mt-0.5 text-[11px] text-muted-foreground">
                      {doc.category} · {(doc.sizeBytes / 1024).toFixed(0)} KB ·{" "}
                      {new Date(doc.uploadedAt).toLocaleDateString("en-IN")}
                    </p>
                    {doc.previewNote && (
                      <p className="mt-1 text-[11px] text-muted-foreground">{doc.previewNote}</p>
                    )}
                  </div>
                  <span
                    className={cn(
                      "shrink-0 text-[11px] font-medium whitespace-nowrap",
                      doc.source === "doctor_prescription"
                        ? "text-primary"
                        : "text-muted-foreground",
                    )}
                  >
                    {doc.source === "doctor_prescription" ? "Clinic Rx" : "Patient Upload"}
                  </span>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      {/* Triage Assessment Modal (for Multi-Remedy Rx Composer) */}
      <TriageAssessmentModal
        open={triageModalOpen}
        patientId={selectedPatient.id}
        patientName={selectedPatient.fullName}
        recordedBy={doctor.fullName}
        pendingActionLabel="Compose Multi-Remedy Prescription"
        initialVitals={triageVitals}
        locale={locale}
        onClose={() => setTriageModalOpen(false)}
        onComplete={(vitals) => {
          setTriageVitals(vitals);
          setTriageModalOpen(false);
          setComposerOpen(true);
        }}
      />
    </div>
  );
}
