import React, { useCallback, useEffect, useRef, useState } from "react";
import { Animated, AppState, Easing, Image, PanResponder, StyleSheet, Text, View } from "react-native";
import { router, usePathname } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import * as Notifications from "expo-notifications";
import { api, get } from "../lib/api";
import { useSession } from "../lib/session";
import { openPath } from "../lib/menus";
import { askNotifyPermission, lookOf, setupNotifications, showPhoneNotification } from "../lib/notify";
import { pushActive, registerPush } from "../lib/push";
import { isLocked, onLockChange } from "../lib/lockState";
import { markSeen, newestOf, startBackgroundCheck } from "../lib/backgroundCheck";
import { C, tap, Tap } from "./ui";

const EVERY = 15000; // how often to look for something new
const SHOW_FOR = 5000; // how long the banner stays
const SAME_FOR = 60000; // the same item is not shown twice within this time (push + check)

/** Taps already handled (the start-up check and the listener can both see the same tap). */
const handledTaps = new Set();
function openResponse(r) {
  const id = r?.notification?.request?.identifier;
  if (id) { if (handledTaps.has(id)) return; handledTaps.add(id); }
  openTarget(r?.notification?.request?.content?.data);
}

/** Opens what a notification is about. */
function openTarget(data) {
  if (!data) return;
  if (data.conversationId) {
    router.push({ pathname: "/chat/[id]", params: { id: data.conversationId, title: data.title || "" } });
    return;
  }
  if (data.notificationId) api.markRead(data.notificationId).catch(() => {});
  if (data.link) openPath(data.link, data.title);
  else router.push("/notifications");
}

/**
 * Watches for new notifications and chat messages while the app is open (or in the background),
 * shows a WhatsApp-style banner at the top when the app is open, and a phone notification
 * (heads-up, sound, in the notification list). Mounted once in the root layout.
 */
