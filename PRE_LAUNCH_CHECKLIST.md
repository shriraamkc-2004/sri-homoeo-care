# Sri Homoeo Care — Complete Pre-Launch Checklist (v2.2.0)

Status legend:
- `[x]` Verified & ready in codebase
- `[ ]` Hosting, DNS, external service, or post-deploy live check (complete on Voroa / Cloudflare / Razorpay / Resend at launch)

Related guides in this repository:
- Hosting & DB setup: `VOROA_POSTGRES.md`
- System architecture & scalability: `PRODUCTION_CHECKLIST.md`
- Full security audit & controls: `SECURITY_CHECKLIST.md`

---

### 1. Project & Code Quality
- [x] Zero stray `console.log` debug statements in `Sri/src`
- [x] Hardcoded credentials removed (all secrets read from server `process.env`; `.env.example` synced)
- [x] TypeScript (`tsc --noEmit`), ESLint (0 errors), Vitest (33/33 passing), and production Vite/Nitro build verified
- [x] Lockfile (`bun.lock`) and dependency audit reviewed
- [ ] Review Git commit history on your local repo before making public, and confirm third-party license list

### 2. Frontend Readiness
- [x] Responsive Mobile / Tablet / Desktop layout with dark & light themes
- [x] Root Error Boundary (`ErrorComponent`), branded 404 screen (`NotFoundComponent`), and SSR 500 fallback (`error-page.ts`)
- [x] Offline network detection banner (`NetworkStatusBanner`) + reconnect toast
- [x] Form validation, loading states, empty states, and duplicate-payment prevention (`Idempotency-Key`)
- [x] Code splitting, minification, favicons, Apple touch icon, and web app manifest (`manifest.json`)
- [ ] Run final cross-browser check (Chrome, Safari, Firefox, mobile Android/iOS) on the live Voroa URL

### 3. Backend & API Readiness
- [x] All 21 API routes audited with Zod input validation, standardized JSON envelopes, and proper HTTP status codes (`400`/`401`/`403`/`413`/`429`/`503`)
- [x] Global + per-route rate limiting, concurrency load shedding (`503`), request payload caps (`413`), and 15s upstream timeouts
- [x] Graceful `SIGTERM`/`SIGINT` database pool shutdown in `Sri/src/server.ts`
- [x] Liveness (`GET /api/health?probe=live`), readiness (`GET /api/health`), and OpenAPI 3.1 docs (`GET /api/openapi`)

### 4. Security Readiness
- [x] Salted `scrypt` password hashing, HMAC-SHA256 sessions, Firebase Google Sign-In, dual Mobile + Email OTP
- [x] Server-side RBAC (`patient`/`doctor`/`admin`) and resource-ownership guards across notes, medications, SMS, push, payments, and doctor vault
- [x] CSP, HSTS, `nosniff`, `Referrer-Policy`, `Permissions-Policy`, `COOP`, `HttpOnly; Secure; SameSite=None; Partitioned` cookies, and same-origin CSRF checks
- [x] Zero secrets in frontend bundles; SQL parameterized via Drizzle ORM; SSRF push endpoint validation; strict `postMessage` origin check
- [ ] Enable HTTPS/TLS, WAF, and firewall rules on Voroa + Cloudflare before opening public traffic

### 5. Database Readiness
- [x] Drizzle ORM schema (`src/db/schema.ts`) with 8 B-tree indexes synced & verified in Cloud SQL PostgreSQL
- [x] Tuned `pg.Pool` (`SQL_POOL_MAX`, `idleTimeoutMillis`, `statement_timeout`, `query_timeout`) supporting both Cloud SQL and Voroa (`SQL_PORT`, `SQL_SSL=true`)
- [ ] Run `npx drizzle-kit push --config=src/db/drizzle.config.ts` against your Voroa PostgreSQL instance and enable automated daily backups + restore test

### 6. System Design & Scalability
- [x] Stateless auth tokens + PostgreSQL persistence + conditional state delta sync (`?since=`)
- [x] Exponential backoff retry (`withRetry`), Razorpay `CircuitBreaker`, and user-scoped `IdempotencyCache`
- [x] Immutable browser/CDN cache headers for `/assets/*` and `no-store` for `/api/*`
- [ ] Enable Cloudflare CDN proxy and verify Voroa RAM/CPU plan limits for evening peak hours (6:00–8:00 PM IST)

### 7. Performance Testing
- [x] Built-in P50 / P95 / P99 API latency metrics exposed at `GET /api/health` and `X-Response-Time` header
- [ ] Run Lighthouse (`npm --prefix Sri run lighthouse`) and load/stress test (`k6` or `autocannon`) against the live Voroa deployment

