import type { AppointmentEntity } from "@/lib/clinic-store";
import { parseAllergyStrings } from "@/lib/patient-allergies";

export type ConsultationUrgencyLevel = "high" | "medium" | "routine";
export type UrgencyOverrideMap = Record<string, ConsultationUrgencyLevel>;

export const URGENCY_ORDER: Record<ConsultationUrgencyLevel, number> = {
  high: 0,
  medium: 1,
  routine: 2,
};

export interface UrgencyVisualStyle {
  label: string;
  shortLabel: string;
  taLabel: string;
  textClass: string;
  surfaceClass: string;
  activeSegmentClass: string;
}

export const URGENCY_VISUALS: Record<ConsultationUrgencyLevel, UrgencyVisualStyle> = {
  high: {
    label: "High Urgency",
    shortLabel: "High",
    taLabel: "அவசரம்",
    textClass: "text-crimson",
    surfaceClass: "border border-crimson/30 bg-crimson/[0.05] dark:bg-crimson/[0.09]",
    activeSegmentClass: "bg-crimson text-white shadow-xs",
  },
  medium: {
    label: "Medium Urgency",
    shortLabel: "Medium",
    taLabel: "நடுத்தரம்",
    textClass: "text-amber-700 dark:text-amber-400",
    surfaceClass: "border border-amber-500/35 bg-amber-500/[0.06] dark:bg-amber-400/[0.09]",
    activeSegmentClass: "bg-amber-600 text-white shadow-xs dark:bg-amber-500 dark:text-neutral-950",
  },
  routine: {
    label: "Routine",
    shortLabel: "Routine",
    taLabel: "வழக்கமானது",
    textClass: "text-emerald-700 dark:text-emerald-400",
    surfaceClass: "border border-emerald-600/30 bg-emerald-500/[0.05] dark:bg-emerald-400/[0.08]",
    activeSegmentClass:
      "bg-emerald-600 text-white shadow-xs dark:bg-emerald-500 dark:text-neutral-950",
  },
};

const HIGH_URGENCY_KEYWORDS =
  /\b(urgent|severe|acute|emergency|high fever|fever|bleeding|breath|chest|migraine|panic|allergy|swelling|intense|worsening|priority)\b/i;

export function isPendingConsultationStatus(status: AppointmentEntity["status"]): boolean {
  return (
    status === "Booked" ||
    status === "Waiting" ||
    status === "In Consultation" ||
    status === "Call Not Answered" ||
    status === "Rescheduled"
  );
}

export function getDemographicBracket(age: number): "Pediatric" | "Senior" | "Adult" {
  if (age < 18) return "Pediatric";
  if (age >= 60) return "Senior";
  return "Adult";
}

export interface EvaluatedConsultationTriage {
  appt: AppointmentEntity;
  urgency: ConsultationUrgencyLevel;
  autoUrgency: ConsultationUrgencyLevel;
  isManualOverride: boolean;
  triageReasons: string[];
  allergies: string[];
  hasNotes: boolean;
  demographicBracket: "Pediatric" | "Senior" | "Adult";
}

export function evaluateConsultationUrgency(
  appt: AppointmentEntity,
  overrides: UrgencyOverrideMap,
): EvaluatedConsultationTriage {
  const allergies = parseAllergyStrings([appt.allergies]);
  const demographicBracket = getDemographicBracket(appt.patientAge);
  const combinedText = [
    appt.reason,
    appt.symptoms,
    appt.patientNote ?? "",
    appt.privateClinicalNotes,
  ].join(" ");

  const triageReasons: string[] = [];
  let autoUrgency: ConsultationUrgencyLevel = "routine";

  if (appt.token.startsWith("SHC-EMG")) {
    autoUrgency = "high";
    triageReasons.push("Emergency slot");
  }
  if (appt.status === "Call Not Answered") {
    autoUrgency = "high";
    triageReasons.push("Missed call retry");
  }
  if (allergies.length > 0) {
    autoUrgency = "high";
    triageReasons.push(`Allergy: ${allergies.join(", ")}`);
  }
  if (HIGH_URGENCY_KEYWORDS.test(combinedText)) {
    autoUrgency = "high";
    triageReasons.push("Acute symptom flag");
  }

  const hasPatientNote = Boolean(appt.patientNote?.trim());
  const hasPrivateNote = Boolean(appt.privateClinicalNotes.trim());
  const hasSummary = Boolean(appt.patientVisibleSummary.trim());
  const hasNotes = hasPatientNote || hasPrivateNote || hasSummary;

  if (autoUrgency === "routine") {
    if (hasPatientNote || hasPrivateNote) {
      autoUrgency = "medium";
      triageReasons.push(hasPatientNote ? "Patient intake note" : "Pre-visit clinical note");
    } else if (appt.attachedDocumentIds.length > 0) {
      autoUrgency = "medium";
      triageReasons.push(
        `${appt.attachedDocumentIds.length} report${appt.attachedDocumentIds.length === 1 ? "" : "s"} attached`,
      );
    } else if (demographicBracket === "Pediatric") {
      autoUrgency = "medium";
      triageReasons.push("Pediatric triage (<18 yrs)");
    } else if (demographicBracket === "Senior") {
      autoUrgency = "medium";
      triageReasons.push("Senior triage (60+ yrs)");
    } else if (appt.status === "In Consultation") {
      autoUrgency = "medium";
      triageReasons.push("Active consultation");
    } else {
      triageReasons.push("Routine follow-up");
    }
  } else {
    if (hasPatientNote) triageReasons.push("Patient intake note");
    if (hasPrivateNote) triageReasons.push("Pre-visit clinical note");
  }

  const manualOverride = overrides[appt.id];
  const urgency = manualOverride ?? autoUrgency;

  return {
    appt,
    urgency,
    autoUrgency,
    isManualOverride: Boolean(manualOverride),
    triageReasons: Array.from(new Set(triageReasons)),
    allergies,
    hasNotes,
    demographicBracket,
  };
}
