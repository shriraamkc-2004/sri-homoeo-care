export interface StoredPushSubscription {
  id: string;
  userId: string;
  deviceLabel: string;
  channel: "web_push" | "service_worker_local";
  endpoint?: string | undefined;
  keys?:
    | {
        p256dh: string;
        auth: string;
      }
    | undefined;
  registeredAt: string;
  lastActiveAt: string;
}

export type ScheduledReminderStatus = "scheduled" | "dispatched" | "cancelled" | "expired";

export interface ScheduledPushReminder {
  id: string;
  appointmentId: string;
  userId: string;
  profileId: string;
  patientName: string;
  token: string;
  date: string; // YYYY-MM-DD (IST)
  slotTime: string; // HH:MM (IST)
  callChannel: "whatsapp_video" | "whatsapp_voice" | "cellular_phone";
  minutesBefore: number;
  consultationAtIso: string;
  notifyAtIso: string;
  status: ScheduledReminderStatus;
  title: string;
  body: string;
  createdAt: string;
  updatedAt: string;
  dispatchedAt?: string | undefined;
}

interface SchedulerGlobals {
  __shcPushSubscriptions?: Map<string, StoredPushSubscription[]>;
  __shcPushReminders?: Map<string, ScheduledPushReminder>;
  __shcPushTimers?: Map<string, ReturnType<typeof setTimeout>>;
}

const g = globalThis as unknown as SchedulerGlobals;
const subscriptionsByUser = (g.__shcPushSubscriptions ??= new Map<
  string,
  StoredPushSubscription[]
>());
const remindersByAppt = (g.__shcPushReminders ??= new Map<string, ScheduledPushReminder>());
const timersByAppt = (g.__shcPushTimers ??= new Map<string, ReturnType<typeof setTimeout>>());

const CHANNEL_DISPLAY: Record<ScheduledPushReminder["callChannel"], string> = {
  whatsapp_video: "WhatsApp Video",
  whatsapp_voice: "WhatsApp Voice",
  cellular_phone: "Phone Call",
};

const MAX_TIMEOUT_MS = 2_147_483_640; // ~24.8 days safe setTimeout ceiling
const THIRTY_MINUTES_MS = 30 * 60 * 1000;

function stableFingerprint(input: string): string {
  let h1 = 0xdeadbeef ^ input.length;
  let h2 = 0x41c6ce57 ^ input.length;
  for (let i = 0; i < input.length; i++) {
    const ch = input.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return `${(h2 >>> 0).toString(16).padStart(8, "0")}${(h1 >>> 0).toString(16).padStart(8, "0")}`.slice(
    0,
    12,
  );
}

/**
 * Validate Web Push subscription endpoint URL against SSRF / private IP / loopback targets.
 */
export function isSafePushEndpoint(rawUrl: string): boolean {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    return false;
  }

  if (parsed.protocol !== "https:") return false;
  if (parsed.username || parsed.password) return false;

  const host = parsed.hostname.toLowerCase();
  if (
    host === "localhost" ||
    host === "127.0.0.1" ||
    host === "0.0.0.0" ||
    host === "::1" ||
    host === "[::1]" ||
    host.endsWith(".local") ||
    host.endsWith(".internal")
  ) {
    return false;
  }

  // Block RFC1918, loopback, and link-local IPv4 ranges
  const ipv4Match = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(host);
  if (ipv4Match) {
    const a = Number(ipv4Match[1]);
    const b = Number(ipv4Match[2]);
    if (
      a === 10 ||
      a === 127 ||
      a === 0 ||
      (a === 169 && b === 254) ||
      (a === 172 && b >= 16 && b <= 31) ||
      (a === 192 && b === 168)
    ) {
      return false;
    }
  }

  return true;
}

/**
 * Verify request Origin / X-Requested-With on state-changing push API routes.
 */
export function verifySameOriginRequest(request: Request): boolean {
  const customHeader = request.headers.get("x-requested-with");
  if (customHeader === "sri-homoeo-care") return true;

  const origin = request.headers.get("origin");
  if (!origin) return true;

  const host = request.headers.get("x-forwarded-host") ?? request.headers.get("host");
  if (!host) return false;
  try {
    return new URL(origin).host === host;
  } catch {
    return false;
  }
}

export function getVapidPublicConfig(): { configured: boolean; publicKey: string | null } {
  const env = typeof process !== "undefined" ? process.env : undefined;
  const publicKey = env?.["VAPID_PUBLIC_KEY"]?.trim() || null;
  const privateKey = env?.["VAPID_PRIVATE_KEY"]?.trim() || null;
  return {
    configured: Boolean(publicKey && privateKey),
    publicKey,
  };
}

export function upsertUserPushSubscription(input: {
  userId: string;
  deviceLabel: string;
  channel: "web_push" | "service_worker_local";
  endpoint?: string | undefined;
  keys?: { p256dh: string; auth: string } | undefined;
}): StoredPushSubscription {
  const nowIso = new Date().toISOString();
  const existing = subscriptionsByUser.get(input.userId) ?? [];

  const fingerprint = stableFingerprint(`${input.userId}:${input.endpoint ?? input.deviceLabel}`);
  const subId = `push-sub-${fingerprint}`;

  const nextSub: StoredPushSubscription = {
    id: subId,
    userId: input.userId,
    deviceLabel: input.deviceLabel,
    channel: input.channel,
    endpoint: input.endpoint,
    keys: input.keys,
    registeredAt: existing.find((s) => s.id === subId)?.registeredAt ?? nowIso,
    lastActiveAt: nowIso,
  };

  const filtered = existing.filter((s) => s.id !== subId).slice(0, 4);
  subscriptionsByUser.set(input.userId, [nextSub, ...filtered]);
  return nextSub;
}

