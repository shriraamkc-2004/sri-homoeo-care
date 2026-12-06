import { createHmac, timingSafeEqual } from "node:crypto";
import { describe, expect, it } from "vitest";

function verifyRazorpaySignature(
  orderId: string,
  paymentId: string,
  providedSignature: string,
  keySecret: string,
): boolean {
  const expected = createHmac("sha256", keySecret).update(`${orderId}|${paymentId}`).digest("hex");
  const expectedBuf = Buffer.from(expected, "utf8");
  const providedBuf = Buffer.from(providedSignature, "utf8");
  return expectedBuf.length === providedBuf.length && timingSafeEqual(expectedBuf, providedBuf);
}

describe("Razorpay Standard Web Checkout signature verification", () => {
  const testSecret = "test_secret_not_a_real_key";

  it("verifies a valid HMAC-SHA256(order_id|payment_id) signature", () => {
    const orderId = "order_TestOrder12345";
    const paymentId = "pay_TestPayment67890";
    const validSig = createHmac("sha256", testSecret)
      .update(`${orderId}|${paymentId}`)
      .digest("hex");

    expect(verifyRazorpaySignature(orderId, paymentId, validSig, testSecret)).toBe(true);
  });

  it("rejects tampered signatures or mismatched payment IDs", () => {
    const orderId = "order_TestOrder12345";
    const paymentId = "pay_TestPayment67890";
    const validSig = createHmac("sha256", testSecret)
      .update(`${orderId}|${paymentId}`)
      .digest("hex");

    expect(verifyRazorpaySignature(orderId, "pay_Tampered99999", validSig, testSecret)).toBe(false);
    expect(verifyRazorpaySignature(orderId, paymentId, "0".repeat(64), testSecret)).toBe(false);
  });
});
