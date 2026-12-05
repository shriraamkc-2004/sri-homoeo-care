const NON_ALLERGY_TOKENS = new Set([
  "none",
  "none known",
  "none reported",
  "no known allergies",
  "nkda",
  "nka",
  "nil",
  "na",
  "n/a",
  "-",
  "verify on call",
  "not reported",
]);

/**
 * Splits comma/semicolon-separated clinical allergy entries, removes placeholder
 * non-allergy strings (e.g. "None", "Verify on call"), and deduplicates cleanly.
 */
export function parseAllergyStrings(sources: (string | undefined | null)[]): string[] {
  const seen = new Map<string, string>();
  for (const raw of sources) {
    if (!raw) continue;
    const parts = raw
      .split(/[,;\n]+/)
      .map((s) => s.trim())
      .filter(Boolean);
    for (const part of parts) {
      const normalized = part.toLowerCase();
      if (NON_ALLERGY_TOKENS.has(normalized)) continue;
      if (!seen.has(normalized)) {
        seen.set(normalized, part);
      }
    }
  }
  return Array.from(seen.values());
}

function getAllergyStorageKey(scopeKey: string): string {
  return `shc_patient_allergies_v1::${scopeKey}`;
}

export function loadStoredPatientAllergies(scopeKey: string): string[] | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(getAllergyStorageKey(scopeKey));
    if (!raw) return null;
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return null;
    return parsed.filter(
      (item): item is string => typeof item === "string" && item.trim().length > 0,
    );
  } catch {
    return null;
  }
}

export function saveStoredPatientAllergies(scopeKey: string, allergies: string[]): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(getAllergyStorageKey(scopeKey), JSON.stringify(allergies));
  } catch {
    // Ignore storage quota errors
  }
}

export function resolvePatientAllergies(
  scopeKey: string,
  sources: (string | undefined | null)[],
): string[] {
  const stored = loadStoredPatientAllergies(scopeKey);
  if (stored !== null) return stored;
  return parseAllergyStrings(sources);
}
