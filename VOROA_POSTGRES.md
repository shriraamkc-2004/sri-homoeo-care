# Deploy Sri Homoeo Care on Voroa (Node.js + PostgreSQL)

## 1. Create PostgreSQL on Voroa
1. Open the Voroa dashboard -> **Databases** -> **PostgreSQL** (Mumbai region).
2. Copy the individual connection fields: **Host**, **Port** (usually `5432`), **Database Name**, **Username**, and **Password**.

## 2. Configure Web Service Environment Variables on Voroa
Add these environment variables in your Voroa service settings:

```env
NODE_ENV=production
NITRO_PRESET=node-server
PORT=3000
APP_URL=https://<your-voroa-domain>

# PostgreSQL (Object Method — works on both Cloud SQL & Voroa Postgres)
SQL_HOST=<voroa-postgres-host>
SQL_PORT=5432
SQL_DB_NAME=<voroa-database-name>
SQL_USER=<voroa-db-username>
SQL_PASSWORD=<voroa-db-password>
SQL_ADMIN_USER=<voroa-db-username>
SQL_ADMIN_PASSWORD=<voroa-db-password>
SQL_SSL=true

# Session & Staff Security
AUTH_SESSION_SECRET=<generate-32+-char-random-secret>
ADMIN_LOGIN_USERNAME=7845250204
ADMIN_LOGIN_PASSWORD=<strong-admin-password>
DOCTOR_LOGIN_PASSWORD=<strong-doctor-password>

# SMS OTP (Fast2SMS), Email OTP (Resend), Payments (Razorpay)
FAST2SMS_API_KEY=<your-fast2sms-api-key>
RESEND_API_KEY=<your-resend-api-key>
EMAIL_FROM=Sri Homoeo Care <onboarding@resend.dev>
RAZORPAY_KEY_ID=<your-razorpay-key-id>
RAZORPAY_KEY_SECRET=<your-razorpay-key-secret>
```

## 3. Push Database Schema (First Deploy Only)
Run Drizzle push once from the project root so all tables (`users`, `clinic_auth_accounts`, `clinic_state_snapshots`, `clinic_payment_orders`) are created:

```bash
npx drizzle-kit push --config=src/db/drizzle.config.ts
```

## 4. Build & Start Commands on Voroa
- **Install command:** `npm install`
- **Build command:** `npm run build`
- **Start command:** `npm run start` *(or PM2 via `npm --prefix Sri run pm2:start`)*

## 5. Verify Deployment
Open `https://<your-voroa-domain>/api/health` — it should return `"engine": "postgresql"` and `"database": "up"`.
