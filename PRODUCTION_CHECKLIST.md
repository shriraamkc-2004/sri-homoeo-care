# Sri Homoeo Care — Production Deployment Checklist

Status legend:
- `[x]` Implemented & verified in this codebase
- `[ ]` External infrastructure / hosting-provider step (configured on Voroa, Cloudflare, or DNS at go-live)

---

## 1. Traffic Management & API Protection
- [x] **Rate Limiting** — Global per-IP sliding-window API limit (240 req/min) in `Sri/src/server.ts` + stricter per-action auth, OTP, and Razorpay rate limits (`X-RateLimit-*` & `Retry-After` headers).
- [x] **API Throttling / Concurrency Limits** — In-flight concurrency cap (`API_MAX_CONCURRENCY`, default 120) in `Sri/src/lib/production-guard.ts`.
- [x] **Request Timeouts** — `AbortSignal.timeout(15_000)` on external Razorpay / Fast2SMS / Resend requests + PostgreSQL `statement_timeout: 15_000` & `connectionTimeoutMillis: 15_000`.
- [x] **Request Size Limits** — `413 Payload Too Large` guard (512 KB standard API JSON; 4 MB clinic state sync) before body parsing.
- [x] **Connection Pooling** — Tuned `pg.Pool` (`max: SQL_POOL_MAX || 10`, `idleTimeoutMillis: 30_000`) in `src/db/index.ts`.
- [x] **Load Shedding** — Graceful `503 Service Unavailable` + `Retry-After: 5` when active requests exceed concurrency limit.
- [ ] **DDoS Protection & Edge Quotas** — Enable Cloudflare Free Proxy (Orange Cloud) in front of your Voroa custom domain.

## 2. Caching Strategy
- [x] **Browser Caching** — `Cache-Control: public, max-age=31536000, immutable` for fingerprinted `/assets/*`; `stale-while-revalidate` for static media; `no-store` for all `/api/*`.
- [x] **API Conditional Delta Sync** — `/api/clinic/state?since=<timestamp>` avoids redundant full payload transfers when unchanged.
- [x] **Client Query Caching** — TanStack Query (`QueryClientProvider`) caches client queries with clean invalidation on mutations.
- [ ] **CDN / Redis Caching** — Enable Cloudflare CDN for static assets; add managed Redis only if scaling beyond a single Node instance.

## 3. Database Design & Optimization
- [x] **Database Indexing** — Explicit B-tree indexes on `users` (`email`, `role`), `clinic_auth_accounts` (`role`, `mobile`, unique `email` & `firebase_uid`), and `clinic_payment_orders` (`user_id`, `appointment_id`, `status`, `created_at`).
- [x] **Connection Pooling & Query Timeouts** — Configured in `src/db/index.ts` via Drizzle ORM + `pg.Pool`.
- [x] **Parameterized Queries** — All reads/writes use Drizzle ORM query builders (zero raw SQL string interpolation).
- [x] **Database Migration Strategy** — Schema-as-code in `src/db/schema.ts` pushed via `npx drizzle-kit push --config=src/db/drizzle.config.ts`.
- [ ] **Automated Backups & Point-in-Time Recovery (PITR)** — Enable daily snapshots on your Voroa PostgreSQL or Cloud SQL console (read replicas/sharding are unnecessary for clinic-scale traffic).

## 4. Application Security
- [x] **Authentication & Session Management** — Server-signed HMAC-SHA256 Bearer tokens, Firebase Google Sign-In ID token verification (`firebase-admin`), and `HttpOnly` session cookies.
- [x] **Authorization (RBAC)** — Strict `patient`, `doctor`, and `admin` role checks + server-side state redaction (`sanitizeClinicStateForSession`).
- [x] **Password Hashing** — Per-user salted `scrypt` hashing (`timingSafeEqual` verification) + minimum password strength enforcement.
- [x] **OTP / MFA Verification** — Real Fast2SMS & Resend OTP verification flows for registration and password reset.
- [x] **CSRF & Origin Protection** — `verifySameOriginRequest` enforced on state-changing `POST`/`PUT` endpoints.
- [x] **Security Headers & CSP** — `Content-Security-Policy`, `Strict-Transport-Security`, `X-Content-Type-Options: nosniff`, `Referrer-Policy`, `Permissions-Policy`, `Cross-Origin-Opener-Policy`.
- [x] **SQL Injection & XSS Prevention** — Drizzle ORM parameterized queries + React JSX escaping + Zod schema validation on API inputs.
- [x] **Secrets Management** — All secrets (`SQL_PASSWORD`, `RAZORPAY_KEY_SECRET`, `FAST2SMS_API_KEY`, `RESEND_API_KEY`, `AUTH_SESSION_SECRET`) read strictly from server-side `process.env` (never bundled into client code).
- [x] **Audit Logging** — Structured OCSF audit logs (`Sri/src/lib/audit-logger.ts`).
- [ ] **HTTPS / TLS Termination** — Managed automatically by Voroa / Cloudflare on your production domain.

## 5. Load Balancing & Scalability
- [x] **Stateless Architecture** — Sessions are HMAC-signed tokens and persistent state lives in PostgreSQL.
- [x] **Health Checks** — Fast liveness probe (`GET /api/health?probe=live`) and DB readiness probe (`GET /api/health`).
- [ ] **Reverse Proxy / Load Balancer / Auto Scaling** — Provided by Voroa's managed Node.js router (or Nginx + PM2 on a VPS).