### 8. Environment & Configuration
- [x] `.env.example` documents every server and client variable cleanly
- [x] Production error messages sanitize raw DB and upstream details when `NODE_ENV=production`
- [ ] Set live `AUTH_SESSION_SECRET`, `APP_URL`, `VITE_APP_URL`, `SQL_*`, `FAST2SMS_API_KEY`, `RESEND_API_KEY`, `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `ADMIN_LOGIN_PASSWORD`, and `DOCTOR_LOGIN_PASSWORD` in Voroa

### 9. Domain, DNS & Hosting
- [x] Voroa Node.js + PostgreSQL deployment procedure documented in `VOROA_POSTGRES.md`
- [ ] Connect custom domain (or `srihomoeocare.onvoroa.com`), configure DNS A/CNAME records, verify SSL certificate & HTTPS redirect, and confirm IST/UTC server clock

### 10. File Storage & Media
- [x] APK download endpoint enforces safe fixed artifact resolution, `nosniff`, and attachment headers
- [ ] If enabling large server-side patient PDF/photo uploads later, connect private object storage (S3/R2) with signed URLs and backups

### 11. Email & Notifications
- [x] Fast2SMS OTP/SMS and Resend Email OTP gateways wired with graceful sandbox fallback when unconfigured
- [ ] Verify your sending domain in Resend (SPF, DKIM, DMARC) and test a live signup OTP, recovery OTP, and booking confirmation SMS

### 12. SEO & Website Metadata
- [x] Branded `<title>`, meta description, OpenGraph, Twitter Card, dynamic canonical/`og:url`, and Schema.org `MedicalClinic` JSON-LD in `Sri/src/routes/__root.tsx`
- [x] Dynamic `/sitemap.xml` route (`Sri/src/routes/sitemap[.]xml.ts`) and hardened `/robots.txt` (`Disallow: /api/`)
- [x] Custom 404 screen and favicon/PWA icons
- [ ] Submit `https://<your-domain>/sitemap.xml` to Google Search Console after launch

### 13. Legal & Privacy
- [x] Explicit patient consent timestamps (Terms, Privacy, Telehealth Disclaimer, Data Processing, Marketing opt-in) and privacy documentation (`PRIVACY.md`)
- [ ] Review published clinic Terms, Privacy Policy, Telehealth Disclaimer, and Refund/Cancellation wording with clinic leadership before live payments

### 14. Testing & Quality Assurance
- [x] Unit, integration, routing, resilience, and security regression tests passing (33/33 Vitest)
- [ ] Execute live end-to-end journey on staging/production (signup OTP -> login -> book evening slot -> ₹1 Razorpay live test -> digital prescription -> logout)

### 15. Deployment & CI/CD
- [x] Multi-stage non-root `Dockerfile`, `.dockerignore`, and GitHub Actions CI pipeline (`.github/workflows/ci.yml`)
- [x] Production `npm run build` and `npm run start` verified
- [ ] Push to GitHub `main`, tag `v2.2.0`, deploy on Voroa, and confirm rollback button works in Voroa dashboard

### 16. Monitoring & Observability
- [x] Structured OCSF security/audit logging, `X-Request-Id` tracing, `/api/health` readiness/liveness probes, and Sentry hooks (`SENTRY_DSN` / `VITE_SENTRY_DSN`)
- [ ] Point UptimeRobot / Better Stack at `https://<your-domain>/api/health` and enable error/downtime alerts

### 17. Backup & Disaster Recovery
- [x] Clean database shutdown hooks and Drizzle schema-as-code reproducibility
- [ ] Enable automated encrypted daily PostgreSQL backups on Voroa, define RPO (24h) / RTO (1h), and complete one test restore

### 18. Final Production Launch Verification (Run on Live URL)
- [ ] Live HTTPS URL loads homepage cleanly with zero browser console errors
- [ ] Patient registration, login, Google Sign-In, password reset, booking, and Razorpay checkout verified end-to-end
- [ ] `GET https://<your-domain>/api/health` returns `200 OK` with `"database": "up"`
- [ ] `GET https://<your-domain>/sitemap.xml` and `/robots.txt` return valid responses

### 19. Post-Launch Verification (First 24–72 Hours)
- [ ] Monitor `/api/health` latency, server CPU/RAM, PostgreSQL connection count, and error logs
- [ ] Confirm live Fast2SMS, Resend email, and Razorpay webhook/capture settlement records
- [ ] Review first patient feedback and security audit logs

---

## FINAL RELEASE STATUS
- [x] **Codebase Ready for Production Deployment** (0 TypeScript errors, 0 ESLint errors, 33/33 tests passing, security audit resolved)
- [ ] **Live Infrastructure & Hosting Sign-Off** (complete Sections 8, 9, 11, 17, and 18 on Voroa before public launch)
