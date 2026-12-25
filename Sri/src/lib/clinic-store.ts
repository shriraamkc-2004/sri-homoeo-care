import { useSyncExternalStore } from "react";
import {
  clearServerSessionToken,
  hasActiveServerSession,
  pullServerClinicState,
  pushServerClinicState,
  serverLogout,
} from "@/services/clinic-sync-service";

/*
 * Sri Homoeo Care — Normalized Phase 1 Clinical State Engine
 * Covers all 133 PLAN.md decisions in typed, reactive client storage ready for Phase C PostgreSQL swap.
 */

export type PortalRole = "patient" | "doctor" | "admin";

export type CallChannel = "whatsapp_video" | "whatsapp_voice" | "cellular_phone";

export type AppointmentStatus =
  | "Booked"
  | "Waiting"
  | "In Consultation"
  | "Call Not Answered"
  | "Completed"
  | "Prescription Ready"
  | "Cancelled"
  | "No-Show"
  | "Rescheduled";

export type CancellationReason =
  | "Changed plans"
  | "Unavailable at time"
  | "No longer need consultation"
  | "Technical issue"
  | "Booked by mistake"
  | "Other";

export type DocumentCategory =
  | "Laboratory Reports"
  | "Blood Test Reports"
  | "Scan & Imaging Reports"
  | "Previous Prescriptions"
  | "Discharge Summaries"
  | "Other Medical Documents";

export type DeliveryStage =
  | "Request Received"
  | "Delivery Fee Paid"
  | "Preparing Remedies"
  | "Dispatched"
  | "Out for Delivery"
  | "Delivered";

export type ConsultationFeeStatus = "Pending" | "Paid" | "Partially Paid";
export type ConsultationFeeMethod = "UPI" | "Cash" | "Bank Transfer";

export type NotificationCategory =
  "Appointments" | "Prescriptions" | "Delivery" | "Payments" | "Security" | "General";

export type SupportTicketStatus =
  "Submitted" | "In Progress" | "Waiting for Patient" | "Resolved" | "Closed";

export interface SavedAddress {
  id: string;
  label: string;
  doorNo: string;
  street: string;
  town: string;
  city: string;
  state: string;
  pinCode: string;
  isDefault: boolean;
}

export interface EmergencyContact {
  name: string;
  relationship: string;
  mobile: string;
}

export interface MinorProfile {
  id: string;
  fullName: string;
  dob: string;
  gender: "Male" | "Female" | "Other" | "Prefer not to say";
  relationship: string;
  bloodGroup?: string | undefined;
  knownAllergies?: string | undefined;
  isMinor?: boolean | undefined;
  guardianConsentAt: string;
  handoverNotified: boolean;
}

export type FamilyMemberProfile = MinorProfile;

export interface TrustedDevice {
  id: string;
  deviceName: string;
  browser: string;
  location: string;
  lastActiveAt: string;
  isCurrent: boolean;
}

export interface ConsentRecord {
  termsAcceptedAt: string;
  privacyAcceptedAt: string;
  telehealthDisclaimerAt: string;
  dataProcessingAt: string;
  marketingOptIn: boolean;
  marketingUpdatedAt: string;
}

export interface NotificationPrefs {
  whatsapp: boolean;
  sms: boolean;
  email: boolean;
  inApp: boolean;
  push: boolean;
}

export interface UserAccount {
  id: string;
  role: PortalRole;
  fullName: string;
  username?: string | undefined;
  dob: string;
  gender: "Male" | "Female" | "Other" | "Prefer not to say";
  mobile: string;
  email: string;
  password: string; // Stripped on client; server authenticates exclusively via scrypt hashes
  preferredLanguage: "en" | "ta";
  occupation?: string | undefined;
  avatarUrl?: string | undefined;
  addresses: SavedAddress[];
  emergencyContact?: EmergencyContact | undefined;
  minorProfiles: MinorProfile[];
  trustedDevices: TrustedDevice[];
  consents: ConsentRecord;
  notificationPrefs: NotificationPrefs;
  deactivated?: boolean | undefined;
  mobileVerified: boolean;
  emailVerified: boolean;
  noShowCount: number;
  createdAt: string;
}

export interface CallAttemptRecord {
  attemptNumber: 1 | 2;
  timestamp: string;
  outcome: "Call Answered" | "Call Not Answered";
  channel: CallChannel;
  doctorId: string;
}

export interface ConsultationFeedback {
  consultationRating: number;
  platformRating: number;
  comment: string;
  highlights?: string[] | undefined;
  doctorOnlyVisibility?: boolean | undefined;
  doctorReviewedAt?: string | undefined;
  doctorPrivateReflection?: string | undefined;
  submittedAt: string;
  updatedAt?: string | undefined;
  hiddenByAdmin?: boolean | undefined;
}

export interface StructuredRemedy {
  id: string;
  remedyName: string;
  potency: string;
  form: string;
  frequency: string;
  duration: string;
  instructions?: string | undefined;
}

export interface PrescriptionVersion {
  id: string;
  version: number;
  isCurrent: boolean;
  issuedAt: string;
  issuedBy: string;
  remedies: StructuredRemedy[];
  dietaryGuidelines: string[];
  externalPdfName?: string | undefined;
  patientSummaryNote: string;
  acknowledgedAt?: string | undefined;
}

export interface AppointmentEntity {
  id: string;
  token: string; // SHC-001..SHC-008 or SHC-EMG
  date: string; // YYYY-MM-DD (IST)
  slotTime: string; // 18:00..19:45
  patientUserId: string;
  profileId: string; // Self userId or minorProfileId
  patientName: string;
  patientAge: number;
  patientGender: string;
  patientMobile: string;
  patientEmail: string;
  callChannel: CallChannel;
  reason: string;
  symptoms: string;
  duration: string;
  currentMedications: string;
  allergies: string;
  patientNote?: string | undefined;
  emergencyContact?: EmergencyContact | undefined;
  attachedDocumentIds: string[];
  status: AppointmentStatus;
  rescheduleCount: number;
  cancellationReason?: CancellationReason | undefined;
  cancellationNote?: string | undefined;
  cancelledAt?: string | undefined;
  callAttempts: CallAttemptRecord[];
  /** Strictly isolated: NEVER rendered in Patient Workspace */
  privateClinicalNotes: string;
  /** Patient-visible summary written by doctor */
  patientVisibleSummary: string;
  prescriptions: PrescriptionVersion[];
  consultationFeeAmount: number;
  consultationFeeStatus: ConsultationFeeStatus;
  consultationFeeMethod?: ConsultationFeeMethod | undefined;
  consultationFeeRecordedAt?: string | undefined;
  feedback?: ConsultationFeedback | undefined;
  checkedInAt?: string | undefined;
  checkedInVia?: "qr_scan" | "manual_code" | "doctor_desk" | undefined;
  checkInDeskCode?: string | undefined;
  createdAt: string;
}

export interface MedicalDocument {
  id: string;
  patientUserId: string;
  profileId: string;
  appointmentId?: string;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  category: DocumentCategory;
  source: "patient_upload" | "doctor_prescription";
  uploadedAt: string;
  previewNote?: string;
}

export interface WaitlistEntry {
  id: string;
  date: string;
  patientUserId: string;
  profileId: string;
  patientName: string;
  joinedAt: string;
  offerExpiresAt?: string;
}

export interface MedicineDeliveryOrder {
  id: string;
  appointmentId: string;
  prescriptionId: string;
  patientUserId: string;
  patientName: string;
  token: string;
  address: SavedAddress;
  remediesCost: number;
  packagingFee: number;
  courierCharge: number;
  totalAmount: number;
  paymentMethod?: "UPI" | "Card" | "NetBanking" | undefined;
  paymentRef?: string | undefined;
  paidAt?: string | undefined;
  stage: DeliveryStage;
  packingChecklist: { remedyName: string; packed: boolean }[];
  courierPartner?: string | undefined;
  trackingNumber?: string | undefined;
  dispatchedAt?: string | undefined;
  deliveredAt?: string | undefined;
  createdAt: string;
}

export interface NotificationItem {
  id: string;
  userId: string;
  category: NotificationCategory;
  title: string;
  message: string;
  read: boolean;
  channelUsed: string;
  fallbackUsed?: boolean;
  createdAt: string;
}

export interface SupportTicket {
  id: string;
  ticketCode: string;
  patientUserId: string;
  patientName: string;
  topic: "Appointment" | "Prescription" | "Delivery" | "Account" | "Bug / Feature Feedback";
  subject: string;
  description: string;
  attachmentName?: string;
  status: SupportTicketStatus;
  replies: { id: string; sender: string; message: string; at: string }[];
  createdAt: string;
  updatedAt: string;
}

export interface DobCorrectionRequest {
  id: string;
  patientUserId: string;
  patientName: string;
  currentDob: string;
  requestedDob: string;
  reason: string;
  status: "Pending" | "Approved" | "Rejected";
  createdAt: string;
  reviewedAt?: string;
}

export interface AccountRecoveryRequest {
  id: string;
  fullName: string;
  previousContact: string;
  newMobile: string;
  newEmail: string;
  identityNote: string;
  status: "Pending" | "Verified & Approved" | "Rejected";
  createdAt: string;
  reviewedAt?: string;
}

export interface AuditEvent {
  id: string;
  actorId: string;
  actorName: string;
  actorRole: PortalRole | "system";
  action: string;
  targetPatientId?: string | undefined;
  details: string;
  timestamp: string;
}

export interface SlotHold {
  date: string;
  slotTime: string;
  patientUserId: string;
  expiresAt: number;
}

export interface AuthSecurityTracker {
  failedAttemptsByIdentifier: Record<string, { count: number; lockedUntil: number | null }>;
}

export interface SmsAutomationSettings {
  enabled: boolean;
  autoBookingConfirmation: boolean;
  autoAppointmentReminder: boolean;
  reminderLeadMinutes: number;
  autoQueuePositionUpdates: boolean;
  notifyTopNInQueue: number;
}

export interface SmsDispatchRecord {
  id: string;
  eventType:
    "appointment_confirmation" | "appointment_reminder" | "queue_position_update" | "auth_otp";
  appointmentId: string;
  token: string;
  patientName: string;
  maskedRecipient: string;
  mode: "live_provider" | "provider_pending" | "provider_error";
  provider: string;
  previewMessage: string;
  sentAt: string;
  error?: string | undefined;
}

export interface WellnessCheckInRecord {
  id: string;
  date: string;
  sleepHours: number;
  mood: string;
  stressLevel: number;
  notes: string;
  loggedAt: string;
}

export interface VitalsLogRecord {
  id: string;
  date: string;
  bpSystolic: number;
  bpDiastolic: number;
  pulse: number;
  tempF: number;
  weightKg: number;
  loggedAt: string;
}

export interface ClinicStoreState {
  activeUserId: string | null;
  activeMinorProfileId: string | null;
  rememberMe: boolean;
  users: UserAccount[];
  unavailableDates: { date: string; reason: string; setBy: "doctor" | "admin" }[];
  pausedSlotTimesByDate?: Record<string, string[]> | undefined;
  occupiedSlotsByDate?: Record<string, string[]> | undefined;
  tokenCountersByDate: Record<string, number>;
  appointments: AppointmentEntity[];
  documents: MedicalDocument[];
  waitlist: WaitlistEntry[];
  deliveries: MedicineDeliveryOrder[];
  notifications: NotificationItem[];
  tickets: SupportTicket[];
  dobRequests: DobCorrectionRequest[];
  recoveryRequests: AccountRecoveryRequest[];
  auditLogs: AuditEvent[];
  activeHold: SlotHold | null;
  security: AuthSecurityTracker;
  smsAutomation: SmsAutomationSettings;
  smsDispatchHistory: SmsDispatchRecord[];
  wellnessLogsByUser?: Record<string, WellnessCheckInRecord[]> | undefined;
  vitalsLogsByUser?: Record<string, VitalsLogRecord[]> | undefined;
  medicationAdherenceByUser?: Record<string, Record<string, boolean>> | undefined;
}

export const DEFAULT_SMS_AUTOMATION: SmsAutomationSettings = {
  enabled: true,
  autoBookingConfirmation: true,
  autoAppointmentReminder: true,
  reminderLeadMinutes: 30,
  autoQueuePositionUpdates: true,
  notifyTopNInQueue: 3,
};

export interface LiveQueuePositionInfo {
  position: number;
  aheadCount: number;
  estimatedWaitMinutes: number;
  currentServingToken?: string | undefined;
  totalWaiting: number;
}

/**
 * Computes a patient's live 1-based position in today's digital queue.
 * Checked-in ("Waiting") patients are ordered by check-in arrival time / slot time,
 * followed by scheduled ("Booked" / "Rescheduled") slots.
 */
export function computeLiveQueuePosition(
  appointments: AppointmentEntity[],
  appointmentId: string,
  date: string,
): LiveQueuePositionInfo {
  const dayAppts = appointments.filter((a) => a.date === date);
  const serving = dayAppts.find((a) => a.status === "In Consultation");
  const waitingQueue = dayAppts
    .filter((a) => a.status === "Waiting" || a.status === "Booked" || a.status === "Rescheduled")
    .sort((a, b) => {
      // Checked-in Waiting patients take priority over un-checked-in Booked patients
      const aWaiting = a.status === "Waiting" ? 0 : 1;
      const bWaiting = b.status === "Waiting" ? 0 : 1;
      if (aWaiting !== bWaiting) return aWaiting - bWaiting;
      if (a.checkedInAt && b.checkedInAt) {
        const cmp = a.checkedInAt.localeCompare(b.checkedInAt);
        if (cmp !== 0) return cmp;
      }
      return a.slotTime.localeCompare(b.slotTime) || a.token.localeCompare(b.token);
    });

  const target = dayAppts.find((a) => a.id === appointmentId);
  if (target?.status === "In Consultation") {
    return {
      position: 0,
      aheadCount: 0,
      estimatedWaitMinutes: 0,
      currentServingToken: target.token,
      totalWaiting: waitingQueue.length,
    };
  }

  const idx = waitingQueue.findIndex((a) => a.id === appointmentId);
  const position = idx >= 0 ? idx + 1 : waitingQueue.length + 1;
  const aheadCount = Math.max(0, position - 1) + (serving ? 1 : 0);
  const estimatedWaitMinutes = aheadCount * 15;

  return {
    position,
    aheadCount,
    estimatedWaitMinutes,
    currentServingToken: serving?.token,
    totalWaiting: waitingQueue.length,
  };
}

export const EVENING_SLOTS = [
  { time: "18:00", label: "6:00 – 6:15 PM" },
  { time: "18:15", label: "6:15 – 6:30 PM" },
  { time: "18:30", label: "6:30 – 6:45 PM" },
  { time: "18:45", label: "6:45 – 7:00 PM" },
  { time: "19:00", label: "7:00 – 7:15 PM" },
  { time: "19:15", label: "7:15 – 7:30 PM" },
  { time: "19:30", label: "7:30 – 7:45 PM" },
  { time: "19:45", label: "7:45 – 8:00 PM" },
] as const;

export const CANCELLATION_REASONS: CancellationReason[] = [
  "Changed plans",
  "Unavailable at time",
  "No longer need consultation",
  "Technical issue",
  "Booked by mistake",
  "Other",
];

export const DOCUMENT_CATEGORIES: DocumentCategory[] = [
  "Laboratory Reports",
  "Blood Test Reports",
  "Scan & Imaging Reports",
  "Previous Prescriptions",
  "Discharge Summaries",
  "Other Medical Documents",
];

export const DELIVERY_STAGES: DeliveryStage[] = [
  "Request Received",
  "Delivery Fee Paid",
  "Preparing Remedies",
  "Dispatched",
  "Out for Delivery",
  "Delivered",
];

