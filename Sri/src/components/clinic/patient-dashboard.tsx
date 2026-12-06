import { useEffect, useMemo, useState } from "react";
import {
  Activity,
  ArrowLeft,
  Bell,
  Calendar,
  CalendarPlus,
  CheckCircle2,
  Clock,
  Download,
  ExternalLink,
  HeartPulse,
  Lock,
  LogOut,
  MessageCircle,
  Phone,
  Plus,
  QrCode,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  User,
  Video,
  X,
} from "lucide-react";
import { toast } from "sonner";
import type { Locale } from "@/lib/i18n";
import {
  calculateAgeFromDob,
  canPatientModifyAppointment,
  clinicActions,
  EVENING_SLOTS,
  formatSlotRange,
  getIstTodayString,
  useClinicStore,
  type AppointmentEntity,
  type PrescriptionVersion,
  type UserAccount,
} from "@/lib/clinic-store";
import { Button } from "@/components/ui/button";
import {
  buildClinicWhatsAppUrl,
  CLINIC_WHATSAPP_DISPLAY,
  EmptyStateCard,
  PageScanViewer,
  QueueStatusLabel,
  ThemeSwitcher,
  TrendlineCard,
} from "@/components/clinic/clinical-primitives";
import { downloadPatientHistoryPdf, downloadPrescriptionPdf } from "@/lib/prescription-pdf";
import { useDailyVitals } from "@/lib/daily-vitals";
import { buildGoogleCalendarUrl, downloadAllUpcomingIcs } from "@/lib/calendar-sync";
import {
  cancelConsultationPushReminder,
  scheduleConsultationPushReminder,
} from "@/services/consultation-push-service";
import type { MappedWellnessPoint } from "@/lib/fitness-sync";
import { ConsultationHistory } from "@/components/clinic/consultation-history";
import { HealthTrends } from "@/components/clinic/health-trends";
import { DailyVitalsTracker } from "@/components/clinic/daily-vitals-tracker";
import { FitnessSyncCard } from "@/components/clinic/fitness-sync-card";
import { VideoCountdownTimer } from "@/components/clinic/video-countdown-timer";
import { CalendarSyncMenu } from "@/components/clinic/calendar-sync-menu";
import { AccessibilityMenu } from "@/components/clinic/accessibility-menu";
import { PatientRecordSearchBar } from "@/components/clinic/patient-record-search-bar";
import { ProfileSwitcher } from "@/components/clinic/profile-switcher";
import { PushReminderCard } from "@/components/clinic/push-reminder-card";
import { MedicationSchedule } from "@/components/clinic/medication-schedule";
import {
  SymptomHeatmapCalendar,
  type DailySeverityRecord,
} from "@/components/clinic/symptom-heatmap-calendar";
import { DocumentVault } from "@/components/clinic/document-vault";
import { QuickActionsRow } from "@/components/clinic/quick-actions-row";
import { BookConsultationCard } from "@/components/clinic/book-consultation-card";
import { DigitalPrescriptionsModule } from "@/components/clinic/digital-prescriptions-module";
import { PatientHealthSummary } from "@/components/clinic/patient-health-summary";
import { PatientDemographics } from "@/components/clinic/patient-demographics";
import { PatientBilling } from "@/components/clinic/patient-billing";
import { PastAppointmentsTimeline } from "@/components/clinic/past-appointments-timeline";
import { PatientFeedbackPortal } from "@/components/clinic/patient-feedback-portal";
import { PatientQrCheckInScanner } from "@/components/clinic/patient-qr-checkin-scanner";
import { PatientCareSettingsSection } from "@/components/clinic/patient-care-settings-section";
import {
  loadStoredPatientAllergies,
  parseAllergyStrings,
  saveStoredPatientAllergies,
} from "@/lib/patient-allergies";
import { usePatientPhoto } from "@/lib/patient-photos";
import {
  loadLatestTriageVitals,
  TriageAssessmentModal,
  type TriageVitalsRecord,
} from "@/components/clinic/triage-assessment-modal";
import { usePatientProfile, type PatientProfileSelection } from "@/lib/profile-context";
import { LanguageSwitcher } from "@/components/clinic/landing/header";
import { useLiveQueueMetrics } from "@/components/clinic/landing/live-queue-indicator";
import { cn } from "@/lib/utils";

interface PatientDashboardProps {
  activeUser: UserAccount;
  locale: Locale;
  onChangeLocale: (locale: Locale) => void;
  onOpenBooking: () => void;
  onReturnToWebsite: () => void;
  onSignOut: () => void;
}

interface WellnessEntry {
  id: string;
  date: string;
  energy: number;
  sleep: number;
  calm: number;
  relief: number;
  note: string;
}

const DEFAULT_WELLNESS_LOG: WellnessEntry[] = [
  {
    id: "wl-seed-0",
    date: getIstTodayString(-35),
    energy: 4,
    sleep: 4,
    calm: 5,
    relief: 3,
    note: "Initial constitutional intake: recurring sinus congestion & afternoon fatigue.",
  },
  {
    id: "wl-seed-0b",
    date: getIstTodayString(-28),
    energy: 5,
    sleep: 5,
    calm: 5,
    relief: 4,
    note: "First week after Natrum Muriaticum 200C; morning heaviness mildly reduced.",
  },
  {
    id: "wl-seed-0c",
    date: getIstTodayString(-21),
    energy: 6,
    sleep: 6,
    calm: 6,
    relief: 5,
    note: "Improved sleep onset and noticeably shorter headache episodes.",
  },
  {
    id: "wl-seed-1",
    date: getIstTodayString(-14),
    energy: 6,
    sleep: 6,
    calm: 7,
    relief: 6,
    note: "Steady daytime focus; fewer triggers during evening weather shifts.",
  },
  {
    id: "wl-seed-2",
    date: getIstTodayString(-7),
    energy: 7,
    sleep: 7,
    calm: 7,
    relief: 7,
    note: "Steadier morning energy and fewer afternoon tension headaches.",
  },
  {
    id: "wl-seed-3",
    date: getIstTodayString(-2),
    energy: 8,
    sleep: 8,
    calm: 8,
    relief: 8,
    note: "Restful sleep cycle maintained; mild afternoon fatigue resolved.",
  },
];

function getDefaultWellnessForProfile(profileName?: string): WellnessEntry[] {
  if (!profileName) return DEFAULT_WELLNESS_LOG;
  return [
    {
      id: `wl-fam-seed-0-${profileName}`,
      date: getIstTodayString(-24),
      energy: 5,
      sleep: 5,
      calm: 6,
      relief: 4,
      note: `Initial constitutional intake recorded for ${profileName}.`,
    },
    {
      id: `wl-fam-seed-1-${profileName}`,
      date: getIstTodayString(-16),
      energy: 6,
      sleep: 6,
      calm: 7,
      relief: 6,
      note: `Follow-up check-in showing reduced evening discomfort for ${profileName}.`,
    },
    {
      id: `wl-fam-seed-2-${profileName}`,
      date: getIstTodayString(-9),
      energy: 7,
      sleep: 7,
      calm: 7,
      relief: 7,
      note: `Steady early improvement reported for ${profileName} following evening remedies.`,
    },
    {
      id: `wl-fam-seed-3-${profileName}`,
      date: getIstTodayString(-3),
      energy: 8,
      sleep: 8,
      calm: 8,
      relief: 8,
      note: `Sustained calm sleep and minimal symptom flare-ups for ${profileName}.`,
    },
  ];
}

function loadWellnessLog(storageKey: string, fallback: WellnessEntry[]): WellnessEntry[] {
  if (typeof window === "undefined") return fallback;
  try {
    const raw = window.localStorage.getItem(`shc_health_log_${storageKey}`);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as WellnessEntry[];
    return Array.isArray(parsed) && parsed.length > 0 ? parsed : fallback;
  } catch {
    return fallback;
  }
}

