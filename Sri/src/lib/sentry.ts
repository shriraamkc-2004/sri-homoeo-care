/**
 * Optional Sentry error tracking.
 * Set VITE_SENTRY_DSN (browser) and/or SENTRY_DSN (server) to enable.
 * No-ops when DSN is missing so local/dev stays zero-config.
 */

let initialized = false;

interface SentryScopeLike {
  setExtra: (key: string, value: unknown) => void;
}

interface SentryModuleLike {
  init: (options: Record<string, unknown>) => void;
  withScope: (callback: (scope: SentryScopeLike) => void) => void;
  captureException: (error: unknown) => void;
}

const SENTRY_MODULE = "@sentry/react";

function importOptionalSentry(): Promise<SentryModuleLike> {
  const specifier: string = SENTRY_MODULE;
  return import(/* @vite-ignore */ specifier) as Promise<SentryModuleLike>;
}

export async function initSentryBrowser() {
  if (initialized || typeof window === "undefined") return;
  const dsn = (import.meta.env as Record<string, string | undefined>)["VITE_SENTRY_DSN"];
  if (!dsn) return;

  try {
    const Sentry = await importOptionalSentry();
    Sentry.init({
      dsn,
      environment: (import.meta.env as Record<string, string | undefined>)["MODE"],
      tracesSampleRate: 0.15,
      replaysSessionSampleRate: 0,
      replaysOnErrorSampleRate: 0.5,
    });
    initialized = true;
  } catch (err) {
    console.warn("[Sentry] browser init skipped:", err);
  }
}

export function captureException(error: unknown, context?: Record<string, unknown>) {
  const dsn =
    typeof import.meta !== "undefined" && import.meta.env
      ? (import.meta.env as Record<string, string | undefined>)["VITE_SENTRY_DSN"]
      : undefined;

  if (dsn) {
    void importOptionalSentry()
      .then((Sentry) => {
        Sentry.withScope((scope) => {
          if (context) {
            for (const [k, v] of Object.entries(context)) {
              scope.setExtra(k, v);
            }
          }
          Sentry.captureException(error);
        });
      })
      .catch(() => {
        console.error("[Sentry fallback]", error, context);
      });
  } else {
    console.error("[AppError]", error, context);
  }
}
