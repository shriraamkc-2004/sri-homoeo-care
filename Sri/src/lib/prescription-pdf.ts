import {
  formatSlotRange,
  type AppointmentEntity,
  type PrescriptionVersion,
} from "@/lib/clinic-store";
import type { DailyVitalsEntry } from "@/lib/daily-vitals";
import { CLINIC_WHATSAPP_DISPLAY } from "@/components/clinic/clinical-primitives";

/**
 * Escapes ASCII text for PDF literal string syntax inside parentheses.
 */
function pdfEscape(input: string): string {
  return input
    .replace(/[^\x20-\x7E]/g, " ")
    .replace(/\\/g, "\\\\")
    .replace(/\(/g, "\\(")
    .replace(/\)/g, "\\)");
}

/**
 * Wraps long text into fixed character-width lines for clean A4 layout.
 */
function wrapText(text: string, maxChars: number): string[] {
  const words = text.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return [];
  const lines: string[] = [];
  let current = "";

  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (candidate.length <= maxChars) {
      current = candidate;
    } else {
      if (current) lines.push(current);
      current = word;
    }
  }
  if (current) lines.push(current);
  return lines;
}

interface PdfLineSpec {
  text: string;
  font: "F1" | "F2";
  size: number;
  gapBefore?: number;
  indent?: number;
}

/**
 * Generates a standards-compliant multi-page A4 PDF 1.4 binary Blob for a digital prescription,
 * formally formatted with the Sri Homoeo Care clinic letterhead, crest, credentials, Rx remedy table,
 * dietary precautions, and Dr. Sriindhuja C's digital signature block.
 * Strictly uses only patient-visible prescription fields (never privateClinicalNotes).
 */