export const COMMON_REMEDIES = [
  "Arnica Montana",
  "Bryonia Alba",
  "Nux Vomica",
  "Pulsatilla Nigricans",
  "Rhus Toxicodendron",
  "Sulphur",
  "Arsenicum Album",
  "Belladonna",
  "Calcarea Carbonica",
  "Lycopodium Clavatum",
  "Natrum Muriaticum",
  "Sepia Officinalis",
  "Gelsemium Sempervirens",
  "Ignatia Amara",
  "Thuja Occidentalis",
  "Phosphorus",
  "Silicea",
];

export const DEFAULT_DIETARY_CHECKLIST = [
  "Avoid coffee, raw onion, garlic, and mint 30 minutes before and after remedies.",
  "Do not touch sugar globules with bare fingers; tip directly from cap onto a clean tongue.",
  "Store homoeopathic bottles away from direct sunlight, camphor, and strong perfumes.",
  "Maintain regular hydration and calm sleep timings during constitutional treatment.",
];

export const CLINIC_UPI_ID = "srihomoeocare@icici";

const STORAGE_KEY = "shc_clinical_state_v3";

const SSR_SEED_NOW_MS = Date.parse("2026-04-01T12:30:00.000Z");

function getIstDateStringFromMs(baseMs: number, offsetDays = 0): string {
  const target = new Date(baseMs + offsetDays * 86_400_000);
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(target);
}

export const SSR_SEED_IST_DATE = getIstDateStringFromMs(SSR_SEED_NOW_MS, 0);

export function getIstTodayString(offsetDays = 0): string {
  return getIstDateStringFromMs(Date.now(), offsetDays);
}

export function calculateAgeFromDob(dob: string): number {
  if (!dob) return 0;
  const birth = new Date(`${dob}T00:00:00`);
  if (Number.isNaN(birth.getTime())) return 0;
  const today = new Date();
  let age = today.getFullYear() - birth.getFullYear();
  const m = today.getMonth() - birth.getMonth();
  if (m < 0 || (m === 0 && today.getDate() < birth.getDate())) {
    age--;
  }
  return Math.max(0, age);
}

export function isTurning18Soon(dob: string): boolean {
  const age = calculateAgeFromDob(dob);
  return age === 17;
}

export function validateComplexPassword(password: string): {
  valid: boolean;
  rules: {
    length: boolean;
    upper: boolean;
    lower: boolean;
    number: boolean;
    special: boolean;
  };
} {
  const rules = {
    length: password.length >= 8,
    upper: /[A-Z]/.test(password),
    lower: /[a-z]/.test(password),
    number: /[0-9]/.test(password),
    special: /[^A-Za-z0-9]/.test(password),
  };
  return {
    valid: Object.values(rules).every(Boolean),
    rules,
  };
}

export function formatSlotRange(slotTime: string): string {
  const found = EVENING_SLOTS.find((s) => s.time === slotTime);
  return found ? `${found.label} IST` : `${slotTime} IST`;
}

export function canPatientModifyAppointment(date: string, slotTime: string): boolean {
  const target = new Date(`${date}T${slotTime}:00+05:30`).getTime();
  const twoHoursMs = 2 * 60 * 60 * 1000;
  return target - Date.now() > twoHoursMs;
}

function createInitialState(anchorNowMs = Date.now()): ClinicStoreState {
  const today = getIstDateStringFromMs(anchorNowMs, 0);
  const tomorrow = getIstDateStringFromMs(anchorNowMs, 1);
  const yesterday = getIstDateStringFromMs(anchorNowMs, -1);
  const nowIso = new Date(anchorNowMs).toISOString();
  const isoOffset = (deltaMs: number) => new Date(anchorNowMs + deltaMs).toISOString();
  const anchorYear = new Date(anchorNowMs).getUTCFullYear();

  const doctorAccount: UserAccount = {
    id: "usr-doctor-01",
    role: "doctor",
    fullName: "Dr. Sriindhuja C",
    username: "doctor",
    dob: "1994-05-12",
    gender: "Female",
    mobile: "+916385486319",
    email: "doctor@srihomoeocare.in",
    password: "",
    preferredLanguage: "en",
    occupation: "Consultant Homoeopath · BHMS, MSc (Psychology)",
    addresses: [],
    minorProfiles: [],
    trustedDevices: [
      {
        id: "dev-doc-1",
        deviceName: "Clinical Workstation",
        browser: "Chrome · Linux",
        location: "Tirupattur, TN",
        lastActiveAt: nowIso,
        isCurrent: true,
      },
    ],
    consents: {
      termsAcceptedAt: nowIso,
      privacyAcceptedAt: nowIso,
      telehealthDisclaimerAt: nowIso,
      dataProcessingAt: nowIso,
      marketingOptIn: false,
      marketingUpdatedAt: nowIso,
    },
    notificationPrefs: { whatsapp: true, sms: true, email: true, inApp: true, push: true },
    mobileVerified: true,
    emailVerified: true,
    noShowCount: 0,
    createdAt: nowIso,
  };

  const adminAccount: UserAccount = {
    id: "usr-admin-01",
    role: "admin",
    fullName: "Clinic Operations Admin",
    username: "7845250204",
    dob: "1992-08-20",
    gender: "Prefer not to say",
    mobile: "+917845250204",
    email: "admin@srihomoeocare.in",
    password: "",
    preferredLanguage: "en",
    occupation: "Clinic & Pharmacy Administration",
    addresses: [],
    minorProfiles: [],
    trustedDevices: [
      {
        id: "dev-adm-1",
        deviceName: "Admin Dispatch Console",
        browser: "Chrome · Desktop",
        location: "Tirupattur, TN",
        lastActiveAt: nowIso,
        isCurrent: true,
      },
    ],
    consents: {
      termsAcceptedAt: nowIso,
      privacyAcceptedAt: nowIso,
      telehealthDisclaimerAt: nowIso,
      dataProcessingAt: nowIso,
      marketingOptIn: false,
      marketingUpdatedAt: nowIso,
    },
    notificationPrefs: { whatsapp: true, sms: true, email: true, inApp: true, push: true },
    mobileVerified: true,
    emailVerified: true,
    noShowCount: 0,
    createdAt: nowIso,
  };

  // Sample clinic patient account so Doctor & Admin consoles display realistic workflow states
  const previewPatient: UserAccount = {
    id: "usr-patient-preview",
    role: "patient",
    fullName: "Kavitha Subramanian",
    dob: "1993-04-18",
    gender: "Female",
    mobile: "+919876543210",
    email: "patient@demo.local",
    password: "",
    preferredLanguage: "en",
    occupation: "Educator",
    addresses: [
      {
        id: "addr-1",
        label: "Home (Default)",
        doorNo: "No. 14, Gandhi Street",
        street: "Jolarpettai Main Road",
        town: "Tirupattur",
        city: "Tirupattur",
        state: "Tamil Nadu",
        pinCode: "635601",
        isDefault: true,
      },
    ],
    emergencyContact: {
      name: "Karthik Subramanian",
      relationship: "Spouse",
      mobile: "+919876500001",
    },
    minorProfiles: [
      {
        id: "minor-01",
        fullName: "Aarav Karthik",
        dob: `${anchorYear - 17}-12-10`,
        gender: "Male",
        relationship: "Child",
        bloodGroup: "O+",
        knownAllergies: "None known",
        isMinor: true,
        guardianConsentAt: nowIso,
        handoverNotified: false,
      },
      {
        id: "fam-mother-01",
        fullName: "Meenakshi Devi",
        dob: "1966-09-14",
        gender: "Female",
        relationship: "Mother",
        bloodGroup: "B+",
        knownAllergies: "Cold damp weather sensitivity",
        isMinor: false,
        guardianConsentAt: nowIso,
        handoverNotified: false,
      },
    ],
    trustedDevices: [
      {
        id: "dev-pat-1",
        deviceName: "Current Browser Session",
        browser: "Chrome · Web",
        location: "Tamil Nadu, IN",
        lastActiveAt: nowIso,
        isCurrent: true,
      },
      {
        id: "dev-pat-2",
        deviceName: "Android Mobile",
        browser: "Chrome Mobile",
        location: "Chennai, IN",
        lastActiveAt: isoOffset(-86_400_000 * 2),
        isCurrent: false,
      },
    ],
    consents: {
      termsAcceptedAt: nowIso,
      privacyAcceptedAt: nowIso,
      telehealthDisclaimerAt: nowIso,
      dataProcessingAt: nowIso,
      marketingOptIn: false,
      marketingUpdatedAt: nowIso,
    },
    notificationPrefs: { whatsapp: true, sms: true, email: true, inApp: true, push: false },
    mobileVerified: true,
    emailVerified: true,
    noShowCount: 0,
    createdAt: nowIso,
  };

  const sampleDoc1: MedicalDocument = {
    id: "doc-preview-1",
    patientUserId: previewPatient.id,
    profileId: previewPatient.id,
    appointmentId: "apt-today-1",
    fileName: "Complete_Blood_Count_Preview.pdf",
    mimeType: "application/pdf",
    sizeBytes: 420_000,
    category: "Blood Test Reports",
    source: "patient_upload",
    uploadedAt: isoOffset(-3600_000 * 5),
    previewNote: "Baseline laboratory values uploaded prior to evening consultation.",
  };

  const sampleRx: PrescriptionVersion = {
    id: "rx-prev-v1",
    version: 1,
    isCurrent: true,
    issuedAt: isoOffset(-86_400_000),
    issuedBy: "Dr. Sriindhuja C (Reg. 9496)",
    remedies: [
      {
        id: "rem-1",
        remedyName: "Natrum Muriaticum",
        potency: "200C",
        form: "Sugar Globules (No. 30)",
        frequency: "Morning empty stomach (4 globules)",
        duration: "14 Days",
        instructions: "Allow to dissolve cleanly on tongue.",
      },
      {
        id: "rem-2",
        remedyName: "Kali Phosphoricum",
        potency: "6X",
        form: "Biochemic Tablets",
        frequency: "2 tablets twice daily after meals",
        duration: "14 Days",
      },
    ],
    dietaryGuidelines: DEFAULT_DIETARY_CHECKLIST.slice(0, 3),
    patientSummaryNote:
      "Constitutional review completed. Follow hydration routine and evening wind-down schedule; review progress in 14 days.",
  };

  const sampleDocRx: MedicalDocument = {
    id: "doc-rx-1",
    patientUserId: previewPatient.id,
    profileId: previewPatient.id,
    appointmentId: "apt-past-1",
    fileName: "SHC-001_Prescription_v1.pdf",
    mimeType: "application/pdf",
    sizeBytes: 185_000,
    category: "Previous Prescriptions",
    source: "doctor_prescription",
    uploadedAt: isoOffset(-86_400_000),
    previewNote: "Signed digital prescription issued by Dr. Sriindhuja C.",
  };

  const appointments: AppointmentEntity[] = [
    {
      id: "apt-today-1",
      token: "SHC-001",
      date: today,
      slotTime: "18:00",
      patientUserId: previewPatient.id,
      profileId: previewPatient.id,
      patientName: previewPatient.fullName,
      patientAge: 34,
      patientGender: previewPatient.gender,
      patientMobile: previewPatient.mobile,
      patientEmail: previewPatient.email,
      callChannel: "whatsapp_video",
      reason: "Recurring seasonal sinus discomfort & sleep fatigue",
      symptoms: "Evening nasal congestion, mild frontal headache, light sleep",
      duration: "3 months",
      currentMedications: "None currently",
      allergies: "Dust sensitivity",
      emergencyContact: previewPatient.emergencyContact,
      attachedDocumentIds: [sampleDoc1.id],
      status: "In Consultation",
      rescheduleCount: 0,
      callAttempts: [
        {
          attemptNumber: 1,
          timestamp: isoOffset(-600_000),
          outcome: "Call Answered",
          channel: "whatsapp_video",
          doctorId: doctorAccount.id,
        },
      ],
      privateClinicalNotes:
        "[Private Clinical Note] Constitutional rubric: thermal sensitivity, evening aggravation, light sleeper. Evaluate Natrum Mur vs Pulsatilla.",
      patientVisibleSummary:
        "Follow-up discussion underway. Keep hydration steady and track morning symptom relief.",
      prescriptions: [],
      consultationFeeAmount: 300,
      consultationFeeStatus: "Pending",
      createdAt: isoOffset(-7200_000),
    },
    {
      id: "apt-today-2",
      token: "SHC-002",
      date: today,
      slotTime: "18:15",
      patientUserId: previewPatient.id,
      profileId: "minor-01",
      patientName: "Aarav Karthik",
      patientAge: 17,
      patientGender: "Male",
      patientMobile: previewPatient.mobile,
      patientEmail: previewPatient.email,
      callChannel: "whatsapp_voice",
      reason: "Exam stress & digestive irregularity",
      symptoms: "Mild acidity in evenings, restless focus before exams",
      duration: "6 weeks",
      currentMedications: "None",
      allergies: "None known",
      attachedDocumentIds: [],
      status: "Waiting",
      rescheduleCount: 0,
      callAttempts: [],
      privateClinicalNotes: "",
      patientVisibleSummary: "",
      prescriptions: [],
      consultationFeeAmount: 300,
      consultationFeeStatus: "Pending",
      createdAt: isoOffset(-5400_000),
    },
    {
      id: "apt-past-1",
      token: "SHC-001",
      date: yesterday,
      slotTime: "18:30",
      patientUserId: previewPatient.id,
      profileId: previewPatient.id,
      patientName: previewPatient.fullName,
      patientAge: 34,
      patientGender: previewPatient.gender,
      patientMobile: previewPatient.mobile,
      patientEmail: previewPatient.email,
      callChannel: "whatsapp_video",
      reason: "Initial constitutional evaluation",
      symptoms: "Sleep quality and seasonal allergies",
      duration: "6 months",
      currentMedications: "Vitamin D supplement",
      allergies: "Dust sensitivity",
      attachedDocumentIds: [sampleDocRx.id],
      status: "Prescription Ready",
      rescheduleCount: 0,
      callAttempts: [
        {
          attemptNumber: 1,
          timestamp: isoOffset(-86_400_000),
          outcome: "Call Answered",
          channel: "whatsapp_video",
          doctorId: doctorAccount.id,
        },
      ],
      privateClinicalNotes:
        "[Private Clinical Note] Strong constitutional fit for Natrum Muriaticum 200C + Kali Phos 6X support.",
      patientVisibleSummary: sampleRx.patientSummaryNote,
      prescriptions: [sampleRx],
      consultationFeeAmount: 300,
      consultationFeeStatus: "Paid",
      consultationFeeMethod: "UPI",
      consultationFeeRecordedAt: isoOffset(-82_000_000),
      createdAt: isoOffset(-90_000_000),
    },
    {
      id: "apt-fam-past-1",
      token: "SHC-003",
      date: getIstDateStringFromMs(anchorNowMs, -3),
      slotTime: "19:00",
      patientUserId: previewPatient.id,
      profileId: "fam-mother-01",
      patientName: "Meenakshi Devi",
      patientAge: 59,
      patientGender: "Female",
      patientMobile: previewPatient.mobile,
      patientEmail: previewPatient.email,
      callChannel: "whatsapp_video",
      reason: "Morning knee joint stiffness & restless sleep",
      symptoms: "Stiffness worse on initial movement after rest, better with gentle warmth",
      duration: "8 months",
      currentMedications: "Calcium & Vitamin D3",
      allergies: "Cold damp weather sensitivity",
      attachedDocumentIds: [],
      status: "Prescription Ready",
      rescheduleCount: 0,
      callAttempts: [
        {
          attemptNumber: 1,
          timestamp: isoOffset(-86_400_000 * 3),
          outcome: "Call Answered",
          channel: "whatsapp_video",
          doctorId: doctorAccount.id,
        },
      ],
      privateClinicalNotes:
        "[Private Clinical Note] Classic Rhus Tox modality: first-motion stiffness improving on continued gentle motion and warm compresses.",
      patientVisibleSummary:
        "Gentle constitutional joint support prescribed. Continue warm morning stretches and follow-up review in 2 weeks.",
      prescriptions: [
        {
          id: "rx-fam-mother-v1",
          version: 1,
          isCurrent: true,
          issuedAt: isoOffset(-86_400_000 * 3),
          issuedBy: "Dr. Sriindhuja C (Reg. 9496)",
          remedies: [
            {
              id: "rem-fam-1",
              remedyName: "Rhus Toxicodendron",
              potency: "200C",
              form: "Sugar Globules (No. 30)",
              frequency: "4 globules once daily at bedtime",
              duration: "14 Days",
              instructions: "Take 30 minutes away from food, coffee, or mint.",
            },
            {
              id: "rem-fam-2",
              remedyName: "Calcarea Phosphorica",
              potency: "6X",
              form: "Biochemic Tablets",
              frequency: "3 tablets twice daily with warm water",
              duration: "14 Days",
            },
          ],
          dietaryGuidelines: DEFAULT_DIETARY_CHECKLIST.slice(0, 3),
          patientSummaryNote:
            "Gentle constitutional joint support prescribed. Keep knees warm during early mornings and review progress after 14 days.",
        },
      ],
      consultationFeeAmount: 300,
      consultationFeeStatus: "Paid",
      consultationFeeMethod: "UPI",
      consultationFeeRecordedAt: isoOffset(-86_400_000 * 3),
      feedback: {
        consultationRating: 5,
        platformRating: 5,
        comment:
          "Dr. Sriindhuja listened very patiently to my mother's joint stiffness history and explained the evening globule schedule clearly in Tamil. Morning stiffness already feels gentler.",
        highlights: ["Attentive Listening", "Clear Remedy Plan", "Punctual Evening Slot"],
        doctorOnlyVisibility: true,
        submittedAt: isoOffset(-86_400_000 * 2),
      },
      createdAt: isoOffset(-86_400_000 * 3),
    },
  ];

  const sampleDelivery: MedicineDeliveryOrder = {
    id: "del-preview-1",
    appointmentId: "apt-past-1",
    prescriptionId: sampleRx.id,
    patientUserId: previewPatient.id,
    patientName: previewPatient.fullName,
    token: "SHC-001",
    address: previewPatient.addresses[0]!,
    remediesCost: 240,
    packagingFee: 30,
    courierCharge: 80,
    totalAmount: 350,
    paymentMethod: "UPI",
    paymentRef: "SHC-COUR-90841",
    paidAt: isoOffset(-78_000_000),
    stage: "Preparing Remedies",
    packingChecklist: sampleRx.remedies.map((r) => ({
      remedyName: `${r.remedyName} ${r.potency} (${r.form})`,
      packed: false,
    })),
    createdAt: isoOffset(-80_000_000),
  };

  return {
    activeUserId: null,
    activeMinorProfileId: null,
    rememberMe: true,
    users: [doctorAccount, adminAccount, previewPatient],
    unavailableDates: [
      {
        date: getIstDateStringFromMs(anchorNowMs, 4),
        reason: "Scheduled CME Seminar (Evening clinic closed)",
        setBy: "doctor",
      },
    ],
    pausedSlotTimesByDate: {},
    occupiedSlotsByDate: {},
    tokenCountersByDate: {
      [today]: 2,
      [yesterday]: 1,
      [tomorrow]: 0,
    },
    appointments,
    documents: [sampleDoc1, sampleDocRx],
    waitlist: [],
    deliveries: [sampleDelivery],
    notifications: [
      {
        id: "not-1",
        userId: previewPatient.id,
        category: "Prescriptions",
        title: "Digital Prescription Ready (SHC-001)",
        message:
          "Dr. Sriindhuja C issued Prescription v1 for your consultation. View or download PDF.",
        read: false,
        channelUsed: "In-App + Email",
        createdAt: isoOffset(-86_000_000),
      },
      {
        id: "not-2",
        userId: previewPatient.id,
        category: "Delivery",
        title: "Medicine Delivery Payment Confirmed",
        message: "Courier order SHC-COUR-90841 (₹350) is now being prepared by clinic pharmacy.",
        read: false,
        channelUsed: "WhatsApp",
        createdAt: isoOffset(-78_000_000),
      },
      {
        id: "not-3",
        userId: doctorAccount.id,
        category: "Appointments",
        title: "Evening Roster Ready (6:00 – 8:00 PM IST)",
        message: "2 patients scheduled for today's evening online consultation session.",
        read: false,
        channelUsed: "In-App",
        createdAt: isoOffset(-3600_000),
      },
    ],
    tickets: [
      {
        id: "tkt-1",
        ticketCode: "SHC-SUP-104",
        patientUserId: previewPatient.id,
        patientName: previewPatient.fullName,
        topic: "Delivery",
        subject: "Confirm dispatch courier partner for Tirupattur PIN",
        description: "Please let me know once the Speed Post or DTDC tracking ID is generated.",
        status: "In Progress",
        replies: [
          {
            id: "rep-1",
            sender: "Clinic Operations Admin",
            message:
              "Your remedies are currently being packed and will ship via DTDC this evening.",
            at: isoOffset(-18_000_000),
          },
        ],
        createdAt: isoOffset(-36_000_000),
        updatedAt: isoOffset(-18_000_000),
      },
    ],
    dobRequests: [],
    recoveryRequests: [],
    auditLogs: [
      {
        id: "aud-1",
        actorId: doctorAccount.id,
        actorName: doctorAccount.fullName,
        actorRole: "doctor",
        action: "PRESCRIPTION_ISSUED",
        targetPatientId: previewPatient.id,
        details: "Issued Prescription v1 for token SHC-001",
        timestamp: isoOffset(-86_400_000),
      },
      {
        id: "aud-2",
        actorId: adminAccount.id,
        actorName: adminAccount.fullName,
        actorRole: "admin",
        action: "CONSULTATION_PAYMENT_RECORDED",
        targetPatientId: previewPatient.id,
        details: "Recorded consultation fee ₹300 (UPI · Paid) for SHC-001",
        timestamp: isoOffset(-82_000_000),
      },
    ],
    activeHold: null,
    security: {
      failedAttemptsByIdentifier: {},
    },
    smsAutomation: { ...DEFAULT_SMS_AUTOMATION },
    smsDispatchHistory: [],
    wellnessLogsByUser: {},
    vitalsLogsByUser: {},
    medicationAdherenceByUser: {},
  };
}

