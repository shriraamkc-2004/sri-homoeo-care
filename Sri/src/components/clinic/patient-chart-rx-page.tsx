import { useEffect, useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  ArrowDown,
  ArrowLeft,
  BarChart3,
  Calendar,
  Clock,
  Download,
  Eye,
  FileDown,
  FileText,
  Layers,
  Lock,
  LogOut,
  MapPin,
  Phone,
  Pill,
  Printer,
  ShieldAlert,
  Stethoscope,
  TrendingUp,
  User,
} from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { toast } from "sonner";
import type { Locale } from "@/lib/i18n";
import {
  calculateAgeFromDob,
  formatSlotRange,
  useClinicStore,
  type AppointmentEntity,
  type UserAccount,
} from "@/lib/clinic-store";
import type { IndexedPatientRecord } from "@/components/clinic/patient-record-search-bar";
import { DoctorPatientDossier } from "@/components/clinic/doctor-patient-dossier";
import { LanguageSwitcher } from "@/components/clinic/landing/header";
import { AccessibilityMenu } from "@/components/clinic/accessibility-menu";
import { ThemeSwitcher } from "@/components/clinic/clinical-primitives";
import {
  downloadConsolidatedVisitAndRxTextReport,
  downloadPatientHistoryPdf,
  downloadPrescriptionPdf,
} from "@/lib/prescription-pdf";
import { quickPrintPrescription } from "@/components/clinic/prescription-print-portal";
import { getPatientInitials, usePatientPhoto } from "@/lib/patient-photos";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

interface PatientChartRxPageProps {
  doctor: UserAccount;
  selectedPatient: IndexedPatientRecord;
  initialAppointmentId?: string | null | undefined;
  locale: Locale;
  onChangeLocale: (locale: Locale) => void;
  onBackToDashboard: () => void;
  onSignOut: () => void;
}

function getChannelLabel(channel: AppointmentEntity["callChannel"]): string {
  if (channel === "whatsapp_video") return "WhatsApp Video";
  if (channel === "whatsapp_voice") return "WhatsApp Voice";
  return "Cellular Phone";
}

function getDemographicBracket(age: number): string {
  if (age < 18) return "Pediatric";
  if (age >= 60) return "Senior";
  return "Adult";
}

function formatReadableDate(iso: string): string {
  try {
    return new Date(`${iso}T12:00:00+05:30`).toLocaleDateString("en-IN", {
      timeZone: "Asia/Kolkata",
      day: "numeric",
      month: "short",
      year: "numeric",
    });
  } catch {
    return iso;
  }
}

const REMEDY_TIMELINE_COLORS = [
  "var(--color-primary)",
  "color-mix(in oklab, var(--color-primary) 70%, var(--color-foreground))",
  "color-mix(in oklab, var(--color-primary) 52%, var(--color-success))",
  "color-mix(in oklab, var(--color-primary) 50%, var(--color-crimson))",
  "color-mix(in oklab, var(--color-primary) 58%, var(--color-surface))",
  "color-mix(in oklab, var(--color-foreground) 50%, var(--color-surface))",
];

