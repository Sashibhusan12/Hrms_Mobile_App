import { AppState, Platform } from "react-native";
import * as Notifications from "expo-notifications";

/**
 * Phone notifications (local ones: the app shows them itself after it sees something new on the server).
 * They work in Expo Go and in the app; nothing here uses remote push.
 */

/** Icon and colours for each notification type the server sends (plus "chat"). */
export const NOTE_LOOK = {
  leave: { icon: "airplane", fg: "#1e7b4c", bg: "#dff2e6" },
  encashment: { icon: "cash", fg: "#a2661a", bg: "#fbf0da" },
  payslip: { icon: "wallet", fg: "#a2661a", bg: "#fbf0da" },
  announcement: { icon: "megaphone", fg: "#2c66a8", bg: "#e1ecf8" },
  birthday: { icon: "gift", fg: "#c2417a", bg: "#fbe7f0" },
  anniversary: { icon: "ribbon", fg: "#6b4aa6", bg: "#ece5f7" },
  holiday: { icon: "sunny", fg: "#b7791f", bg: "#fdf3dc" },
  welcome: { icon: "hand-left", fg: "#1e7b4c", bg: "#dff2e6" },
  meeting: { icon: "videocam", fg: "#0e7490", bg: "#e0f4f8" },
  letter: { icon: "document-text", fg: "#2c66a8", bg: "#e1ecf8" },
  attendance: { icon: "time", fg: "#1d7356", bg: "#e4eee8" },
  subscription: { icon: "card", fg: "#6b4aa6", bg: "#ece5f7" },
  chat: { icon: "chatbubbles", fg: "#1d7356", bg: "#e4eee8" },
};
const PLAIN = { icon: "notifications", fg: "#1d7356", bg: "#e4eee8" };
export const lookOf = (type) => NOTE_LOOK[String(type || "").toLowerCase()] || PLAIN;

/** "now", "5 min", "2 h", "Yesterday", "3 Dec". */
export function ago(when) {
  const t = new Date(when).getTime();
  if (!t) return "";
  const s = Math.max(0, (Date.now() - t) / 1000);
  if (s < 60) return "now";
  if (s < 3600) return `${Math.floor(s / 60)} min`;
  const d = new Date(t);
  const today = new Date();
  const days = Math.round((new Date(today.getFullYear(), today.getMonth(), today.getDate()) - new Date(d.getFullYear(), d.getMonth(), d.getDate())) / 86400000);
  if (days === 0) return `${Math.floor(s / 3600)} h`;
  if (days === 1) return "Yesterday";
  return d.toLocaleDateString("en-GB", { day: "numeric", month: "short" });
}

let ready = false;

/** Channels (Android) and how a notification behaves while the app is open. Safe to call more than once. */
export async function setupNotifications() {
  if (ready) return;
  ready = true;
  // While the app is open, the app's own banner shows it; the phone only adds it to the list and plays the sound.
  Notifications.setNotificationHandler({
    handleNotification: async () => {
      const open = AppState.currentState === "active";
      return { shouldShowBanner: !open, shouldShowList: true, shouldPlaySound: true, shouldSetBadge: true };
    },
  });
  if (Platform.OS === "android") {
    try {
      await Notifications.setNotificationChannelAsync("alerts", {
        name: "Alerts", description: "Leave, payslips, meetings, announcements and other updates",
        importance: Notifications.AndroidImportance.MAX, vibrationPattern: [0, 250, 120, 250], lightColor: "#d4b06a", sound: "default",
      });
      await Notifications.setNotificationChannelAsync("chat", {
        name: "Chat messages", description: "New chat messages",
        importance: Notifications.AndroidImportance.MAX, vibrationPattern: [0, 200, 100, 200], lightColor: "#1d7356", sound: "default",
      });
    } catch (e) { console.warn("Notification channels:", e?.message); }
  }
}

/** "granted", "denied" or "undetermined". */
export async function notifyPermission() {
  try { return (await Notifications.getPermissionsAsync()).status; } catch { return "undetermined"; }
}

/** Asks once (Android 13+ shows the system prompt). → true when allowed. */
export async function askNotifyPermission() {
  await setupNotifications(); // a channel must exist before Android shows the prompt
  try {
    const now = await Notifications.getPermissionsAsync();
    if (now.status === "granted") return true;
    if (now.status === "denied" && now.canAskAgain === false) return false;
    return (await Notifications.requestPermissionsAsync()).status === "granted";
  } catch { return false; }
}

/** Shows a notification on the phone right away. `data` comes back when it is tapped. */
export async function showPhoneNotification({ title, body, data, channel = "alerts" }) {
  try {
    await Notifications.scheduleNotificationAsync({
      content: { title, body: body || "", data: data || {}, sound: "default", color: "#1d7356" },
      trigger: Platform.OS === "android" ? { channelId: channel } : null,
    });
  } catch (e) { console.warn("Phone notification:", e?.message); }
}
