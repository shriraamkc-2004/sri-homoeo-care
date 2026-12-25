import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";
import { CircuitBreaker, IdempotencyCache } from "@/lib/resilience";

const JSON_HEADERS = {
  "content-type": "application/json; charset=utf-8",
  "cache-control": "no-store",
};

const razorpayBreaker = new CircuitBreaker("razorpay-orders", {
  failureThreshold: 5,
  resetTimeoutMs: 30_000,
});
const orderIdempotencyCache = new IdempotencyCache<Record<string, unknown>>({
  maxEntries: 500,
  defaultTtlMs: 10 * 60_000,
});

const PaymentActionSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("create_order"),
    amountInr: z.number().int().min(1).max(100000),
    category: z.enum(["Consultation", "Medicine Delivery"]),
    referenceId: z.string().min(2).max(80),
    appointmentId: z.string().max(80).optional(),
    deliveryId: z.string().max(80).optional(),
    patientName: z.string().min(1).max(120),
    token: z.string().min(2).max(24),
  }),
  z.object({
    action: z.literal("verify_payment"),
    orderId: z.string().min(4).max(120),
    paymentId: z.string().min(4).max(120),
    signature: z.string().min(16).max(256),
    amountInr: z.number().int().min(1).max(100000),
    appointmentId: z.string().max(80).optional(),
    deliveryId: z.string().max(80).optional(),
  }),
]);

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export const Route = (createFileRoute as any)("/api/payments/razorpay")({
  server: {
    handlers: {
      GET: async () => {
        const { getServerIntegrationConfig } = await import("@/lib/env-config");
        const cfg = getServerIntegrationConfig().payments;
        return new Response(
          JSON.stringify({
            ok: true,
            configured: cfg.configured,
            keyMode: cfg.keyMode,
            // Only the publishable Key ID is returned for Razorpay Checkout; Key Secret NEVER leaves server
            keyId: cfg.configured ? cfg.keyId : null,
            currency: "INR",
            provider: "razorpay",
          }),
          { status: 200, headers: JSON_HEADERS },
        );
      },

      POST: async ({ request }: { request: Request }) => {
        const [
          { createHmac, timingSafeEqual },
          { verifySameOriginRequest },
          { getServerIntegrationConfig },
          { checkRateLimit },
          { extractBearerSession, getPaymentOrderServer, recordPaymentOrderServer },
        ] = await Promise.all([
          import("node:crypto"),
          import("@/lib/push-scheduler-engine"),
          import("@/lib/env-config"),
          import("@/lib/rate-limit"),
          import("@/lib/server-clinic-db"),
        ]);

        if (!verifySameOriginRequest(request)) {
          return new Response(
            JSON.stringify({ ok: false, error: "Cross-origin payment request rejected." }),
            { status: 403, headers: JSON_HEADERS },
          );
        }

        let rawBody: unknown;
        try {
          rawBody = await request.json();
        } catch {
          return new Response(JSON.stringify({ ok: false, error: "Invalid JSON payload." }), {
            status: 400,
            headers: JSON_HEADERS,
          });
        }

        const parsed = PaymentActionSchema.safeParse(rawBody);
        if (!parsed.success) {
          return new Response(
            JSON.stringify({
              ok: false,
              error: "Invalid payment request payload.",
              issues: parsed.error.issues.map((i) => i.message),
            }),
            { status: 400, headers: JSON_HEADERS },
          );
        }

        const session = extractBearerSession(request);
        if (!session) {
          return new Response(
            JSON.stringify({ ok: false, error: "Authentication required for payment operations." }),
            { status: 401, headers: JSON_HEADERS },
          );
        }
        const userId = session.userId;

        const limitCheck = checkRateLimit(`razorpay:${userId}:${parsed.data.action}`, 20, 60_000);
        if (!limitCheck.allowed) {
          return new Response(
            JSON.stringify({
              ok: false,
              error: `Too many payment requests. Please retry in ${limitCheck.retryAfterSec}s.`,
            }),
            { status: 429, headers: JSON_HEADERS },
          );
        }

        const cfg = getServerIntegrationConfig().payments;

        if (parsed.data.action === "create_order") {
          const {
            amountInr,
            referenceId,
            appointmentId,
            deliveryId,
            category,
            patientName,
            token,
          } = parsed.data;

          // Enforce fixed consultation fee server-side to prevent client-side amount tampering
          if (category === "Consultation" && amountInr !== 250) {
            return new Response(
              JSON.stringify({
                ok: false,
                error: "Consultation fee must be exactly ₹250.",
              }),
              { status: 400, headers: JSON_HEADERS },
            );
          }

          // Honor Idempotency-Key header so retried/double-clicked requests return the same order
          const rawIdemKey = request.headers.get("idempotency-key")?.trim();
          const scopedIdemKey =
            rawIdemKey && rawIdemKey.length >= 6 && rawIdemKey.length <= 128
              ? `${userId}:${rawIdemKey}`
              : null;
          if (scopedIdemKey) {
            const cachedOrder = orderIdempotencyCache.get(scopedIdemKey);
            if (cachedOrder) {
              return new Response(JSON.stringify({ ...cachedOrder, idempotentReplay: true }), {
                status: 200,
                headers: { ...JSON_HEADERS, "X-Idempotent-Replay": "true" },
              });
            }
          }

          // Live Razorpay Orders API when RAZORPAY_KEY_ID + RAZORPAY_KEY_SECRET are configured
          if (cfg.configured && cfg.keyId && cfg.keySecret) {
            try {
              const auth = `Basic ${Buffer.from(`${cfg.keyId}:${cfg.keySecret}`).toString("base64")}`;
              const rzpRes = await razorpayBreaker.execute(() =>
                fetch("https://api.razorpay.com/v1/orders", {
                  method: "POST",
                  headers: {
                    Authorization: auth,
                    "Content-Type": "application/json",
                  },
                  body: JSON.stringify({
                    amount: amountInr * 100, // paise (minimum 100 paise enforced by schema min(1))
                    currency: "INR",
                    receipt: referenceId.slice(0, 40),
                    notes: {
                      clinic: "Sri Homoeo Care",
                      category,
                      patientName,
                      token,
                    },
                  }),
                  signal: AbortSignal.timeout(15_000),
                }),
              );

              const orderData = (await rzpRes.json().catch(() => ({}))) as {
                id?: string;
                amount?: number;
                currency?: string;
                error?: { description?: string };
              };

              if (!rzpRes.ok || !orderData.id) {
                const isAuthError = rzpRes.status === 401;
                return new Response(
                  JSON.stringify({
                    ok: false,
                    mode: "provider_error",
                    error: isAuthError
                      ? "Razorpay authentication failed. Verify RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET on the server."
                      : (orderData.error?.description ??
                        `Razorpay order creation failed (HTTP ${rzpRes.status}).`),
                  }),
                  { status: isAuthError ? 401 : 502, headers: JSON_HEADERS },
                );
              }

              await recordPaymentOrderServer({
                orderId: orderData.id,
                appointmentId,
                deliveryId,
                userId,
                amountInr,
                status: "created",
                mode: "live_provider",
              });

              const amountPaise = orderData.amount ?? amountInr * 100;
              const responseBody = {
                ok: true,
                mode: "live_provider",
                keyMode: cfg.keyMode,
                keyId: cfg.keyId,
                orderId: orderData.id,
                order_id: orderData.id,
                amount: amountPaise,
                amountPaise,
                amountInr,
                currency: orderData.currency ?? "INR",
              };
              if (scopedIdemKey) {
                orderIdempotencyCache.set(scopedIdemKey, responseBody);
              }

              return new Response(JSON.stringify(responseBody), {
                status: 200,
                headers: JSON_HEADERS,
              });
            } catch (err) {
              return new Response(
                JSON.stringify({
                  ok: false,
                  mode: "provider_error",
                  error: err instanceof Error ? err.message : "Network error contacting Razorpay.",
                }),
                { status: 502, headers: JSON_HEADERS },
              );
            }
          }

          // Keys not configured yet in server .env — return clean pending status (never fake capture)
          const pendingOrderId = `order_pending_${token}_${Date.now().toString().slice(-6)}`;
          await recordPaymentOrderServer({
            orderId: pendingOrderId,
            appointmentId,
            deliveryId,
            userId,
            amountInr,
            status: "provider_pending",
            mode: "provider_pending",
          });

          const pendingBody = {
            ok: true,
            mode: "provider_pending",
            keyMode: "unconfigured",
            keyId: null,
            orderId: pendingOrderId,
            amountPaise: amountInr * 100,
            amountInr,
            currency: "INR",
            message:
              "Razorpay keys (RAZORPAY_KEY_ID & RAZORPAY_KEY_SECRET) are not configured in server .env yet.",
          };
          if (scopedIdemKey) {
            orderIdempotencyCache.set(scopedIdemKey, pendingBody);
          }

          return new Response(JSON.stringify(pendingBody), {
            status: 200,
            headers: JSON_HEADERS,
          });
        }

        // Action: verify_payment — HMAC-SHA256 verification using RAZORPAY_KEY_SECRET
        const { orderId, paymentId, signature, amountInr, appointmentId, deliveryId } = parsed.data;
        if (!cfg.configured || !cfg.keySecret) {
          return new Response(
            JSON.stringify({
              ok: false,
              verified: false,
              error: "Razorpay secret key is not configured on the server.",
            }),
            { status: 503, headers: JSON_HEADERS },
          );
        }

        const recordedOrder = await getPaymentOrderServer(orderId);
        if (recordedOrder) {
          const isStaff = session.role === "admin" || session.role === "doctor";
          if (!isStaff && recordedOrder.userId !== userId) {
            return new Response(
              JSON.stringify({
                ok: false,
                verified: false,
                error: "Payment order does not belong to the authenticated patient.",
              }),
              { status: 403, headers: JSON_HEADERS },
            );
          }
          if (recordedOrder.amountInr !== amountInr) {
            return new Response(
              JSON.stringify({
                ok: false,
                verified: false,
                error: "Payment amount mismatch against recorded Razorpay order.",
              }),
              { status: 400, headers: JSON_HEADERS },
            );
          }
        }

        const expectedSig = createHmac("sha256", cfg.keySecret)
          .update(`${orderId}|${paymentId}`)
          .digest("hex");

        const expectedBuf = Buffer.from(expectedSig, "utf8");
        const providedBuf = Buffer.from(signature, "utf8");
        const verified =
          expectedBuf.length === providedBuf.length && timingSafeEqual(expectedBuf, providedBuf);

        if (!verified) {
          return new Response(
            JSON.stringify({
              ok: false,
              verified: false,
              error: "Payment signature verification failed.",
            }),
            { status: 400, headers: JSON_HEADERS },
          );
        }

        await recordPaymentOrderServer({
          orderId,
          appointmentId: recordedOrder?.appointmentId ?? appointmentId,
          deliveryId: recordedOrder?.deliveryId ?? deliveryId,
          userId: recordedOrder?.userId ?? userId,
          amountInr: recordedOrder?.amountInr ?? amountInr,
          status: "verified_paid",
          paymentId,
          mode: "live_provider",
        });

        return new Response(
          JSON.stringify({
            ok: true,
            verified: true,
            orderId,
            paymentId,
            verifiedAt: new Date().toISOString(),
          }),
          { status: 200, headers: JSON_HEADERS },
        );
      },
    },
  },
});