export default function NotifyHost() {
  const { token, user, can } = useSession();
  const pathname = usePathname();
  const here = useRef(pathname);
  here.current = pathname;
  const canRef = useRef(can);
  canRef.current = can;
  const seen = useRef({ notes: null, chats: null }); // null = first look not done yet (don't announce old things)
  const [queue, setQueue] = useState([]);

  useEffect(() => { setupNotifications(); }, []);

  // Ask for phone notifications once someone is signed in.
  // With server push on, the API sends phone notifications (also when the app is closed).
  useEffect(() => { if (token) askNotifyPermission().then(() => registerPush()); }, [token]);

  // The app was closed and started by tapping a notification: open it once signed in.
  const startHandled = useRef(false);
  useEffect(() => {
    if (!token || startHandled.current) return;
    startHandled.current = true;
    Notifications.getLastNotificationResponseAsync().then((r) => {
      if (!r?.notification?.request?.content?.data) return;
      try { Notifications.clearLastNotificationResponse(); } catch { /* older phones */ }
      setTimeout(() => openResponse(r), 600); // let the first screen mount
    }).catch(() => {});
  }, [token]);

  // Tapping a phone notification opens what it is about.
  useEffect(() => {
    const sub = Notifications.addNotificationResponseReceivedListener(openResponse);
    return () => sub.remove();
  }, []);

  // Signed in: Android also checks for new things every ~15 minutes while the app is closed.
  useEffect(() => { if (token) startBackgroundCheck(); }, [token]);

  const recent = useRef(new Map()); // key → when it was last shown

  const announce = useCallback((item, { phone = true } = {}) => {
    const now = Date.now();
    // Chats: each new message may show, but not twice for one message (push and check arrive close together).
    if (now - (recent.current.get(item.key) || 0) < (item.kind === "chat" ? 20000 : SAME_FOR)) return;
    recent.current.set(item.key, now);
    // The phone notification always comes, locked or not (with server push, the API already sent it).
    if (phone && !pushActive()) showPhoneNotification({ title: item.title, body: item.body, data: item.data, channel: item.kind === "chat" ? "chat" : "alerts" });
    // The in-app banner: not on top of the fingerprint lock or the sign-in page (the phone one is enough there).
    if (AppState.currentState === "active" && !isLocked() && here.current !== "/login") setQueue((q) => [...q.filter((x) => x.key !== item.key), item].slice(-5));
  }, []);

  // Locked again: drop banners still waiting on screen.
  useEffect(() => onLockChange((locked) => { if (locked) setQueue([]); }), []);

  // Signed out: the old alerts leave the phone's notification list.
  useEffect(() => {
    if (token) return;
    setQueue([]);
    Notifications.dismissAllNotificationsAsync().catch(() => {});
  }, [token]);

  // A server push while the app is open: show the banner at once (the phone only lists it).
  useEffect(() => {
    const sub = Notifications.addNotificationReceivedListener((n) => {
      const c = n?.request?.content || {};
      const d = c.data || {};
      if (!d.notificationId && !d.conversationId) return; // the app's own local notifications
      if (d.conversationId && here.current === `/chat/${d.conversationId}`) return;
      if (d.notificationId) seen.current.notes?.add(d.notificationId);
      announce({
        key: d.conversationId ? `c${d.conversationId}` : `n${d.notificationId}`, kind: d.conversationId ? "chat" : "note",
        type: d.type || (d.conversationId ? "chat" : ""), title: c.title || d.title || "Staffique", body: c.body || "", data: d,
      }, { phone: false });
    });
    return () => sub.remove();
  }, [announce]);

  useEffect(() => {
    seen.current = { notes: null, chats: null };
    setQueue([]);
    if (!token || !user) return undefined;
    let live = true;
    let busy = false;

    const lookNotes = async () => {
      const r = await api.notifications(20).catch(() => null);
      if (!live || !r) return;
      const items = r.items || [];
      markSeen({ notesAt: newestOf(items, "createdOn") });
      if (!seen.current.notes) { seen.current.notes = new Set(items.map((n) => n.notificationId)); return; }
      const fresh = items.filter((n) => !seen.current.notes.has(n.notificationId));
      fresh.forEach((n) => seen.current.notes.add(n.notificationId));
      fresh.filter((n) => !n.isRead).reverse().forEach((n) => announce({
        key: `n${n.notificationId}`, kind: "note", type: n.type, title: n.title, body: n.message || "",
        data: { notificationId: n.notificationId, link: n.link || "", title: n.title },
      }));
    };

    const lookChats = async () => {
      if (!canRef.current?.("/app/chat")) return;
      const rows = await get("/Chat/conversations").catch(() => null);
      if (!live || !Array.isArray(rows)) return;
      const last = new Map(rows.map((c) => [c.conversationId, c.lastMessageOn || ""]));
      markSeen({ chatsAt: newestOf(rows, "lastMessageOn") });
      if (!seen.current.chats) { seen.current.chats = last; return; }
      const before = seen.current.chats;
      seen.current.chats = last;
      rows.forEach((c) => {
        const was = before.get(c.conversationId) || "";
        const now = c.lastMessageOn || "";
        if (!now || now === was || (was && new Date(now) <= new Date(was))) return;
        if (String(c.lastMessageSenderId || "").toLowerCase() === String(user.userId || "").toLowerCase()) return;
        if (!(c.unreadCount > 0)) return;
        if (here.current === `/chat/${c.conversationId}`) return; // already reading it
        const sender = c.isGroup ? (c.members || []).find((m) => String(m.userId).toLowerCase() === String(c.lastMessageSenderId || "").toLowerCase())?.name : "";
        const text = c.lastMessagePreview || "New message";
        announce({
          key: `c${c.conversationId}`, kind: "chat", type: "chat", title: c.title || "New message",
          body: sender ? `${sender.split(" ")[0]}: ${text}` : text,
          extra: c.unreadCount > 1 ? `${c.unreadCount} new messages` : "",
          data: { conversationId: c.conversationId, title: c.title },
        });
      });
    };

    const tick = async () => {
      if (busy) return;
      busy = true;
      try { await Promise.all([lookNotes(), lookChats()]); } finally { busy = false; }
    };

    tick();
    const timer = setInterval(tick, EVERY);
    const sub = AppState.addEventListener("change", (s) => { if (s === "active") tick(); });
    return () => { live = false; clearInterval(timer); sub.remove(); };
  }, [token, user?.userId]); // eslint-disable-line react-hooks/exhaustive-deps

  const current = queue[0];
  if (!current) return null;
  return <Banner key={current.key} item={current} onDone={() => setQueue((q) => q.slice(1))} />;
}

