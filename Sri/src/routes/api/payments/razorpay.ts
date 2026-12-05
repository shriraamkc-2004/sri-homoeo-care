import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";

const JSON_HEADERS = {
  "content-type": "application/json; charset=utf-8",
  "cache-control": "no-store",
};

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
          { extractBearerSession, recordPaymentOrderServer },
        ] = await Promise.all([
          import("node:crypto"),
          import("@/lib/push-scheduler-engine"),
          import("@/lib/env-config"),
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

          // Live Razorpay Orders API when RAZORPAY_KEY_ID + RAZORPAY_KEY_SECRET are configured
          if (cfg.configured && cfg.keyId && cfg.keySecret) {
            try {
              const auth = `Basic ${Buffer.from(`${cfg.keyId}:${cfg.keySecret}`).toString("base64")}`;
              const rzpRes = await fetch("https://api.razorpay.com/v1/orders", {
                method: "POST",
                headers: {
                  Authorization: auth,
                  "Content-Type": "application/json",
                },
                body: JSON.stringify({
                  amount: amountInr * 100, // paise
                  currency: "INR",
                  receipt: referenceId.slice(0, 40),
                  notes: {
                    clinic: "Sri Homoeo Care",
                    category,
                    patientName,
                    token,
                  },
                }),
              });

              const orderData = (await rzpRes.json().catch(() => ({}))) as {
                id?: string;
                amount?: number;
                currency?: string;
                error?: { description?: string };
              };

              if (!rzpRes.ok || !orderData.id) {
                return new Response(
                  JSON.stringify({
                    ok: false,
                    mode: "provider_error",
                    error:
                      orderData.error?.description ??
                      `Razorpay order creation failed (HTTP ${rzpRes.status}).`,
                  }),
                  { status: 502, headers: JSON_HEADERS },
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

              return new Response(
                JSON.stringify({
                  ok: true,
                  mode: "live_provider",
                  keyId: cfg.keyId,
                  orderId: orderData.id,
                  amountPaise: orderData.amount ?? amountInr * 100,
                  amountInr,
                  currency: orderData.currency ?? "INR",
                }),
                { status: 200, headers: JSON_HEADERS },
              );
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

          return new Response(
            JSON.stringify({
              ok: true,
              mode: "provider_pending",
              keyId: null,
              orderId: pendingOrderId,
              amountPaise: amountInr * 100,
              amountInr,
              currency: "INR",
              message:
                "Razorpay keys (RAZORPAY_KEY_ID & RAZORPAY_KEY_SECRET) are not configured in server .env yet.",
            }),
            { status: 200, headers: JSON_HEADERS },
          );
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
          appointmentId,
          deliveryId,
          userId,
          amountInr,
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
