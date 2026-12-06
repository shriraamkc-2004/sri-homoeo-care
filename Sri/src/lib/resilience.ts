/**
 * Sri Homoeo Care — Resilience Primitives
 *
 * - Exponential backoff with jitter (`withRetry`)
 * - Circuit Breaker pattern for third-party API calls (Fast2SMS, Resend, Razorpay)
 * - TTL-bounded Idempotency Key cache (`IdempotencyCache`) to prevent duplicate mutations/orders
 */

export interface RetryOptions {
  maxAttempts?: number;
  baseDelayMs?: number;
  maxDelayMs?: number;
  shouldRetry?: (error: unknown, attempt: number) => boolean;
}

export async function withRetry<T>(
  operation: (attempt: number) => Promise<T>,
  options: RetryOptions = {},
): Promise<T> {
  const maxAttempts = Math.max(1, options.maxAttempts ?? 3);
  const baseDelayMs = Math.max(10, options.baseDelayMs ?? 150);
  const maxDelayMs = Math.max(baseDelayMs, options.maxDelayMs ?? 3_000);
  const shouldRetry = options.shouldRetry ?? (() => true);

  let lastError: unknown;
  for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
    try {
      return await operation(attempt);
    } catch (error) {
      lastError = error;
      if (attempt >= maxAttempts || !shouldRetry(error, attempt)) {
        throw error;
      }
      const expDelay = Math.min(maxDelayMs, baseDelayMs * 2 ** (attempt - 1));
      const jitter = Math.floor(Math.random() * Math.min(100, expDelay * 0.25));
      await new Promise((resolve) => setTimeout(resolve, expDelay + jitter));
    }
  }
  throw lastError;
}

export type CircuitState = "closed" | "open" | "half_open";

export class CircuitBreaker {
  private state: CircuitState = "closed";
  private failureCount = 0;
  private openedAt = 0;
  private readonly failureThreshold: number;
  private readonly resetTimeoutMs: number;
  public readonly name: string;

  constructor(name: string, opts?: { failureThreshold?: number; resetTimeoutMs?: number }) {
    this.name = name;
    this.failureThreshold = Math.max(1, opts?.failureThreshold ?? 5);
    this.resetTimeoutMs = Math.max(1_000, opts?.resetTimeoutMs ?? 30_000);
  }

  public getState(): CircuitState {
    if (this.state === "open" && Date.now() - this.openedAt >= this.resetTimeoutMs) {
      this.state = "half_open";
    }
    return this.state;
  }

  public async execute<T>(fn: () => Promise<T>): Promise<T> {
    const current = this.getState();
    if (current === "open") {
      throw new Error(`Circuit breaker "${this.name}" is open; downstream temporarily paused.`);
    }

    try {
      const result = await fn();
      this.failureCount = 0;
      this.state = "closed";
      return result;
    } catch (error) {
      this.failureCount += 1;
      if (current === "half_open" || this.failureCount >= this.failureThreshold) {
        this.state = "open";
        this.openedAt = Date.now();
      }
      throw error;
    }
  }
}

interface IdempotencyEntry<T> {
  value: T;
  expiresAt: number;
}

export class IdempotencyCache<T> {
  private readonly store = new Map<string, IdempotencyEntry<T>>();
  private readonly maxEntries: number;
  private readonly defaultTtlMs: number;

  constructor(opts?: { maxEntries?: number; defaultTtlMs?: number }) {
    this.maxEntries = Math.max(50, opts?.maxEntries ?? 1_000);
    this.defaultTtlMs = Math.max(5_000, opts?.defaultTtlMs ?? 15 * 60_000);
  }

  public get(key: string): T | undefined {
    const entry = this.store.get(key);
    if (!entry) return undefined;
    if (entry.expiresAt <= Date.now()) {
      this.store.delete(key);
      return undefined;
    }
    return entry.value;
  }

  public set(key: string, value: T, ttlMs = this.defaultTtlMs): void {
    const now = Date.now();
    if (this.store.size >= this.maxEntries) {
      for (const [k, v] of this.store.entries()) {
        if (v.expiresAt <= now) this.store.delete(k);
        if (this.store.size < this.maxEntries * 0.8) break;
      }
    }
    this.store.set(key, { value, expiresAt: now + ttlMs });
  }

  public clear(): void {
    this.store.clear();
  }
}
