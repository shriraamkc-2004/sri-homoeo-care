/**
 * Re-export facade preserving existing imports while delegating all background
 * scheduling and dispatch to the dedicated `services/` layer.
 */
export {
  ConsultationPushBackgroundService,
  consultationPushService,
  cancelConsultationPushReminder,
  getBrowserNotificationPermission,
  isPushSupportedOnDevice,
  loadLocalScheduledReminders,
  registerPushServiceWorker,
  requestMobilePushPermission,
  scheduleConsultationPushReminder,
  sendInstantReminderPreview,
  startBackgroundConsultationPushService,
  syncUpcomingConsultationReminders,
  type ClientScheduledReminder,
  type PushPermissionState,
} from "@/services/consultation-push-service";
