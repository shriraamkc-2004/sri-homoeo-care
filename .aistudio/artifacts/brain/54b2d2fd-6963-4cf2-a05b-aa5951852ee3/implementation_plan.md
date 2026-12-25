# Sri Homoeo Care — Unified Mobile App Parity, Live Cross-Platform Sync & Website APK Delivery Plan

This plan upgrades the downloadable **Sri Homoeo Care** Android application (`v2.2.0`) so users can install it directly from the clinic website, start straight at **Sign In / Sign Up** (with all public marketing website screens excluded), use every **Patient, Doctor, and Admin** dashboard feature with full parity, and stay continuously synchronized with the website dashboards against one shared backend source of truth.

---

## User Review & Critical Decisions

> [!IMPORTANT]
> Your clarification confirmed that the APK must be hosted for download on the clinic website, begin directly at Sign In / Sign Up without website pages, and keep Patient, Doctor, and Admin dashboard data consistent across Android and Web.

- **Confirmed Decision 1 — App Entry Starts at Sign In / Sign Up (No Marketing Website in APK)**: Launching the Android app opens directly to the unified **Sign In / Sign Up / Password Recovery** portal gate (with Tamil/English toggle and Light/Dark theme switch), completely omitting the public marketing landing sections, FAQs, and download promotional sections.
- **Confirmed Decision 2 — Single Shared Backend Source of Truth & Bidirectional Live Sync**: Both the website and the Android APK read and write to the same canonical clinic state and authentication APIs, upgraded with automatic cold-launch session restore, conflict-safe record merging, and background near-real-time polling so actions taken in either platform immediately reflect in the other.
- **Recommended Choice — Upgraded Native Jetpack Compose APK (`v2.2.0`) Over Embedded WebView**: Keep and upgrade the existing fast, responsive native Jetpack Compose Android app (`v2.2.0`) rather than wrapping the website in a mobile browser container. This delivers true 44dp+ thumb-friendly navigation, native Android printing/sharing/phone dialing, offline resilient caching with queued writes, and shared visual design tokens matching the website's Warm Ivory & Smoked Charcoal system.
- **Recommended Choice — Dual-Environment Connection & Website Hosting**: Publish the signed `v2.2.0` APK directly inside the website's Android Installation Drawer with live SHA-256 checksum & size verification, pre-configured to connect cleanly to your clinic portal URL (with an optional custom portal switcher inside the app's connection settings).

---

## 1. Overview & Core Concept

- **What It Does**:
  1. **Direct Website Download**: Patients, Dr. Sriindhuja C, and Clinic Admins download and install the verified **Sri Homoeo Care v2.2.0 APK** straight from the website's Android Install Drawer.
  2. **App Launches Straight to Portal Entry**: Opening the installed Android app presents **Sign In / Sign Up / Recovery** immediately—no marketing website pages—and restores active sessions automatically on subsequent launches.
  3. **Full Feature Parity Across All 3 Dashboards**:
     - **Patient Portal**: Book 15-minute evening slots (`6:00–8:00 PM IST`), reschedule (`>= 2h`) or cancel with reason, join waitlists, view live digital queue position & check-in, access versioned digital prescriptions (`Mark as Viewed`, print/share PDF), log daily wellness/vitals/medication adherence, request medicine refills & track 6-stage courier deliveries, switch family/minor profiles (`< 18` guardian linked), manage medical documents & support tickets, submit 24h editable dual-star consultation feedback, and manage profile/password/language settings.
     - **Doctor Clinical Console**: Monitor daily 8-slot IST evening rosters with Focus/Full mode, log 2-attempt call outcomes & No-Show/Completion states, open patient dossiers with wellness/vitals & clinical history, maintain strictly private clinical notes separate from patient-visible summaries, issue/revise versioned prescriptions (`v1`, `v2` + PDF export), approve/decline medicine refills, manage evening slot availability & leave dates, and unlock the Confidentiality & Feedback Vault.
     - **Admin & Pharmacy Console**: Oversee executive KPIs & charts, manage live token dispatch & emergency overrides (`SHC-EMG`), reconcile post-consultation fees (`Paid / Pending / Partially Paid` + official clinic UPI ID), execute pharmacy packing checklists & courier manifests (`6 stages` + tracking IDs), review DOB correction / account recovery / support tickets, configure SMS automation rules, and monitor live server database health.
