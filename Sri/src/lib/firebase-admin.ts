import { getApp, getApps, initializeApp } from "firebase-admin/app";
import { getAuth, type DecodedIdToken } from "firebase-admin/auth";
import firebaseConfig from "../../../firebase-applet-config.json";

const adminApp =
  getApps().length > 0
    ? getApp()
    : initializeApp({
        projectId: firebaseConfig.projectId,
      });

export const adminAuth = getAuth(adminApp);

export async function verifyFirebaseIdToken(idToken: string): Promise<DecodedIdToken | null> {
  if (!idToken || idToken.trim().length < 20) return null;
  try {
    return await adminAuth.verifyIdToken(idToken.trim());
  } catch (error) {
    console.error("Firebase ID token verification failed:", error);
    return null;
  }
}
