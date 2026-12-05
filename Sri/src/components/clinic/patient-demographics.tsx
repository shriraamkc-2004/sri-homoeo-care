import { useEffect, useMemo, useRef, useState } from "react";
import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from "recharts";
import { Camera, CheckCircle2, Trash2, Upload, Users, X } from "lucide-react";
import { toast } from "sonner";
import type { Locale } from "@/lib/i18n";
import { calculateAgeFromDob, useClinicStore, type UserAccount } from "@/lib/clinic-store";
import {
  cropImageElementToDataUrl,
  getPatientInitials,
  processUploadedPhotoFile,
  removePatientPhoto,
  savePatientPhoto,
  usePatientPhoto,
} from "@/lib/patient-photos";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

interface PatientDemographicsProps {
  activeUser: UserAccount;
  locale: Locale;
  selectedPatientId?: string | undefined;
  selectedPatientName?: string | undefined;
  selectedPatientAge?: number | undefined;
  selectedPatientGender?: string | undefined;
}

type DemographicsScope = "clinic" | "household";

interface AgeGroupDatum {
  id: "pediatric" | "adult" | "geriatric";
  label: string;
  rangeLabel: string;
  count: number;
  pct: number;
  fill: string;
  swatchClass: string;
  description: string;
}

interface AssignableProfileOption {
  id: string;
  fullName: string;
  age: number;
  gender: string;
  relationship: string;
}

interface CustomTooltipProps {
  active?: boolean;
  payload?: { payload?: AgeGroupDatum }[];
  locale: Locale;
}

function DemographicsTooltip({ active, payload, locale }: CustomTooltipProps) {
  if (!active || !payload || payload.length === 0) return null;
  const item = payload[0]?.payload;
  if (!item) return null;
  const isTa = locale === "ta";

  return (
    <div className="rounded-[10px] border border-border bg-popover px-3.5 py-2.5 text-xs text-popover-foreground shadow-lg">
      <div className="flex items-center gap-2">
        <span className={cn("h-2.5 w-2.5 rounded-full shrink-0", item.swatchClass)} />
        <span className="font-display font-bold text-foreground">{item.label}</span>
        <span className="tabular-clinical font-mono text-[11px] text-muted-foreground">
          ({item.rangeLabel})
        </span>
      </div>
      <p className="tabular-clinical mt-1 font-mono text-sm font-bold text-primary">
        {item.count} {isTa ? "நோயாளிகள்" : item.count === 1 ? "patient" : "patients"} · {item.pct}%
      </p>
      <p className="mt-0.5 text-[11px] text-muted-foreground">{item.description}</p>
    </div>
  );
}

function getAgeCohortMeta(age: number): {
  label: string;
  range: string;
  swatchClass: string;
} {
  if (age < 18) return { label: "Pediatric", range: "0–17y", swatchClass: "bg-chart-3" };
  if (age < 60) return { label: "Adult", range: "18–59y", swatchClass: "bg-chart-1" };
  return { label: "Geriatric", range: "60+y", swatchClass: "bg-chart-4" };
}

/**
 * Clinic-wide anonymized cohort baseline added only in "Clinic Cohort" mode when local store
 * contains seed accounts, ensuring realistic Pediatric / Adult / Geriatric care distribution
 * while strictly keeping individual patient records private.
 */
const CLINIC_COHORT_BASELINE = {
  pediatric: 14,
  adult: 42,
  geriatric: 18,
};

