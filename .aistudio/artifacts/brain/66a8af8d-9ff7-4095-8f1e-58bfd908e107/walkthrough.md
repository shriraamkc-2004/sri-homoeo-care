# Security Summary

**Reviewed Files**: 26
**Issues Resolved**: 5 (plus 1 transitive dependency follow-up noted below)

### Issues Resolved
| Area | File | Line | What Was Happening | Impact | Status | How It Was Fixed |
|---|---|---|---|---|---|---|
| Script Escaping, Wildcard Messaging & OAuth State | `Sri/src/routes/api/fitness/google-fit/callback.ts` & `auth-url.ts` | 15, 37, 56 | The Google Fit OAuth callback embedded `error` text into an inline `<script>` block using plain `JSON.stringify` (allowing `</script>` breakout), posted messages with a `"*"` wildcard target origin, and did not verify an OAuth `state` parameter. | High | Fixed | Escaped `<`, `>`, `&`, and line separators in inline JSON, switched `postMessage` to `window.location.origin`, and added a random `HttpOnly; Secure; SameSite=None; Partitioned` OAuth `state` cookie checked with constant-time comparison. |
| Permissive `postMessage` Origin Check | `Sri/src/components/clinic/fitness-sync-card.tsx` | 119 | The OAuth popup message listener accepted any `.run.app` subdomain or any origin containing `"localhost"`. | Medium | Fixed | Replaced substring matching with strict `event.origin !== window.location.origin` equality. |
| Missing Sign-In & Role Check on Doctor Vault | `Sri/src/routes/api/auth/session.ts` | 274 | `POST /api/auth/session` with `action: "verify_doctor_vault"` checked the doctor password without requiring an authenticated doctor session, and login lacked per-IP rate limiting and structured audit logs. | High | Fixed | Required a valid signed-in `doctor` session (401/403 otherwise), scoped vault rate limiting per user, added per-IP login and Google sign-in limits, and emitted structured audit events. |
| Arbitrary Recipient SMS Dispatch | `Sri/src/routes/api/notifications/sms-dispatch.ts` & `sms-booking-confirmation.ts` | 124, 97 | Signed-in patients could submit any arbitrary phone number or staff-only queue/reminder event type to send SMS messages to third parties. | High | Fixed | Restricted queue and reminder SMS events to `doctor` and `admin` roles, and verified server-side that patient booking confirmations match both the signed-in patient's mobile number and their own appointment. |
| Unauthenticated Push Token Branch | `Sri/src/routes/api/push/subscribe.ts` | 91 | Requests containing an `fcmToken` field returned `200 OK` before checking same-origin headers, session authentication, or payload schema. | Medium | Fixed | Moved same-origin and authentication checks ahead of body parsing and added strict Zod validation for `fcmToken` registrations. |
| Transitive Dependency Advisories | `bun.lock` / `Sri/package.json` | — | `bun audit` flagged advisories in transitive build/dev and Firebase SDK sub-dependencies (`vite`, `esbuild`, `cross-spawn`, `minimatch`, `@grpc/grpc-js`) and `zod` (`<4.6.6`, where upgrading `zod` v3 to v4 is a breaking major change for form resolvers). | Medium | Needs Follow-Up | Keep production builds isolated from dev servers (`vite`/`esbuild` advisories are dev-only) and upgrade `zod` and framework packages together during the next scheduled major release window. |

### Safeguards Verified
| Area | File | How It's Protected |
|---|---|---|
| API Keys & Secrets | `Sri/src/lib/env-config.ts`, `src/db/index.ts` | Database, Razorpay, Fast2SMS, Resend, and session signing secrets load strictly from server `process.env` and never appear in browser bundles. |
| Database Queries | `src/db/schema.ts`, `Sri/src/lib/server-clinic-db.ts` | All queries use Drizzle ORM parameterized builders with indexed lookup columns. |
| Access Control & Privacy | `Sri/src/lib/server-clinic-db.ts`, `Sri/src/routes/api/clinical-notes.ts`, `Sri/src/routes/api/medications/schedule.ts` | Server-side session verification and per-role state redaction block patients from viewing other patients' records, doctor notes, or staff diagnostics. |
| Payment Integrity | `Sri/src/routes/api/payments/razorpay.ts` | Enforces authentication, rate limits, circuit breaker, user-scoped `Idempotency-Key` deduplication, order ownership checks, and timing-safe HMAC-SHA256 signature verification. |
| Edge & Browser Protections | `Sri/src/server.ts`, `Sri/src/lib/production-guard.ts` | Applies global API rate limiting, payload size limits (`413`), concurrency load shedding (`503`), `Content-Security-Policy`, HSTS, `nosniff`, and strict `no-store` caching on `/api/*`. |

---

## PoC Verification

### 1. Google Fit Callback Script Breakout & OAuth State Bypass

#### Summary
| Field | Value |
|---|---|
| Issue Type | Reflected Script Injection & Missing OAuth State Validation |
| Impact | High |
| Affected File | `Sri/src/routes/api/fitness/google-fit/callback.ts:39-145` |
| Test Scenario | `GET /api/fitness/google-fit/callback?error=%3C%2Fscript%3E%3Cscript%3Ealert(1)%3C%2Fscript%3E` and `GET /api/fitness/google-fit/callback?code=abc&state=forged` |