export function PatientChartRxPage({
  doctor,
  selectedPatient,
  initialAppointmentId,
  locale,
  onChangeLocale,
  onBackToDashboard,
  onSignOut,
}: PatientChartRxPageProps) {
  const store = useClinicStore();
  const isTa = locale === "ta";
  const photo = usePatientPhoto(selectedPatient.id);
  const clinicalHistorySectionRef = useRef<HTMLElement | null>(null);
  const dossierSectionRef = useRef<HTMLDivElement | null>(null);

  const [focusedAppointmentId, setFocusedAppointmentId] = useState<string | null>(
    initialAppointmentId ?? null,
  );
  const [visitOrder, setVisitOrder] = useState<"chronological" | "latest_first">("chronological");
  const [remedyScope, setRemedyScope] = useState<"current_only" | "all_versions">("current_only");
  const [remedyChartMode, setRemedyChartMode] = useState<"aggregate" | "timeline_6m">("aggregate");
  const [overlayPreviousNotesEnabled, setOverlayPreviousNotesEnabled] = useState<boolean>(false);
  const [overlayReferenceAppointmentId, setOverlayReferenceAppointmentId] = useState<string | null>(
    null,
  );
  const [dossierRevealTrigger, setDossierRevealTrigger] = useState<number>(0);
  const [isViewingClinicalHistory, setIsViewingClinicalHistory] = useState<boolean>(false);
  const [isDossierInViewport, setIsDossierInViewport] = useState<boolean>(false);

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: "smooth" });
  }, [selectedPatient.id]);

  useEffect(() => {
    if (initialAppointmentId) {
      setFocusedAppointmentId(initialAppointmentId);
    }
  }, [initialAppointmentId]);

  // Observe Clinical History and Dossier sections to show subtle fixed 'Scroll to Dossier' button only while viewing clinical history
  useEffect(() => {
    const historyNode = clinicalHistorySectionRef.current;
    const dossierNode = dossierSectionRef.current;
    if (!historyNode || !dossierNode || typeof IntersectionObserver === "undefined") {
      return;
    }

    const historyObserver = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          setIsViewingClinicalHistory(entry.isIntersecting);
        }
      },
      { threshold: 0.08, rootMargin: "-48px 0px -15% 0px" },
    );

    const dossierObserver = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          setIsDossierInViewport(entry.isIntersecting);
        }
      },
      { threshold: 0.12 },
    );

    historyObserver.observe(historyNode);
    dossierObserver.observe(dossierNode);

    return () => {
      historyObserver.disconnect();
      dossierObserver.disconnect();
    };
  }, [selectedPatient.id]);

  // Resolve full account & dependent metadata from reactive store
  const accountRecord = useMemo(
    () => store.users.find((u) => u.id === selectedPatient.accountUserId) ?? null,
    [store.users, selectedPatient.accountUserId],
  );

  const dependentRecord = useMemo(() => {
    if (!selectedPatient.isDependent || !accountRecord) return null;
    return accountRecord.minorProfiles.find((m) => m.id === selectedPatient.id) ?? null;
  }, [selectedPatient.isDependent, selectedPatient.id, accountRecord]);

  // All visits for this exact patient from First Visit (#1) to Current / Most Recent Visit (#N)
  const chronologicalVisits = useMemo(() => {
    return store.appointments
      .filter((a) =>
        selectedPatient.isDependent
          ? a.patientUserId === selectedPatient.accountUserId && a.profileId === selectedPatient.id
          : a.patientUserId === selectedPatient.accountUserId &&
            (!a.profileId || a.profileId === selectedPatient.accountUserId),
      )
      .sort((a, b) => `${a.date}T${a.slotTime}`.localeCompare(`${b.date}T${b.slotTime}`));
  }, [store.appointments, selectedPatient]);

  const orderedVisits = useMemo(() => {
    const indexed = chronologicalVisits.map((appt, idx) => ({
      appt,
      visitNumber: idx + 1,
      isFirst: idx === 0,
      isLatest: idx === chronologicalVisits.length - 1,
    }));
    return visitOrder === "chronological" ? indexed : [...indexed].reverse();
  }, [chronologicalVisits, visitOrder]);

  const firstVisit = chronologicalVisits[0] ?? null;
  const latestVisit = chronologicalVisits[chronologicalVisits.length - 1] ?? null;

  const totalPrescriptions = useMemo(
    () => chronologicalVisits.reduce((sum, a) => sum + a.prescriptions.length, 0),
    [chronologicalVisits],
  );

  const patientDocumentsCount = useMemo(
    () =>
      store.documents.filter(
        (d) =>
          d.patientUserId === selectedPatient.accountUserId &&
          (!d.profileId || d.profileId === selectedPatient.id),
      ).length,
    [store.documents, selectedPatient],
  );

  // Consolidate known allergies across dependent profile & every visit from first to current
  const consolidatedAllergies = useMemo(() => {
    const unique = new Set<string>();
    const addRaw = (raw?: string) => {
      if (!raw) return;
      const cleaned = raw.trim();
      if (!cleaned || /^(none|no|nil|n\/a|none known|no known allergies)$/i.test(cleaned)) return;
      for (const part of cleaned.split(/[,;/]+/)) {
        const token = part.trim();
        if (token && !/^(none|no|nil|n\/a|none known)$/i.test(token)) {
          unique.add(token);
        }
      }
    };
    addRaw(dependentRecord?.knownAllergies);
    for (const appt of chronologicalVisits) {
      addRaw(appt.allergies);
    }
    return Array.from(unique);
  }, [dependentRecord?.knownAllergies, chronologicalVisits]);

  const dob = dependentRecord?.dob ?? accountRecord?.dob;
  const resolvedAge = dob ? calculateAgeFromDob(dob) : selectedPatient.age;
  const demographicBracket = getDemographicBracket(resolvedAge);
  const primaryAddress =
    accountRecord?.addresses.find((a) => a.isDefault) ?? accountRecord?.addresses[0] ?? null;

  // Aggregate prescribed remedy frequency across this patient's clinical visits for Recharts BarChart
  const remedyFrequencyData = useMemo(() => {
    const map = new Map<
      string,
      {
        remedyName: string;
        shortLabel: string;
        count: number;
        visitTokens: Set<string>;
        potencies: Set<string>;
        forms: Set<string>;
        lastPrescribedDate: string;
      }
    >();

    for (const appt of chronologicalVisits) {
      const targetPrescriptions =
        remedyScope === "current_only"
          ? appt.prescriptions.filter((rx) => rx.isCurrent)
          : appt.prescriptions;

      for (const rx of targetPrescriptions) {
        for (const rem of rx.remedies) {
          const normalizedName = rem.remedyName.trim();
          if (!normalizedName) continue;

          const existing = map.get(normalizedName);
          if (existing) {
            existing.count += 1;
            existing.visitTokens.add(appt.token);
            if (rem.potency) existing.potencies.add(rem.potency);
            if (rem.form) existing.forms.add(rem.form);
            if (appt.date >= existing.lastPrescribedDate) {
              existing.lastPrescribedDate = appt.date;
            }
          } else {
            const shortLabel =
              normalizedName.length > 18 ? `${normalizedName.slice(0, 16)}…` : normalizedName;
            map.set(normalizedName, {
              remedyName: normalizedName,
              shortLabel,
              count: 1,
              visitTokens: new Set([appt.token]),
              potencies: new Set(rem.potency ? [rem.potency] : []),
              forms: new Set(rem.form ? [rem.form] : []),
              lastPrescribedDate: appt.date,
            });
          }
        }
      }
    }

    return Array.from(map.values())
      .map((entry) => ({
        remedyName: entry.remedyName,
        shortLabel: entry.shortLabel,
        count: entry.count,
        visitCount: entry.visitTokens.size,
        tokensLabel: Array.from(entry.visitTokens).join(", "),
        potenciesLabel: Array.from(entry.potencies).join(", ") || "Standard",
        formsLabel: Array.from(entry.forms).join(", "),
        lastPrescribedDate: entry.lastPrescribedDate,
      }))
      .sort((a, b) => b.count - a.count || a.remedyName.localeCompare(b.remedyName));
  }, [chronologicalVisits, remedyScope]);

  // 6-Month Rolling Timeline Dataset for Recharts BarChart (identifies shifts in remedy requirements over time)
  const remedyTimelineData = useMemo(() => {
    const topRemedies = remedyFrequencyData.slice(0, 6).map((r) => r.remedyName);

    // Anchor 6-month window to the latest visit date (or current date if no visits exist)
    const anchorIso = latestVisit?.date ?? new Date().toISOString().slice(0, 10);
    const [anchorYearStr, anchorMonthStr] = anchorIso.split("-");
    const anchorYear = Number(anchorYearStr) || new Date().getFullYear();
    const anchorMonth = (Number(anchorMonthStr) || new Date().getMonth() + 1) - 1;

    const buckets: {
      monthKey: string;
      monthLabel: string;
      totalCount: number;
      visitTokens: Set<string>;
      details: { remedyName: string; potency: string; token: string; date: string }[];
      countsByRemedy: Record<string, number>;
    }[] = [];

    for (let offset = 5; offset >= 0; offset -= 1) {
      const d = new Date(Date.UTC(anchorYear, anchorMonth - offset, 1));
      const y = d.getUTCFullYear();
      const m = String(d.getUTCMonth() + 1).padStart(2, "0");
      const monthKey = `${y}-${m}`;
      const monthLabel = d.toLocaleDateString("en-IN", {
        month: "short",
        year: "2-digit",
        timeZone: "UTC",
      });
      const countsByRemedy: Record<string, number> = {};
      for (const remName of topRemedies) {
        countsByRemedy[remName] = 0;
      }
      buckets.push({
        monthKey,
        monthLabel,
        totalCount: 0,
        visitTokens: new Set<string>(),
        details: [],
        countsByRemedy,
      });
    }

    const bucketMap = new Map(buckets.map((b) => [b.monthKey, b]));

    for (const appt of chronologicalVisits) {
      const apptMonthKey = appt.date.slice(0, 7);
      const bucket = bucketMap.get(apptMonthKey);
      if (!bucket) continue;

      const targetPrescriptions =
        remedyScope === "current_only"
          ? appt.prescriptions.filter((rx) => rx.isCurrent)
          : appt.prescriptions;

      for (const rx of targetPrescriptions) {
        for (const rem of rx.remedies) {
          const normalizedName = rem.remedyName.trim();
          if (!normalizedName) continue;
          bucket.totalCount += 1;
          bucket.visitTokens.add(appt.token);
          bucket.details.push({
            remedyName: normalizedName,
            potency: rem.potency || "200C",
            token: appt.token,
            date: appt.date,
          });
          if (normalizedName in bucket.countsByRemedy) {
            bucket.countsByRemedy[normalizedName] =
              (bucket.countsByRemedy[normalizedName] ?? 0) + 1;
          }
        }
      }
    }

    const rows = buckets.map((b) => ({
      monthKey: b.monthKey,
      monthLabel: b.monthLabel,
      totalCount: b.totalCount,
      tokensLabel: Array.from(b.visitTokens).join(", ") || "No visits",
      details: b.details,
      ...b.countsByRemedy,
    }));

    // Summarize longitudinal shift from earliest active bucket in window to latest active bucket
    const activeBuckets = buckets.filter((b) => b.details.length > 0);
    let shiftInsight =
      "Single period recorded in the last 6 months — continue documenting follow-up prescriptions to track constitutional shifts.";
    if (activeBuckets.length >= 2) {
      const earliest = activeBuckets[0]!;
      const latest = activeBuckets[activeBuckets.length - 1]!;
      const earliestRemedies = Array.from(
        new Set(earliest.details.map((d) => `${d.remedyName} ${d.potency}`)),
      ).join(", ");
      const latestRemedies = Array.from(
        new Set(latest.details.map((d) => `${d.remedyName} ${d.potency}`)),
      ).join(", ");
      shiftInsight =
        earliestRemedies === latestRemedies
          ? `Consistent constitutional response maintained from ${earliest.monthLabel} (${earliestRemedies}) through ${latest.monthLabel}.`
          : `Remedy shift observed: ${earliest.monthLabel} (${earliestRemedies}) → ${latest.monthLabel} (${latestRemedies}).`;
    }

    return {
      rows,
      topRemedies,
      shiftInsight,
    };
  }, [chronologicalVisits, remedyFrequencyData, remedyScope, latestVisit?.date]);

  const allIssuedPrescriptions = useMemo(
    () =>
      chronologicalVisits.flatMap((appt) =>
        appt.prescriptions.map((rx) => ({
          appt,
          rx,
        })),
      ),
    [chronologicalVisits],
  );

  const handleDownloadConsolidatedTextReport = () => {
    const fileName = downloadConsolidatedVisitAndRxTextReport({
      patientName: selectedPatient.fullName,
      patientId: selectedPatient.displayId,
      age: resolvedAge,
      gender: selectedPatient.gender,
      contact: selectedPatient.contact,
      email: selectedPatient.email,
      allergies: consolidatedAllergies,
      appointments: chronologicalVisits,
      remedyFrequencies: remedyFrequencyData.map((item) => ({
        remedyName: item.remedyName,
        count: item.count,
        potencies: item.potenciesLabel.split(", "),
        tokens: item.tokensLabel.split(", "),
      })),
      includeDoctorPrivateNotes: true,
    });
    toast.success("Consolidated Text Report Downloaded", {
      description: `${fileName} (${chronologicalVisits.length} visit summaries & ${totalPrescriptions} prescriptions)`,
    });
  };

  const handleDownloadConsolidatedPdfReport = () => {
    downloadPatientHistoryPdf({
      patientName: selectedPatient.fullName,
      patientId: selectedPatient.displayId,
      patientContact: selectedPatient.contact,
      allergies: consolidatedAllergies,
      appointments: chronologicalVisits,
      prescriptions: allIssuedPrescriptions,
    });
    toast.success("Consolidated Clinical Chart PDF Downloaded", {
      description: `All ${chronologicalVisits.length} visit summaries & ${totalPrescriptions} prescription records exported.`,
    });
  };

  const handleJumpToWorkspaceForVisit = (apptId?: string) => {
    if (apptId) {
      setFocusedAppointmentId(apptId);
    }
    setDossierRevealTrigger((prev) => prev + 1);
    dossierSectionRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  return (
    <div className="min-h-screen bg-background text-foreground">
      {/* Dedicated Separate Page Header */}
      <header className="sticky top-0 z-30 border-b border-border bg-card/95 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-[1360px] items-center justify-between gap-4 px-4 sm:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={onBackToDashboard}
              className="whitespace-nowrap shrink-0"
            >
              <ArrowLeft className="h-3.5 w-3.5 text-primary" />
              <span>{isTa ? "மருத்துவர் பலகைக்குத் திரும்பு" : "Back to Doctor Dashboard"}</span>
            </Button>

            <div className="hidden h-5 w-px bg-border sm:block" aria-hidden="true" />

            <div className="min-w-0">
              <p className="truncate font-display text-sm font-bold text-foreground">
                {selectedPatient.fullName} ·{" "}
                {isTa ? "நோயாளி கோப்பு & மருந்து சீட்டு" : "Open Chart & Rx"}
              </p>
              <p className="tabular-clinical truncate font-mono text-[11px] text-primary">
                {selectedPatient.displayId} · {resolvedAge} yrs ({demographicBracket}) ·{" "}
                {selectedPatient.gender} · {chronologicalVisits.length} visit
                {chronologicalVisits.length === 1 ? "" : "s"}
              </p>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={handleDownloadConsolidatedTextReport}
              className="hidden lg:inline-flex whitespace-nowrap shrink-0"
              title="Download consolidated plain-text report of all visit summaries and prescription notes"
            >
              <FileText className="h-3.5 w-3.5 text-primary" />
              <span>{isTa ? "ஒருங்கிணைந்த உரை (.TXT)" : "Consolidated Report (.TXT)"}</span>
            </Button>
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={handleDownloadConsolidatedPdfReport}
              className="hidden sm:inline-flex whitespace-nowrap shrink-0"
              title="Download consolidated PDF of all visit summaries and prescription notes"
            >
              <FileDown className="h-3.5 w-3.5 text-primary" />
              <span>{isTa ? "முழு அறிக்கை (.PDF)" : "Consolidated PDF"}</span>
            </Button>
            <Button
              type="button"
              size="sm"
              onClick={() => handleJumpToWorkspaceForVisit()}
              className="btn-mayfly hidden md:inline-flex whitespace-nowrap shrink-0"
            >
              <Stethoscope className="h-3.5 w-3.5" />
              <span>{isTa ? "குறிப்பு & மருந்து சீட்டு" : "Notes & Rx Composer"}</span>
            </Button>
            <LanguageSwitcher locale={locale} onChangeLocale={onChangeLocale} compact />
            <AccessibilityMenu locale={locale} compact />
            <ThemeSwitcher compact />
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={onSignOut}
              className="whitespace-nowrap shrink-0"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">{isTa ? "வெளியேறு" : "Sign Out"}</span>
            </Button>
          </div>
        </div>
      </header>

      {/* Dedicated Full-Page Patient Chart & Complete Longitudinal History */}
      <main className="mx-auto max-w-[1360px] space-y-6 px-4 py-6 sm:px-6">
        {/* 1. Complete Patient Identity & Demographics Dossier Banner */}
        <section className="clinical-hairline-card p-5 sm:p-6 space-y-5">
          <div className="flex flex-col gap-5 lg:flex-row lg:items-start lg:justify-between">
            <div className="flex items-start gap-4 min-w-0">
              <div className="h-16 w-16 shrink-0 overflow-hidden rounded-[12px] border border-border bg-surface">
                {photo ? (
                  <img
                    src={photo.dataUrl}
                    alt={`${selectedPatient.fullName} portrait`}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <div className="flex h-full w-full items-center justify-center bg-accent/55 font-display text-lg font-bold text-primary">
                    {getPatientInitials(selectedPatient.fullName)}
                  </div>
                )}
              </div>

              <div className="min-w-0 space-y-1.5">
                <div className="tabular-clinical flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                  <span className="font-mono font-bold text-primary">
                    {selectedPatient.displayId}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>
                    {selectedPatient.isDependent
                      ? `Family Dependent (${selectedPatient.relationship})`
                      : "Primary Patient Profile"}
                  </span>
                  {dependentRecord?.bloodGroup && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="font-semibold text-foreground">
                        Blood Group: {dependentRecord.bloodGroup}
                      </span>
                    </>
                  )}
                  {accountRecord?.occupation && !selectedPatient.isDependent && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span>{accountRecord.occupation}</span>
                    </>
                  )}
                </div>

                <h1 className="font-display text-2xl font-bold text-foreground">
                  {selectedPatient.fullName}
                </h1>

                <div className="tabular-clinical flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
                  <span className="inline-flex items-center gap-1.5">
                    <User className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
                    <span>
                      Age:{" "}
                      <strong className="font-semibold text-foreground">{resolvedAge} yrs</strong> (
                      {demographicBracket}) · Gender:{" "}
                      <strong className="font-semibold text-foreground">
                        {selectedPatient.gender}
                      </strong>
                      {dob ? ` · DOB: ${dob}` : ""}
                    </span>
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <Phone className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
                    <span className="font-mono text-foreground">{selectedPatient.contact}</span>
                    <span>· {selectedPatient.email}</span>
                  </span>
                </div>

                {(primaryAddress || accountRecord?.emergencyContact) && (
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
                    {primaryAddress && (
                      <span className="inline-flex items-center gap-1.5">
                        <MapPin className="h-3.5 w-3.5 text-primary shrink-0" aria-hidden="true" />
                        <span>
                          {[
                            primaryAddress.doorNo,
                            primaryAddress.street,
                            primaryAddress.town,
                            primaryAddress.city,
                            primaryAddress.state,
                            primaryAddress.pinCode,
                          ]
                            .filter(Boolean)
                            .join(", ")}
                        </span>
                      </span>
                    )}
                    {accountRecord?.emergencyContact && (
                      <span className="tabular-clinical inline-flex items-center gap-1.5">
                        <ShieldAlert
                          className="h-3.5 w-3.5 text-primary shrink-0"
                          aria-hidden="true"
                        />
                        <span>
                          Emergency Contact: {accountRecord.emergencyContact.name} (
                          {accountRecord.emergencyContact.relationship}) ·{" "}
                          <span className="font-mono">{accountRecord.emergencyContact.mobile}</span>
                        </span>
                      </span>
                    )}
                  </div>
                )}

                {consolidatedAllergies.length > 0 && (
                  <p className="inline-flex items-center gap-1.5 pt-1 text-xs font-semibold text-crimson">
                    <AlertTriangle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    <span>Recorded Allergies: {consolidatedAllergies.join(", ")}</span>
                  </p>
                )}
              </div>
            </div>

            {/* Longitudinal Care Span Metrics */}
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:w-auto lg:shrink-0">
              <div className="rounded-[10px] border border-border bg-surface/55 px-3.5 py-2.5">
                <p className="text-[11px] font-medium text-muted-foreground">First Visit</p>
                <p className="tabular-clinical mt-0.5 font-display text-sm font-bold text-foreground">
                  {firstVisit ? formatReadableDate(firstVisit.date) : "—"}
                </p>
              </div>
              <div className="rounded-[10px] border border-border bg-surface/55 px-3.5 py-2.5">
                <p className="text-[11px] font-medium text-muted-foreground">Latest Visit</p>
                <p className="tabular-clinical mt-0.5 font-display text-sm font-bold text-primary">
                  {latestVisit ? formatReadableDate(latestVisit.date) : "—"}
                </p>
              </div>
              <div className="rounded-[10px] border border-border bg-surface/55 px-3.5 py-2.5">
                <p className="text-[11px] font-medium text-muted-foreground">Total Visits</p>
                <p className="tabular-clinical mt-0.5 font-display text-sm font-bold text-foreground">
                  {chronologicalVisits.length}
                </p>
              </div>
              <div className="rounded-[10px] border border-border bg-surface/55 px-3.5 py-2.5">
                <p className="text-[11px] font-medium text-muted-foreground">Rx &amp; Reports</p>
                <p className="tabular-clinical mt-0.5 font-display text-sm font-bold text-foreground">
                  {totalPrescriptions} Rx · {patientDocumentsCount} Docs
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* 2. Complete Visit-by-Visit Clinical History (First Visit to Current Visit) */}
        <section
          ref={clinicalHistorySectionRef}
          className="clinical-hairline-card p-5 sm:p-6 space-y-5"
        >
          <div className="flex flex-col gap-3 border-b border-border pb-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="font-display text-lg font-bold text-foreground">
                {isTa
                  ? "முதல் வருகை முதல் தற்போதைய வருகை வரை முழு மருத்துவ வரலாறு"
                  : "Complete Consultation History (First Visit → Current Visit)"}
              </h2>
              <p className="mt-0.5 text-xs text-muted-foreground">
                Full chronological clinical record for {selectedPatient.fullName} — every complaint,
                symptom progression, isolated rubric note, clinical summary, and issued prescription
                from Visit #1 to the latest visit.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              {chronologicalVisits.length > 1 && (
                <Button
                  type="button"
                  size="sm"
                  variant={overlayPreviousNotesEnabled ? "default" : "outline"}
                  onClick={() => {
                    const nextState = !overlayPreviousNotesEnabled;
                    setOverlayPreviousNotesEnabled(nextState);
                    if (nextState) {
                      toast.info("Previous Visit Overlay Enabled in Dossier", {
                        description:
                          "Symptoms and clinical findings from the selected previous visit are now displayed alongside the active visit in the Dossier below.",
                      });
                    }
                  }}
                  className={cn(
                    "h-8 px-3 text-xs whitespace-nowrap",
                    overlayPreviousNotesEnabled && "btn-mayfly",
                  )}
                >
                  <Layers className="h-3.5 w-3.5" />
                  <span>
                    {isTa ? "முந்தைய வருகை குறிப்புகளை ஒப்பிடு" : "Overlay previous visit notes"}
                  </span>
                </Button>
              )}

              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={handleDownloadConsolidatedTextReport}
                className="h-8 px-3 text-xs whitespace-nowrap"
              >
                <FileText className="h-3.5 w-3.5 text-primary" />
                <span>{isTa ? "ஒருங்கிணைந்த அறிக்கை (.TXT)" : "Download Consolidated .TXT"}</span>
              </Button>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={handleDownloadConsolidatedPdfReport}
                className="h-8 px-3 text-xs whitespace-nowrap"
              >
                <Download className="h-3.5 w-3.5 text-primary" />
                <span>{isTa ? "ஒருங்கிணைந்த அறிக்கை (.PDF)" : "Download Consolidated .PDF"}</span>
              </Button>

              <div className="inline-flex items-center gap-1 rounded-[8px] border border-border bg-secondary/60 p-1">
                <button
                  type="button"
                  onClick={() => setVisitOrder("chronological")}
                  className={cn(
                    "rounded-[6px] px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer",
                    visitOrder === "chronological"
                      ? "bg-card text-foreground shadow-xs"
                      : "text-muted-foreground hover:text-foreground",
                  )}
                >
                  First → Latest
                </button>
                <button
                  type="button"
                  onClick={() => setVisitOrder("latest_first")}
                  className={cn(
                    "rounded-[6px] px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer",
                    visitOrder === "latest_first"
                      ? "bg-card text-foreground shadow-xs"
                      : "text-muted-foreground hover:text-foreground",
                  )}
                >
                  Latest → First
                </button>
              </div>
            </div>
          </div>

          {/* Prescribed Remedy Frequency Visualization (Recharts BarChart inside Clinical History) */}
          <div className="rounded-[10px] border border-border bg-surface/40 p-4 sm:p-5 space-y-4">
            <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
              <div className="space-y-0.5">
                <div className="flex items-center gap-2">
                  <BarChart3 className="h-4 w-4 text-primary shrink-0" aria-hidden="true" />
                  <h3 className="font-display text-sm font-bold text-foreground">
                    {isTa
                      ? "பரிந்துரைக்கப்பட்ட ஹோமியோபதி மருந்துகளின் அதிர்வெண் வரைபடம்"
                      : remedyChartMode === "aggregate"
                        ? "Prescribed Homoeopathic Remedy Frequency Across Visits"
                        : "Prescription Frequency Trends Over Timeline (Last 6 Months)"}
                  </h3>
                </div>
                <p className="tabular-clinical text-xs text-muted-foreground">
                  {remedyChartMode === "aggregate"
                    ? `Visualizes total prescription frequency for ${selectedPatient.fullName} across ${chronologicalVisits.length} recorded visit${chronologicalVisits.length === 1 ? "" : "s"}`
                    : `Tracks monthly shifts in remedy selection over the 6-month clinical timeline for ${selectedPatient.fullName}`}{" "}
                  ·{" "}
                  <strong className="font-semibold text-foreground">
                    {remedyFrequencyData.length} distinct remed
                    {remedyFrequencyData.length === 1 ? "y" : "ies"}
                  </strong>
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2 self-start lg:self-auto">
                {/* Aggregate vs 6-Month Timeline Trend Toggle */}
                <div className="inline-flex items-center gap-1 rounded-[8px] border border-border bg-background/80 p-1">
                  <button
                    type="button"
                    onClick={() => setRemedyChartMode("aggregate")}
                    className={cn(
                      "inline-flex items-center gap-1 rounded-[6px] px-2.5 py-1 text-[11px] font-medium transition-colors whitespace-nowrap cursor-pointer",
                      remedyChartMode === "aggregate"
                        ? "bg-card text-foreground shadow-xs"
                        : "text-muted-foreground hover:text-foreground",
                    )}
                  >
                    <BarChart3 className="h-3 w-3 text-primary" aria-hidden="true" />
                    <span>Aggregate Counts</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setRemedyChartMode("timeline_6m")}
                    className={cn(
                      "inline-flex items-center gap-1 rounded-[6px] px-2.5 py-1 text-[11px] font-medium transition-colors whitespace-nowrap cursor-pointer",
                      remedyChartMode === "timeline_6m"
                        ? "bg-card text-foreground shadow-xs"
                        : "text-muted-foreground hover:text-foreground",
                    )}
                  >
                    <TrendingUp className="h-3 w-3 text-primary" aria-hidden="true" />
                    <span>Timeline Trend (Last 6M)</span>
                  </button>
                </div>

                {/* Active Rx vs All Versions Toggle */}
                <div className="inline-flex items-center gap-1 rounded-[8px] border border-border bg-background/80 p-1">
                  <button
                    type="button"
                    onClick={() => setRemedyScope("current_only")}
                    className={cn(
                      "rounded-[6px] px-2.5 py-1 text-[11px] font-medium transition-colors whitespace-nowrap cursor-pointer",
                      remedyScope === "current_only"
                        ? "bg-card text-foreground shadow-xs"
                        : "text-muted-foreground hover:text-foreground",
                    )}
                  >
                    Active Rx Only
                  </button>
                  <button
                    type="button"
                    onClick={() => setRemedyScope("all_versions")}
                    className={cn(
                      "rounded-[6px] px-2.5 py-1 text-[11px] font-medium transition-colors whitespace-nowrap cursor-pointer",
                      remedyScope === "all_versions"
                        ? "bg-card text-foreground shadow-xs"
                        : "text-muted-foreground hover:text-foreground",
                    )}
                  >
                    All Rx Versions
                  </button>
                </div>
              </div>
            </div>

            {remedyFrequencyData.length === 0 ? (
              <div className="rounded-[8px] border border-dashed border-border bg-background/60 px-4 py-6 text-center text-xs text-muted-foreground">
                <Pill className="mx-auto mb-1.5 h-4 w-4 text-primary/70" aria-hidden="true" />
                No homoeopathic remedies have been prescribed across {selectedPatient.fullName}
                &apos;s visits yet. Issue a prescription below to populate the frequency chart.
              </div>
            ) : remedyChartMode === "aggregate" ? (
              <div className="space-y-3">
                <div className="h-56 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={remedyFrequencyData}
                      margin={{ top: 10, right: 16, left: -12, bottom: 20 }}
                    >
                      <CartesianGrid
                        strokeDasharray="3 3"
                        vertical={false}
                        stroke="var(--color-border)"
                      />
                      <XAxis
                        dataKey="shortLabel"
                        tick={{ fontSize: 11, fill: "var(--color-muted-foreground)" }}
                        axisLine={{ stroke: "var(--color-border)" }}
                        tickLine={false}
                        interval={0}
                      />
                      <YAxis
                        allowDecimals={false}
                        tick={{ fontSize: 11, fill: "var(--color-muted-foreground)" }}
                        axisLine={false}
                        tickLine={false}
                      />
                      <Tooltip
                        cursor={{ fill: "var(--color-accent)", opacity: 0.28 }}
                        content={({ active, payload }) => {
                          if (!active || !payload || payload.length === 0) return null;
                          const item = payload[0]?.payload as
                            (typeof remedyFrequencyData)[number] | undefined;
                          if (!item) return null;
                          return (
                            <div className="rounded-[8px] border border-border bg-card px-3 py-2.5 text-xs shadow-md space-y-1">
                              <p className="font-display font-bold text-foreground">
                                {item.remedyName}
                              </p>
                              <p className="tabular-clinical text-primary font-semibold">
                                Prescribed {item.count} time{item.count === 1 ? "" : "s"} across{" "}
                                {item.visitCount} visit{item.visitCount === 1 ? "" : "s"}
                              </p>
                              <p className="tabular-clinical text-[11px] text-muted-foreground">
                                Potencies:{" "}
                                <strong className="text-foreground">{item.potenciesLabel}</strong>
                              </p>
                              <p className="tabular-clinical text-[11px] text-muted-foreground">
                                Visit Tokens:{" "}
                                <span className="font-mono text-foreground">
                                  {item.tokensLabel}
                                </span>
                              </p>
                              <p className="tabular-clinical text-[11px] text-muted-foreground">
                                Last Prescribed: {formatReadableDate(item.lastPrescribedDate)}
                              </p>
                            </div>
                          );
                        }}
                      />
                      <Bar dataKey="count" radius={[6, 6, 0, 0]} maxBarSize={48}>
                        {remedyFrequencyData.map((entry, index) => (
                          <Cell
                            key={entry.remedyName}
                            fill={
                              index === 0
                                ? "var(--color-primary)"
                                : "color-mix(in oklab, var(--color-primary) 72%, var(--color-surface))"
                            }
                          />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>

                {/* Tabular Remedy Summary Strip */}
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 border-t border-border/60 pt-2.5 text-xs text-muted-foreground">
                  {remedyFrequencyData.map((item) => (
                    <span
                      key={item.remedyName}
                      className="tabular-clinical inline-flex items-center gap-1.5"
                    >
                      <span className="h-2 w-2 rounded-full bg-primary" aria-hidden="true" />
                      <strong className="font-semibold text-foreground">{item.remedyName}</strong>
                      <span>({item.potenciesLabel})</span>
                      <span className="font-mono font-bold text-primary">×{item.count}</span>
                    </span>
                  ))}
                </div>
              </div>
            ) : (
              <div className="space-y-3">
                <div className="h-56 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={remedyTimelineData.rows}
                      margin={{ top: 10, right: 16, left: -12, bottom: 20 }}
                    >
                      <CartesianGrid
                        strokeDasharray="3 3"
                        vertical={false}
                        stroke="var(--color-border)"
                      />
                      <XAxis
                        dataKey="monthLabel"
                        tick={{ fontSize: 11, fill: "var(--color-muted-foreground)" }}
                        axisLine={{ stroke: "var(--color-border)" }}
                        tickLine={false}
                        interval={0}
                      />
                      <YAxis
                        allowDecimals={false}
                        tick={{ fontSize: 11, fill: "var(--color-muted-foreground)" }}
                        axisLine={false}
                        tickLine={false}
                      />
                      <Tooltip
                        cursor={{ fill: "var(--color-accent)", opacity: 0.28 }}
                        content={({ active, payload }) => {
                          if (!active || !payload || payload.length === 0) return null;
                          const row = payload[0]?.payload as
                            (typeof remedyTimelineData.rows)[number] | undefined;
                          if (!row) return null;
                          return (
                            <div className="rounded-[8px] border border-border bg-card px-3 py-2.5 text-xs shadow-md space-y-1.5">
                              <div className="flex items-center justify-between gap-3">
                                <p className="font-display font-bold text-foreground">
                                  {row.monthLabel}
                                </p>
                                <span className="tabular-clinical font-mono text-[11px] font-semibold text-primary">
                                  {row.totalCount} Rx item{row.totalCount === 1 ? "" : "s"}
                                </span>
                              </div>
                              {row.details.length === 0 ? (
                                <p className="text-[11px] text-muted-foreground">
                                  No remedies prescribed during this month.
                                </p>
                              ) : (
                                <>
                                  <ul className="space-y-0.5 text-[11px] text-muted-foreground">
                                    {row.details.map((det, idx) => (
                                      <li key={`${det.token}-${det.remedyName}-${idx}`}>
                                        <strong className="font-semibold text-foreground">
                                          {det.remedyName} {det.potency}
                                        </strong>{" "}
                                        · <span className="font-mono">{det.token}</span> ({det.date}
                                        )
                                      </li>
                                    ))}
                                  </ul>
                                  <p className="tabular-clinical border-t border-border/60 pt-1 text-[10px] text-muted-foreground">
                                    Visits:{" "}
                                    <span className="font-mono text-foreground">
                                      {row.tokensLabel}
                                    </span>
                                  </p>
                                </>
                              )}
                            </div>
                          );
                        }}
                      />
                      {remedyTimelineData.topRemedies.map((remName, idx) => (
                        <Bar
                          key={remName}
                          dataKey={remName}
                          stackId="remedyTimeline"
                          fill={
                            REMEDY_TIMELINE_COLORS[idx % REMEDY_TIMELINE_COLORS.length] ??
                            "var(--color-primary)"
                          }
                          radius={
                            idx === remedyTimelineData.topRemedies.length - 1
                              ? [5, 5, 0, 0]
                              : [0, 0, 0, 0]
                          }
                          maxBarSize={44}
                        />
                      ))}
                    </BarChart>
                  </ResponsiveContainer>
                </div>

                {/* Legend & Longitudinal Shift Analysis Strip */}
                <div className="flex flex-col gap-2 border-t border-border/60 pt-2.5 text-xs sm:flex-row sm:items-center sm:justify-between">
                  <div className="flex flex-wrap items-center gap-x-3.5 gap-y-1 text-muted-foreground">
                    {remedyTimelineData.topRemedies.map((remName, idx) => (
                      <span
                        key={remName}
                        className="tabular-clinical inline-flex items-center gap-1.5"
                      >
                        <span
                          className="h-2.5 w-2.5 rounded-[3px] shrink-0"
                          style={{
                            backgroundColor:
                              REMEDY_TIMELINE_COLORS[idx % REMEDY_TIMELINE_COLORS.length],
                          }}
                          aria-hidden="true"
                        />
                        <strong className="font-semibold text-foreground">{remName}</strong>
                      </span>
                    ))}
                  </div>
                  <p className="tabular-clinical text-[11px] text-muted-foreground">
                    <strong className="font-semibold text-primary">Timeline Insight:</strong>{" "}
                    {remedyTimelineData.shiftInsight}
                  </p>
                </div>
              </div>
            )}
          </div>

          {orderedVisits.length === 0 ? (
            <div className="py-10 text-center text-xs text-muted-foreground">
              <Calendar className="mx-auto mb-2 h-5 w-5 text-primary/70" />
              No consultation visits recorded for {selectedPatient.fullName} yet.
            </div>
          ) : (
            <div className="space-y-4">
              {orderedVisits.map(({ appt, visitNumber, isFirst, isLatest }) => {
                const isFocused = focusedAppointmentId === appt.id;

                return (
                  <article
                    key={appt.id}
                    className={cn(
                      "rounded-[10px] border p-4 sm:p-5 space-y-4 transition-colors",
                      isFocused ? "border-primary/60 bg-accent/20" : "border-border bg-surface/35",
                    )}
                  >
                    {/* Visit Header */}
                    <div className="flex flex-col gap-3 border-b border-border/70 pb-3 sm:flex-row sm:items-center sm:justify-between">
                      <div className="space-y-1">
                        <div className="tabular-clinical flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted-foreground">
                          <span className="font-display font-bold text-foreground">
                            Visit #{visitNumber}
                            {isFirst && isLatest
                              ? " (First & Current)"
                              : isFirst
                                ? " (First Visit)"
                                : isLatest
                                  ? " (Current / Latest Visit)"
                                  : ""}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono font-bold text-primary">{appt.token}</span>
                          <span aria-hidden="true">·</span>
                          <span className="inline-flex items-center gap-1">
                            <Clock className="h-3 w-3 text-primary" aria-hidden="true" />
                            <span>
                              {appt.date} ({formatSlotRange(appt.slotTime)})
                            </span>
                          </span>
                          <span aria-hidden="true">·</span>
                          <span
                            className={cn(
                              "font-semibold",
                              appt.status === "In Consultation"
                                ? "text-primary"
                                : appt.status === "Completed" ||
                                    appt.status === "Prescription Ready"
                                  ? "text-success"
                                  : appt.status === "No-Show" || appt.status === "Cancelled"
                                    ? "text-crimson"
                                    : "text-foreground",
                            )}
                          >
                            {appt.status}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span>{getChannelLabel(appt.callChannel)}</span>
                          <span aria-hidden="true">·</span>
                          <span>Attempts: {appt.callAttempts.length}/2</span>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 shrink-0">
                        {chronologicalVisits.length > 1 && (
                          <Button
                            type="button"
                            size="sm"
                            variant={
                              overlayPreviousNotesEnabled &&
                              overlayReferenceAppointmentId === appt.id
                                ? "default"
                                : "outline"
                            }
                            onClick={() => {
                              setOverlayReferenceAppointmentId(appt.id);
                              setOverlayPreviousNotesEnabled(true);
                              handleJumpToWorkspaceForVisit();
                              toast.success(`Overlaid Visit #${visitNumber} (${appt.token})`, {
                                description:
                                  "Displayed alongside the active consultation in the Dossier below.",
                              });
                            }}
                            className="h-8 px-2.5 text-xs whitespace-nowrap"
                          >
                            <Layers className="h-3.5 w-3.5 text-primary" />
                            <span>
                              {overlayPreviousNotesEnabled &&
                              overlayReferenceAppointmentId === appt.id
                                ? "Overlaid in Dossier"
                                : "Overlay in Dossier"}
                            </span>
                          </Button>
                        )}

                        <Button
                          type="button"
                          size="sm"
                          variant={isFocused ? "default" : "outline"}
                          onClick={() => handleJumpToWorkspaceForVisit(appt.id)}
                          className={cn(
                            "h-8 px-3 text-xs whitespace-nowrap shrink-0",
                            isFocused && "btn-mayfly",
                          )}
                        >
                          <Stethoscope className="h-3.5 w-3.5" />
                          <span>
                            {isFocused ? "Active in Rx Desk ↓" : "Work on Visit / Issue Rx"}
                          </span>
                        </Button>
                      </div>
                    </div>

                    {/* Clinical Intake Details for this Visit */}
                    <div className="grid gap-3 text-xs md:grid-cols-2">
                      <div className="space-y-1.5">
                        <p className="leading-relaxed text-muted-foreground">
                          <strong className="font-semibold text-foreground">
                            Chief Complaint:
                          </strong>{" "}
                          {appt.reason}
                        </p>
                        {appt.symptoms && (
                          <p className="leading-relaxed text-muted-foreground">
                            <strong className="font-semibold text-foreground">Symptoms:</strong>{" "}
                            {appt.symptoms}
                          </p>
                        )}
                        {appt.duration && (
                          <p className="text-muted-foreground">
                            <strong className="font-semibold text-foreground">Duration:</strong>{" "}
                            {appt.duration}
                          </p>
                        )}
                      </div>

                      <div className="space-y-1.5">
                        <p className="text-muted-foreground">
                          <strong className="font-semibold text-foreground">
                            Current Medications:
                          </strong>{" "}
                          {appt.currentMedications || "None reported"}
                        </p>
                        <p className="text-muted-foreground">
                          <strong className="font-semibold text-foreground">
                            Visit Allergies:
                          </strong>{" "}
                          {appt.allergies || "None known"}
                        </p>
                        {appt.patientNote && (
                          <p className="leading-relaxed text-muted-foreground">
                            <strong className="font-semibold text-primary">Patient Note:</strong>{" "}
                            {appt.patientNote}
                          </p>
                        )}
                      </div>
                    </div>

                    {/* Doctor Private Rubrics & Patient-Visible Summary for this Visit */}
                    {(appt.privateClinicalNotes || appt.patientVisibleSummary) && (
                      <div className="grid gap-3 border-t border-border/60 pt-3 text-xs md:grid-cols-2">
                        {appt.privateClinicalNotes && (
                          <div className="rounded-[8px] border border-border bg-background/70 p-3 space-y-1">
                            <p className="inline-flex items-center gap-1.5 font-semibold text-crimson">
                              <Lock className="h-3.5 w-3.5" aria-hidden="true" />
                              <span>Private Clinical Notes (Doctor-Only)</span>
                            </p>
                            <p className="leading-relaxed text-foreground/90 whitespace-pre-wrap">
                              {appt.privateClinicalNotes}
                            </p>
                          </div>
                        )}
                        {appt.patientVisibleSummary && (
                          <div className="rounded-[8px] border border-border bg-background/70 p-3 space-y-1">
                            <p className="inline-flex items-center gap-1.5 font-semibold text-primary">
                              <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                              <span>Patient-Visible Visit Summary</span>
                            </p>
                            <p className="leading-relaxed text-foreground/90 whitespace-pre-wrap">
                              {appt.patientVisibleSummary}
                            </p>
                          </div>
                        )}
                      </div>
                    )}

                    {/* Prescriptions Issued on this Visit */}
                    {appt.prescriptions.length > 0 && (
                      <div className="space-y-2 border-t border-border/60 pt-3">
                        <p className="inline-flex items-center gap-1.5 text-xs font-semibold text-foreground">
                          <Pill className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
                          <span>Prescriptions Issued ({appt.prescriptions.length})</span>
                        </p>
                        <div className="divide-y divide-border rounded-[8px] border border-border bg-background/80">
                          {appt.prescriptions.map((rx) => (
                            <div key={rx.id} className="space-y-2 p-3 text-xs">
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <span className="tabular-clinical font-semibold text-foreground">
                                  Prescription v{rx.version} · Issued{" "}
                                  {new Date(rx.issuedAt).toLocaleDateString("en-IN")}
                                  {rx.isCurrent ? " · Current" : " · Archived"}
                                </span>
                                <div className="flex flex-wrap items-center gap-2">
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
                                    className="h-7 px-2.5 text-xs whitespace-nowrap"
                                  >
                                    <Download className="h-3.5 w-3.5 text-primary" />
                                    <span>Download Rx PDF</span>
                                  </Button>
                                  <Button
                                    type="button"
                                    size="sm"
                                    variant="outline"
                                    onClick={() => quickPrintPrescription(appt, rx)}
                                    className="h-7 px-2.5 text-xs whitespace-nowrap"
                                  >
                                    <Printer className="h-3.5 w-3.5 text-primary" />
                                    <span>Quick Print</span>
                                  </Button>
                                </div>
                              </div>
                              <ul className="space-y-1 text-muted-foreground">
                                {rx.remedies.map((rem) => (
                                  <li key={rem.id}>
                                    <span className="font-semibold text-foreground">
                                      {rem.remedyName} {rem.potency}
                                    </span>{" "}
                                    ({rem.form}) — {rem.frequency} · {rem.duration}
                                    {rem.instructions ? ` · ${rem.instructions}` : ""}
                                  </li>
                                ))}
                              </ul>
                              {rx.patientSummaryNote && (
                                <p className="text-[11px] text-muted-foreground">
                                  <strong className="text-foreground">Advice:</strong>{" "}
                                  {rx.patientSummaryNote}
                                </p>
                              )}
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* Attached Lab Reports on this Visit */}
                    {(() => {
                      const visitDocs = store.documents.filter((d) =>
                        appt.attachedDocumentIds.includes(d.id),
                      );
                      if (visitDocs.length === 0) return null;
                      return (
                        <div className="flex flex-wrap items-center gap-2 border-t border-border/60 pt-3 text-xs text-muted-foreground">
                          <FileText className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
                          <span className="font-semibold text-foreground">Attached Reports:</span>
                          {visitDocs.map((doc) => (
                            <span
                              key={doc.id}
                              className="rounded-[6px] border border-border bg-background px-2 py-0.5 text-[11px]"
                            >
                              {doc.fileName} ({doc.category})
                            </span>
                          ))}
                        </div>
                      );
                    })()}
                  </article>
                );
              })}
            </div>
          )}
        </section>

        {/* 3. Active Clinical Consultation, Triage, Notes & Digital Prescription Workspace */}
        <div ref={dossierSectionRef} className="scroll-mt-20">
          <DoctorPatientDossier
            doctor={doctor}
            selectedPatient={selectedPatient}
            focusedAppointmentId={focusedAppointmentId}
            revealTrigger={dossierRevealTrigger}
            overlayPreviousNotesEnabled={overlayPreviousNotesEnabled}
            overlayReferenceAppointmentId={overlayReferenceAppointmentId}
            onToggleOverlayPreviousNotes={(enabled) =>
              setOverlayPreviousNotesEnabled((prev) => (enabled !== undefined ? enabled : !prev))
            }
            onSelectOverlayReferenceAppointment={(apptId) =>
              setOverlayReferenceAppointmentId(apptId)
            }
            locale={locale}
          />
        </div>
      </main>

      {/* Subtle Fixed 'Scroll to Dossier' Button — Appears ONLY while viewing Clinical History and Dossier is off-screen */}
      <div
        aria-hidden={!(isViewingClinicalHistory && !isDossierInViewport)}
        className={cn(
          "fixed bottom-5 right-5 z-40 transform-gpu transition-[opacity,transform] duration-300 ease-[cubic-bezier(0.16,1,0.3,1)]",
          isViewingClinicalHistory && !isDossierInViewport
            ? "pointer-events-auto opacity-100 translate-y-0"
            : "pointer-events-none opacity-0 translate-y-3",
        )}
      >
        <Button
          type="button"
          size="sm"
          onClick={() => handleJumpToWorkspaceForVisit()}
          className="h-9 rounded-[10px] border border-primary/40 bg-card/95 px-3.5 text-xs font-semibold text-foreground shadow-md backdrop-blur-md hover:border-primary hover:bg-accent/80 whitespace-nowrap"
        >
          <Stethoscope className="h-3.5 w-3.5 text-primary" />
          <span>{isTa ? "மருந்து சீட்டு பகுதிக்குச் செல்" : "Scroll to Dossier"}</span>
          <ArrowDown className="h-3.5 w-3.5 text-primary" />
        </Button>
      </div>
    </div>
  );
}