- **Target Audience**:
  - **Patients & Families** seeking fast mobile booking, prescription access, and courier tracking.
  - **Dr. Sriindhuja C** managing evening tele-consultations, prescriptions, and clinical charts on mobile or desktop interchangeably.
  - **Clinic Operations Admin** reconciling billing, courier dispatches, and governance logs across web and Android devices.
- **Key Value**: Zero data drift—a slot booked, prescription issued, fee marked paid, refill approved, or courier stage updated on Android appears automatically on the website dashboards (and vice versa) within seconds.

---

## 2. User Experience & Visual Design

### Key User Flows (Android App)
1. **Cold Launch & Authentication**: Opens directly to the Warm Ivory / Smoked Charcoal **Auth Gate**. Users sign in manually (Mobile/Email/Username + Password with optional Remember Me), sign up as a new patient (Name, DOB with automatic `< 18` minor/guardian capture, Gender, Mobile, Email, 5-rule password meter, dual OTP verification, and mandatory consents), or submit Password Recovery. Returning users with an active verified token skip straight into their role's dashboard.
2. **Patient Journey (5 Bottom Tabs + Drill-Down Sheets)**:
   - *Home*: Family/Minor switcher, active token & live queue position card, quick check-in/call triggers, wellness sliders, daily vitals log, medication adherence checklist.
   - *Book*: Interactive IST date picker, live 8-slot grid showing real-time occupancy across all patients, call channel selector (`WhatsApp Video`, `WhatsApp Voice`, `Phone Call`), intake symptoms/allergies, reschedule/cancel actions, waitlist join.
   - *Track*: Live queue progress indicator, 6-stage medicine delivery tracker, itemised courier fee breakdown, refill request button, support ticket & feedback cards.
   - *Rx*: Versioned prescriptions list with dietary rules, acknowledgment action (`Mark as Viewed`), medical document vault summaries, one-tap Android PDF print & share.
   - *Profile & Clinic*: Dr. Sriindhuja C contact/WhatsApp actions, saved addresses, password change, language (`EN / தமிழ்`), Light/Dark theme, font scale (`A- / A / A+`), and session sign-out.
3. **Doctor & Admin Journeys (5 Bottom Tabs Each + Focus Charts)**:
   - Seamless role-locked bottom bar navigation staying strictly within ergonomic thumb reach (`<= 15%` vertical screen budget for top + bottom chrome), opening full-screen Patient Chart & Prescription Composer or Admin Courier Packing / Billing reconciliation views on tap.

### Visual Identity & Ergonomic Standards
- **Color Palette & Theme Parity**: Identical Light/Dark tokens to the clinic website:
  - *Light Mode (Warm Ivory)*: Warm ivory canvas (`#FAF7F0`), crisp porcelain cards (`#FFFFFF`), deep charcoal foreground (`#1E1B18`), muted stone secondary text (`#6B655D`), antique gold primary CTA (`#B58A4A`), and restrained crimson accent (`#A62C38`).
  - *Dark Mode (Smoked Charcoal)*: Soft obsidian canvas (`#171513`), elevated charcoal cards (`#23201D`), warm parchment text (`#F3EFE6`), luminous gold CTA (`#D6B25E`), and clear color-plus-label semantic badges.
- **Typography & Tabular Discipline**: Clean sans display/body hierarchy supporting both English and `தமிழ்` glyphs, paired with monospace tabular figures (`tabular-nums`) for `SHC-xxx` tokens, IST slot times (`18:00–19:45`), INR currency (`₹`), dates, and SHA-256 verification hashes.
- **Touch & Spatial Ergonomics**: Minimum `44dp–48dp` interactive hitboxes across all slot buttons, nav tabs, checkboxes, and action triggers; single-elevation hairline cards (`1dp` borders, zero nested-card clutter); static metadata formatted with clean `·` separators rather than noisy pill badges; explicit loading spinners, empty states with recovery actions, and offline/sync banners so users always know connection state.
- **Website Installation Drawer**: Updated cleanly to reflect **Version 2.2.0**, live computed MB file size, SHA-256 fingerprint, one-tap download link, and a concise 3-step Android sideload guide.

