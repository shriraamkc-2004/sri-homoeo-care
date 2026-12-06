import { getServerSessionToken } from "@/services/clinic-sync-service";

export interface RazorpayConfigStatus {
  ok: boolean;
  configured: boolean;
  keyMode: "live" | "test" | "unconfigured";
  keyId: string | null;
  currency: string;
}

export interface CreateRazorpayOrderInput {
  amountInr: number;
  category: "Consultation" | "Medicine Delivery";
  referenceId: string;
  appointmentId?: string | undefined;
  deliveryId?: string | undefined;
  patientName: string;
  patientEmail?: string | undefined;
  patientContact?: string | undefined;
  token: string;
  description: string;
}

export type RazorpayCheckoutOutcome =
  | {
      status: "verified_paid";
      orderId: string;
      paymentId: string;
    }
  | {
      status: "provider_pending";
      orderId: string;
      message: string;
    }
  | {
      status: "dismissed";
      message: string;
    }
  | {
      status: "error";
      message: string;
    };

interface RazorpayHandlerResponse {
  razorpay_order_id: string;
  razorpay_payment_id: string;
  razorpay_signature: string;
}

interface RazorpayCheckoutOptions {
  key: string;
  amount: number;
  currency: string;
  name: string;
  description: string;
  order_id: string;
  prefill?: {
    name?: string | undefined;
    email?: string | undefined;
    contact?: string | undefined;
  };
  theme?: { color?: string };
  handler: (response: RazorpayHandlerResponse) => void;
  modal?: {
    ondismiss?: () => void;
  };
}

interface RazorpayFailedEvent {
  error?: {
    code?: string;
    description?: string;
    reason?: string;
  };
}

interface RazorpayInstance {
  open: () => void;
  on?: (event: "payment.failed", callback: (response: RazorpayFailedEvent) => void) => void;
}

interface WindowWithRazorpay extends Window {
  Razorpay?: new (options: RazorpayCheckoutOptions) => RazorpayInstance;
}

function buildAuthHeaders(extra?: Record<string, string>): HeadersInit {
  const headers: Record<string, string> = {
    "content-type": "application/json",
    "x-requested-with": "sri-homoeo-care",
    ...extra,
  };
  const token = getServerSessionToken();
  if (token) {
    headers["authorization"] = `Bearer ${token}`;
  }
  return headers;
}

export async function fetchRazorpayStatus(): Promise<RazorpayConfigStatus> {
  if (typeof window === "undefined") {
    return {
      ok: false,
      configured: false,
      keyMode: "unconfigured",
      keyId: null,
      currency: "INR",
    };
  }
  try {
    const res = await fetch("/api/payments/razorpay", {
      method: "GET",
      cache: "no-store",
    });
    if (!res.ok) {
      return {
        ok: false,
        configured: false,
        keyMode: "unconfigured",
        keyId: null,
        currency: "INR",
      };
    }
    const data = (await res.json()) as Partial<RazorpayConfigStatus>;
    return {
      ok: Boolean(data.ok),
      configured: Boolean(data.configured),
      keyMode: data.keyMode === "live" || data.keyMode === "test" ? data.keyMode : "unconfigured",
      keyId: typeof data.keyId === "string" ? data.keyId : null,
      currency: data.currency ?? "INR",
    };
  } catch {
    return {
      ok: false,
      configured: false,
      keyMode: "unconfigured",
      keyId: null,
      currency: "INR",
    };
  }
}

let razorpayScriptPromise: Promise<boolean> | null = null;

function loadRazorpayCheckoutScript(): Promise<boolean> {
  if (typeof window === "undefined") return Promise.resolve(false);
  const w = window as WindowWithRazorpay;
  if (w.Razorpay) return Promise.resolve(true);
  if (razorpayScriptPromise) return razorpayScriptPromise;

  razorpayScriptPromise = new Promise<boolean>((resolve) => {
    const script = document.createElement("script");
    script.src = "https://checkout.razorpay.com/v1/checkout.js";
    script.async = true;
    script.onload = () => resolve(Boolean((window as WindowWithRazorpay).Razorpay));
    script.onerror = () => {
      razorpayScriptPromise = null;
      resolve(false);
    };
    document.head.appendChild(script);
  });

  return razorpayScriptPromise;
}