export function buildPrescriptionPdfBlob(appt: AppointmentEntity, rx: PrescriptionVersion): Blob {
  const PAGE_W = 595;
  const PAGE_H = 842;
  const MARGIN_L = 40;
  const MARGIN_R = 40;
  const CONTENT_W = PAGE_W - MARGIN_L - MARGIN_R; // 515pt
  const MIN_Y = 72;

  const verificationCode = `SHC-RX-${appt.date.replace(/-/g, "")}-${appt.token}-V${rx.version}`;
  const issuedDisplay = new Date(rx.issuedAt).toLocaleString("en-IN", {
    timeZone: "Asia/Kolkata",
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
  const channelLabel =
    appt.callChannel === "whatsapp_video"
      ? "WhatsApp Video"
      : appt.callChannel === "whatsapp_voice"
        ? "WhatsApp Voice"
        : "Cellular Phone";

  // Helper PDF command builders
  const fillColor = (r: number, g: number, b: number) =>
    `${r.toFixed(3)} ${g.toFixed(3)} ${b.toFixed(3)} rg`;
  const strokeColor = (r: number, g: number, b: number) =>
    `${r.toFixed(3)} ${g.toFixed(3)} ${b.toFixed(3)} RG`;
  const fillRect = (x: number, y: number, w: number, h: number, r: number, g: number, b: number) =>
    `q ${fillColor(r, g, b)} ${x} ${y} ${w} ${h} re f Q`;
  const strokeRect = (
    x: number,
    y: number,
    w: number,
    h: number,
    lw: number,
    r: number,
    g: number,
    b: number,
  ) => `q ${lw} w ${strokeColor(r, g, b)} ${x} ${y} ${w} ${h} re S Q`;
  const drawLine = (
    x1: number,
    y1: number,
    x2: number,
    y2: number,
    lw: number,
    r: number,
    g: number,
    b: number,
  ) => `q ${lw} w ${strokeColor(r, g, b)} ${x1} ${y1} m ${x2} ${y2} l S Q`;
  const drawText = (
    font: "F1" | "F2" | "F3" | "F4",
    size: number,
    x: number,
    y: number,
    text: string,
    r = 0.102,
    g = 0.114,
    b = 0.129,
  ) =>
    `q ${fillColor(r, g, b)} BT /${font} ${size} Tf 1 0 0 1 ${x} ${y} Tm (${pdfEscape(text)}) Tj ET Q`;

  // Brand RGB triplets (Charcoal, Gold, Ivory, Surface, Muted Slate, Hairline, White, Crimson)
  const CHARCOAL = [0.102, 0.114, 0.129] as const;
  const GOLD = [0.71, 0.541, 0.29] as const;
  const GOLD_DARK = [0.545, 0.404, 0.196] as const;
  const IVORY = [0.98, 0.969, 0.941] as const;
  const SURFACE = [0.965, 0.957, 0.937] as const;
  const SLATE = [0.38, 0.4, 0.435] as const;
  const BORDER = [0.855, 0.835, 0.796] as const;
  const WHITE = [1, 1, 1] as const;
  const CRIMSON = [0.78, 0.165, 0.165] as const;

  const pages: string[][] = [];
  let cmds: string[] = [];
  let y = PAGE_H;

  const pushFirstPageLetterhead = () => {
    cmds = [];
    pages.push(cmds);
    // Top deep charcoal accent bar + full-bleed warm ivory letterhead band
    cmds.push(fillRect(0, PAGE_H - 9, PAGE_W, 9, ...CHARCOAL));
    cmds.push(fillRect(0, PAGE_H - 116, PAGE_W, 107, ...IVORY));
    // Metallic gold double horizontal rules at bottom of letterhead
    cmds.push(drawLine(MARGIN_L, PAGE_H - 116, PAGE_W - MARGIN_R, PAGE_H - 116, 1.6, ...GOLD));
    cmds.push(drawLine(MARGIN_L, PAGE_H - 120, PAGE_W - MARGIN_R, PAGE_H - 120, 0.5, ...GOLD));

    // Left Clinic Crest Emblem (Charcoal box with gold inner hairline + SHC serif monogram)
    cmds.push(fillRect(MARGIN_L, PAGE_H - 95, 54, 54, ...CHARCOAL));
    cmds.push(strokeRect(MARGIN_L + 3.5, PAGE_H - 91.5, 47, 47, 0.9, ...GOLD));
    cmds.push(drawText("F3", 15, MARGIN_L + 10.5, PAGE_H - 68, "SHC", ...GOLD));
    cmds.push(drawText("F2", 6.2, MARGIN_L + 12, PAGE_H - 83, "REG 9496", ...WHITE));

    // Clinic Wordmark & Slogan
    cmds.push(drawText("F3", 19, MARGIN_L + 66, PAGE_H - 59, "SRI HOMOEO CARE", ...CHARCOAL));
    cmds.push(
      drawText(
        "F4",
        9.5,
        MARGIN_L + 66,
        PAGE_H - 74,
        "Cure at the Core  |  Classical Constitutional Homoeopathy",
        ...GOLD_DARK,
      ),
    );
    cmds.push(
      drawText(
        "F1",
        8.2,
        MARGIN_L + 66,
        PAGE_H - 88,
        "100% Online Consultation Clinic  |  Evening Hours: Daily 6:00 PM - 8:00 PM IST",
        ...SLATE,
      ),
    );
    cmds.push(
      drawText(
        "F1",
        8,
        MARGIN_L + 66,
        PAGE_H - 101,
        "Digital Prescription Vault  |  Doorstep Homoeopathic Remedy Dispatch",
        ...SLATE,
      ),
    );

    // Vertical subtle hairline separator before clinician credentials
    cmds.push(drawLine(372, PAGE_H - 42, 372, PAGE_H - 102, 0.6, ...BORDER));

    // Right Clinician Credentials Block
    cmds.push(drawText("F2", 11, 384, PAGE_H - 55, "Dr. Sriindhuja C", ...CHARCOAL));
    cmds.push(drawText("F1", 8.5, 384, PAGE_H - 68, "BHMS, MSc (Psychology)", ...SLATE));
    cmds.push(drawText("F2", 8.5, 384, PAGE_H - 81, "Medical Reg. No: 9496", ...GOLD_DARK));
    cmds.push(
      drawText("F1", 8.2, 384, PAGE_H - 94, `WhatsApp: ${CLINIC_WHATSAPP_DISPLAY}`, ...CHARCOAL),
    );
    cmds.push(drawText("F1", 7.8, 384, PAGE_H - 106, "Online Portal: srihomoeocare.in", ...SLATE));

    // Document Classification Strip
    cmds.push(
      drawText("F2", 10.5, MARGIN_L, PAGE_H - 138, "OFFICIAL DIGITAL PRESCRIPTION", ...CHARCOAL),
    );
    cmds.push(drawText("F2", 8.5, 355, PAGE_H - 138, `Ref: ${verificationCode}`, ...GOLD_DARK));
    y = PAGE_H - 152;
  };

  const pushContinuationPage = () => {
    cmds = [];
    pages.push(cmds);
    cmds.push(fillRect(0, PAGE_H - 6, PAGE_W, 6, ...CHARCOAL));
    cmds.push(fillRect(0, PAGE_H - 46, PAGE_W, 40, ...IVORY));
    cmds.push(drawLine(MARGIN_L, PAGE_H - 46, PAGE_W - MARGIN_R, PAGE_H - 46, 1, ...GOLD));
    cmds.push(
      drawText(
        "F3",
        11,
        MARGIN_L,
        PAGE_H - 30,
        "SRI HOMOEO CARE  -  DIGITAL PRESCRIPTION (CONTINUED)",
        ...CHARCOAL,
      ),
    );
    cmds.push(
      drawText(
        "F2",
        8.2,
        365,
        PAGE_H - 30,
        `${appt.token}  |  v${rx.version}  |  ${appt.patientName.slice(0, 22)}`,
        ...GOLD_DARK,
      ),
    );
    y = PAGE_H - 68;
  };

  const ensureSpace = (neededHeight: number) => {
    if (y - neededHeight < MIN_Y) {
      pushContinuationPage();
    }
  };

  // Start Page 1 with Official Clinic Letterhead
  pushFirstPageLetterhead();

  // ==================== PATIENT & CONSULTATION DETAILS CARD ====================
  const reasonLines = wrapText(appt.reason || "Constitutional Consultation", 44).slice(0, 2);
  const allergyText = appt.allergies?.trim() || "None known (NKDA)";
  const hasAllergyAlert =
    Boolean(appt.allergies?.trim()) &&
    !/^(none|nil|n\/a|nkda|no known)/i.test(appt.allergies.trim());
  const allergyLines = wrapText(allergyText, 44).slice(0, 2);

  const metaBoxH =
    82 + Math.max(reasonLines.length - 1, 0) * 11 + Math.max(allergyLines.length - 1, 0) * 11;
  const metaBottom = y - metaBoxH;
  cmds.push(fillRect(MARGIN_L, metaBottom, CONTENT_W, metaBoxH, ...SURFACE));
  cmds.push(strokeRect(MARGIN_L, metaBottom, CONTENT_W, metaBoxH, 0.75, ...BORDER));
  cmds.push(drawLine(MARGIN_L + 275, metaBottom + 10, MARGIN_L + 275, y - 10, 0.6, ...BORDER));

  // Left Column: Patient Demographics & Complaint
  let ly = y - 16;
  cmds.push(drawText("F2", 7.5, MARGIN_L + 12, ly, "PATIENT NAME & DEMOGRAPHICS", ...SLATE));
  ly -= 13;
  cmds.push(
    drawText(
      "F2",
      10.5,
      MARGIN_L + 12,
      ly,
      `${appt.patientName}  (${appt.patientAge} yrs, ${appt.patientGender})`,
      ...CHARCOAL,
    ),
  );
  ly -= 15;
  cmds.push(drawText("F2", 7.5, MARGIN_L + 12, ly, "CONSULTATION REASON", ...SLATE));
  ly -= 11;
  for (const line of reasonLines) {
    cmds.push(drawText("F1", 8.8, MARGIN_L + 12, ly, line, ...CHARCOAL));
    ly -= 11;
  }
  ly -= 3;
  cmds.push(
    drawText(
      "F2",
      7.5,
      MARGIN_L + 12,
      ly,
      hasAllergyAlert ? "ALLERGY ALERT" : "KNOWN ALLERGIES",
      ...(hasAllergyAlert ? CRIMSON : SLATE),
    ),
  );
  ly -= 11;
  for (const line of allergyLines) {
    cmds.push(
      drawText(
        hasAllergyAlert ? "F2" : "F1",
        8.6,
        MARGIN_L + 12,
        ly,
        line,
        ...(hasAllergyAlert ? CRIMSON : CHARCOAL),
      ),
    );
    ly -= 11;
  }

  // Right Column: Consultation Token, Date, Slot & Rx Version
  let ry = y - 16;
  const rxColX = MARGIN_L + 288;
  cmds.push(drawText("F2", 7.5, rxColX, ry, "CONSULTATION TOKEN & VERSION", ...SLATE));
  ry -= 13;
  cmds.push(
    drawText(
      "F2",
      10,
      rxColX,
      ry,
      `${appt.token}  |  Prescription v${rx.version} (${rx.isCurrent ? "Current" : "Archived"})`,
      ...GOLD_DARK,
    ),
  );
  ry -= 15;
  cmds.push(drawText("F2", 7.5, rxColX, ry, "DATE & EVENING SLOT (IST)", ...SLATE));
  ry -= 11;
  cmds.push(
    drawText(
      "F1",
      8.8,
      rxColX,
      ry,
      `${appt.date}  |  ${formatSlotRange(appt.slotTime)}`,
      ...CHARCOAL,
    ),
  );
  ry -= 14;
  cmds.push(drawText("F2", 7.5, rxColX, ry, "CHANNEL & ISSUED TIMESTAMP", ...SLATE));
  ry -= 11;
  cmds.push(drawText("F1", 8.4, rxColX, ry, `${channelLabel}  |  ${issuedDisplay}`, ...CHARCOAL));

  y = metaBottom - 22;

  // ==================== Rx INSIGNIA & PRESCRIBED REMEDIES TABLE ====================
  ensureSpace(64);
  cmds.push(drawText("F3", 20, MARGIN_L, y - 4, "Rx", ...GOLD_DARK));
  cmds.push(
    drawText("F2", 10.5, MARGIN_L + 30, y, "PRESCRIBED HOMOEOPATHIC REMEDIES", ...CHARCOAL),
  );
  cmds.push(drawLine(MARGIN_L + 30, y - 5, PAGE_W - MARGIN_R, y - 5, 0.8, ...GOLD));
  y -= 20;

  const drawRemedyTableHeader = () => {
    cmds.push(fillRect(MARGIN_L, y - 18, CONTENT_W, 18, ...CHARCOAL));
    cmds.push(drawText("F2", 7.8, MARGIN_L + 8, y - 12, "#", ...WHITE));
    cmds.push(drawText("F2", 7.8, MARGIN_L + 26, y - 12, "REMEDY & POTENCY", ...WHITE));
    cmds.push(drawText("F2", 7.8, MARGIN_L + 188, y - 12, "FORM", ...WHITE));
    cmds.push(drawText("F2", 7.8, MARGIN_L + 292, y - 12, "DOSAGE & FREQUENCY", ...WHITE));
    cmds.push(drawText("F2", 7.8, MARGIN_L + 446, y - 12, "DURATION", ...WHITE));
    y -= 18;
  };

  drawRemedyTableHeader();

  if (rx.remedies.length === 0) {
    const emptyH = 26;
    cmds.push(fillRect(MARGIN_L, y - emptyH, CONTENT_W, emptyH, ...IVORY));
    cmds.push(strokeRect(MARGIN_L, y - emptyH, CONTENT_W, emptyH, 0.5, ...BORDER));
    cmds.push(
      drawText(
        "F4",
        9,
        MARGIN_L + 12,
        y - 16,
        "No specific homoeopathic remedies listed on this version.",
        ...SLATE,
      ),
    );
    y -= emptyH;
  } else {
    rx.remedies.forEach((remedy, idx) => {
      const nameLines = wrapText(`${remedy.remedyName} ${remedy.potency}`, 26);
      const formLines = wrapText(remedy.form || "Globules", 17);
      const freqLines = wrapText(remedy.frequency || "As directed", 26);
      const durLines = wrapText(remedy.duration || "14 Days", 12);
      const noteLines = remedy.instructions?.trim()
        ? wrapText(`Special Guidance: ${remedy.instructions.trim()}`, 82)
        : [];

      const mainLineCount = Math.max(
        nameLines.length,
        formLines.length,
        freqLines.length,
        durLines.length,
        1,
      );
      const rowH = 12 + mainLineCount * 12 + (noteLines.length > 0 ? noteLines.length * 10 + 5 : 0);

      if (y - rowH < MIN_Y) {
        pushContinuationPage();
        drawRemedyTableHeader();
      }

      const rowBottom = y - rowH;
      if (idx % 2 === 1) {
        cmds.push(fillRect(MARGIN_L, rowBottom, CONTENT_W, rowH, ...IVORY));
      }
      cmds.push(strokeRect(MARGIN_L, rowBottom, CONTENT_W, rowH, 0.5, ...BORDER));

      const baseLineY = y - 13;
      cmds.push(drawText("F2", 8.8, MARGIN_L + 8, baseLineY, `${idx + 1}.`, ...GOLD_DARK));

      nameLines.forEach((l, i) => {
        cmds.push(drawText("F2", 8.8, MARGIN_L + 26, baseLineY - i * 12, l, ...CHARCOAL));
      });
      formLines.forEach((l, i) => {
        cmds.push(drawText("F1", 8.5, MARGIN_L + 188, baseLineY - i * 12, l, ...SLATE));
      });
      freqLines.forEach((l, i) => {
        cmds.push(drawText("F1", 8.5, MARGIN_L + 292, baseLineY - i * 12, l, ...CHARCOAL));
      });
      durLines.forEach((l, i) => {
        cmds.push(drawText("F2", 8.5, MARGIN_L + 446, baseLineY - i * 12, l, ...CHARCOAL));
      });

      if (noteLines.length > 0) {
        let ny = baseLineY - mainLineCount * 12 - 2;
        for (const nLine of noteLines) {
          cmds.push(drawText("F4", 8, MARGIN_L + 26, ny, nLine, ...SLATE));
          ny -= 10;
        }
      }

      y = rowBottom;
    });
  }

  y -= 20;

  // ==================== DIETARY & LIFESTYLE PRECAUTIONS BOX ====================
  const guidelines =
    rx.dietaryGuidelines.length > 0
      ? rx.dietaryGuidelines
      : [
          "Maintain a 20-30 minute gap before and after remedies from coffee, strong mint, raw onion, or camphor.",
          "Store homoeopathic globules in a cool, dry place away from direct sunlight and strong aromas.",
        ];
  const wrappedGuidelines = guidelines.map((g) => wrapText(g, 82));
  const totalGuideLines = wrappedGuidelines.reduce((sum, arr) => sum + arr.length, 0);
  const dietBoxH = 26 + totalGuideLines * 12 + guidelines.length * 4;

  ensureSpace(dietBoxH + 14);
  const dietBottom = y - dietBoxH;
  cmds.push(fillRect(MARGIN_L, dietBottom, CONTENT_W, dietBoxH, ...SURFACE));
  cmds.push(strokeRect(MARGIN_L, dietBottom, CONTENT_W, dietBoxH, 0.7, ...BORDER));
  cmds.push(
    drawText(
      "F2",
      9.2,
      MARGIN_L + 12,
      y - 15,
      "DIETARY, STORAGE & LIFESTYLE GUIDELINES",
      ...CHARCOAL,
    ),
  );
  let dy = y - 30;
  for (const lines of wrappedGuidelines) {
    lines.forEach((line, lIdx) => {
      if (lIdx === 0) {
        cmds.push(drawText("F2", 9, MARGIN_L + 12, dy, "-", ...GOLD_DARK));
      }
      cmds.push(drawText("F1", 8.8, MARGIN_L + 22, dy, line, ...CHARCOAL));
      dy -= 12;
    });
    dy -= 4;
  }
  y = dietBottom - 16;

  // ==================== DOCTOR'S PATIENT SUMMARY & FOLLOW-UP ====================
  if (rx.patientSummaryNote?.trim()) {
    const summaryLines = wrapText(rx.patientSummaryNote.trim(), 86);
    const sumBoxH = 26 + summaryLines.length * 12.5;
    ensureSpace(sumBoxH + 14);
    const sumBottom = y - sumBoxH;
    cmds.push(fillRect(MARGIN_L, sumBottom, CONTENT_W, sumBoxH, ...IVORY));
    cmds.push(strokeRect(MARGIN_L, sumBottom, CONTENT_W, sumBoxH, 0.75, ...GOLD));
    cmds.push(
      drawText(
        "F2",
        9.2,
        MARGIN_L + 12,
        y - 15,
        "CLINICAL FOLLOW-UP & PATIENT GUIDANCE",
        ...GOLD_DARK,
      ),
    );
    let sy = y - 30;
    for (const line of summaryLines) {
      cmds.push(drawText("F1", 8.8, MARGIN_L + 12, sy, line, ...CHARCOAL));
      sy -= 12.5;
    }
    y = sumBottom - 20;
  }

  // ==================== DIGITAL SIGNATURE & AUTHENTICATION BLOCK ====================
  ensureSpace(92);
  const sigTop = Math.min(y, 165);
  cmds.push(drawLine(MARGIN_L, sigTop, PAGE_W - MARGIN_R, sigTop, 0.6, ...BORDER));

  // Left: Clinical Verification & Telehealth Notice
  cmds.push(
    drawText(
      "F2",
      8.2,
      MARGIN_L,
      sigTop - 16,
      "DIGITAL VERIFICATION & CLINICAL NOTICE",
      ...CHARCOAL,
    ),
  );
  cmds.push(
    drawText(
      "F1",
      7.8,
      MARGIN_L,
      sigTop - 28,
      `Document ID: ${verificationCode}  |  Retained in Sri Homoeo Care Vault`,
      ...SLATE,
    ),
  );
  cmds.push(
    drawText(
      "F1",
      7.8,
      MARGIN_L,
      sigTop - 40,
      "Strictly online classical homoeopathic consultation. Not valid for acute emergencies.",
      ...SLATE,
    ),
  );
  cmds.push(
    drawText(
      "F1",
      7.8,
      MARGIN_L,
      sigTop - 52,
      `For dosage clarification or remedy dispatch, WhatsApp ${CLINIC_WHATSAPP_DISPLAY}.`,
      ...SLATE,
    ),
  );

  // Right: Formal Doctor Signature Stamp
  const sigX = 368;
  cmds.push(drawText("F4", 9, sigX, sigTop - 18, "Digitally Signed & Authorised", ...GOLD_DARK));
  cmds.push(drawLine(sigX, sigTop - 25, PAGE_W - MARGIN_R, sigTop - 25, 0.9, ...GOLD));
  cmds.push(drawText("F3", 11.5, sigX, sigTop - 39, "Dr. Sriindhuja C", ...CHARCOAL));
  cmds.push(
    drawText("F1", 8.2, sigX, sigTop - 51, "BHMS, MSc (Psychology)  |  Reg. No: 9496", ...SLATE),
  );
  cmds.push(drawText("F1", 7.8, sigX, sigTop - 62, `Issued: ${issuedDisplay} IST`, ...SLATE));

  // ==================== LETTERHEAD PAGE FOOTERS ====================
  const totalPages = pages.length;
  pages.forEach((pageCmds, idx) => {
    pageCmds.push(drawLine(MARGIN_L, 42, PAGE_W - MARGIN_R, 42, 0.7, ...GOLD));
    pageCmds.push(
      drawText(
        "F1",
        7.6,
        MARGIN_L,
        29,
        `Sri Homoeo Care  |  Cure at the Core  |  Dr. Sriindhuja C (Reg. No: 9496)  |  WhatsApp: ${CLINIC_WHATSAPP_DISPLAY}`,
        ...SLATE,
      ),
    );
    pageCmds.push(
      drawText(
        "F2",
        7.8,
        PAGE_W - MARGIN_R - 52,
        29,
        `Page ${idx + 1} of ${totalPages}`,
        ...CHARCOAL,
      ),
    );
  });

  // Assemble PDF 1.4 binary with 4 Type1 fonts (F1..F4)
  const encoder = new TextEncoder();
  // Objects: 1=Catalog, 2=Pages, 3=Helvetica(F1), 4=Helvetica-Bold(F2), 5=Times-Bold(F3), 6=Helvetica-Oblique(F4)
  // For page i: Page obj = 7 + i*2, Content obj = 8 + i*2
  const kidsRefs = pages.map((_, i) => `${7 + i * 2} 0 R`).join(" ");
  const objects: string[] = [
    "1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n",
    `2 0 obj\n<< /Type /Pages /Kids [${kidsRefs}] /Count ${totalPages} >>\nendobj\n`,
    "3 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n",
    "4 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>\nendobj\n",
    "5 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Times-Bold >>\nendobj\n",
    "6 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Oblique >>\nendobj\n",
  ];

  pages.forEach((pageCmds, i) => {
    const pageObjId = 7 + i * 2;
    const contentObjId = 8 + i * 2;
    const streamContent = pageCmds.join("\n");
    const streamByteLen = encoder.encode(streamContent).length;
    objects.push(
      `${pageObjId} 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${PAGE_W} ${PAGE_H}] /Resources << /Font << /F1 3 0 R /F2 4 0 R /F3 5 0 R /F4 6 0 R >> >> /Contents ${contentObjId} 0 R >>\nendobj\n`,
    );
    objects.push(
      `${contentObjId} 0 obj\n<< /Length ${streamByteLen} >>\nstream\n${streamContent}\nendstream\nendobj\n`,
    );
  });

  let pdf = "%PDF-1.4\n";
  const offsets: number[] = [0];
  for (const obj of objects) {
    offsets.push(encoder.encode(pdf).length);
    pdf += obj;
  }
  const xrefOffset = encoder.encode(pdf).length;
  pdf += `xref\n0 ${objects.length + 1}\n`;
  pdf += "0000000000 65535 f \n";
  for (let i = 1; i <= objects.length; i++) {
    const off = String(offsets[i] ?? 0).padStart(10, "0");
    pdf += `${off} 00000 n \n`;
  }
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`;

  return new Blob([pdf], { type: "application/pdf" });
}

/**
 * Renders an array of PdfLineSpec items into a multi-page standards-compliant PDF 1.4 Blob.
 * Automatically paginates across A4 pages with clean page footers.
 */
function renderSpecsToPdfBlob(specs: PdfLineSpec[]): Blob {
  const leftMargin = 48;
  const topY = 788;
  const minY = 58;

  const pageCommands: string[][] = [[]];
  let y = topY;

  for (const spec of specs) {
    const lineHeight = Math.round(spec.size * 1.35);
    const nextY = y - (spec.gapBefore ?? 0);
    if (nextY < minY) {
      pageCommands.push([]);
      y = topY;
    } else {
      y = nextY;
    }
    const x = leftMargin + (spec.indent ?? 0);
    const currentPage = pageCommands[pageCommands.length - 1]!;
    currentPage.push(
      `BT /${spec.font} ${spec.size} Tf 1 0 0 1 ${x} ${y} Tm (${pdfEscape(spec.text)}) Tj ET`,
    );
    y -= lineHeight;
  }

  const totalPages = pageCommands.length;
  // Add subtle page footer to every page
  pageCommands.forEach((cmds, idx) => {
    const footerText = `Sri Homoeo Care - Reg. No: 9496 - Page ${idx + 1} of ${totalPages}`;
    cmds.push(`BT /F1 8 Tf 1 0 0 1 ${leftMargin} 30 Tm (${pdfEscape(footerText)}) Tj ET`);
  });

  const encoder = new TextEncoder();
  // Object numbering:
  // 1 = Catalog, 2 = Pages, 3 = Helvetica, 4 = Helvetica-Bold
  // For each page i (0..N-1): Page obj = 5 + i*2, Content stream obj = 6 + i*2
  const kidsRefs = pageCommands.map((_, i) => `${5 + i * 2} 0 R`).join(" ");
  const objects: string[] = [
    "1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n",
    `2 0 obj\n<< /Type /Pages /Kids [${kidsRefs}] /Count ${totalPages} >>\nendobj\n`,
    "3 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n",
    "4 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>\nendobj\n",
  ];

  pageCommands.forEach((cmds, i) => {
    const pageObjId = 5 + i * 2;
    const contentObjId = 6 + i * 2;
    const streamContent = cmds.join("\n");
    const streamByteLen = encoder.encode(streamContent).length;
    objects.push(
      `${pageObjId} 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents ${contentObjId} 0 R >>\nendobj\n`,
    );
    objects.push(
      `${contentObjId} 0 obj\n<< /Length ${streamByteLen} >>\nstream\n${streamContent}\nendstream\nendobj\n`,
    );
  });

  let pdf = "%PDF-1.4\n";
  const offsets: number[] = [0];

  for (const obj of objects) {
    offsets.push(encoder.encode(pdf).length);
    pdf += obj;
  }

  const xrefOffset = encoder.encode(pdf).length;
  pdf += `xref\n0 ${objects.length + 1}\n`;
  pdf += "0000000000 65535 f \n";
  for (let i = 1; i <= objects.length; i++) {
    const off = String(offsets[i] ?? 0).padStart(10, "0");
    pdf += `${off} 00000 n \n`;
  }
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`;

  return new Blob([pdf], { type: "application/pdf" });
}

export function downloadPrescriptionPdf(appt: AppointmentEntity, rx: PrescriptionVersion): string {
  const filename = `SriHomoeoCare_${appt.token}_Prescription_v${rx.version}_${appt.date}.pdf`;
  const blob = buildPrescriptionPdfBlob(appt, rx);
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  return filename;
}

export interface PatientHistoryPdfInput {
  patientName: string;
  patientId?: string | undefined;
  patientContact?: string | undefined;
  allergies?: string[] | undefined;
  appointments: AppointmentEntity[];
  prescriptions: { appt: AppointmentEntity; rx: PrescriptionVersion }[];
  trackedVitals?: DailyVitalsEntry[] | undefined;
  latestTriageVitals?:
    | {
        bp?: string | undefined;
        temperature?: string | undefined;
        pulse?: string | undefined;
        recordedAt?: string | undefined;
      }
    | undefined;
  compositeWellnessScore?: number | undefined;
  latestWellnessDate?: string | undefined;
}

/**
 * Generates a multi-page clinical PDF 1.4 summary of a patient's recent visits and digital prescriptions.
 * Strictly excludes doctor-only privateClinicalNotes.
 */
export function buildPatientHistoryPdfBlob(input: PatientHistoryPdfInput): Blob {
  const exportedAt = new Date().toLocaleString("en-IN", {
    timeZone: "Asia/Kolkata",
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });

  const sortedVisits = [...input.appointments].sort((a, b) =>
    `${b.date}T${b.slotTime}`.localeCompare(`${a.date}T${a.slotTime}`),
  );
  const completedCount = sortedVisits.filter((a) => a.status === "Completed").length;
  const lastCompleted = sortedVisits.find((a) => a.status === "Completed");
  const nextUpcoming = [...input.appointments]
    .filter(
      (a) =>
        a.status === "Booked" ||
        a.status === "Waiting" ||
        a.status === "In Consultation" ||
        a.status === "Rescheduled",
    )
    .sort((a, b) => `${a.date}T${a.slotTime}`.localeCompare(`${b.date}T${b.slotTime}`))[0];

  const docIntegrityCode = `SHC-SEC-${new Date().toISOString().slice(0, 10).replace(/-/g, "")}-${Math.abs(
    ((input.patientName.length * 733 +
      sortedVisits.length * 97 +
      (input.trackedVitals?.length ?? 0) * 31) %
      9000) +
      1000,
  )}`;

  const specs: PdfLineSpec[] = [
    { text: "SRI HOMOEO CARE - COMPLETE SECURE HEALTH HISTORY", font: "F2", size: 14.5 },
    {
      text: "Cure at the Core | Confidential Patient-Isolated Clinical Record (Online Homoeopathy)",
      font: "F1",
      size: 9.5,
      gapBefore: 3,
    },
    {
      text: `Dr. Sriindhuja C | BHMS, MSc (Psychology) | Reg. No: 9496 | WhatsApp: ${CLINIC_WHATSAPP_DISPLAY}`,
      font: "F2",
      size: 9,
      gapBefore: 3,
    },
    {
      text: `Verification Ref: ${docIntegrityCode}   |   Scope: Appointments, Prescriptions & Tracked Vitals`,
      font: "F1",
      size: 8.8,
      gapBefore: 3,
    },
    {
      text: "------------------------------------------------------------------------------------------",
      font: "F1",
      size: 9,
      gapBefore: 6,
    },
    {
      text: `Patient: ${input.patientName}${input.patientId ? `   |   Patient ID: ${input.patientId}` : ""}`,
      font: "F2",
      size: 10.5,
      gapBefore: 6,
    },
    {
      text: `Generated: ${exportedAt} IST${input.patientContact ? `   |   Contact: ${input.patientContact}` : ""}`,
      font: "F1",
      size: 9,
      gapBefore: 3,
    },
    ...(input.allergies && input.allergies.length > 0
      ? wrapText(`ALLERGY ALERT: ${input.allergies.join(" | ")}`, 84).map((line, i) => ({
          text: line,
          font: "F2" as const,
          size: 9.5,
          gapBefore: i === 0 ? 5 : 2,
        }))
      : [
          {
            text: "Allergies: No Known Drug/Substance Allergies (NKDA)",
            font: "F1" as const,
            size: 9,
            gapBefore: 3,
          },
        ]),
    {
      text: `Total Visits: ${sortedVisits.length} (${completedCount} Completed)   |   Signed Prescriptions: ${input.prescriptions.length}${typeof input.compositeWellnessScore === "number" ? `   |   Wellness Score: ${input.compositeWellnessScore}%` : ""}`,
      font: "F1",
      size: 9.5,
      gapBefore: 4,
    },
    {
      text: `Last Consultation: ${lastCompleted ? `${lastCompleted.date} (${lastCompleted.token})` : "No prior completed visit"}   |   Upcoming Follow-up: ${nextUpcoming ? `${nextUpcoming.date} ${formatSlotRange(nextUpcoming.slotTime)} (${nextUpcoming.token})` : "Not scheduled"}`,
      font: "F1",
      size: 9,
      gapBefore: 3,
    },
    {
      text: "------------------------------------------------------------------------------------------",
      font: "F1",
      size: 9,
      gapBefore: 6,
    },
    { text: "1. RECENT CONSULTATIONS & VISITS", font: "F2", size: 11, gapBefore: 10 },
  ];

  if (sortedVisits.length === 0) {
    specs.push({
      text: "No consultations recorded yet for this profile.",
      font: "F1",
      size: 9.5,
      gapBefore: 5,
      indent: 8,
    });
  } else {
    sortedVisits.slice(0, 15).forEach((appt, idx) => {
      specs.push({
        text: `${idx + 1}. ${appt.date} | ${formatSlotRange(appt.slotTime)} | Token ${appt.token} | Status: ${appt.status}`,
        font: "F2",
        size: 9.5,
        gapBefore: 7,
        indent: 6,
      });
      const detailLine = `Channel: ${appt.callChannel.replace(/_/g, " ")} | Patient: ${appt.patientName} (${appt.patientAge}y, ${appt.patientGender})`;
      specs.push({ text: detailLine, font: "F1", size: 9, gapBefore: 2, indent: 16 });
      for (const line of wrapText(`Reason: ${appt.reason}`, 82)) {
        specs.push({ text: line, font: "F1", size: 9, gapBefore: 2, indent: 16 });
      }
      if (appt.symptoms?.trim()) {
        for (const line of wrapText(`Reported Symptoms: ${appt.symptoms}`, 82)) {
          specs.push({ text: line, font: "F1", size: 8.8, gapBefore: 2, indent: 16 });
        }
      }
      if (appt.patientVisibleSummary?.trim()) {
        for (const line of wrapText(`Visit Summary: ${appt.patientVisibleSummary}`, 82)) {
          specs.push({ text: line, font: "F1", size: 8.8, gapBefore: 2, indent: 16 });
        }
      }
    });
  }

  specs.push({
    text: "2. DIGITAL PRESCRIPTIONS & PRESCRIBED REMEDIES",
    font: "F2",
    size: 11,
    gapBefore: 14,
  });

  if (input.prescriptions.length === 0) {
    specs.push({
      text: "No digital prescriptions issued yet for this profile.",
      font: "F1",
      size: 9.5,
      gapBefore: 5,
      indent: 8,
    });
  } else {
    input.prescriptions.slice(0, 12).forEach(({ appt, rx }, idx) => {
      specs.push({
        text: `${idx + 1}. Token ${appt.token} (Rx v${rx.version}${rx.isCurrent ? " - Current" : ""}) | Date: ${appt.date} | Issued by: ${rx.issuedBy}`,
        font: "F2",
        size: 9.5,
        gapBefore: 8,
        indent: 6,
      });

      rx.remedies.forEach((rem, rIdx) => {
        specs.push({
          text: `${String.fromCharCode(97 + rIdx)}) ${rem.remedyName} ${rem.potency} - ${rem.form}`,
          font: "F2",
          size: 9,
          gapBefore: 3,
          indent: 16,
        });
        const dose = `Dosage: ${rem.frequency} | Duration: ${rem.duration}${rem.instructions ? ` | Note: ${rem.instructions}` : ""}`;
        for (const line of wrapText(dose, 80)) {
          specs.push({ text: line, font: "F1", size: 8.8, gapBefore: 1.5, indent: 24 });
        }
      });

      if (rx.dietaryGuidelines.length > 0) {
        const dietSummary = `Guidelines: ${rx.dietaryGuidelines.join("; ")}`;
        for (const line of wrapText(dietSummary, 82)) {
          specs.push({ text: line, font: "F1", size: 8.6, gapBefore: 2, indent: 16 });
        }
      }

      if (rx.patientSummaryNote?.trim()) {
        for (const line of wrapText(`Summary: ${rx.patientSummaryNote}`, 82)) {
          specs.push({ text: line, font: "F1", size: 8.8, gapBefore: 2, indent: 16 });
        }
      }
    });
  }

  specs.push({
    text: "3. TRACKED HEALTH VITALS & DAILY SYMPTOM SEVERITY LOG",
    font: "F2",
    size: 11,
    gapBefore: 14,
  });

  if (
    input.latestTriageVitals &&
    (input.latestTriageVitals.bp ||
      input.latestTriageVitals.temperature ||
      input.latestTriageVitals.pulse)
  ) {
    const triageParts = [
      input.latestTriageVitals.bp ? `BP: ${input.latestTriageVitals.bp}` : null,
      input.latestTriageVitals.temperature ? `Temp: ${input.latestTriageVitals.temperature}` : null,
      input.latestTriageVitals.pulse ? `Pulse: ${input.latestTriageVitals.pulse}` : null,
    ].filter(Boolean);
    specs.push({
      text: `Latest Consultation Triage Vitals: ${triageParts.join(" | ")}`,
      font: "F2",
      size: 9,
      gapBefore: 5,
      indent: 6,
    });
  }

  const sortedVitals = [...(input.trackedVitals ?? [])].sort((a, b) =>
    b.date.localeCompare(a.date),
  );
  if (sortedVitals.length === 0) {
    specs.push({
      text: "No daily self-tracked vitals recorded yet for this profile.",
      font: "F1",
      size: 9.5,
      gapBefore: 5,
      indent: 8,
    });
  } else {
    sortedVitals.slice(0, 30).forEach((entry, idx) => {
      const weightStr =
        typeof entry.weightKg === "number"
          ? `Weight: ${entry.weightKg.toFixed(1)} kg`
          : "Weight: --";
      const bpStr =
        typeof entry.systolicBp === "number" && typeof entry.diastolicBp === "number"
          ? `BP: ${entry.systolicBp}/${entry.diastolicBp} mmHg`
          : "BP: --";
      const sevStr =
        typeof entry.symptomSeverity === "number"
          ? `Symptom Severity: ${entry.symptomSeverity}/10`
          : "Symptom Severity: --";
      specs.push({
        text: `${idx + 1}. ${entry.date}   |   ${weightStr}   |   ${bpStr}   |   ${sevStr}`,
        font: "F1",
        size: 9,
        gapBefore: 4,
        indent: 8,
      });
    });
  }

  specs.push({
    text: "------------------------------------------------------------------------------------------",
    font: "F1",
    size: 9,
    gapBefore: 14,
  });
  specs.push({
    text: "Digitally generated via Sri Homoeo Care Portal for clinical continuity. Excludes internal doctor notes.",
    font: "F1",
    size: 8.5,
    gapBefore: 4,
  });
  specs.push({
    text: "Not for acute medical emergencies. Evening Clinic: Daily 6:00-8:00 PM IST (Online Only).",
    font: "F1",
    size: 8.5,
    gapBefore: 2,
  });

  return renderSpecsToPdfBlob(specs);
}

export function downloadPatientHistoryPdf(input: PatientHistoryPdfInput): string {
  const blob = buildPatientHistoryPdfBlob(input);
  const safeName =
    input.patientName
      .trim()
      .replace(/[^a-zA-Z0-9]+/g, "_")
      .replace(/^_+|_+$/g, "") || "Patient";
  const dateTag = new Date().toISOString().slice(0, 10);
  const filename = `SriHomoeoCare_${safeName}_Consolidated_Chart_${dateTag}.pdf`;
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  return filename;
}

export interface ConsolidatedChartReportInput {
  patientName: string;
  patientId: string;
  age: number;
  gender: string;
  contact: string;
  email?: string | undefined;
  allergies: string[];
  appointments: AppointmentEntity[];
  remedyFrequencies?: {
    remedyName: string;
    count: number;
    potencies: string[];
    tokens: string[];
  }[];
  includeDoctorPrivateNotes?: boolean;
}

/**
 * Aggregates all visit summaries, clinical complaints, and prescription notes across every visit
 * for a patient into a single structured plain-text clinical report.
 */
export function buildConsolidatedVisitAndRxTextReport(input: ConsolidatedChartReportInput): string {
  const exportedAt = new Date().toLocaleString("en-IN", {
    timeZone: "Asia/Kolkata",
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });

  const chronological = [...input.appointments].sort((a, b) =>
    `${a.date}T${a.slotTime}`.localeCompare(`${b.date}T${b.slotTime}`),
  );
  const totalPrescriptions = chronological.reduce((acc, a) => acc + a.prescriptions.length, 0);

  const lines: string[] = [
    "================================================================================",
    "SRI HOMOEO CARE — CONSOLIDATED PATIENT CHART, VISIT SUMMARIES & PRESCRIPTION REPORT",
    "Cure at the Core | Classical Constitutional Homoeopathy (Online Evening Clinic)",
    `Attending Physician: Dr. Sriindhuja C, BHMS, MSc (Psychology) | Reg. No: 9496`,
    `Clinic Contact / WhatsApp: ${CLINIC_WHATSAPP_DISPLAY}`,
    "================================================================================",
    "",
    `Patient Name      : ${input.patientName}`,
    `Patient ID        : ${input.patientId}`,
    `Age / Gender      : ${input.age} yrs / ${input.gender}`,
    `Contact           : ${input.contact}${input.email ? ` | ${input.email}` : ""}`,
    `Known Allergies   : ${input.allergies.length > 0 ? input.allergies.join(", ") : "No Known Allergies (NKDA)"}`,
    `Total Visits      : ${chronological.length}`,
    `Total Issued Rx   : ${totalPrescriptions}`,
    `Report Generated  : ${exportedAt} IST`,
    "",
  ];

  if (input.remedyFrequencies && input.remedyFrequencies.length > 0) {
    lines.push("--------------------------------------------------------------------------------");
    lines.push("1. PRESCRIBED REMEDY FREQUENCY SUMMARY (ACROSS ALL VISITS)");
    lines.push("--------------------------------------------------------------------------------");
    input.remedyFrequencies.forEach((item, idx) => {
      lines.push(
        `  ${idx + 1}. ${item.remedyName} — Prescribed ${item.count} time${item.count === 1 ? "" : "s"} | Potencies: ${item.potencies.join(", ")} | Visits: ${item.tokens.join(", ")}`,
      );
    });
    lines.push("");
  }

  lines.push("--------------------------------------------------------------------------------");
  lines.push("2. CONSOLIDATED CHRONOLOGICAL VISIT SUMMARIES & PRESCRIPTION NOTES");
  lines.push("--------------------------------------------------------------------------------");

  if (chronological.length === 0) {
    lines.push("  No consultation visits recorded yet for this patient.");
  } else {
    chronological.forEach((appt, idx) => {
      const visitTag =
        idx === 0 && chronological.length === 1
          ? "First & Current Visit"
          : idx === 0
            ? "First Visit"
            : idx === chronological.length - 1
              ? "Current / Latest Visit"
              : `Follow-Up Visit`;

      lines.push("");
      lines.push(
        `[VISIT #${idx + 1} · ${visitTag}]  Token: ${appt.token}  |  Date: ${appt.date} (${formatSlotRange(appt.slotTime)})  |  Status: ${appt.status}`,
      );
      lines.push(`  Chief Complaint     : ${appt.reason}`);
      if (appt.symptoms?.trim()) {
        lines.push(`  Reported Symptoms   : ${appt.symptoms.trim()}`);
      }
      if (appt.duration?.trim()) {
        lines.push(`  Symptom Duration    : ${appt.duration.trim()}`);
      }
      lines.push(`  Current Medications : ${appt.currentMedications?.trim() || "None reported"}`);
      lines.push(`  Recorded Allergies  : ${appt.allergies?.trim() || "None known"}`);
      if (appt.patientNote?.trim()) {
        lines.push(`  Patient Intake Note : ${appt.patientNote.trim()}`);
      }

      if (input.includeDoctorPrivateNotes && appt.privateClinicalNotes?.trim()) {
        lines.push(`  Private Rubric Note : ${appt.privateClinicalNotes.trim()}`);
      }

      lines.push(
        `  Visit Summary       : ${appt.patientVisibleSummary?.trim() || "No visit summary note recorded for this visit."}`,
      );

      if (appt.prescriptions.length === 0) {
        lines.push("  Prescriptions       : None issued for this visit.");
      } else {
        lines.push(`  Issued Prescriptions (${appt.prescriptions.length}):`);
        appt.prescriptions.forEach((rx) => {
          const issuedStr = new Date(rx.issuedAt).toLocaleDateString("en-IN", {
            timeZone: "Asia/Kolkata",
            day: "2-digit",
            month: "short",
            year: "numeric",
          });
          lines.push(
            `    • Prescription v${rx.version} (${rx.isCurrent ? "Current" : "Archived"}) — Issued ${issuedStr} by ${rx.issuedBy}`,
          );
          rx.remedies.forEach((rem, rIdx) => {
            lines.push(
              `        ${rIdx + 1}) ${rem.remedyName} ${rem.potency} (${rem.form}) — ${rem.frequency} for ${rem.duration}${rem.instructions ? ` [Note: ${rem.instructions}]` : ""}`,
            );
          });
          if (rx.patientSummaryNote?.trim()) {
            lines.push(`        Prescription Note / Advice: ${rx.patientSummaryNote.trim()}`);
          }
          if (rx.dietaryGuidelines.length > 0) {
            lines.push(`        Dietary Guidelines: ${rx.dietaryGuidelines.join(" | ")}`);
          }
        });
      }
    });
  }

  lines.push("");
  lines.push("================================================================================");
  lines.push("End of Consolidated Clinical Dossier — Sri Homoeo Care Digital Vault");
  lines.push("================================================================================");

  return lines.join("\n");
}

export function downloadConsolidatedVisitAndRxTextReport(
  input: ConsolidatedChartReportInput,
): string {
  const reportText = buildConsolidatedVisitAndRxTextReport(input);
  const blob = new Blob([reportText], { type: "text/plain;charset=utf-8" });
  const safeName =
    input.patientName
      .trim()
      .replace(/[^a-zA-Z0-9]+/g, "_")
      .replace(/^_+|_+$/g, "") || "Patient";
  const dateTag = new Date().toISOString().slice(0, 10);
  const filename = `SriHomoeoCare_${safeName}_Consolidated_Report_${dateTag}.txt`;
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  return filename;
}

export interface InvoiceReceiptLineItem {
  label: string;
  amount: number;
}

export interface InvoiceReceiptPdfInput {
  invoiceNumber: string;
  invoiceDate: string;
  paidAt?: string | undefined;
  patientName: string;
  patientContact?: string | undefined;
  token: string;
  category: "Consultation" | "Medicine Delivery";
  description: string;
  assignedDoctor: string;
  paymentMethod: string;
  paymentReference?: string | undefined;
  lineItems: InvoiceReceiptLineItem[];
  totalAmount: number;
}

/**
 * Generates an official single-page PDF 1.4 payment receipt for a paid consultation or medicine order.
 */
export function buildInvoiceReceiptPdfBlob(input: InvoiceReceiptPdfInput): Blob {
  const paidDateDisplay = input.paidAt
    ? new Date(input.paidAt).toLocaleString("en-IN", {
        timeZone: "Asia/Kolkata",
        day: "2-digit",
        month: "short",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      })
    : input.invoiceDate;

  const specs: PdfLineSpec[] = [
    { text: "SRI HOMOEO CARE - OFFICIAL PAYMENT RECEIPT", font: "F2", size: 15 },
    {
      text: "Cure at the Core | Strictly Online Classical Homoeopathic Consultation",
      font: "F1",
      size: 9.5,
      gapBefore: 3,
    },
    {
      text: `Dr. Sriindhuja C | BHMS, MSc (Psychology) | Reg. No: 9496 | WhatsApp: ${CLINIC_WHATSAPP_DISPLAY}`,
      font: "F2",
      size: 9,
      gapBefore: 3,
    },
    {
      text: "------------------------------------------------------------------------------------------",
      font: "F1",
      size: 9,
      gapBefore: 6,
    },
    {
      text: `Invoice Number: ${input.invoiceNumber}   |   Payment Status: PAID`,
      font: "F2",
      size: 10.5,
      gapBefore: 8,
    },
    {
      text: `Invoice Date: ${input.invoiceDate}   |   Paid On: ${paidDateDisplay}`,
      font: "F1",
      size: 9.5,
      gapBefore: 4,
    },
    {
      text: `Patient Name: ${input.patientName}${input.patientContact ? `   |   Contact: ${input.patientContact}` : ""}`,
      font: "F1",
      size: 9.5,
      gapBefore: 4,
    },
    {
      text: `Appointment Token: ${input.token}   |   Category: ${input.category}`,
      font: "F1",
      size: 9.5,
      gapBefore: 4,
    },
    {
      text: `Assigned Doctor: ${input.assignedDoctor}`,
      font: "F1",
      size: 9.5,
      gapBefore: 4,
    },
    {
      text: `Payment Method: ${input.paymentMethod}${input.paymentReference ? `   |   Reference: ${input.paymentReference}` : ""}`,
      font: "F1",
      size: 9.5,
      gapBefore: 4,
    },
    {
      text: "------------------------------------------------------------------------------------------",
      font: "F1",
      size: 9,
      gapBefore: 8,
    },
    { text: "ITEMIZED BILLING SUMMARY", font: "F2", size: 11, gapBefore: 10 },
  ];

  for (const line of wrapText(`Service: ${input.description}`, 84)) {
    specs.push({ text: line, font: "F1", size: 9.5, gapBefore: 4, indent: 6 });
  }

  input.lineItems.forEach((item, idx) => {
    specs.push({
      text: `${idx + 1}. ${item.label}  ............................................  INR ${item.amount.toFixed(2)}`,
      font: "F1",
      size: 9.5,
      gapBefore: 6,
      indent: 8,
    });
  });

  specs.push({
    text: "------------------------------------------------------------------------------------------",
    font: "F1",
    size: 9,
    gapBefore: 10,
  });
  specs.push({
    text: `TOTAL AMOUNT PAID: INR ${input.totalAmount.toFixed(2)} (Settled in Full)`,
    font: "F2",
    size: 11.5,
    gapBefore: 6,
  });
  specs.push({
    text: "------------------------------------------------------------------------------------------",
    font: "F1",
    size: 9,
    gapBefore: 12,
  });
  specs.push({
    text: "Computer-generated electronic receipt issued via Sri Homoeo Care Patient Portal.",
    font: "F1",
    size: 8.5,
    gapBefore: 4,
  });
  specs.push({
    text: "Evening Clinic Hours: Daily 6:00-8:00 PM IST (Online Only). Retain for reimbursement/records.",
    font: "F1",
    size: 8.5,
    gapBefore: 2,
  });

  return renderSpecsToPdfBlob(specs);
}

export function downloadInvoiceReceiptPdf(input: InvoiceReceiptPdfInput): string {
  const blob = buildInvoiceReceiptPdfBlob(input);
  const safeInv = input.invoiceNumber.replace(/[^a-zA-Z0-9_-]+/g, "_");
  const filename = `SriHomoeoCare_Receipt_${safeInv}.pdf`;
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  return filename;
}
