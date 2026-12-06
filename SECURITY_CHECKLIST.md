# Sri Homoeo Care — Complete Web Application Security Checklist

Status legend:
- `[x]` Verified & active in application code
- `[ ]` External hosting / infrastructure / operational governance step (enable on Voroa, Cloudflare, Cloud SQL, or security ops before public launch)

---

## 1. Authentication Security
- [x] **Secure User Registration** — Dual Mobile + Email OTP verification required before account creation (`POST /api/auth/otp` + `POST /api/auth/session`).
- [x] **Strong Password Policy** — Enforced server-side (`validatePasswordStrength`: 8–128 chars, letters + numbers, common password blocklist).
- [x] **Password Hashing** — Per-user 16-byte random salt + Node `scrypt` (64-byte derived key) verified with `timingSafeEqual` (`Sri/src/lib/security.ts`).
- [x] **Multi-Factor / Dual OTP Verification** — Fast2SMS mobile OTP + Resend email OTP + Firebase Google Sign-In verification (`firebase-admin`).
- [x] **Email Verification** — Verified via signed OTP proof token during registration.
- [x] **OTP Expiration & Attempt Limits** — Short TTL, resend cooldown, and failed-attempt lockout in `Sri/src/lib/otp-service.ts`.
- [x] **Brute Force & Credential Stuffing Protection** — Per-account AND per-IP sliding-window rate limiting on login, Google sign-in, OTP, and password reset (`Sri/src/routes/api/auth/session.ts`, `otp.ts`).
- [x] **Secure Password Reset** — Single-use signed OTP verification token consumed atomically on reset.
- [x] **Secure Session Management, Expiration & Revocation** — HMAC-SHA256 signed tokens, `HttpOnly; Secure; SameSite=None; Partitioned` cookies, expiry enforcement, and server-side revocation on logout.
- [ ] **New-Device Login Email Alerts** — Optional future enhancement using Resend when an unseen device fingerprint signs in.

## 2. Authorization & Access Control
- [x] **Role-Based Access Control (RBAC)** — Distinct `patient`, `doctor`, and `admin` roles enforced server-side.
- [x] **Principle of Least Privilege & Default Deny** — Self-registration always assigns `role: "patient"`; protected routes reject unauthenticated calls with `401` and unauthorized roles with `403`.
- [x] **Resource & Object-Level Authorization (IDOR/BOLA Prevention)** — Enforced on clinical notes, medication schedules, push subscriptions, Razorpay order verification, SMS confirmations, clinic state sync, and doctor vault verification.
- [x] **Admin & Clinician Route Protection** — `/api/admin/system-status`, `/api/notifications/sms-config`, and `verify_doctor_vault` require verified staff sessions.
- [x] **Permission Auditing** — Denied access and auth events emit structured OCSF audit records (`Sri/src/lib/audit-logger.ts`).

## 3. API Security
- [x] **API Authentication & Authorization** — Verified via `extractBearerSession(request)` on every protected endpoint.
- [x] **Rate Limiting & Throttling** — Global per-IP API limit (240 req/min) + stricter per-route limits (`X-RateLimit-*`, `Retry-After`) + in-flight concurrency cap (`503`).
- [x] **Request Validation & Mass Assignment Prevention** — Strict Zod schemas validate and whitelist every API request body.
- [x] **Request Size Limits** — `413 Payload Too Large` enforced in `Sri/src/server.ts` before JSON parsing.
- [x] **Idempotency for Sensitive Operations** — User-scoped `Idempotency-Key` support on Razorpay order creation.
- [x] **Excessive Data Exposure Prevention** — `sanitizeClinicStateForSession` strips other patients' data, private clinical notes, and password hashes.
- [x] **SSRF Prevention** — `isSafePushEndpoint` restricts push subscription URLs to public HTTPS push hosts and blocks private/loopback/metadata IPs.
- [x] **API Inventory & Documentation** — OpenAPI 3.1 schema served at `GET /api/openapi`.

## 4. Input Validation & Injection Prevention
- [x] **Server-Side Input Validation** — Zod schemas across auth, OTP, payments, notes, medications, push, and SMS endpoints.
- [x] **SQL Injection Prevention** — Parameterized Drizzle ORM queries everywhere (`src/db/schema.ts`, `Sri/src/lib/server-clinic-db.ts`).
- [x] **Command Injection & XXE Prevention** — Zero shell execution of user input; JSON-only API parsers (no XML parser).
- [x] **XSS & Output Encoding** — React JSX escaping across UI + HTML & inline-script JSON escaping in OAuth callback (`Sri/src/routes/api/fitness/google-fit/callback.ts`).
- [x] **Safe File Path Handling** — `/api/downloads/$file` only serves fixed resolved `.apk` artifact paths without interpolating user paths into the filesystem.

## 5. Web Security & Browser Protection
- [x] **HSTS, CSP, `X-Content-Type-Options`, `Referrer-Policy`, `Permissions-Policy`, `COOP`** — Applied on every response in `Sri/src/server.ts`.
- [x] **Secure Cookie Flags** — `HttpOnly; Secure; SameSite=None; Partitioned` on session and OAuth cookies.
- [x] **CSRF Protection** — `verifySameOriginRequest` enforced on state-changing routes + cryptographic OAuth `state` cookie check on Google Fit callback.
- [x] **Cache-Control for Sensitive Responses** — `Cache-Control: no-store` enforced on all `/api/*` responses.
- [ ] **HTTPS / TLS Certificate Termination & Frame Policy** — Managed automatically by Voroa / Cloudflare; optionally add `frame-ancestors 'self'` when deployed standalone outside embedded previews.