export function listUserPushSubscriptions(userId: string): Omit<StoredPushSubscription, "keys">[] {
  const subs = subscriptionsByUser.get(userId) ?? [];
  return subs.map(({ keys: _keys, ...publicFields }) => publicFields);
}

function clearTimer(appointmentId: string) {
  const timer = timersByAppt.get(appointmentId);
  if (timer) {
    clearTimeout(timer);
    timersByAppt.delete(appointmentId);
  }
}

function dispatchScheduledReminder(appointmentId: string) {
  const reminder = remindersByAppt.get(appointmentId);
  if (!reminder || reminder.status !== "scheduled") return;

  const updated: ScheduledPushReminder = {
    ...reminder,
    status: "dispatched",
    dispatchedAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };
  remindersByAppt.set(appointmentId, updated);
  clearTimer(appointmentId);
}

export function scheduleReminderJob(input: {
  appointmentId: string;
  userId: string;
  profileId: string;
  patientName: string;
  token: string;
  date: string;
  slotTime: string;
  callChannel: "whatsapp_video" | "whatsapp_voice" | "cellular_phone";
}): ScheduledPushReminder {
  clearTimer(input.appointmentId);

  const nowMs = Date.now();
  const nowIso = new Date(nowMs).toISOString();
  const consultMs = new Date(`${input.date}T${input.slotTime}:00+05:30`).getTime();
  const notifyMs = consultMs - THIRTY_MINUTES_MS;
  const channelLabel = CHANNEL_DISPLAY[input.callChannel];

  let status: ScheduledReminderStatus = "scheduled";
  let dispatchedAt: string | undefined;

  if (Number.isNaN(consultMs) || consultMs <= nowMs) {
    status = "expired";
  } else if (notifyMs <= nowMs) {
    status = "dispatched";
    dispatchedAt = nowIso;
  }

  const reminder: ScheduledPushReminder = {
    id: `rem-30m-${input.appointmentId}`,
    appointmentId: input.appointmentId,
    userId: input.userId,
    profileId: input.profileId,
    patientName: input.patientName,
    token: input.token,
    date: input.date,
    slotTime: input.slotTime,
    callChannel: input.callChannel,
    minutesBefore: 30,
    consultationAtIso: Number.isNaN(consultMs) ? nowIso : new Date(consultMs).toISOString(),
    notifyAtIso: Number.isNaN(notifyMs) ? nowIso : new Date(notifyMs).toISOString(),
    status,
    title: `Consultation in 30 mins · ${input.token}`,
    body: `${input.patientName}: Your ${channelLabel} session with Dr. Sriindhuja C starts at ${input.slotTime} IST (${input.date}). Please keep your device ready.`,
    createdAt: remindersByAppt.get(input.appointmentId)?.createdAt ?? nowIso,
    updatedAt: nowIso,
    dispatchedAt,
  };

  remindersByAppt.set(input.appointmentId, reminder);

  if (status === "scheduled") {
    const delayMs = Math.max(1000, notifyMs - nowMs);
    if (delayMs <= MAX_TIMEOUT_MS) {
      const timer = setTimeout(() => {
        dispatchScheduledReminder(input.appointmentId);
      }, delayMs);
      if (typeof timer === "object" && "unref" in timer && typeof timer.unref === "function") {
        timer.unref();
      }
      timersByAppt.set(input.appointmentId, timer);
    }
  }

  return reminder;
}

export function cancelReminderJob(
  appointmentId: string,
  userId: string,
): ScheduledPushReminder | null {
  clearTimer(appointmentId);
  const existing = remindersByAppt.get(appointmentId);
  if (!existing || existing.userId !== userId) return null;

  const cancelled: ScheduledPushReminder = {
    ...existing,
    status: "cancelled",
    updatedAt: new Date().toISOString(),
  };
  remindersByAppt.set(appointmentId, cancelled);
  return cancelled;
}

export function listRemindersForUser(
  userId: string,
  profileId?: string | undefined,
): ScheduledPushReminder[] {
  const nowMs = Date.now();
  const list: ScheduledPushReminder[] = [];
  for (const reminder of remindersByAppt.values()) {
    if (reminder.userId !== userId) continue;
    if (profileId && reminder.profileId !== profileId) continue;

    const consultMs = new Date(reminder.consultationAtIso).getTime();
    const notifyMs = new Date(reminder.notifyAtIso).getTime();
    let current = reminder;
    if (reminder.status === "scheduled" && consultMs <= nowMs) {
      current = { ...reminder, status: "expired", updatedAt: new Date(nowMs).toISOString() };
      remindersByAppt.set(reminder.appointmentId, current);
      clearTimer(reminder.appointmentId);
    } else if (reminder.status === "scheduled" && notifyMs <= nowMs) {
      current = {
        ...reminder,
        status: "dispatched",
        dispatchedAt: new Date(nowMs).toISOString(),
        updatedAt: new Date(nowMs).toISOString(),
      };
      remindersByAppt.set(reminder.appointmentId, current);
      clearTimer(reminder.appointmentId);
    }
    list.push(current);
  }
  return list.sort((a, b) => a.notifyAtIso.localeCompare(b.notifyAtIso));
}
