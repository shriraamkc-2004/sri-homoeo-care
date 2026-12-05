import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";

export type ThemeMode = "light" | "dark" | "system";
export type ResolvedTheme = "light" | "dark";
export type FontScale = "default" | "large" | "xlarge";

const THEME_STORAGE_KEY = "shc_theme_mode_v1";
const A11Y_STORAGE_KEY = "shc_a11y_prefs_v1";

interface A11yPreferences {
  fontScale: FontScale;
  highContrast: boolean;
}

interface ThemeContextValue {
  mode: ThemeMode;
  resolvedTheme: ResolvedTheme;
  /** Strictly non-decreasing half-turn counter (0, 1, 2, 3...) for clockwise-only dome rotation */
  clockwiseHalfTurns: number;
  setMode: (mode: ThemeMode) => void;
  cycleTheme: () => void;
  fontScale: FontScale;
  highContrast: boolean;
  setFontScale: (scale: FontScale) => void;
  toggleHighContrast: () => void;
  resetAccessibility: () => void;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);

function getSystemTheme(): ResolvedTheme {
  if (typeof window === "undefined") return "light";
  return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
}

function readStoredMode(): ThemeMode {
  if (typeof window === "undefined") return "light";
  try {
    const raw = window.localStorage.getItem(THEME_STORAGE_KEY);
    if (raw === "light" || raw === "dark" || raw === "system") return raw;
  } catch {
    // Ignore storage access errors in restricted sandboxes
  }
  return "light";
}

function readStoredA11y(): A11yPreferences {
  if (typeof window === "undefined") {
    return { fontScale: "default", highContrast: false };
  }
  try {
    const raw = window.localStorage.getItem(A11Y_STORAGE_KEY);
    if (!raw) return { fontScale: "default", highContrast: false };
    const parsed = JSON.parse(raw) as Partial<A11yPreferences>;
    const fontScale: FontScale =
      parsed.fontScale === "large" || parsed.fontScale === "xlarge" ? parsed.fontScale : "default";
    const highContrast = parsed.highContrast === true;
    return { fontScale, highContrast };
  } catch {
    return { fontScale: "default", highContrast: false };
  }
}

function writeStoredA11y(prefs: A11yPreferences) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(A11Y_STORAGE_KEY, JSON.stringify(prefs));
  } catch {
    // Ignore storage errors
  }
}

function applyResolvedTheme(resolved: ResolvedTheme) {
  if (typeof document === "undefined") return;
  const root = document.documentElement;
  if (resolved === "dark") {
    root.classList.add("dark");
  } else {
    root.classList.remove("dark");
  }
  root.dataset["theme"] = resolved;
}

function applyA11yPreferences(prefs: A11yPreferences) {
  if (typeof document === "undefined") return;
  const root = document.documentElement;
  root.dataset["fontScale"] = prefs.fontScale;
  if (prefs.highContrast) {
    root.classList.add("high-contrast");
    root.dataset["contrast"] = "high";
  } else {
    root.classList.remove("high-contrast");
    root.dataset["contrast"] = "standard";
  }
}

/**
 * Inline pre-paint script injected into <head> to prevent theme and accessibility FOUC on SSR/initial paint.
 */
export const PRE_PAINT_THEME_SCRIPT = `(function(){try{var k='${THEME_STORAGE_KEY}';var m=localStorage.getItem(k);var d=m==='dark'||(m==='system'&&window.matchMedia&&window.matchMedia('(prefers-color-scheme: dark)').matches);var r=document.documentElement;if(d){r.classList.add('dark');r.dataset.theme='dark';}else{r.classList.remove('dark');r.dataset.theme='light';}var raw=localStorage.getItem('${A11Y_STORAGE_KEY}');if(raw){var p=JSON.parse(raw);var fs=(p&& (p.fontScale==='large'||p.fontScale==='xlarge'))?p.fontScale:'default';r.dataset.fontScale=fs;if(p&&p.highContrast===true){r.classList.add('high-contrast');r.dataset.contrast='high';}}}catch(e){}})();`;

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [mode, setModeState] = useState<ThemeMode>("light");
  const [resolvedTheme, setResolvedTheme] = useState<ResolvedTheme>("light");
  const [clockwiseHalfTurns, setClockwiseHalfTurns] = useState<number>(0);
  const [fontScale, setFontScaleState] = useState<FontScale>("default");
  const [highContrast, setHighContrastState] = useState<boolean>(false);

  const commitResolvedTheme = useCallback((next: ResolvedTheme) => {
    setResolvedTheme(next);
    applyResolvedTheme(next);
    setClockwiseHalfTurns((prev) => {
      const targetParity = next === "dark" ? 1 : 0;
      return prev % 2 === targetParity ? prev : prev + 1;
    });
  }, []);

  // Hydrate safely on mount without SSR mismatch
  useEffect(() => {
    const stored = readStoredMode();
    const resolved = stored === "system" ? getSystemTheme() : stored;
    setModeState(stored);
    commitResolvedTheme(resolved);

    const storedA11y = readStoredA11y();
    setFontScaleState(storedA11y.fontScale);
    setHighContrastState(storedA11y.highContrast);
    applyA11yPreferences(storedA11y);
  }, [commitResolvedTheme]);

  // Listen dynamically to OS appearance preference when mode === "system"
  useEffect(() => {
    if (typeof window === "undefined") return;
    const media = window.matchMedia("(prefers-color-scheme: dark)");
    const handleChange = () => {
      if (mode === "system") {
        const next = media.matches ? "dark" : "light";
        commitResolvedTheme(next);
      }
    };
    media.addEventListener("change", handleChange);
    return () => media.removeEventListener("change", handleChange);
  }, [mode, commitResolvedTheme]);

  const setMode = useCallback(
    (nextMode: ThemeMode) => {
      setModeState(nextMode);
      const resolved = nextMode === "system" ? getSystemTheme() : nextMode;
      commitResolvedTheme(resolved);
      try {
        window.localStorage.setItem(THEME_STORAGE_KEY, nextMode);
      } catch {
        // Ignore storage errors
      }
    },
    [commitResolvedTheme],
  );

  const cycleTheme = useCallback(() => {
    setMode(resolvedTheme === "dark" ? "light" : "dark");
  }, [resolvedTheme, setMode]);

  const setFontScale = useCallback(
    (nextScale: FontScale) => {
      setFontScaleState(nextScale);
      const nextPrefs = { fontScale: nextScale, highContrast };
      applyA11yPreferences(nextPrefs);
      writeStoredA11y(nextPrefs);
    },
    [highContrast],
  );

  const toggleHighContrast = useCallback(() => {
    setHighContrastState((prev) => {
      const next = !prev;
      const nextPrefs = { fontScale, highContrast: next };
      applyA11yPreferences(nextPrefs);
      writeStoredA11y(nextPrefs);
      return next;
    });
  }, [fontScale]);

  const resetAccessibility = useCallback(() => {
    const defaults: A11yPreferences = { fontScale: "default", highContrast: false };
    setFontScaleState("default");
    setHighContrastState(false);
    applyA11yPreferences(defaults);
    writeStoredA11y(defaults);
  }, []);

  return (
    <ThemeContext.Provider
      value={{
        mode,
        resolvedTheme,
        clockwiseHalfTurns,
        setMode,
        cycleTheme,
        fontScale,
        highContrast,
        setFontScale,
        toggleHighContrast,
        resetAccessibility,
      }}
    >
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme(): ThemeContextValue {
  const ctx = useContext(ThemeContext);
  if (!ctx) {
    throw new Error("useTheme must be used within a ThemeProvider");
  }
  return ctx;
}
