import { beforeEach, describe, expect, it } from "vitest";
import {
  acquireApiSlot,
  checkRequestPayloadSize,
  evaluateApiRateLimit,
  getRuntimeMetrics,
  recordApiTelemetry,
  releaseApiSlot,
  resetProductionGuardForTests,
} from "@/lib/production-guard";
import { CircuitBreaker, IdempotencyCache, withRetry } from "@/lib/resilience";

describe("Production edge guards & observability", () => {
  beforeEach(() => {
    resetProductionGuardForTests();
  });

  it("enforces sliding-window API rate limits and reports remaining quota", () => {
    const first = evaluateApiRateLimit("ip:test-1", 2, 60_000);
    const second = evaluateApiRateLimit("ip:test-1", 2, 60_000);
    const third = evaluateApiRateLimit("ip:test-1", 2, 60_000);

    expect(first.allowed).toBe(true);
    expect(first.remaining).toBe(1);
    expect(second.allowed).toBe(true);
    expect(second.remaining).toBe(0);
    expect(third.allowed).toBe(false);
    expect(third.retryAfterSec).toBeGreaterThanOrEqual(1);
  });

  it("rejects oversized request payloads with 413 metadata while allowing clinic state sync up to 4 MB", () => {
    const oversizedPayment = new Request("http://localhost:3000/api/payments/razorpay", {
      method: "POST",
      headers: { "content-length": String(600 * 1024) },
    });
    expect(checkRequestPayloadSize(oversizedPayment, "/api/payments/razorpay").ok).toBe(false);

    const allowedSync = new Request("http://localhost:3000/api/clinic/state", {
      method: "PUT",
      headers: { "content-length": String(1024 * 1024) },
    });
    expect(checkRequestPayloadSize(allowedSync, "/api/clinic/state").ok).toBe(true);
  });

  it("tracks active concurrency slots and P50/P95/P99 latency percentiles", () => {
    const slot = acquireApiSlot();
    expect(slot.acquired).toBe(true);
    expect(getRuntimeMetrics().activeConcurrency).toBe(1);
    releaseApiSlot();
    expect(getRuntimeMetrics().activeConcurrency).toBe(0);

    [10, 20, 30, 40, 50, 60, 70, 80, 90, 250].forEach((ms) => recordApiTelemetry(ms, 200));
    recordApiTelemetry(500, 500);

    const metrics = getRuntimeMetrics();
    expect(metrics.totalRequests).toBe(11);
    expect(metrics.serverErrors).toBe(1);
    expect(metrics.latencyMs.p50).toBe(60);
    expect(metrics.latencyMs.p95).toBe(500);
    expect(metrics.latencyMs.p99).toBe(500);
  });
});

describe("Resilience primitives (retry, circuit breaker, idempotency)", () => {
  it("retries transient failures with exponential backoff and succeeds", async () => {
    let attempts = 0;
    const result = await withRetry(
      async () => {
        attempts += 1;
        if (attempts < 3) throw new Error("transient_error");
        return "ok";
      },
      { maxAttempts: 3, baseDelayMs: 10, maxDelayMs: 50 },
    );

    expect(result).toBe("ok");
    expect(attempts).toBe(3);
  });

  it("opens circuit breaker after threshold failures and blocks subsequent calls until reset", async () => {
    const breaker = new CircuitBreaker("test-downstream", {
      failureThreshold: 2,
      resetTimeoutMs: 5_000,
    });

    await expect(breaker.execute(() => Promise.reject(new Error("down-1")))).rejects.toThrow();
    expect(breaker.getState()).toBe("closed");

    await expect(breaker.execute(() => Promise.reject(new Error("down-2")))).rejects.toThrow();
    expect(breaker.getState()).toBe("open");

    await expect(breaker.execute(() => Promise.resolve("should-not-run"))).rejects.toThrow(
      /Circuit breaker .* is open/,
    );
  });

  it("deduplicates operations via TTL-bounded IdempotencyCache", () => {
    const cache = new IdempotencyCache<{ orderId: string }>({ defaultTtlMs: 60_000 });
    expect(cache.get("usr-1:key-abc")).toBeUndefined();

    cache.set("usr-1:key-abc", { orderId: "order_123" });
    expect(cache.get("usr-1:key-abc")).toEqual({ orderId: "order_123" });
  });
});
