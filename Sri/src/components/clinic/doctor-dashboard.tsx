import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  ArrowLeft,
  Bell,
  BellOff,
  CalendarClock,
  ClipboardList,
  Download,
  Focus,
  LayoutGrid,
  LogOut,
  MessageSquareHeart,
  Pill,
  Search,
  Settings,
  Stethoscope,
  UserCheck,
  X,
} from "lucide-react";
import { toast } from "sonner";
import type { Locale } from "@/lib/i18n";
import {
  calculateAgeFromDob,
  EVENING_SLOTS,
  formatSlotRange,
  getIstTodayString,
  useClinicStore,
  type AppointmentEntity,
  type UserAccount,
} from "@/lib/clinic-store";
import { LanguageSwitcher } from "@/components/clinic/landing/header";
import { AccessibilityMenu } from "@/components/clinic/accessibility-menu";
import { ThemeSwitcher } from "@/components/clinic/clinical-primitives";
import {
  PatientRecordSearchBar,
  type IndexedPatientRecord,
} from "@/components/clinic/patient-record-search-bar";
import { PatientChartRxPage } from "@/components/clinic/patient-chart-rx-page";
import { DoctorRefillsPanel } from "@/components/clinic/doctor-refills-panel";
import { DoctorSchedulePanel } from "@/components/clinic/doctor-schedule-billing";
import { DoctorProfileSettings } from "@/components/clinic/doctor-profile-settings";
import { TodaysPatientStats } from "@/components/clinic/todays-patient-stats";
import { DoctorAppointmentTrends } from "@/components/clinic/doctor-appointment-trends";
import { evaluateConsultationUrgency } from "@/lib/clinical-triage";
import { getPatientInitials, usePatientPhoto } from "@/lib/patient-photos";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { cn } from "@/lib/utils";

type DoctorNavSection = "queue" | "chart" | "refills" | "schedule" | "profile";
type DashboardViewMode = "full" | "focus";

const VIEW_MODE_STORAGE_KEY = "shc_doctor_dashboard_view_mode_v1";

interface DoctorDashboardProps {
  activeUser: UserAccount;
  locale: Locale;
  onChangeLocale: (locale: Locale) => void;
  onReturnToWebsite: () => void;
  onSignOut: () => void;
  onOpenAdminFeedbackVault?: () => void;
}

function buildDisplayPatientId(rawId: string, index: number): string {
  const numMatch = rawId.match(/\d+/);
  if (rawId.startsWith("minor-") || rawId.startsWith("fam-")) {
    return `SHC-FAM-${(numMatch?.[0] ?? String(index + 1)).padStart(3, "0")}`;
  }
  return `SHC-PT-${(numMatch?.[0] ?? String(index + 1)).padStart(3, "0")}`;
}

function getChannelLabel(channel: AppointmentEntity["callChannel"]): string {
  if (channel === "whatsapp_video") return "WhatsApp Video";
  if (channel === "whatsapp_voice") return "WhatsApp Voice";
  return "Cellular Phone";
}

