import { clinicActions, formatSlotRange, type AppointmentEntity } from "@/lib/clinic-store";
import { getServerAuthHeaders } from "@/services/clinic-sync-service";

export type PushPermissionState = "granted" | "denied" | "default" | "unsupported";

export interface ClientScheduledReminder {
  id: string;
  appointmentId: string;
  userId: string;
  profileId: string;
  patientName: string;
  token: string;
  date: string;
  slotTime: string;
  callChannel: AppointmentEntity["callChannel"];
  minutesBefore: number;
  consultationAtIso: string;
  notifyAtIso: string;
  status: "scheduled" | "dispatched" | "cancelled" | "expired";
  title: string;
  body: string;
  backendSynced: boolean;
  dispatchedAt?: string | undefined;
}

const REMINDER_STORAGE_KEY = "shc_push_reminders_v1";
const LEAD_TIME_MINUTES = 30;
const LEAD_TIME_MS = LEAD_TIME_MINUTES * 60 * 1000;
const HEARTBEAT_INTERVAL_MS = 60_000;

const CHANNEL_LABELS: Record<AppointmentEntity["callChannel"], string> = {
  whatsapp_video: "WhatsApp Video",
  whatsapp_voice: "WhatsApp Voice",
  cellular_phone: "Phone Call",
};

function readLocalReminders(): Record<string, ClientScheduledReminder> {
  if (typeof window === "undefined") return {};
  try {
    const raw = window.localStorage.getItem(REMINDER_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, ClientScheduledReminder>;
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return {};
  }
}

function writeLocalReminders(map: Record<string, ClientScheduledReminder>) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(REMINDER_STORAGE_KEY, JSON.stringify(map));
  } catch {
    // Ignore storage quota errors
  }
}

