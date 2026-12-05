import jsQR from "jsqr";
import QRCode from "qrcode";

/**
 * Sri Homoeo Care — Clinic Arrival QR Check-In Protocol
 *
 * Official QR payload format encoded on reception stands & appointment confirmations:
 *   SHC:CHECKIN:v1|CLINIC=SHC-9496|DESK=RECEPTION-01|SESSION=EVENING
 *
 * All scanned strings are treated as untrusted input and strictly validated against
 * the clinic registration code (`SHC-9496`) before mutating the digital queue.
 */

export const CLINIC_CHECKIN_CODE = "SHC-9496";
export const DEFAULT_CHECKIN_DESK = "RECEPTION-01";

export interface ParsedClinicQrPayload {
  valid: boolean;
  clinicCode: string;
  deskCode: string;
  session: string;
  rawPayload: string;
  error?: string;
}

export function buildClinicCheckInQrString(deskCode = DEFAULT_CHECKIN_DESK): string {
  const safeDesk = deskCode.replace(/[^A-Z0-9_-]/gi, "").toUpperCase() || DEFAULT_CHECKIN_DESK;
  return `SHC:CHECKIN:v1|CLINIC=${CLINIC_CHECKIN_CODE}|DESK=${safeDesk}|SESSION=EVENING`;
}

export function parseClinicArrivalQrPayload(raw: string): ParsedClinicQrPayload {
  const trimmed = raw.trim();
  if (!trimmed || trimmed.length > 320) {
    return {
      valid: false,
      clinicCode: "",
      deskCode: "",
      session: "",
      rawPayload: trimmed.slice(0, 64),
      error: "Unrecognized QR code format.",
    };
  }

  // 1. Canonical pipe-delimited clinic check-in URI
  if (trimmed.startsWith("SHC:CHECKIN:v1|")) {
    const parts = trimmed.split("|").slice(1);
    const kv: Record<string, string> = {};
    for (const part of parts) {
      const [k, v] = part.split("=");
      if (k && v) {
        kv[k.trim().toUpperCase()] = v.trim().toUpperCase();
      }
    }
    const clinicVal = kv["CLINIC"];
    const deskVal = kv["DESK"];
    const sessionVal = kv["SESSION"];
    if (clinicVal === CLINIC_CHECKIN_CODE) {
      return {
        valid: true,
        clinicCode: CLINIC_CHECKIN_CODE,
        deskCode: deskVal || DEFAULT_CHECKIN_DESK,
        session: sessionVal || "EVENING",
        rawPayload: trimmed,
      };
    }
    return {
      valid: false,
      clinicCode: clinicVal ?? "",
      deskCode: deskVal ?? "",
      session: sessionVal ?? "",
      rawPayload: trimmed,
      error: "This QR code belongs to a different clinic registration.",
    };
  }

  // 2. JSON check-in payload (e.g. from digital kiosk display)
  if (trimmed.startsWith("{") && trimmed.endsWith("}")) {
    try {
      const parsed = JSON.parse(trimmed) as {
        type?: unknown;
        clinicCode?: unknown;
        desk?: unknown;
        session?: unknown;
      };
      if (
        typeof parsed.clinicCode === "string" &&
        parsed.clinicCode.trim().toUpperCase() === CLINIC_CHECKIN_CODE
      ) {
        return {
          valid: true,
          clinicCode: CLINIC_CHECKIN_CODE,
          deskCode:
            typeof parsed.desk === "string" && parsed.desk.trim()
              ? parsed.desk.trim().toUpperCase().slice(0, 24)
              : DEFAULT_CHECKIN_DESK,
          session:
            typeof parsed.session === "string" && parsed.session.trim()
              ? parsed.session.trim().toUpperCase().slice(0, 24)
              : "EVENING",
          rawPayload: trimmed,
        };
      }
    } catch {
      // Fall through to manual code check
    }
  }

  // 3. Direct manual clinic arrival code printed under the QR poster (e.g. SHC-9496 or 9496)
  const normalizedCode = trimmed.toUpperCase().replace(/\s+/g, "");
  if (
    normalizedCode === CLINIC_CHECKIN_CODE ||
    normalizedCode === "SHC9496" ||
    normalizedCode === "9496"
  ) {
    return {
      valid: true,
      clinicCode: CLINIC_CHECKIN_CODE,
      deskCode: "MANUAL-DESK",
      session: "EVENING",
      rawPayload: trimmed,
    };
  }

  return {
    valid: false,
    clinicCode: "",
    deskCode: "",
    session: "",
    rawPayload: trimmed.slice(0, 80),
    error:
      "Invalid clinic arrival QR code. Please scan the official Sri Homoeo Care (Reg. 9496) check-in QR.",
  };
}

/**
 * Generates a crisp high-contrast scannable PNG data URL for the official
 * Sri Homoeo Care arrival check-in QR code.
 */
export async function generateClinicCheckInQrDataUrl(
  deskCode = DEFAULT_CHECKIN_DESK,
  size = 240,
): Promise<string> {
  const payload = buildClinicCheckInQrString(deskCode);
  return QRCode.toDataURL(payload, {
    width: size,
    margin: 2,
    errorCorrectionLevel: "M",
    color: {
      dark: "#1C1917",
      light: "#FFFDF9",
    },
  });
}

/**
 * Decodes a QR matrix directly from RGBA ImageData (live camera canvas or uploaded image).
 */
export function decodeQrFromImageData(imageData: ImageData): string | null {
  const result = jsQR(imageData.data, imageData.width, imageData.height, {
    inversionAttempts: "dontInvert",
  });
  return result?.data ?? null;
}

/**
 * Loads an image file (File / Blob) or data URL onto an offscreen canvas and decodes its QR code via jsQR.
 */
export async function decodeQrFromImageSource(source: File | string): Promise<string | null> {
  const objectUrl = typeof source === "string" ? source : URL.createObjectURL(source);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error("Could not load image for QR decoding."));
      el.src = objectUrl;
    });

    const maxDim = 960;
    const scale = Math.min(1, maxDim / Math.max(img.width || 1, img.height || 1));
    const width = Math.max(1, Math.round(img.width * scale));
    const height = Math.max(1, Math.round(img.height * scale));

    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    if (!ctx) return null;

    ctx.drawImage(img, 0, 0, width, height);
    const imageData = ctx.getImageData(0, 0, width, height);
    return decodeQrFromImageData(imageData);
  } finally {
    if (typeof source !== "string") {
      URL.revokeObjectURL(objectUrl);
    }
  }
}