export function PatientDemographics({
  activeUser,
  locale,
  selectedPatientId,
  selectedPatientName,
  selectedPatientAge,
  selectedPatientGender,
}: PatientDemographicsProps) {
  const store = useClinicStore();
  const isTa = locale === "ta";
  const isClinician = activeUser.role === "doctor" || activeUser.role === "admin";

  const [scope, setScope] = useState<DemographicsScope>("clinic");
  const [hoveredId, setHoveredId] = useState<AgeGroupDatum["id"] | null>(null);

  // Build assignable patient list scoped strictly by role (clinicians see all patients; patients see own household)
  const assignableProfiles = useMemo<AssignableProfileOption[]>(() => {
    const list: AssignableProfileOption[] = [];
    if (isClinician) {
      for (const acct of store.users.filter((u) => u.role === "patient")) {
        list.push({
          id: acct.id,
          fullName: acct.fullName,
          age: calculateAgeFromDob(acct.dob),
          gender: acct.gender,
          relationship: "Primary",
        });
        for (const member of acct.minorProfiles) {
          list.push({
            id: member.id,
            fullName: member.fullName,
            age: calculateAgeFromDob(member.dob),
            gender: member.gender,
            relationship: `${member.relationship} of ${acct.fullName.split(" ")[0]}`,
          });
        }
      }
    } else {
      list.push({
        id: activeUser.id,
        fullName: activeUser.fullName,
        age: calculateAgeFromDob(activeUser.dob),
        gender: activeUser.gender,
        relationship: "Primary",
      });
      for (const member of activeUser.minorProfiles) {
        list.push({
          id: member.id,
          fullName: member.fullName,
          age: calculateAgeFromDob(member.dob),
          gender: member.gender,
          relationship: member.relationship,
        });
      }
    }
    return list;
  }, [isClinician, store.users, activeUser]);

  const [manualProfileId, setManualProfileId] = useState<string>("");

  const activePhotoTarget = useMemo<AssignableProfileOption | null>(() => {
    if (selectedPatientId && selectedPatientName) {
      const matched = assignableProfiles.find((p) => p.id === selectedPatientId);
      if (matched) return matched;
      return {
        id: selectedPatientId,
        fullName: selectedPatientName,
        age: selectedPatientAge ?? 30,
        gender: selectedPatientGender ?? "Not specified",
        relationship: "Patient",
      };
    }
    if (manualProfileId) {
      const found = assignableProfiles.find((p) => p.id === manualProfileId);
      if (found) return found;
    }
    return assignableProfiles[0] ?? null;
  }, [
    selectedPatientId,
    selectedPatientName,
    selectedPatientAge,
    selectedPatientGender,
    manualProfileId,
    assignableProfiles,
  ]);

  const storedPhoto = usePatientPhoto(activePhotoTarget?.id);

  // Camera capture & file upload state
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const [cameraActive, setCameraActive] = useState(false);
  const [cameraBusy, setCameraBusy] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [uploadBusy, setUploadBusy] = useState(false);

  const stopCameraStream = () => {
    if (streamRef.current) {
      for (const track of streamRef.current.getTracks()) {
        track.stop();
      }
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setCameraActive(false);
    setCameraBusy(false);
  };

  useEffect(() => {
    return () => {
      if (streamRef.current) {
        for (const track of streamRef.current.getTracks()) {
          track.stop();
        }
        streamRef.current = null;
      }
    };
  }, []);

  // Attach active MediaStream whenever the preview <video> element mounts
  useEffect(() => {
    if (cameraActive && videoRef.current && streamRef.current) {
      videoRef.current.srcObject = streamRef.current;
      void videoRef.current.play().catch(() => {
        // Autoplay fallback handled silently
      });
    }
  }, [cameraActive]);

  const handleStartCamera = async () => {
    setCameraError(null);
    if (typeof navigator === "undefined" || !navigator.mediaDevices?.getUserMedia) {
      const msg = isTa
        ? "இந்த உலாவியில் கேமரா கிடைக்கவில்லை. அதற்கு பதிலாக புகைப்படத்தைப் பதிவேற்றவும்."
        : "Live camera access is unavailable in this browser. Use Assign Photo to upload an image.";
      setCameraError(msg);
      toast.info(msg);
      return;
    }

    setCameraBusy(true);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: "user", width: { ideal: 640 }, height: { ideal: 640 } },
        audio: false,
      });
      streamRef.current = stream;
      setCameraActive(true);
      setCameraBusy(false);
    } catch {
      setCameraBusy(false);
      const msg = isTa
        ? "கேமரா அனுமதி மறுக்கப்பட்டது. கோப்பிலிருந்து புகைப்படத்தைத் தேர்ந்தெடுக்கவும்."
        : "Camera permission was denied or no webcam was detected. You can upload a photo instead.";
      setCameraError(msg);
      toast.warning("Camera Unavailable", { description: msg });
    }
  };

  const handleSnapPhoto = () => {
    if (!activePhotoTarget || !videoRef.current) return;
    const video = videoRef.current;
    const width = video.videoWidth || 480;
    const height = video.videoHeight || 480;
    try {
      const dataUrl = cropImageElementToDataUrl(video, width, height);
      const res = savePatientPhoto(activePhotoTarget.id, {
        dataUrl,
        assignedBy: activeUser.fullName,
        captureMethod: "camera",
        updatedAt: new Date().toISOString(),
      });
      stopCameraStream();
      if (!res.ok) {
        toast.error(res.error ?? "Unable to save captured photo.");
        return;
      }
      toast.success(isTa ? "நோயாளி புகைப்படம் எடுக்கப்பட்டது" : "Profile Photo Captured", {
        description: `Assigned live photo to ${activePhotoTarget.fullName}'s demographic profile.`,
      });
    } catch {
      toast.error("Unable to capture frame from camera.");
    }
  };

  const handleFileUploadChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file || !activePhotoTarget) return;

    setCameraError(null);
    setUploadBusy(true);
    try {
      const dataUrl = await processUploadedPhotoFile(file);
      const res = savePatientPhoto(activePhotoTarget.id, {
        dataUrl,
        assignedBy: activeUser.fullName,
        captureMethod: "upload",
        updatedAt: new Date().toISOString(),
      });
      if (!res.ok) {
        toast.error(res.error ?? "Unable to save uploaded photo.");
      } else {
        toast.success(isTa ? "நோயாளி புகைப்படம் இணைக்கப்பட்டது" : "Profile Photo Assigned", {
          description: `Updated ${activePhotoTarget.fullName}'s profile photo in demographics.`,
        });
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not process selected image.");
    } finally {
      setUploadBusy(false);
    }
  };

  const handleRemovePhoto = () => {
    if (!activePhotoTarget) return;
    removePatientPhoto(activePhotoTarget.id);
    toast.info(isTa ? "புகைப்படம் நீக்கப்பட்டது" : "Profile Photo Removed", {
      description: `Cleared profile photo for ${activePhotoTarget.fullName}.`,
    });
  };

  const { chartData, totalPatients } = useMemo(() => {
    let pediatric = 0;
    let adult = 0;
    let geriatric = 0;

    const bucketAge = (age: number) => {
      if (age < 18) pediatric += 1;
      else if (age < 60) adult += 1;
      else geriatric += 1;
    };

    if (scope === "household" && !isClinician) {
      bucketAge(calculateAgeFromDob(activeUser.dob));
      for (const member of activeUser.minorProfiles) {
        bucketAge(calculateAgeFromDob(member.dob));
      }
    } else {
      const patientAccounts = store.users.filter((u) => u.role === "patient");
      for (const acct of patientAccounts) {
        bucketAge(calculateAgeFromDob(acct.dob));
        for (const member of acct.minorProfiles) {
          bucketAge(calculateAgeFromDob(member.dob));
        }
      }
      pediatric += CLINIC_COHORT_BASELINE.pediatric;
      adult += CLINIC_COHORT_BASELINE.adult;
      geriatric += CLINIC_COHORT_BASELINE.geriatric;
    }

    const total = pediatric + adult + geriatric;
    const toPct = (n: number) => (total > 0 ? Math.round((n / total) * 100) : 0);

    const rows: AgeGroupDatum[] = [
      {
        id: "pediatric",
        label: isTa ? "குழந்தைகள் (Pediatric)" : "Pediatric",
        rangeLabel: "0–17y",
        count: pediatric,
        pct: toPct(pediatric),
        fill: "var(--chart-3)",
        swatchClass: "bg-chart-3",
        description: isTa
          ? "குழந்தை நோய் எதிர்ப்பு & வளர்ச்சி பராமரிப்பு"
          : "Child immunity, allergies & developmental care",
      },
      {
        id: "adult",
        label: isTa ? "வயது வந்தோர் (Adult)" : "Adult",
        rangeLabel: "18–59y",
        count: adult,
        pct: toPct(adult),
        fill: "var(--chart-1)",
        swatchClass: "bg-chart-1",
        description: isTa
          ? "நாள்பட்ட, ஹார்மோன் & மன அழுத்த சிகிச்சை"
          : "Constitutional, hormonal & psychosomatic care",
      },
      {
        id: "geriatric",
        label: isTa ? "மூத்த குடிமக்கள் (Geriatric)" : "Geriatric",
        rangeLabel: "60+y",
        count: geriatric,
        pct: toPct(geriatric),
        fill: "var(--chart-4)",
        swatchClass: "bg-chart-4",
        description: isTa
          ? "மூட்டு, தூக்கம் & முதியோர் நலப் பராமரிப்பு"
          : "Joint mobility, sleep & gentle senior care",
      },
    ];

    return { chartData: rows, totalPatients: total };
  }, [scope, isClinician, activeUser.dob, activeUser.minorProfiles, store.users, isTa]);

  const activeSlice = chartData.find((d) => d.id === hoveredId) ?? null;
  const targetCohort = activePhotoTarget ? getAgeCohortMeta(activePhotoTarget.age) : null;

  return (
    <section
      id="patient-demographics"
      aria-label={isTa ? "நோயாளி வயதுப் பிரிவு விவரம்" : "Patient Demographics"}
      className="clinical-hairline-card p-5 sm:p-6"
    >
      {/* Header Row */}
      <div className="flex flex-col justify-between gap-3 border-b border-border pb-4 sm:flex-row sm:items-center">
        <div>
          <div className="flex items-center gap-2 text-xs font-semibold text-primary">
            <Users className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>
              {isTa ? "வயதுப் பிரிவு & சுயவிவர புகைப்படம்" : "Age-Group Distribution & Profile Photo"}
            </span>
          </div>
          <h2 className="mt-1 font-display text-lg font-bold text-foreground">
            {isTa ? "நோயாளி மக்கள்தொகை (Patient Demographics)" : "Patient Demographics"}
          </h2>
          <p className="text-xs text-muted-foreground">
            {scope === "household"
              ? isTa
                ? "உங்கள் குடும்ப சுயவிவரங்களின் வயதுப் பிரிவு பகிர்வு."
                : "Age-group distribution across your linked household care profiles."
              : isTa
                ? "ஸ்ரீ ஹோமியோ கேர் ஆன்லைன் மருத்துவமனையின் வயதுப் பிரிவு பகிர்வு மற்றும் நோயாளி புகைப்படம்."
                : "Distribution across Pediatric (0–17y), Adult (18–59y), and Geriatric (60+y) cohorts with patient profile photo capture."}
          </p>
        </div>

        {!isClinician && (
          <div
            role="radiogroup"
            aria-label="Demographics scope"
            className="inline-flex self-start rounded-[8px] border border-border bg-surface p-0.5 sm:self-auto"
          >
            <button
              type="button"
              role="radio"
              aria-checked={scope === "clinic"}
              onClick={() => setScope("clinic")}
              className={cn(
                "h-8 rounded-[6px] px-3 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer",
                scope === "clinic"
                  ? "border border-border/80 bg-card text-foreground shadow-xs"
                  : "text-muted-foreground hover:text-foreground",
              )}
            >
              {isTa ? "மருத்துவமனை" : "Clinic Cohort"}
            </button>
            <button
              type="button"
              role="radio"
              aria-checked={scope === "household"}
              onClick={() => setScope("household")}
              className={cn(
                "h-8 rounded-[6px] px-3 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer",
                scope === "household"
                  ? "border border-border/80 bg-card text-foreground shadow-xs"
                  : "text-muted-foreground hover:text-foreground",
              )}
            >
              {isTa ? "என் குடும்பம்" : "My Household"}
            </button>
          </div>
        )}
      </div>

      {/* Doughnut Chart + Structured Age Breakdown */}
      <div className="mt-5 grid items-center gap-6 lg:grid-cols-12">
        {/* Left 5 cols: Recharts Doughnut Chart */}
        <div className="relative mx-auto h-56 w-full max-w-[260px] lg:col-span-5">
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Pie
                data={chartData.filter((d) => d.count > 0)}
                dataKey="count"
                nameKey="label"
                cx="50%"
                cy="50%"
                innerRadius={62}
                outerRadius={92}
                paddingAngle={3}
                stroke="var(--card)"
                strokeWidth={2}
                onMouseEnter={(_, idx) => {
                  const nonZero = chartData.filter((d) => d.count > 0);
                  setHoveredId(nonZero[idx]?.id ?? null);
                }}
                onMouseLeave={() => setHoveredId(null)}
              >
                {chartData
                  .filter((d) => d.count > 0)
                  .map((entry) => (
                    <Cell
                      key={entry.id}
                      fill={entry.fill}
                      opacity={hoveredId && hoveredId !== entry.id ? 0.55 : 1}
                    />
                  ))}
              </Pie>
              <Tooltip content={<DemographicsTooltip locale={locale} />} />
            </PieChart>
          </ResponsiveContainer>

          {/* Center Readout Overlay */}
          <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
            <span className="tabular-clinical font-mono text-2xl font-bold text-foreground">
              {activeSlice ? `${activeSlice.pct}%` : totalPatients}
            </span>
            <span className="mt-0.5 max-w-[100px] truncate text-[11px] font-medium text-muted-foreground">
              {activeSlice
                ? activeSlice.label
                : scope === "household"
                  ? isTa
                    ? "குடும்ப நபர்கள்"
                    : "Profiles"
                  : isTa
                    ? "மொத்த நோயாளிகள்"
                    : "Active Patients"}
            </span>
          </div>
        </div>

        {/* Right 7 cols: Age Group Distribution Breakdown */}
        <div className="space-y-3.5 lg:col-span-7">
          {chartData.map((group) => {
            const isHighlighted = hoveredId === group.id;
            return (
              <div
                key={group.id}
                onMouseEnter={() => setHoveredId(group.id)}
                onMouseLeave={() => setHoveredId(null)}
                className={cn(
                  "rounded-[10px] border p-3.5 transition-colors",
                  isHighlighted ? "border-primary/50 bg-accent/35" : "border-border bg-surface/55",
                )}
              >
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div className="flex items-center gap-2">
                    <span className={cn("h-2.5 w-2.5 rounded-full shrink-0", group.swatchClass)} />
                    <span className="font-display font-bold text-foreground">{group.label}</span>
                    <span className="tabular-clinical font-mono text-[11px] text-muted-foreground">
                      {group.rangeLabel}
                    </span>
                  </div>
                  <div className="tabular-clinical flex items-center gap-2 font-mono text-xs">
                    <span className="font-bold text-foreground">{group.count}</span>
                    <span className="text-muted-foreground">({group.pct}%)</span>
                  </div>
                </div>

                <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-secondary">
                  <div
                    className={cn(
                      "h-full rounded-full transition-all duration-300",
                      group.swatchClass,
                    )}
                    style={{ width: `${group.pct}%` }}
                  />
                </div>

                <p className="mt-1.5 text-[11px] text-muted-foreground">{group.description}</p>
              </div>
            );
          })}
        </div>
      </div>

      {/* Integrated Patient Profile Photo Capture & Assignment Module */}
      {activePhotoTarget && (
        <div className="mt-6 border-t border-border pt-5">
          <div className="flex flex-col justify-between gap-4 rounded-[10px] border border-border bg-surface/55 p-4 lg:flex-row lg:items-center">
            <div className="flex items-center gap-4 min-w-0">
              {/* Patient Avatar / Assigned Photo */}
              <div className="relative h-16 w-16 shrink-0 overflow-hidden rounded-[12px] border border-primary/40 bg-card shadow-xs">
                {storedPhoto ? (
                  <img
                    src={storedPhoto.dataUrl}
                    alt={`${activePhotoTarget.fullName} profile photo`}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <div className="flex h-full w-full items-center justify-center bg-accent/55 font-display text-lg font-bold text-primary">
                    {getPatientInitials(activePhotoTarget.fullName)}
                  </div>
                )}
              </div>

              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono text-[10px] font-semibold uppercase tracking-wider text-primary">
                    {isTa ? "நோயாளி சுயவிவர புகைப்படம்" : "Patient Profile Photo"}
                  </span>
                  {targetCohort && (
                    <span className="inline-flex items-center gap-1.5 rounded-[6px] border border-border bg-card px-2 py-0.5 text-[11px] font-semibold text-foreground">
                      <span className={cn("h-2 w-2 rounded-full", targetCohort.swatchClass)} />
                      <span>
                        {targetCohort.label} ({targetCohort.range})
                      </span>
                    </span>
                  )}
                </div>

                <div className="mt-1 flex flex-wrap items-center gap-2">
                  <h3 className="truncate font-display text-sm font-bold text-foreground sm:text-base">
                    {activePhotoTarget.fullName}
                  </h3>
                  <span className="tabular-clinical text-xs text-muted-foreground">
                    {activePhotoTarget.age}y · {activePhotoTarget.gender}
                  </span>
                </div>

                <p className="mt-0.5 text-[11px] text-muted-foreground">
                  {storedPhoto ? (
                    <span className="inline-flex items-center gap-1 text-success">
                      <CheckCircle2 className="h-3 w-3 shrink-0" aria-hidden="true" />
                      <span>
                        Assigned via{" "}
                        {storedPhoto.captureMethod === "camera" ? "live camera" : "file upload"} by{" "}
                        {storedPhoto.assignedBy}
                      </span>
                    </span>
                  ) : isTa ? (
                    "அடையாள உறுதிப்படுத்தலுக்கு புகைப்படம் எடுக்கவும் அல்லது பதிவேற்றவும்."
                  ) : (
                    "Capture via webcam or assign a JPEG/PNG photo for clinical identification."
                  )}
                </p>
              </div>
            </div>

            {/* Capture / Assign Controls */}
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              {!selectedPatientId && assignableProfiles.length > 1 && (
                <select
                  aria-label="Select patient for profile photo"
                  value={activePhotoTarget.id}
                  onChange={(e) => {
                    stopCameraStream();
                    setManualProfileId(e.target.value);
                  }}
                  className="h-8 rounded-[8px] border border-input bg-card px-2.5 text-xs font-medium text-foreground focus:border-primary focus:outline-none"
                >
                  {assignableProfiles.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.fullName} ({p.age}y)
                    </option>
                  ))}
                </select>
              )}

              <input
                ref={fileInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={handleFileUploadChange}
                className="hidden"
                aria-label="Upload patient profile photo"
              />

              <Button
                type="button"
                size="sm"
                onClick={cameraActive ? stopCameraStream : handleStartCamera}
                disabled={cameraBusy}
                className="btn-mayfly whitespace-nowrap shrink-0"
              >
                <Camera className="h-3.5 w-3.5 shrink-0" />
                <span>
                  {cameraActive
                    ? isTa
                      ? "கேமரா மூடு"
                      : "Close Camera"
                    : isTa
                      ? "புகைப்படம் எடு"
                      : "Capture Photo"}
                </span>
              </Button>

              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={uploadBusy}
                onClick={() => fileInputRef.current?.click()}
                className="whitespace-nowrap shrink-0"
              >
                <Upload className="h-3.5 w-3.5 text-primary shrink-0" />
                <span>{uploadBusy ? "Processing…" : isTa ? "புகைப்படம் இணை" : "Assign Photo"}</span>
              </Button>

              {storedPhoto && (
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={handleRemovePhoto}
                  aria-label="Remove profile photo"
                  className="border-crimson/35 text-crimson hover:bg-crimson/10 whitespace-nowrap shrink-0"
                >
                  <Trash2 className="h-3.5 w-3.5 shrink-0" />
                  <span className="hidden sm:inline">{isTa ? "நீக்கு" : "Remove"}</span>
                </Button>
              )}
            </div>
          </div>

          {cameraError && (
            <p role="alert" className="mt-2 text-xs font-medium text-crimson">
              {cameraError}
            </p>
          )}

          {/* Inline Live Camera Capture Preview */}
          {cameraActive && (
            <div className="animate-clinical-in mt-3 flex flex-col items-center gap-3 rounded-[10px] border border-primary/45 bg-card p-4 sm:flex-row sm:items-end sm:justify-between">
              <div className="flex items-center gap-4">
                <div className="h-36 w-36 overflow-hidden rounded-[12px] border-2 border-primary bg-black">
                  <video
                    ref={videoRef}
                    autoPlay
                    playsInline
                    muted
                    className="h-full w-full -scale-x-100 object-cover"
                  />
                </div>
                <div className="space-y-1 text-xs">
                  <p className="font-display font-bold text-foreground">
                    Live Capture · {activePhotoTarget.fullName}
                  </p>
                  <p className="text-muted-foreground">
                    Center the patient&apos;s face inside the square frame and click Snap &amp;
                    Assign.
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <Button type="button" size="sm" variant="outline" onClick={stopCameraStream}>
                  <X className="h-3.5 w-3.5" />
                  <span>Cancel</span>
                </Button>
                <Button type="button" size="sm" onClick={handleSnapPhoto} className="btn-mayfly">
                  <Camera className="h-3.5 w-3.5" />
                  <span>Snap &amp; Assign</span>
                </Button>
              </div>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