---

## 3. Key Product Decisions & Trade-Offs

- **Decision 1 — Native Jetpack Compose APK Upgraded for 100% Dashboard Parity vs. Website Wrapper**
  - *Chosen Approach*: Expand the native Android Compose UI and local state engine to cover all Web dashboard capabilities while omitting all public marketing website screens.
  - *Why*: Native navigation responds immediately without webpage flash, handles Android Print/Share/Phone Intents smoothly, prevents users from accidentally navigating back onto public marketing pages, and still functions gracefully on spotty mobile networks.
  - *Alternatives Considered*: Packaging an Android WebView pointed at `/app`. Passed over because WebViews introduce slower load transitions, awkward print/share dialogs, and require constant network uptime to render basic UI.
- **Decision 2 — Conflict-Safe Server Merging & Background Sync Loop**
  - *Chosen Approach*: Upgrade the clinic state API to synchronize newly registered patient profiles into the central directory automatically, expose non-PII slot occupancy across patients, perform record-level ID merging rather than wholesale array replacement, and run automatic periodic refresh + focus/resume sync in both Web and Android clients (plus a queued offline mutation buffer on Android).
  - *Why*: Eliminates split-brain overwrites when a doctor updates a prescription on Desktop Web while a patient books or logs vitals on Android simultaneously.
  - *Alternatives Considered*: Manual "Pull to Sync" only. Passed over because users expect both platforms to reflect changes automatically without remembering to tap a sync button.
- **Decision 3 — Unified Clinic Schema Extensions for Wellness, Refills & Slot Control**
  - *Chosen Approach*: Promote Android's wellness logs, daily vitals, medication adherence, refill requests, and per-slot toggle overrides into the shared server clinic state schema alongside appointments, prescriptions, deliveries, documents, tickets, DOB/recovery requests, and audit logs.
  - *Why*: Guarantees true consistency across every feature on both surfaces—for instance, Doctor/Admin immediately see wellness trends and refill requests submitted from Android, and Doctor slot pauses apply identically in Web and Android booking calendars.

---

## 4. Technical Architecture & Data Strategy

### System Architecture & Bidirectional Sync Flow

```text
┌──────────────────────────────────┐       ┌──────────────────────────────────┐
│     Website Client (Browser)     │       │   Android App (APK v2.2.0)       │
│                                  │       │  • Starts at Auth Gate ONLY      │
│ • Public Site + Install Drawer   │       │    (Zero Marketing Website UI)   │
│   └─ Serves signed v2.2.0 APK    │       │  • Cold-Start Session Restore    │
│ • Patient / Doctor / Admin UI    │       │  • Patient / Doctor / Admin UI   │
│ • 10s Auto-Poll + On-Action Push │       │  • 10s Auto-Poll + Offline Queue │
└────────────────┬─────────────────┘       └────────────────┬─────────────────┘
                 │ HTTPS + Bearer / Cookie                  │ HTTPS + Bearer Token
                 │ + X-Requested-With                       │ + X-Requested-With
                 └────────────────────┬─────────────────────┘
                                      ▼
┌─────────────────────────────────────────────────────────────────────────────┐
│                    Shared Clinic API & Persistence Tier                     │
│                                                                             │
│  ┌──────────────────────────────┐     ┌──────────────────────────────────┐  │
│  │  /api/auth/session           │────▶│  Account Store & Session Signing │  │
│  │  • Login / Patient Register  │     │  • Salted Password Verification  │  │
│  │  • Password Change / Logout  │     │  • Syncs New Users into Snapshot │  │
│  └──────────────────────────────┘     └──────────────────────────────────┘  │
│                                                                             │
│  ┌──────────────────────────────┐     ┌──────────────────────────────────┐  │
│  │  /api/clinic/state           │────▶│  Conflict-Safe Snapshot Engine   │  │
│  │  • Role-Redacted State Pull  │     │  • PostgreSQL + Memory Snapshot  │  │
│  │  • ID-Level Merge Push       │     │  • Exposes Anonymized Slot Locks │  │
│  │  • Timestamp Delta Polling   │     │  • Strict Role Access Guards     │  │
│  └──────────────────────────────┘     └──────────────────────────────────┘  │
│                                                                             │
│  ┌──────────────────────────────┐     ┌──────────────────────────────────┐  │
│  │  /api/downloads/apk-info &   │────▶│  Signed APK Package Delivery     │  │
│  │  /api/downloads/*.apk        │     │  • Dynamic SHA-256 & Byte Range  │  │
│  └──────────────────────────────┘     └──────────────────────────────────┘  │
└─────────────────────────────────────────────────────────────────────────────┘
```

