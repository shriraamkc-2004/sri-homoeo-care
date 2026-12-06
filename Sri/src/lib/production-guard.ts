/**
 * Sri Homoeo Care — Production Traffic Management, Load Shedding & Latency Observability
 *
 * Implements edge-level API safeguards for single-instance & multi-worker Node.js deployments:
 * - Global sliding-window rate limiting with standard X-RateLimit-* headers
 * - Request payload size limits (413 Payload Too Large)
 * - In-flight concurrency cap & load shedding (503 Service Unavailable)
 * - Correlation IDs (X-Request-Id) and P50 / P95 / P99 latency ring buffer
 */

import { randomUUID } from "node:crypto";

export interface RateLimitResult {
  allowed: boolean;
  limit: number;
  remaining: number;
  resetAtSec: number;
  retryAfterSec: number;
}

interface WindowBucket {
  count: number;
  resetAt: number;
}

const globalBuckets = new Map<string, WindowBucket>();
const MAX_BUCKETS = 10_000;

export function evaluateApiRateLimit(
  clientKey: string,
  limit: number,
  windowMs: number,
): RateLimitResult {
  const now = Date.now();
  const current = globalBuckets.get(clientKey);

  if (!current || current.resetAt <= now) {
    if (globalBuckets.size >= MAX_BUCKETS) {
      // Evict oldest expired entries first to keep memory bounded
      for (const [k, b] of globalBuckets.entries()) {
        if (b.resetAt <= now) globalBuckets.delete(k);
        if (globalBuckets.size < MAX_BUCKETS * 0.8) break;
      }
    }
    const resetAt = now + windowMs;
    globalBuckets.set(clientKey, { count: 1, resetAt });
    return {
      allowed: true,
      limit,
      remaining: Math.max(0, limit - 1),
      resetAtSec: Math.ceil(resetAt / 1000),
      retryAfterSec: 0,
    };
  }

  if (current.count >= limit) {
    return {
      allowed: false,
      limit,
      remaining: 0,
      resetAtSec: Math.ceil(current.resetAt / 1000),
      retryAfterSec: Math.max(1, Math.ceil((current.resetAt - now) / 1000)),
    };
  }

  current.count += 1;
  return {
    allowed: true,
    limit,
    remaining: Math.max(0, limit - current.count),
    resetAtSec: Math.ceil(current.resetAt / 1000),
    retryAfterSec: 0,
  };
}

export function extractClientIp(request: Request): string {
  const xff = request.headers.get("x-forwarded-for");
  if (xff) {
    const first = xff.split(",")[0]?.trim();
    if (first) return first;
  }
  const realIp = request.headers.get("x-real-ip")?.trim();
  if (realIp) return realIp;
  return "local";
}

/**
 * Enforce maximum request body bytes based on Content-Length header before parsing JSON.
 */
export function checkRequestPayloadSize(
  request: Request,
  pathname: string,
): { ok: true } | { ok: false; maxBytes: number; receivedBytes: number } {
  const method = request.method.toUpperCase();
  if (method === "GET" || method === "HEAD" || method === "OPTIONS") {
    return { ok: true };
  }
  const contentLengthRaw = request.headers.get("content-length");
  if (!contentLengthRaw) return { ok: true };
  const receivedBytes = Number(contentLengthRaw);
  if (!Number.isFinite(receivedBytes) || receivedBytes < 0) return { ok: true };

  // State sync payloads may include patient documents/photos; other API payloads are small JSON
  const maxBytes = pathname.startsWith("/api/clinic/state")
    ? 4 * 1024 * 1024 // 4 MB for clinic state sync
    : 512 * 1024; // 512 KB for all other API calls

  if (receivedBytes > maxBytes) {
    return { ok: false, maxBytes, receivedBytes };
  }
  return { ok: true };
}

/**
 * Concurrency limiter & load-shedding tracker
 */
const MAX_CONCURRENT_API_REQUESTS = Math.max(
  20,
  Number(process.env["API_MAX_CONCURRENCY"] || 120) || 120,
);
let activeApiRequests = 0;

export function acquireApiSlot(): { acquired: boolean; active: number; limit: number } {
  if (activeApiRequests >= MAX_CONCURRENT_API_REQUESTS) {
    return {
      acquired: false,
      active: activeApiRequests,
      limit: MAX_CONCURRENT_API_REQUESTS,
    };
  }
  activeApiRequests += 1;
  return {
    acquired: true,
    active: activeApiRequests,
    limit: MAX_CONCURRENT_API_REQUESTS,
  };
}

export function releaseApiSlot(): void {
  activeApiRequests = Math.max(0, activeApiRequests - 1);
}

/**
 * Ring buffer latency telemetry for P50 / P95 / P99 observability
 */
const LATENCY_SAMPLE_CAPACITY = 500;
const latencySamples: number[] = [];
let totalApiRequests = 0;
let totalApiErrors = 0;

export function recordApiTelemetry(durationMs: number, status: number): void {
  totalApiRequests += 1;
  if (status >= 500) totalApiErrors += 1;
  if (latencySamples.length >= LATENCY_SAMPLE_CAPACITY) {
    latencySamples.shift();
  }
  latencySamples.push(Math.max(0, Math.round(durationMs)));
}

function percentile(sorted: number[], p: number): number {
  if (sorted.length === 0) return 0;
  const idx = Math.min(sorted.length - 1, Math.max(0, Math.ceil((p / 100) * sorted.length) - 1));
  return sorted[idx] ?? 0;
}

export function getRuntimeMetrics() {
  const sorted = [...latencySamples].sort((a, b) => a - b);
  return {
    activeConcurrency: activeApiRequests,
    maxConcurrency: MAX_CONCURRENT_API_REQUESTS,
    totalRequests: totalApiRequests,
    serverErrors: totalApiErrors,
    sampleCount: sorted.length,
    latencyMs: {
      p50: percentile(sorted, 50),
      p95: percentile(sorted, 95),
      p99: percentile(sorted, 99),
    },
  };
}

export function createRequestId(request: Request): string {
  const incoming = request.headers.get("x-request-id")?.trim();
  if (incoming && /^[A-Za-z0-9._-]{8,64}$/.test(incoming)) {
    return incoming;
  }
  return randomUUID();
}

export function resetProductionGuardForTests(): void {
  globalBuckets.clear();
  latencySamples.length = 0;
  totalApiRequests = 0;
  totalApiErrors = 0;
  activeApiRequests = 0;
}

setInterval(() => {
  const now = Date.now();
  for (const [k, b] of globalBuckets.entries()) {
    if (b.resetAt <= now) globalBuckets.delete(k);
  }
}, 60_000).unref?.();
