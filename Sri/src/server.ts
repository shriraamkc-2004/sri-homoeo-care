import "./lib/error-capture";

import { consumeLastCapturedError } from "./lib/error-capture";
import { renderErrorPage } from "./lib/error-page";
import {
  acquireApiSlot,
  checkRequestPayloadSize,
  createRequestId,
  evaluateApiRateLimit,
  extractClientIp,
  recordApiTelemetry,
  releaseApiSlot,
} from "./lib/production-guard";

type ServerEntry = {
  fetch: (request: Request, env: unknown, ctx: unknown) => Promise<Response> | Response;
};

let serverEntryPromise: Promise<ServerEntry> | undefined;
let shutdownHooksRegistered = false;

function registerGracefulShutdown(): void {
  if (shutdownHooksRegistered || typeof process === "undefined" || !process.on) return;
  shutdownHooksRegistered = true;

  const handleShutdown = async (signal: string) => {
    console.info(`[SriHomoeoCare] Received ${signal}; draining database pool gracefully...`);
    try {
      const { pool } = await import("../../src/db/index.ts");
      await pool.end();
    } catch {
      // Pool may not have opened any connections yet
    }
    process.exit(0);
  };

  process.once("SIGTERM", () => void handleShutdown("SIGTERM"));
  process.once("SIGINT", () => void handleShutdown("SIGINT"));
}

registerGracefulShutdown();

async function getServerEntry(): Promise<ServerEntry> {
  if (!serverEntryPromise) {
    serverEntryPromise = import("@tanstack/react-start/server-entry").then(
      (m) => (m.default ?? m) as ServerEntry,
    );
  }
  return serverEntryPromise;
}

const IS_PRODUCTION = process.env["NODE_ENV"] === "production";

/**
 * Production security headers (enforces clickjacking protection in production via
 * X-Frame-Options & frame-ancestors 'self', while preserving preview-host framing in dev).
 */
const SECURITY_HEADERS: Record<string, string> = {
  ...(IS_PRODUCTION ? { "X-Frame-Options": "SAMEORIGIN" } : {}),
  "X-Content-Type-Options": "nosniff",
  "Referrer-Policy": "strict-origin-when-cross-origin",
  "Permissions-Policy": "camera=(), microphone=(), geolocation=()",
  "Cross-Origin-Opener-Policy": "same-origin-allow-popups",
  "Content-Security-Policy": [
    "default-src 'self'",
    "script-src 'self' 'unsafe-inline' https://checkout.razorpay.com https://apis.google.com https://accounts.google.com https://www.gstatic.com",
    "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
    "font-src 'self' https://fonts.gstatic.com data:",
    "img-src 'self' data: blob: https:",
    "connect-src 'self' https://api.razorpay.com https://lumberjack.razorpay.com https://*.ingest.sentry.io https://*.ingest.us.sentry.io https://identitytoolkit.googleapis.com https://securetoken.googleapis.com https://*.googleapis.com https://*.firebaseio.com https://*.firebaseapp.com wss:",
    "frame-src 'self' https://api.razorpay.com https://checkout.razorpay.com https://*.firebaseapp.com https://accounts.google.com",
    ...(IS_PRODUCTION ? ["frame-ancestors 'self'"] : []),
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
  ].join("; "),
};

function withProductionHeaders(
  response: Response,
  pathname: string,
  meta?: {
    requestId?: string;
    durationMs?: number;
    rateLimit?: { limit: number; remaining: number; resetAtSec: number };
  },
): Response {
  const headers = new Headers(response.headers);

  if (pathname.toLowerCase().endsWith(".apk") && !headers.get("content-type")) {
    headers.set("content-type", "application/vnd.android.package-archive");
    if (!headers.has("content-disposition")) {
      headers.set("content-disposition", 'attachment; filename="Sri-Homoeo-Care-v2.2.0.apk"');
    }
  }

  for (const [key, value] of Object.entries(SECURITY_HEADERS)) {
    if (!headers.has(key)) headers.set(key, value);
  }

  if (!headers.has("Strict-Transport-Security")) {
    headers.set("Strict-Transport-Security", "max-age=31536000; includeSubDomains");
  }

  // Smart browser & CDN caching policy
  if (!headers.has("Cache-Control")) {
    if (pathname.startsWith("/api/")) {
      headers.set("Cache-Control", "no-store");
    } else if (pathname.startsWith("/assets/")) {
      headers.set("Cache-Control", "public, max-age=31536000, immutable");
    } else if (/\.(png|jpg|jpeg|webp|svg|ico|woff2?)$/i.test(pathname)) {
      headers.set("Cache-Control", "public, max-age=3600, stale-while-revalidate=86400");
    }
  }

  if (meta?.requestId && !headers.has("X-Request-Id")) {
    headers.set("X-Request-Id", meta.requestId);
  }
  if (typeof meta?.durationMs === "number" && !headers.has("X-Response-Time")) {
    headers.set("X-Response-Time", `${Math.max(0, Math.round(meta.durationMs))}ms`);
  }
  if (meta?.rateLimit) {
    headers.set("X-RateLimit-Limit", String(meta.rateLimit.limit));
    headers.set("X-RateLimit-Remaining", String(meta.rateLimit.remaining));
    headers.set("X-RateLimit-Reset", String(meta.rateLimit.resetAtSec));
  }

  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers,
  });
}

