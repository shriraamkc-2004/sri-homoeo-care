import { useEffect, useState } from "react";
import {
  Activity,
  AlertTriangle,
  Check,
  CheckCircle2,
  FilePlus2,
  Flag,
  HeartPulse,
  Wind,
} from "lucide-react";
import { toast } from "sonner";
import type { Locale } from "@/lib/i18n";
import {
  evaluateBpStatus,
  evaluatePulseStatus,
  evaluateSpo2Status,
  formatTriageSummaryLine,
  getTriageFlagLabel,
  saveTriageVitals,
  TRIAGE_FLAG_OPTIONS,
  type TriageFlagId,
  type TriagePriority,
  type TriageVitalsRecord,
} from "@/components/clinic/triage-assessment-modal";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

interface QuickTriageSectionProps {
  patientId: string;
  patientName: string;
  appointmentToken?: string | undefined;
  recordedBy: string;
  latestVitals: TriageVitalsRecord | null;
  locale: Locale;
  onVitalsSaved: (vitals: TriageVitalsRecord) => void;
  onInsertIntoNotes?: ((snippet: string) => void) | undefined;
}

function formatRecordedClock(iso: string): string {
  try {
    return new Date(iso).toLocaleString("en-IN", {
      timeZone: "Asia/Kolkata",
      day: "numeric",
      month: "short",
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch {
    return iso;
  }
}

export function QuickTriageSection({
  patientId,
  patientName,
  appointmentToken,
  recordedBy,
  latestVitals,
  locale,
  onVitalsSaved,
  onInsertIntoNotes,
}: QuickTriageSectionProps) {
  const isTa = locale === "ta";

  const [bpSystolic, setBpSystolic] = useState(
    latestVitals ? String(latestVitals.bpSystolic) : "120",
  );
  const [bpDiastolic, setBpDiastolic] = useState(
    latestVitals ? String(latestVitals.bpDiastolic) : "80",
  );
  const [spo2Percent, setSpo2Percent] = useState(
    latestVitals?.spo2Percent !== undefined ? String(latestVitals.spo2Percent) : "98",
  );
  const [pulseBpm, setPulseBpm] = useState(latestVitals ? String(latestVitals.pulseBpm) : "74");
  const [priority, setPriority] = useState<TriagePriority>(latestVitals?.priority ?? "Routine");
  const [selectedFlags, setSelectedFlags] = useState<TriageFlagId[]>(latestVitals?.flags ?? []);
  const [triageNote, setTriageNote] = useState(latestVitals?.triageNote ?? "");
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Sync local form whenever patient or externally updated triage vitals change
  useEffect(() => {
    setBpSystolic(latestVitals ? String(latestVitals.bpSystolic) : "120");
    setBpDiastolic(latestVitals ? String(latestVitals.bpDiastolic) : "80");
    setSpo2Percent(
      latestVitals?.spo2Percent !== undefined ? String(latestVitals.spo2Percent) : "98",
    );
    setPulseBpm(latestVitals ? String(latestVitals.pulseBpm) : "74");
    setPriority(latestVitals?.priority ?? "Routine");
    setSelectedFlags(latestVitals?.flags ?? []);
    setTriageNote(latestVitals?.triageNote ?? "");
    setErrorMsg(null);
  }, [patientId, latestVitals?.id]);

  const sysNum = Number(bpSystolic);
  const diaNum = Number(bpDiastolic);
  const spo2Num = spo2Percent.trim() ? Number(spo2Percent) : undefined;
  const pulseNum = Number(pulseBpm);

  const bpStatus = evaluateBpStatus(sysNum, diaNum);
  const spo2Status = evaluateSpo2Status(spo2Num);
  const pulseStatus = evaluatePulseStatus(pulseNum);

  const handleToggleFlag = (flagId: TriageFlagId) => {
    setSelectedFlags((prev) => {
      const exists = prev.includes(flagId);
      const next = exists ? prev.filter((f) => f !== flagId) : [...prev, flagId];
      if (!exists) {
        const option = TRIAGE_FLAG_OPTIONS.find((o) => o.id === flagId);
        if (option?.severity === "critical") {
          setPriority("Urgent Review");
        } else if (option?.severity === "warning" && priority === "Routine") {
          setPriority("Priority");
        }
      }
      return next;
    });
  };

  const validateAndBuildRecord = (): TriageVitalsRecord | null => {
    setErrorMsg(null);

    if (!Number.isFinite(sysNum) || sysNum < 60 || sysNum > 260) {
      setErrorMsg("Enter a valid Systolic BP between 60 and 260 mmHg.");
      return null;
    }
    if (!Number.isFinite(diaNum) || diaNum < 35 || diaNum > 160) {
      setErrorMsg("Enter a valid Diastolic BP between 35 and 160 mmHg.");
      return null;
    }
    if (sysNum <= diaNum) {
      setErrorMsg("Systolic BP must be greater than Diastolic BP.");
      return null;
    }
    if (spo2Num === undefined || !Number.isFinite(spo2Num) || spo2Num < 70 || spo2Num > 100) {
      setErrorMsg("Enter a valid SpO2 saturation between 70% and 100%.");
      return null;
    }
    if (!Number.isFinite(pulseNum) || pulseNum < 35 || pulseNum > 220) {
      setErrorMsg("Enter a valid Pulse rate between 35 and 220 bpm.");
      return null;
    }

    return {
      id: `triage-${Date.now()}`,
      patientId,
      patientName,
      bpSystolic: Math.round(sysNum),
      bpDiastolic: Math.round(diaNum),
      temperature: latestVitals?.temperature ?? 98.6,
      tempUnit: latestVitals?.tempUnit ?? "F",
      pulseBpm: Math.round(pulseNum),
      spo2Percent: Math.round(spo2Num),
      priority,
      flags: selectedFlags.length > 0 ? selectedFlags : undefined,
      triageNote: triageNote.trim() || undefined,
      recordedBy,
      recordedAt: new Date().toISOString(),
    };
  };

  const buildNotesSnippet = (record: TriageVitalsRecord): string => {
    const lines = [
      "## Quick Triage Vitals",
      `- **${formatTriageSummaryLine(record)}** (${record.priority})`,
    ];
    if (record.flags && record.flags.length > 0) {
      lines.push(
        `- **Triage Flags:** ${record.flags.map((f) => getTriageFlagLabel(f, isTa)).join(", ")}`,
      );
    }
    if (record.triageNote) {
      lines.push(`- **Observation:** ${record.triageNote}`);
    }
    return lines.join("\n");
  };

  const commitQuickTriage = (insertIntoNotes: boolean) => {
    const record = validateAndBuildRecord();
    if (!record) return;

    saveTriageVitals(record);
    onVitalsSaved(record);

    if (insertIntoNotes && onInsertIntoNotes) {
      onInsertIntoNotes(buildNotesSnippet(record));
    }

    const flagSummary =
      record.flags && record.flags.length > 0
        ? ` · ${record.flags.length} flag${record.flags.length === 1 ? "" : "s"}`
        : "";

    toast.success(
      insertIntoNotes
        ? isTa
          ? "விரைவு பரிசோதனை சேமித்து குறிப்பில் சேர்க்கப்பட்டது"
          : "Quick Triage Saved & Added to Notes"
        : isTa
          ? "விரைவு பரிசோதனை பதிவு செய்யப்பட்டது"
          : "Quick Triage Recorded",
      {
        description: `${patientName} · BP ${record.bpSystolic}/${record.bpDiastolic} · SpO2 ${record.spo2Percent}% · Pulse ${record.pulseBpm} bpm${flagSummary}`,
      },
    );
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    commitQuickTriage(false);
  };

  return (
    <section
      id="quick-triage"
      aria-label={isTa ? "விரைவு முதற்கட்ட பரிசோதனை" : "Quick Triage"}
      className="clinical-hairline-card p-5 sm:p-6 space-y-4"
    >
      {/* Header Row */}
      <div className="flex flex-col gap-3 border-b border-border pb-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <div className="tabular-clinical flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
            <span className="inline-flex items-center gap-1.5 font-semibold text-primary">
              <Activity className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>
                {isTa ? "நேரடி ஆலோசனை உயிர் அளவுகள்" : "Active Consultation Vitals & Flags"}
              </span>
            </span>
            {appointmentToken && (
              <>
                <span aria-hidden="true">·</span>
                <span className="font-mono font-semibold text-foreground">{appointmentToken}</span>
              </>
            )}
            {latestVitals && (
              <>
                <span aria-hidden="true">·</span>
                <span className="font-mono text-success">
                  {isTa ? "பதிவு:" : "Last recorded"} {formatRecordedClock(latestVitals.recordedAt)}
                </span>
              </>
            )}
          </div>
          <h2 className="mt-1 font-display text-lg font-bold text-foreground">
            {isTa ? "விரைவு முதற்கட்ட பரிசோதனை (Quick Triage)" : "Quick Triage"}
          </h2>
          <p className="mt-0.5 text-xs text-muted-foreground">
            {isTa
              ? `${patientName} அவர்களின் BP, SpO2, நாடித்துடிப்பு மற்றும் உடனடி எச்சரிக்கைகளைப் பதிவு செய்யவும்.`
              : `Record Blood Pressure (BP), SpO2, Pulse, and immediate triage flags for ${patientName} during the active consultation.`}
          </p>
        </div>

        {/* Priority Segmented Control */}
        <div className="shrink-0">
          <span className="sr-only">Triage priority</span>
          <div
            role="radiogroup"
            aria-label="Quick Triage priority"
            className="inline-flex items-center gap-1 rounded-[8px] border border-border bg-secondary/60 p-1"
          >
            {(["Routine", "Priority", "Urgent Review"] as const).map((level) => {
              const active = priority === level;
              return (
                <button
                  key={level}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  onClick={() => setPriority(level)}
                  className={cn(
                    "h-7 rounded-[6px] px-2.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer",
                    active
                      ? level === "Urgent Review"
                        ? "bg-crimson text-white shadow-xs"
                        : "bg-primary text-primary-foreground shadow-xs"
                      : "text-muted-foreground hover:text-foreground",
                  )}
                >
                  {level === "Urgent Review" ? "Urgent" : level}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Vitals Input Grid + Immediate Triage Flags */}
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="grid gap-4 md:grid-cols-3">
          {/* Blood Pressure (BP) */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2 text-xs">
              <span className="inline-flex items-center gap-1.5 font-semibold text-foreground">
                <Activity className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
                <span>Blood Pressure (BP · mmHg)</span>
              </span>
              {bpStatus && (
                <span className={cn("text-[11px] font-semibold", bpStatus.toneClass)}>
                  {bpStatus.label}
                </span>
              )}
            </div>
            <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-1.5">
              <input
                type="number"
                required
                min={60}
                max={260}
                aria-label="Systolic Blood Pressure in mmHg"
                value={bpSystolic}
                onChange={(e) => setBpSystolic(e.target.value)}
                placeholder="120"
                className="tabular-clinical h-10 w-full rounded-[8px] border border-input bg-background px-3 font-mono text-sm text-foreground focus:border-primary focus:outline-none"
              />
              <span className="font-mono text-sm font-semibold text-muted-foreground">/</span>
              <input
                type="number"
                required
                min={35}
                max={160}
                aria-label="Diastolic Blood Pressure in mmHg"
                value={bpDiastolic}
                onChange={(e) => setBpDiastolic(e.target.value)}
                placeholder="80"
                className="tabular-clinical h-10 w-full rounded-[8px] border border-input bg-background px-3 font-mono text-sm text-foreground focus:border-primary focus:outline-none"
              />
            </div>
          </div>

          {/* SpO2 Saturation */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2 text-xs">
              <label
                htmlFor="quick-triage-spo2"
                className="inline-flex items-center gap-1.5 font-semibold text-foreground"
              >
                <Wind className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
                <span>SpO2 (%)</span>
              </label>
              {spo2Status && (
                <span className={cn("text-[11px] font-semibold", spo2Status.toneClass)}>
                  {spo2Status.label}
                </span>
              )}
            </div>
            <div className="relative">
              <input
                id="quick-triage-spo2"
                type="number"
                required
                min={70}
                max={100}
                value={spo2Percent}
                onChange={(e) => setSpo2Percent(e.target.value)}
                placeholder="98"
                className="tabular-clinical h-10 w-full rounded-[8px] border border-input bg-background pl-3 pr-9 font-mono text-sm text-foreground focus:border-primary focus:outline-none"
              />
              <span className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 font-mono text-xs text-muted-foreground">
                %
              </span>
            </div>
          </div>

          {/* Pulse Rate */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2 text-xs">
              <label
                htmlFor="quick-triage-pulse"
                className="inline-flex items-center gap-1.5 font-semibold text-foreground"
              >
                <HeartPulse className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
                <span>Pulse (bpm)</span>
              </label>
              {pulseStatus && (
                <span className={cn("text-[11px] font-semibold", pulseStatus.toneClass)}>
                  {pulseStatus.label}
                </span>
              )}
            </div>
            <div className="relative">
              <input
                id="quick-triage-pulse"
                type="number"
                required
                min={35}
                max={220}
                value={pulseBpm}
                onChange={(e) => setPulseBpm(e.target.value)}
                placeholder="74"
                className="tabular-clinical h-10 w-full rounded-[8px] border border-input bg-background pl-3 pr-11 font-mono text-sm text-foreground focus:border-primary focus:outline-none"
              />
              <span className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 font-mono text-xs text-muted-foreground">
                bpm
              </span>
            </div>
          </div>
        </div>

        {/* Immediate Triage Flags Selector */}
        <div className="space-y-2 border-t border-border/80 pt-3.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-foreground">
              <Flag className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
              <span>
                {isTa
                  ? "உடனடி முதற்கட்ட எச்சரிக்கை குறிகள்"
                  : "Immediate Triage Flags (toggle all that apply)"}
              </span>
            </span>
            {selectedFlags.length > 0 && (
              <button
                type="button"
                onClick={() => setSelectedFlags([])}
                className="text-[11px] font-medium text-muted-foreground transition-colors hover:text-foreground cursor-pointer"
              >
                Clear flags ({selectedFlags.length})
              </button>
            )}
          </div>

          <div className="flex flex-wrap gap-2" role="group" aria-label="Immediate triage flags">
            {TRIAGE_FLAG_OPTIONS.map((option) => {
              const active = selectedFlags.includes(option.id);
              return (
                <button
                  key={option.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => handleToggleFlag(option.id)}
                  className={cn(
                    "inline-flex h-8 items-center gap-1.5 rounded-[8px] border px-2.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer",
                    active
                      ? option.severity === "critical"
                        ? "border-crimson bg-crimson/12 text-crimson font-semibold"
                        : option.severity === "warning"
                          ? "border-primary bg-accent text-foreground font-semibold"
                          : "border-primary/70 bg-primary/10 text-primary font-semibold"
                      : "border-border bg-surface/55 text-muted-foreground hover:border-primary/45 hover:text-foreground",
                  )}
                >
                  {active && <Check className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />}
                  <span>{isTa ? option.labelTa : option.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Optional Quick Triage Observation + Actions */}
        <div className="flex flex-col gap-3 border-t border-border/80 pt-3.5 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex-1 min-w-0">
            <label htmlFor="quick-triage-note" className="sr-only">
              Quick triage observation note
            </label>
            <input
              id="quick-triage-note"
              type="text"
              maxLength={220}
              value={triageNote}
              onChange={(e) => setTriageNote(e.target.value)}
              placeholder={
                isTa
                  ? "குறுகிய முதற்கட்ட குறிப்பு (எ.கா. சீரான சுவாசம், தலைச்சுற்றல் இல்லை)..."
                  : "Optional quick triage observation (e.g. Patient alert & oriented, mild dyspnea on exertion)..."
              }
              className="h-9 w-full rounded-[8px] border border-input bg-background px-3 text-xs text-foreground placeholder:text-muted-foreground focus:border-primary focus:outline-none"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {onInsertIntoNotes && (
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => commitQuickTriage(true)}
                className="whitespace-nowrap shrink-0"
              >
                <FilePlus2 className="h-3.5 w-3.5 text-primary" />
                <span>{isTa ? "சேமித்து குறிப்பில் சேர்" : "Save & Add to Notes"}</span>
              </Button>
            )}
            <Button type="submit" size="sm" className="btn-mayfly whitespace-nowrap shrink-0">
              <CheckCircle2 className="h-3.5 w-3.5" />
              <span>{isTa ? "விரைவு பரிசோதனையைச் சேமி" : "Save Quick Triage"}</span>
            </Button>
          </div>
        </div>

        {errorMsg && (
          <div
            role="alert"
            className="flex items-center gap-2 rounded-[8px] border border-crimson/35 bg-crimson/10 px-3 py-2 text-xs font-medium text-crimson"
          >
            <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}
      </form>
    </section>
  );
}
