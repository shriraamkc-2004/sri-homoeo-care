import { formatSlotRange, type AppointmentEntity } from "@/lib/clinic-store";
import {
  CLINIC_WHATSAPP_DISPLAY,
  buildClinicWhatsAppUrl,
} from "@/components/clinic/clinical-primitives";

const CONSULTATION_DURATION_MINUTES = 15;

function getAppointmentWindow(appt: AppointmentEntity): { start: Date; end: Date } {
  const parsedStart = new Date(`${appt.date}T${appt.slotTime}:00+05:30`);
  const start = Number.isNaN(parsedStart.getTime()) ? new Date() : parsedStart;
  const end = new Date(start.getTime() + CONSULTATION_DURATION_MINUTES * 60_000);
  return { start, end };
}

function formatUtcIcsDate(date: Date): string {
  return date
    .toISOString()
    .replace(/[-:]/g, "")
    .replace(/\.\d{3}Z$/, "Z");
}

function formatChannelLabel(channel: AppointmentEntity["callChannel"]): string {
  if (channel === "whatsapp_video") return "WhatsApp Video Call";
  if (channel === "whatsapp_voice") return "WhatsApp Voice Call";
  return "Cellular Phone Call";
}

function escapeIcsText(value: string): string {
  return value
    .replace(/\\/g, "\\\\")
    .replace(/\r\n|\r|\n/g, "\\n")
    .replace(/;/g, "\\;")
    .replace(/,/g, "\\,");
}

/**
 * RFC 5545 Section 3.1 line folding at 74 characters to preserve multi-byte safety.
 */
function foldIcsLine(line: string): string {
  if (line.length <= 74) return line;
  const segments: string[] = [];
  let cursor = 0;
  while (cursor < line.length) {
    const chunkLen = cursor === 0 ? 74 : 73;
    const chunk = line.slice(cursor, cursor + chunkLen);
    segments.push(cursor === 0 ? chunk : ` ${chunk}`);
    cursor += chunkLen;
  }
  return segments.join("\r\n");
}

function buildDescription(appt: AppointmentEntity): string {
  const channel = formatChannelLabel(appt.callChannel);
  const waUrl = buildClinicWhatsAppUrl(
    `Hello Dr. Sriindhuja C, I am ready for my consultation Token ${appt.token} (${appt.date} ${formatSlotRange(appt.slotTime)}).`,
  );
  return [
    `Practitioner: Dr. Sriindhuja C, BHMS, MSc (Psychology) · Reg. No: 9496`,
    `Token: ${appt.token}`,
    `Patient: ${appt.patientName}`,
    `Consultation Type: ${appt.reason}`,
    `Session Mode: ${channel} (15-min online evening slot, IST)`,
    `Official WhatsApp Clinic Desk: ${CLINIC_WHATSAPP_DISPLAY}`,
    `Quick Join Link: ${waUrl}`,
  ].join("\n");
}

/**
 * Generates a direct Google Calendar template URL pre-populated with appointment details.
 */
export function buildGoogleCalendarUrl(appt: AppointmentEntity): string {
  const { start, end } = getAppointmentWindow(appt);
  const params = new URLSearchParams({
    action: "TEMPLATE",
    text: `Sri Homoeo Care · Online Consultation (${appt.token})`,
    dates: `${formatUtcIcsDate(start)}/${formatUtcIcsDate(end)}`,
    ctz: "Asia/Kolkata",
    details: buildDescription(appt),
    location: `Online Consultation — ${formatChannelLabel(appt.callChannel)} (${CLINIC_WHATSAPP_DISPLAY})`,
  });
  return `https://calendar.google.com/calendar/render?${params.toString()}`;
}

/**
 * Generates a direct Outlook Web calendar compose URL pre-populated with appointment details.
 */