async function normalizeCatastrophicSsrResponse(response: Response): Promise<Response> {
  if (response.status < 500) return response;
  const contentType = response.headers.get("content-type") ?? "";
  if (!contentType.includes("application/json")) return response;

  const body = await response.clone().text();
  if (!isH3SwallowedErrorBody(body)) return response;

  console.error(consumeLastCapturedError() ?? new Error(`h3 swallowed SSR error: ${body}`));
  return new Response(renderErrorPage(), {
    status: 500,
    headers: { "content-type": "text/html; charset=utf-8" },
  });
}

function isH3SwallowedErrorBody(body: string): boolean {
  try {
    const payload = JSON.parse(body) as { unhandled?: unknown; message?: unknown };
    return payload.unhandled === true && payload.message === "HTTPError";
  } catch {
    return false;
  }
}

export default {
  async fetch(request: Request, env: unknown, ctx: unknown) {
    const startedAt = Date.now();
    const requestId = createRequestId(request);
    const pathname = new URL(request.url).pathname;
    const isApiRoute = pathname.startsWith("/api/");
    const isHealthProbe = pathname === "/api/health";

    let acquiredSlot = false;
    let rateMeta: { limit: number; remaining: number; resetAtSec: number } | undefined;

    try {
      if (isApiRoute && !isHealthProbe) {
        // 1. Payload size guard (413 Payload Too Large)
        const sizeCheck = checkRequestPayloadSize(request, pathname);
        if (!sizeCheck.ok) {
          const durationMs = Date.now() - startedAt;
          recordApiTelemetry(durationMs, 413);
          return withProductionHeaders(
            new Response(
              JSON.stringify({
                ok: false,
                error: "Request payload exceeds the allowed size limit.",
                maxBytes: sizeCheck.maxBytes,
              }),
              {
                status: 413,
                headers: { "content-type": "application/json; charset=utf-8" },
              },
            ),
            pathname,
            { requestId, durationMs },
          );
        }

        // 2. Global API rate limiting (240 requests / minute / IP; auth & payment routes apply stricter per-action caps)
        const clientIp = extractClientIp(request);
        const rate = evaluateApiRateLimit(`api:${clientIp}`, 240, 60_000);
        rateMeta = {
          limit: rate.limit,
          remaining: rate.remaining,
          resetAtSec: rate.resetAtSec,
        };
        if (!rate.allowed) {
          const durationMs = Date.now() - startedAt;
          recordApiTelemetry(durationMs, 429);
          return withProductionHeaders(
            new Response(
              JSON.stringify({
                ok: false,
                error: `Rate limit exceeded. Please retry in ${rate.retryAfterSec}s.`,
              }),
              {
                status: 429,
                headers: {
                  "content-type": "application/json; charset=utf-8",
                  "Retry-After": String(rate.retryAfterSec),
                },
              },
            ),
            pathname,
            { requestId, durationMs, rateLimit: rateMeta },
          );
        }

        // 3. Concurrency cap & load shedding (503 Service Unavailable)
        const slot = acquireApiSlot();
        if (!slot.acquired) {
          const durationMs = Date.now() - startedAt;
          recordApiTelemetry(durationMs, 503);
          return withProductionHeaders(
            new Response(
              JSON.stringify({
                ok: false,
                error: "Server is handling high traffic. Please retry shortly.",
              }),
              {
                status: 503,
                headers: {
                  "content-type": "application/json; charset=utf-8",
                  "Retry-After": "5",
                },
              },
            ),
            pathname,
            { requestId, durationMs, rateLimit: rateMeta },
          );
        }
        acquiredSlot = true;
      }

      const handler = await getServerEntry();
      const response = await handler.fetch(request, env, ctx);
      const normalized = await normalizeCatastrophicSsrResponse(response);
      const durationMs = Date.now() - startedAt;
      if (isApiRoute) {
        recordApiTelemetry(durationMs, normalized.status);
      }
      return withProductionHeaders(normalized, pathname, {
        requestId,
        durationMs,
        ...(rateMeta ? { rateLimit: rateMeta } : {}),
      });
    } catch (error) {
      const durationMs = Date.now() - startedAt;
      if (isApiRoute) {
        recordApiTelemetry(durationMs, 500);
      }
      console.error(`[${requestId}] Unhandled server error:`, error);
      return withProductionHeaders(
        isApiRoute
          ? new Response(
              JSON.stringify({
                ok: false,
                error: "Internal server error. Please retry.",
                requestId,
              }),
              {
                status: 500,
                headers: { "content-type": "application/json; charset=utf-8" },
              },
            )
          : new Response(renderErrorPage(), {
              status: 500,
              headers: { "content-type": "text/html; charset=utf-8" },
            }),
        pathname,
        { requestId, durationMs },
      );
    } finally {
      if (acquiredSlot) {
        releaseApiSlot();
      }
    }
  },
};
