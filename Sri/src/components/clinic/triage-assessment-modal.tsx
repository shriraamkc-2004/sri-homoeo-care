import { useEffect, useState } from "react";
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  HeartPulse,
  ShieldCheck,
  Stethoscope,
  Thermometer,
  X,
} from "lucide-react";
import { toast } from "sonner";
import type { Locale } from "@/lib/i18n";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export type TempUnit = "F" | "C";
export type TriagePriority = "Routine" | "Priority" | "Urgent Review";

export type TriageFlagId =
  | "urgent_escalation"
  | "acute_symptom_flare"
  | "bp_cardiac_watch"
  | "low_spo2_respiratory"
  | "fever_infection"
  | "allergy_precaution"
  | "red_flag_referral"
  | "followup_48h";

export interface TriageFlagOption {
  id: TriageFlagId;
  label: string;
  labelTa: string;
  severity: "critical" | "warning" | "info";
}

export const TRIAGE_FLAG_OPTIONS: readonly TriageFlagOption[] = [
  {
    id: "urgent_escalation",
    label: "Urgent Escalation",
    labelTa: "அவசர உயர்வு",
    severity: "critical",
  },
  {
    id: "low_spo2_respiratory",
    label: "Low SpO2 / Respiratory",
    labelTa: "குறைந்த SpO2 / சுவாசம்",
    severity: "critical",
  },
  {
    id: "red_flag_referral",
    label: "Red-Flag Referral",
    labelTa: "அவசர மருத்துவ பரிந்துரை",
    severity: "critical",
  },
  {
    id: "allergy_precaution",
    label: "Allergy Precaution",
    labelTa: "ஒவ்வாமை எச்சரிக்கை",
    severity: "critical",
  },
  {
    id: "bp_cardiac_watch",
    label: "BP / Cardiac Watch",
    labelTa: "இரத்த அழுத்த கண்காணிப்பு",
    severity: "warning",
  },
  {
    id: "acute_symptom_flare",
    label: "Acute Symptom Flare",
    labelTa: "கடுமையான அறிகுறி",
    severity: "warning",
  },
  {
    id: "fever_infection",
    label: "Fever / Infection",
    labelTa: "காய்ச்சல் / தொற்று",
    severity: "warning",
  },
  {
    id: "followup_48h",
    label: "Needs 48h Follow-Up",
    labelTa: "48 மணி தொடர் ஆய்வு",
    severity: "info",
  },
] as const;

export function getTriageFlagLabel(flagId: TriageFlagId, isTa = false): string {
  const match = TRIAGE_FLAG_OPTIONS.find((f) => f.id === flagId);
  if (!match) return flagId;
  return isTa ? match.labelTa : match.label;
}

export interface TriageVitalsRecord {
  id: string;
  patientId: string;
  patientName: string;
  bpSystolic: number;
  bpDiastolic: number;
  temperature: number;
  tempUnit: TempUnit;
  pulseBpm: number;
  spo2Percent?: number | undefined;
  priority: TriagePriority;
  flags?: TriageFlagId[] | undefined;
  triageNote?: string | undefined;
  recordedBy: string;
  recordedAt: string;
}

const TRIAGE_STORAGE_PREFIX = "shc_triage_vitals_v1";
const TRIAGE_UPDATED_EVENT = "shc-triage-vitals-updated";

