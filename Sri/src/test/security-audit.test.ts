import { describe, expect, it } from "vitest";
import { isSafePushEndpoint, verifySameOriginRequest } from "@/lib/push-scheduler-engine";
import { hashPassword, validatePasswordStrength, verifyPassword } from "@/lib/security";

describe("Security regression safeguards", () => {
  it("enforces strong password policy and timing-safe scrypt verification", () => {
    expect(validatePasswordStrength("short1").ok).toBe(false);
    expect(validatePasswordStrength("password123").ok).toBe(false);
    expect(validatePasswordStrength("AllLettersOnly").ok).toBe(false);
    expect(validatePasswordStrength("ClinicCare#2026").ok).toBe(true);

    const hashed = hashPassword("ClinicCare#2026");
    expect(hashed.startsWith("scrypt:")).toBe(true);
    expect(verifyPassword("ClinicCare#2026", hashed)).toBe(true);
    expect(verifyPassword("WrongPassword1", hashed)).toBe(false);
  });

  it("blocks SSRF push endpoints targeting localhost, private IPs, metadata IPs, or plain HTTP", () => {
    expect(isSafePushEndpoint("http://fcm.googleapis.com/fcm/send/abc")).toBe(false);
    expect(isSafePushEndpoint("https://127.0.0.1/admin")).toBe(false);
    expect(isSafePushEndpoint("https://169.254.169.254/latest/meta-data/")).toBe(false);
    expect(isSafePushEndpoint("https://10.0.0.5/internal")).toBe(false);
    expect(isSafePushEndpoint("https://192.168.1.1/router")).toBe(false);
    expect(isSafePushEndpoint("https://localhost:3000/api/health")).toBe(false);
    expect(isSafePushEndpoint("https://fcm.googleapis.com/fcm/send/valid-token")).toBe(true);
  });

  it("blocks cross-origin state-changing requests via same-origin verification", () => {
    const crossOriginReq = new Request("https://srihomoeocare.in/api/auth/session", {
      method: "POST",
      headers: {
        host: "srihomoeocare.in",
        origin: "https://evil.example.com",
      },
    });
    expect(verifySameOriginRequest(crossOriginReq)).toBe(false);

    const sameOriginReq = new Request("https://srihomoeocare.in/api/auth/session", {
      method: "POST",
      headers: {
        host: "srihomoeocare.in",
        origin: "https://srihomoeocare.in",
      },
    });
    expect(verifySameOriginRequest(sameOriginReq)).toBe(true);
  });
});