function urlBase64ToUint8Array(base64String: string): Uint8Array<ArrayBuffer> {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");
  const rawData = window.atob(base64);
  const outputBuffer = new ArrayBuffer(rawData.length);
  const outputArray = new Uint8Array(outputBuffer);
  for (let i = 0; i < rawData.length; ++i) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

function detectDeviceLabel(): string {
  if (typeof navigator === "undefined") return "Mobile Device";
  const ua = navigator.userAgent;
  if (/android/i.test(ua)) return "Android Mobile Browser";
  if (/iphone|ipad|ipod/i.test(ua)) return "iOS Mobile Safari / PWA";
  if (/macintosh/i.test(ua)) return "macOS Browser";
  if (/windows/i.test(ua)) return "Windows Browser";
  return "Web Browser Device";
}

function isUpcomingConsultation(appt: AppointmentEntity): boolean {
  return (
    appt.status === "Booked" ||
    appt.status === "Waiting" ||
    appt.status === "Rescheduled" ||
    appt.status === "In Consultation"
  );
}

/**
 * Background service layer coordinating 30-minute pre-consultation push notifications.
 * Bridges browser Service Worker Web Push, `/api/push/*` backend scheduler endpoints,
 * and the existing `clinic-store` patient notification infrastructure.
 */
export class ConsultationPushBackgroundService {
  private readonly activeTimers = new Map<string, number>();
  private readonly firedReminderIds = new Set<string>();

  getPermissionState(): PushPermissionState {
    if (typeof window === "undefined" || !("Notification" in window)) {
      return "unsupported";
    }
    return Notification.permission as PushPermissionState;
  }

  isSupported(): boolean {
    if (typeof window === "undefined") return false;
    return "Notification" in window && "serviceWorker" in navigator;
  }

  async registerServiceWorker(): Promise<ServiceWorkerRegistration | null> {
    if (typeof window === "undefined" || !("serviceWorker" in navigator)) return null;
    try {
      const registration = await navigator.serviceWorker.register("/sw-push.js", { scope: "/" });
      await navigator.serviceWorker.ready;
      return registration;
    } catch {
      return null;
    }
  }

  async requestDevicePermission(userId: string): Promise<{
    ok: boolean;
    permission: PushPermissionState;
    channel: "web_push" | "service_worker_local";
    vapidConfigured: boolean;
    message: string;
  }> {
    if (typeof window === "undefined" || !("Notification" in window)) {
      return {
        ok: false,
        permission: "unsupported",
        channel: "service_worker_local",
        vapidConfigured: false,
        message:
          "Push notifications are not supported by this browser. In-app alerts remain active.",
      };
    }

    let permission: NotificationPermission = Notification.permission;
    if (permission === "default") {
      permission = await Notification.requestPermission();
    }

    if (permission !== "granted") {
      clinicActions.updateNotificationPrefs(userId, { push: false });
      return {
        ok: false,
        permission: permission as PushPermissionState,
        channel: "service_worker_local",
        vapidConfigured: false,
        message:
          permission === "denied"
            ? "Browser notifications are blocked. Allow notifications in site settings to enable 30-min mobile alerts."
            : "Notification permission was dismissed.",
      };
    }

    const registration = await this.registerServiceWorker();
    let vapidConfigured = false;
    let vapidPublicKey: string | null = null;

    try {
      const configRes = await fetch(`/api/push/subscribe?userId=${encodeURIComponent(userId)}`, {
        method: "GET",
        credentials: "same-origin",
        headers: getServerAuthHeaders(false),
      });
      if (configRes.ok) {
        const cfg = (await configRes.json()) as {
          vapidConfigured?: boolean;
          vapidPublicKey?: string | null;
        };
        vapidConfigured = Boolean(cfg.vapidConfigured);
        vapidPublicKey = cfg.vapidPublicKey ?? null;
      }
    } catch {
      // Proceed with Service Worker notification channel
    }

    let channel: "web_push" | "service_worker_local" = "service_worker_local";
    let subscriptionPayload:
      { endpoint: string; keys: { p256dh: string; auth: string } } | undefined;

    if (registration && "pushManager" in registration && vapidConfigured && vapidPublicKey) {
      try {
        let existingSub = await registration.pushManager.getSubscription();
        if (!existingSub) {
          existingSub = await registration.pushManager.subscribe({
            userVisibleOnly: true,
            applicationServerKey: urlBase64ToUint8Array(vapidPublicKey),
          });
        }
        const json = existingSub.toJSON();
        const p256dhKey = json.keys?.["p256dh"];
        const authKey = json.keys?.["auth"];
        if (json.endpoint && p256dhKey && authKey) {
          subscriptionPayload = {
            endpoint: json.endpoint,
            keys: { p256dh: p256dhKey, auth: authKey },
          };
          channel = "web_push";
        }
      } catch {
        channel = "service_worker_local";
      }
    }

    try {
      await fetch("/api/push/subscribe", {
        method: "POST",
        credentials: "same-origin",
        headers: getServerAuthHeaders(true),
        body: JSON.stringify({
          userId,
          deviceLabel: detectDeviceLabel(),
          channel,
          ...(subscriptionPayload ? { subscription: subscriptionPayload } : {}),
        }),
      });
    } catch {
      // Non-fatal: local Service Worker alerts remain active
    }

    clinicActions.updateNotificationPrefs(userId, { push: true });
    return {
      ok: true,
      permission: "granted",
      channel,
      vapidConfigured,
      message:
        channel === "web_push"
          ? "Mobile Web Push enabled. You will be alerted 30 minutes before every consultation."
          : "Mobile alerts enabled on this device. 30-minute reminders will trigger via Service Worker & Patient Portal.",
    };
  }

  private async displayDeviceNotification(
    title: string,
    body: string,
    tag: string,
  ): Promise<boolean> {
    if (typeof window === "undefined" || !("Notification" in window)) return false;
    if (Notification.permission !== "granted") return false;

    try {
      if ("serviceWorker" in navigator) {
        const reg =
          (await navigator.serviceWorker.getRegistration("/")) ??
          (await this.registerServiceWorker());
        if (reg) {
          if (reg.active) {
            reg.active.postMessage({
              type: "SHOW_CONSULTATION_REMINDER",
              title,
              body,
              tag,
            });
            return true;
          }
          await reg.showNotification(title, {
            body,
            icon: "/sri-homeo-care-logo.png",
            badge: "/favicon.png",
            tag,
          });
          return true;
        }
      }
      new Notification(title, {
        body,
        icon: "/sri-homeo-care-logo.png",
        tag,
      });
      return true;
    } catch {
      return false;
    }
  }

  private clearTimer(appointmentId: string) {
    const existing = this.activeTimers.get(appointmentId);
    if (existing !== undefined && typeof window !== "undefined") {
      window.clearTimeout(existing);
      this.activeTimers.delete(appointmentId);
    }
  }

  private buildReminder(appt: AppointmentEntity): ClientScheduledReminder {
    const consultMs = new Date(`${appt.date}T${appt.slotTime}:00+05:30`).getTime();
    const notifyMs = consultMs - LEAD_TIME_MS;
    const nowMs = Date.now();
    const channelLabel = CHANNEL_LABELS[appt.callChannel];

    let status: ClientScheduledReminder["status"] = "scheduled";
    if (Number.isNaN(consultMs) || consultMs <= nowMs) {
      status = "expired";
    } else if (notifyMs <= nowMs) {
      status = "dispatched";
    }

    return {
      id: `rem-30m-${appt.id}`,
      appointmentId: appt.id,
      userId: appt.patientUserId,
      profileId: appt.profileId,
      patientName: appt.patientName,
      token: appt.token,
      date: appt.date,
      slotTime: appt.slotTime,
      callChannel: appt.callChannel,
      minutesBefore: LEAD_TIME_MINUTES,
      consultationAtIso: Number.isNaN(consultMs)
        ? new Date(nowMs).toISOString()
        : new Date(consultMs).toISOString(),
      notifyAtIso: Number.isNaN(notifyMs)
        ? new Date(nowMs).toISOString()
        : new Date(notifyMs).toISOString(),
      status,
      title: `Consultation in 30 mins · ${appt.token}`,
      body: `${appt.patientName}: Your ${channelLabel} consultation with Dr. Sriindhuja C starts at ${formatSlotRange(appt.slotTime)} (${appt.date}).`,
      backendSynced: false,
    };
  }

  private dispatchOnce(reminder: ClientScheduledReminder) {
    if (this.firedReminderIds.has(reminder.id)) return;
    this.firedReminderIds.add(reminder.id);

    void (async () => {
      const deliveredViaOs = await this.displayDeviceNotification(
        reminder.title,
        reminder.body,
        reminder.id,
      );

      // Integrate directly into the existing clinic notification feed
      clinicActions.pushConsultationReminderNotification({
        userId: reminder.userId,
        title: reminder.title,
        message: reminder.body,
        channelUsed: deliveredViaOs ? "Mobile Push + In-App" : "In-App Reminder",
      });

      const map = readLocalReminders();
      const existing = map[reminder.appointmentId];
      if (existing) {
        map[reminder.appointmentId] = {
          ...existing,
          status: "dispatched",
          dispatchedAt: new Date().toISOString(),
        };
        writeLocalReminders(map);
      }
    })();
  }

  private armTimer(reminder: ClientScheduledReminder) {
    if (typeof window === "undefined") return;
    this.clearTimer(reminder.appointmentId);

    const nowMs = Date.now();
    const consultMs = new Date(reminder.consultationAtIso).getTime();
    const notifyMs = new Date(reminder.notifyAtIso).getTime();

    if (
      reminder.status === "dispatched" &&
      !reminder.dispatchedAt &&
      !Number.isNaN(consultMs) &&
      consultMs > nowMs &&
      notifyMs <= nowMs
    ) {
      this.dispatchOnce(reminder);
      return;
    }

    if (reminder.status !== "scheduled") return;

    const delayMs = notifyMs - nowMs;
    if (delayMs <= 0) {
      if (!Number.isNaN(consultMs) && consultMs > nowMs) {
        this.dispatchOnce(reminder);
      }
      return;
    }
    if (delayMs > 2_147_483_640) return;

    const timerId = window.setTimeout(() => {
      this.activeTimers.delete(reminder.appointmentId);
      this.dispatchOnce(reminder);
    }, delayMs);

    this.activeTimers.set(reminder.appointmentId, timerId);
  }

  async scheduleForAppointment(appt: AppointmentEntity): Promise<ClientScheduledReminder> {
    let reminder = this.buildReminder(appt);

    try {
      const res = await fetch("/api/push/schedule", {
        method: "POST",
        credentials: "same-origin",
        headers: getServerAuthHeaders(true),
        body: JSON.stringify({
          action: "schedule",
          appointmentId: appt.id,
          userId: appt.patientUserId,
          profileId: appt.profileId,
          patientName: appt.patientName,
          token: appt.token,
          date: appt.date,
          slotTime: appt.slotTime,
          callChannel: appt.callChannel,
        }),
      });
      if (res.ok) {
        const data = (await res.json()) as { reminder?: ClientScheduledReminder };
        if (data.reminder) {
          reminder = { ...data.reminder, backendSynced: true };
        }
      }
    } catch {
      // Offline-resilient: retain local scheduled reminder
    }

    const all = readLocalReminders();
    const prevDispatchedAt = all[appt.id]?.dispatchedAt;
    all[appt.id] = {
      ...reminder,
      ...(prevDispatchedAt ? { dispatchedAt: prevDispatchedAt } : {}),
    };
    writeLocalReminders(all);
    this.armTimer(all[appt.id]!);
    return all[appt.id]!;
  }

  async cancelForAppointment(appointmentId: string, userId: string): Promise<void> {
    this.clearTimer(appointmentId);

    const all = readLocalReminders();
    if (all[appointmentId]) {
      all[appointmentId] = { ...all[appointmentId], status: "cancelled" };
      writeLocalReminders(all);
    }

    try {
      await fetch("/api/push/schedule", {
        method: "POST",
        credentials: "same-origin",
        headers: getServerAuthHeaders(true),
        body: JSON.stringify({
          action: "cancel",
          appointmentId,
          userId,
        }),
      });
    } catch {
      // Non-fatal offline cancellation
    }
  }

  async syncUpcoming(appointments: AppointmentEntity[]): Promise<ClientScheduledReminder[]> {
    const active = appointments.filter(isUpcomingConsultation);
    const results: ClientScheduledReminder[] = [];
    for (const appt of active) {
      const scheduled = await this.scheduleForAppointment(appt);
      results.push(scheduled);
    }
    return results.sort((a, b) => a.notifyAtIso.localeCompare(b.notifyAtIso));
  }

  listScheduled(userId: string, profileId?: string | null): ClientScheduledReminder[] {
    const map = readLocalReminders();
    return Object.values(map)
      .filter((r) => {
        if (r.userId !== userId) return false;
        if (r.status === "cancelled") return false;
        if (profileId && r.profileId !== profileId) return false;
        return true;
      })
      .sort((a, b) => a.notifyAtIso.localeCompare(b.notifyAtIso));
  }

  async dispatchTestPreview(
    userId: string,
    appt?: AppointmentEntity | null,
  ): Promise<{ ok: boolean; deliveredOsPush: boolean; message: string }> {
    const token = appt?.token ?? "SHC-001";
    const patientName = appt?.patientName ?? "Patient";
    const slotLabel = appt ? formatSlotRange(appt.slotTime) : "6:30 – 6:45 PM IST";
    const title = `30-Min Consultation Reminder · ${token}`;
    const body = `${patientName}: Your online consultation with Dr. Sriindhuja C starts in 30 minutes (${slotLabel}). Keep WhatsApp/Phone ready.`;

    try {
      await fetch("/api/push/test", {
        method: "POST",
        credentials: "same-origin",
        headers: getServerAuthHeaders(true),
        body: JSON.stringify({ userId, token, patientName, slotLabel }),
      });
    } catch {
      // Continue with local Service Worker & in-app delivery
    }

    const deliveredOsPush = await this.displayDeviceNotification(
      title,
      body,
      `shc-test-${Date.now()}`,
    );

    clinicActions.pushConsultationReminderNotification({
      userId,
      title,
      message: body,
      channelUsed: deliveredOsPush ? "Mobile Push + In-App" : "In-App Alert",
    });

    return {
      ok: true,
      deliveredOsPush,
      message: deliveredOsPush
        ? "Test mobile push alert dispatched via Service Worker and logged in Notifications."
        : "Test alert logged in your Patient Portal Notifications (enable browser permission for mobile banner alerts).",
    };
  }

  /**
   * Starts the background runner for a signed-in patient session.
   * Reconciles upcoming consultations every 60 seconds, on tab visibility regain,
   * and when network connectivity returns, ensuring 30-minute reminders dispatch reliably.
   */
  startSessionBackgroundRunner(
    userId: string,
    getUpcomingAppointments: () => AppointmentEntity[],
  ): () => void {
    if (typeof window === "undefined") return () => {};

    let stopped = false;

    const runSyncCycle = async () => {
      if (stopped) return;
      const upcoming = getUpcomingAppointments();
      if (upcoming.length > 0) {
        await this.syncUpcoming(upcoming);
      }

      try {
        const res = await fetch(`/api/push/schedule?userId=${encodeURIComponent(userId)}`, {
          method: "GET",
          credentials: "same-origin",
          headers: getServerAuthHeaders(false),
        });
        if (!res.ok || stopped) return;
        const payload = (await res.json()) as {
          reminders?: Array<Omit<ClientScheduledReminder, "backendSynced">>;
        };
        if (!Array.isArray(payload.reminders)) return;

        const localMap = readLocalReminders();
        let mutated = false;
        for (const remote of payload.reminders) {
          if (remote.status === "cancelled") continue;
          const merged: ClientScheduledReminder = {
            ...remote,
            backendSynced: true,
            dispatchedAt: localMap[remote.appointmentId]?.dispatchedAt ?? remote.dispatchedAt,
          };
          localMap[remote.appointmentId] = merged;
          mutated = true;
          this.armTimer(merged);
        }
        if (mutated) {
          writeLocalReminders(localMap);
        }
      } catch {
        // Offline-tolerant: local timers continue running
      }
    };

    const handleVisibilityOrOnline = () => {
      if (document.visibilityState === "visible") {
        void runSyncCycle();
      }
    };

    void this.registerServiceWorker();
    void runSyncCycle();

    const intervalId = window.setInterval(() => {
      void runSyncCycle();
    }, HEARTBEAT_INTERVAL_MS);

    document.addEventListener("visibilitychange", handleVisibilityOrOnline);
    window.addEventListener("online", handleVisibilityOrOnline);

    return () => {
      stopped = true;
      window.clearInterval(intervalId);
      document.removeEventListener("visibilitychange", handleVisibilityOrOnline);
      window.removeEventListener("online", handleVisibilityOrOnline);
    };
  }
}

export const consultationPushService = new ConsultationPushBackgroundService();

export const getBrowserNotificationPermission = () => consultationPushService.getPermissionState();
export const isPushSupportedOnDevice = () => consultationPushService.isSupported();
export const registerPushServiceWorker = () => consultationPushService.registerServiceWorker();
export const requestMobilePushPermission = (userId: string) =>
  consultationPushService.requestDevicePermission(userId);
export const scheduleConsultationPushReminder = (appt: AppointmentEntity) =>
  consultationPushService.scheduleForAppointment(appt);
export const cancelConsultationPushReminder = (appointmentId: string, userId: string) =>
  consultationPushService.cancelForAppointment(appointmentId, userId);
export const syncUpcomingConsultationReminders = (appointments: AppointmentEntity[]) =>
  consultationPushService.syncUpcoming(appointments);
export const loadLocalScheduledReminders = (userId: string, profileId?: string | null) =>
  consultationPushService.listScheduled(userId, profileId);
export const sendInstantReminderPreview = (userId: string, appt?: AppointmentEntity | null) =>
  consultationPushService.dispatchTestPreview(userId, appt);
export const startBackgroundConsultationPushService = (
  userId: string,
  getUpcomingAppointments: () => AppointmentEntity[],
) => consultationPushService.startSessionBackgroundRunner(userId, getUpcomingAppointments);
