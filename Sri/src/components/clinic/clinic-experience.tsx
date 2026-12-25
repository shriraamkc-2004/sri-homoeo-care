import { useEffect, useState } from "react";
import { toast } from "sonner";
import type { Locale } from "@/lib/i18n";
import { clinicActions, useClinicStore, type UserAccount } from "@/lib/clinic-store";
import { ProfileProvider } from "@/lib/profile-context";
import { PublicWebsite } from "@/components/clinic/public-website";
import { AuthModal } from "@/components/clinic/auth-modal";
import { BookingModal } from "@/components/clinic/booking-modal";
import { BookingFab } from "@/components/clinic/booking-fab";
import { PatientDashboard } from "@/components/clinic/patient-dashboard";
import { DoctorDashboard } from "@/components/clinic/doctor-dashboard";
import { AdminDashboard } from "@/components/clinic/admin-dashboard";
import {
  scheduleConsultationPushReminder,
  startBackgroundConsultationPushService,
} from "@/services/consultation-push-service";
import {
  startBackgroundSmsReminderService,
  triggerAppointmentConfirmationSms,
} from "@/services/sms-booking-service";
import { pullServerClinicState, serverRestoreSession } from "@/services/clinic-sync-service";

function ClinicExperienceInner() {
  const store = useClinicStore();
  const [locale, setLocale] = useState<Locale>("en");
  const [viewMode, setViewMode] = useState<"public" | "workspace">("public");
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authInitialTab, setAuthInitialTab] = useState<"signin" | "signup">("signin");
  const [bookingModalOpen, setBookingModalOpen] = useState(false);
  const [doctorInAdminVault, setDoctorInAdminVault] = useState(false);

  // Hydrate saved locale after mount so SSR and initial client render always match
  useEffect(() => {
    try {
      const saved = window.localStorage.getItem("shc_locale");
      if (saved === "ta") {
        setLocale("ta");
        document.documentElement.lang = "ta";
      } else {
        document.documentElement.lang = "en";
      }
    } catch {
      // Ignore storage access errors
    }
  }, []);

  // Restore active HttpOnly server session seamlessly across page reloads
  useEffect(() => {
    let cancelled = false;
    void serverRestoreSession().then(async (res) => {
      if (cancelled || !res.ok || !res.authenticated || !res.session) return;
      const pulled = await pullServerClinicState();
      if (cancelled) return;
      clinicActions.hydrateFromServer(
        pulled.ok && pulled.state ? pulled.state : {},
        res.user ?? undefined,
        true,
      );
      const existing = clinicActions.getState().users.find((u) => u.id === res.session!.userId);
      if (existing) {
        clinicActions.completeSignIn(existing.id, true);
      }
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const handleChangeLocale = (nextLocale: Locale) => {
    setLocale(nextLocale);
    if (typeof window !== "undefined") {
      try {
        window.localStorage.setItem("shc_locale", nextLocale);
      } catch {
        // Ignore storage access errors
      }
      document.documentElement.lang = nextLocale;
    }
  };

  const activeUser: UserAccount | null =
    store.users.find((u) => u.id === store.activeUserId) ?? null;

  // Keep 30-minute consultation push reminder background service active across the entire signed-in session
  useEffect(() => {
    if (!activeUser || activeUser.role !== "patient") return;
    return startBackgroundConsultationPushService(activeUser.id, () =>
      clinicActions
        .getState()
        .appointments.filter(
          (a) =>
            a.patientUserId === activeUser.id &&
            (a.status === "Booked" ||
              a.status === "Waiting" ||
              a.status === "In Consultation" ||
              a.status === "Rescheduled"),
        ),
    );
  }, [activeUser?.id, activeUser?.role, store.appointments.length]);

  // Run automated pre-consultation SMS appointment reminder scheduler in the background
  useEffect(() => {
    if (!activeUser) return;
    return startBackgroundSmsReminderService(
      () => clinicActions.getState().appointments,
      () => clinicActions.getState().smsAutomation,
    );
  }, [activeUser]);

  // 10-second background bidirectional sync & focus refresh so Web and Android APK stay strictly consistent
  useEffect(() => {
    if (!activeUser || typeof window === "undefined") return;
    let cancelled = false;

    const refreshFromServer = async (onlyIfChanged: boolean) => {
      if (cancelled || document.visibilityState === "hidden") return;
      const pulled = await pullServerClinicState(onlyIfChanged);
      if (cancelled || !pulled.ok || !pulled.changed || !pulled.state) return;
      clinicActions.hydrateFromServer(pulled.state, undefined, pulled.authenticated);
    };

    const intervalId = window.setInterval(() => {
      void refreshFromServer(true);
    }, 10_000);

    const handleResume = () => {
      if (document.visibilityState === "visible") {
        void refreshFromServer(true);
      }
    };
    window.addEventListener("focus", handleResume);
    document.addEventListener("visibilitychange", handleResume);

    return () => {
      cancelled = true;
      window.clearInterval(intervalId);
      window.removeEventListener("focus", handleResume);
      document.removeEventListener("visibilitychange", handleResume);
    };
  }, [activeUser?.id]);

  const handleOpenAuth = (tab: "signin" | "signup") => {
    setAuthInitialTab(tab);
    setAuthModalOpen(true);
  };

  const handleAuthenticated = (user: UserAccount) => {
    setAuthModalOpen(false);
    setDoctorInAdminVault(false);
    if (user.preferredLanguage === "en" || user.preferredLanguage === "ta") {
      handleChangeLocale(user.preferredLanguage);
    }
    toast.success(
      user.preferredLanguage === "ta"
        ? `வரவேற்கிறோம், ${user.fullName}!`
        : `Welcome, ${user.fullName}`,
    );
    setViewMode("workspace");
  };

  const handleSignOut = () => {
    clinicActions.signOut();
    setDoctorInAdminVault(false);
    setViewMode("public");
    toast.info(locale === "ta" ? "வெளியேறிவிட்டீர்கள்." : "Signed out cleanly.");
  };

  return (
    <>
      {viewMode === "workspace" && activeUser ? (
        activeUser.role === "patient" ? (
          <PatientDashboard
            activeUser={activeUser}
            locale={locale}
            onChangeLocale={handleChangeLocale}
            onOpenBooking={() => setBookingModalOpen(true)}
            onReturnToWebsite={() => setViewMode("public")}
            onSignOut={handleSignOut}
          />
        ) : activeUser.role === "doctor" ? (
          doctorInAdminVault ? (
            <AdminDashboard
              activeUser={activeUser}
              locale={locale}
              onChangeLocale={handleChangeLocale}
              onReturnToWebsite={() => setViewMode("public")}
              onSignOut={handleSignOut}
              initialSection="feedback"
              onSwitchToDoctorConsole={() => setDoctorInAdminVault(false)}
            />
          ) : (
            <DoctorDashboard
              activeUser={activeUser}
              locale={locale}
              onChangeLocale={handleChangeLocale}
              onReturnToWebsite={() => setViewMode("public")}
              onSignOut={handleSignOut}
              onOpenAdminFeedbackVault={() => setDoctorInAdminVault(true)}
            />
          )
        ) : (
          <AdminDashboard
            activeUser={activeUser}
            locale={locale}
            onChangeLocale={handleChangeLocale}
            onReturnToWebsite={() => setViewMode("public")}
            onSignOut={handleSignOut}
          />
        )
      ) : (
        <PublicWebsite
          locale={locale}
          onChangeLocale={handleChangeLocale}
          activeUser={activeUser}
          onOpenAuth={handleOpenAuth}
          onOpenBooking={() => setBookingModalOpen(true)}
          onOpenWorkspace={() => setViewMode("workspace")}
          onSignOut={handleSignOut}
        />
      )}

      {/* Persistent Global Instant Booking FAB (shown on public website; hidden in dashboard workspace) */}
      <BookingFab
        locale={locale}
        hidden={bookingModalOpen || authModalOpen || viewMode === "workspace"}
        onClick={() => setBookingModalOpen(true)}
      />

      <AuthModal
        open={authModalOpen}
        initialTab={authInitialTab}
        onClose={() => setAuthModalOpen(false)}
        onAuthenticated={handleAuthenticated}
      />

      <BookingModal
        open={bookingModalOpen}
        activeUser={activeUser}
        onClose={() => setBookingModalOpen(false)}
        onOpenWorkspace={() => {
          setBookingModalOpen(false);
          if (activeUser) setViewMode("workspace");
        }}
        onRequireSignIn={() => {
          setBookingModalOpen(false);
          handleOpenAuth("signin");
        }}
        onBookingComplete={(appt) => {
          void scheduleConsultationPushReminder(appt);
          void triggerAppointmentConfirmationSms(appt);
          toast.success(
            `Token ${appt.token} confirmed for ${appt.date} · 30-min push reminder & SMS confirmation triggered!`,
          );
        }}
      />
    </>
  );
}

export default function ClinicExperience() {
  return (
    <ProfileProvider>
      <ClinicExperienceInner />
    </ProfileProvider>
  );
}
