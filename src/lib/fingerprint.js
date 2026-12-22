import * as LocalAuthentication from "expo-local-authentication";
import * as SecureStore from "expo-secure-store";

/**
 * Fingerprint (or face) sign-in.
 * After a normal sign-in the person can turn it on: the email and password are kept in the phone's secure
 * storage (Android Keystore) and are only read after the fingerprint matches. The server still checks the
 * password every time, so a changed password simply turns this off again.
 */
const KEY = "staffique.bio.v1";

/** True when the phone has a fingerprint (or face) reader with at least one finger saved. */
export async function canUseFingerprint() {
  try {
    return (await LocalAuthentication.hasHardwareAsync()) && (await LocalAuthentication.isEnrolledAsync());
  } catch { return false; }
}

/** The saved email (to show on the button), or "" when fingerprint sign-in is off. */
export async function fingerprintEmail() {
  try {
    const raw = await SecureStore.getItemAsync(KEY);
    return raw ? JSON.parse(raw).email || "" : "";
  } catch { return ""; }
}

export async function turnOnFingerprint(email, password) {
  await SecureStore.setItemAsync(KEY, JSON.stringify({ email: email.trim(), password }));
}

export async function turnOffFingerprint() {
  try { await SecureStore.deleteItemAsync(KEY); } catch { /* nothing saved */ }
}

/** True when the app should ask for the fingerprint on open: the phone can do it and fingerprint sign-in is on. */
export async function appLockOn() {
  return (await canUseFingerprint()) && !!(await fingerprintEmail());
}

/** Asks for the fingerprint to open the app. Returns { ok, cancelled }. */
export async function confirmFingerprint() {
  const r = await LocalAuthentication.authenticateAsync({
    promptMessage: "Unlock Staffique",
    cancelLabel: "Cancel",
    disableDeviceFallback: false,
  });
  return { ok: !!r.success, cancelled: !r.success && /cancel/i.test(r.error || "") };
}

/** Asks for the fingerprint; returns { email, password } when it matches, or null when cancelled or failed. */
export async function unlockWithFingerprint() {
  const r = await LocalAuthentication.authenticateAsync({
    promptMessage: "Sign in to Staffique",
    cancelLabel: "Use password",
    disableDeviceFallback: false,
  });
  if (!r.success) return null;
  const raw = await SecureStore.getItemAsync(KEY);
  return raw ? JSON.parse(raw) : null;
}
