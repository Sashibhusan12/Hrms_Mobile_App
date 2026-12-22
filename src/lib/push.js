import { Platform } from "react-native";
import Constants from "expo-constants";
import { isRunningInExpoGo } from "expo";
import * as Notifications from "expo-notifications";
import { get, post } from "./api";
import { askNotifyPermission } from "./notify";

/**
 * Server push (Firebase Cloud Messaging): the API sends notifications and chat messages to this
 * phone, so they show even when the app is closed. Needs the installed app (not Expo Go), a
 * google-services.json in the app build, and Firebase set up on the API (Database/014_push_tokens.sql).
 * Everything here quietly does nothing when any of that is missing.
 */

let current = null; // the token this phone registered with the API
let listener = null;

/** True when this phone gets server pushes (so the app does not also show its own copy). */
export const pushActive = () => !!current;

/** Saves this phone's token on the API for the signed-in user. → true when push is on. */
export async function registerPush() {
  if (Platform.OS !== "android" || isRunningInExpoGo()) return false;
  try {
    const status = await get("/PushTokens/status").catch(() => null);
    if (!status?.enabled) { current = null; return false; } // the API has no Firebase key yet
    if (!(await askNotifyPermission())) return false;
    const t = await Notifications.getDevicePushTokenAsync();
    const token = typeof t?.data === "string" ? t.data : "";
    if (!token) return false;
    await post("/PushTokens", { token, platform: "android", deviceName: Constants.deviceName || "Android phone" });
    current = token;
    // Firebase can change the token; keep the API up to date.
    listener?.remove();
    listener = Notifications.addPushTokenListener(async (next) => {
      if (typeof next?.data !== "string" || next.data === current) return;
      try { await post("/PushTokens", { token: next.data, platform: "android", deviceName: Constants.deviceName || "Android phone" }); current = next.data; }
      catch { /* tried again at the next sign-in */ }
    });
    return true;
  } catch (e) {
    // Most often: the build has no google-services.json yet.
    console.warn("Push not set up:", e?.message);
    current = null;
    return false;
  }
}

/** Removes this phone's token from the API (call before signing out, while still signed in). */
export async function unregisterPush() {
  listener?.remove();
  listener = null;
  const token = current;
  current = null;
  if (!token) return;
  try { await post("/PushTokens/remove", { token }, { timeout: 5000 }); } catch { /* the API drops dead tokens anyway */ }
}