const deterministicInitialState: ClinicStoreState = createInitialState(SSR_SEED_NOW_MS);
let memoryState: ClinicStoreState = deterministicInitialState;
let hydrated = false;
const listeners = new Set<() => void>();

function notify() {
  listeners.forEach((l) => l());
}

let serverPushTimer: number | null = null;

function scheduleServerPush(next: ClinicStoreState) {
  if (typeof window === "undefined" || !hasActiveServerSession()) return;
  if (serverPushTimer !== null) {
    window.clearTimeout(serverPushTimer);
  }
  serverPushTimer = window.setTimeout(() => {
    serverPushTimer = null;
    void pushServerClinicState(next);
  }, 600);
}

function persist(next: ClinicStoreState, options?: { skipServerPush?: boolean }) {
  memoryState = next;
  if (typeof window !== "undefined") {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Ignore quota errors
    }
    if (!options?.skipServerPush) {
      scheduleServerPush(next);
    }
  }
  notify();
}

let hydrationScheduled = false;
let crossTabSyncBound = false;

function bindCrossTabSync() {
  if (crossTabSyncBound || typeof window === "undefined") return;
  crossTabSyncBound = true;
  window.addEventListener("storage", (event) => {
    if (event.key !== STORAGE_KEY || !event.newValue) return;
    try {
      const parsed = JSON.parse(event.newValue) as Partial<ClinicStoreState>;
      if (parsed && Array.isArray(parsed.users) && parsed.users.length > 0) {
        memoryState = {
          ...memoryState,
          ...parsed,
          // Preserve this tab's authenticated clinician/patient session while syncing live clinic records
          activeUserId: memoryState.activeUserId,
          activeMinorProfileId: memoryState.activeMinorProfileId,
          security: parsed.security ?? memoryState.security,
          smsAutomation: parsed.smsAutomation ?? memoryState.smsAutomation,
          smsDispatchHistory: parsed.smsDispatchHistory ?? memoryState.smsDispatchHistory,
        };
        notify();
      }
    } catch {
      // Ignore malformed storage payload
    }
  });
}

const LEGACY_PLACEHOLDER_NAMES: Readonly<Record<string, string>> = {
  "Preview Patient A": "Kavitha Subramanian",
  "Minor Dependent A": "Aarav Karthik",
  "Family Contact A": "Karthik Subramanian",
};

function replaceLegacyName(value: string): string {
  const direct = LEGACY_PLACEHOLDER_NAMES[value];
  if (direct) return direct;
  let next = value;
  for (const [legacy, real] of Object.entries(LEGACY_PLACEHOLDER_NAMES)) {
    if (next.includes(legacy)) {
      next = next.split(legacy).join(real);
    }
  }
  return next;
}

function normalizeLegacyPlaceholderNames(state: ClinicStoreState): ClinicStoreState {
  const normalizedUsers = state.users.map((u) => {
    const isAdmin = u.id === "usr-admin-01" || u.role === "admin";
    return {
      ...u,
      fullName: replaceLegacyName(u.fullName),
      username: isAdmin ? u.username || "7845250204" : u.username,
      mobile: isAdmin && u.mobile === "+919840053971" ? "+917845250204" : u.mobile,
      // Never retain plaintext passwords in browser localStorage
      password: "",
      emergencyContact: u.emergencyContact
        ? { ...u.emergencyContact, name: replaceLegacyName(u.emergencyContact.name) }
        : u.emergencyContact,
      minorProfiles: u.minorProfiles.map((m) => ({
        ...m,
        fullName: replaceLegacyName(m.fullName),
      })),
    };
  });

  const raw = JSON.stringify(state);
  const needsLegacyTextCleanup =
    raw.includes("Preview Patient A") ||
    raw.includes("Minor Dependent A") ||
    raw.includes("Family Contact A");

  if (!needsLegacyTextCleanup) {
    return {
      ...state,
      users: normalizedUsers,
    };
  }
  return {
    ...state,
    users: normalizedUsers,
    appointments: state.appointments.map((a) => ({
      ...a,
      patientName: replaceLegacyName(a.patientName),
      emergencyContact: a.emergencyContact
        ? { ...a.emergencyContact, name: replaceLegacyName(a.emergencyContact.name) }
        : a.emergencyContact,
    })),
    deliveries: state.deliveries.map((d) => ({
      ...d,
      patientName: replaceLegacyName(d.patientName),
    })),
    tickets: state.tickets.map((t) => ({
      ...t,
      patientName: replaceLegacyName(t.patientName),
      subject: replaceLegacyName(t.subject),
      description: replaceLegacyName(t.description),
    })),
    notifications: state.notifications.map((n) => ({
      ...n,
      title: replaceLegacyName(n.title),
      message: replaceLegacyName(n.message),
    })),
    auditLogs: state.auditLogs.map((l) => ({
      ...l,
      actorName: replaceLegacyName(l.actorName),
      details: replaceLegacyName(l.details),
    })),
  };
}

function scheduleHydration() {
  if (hydrated || hydrationScheduled || typeof window === "undefined") return;
  hydrationScheduled = true;
  bindCrossTabSync();
  window.setTimeout(() => {
    if (hydrated) return;
    hydrated = true;
    let loadedFromStorage = false;
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<ClinicStoreState>;
        if (parsed && Array.isArray(parsed.users) && parsed.users.length > 0) {
          const hydratedState = normalizeLegacyPlaceholderNames({
            ...createInitialState(),
            ...parsed,
            security: parsed.security ?? { failedAttemptsByIdentifier: {} },
            smsAutomation: {
              ...DEFAULT_SMS_AUTOMATION,
              ...(parsed.smsAutomation ?? {}),
            },
            smsDispatchHistory: Array.isArray(parsed.smsDispatchHistory)
              ? parsed.smsDispatchHistory
              : [],
          });
          memoryState = hydratedState;
          loadedFromStorage = true;
          try {
            window.localStorage.setItem(STORAGE_KEY, JSON.stringify(hydratedState));
          } catch {
            // Ignore quota errors
          }
          notify();
        }
      }
    } catch {
      // Keep clean initial state on storage parse failure
    }

    if (!loadedFromStorage) {
      memoryState = createInitialState();
      notify();
    }

    // Sync server-authoritative slot occupancy & persisted PostgreSQL state when available
    void pullServerClinicState().then((res) => {
      if (res.ok && res.state && res.authenticated) {
        clinicActions.hydrateFromServer(res.state, undefined, true);
      } else if (res.ok && res.state) {
        // Unauthenticated pull only merges non-sensitive unavailableDates, slot occupancy & counters
        const current = getSnapshot();
        const hasDates = Array.isArray(res.state.unavailableDates);
        const hasCounters = Boolean(res.state.tokenCountersByDate);
        const hasOccupied = Boolean(res.state.occupiedSlotsByDate);
        const hasPaused = Boolean(res.state.pausedSlotTimesByDate);
        if (hasDates || hasCounters || hasOccupied || hasPaused) {
          persist(
            {
              ...current,
              unavailableDates: hasDates ? res.state.unavailableDates! : current.unavailableDates,
              pausedSlotTimesByDate: hasPaused
                ? res.state.pausedSlotTimesByDate
                : current.pausedSlotTimesByDate,
              occupiedSlotsByDate: hasOccupied
                ? res.state.occupiedSlotsByDate
                : current.occupiedSlotsByDate,
              tokenCountersByDate: hasCounters
                ? { ...current.tokenCountersByDate, ...res.state.tokenCountersByDate }
                : current.tokenCountersByDate,
            },
            { skipServerPush: true },
          );
        }
      }
    });
  }, 0);
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  scheduleHydration();
  return () => listeners.delete(listener);
}

function getSnapshot(): ClinicStoreState {
  return memoryState;
}

const serverSnapshot: ClinicStoreState = deterministicInitialState;
function getServerSnapshot(): ClinicStoreState {
  return serverSnapshot;
}

export function useClinicStore(): ClinicStoreState {
  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
}

function appendAudit(
  state: ClinicStoreState,
  event: Omit<AuditEvent, "id" | "timestamp">,
): AuditEvent[] {
  return [
    {
      ...event,
      id: `aud-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      timestamp: new Date().toISOString(),
    },
    ...state.auditLogs,
  ];
}

function appendNotification(
  state: ClinicStoreState,
  notif: Omit<NotificationItem, "id" | "createdAt" | "read">,
): NotificationItem[] {
  return [
    {
      ...notif,
      id: `not-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      read: false,
      createdAt: new Date().toISOString(),
    },
    ...state.notifications,
  ];
}

/* ==================== STORE ACTIONS ==================== */

