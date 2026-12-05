import { useEffect, useState } from "react";

const PHOTO_STORAGE_PREFIX = "shc_patient_photo_v1::";
const PHOTO_UPDATED_EVENT = "shc:patient-photo-updated";
const ALLOWED_MIME_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);
const MAX_UPLOAD_BYTES = 5 * 1024 * 1024; // 5 MB raw upload cap
const TARGET_DIMENSION = 320;

export interface StoredPatientPhoto {
  dataUrl: string;
  assignedBy: string;
  captureMethod: "camera" | "upload";
  updatedAt: string;
}

function isSafeImageDataUrl(value: unknown): value is string {
  return (
    typeof value === "string" && /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(value)
  );
}

export function loadPatientPhoto(patientId: string): StoredPatientPhoto | null {
  if (typeof window === "undefined" || !patientId) return null;
  try {
    const raw = window.localStorage.getItem(`${PHOTO_STORAGE_PREFIX}${patientId}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<StoredPatientPhoto>;
    if (!isSafeImageDataUrl(parsed.dataUrl)) return null;
    return {
      dataUrl: parsed.dataUrl,
      assignedBy: typeof parsed.assignedBy === "string" ? parsed.assignedBy : "Clinician",
      captureMethod: parsed.captureMethod === "camera" ? "camera" : "upload",
      updatedAt: typeof parsed.updatedAt === "string" ? parsed.updatedAt : new Date().toISOString(),
    };
  } catch {
    return null;
  }
}

export function savePatientPhoto(
  patientId: string,
  photo: StoredPatientPhoto,
): { ok: boolean; error?: string } {
  if (typeof window === "undefined") return { ok: false, error: "Storage unavailable." };
  if (!isSafeImageDataUrl(photo.dataUrl)) {
    return { ok: false, error: "Only JPEG, PNG, or WebP profile photos are allowed." };
  }
  try {
    window.localStorage.setItem(`${PHOTO_STORAGE_PREFIX}${patientId}`, JSON.stringify(photo));
    window.dispatchEvent(new CustomEvent(PHOTO_UPDATED_EVENT, { detail: { patientId, photo } }));
    return { ok: true };
  } catch {
    return { ok: false, error: "Browser storage limit reached while saving photo." };
  }
}

export function removePatientPhoto(patientId: string): void {
  if (typeof window === "undefined" || !patientId) return;
  try {
    window.localStorage.removeItem(`${PHOTO_STORAGE_PREFIX}${patientId}`);
    window.dispatchEvent(
      new CustomEvent(PHOTO_UPDATED_EVENT, { detail: { patientId, photo: null } }),
    );
  } catch {
    // Ignore storage errors
  }
}

/**
 * Center-crops any video frame or uploaded image onto a 320x320 square canvas
 * and encodes a lightweight JPEG data URL for fast clinical rendering.
 */
export function cropImageElementToDataUrl(
  source: HTMLVideoElement | HTMLImageElement,
  sourceWidth: number,
  sourceHeight: number,
): string {
  const canvas = document.createElement("canvas");
  canvas.width = TARGET_DIMENSION;
  canvas.height = TARGET_DIMENSION;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas rendering context unavailable.");

  const side = Math.min(sourceWidth, sourceHeight);
  const sx = Math.max(0, Math.floor((sourceWidth - side) / 2));
  const sy = Math.max(0, Math.floor((sourceHeight - side) / 2));

  ctx.drawImage(source, sx, sy, side, side, 0, 0, TARGET_DIMENSION, TARGET_DIMENSION);
  return canvas.toDataURL("image/jpeg", 0.85);
}

export function processUploadedPhotoFile(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    if (!ALLOWED_MIME_TYPES.has(file.type)) {
      reject(new Error("Unsupported file type. Please choose a JPEG, PNG, or WebP image."));
      return;
    }
    if (file.size > MAX_UPLOAD_BYTES) {
      reject(new Error("Image is larger than 5 MB. Please pick a smaller photo."));
      return;
    }

    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Unable to read the selected photo."));
    reader.onload = () => {
      const result = typeof reader.result === "string" ? reader.result : "";
      const img = new Image();
      img.onload = () => {
        try {
          const cropped = cropImageElementToDataUrl(img, img.naturalWidth, img.naturalHeight);
          resolve(cropped);
        } catch (err) {
          reject(err instanceof Error ? err : new Error("Could not process image."));
        }
      };
      img.onerror = () => reject(new Error("Selected file is not a valid image."));
      img.src = result;
    };
    reader.readAsDataURL(file);
  });
}

export function getPatientInitials(fullName: string): string {
  const parts = fullName.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "PT";
  if (parts.length === 1) return parts[0]!.slice(0, 2).toUpperCase();
  return `${parts[0]![0] ?? ""}${parts[parts.length - 1]![0] ?? ""}`.toUpperCase();
}

export function usePatientPhoto(patientId?: string): StoredPatientPhoto | null {
  const [photo, setPhoto] = useState<StoredPatientPhoto | null>(null);

  useEffect(() => {
    if (!patientId) {
      setPhoto(null);
      return;
    }
    setPhoto(loadPatientPhoto(patientId));

    const handleUpdate = (event: Event) => {
      const custom = event as CustomEvent<{ patientId: string; photo: StoredPatientPhoto | null }>;
      if (custom.detail?.patientId === patientId) {
        setPhoto(custom.detail.photo);
      }
    };

    window.addEventListener(PHOTO_UPDATED_EVENT, handleUpdate);
    return () => window.removeEventListener(PHOTO_UPDATED_EVENT, handleUpdate);
  }, [patientId]);

  return photo;
}