### Data Model & Extended Sync Schema
- **Shared Identities & Family Profiles**: Registered patients (`users`), `< 18` minor/family profiles (`minorProfiles`), addresses, notification preferences, and consents synchronize automatically on registration and profile updates into the shared snapshot so Doctor/Admin directories always see new Android and Web registrations immediately.
- **Bookings, Anonymized Occupancy & Schedule Overrides**:
  - Appointments (`SHC-001`–`SHC-008` and emergency `SHC-EMG`), call attempts, reschedules, cancellations, waitlist entries, and feedback sync cleanly using real `patientUserId`, `slotTime`, `callChannel`, and IST `YYYY-MM-DD` dates.
  - Public/Patient pulls receive an anonymized slot-occupancy summary (`date` + `slotTime` only, zero patient PII) so booking screens on both APK and Web never double-book an already-occupied evening slot.
  - Doctor/Admin unavailable dates and individual slot pause/resume overrides sync bidirectionally.
- **Clinical Care, Refills, Wellness & Operations**:
  - Strictly isolated private clinical notes (Doctor-only), patient-visible clinical summaries, versioned prescriptions (including patient `acknowledgedAt` timestamps), medical document metadata, medicine refill requests, 6-stage pharmacy packing & courier dispatches, support tickets, DOB/recovery requests, daily wellness/vitals/medication adherence logs, SMS automation settings, and append-only audit events.

### Interactive Component & State Mapping
- **Auth & Cold Session Restore**: On launch, Android validates any saved token against the session endpoint; if valid, it immediately pulls the role-appropriate clinic state and enters the user's dashboard. Signing in or registering registers the account in both the auth table and central snapshot immediately.
- **Optimistic Local Update + Conflict-Safe Server Sync**: Every action (booking slot, checking in, rescheduling/cancelling, acknowledging prescription, logging wellness/vitals/adherence, submitting feedback, doctor call outcome & Rx issuance, refill approval, admin payment marking & courier dispatch) updates local observable state immediately, persists locally as a durable offline queue if unreachable, pushes to the shared `/api/clinic/state` endpoint, and reconciles via a lightweight 10-second background poll + resume refresh on both Android and Web.
- **Website APK Hosting & Build Pipeline**: Compiling a signed, 16 KB page-aligned release build of `Sri-Homoeo-Care-v2.2.0.apk` places the binary into the website's static download directory and automatically updates `/api/downloads/apk-info`, download streaming routes, and the Website's Android Installation Drawer.

### Built-In Security & Data Isolation Safeguards
- **Verified Server Sessions & Role Isolation**: Protected dashboard and sync routes require a valid server-issued signed token or cookie; patients receive only their own records plus anonymized slot occupancy, while private clinical notes and doctor-only feedback remain restricted to authorized clinical roles.
- **Password & Secret Boundaries**: User and staff credentials are verified exclusively on the server using salted cryptographic hashing; raw passwords and private server keys are never exposed in client bundles, state snapshots, or APK source code.
- **Input Validation & Same-Origin Controls**: State mutations enforce role-based merge ownership checks on the server so patient requests cannot escalate privileges, forge clinical notes, or alter other patients' appointments.
