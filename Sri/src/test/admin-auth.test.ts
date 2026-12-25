import { describe, expect, it } from "vitest";
import {
  authenticateOrRegisterFirebaseGoogleUser,
  authenticateServerAccount,
  changeServerAccountPassword,
  getServerAccountProfileById,
  issueSessionToken,
  sanitizeClinicStateForSession,
  verifySessionTokenString,
} from "@/lib/server-clinic-db";
import { clinicActions } from "@/lib/clinic-store";

describe("Admin & Server Authentication Hardening", () => {
  it("authenticates the Admin account with username 7845250204 and configured password", async () => {
    const seedUsers = clinicActions.getState().users;
    const res = await authenticateServerAccount("7845250204", "Vkcs0204@", seedUsers);
    expect(res.ok).toBe(true);
    expect(res.account?.role).toBe("admin");
    expect(res.account?.id).toBe("usr-admin-01");
    expect(res.account?.username).toBe("7845250204");

    const token = issueSessionToken({
      id: res.account!.id,
      role: res.account!.role,
      email: res.account!.email,
      fullName: res.account!.fullName,
    });
    const verified = verifySessionTokenString(token);
    expect(verified).not.toBeNull();
    expect(verified?.role).toBe("admin");
    expect(verified?.userId).toBe("usr-admin-01");
  });

  it("rejects legacy or wrong admin passwords", async () => {
    const seedUsers = clinicActions.getState().users;
    const legacy = await authenticateServerAccount("7845250204", "Admin@5397", seedUsers);
    expect(legacy.ok).toBe(false);

    const wrong = await authenticateServerAccount(
      "admin@srihomoeocare.in",
      "WrongPass1!",
      seedUsers,
    );
    expect(wrong.ok).toBe(false);
  });

  it("supports secure server-side password rotation via scrypt and rejects old password", async () => {
    const seedUsers = clinicActions.getState().users;
    const rotated = await changeServerAccountPassword(
      "usr-admin-01",
      "Vkcs0204@",
      "RotatedAdmin#2026",
      seedUsers,
    );
    expect(rotated.ok).toBe(true);

    const oldAttempt = await authenticateServerAccount("7845250204", "Vkcs0204@", seedUsers);
    expect(oldAttempt.ok).toBe(false);

    const newAttempt = await authenticateServerAccount(
      "7845250204",
      "RotatedAdmin#2026",
      seedUsers,
    );
    expect(newAttempt.ok).toBe(true);
    expect(newAttempt.account?.role).toBe("admin");

    // Restore original password so subsequent tests remain isolated
    const restored = await changeServerAccountPassword(
      "usr-admin-01",
      "RotatedAdmin#2026",
      "Vkcs0204@",
      seedUsers,
    );
    expect(restored.ok).toBe(true);
  });

  it("redacts private doctor notes and patient feedback from admin clinic state snapshots", () => {
    const state = clinicActions.getState();
    const adminSession = {
      sid: "test-sid",
      userId: "usr-admin-01",
      role: "admin" as const,
      email: "admin@srihomoeocare.in",
      fullName: "Clinic Operations Admin",
      persistent: false,
      exp: Date.now() + 60_000,
    };

    const sanitized = sanitizeClinicStateForSession(state, adminSession);
    expect(Array.isArray(sanitized.appointments)).toBe(true);
    for (const appt of sanitized.appointments ?? []) {
      expect(appt.privateClinicalNotes ?? "").toBe("");
      if (appt.feedback) {
        expect(appt.feedback.comment).toBe("");
        expect(appt.feedback.consultationRating).toBe(0);
        expect(appt.feedback.platformRating).toBe(0);
      }
    }
    for (const user of sanitized.users ?? []) {
      expect(user.password).toBe("");
    }
  });

  it("provisions and restores Firebase Google patient accounts without duplicating on repeat sign-in", async () => {
    const seedUsers = clinicActions.getState().users;
    const uniqueSuffix = Date.now().toString(36);
    const uid = `fbuid${uniqueSuffix}123456`;
    const email = `google.patient.${uniqueSuffix}@example.com`;

    const first = await authenticateOrRegisterFirebaseGoogleUser(
      { uid, email, name: "Google Test Patient" },
      seedUsers,
    );
    expect(first.ok).toBe(true);
    expect(first.account?.role).toBe("patient");
    expect(first.account?.email).toBe(email);

    const second = await authenticateOrRegisterFirebaseGoogleUser(
      { uid, email, name: "Google Test Patient" },
      seedUsers,
    );
    expect(second.ok).toBe(true);
    expect(second.account?.id).toBe(first.account?.id);

    const restoredProfile = await getServerAccountProfileById(first.account!.id);
    expect(restoredProfile).not.toBeNull();
    expect(restoredProfile?.email).toBe(email);
  });
});
