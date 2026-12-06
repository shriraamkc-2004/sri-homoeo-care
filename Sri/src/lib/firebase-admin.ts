import { initializeApp, getApps } from "firebase-admin/app";
import { getAuth, type DecodedIdToken } from "firebase-admin/auth";
import firebaseConfig from "../../../firebase-applet-config.json";

if (getApps().length === 0) {
  initializeApp({
    projectId: firebaseConfig.projectId,
  });
}

export const adminAuth = getAuth();

export async function verifyFirebaseIdToken(idToken: string): Promise<DecodedIdToken | null> {
  if (!idToken || idToken.trim().length < 20) return null;
  try {
    return await adminAuth.verifyIdToken(idToken.trim());
  } catch (error) {
    console.error("Firebase ID token verification failed:", error);
    return null;
  }
}
