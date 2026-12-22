import { AppState, Platform } from "react-native";
import * as SecureStore from "expo-secure-store";
import { get, setServer, setToken } from "./api";
import { showPhoneNotification } from "./notify";
import { pushActive } from "./push";

/**
 * Background check: Android wakes the app about every 15 minutes, even when it is closed or the
 * phone is locked, and the app shows a phone notification for new notifications and chat messages.
 * (With Firebase push set up, the server sends them at once instead; this stays as a safety net.)
 *
 * "Seen" marks are the newest times already shown, kept on the phone, so nothing shows twice —
 * the open app (NotifyHost) moves the same marks forward.
 */
export const BG_TASK = "staffique-check-new";
const MARK = "hr.bgSeen";
const KEYS = { server: "hr.server", token: "hr.token", user: "hr.user" };

const readMarks = async () => {
  try { return JSON.parse((await SecureStore.getItemAsync(MARK)) || "null"); } catch { return null; }
};
const later = (a, b) => (!a ? b : !b ? a : a > b ? a : b);

/** The open app saw items up to these times: the background check starts after them. */
let chain = Promise.resolve(); // one update at a time, so two at once never undo each other
export function markSeen({ notesAt, chatsAt }) {
  chain = chain.then(async () => {
    const m = (await readMarks()) || {};
    const next = { notesAt: later(m.notesAt, notesAt), chatsAt: later(m.chatsAt, chatsAt) };
    if (next.notesAt !== m.notesAt || next.chatsAt !== m.chatsAt) await SecureStore.setItemAsync(MARK, JSON.stringify(next));
  }).catch(() => {});
  return chain;
}

export const newestOf = (list, field) => list.reduce((a, x) => later(a, x?.[field] || ""), "");

async function checkOnce() {
  const [server, token, userJson] = await Promise.all([KEYS.server, KEYS.token, KEYS.user].map((k) => SecureStore.getItemAsync(k)));
  if (!token || !userJson) return;
  const me = String(JSON.parse(userJson)?.userId || "").toLowerCase();
  if (server) setServer(server);
  setToken(token);

  const [notes, chats] = await Promise.all([
    get("/Notifications", { take: 20 }).then((r) => r?.items || []).catch(() => null),
    get("/Chat/conversations").then((r) => (Array.isArray(r) ? r : [])).catch(() => null),
  ]);
  const marks = await readMarks();
  const notesAt = notes ? newestOf(notes, "createdOn") : "";
  const chatsAt = chats ? newestOf(chats, "lastMessageOn") : "";

  // First run, the app is open (it shows its own banners), or the server pushes: only move the marks.
  if (!marks || AppState.currentState === "active" || pushActive()) { await markSeen({ notesAt, chatsAt }); return; }

  (notes || [])
    .filter((n) => !n.isRead && n.createdOn && (!marks.notesAt || n.createdOn > marks.notesAt))
    .slice(0, 5).reverse()
    .forEach((n) => showPhoneNotification({
      title: n.title || "Staffique", body: n.message || "", channel: "alerts",
      data: { notificationId: n.notificationId, link: n.link || "", title: n.title, type: n.type },
    }));

  (chats || [])
    .filter((c) => c.unreadCount > 0 && c.lastMessageOn && (!marks.chatsAt || c.lastMessageOn > marks.chatsAt)
      && String(c.lastMessageSenderId || "").toLowerCase() !== me)
    .forEach((c) => {
      const sender = c.isGroup ? (c.members || []).find((m) => String(m.userId).toLowerCase() === String(c.lastMessageSenderId || "").toLowerCase())?.name : "";
      const text = c.lastMessagePreview || "New message";
      showPhoneNotification({
        title: c.title || "New message", channel: "chat",
        body: `${sender ? `${sender.split(" ")[0]}: ` : ""}${text}${c.unreadCount > 1 ? ` (${c.unreadCount} new)` : ""}`,
        data: { conversationId: c.conversationId, title: c.title },
      });
    });

  await markSeen({ notesAt, chatsAt });
}

// The native parts load inside try: if they fail on a phone, only the background check is off —
// the app itself always opens.
let TaskManager = null;
let BackgroundTask = null;
try {
  TaskManager = require("expo-task-manager");
  BackgroundTask = require("expo-background-task");
} catch (e) {
  if (__DEV__) console.warn("[background] not available:", e?.message);
  TaskManager = null;
  BackgroundTask = null;
}

// Defined when the app's code first loads, so Android can run it with no screen open.
try {
  TaskManager?.defineTask(BG_TASK, async () => {
    try {
      await checkOnce();
      return BackgroundTask.BackgroundTaskResult.Success;
    } catch {
      return BackgroundTask.BackgroundTaskResult.Failed;
    }
  });
} catch (e) { if (__DEV__) console.warn("[background] defineTask failed:", e?.message); }

/** Turn the background check on (after sign-in). Safe to call many times. */
export async function startBackgroundCheck() {
  if (Platform.OS !== "android" || !TaskManager || !BackgroundTask) return;
  try {
    if ((await BackgroundTask.getStatusAsync()) !== BackgroundTask.BackgroundTaskStatus.Available) return;
    if (!(await TaskManager.isTaskRegisteredAsync(BG_TASK))) await BackgroundTask.registerTaskAsync(BG_TASK, { minimumInterval: 15 });
  } catch { /* Expo Go or an old phone: the open-app check still works */ }
}

/** Turn it off (sign-out). */
export async function stopBackgroundCheck() {
  try {
    if (TaskManager && BackgroundTask && (await TaskManager.isTaskRegisteredAsync(BG_TASK))) await BackgroundTask.unregisterTaskAsync(BG_TASK);
    await SecureStore.deleteItemAsync(MARK);
  } catch { /* nothing to stop */ }
}
