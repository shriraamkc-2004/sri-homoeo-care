import { createFileRoute } from "@tanstack/react-router";

const OPENAPI_SPEC = {
  openapi: "3.1.0",
  info: {
    title: "Sri Homoeo Care API",
    version: "2.2.0",
    description:
      "Production REST API for Sri Homoeo Care online homoeopathic consultations, live evening queue, digital prescriptions, OTP notifications, and Razorpay payments.",
  },
  servers: [{ url: "/api", description: "Current host" }],
  components: {
    securitySchemes: {
      bearerAuth: {
        type: "http",
        scheme: "bearer",
        bearerFormat: "HMAC-SHA256 Session Token",
      },
    },
  },
  paths: {
    "/health": {
      get: {
        summary: "Service readiness & liveness probe",
        parameters: [
          {
            name: "probe",
            in: "query",
            required: false,
            schema: { type: "string", enum: ["live", "ready"] },
          },
        ],
        responses: {
          "200": { description: "Healthy (or live)" },
          "503": { description: "Configured PostgreSQL database unavailable" },
        },
      },
    },
    "/auth/session": {
      get: {
        summary: "Inspect active authenticated session",
        security: [{ bearerAuth: [] }],
        responses: { "200": { description: "Session status" } },
      },
      post: {
        summary: "Authenticate, register, Google sign-in, password reset, or logout",
        responses: {
          "200": { description: "Action completed" },
          "400": { description: "Validation failed" },
          "401": { description: "Invalid credentials" },
          "429": { description: "Rate limited" },
        },
      },
    },
    "/auth/otp": {
      post: {
        summary: "Send or verify mobile/email OTP (Fast2SMS / Resend)",
        responses: {
          "200": { description: "OTP sent or verified" },
          "429": { description: "Rate limited" },
        },
      },
    },
    "/clinic/state": {
      get: {
        summary: "Fetch role-sanitized clinic state snapshot (supports ?since= conditional sync)",
        security: [{ bearerAuth: [] }],
        parameters: [
          {
            name: "since",
            in: "query",
            required: false,
            schema: { type: "string" },
          },
        ],
        responses: { "200": { description: "Clinic snapshot or unchanged delta" } },
      },
      put: {
        summary: "Persist role-authorized clinic state update to PostgreSQL",
        security: [{ bearerAuth: [] }],
        responses: {
          "200": { description: "State persisted" },
          "401": { description: "Authentication required" },
          "413": { description: "Payload too large" },
        },
      },
    },
    "/payments/razorpay": {
      get: {
        summary: "Get publishable Razorpay key configuration",
        responses: { "200": { description: "Gateway status and publishable keyId" } },
      },
      post: {
        summary: "Create Razorpay order (supports Idempotency-Key header) or verify payment HMAC",
        security: [{ bearerAuth: [] }],
        parameters: [
          {
            name: "Idempotency-Key",
            in: "header",
            required: false,
            schema: { type: "string", minLength: 6, maxLength: 128 },
          },
        ],
        responses: {
          "200": { description: "Order created or payment verified" },
          "401": { description: "Authentication required" },
          "403": { description: "Ownership or origin check failed" },
          "429": { description: "Rate limited" },
        },
      },
    },
  },
} as const;

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export const Route = (createFileRoute as any)("/api/openapi")({
  server: {
    handlers: {
      GET: async () => {
        return new Response(JSON.stringify(OPENAPI_SPEC, null, 2), {
          status: 200,
          headers: {
            "content-type": "application/json; charset=utf-8",
            "cache-control": "public, max-age=300",
          },
        });
      },
    },
  },
});