function escapeCsvCell(value: string | number | undefined | null): string {
  const str = String(value ?? "");
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function PatientAvatarThumb({ patientId, fullName }: { patientId: string; fullName: string }) {
  const photo = usePatientPhoto(patientId);
  return (
    <div className="h-9 w-9 shrink-0 overflow-hidden rounded-[8px] border border-border bg-surface">
      {photo ? (
        <img
          src={photo.dataUrl}
          alt={`${fullName} avatar`}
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

export function DoctorDashboard({
  activeUser,
  locale,
  onChangeLocale,
  onReturnToWebsite,
  onSignOut,
  onOpenAdminFeedbackVault,
}: DoctorDashboardProps) {
  const store = useClinicStore();
  const isTa = locale === "ta";
  const todayIst = getIstTodayString(0);

  const unreviewedFeedbackCount = useMemo(
    () =>
      store.appointments.filter((a) => Boolean(a.feedback) && !a.feedback?.doctorReviewedAt).length,
    [store.appointments],
  );

  const [activeSection, setActiveSection] = useState<DoctorNavSection>("queue");
  const [selectedPatient, setSelectedPatient] = useState<IndexedPatientRecord | null>(null);
  const [focusedAppointmentId, setFocusedAppointmentId] = useState<string | null>(null);
  const [dedicatedChartOpen, setDedicatedChartOpen] = useState(false);
  const [patientDirectoryQuery, setPatientDirectoryQuery] = useState("");
  const [logoutDialogOpen, setLogoutDialogOpen] = useState(false);
  const [queueAlertsEnabled, setQueueAlertsEnabled] = useState(true);
  const [dashboardViewMode, setDashboardViewMode] = useState<DashboardViewMode>("full");

  // Support browser Back button returning from the dedicated Patient Chart & Rx page
  useEffect(() => {
    const onPopState = () => {
      try {
        const params = new URLSearchParams(window.location.search);
        if (!params.has("patientChart")) {
          setDedicatedChartOpen(false);
        }
      } catch {
        setDedicatedChartOpen(false);
      }
    };
    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
  }, []);

  const enterDedicatedChartPage = useCallback((patientId: string) => {
    setDedicatedChartOpen(true);
    try {
      const url = new URL(window.location.href);
      url.searchParams.set("patientChart", patientId);
      window.history.pushState({ patientChart: patientId }, "", url.toString());
    } catch {
      // Ignore history errors in sandboxed iframes
    }
  }, []);

  const exitDedicatedChartPage = useCallback(() => {
    setDedicatedChartOpen(false);
    try {
      const url = new URL(window.location.href);
      if (url.searchParams.has("patientChart")) {
        url.searchParams.delete("patientChart");
        window.history.replaceState({}, "", url.toString());
      }
    } catch {
      // Ignore history errors in sandboxed iframes
    }
  }, []);

  // Hydrate persisted clinician view preference client-side
  useEffect(() => {
    try {
      const savedMode = window.localStorage.getItem(VIEW_MODE_STORAGE_KEY);
      if (savedMode === "focus" || savedMode === "full") {
        setDashboardViewMode(savedMode);
      }
    } catch {
      // Ignore storage read errors in restricted iframe environments
    }
  }, []);

  const handleChangeViewMode = useCallback(
    (mode: DashboardViewMode) => {
      setDashboardViewMode(mode);
      try {
        window.localStorage.setItem(VIEW_MODE_STORAGE_KEY, mode);
      } catch {
        // Ignore storage write errors
      }
      toast.info(
        mode === "focus"
          ? isTa
            ? "கவனப் பார்வை (சுருக்கமான தோற்றம்) இயக்கப்பட்டது"
            : "Switched to Focus View (Compact Distraction-Free Layout)"
          : isTa
            ? "முழுப் பார்வை (பக்கப்பட்டி & முழுத் தரவுகள்) இயக்கப்பட்டது"
            : "Switched to Full View (Sidebar & Full Overview)",
      );
    },
    [isTa],
  );

  // Keyboard shortcut Alt+F toggles Full View / Focus View
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.altKey && event.key.toLowerCase() === "f") {
        event.preventDefault();
        handleChangeViewMode(dashboardViewMode === "focus" ? "full" : "focus");
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [dashboardViewMode, handleChangeViewMode]);

  const isFocusView = dashboardViewMode === "focus";

  // Track seen digital queue appointment IDs & waitlist IDs so newly joined patients trigger live toast alerts
  const seenAppointmentIdsRef = useRef<Set<string> | null>(null);
  const seenWaitlistIdsRef = useRef<Set<string> | null>(null);

  // Build complete indexed directory of all registered patients + linked family dependents
  const allPatientRecords = useMemo<IndexedPatientRecord[]>(() => {
    const accounts = store.users.filter((u) => u.role === "patient");
    const list: IndexedPatientRecord[] = [];
    let idx = 0;

    for (const account of accounts) {
      const accountAppts = store.appointments.filter((a) => a.patientUserId === account.id);
      const selfAppts = accountAppts
        .filter((a) => !a.profileId || a.profileId === account.id)
        .sort((a, b) => `${b.date}T${b.slotTime}`.localeCompare(`${a.date}T${a.slotTime}`));

      list.push({
        id: account.id,
        displayId: buildDisplayPatientId(account.id, idx++),
        fullName: account.fullName,
        age: calculateAgeFromDob(account.dob),
        gender: account.gender,
        relationship: "Primary",
        contact: account.mobile,
        email: account.email,
        accountUserId: account.id,
        profileSelectionKey: "self",
        isDependent: false,
        appointments: selfAppts,
        prescriptions: selfAppts.flatMap((appt) => appt.prescriptions.map((rx) => ({ appt, rx }))),
        latestVisitDate: selfAppts[0]?.date,
        latestToken: selfAppts[0]?.token,
      });

      for (const dep of account.minorProfiles) {
        const depAppts = accountAppts
          .filter((a) => a.profileId === dep.id)
          .sort((a, b) => `${b.date}T${b.slotTime}`.localeCompare(`${a.date}T${a.slotTime}`));

        list.push({
          id: dep.id,
          displayId: buildDisplayPatientId(dep.id, idx++),
          fullName: dep.fullName,
          age: calculateAgeFromDob(dep.dob),
          gender: dep.gender,
          relationship: dep.relationship,
          contact: account.mobile,
          email: account.email,
          accountUserId: account.id,
          profileSelectionKey: dep.id,
          isDependent: true,
          appointments: depAppts,
          prescriptions: depAppts.flatMap((appt) => appt.prescriptions.map((rx) => ({ appt, rx }))),
          latestVisitDate: depAppts[0]?.date,
          latestToken: depAppts[0]?.token,
        });
      }
    }

    return list;
  }, [store.users, store.appointments]);

  // Keep selected patient synchronized with live store data
  const resolvedSelectedPatient = useMemo(() => {
    if (!selectedPatient) return allPatientRecords[0] ?? null;
    return allPatientRecords.find((r) => r.id === selectedPatient.id) ?? selectedPatient;
  }, [selectedPatient, allPatientRecords]);

  // Filter All Patients Directory by SHC Patient ID (SHC-PT-001 / SHC-FAM-002), SHC Visit Token (SHC-001), name, phone, or email
  const filteredPatientDirectory = useMemo(() => {
    const q = patientDirectoryQuery.trim().toLowerCase();
    const qDigits = patientDirectoryQuery.replace(/\D/g, "");
    if (!q) return allPatientRecords;
    return allPatientRecords.filter((rec) => {
      const contactDigits = rec.contact.replace(/\D/g, "");
      const phoneDigitMatch = qDigits.length >= 3 && contactDigits.includes(qDigits);
      const tokenMatch = rec.appointments.some(
        (a) =>
          a.token.toLowerCase().includes(q) ||
          a.reason.toLowerCase().includes(q) ||
          a.date.toLowerCase().includes(q),
      );
      return (
        rec.displayId.toLowerCase().includes(q) ||
        rec.id.toLowerCase().includes(q) ||
        (rec.latestToken?.toLowerCase().includes(q) ?? false) ||
        rec.fullName.toLowerCase().includes(q) ||
        rec.contact.toLowerCase().includes(q) ||
        phoneDigitMatch ||
        rec.email.toLowerCase().includes(q) ||
        rec.relationship.toLowerCase().includes(q) ||
        tokenMatch
      );
    });
  }, [allPatientRecords, patientDirectoryQuery]);

  // KPI metrics for top strip
  const todayAppointments = useMemo(
    () =>
      store.appointments
        .filter((a) => a.date === todayIst && a.status !== "Cancelled")
        .sort((a, b) => a.slotTime.localeCompare(b.slotTime)),
    [store.appointments, todayIst],
  );

  const activeQueueCount = useMemo(
    () =>
      store.appointments.filter(
        (a) =>
          a.status === "Booked" ||
          a.status === "Waiting" ||
          a.status === "In Consultation" ||
          a.status === "Call Not Answered" ||
          a.status === "Rescheduled",
      ).length,
    [store.appointments],
  );

  const openRefillTickets = useMemo(
    () =>
      store.tickets.filter(
        (t) =>
          (t.ticketCode.startsWith("SHC-RFL") || t.topic === "Prescription") &&
          t.status !== "Resolved" &&
          t.status !== "Closed",
      ),
    [store.tickets],
  );

  const unreadDoctorNotifications = useMemo(
    () => store.notifications.filter((n) => n.userId === activeUser.id && !n.read),
    [store.notifications, activeUser.id],
  );

  const todayClinicalProgress = useMemo(() => {
    let completed = 0;
    let prescriptionsIssued = 0;
    for (const appt of todayAppointments) {
      if (appt.status === "Completed" || appt.status === "Prescription Ready") {
        completed += 1;
      }
      prescriptionsIssued += appt.prescriptions.length;
    }
    return { completed, prescriptionsIssued };
  }, [todayAppointments]);

  const openPatientChartForAppointment = useCallback(
    (appt: AppointmentEntity) => {
      const matched =
        allPatientRecords.find((r) => r.id === appt.profileId) ??
        allPatientRecords.find((r) => r.accountUserId === appt.patientUserId) ??
        null;

      const targetId = matched ? matched.id : appt.profileId || appt.patientUserId;

      if (matched) {
        setSelectedPatient(matched);
      } else {
        setSelectedPatient({
          id: targetId,
          displayId: appt.token,
          fullName: appt.patientName,
          age: appt.patientAge,
          gender: appt.patientGender,
          relationship: "Patient",
          contact: appt.patientMobile,
          email: appt.patientEmail,
          accountUserId: appt.patientUserId,
          profileSelectionKey: "self",
          isDependent: false,
          appointments: [appt],
          prescriptions: appt.prescriptions.map((rx) => ({ appt, rx })),
          latestVisitDate: appt.date,
          latestToken: appt.token,
        });
      }
      setFocusedAppointmentId(appt.id);
      enterDedicatedChartPage(targetId);
    },
    [allPatientRecords, enterDedicatedChartPage],
  );

  const openPatientChartByUserId = (patientUserId: string, patientName?: string) => {
    const matched =
      (patientName
        ? allPatientRecords.find(
            (r) =>
              r.accountUserId === patientUserId &&
              r.fullName.toLowerCase() === patientName.toLowerCase(),
          )
        : undefined) ??
      allPatientRecords.find((r) => r.accountUserId === patientUserId) ??
      null;

    if (matched) {
      setSelectedPatient(matched);
      setFocusedAppointmentId(matched.appointments[0]?.id ?? null);
      enterDedicatedChartPage(matched.id);
    } else {
      toast.info("Select a patient from the Patient Chart directory.");
      setActiveSection("chart");
    }
  };

  // Real-time Toast Notification System when a new patient joins the digital queue or waitlist
  useEffect(() => {
    if (seenAppointmentIdsRef.current === null) {
      seenAppointmentIdsRef.current = new Set(store.appointments.map((a) => a.id));
      return;
    }

    const seen = seenAppointmentIdsRef.current;
    const newlyJoined = store.appointments.filter(
      (a) =>
        !seen.has(a.id) &&
        (a.status === "Booked" ||
          a.status === "Waiting" ||
          a.status === "In Consultation" ||
          a.status === "Rescheduled"),
    );

    for (const appt of store.appointments) {
      seen.add(appt.id);
    }

    if (!queueAlertsEnabled || newlyJoined.length === 0) return;

    for (const appt of newlyJoined) {
      toast.info(
        isTa
          ? `புதிய நோயாளி வரிசையில் இணைந்தார் · ${appt.token}`
          : `New Patient Joined Digital Queue · ${appt.token}`,
        {
          description: `${appt.patientName} (${appt.patientAge}y) · ${appt.date} ${formatSlotRange(appt.slotTime)} — ${appt.reason}`,
          duration: 7000,
          action: {
            label: isTa ? "கோப்பு திற" : "Open Chart",
            onClick: () => openPatientChartForAppointment(appt),
          },
        },
      );
    }
  }, [store.appointments, queueAlertsEnabled, isTa, openPatientChartForAppointment]);

  useEffect(() => {
    if (seenWaitlistIdsRef.current === null) {
      seenWaitlistIdsRef.current = new Set(store.waitlist.map((w) => w.id));
      return;
    }

    const seen = seenWaitlistIdsRef.current;
    const newlyWaitlisted = store.waitlist.filter((w) => !seen.has(w.id));
    for (const entry of store.waitlist) {
      seen.add(entry.id);
    }

    if (!queueAlertsEnabled || newlyWaitlisted.length === 0) return;

    for (const entry of newlyWaitlisted) {
      toast.info(
        isTa ? `காத்திருப்புப் பட்டியலில் புதிய இணைவு` : `New Patient Joined Evening Waitlist`,
        {
          description: `${entry.patientName} requested an evening slot on ${entry.date}.`,
          duration: 6000,
        },
      );
    }
  }, [store.waitlist, queueAlertsEnabled, isTa]);

  const handleExportTodaysPatientsCsv = () => {
    const todaysRecords = store.appointments
      .filter((a) => a.date === todayIst)
      .sort((a, b) => a.slotTime.localeCompare(b.slotTime));

    if (todaysRecords.length === 0) {
      toast.info(
        isTa
          ? "இன்றைய தேதிக்கு ஏற்றுமதி செய்ய நோயாளி பதிவுகள் இல்லை."
          : `No patient records scheduled for today (${todayIst}) yet.`,
      );
      return;
    }

    const headers = [
      "Token",
      "Date (IST)",
      "Slot (IST)",
      "Patient Name",
      "Age",
      "Gender",
      "Mobile",
      "Email",
      "Call Channel",
      "Queue Status",
      "Call Attempts",
      "Chief Complaint",
      "Symptoms",
      "Known Allergies",
      "Prescriptions Issued",
    ];

    const rows = todaysRecords.map((a) => [
      a.token,
      a.date,
      formatSlotRange(a.slotTime),
      a.patientName,
      a.patientAge,
      a.patientGender,
      a.patientMobile,
      a.patientEmail,
      getChannelLabel(a.callChannel),
      a.status,
      a.callAttempts.length,
      a.reason,
      a.symptoms,
      a.allergies || "None known",
      a.prescriptions.length,
    ]);

    const csvContent = [
      headers.map(escapeCsvCell).join(","),
      ...rows.map((r) => r.map(escapeCsvCell).join(",")),
    ].join("\n");

    const filename = `SriHomoeoCare_Todays_Patients_${todayIst}.csv`;
    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = filename;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);

    toast.success(
      isTa
        ? "இன்றைய நோயாளிப் பதிவுகள் CSV ஆக பதிவிறக்கம் செய்யப்பட்டது"
        : "Today's Patient Records Exported",
      {
        description: `${filename} (${todaysRecords.length} record${todaysRecords.length === 1 ? "" : "s"} · private notes excluded).`,
      },
    );
  };

  const navItems: {
    id: DoctorNavSection;
    label: string;
    taLabel: string;
    icon: typeof ClipboardList;
    count?: number;
  }[] = [
    {
      id: "queue",
      label: "Evening Queue",
      taLabel: "மாலை வரிசை",
      icon: ClipboardList,
      count: todayAppointments.length,
    },
    {
      id: "chart",
      label: "Patient Chart",
      taLabel: "நோயாளி கோப்பு",
      icon: Stethoscope,
      count: allPatientRecords.length,
    },
    {
      id: "refills",
      label: "Refills & Alerts",
      taLabel: "மறுநிரப்பு & அறிவிப்பு",
      icon: Pill,
      count: openRefillTickets.length + unreadDoctorNotifications.length,
    },
    {
      id: "schedule",
      label: "Schedule & Slots",
      taLabel: "அட்டவணை",
      icon: CalendarClock,
    },
    {
      id: "profile",
      label: "Clinician Profile",
      taLabel: "மருத்துவர் அமைப்புகள்",
      icon: Settings,
    },
  ];

  const sectionBreadcrumbs: Record<DoctorNavSection, string> = {
    queue: isTa ? "மாலை ஆலோசனை வரிசை" : "Evening Consultation Queue",
    chart: isTa ? "அனைத்து நோயாளிகள் பட்டியல்" : "All Patients Directory",
    refills: isTa ? "மறுநிரப்பு கோரிக்கைகள் & அறிவிப்புகள்" : "Refill Requests & Clinical Alerts",
    schedule: isTa ? "மாலை நேர அட்டவணை" : "Evening Schedule & Availability",
    profile: isTa ? "மருத்துவர் சுயவிவரம் & ஏற்றுமதி" : "Clinician Profile, Exports & Security",
  };

  if (dedicatedChartOpen && resolvedSelectedPatient) {
    return (
      <PatientChartRxPage
        doctor={activeUser}
        selectedPatient={resolvedSelectedPatient}
        initialAppointmentId={focusedAppointmentId}
        locale={locale}
        onChangeLocale={onChangeLocale}
        onBackToDashboard={exitDedicatedChartPage}
        onSignOut={() => {
          exitDedicatedChartPage();
          onSignOut();
        }}
      />
    );
  }

  return (
    <div className="min-h-screen bg-background text-foreground">
      {/* Top Clinical Workspace Header */}
      <header className="sticky top-0 z-30 border-b border-border bg-card/95 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-[1440px] items-center justify-between gap-4 px-4 sm:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <Button
              size="sm"
              variant="outline"
              onClick={onReturnToWebsite}
              className="whitespace-nowrap shrink-0"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">{isTa ? "இணையதளம்" : "Website"}</span>
            </Button>
            <div className="min-w-0">
              <p className="truncate font-display text-sm font-bold text-foreground">
                {activeUser.fullName}
              </p>
              <p className="tabular-clinical truncate font-mono text-[11px] text-primary">
                Doctor Console · Reg. No: 9496
              </p>
            </div>
          </div>

          {/* Global Patient Search Bar (Name or Phone Number, ⌘K) */}
          <div className="flex flex-1 justify-center px-1">
            <PatientRecordSearchBar
              activeUser={activeUser}
              locale={locale}
              className="max-w-[260px] sm:max-w-[340px] lg:max-w-[420px]"
              onSelectRecord={(record) => {
                setSelectedPatient(record);
                setFocusedAppointmentId(record.appointments[0]?.id ?? null);
                enterDedicatedChartPage(record.id);
                toast.success(`Opened Clinical Chart: ${record.fullName}`, {
                  description: `${record.displayId} · ${record.contact} · ${record.appointments.length} visits.`,
                });
              }}
            />
          </div>

          <div className="flex shrink-0 items-center gap-2">
            {onOpenAdminFeedbackVault && (
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={onOpenAdminFeedbackVault}
                aria-label="Open Doctor-Only Patient Feedback Vault in Admin Dashboard"
                className="whitespace-nowrap shrink-0"
              >
                <MessageSquareHeart className="h-3.5 w-3.5 text-primary" />
                <span className="hidden xl:inline">
                  {isTa ? "நோயாளி கருத்துகள்" : "Feedback Vault"}
                </span>
                {unreviewedFeedbackCount > 0 && (
                  <span className="tabular-clinical font-mono text-[11px] font-semibold text-primary">
                    {unreviewedFeedbackCount}
                  </span>
                )}
              </Button>
            )}
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => setActiveSection("refills")}
              aria-label="Open clinical alerts and refill requests"
              className="relative whitespace-nowrap shrink-0"
            >
              <Bell className="h-3.5 w-3.5 text-primary" />
              <span className="tabular-clinical hidden md:inline text-xs">
                {openRefillTickets.length + unreadDoctorNotifications.length}
              </span>
            </Button>
            <LanguageSwitcher locale={locale} onChangeLocale={onChangeLocale} compact />
            <AccessibilityMenu locale={locale} compact />
            <ThemeSwitcher compact />
            <Button
              size="sm"
              variant="outline"
              onClick={() => setLogoutDialogOpen(true)}
              className="whitespace-nowrap shrink-0"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">{isTa ? "வெளியேறு" : "Sign Out"}</span>
            </Button>
          </div>
        </div>
      </header>

      {/* Horizontal Section Navigation: Always visible on mobile/tablet, and also shown on desktop in Focus View so all 5 tabs remain accessible */}
      <nav
        aria-label="Doctor dashboard sections"
        className={cn(
          "border-b border-border bg-card/75 px-4 py-2 overflow-x-auto",
          !isFocusView && "lg:hidden",
        )}
      >
        <div
          className={cn(
            "mx-auto flex items-center gap-1.5 min-w-max",
            isFocusView ? "max-w-5xl" : "max-w-[1440px]",
          )}
        >
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = activeSection === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveSection(item.id)}
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-[8px] px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer",
                  active
                    ? "bg-primary text-primary-foreground"
                    : "text-muted-foreground hover:bg-accent/50 hover:text-foreground",
                )}
              >
                <Icon className="h-3.5 w-3.5" />
                <span>{isTa ? item.taLabel : item.label}</span>
                {typeof item.count === "number" && item.count > 0 && (
                  <span className="tabular-clinical font-mono text-[11px] opacity-85">
                    ({item.count})
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </nav>

      {/* Main 1440px Workspace Canvas: Left Sidebar (248px) + Main Content Viewport */}
      <div
        className={cn(
          "mx-auto flex items-start gap-6 px-4 py-6 sm:px-6",
          isFocusView ? "max-w-5xl" : "max-w-[1440px]",
        )}
      >
        {/* Desktop Sidebar Navigation (Collapsed in Focus View) */}
        {!isFocusView && (
          <aside className="sticky top-22 hidden w-[248px] shrink-0 space-y-5 lg:block">
            <nav
              aria-label="Doctor console navigation"
              className="clinical-hairline-card p-3 space-y-1"
            >
              {navItems.map((item) => {
                const Icon = item.icon;
                const active = activeSection === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setActiveSection(item.id)}
                    className={cn(
                      "flex w-full items-center justify-between gap-2 rounded-[8px] px-3 py-2.5 text-left text-xs font-medium transition-colors whitespace-nowrap",
                      active
                        ? "bg-primary text-primary-foreground"
                        : "text-foreground/85 hover:bg-accent/50 hover:text-foreground",
                    )}
                  >
                    <span className="flex items-center gap-2.5 min-w-0">
                      <Icon className="h-4 w-4 shrink-0" />
                      <span className="truncate">{isTa ? item.taLabel : item.label}</span>
                    </span>
                    {typeof item.count === "number" && item.count > 0 && (
                      <span
                        className={cn(
                          "tabular-clinical font-mono text-[11px] font-semibold",
                          active ? "text-primary-foreground" : "text-primary",
                        )}
                      >
                        {item.count}
                      </span>
                    )}
                  </button>
                );
              })}
            </nav>

            {/* Compact Clinic Session Info Card */}
            <div className="clinical-hairline-card p-4 space-y-2.5 text-xs">
              <p className="font-display text-sm font-bold text-foreground">Sri Homoeo Care</p>
              <p className="text-muted-foreground leading-relaxed">
                BHMS, MSc (Psychology) · Online Classical Homoeopathy Desk
              </p>
              <div className="tabular-clinical space-y-1 border-t border-border pt-2.5 text-[11px] text-muted-foreground">
                <p>Clinic Hours: 6:00 – 8:00 PM IST</p>
                <p>Today&apos;s Date: {todayIst}</p>
                <p>Registered Profiles: {allPatientRecords.length}</p>
              </div>
            </div>
          </aside>
        )}

        {/* Main Clinical Viewport */}
        <main className="min-w-0 flex-1 space-y-6">
          {/* Contextual Breadcrumb Header & View Mode Toggle */}
          <div className="flex flex-col gap-3 border-b border-border pb-4 sm:flex-row sm:items-end sm:justify-between">
            <div className="min-w-0">
              <div className="tabular-clinical flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                <span>Doctor Console / {sectionBreadcrumbs[activeSection]}</span>
                {isFocusView && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="font-semibold text-primary">
                      {isTa ? "கவனப் பார்வை" : "Focus View"}
                    </span>
                  </>
                )}
              </div>
              <h1 className="mt-1 font-display text-2xl font-bold text-foreground">
                {activeSection === "queue"
                  ? isTa
                    ? "இன்றைய மாலை ஆலோசனை வரிசை"
                    : "Evening Clinical Queue"
                  : activeSection === "chart"
                    ? isTa
                      ? "அனைத்து நோயாளிகள் & மருத்துவக் கோப்புகள்"
                      : "All Patients Directory"
                    : activeSection === "refills"
                      ? isTa
                        ? "மறுநிரப்பு கோரிக்கைகள் & அறிவிப்புகள்"
                        : "Refill Requests & Clinical Alerts"
                      : activeSection === "schedule"
                        ? isTa
                          ? "மாலை நேர அட்டவணை & விடுமுறை"
                          : "Evening Schedule & Availability"
                        : isTa
                          ? "மருத்துவர் சுயவிவரம் & அமைப்புகள்"
                          : "Clinician Profile & Preferences"}
              </h1>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              {/* Dashboard View Toggle: Full View (Sidebar & Full Overview) vs Focus View (Compact Distraction-Free) */}
              <div
                role="group"
                aria-label="Dashboard view mode"
                className="inline-flex items-center gap-1 rounded-[8px] border border-border bg-secondary/60 p-1 shrink-0"
              >
                <button
                  type="button"
                  aria-pressed={!isFocusView}
                  onClick={() => handleChangeViewMode("full")}
                  className={cn(
                    "inline-flex items-center gap-1.5 rounded-[6px] px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer",
                    !isFocusView
                      ? "bg-card text-foreground shadow-xs"
                      : "text-muted-foreground hover:text-foreground",
                  )}
                >
                  <LayoutGrid className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
                  <span>{isTa ? "முழுப் பார்வை" : "Full View"}</span>
                </button>
                <button
                  type="button"
                  aria-pressed={isFocusView}
                  onClick={() => handleChangeViewMode("focus")}
                  className={cn(
                    "inline-flex items-center gap-1.5 rounded-[6px] px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer",
                    isFocusView
                      ? "bg-card text-foreground shadow-xs"
                      : "text-muted-foreground hover:text-foreground",
                  )}
                >
                  <Focus className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
                  <span>{isTa ? "கவனப் பார்வை" : "Focus View"}</span>
                </button>
              </div>

              {activeSection === "queue" && (
                <>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      setQueueAlertsEnabled((prev) => {
                        const next = !prev;
                        toast.info(
                          next
                            ? "Live digital queue toast alerts enabled."
                            : "Live digital queue toast alerts muted.",
                        );
                        return next;
                      });
                    }}
                    className="whitespace-nowrap shrink-0"
                  >
                    {queueAlertsEnabled ? (
                      <Bell className="h-3.5 w-3.5 text-primary" />
                    ) : (
                      <BellOff className="h-3.5 w-3.5 text-muted-foreground" />
                    )}
                    <span>{queueAlertsEnabled ? "Queue Alerts: On" : "Queue Alerts: Muted"}</span>
                  </Button>

                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={handleExportTodaysPatientsCsv}
                    className="whitespace-nowrap shrink-0"
                  >
                    <Download className="h-3.5 w-3.5 text-primary" />
                    <span>{isTa ? "இன்றைய CSV" : "Export Today's CSV"}</span>
                  </Button>

                  {!isFocusView && resolvedSelectedPatient && (
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => {
                        setSelectedPatient(resolvedSelectedPatient);
                        setFocusedAppointmentId(
                          resolvedSelectedPatient.appointments[0]?.id ?? null,
                        );
                        enterDedicatedChartPage(resolvedSelectedPatient.id);
                      }}
                      className="whitespace-nowrap shrink-0"
                    >
                      <Stethoscope className="h-3.5 w-3.5 text-primary" />
                      <span>Resume Chart: {resolvedSelectedPatient.fullName}</span>
                    </Button>
                  )}
                </>
              )}
            </div>
          </div>

          {/* Evening Queue Overview: Full View (KPIs + Charts + Pending Consultations + Queue + Refills) vs Focus View (Queue-Only) */}
          {activeSection === "queue" && (
            <>
              {!isFocusView && (
                <>
                  <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                    <div className="clinical-hairline-card p-5">
                      <p className="text-xs font-medium text-muted-foreground">
                        Today&apos;s Evening Roster
                      </p>
                      <p className="tabular-clinical mt-1.5 font-display text-2xl font-bold text-foreground">
                        {todayAppointments.length} / {EVENING_SLOTS.length}
                      </p>
                      <p className="mt-1 text-xs text-muted-foreground">6:00 – 8:00 PM IST slots</p>
                    </div>

                    <div className="clinical-hairline-card p-5">
                      <p className="text-xs font-medium text-muted-foreground">Active Queue</p>
                      <p className="tabular-clinical mt-1.5 font-display text-2xl font-bold text-foreground">
                        {activeQueueCount}
                      </p>
                      <p className="mt-1 text-xs text-primary">Waiting or in consultation</p>
                    </div>

                    <div className="clinical-hairline-card p-5">
                      <p className="text-xs font-medium text-muted-foreground">
                        Pending Refill Alerts
                      </p>
                      <p className="tabular-clinical mt-1.5 font-display text-2xl font-bold text-foreground">
                        {openRefillTickets.length}
                      </p>
                      <button
                        type="button"
                        onClick={() => setActiveSection("refills")}
                        className="mt-1 text-xs font-medium text-primary hover:underline"
                      >
                        {unreadDoctorNotifications.length} unread inbox alerts →
                      </button>
                    </div>

                    <div className="clinical-hairline-card p-5">
                      <p className="text-xs font-medium text-muted-foreground">
                        Completed &amp; Rx Ready
                      </p>
                      <p className="tabular-clinical mt-1.5 font-display text-2xl font-bold text-foreground">
                        {todayClinicalProgress.completed} / {todayAppointments.length}
                      </p>
                      <p className="tabular-clinical mt-1 text-xs text-muted-foreground">
                        {todayClinicalProgress.prescriptionsIssued} digital Rx issued today
                      </p>
                    </div>
                  </div>

                  {/* Clinical Visual Analytics Row: Today's Patient Stats + 7-Day Appointment Trends */}
                  <div className="grid gap-6 xl:grid-cols-2 items-stretch">
                    <TodaysPatientStats
                      appointments={store.appointments}
                      todayDate={todayIst}
                      locale={locale}
                    />
                    <DoctorAppointmentTrends appointments={store.appointments} locale={locale} />
                  </div>

                  {/* Pending Consultations: Urgent & High-Priority Patient Notes for Today */}
                </>
              )}

              {/* Today's Patient Consultation List */}
              <section className="clinical-hairline-card p-5 sm:p-6 space-y-5">
                <div className="flex flex-col gap-1.5 border-b border-border pb-4 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <h2 className="font-display text-lg font-bold text-foreground">
                      {isTa ? "இன்றைய நோயாளிகள் பட்டியல்" : "Today's Patient List"}
                    </h2>
                    <p className="tabular-clinical text-xs text-muted-foreground">
                      {todayIst} · 6:00 – 8:00 PM IST Evening Consultations
                    </p>
                  </div>
                  <span className="tabular-clinical text-xs font-medium text-muted-foreground">
                    {todayAppointments.length} patient{todayAppointments.length === 1 ? "" : "s"}{" "}
                    scheduled today
                  </span>
                </div>

                {todayAppointments.length === 0 ? (
                  <div className="py-12 text-center text-xs text-muted-foreground">
                    <ClipboardList className="mx-auto mb-2.5 h-6 w-6 text-primary/70" />
                    <p className="font-medium text-foreground">
                      {isTa
                        ? "இன்று திட்டமிடப்பட்ட ஆலோசனைகள் எதுவும் இல்லை."
                        : `No patients scheduled for today (${todayIst}).`}
                    </p>
                    <p className="mt-1">
                      Check Schedule &amp; Slots for upcoming evening appointments.
                    </p>
                  </div>
                ) : (
                  <div className="divide-y divide-border">
                    {todayAppointments.map((appt) => {
                      const { allergies, demographicBracket } = evaluateConsultationUrgency(
                        appt,
                        {},
                      );
                      const callAttemptsCount = appt.callAttempts.length;

                      return (
                        <article
                          key={appt.id}
                          className="flex flex-col gap-4 py-4 first:pt-0 last:pb-0 sm:flex-row sm:items-center sm:justify-between"
                        >
                          <div className="flex items-start gap-3.5 min-w-0 flex-1">
                            <PatientAvatarThumb
                              patientId={appt.profileId || appt.patientUserId}
                              fullName={appt.patientName}
                            />

                            <div className="min-w-0 flex-1 space-y-1">
                              <div className="tabular-clinical flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-muted-foreground">
                                <span className="font-mono font-bold text-primary">
                                  {appt.token}
                                </span>
                                <span aria-hidden="true">·</span>
                                <span>
                                  {appt.date} ({formatSlotRange(appt.slotTime)})
                                </span>
                                <span aria-hidden="true">·</span>
                                <span
                                  className={cn(
                                    "font-semibold",
                                    appt.status === "In Consultation"
                                      ? "text-primary"
                                      : appt.status === "Prescription Ready" ||
                                          appt.status === "Completed"
                                        ? "text-success"
                                        : appt.status === "Call Not Answered" ||
                                            appt.status === "No-Show"
                                          ? "text-crimson"
                                          : "text-foreground",
                                  )}
                                >
                                  {appt.status}
                                </span>
                                <span aria-hidden="true">·</span>
                                <span>{getChannelLabel(appt.callChannel)}</span>
                                <span aria-hidden="true">·</span>
                                <span>Attempts: {callAttemptsCount}/2</span>
                              </div>

                              <h3 className="font-display text-base font-bold text-foreground">
                                {appt.patientName}
                              </h3>

                              <p className="tabular-clinical text-xs text-muted-foreground">
                                Age:{" "}
                                <strong className="font-semibold text-foreground">
                                  {appt.patientAge} yrs
                                </strong>{" "}
                                ({demographicBracket}) · Gender:{" "}
                                <strong className="font-semibold text-foreground">
                                  {appt.patientGender}
                                </strong>{" "}
                                · <span className="font-mono">{appt.patientMobile}</span>
                              </p>

                              <p className="text-xs leading-relaxed text-muted-foreground">
                                <strong className="font-medium text-foreground">
                                  Chief Complaint:
                                </strong>{" "}
                                {appt.reason}
                                {appt.symptoms ? ` — ${appt.symptoms}` : ""}
                              </p>

                              {allergies.length > 0 && (
                                <p className="inline-flex items-center gap-1.5 text-xs font-semibold text-crimson">
                                  <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                                  <span>Allergy Alert: {allergies.join(", ")}</span>
                                </p>
                              )}
                            </div>
                          </div>

                          <div className="shrink-0">
                            <Button
                              type="button"
                              size="sm"
                              onClick={() => openPatientChartForAppointment(appt)}
                              className="btn-mayfly h-9 px-3.5 text-xs whitespace-nowrap"
                            >
                              <UserCheck className="h-3.5 w-3.5" />
                              <span>Open Chart &amp; Rx</span>
                            </Button>
                          </div>
                        </article>
                      );
                    })}
                  </div>
                )}
              </section>

              {/* Pending Refill Requests Snapshot right below Evening Queue (Full View only) */}
              {!isFocusView && openRefillTickets.length > 0 && (
                <section className="clinical-hairline-card p-5 sm:p-6 space-y-3">
                  <div className="flex items-center justify-between gap-2 border-b border-border pb-3">
                    <div>
                      <h2 className="font-display text-base font-bold text-foreground">
                        Pending Patient Refill Requests ({openRefillTickets.length})
                      </h2>
                      <p className="text-xs text-muted-foreground">
                        Patients running low on their homoeopathic prescription remedies.
                      </p>
                    </div>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => setActiveSection("refills")}
                      className="whitespace-nowrap"
                    >
                      Open Refill Desk
                    </Button>
                  </div>
                  <div className="divide-y divide-border text-xs">
                    {openRefillTickets.slice(0, 3).map((t) => (
                      <div
                        key={t.id}
                        className="flex flex-col gap-2 py-2.5 sm:flex-row sm:items-center sm:justify-between"
                      >
                        <div className="min-w-0">
                          <span className="font-mono font-semibold text-primary">
                            {t.ticketCode}
                          </span>
                          <span className="mx-1.5 text-muted-foreground">·</span>
                          <span className="font-semibold text-foreground">{t.patientName}</span>
                          <span className="mx-1.5 text-muted-foreground">·</span>
                          <span className="text-muted-foreground">{t.subject}</span>
                        </div>
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          onClick={() => openPatientChartByUserId(t.patientUserId, t.patientName)}
                          className="h-7 px-2.5 text-xs whitespace-nowrap shrink-0"
                        >
                          Review Chart
                        </Button>
                      </div>
                    ))}
                  </div>
                </section>
              )}
            </>
          )}

          {/* 2. PATIENT CHART — COMPLETE ALL-PATIENTS DIRECTORY WITH SHC ID SEARCH */}
          {activeSection === "chart" && (
            <section className="clinical-hairline-card p-5 sm:p-6 space-y-5">
              <div className="flex flex-col gap-3 border-b border-border pb-4 lg:flex-row lg:items-center lg:justify-between">
                <div>
                  <h2 className="font-display text-lg font-bold text-foreground">
                    {isTa
                      ? `அனைத்து நோயாளிகள் பட்டியல் (${allPatientRecords.length})`
                      : `All Registered Patients (${allPatientRecords.length})`}
                  </h2>
                  <p className="mt-0.5 text-xs text-muted-foreground">
                    {isTa
                      ? "SHC ID, டோக்கன், பெயர் அல்லது தொலைபேசி எண் மூலம் தேடி முழு நோயாளி கோப்பையும் திறக்கவும்."
                      : "Search any patient by SHC ID (e.g. SHC-PT-001, SHC-FAM-002, SHC-001), name, or mobile number to open their full Chart & Rx page."}
                  </p>
                </div>

                {/* Dedicated SHC ID & Patient Search Input */}
                <div className="relative w-full lg:w-96 shrink-0">
                  <Search
                    className="pointer-events-none absolute top-2.5 left-3 h-4 w-4 text-primary"
                    aria-hidden="true"
                  />
                  <input
                    type="search"
                    value={patientDirectoryQuery}
                    onChange={(e) => setPatientDirectoryQuery(e.target.value)}
                    placeholder={
                      isTa
                        ? "SHC ID (SHC-PT-001 / SHC-001), பெயர் தேடு..."
                        : "Search by SHC ID (e.g. SHC-PT-001, SHC-001) or name..."
                    }
                    aria-label="Search all patients by SHC ID, visit token, name, or phone"
                    className="h-9 w-full rounded-[8px] border border-input bg-background pr-9 pl-9 text-xs text-foreground placeholder:text-muted-foreground focus:border-primary focus:outline-none"
                  />
                  {patientDirectoryQuery && (
                    <button
                      type="button"
                      onClick={() => setPatientDirectoryQuery("")}
                      aria-label="Clear search"
                      className="absolute top-2 right-2 rounded p-0.5 text-muted-foreground hover:text-foreground cursor-pointer"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              </div>

              <div className="tabular-clinical flex items-center justify-between text-xs text-muted-foreground">
                <span>
                  Showing{" "}
                  <strong className="text-foreground">{filteredPatientDirectory.length}</strong> of{" "}
                  {allPatientRecords.length} patient profile
                  {allPatientRecords.length === 1 ? "" : "s"}
                  {patientDirectoryQuery.trim()
                    ? ` matching "${patientDirectoryQuery.trim()}"`
                    : ""}
                </span>
              </div>

              {filteredPatientDirectory.length === 0 ? (
                <div className="py-12 text-center text-xs text-muted-foreground">
                  <Search className="mx-auto mb-2.5 h-6 w-6 text-primary/70" />
                  <p className="font-medium text-foreground">
                    No patient found matching &ldquo;{patientDirectoryQuery.trim()}&rdquo;.
                  </p>
                  <p className="mt-1">
                    Try searching with an SHC ID like{" "}
                    <span className="font-mono text-primary">SHC-PT-001</span>, a visit token like{" "}
                    <span className="font-mono text-primary">SHC-001</span>, or a patient name.
                  </p>
                </div>
              ) : (
                <div className="divide-y divide-border">
                  {filteredPatientDirectory.map((rec) => {
                    const account = store.users.find((u) => u.id === rec.accountUserId);
                    const dependent = rec.isDependent
                      ? account?.minorProfiles.find((m) => m.id === rec.id)
                      : undefined;
                    const dob = dependent?.dob ?? account?.dob;
                    const ageBracket =
                      rec.age < 18 ? "Pediatric" : rec.age >= 60 ? "Senior" : "Adult";
                    const orderedAppts = [...rec.appointments].sort((a, b) =>
                      `${a.date}T${a.slotTime}`.localeCompare(`${b.date}T${b.slotTime}`),
                    );
                    const firstAppt = orderedAppts[0] ?? null;
                    const latestAppt = orderedAppts[orderedAppts.length - 1] ?? null;

                    const allergySet = new Set<string>();
                    const addAllergy = (raw?: string) => {
                      if (!raw) return;
                      const trimmed = raw.trim();
                      if (
                        !trimmed ||
                        /^(none|no|nil|n\/a|none known|no known allergies)$/i.test(trimmed)
                      ) {
                        return;
                      }
                      for (const token of trimmed.split(/[,;/]+/)) {
                        const clean = token.trim();
                        if (clean && !/^(none|no|nil|n\/a|none known)$/i.test(clean)) {
                          allergySet.add(clean);
                        }
                      }
                    };
                    addAllergy(dependent?.knownAllergies);
                    for (const a of rec.appointments) addAllergy(a.allergies);
                    const allergies = Array.from(allergySet);

                    return (
                      <article
                        key={rec.id}
                        className="flex flex-col gap-4 py-4 first:pt-0 last:pb-0 sm:flex-row sm:items-center sm:justify-between"
                      >
                        <div className="flex items-start gap-3.5 min-w-0 flex-1">
                          <PatientAvatarThumb patientId={rec.id} fullName={rec.fullName} />

                          <div className="min-w-0 flex-1 space-y-1">
                            <div className="tabular-clinical flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-muted-foreground">
                              <span className="font-mono font-bold text-primary">
                                {rec.displayId}
                              </span>
                              {rec.latestToken && (
                                <>
                                  <span aria-hidden="true">·</span>
                                  <span className="font-mono font-semibold text-foreground">
                                    Latest Token: {rec.latestToken}
                                  </span>
                                </>
                              )}
                              <span aria-hidden="true">·</span>
                              <span>
                                {rec.isDependent
                                  ? `Family (${rec.relationship})`
                                  : "Primary Patient"}
                              </span>
                              <span aria-hidden="true">·</span>
                              <span>
                                {rec.appointments.length} visit
                                {rec.appointments.length === 1 ? "" : "s"}
                              </span>
                              <span aria-hidden="true">·</span>
                              <span>{rec.prescriptions.length} Rx</span>
                            </div>

                            <h3 className="font-display text-base font-bold text-foreground">
                              {rec.fullName}
                            </h3>

                            <p className="tabular-clinical text-xs text-muted-foreground">
                              Age:{" "}
                              <strong className="font-semibold text-foreground">
                                {rec.age} yrs
                              </strong>{" "}
                              ({ageBracket}) · Gender:{" "}
                              <strong className="font-semibold text-foreground">
                                {rec.gender}
                              </strong>
                              {dob ? ` · DOB: ${dob}` : ""} ·{" "}
                              <span className="font-mono">{rec.contact}</span> · {rec.email}
                            </p>

                            {latestAppt && (
                              <p className="text-xs leading-relaxed text-muted-foreground">
                                <strong className="font-medium text-foreground">
                                  Latest Complaint ({latestAppt.date}):
                                </strong>{" "}
                                {latestAppt.reason}
                                {firstAppt && firstAppt.id !== latestAppt.id
                                  ? ` · First Visit: ${firstAppt.date}`
                                  : ""}
                              </p>
                            )}

                            {allergies.length > 0 && (
                              <p className="inline-flex items-center gap-1.5 text-xs font-semibold text-crimson">
                                <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                                <span>Allergy Alert: {allergies.join(", ")}</span>
                              </p>
                            )}
                          </div>
                        </div>

                        <div className="shrink-0">
                          <Button
                            type="button"
                            size="sm"
                            onClick={() => {
                              setSelectedPatient(rec);
                              setFocusedAppointmentId(latestAppt?.id ?? null);
                              enterDedicatedChartPage(rec.id);
                            }}
                            className="btn-mayfly h-9 px-3.5 text-xs whitespace-nowrap"
                          >
                            <UserCheck className="h-3.5 w-3.5" />
                            <span>Open Chart &amp; Rx</span>
                          </Button>
                        </div>
                      </article>
                    );
                  })}
                </div>
              )}
            </section>
          )}

          {/* 3. REFILL REQUESTS & CLINICAL ALERTS */}
          {activeSection === "refills" && (
            <DoctorRefillsPanel
              doctor={activeUser}
              locale={locale}
              onOpenPatientChartByUserId={openPatientChartByUserId}
            />
          )}

          {/* 4. EVENING SCHEDULE & AVAILABILITY */}
          {activeSection === "schedule" && (
            <DoctorSchedulePanel
              locale={locale}
              onSelectAppointmentForChart={openPatientChartForAppointment}
            />
          )}

          {/* 5. CLINICIAN PROFILE, CLINICAL EXPORTS & SECURITY */}
          {activeSection === "profile" && (
            <DoctorProfileSettings
              doctor={activeUser}
              locale={locale}
              onChangeLocale={onChangeLocale}
            />
          )}
        </main>
      </div>

      {/* Sign Out Confirmation Dialog to Prevent Accidental Session Closure */}
      <Dialog open={logoutDialogOpen} onOpenChange={setLogoutDialogOpen}>
        <DialogContent className="sm:max-w-md border-border bg-card text-foreground">
          <DialogHeader>
            <DialogTitle className="font-display text-lg font-bold text-foreground">
              {isTa ? "மருத்துவ அமர்வை முடிக்கவா?" : "End Clinical Session?"}
            </DialogTitle>
            <DialogDescription className="text-xs leading-relaxed text-muted-foreground">
              {isTa
                ? "நீங்கள் மருத்துவர் கட்டுப்பாட்டுப் பலகையிலிருந்து வெளியேற உள்ளீர்கள். சேமிக்கப்படாத குறிப்புகள் இருந்தால் முதலில் சேமிக்கவும்."
                : `You are about to sign out of ${activeUser.fullName}'s Clinical Console (Reg. 9496).${
                    activeQueueCount > 0
                      ? ` There ${activeQueueCount === 1 ? "is" : "are"} currently ${activeQueueCount} active patient consultation${activeQueueCount === 1 ? "" : "s"} in the queue.`
                      : ""
                  } Please ensure any open clinical notes or prescriptions have been saved.`}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="mt-2 gap-2 sm:gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setLogoutDialogOpen(false)}
              className="whitespace-nowrap"
            >
              {isTa ? "தொடரவும்" : "Stay Signed In"}
            </Button>
            <Button
              type="button"
              size="sm"
              onClick={() => {
                setLogoutDialogOpen(false);
                onSignOut();
              }}
              className="bg-crimson text-white hover:bg-crimson/90 whitespace-nowrap"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span>{isTa ? "வெளியேறுவதை உறுதி செய்" : "Confirm Sign Out"}</span>
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