/** The WhatsApp-style card that drops in from the top. Tap to open, swipe up to dismiss. */
function Banner({ item, onDone }) {
  const insets = useSafeAreaInsets();
  const y = useRef(new Animated.Value(-220)).current;
  const timer = useRef(null);
  const gone = useRef(false);
  const look = lookOf(item.type);

  const hide = useCallback((then) => {
    if (gone.current) return;
    gone.current = true;
    clearTimeout(timer.current);
    Animated.timing(y, { toValue: -220, duration: 220, easing: Easing.in(Easing.cubic), useNativeDriver: true }).start(() => { onDone(); then?.(); });
  }, [y, onDone]);

  useEffect(() => {
    tap();
    const frame = requestAnimationFrame(() => Animated.spring(y, { toValue: 0, useNativeDriver: true, speed: 14, bounciness: 7 }).start());
    timer.current = setTimeout(() => hide(), SHOW_FOR);
    return () => { cancelAnimationFrame(frame); clearTimeout(timer.current); };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const pan = useRef(PanResponder.create({
    onMoveShouldSetPanResponder: (_, g) => Math.abs(g.dy) > 6,
    onPanResponderGrant: () => clearTimeout(timer.current),
    onPanResponderMove: (_, g) => y.setValue(Math.min(0, g.dy)),
    onPanResponderRelease: (_, g) => {
      if (g.dy < -30 || g.vy < -0.5) hide();
      else {
        Animated.spring(y, { toValue: 0, useNativeDriver: true }).start();
        timer.current = setTimeout(() => hide(), SHOW_FOR);
      }
    },
  })).current;

  const isChat = item.kind === "chat";
  return (
    <Animated.View {...pan.panHandlers} style={[st.wrap, { top: insets.top + 6, transform: [{ translateY: y }] }]} accessibilityLiveRegion="polite">
      <Tap onPress={() => hide(() => openTarget(item.data))} accessibilityRole="button" accessibilityLabel={`${item.title}. ${item.body}`} scale={0.98} haptic={false} style={st.card}>
        <View style={st.top}>
          <Image source={require("../../assets/mark.png")} style={st.appIcon} />
          <Text style={st.app}>Staffique</Text>
          <Text style={st.dot}>·</Text>
          <Text style={st.time}>now</Text>
          <View style={{ flex: 1 }} />
          <Tap onPress={() => hide()} accessibilityLabel="Dismiss" hitSlop={12} haptic={false}><Ionicons name="close" size={16} color={C.ink2} /></Tap>
        </View>
        <View style={{ flexDirection: "row", alignItems: "center", marginTop: 8 }}>
          <View style={[st.icon, { backgroundColor: look.bg }, isChat && { borderRadius: 22 }]}>
            {isChat
              ? <Text style={{ color: look.fg, fontWeight: "800", fontSize: 15 }}>{(item.title || "?").split(/\s+/).slice(0, 2).map((w) => w[0]).join("").toUpperCase()}</Text>
              : <Ionicons name={look.icon} size={21} color={look.fg} />}
          </View>
          <View style={{ flex: 1, marginLeft: 12 }}>
            <Text style={st.title} numberOfLines={1}>{item.title}</Text>
            {!!item.body && <Text style={st.body} numberOfLines={2}>{item.body}</Text>}
            {!!item.extra && <Text style={st.extra}>{item.extra}</Text>}
          </View>
        </View>
        <View style={st.grab} />
      </Tap>
    </Animated.View>
  );
}

const st = StyleSheet.create({
  wrap: { position: "absolute", left: 10, right: 10, zIndex: 1000, elevation: 30 },
  card: { backgroundColor: "#fff", borderRadius: 20, paddingHorizontal: 14, paddingTop: 10, paddingBottom: 8, shadowColor: "#000", shadowOpacity: 0.18, shadowRadius: 16, shadowOffset: { width: 0, height: 6 }, elevation: 30, borderWidth: 1, borderColor: "rgba(0,0,0,0.05)" },
  top: { flexDirection: "row", alignItems: "center" },
  appIcon: { width: 16, height: 16, borderRadius: 4 },
  app: { color: C.ink, fontSize: 12, fontWeight: "700", marginLeft: 6 },
  dot: { color: C.ink2, marginHorizontal: 4 },
  time: { color: C.ink2, fontSize: 12 },
  icon: { width: 44, height: 44, borderRadius: 13, alignItems: "center", justifyContent: "center" },
  title: { color: C.ink, fontSize: 15, fontWeight: "800" },
  body: { color: C.ink2, fontSize: 13.5, lineHeight: 18, marginTop: 1 },
  extra: { color: C.accent, fontSize: 12, fontWeight: "700", marginTop: 3 },
  grab: { alignSelf: "center", width: 36, height: 4, borderRadius: 2, backgroundColor: C.line, marginTop: 8 },
});