export function buildOutlookCalendarUrl(appt: AppointmentEntity): string {
  const { start, end } = getAppointmentWindow(appt);
  const params = new URLSearchParams({
    path: "/calendar/action/compose",
    rru: "addevent",
    subject: `Sri Homoeo Care · Online Consultation (${appt.token})`,
    startdt: start.toISOString(),
    enddt: end.toISOString(),
    body: buildDescription(appt),
    location: `Online Consultation — ${formatChannelLabel(appt.callChannel)}`,
  });
  return `https://outlook.live.com/calendar/0/action/compose?${params.toString()}`;
}

/**
 * Builds an RFC 5545 standards-compliant iCalendar (.ics) payload for one or more appointments.
 * Includes 30-minute and 15-minute VALARM reminders compatible with Apple Calendar, Google Calendar, and Outlook.
 */
export function generateIcsCalendar(appointments: AppointmentEntity[]): string {
  const stamp = formatUtcIcsDate(new Date());
  const lines: string[] = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Sri Homoeo Care//Patient Care Dashboard//EN",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    "X-WR-CALNAME:Sri Homoeo Care Consultations",
    "X-WR-TIMEZONE:Asia/Kolkata",
  ];

  for (const appt of appointments) {
    const { start, end } = getAppointmentWindow(appt);
    const channel = formatChannelLabel(appt.callChannel);
    const summary = `Sri Homoeo Care · Online Consultation (${appt.token})`;
    const location = `Online Consultation (${channel}) · ${CLINIC_WHATSAPP_DISPLAY}`;
    const description = buildDescription(appt);

    lines.push(
      "BEGIN:VEVENT",
      `UID:${appt.id}@srihomoeocare.in`,
      `SEQUENCE:${appt.rescheduleCount}`,
      `DTSTAMP:${stamp}`,
      `DTSTART:${formatUtcIcsDate(start)}`,
      `DTEND:${formatUtcIcsDate(end)}`,
      `SUMMARY:${escapeIcsText(summary)}`,
      `DESCRIPTION:${escapeIcsText(description)}`,
      `LOCATION:${escapeIcsText(location)}`,
      "STATUS:CONFIRMED",
      "BEGIN:VALARM",
      "TRIGGER:-PT30M",
      "ACTION:DISPLAY",
      `DESCRIPTION:${escapeIcsText(`Upcoming Sri Homoeo Care online consultation (${appt.token}) starts in 30 minutes.`)}`,
      "END:VALARM",
      "BEGIN:VALARM",
      "TRIGGER:-PT15M",
      "ACTION:DISPLAY",
      `DESCRIPTION:${escapeIcsText(`Upcoming Sri Homoeo Care online consultation (${appt.token}) starts in 15 minutes.`)}`,
      "END:VALARM",
      "END:VEVENT",
    );
  }

  lines.push("END:VCALENDAR");
  return `${lines.map(foldIcsLine).join("\r\n")}\r\n`;
}

function triggerIcsDownload(content: string, filename: string): void {
  const blob = new Blob([content], { type: "text/calendar;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}

export function downloadAppointmentIcs(appt: AppointmentEntity): string {
  const filename = `SriHomoeoCare_${appt.token}_${appt.date}.ics`;
  triggerIcsDownload(generateIcsCalendar([appt]), filename);
  return filename;
}

export function downloadAllUpcomingIcs(appointments: AppointmentEntity[]): string | null {
  if (appointments.length === 0) return null;
  const firstDate = appointments[0]?.date ?? "schedule";
  const filename = `SriHomoeoCare_Upcoming_Consultations_${firstDate}.ics`;
  triggerIcsDownload(generateIcsCalendar(appointments), filename);
  return filename;
}

export function formatCalendarClipboardText(appt: AppointmentEntity): string {
  return [
    `Sri Homoeo Care · Online Consultation (${appt.token})`,
    `Date & Time: ${appt.date} · ${formatSlotRange(appt.slotTime)}`,
    `Channel: ${formatChannelLabel(appt.callChannel)}`,
    `Doctor: Dr. Sriindhuja C (BHMS, MSc Psychology · Reg. No: 9496)`,
    `WhatsApp Clinic Desk: ${CLINIC_WHATSAPP_DISPLAY}`,
  ].join("\n");
}
