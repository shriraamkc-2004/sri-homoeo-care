import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  FileText,
  Flag,
  PencilLine,
  Phone,
  RotateCcw,
  Stethoscope,
  Video,
  X,
} from "lucide-react";
import { toast } from "sonner";
import type { Locale } from "@/lib/i18n";
import { clinicActions, formatSlotRange, type AppointmentEntity } from "@/lib/clinic-store";
import {
  evaluateConsultationUrgency,
  isPendingConsultationStatus,
  URGENCY_ORDER,
  URGENCY_VISUALS,
  type ConsultationUrgencyLevel,
  type UrgencyOverrideMap,
} from "@/lib/clinical-triage";
import { getPatientInitials, usePatientPhoto } from "@/lib/patient-photos";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

type PendingFilterMode = "all" | "high" | "medium" | "routine" | "notes";
type AutoSaveState = "idle" | "saving" | "saved";

const PENDING_NOTE_DRAFTS_KEY = "shc_pending_note_drafts_v1";
const AUTO_SAVE_DEBOUNCE_MS = 700;

function readDraftBuffer(): Record<string, string> {
  try {
    const raw = window.localStorage.getItem(PENDING_NOTE_DRAFTS_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return {};
    const clean: Record<string, string> = {};
    for (const [key, val] of Object.entries(parsed)) {
      if (typeof val === "string") clean[key] = val;
    }
    return clean;
  } catch {
    return {};
  }
}

function writeDraftEntry(appointmentId: string, value: string | null) {
  try {
    const drafts = readDraftBuffer();
    if (value === null) {
      delete drafts[appointmentId];
    } else {
      drafts[appointmentId] = value;
    }
    window.localStorage.setItem(PENDING_NOTE_DRAFTS_KEY, JSON.stringify(drafts));
  } catch {
    // Ignore storage write errors in restricted iframe environments
  }
}

function formatSavedTime(date: Date): string {
  return date.toLocaleTimeString("en-IN", {
    hour: "numeric",
    minute: "2-digit",
    second: "2-digit",
  });
}

interface DoctorPendingConsultationsProps {
  appointments: AppointmentEntity[];
  todayDate: string;
  locale: Locale;
  urgencyOverrides: UrgencyOverrideMap;
  onSetUrgency: (
    appointmentId: string,
    patientName: string,
    level: ConsultationUrgencyLevel,
  ) => void;
  onOpenPatientChart: (appointment: AppointmentEntity) => void;
  onOpenSchedule: () => void;
}

function getChannelLabel(channel: AppointmentEntity["callChannel"]): string {
  if (channel === "whatsapp_video") return "WhatsApp Video";
  if (channel === "whatsapp_voice") return "WhatsApp Voice";
  return "Cellular Phone";
}

function buildCallHref(appt: AppointmentEntity): string {
  const digits = appt.patientMobile.replace(/\D/g, "");
  if (appt.callChannel === "cellular_phone") {
    return `tel:${appt.patientMobile}`;
  }
  const msg = `Hello ${appt.patientName}, this is Dr. Sriindhuja C (Sri Homoeo Care, Reg. 9496). Starting your ${formatSlotRange(appt.slotTime)} consultation (${appt.token}) now.`;
  return `https://wa.me/${digits}?text=${encodeURIComponent(msg)}`;
}

function PendingAvatar({ patientId, fullName }: { patientId: string; fullName: string }) {
  const photo = usePatientPhoto(patientId);
  return (
    <div className="h-9 w-9 shrink-0 overflow-hidden rounded-[8px] border border-border bg-surface">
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

function UrgencyIcon({
  level,
  className = "h-3.5 w-3.5 shrink-0",
}: {
  level: ConsultationUrgencyLevel;
  className?: string;
}) {
  if (level === "high") return <AlertTriangle className={className} aria-hidden="true" />;
  if (level === "medium") return <Flag className={className} aria-hidden="true" />;
  return <CheckCircle2 className={className} aria-hidden="true" />;
}

export function DoctorPendingConsultations({
  appointments,
  todayDate,
  locale,
  urgencyOverrides,
  onSetUrgency,
  onOpenPatientChart,
  onOpenSchedule,
}: DoctorPendingConsultationsProps) {
  const isTa = locale === "ta";
  const [filterMode, setFilterMode] = useState<PendingFilterMode>("all");
  const [editingNoteApptId, setEditingNoteApptId] = useState<string | null>(null);
  const [draftPrivateNote, setDraftPrivateNote] = useState("");
  const [autoSaveState, setAutoSaveState] = useState<AutoSaveState>("idle");
  const [lastSavedAt, setLastSavedAt] = useState<string | null>(null);
  const [originalNoteSnapshot, setOriginalNoteSnapshot] = useState("");

  const debounceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const activeEditorRef = useRef<{
    apptId: string;
    draft: string;
    patientVisibleSummary: string;
    lastCommitted: string;
  } | null>(null);

  const evaluatedTodayPending = useMemo(() => {
    return appointments
      .filter((a) => a.date === todayDate && isPendingConsultationStatus(a.status))
      .map((appt) => evaluateConsultationUrgency(appt, urgencyOverrides))
      .sort((a, b) => {
        const rankDiff = URGENCY_ORDER[a.urgency] - URGENCY_ORDER[b.urgency];
        if (rankDiff !== 0) return rankDiff;
        return a.appt.slotTime.localeCompare(b.appt.slotTime);
      });
  }, [appointments, todayDate, urgencyOverrides]);

  const counts = useMemo(() => {
    let high = 0;
    let medium = 0;
    let routine = 0;
    let notes = 0;
    for (const item of evaluatedTodayPending) {
      if (item.urgency === "high") high++;
      else if (item.urgency === "medium") medium++;
      else routine++;
      if (item.hasNotes) notes++;
    }
    return { high, medium, routine, notes };
  }, [evaluatedTodayPending]);

  const visibleItems = useMemo(() => {
    if (filterMode === "high") {
      return evaluatedTodayPending.filter((item) => item.urgency === "high");
    }
    if (filterMode === "medium") {
      return evaluatedTodayPending.filter((item) => item.urgency === "medium");
    }
    if (filterMode === "routine") {
      return evaluatedTodayPending.filter((item) => item.urgency === "routine");
    }
    if (filterMode === "notes") {
      return evaluatedTodayPending.filter((item) => item.hasNotes);
    }
    return evaluatedTodayPending;
  }, [evaluatedTodayPending, filterMode]);

  const commitActiveNote = useCallback((showSavedTimestamp = true) => {
    if (debounceTimerRef.current) {
      clearTimeout(debounceTimerRef.current);
      debounceTimerRef.current = null;
    }

    const active = activeEditorRef.current;
    if (!active) return;

    const normalized = active.draft.trim();
    if (normalized !== active.lastCommitted) {
      clinicActions.saveDoctorNotes(active.apptId, normalized, active.patientVisibleSummary, {
        isAutoSave: true,
      });
      active.lastCommitted = normalized;
    }

    writeDraftEntry(active.apptId, null);
    if (showSavedTimestamp) {
      setAutoSaveState("saved");
      setLastSavedAt(formatSavedTime(new Date()));
    }
  }, []);

  // Flush any in-progress note safely on page close or component unmount
  useEffect(() => {
    const handleBeforeUnload = () => {
      commitActiveNote(false);
    };
    window.addEventListener("beforeunload", handleBeforeUnload);
    return () => {
      window.removeEventListener("beforeunload", handleBeforeUnload);
      commitActiveNote(false);
    };
  }, [commitActiveNote]);

  const startEditingNote = (appt: AppointmentEntity) => {
    // Flush previously edited appointment's note before switching
    if (editingNoteApptId && editingNoteApptId !== appt.id) {
      commitActiveNote(false);
    }

    const storedDrafts = readDraftBuffer();
    const recoveredDraft = storedDrafts[appt.id];
    const initialNote =
      typeof recoveredDraft === "string" && recoveredDraft !== appt.privateClinicalNotes
        ? recoveredDraft
        : appt.privateClinicalNotes || "";

    setEditingNoteApptId(appt.id);
    setDraftPrivateNote(initialNote);
    setOriginalNoteSnapshot(appt.privateClinicalNotes || "");
    activeEditorRef.current = {
      apptId: appt.id,
      draft: initialNote,
      patientVisibleSummary: appt.patientVisibleSummary,
      lastCommitted: appt.privateClinicalNotes || "",
    };

    if (typeof recoveredDraft === "string" && recoveredDraft !== appt.privateClinicalNotes) {
      setAutoSaveState("saving");
      setLastSavedAt(null);
      debounceTimerRef.current = setTimeout(() => {
        commitActiveNote(true);
      }, AUTO_SAVE_DEBOUNCE_MS);
    } else {
      setAutoSaveState("idle");
      setLastSavedAt(null);
    }
  };

  const handleNoteChange = (appt: AppointmentEntity, nextValue: string) => {
    setDraftPrivateNote(nextValue);
    setAutoSaveState("saving");

    // Immediately mirror draft in localStorage to protect against sudden reload/tab close
    writeDraftEntry(appt.id, nextValue);

    activeEditorRef.current = {
      apptId: appt.id,
      draft: nextValue,
      patientVisibleSummary: appt.patientVisibleSummary,
      lastCommitted: activeEditorRef.current?.lastCommitted ?? appt.privateClinicalNotes ?? "",
    };

    if (debounceTimerRef.current) {
      clearTimeout(debounceTimerRef.current);
    }
    debounceTimerRef.current = setTimeout(() => {
      commitActiveNote(true);
    }, AUTO_SAVE_DEBOUNCE_MS);
  };

  const handleCloseNoteEditor = () => {
    commitActiveNote(false);
    activeEditorRef.current = null;
    setEditingNoteApptId(null);
    setDraftPrivateNote("");
    setAutoSaveState("idle");
    setLastSavedAt(null);
  };

  const handleRevertNote = (appt: AppointmentEntity) => {
    if (debounceTimerRef.current) {
      clearTimeout(debounceTimerRef.current);
      debounceTimerRef.current = null;
    }
    const restored = originalNoteSnapshot.trim();
    setDraftPrivateNote(restored);
    writeDraftEntry(appt.id, null);
    clinicActions.saveDoctorNotes(appt.id, restored, appt.patientVisibleSummary, {
      isAutoSave: true,
    });
    if (activeEditorRef.current) {
      activeEditorRef.current.draft = restored;
      activeEditorRef.current.lastCommitted = restored;
    }
    setAutoSaveState("saved");
    setLastSavedAt(formatSavedTime(new Date()));
    toast.info(isTa ? "முந்தைய குறிப்பு மீட்டெடுக்கப்பட்டது" : "Reverted to Previous Note");
  };

  return (
    <section
      aria-labelledby="pending-consultations-heading"
      className="clinical-hairline-card p-5 sm:p-6 space-y-5"
    >
      {/* Header Row */}
      <div className="flex flex-col gap-3 border-b border-border pb-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="space-y-1">
          {/* Unboxed color-coded triage summary legend */}
          <div className="tabular-clinical flex flex-wrap items-center gap-2 text-xs">
            <span className="font-semibold text-foreground">{todayDate}</span>
            <span aria-hidden="true" className="text-muted-foreground">
              ·
            </span>
            <span className="inline-flex items-center gap-1 font-semibold text-crimson">
              <AlertTriangle className="h-3 w-3" aria-hidden="true" />
              <span>{counts.high} High</span>
            </span>
            <span aria-hidden="true" className="text-muted-foreground">
              ·
            </span>
            <span className="inline-flex items-center gap-1 font-semibold text-amber-700 dark:text-amber-400">
              <Flag className="h-3 w-3" aria-hidden="true" />
              <span>{counts.medium} Medium</span>
            </span>
            <span aria-hidden="true" className="text-muted-foreground">
              ·
            </span>
            <span className="inline-flex items-center gap-1 font-semibold text-emerald-700 dark:text-emerald-400">
              <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
              <span>{counts.routine} Routine</span>
            </span>
          </div>

          <h2
            id="pending-consultations-heading"
            className="font-display text-lg font-bold text-foreground"
          >
            {isTa ? "இன்றைய நிலுவை ஆலோசனைகள் & முக்கிய குறிப்புகள்" : "Pending Consultations"}
          </h2>
          <p className="text-xs text-muted-foreground">
            {isTa
              ? "வயது, பாலினம் மற்றும் அவசர முன்னுரிமை அடிப்படையில் இன்றைய நோயாளிகளை உடனடியாக மதிப்பாய்வு செய்யவும்."
              : "Today's pending visits color-coded by urgency (Red High · Amber Medium · Green Routine) with demographic triage fields and clinical notes."}
          </p>
        </div>

        {/* Interactive Filter Segmented Control */}
        <div
          role="group"
          aria-label="Filter pending consultations by urgency"
          className="inline-flex flex-wrap items-center gap-1 self-start rounded-[8px] border border-border bg-secondary/60 p-1 lg:self-center"
        >
          {(
            [
              ["all", `All (${evaluatedTodayPending.length})`],
              ["high", `High (${counts.high})`],
              ["medium", `Medium (${counts.medium})`],
              ["routine", `Routine (${counts.routine})`],
              ["notes", `Notes (${counts.notes})`],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setFilterMode(key)}
              className={cn(
                "tabular-clinical rounded-[6px] px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer",
                filterMode === key
                  ? "bg-card text-foreground shadow-xs"
                  : "text-muted-foreground hover:text-foreground",
              )}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* Body */}
      {evaluatedTodayPending.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-8 text-center">
          <FileText className="mb-2.5 h-6 w-6 text-primary/70" aria-hidden="true" />
          <p className="text-sm font-semibold text-foreground">
            {isTa
              ? "இன்றைக்கு நிலுவை ஆலோசனைகள் எதுவும் இல்லை."
              : "No pending consultations remaining for today."}
          </p>
          <p className="mt-1 max-w-md text-xs text-muted-foreground">
            All scheduled consultations for {todayDate} are completed, or no evening slots have been
            booked yet.
          </p>
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={onOpenSchedule}
            className="mt-4 whitespace-nowrap"
          >
            Inspect Evening Schedule
          </Button>
        </div>
      ) : visibleItems.length === 0 ? (
        <div className="py-8 text-center text-xs text-muted-foreground">
          <p className="font-medium text-foreground">
            No pending consultations match this urgency filter.
          </p>
          <button
            type="button"
            onClick={() => setFilterMode("all")}
            className="mt-2 font-medium text-primary hover:underline cursor-pointer"
          >
            Show all {evaluatedTodayPending.length} pending consultations for today
          </button>
        </div>
      ) : (
        <div className="space-y-3">
          {visibleItems.map((item) => {
            const { appt, urgency, triageReasons, allergies, demographicBracket } = item;
            const style = URGENCY_VISUALS[urgency];
            const isEditing = editingNoteApptId === appt.id;

            return (
              <article
                key={appt.id}
                className={cn("rounded-[10px] p-4 space-y-3 transition-colors", style.surfaceClass)}
              >
                <div className="flex flex-col gap-3.5 xl:flex-row xl:items-start xl:justify-between">
                  <div className="flex min-w-0 flex-1 items-start gap-3">
                    <PendingAvatar
                      patientId={appt.profileId || appt.patientUserId}
                      fullName={appt.patientName}
                    />

                    <div className="min-w-0 flex-1 space-y-1.5">
                      {/* Urgency Status & Slot Metadata Row (color + icon + explicit text label) */}
                      <div className="tabular-clinical flex flex-wrap items-center gap-2 text-xs">
                        <span
                          className={cn(
                            "inline-flex items-center gap-1 font-semibold",
                            style.textClass,
                          )}
                        >
                          <UrgencyIcon level={urgency} />
                          <span>{isTa ? style.taLabel : style.label}</span>
                        </span>
                        <span aria-hidden="true" className="text-muted-foreground">
                          ·
                        </span>
                        <span className="font-mono font-bold text-primary">{appt.token}</span>
                        <span aria-hidden="true" className="text-muted-foreground">
                          ·
                        </span>
                        <span className="font-medium text-foreground">
                          {formatSlotRange(appt.slotTime)}
                        </span>
                        <span aria-hidden="true" className="text-muted-foreground">
                          ·
                        </span>
                        <span className="text-muted-foreground">{appt.status}</span>
                        <span aria-hidden="true" className="text-muted-foreground">
                          ·
                        </span>
                        <span className="text-muted-foreground">
                          {getChannelLabel(appt.callChannel)}
                        </span>
                      </div>

                      {/* Patient Identity + Explicit Demographic Triage Fields (Age & Gender) */}
                      <div className="flex flex-col gap-1 sm:flex-row sm:flex-wrap sm:items-baseline sm:gap-x-3 sm:gap-y-1">
                        <h3 className="font-display text-base font-bold text-foreground">
                          {appt.patientName}
                        </h3>
                        <div className="tabular-clinical flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-muted-foreground">
                          <span>
                            Age:{" "}
                            <strong className="font-semibold text-foreground">
                              {appt.patientAge} yrs
                            </strong>{" "}
                            <span>({demographicBracket})</span>
                          </span>
                          <span aria-hidden="true">·</span>
                          <span>
                            Gender:{" "}
                            <strong className="font-semibold text-foreground">
                              {appt.patientGender}
                            </strong>
                          </span>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono text-foreground/85">{appt.patientMobile}</span>
                        </div>
                      </div>

                      {/* Triage Cues */}
                      {triageReasons.length > 0 && (
                        <p className="text-xs text-muted-foreground">
                          <span className="font-medium text-foreground">Triage Signals:</span>{" "}
                          {triageReasons.join(" · ")}
                        </p>
                      )}

                      {/* Highlighted Patient & Pre-Visit Notes */}
                      <div className="space-y-1.5 pt-0.5 text-xs leading-relaxed">
                        <p className="text-foreground/90">
                          <span className="font-semibold text-foreground">Chief Complaint:</span>{" "}
                          {appt.reason}
                          {appt.symptoms ? ` — ${appt.symptoms}` : ""}
                        </p>

                        {appt.patientNote && (
                          <p className="text-foreground/90">
                            <span className="font-semibold text-primary">Patient Intake Note:</span>{" "}
                            {appt.patientNote}
                          </p>
                        )}

                        {appt.privateClinicalNotes && (
                          <p className="text-muted-foreground">
                            <span className="font-semibold text-foreground">
                              Clinician Pre-Visit Note:
                            </span>{" "}
                            {appt.privateClinicalNotes}
                          </p>
                        )}

                        {allergies.length > 0 && (
                          <p className="inline-flex items-center gap-1.5 font-semibold text-crimson">
                            <AlertTriangle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                            <span>Known Allergy: {allergies.join(", ")}</span>
                          </p>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Action Controls + Inline Urgency Triage Selector */}
                  <div className="flex flex-col items-start gap-2 shrink-0 xl:items-end">
                    {/* 3-Tier Urgency Selector (High / Medium / Routine) */}
                    <div
                      role="group"
                      aria-label={`Set urgency level for ${appt.patientName}`}
                      className="inline-flex items-center gap-1 rounded-[7px] border border-border bg-card/85 p-0.5"
                    >
                      {(["high", "medium", "routine"] as const).map((level) => {
                        const active = urgency === level;
                        const visual = URGENCY_VISUALS[level];
                        return (
                          <button
                            key={level}
                            type="button"
                            aria-pressed={active}
                            onClick={() => onSetUrgency(appt.id, appt.patientName, level)}
                            className={cn(
                              "rounded-[5px] px-2 py-1 text-[11px] font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer",
                              active
                                ? visual.activeSegmentClass
                                : "text-muted-foreground hover:text-foreground",
                            )}
                          >
                            {visual.shortLabel}
                          </button>
                        );
                      })}
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() =>
                          isEditing ? handleCloseNoteEditor() : startEditingNote(appt)
                        }
                        className="h-8 bg-card/80 px-2.5 text-xs whitespace-nowrap shrink-0"
                      >
                        <PencilLine className="h-3.5 w-3.5 text-primary" />
                        <span>
                          {isEditing
                            ? "Close Note"
                            : appt.privateClinicalNotes
                              ? "Edit Note"
                              : "Add Note"}
                        </span>
                      </Button>

                      <a
                        href={buildCallHref(appt)}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={() => {
                          clinicActions.recordDoctorCallOutcome(appt.id, "Call Answered");
                          toast.success(`Consultation started with ${appt.patientName}`, {
                            description: `${appt.token} moved to In Consultation.`,
                          });
                        }}
                        className="btn-mayfly inline-flex h-8 items-center gap-1.5 rounded-[8px] px-3 text-xs font-semibold whitespace-nowrap shrink-0"
                      >
                        {appt.callChannel === "whatsapp_video" ? (
                          <Video className="h-3.5 w-3.5" />
                        ) : (
                          <Phone className="h-3.5 w-3.5" />
                        )}
                        <span>
                          {appt.status === "In Consultation" ? "Rejoin Call" : "Start Call"}
                        </span>
                      </a>

                      <Button
                        type="button"
                        size="sm"
                        variant="secondary"
                        onClick={() => onOpenPatientChart(appt)}
                        className="h-8 px-3 text-xs whitespace-nowrap shrink-0"
                      >
                        <Stethoscope className="h-3.5 w-3.5 text-primary" />
                        <span>Open Chart</span>
                      </Button>
                    </div>
                  </div>
                </div>

                {/* Inline Quick Priority Note Editor with Auto-Save */}
                {isEditing && (
                  <div className="space-y-2.5 rounded-[8px] border border-border bg-card p-3">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                      <span className="font-semibold text-foreground">
                        Pre-Consultation Priority Note · {appt.token} (Private to Doctor)
                      </span>

                      <div className="flex items-center gap-3">
                        <span
                          aria-live="polite"
                          className={cn(
                            "tabular-clinical inline-flex items-center gap-1 text-[11px]",
                            autoSaveState === "saved"
                              ? "font-medium text-emerald-700 dark:text-emerald-400"
                              : "text-muted-foreground",
                          )}
                        >
                          {autoSaveState === "saving" ? (
                            <span>{isTa ? "தானாக சேமிக்கிறது…" : "Saving draft…"}</span>
                          ) : autoSaveState === "saved" ? (
                            <>
                              <CheckCircle2 className="h-3 w-3 shrink-0" aria-hidden="true" />
                              <span>
                                {isTa ? "தானாக சேமிக்கப்பட்டது" : "Auto-saved"}
                                {lastSavedAt ? ` · ${lastSavedAt}` : ""}
                              </span>
                            </>
                          ) : (
                            <span>{isTa ? "தானியங்கி சேமிப்பு இயக்கத்தில்" : "Auto-save enabled"}</span>
                          )}
                        </span>

                        <button
                          type="button"
                          onClick={handleCloseNoteEditor}
                          aria-label="Close note editor"
                          className="inline-flex h-6 w-6 items-center justify-center rounded-[6px] text-muted-foreground hover:text-foreground cursor-pointer"
                        >
                          <X className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>

                    <textarea
                      rows={3}
                      value={draftPrivateNote}
                      onChange={(e) => handleNoteChange(appt, e.target.value)}
                      onBlur={() => commitActiveNote(true)}
                      placeholder="Add urgent symptom observations, allergy reminders, or constitutional rubric cues for today's call — changes save automatically..."
                      className="w-full rounded-[8px] border border-input bg-background px-3 py-2 text-xs text-foreground placeholder:text-muted-foreground focus:border-primary focus:outline-none focus:ring-2 focus:ring-ring/35"
                    />

                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-[11px] text-muted-foreground">
                        Changes auto-save as you type and flush automatically when leaving this
                        field.
                      </span>
                      <div className="flex items-center gap-2">
                        {draftPrivateNote.trim() !== originalNoteSnapshot.trim() && (
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            onClick={() => handleRevertNote(appt)}
                            className="h-7 px-2.5 text-xs whitespace-nowrap"
                          >
                            <RotateCcw className="h-3 w-3" />
                            <span>Revert</span>
                          </Button>
                        )}
                        <Button
                          type="button"
                          size="sm"
                          onClick={handleCloseNoteEditor}
                          className="btn-mayfly h-7 px-3 text-xs whitespace-nowrap"
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          <span>Done</span>
                        </Button>
                      </div>
                    </div>
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