#### How It Was Fixed
Sanitized `error` query values to safe characters, escaped `<`, `>`, `&`, and Unicode line separators in inline script JSON, replaced wildcard `postMessage("*")` with `window.location.origin`, and bound a random OAuth `state` cookie verified via `timingSafeEqual`.

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
|---|---|---|
| 1 | Crafted request arrives at `GET /api/fitness/google-fit/callback` | Handler extracts `error`, `code`, `state`, and `shc_gfit_oauth_state` cookie |
| 2 | `error` is stripped via `replace(/[^A-Za-z0-9_.-]/g, "")` and serialized through `safeJsonForInlineScript` + `escapeHtml` at `callback.ts:39-64` | Script breakout tags are stripped and `<`/`>` cannot terminate `<script>` |
| 3 | Forged `code` + `state` reaches `timingSafeStateMatch(expectedState, receivedState)` at `callback.ts:127` | Constant-time check fails, clears state cookie, returns `400` |
| 4 | Final result | **Handled Safely** |

#### Conclusion
**Fix Verified** - Neither reflected script payloads nor forged OAuth callbacks can execute scripts or link an attacker's Google Fit account.

---

### 2. Cross-Origin `postMessage` Origin Spoofing

#### Summary
| Field | Value |
|---|---|
| Issue Type | Permissive `postMessage` Origin Validation |
| Impact | Medium |
| Affected File | `Sri/src/components/clinic/fitness-sync-card.tsx:118` |
| Test Scenario | Window message dispatched from `https://attacker-app.run.app` or `http://localhost.evil.com` with `{ type: "GOOGLE_FIT_OAUTH_SUCCESS" }` |

#### How It Was Fixed
Replaced `.endsWith(".run.app")` and `.includes("localhost")` checks with strict `event.origin !== window.location.origin` equality.

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
|---|---|---|
| 1 | Foreign origin posts a `MessageEvent` to the clinic window | `handleMessage` receives event |
| 2 | `if (event.origin !== window.location.origin) return;` at `fitness-sync-card.tsx:118` | Origin does not match current host exactly |
| 3 | Final result | **Handled Safely** (message ignored immediately) |

#### Conclusion
**Fix Verified** - Only messages originating from the exact same scheme, host, and port are processed.

---

### 3. Unauthenticated Doctor Vault Password Verification

#### Summary
| Field | Value |
|---|---|
| Issue Type | Missing Authentication & Role Check |
| Impact | High |
| Affected File | `Sri/src/routes/api/auth/session.ts:313-342` |
| Test Scenario | Unauthenticated or patient-authenticated `POST /api/auth/session` with `{ "action": "verify_doctor_vault", "password": "guess" }` |

#### How It Was Fixed
Enforced `extractBearerSession(request)` and `activeSession.role === "doctor"` before rate limiting or checking the doctor password, with audit logging on denied attempts.

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
|---|---|---|
| 1 | Request arrives at `POST /api/auth/session` with `action: "verify_doctor_vault"` | Enters vault handler at `session.ts:313` |
| 2 | `extractBearerSession(request)` runs at `session.ts:314` and role check runs at `session.ts:327` | Unauthenticated callers receive `401`; non-doctor roles receive `403` before password verification executes |
| 3 | Final result | **Handled Safely** |

#### Conclusion
**Fix Verified** - Only a signed-in doctor session can invoke vault password verification, and failed attempts are isolated per user.

---

### 4. Unauthorized Arbitrary-Recipient SMS Dispatch

#### Summary
| Field | Value |
|---|---|
| Issue Type | Missing Resource Ownership & Role Enforcement |
| Impact | High |
| Affected File | `Sri/src/routes/api/notifications/sms-dispatch.ts:127-169` & `Sri/src/routes/api/notifications/sms-booking-confirmation.ts:100-128` |
| Test Scenario | Patient-authenticated `POST /api/notifications/sms-dispatch` targeting another person's mobile number `+919999999999` or sending `eventType: "queue_position_update"` |

#### How It Was Fixed
Restricted `appointment_reminder` and `queue_position_update` alerts to `doctor`/`admin` sessions, and checked server-side clinic state to verify that patient booking confirmations target the patient's own mobile number and owned appointment ID.

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
|---|---|---|
| 1 | Patient sends `POST /api/notifications/sms-dispatch` with a third-party phone number | Authenticated as `role: "patient"` |
| 2 | Role and ownership check runs at `sms-dispatch.ts:128-169` | Non-confirmation event or mismatched mobile/appointment triggers denied audit log and `403 Forbidden` |
| 3 | Final result | **Handled Safely** (no SMS dispatched) |

#### Conclusion
**Fix Verified** - Patients can no longer abuse clinic SMS endpoints to message arbitrary phone numbers or spoof staff alerts.

---

### 5. Unauthenticated `fcmToken` Registration Bypass

#### Summary
| Field | Value |
|---|---|
| Issue Type | Authentication Bypass on Early Return Branch |
| Impact | Medium |
| Affected File | `Sri/src/routes/api/push/subscribe.ts:81-116` |
| Test Scenario | Unauthenticated cross-origin `POST /api/push/subscribe` with `{ "fcmToken": "x" }` |

#### How It Was Fixed
Moved `verifySameOriginRequest(request)` and `extractBearerSession(request)` ahead of JSON parsing and added strict Zod validation (`min(20).max(512)`) for `fcmToken` payloads.

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
|---|---|---|
| 1 | Unauthenticated request arrives at `POST /api/push/subscribe` | Hits origin guard at `subscribe.ts:81` and session guard at `subscribe.ts:88` |
| 2 | Guard rejects before body parsing | Returns `403` (cross-origin) or `401` (unauthenticated) |
| 3 | Final result | **Handled Safely** |

#### Conclusion
**Fix Verified** - All push and FCM registration paths enforce same-origin, authentication, and strict schema validation.
