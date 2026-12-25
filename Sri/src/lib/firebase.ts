import { getApp, getApps, initializeApp } from "firebase/app";
import { getAuth, GoogleAuthProvider, signOut } from "firebase/auth";
import firebaseConfig from "../../../firebase-applet-config.json";

const app = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);

export const auth = getAuth(app);
export const googleAuthProvider = new GoogleAuthProvider();
googleAuthProvider.addScope("email");
googleAuthProvider.addScope("profile");
googleAuthProvider.setCustomParameters({ prompt: "select_account" });

export async function signOutFirebase(): Promise<void> {
  if (typeof window === "undefined") return;
  try {
    if (auth.currentUser) {
      await signOut(auth);
    }
  } catch {
    // Ignore client Firebase sign-out errors during offline logout
  }
}
