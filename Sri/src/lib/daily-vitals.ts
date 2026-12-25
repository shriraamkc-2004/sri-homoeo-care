import { useEffect, useState } from "react";
import { getIstTodayString } from "@/lib/clinic-store";

export interface DailyVitalsEntry {
  date: string; // YYYY-MM-DD
  weightKg?: number | undefined;
  systolicBp?: number | undefined;
  diastolicBp?: number | undefined;
  symptomSeverity?: number | undefined; // 1-10
  note?: string | undefined;
}

const STORAGE_PREFIX = "shc_daily_vitals_log_v1::";
const VITALS_UPDATED_EVENT = "shc:daily-vitals-updated";

export function getSeedVitalsEntries(): DailyVitalsEntry[] {
  return [
    {
      date: getIstTodayString(-12),
      weightKg: 64.2,
      systolicBp: 124,
      diastolicBp: 82,
      symptomSeverity: 7,
    },
    {
      date: getIstTodayString(-10),
      weightKg: 64.0,
      systolicBp: 122,
      diastolicBp: 80,
      symptomSeverity: 6,
    },
    {
      date: getIstTodayString(-8),
      weightKg: 63.8,
      systolicBp: 121,
      diastolicBp: 79,
      symptomSeverity: 5,
    },
    {
      date: getIstTodayString(-6),
      weightKg: 63.7,
      systolicBp: 120,
      diastolicBp: 78,
      symptomSeverity: 4,
    },
    {
      date: getIstTodayString(-4),
      weightKg: 63.5,
      systolicBp: 118,
      diastolicBp: 77,
      symptomSeverity: 4,
    },
    {
      date: getIstTodayString(-2),
      weightKg: 63.4,
      systolicBp: 118,
      diastolicBp: 76,
      symptomSeverity: 3,
    },
    {
      date: getIstTodayString(0),
      weightKg: 63.3,
      systolicBp: 116,
      diastolicBp: 75,
      symptomSeverity: 2,
    },
  ];
}

export function loadVitalsEntries(storageKey: string): DailyVitalsEntry[] {
  if (typeof window === "undefined") return getSeedVitalsEntries();
  try {
    const raw = window.localStorage.getItem(`${STORAGE_PREFIX}${storageKey}`);
    if (!raw) return getSeedVitalsEntries();
    const parsed = JSON.parse(raw) as DailyVitalsEntry[];
    return Array.isArray(parsed) && parsed.length > 0 ? parsed : getSeedVitalsEntries();
  } catch {
    return getSeedVitalsEntries();
  }
}

export function saveVitalsEntries(storageKey: string, entries: DailyVitalsEntry[]): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(`${STORAGE_PREFIX}${storageKey}`, JSON.stringify(entries));
    window.dispatchEvent(
      new CustomEvent(VITALS_UPDATED_EVENT, { detail: { storageKey, entries } }),
    );
  } catch {
    // Ignore storage quota errors
  }
}

export function clearAllVitalsStorage(): void {
  if (typeof window === "undefined") return;
  try {
    const keysToRemove: string[] = [];
    for (let i = 0; i < window.localStorage.length; i += 1) {
      const key = window.localStorage.key(i);
      if (key && key.startsWith(STORAGE_PREFIX)) {
        keysToRemove.push(key);
      }
    }
    for (const key of keysToRemove) {
      window.localStorage.removeItem(key);
    }
  } catch {
    // Ignore storage access errors
  }
}

export function useDailyVitals(storageKey: string): DailyVitalsEntry[] {
  const [entries, setEntries] = useState<DailyVitalsEntry[]>(() => getSeedVitalsEntries());

  useEffect(() => {
    setEntries(loadVitalsEntries(storageKey));

    const onUpdated = (event: Event) => {
      const custom = event as CustomEvent<{ storageKey: string; entries: DailyVitalsEntry[] }>;
      if (custom.detail?.storageKey === storageKey && Array.isArray(custom.detail.entries)) {
        setEntries(custom.detail.entries);
      }
    };

    window.addEventListener(VITALS_UPDATED_EVENT, onUpdated);
    return () => window.removeEventListener(VITALS_UPDATED_EVENT, onUpdated);
  }, [storageKey]);

  return entries;
}
