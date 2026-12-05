import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Camera,
  CameraOff,
  CheckCircle2,
  Clock,
  Download,
  ImageUp,
  MessageSquare,
  QrCode,
  ScanLine,
  ShieldCheck,
  Sparkles,
  Users,
} from "lucide-react";
import { toast } from "sonner";
import type { Locale } from "@/lib/i18n";
import {
  calculateAgeFromDob,
  clinicActions,
  computeLiveQueuePosition,
  formatSlotRange,
  getIstTodayString,
  useClinicStore,
  type AppointmentEntity,
  type MinorProfile,
  type UserAccount,
} from "@/lib/clinic-store";
import {
  CLINIC_CHECKIN_CODE,
  decodeQrFromImageData,
  decodeQrFromImageSource,
  DEFAULT_CHECKIN_DESK,
  generateClinicCheckInQrDataUrl,
  parseClinicArrivalQrPayload,
} from "@/lib/qr-checkin";
import { triggerQueuePositionUpdateSms } from "@/services/sms-booking-service";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

interface PatientQrCheckInScannerProps {
  activeUser: UserAccount;
  selectedFamilyMember: MinorProfile | null;
  activeProfileDisplayName: string;
  activeProfileFilterId: string | null;
  locale: Locale;
}

export function PatientQrCheckInScanner({
  activeUser,
  selectedFamilyMember,
  activeProfileDisplayName,
  activeProfileFilterId,
  locale,
}: PatientQrCheckInScannerProps) {
  const store = useClinicStore();
  const isTa = locale === "ta";
  const todayIst = getIstTodayString(0);

  const [cameraActive, setCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [scanFeedback, setScanFeedback] = useState<{
    tone: "success" | "error" | "info";
    text: string;
  } | null>(null);
  const [manualCode, setManualCode] = useState("");
  const [arrivalReason, setArrivalReason] = useState("");
  const [receptionQrUrl, setReceptionQrUrl] = useState<string | null>(null);
  const [busySms, setBusySms] = useState(false);
  const [processingScan, setProcessingScan] = useState(false);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const scanTimerRef = useRef<number | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const effectiveProfileId = selectedFamilyMember?.id ?? activeProfileFilterId ?? activeUser.id;
  const effectiveAge = calculateAgeFromDob(selectedFamilyMember?.dob ?? activeUser.dob);
  const effectiveGender = selectedFamilyMember?.gender ?? activeUser.gender;

  // Check if the active profile already has a consultation today
  const todaysActiveAppt: AppointmentEntity | null = useMemo(() => {
    return (
      store.appointments.find(
        (a) =>
          a.date === todayIst &&
          a.patientUserId === activeUser.id &&
          a.profileId === effectiveProfileId &&
          a.status !== "Cancelled" &&
          a.status !== "Completed" &&
          a.status !== "Prescription Ready" &&
          a.status !== "No-Show",
      ) ?? null
    );
  }, [store.appointments, todayIst, activeUser.id, effectiveProfileId]);

  const liveQueueInfo = useMemo(() => {
    if (!todaysActiveAppt) return null;
    return computeLiveQueuePosition(store.appointments, todaysActiveAppt.id, todayIst);
  }, [store.appointments, todaysActiveAppt, todayIst]);

  const isAlreadyInQueue =
    todaysActiveAppt?.status === "Waiting" || todaysActiveAppt?.status === "In Consultation";

  // Generate the crisp scannable reception QR PNG for preview & demo testing
  useEffect(() => {
    let mounted = true;
    void generateClinicCheckInQrDataUrl(DEFAULT_CHECKIN_DESK, 220)
      .then((url) => {
        if (mounted) setReceptionQrUrl(url);
      })
      .catch(() => {
        // Non-fatal
      });
    return () => {
      mounted = false;
    };
  }, []);

  const stopCamera = useCallback(() => {
    if (scanTimerRef.current !== null) {
      window.clearInterval(scanTimerRef.current);
      scanTimerRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setCameraActive(false);
  }, []);

  useEffect(() => {
    return () => {
      stopCamera();
    };
  }, [stopCamera]);

  const completeCheckInFromPayload = useCallback(
    async (rawQrText: string, method: "qr_scan" | "manual_code") => {
      const parsed = parseClinicArrivalQrPayload(rawQrText);
      if (!parsed.valid) {
        const msg =
          parsed.error ??
          (isTa
            ? "செல்லுபடியாகாத மருத்துவமனை QR குறியீடு."
            : "Unrecognized clinic QR code. Please scan the official Sri Homoeo Care arrival QR.");
        setScanFeedback({ tone: "error", text: msg });
        toast.error(isTa ? "QR சரிபார்ப்பு தோல்வி" : "Invalid Arrival QR Code", {
          description: msg,
        });
        return;
      }

      stopCamera();

      const res = clinicActions.checkInViaQrArrival({
        patientUserId: activeUser.id,
        profileId: effectiveProfileId,
        patientName: activeProfileDisplayName,
        patientAge: effectiveAge,
        patientGender: effectiveGender,
        patientMobile: activeUser.mobile,
        patientEmail: activeUser.email,
        deskCode: parsed.deskCode,
        checkedInVia: method,
        reason: arrivalReason.trim() || undefined,
      });

      const { appointment, queueInfo, mode } = res;

      if (mode === "already_in_queue") {
        const infoText = isTa
          ? `டோக்கன் ${appointment.token} ஏற்கனவே இன்றைய டிஜிட்டல் வரிசையில் #${queueInfo.position} இடத்தில் உள்ளது.`
          : `Token ${appointment.token} is already checked into today's digital queue at position #${queueInfo.position}.`;
        setScanFeedback({ tone: "info", text: infoText });
        toast.info(isTa ? "ஏற்கனவே வரிசையில் உள்ளீர்கள்" : "Already in Digital Queue", {
          description: infoText,
        });
        return;
      }

      const successHeadline =
        mode === "checked_in_existing"
          ? isTa
            ? `வருகை பதிவு செய்யப்பட்டது · ${appointment.token}`
            : `Arrival Check-In Confirmed · ${appointment.token}`
          : isTa
            ? `டிஜிட்டல் வரிசையில் சேர்க்கப்பட்டீர்கள் · ${appointment.token}`
            : `Added to Digital Queue · ${appointment.token}`;

      const detailLine = isTa
        ? `வரிசை நிலை: #${queueInfo.position} · தோராயமான காத்திருப்பு: ~${queueInfo.estimatedWaitMinutes} நிமிடங்கள் (${formatSlotRange(appointment.slotTime)}).`
        : `Live position #${queueInfo.position} · Est. wait ~${queueInfo.estimatedWaitMinutes} min · Slot ${formatSlotRange(appointment.slotTime)} IST.`;

      setScanFeedback({ tone: "success", text: `${successHeadline} — ${detailLine}` });
      setManualCode("");
      setArrivalReason("");

      toast.success(successHeadline, { description: detailLine });

      // Automatically dispatch live queue position SMS if clinic SMS automation is active
      if (store.smsAutomation.enabled && store.smsAutomation.autoQueuePositionUpdates) {
        void triggerQueuePositionUpdateSms(
          appointment,
          queueInfo.position,
          queueInfo.estimatedWaitMinutes,
          queueInfo.currentServingToken,
          { checkedInViaQr: true },
        );
      }
    },
    [
      activeProfileDisplayName,
      activeUser.email,
      activeUser.id,
      activeUser.mobile,
      arrivalReason,
      effectiveAge,
      effectiveGender,
      effectiveProfileId,
      isTa,
      stopCamera,
      store.smsAutomation.autoQueuePositionUpdates,
      store.smsAutomation.enabled,
    ],
  );

  const startCameraScanner = async () => {
    setCameraError(null);
    setScanFeedback(null);

    if (typeof navigator === "undefined" || !navigator.mediaDevices?.getUserMedia) {
      setCameraError(
        isTa
          ? "இந்த உலாவியில் கேமரா அணுகல் கிடைக்கவில்லை. கீழே உள்ள QR படத்தை பதிவேற்றவும் அல்லது வரவேற்பு குறியீட்டை உள்ளிடவும்."
          : "Camera scanning is unavailable in this browser context. Upload a QR photo or use the Reception Desk Code below.",
      );
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: { ideal: "environment" },
          width: { ideal: 640 },
          height: { ideal: 480 },
        },
        audio: false,
      });

      streamRef.current = stream;
      setCameraActive(true);

      // Wait a tick for the video element to mount, then attach stream and start decoding frames
      window.setTimeout(() => {
        const video = videoRef.current;
        if (!video) return;
        video.srcObject = stream;
        void video.play().catch(() => {
          // Autoplay may require user interaction; stream stays active
        });

        scanTimerRef.current = window.setInterval(() => {
          const vid = videoRef.current;
          const canvas = canvasRef.current;
          if (!vid || !canvas || vid.readyState < 2 || !vid.videoWidth || !vid.videoHeight) {
            return;
          }
          canvas.width = vid.videoWidth;
          canvas.height = vid.videoHeight;
          const ctx = canvas.getContext("2d", { willReadFrequently: true });
          if (!ctx) return;
          ctx.drawImage(vid, 0, 0, canvas.width, canvas.height);
          const frame = ctx.getImageData(0, 0, canvas.width, canvas.height);
          const decoded = decodeQrFromImageData(frame);
          if (decoded) {
            void completeCheckInFromPayload(decoded, "qr_scan");
          }
        }, 220);
      }, 60);
    } catch {
      stopCamera();
      setCameraError(
        isTa
          ? "கேமரா அனுமதி மறுக்கப்பட்டது அல்லது சாதனத்தில் கேமரா இல்லை. QR படத்தை பதிவேற்றவும் அல்லது SHC-9496 குறியீட்டைப் பயன்படுத்தவும்."
          : "Camera permission was declined or no camera was detected. You can upload a QR image or use the Clinic Desk Code below.",
      );
    }
  };

  const handleUploadQrFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    setProcessingScan(true);
    setScanFeedback(null);
    try {
      const decoded = await decodeQrFromImageSource(file);
      if (!decoded) {
        const msg = isTa
          ? "படத்தில் QR குறியீட்டைக் கண்டறிய முடியவில்லை. தெளிவான QR படத்தைத் தேர்ந்தெடுக்கவும்."
          : "No QR code could be detected in that image. Please upload a clear photo of the Sri Homoeo Care arrival QR.";
        setScanFeedback({ tone: "error", text: msg });
        toast.error(msg);
        return;
      }
      await completeCheckInFromPayload(decoded, "qr_scan");
    } catch {
      setScanFeedback({
        tone: "error",
        text: "Could not read that image file. Please try PNG or JPG.",
      });
    } finally {
      setProcessingScan(false);
    }
  };

  const handleVerifyClinicDeskQrPreview = async () => {
    if (!receptionQrUrl) return;
    setProcessingScan(true);
    try {
      // Runs the actual generated QR bitmap through jsQR to verify end-to-end decoding
      const decoded = await decodeQrFromImageSource(receptionQrUrl);
      if (decoded) {
        await completeCheckInFromPayload(decoded, "qr_scan");
      } else {
        toast.error("Unable to decode preview QR bitmap.");
      }
    } finally {
      setProcessingScan(false);
    }
  };

  const handleManualCodeSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!manualCode.trim()) return;
    void completeCheckInFromPayload(manualCode, "manual_code");
  };

  const handleSendMyQueueSms = async () => {
    if (!todaysActiveAppt || !liveQueueInfo) return;
    setBusySms(true);
    try {
      await triggerQueuePositionUpdateSms(
        todaysActiveAppt,
        Math.max(1, liveQueueInfo.position),
        liveQueueInfo.estimatedWaitMinutes,
        liveQueueInfo.currentServingToken,
        { checkedInViaQr: todaysActiveAppt.checkedInVia === "qr_scan" },
      );
    } finally {
      setBusySms(false);
    }
  };

  const handleDownloadReceptionQr = () => {
    if (!receptionQrUrl) return;
    const link = document.createElement("a");
    link.href = receptionQrUrl;
    link.download = `SriHomoeoCare_Arrival_QR_${CLINIC_CHECKIN_CODE}.png`;
    link.click();
    toast.success("Downloaded Clinic Arrival QR PNG", {
      description: `SriHomoeoCare_Arrival_QR_${CLINIC_CHECKIN_CODE}.png`,
    });
  };

  return (
    <section
      id="qr-arrival-checkin"
      aria-label={isTa ? "QR வருகை பதிவு & டிஜிட்டல் வரிசை" : "QR Arrival Check-In & Digital Queue"}
      className="clinical-hairline-card p-5 sm:p-6 space-y-5"
    >
      {/* Header */}
      <div className="flex flex-col gap-3 border-b border-border pb-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-primary">
            <QrCode className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>
              {isTa
                ? "உடனடி QR வருகை பதிவு · டிஜிட்டல் வரிசை"
                : "Instant QR Arrival Check-In · Digital Queue"}
            </span>
            <span className="text-border" aria-hidden="true">
              ·
            </span>
            <span className="font-mono text-muted-foreground">{CLINIC_CHECKIN_CODE}</span>
          </div>
          <h2 className="font-display text-lg font-bold text-foreground sm:text-xl">
            {isTa
              ? "வருகையின் போது QR குறியீட்டை ஸ்கேன் செய்து வரிசையில் சேரவும்"
              : "Scan Clinic QR Upon Arrival to Join the Live Queue"}
          </h2>
          <p className="text-xs leading-relaxed text-muted-foreground">
            {isTa
              ? `${activeProfileDisplayName} சுயவிவரத்திற்கு — முன்பதிவு இருந்தால் உடனே சரிபார்க்கப்படும், இல்லையெனில் இன்றைய டிஜிட்டல் வரிசையில் தானாகச் சேர்க்கப்பட்டு SMS வரிசை தகவல் அனுப்பப்படும்.`
              : `For ${activeProfileDisplayName} — checks in your booked evening slot immediately or adds you directly to today's digital queue with live SMS position alerts.`}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {!cameraActive ? (
            <Button
              type="button"
              size="sm"
              onClick={() => void startCameraScanner()}
              className="btn-mayfly whitespace-nowrap shrink-0"
            >
              <Camera className="h-3.5 w-3.5" />
              <span>{isTa ? "QR கேமரா ஸ்கேனர்" : "Open Camera Scanner"}</span>
            </Button>
          ) : (
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={stopCamera}
              className="border-crimson/50 text-crimson hover:text-crimson whitespace-nowrap shrink-0"
            >
              <CameraOff className="h-3.5 w-3.5" />
              <span>{isTa ? "கேமராவை நிறுத்து" : "Stop Camera"}</span>
            </Button>
          )}

          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            onChange={(e) => void handleUploadQrFile(e)}
            className="hidden"
          />
          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={processingScan}
            onClick={() => fileInputRef.current?.click()}
            className="whitespace-nowrap shrink-0"
          >
            <ImageUp className="h-3.5 w-3.5 text-primary" />
            <span>{isTa ? "QR படம் ஸ்கேன்" : "Scan QR Image"}</span>
          </Button>
        </div>
      </div>

      {/* Live Checked-In Digital Queue Pass (shown immediately when patient is in today's queue) */}
      {isAlreadyInQueue && todaysActiveAppt && liveQueueInfo && (
        <div className="rounded-[12px] border border-emerald-600/35 bg-emerald-500/8 p-4 sm:p-5 space-y-3">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[10px] border border-emerald-600/30 bg-card text-emerald-700 dark:text-emerald-400">
                <CheckCircle2 className="h-5 w-5" aria-hidden="true" />
              </div>
              <div className="space-y-0.5">
                <p className="text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                  {todaysActiveAppt.status === "In Consultation"
                    ? isTa
                      ? "இப்போது மருத்துவர் ஆலோசனையில் உள்ளீர்கள்"
                      : "Now In Consultation with Dr. Sriindhuja C"
                    : isTa
                      ? "இன்றைய டிஜிட்டல் வரிசையில் சேர்க்கப்பட்டுள்ளீர்கள்"
                      : "Checked In · Active in Today's Digital Queue"}
                </p>
                <p className="font-display text-base font-bold text-foreground">
                  Token {todaysActiveAppt.token} · {todaysActiveAppt.patientName}
                </p>
                <p className="tabular-clinical text-xs text-muted-foreground">
                  {formatSlotRange(todaysActiveAppt.slotTime)} IST
                  {todaysActiveAppt.checkInDeskCode
                    ? ` · Desk ${todaysActiveAppt.checkInDeskCode}`
                    : ""}
                  {todaysActiveAppt.checkedInAt
                    ? ` · Checked in ${new Date(todaysActiveAppt.checkedInAt).toLocaleTimeString(
                        "en-IN",
                        { hour: "2-digit", minute: "2-digit" },
                      )}`
                    : ""}
                </p>
              </div>
            </div>

            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={busySms}
              onClick={() => void handleSendMyQueueSms()}
              className="whitespace-nowrap shrink-0 bg-card"
            >
              <MessageSquare className="h-3.5 w-3.5 text-primary" />
              <span>
                {busySms
                  ? isTa
                    ? "அனுப்புகிறது..."
                    : "Sending SMS..."
                  : isTa
                    ? "வரிசை SMS அனுப்பு"
                    : "SMS Queue Position"}
              </span>
            </Button>
          </div>

          <div className="grid gap-3 border-t border-emerald-600/20 pt-3 sm:grid-cols-3 text-xs">
            <div className="rounded-[8px] border border-border bg-card px-3 py-2.5">
              <p className="text-[11px] text-muted-foreground">
                {isTa ? "உங்கள் வரிசை எண்" : "Queue Position"}
              </p>
              <p className="tabular-clinical mt-0.5 font-display text-lg font-bold text-primary">
                {todaysActiveAppt.status === "In Consultation"
                  ? "Now Serving"
                  : `#${liveQueueInfo.position}`}
              </p>
            </div>
            <div className="rounded-[8px] border border-border bg-card px-3 py-2.5">
              <p className="text-[11px] text-muted-foreground">
                {isTa ? "உங்களுக்கு முன் உள்ளவர்கள்" : "Patients Ahead"}
              </p>
              <p className="tabular-clinical mt-0.5 flex items-center gap-1.5 font-display text-lg font-bold text-foreground">
                <Users className="h-4 w-4 text-primary" aria-hidden="true" />
                <span>{liveQueueInfo.aheadCount}</span>
              </p>
            </div>
            <div className="rounded-[8px] border border-border bg-card px-3 py-2.5">
              <p className="text-[11px] text-muted-foreground">
                {isTa ? "தோராயமான காத்திருப்பு" : "Estimated Wait"}
              </p>
              <p className="tabular-clinical mt-0.5 flex items-center gap-1.5 font-display text-lg font-bold text-foreground">
                <Clock className="h-4 w-4 text-primary" aria-hidden="true" />
                <span>
                  {liveQueueInfo.estimatedWaitMinutes === 0
                    ? "Next Up"
                    : `~${liveQueueInfo.estimatedWaitMinutes} min`}
                </span>
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Main Split: Camera Viewfinder / Manual Entry (Left) + Clinic Desk QR Card (Right) */}
      <div className="grid gap-5 lg:grid-cols-12 items-start">
        {/* Left: Live Camera Viewfinder + Manual Code Fallback */}
        <div className="space-y-4 lg:col-span-7">
          {cameraActive ? (
            <div className="relative overflow-hidden rounded-[12px] border border-primary/50 bg-stone-950">
              <video
                ref={videoRef}
                playsInline
                muted
                className="aspect-video w-full object-cover"
              />
              <canvas ref={canvasRef} className="hidden" />
              {/* Scanner reticle overlay */}
              <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center p-6">
                <div className="relative h-44 w-44 rounded-[12px] border-2 border-primary/90 shadow-[0_0_0_9999px_rgba(12,10,9,0.45)]">
                  <ScanLine className="absolute top-1/2 left-1/2 h-8 w-8 -translate-x-1/2 -translate-y-1/2 text-primary/80" />
                </div>
                <p className="mt-4 rounded-[6px] bg-stone-950/80 px-3 py-1 text-xs font-medium text-stone-100">
                  {isTa
                    ? "மருத்துவமனை QR குறியீட்டை சட்டத்திற்குள் பிடிக்கவும்..."
                    : "Align the Sri Homoeo Care arrival QR inside the frame..."}
                </p>
              </div>
            </div>
          ) : (
            <div className="rounded-[12px] border border-dashed border-border bg-surface/60 p-5 text-center space-y-3">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-[12px] border border-primary/30 bg-card text-primary">
                <ScanLine className="h-6 w-6" aria-hidden="true" />
              </div>
              <div className="space-y-1">
                <p className="font-display text-sm font-bold text-foreground">
                  {isTa
                    ? "நேரடி கேமரா QR ஸ்கேனர் தயார் நிலையில் உள்ளது"
                    : "Live Camera QR Scanner Ready"}
                </p>
                <p className="mx-auto max-w-md text-xs leading-relaxed text-muted-foreground">
                  {isTa
                    ? "மருத்துவமனை வரவேற்புப் பகுதியில் உள்ள QR குறியீட்டை ஸ்கேன் செய்யவும் அல்லது QR படத்தைப் பதிவேற்றவும்."
                    : "Point your phone camera at the clinic reception QR poster or upload a photo of the QR code to join the digital queue immediately."}
                </p>
              </div>
            </div>
          )}

          {cameraError && (
            <div className="rounded-[10px] border border-amber-500/40 bg-amber-500/8 px-3.5 py-2.5 text-xs text-foreground">
              {cameraError}
            </div>
          )}

          {scanFeedback && (
            <div
              className={cn(
                "rounded-[10px] border px-3.5 py-2.5 text-xs leading-relaxed",
                scanFeedback.tone === "success"
                  ? "border-emerald-600/35 bg-emerald-500/10 text-foreground"
                  : scanFeedback.tone === "error"
                    ? "border-crimson/40 bg-crimson/10 text-crimson"
                    : "border-primary/35 bg-accent/40 text-foreground",
              )}
            >
              {scanFeedback.text}
            </div>
          )}

          {/* Optional Visit Reason + Manual Reception Desk Code Form */}
          <form
            onSubmit={handleManualCodeSubmit}
            className="rounded-[10px] border border-border bg-card p-4 space-y-3"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs font-semibold text-foreground">
                {isTa ? "வரவேற்பு குறியீடு வழியாக நேரடி பதிவு" : "Manual Clinic Arrival Code"}
              </p>
              <span className="font-mono text-[11px] text-muted-foreground">
                Code printed under QR:{" "}
                <strong className="text-primary">{CLINIC_CHECKIN_CODE}</strong>
              </span>
            </div>

            {!todaysActiveAppt && (
              <div>
                <label
                  htmlFor="qr-walkin-reason"
                  className="block text-[11px] font-medium text-muted-foreground"
                >
                  {isTa
                    ? "இன்றைய வருகை காரணம் (விருப்பமானது)"
                    : "Brief reason for today's visit (optional for walk-in queue)"}
                </label>
                <input
                  id="qr-walkin-reason"
                  type="text"
                  maxLength={140}
                  value={arrivalReason}
                  onChange={(e) => setArrivalReason(e.target.value)}
                  placeholder={
                    isTa
                      ? "எ.கா. சளி, தலைவலி, தொடர் ஆலோசனை..."
                      : "e.g., Seasonal migraine follow-up, acute cough, constitutional review..."
                  }
                  className="mt-1 h-9 w-full rounded-[8px] border border-input bg-background px-3 text-xs text-foreground placeholder:text-muted-foreground/70 focus:border-primary focus:outline-none"
                />
              </div>
            )}

            <div className="flex flex-col gap-2 sm:flex-row">
              <input
                type="text"
                value={manualCode}
                onChange={(e) => setManualCode(e.target.value)}
                placeholder={`Enter ${CLINIC_CHECKIN_CODE} or paste QR check-in code`}
                aria-label="Clinic reception arrival code"
                className="h-9 flex-1 rounded-[8px] border border-input bg-background px-3 font-mono text-xs text-foreground placeholder:font-sans placeholder:text-muted-foreground/70 focus:border-primary focus:outline-none"
              />
              <Button
                type="submit"
                size="sm"
                className="btn-mayfly h-9 px-4 whitespace-nowrap shrink-0"
              >
                <CheckCircle2 className="h-3.5 w-3.5" />
                <span>{isTa ? "வரிசையில் சேர்" : "Join Queue"}</span>
              </Button>
            </div>
          </form>
        </div>

        {/* Right: Scannable Clinic Reception QR Code Card (enables instant test/desktop verification) */}
        <div className="rounded-[12px] border border-border bg-surface/55 p-4 sm:p-5 space-y-3.5 lg:col-span-5">
          <div className="flex items-start justify-between gap-2">
            <div>
              <p className="font-mono text-[10px] font-semibold uppercase tracking-wider text-primary">
                Sri Homoeo Care · Desk QR
              </p>
              <h3 className="mt-0.5 font-display text-sm font-bold text-foreground">
                {isTa ? "அதிகாரப்பூர்வ வருகை QR குறியீடு" : "Official Reception Check-In QR"}
              </h3>
            </div>
            <ShieldCheck className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
          </div>

          <div className="flex flex-col items-center rounded-[10px] border border-border bg-card p-4">
            {receptionQrUrl ? (
              <img
                src={receptionQrUrl}
                alt="Sri Homoeo Care official arrival check-in QR code SHC-9496"
                className="h-44 w-44 rounded-[8px] border border-border/70 bg-[#FFFDF9] p-1.5"
              />
            ) : (
              <div className="flex h-44 w-44 items-center justify-center rounded-[8px] border border-border bg-surface text-xs text-muted-foreground">
                Generating QR...
              </div>
            )}
            <p className="tabular-clinical mt-2.5 font-mono text-xs font-bold tracking-wider text-foreground">
              {CLINIC_CHECKIN_CODE} · {DEFAULT_CHECKIN_DESK}
            </p>
            <p className="mt-0.5 text-center text-[11px] text-muted-foreground">
              Dr. Sriindhuja C · Evening Clinic 6:00–8:00 PM IST
            </p>
          </div>

          <div className="flex flex-col gap-2">
            <Button
              type="button"
              size="sm"
              disabled={!receptionQrUrl || processingScan}
              onClick={() => void handleVerifyClinicDeskQrPreview()}
              className="btn-mayfly w-full justify-center whitespace-nowrap"
            >
              <Sparkles className="h-3.5 w-3.5" />
              <span>
                {isTa ? "இந்த வரவேற்பு QR-ஐ ஸ்கேன் செய்து சேர்" : "Scan Reception QR & Join Queue Now"}
              </span>
            </Button>

            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={!receptionQrUrl}
              onClick={handleDownloadReceptionQr}
              className="w-full justify-center whitespace-nowrap"
            >
              <Download className="h-3.5 w-3.5 text-primary" />
              <span>{isTa ? "QR படத்தைப் பதிவிறக்கு" : "Download Clinic QR PNG"}</span>
            </Button>
          </div>
        </div>
      </div>
    </section>
  );
}