export async function initiateRazorpayInvoicePayment(
  input: CreateRazorpayOrderInput,
): Promise<RazorpayCheckoutOutcome> {
  try {
    const safeAmountInr = Math.max(1, Math.round(input.amountInr));
    const idempotencyKey = `rzp-${input.referenceId}-${safeAmountInr}-${Math.floor(Date.now() / 15_000)}`;
    const createRes = await fetch("/api/payments/razorpay", {
      method: "POST",
      cache: "no-store",
      credentials: "same-origin",
      headers: buildAuthHeaders({ "idempotency-key": idempotencyKey }),
      body: JSON.stringify({
        action: "create_order",
        amountInr: safeAmountInr,
        category: input.category,
        referenceId: input.referenceId,
        appointmentId: input.appointmentId,
        deliveryId: input.deliveryId,
        patientName: input.patientName,
        token: input.token,
      }),
    });

    const orderPayload = (await createRes.json().catch(() => ({}))) as {
      ok?: boolean;
      mode?: "live_provider" | "provider_pending" | "provider_error";
      keyId?: string | null;
      orderId?: string;
      amountPaise?: number;
      currency?: string;
      message?: string;
      error?: string;
    };

    if (!createRes.ok || !orderPayload.ok) {
      return {
        status: "error",
        message: orderPayload.error ?? "Unable to create payment order.",
      };
    }

    if (orderPayload.mode === "provider_pending" || !orderPayload.keyId || !orderPayload.orderId) {
      return {
        status: "provider_pending",
        orderId: orderPayload.orderId ?? `order_pending_${input.token}`,
        message:
          orderPayload.message ??
          "Online Razorpay checkout activates once server payment keys are configured in .env. Please use Pay via Clinic Desk in the meantime.",
      };
    }

    const loaded = await loadRazorpayCheckoutScript();
    const RazorpayCtor = (window as WindowWithRazorpay).Razorpay;
    if (!loaded || !RazorpayCtor) {
      return {
        status: "error",
        message:
          "Could not load Razorpay Checkout script. Please check your connection or pay via Clinic Desk.",
      };
    }

    return await new Promise<RazorpayCheckoutOutcome>((resolve) => {
      let settled = false;
      const finish = (outcome: RazorpayCheckoutOutcome) => {
        if (settled) return;
        settled = true;
        resolve(outcome);
      };

      const rzp = new RazorpayCtor({
        key: orderPayload.keyId!,
        amount: orderPayload.amountPaise ?? Math.round(input.amountInr) * 100,
        currency: orderPayload.currency ?? "INR",
        name: "Sri Homoeo Care",
        description: input.description,
        order_id: orderPayload.orderId!,
        prefill: {
          name: input.patientName,
          email: input.patientEmail,
          contact: input.patientContact,
        },
        theme: { color: "#15803d" },
        handler: (rzpResp) => {
          void fetch("/api/payments/razorpay", {
            method: "POST",
            cache: "no-store",
            credentials: "same-origin",
            headers: buildAuthHeaders(),
            body: JSON.stringify({
              action: "verify_payment",
              orderId: rzpResp.razorpay_order_id,
              paymentId: rzpResp.razorpay_payment_id,
              signature: rzpResp.razorpay_signature,
              amountInr: Math.max(1, Math.round(input.amountInr)),
              appointmentId: input.appointmentId,
              deliveryId: input.deliveryId,
            }),
          })
            .then(async (verifyRes) => {
              const verifyPayload = (await verifyRes.json().catch(() => ({}))) as {
                ok?: boolean;
                verified?: boolean;
                error?: string;
              };
              if (verifyRes.ok && verifyPayload.ok && verifyPayload.verified) {
                finish({
                  status: "verified_paid",
                  orderId: rzpResp.razorpay_order_id,
                  paymentId: rzpResp.razorpay_payment_id,
                });
              } else {
                finish({
                  status: "error",
                  message:
                    verifyPayload.error ??
                    "Payment capture could not be cryptographically verified.",
                });
              }
            })
            .catch(() => {
              finish({
                status: "error",
                message: "Network error while verifying payment signature with the clinic server.",
              });
            });
        },
        modal: {
          ondismiss: () => {
            finish({
              status: "dismissed",
              message: "Razorpay checkout was closed before payment completion.",
            });
          },
        },
      });

      rzp.on?.("payment.failed", (failedEvent) => {
        finish({
          status: "error",
          message:
            failedEvent.error?.description ??
            failedEvent.error?.reason ??
            "Razorpay reported that the payment attempt failed. Please try again.",
        });
      });

      rzp.open();
    });
  } catch {
    return {
      status: "error",
      message: "Unable to reach clinic payment gateway endpoint.",
    };
  }
}
