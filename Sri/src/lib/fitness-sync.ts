export type FitnessProvider = "apple_health" | "google_fit";

export interface SyncedFitnessDay {
  date: string; // YYYY-MM-DD
  source: FitnessProvider;
  steps: number;
  sleepHours: number;
  avgHeartRate: number | null;
  activeMinutes: number;
}

export interface FitnessSyncSummary {
  provider: FitnessProvider;
  syncedAt: string;
  days: SyncedFitnessDay[];
}

export interface MappedWellnessPoint {
  id: string;
  date: string;
  energy: number;
  sleep: number;
  calm: number;
  relief: number;
  note: string;
}

const STORAGE_PREFIX = "shc_fitness_sync_v1_";

export function loadSyncedFitness(userId: string): FitnessSyncSummary | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(`${STORAGE_PREFIX}${userId}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as FitnessSyncSummary;
    if (!parsed || !Array.isArray(parsed.days)) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function saveSyncedFitness(userId: string, summary: FitnessSyncSummary | null): void {
  if (typeof window === "undefined") return;
  try {
    if (!summary) {
      window.localStorage.removeItem(`${STORAGE_PREFIX}${userId}`);
      return;
    }
    window.localStorage.setItem(`${STORAGE_PREFIX}${userId}`, JSON.stringify(summary));
  } catch {
    // Ignore storage quota errors
  }
}

function clampScore(value: number): number {
  return Math.max(1, Math.min(10, Math.round(value)));
}

/**
 * Converts real daily biometrics (steps, sleep duration, heart rate) into constitutional 1–10 scores
 * so synced fitness records blend directly into the Patient Dashboard Health Trends charts.
 */
export function mapFitnessDaysToWellness(days: SyncedFitnessDay[]): MappedWellnessPoint[] {
  return days.map((day) => {
    const energy = clampScore(3 + Math.min(day.steps, 10_000) / 1450);
    const sleep = clampScore(day.sleepHours > 0 ? Math.min(10, (day.sleepHours / 8) * 9.2) : 6);
    const calm =
      day.avgHeartRate !== null
        ? clampScore(10 - Math.max(0, day.avgHeartRate - 58) / 6.5)
        : clampScore((energy + sleep) / 2);
    const relief = clampScore(energy * 0.4 + sleep * 0.4 + calm * 0.2);
    const providerLabel = day.source === "apple_health" ? "Apple HealthKit" : "Google Fit";
    const hrLabel = day.avgHeartRate !== null ? ` · Avg HR ${day.avgHeartRate} bpm` : "";
    return {
      id: `fit-${day.source}-${day.date}`,
      date: day.date,
      energy,
      sleep,
      calm,
      relief,
      note: `Synced via ${providerLabel}: ${day.steps.toLocaleString("en-IN")} steps · ${day.sleepHours.toFixed(1)}h sleep${hrLabel}`,
    };
  });
}

function toIsoDate(raw: string): string | null {
  const trimmed = raw.trim();
  const match = trimmed.match(/^(\d{4}-\d{2}-\d{2})/);
  if (match && match[1]) return match[1];
  const parsed = new Date(trimmed);
  if (Number.isNaN(parsed.getTime())) return null;
  return parsed.toISOString().slice(0, 10);
}

/**
 * Parses an authentic Apple Health export.xml file (HKQuantityTypeIdentifierStepCount,
 * HKCategoryTypeIdentifierSleepAnalysis, HKQuantityTypeIdentifierHeartRate, ExerciseTime)
 * locally in the browser without uploading private health data to external servers.
 */
export function parseAppleHealthXml(xmlText: string): SyncedFitnessDay[] {
  const parser = new DOMParser();
  const doc = parser.parseFromString(xmlText, "application/xml");
  if (doc.querySelector("parsererror")) {
    throw new Error("Invalid XML file. Please upload export.xml from the Apple Health app.");
  }

  const records = Array.from(doc.getElementsByTagName("Record"));
  const byDate = new Map<
    string,
    { steps: number; sleepMs: number; hrSum: number; hrCount: number; activeMin: number }
  >();

  const ensureDay = (dateKey: string) => {
    let bucket = byDate.get(dateKey);
    if (!bucket) {
      bucket = { steps: 0, sleepMs: 0, hrSum: 0, hrCount: 0, activeMin: 0 };
      byDate.set(dateKey, bucket);
    }
    return bucket;
  };

  for (const record of records) {
    const type = record.getAttribute("type") ?? "";
    const startRaw = record.getAttribute("startDate") ?? "";
    const endRaw = record.getAttribute("endDate") ?? "";
    const valRaw = record.getAttribute("value") ?? "";
    const dateKey = toIsoDate(startRaw);
    if (!dateKey) continue;

    if (type === "HKQuantityTypeIdentifierStepCount") {
      const steps = Number(valRaw);
      if (Number.isFinite(steps) && steps > 0) {
        ensureDay(dateKey).steps += steps;
      }
    } else if (type === "HKQuantityTypeIdentifierHeartRate") {
      const bpm = Number(valRaw);
      if (Number.isFinite(bpm) && bpm > 30 && bpm < 220) {
        const bucket = ensureDay(dateKey);
        bucket.hrSum += bpm;
        bucket.hrCount += 1;
      }
    } else if (type === "HKQuantityTypeIdentifierAppleExerciseTime") {
      const mins = Number(valRaw);
      if (Number.isFinite(mins) && mins > 0) {
        ensureDay(dateKey).activeMin += mins;
      }
    } else if (type === "HKCategoryTypeIdentifierSleepAnalysis") {
      // Count asleep durations (skip Awake records)
      if (!valRaw.toLowerCase().includes("awake")) {
        const startMs = Date.parse(startRaw);
        const endMs = Date.parse(endRaw);
        if (Number.isFinite(startMs) && Number.isFinite(endMs) && endMs > startMs) {
          ensureDay(dateKey).sleepMs += endMs - startMs;
        }
      }
    }
  }

  const results: SyncedFitnessDay[] = Array.from(byDate.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .slice(-14)
    .map(([date, b]) => ({
      date,
      source: "apple_health",
      steps: Math.round(b.steps),
      sleepHours: Number((b.sleepMs / 3_600_000).toFixed(1)),
      avgHeartRate: b.hrCount > 0 ? Math.round(b.hrSum / b.hrCount) : null,
      activeMinutes: Math.round(b.activeMin),
    }));

  if (results.length === 0) {
    throw new Error(
      "No Apple HealthKit step, sleep, or heart-rate records were found in this XML file.",
    );
  }
  return results;
}

/**
 * Parses Google Fit Takeout / Apple Health CSV or JSON daily activity files locally in the browser.
 * Supports headers such as Date, Step count / Steps, Sleep / Sleep hours, Average heart rate (bpm), Move Minutes.
 */
export function parseFitnessCsvOrJson(
  content: string,
  provider: FitnessProvider,
  filename: string,
): SyncedFitnessDay[] {
  const lowerName = filename.toLowerCase();
  if (lowerName.endsWith(".xml")) {
    return parseAppleHealthXml(content);
  }

  if (
    lowerName.endsWith(".json") ||
    content.trim().startsWith("{") ||
    content.trim().startsWith("[")
  ) {
    const parsed: unknown = JSON.parse(content);
    const items = Array.isArray(parsed)
      ? parsed
      : typeof parsed === "object" &&
          parsed !== null &&
          "days" in parsed &&
          Array.isArray((parsed as { days: unknown }).days)
        ? (parsed as { days: unknown[] }).days
        : [];

    const results: SyncedFitnessDay[] = [];
    for (const item of items) {
      if (typeof item !== "object" || item === null) continue;
      const obj = item as Record<string, unknown>;
      const rawDate = String(obj["date"] ?? obj["Date"] ?? obj["day"] ?? "");
      const date = toIsoDate(rawDate);
      if (!date) continue;
      const steps = Number(obj["steps"] ?? obj["stepCount"] ?? obj["Step count"] ?? 0);
      const sleepHours = Number(obj["sleepHours"] ?? obj["sleep"] ?? obj["Sleep hours"] ?? 0);
      const hrVal = obj["avgHeartRate"] ?? obj["heartRate"] ?? obj["Average heart rate (bpm)"];
      const hrNum = hrVal !== undefined && hrVal !== null && hrVal !== "" ? Number(hrVal) : NaN;
      const activeMinutes = Number(obj["activeMinutes"] ?? obj["Move Minutes count"] ?? 0);

      results.push({
        date,
        source: provider,
        steps: Number.isFinite(steps) ? Math.round(steps) : 0,
        sleepHours: Number.isFinite(sleepHours) ? Number(sleepHours.toFixed(1)) : 0,
        avgHeartRate: Number.isFinite(hrNum) && hrNum > 0 ? Math.round(hrNum) : null,
        activeMinutes: Number.isFinite(activeMinutes) ? Math.round(activeMinutes) : 0,
      });
    }

    if (results.length === 0) {
      throw new Error("No valid daily fitness rows found in the JSON file.");
    }
    return results.sort((a, b) => a.date.localeCompare(b.date)).slice(-14);
  }

  // CSV parsing (supports Google Fit Daily activity metrics.csv)
  const lines = content
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  if (lines.length < 2) {
    throw new Error("CSV file must include a header row and at least one daily record.");
  }

  const headers = (lines[0] ?? "")
    .split(",")
    .map((h) => h.replace(/^"|"$/g, "").trim().toLowerCase());
  const dateIdx = headers.findIndex((h) => h.includes("date") || h.includes("day"));
  const stepsIdx = headers.findIndex((h) => h.includes("step"));
  const sleepIdx = headers.findIndex((h) => h.includes("sleep"));
  const hrIdx = headers.findIndex((h) => h.includes("heart") || h.includes("bpm"));
  const activeIdx = headers.findIndex(
    (h) => h.includes("move") || h.includes("active") || h.includes("exercise"),
  );

  if (dateIdx < 0) {
    throw new Error("CSV header is missing a Date column.");
  }

  const results: SyncedFitnessDay[] = [];
  for (let i = 1; i < lines.length; i++) {
    const cols = (lines[i] ?? "").split(",").map((c) => c.replace(/^"|"$/g, "").trim());
    const date = toIsoDate(cols[dateIdx] ?? "");
    if (!date) continue;

    const steps = stepsIdx >= 0 ? Number(cols[stepsIdx] ?? 0) : 0;
    const rawSleep = sleepIdx >= 0 ? Number(cols[sleepIdx] ?? 0) : 0;
    // Google Fit CSV often stores sleep in milliseconds or minutes; normalize gracefully
    const sleepHours =
      rawSleep > 1000 ? rawSleep / 3_600_000 : rawSleep > 24 ? rawSleep / 60 : rawSleep;
    const hrVal = hrIdx >= 0 ? Number(cols[hrIdx] ?? "") : NaN;
    const activeMinutes = activeIdx >= 0 ? Number(cols[activeIdx] ?? 0) : 0;

    results.push({
      date,
      source: provider,
      steps: Number.isFinite(steps) ? Math.round(steps) : 0,
      sleepHours: Number.isFinite(sleepHours) ? Number(sleepHours.toFixed(1)) : 0,
      avgHeartRate: Number.isFinite(hrVal) && hrVal > 30 ? Math.round(hrVal) : null,
      activeMinutes: Number.isFinite(activeMinutes) ? Math.round(activeMinutes) : 0,
    });
  }

  if (results.length === 0) {
    throw new Error("No valid fitness rows could be parsed from this CSV file.");
  }

  return results.sort((a, b) => a.date.localeCompare(b.date)).slice(-14);
}