function saveWellnessLog(storageKey: string, entries: WellnessEntry[]) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(`shc_health_log_${storageKey}`, JSON.stringify(entries));
  } catch {
    // Ignore storage quota errors
  }
}

function handlePrescriptionPdfDownload(appt: AppointmentEntity, rx: PrescriptionVersion) {
  const filename = downloadPrescriptionPdf(appt, rx);
  toast.success("Clinic Letterhead Prescription PDF Downloaded", {
    description: `${filename} saved with official Sri Homoeo Care letterhead & signature.`,
  });
}

export function PatientDashboard({
  activeUser,
  locale,
  onChangeLocale,
  onOpenBooking,
  onReturnToWebsite,
  onSignOut,
}: PatientDashboardProps) {
  const store = useClinicStore();
  const liveQueue = useLiveQueueMetrics();
  const todayIst = getIstTodayString(0);

  // Family Care Profile Switcher state powered by shared ProfileProvider + usePatientProfile hook
  const {
    selection: selectedProfile,
    activeMember: selectedFamilyMember,
    displayName: activeProfileDisplayName,
    activeProfileFilterId,
    storageKey: wellnessStorageKey,
    selectProfile,
  } = usePatientProfile();

  const handleSelectProfile = (next: PatientProfileSelection) => {
    selectProfile(next);
    setSelectedRxPair(null);
    setRescheduleTarget(null);
  };

  const defaultProfileWellness = useMemo(
    () =>
      selectedFamilyMember
        ? getDefaultWellnessForProfile(selectedFamilyMember.fullName)
        : DEFAULT_WELLNESS_LOG,
    [selectedFamilyMember],
  );

  // Strict patient isolation: ONLY records belonging to activeUser.id; NEVER reads privateClinicalNotes
  const allUserAppointments = useMemo(
    () =>
      store.appointments
        .filter((a) => a.patientUserId === activeUser.id)
        .sort((a, b) => `${b.date}T${b.slotTime}`.localeCompare(`${a.date}T${a.slotTime}`)),
    [store.appointments, activeUser.id],
  );

  const patientAppointments = useMemo(
    () =>
      activeProfileFilterId
        ? allUserAppointments.filter((a) => a.profileId === activeProfileFilterId)
        : allUserAppointments,
    [allUserAppointments, activeProfileFilterId],
  );

  const allUpcomingUserSlots = useMemo(
    () =>
      allUserAppointments
        .filter(
          (a) =>
            a.status === "Booked" ||
            a.status === "Waiting" ||
            a.status === "In Consultation" ||
            a.status === "Rescheduled",
        )
        .sort((a, b) => `${a.date}T${a.slotTime}`.localeCompare(`${b.date}T${b.slotTime}`)),
    [allUserAppointments],
  );

  const upcomingSlots = useMemo(
    () =>
      patientAppointments
        .filter(
          (a) =>
            a.status === "Booked" ||
            a.status === "Waiting" ||
            a.status === "In Consultation" ||
            a.status === "Rescheduled",
        )
        .sort((a, b) => `${a.date}T${a.slotTime}`.localeCompare(`${b.date}T${b.slotTime}`)),
    [patientAppointments],
  );

  const patientPrescriptions = useMemo(() => {
    const items: { appt: AppointmentEntity; rx: PrescriptionVersion }[] = [];
    for (const appt of patientAppointments) {
      for (const rx of appt.prescriptions) {
        items.push({ appt, rx });
      }
    }
    return items.sort((a, b) => b.rx.issuedAt.localeCompare(a.rx.issuedAt));
  }, [patientAppointments]);

  const patientDeliveries = useMemo(() => {
    const apptIds = new Set(patientAppointments.map((a) => a.id));
    return store.deliveries.filter(
      (d) =>
        d.patientUserId === activeUser.id &&
        (!activeProfileFilterId || apptIds.has(d.appointmentId)),
    );
  }, [store.deliveries, activeUser.id, activeProfileFilterId, patientAppointments]);

  const patientDocuments = useMemo(
    () =>
      store.documents
        .filter(
          (d) =>
            d.patientUserId === activeUser.id &&
            (!activeProfileFilterId || d.profileId === activeProfileFilterId),
        )
        .sort((a, b) => b.uploadedAt.localeCompare(a.uploadedAt)),
    [store.documents, activeUser.id, activeProfileFilterId],
  );

  const userNotifications = useMemo(
    () =>
      store.notifications
        .filter((n) => n.userId === activeUser.id)
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
    [store.notifications, activeUser.id],
  );

  // Active prescription viewer state
  const [selectedRxPair, setSelectedRxPair] = useState<{
    appt: AppointmentEntity;
    rx: PrescriptionVersion;
  } | null>(null);

  // Inline reschedule state
  const [rescheduleTarget, setRescheduleTarget] = useState<AppointmentEntity | null>(null);
  const [rescheduleDate, setRescheduleDate] = useState(getIstTodayString(1));
  const [rescheduleSlot, setRescheduleSlot] = useState("18:30");

  const [triageModalOpen, setTriageModalOpen] = useState(false);
  const [latestTriageVitals, setLatestTriageVitals] = useState<TriageVitalsRecord | null>(null);

  useEffect(() => {
    setLatestTriageVitals(loadLatestTriageVitals(activeProfileFilterId ?? activeUser.id));
  }, [activeProfileFilterId, activeUser.id]);

  // Critical patient allergies (derived from profile + consultation records, with localStorage edit support)
  const allergyScopeKey = `${activeUser.id}::${activeProfileFilterId ?? "all"}`;
  const baselineAllergies = useMemo(() => {
    const sources: (string | undefined)[] = [];
    if (selectedFamilyMember?.knownAllergies) {
      sources.push(selectedFamilyMember.knownAllergies);
    } else if (selectedProfile === "all") {
      for (const member of activeUser.minorProfiles) {
        if (member.knownAllergies) sources.push(member.knownAllergies);
      }
    }
    for (const appt of patientAppointments) {
      if (appt.allergies) sources.push(appt.allergies);
    }
    return parseAllergyStrings(sources);
  }, [selectedFamilyMember, selectedProfile, activeUser.minorProfiles, patientAppointments]);

  const [storedAllergiesOverride, setStoredAllergiesOverride] = useState<string[] | null>(null);
  useEffect(() => {
    setStoredAllergiesOverride(loadStoredPatientAllergies(allergyScopeKey));
  }, [allergyScopeKey]);

  const activeAllergies = storedAllergiesOverride ?? baselineAllergies;
  const activeProfilePhoto = usePatientPhoto(activeProfileFilterId ?? activeUser.id);
  const dailyVitalsEntries = useDailyVitals(wellnessStorageKey);

  const formattedTriageForPdf = latestTriageVitals
    ? {
        bp: `${latestTriageVitals.bpSystolic}/${latestTriageVitals.bpDiastolic} mmHg`,
        temperature: `${latestTriageVitals.temperature} deg ${latestTriageVitals.tempUnit}`,
        pulse: `${latestTriageVitals.pulseBpm} bpm`,
        recordedAt: latestTriageVitals.recordedAt,
      }
    : undefined;

  const handleDownloadCompleteHealthPdf = () => {
    const filename = downloadPatientHistoryPdf({
      patientName: activeProfileDisplayName,
      patientId: activeProfileFilterId ?? activeUser.id,
      patientContact: activeUser.mobile,
      allergies: activeAllergies,
      appointments: patientAppointments,
      prescriptions: patientPrescriptions,
      trackedVitals: dailyVitalsEntries,
      latestTriageVitals: formattedTriageForPdf,
      compositeWellnessScore: compositeScore,
      latestWellnessDate: latestWellness.date,
    });
    toast.success("Complete Health History PDF Downloaded", {
      description: `${filename} saved with ${patientAppointments.length} appointment logs, ${patientPrescriptions.length} prescriptions, and ${dailyVitalsEntries.length} tracked vitals.`,
    });
  };

  const handleUpdateAllergies = (next: string[]) => {
    setStoredAllergiesOverride(next);
    saveStoredPatientAllergies(allergyScopeKey, next);
  };

  // Personal Health Tracking Progress state (per-profile isolated localStorage, hydrated after mount)
  const [wellnessLog, setWellnessLog] = useState<WellnessEntry[]>(DEFAULT_WELLNESS_LOG);
  useEffect(() => {
    setWellnessLog(loadWellnessLog(wellnessStorageKey, defaultProfileWellness));
  }, [wellnessStorageKey, defaultProfileWellness]);
  const [checkInOpen, setCheckInOpen] = useState(false);
  const [draftEnergy, setDraftEnergy] = useState(8);
  const [draftSleep, setDraftSleep] = useState(8);
  const [draftCalm, setDraftCalm] = useState(7);
  const [draftRelief, setDraftRelief] = useState(8);
  const [draftNote, setDraftNote] = useState("");

  const latestWellness =
    wellnessLog[wellnessLog.length - 1] ??
    defaultProfileWellness[defaultProfileWellness.length - 1] ??
    DEFAULT_WELLNESS_LOG[2]!;
  const compositeScore = Math.round(
    ((latestWellness.energy + latestWellness.sleep + latestWellness.calm + latestWellness.relief) /
      40) *
      100,
  );
  const trendPoints = wellnessLog.map((e) =>
    Math.round(((e.energy + e.sleep + e.calm + e.relief) / 40) * 100),
  );

  const handleSaveCheckIn = (e: React.FormEvent) => {
    e.preventDefault();
    const nextEntry: WellnessEntry = {
      id: `wl-${Date.now()}`,
      date: todayIst,
      energy: draftEnergy,
      sleep: draftSleep,
      calm: draftCalm,
      relief: draftRelief,
      note:
        draftNote.trim() || `Constitutional self-check recorded for ${activeProfileDisplayName}.`,
    };
    const nextLog = [...wellnessLog.slice(-11), nextEntry];
    setWellnessLog(nextLog);
    saveWellnessLog(wellnessStorageKey, nextLog);
    setDraftNote("");
    setCheckInOpen(false);
    toast.success(`Health check-in recorded for ${activeProfileDisplayName}.`);
  };

  const handleMergeSyncedFitness = (syncedEntries: MappedWellnessPoint[]) => {
    setWellnessLog((prev) => {
      const byDate = new Map<string, WellnessEntry>();
      for (const item of prev) {
        byDate.set(item.date, item);
      }
      for (const synced of syncedEntries) {
        byDate.set(synced.date, synced);
      }
      const merged = Array.from(byDate.values())
        .sort((a, b) => a.date.localeCompare(b.date))
        .slice(-14);
      saveWellnessLog(wellnessStorageKey, merged);
      return merged;
    });
  };

  const handleSaveDailySeverity = (record: DailySeverityRecord) => {
    const mappedRelief = Math.max(0, Math.min(10, 10 - record.severity));
    setWellnessLog((prev) => {
      const byDate = new Map<string, WellnessEntry>();
      for (const item of prev) {
        byDate.set(item.date, item);
      }
      const existing = byDate.get(record.date);
      byDate.set(record.date, {
        id: existing?.id ?? `wl-sev-${record.date}`,
        date: record.date,
        energy: existing?.energy ?? Math.max(2, Math.min(10, mappedRelief)),
        sleep: existing?.sleep ?? Math.max(2, Math.min(10, mappedRelief)),
        calm: existing?.calm ?? Math.max(2, Math.min(10, mappedRelief)),
        relief: mappedRelief,
        note: `${record.triggerTag}: ${record.note}`,
      });
      const merged = Array.from(byDate.values())
        .sort((a, b) => a.date.localeCompare(b.date))
        .slice(-30);
      saveWellnessLog(wellnessStorageKey, merged);
      return merged;
    });
  };

  const handleRescheduleConfirm = () => {
    if (!rescheduleTarget) return;
    const res = clinicActions.rescheduleAppointment(
      rescheduleTarget.id,
      rescheduleDate,
      rescheduleSlot,
      "Unavailable at time",
      "patient",
    );
    if (!res.ok) {
      toast.error(res.error ?? "Unable to reschedule slot.");
      return;
    }
    const updatedAppt = clinicActions
      .getState()
      .appointments.find((a) => a.id === rescheduleTarget.id);
    if (updatedAppt) {
      void scheduleConsultationPushReminder(updatedAppt);
    }
    toast.success(
      `Slot updated to ${rescheduleDate} (${formatSlotRange(rescheduleSlot)}) · 30-min push reminder rescheduled.`,
    );
    setRescheduleTarget(null);
  };

  const handleCancelSlot = (appt: AppointmentEntity) => {
    clinicActions.cancelAppointment(appt.id, "Changed plans", "Cancelled from Patient Dashboard");
    void cancelConsultationPushReminder(appt.id, activeUser.id);
    toast.info(`Appointment ${appt.token} cancelled, slot released, and 30-min reminder cleared.`);
  };

  const wellnessDomains = [
    { label: "Energy & Vitality", score: latestWellness.energy, tone: "bg-primary" },
    { label: "Sleep Quality", score: latestWellness.sleep, tone: "bg-info" },
    { label: "Emotional Calm", score: latestWellness.calm, tone: "bg-success" },
    { label: "Symptom Relief", score: latestWellness.relief, tone: "bg-primary" },
  ];

  return (
    <div className="min-h-screen bg-background text-foreground">
      {/* ==================== SECURE DASHBOARD HEADER ==================== */}
      <header className="sticky top-0 z-30 border-b border-border bg-card/95 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-3 px-4 sm:px-6 lg:px-8">
          <div className="flex min-w-0 items-center gap-3">
            <Button size="sm" variant="outline" onClick={onReturnToWebsite}>
              <ArrowLeft className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Website</span>
            </Button>
            <div className="flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-[8px] border border-border bg-white p-0.5">
              <img
                src="/sri-homeo-care-logo.png"
                alt="Sri Homoeo Care"
                className="h-full w-full object-contain"
              />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <p className="truncate font-display text-sm font-bold text-foreground">
                  {activeProfileDisplayName}
                </p>
                {activeUser.minorProfiles.length > 0 && (
                  <select
                    aria-label="Quick switch care profile"
                    value={selectedProfile}
                    onChange={(e) => handleSelectProfile(e.target.value)}
                    className="hidden h-7 rounded-[7px] border border-primary/35 bg-surface px-2 text-[11px] font-semibold text-foreground focus:border-primary focus:outline-none sm:inline-block"
                  >
                    <option value="self">{activeUser.fullName} (Self)</option>
                    {activeUser.minorProfiles.map((member) => (
                      <option key={member.id} value={member.id}>
                        {member.fullName} ({member.relationship})
                      </option>
                    ))}
                    <option value="all">All Household</option>
                  </select>
                )}
              </div>
              <p className="flex items-center gap-1.5 font-mono text-[11px] text-primary">
                <Lock className="h-3 w-3 shrink-0" />
                <span className="truncate">Secure Patient Portal · Reg. No: 9496</span>
              </p>
            </div>
          </div>

          {/* Global Patient Record Search Bar */}
          <div className="hidden flex-1 justify-center px-2 md:flex">
            <PatientRecordSearchBar
              activeUser={activeUser}
              locale={locale}
              onSelectRecord={(rec) => {
                handleSelectProfile(rec.profileSelectionKey);
                toast.success(
                  locale === "ta"
                    ? `${rec.fullName} (${rec.displayId}) பதிவு திறக்கப்பட்டது`
                    : `Switched to ${rec.fullName} (${rec.displayId})`,
                );
              }}
            />
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <a
              href="#push-reminders"
              aria-label="Jump to 30-minute consultation reminders and alerts"
              className="btn-eagle-outline relative inline-flex h-9 w-9 items-center justify-center rounded-[10px] border border-border bg-card text-foreground"
            >
              <Bell className="h-4 w-4 text-primary" />
              {userNotifications.some((n) => !n.read) && (
                <span className="tabular-clinical absolute -top-1 -right-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-crimson px-1 font-mono text-[10px] font-bold text-white">
                  {userNotifications.filter((n) => !n.read).length}
                </span>
              )}
            </a>
            <a
              href={buildClinicWhatsAppUrl(
                `Hello Dr. Sriindhuja C, this is ${activeUser.fullName} messaging from my Sri Homoeo Care patient portal.`,
              )}
              target="_blank"
              rel="noopener noreferrer"
              className="btn-eagle-outline hidden h-9 items-center gap-1.5 rounded-[10px] border border-border bg-card px-3 text-xs font-medium text-foreground 2xl:inline-flex"
            >
              <MessageCircle className="h-3.5 w-3.5 text-success" />
              <span className="tabular-clinical">{CLINIC_WHATSAPP_DISPLAY}</span>
            </a>
            <LanguageSwitcher locale={locale} onChangeLocale={onChangeLocale} compact />
            <AccessibilityMenu locale={locale} compact />
            <ThemeSwitcher compact />
            <Button size="sm" onClick={onOpenBooking} className="whitespace-nowrap shrink-0">
              <Calendar className="h-3.5 w-3.5" />
              <span>Book Slot</span>
            </Button>
            <Button
              size="sm"
              variant="outline"
              onClick={onSignOut}
              className="whitespace-nowrap shrink-0"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Sign Out</span>
            </Button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl space-y-8 px-4 pt-8 pb-24 sm:px-6 lg:px-8">
        {/* Mobile Patient Search Bar (inline in header on md+) */}
        <div className="md:hidden">
          <PatientRecordSearchBar
            activeUser={activeUser}
            locale={locale}
            className="max-w-none"
            onSelectRecord={(rec) => {
              handleSelectProfile(rec.profileSelectionKey);
              toast.success(
                locale === "ta"
                  ? `${rec.fullName} (${rec.displayId}) பதிவு திறக்கப்பட்டது`
                  : `Switched to ${rec.fullName} (${rec.displayId})`,
              );
            }}
          />
        </div>

        {/* ==================== 0. PATIENT & FAMILY PROFILE SWITCHER ==================== */}
        <ProfileSwitcher
          allUserAppointments={allUserAppointments}
          locale={locale}
          onProfileSwitched={() => {
            setSelectedRxPair(null);
            setRescheduleTarget(null);
          }}
        />

        {/* ==================== 0B. WORKSPACE SECTION QUICK-JUMP BAR ==================== */}
        <nav
          aria-label="Patient dashboard sections"
          className="flex items-center gap-1.5 overflow-x-auto pb-1 text-xs"
        >
          {[
            { href: "#patient-health-summary", en: "Summary", ta: "சுருக்கம்" },
            { href: "#qr-arrival-checkin", en: "QR Check-In", ta: "QR வருகை பதிவு" },
            { href: "#book-consultation-card", en: "Book Slot", ta: "முன்பதிவு" },
            { href: "#digital-prescriptions-module", en: "Prescriptions", ta: "மருந்துச் சீட்டுகள்" },
            { href: "#medication-schedule", en: "Medication Schedule", ta: "மருந்து அட்டவணை" },
            { href: "#daily-vitals-tracker", en: "Vitals & Severity", ta: "உடல்நல அளவுகள்" },
            { href: "#health-trends", en: "Health Trends", ta: "நலப் போக்கு" },
            { href: "#patient-demographics", en: "Demographics", ta: "வயதுப் பிரிவு" },
            { href: "#document-vault", en: "Document Vault", ta: "ஆவணப் பெட்டகம்" },
            { href: "#past-appointments", en: "Past Visits", ta: "முந்தைய வருகைகள்" },
            { href: "#patient-feedback-portal", en: "Patient Feedback", ta: "கருத்துப் பதிவு" },
            { href: "#patient-billing", en: "Billing & Receipts", ta: "கட்டணம் & ரசீது" },
            { href: "#delivery-and-settings", en: "Delivery & Settings", ta: "கூரியர் & அமைப்புகள்" },
          ].map((item) => (
            <a
              key={item.href}
              href={item.href}
              className="inline-flex h-8 shrink-0 items-center rounded-[8px] border border-border bg-card px-3 font-medium text-muted-foreground transition-colors hover:border-primary/45 hover:text-foreground whitespace-nowrap"
            >
              {locale === "ta" ? item.ta : item.en}
            </a>
          ))}
        </nav>

        {/* ==================== 1. SECURITY BANNER & KPI SUMMARY ==================== */}
        <section aria-label="Patient Overview" className="space-y-4">
          <div className="clinical-hairline-card grid items-center gap-5 p-5 sm:p-6 lg:grid-cols-12">
            <div className="flex items-start gap-4 min-w-0 lg:col-span-8">
              {activeProfilePhoto && (
                <img
                  src={activeProfilePhoto.dataUrl}
                  alt={`${activeProfileDisplayName} profile photo`}
                  className="h-14 w-14 shrink-0 rounded-[12px] border border-primary/40 object-cover shadow-xs"
                />
              )}
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-primary">
                  <ShieldCheck className="h-4 w-4 text-success" />
                  <span>
                    {selectedFamilyMember
                      ? `Family Member View · ${selectedFamilyMember.relationship} (${calculateAgeFromDob(selectedFamilyMember.dob)}y)`
                      : selectedProfile === "all"
                        ? "Household Summary · All Linked Profiles"
                        : "Private Patient Session · Isolated Records"}
                  </span>
                  <span className="text-border">·</span>
                  <span className="tabular-clinical font-mono text-muted-foreground">
                    {activeUser.mobile}
                  </span>
                </div>
                <h1 className="mt-1.5 font-display text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
                  {locale === "ta"
                    ? `நல்வரவு, ${activeProfileDisplayName}`
                    : `Care Dashboard · ${activeProfileDisplayName}`}
                </h1>
                <p className="mt-1 text-xs leading-relaxed text-muted-foreground sm:text-sm">
                  {selectedFamilyMember
                    ? `Managing ${selectedFamilyMember.fullName}'s appointments, digital prescriptions & wellness trends${selectedFamilyMember.knownAllergies ? ` · Allergies: ${selectedFamilyMember.knownAllergies}` : ""}.`
                    : "Dr. Sriindhuja C · BHMS, MSc (Psychology) · Reg. No: 9496 · Online Evening Clinic 6:00–8:00 PM IST."}
                </p>
              </div>
            </div>

            <div className="flex flex-col items-stretch justify-center gap-2.5 sm:flex-row sm:items-center sm:justify-between lg:col-span-4 lg:flex-col lg:items-stretch">
              <div className="flex items-center justify-between gap-3 rounded-[10px] border border-primary/30 bg-surface px-3.5 py-2.5">
                <span className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
                  Live Queue Now
                </span>
                <span className="tabular-clinical text-xs font-bold text-primary sm:text-sm">
                  {liveQueue.currentToken} · {liveQueue.estimatedWaitLabel}
                </span>
              </div>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-1">
                <Button
                  onClick={onOpenBooking}
                  size="default"
                  className="btn-mayfly w-full justify-center"
                >
                  <CalendarPlus className="h-4 w-4 shrink-0" />
                  <span>
                    {selectedFamilyMember
                      ? `Book Consultation · ${selectedFamilyMember.fullName.split(" ")[0]}`
                      : locale === "ta"
                        ? "ஆலோசனை முன்பதிவு"
                        : "Book Consultation"}
                  </span>
                </Button>
                <a
                  href="#qr-arrival-checkin"
                  className="btn-eagle-outline inline-flex h-9 w-full items-center justify-center gap-1.5 rounded-[10px] border border-primary/40 bg-card px-3 text-xs font-semibold text-foreground hover:border-primary whitespace-nowrap"
                >
                  <QrCode className="h-3.5 w-3.5 text-primary shrink-0" />
                  <span>{locale === "ta" ? "வருகை QR ஸ்கேன்" : "Arrival QR Check-In"}</span>
                </a>
              </div>
            </div>
          </div>

          {/* Patient Health Summary Widget (Allergy Alert Badge, Last Consultation Date, Upcoming Follow-up, Prescriptions, Wellness + Complete Secure PDF Export) */}
          <PatientHealthSummary
            profileLabel={activeProfileDisplayName}
            patientId={activeProfileFilterId ?? activeUser.id}
            patientContact={activeUser.mobile}
            allergies={activeAllergies}
            onUpdateAllergies={handleUpdateAllergies}
            appointments={patientAppointments}
            upcomingSlots={upcomingSlots}
            prescriptions={patientPrescriptions}
            trackedVitals={dailyVitalsEntries}
            latestTriageVitals={formattedTriageForPdf}
            compositeWellnessScore={compositeScore}
            latestWellnessDate={latestWellness.date}
            locale={locale}
          />
        </section>

        {/* ==================== 1A. QUICK ACTIONS ROW ==================== */}
        <QuickActionsRow
          profileLabel={activeProfileDisplayName}
          locale={locale}
          latestPrescriptionPair={patientPrescriptions[0]}
          latestDocument={patientDocuments[0]}
          nextAppointmentToken={upcomingSlots[0]?.token}
          onLogUrgentSymptom={(summary) => {
            toast.info("Urgent Symptom Noted", {
              description: `${summary} — Book an immediate slot or reach Dr. Sriindhuja C via Clinic WhatsApp Desk.`,
            });
          }}
        />

        {/* ==================== 1A-2. INSTANT QR ARRIVAL CHECK-IN & DIGITAL QUEUE ==================== */}
        <PatientQrCheckInScanner
          activeUser={activeUser}
          selectedFamilyMember={selectedFamilyMember}
          activeProfileDisplayName={activeProfileDisplayName}
          activeProfileFilterId={activeProfileFilterId}
          locale={locale}
        />

        {/* ==================== 1B. LIVE VIDEO CONSULTATION COUNTDOWN ==================== */}
        <VideoCountdownTimer
          upcomingSlots={upcomingSlots}
          locale={locale}
          onOpenBooking={onOpenBooking}
        />

        {/* ==================== 1C. 30-MIN MOBILE PUSH REMINDERS & CLINIC ALERTS ==================== */}
        <PushReminderCard
          activeUser={activeUser}
          upcomingSlots={upcomingSlots}
          allUpcomingUserSlots={allUpcomingUserSlots}
          profileFilterId={activeProfileFilterId}
          notifications={userNotifications}
          locale={locale}
        />

        {/* ==================== 1D. INLINE BOOK CONSULTATION (DATE PICKER & IST SLOTS) ==================== */}
        <BookConsultationCard
          activeUser={activeUser}
          activeMember={selectedFamilyMember}
          profileLabel={activeProfileDisplayName}
          locale={locale}
          onOpenFullBookingModal={onOpenBooking}
        />

        {/* ==================== 2. UPCOMING CONSULTATION SLOTS + DIGITAL PRESCRIPTIONS ==================== */}
        <div className="grid items-start gap-6 lg:grid-cols-12">
          {/* LEFT 7 COLS: UPCOMING CONSULTATION SLOTS */}
          <section
            id="upcoming-consultations"
            aria-label="Upcoming Consultation Slots"
            className="space-y-4 lg:col-span-7"
          >
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-lg font-bold text-foreground">
                  {locale === "ta" ? "வரவிருக்கும் ஆலோசனை நேரங்கள்" : "Upcoming Consultation Slots"}
                </h2>
                <p className="text-xs text-muted-foreground">
                  {locale === "ta"
                    ? "நேரடி 1-க்கு-1 ஆன்லைன் ஆலோசனை · தினமும் மாலை 6:00–8:00 IST"
                    : "Strictly 1-on-1 online slots · Daily 6:00–8:00 PM IST"}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {upcomingSlots[0] && (
                  <a
                    href={buildGoogleCalendarUrl(upcomingSlots[0])}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={() =>
                      toast.success(
                        locale === "ta"
                          ? "அடுத்த ஆலோசனைக்கு Google Calendar திறக்கப்படுகிறது..."
                          : `Opening Google Calendar for ${upcomingSlots[0]?.token ?? "next slot"}...`,
                      )
                    }
                    className="btn-eagle-outline inline-flex h-8 items-center gap-1.5 rounded-[8px] border border-border bg-card px-2.5 text-xs font-medium text-foreground whitespace-nowrap shrink-0"
                  >
                    <CalendarPlus className="h-3.5 w-3.5 text-primary" />
                    <span>{locale === "ta" ? "Google காலெண்டர்" : "Google Calendar"}</span>
                    <ExternalLink className="h-3 w-3 text-muted-foreground" />
                  </a>
                )}
                {upcomingSlots.length > 0 && (
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      const filename = downloadAllUpcomingIcs(upcomingSlots);
                      if (filename) {
                        toast.success(
                          locale === "ta"
                            ? `${upcomingSlots.length} ஆலோசனைகள் ${filename} ஆக பதிவிறக்கம் செய்யப்பட்டன.`
                            : `Exported ${upcomingSlots.length} upcoming consultation${upcomingSlots.length > 1 ? "s" : ""} to ${filename}.`,
                        );
                      }
                    }}
                  >
                    <Download className="h-3.5 w-3.5 text-primary" />
                    <span>{locale === "ta" ? "அனைத்தும் (.ics)" : "Export All (.ics)"}</span>
                  </Button>
                )}
                <Button size="sm" variant="outline" onClick={onOpenBooking}>
                  <Plus className="h-3.5 w-3.5" />
                  <span>{locale === "ta" ? "புதிய நேரம்" : "New Slot"}</span>
                </Button>
              </div>
            </div>

            {upcomingSlots.length === 0 ? (
              <div className="clinical-hairline-card p-5">
                <EmptyStateCard
                  icon={<Calendar className="h-5 w-5" />}
                  title="No upcoming consultation booked"
                  description="Reserve a dedicated 15-minute evening slot with Dr. Sriindhuja C (6:00–8:00 PM IST) via WhatsApp Video, Voice, or Phone."
                  action={
                    <div className="flex w-full justify-center">
                      <Button onClick={onOpenBooking} className="btn-mayfly justify-center">
                        <CalendarPlus className="h-4 w-4 shrink-0" />
                        <span>{locale === "ta" ? "ஆலோசனை முன்பதிவு" : "Book Consultation"}</span>
                      </Button>
                    </div>
                  }
                />
              </div>
            ) : (
              <div className="space-y-3.5">
                {upcomingSlots.map((appt) => {
                  const canModify = canPatientModifyAppointment(appt.date, appt.slotTime);
                  const isToday = appt.date === todayIst;
                  return (
                    <article key={appt.id} className="clinical-hairline-card p-5">
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div className="flex items-start gap-3">
                          <div className="flex flex-col items-center justify-center rounded-[10px] border border-primary/35 bg-accent/60 px-3 py-2 text-center">
                            <span className="font-mono text-[10px] uppercase text-muted-foreground">
                              Token
                            </span>
                            <span className="tabular-clinical font-mono text-sm font-bold text-primary">
                              {appt.token}
                            </span>
                          </div>
                          <div>
                            <div className="flex flex-wrap items-center gap-2">
                              <h3 className="font-display text-base font-bold text-foreground">
                                {appt.reason}
                              </h3>
                              <QueueStatusLabel status={appt.status} />
                              {selectedProfile === "all" && (
                                <span className="inline-flex items-center gap-1 rounded-[6px] border border-primary/30 bg-accent/60 px-2 py-0.5 text-[11px] font-semibold text-foreground">
                                  <User className="h-3 w-3 text-primary" />
                                  <span>{appt.patientName}</span>
                                </span>
                              )}
                            </div>
                            <p className="tabular-clinical mt-1 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                              <span className="inline-flex items-center gap-1 font-medium text-foreground">
                                <Clock className="h-3.5 w-3.5 text-primary" />
                                {appt.date} · {formatSlotRange(appt.slotTime)}
                              </span>
                              <span>·</span>
                              <span className="inline-flex items-center gap-1">
                                {appt.callChannel === "whatsapp_video" ? (
                                  <Video className="h-3.5 w-3.5 text-success" />
                                ) : (
                                  <Phone className="h-3.5 w-3.5 text-primary" />
                                )}
                                {appt.callChannel.replace("_", " ")}
                              </span>
                            </p>
                          </div>
                        </div>

                        {isToday && (
                          <span className="tabular-clinical inline-flex items-center gap-1.5 rounded-[8px] border border-success/30 bg-success-bg px-2.5 py-1 font-mono text-[11px] font-semibold text-success">
                            <span className="h-1.5 w-1.5 rounded-full bg-success" />
                            Today · {liveQueue.estimatedWaitLabel}
                          </span>
                        )}
                      </div>

                      <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-border/70 pt-3.5 text-xs">
                        <div className="flex flex-wrap items-center gap-2">
                          <CalendarSyncMenu appointment={appt} locale={locale} />

                          <a
                            href={buildClinicWhatsAppUrl(
                              `Hello Dr. Sriindhuja C, I am ready for my consultation Token ${appt.token} (${appt.date} ${formatSlotRange(appt.slotTime)}).`,
                            )}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="btn-eagle-outline inline-flex h-8 items-center gap-1.5 rounded-[8px] border border-border bg-surface px-2.5 text-xs font-medium text-foreground"
                          >
                            <MessageCircle className="h-3.5 w-3.5 text-success" />
                            <span>WhatsApp Clinic</span>
                            <ExternalLink className="h-3 w-3 text-muted-foreground" />
                          </a>
                        </div>

                        <div className="flex items-center gap-2">
                          {canModify && appt.rescheduleCount < 2 && (
                            <button
                              type="button"
                              onClick={() => {
                                setRescheduleTarget(appt);
                                setRescheduleDate(getIstTodayString(1));
                                setRescheduleSlot(appt.slotTime);
                              }}
                              className="inline-flex h-8 items-center gap-1 rounded-[8px] border border-border px-2.5 text-xs font-medium text-foreground transition-colors hover:border-primary/50"
                            >
                              <RefreshCw className="h-3 w-3 text-primary" />
                              <span>Reschedule</span>
                            </button>
                          )}
                          {canModify && appt.status !== "In Consultation" && (
                            <button
                              type="button"
                              onClick={() => handleCancelSlot(appt)}
                              className="inline-flex h-8 items-center rounded-[8px] border border-crimson/30 px-2.5 text-xs font-medium text-crimson transition-colors hover:bg-crimson/10"
                            >
                              Cancel
                            </button>
                          )}
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}

            {/* Inline Reschedule Panel */}
            {rescheduleTarget && (
              <div className="clinical-hairline-card animate-clinical-in border-primary/50 p-5">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="font-display text-sm font-bold text-foreground">
                    Reschedule {rescheduleTarget.token}
                  </h3>
                  <button
                    type="button"
                    onClick={() => setRescheduleTarget(null)}
                    aria-label="Close reschedule panel"
                    className="rounded-md p-1 text-muted-foreground hover:text-foreground"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
                <div className="mt-3 grid gap-3 sm:grid-cols-2">
                  <label className="block text-xs">
                    <span className="font-medium text-muted-foreground">New Date (IST)</span>
                    <input
                      type="date"
                      min={todayIst}
                      value={rescheduleDate}
                      onChange={(e) => setRescheduleDate(e.target.value)}
                      className="mt-1 h-9 w-full rounded-[8px] border border-input bg-background px-3 text-xs text-foreground"
                    />
                  </label>
                  <label className="block text-xs">
                    <span className="font-medium text-muted-foreground">Evening Slot</span>
                    <select
                      value={rescheduleSlot}
                      onChange={(e) => setRescheduleSlot(e.target.value)}
                      className="mt-1 h-9 w-full rounded-[8px] border border-input bg-background px-3 text-xs text-foreground"
                    >
                      {EVENING_SLOTS.map((slot) => (
                        <option key={slot.time} value={slot.time}>
                          {slot.label}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>
                <div className="mt-4 flex justify-end gap-2">
                  <Button size="sm" variant="outline" onClick={() => setRescheduleTarget(null)}>
                    Keep Current
                  </Button>
                  <Button size="sm" onClick={handleRescheduleConfirm}>
                    Confirm Reschedule
                  </Button>
                </div>
              </div>
            )}
          </section>

          {/* RIGHT 5 COLS: SCROLLABLE DIGITAL PRESCRIPTIONS MODULE */}
          <DigitalPrescriptionsModule
            prescriptions={patientPrescriptions}
            deliveries={patientDeliveries}
            locale={locale}
            onOpenPrescription={(pair) => setSelectedRxPair(pair)}
            onDownloadPrescription={handlePrescriptionPdfDownload}
          />
        </div>

        {/* ==================== 2B. DAILY MEDICATION SCHEDULE (DATABASE-SYNCED TIMELINE) ==================== */}
        <MedicationSchedule
          userId={activeUser.id}
          profileId={activeProfileFilterId ?? activeUser.id}
          profileLabel={activeProfileDisplayName}
          prescriptions={patientPrescriptions}
          locale={locale}
        />

        {/* ==================== 3. PERSONAL HEALTH TRACKING PROGRESS ==================== */}
        <section aria-label="Personal Health Tracking Progress" className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-lg font-bold text-foreground">
                Personal Health Tracking Progress
              </h2>
              <p className="text-xs text-muted-foreground">
                Track constitutional progress across energy, sleep, emotional calm & symptom relief
              </p>
            </div>
            <Button
              size="sm"
              variant={checkInOpen ? "outline" : "default"}
              onClick={() => setCheckInOpen((v) => !v)}
            >
              <HeartPulse className="h-3.5 w-3.5" />
              <span>{checkInOpen ? "Close Check-In" : "Log Wellness Check-In"}</span>
            </Button>
          </div>

          {checkInOpen && (
            <form
              onSubmit={handleSaveCheckIn}
              className="clinical-hairline-card animate-clinical-in space-y-4 border-primary/45 p-5"
            >
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                {[
                  { label: "Energy & Vitality", value: draftEnergy, set: setDraftEnergy },
                  { label: "Sleep Quality", value: draftSleep, set: setDraftSleep },
                  { label: "Emotional Calm", value: draftCalm, set: setDraftCalm },
                  { label: "Symptom Relief", value: draftRelief, set: setDraftRelief },
                ].map((metric) => (
                  <label key={metric.label} className="block space-y-1.5">
                    <span className="flex items-center justify-between text-xs font-medium text-foreground">
                      <span>{metric.label}</span>
                      <span className="tabular-clinical font-mono text-primary">
                        {metric.value}/10
                      </span>
                    </span>
                    <input
                      type="range"
                      min={1}
                      max={10}
                      value={metric.value}
                      onChange={(e) => metric.set(Number(e.target.value))}
                      className="w-full accent-[var(--primary)]"
                    />
                  </label>
                ))}
              </div>
              <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
                <label className="block flex-1 text-xs">
                  <span className="font-medium text-muted-foreground">
                    Personal Observation Note (Optional)
                  </span>
                  <input
                    type="text"
                    value={draftNote}
                    onChange={(e) => setDraftNote(e.target.value)}
                    placeholder="e.g. Deeper sleep, steadier mood after evening globules"
                    className="mt-1 h-9 w-full rounded-[8px] border border-input bg-background px-3 text-xs text-foreground"
                  />
                </label>
                <Button type="submit" size="sm">
                  <Sparkles className="h-3.5 w-3.5" />
                  <span>Save Check-In</span>
                </Button>
              </div>
            </form>
          )}

          <div className="grid gap-5 lg:grid-cols-12">
            {/* Domain Progress Bars Card */}
            <div className="clinical-hairline-card p-5 lg:col-span-7">
              <div className="flex items-center justify-between gap-2 border-b border-border pb-3">
                <span className="inline-flex items-center gap-2 text-sm font-semibold text-foreground">
                  <Activity className="h-4 w-4 text-primary" />
                  <span>Constitutional Wellness Domains</span>
                </span>
                <span className="tabular-clinical font-mono text-xs text-muted-foreground">
                  Updated {latestWellness.date}
                </span>
              </div>

              <div className="mt-4 space-y-4">
                {wellnessDomains.map((d) => {
                  const pct = Math.round((d.score / 10) * 100);
                  return (
                    <div key={d.label} className="space-y-1.5">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-medium text-foreground">{d.label}</span>
                        <span className="tabular-clinical font-mono font-semibold text-foreground">
                          {d.score} / 10 ({pct}%)
                        </span>
                      </div>
                      <div className="h-2 w-full overflow-hidden rounded-full bg-secondary">
                        <div
                          className={cn("h-full rounded-full transition-all duration-300", d.tone)}
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>

              <p className="mt-4 rounded-[8px] border border-border bg-surface/75 px-3.5 py-2.5 text-xs leading-relaxed text-muted-foreground">
                <strong className="text-foreground">Latest note:</strong> {latestWellness.note}
              </p>
            </div>

            {/* Trendline + Check-In Timeline */}
            <div className="space-y-4 lg:col-span-5">
              <TrendlineCard
                title="Overall Constitutional Progress"
                metric={`${compositeScore}%`}
                deltaLabel={`${wellnessLog.length} check-ins recorded`}
                points={trendPoints}
              />

              <div className="clinical-hairline-card p-4">
                <p className="text-xs font-semibold text-foreground">Recent Check-In History</p>
                <div className="mt-3 divide-y divide-border/70">
                  {[...wellnessLog]
                    .reverse()
                    .slice(0, 3)
                    .map((entry) => {
                      const entryPct = Math.round(
                        ((entry.energy + entry.sleep + entry.calm + entry.relief) / 40) * 100,
                      );
                      return (
                        <div key={entry.id} className="py-2.5 first:pt-0 last:pb-0">
                          <div className="flex items-center justify-between text-xs">
                            <span className="tabular-clinical font-mono font-semibold text-foreground">
                              {entry.date}
                            </span>
                            <span className="tabular-clinical font-mono font-semibold text-primary">
                              {entryPct}%
                            </span>
                          </div>
                          <p className="mt-0.5 line-clamp-1 text-[11px] text-muted-foreground">
                            {entry.note}
                          </p>
                        </div>
                      );
                    })}
                </div>
              </div>
            </div>
          </div>

          {/* Daily Weight, Blood Pressure & Symptom Severity (1-10) Line Chart Widget */}
          <DailyVitalsTracker
            storageKey={wellnessStorageKey}
            profileLabel={activeProfileDisplayName}
            locale={locale}
            onDownloadHealthPdf={handleDownloadCompleteHealthPdf}
          />

          {/* Recharts Longitudinal Health Trends Section */}
          <HealthTrends
            entries={wellnessLog}
            locale={locale}
            profileLabel={activeProfileDisplayName}
            onLogCheckIn={() => setCheckInOpen(true)}
          />

          {/* Patient Demographics Doughnut Chart (Pediatric / Adult / Geriatric) & Profile Photo */}
          <PatientDemographics
            activeUser={activeUser}
            locale={locale}
            selectedPatientId={activeProfileFilterId ?? activeUser.id}
            selectedPatientName={
              selectedFamilyMember ? selectedFamilyMember.fullName : activeUser.fullName
            }
            selectedPatientAge={
              selectedFamilyMember
                ? calculateAgeFromDob(selectedFamilyMember.dob)
                : calculateAgeFromDob(activeUser.dob)
            }
            selectedPatientGender={
              selectedFamilyMember ? selectedFamilyMember.gender : activeUser.gender
            }
          />

          {/* 30-Day Daily Symptom Severity Calendar Heatmap */}
          <SymptomHeatmapCalendar
            storageKey={wellnessStorageKey}
            profileLabel={activeProfileDisplayName}
            locale={locale}
            wellnessEntries={wellnessLog}
            onSaveDailySeverity={handleSaveDailySeverity}
          />

          {/* Third-Party Fitness App Sync (Google Fit REST API & Apple HealthKit) */}
          <FitnessSyncCard
            userId={wellnessStorageKey}
            locale={locale}
            onMergeSyncedTrends={handleMergeSyncedFitness}
          />
        </section>

        {/* ==================== 3B. SECURE DOCUMENT VAULT (PRESCRIPTIONS & CLINICAL REPORTS) ==================== */}
        <DocumentVault
          userId={activeUser.id}
          profileId={activeProfileFilterId ?? activeUser.id}
          profileLabel={activeProfileDisplayName}
          locale={locale}
          prescriptions={patientPrescriptions}
          documents={patientDocuments}
          onOpenPrescription={(appt, rx) => setSelectedRxPair({ appt, rx })}
        />

        {/* ==================== 4A. PAST APPOINTMENTS TIMELINE (DATES, REASONS & ASSIGNED DOCTOR) ==================== */}
        <PastAppointmentsTimeline
          appointments={patientAppointments}
          profileLabel={activeProfileDisplayName}
          showPatientBadge={selectedProfile === "all"}
          locale={locale}
          onOpenPrescription={(appt, rx) => setSelectedRxPair({ appt, rx })}
        />

        {/* ==================== 4B. CONSULTATION HISTORY & PRESCRIPTION ARCHIVE ==================== */}
        <ConsultationHistory
          appointments={patientAppointments}
          profileLabel={activeProfileDisplayName}
          showPatientBadge={selectedProfile === "all"}
          onOpenPrescription={(appt, rx) => setSelectedRxPair({ appt, rx })}
        />

        {/* ==================== 4C. PATIENT FEEDBACK PORTAL (CONFIDENTIAL DOCTOR-ONLY REVIEWS) ==================== */}
        <PatientFeedbackPortal
          appointments={patientAppointments}
          profileLabel={activeProfileDisplayName}
          locale={locale}
          onOpenBooking={onOpenBooking}
        />

        {/* ==================== 5. PATIENT BILLING (INVOICES, STATUS BADGES & RECEIPT PDF) ==================== */}
        <PatientBilling
          appointments={patientAppointments}
          deliveries={patientDeliveries}
          profileLabel={activeProfileDisplayName}
          patientContact={activeUser.mobile}
          showPatientBadge={selectedProfile === "all"}
          locale={locale}
        />

        {/* ==================== 6. MEDICINE DELIVERY, ACCOUNT PREFERENCES & CLINIC SUPPORT ==================== */}
        <PatientCareSettingsSection
          activeUser={activeUser}
          prescriptions={patientPrescriptions}
          deliveries={patientDeliveries}
          locale={locale}
        />
      </main>

      {/* ==================== DIGITAL PRESCRIPTION VIEWER MODAL ==================== */}
      {selectedRxPair && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Digital Prescription Viewer"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs"
        >
          <div className="animate-clinical-in max-h-[90vh] w-full max-w-2xl overflow-y-auto">
            <PageScanViewer
              title={`Digital Prescription · ${selectedRxPair.appt.token}`}
              subtitle={`${selectedRxPair.rx.issuedBy} · Consultation ${selectedRxPair.appt.date}`}
              versionLabel={`v${selectedRxPair.rx.version}`}
              lockedRetention
              footerActions={
                <>
                  <Button
                    size="sm"
                    onClick={() =>
                      handlePrescriptionPdfDownload(selectedRxPair.appt, selectedRxPair.rx)
                    }
                    className="btn-mayfly whitespace-nowrap"
                  >
                    <Download className="h-3.5 w-3.5" />
                    <span>Download Letterhead PDF</span>
                  </Button>
                  <Button size="sm" variant="outline" onClick={() => setSelectedRxPair(null)}>
                    Close Viewer
                  </Button>
                </>
              }
            >
              <div className="space-y-5 text-xs">
                {/* Official Clinic Letterhead Header */}
                <div className="overflow-hidden rounded-[8px] border border-primary/40 bg-surface">
                  <div className="h-1.5 w-full bg-foreground" />
                  <div className="flex flex-col gap-3 p-4 sm:flex-row sm:items-start sm:justify-between border-b border-primary/35">
                    <div className="flex items-start gap-3">
                      <div className="flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-[8px] border border-primary/40 bg-white p-1">
                        <img
                          src="/sri-homeo-care-logo.png"
                          alt="Sri Homoeo Care"
                          className="h-full w-full object-contain"
                        />
                      </div>
                      <div>
                        <p className="font-display text-base font-bold tracking-tight text-foreground">
                          SRI HOMOEO CARE
                        </p>
                        <p className="italic text-[11px] font-medium text-primary">
                          Cure at the Core · Classical Constitutional Homoeopathy
                        </p>
                        <p className="mt-0.5 text-[11px] text-muted-foreground">
                          100% Online Consultation Clinic · Daily 6:00 PM – 8:00 PM IST
                        </p>
                      </div>
                    </div>
                    <div className="sm:text-right">
                      <p className="font-display text-xs font-bold text-foreground">
                        Dr. Sriindhuja C
                      </p>
                      <p className="text-[11px] text-muted-foreground">BHMS, MSc (Psychology)</p>
                      <p className="tabular-clinical font-mono text-[11px] font-semibold text-primary">
                        Reg. No: 9496 · {CLINIC_WHATSAPP_DISPLAY}
                      </p>
                    </div>
                  </div>
                  <div className="grid gap-3 bg-card/70 p-3.5 sm:grid-cols-2">
                    <div>
                      <span className="text-[10px] font-semibold text-muted-foreground">
                        Patient &amp; Demographics
                      </span>
                      <p className="mt-0.5 font-semibold text-foreground">
                        {selectedRxPair.appt.patientName} ({selectedRxPair.appt.patientAge}y ·{" "}
                        {selectedRxPair.appt.patientGender})
                      </p>
                    </div>
                    <div className="sm:text-right">
                      <span className="text-[10px] font-semibold text-muted-foreground">
                        Consultation Token &amp; Slot (IST)
                      </span>
                      <p className="tabular-clinical mt-0.5 font-mono font-semibold text-foreground">
                        {selectedRxPair.appt.token} · {selectedRxPair.appt.date} ·{" "}
                        {formatSlotRange(selectedRxPair.appt.slotTime)}
                      </p>
                    </div>
                  </div>
                </div>

                <div>
                  <div className="flex items-baseline gap-2 border-b border-primary/35 pb-1.5">
                    <span className="font-display text-lg font-bold text-primary">Rx</span>
                    <h4 className="font-mono text-[11px] font-semibold uppercase tracking-wider text-foreground">
                      Prescribed Homoeopathic Remedies
                    </h4>
                  </div>
                  <div className="mt-2 divide-y divide-border rounded-[8px] border border-border">
                    {selectedRxPair.rx.remedies.map((rem) => (
                      <div key={rem.id} className="p-3">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="font-display text-sm font-bold text-foreground">
                            {rem.remedyName}{" "}
                            <span className="tabular-clinical text-primary">{rem.potency}</span>
                          </span>
                          <span className="tabular-clinical font-mono text-[11px] text-muted-foreground">
                            {rem.duration}
                          </span>
                        </div>
                        <p className="mt-1 text-muted-foreground">
                          {rem.form} · {rem.frequency}
                        </p>
                        {rem.instructions && (
                          <p className="mt-1 text-[11px] text-foreground/90">
                            Note: {rem.instructions}
                          </p>
                        )}
                      </div>
                    ))}
                  </div>
                </div>

                <div>
                  <h4 className="font-mono text-[11px] font-semibold uppercase tracking-wider text-primary">
                    Dietary &amp; Lifestyle Guidelines
                  </h4>
                  <ul className="mt-2 space-y-1.5 text-muted-foreground">
                    {selectedRxPair.rx.dietaryGuidelines.map((item) => (
                      <li key={item} className="flex items-start gap-2">
                        <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-success" />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="rounded-[8px] border border-primary/30 bg-accent/45 p-3.5">
                  <p className="font-mono text-[10px] font-semibold uppercase tracking-wider text-primary">
                    Patient Summary Guidance
                  </p>
                  <p className="mt-1 leading-relaxed text-foreground">
                    {selectedRxPair.rx.patientSummaryNote}
                  </p>
                </div>

                {/* Digital Signature Stamp */}
                <div className="flex flex-col gap-2 border-t border-border pt-3 sm:flex-row sm:items-end sm:justify-between">
                  <p className="text-[11px] text-muted-foreground">
                    Digitally issued via Sri Homoeo Care Portal · Not for acute medical emergencies.
                  </p>
                  <div className="sm:text-right">
                    <p className="italic text-[11px] text-primary">
                      Digitally Signed &amp; Authorised
                    </p>
                    <p className="font-display text-sm font-bold text-foreground">
                      Dr. Sriindhuja C
                    </p>
                    <p className="tabular-clinical text-[11px] text-muted-foreground">
                      BHMS, MSc (Psychology) · Reg. No: 9496
                    </p>
                  </div>
                </div>
              </div>
            </PageScanViewer>
          </div>
        </div>
      )}
      {/* ==================== TRIAGE ASSESSMENT MODAL (BP, TEMPERATURE, PULSE) ==================== */}
      <TriageAssessmentModal
        open={triageModalOpen}
        patientId={activeProfileFilterId ?? activeUser.id}
        patientName={activeProfileDisplayName}
        recordedBy={activeUser.fullName}
        pendingActionLabel="Consultation Update"
        initialVitals={latestTriageVitals}
        locale={locale}
        onClose={() => setTriageModalOpen(false)}
        onComplete={(vitals) => {
          setLatestTriageVitals(vitals);
          setTriageModalOpen(false);
        }}
      />
    </div>
  );
}