## 6. Background Processing & Resilience
- [x] **Retry with Exponential Backoff & Jitter** — `withRetry` helper in `Sri/src/lib/resilience.ts`.
- [x] **Idempotency Keys** — `Idempotency-Key` header deduplication on `POST /api/payments/razorpay` (`create_order`) via `IdempotencyCache`.
- [x] **Reminder Scheduling** — Appointment reminder scheduler in `Sri/src/lib/push-scheduler-engine.ts`.
- [ ] **External Message Queue / DLQ** — Add BullMQ + Redis if sending thousands of async notifications per minute.

## 7. Performance Optimization
- [x] **Code Splitting, Minification & Tree-Shaking** — Production Vite + Rolldown + Tailwind CSS build.
- [x] **Latency Measurement (P50 / P95 / P99)** — Built-in API latency ring buffer reported via `/api/health` and `X-Response-Time` response header.
- [ ] **Gzip / Brotli Compression** — Enabled at reverse proxy / Cloudflare / Voroa edge.

## 8. Monitoring, Logging & Observability
- [x] **Correlation IDs & Structured Logging** — `X-Request-Id` on every response + structured audit & error logs.
- [x] **Error Tracking Hook** — Sentry integration (`SENTRY_DSN` / `VITE_SENTRY_DSN`) in `Sri/src/lib/sentry.ts`.
- [x] **Health & Runtime Metrics Endpoint** — `GET /api/health` exposes DB status, uptime, active concurrency, error count, and P50/P95/P99 latency.
- [ ] **External Uptime Alerts** — Point UptimeRobot or Better Stack at `https://<your-domain>/api/health`.

## 9. Reliability & Fault Tolerance
- [x] **Circuit Breaker Pattern** — `CircuitBreaker` protecting outbound Razorpay order creation (`Sri/src/lib/resilience.ts`).
- [x] **Fallback & Graceful Degradation** — Unconfigured third-party gateways degrade safely without crashing; offline UI banner alerts patients cleanly.
- [x] **Graceful Shutdown** — `SIGTERM` / `SIGINT` hooks in `Sri/src/server.ts` drain the PostgreSQL pool cleanly before exit.
- [ ] **Multi-AZ Failover & Disaster Recovery** — Configure managed PostgreSQL backup retention & restore drills on your cloud provider.

## 10. Deployment & DevOps
- [x] **Docker Containerization** — Multi-stage non-root `Dockerfile` + `.dockerignore` with built-in `HEALTHCHECK`.
- [x] **CI/CD Pipeline** — `.github/workflows/ci.yml` runs TypeScript typecheck, ESLint, Vitest, and production build on every push/PR.
- [x] **Environment Variable Template** — `.env.example` documents every required variable cleanly with zero hardcoded secrets.
- [x] **Voroa Hosting Guide** — Complete step-by-step setup in `VOROA_POSTGRES.md`.
- [ ] **DNS, Custom Domain & Zero-Downtime Rollout** — Connect your GitHub repo and custom domain in Voroa dashboard.

## 11. Frontend Production Readiness
- [x] **Responsive Design & Accessibility** — Mobile-first Tailwind layout, semantic HTML, ARIA live regions, dark/light theme support.
- [x] **Error Boundaries & Branded 404** — Root `ErrorComponent` and `NotFoundComponent` in `Sri/src/routes/__root.tsx`.
- [x] **Offline & Network Recovery Handling** — Automatic `NetworkStatusBanner` when offline + reconnect confirmation toast.
- [x] **SEO, OpenGraph, Twitter Cards & JSON-LD** — Full meta tags and Schema.org `MedicalClinic` structured data in `Sri/src/routes/__root.tsx`.
- [x] **No Secrets in Frontend Bundles** — Server-only dynamic imports keep `pg`, `firebase-admin`, and secret env vars strictly off the client bundle.

## 12. API Design & Architecture
- [x] **Request Schema Validation** — Zod schemas validate auth, OTP, and payment payloads with clear `400` responses.
- [x] **Standardized JSON Responses** — Consistent `{ ok, error, ... }` envelope across API routes.
- [x] **OpenAPI 3.1 Documentation** — Machine-readable API spec served at `GET /api/openapi`.
- [x] **Idempotency Keys** — Supported on Razorpay order creation (`Idempotency-Key` header).

## 13. Data Privacy & Compliance
- [x] **PII Protection & Access Control** — Patients only receive their own records; doctor clinical notes and private feedback are stripped for unauthorized roles.
- [x] **User Consent Management** — Explicit consent timestamps (`termsAcceptedAt`, `privacyAcceptedAt`, `telehealthDisclaimerAt`, `dataProcessingAt`, `marketingOptIn`).
- [x] **Encryption in Transit** — `SQL_SSL=true` supported for hosted PostgreSQL + HTTPS HSTS header.
- [ ] **Encryption at Rest & Retention Policy** — Enabled automatically by Cloud SQL / Voroa managed PostgreSQL disks.

## 14. Testing Before Deployment
- [x] **Unit & Integration Testing** — Vitest suite covering booking logic, OTP/SMS, admin auth, patient auth, routing, rate limits, load shedding, circuit breaker, retry backoff, and idempotency.
- [ ] **End-to-End & Load Testing** — Run `npm --prefix Sri run test:e2e` (Playwright) and `k6` / `autocannon` against your staging deployment before peak launch.

## 15. Architecture & Capacity Review
- [x] **Architecture & Dependency Mapping** — Documented in `PROJECT_ARCHITECTURE.md`, `SECURITY.md`, `PRIVACY.md`, and `VOROA_POSTGRES.md`.
- [ ] **Go-Live Capacity & Cost Check** — Verify Voroa plan limits (RAM/PostgreSQL storage) and Razorpay live KYC activation before opening public bookings.