export function loadLatestTriageVitals(patientId: string): TriageVitalsRecord | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(`${TRIAGE_STORAGE_PREFIX}::${patientId}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<TriageVitalsRecord>;
    if (
      typeof parsed.bpSystolic === "number" &&
      typeof parsed.bpDiastolic === "number" &&
      typeof parsed.temperature === "number" &&
      typeof parsed.pulseBpm === "number" &&
      typeof parsed.recordedAt === "string"
    ) {
      return parsed as TriageVitalsRecord;
    }
    return null;
  } catch {
    return null;
  }
}

export function saveTriageVitals(record: TriageVitalsRecord): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(
      `${TRIAGE_STORAGE_PREFIX}::${record.patientId}`,
      JSON.stringify(record),
    );
    window.dispatchEvent(
      new CustomEvent<{ patientId: string; record: TriageVitalsRecord }>(TRIAGE_UPDATED_EVENT, {
        detail: { patientId: record.patientId, record },
      }),
    );
  } catch {
    // Ignore storage quota errors
  }
}

export function subscribeTriageVitals(
  patientId: string,
  onUpdate: (record: TriageVitalsRecord | null) => void,
): () => void {
  if (typeof window === "undefined") return () => {};
  const handler = (event: Event) => {
    const custom = event as CustomEvent<{ patientId: string; record: TriageVitalsRecord }>;
    if (custom.detail?.patientId === patientId) {
      onUpdate(custom.detail.record);
    }
  };
  window.addEventListener(TRIAGE_UPDATED_EVENT, handler);
  return () => window.removeEventListener(TRIAGE_UPDATED_EVENT, handler);
}

export function formatTriageSummaryLine(vitals: TriageVitalsRecord): string {
  const parts = [
    `BP: ${vitals.bpSystolic}/${vitals.bpDiastolic} mmHg`,
    ...(typeof vitals.spo2Percent === "number" ? [`SpO2: ${vitals.spo2Percent}%`] : []),
    `Pulse: ${vitals.pulseBpm} bpm`,
    `Temp: ${vitals.temperature.toFixed(1)}°${vitals.tempUnit}`,
  ];
  return parts.join(" · ");
}

export function evaluateBpStatus(
  sys: number,
  dia: number,
): { label: string; toneClass: string } | null {
  if (!Number.isFinite(sys) || !Number.isFinite(dia) || sys <= 0 || dia <= 0) return null;
  if (sys >= 140 || dia >= 90)
    return { label: "Elevated / Hypertensive", toneClass: "text-crimson" };
  if (sys >= 120 || dia >= 80) return { label: "Borderline Elevated", toneClass: "text-warning" };
  if (sys < 90 || dia < 60) return { label: "Low BP (Hypotensive)", toneClass: "text-warning" };
  return { label: "Normal Range", toneClass: "text-success" };
}

export function evaluateSpo2Status(
  spo2: number | undefined,
): { label: string; toneClass: string } | null {
  if (spo2 === undefined || !Number.isFinite(spo2) || spo2 <= 0) return null;
  if (spo2 < 92) return { label: "Hypoxemia Alert (<92%)", toneClass: "text-crimson" };
  if (spo2 < 95) return { label: "Borderline (92–94%)", toneClass: "text-warning" };
  return { label: "Normal (95–100%)", toneClass: "text-success" };
}

export function evaluateTempStatus(
  temp: number,
  unit: TempUnit,
): { label: string; toneClass: string } | null {
  if (!Number.isFinite(temp) || temp <= 0) return null;
  const tempF = unit === "C" ? (temp * 9) / 5 + 32 : temp;
  if (tempF >= 100.4) return { label: "Febrile", toneClass: "text-crimson" };
  if (tempF >= 99.1) return { label: "Low-Grade Elevation", toneClass: "text-warning" };
  if (tempF < 96.8) return { label: "Below Normal", toneClass: "text-warning" };
  return { label: "Afebrile (Normal)", toneClass: "text-success" };
}

export function evaluatePulseStatus(pulse: number): { label: string; toneClass: string } | null {
  if (!Number.isFinite(pulse) || pulse <= 0) return null;
  if (pulse > 100) return { label: "Tachycardia (>100)", toneClass: "text-crimson" };
  if (pulse < 60) return { label: "Bradycardia (<60)", toneClass: "text-warning" };
  return { label: "Normal Sinus (60–100)", toneClass: "text-success" };
}

interface TriageAssessmentModalProps {
  open: boolean;
  patientId: string;
  patientName: string;
  recordedBy: string;
  /** Clinical action gated by this triage assessment, e.g. "Update Prescription" or "Update Patient History" */
  pendingActionLabel?: string | undefined;
  initialVitals?: TriageVitalsRecord | null | undefined;
  locale: Locale;
  onClose: () => void;
  onComplete: (vitals: TriageVitalsRecord) => void;
}

export function TriageAssessmentModal({
  open,
  patientId,
  patientName,
  recordedBy,
  pendingActionLabel,
  initialVitals,
  locale,
  onClose,
  onComplete,
}: TriageAssessmentModalProps) {
  const isTa = locale === "ta";

  const [bpSystolic, setBpSystolic] = useState(
    initialVitals ? String(initialVitals.bpSystolic) : "120",
  );
  const [bpDiastolic, setBpDiastolic] = useState(
    initialVitals ? String(initialVitals.bpDiastolic) : "80",
  );
  const [tempUnit, setTempUnit] = useState<TempUnit>(initialVitals?.tempUnit ?? "F");
  const [temperature, setTemperature] = useState(
    initialVitals ? String(initialVitals.temperature) : "98.6",
  );
  const [pulseBpm, setPulseBpm] = useState(initialVitals ? String(initialVitals.pulseBpm) : "74");
  const [spo2Percent, setSpo2Percent] = useState(
    initialVitals?.spo2Percent ? String(initialVitals.spo2Percent) : "98",
  );
  const [priority, setPriority] = useState<TriagePriority>(initialVitals?.priority ?? "Routine");
  const [triageNote, setTriageNote] = useState(initialVitals?.triageNote ?? "");
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setBpSystolic(initialVitals ? String(initialVitals.bpSystolic) : "120");
    setBpDiastolic(initialVitals ? String(initialVitals.bpDiastolic) : "80");
    setTempUnit(initialVitals?.tempUnit ?? "F");
    setTemperature(initialVitals ? String(initialVitals.temperature) : "98.6");
    setPulseBpm(initialVitals ? String(initialVitals.pulseBpm) : "74");
    setSpo2Percent(initialVitals?.spo2Percent ? String(initialVitals.spo2Percent) : "98");
    setPriority(initialVitals?.priority ?? "Routine");
    setTriageNote(initialVitals?.triageNote ?? "");
    setErrorMsg(null);
  }, [open, initialVitals, patientId]);

  if (!open) return null;

  const sysNum = Number(bpSystolic);
  const diaNum = Number(bpDiastolic);
  const tempNum = Number(temperature);
  const pulseNum = Number(pulseBpm);
  const spo2Num = spo2Percent.trim() ? Number(spo2Percent) : undefined;

  const bpStatus = evaluateBpStatus(sysNum, diaNum);
  const tempStatus = evaluateTempStatus(tempNum, tempUnit);
  const pulseStatus = evaluatePulseStatus(pulseNum);

  const handleToggleTempUnit = (nextUnit: TempUnit) => {
    if (nextUnit === tempUnit) return;
    const currentVal = Number(temperature);
    if (Number.isFinite(currentVal) && currentVal > 0) {
      const converted = nextUnit === "C" ? ((currentVal - 32) * 5) / 9 : (currentVal * 9) / 5 + 32;
      setTemperature(converted.toFixed(1));
    }
    setTempUnit(nextUnit);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (!Number.isFinite(sysNum) || sysNum < 60 || sysNum > 260) {
      setErrorMsg("Enter a valid Systolic BP between 60 and 260 mmHg.");
      return;
    }
    if (!Number.isFinite(diaNum) || diaNum < 35 || diaNum > 160) {
      setErrorMsg("Enter a valid Diastolic BP between 35 and 160 mmHg.");
      return;
    }
    if (sysNum <= diaNum) {
      setErrorMsg("Systolic BP must be greater than Diastolic BP.");
      return;
    }

    const minTemp = tempUnit === "F" ? 94 : 34.4;
    const maxTemp = tempUnit === "F" ? 108 : 42.2;
    if (!Number.isFinite(tempNum) || tempNum < minTemp || tempNum > maxTemp) {
      setErrorMsg(
        `Enter a valid temperature between ${minTemp}°${tempUnit} and ${maxTemp}°${tempUnit}.`,
      );
      return;
    }

    if (!Number.isFinite(pulseNum) || pulseNum < 35 || pulseNum > 220) {
      setErrorMsg("Enter a valid pulse rate between 35 and 220 bpm.");
      return;
    }

    if (spo2Num !== undefined && (!Number.isFinite(spo2Num) || spo2Num < 70 || spo2Num > 100)) {
      setErrorMsg("Enter a valid SpO2 percentage between 70% and 100%.");
      return;
    }

    const record: TriageVitalsRecord = {
      id: `triage-${Date.now()}`,
      patientId,
      patientName,
      bpSystolic: Math.round(sysNum),
      bpDiastolic: Math.round(diaNum),
      temperature: Number(tempNum.toFixed(1)),
      tempUnit,
      pulseBpm: Math.round(pulseNum),
      spo2Percent: spo2Num !== undefined ? Math.round(spo2Num) : undefined,
      priority,
      flags: initialVitals?.flags,
      triageNote: triageNote.trim() || undefined,
      recordedBy,
      recordedAt: new Date().toISOString(),
    };

    saveTriageVitals(record);
    toast.success(isTa ? "முதற்கட்ட பரிசோதனை பதிவு செய்யப்பட்டது" : "Triage Assessment Recorded", {
      description: `${patientName} · ${formatTriageSummaryLine(record)}`,
    });
    onComplete(record);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="triage-assessment-heading"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs"
    >
      <div className="clinical-hairline-card animate-clinical-in max-h-[92vh] w-full max-w-xl overflow-y-auto bg-card shadow-2xl">
        {/* Header */}
        <div className="sticky top-0 z-10 flex items-start justify-between gap-4 border-b border-border bg-card/95 px-6 py-4 backdrop-blur-xs">
          <div className="min-w-0">
            <div className="flex items-center gap-2 text-xs font-semibold text-primary">
              <Stethoscope className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{isTa ? "கட்டாய முதற்கட்ட பரிசோதனை" : "Mandatory Pre-Update Vitals Check"}</span>
            </div>
            <h2
              id="triage-assessment-heading"
              className="mt-0.5 font-display text-lg font-bold text-foreground"
            >
              {isTa ? "முதற்கட்ட பரிசோதனை (Triage Assessment)" : "Triage Assessment"}
            </h2>
            <p className="mt-0.5 truncate text-xs text-muted-foreground">
              {patientName} · <span className="tabular-clinical font-mono">{patientId}</span>
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Triage Assessment modal"
            className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-[8px] border border-border bg-surface text-muted-foreground hover:text-foreground cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 p-6">
          {/* Clinical Gate Notice */}
          {pendingActionLabel && (
            <div className="flex items-start gap-2.5 rounded-[10px] border border-primary/35 bg-accent/55 px-3.5 py-3 text-xs text-foreground">
              <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
              <p className="leading-relaxed">
                {isTa
                  ? `"${pendingActionLabel}" செய்வதற்கு முன் நோயாளியின் இரத்த அழுத்தம் (BP), வெப்பநிலை மற்றும் நாடித்துடிப்பைப் பதிவு செய்யவும்.`
                  : `Record baseline Blood Pressure, Temperature, and Pulse before proceeding to ${pendingActionLabel}.`}
              </p>
            </div>
          )}

          {/* 1. Blood Pressure (Systolic / Diastolic) */}
          <div className="rounded-[10px] border border-border bg-surface/55 p-3.5">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-foreground">
                <Activity className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
                <span>{isTa ? "இரத்த அழுத்தம் (BP · mmHg) *" : "Blood Pressure (BP · mmHg) *"}</span>
              </span>
              {bpStatus && (
                <span className={cn("text-[11px] font-semibold", bpStatus.toneClass)}>
                  {bpStatus.label}
                </span>
              )}
            </div>
            <div className="mt-2.5 grid grid-cols-2 gap-3">
              <label className="block text-xs">
                <span className="text-[11px] text-muted-foreground">Systolic (Top)</span>
                <input
                  type="number"
                  required
                  min={60}
                  max={260}
                  value={bpSystolic}
                  onChange={(e) => setBpSystolic(e.target.value)}
                  placeholder="120"
                  className="tabular-clinical mt-1 h-10 w-full rounded-[8px] border border-input bg-background px-3 font-mono text-sm text-foreground focus:border-primary focus:outline-none"
                />
              </label>
              <label className="block text-xs">
                <span className="text-[11px] text-muted-foreground">Diastolic (Bottom)</span>
                <input
                  type="number"
                  required
                  min={35}
                  max={160}
                  value={bpDiastolic}
                  onChange={(e) => setBpDiastolic(e.target.value)}
                  placeholder="80"
                  className="tabular-clinical mt-1 h-10 w-full rounded-[8px] border border-input bg-background px-3 font-mono text-sm text-foreground focus:border-primary focus:outline-none"
                />
              </label>
            </div>
          </div>

          {/* 2. Temperature & Pulse Row */}
          <div className="grid gap-3.5 sm:grid-cols-2">
            {/* Temperature */}
            <div className="rounded-[10px] border border-border bg-surface/55 p-3.5">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-foreground">
                  <Thermometer className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
                  <span>{isTa ? "வெப்பநிலை *" : "Temperature *"}</span>
                </span>
                <div className="inline-flex rounded-[6px] border border-border bg-card p-0.5 text-[11px]">
                  {(["F", "C"] as const).map((unit) => (
                    <button
                      key={unit}
                      type="button"
                      onClick={() => handleToggleTempUnit(unit)}
                      className={cn(
                        "rounded-[5px] px-2 py-0.5 font-mono font-semibold cursor-pointer",
                        tempUnit === unit
                          ? "bg-primary text-primary-foreground"
                          : "text-muted-foreground hover:text-foreground",
                      )}
                    >
                      °{unit}
                    </button>
                  ))}
                </div>
              </div>
              <input
                type="number"
                required
                step="0.1"
                value={temperature}
                onChange={(e) => setTemperature(e.target.value)}
                placeholder={tempUnit === "F" ? "98.6" : "37.0"}
                aria-label={`Temperature in degrees ${tempUnit}`}
                className="tabular-clinical mt-2 h-10 w-full rounded-[8px] border border-input bg-background px-3 font-mono text-sm text-foreground focus:border-primary focus:outline-none"
              />
              {tempStatus && (
                <p className={cn("mt-1.5 text-[11px] font-semibold", tempStatus.toneClass)}>
                  {tempStatus.label}
                </p>
              )}
            </div>

            {/* Pulse */}
            <div className="rounded-[10px] border border-border bg-surface/55 p-3.5">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-foreground">
                  <HeartPulse className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
                  <span>{isTa ? "நாடித்துடிப்பு (bpm) *" : "Pulse Rate (bpm) *"}</span>
                </span>
              </div>
              <input
                type="number"
                required
                min={35}
                max={220}
                value={pulseBpm}
                onChange={(e) => setPulseBpm(e.target.value)}
                placeholder="74"
                aria-label="Pulse rate in beats per minute"
                className="tabular-clinical mt-2 h-10 w-full rounded-[8px] border border-input bg-background px-3 font-mono text-sm text-foreground focus:border-primary focus:outline-none"
              />
              {pulseStatus && (
                <p className={cn("mt-1.5 text-[11px] font-semibold", pulseStatus.toneClass)}>
                  {pulseStatus.label}
                </p>
              )}
            </div>
          </div>

          {/* 3. SpO2 & Triage Priority */}
          <div className="grid gap-3.5 sm:grid-cols-2">
            <label className="block text-xs">
              <span className="font-semibold text-foreground">
                {isTa ? "ஆக்சிஜன் அளவு (SpO2 %, விருப்பம்)" : "SpO2 Saturation (%, Optional)"}
              </span>
              <input
                type="number"
                min={70}
                max={100}
                value={spo2Percent}
                onChange={(e) => setSpo2Percent(e.target.value)}
                placeholder="98"
                className="tabular-clinical mt-1 h-9 w-full rounded-[8px] border border-input bg-background px-3 font-mono text-xs text-foreground focus:border-primary focus:outline-none"
              />
            </label>

            <div>
              <span className="block text-xs font-semibold text-foreground">
                {isTa ? "முதற்கட்ட முன்னுரிமை" : "Triage Priority"}
              </span>
              <div
                role="radiogroup"
                aria-label="Triage priority"
                className="mt-1 grid grid-cols-3 gap-1 rounded-[8px] border border-border bg-surface p-0.5"
              >
                {(["Routine", "Priority", "Urgent Review"] as const).map((level) => (
                  <button
                    key={level}
                    type="button"
                    role="radio"
                    aria-checked={priority === level}
                    onClick={() => setPriority(level)}
                    className={cn(
                      "h-8 rounded-[6px] px-1.5 text-[11px] font-semibold transition-colors whitespace-nowrap cursor-pointer",
                      priority === level
                        ? level === "Urgent Review"
                          ? "bg-crimson text-white"
                          : "bg-primary text-primary-foreground"
                        : "text-muted-foreground hover:text-foreground",
                    )}
                  >
                    {level === "Urgent Review" ? "Urgent" : level}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* 4. Brief Triage Observation */}
          <label className="block text-xs">
            <span className="font-semibold text-foreground">
              {isTa ? "முதற்கட்ட குறிப்பு (விருப்பம்)" : "Initial Triage Observation (Optional)"}
            </span>
            <input
              type="text"
              maxLength={240}
              value={triageNote}
              onChange={(e) => setTriageNote(e.target.value)}
              placeholder="e.g. Patient seated at rest, mild headache reported, steady respiration"
              className="mt-1 h-9 w-full rounded-[8px] border border-input bg-background px-3 text-xs text-foreground focus:border-primary focus:outline-none"
            />
          </label>

          {errorMsg && (
            <div
              role="alert"
              className="flex items-center gap-2 rounded-[8px] border border-crimson/35 bg-crimson/10 px-3 py-2 text-xs font-medium text-crimson"
            >
              <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          {/* Footer Actions */}
          <div className="flex flex-wrap items-center justify-end gap-2.5 border-t border-border pt-4">
            <Button type="button" size="sm" variant="outline" onClick={onClose}>
              {isTa ? "ரத்து செய்" : "Cancel"}
            </Button>
            <Button type="submit" size="sm" className="btn-mayfly">
              <CheckCircle2 className="h-3.5 w-3.5" />
              <span>
                {pendingActionLabel
                  ? `Save Vitals & Continue to ${pendingActionLabel}`
                  : isTa
                    ? "முதற்கட்ட பரிசோதனையை சேமி"
                    : "Save Triage Assessment"}
              </span>
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