## 6. File Upload & Download Security
- [x] **Download Content-Type & `nosniff` Hardening** — APK downloads enforce `application/vnd.android.package-archive`, `Content-Disposition: attachment`, and `X-Content-Type-Options: nosniff`.
- [x] **Payload Size Caps** — Request size limits block oversized uploads at the server boundary.
- [ ] **Object Storage + Malware Scanning** — If adding server-side patient PDF/image uploads to S3/R2 later, enforce magic-byte verification, randomized object keys, signed URLs, and AV scanning.

## 7. Database Security
- [x] **Parameterized Queries, Strong Password Hashing & Indexed Schema** — Drizzle ORM + salted `scrypt` + 8 production B-tree indexes synced to PostgreSQL.
- [x] **TLS Support for Hosted DB** — `SQL_SSL=true` enabled for Voroa/hosted PostgreSQL; Cloud SQL Auth Proxy used in Google Cloud.
- [x] **Secrets Separated from Code** — Credentials read exclusively from `SQL_HOST`, `SQL_DB_NAME`, `SQL_USER`, `SQL_PASSWORD`.
- [ ] **Private Network, Least-Privilege DB Role, Encrypted Backups & Restore Drills** — Configure in Voroa / Cloud SQL console.

## 8. Infrastructure & Server Security
- [x] **Non-Root Container Execution** — Multi-stage `Dockerfile` runs as `USER node` with built-in liveness `HEALTHCHECK`.
- [ ] **Firewall, WAF, DDoS, SSH Hardening, OS Updates & Private DB Network** — Managed by Voroa + Cloudflare WAF/Proxy (or hardened VPS setup).

## 9. Secrets & Configuration Security
- [x] **No Secrets in Source Code or Frontend Bundles** — Private keys stay strictly server-side; `.env` excluded in `.gitignore` and `.dockerignore`; `.env.example` holds placeholders only.
- [x] **Production Error Sanitization** — Raw DB details and upstream provider payloads are suppressed in production responses.
- [ ] **Secret Manager, Rotation Schedule & Git Secret Scanning** — Enable GitHub Secret Scanning and store live keys in Voroa Environment Secrets.

## 10. Frontend Security
- [x] **Strict `postMessage` Origin Verification** — Enforced exact `event.origin === window.location.origin` in `fitness-sync-card.tsx`.
- [x] **In-Memory Auth Token Storage** — Bearer session tokens live strictly in JS runtime memory (`clinic-sync-service.ts`), never written to `localStorage`/`sessionStorage`.
- [x] **Safe Rendering & Server-Side Authorization** — UI uses React bindings; all data access and mutations are re-verified on the server.

## 11. Business Logic Security
- [x] **Payment & Price Integrity** — Razorpay order ownership, expected amount, and HMAC-SHA256 signature are verified server-side (`razorpay.ts`).
- [x] **Duplicate Transaction Prevention** — `Idempotency-Key` deduplication prevents duplicate Razorpay orders on retries/double-clicks.
- [x] **Privilege Escalation Prevention** — Registration locks role to `"patient"`; sensitive doctor/admin operations verify session role server-side.
- [x] **Audit Trail for Critical Actions** — Structured OCSF audit logging on auth, vault unlock, and denied access events.

## 12. Logging, Monitoring & Incident Response
- [x] **Structured Auth & Security Event Logging** — `logAuditEvent` records login success/failure, rate-limit denials, logout, vault checks, and denied SMS access without logging plaintext passwords or secrets.
- [x] **Correlation IDs & Latency Telemetry** — `X-Request-Id` and P50/P95/P99 latency metrics via `/api/health`.
- [ ] **Centralized Log Aggregation, Alerting & Incident Response Runbook** — Connect stdout logs and UptimeRobot/Sentry alerts on your production host.

## 13. Dependency & Software Supply Chain Security
- [x] **Automated CI Verification** — `.github/workflows/ci.yml` runs typecheck, ESLint, Vitest, and production build on every push/PR.
- [x] **Lockfile Present & Dependency Audit Executed** — `bun audit` run during security review; findings tracked in audit summary.
- [ ] **Major Dependency Upgrade & Container Image Scanning** — Plan major upgrade for `zod` v4 + framework packages and enable Dependabot/Trivy in GitHub.

## 14. Security Testing & Compliance
- [x] **Security Audit & Regression Tests** — 30+ Vitest tests covering auth, password rotation, OTP/SMS, rate limits, payload caps, circuit breaker, idempotency, and SSRF endpoint guards.
- [ ] **External Penetration Testing & DAST** — Run OWASP ZAP / staging security scan prior to high-volume public launch.

## 15. Backup, Recovery & Data Protection
- [x] **Graceful Pool Shutdown & Consent Tracking** — Clean `SIGTERM`/`SIGINT` pool drain and explicit patient consent timestamps.
- [ ] **Automated Encrypted Offsite Backups, PITR & Restore Drills** — Enable scheduled backups on Voroa PostgreSQL / Cloud SQL and verify restoration quarterly.

## 16. Security Release Gate
- [x] **Zero Unresolved Critical/High Code Vulnerabilities** — All 5 verified application security findings remediated and verified in the same turn.
- [x] **Authentication, Authorization, Secrets & Headers Verified** — Passed typecheck, ESLint, Vitest, and production build checks.
- [ ] **Production Host Go-Live Sign-Off** — Set production `AUTH_SESSION_SECRET`, live Razorpay/Fast2SMS/Resend keys, HTTPS custom domain, and DB backups in Voroa before opening public traffic.