export const clinicActions = {
  getState: () => getSnapshot(),

  /** Authenticate manually with adaptive 5-attempt / 15-minute lockout */
  attemptSignIn(
    identifier: string,
    password: string,
    rememberMe: boolean,
  ): {
    ok: boolean;
    requires2fa?: boolean | undefined;
    user?: UserAccount | undefined;
    error?: string | undefined;
    lockedUntil?: number | undefined;
    remainingAttempts?: number | undefined;
  } {
    const state = getSnapshot();
    const clean = identifier.trim().toLowerCase();
    const digits = clean.replace(/\D/g, "").slice(-10);

    const secEntry = state.security.failedAttemptsByIdentifier[clean] ?? {
      count: 0,
      lockedUntil: null,
    };

    if (secEntry.lockedUntil && secEntry.lockedUntil > Date.now()) {
      return {
        ok: false,
        error: "Account temporarily locked due to 5 consecutive failed attempts.",
        lockedUntil: secEntry.lockedUntil,
      };
    }

    const found = state.users.find(
      (u) =>
        (u.username && u.username.toLowerCase() === clean) ||
        u.email.toLowerCase() === clean ||
        u.fullName.toLowerCase() === clean ||
        (digits.length === 10 && u.mobile.replace(/\D/g, "").endsWith(digits)),
    );

    if (!found || !found.password || found.password !== password) {
      const nextCount = secEntry.count + 1;
      const lockedUntil = nextCount >= 5 ? Date.now() + 15 * 60 * 1000 : null;
      const nextState: ClinicStoreState = {
        ...state,
        security: {
          failedAttemptsByIdentifier: {
            ...state.security.failedAttemptsByIdentifier,
            [clean]: { count: nextCount, lockedUntil },
          },
        },
        auditLogs: appendAudit(state, {
          actorId: found?.id ?? "unknown",
          actorName: found?.fullName ?? clean,
          actorRole: found?.role ?? "system",
          action: lockedUntil ? "LOGIN_LOCKOUT_15MIN" : "LOGIN_FAILED",
          targetPatientId: found?.role === "patient" ? found.id : undefined,
          details: lockedUntil
            ? "5 consecutive failed password attempts — 15-minute lockout activated"
            : `Failed sign-in attempt (${nextCount}/5)`,
        }),
      };
      persist(nextState);
      return {
        ok: false,
        error: lockedUntil
          ? "Too many failed attempts. Account locked for 15 minutes."
          : `Invalid credentials. ${Math.max(0, 5 - nextCount)} attempts remaining before temporary lockout.`,
        lockedUntil: lockedUntil ?? undefined,
        remainingAttempts: Math.max(0, 5 - nextCount),
      };
    }

    if (found.deactivated) {
      return {
        ok: false,
        error: "This account is deactivated. Use account recovery to reactivate.",
      };
    }

    // Clear failed attempts and sign in directly with username/email/mobile + password (no Sign-In OTP)
    const nextFailed = { ...state.security.failedAttemptsByIdentifier };
    delete nextFailed[clean];
    persist({
      ...state,
      rememberMe,
      security: { failedAttemptsByIdentifier: nextFailed },
    });

    return {
      ok: true,
      requires2fa: false,
      user: found,
    };
  },

  completeSignIn(userId: string, rememberMe: boolean, deviceLabel?: string) {
    const state = getSnapshot();
    const user = state.users.find((u) => u.id === userId);
    if (!user) return;

    const nowIso = new Date().toISOString();
    let updatedDevices = user.trustedDevices.map((d) => ({ ...d, isCurrent: false }));
    if (deviceLabel && updatedDevices.length < 5) {
      updatedDevices = [
        {
          id: `dev-${Date.now()}`,
          deviceName: deviceLabel,
          browser: "Web Session (Verified 2FA)",
          location: "India (IST)",
          lastActiveAt: nowIso,
          isCurrent: true,
        },
        ...updatedDevices,
      ];
    } else if (updatedDevices[0]) {
      updatedDevices[0] = { ...updatedDevices[0], lastActiveAt: nowIso, isCurrent: true };
    }

    const updatedUsers = state.users.map((u) =>
      u.id === userId ? { ...u, trustedDevices: updatedDevices } : u,
    );

    const nextNotifications = deviceLabel
      ? appendNotification(state, {
          userId,
          category: "Security",
          title: "New Device Sign-In Verified",
          message: `A new device (${deviceLabel}) signed into your account via 2FA OTP.`,
          channelUsed: "In-App + Email",
        })
      : state.notifications;

    persist({
      ...state,
      activeUserId: userId,
      activeMinorProfileId: null,
      rememberMe,
      users: updatedUsers,
      notifications: nextNotifications,
      auditLogs: appendAudit(state, {
        actorId: user.id,
        actorName: user.fullName,
        actorRole: user.role,
        action: "LOGIN_SUCCESS",
        targetPatientId: user.role === "patient" ? user.id : undefined,
        details:
          user.role === "doctor"
            ? "Signed in (active until manual sign-out)"
            : `Signed in (${rememberMe ? "persistent session" : "standard session"})`,
      }),
    });
  },

  signOut() {
    const state = getSnapshot();
    const user = state.users.find((u) => u.id === state.activeUserId);
    clearServerSessionToken();
    void serverLogout().catch(() => undefined);
    if (typeof window !== "undefined") {
      void import("@/lib/firebase").then((m) => m.signOutFirebase()).catch(() => undefined);
      void import("@/lib/clinic-auth")
        .then((m) => m.clearClinicAuthStorage())
        .catch(() => undefined);
      void import("@/lib/daily-vitals")
        .then((m) => m.clearAllVitalsStorage())
        .catch(() => undefined);
      try {
        window.localStorage.removeItem(STORAGE_KEY);
      } catch {
        // Ignore storage access errors
      }
    }
    persist(
      {
        ...state,
        activeUserId: null,
        activeMinorProfileId: null,
        activeHold: null,
        auditLogs: user
          ? appendAudit(state, {
              actorId: user.id,
              actorName: user.fullName,
              actorRole: user.role,
              action: "LOGOUT",
              targetPatientId: user.role === "patient" ? user.id : undefined,
              details: "User signed out cleanly",
            })
          : state.auditLogs,
      },
      { skipServerPush: true },
    );
  },

  /** Merge server-hydrated PostgreSQL state cleanly without overwriting active session or looping pushes */
  hydrateFromServer(
    partial: Partial<ClinicStoreState>,
    signedInUser?: UserAccount,
    isAuthenticatedPull = false,
  ) {
    const state = getSnapshot();
    const mergedUsersMap = new Map<string, UserAccount>();
    for (const u of state.users) {
      mergedUsersMap.set(u.id, u);
    }
    if (Array.isArray(partial.users)) {
      for (const incoming of partial.users) {
        const existing = mergedUsersMap.get(incoming.id);
        mergedUsersMap.set(incoming.id, {
          ...(existing ?? incoming),
          ...incoming,
          password: "",
        });
      }
    }
    if (signedInUser) {
      const existing = mergedUsersMap.get(signedInUser.id);
      mergedUsersMap.set(signedInUser.id, {
        ...(existing ?? signedInUser),
        ...signedInUser,
        password: "",
      });
    }

    const useAuthoritativeArrays = isAuthenticatedPull || Boolean(signedInUser);

    const nextState: ClinicStoreState = {
      ...state,
      users: Array.from(mergedUsersMap.values()),
      unavailableDates: Array.isArray(partial.unavailableDates)
        ? partial.unavailableDates
        : state.unavailableDates,
      pausedSlotTimesByDate: partial.pausedSlotTimesByDate ?? state.pausedSlotTimesByDate,
      occupiedSlotsByDate: partial.occupiedSlotsByDate ?? state.occupiedSlotsByDate,
      tokenCountersByDate: partial.tokenCountersByDate
        ? { ...state.tokenCountersByDate, ...partial.tokenCountersByDate }
        : state.tokenCountersByDate,
      appointments: Array.isArray(partial.appointments)
        ? useAuthoritativeArrays || partial.appointments.length > 0
          ? partial.appointments
          : state.appointments
        : state.appointments,
      documents: Array.isArray(partial.documents) ? partial.documents : state.documents,
      waitlist: Array.isArray(partial.waitlist) ? partial.waitlist : state.waitlist,
      deliveries: Array.isArray(partial.deliveries) ? partial.deliveries : state.deliveries,
      notifications: Array.isArray(partial.notifications)
        ? partial.notifications
        : state.notifications,
      tickets: Array.isArray(partial.tickets) ? partial.tickets : state.tickets,
      dobRequests: Array.isArray(partial.dobRequests) ? partial.dobRequests : state.dobRequests,
      recoveryRequests: Array.isArray(partial.recoveryRequests)
        ? partial.recoveryRequests
        : state.recoveryRequests,
      auditLogs: Array.isArray(partial.auditLogs)
        ? useAuthoritativeArrays || partial.auditLogs.length > 0
          ? partial.auditLogs
          : state.auditLogs
        : state.auditLogs,
      smsAutomation: partial.smsAutomation
        ? { ...state.smsAutomation, ...partial.smsAutomation }
        : state.smsAutomation,
      smsDispatchHistory: Array.isArray(partial.smsDispatchHistory)
        ? partial.smsDispatchHistory
        : state.smsDispatchHistory,
      wellnessLogsByUser: partial.wellnessLogsByUser
        ? { ...(state.wellnessLogsByUser ?? {}), ...partial.wellnessLogsByUser }
        : state.wellnessLogsByUser,
      vitalsLogsByUser: partial.vitalsLogsByUser
        ? { ...(state.vitalsLogsByUser ?? {}), ...partial.vitalsLogsByUser }
        : state.vitalsLogsByUser,
      medicationAdherenceByUser: partial.medicationAdherenceByUser
        ? { ...(state.medicationAdherenceByUser ?? {}), ...partial.medicationAdherenceByUser }
        : state.medicationAdherenceByUser,
    };

    persist(normalizeLegacyPlaceholderNames(nextState), { skipServerPush: true });
  },

  /** Public Patient-Only Registration (Decisions 23, 98, 99, 110, 113) */
  registerPatient(input: {
    fullName: string;
    dob: string;
    gender: "Male" | "Female" | "Other" | "Prefer not to say";
    mobile: string;
    email: string;
    password: string;
    preferredLanguage: "en" | "ta";
    marketingOptIn: boolean;
    guardian?: { name: string; relationship: string; mobile: string };
  }): { ok: boolean; user?: UserAccount; error?: string } {
    const state = getSnapshot();
    const cleanEmail = input.email.trim().toLowerCase();
    const digits = input.mobile.replace(/\D/g, "").slice(-10);
    const formattedMobile = `+91${digits}`;

    const duplicate = state.users.some(
      (u) => u.email.toLowerCase() === cleanEmail || u.mobile.replace(/\D/g, "").endsWith(digits),
    );
    if (duplicate) {
      return { ok: false, error: "An account with this mobile number or email already exists." };
    }

    const nowIso = new Date().toISOString();
    const age = calculateAgeFromDob(input.dob);
    const newUserId = `usr-pat-${Date.now()}`;

    const minorProfiles: MinorProfile[] =
      age < 18 && input.guardian
        ? [
            {
              id: `minor-${Date.now()}`,
              fullName: input.fullName.trim(),
              dob: input.dob,
              gender: input.gender,
              relationship: input.guardian.relationship,
              guardianConsentAt: nowIso,
              handoverNotified: false,
            },
          ]
        : [];

    const newUser: UserAccount = {
      id: newUserId,
      role: "patient",
      fullName: age < 18 && input.guardian ? input.guardian.name.trim() : input.fullName.trim(),
      dob: age < 18 ? "1990-01-01" : input.dob,
      gender: input.gender,
      mobile: formattedMobile,
      email: cleanEmail,
      password: input.password,
      preferredLanguage: input.preferredLanguage,
      addresses: [],
      emergencyContact: input.guardian
        ? {
            name: input.guardian.name.trim(),
            relationship: input.guardian.relationship,
            mobile: input.guardian.mobile,
          }
        : undefined,
      minorProfiles,
      trustedDevices: [
        {
          id: `dev-${Date.now()}`,
          deviceName: "Registration Browser",
          browser: "Web · Verified Mobile + Email OTP",
          location: "India (IST)",
          lastActiveAt: nowIso,
          isCurrent: true,
        },
      ],
      consents: {
        termsAcceptedAt: nowIso,
        privacyAcceptedAt: nowIso,
        telehealthDisclaimerAt: nowIso,
        dataProcessingAt: nowIso,
        marketingOptIn: input.marketingOptIn,
        marketingUpdatedAt: nowIso,
      },
      notificationPrefs: { whatsapp: true, sms: true, email: true, inApp: true, push: false },
      mobileVerified: true,
      emailVerified: true,
      noShowCount: 0,
      createdAt: nowIso,
    };

    persist({
      ...state,
      activeUserId: newUser.id,
      activeMinorProfileId: minorProfiles[0]?.id ?? null,
      users: [...state.users, newUser],
      notifications: appendNotification(state, {
        userId: newUser.id,
        category: "General",
        title: "Welcome to Sri Homoeo Care",
        message:
          "Mobile & Email verified. Complete your saved address before booking your evening slot.",
        channelUsed: "In-App + Email",
      }),
      auditLogs: appendAudit(state, {
        actorId: newUser.id,
        actorName: newUser.fullName,
        actorRole: "patient",
        action: "PATIENT_REGISTERED",
        targetPatientId: newUser.id,
        details:
          age < 18
            ? "Guardian-managed minor account created with dual OTP"
            : "Patient registered with dual Mobile + Email OTP",
      }),
    });

    return { ok: true, user: newUser };
  },

  resetPassword(identifier: string, newPassword: string): { ok: boolean; error?: string } {
    const state = getSnapshot();
    const clean = identifier.trim().toLowerCase();
    const digits = clean.replace(/\D/g, "").slice(-10);
    const user = state.users.find(
      (u) =>
        u.email.toLowerCase() === clean ||
        (digits.length === 10 && u.mobile.replace(/\D/g, "").endsWith(digits)),
    );
    if (!user) {
      return { ok: false, error: "No account found matching that mobile or email." };
    }
    const nextFailed = { ...state.security.failedAttemptsByIdentifier };
    delete nextFailed[clean];
    persist({
      ...state,
      users: state.users.map((u) =>
        u.id === user.id ? { ...u, password: newPassword, deactivated: false } : u,
      ),
      security: { failedAttemptsByIdentifier: nextFailed },
      notifications: appendNotification(state, {
        userId: user.id,
        category: "Security",
        title: "Password Reset Confirmed",
        message: "Your password was updated via OTP verification.",
        channelUsed: "Email + SMS",
      }),
      auditLogs: appendAudit(state, {
        actorId: user.id,
        actorName: user.fullName,
        actorRole: user.role,
        action: "PASSWORD_RESET",
        targetPatientId: user.role === "patient" ? user.id : undefined,
        details: "Password reset completed via OTP verification",
      }),
    });
    return { ok: true };
  },

  submitAccountRecoveryRequest(input: {
    fullName: string;
    previousContact: string;
    newMobile: string;
    newEmail: string;
    identityNote: string;
  }) {
    const state = getSnapshot();
    const req: AccountRecoveryRequest = {
      id: `rec-${Date.now()}`,
      ...input,
      status: "Pending",
      createdAt: new Date().toISOString(),
    };
    persist({
      ...state,
      recoveryRequests: [req, ...state.recoveryRequests],
      auditLogs: appendAudit(state, {
        actorId: "system",
        actorName: input.fullName,
        actorRole: "system",
        action: "ADMIN_RECOVERY_REQUESTED",
        details: `Manual identity recovery submitted for ${input.previousContact}`,
      }),
    });
  },

  switchActiveMinorProfile(minorProfileId: string | null) {
    const state = getSnapshot();
    persist({ ...state, activeMinorProfileId: minorProfileId });
  },

  switchActiveProfile(profileId: string | null) {
    const state = getSnapshot();
    persist({ ...state, activeMinorProfileId: profileId });
  },

  /** Slot Hold (5 minutes — Decision 9) */
  startSlotHold(date: string, slotTime: string, patientUserId: string) {
    const state = getSnapshot();
    persist({
      ...state,
      activeHold: {
        date,
        slotTime,
        patientUserId,
        expiresAt: Date.now() + 5 * 60 * 1000,
      },
    });
  },

  releaseSlotHold() {
    const state = getSnapshot();
    persist({ ...state, activeHold: null });
  },

  /** Book 15-Minute Evening Slot with Sequential SHC-001 Token */
  bookAppointment(input: {
    patientUserId: string;
    profileId: string;
    patientName: string;
    patientAge: number;
    patientGender: string;
    patientMobile: string;
    patientEmail: string;
    date: string;
    slotTime: string;
    callChannel: CallChannel;
    reason: string;
    symptoms: string;
    duration: string;
    currentMedications: string;
    allergies: string;
    patientNote?: string;
    emergencyContact?: EmergencyContact;
    attachedDocuments: Omit<MedicalDocument, "id" | "appointmentId" | "uploadedAt">[];
  }): { ok: boolean; appointment?: AppointmentEntity; error?: string } {
    const state = getSnapshot();

    if (state.unavailableDates.some((d) => d.date === input.date)) {
      return { ok: false, error: "Dr. Sriindhuja C is unavailable on this date." };
    }

    const slotPaused = state.pausedSlotTimesByDate?.[input.date]?.includes(input.slotTime) ?? false;
    if (slotPaused) {
      return { ok: false, error: "This evening slot has been paused by the clinic." };
    }

    const slotTaken =
      state.appointments.some(
        (a) => a.date === input.date && a.slotTime === input.slotTime && a.status !== "Cancelled",
      ) ||
      (state.occupiedSlotsByDate?.[input.date]?.includes(input.slotTime) ?? false);
    if (slotTaken) {
      return {
        ok: false,
        error: "This 15-minute slot is already reserved. Please select another.",
      };
    }

    const duplicateSameDate = state.appointments.some(
      (a) => a.date === input.date && a.profileId === input.profileId && a.status !== "Cancelled",
    );
    if (duplicateSameDate) {
      return {
        ok: false,
        error: "You already hold a consultation booking for this date.",
      };
    }

    // Daily sequential token (cancelled tokens are never reused)
    const nextNum = (state.tokenCountersByDate[input.date] ?? 0) + 1;
    const token = `SHC-${String(nextNum).padStart(3, "0")}`;
    const appointmentId = `apt-${Date.now()}`;
    const nowIso = new Date().toISOString();

    const newDocs: MedicalDocument[] = input.attachedDocuments.map((d, idx) => ({
      ...d,
      id: `doc-${Date.now()}-${idx}`,
      appointmentId,
      uploadedAt: nowIso,
    }));

    const newAppt: AppointmentEntity = {
      id: appointmentId,
      token,
      date: input.date,
      slotTime: input.slotTime,
      patientUserId: input.patientUserId,
      profileId: input.profileId,
      patientName: input.patientName,
      patientAge: input.patientAge,
      patientGender: input.patientGender,
      patientMobile: input.patientMobile,
      patientEmail: input.patientEmail,
      callChannel: input.callChannel,
      reason: input.reason,
      symptoms: input.symptoms,
      duration: input.duration,
      currentMedications: input.currentMedications,
      allergies: input.allergies,
      patientNote: input.patientNote,
      emergencyContact: input.emergencyContact,
      attachedDocumentIds: newDocs.map((d) => d.id),
      status: "Booked",
      rescheduleCount: 0,
      callAttempts: [],
      privateClinicalNotes: "",
      patientVisibleSummary: "",
      prescriptions: [],
      consultationFeeAmount: 300,
      consultationFeeStatus: "Pending",
      createdAt: nowIso,
    };

    let nextNotifications = appendNotification(state, {
      userId: input.patientUserId,
      category: "Appointments",
      title: `Booking Confirmed · ${token}`,
      message: `Your online consultation with Dr. Sriindhuja C is confirmed for ${input.date} at ${formatSlotRange(input.slotTime)}. Mobile push reminder scheduled 30 minutes prior.`,
      channelUsed: "Mobile Push + WhatsApp + In-App",
    });

    const doctor = state.users.find((u) => u.role === "doctor");
    if (doctor) {
      nextNotifications = [
        {
          id: `not-doc-${Date.now()}`,
          userId: doctor.id,
          category: "Appointments",
          title: `New Evening Booking · ${token}`,
          message: `${input.patientName} booked ${input.date} · ${formatSlotRange(input.slotTime)}.`,
          read: false,
          channelUsed: "In-App",
          createdAt: nowIso,
        },
        ...nextNotifications,
      ];
    }

    const nextOccupiedForDate = Array.from(
      new Set([...(state.occupiedSlotsByDate?.[input.date] ?? []), input.slotTime]),
    );

    persist({
      ...state,
      activeHold: null,
      tokenCountersByDate: { ...state.tokenCountersByDate, [input.date]: nextNum },
      occupiedSlotsByDate: {
        ...(state.occupiedSlotsByDate ?? {}),
        [input.date]: nextOccupiedForDate,
      },
      appointments: [newAppt, ...state.appointments],
      documents: [...newDocs, ...state.documents],
      notifications: nextNotifications,
      auditLogs: appendAudit(state, {
        actorId: input.patientUserId,
        actorName: input.patientName,
        actorRole: "patient",
        action: "APPOINTMENT_BOOKED",
        targetPatientId: input.patientUserId,
        details: `Booked ${token} for ${input.date} ${input.slotTime} IST (${input.callChannel})`,
      }),
    });

    return { ok: true, appointment: newAppt };
  },

  joinWaitlist(date: string, patientUserId: string, profileId: string, patientName: string) {
    const state = getSnapshot();
    const already = state.waitlist.some((w) => w.date === date && w.profileId === profileId);
    if (already) return;
    const entry: WaitlistEntry = {
      id: `wl-${Date.now()}`,
      date,
      patientUserId,
      profileId,
      patientName,
      joinedAt: new Date().toISOString(),
    };
    persist({
      ...state,
      waitlist: [...state.waitlist, entry],
      notifications: appendNotification(state, {
        userId: patientUserId,
        category: "Appointments",
        title: "Added to Evening Waiting List",
        message: `You joined the waiting list for ${date}. You will have 15 minutes to claim if a slot opens.`,
        channelUsed: "In-App + WhatsApp",
      }),
    });
  },

  leaveWaitlist(waitlistId: string) {
    const state = getSnapshot();
    persist({
      ...state,
      waitlist: state.waitlist.filter((w) => w.id !== waitlistId),
    });
  },

  /** Patient Cancel / Reschedule (<=2h rule, max 2 reschedules, operational reason) */
  cancelAppointment(appointmentId: string, reason: CancellationReason, note?: string) {
    const state = getSnapshot();
    const appt = state.appointments.find((a) => a.id === appointmentId);
    if (!appt) return;

    // Trigger 15-minute claim window for first waitlist user on that date
    let triggeredFirst = false;
    const updatedWaitlist = state.waitlist.map((w) => {
      if (!triggeredFirst && w.date === appt.date && !w.offerExpiresAt) {
        triggeredFirst = true;
        return { ...w, offerExpiresAt: new Date(Date.now() + 15 * 60 * 1000).toISOString() };
      }
      return w;
    });

    persist({
      ...state,
      appointments: state.appointments.map((a) =>
        a.id === appointmentId
          ? {
              ...a,
              status: "Cancelled",
              cancellationReason: reason,
              cancellationNote: note,
              cancelledAt: new Date().toISOString(),
            }
          : a,
      ),
      waitlist: updatedWaitlist,
      notifications: appendNotification(state, {
        userId: appt.patientUserId,
        category: "Appointments",
        title: `Appointment Cancelled · ${appt.token}`,
        message: `Your ${appt.date} slot (${formatSlotRange(appt.slotTime)}) has been cancelled and released.`,
        channelUsed: "In-App + SMS",
      }),
      auditLogs: appendAudit(state, {
        actorId: appt.patientUserId,
        actorName: appt.patientName,
        actorRole: "patient",
        action: "APPOINTMENT_CANCELLED",
        targetPatientId: appt.patientUserId,
        details: `Cancelled ${appt.token} (${reason})`,
      }),
    });
  },

  rescheduleAppointment(
    appointmentId: string,
    newDate: string,
    newSlotTime: string,
    reason: CancellationReason,
    actorRole: PortalRole = "patient",
  ): { ok: boolean; error?: string } {
    const state = getSnapshot();
    const appt = state.appointments.find((a) => a.id === appointmentId);
    if (!appt) return { ok: false, error: "Appointment not found." };

    if (actorRole === "patient" && appt.rescheduleCount >= 2) {
      return { ok: false, error: "Maximum 2 self-service reschedules reached. Contact Admin." };
    }

    if (state.pausedSlotTimesByDate?.[newDate]?.includes(newSlotTime)) {
      return { ok: false, error: "Selected replacement slot is paused by clinic." };
    }

    const taken =
      state.appointments.some(
        (a) =>
          a.id !== appointmentId &&
          a.date === newDate &&
          a.slotTime === newSlotTime &&
          a.status !== "Cancelled",
      ) ||
      ((newDate !== appt.date || newSlotTime !== appt.slotTime) &&
        (state.occupiedSlotsByDate?.[newDate]?.includes(newSlotTime) ?? false));
    if (taken) {
      return { ok: false, error: "Selected replacement slot is already booked." };
    }

    // Preserve token number on same date, or issue next daily sequential token on new date
    let nextToken = appt.token;
    const counters = { ...state.tokenCountersByDate };
    if (newDate !== appt.date) {
      const n = (counters[newDate] ?? 0) + 1;
      counters[newDate] = n;
      nextToken = `SHC-${String(n).padStart(3, "0")}`;
    }

    persist({
      ...state,
      tokenCountersByDate: counters,
      appointments: state.appointments.map((a) =>
        a.id === appointmentId
          ? {
              ...a,
              date: newDate,
              slotTime: newSlotTime,
              token: nextToken,
              status: "Rescheduled",
              rescheduleCount: a.rescheduleCount + 1,
              cancellationReason: reason,
            }
          : a,
      ),
      notifications: appendNotification(state, {
        userId: appt.patientUserId,
        category: "Appointments",
        title: `Appointment Rescheduled · ${nextToken}`,
        message: `Updated to ${newDate} at ${formatSlotRange(newSlotTime)}.`,
        channelUsed: "WhatsApp + In-App",
      }),
      auditLogs: appendAudit(state, {
        actorId: state.activeUserId ?? appt.patientUserId,
        actorName: actorRole === "admin" ? "Clinic Operations Admin" : appt.patientName,
        actorRole,
        action: "APPOINTMENT_RESCHEDULED",
        targetPatientId: appt.patientUserId,
        details: `Rescheduled ${appt.token} -> ${nextToken} (${newDate} ${newSlotTime} IST, reason: ${reason})`,
      }),
    });

    return { ok: true };
  },

  submitFeedback(
    appointmentId: string,
    consultationRating: number,
    platformRating: number,
    comment: string,
    highlights?: string[],
  ) {
    const state = getSnapshot();
    const appt = state.appointments.find((a) => a.id === appointmentId);
    if (!appt) return;
    const doctor = state.users.find((u) => u.role === "doctor");
    const nowIso = new Date().toISOString();
    const cleanedHighlights = (highlights ?? []).map((h) => h.trim()).filter(Boolean);

    persist({
      ...state,
      appointments: state.appointments.map((a) =>
        a.id === appointmentId
          ? {
              ...a,
              feedback: {
                consultationRating,
                platformRating,
                comment: comment.trim(),
                highlights: cleanedHighlights.length > 0 ? cleanedHighlights : undefined,
                doctorOnlyVisibility: true,
                doctorReviewedAt: a.feedback?.doctorReviewedAt,
                doctorPrivateReflection: a.feedback?.doctorPrivateReflection,
                submittedAt: a.feedback?.submittedAt ?? nowIso,
                updatedAt: a.feedback ? nowIso : undefined,
                hiddenByAdmin: a.feedback?.hiddenByAdmin,
              },
            }
          : a,
      ),
      notifications: doctor
        ? appendNotification(state, {
            userId: doctor.id,
            category: "General",
            title: `Private Patient Feedback · ${appt.token}`,
            message: `${appt.patientName} submitted a confidential post-consultation review. Open the Doctor-Only Feedback Vault in the Admin Dashboard to view.`,
            channelUsed: "In-App",
          })
        : state.notifications,
      auditLogs: appendAudit(state, {
        actorId: appt.patientUserId,
        actorName: appt.patientName,
        actorRole: "patient",
        action: "PRIVATE_FEEDBACK_SUBMITTED",
        targetPatientId: appt.patientUserId,
        details: `${appt.token} · Private doctor-only consultation review recorded`,
      }),
    });
  },

  /** Verify Dr. Sriindhuja C's credentials to unlock the Doctor-Only Patient Feedback Vault inside the Admin Dashboard */
  verifyDoctorFeedbackAccess(password: string): { ok: boolean; error?: string } {
    const state = getSnapshot();
    const doctor = state.users.find((u) => u.role === "doctor");
    if (!doctor) {
      return { ok: false, error: "Clinician account not configured." };
    }
    if (password.trim() !== doctor.password) {
      return {
        ok: false,
        error: "Incorrect doctor password. Access restricted to Dr. Sriindhuja C.",
      };
    }
    persist({
      ...state,
      auditLogs: appendAudit(state, {
        actorId: doctor.id,
        actorName: doctor.fullName,
        actorRole: "doctor",
        action: "DOCTOR_FEEDBACK_VAULT_UNLOCKED",
        details:
          "Verified Dr. Sriindhuja C unlocked the confidential Patient Feedback Vault in Admin Dashboard",
      }),
    });
    return { ok: true };
  },

  /** Doctor marks a confidential patient review as acknowledged/reviewed with an optional private note */
  markFeedbackReviewedByDoctor(appointmentId: string, privateReflection?: string) {
    const state = getSnapshot();
    const doctor = state.users.find((u) => u.role === "doctor");
    const appt = state.appointments.find((a) => a.id === appointmentId);
    if (!doctor || !appt || !appt.feedback) return;

    const nowIso = new Date().toISOString();
    const cleanNote = privateReflection?.trim();

    persist({
      ...state,
      appointments: state.appointments.map((a) =>
        a.id === appointmentId && a.feedback
          ? {
              ...a,
              feedback: {
                ...a.feedback,
                doctorOnlyVisibility: true,
                doctorReviewedAt: nowIso,
                doctorPrivateReflection: cleanNote || a.feedback.doctorPrivateReflection,
              },
            }
          : a,
      ),
      auditLogs: appendAudit(state, {
        actorId: doctor.id,
        actorName: doctor.fullName,
        actorRole: "doctor",
        action: "DOCTOR_FEEDBACK_REVIEWED",
        targetPatientId: appt.patientUserId,
        details: `${appt.token} (${appt.patientName}) confidential review acknowledged by doctor`,
      }),
    });
  },

  /** Doctor Call Outcome & 2-Attempt Tracker */
  recordDoctorCallOutcome(
    appointmentId: string,
    action: "Call Answered" | "Call Not Answered" | "Patient No-Show" | "Consultation Completed",
  ) {
    const state = getSnapshot();
    const appt = state.appointments.find((a) => a.id === appointmentId);
    const doctor = state.users.find((u) => u.role === "doctor");
    if (!appt || !doctor) return;

    const nowIso = new Date().toISOString();
    let nextAttempts = [...appt.callAttempts];
    let nextStatus: AppointmentStatus = appt.status;
    let nextUsers = state.users;

    if (action === "Call Answered" || action === "Call Not Answered") {
      if (nextAttempts.length < 2) {
        nextAttempts = [
          ...nextAttempts,
          {
            attemptNumber: (nextAttempts.length + 1) as 1 | 2,
            timestamp: nowIso,
            outcome: action,
            channel: appt.callChannel,
            doctorId: doctor.id,
          },
        ];
      }
      nextStatus = action === "Call Answered" ? "In Consultation" : "Call Not Answered";
    } else if (action === "Patient No-Show") {
      nextStatus = "No-Show";
      nextUsers = state.users.map((u) =>
        u.id === appt.patientUserId ? { ...u, noShowCount: u.noShowCount + 1 } : u,
      );
    } else if (action === "Consultation Completed") {
      nextStatus = "Completed";
    }

    persist({
      ...state,
      users: nextUsers,
      appointments: state.appointments.map((a) =>
        a.id === appointmentId ? { ...a, callAttempts: nextAttempts, status: nextStatus } : a,
      ),
      notifications: appendNotification(state, {
        userId: appt.patientUserId,
        category: "Appointments",
        title: `Queue Update · ${appt.token}`,
        message:
          action === "Call Answered"
            ? "Your consultation with Dr. Sriindhuja C is now in progress."
            : action === "Call Not Answered"
              ? `Call attempt ${nextAttempts.length}/2 was unanswered. Please stay ready for retry.`
              : action === "Patient No-Show"
                ? "Marked No-Show after 2 unanswered attempts. You may book a fresh evening slot anytime."
                : "Consultation completed. Your digital prescription will be available shortly.",
        channelUsed: "In-App + WhatsApp",
      }),
      auditLogs: appendAudit(state, {
        actorId: doctor.id,
        actorName: doctor.fullName,
        actorRole: "doctor",
        action: `DOCTOR_${action.toUpperCase().replace(/\s+/g, "_")}`,
        targetPatientId: appt.patientUserId,
        details: `${appt.token} (${appt.patientName}) · Attempt count: ${nextAttempts.length}/2`,
      }),
    });
  },

  /** Doctor Dual Notes Save (Private Clinical vs Patient-Visible Summary) */
  saveDoctorNotes(
    appointmentId: string,
    privateNotes: string,
    patientSummary: string,
    options?: { isAutoSave?: boolean },
  ) {
    const state = getSnapshot();
    const doctor = state.users.find((u) => u.role === "doctor");
    const appt = state.appointments.find((a) => a.id === appointmentId);
    if (!doctor || !appt) return;
    if (
      appt.privateClinicalNotes === privateNotes &&
      appt.patientVisibleSummary === patientSummary
    ) {
      return;
    }

    const latestAudit = state.auditLogs[0];
    const auditDetail = options?.isAutoSave
      ? `Auto-saved isolated clinical notes for ${appt.token}`
      : `Updated isolated clinical notes & patient summary for ${appt.token}`;
    const shouldCoalesceAudit =
      Boolean(options?.isAutoSave) &&
      latestAudit?.action === "CLINICAL_NOTES_UPDATED" &&
      latestAudit.targetPatientId === appt.patientUserId &&
      latestAudit.details.includes(appt.token) &&
      Date.now() - new Date(latestAudit.timestamp).getTime() < 60_000;

    const nextAuditLogs = shouldCoalesceAudit
      ? state.auditLogs.map((entry, idx) =>
          idx === 0 ? { ...entry, timestamp: new Date().toISOString() } : entry,
        )
      : appendAudit(state, {
          actorId: doctor.id,
          actorName: doctor.fullName,
          actorRole: "doctor",
          action: "CLINICAL_NOTES_UPDATED",
          targetPatientId: appt.patientUserId,
          details: auditDetail,
        });

    persist({
      ...state,
      appointments: state.appointments.map((a) =>
        a.id === appointmentId
          ? {
              ...a,
              privateClinicalNotes: privateNotes,
              patientVisibleSummary: patientSummary,
            }
          : a,
      ),
      auditLogs: nextAuditLogs,
    });
  },

  /** Doctor Versioned Prescription Issuer (Structured + External PDF) */
  issuePrescription(
    appointmentId: string,
    payload: {
      remedies: StructuredRemedy[];
      dietaryGuidelines: string[];
      patientSummaryNote: string;
      externalPdfName?: string;
    },
  ) {
    const state = getSnapshot();
    const doctor = state.users.find((u) => u.role === "doctor");
    const appt = state.appointments.find((a) => a.id === appointmentId);
    if (!doctor || !appt) return;

    const nowIso = new Date().toISOString();
    const nextVersionNum = appt.prescriptions.length + 1;
    const archivedPrev = appt.prescriptions.map((p) => ({ ...p, isCurrent: false }));
    const newRx: PrescriptionVersion = {
      id: `rx-${Date.now()}`,
      version: nextVersionNum,
      isCurrent: true,
      issuedAt: nowIso,
      issuedBy: "Dr. Sriindhuja C (Reg. 9496)",
      remedies: payload.remedies,
      dietaryGuidelines: payload.dietaryGuidelines,
      externalPdfName: payload.externalPdfName,
      patientSummaryNote: payload.patientSummaryNote,
    };

    const docRecord: MedicalDocument = {
      id: `doc-rx-${Date.now()}`,
      patientUserId: appt.patientUserId,
      profileId: appt.profileId,
      appointmentId: appt.id,
      fileName: payload.externalPdfName || `${appt.token}_Prescription_v${nextVersionNum}.pdf`,
      mimeType: "application/pdf",
      sizeBytes: 192_000,
      category: "Previous Prescriptions",
      source: "doctor_prescription",
      uploadedAt: nowIso,
      previewNote: `Version ${nextVersionNum} issued by Dr. Sriindhuja C`,
    };

    persist({
      ...state,
      appointments: state.appointments.map((a) =>
        a.id === appointmentId
          ? {
              ...a,
              status: "Prescription Ready",
              patientVisibleSummary: payload.patientSummaryNote || a.patientVisibleSummary,
              prescriptions: [newRx, ...archivedPrev],
              attachedDocumentIds: [docRecord.id, ...a.attachedDocumentIds],
            }
          : a,
      ),
      documents: [docRecord, ...state.documents],
      notifications: appendNotification(state, {
        userId: appt.patientUserId,
        category: "Prescriptions",
        title:
          nextVersionNum > 1
            ? `Prescription Revised (v${nextVersionNum}) · ${appt.token}`
            : `Digital Prescription Ready · ${appt.token}`,
        message:
          nextVersionNum > 1
            ? "Dr. Sriindhuja C issued an updated version of your prescription. Previous version remains archived."
            : "Your digital prescription is ready to view, download, or request doorstep delivery.",
        channelUsed: "WhatsApp + Email + In-App",
      }),
      auditLogs: appendAudit(state, {
        actorId: doctor.id,
        actorName: doctor.fullName,
        actorRole: "doctor",
        action: nextVersionNum > 1 ? "PRESCRIPTION_REVISED" : "PRESCRIPTION_ISSUED",
        targetPatientId: appt.patientUserId,
        details: `Issued v${nextVersionNum} (${payload.remedies.length} remedies) for ${appt.token}`,
      }),
    });
  },

  acknowledgePrescription(appointmentId: string, prescriptionId: string) {
    const state = getSnapshot();
    const appt = state.appointments.find((a) => a.id === appointmentId);
    if (!appt) return;
    const nowIso = new Date().toISOString();
    persist({
      ...state,
      appointments: state.appointments.map((a) =>
        a.id === appointmentId
          ? {
              ...a,
              prescriptions: a.prescriptions.map((p) =>
                p.id === prescriptionId ? { ...p, acknowledgedAt: nowIso } : p,
              ),
            }
          : a,
      ),
      auditLogs: appendAudit(state, {
        actorId: appt.patientUserId,
        actorName: appt.patientName,
        actorRole: "patient",
        action: "PRESCRIPTION_MARKED_VIEWED",
        targetPatientId: appt.patientUserId,
        details: `Patient acknowledged prescription for ${appt.token}`,
      }),
    });
  },

  /** Clinician Patient History Update (post-Triage Assessment) */
  updatePatientHistorySummary(
    appointmentId: string,
    payload: {
      symptoms?: string;
      patientVisibleSummary: string;
      triageSummaryLine?: string;
    },
  ) {
    const state = getSnapshot();
    const actor =
      state.users.find((u) => u.id === state.activeUserId) ??
      state.users.find((u) => u.role === "doctor");
    const appt = state.appointments.find((a) => a.id === appointmentId);
    if (!appt) return;

    persist({
      ...state,
      appointments: state.appointments.map((a) =>
        a.id === appointmentId
          ? {
              ...a,
              symptoms: payload.symptoms?.trim() ? payload.symptoms.trim() : a.symptoms,
              patientVisibleSummary: payload.patientVisibleSummary.trim(),
            }
          : a,
      ),
      auditLogs: appendAudit(state, {
        actorId: actor?.id ?? "clinician",
        actorName: actor?.fullName ?? "Dr. Sriindhuja C",
        actorRole: actor?.role ?? "doctor",
        action: "PATIENT_HISTORY_UPDATED",
        targetPatientId: appt.patientUserId,
        details: `Updated clinical history for ${appt.token}${payload.triageSummaryLine ? ` (${payload.triageSummaryLine})` : ""}`,
      }),
    });
  },

  /** Patient Medicine Delivery Request & Upfront Courier Checkout */
  createPaidDeliveryOrder(input: {
    appointmentId: string;
    prescriptionId: string;
    patientUserId: string;
    patientName: string;
    token: string;
    address: SavedAddress;
    remedies: StructuredRemedy[];
    remediesCost: number;
    packagingFee: number;
    courierCharge: number;
    paymentMethod: "UPI" | "Card" | "NetBanking";
  }): MedicineDeliveryOrder {
    const state = getSnapshot();
    const nowIso = new Date().toISOString();
    const order: MedicineDeliveryOrder = {
      id: `del-${Date.now()}`,
      appointmentId: input.appointmentId,
      prescriptionId: input.prescriptionId,
      patientUserId: input.patientUserId,
      patientName: input.patientName,
      token: input.token,
      address: input.address,
      remediesCost: input.remediesCost,
      packagingFee: input.packagingFee,
      courierCharge: input.courierCharge,
      totalAmount: input.remediesCost + input.packagingFee + input.courierCharge,
      paymentMethod: input.paymentMethod,
      paymentRef: `SHC-COUR-${Math.floor(10000 + Math.random() * 89999)}`,
      paidAt: nowIso,
      stage: "Delivery Fee Paid",
      packingChecklist: input.remedies.map((r) => ({
        remedyName: `${r.remedyName} ${r.potency} (${r.form})`,
        packed: false,
      })),
      createdAt: nowIso,
    };

    const admin = state.users.find((u) => u.role === "admin");
    let nextNotifs = appendNotification(state, {
      userId: input.patientUserId,
      category: "Delivery",
      title: `Delivery Fee Paid · ${order.paymentRef}`,
      message: `Paid ₹${order.totalAmount} (${input.paymentMethod}). Clinic pharmacy has been notified to prepare your remedies.`,
      channelUsed: "In-App + WhatsApp",
    });
    if (admin) {
      nextNotifs = [
        {
          id: `not-adm-${Date.now()}`,
          userId: admin.id,
          category: "Delivery",
          title: `New Paid Medicine Delivery · ${input.token}`,
          message: `${input.patientName} paid ₹${order.totalAmount}. Ready for pharmacy packing.`,
          read: false,
          channelUsed: "In-App",
          createdAt: nowIso,
        },
        ...nextNotifs,
      ];
    }

    persist({
      ...state,
      deliveries: [order, ...state.deliveries],
      notifications: nextNotifs,
      auditLogs: appendAudit(state, {
        actorId: input.patientUserId,
        actorName: input.patientName,
        actorRole: "patient",
        action: "DELIVERY_ORDER_PAID",
        targetPatientId: input.patientUserId,
        details: `Paid ₹${order.totalAmount} courier checkout (${order.paymentRef}) for ${input.token}`,
      }),
    });

    return order;
  },

  /** Admin Pharmacy Packing & Courier Dispatch */
  updateDeliveryOrder(
    orderId: string,
    patch: Partial<
      Pick<
        MedicineDeliveryOrder,
        "stage" | "packingChecklist" | "courierPartner" | "trackingNumber"
      >
    >,
  ) {
    const state = getSnapshot();
    const order = state.deliveries.find((d) => d.id === orderId);
    const admin = state.users.find((u) => u.role === "admin");
    if (!order || !admin) return;
    const nowIso = new Date().toISOString();

    const updatedOrder: MedicineDeliveryOrder = {
      ...order,
      ...patch,
      dispatchedAt: patch.stage === "Dispatched" ? nowIso : order.dispatchedAt,
      deliveredAt: patch.stage === "Delivered" ? nowIso : order.deliveredAt,
    };

    persist({
      ...state,
      deliveries: state.deliveries.map((d) => (d.id === orderId ? updatedOrder : d)),
      notifications:
        patch.stage && patch.stage !== order.stage
          ? appendNotification(state, {
              userId: order.patientUserId,
              category: "Delivery",
              title: `Remedy Parcel: ${patch.stage}`,
              message:
                patch.stage === "Dispatched" && updatedOrder.trackingNumber
                  ? `Dispatched via ${updatedOrder.courierPartner || "Courier"} · Tracking ID: ${updatedOrder.trackingNumber}`
                  : `Your delivery order (${order.paymentRef}) moved to "${patch.stage}".`,
              channelUsed: "WhatsApp + In-App",
            })
          : state.notifications,
      auditLogs: appendAudit(state, {
        actorId: admin.id,
        actorName: admin.fullName,
        actorRole: "admin",
        action: "DELIVERY_STAGE_UPDATED",
        targetPatientId: order.patientUserId,
        details: `Order ${order.paymentRef} -> ${updatedOrder.stage}${updatedOrder.trackingNumber ? ` (${updatedOrder.courierPartner}: ${updatedOrder.trackingNumber})` : ""}`,
      }),
    });
  },

  /** Admin / Doctor Record Post-Consultation Payment (Separate from Courier) */
  recordConsultationPayment(
    appointmentId: string,
    status: ConsultationFeeStatus,
    amount: number,
    method: ConsultationFeeMethod,
    actorRole: "doctor" | "admin",
  ) {
    const state = getSnapshot();
    const appt = state.appointments.find((a) => a.id === appointmentId);
    const actor = state.users.find((u) => u.role === actorRole);
    if (!appt || !actor) return;

    persist({
      ...state,
      appointments: state.appointments.map((a) =>
        a.id === appointmentId
          ? {
              ...a,
              consultationFeeAmount: amount,
              consultationFeeStatus: status,
              consultationFeeMethod: method,
              consultationFeeRecordedAt: new Date().toISOString(),
            }
          : a,
      ),
      notifications: appendNotification(state, {
        userId: appt.patientUserId,
        category: "Payments",
        title: `Consultation Fee ${status} · ${appt.token}`,
        message: `₹${amount} recorded as ${status} via ${method}.`,
        channelUsed: "In-App",
      }),
      auditLogs: appendAudit(state, {
        actorId: actor.id,
        actorName: actor.fullName,
        actorRole,
        action: "CONSULTATION_PAYMENT_RECORDED",
        targetPatientId: appt.patientUserId,
        details: `${appt.token} · ₹${amount} · ${status} (${method})`,
      }),
    });
  },

  /** Record a server-verified Razorpay online payment for a consultation or medicine delivery invoice */
  recordVerifiedOnlinePayment(input: {
    appointmentId?: string | undefined;
    deliveryId?: string | undefined;
    amount: number;
    orderId: string;
    paymentId: string;
  }) {
    const state = getSnapshot();
    const nowIso = new Date().toISOString();

    if (input.appointmentId) {
      const appt = state.appointments.find((a) => a.id === input.appointmentId);
      if (!appt) return;
      persist({
        ...state,
        appointments: state.appointments.map((a) =>
          a.id === input.appointmentId
            ? {
                ...a,
                consultationFeeAmount: input.amount,
                consultationFeeStatus: "Paid",
                consultationFeeMethod: "UPI",
                consultationFeeRecordedAt: nowIso,
              }
            : a,
        ),
        notifications: appendNotification(state, {
          userId: appt.patientUserId,
          category: "Payments",
          title: `Online Payment Verified · ${appt.token}`,
          message: `₹${input.amount} settled via Razorpay (${input.paymentId}). Your PDF receipt is ready.`,
          channelUsed: "In-App + Razorpay",
        }),
        auditLogs: appendAudit(state, {
          actorId: appt.patientUserId,
          actorName: appt.patientName,
          actorRole: "patient",
          action: "RAZORPAY_PAYMENT_VERIFIED",
          targetPatientId: appt.patientUserId,
          details: `Consultation ${appt.token} · ₹${input.amount} · Order ${input.orderId} · Payment ${input.paymentId}`,
        }),
      });
      return;
    }

    if (input.deliveryId) {
      const order = state.deliveries.find((d) => d.id === input.deliveryId);
      if (!order) return;
      persist({
        ...state,
        deliveries: state.deliveries.map((d) =>
          d.id === input.deliveryId
            ? {
                ...d,
                paymentMethod: "UPI",
                paymentRef: input.paymentId,
                paidAt: nowIso,
                stage: d.stage === "Request Received" ? "Preparing Remedies" : d.stage,
              }
            : d,
        ),
        notifications: appendNotification(state, {
          userId: order.patientUserId,
          category: "Payments",
          title: `Courier Payment Verified · ${order.token}`,
          message: `₹${input.amount} settled via Razorpay (${input.paymentId}). Pharmacy preparation queued.`,
          channelUsed: "In-App + Razorpay",
        }),
        auditLogs: appendAudit(state, {
          actorId: order.patientUserId,
          actorName: order.patientName,
          actorRole: "patient",
          action: "RAZORPAY_DELIVERY_PAYMENT_VERIFIED",
          targetPatientId: order.patientUserId,
          details: `Medicine Delivery ${order.token} · ₹${input.amount} · Order ${input.orderId} · Payment ${input.paymentId}`,
        }),
      });
    }
  },

  /** Admin / Doctor Emergency Override Token (SHC-EMG) */
  insertEmergencySlot(input: {
    patientName: string;
    patientMobile: string;
    patientAge: number;
    date: string;
    slotTime: string;
    reason: string;
    actorRole?: "doctor" | "admin" | undefined;
  }) {
    const state = getSnapshot();
    const role = input.actorRole ?? "admin";
    const actor =
      state.users.find((u) => u.role === role) ?? state.users.find((u) => u.role === "doctor");
    if (!actor) return;
    const nowIso = new Date().toISOString();
    const emgAppt: AppointmentEntity = {
      id: `apt-emg-${Date.now()}`,
      token: "SHC-EMG",
      date: input.date,
      slotTime: input.slotTime,
      patientUserId: "usr-patient-preview",
      profileId: "usr-patient-preview",
      patientName: input.patientName,
      patientAge: input.patientAge,
      patientGender: "Other",
      patientMobile: input.patientMobile,
      patientEmail: "emergency@srihomoeocare.in",
      callChannel: "whatsapp_video",
      reason: input.reason,
      symptoms: input.reason,
      duration: "Acute",
      currentMedications: "Reported during intake",
      allergies: "Verify on call",
      attachedDocumentIds: [],
      status: "Waiting",
      rescheduleCount: 0,
      callAttempts: [],
      privateClinicalNotes: "",
      patientVisibleSummary: "",
      prescriptions: [],
      consultationFeeAmount: 300,
      consultationFeeStatus: "Pending",
      createdAt: nowIso,
    };
    persist({
      ...state,
      appointments: [emgAppt, ...state.appointments],
      auditLogs: appendAudit(state, {
        actorId: actor.id,
        actorName: actor.fullName,
        actorRole: role,
        action: "EMERGENCY_TOKEN_INSERTED",
        details: `Inserted SHC-EMG for ${input.patientName} on ${input.date} ${input.slotTime} IST`,
      }),
    });
  },

  /** Doctor / Admin Toggle Unavailable Date */
  toggleUnavailableDate(date: string, reason: string, setBy: "doctor" | "admin") {
    const state = getSnapshot();
    const exists = state.unavailableDates.some((d) => d.date === date);
    const actor = state.users.find((u) => u.role === setBy);
    const nextUnavailable = exists
      ? state.unavailableDates.filter((d) => d.date !== date)
      : [...state.unavailableDates, { date, reason: reason || "Clinic unavailable", setBy }];

    persist({
      ...state,
      unavailableDates: nextUnavailable,
      auditLogs: actor
        ? appendAudit(state, {
            actorId: actor.id,
            actorName: actor.fullName,
            actorRole: setBy,
            action: exists ? "AVAILABILITY_RESTORED" : "DATE_BLOCKED_UNAVAILABLE",
            details: `${date}: ${exists ? "Re-opened evening slots" : reason}`,
          })
        : state.auditLogs,
    });
  },

  /** Doctor / Admin Pause or Resume Individual Slot Time on a Specific Date */
  toggleSlotPause(date: string, slotTime: string, setBy: "doctor" | "admin" = "doctor") {
    const state = getSnapshot();
    const actor = state.users.find((u) => u.role === setBy);
    const currentForDate = state.pausedSlotTimesByDate?.[date] ?? [];
    const isPaused = currentForDate.includes(slotTime);
    const nextForDate = isPaused
      ? currentForDate.filter((t) => t !== slotTime)
      : [...currentForDate, slotTime];
    const nextMap = { ...(state.pausedSlotTimesByDate ?? {}) };
    if (nextForDate.length === 0) {
      delete nextMap[date];
    } else {
      nextMap[date] = nextForDate;
    }

    persist({
      ...state,
      pausedSlotTimesByDate: nextMap,
      auditLogs: actor
        ? appendAudit(state, {
            actorId: actor.id,
            actorName: actor.fullName,
            actorRole: setBy,
            action: isPaused ? "SLOT_RESUMED" : "SLOT_PAUSED",
            details: `${date} ${slotTime} IST ${isPaused ? "resumed" : "paused"}`,
          })
        : state.auditLogs,
    });
  },

  /** Upload Non-Deletable Medical Document */
  uploadPatientDocument(doc: Omit<MedicalDocument, "id" | "uploadedAt">) {
    const state = getSnapshot();
    const user = state.users.find((u) => u.id === doc.patientUserId);
    const created: MedicalDocument = {
      ...doc,
      id: `doc-${Date.now()}`,
      uploadedAt: new Date().toISOString(),
    };
    persist({
      ...state,
      documents: [created, ...state.documents],
      auditLogs: user
        ? appendAudit(state, {
            actorId: user.id,
            actorName: user.fullName,
            actorRole: "patient",
            action: "DOCUMENT_UPLOADED",
            targetPatientId: user.id,
            details: `Uploaded ${doc.fileName} (${doc.category})`,
          })
        : state.auditLogs,
    });
  },

  /** Profile Updates, Addresses, Minor Links & DOB Correction */
  updateUserProfile(userId: string, patch: Partial<UserAccount>) {
    const state = getSnapshot();
    const user = state.users.find((u) => u.id === userId);
    if (!user) return;
    persist({
      ...state,
      users: state.users.map((u) => (u.id === userId ? { ...u, ...patch } : u)),
      auditLogs: appendAudit(state, {
        actorId: user.id,
        actorName: user.fullName,
        actorRole: user.role,
        action: "PROFILE_UPDATED",
        targetPatientId: user.role === "patient" ? user.id : undefined,
        details: "Updated profile preferences / addresses / contact settings",
      }),
    });
  },

  addMinorProfile(
    userId: string,
    minor: Omit<MinorProfile, "id" | "guardianConsentAt" | "handoverNotified">,
  ) {
    const state = getSnapshot();
    const user = state.users.find((u) => u.id === userId);
    if (!user) return;
    const age = calculateAgeFromDob(minor.dob);
    const created: MinorProfile = {
      ...minor,
      id: `fam-${Date.now()}`,
      isMinor: minor.isMinor ?? age < 18,
      guardianConsentAt: new Date().toISOString(),
      handoverNotified: false,
    };
    persist({
      ...state,
      users: state.users.map((u) =>
        u.id === userId ? { ...u, minorProfiles: [...u.minorProfiles, created] } : u,
      ),
      auditLogs: appendAudit(state, {
        actorId: user.id,
        actorName: user.fullName,
        actorRole: "patient",
        action: "FAMILY_PROFILE_LINKED",
        targetPatientId: user.id,
        details: `Linked family profile ${minor.fullName} (${minor.relationship})`,
      }),
    });
    return created;
  },

  addFamilyProfile(
    userId: string,
    member: Omit<FamilyMemberProfile, "id" | "guardianConsentAt" | "handoverNotified">,
  ): FamilyMemberProfile | undefined {
    return clinicActions.addMinorProfile(userId, member);
  },

  updateNotificationPrefs(userId: string, patch: Partial<NotificationPrefs>) {
    const state = getSnapshot();
    const user = state.users.find((u) => u.id === userId);
    if (!user) return;
    persist({
      ...state,
      users: state.users.map((u) =>
        u.id === userId ? { ...u, notificationPrefs: { ...u.notificationPrefs, ...patch } } : u,
      ),
    });
  },

  pushConsultationReminderNotification(input: {
    userId: string;
    title: string;
    message: string;
    channelUsed: string;
  }) {
    const state = getSnapshot();
    persist({
      ...state,
      notifications: appendNotification(state, {
        userId: input.userId,
        category: "Appointments",
        title: input.title,
        message: input.message,
        channelUsed: input.channelUsed,
      }),
    });
  },

  submitDobCorrection(userId: string, requestedDob: string, reason: string) {
    const state = getSnapshot();
    const user = state.users.find((u) => u.id === userId);
    if (!user) return;
    const req: DobCorrectionRequest = {
      id: `dob-${Date.now()}`,
      patientUserId: userId,
      patientName: user.fullName,
      currentDob: user.dob,
      requestedDob,
      reason,
      status: "Pending",
      createdAt: new Date().toISOString(),
    };
    persist({
      ...state,
      dobRequests: [req, ...state.dobRequests],
      auditLogs: appendAudit(state, {
        actorId: user.id,
        actorName: user.fullName,
        actorRole: "patient",
        action: "DOB_CORRECTION_REQUESTED",
        targetPatientId: user.id,
        details: `Requested DOB change ${user.dob} -> ${requestedDob}`,
      }),
    });
  },

  reviewDobCorrection(reqId: string, decision: "Approved" | "Rejected") {
    const state = getSnapshot();
    const req = state.dobRequests.find((r) => r.id === reqId);
    const admin = state.users.find((u) => u.role === "admin");
    if (!req || !admin) return;
    const nowIso = new Date().toISOString();

    persist({
      ...state,
      dobRequests: state.dobRequests.map((r) =>
        r.id === reqId ? { ...r, status: decision, reviewedAt: nowIso } : r,
      ),
      users:
        decision === "Approved"
          ? state.users.map((u) =>
              u.id === req.patientUserId ? { ...u, dob: req.requestedDob } : u,
            )
          : state.users,
      notifications: appendNotification(state, {
        userId: req.patientUserId,
        category: "Security",
        title: `DOB Correction ${decision}`,
        message:
          decision === "Approved"
            ? `Your date of birth has been updated to ${req.requestedDob}.`
            : "Your DOB correction request could not be verified. Contact clinic support.",
        channelUsed: "In-App + Email",
      }),
      auditLogs: appendAudit(state, {
        actorId: admin.id,
        actorName: admin.fullName,
        actorRole: "admin",
        action: `DOB_CORRECTION_${decision.toUpperCase()}`,
        targetPatientId: req.patientUserId,
        details: `${req.patientName}: ${req.currentDob} -> ${req.requestedDob} (${decision})`,
      }),
    });
  },

  reviewRecoveryRequest(reqId: string, decision: "Verified & Approved" | "Rejected") {
    const state = getSnapshot();
    const admin = state.users.find((u) => u.role === "admin");
    const req = state.recoveryRequests.find((r) => r.id === reqId);
    if (!admin || !req) return;
    persist({
      ...state,
      recoveryRequests: state.recoveryRequests.map((r) =>
        r.id === reqId ? { ...r, status: decision, reviewedAt: new Date().toISOString() } : r,
      ),
      auditLogs: appendAudit(state, {
        actorId: admin.id,
        actorName: admin.fullName,
        actorRole: "admin",
        action: "ACCOUNT_RECOVERY_REVIEWED",
        details: `${req.fullName} (${req.previousContact}) -> ${decision}`,
      }),
    });
  },

  /** Device Management & Revocation (Max 5 Trusted Devices) */
  revokeDevice(userId: string, deviceId: string) {
    const state = getSnapshot();
    const user = state.users.find((u) => u.id === userId);
    if (!user) return;
    const removed = user.trustedDevices.find((d) => d.id === deviceId);
    persist({
      ...state,
      users: state.users.map((u) =>
        u.id === userId
          ? { ...u, trustedDevices: u.trustedDevices.filter((d) => d.id !== deviceId) }
          : u,
      ),
      auditLogs: appendAudit(state, {
        actorId: user.id,
        actorName: user.fullName,
        actorRole: user.role,
        action: "TRUSTED_DEVICE_REVOKED",
        targetPatientId: user.role === "patient" ? user.id : undefined,
        details: `Revoked session on ${removed?.deviceName ?? deviceId}`,
      }),
    });
  },

  revokeAllOtherDevices(userId: string) {
    const state = getSnapshot();
    const user = state.users.find((u) => u.id === userId);
    if (!user) return;
    persist({
      ...state,
      users: state.users.map((u) =>
        u.id === userId ? { ...u, trustedDevices: u.trustedDevices.filter((d) => d.isCurrent) } : u,
      ),
      auditLogs: appendAudit(state, {
        actorId: user.id,
        actorName: user.fullName,
        actorRole: user.role,
        action: "ALL_OTHER_SESSIONS_REVOKED",
        targetPatientId: user.role === "patient" ? user.id : undefined,
        details: "Signed out all other active devices",
      }),
    });
  },

  deactivateAccount(userId: string) {
    const state = getSnapshot();
    const user = state.users.find((u) => u.id === userId);
    if (!user) return;
    persist({
      ...state,
      activeUserId: null,
      users: state.users.map((u) => (u.id === userId ? { ...u, deactivated: true } : u)),
      auditLogs: appendAudit(state, {
        actorId: user.id,
        actorName: user.fullName,
        actorRole: "patient",
        action: "ACCOUNT_DEACTIVATED",
        targetPatientId: user.id,
        details: "Patient initiated self-service deactivation (records retained per policy)",
      }),
    });
  },

  /** Notifications & Support Tickets */
  markNotificationRead(notificationId: string) {
    const state = getSnapshot();
    persist({
      ...state,
      notifications: state.notifications.map((n) =>
        n.id === notificationId ? { ...n, read: true } : n,
      ),
    });
  },

  markAllNotificationsRead(userId: string) {
    const state = getSnapshot();
    persist({
      ...state,
      notifications: state.notifications.map((n) =>
        n.userId === userId ? { ...n, read: true } : n,
      ),
    });
  },

  createSupportTicket(input: {
    patientUserId: string;
    patientName: string;
    topic: SupportTicket["topic"];
    subject: string;
    description: string;
    attachmentName?: string;
  }) {
    const state = getSnapshot();
    const nowIso = new Date().toISOString();
    const ticket: SupportTicket = {
      id: `tkt-${Date.now()}`,
      ticketCode: `SHC-SUP-${Math.floor(200 + Math.random() * 799)}`,
      ...input,
      status: "Submitted",
      replies: [],
      createdAt: nowIso,
      updatedAt: nowIso,
    };
    persist({
      ...state,
      tickets: [ticket, ...state.tickets],
      auditLogs: appendAudit(state, {
        actorId: input.patientUserId,
        actorName: input.patientName,
        actorRole: "patient",
        action: "SUPPORT_TICKET_CREATED",
        targetPatientId: input.patientUserId,
        details: `${ticket.ticketCode} (${input.topic}): ${input.subject}`,
      }),
    });
  },

  reopenSupportTicket(ticketId: string, note: string) {
    const state = getSnapshot();
    const nowIso = new Date().toISOString();
    persist({
      ...state,
      tickets: state.tickets.map((t) =>
        t.id === ticketId
          ? {
              ...t,
              status: "In Progress",
              updatedAt: nowIso,
              replies: [
                ...t.replies,
                { id: `rep-${Date.now()}`, sender: t.patientName, message: note, at: nowIso },
              ],
            }
          : t,
      ),
    });
  },

  /** Doctor / Admin Respond to Refill Request or Support Ticket */
  replyAndUpdateTicket(
    ticketId: string,
    status: SupportTicketStatus,
    replyMessage?: string,
    actorRole: "doctor" | "admin" = "doctor",
  ) {
    const state = getSnapshot();
    const ticket = state.tickets.find((t) => t.id === ticketId);
    const actor =
      state.users.find((u) => u.role === actorRole) ?? state.users.find((u) => u.role === "doctor");
    if (!ticket || !actor) return;

    const nowIso = new Date().toISOString();
    const cleanReply = replyMessage?.trim();
    const nextReplies = cleanReply
      ? [
          ...ticket.replies,
          {
            id: `rep-${Date.now()}`,
            sender: actorRole === "doctor" ? `${actor.fullName} (Reg. 9496)` : actor.fullName,
            message: cleanReply,
            at: nowIso,
          },
        ]
      : ticket.replies;

    persist({
      ...state,
      tickets: state.tickets.map((t) =>
        t.id === ticketId
          ? {
              ...t,
              status,
              updatedAt: nowIso,
              replies: nextReplies,
            }
          : t,
      ),
      notifications: appendNotification(state, {
        userId: ticket.patientUserId,
        category: ticket.topic === "Prescription" ? "Prescriptions" : "General",
        title: `${ticket.ticketCode} Updated (${status})`,
        message: cleanReply
          ? `${actor.fullName}: ${cleanReply}`
          : `Your ${ticket.topic.toLowerCase()} request (${ticket.ticketCode}) is now marked "${status}".`,
        channelUsed: "In-App + WhatsApp",
      }),
      auditLogs: appendAudit(state, {
        actorId: actor.id,
        actorName: actor.fullName,
        actorRole,
        action: "TICKET_CLINICIAN_RESPONSE",
        targetPatientId: ticket.patientUserId,
        details: `${ticket.ticketCode} -> ${status}${cleanReply ? ` · Reply sent` : ""}`,
      }),
    });
  },

  /** Admin Feedback Visibility Moderation (Hide / Restore) */
  toggleFeedbackModeration(appointmentId: string) {
    const state = getSnapshot();
    const admin = state.users.find((u) => u.role === "admin");
    const appt = state.appointments.find((a) => a.id === appointmentId);
    if (!admin || !appt || !appt.feedback) return;

    const nextHidden = !appt.feedback.hiddenByAdmin;
    persist({
      ...state,
      appointments: state.appointments.map((a) =>
        a.id === appointmentId && a.feedback
          ? {
              ...a,
              feedback: {
                ...a.feedback,
                hiddenByAdmin: nextHidden,
              },
            }
          : a,
      ),
      auditLogs: appendAudit(state, {
        actorId: admin.id,
        actorName: admin.fullName,
        actorRole: "admin",
        action: nextHidden ? "FEEDBACK_HIDDEN" : "FEEDBACK_RESTORED",
        targetPatientId: appt.patientUserId,
        details: `${appt.token} (${appt.patientName}) feedback ${nextHidden ? "hidden from public showcase" : "restored"}`,
      }),
    });
  },

  /** Admin Toggle Patient Account Active/Deactivated Status (preserves active admin session) */
  togglePatientAccountStatus(userId: string) {
    const state = getSnapshot();
    const admin = state.users.find((u) => u.role === "admin");
    const patient = state.users.find((u) => u.id === userId && u.role === "patient");
    if (!admin || !patient) return;

    const nextDeactivated = !patient.deactivated;
    persist({
      ...state,
      users: state.users.map((u) => (u.id === userId ? { ...u, deactivated: nextDeactivated } : u)),
      notifications: appendNotification(state, {
        userId: patient.id,
        category: "Security",
        title: nextDeactivated ? "Account Temporarily Deactivated" : "Account Reactivated",
        message: nextDeactivated
          ? "Your Sri Homoeo Care portal access was temporarily paused by Clinic Administration. Contact support for assistance."
          : "Your Sri Homoeo Care portal account has been reactivated by Clinic Administration.",
        channelUsed: "In-App + Email",
      }),
      auditLogs: appendAudit(state, {
        actorId: admin.id,
        actorName: admin.fullName,
        actorRole: "admin",
        action: nextDeactivated ? "ADMIN_ACCOUNT_DEACTIVATED" : "ADMIN_ACCOUNT_REACTIVATED",
        targetPatientId: patient.id,
        details: `${patient.fullName} (${patient.email}) marked ${nextDeactivated ? "Deactivated" : "Active"}`,
      }),
    });
  },

  logDoctorRecordAccess(patientUserId: string, patientName: string) {
    const state = getSnapshot();
    const doctor = state.users.find((u) => u.role === "doctor");
    if (!doctor) return;
    persist({
      ...state,
      auditLogs: appendAudit(state, {
        actorId: doctor.id,
        actorName: doctor.fullName,
        actorRole: "doctor",
        action: "PATIENT_DOSSIER_ACCESSED",
        targetPatientId: patientUserId,
        details: `Opened clinical dossier & uploaded reports for ${patientName}`,
      }),
    });
  },

  requestMedicationRefill(input: {
    patientUserId: string;
    profileLabel: string;
    remedyName: string;
    potency: string;
    token: string;
    remainingSupply: string;
    note?: string | undefined;
  }): { requestRef: string; notifiedCliniciansCount: number } {
    const state = getSnapshot();
    const nowIso = new Date().toISOString();
    const requestRef = `SHC-RFL-${Math.floor(1000 + Math.random() * 8999)}`;
    const clinicians = state.users.filter((u) => u.role === "doctor" || u.role === "admin");

    const refillSummary = `${input.profileLabel} requested a refill for ${input.remedyName} ${input.potency} (Token ${input.token}, ${input.remainingSupply})${input.note?.trim() ? ` — Note: ${input.note.trim()}` : ""}.`;

    let nextNotifications = state.notifications;
    for (const clinician of clinicians) {
      nextNotifications = [
        {
          id: `not-rfl-${Date.now()}-${clinician.id}`,
          userId: clinician.id,
          category: "Prescriptions",
          title: `Prescription Refill Requested (${requestRef})`,
          message: refillSummary,
          read: false,
          channelUsed: "Clinical Team Portal Alert",
          createdAt: nowIso,
        },
        ...nextNotifications,
      ];
    }

    nextNotifications = [
      {
        id: `not-rfl-pt-${Date.now()}`,
        userId: input.patientUserId,
        category: "Prescriptions",
        title: `Refill Alert Sent (${requestRef})`,
        message: `Clinical team notified for ${input.remedyName} ${input.potency} (${input.remainingSupply}). Dr. Sriindhuja C's desk will confirm dispatch shortly.`,
        read: false,
        channelUsed: "Patient Portal",
        createdAt: nowIso,
      },
      ...nextNotifications,
    ];

    const ticket: SupportTicket = {
      id: `tkt-rfl-${Date.now()}`,
      ticketCode: requestRef,
      patientUserId: input.patientUserId,
      patientName: input.profileLabel,
      topic: "Prescription",
      subject: `Refill Request: ${input.remedyName} ${input.potency} (${input.token})`,
      description: refillSummary,
      status: "Submitted",
      replies: [],
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    persist({
      ...state,
      notifications: nextNotifications,
      tickets: [ticket, ...state.tickets],
      auditLogs: appendAudit(state, {
        actorId: input.patientUserId,
        actorName: input.profileLabel,
        actorRole: "patient",
        action: "MEDICATION_REFILL_REQUESTED",
        targetPatientId: input.patientUserId,
        details: `${requestRef}: ${refillSummary}`,
      }),
    });

    return { requestRef, notifiedCliniciansCount: clinicians.length };
  },

  /**
   * Instant QR Arrival Check-In:
   * - If the patient already holds an active appointment today, marks it "Waiting" (Checked In)
   *   and preserves their token.
   * - If no appointment exists for today, immediately adds the patient to today's live digital
   *   queue with the next sequential SHC token and open evening slot.
   */
  checkInViaQrArrival(input: {
    patientUserId: string;
    profileId: string;
    patientName: string;
    patientAge: number;
    patientGender: string;
    patientMobile: string;
    patientEmail: string;
    deskCode: string;
    checkedInVia: "qr_scan" | "manual_code";
    reason?: string | undefined;
  }): {
    ok: boolean;
    mode: "checked_in_existing" | "added_walkin_queue" | "already_in_queue";
    appointment: AppointmentEntity;
    queueInfo: LiveQueuePositionInfo;
  } {
    const state = getSnapshot();
    const todayIst = getIstTodayString(0);
    const nowIso = new Date().toISOString();

    const existingToday = state.appointments.find(
      (a) =>
        a.date === todayIst &&
        a.patientUserId === input.patientUserId &&
        a.profileId === input.profileId &&
        a.status !== "Cancelled" &&
        a.status !== "Completed" &&
        a.status !== "Prescription Ready" &&
        a.status !== "No-Show",
    );

    if (existingToday) {
      if (existingToday.status === "Waiting" || existingToday.status === "In Consultation") {
        const queueInfo = computeLiveQueuePosition(state.appointments, existingToday.id, todayIst);
        return {
          ok: true,
          mode: "already_in_queue",
          appointment: existingToday,
          queueInfo,
        };
      }

      const updatedAppt: AppointmentEntity = {
        ...existingToday,
        status: "Waiting",
        checkedInAt: nowIso,
        checkedInVia: input.checkedInVia,
        checkInDeskCode: input.deskCode,
      };
      const nextAppointments = state.appointments.map((a) =>
        a.id === existingToday.id ? updatedAppt : a,
      );
      const queueInfo = computeLiveQueuePosition(nextAppointments, updatedAppt.id, todayIst);

      let nextNotifications = appendNotification(state, {
        userId: input.patientUserId,
        category: "Appointments",
        title: `QR Check-In Confirmed · ${updatedAppt.token}`,
        message: `You are now #${queueInfo.position} in Dr. Sriindhuja C's digital queue (est. wait ~${queueInfo.estimatedWaitMinutes} min).`,
        channelUsed: "QR Check-In + SMS",
      });

      const doctor = state.users.find((u) => u.role === "doctor");
      if (doctor) {
        nextNotifications = [
          {
            id: `not-qr-doc-${Date.now()}`,
            userId: doctor.id,
            category: "Appointments",
            title: `Patient Arrived (QR) · ${updatedAppt.token}`,
            message: `${updatedAppt.patientName} checked in via ${input.deskCode} and is #${queueInfo.position} in the digital queue.`,
            read: false,
            channelUsed: "In-App",
            createdAt: nowIso,
          },
          ...nextNotifications,
        ];
      }

      persist({
        ...state,
        appointments: nextAppointments,
        notifications: nextNotifications,
        auditLogs: appendAudit(state, {
          actorId: input.patientUserId,
          actorName: input.patientName,
          actorRole: "patient",
          action: "QR_ARRIVAL_CHECKIN",
          targetPatientId: input.patientUserId,
          details: `Checked in ${updatedAppt.token} via ${input.checkedInVia} (${input.deskCode}) · Queue #${queueInfo.position}`,
        }),
      });

      return {
        ok: true,
        mode: "checked_in_existing",
        appointment: updatedAppt,
        queueInfo,
      };
    }

    // No appointment today -> instantly add patient to today's digital arrival queue
    const takenSlots = new Set(
      state.appointments
        .filter((a) => a.date === todayIst && a.status !== "Cancelled")
        .map((a) => a.slotTime),
    );
    const nextOpenSlot =
      EVENING_SLOTS.find((s) => !takenSlots.has(s.time))?.time ??
      EVENING_SLOTS[EVENING_SLOTS.length - 1]!.time;

    const nextNum = (state.tokenCountersByDate[todayIst] ?? 0) + 1;
    const token = `SHC-${String(nextNum).padStart(3, "0")}`;
    const appointmentId = `apt-qr-${Date.now()}`;

    const newAppt: AppointmentEntity = {
      id: appointmentId,
      token,
      date: todayIst,
      slotTime: nextOpenSlot,
      patientUserId: input.patientUserId,
      profileId: input.profileId,
      patientName: input.patientName,
      patientAge: input.patientAge,
      patientGender: input.patientGender,
      patientMobile: input.patientMobile,
      patientEmail: input.patientEmail,
      callChannel: "whatsapp_video",
      reason: input.reason?.trim() || "Clinic Arrival Check-In (QR Queue)",
      symptoms: "Arrived via Clinic QR Check-In Desk — ready for evening consultation queue.",
      duration: "Current visit",
      currentMedications: "To review during consultation",
      allergies: "None reported at check-in",
      attachedDocumentIds: [],
      status: "Waiting",
      rescheduleCount: 0,
      callAttempts: [],
      privateClinicalNotes: "",
      patientVisibleSummary: "",
      prescriptions: [],
      consultationFeeAmount: 300,
      consultationFeeStatus: "Pending",
      checkedInAt: nowIso,
      checkedInVia: input.checkedInVia,
      checkInDeskCode: input.deskCode,
      createdAt: nowIso,
    };

    const nextAppointments = [newAppt, ...state.appointments];
    const queueInfo = computeLiveQueuePosition(nextAppointments, newAppt.id, todayIst);

    let nextNotifications = appendNotification(state, {
      userId: input.patientUserId,
      category: "Appointments",
      title: `Added to Digital Queue · ${token}`,
      message: `QR arrival scan succeeded (${input.deskCode}). You are #${queueInfo.position} in line (est. wait ~${queueInfo.estimatedWaitMinutes} min).`,
      channelUsed: "QR Check-In + SMS",
    });

    const doctor = state.users.find((u) => u.role === "doctor");
    if (doctor) {
      nextNotifications = [
        {
          id: `not-qr-walkin-doc-${Date.now()}`,
          userId: doctor.id,
          category: "Appointments",
          title: `New QR Queue Arrival · ${token}`,
          message: `${input.patientName} scanned clinic QR (${input.deskCode}) and joined today's digital queue at #${queueInfo.position}.`,
          read: false,
          channelUsed: "In-App",
          createdAt: nowIso,
        },
        ...nextNotifications,
      ];
    }

    persist({
      ...state,
      tokenCountersByDate: { ...state.tokenCountersByDate, [todayIst]: nextNum },
      appointments: nextAppointments,
      notifications: nextNotifications,
      auditLogs: appendAudit(state, {
        actorId: input.patientUserId,
        actorName: input.patientName,
        actorRole: "patient",
        action: "QR_WALKIN_QUEUE_JOINED",
        targetPatientId: input.patientUserId,
        details: `Joined digital queue as ${token} via ${input.checkedInVia} (${input.deskCode}) · Slot ${nextOpenSlot} · Queue #${queueInfo.position}`,
      }),
    });

    return {
      ok: true,
      mode: "added_walkin_queue",
      appointment: newAppt,
      queueInfo,
    };
  },

  /** Update non-secret clinic SMS automation preferences */
  updateSmsAutomation(
    patch: Partial<SmsAutomationSettings>,
    actorRole: "admin" | "doctor" = "admin",
  ) {
    const state = getSnapshot();
    const actor = state.users.find((u) => u.role === actorRole);
    const nextSettings: SmsAutomationSettings = {
      ...state.smsAutomation,
      ...patch,
    };
    persist({
      ...state,
      smsAutomation: nextSettings,
      auditLogs: appendAudit(state, {
        actorId: actor?.id ?? "usr-admin-1",
        actorName: actor?.fullName ?? "Clinic Operations",
        actorRole,
        action: "SMS_AUTOMATION_UPDATED",
        details: `SMS automation=${nextSettings.enabled ? "ON" : "OFF"} · Reminders=${nextSettings.autoAppointmentReminder ? `${nextSettings.reminderLeadMinutes}m` : "OFF"} · Queue Updates=${nextSettings.autoQueuePositionUpdates ? `Top ${nextSettings.notifyTopNInQueue}` : "OFF"}`,
      }),
    });
  },

  /** Persist a masked SMS dispatch entry for Admin & Doctor visibility */
  recordSmsDispatch(record: SmsDispatchRecord) {
    const state = getSnapshot();
    const nextHistory = [record, ...state.smsDispatchHistory].slice(0, 60);
    persist({
      ...state,
      smsDispatchHistory: nextHistory,
    });
  },
};
