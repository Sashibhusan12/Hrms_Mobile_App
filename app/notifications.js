import React, { useEffect, useMemo, useState } from "react";
import { AppState, Linking, StyleSheet, Text, View } from "react-native";
import { router, Stack } from "expo-router";
import { LinearGradient } from "expo-linear-gradient";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { api } from "../src/lib/api";
import { openPath } from "../src/lib/menus";
import { ago, askNotifyPermission, lookOf, notifyPermission } from "../src/lib/notify";
import { C, ErrorBox, GRADIENT, Loading, Screen, Tap, useLoad } from "../src/components/ui";

/** "Today", "Yesterday" or "Earlier" for grouping. */
function dayGroup(when) {
  const d = new Date(when);
  const t = new Date();
  const days = Math.round((new Date(t.getFullYear(), t.getMonth(), t.getDate()) - new Date(d.getFullYear(), d.getMonth(), d.getDate())) / 86400000);
  return days <= 0 ? "Today" : days === 1 ? "Yesterday" : "Earlier";
}

function Header({ unread, onReadAll, busy }) {
  const insets = useSafeAreaInsets();
  return (
    <LinearGradient colors={GRADIENT} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={[st.hero, { paddingTop: insets.top + 12 }]}>
      <View style={{ flexDirection: "row", alignItems: "center" }}>
        <Tap onPress={() => (router.canGoBack() ? router.back() : router.replace("/"))} accessibilityLabel="Back" style={st.back}>
          <Ionicons name="arrow-back" size={21} color="#fff" />
        </Tap>
        <View style={{ flex: 1 }} />
        {unread > 0 && (
          <Tap onPress={onReadAll} disabled={busy} accessibilityRole="button" style={[st.readAll, busy && { opacity: 0.6 }]}>
            <Ionicons name="checkmark-done" size={16} color={C.brand} />
            <Text style={{ color: C.brand, fontWeight: "800", fontSize: 13, marginLeft: 5 }}>Mark all read</Text>
          </Tap>
        )}
      </View>
      <Text style={st.title}>Notifications</Text>
      <View style={{ flexDirection: "row", alignItems: "center", marginTop: 8 }}>
        <View style={{ width: 36, height: 3, borderRadius: 2, backgroundColor: C.gold }} />
        <Text style={st.sub}>{unread > 0 ? `${unread} unread` : "You're all caught up"}</Text>
      </View>
    </LinearGradient>
  );
}

/** Shown when phone notifications are off: one tap to turn them on. */
function TurnOn() {
  const [state, setState] = useState(null);
  const check = () => notifyPermission().then(setState);
  useEffect(() => {
    check();
    const sub = AppState.addEventListener("change", (s) => { if (s === "active") check(); });
    return () => sub.remove();
  }, []);
  if (!state || state === "granted") return null;
  const turnOn = async () => {
    const ok = await askNotifyPermission();
    if (!ok) Linking.openSettings();
    check();
  };
  return (
    <View style={st.turnOn}>
      <View style={st.turnIcon}><Ionicons name="notifications" size={22} color={C.brand} /></View>
      <View style={{ flex: 1, marginLeft: 12 }}>
        <Text style={{ color: C.ink, fontWeight: "800", fontSize: 15 }}>Get alerts on your phone</Text>
        <Text style={{ color: C.ink2, fontSize: 12.5, marginTop: 1 }}>Leave, payslips, meetings and chat, like WhatsApp.</Text>
      </View>
      <Tap onPress={turnOn} accessibilityRole="button" style={st.turnBtn}>
        <Text style={{ color: "#fff", fontWeight: "800", fontSize: 13 }}>Turn on</Text>
      </Tap>
    </View>
  );
}

function Item({ n, onPress }) {
  const look = lookOf(n.type);
  const unread = !n.isRead;
  return (
    <Tap onPress={onPress} accessibilityRole="button" accessibilityLabel={`${unread ? "Unread. " : ""}${n.title}. ${n.message || ""}`} scale={0.98}
      style={[st.item, unread && st.itemUnread]}>
      <View style={[st.icon, { backgroundColor: look.bg }]}><Ionicons name={look.icon} size={21} color={look.fg} /></View>
      <View style={{ flex: 1, marginLeft: 12 }}>
        <View style={{ flexDirection: "row", alignItems: "flex-start" }}>
          <Text style={[st.itemTitle, !unread && { fontWeight: "700", color: "#3c4a46" }]} numberOfLines={2}>{n.title}</Text>
          <Text style={[st.time, unread && { color: C.accent, fontWeight: "800" }]}>{ago(n.createdOn)}</Text>
        </View>
        {!!n.message && <Text style={st.msg} numberOfLines={3}>{n.message}</Text>}
        {!!n.link && (
          <View style={{ flexDirection: "row", alignItems: "center", marginTop: 6 }}>
            <Text style={{ color: look.fg, fontSize: 12.5, fontWeight: "800" }}>Open</Text>
            <Ionicons name="chevron-forward" size={13} color={look.fg} />
          </View>
        )}
      </View>
      {unread && <View style={st.dot} />}
    </Tap>
  );
}

export default function Notifications() {
  const { data, error, loading, reload, setData } = useLoad(() => api.notifications(40));
  const [filter, setFilter] = useState("all");
  const [busy, setBusy] = useState(false);

  const items = data?.items || [];
  const unread = items.filter((n) => !n.isRead).length;
  const shown = filter === "unread" ? items.filter((n) => !n.isRead) : items;
  const groups = useMemo(() => {
    const by = new Map();
    shown.forEach((n) => { const g = dayGroup(n.createdOn); if (!by.has(g)) by.set(g, []); by.get(g).push(n); });
    return [...by.entries()];
  }, [shown]);

  const open = (n) => {
    if (!n.isRead) {
      api.markRead(n.notificationId).catch(() => {});
      setData({ ...data, unreadCount: Math.max(0, (data.unreadCount || 1) - 1), items: items.map((x) => (x.notificationId === n.notificationId ? { ...x, isRead: true } : x)) });
    }
    // Links are website paths; the app opens its own screen or the website page.
    if (n.link) openPath(n.link, n.title);
  };
  const readAll = async () => {
    setBusy(true);
    await api.markAllRead().catch(() => {});
    setData({ ...data, unreadCount: 0, items: items.map((x) => ({ ...x, isRead: true })) });
    setBusy(false);
  };

  return (
    <>
      <Stack.Screen options={{ headerShown: false }} />
      <Screen onRefresh={reload} refreshing={loading && !!data} header={<Header unread={unread} onReadAll={readAll} busy={busy} />}>
        <TurnOn />
        {!!error && <ErrorBox message={error} onRetry={reload} />}
        {loading && !data && <Loading />}
        {data && items.length > 0 && (
          <View style={st.chips}>
            {[["all", "All", items.length], ["unread", "Unread", unread]].map(([k, label, n]) => {
              const on = filter === k;
              return (
                <Tap key={k} onPress={() => setFilter(k)} accessibilityRole="tab" accessibilityState={{ selected: on }} style={[st.chip, on && st.chipOn]}>
                  <Text style={{ color: on ? "#fff" : C.ink, fontWeight: "700", fontSize: 13.5 }}>{label}</Text>
                  <View style={[st.chipCount, on && { backgroundColor: "rgba(255,255,255,0.2)" }]}>
                    <Text style={{ color: on ? "#fff" : C.ink2, fontSize: 11.5, fontWeight: "800" }}>{n}</Text>
                  </View>
                </Tap>
              );
            })}
          </View>
        )}
        {data && shown.length === 0 && (
          <View style={st.empty}>
            <View style={st.emptyIcon}><Ionicons name={filter === "unread" ? "checkmark-done" : "notifications-off-outline"} size={30} color={C.accent} /></View>
            <Text style={{ color: C.ink, fontWeight: "800", fontSize: 17, marginTop: 12 }}>{filter === "unread" ? "All caught up" : "No notifications yet"}</Text>
            <Text style={{ color: C.ink2, fontSize: 13.5, marginTop: 4, textAlign: "center" }}>
              {filter === "unread" ? "You have read everything." : "Leave updates, payslips, meetings and news will show here."}
            </Text>
          </View>
        )}
        {groups.map(([label, list]) => (
          <View key={label} style={{ marginBottom: 6 }}>
            <View style={st.groupHead}>
              <Text style={st.groupText}>{label}</Text>
              <View style={st.groupLine} />
            </View>
            {list.map((n) => <Item key={n.notificationId} n={n} onPress={() => open(n)} />)}
          </View>
        ))}
      </Screen>
    </>
  );
}

const shadow = { shadowColor: "#0b2e26", shadowOpacity: 0.07, shadowRadius: 10, shadowOffset: { width: 0, height: 3 }, elevation: 2 };

const st = StyleSheet.create({
  hero: { paddingHorizontal: 20, paddingBottom: 22, borderBottomLeftRadius: 28, borderBottomRightRadius: 28 },
  back: { width: 40, height: 40, borderRadius: 20, backgroundColor: "rgba(255,255,255,0.15)", alignItems: "center", justifyContent: "center" },
  readAll: { flexDirection: "row", alignItems: "center", paddingHorizontal: 12, height: 36, borderRadius: 18, backgroundColor: C.gold },
  title: { color: "#fff", fontSize: 27, fontWeight: "800", letterSpacing: -0.4, marginTop: 14 },
  sub: { color: "#cfe3da", fontSize: 13.5, fontWeight: "600", marginLeft: 10 },
  turnOn: { flexDirection: "row", alignItems: "center", backgroundColor: C.goldSoft, borderRadius: 18, padding: 14, marginBottom: 14, borderWidth: 1, borderColor: "#ecdcb4" },
  turnIcon: { width: 44, height: 44, borderRadius: 14, backgroundColor: C.gold, alignItems: "center", justifyContent: "center" },
  turnBtn: { paddingHorizontal: 14, height: 36, borderRadius: 18, backgroundColor: C.brand, alignItems: "center", justifyContent: "center", marginLeft: 8 },
  chips: { flexDirection: "row", gap: 8, marginBottom: 12 },
  chip: { flexDirection: "row", alignItems: "center", paddingLeft: 14, paddingRight: 6, height: 36, borderRadius: 18, backgroundColor: C.card, borderWidth: 1, borderColor: C.line },
  chipOn: { backgroundColor: C.brand, borderColor: C.brand },
  chipCount: { marginLeft: 7, minWidth: 22, height: 22, paddingHorizontal: 6, borderRadius: 11, backgroundColor: C.graySoft, alignItems: "center", justifyContent: "center" },
  groupHead: { flexDirection: "row", alignItems: "center", marginTop: 4, marginBottom: 10 },
  groupText: { color: C.ink2, fontSize: 12.5, fontWeight: "800", letterSpacing: 0.8, textTransform: "uppercase" },
  groupLine: { flex: 1, height: 1, backgroundColor: C.line, marginLeft: 10 },
  item: { flexDirection: "row", alignItems: "flex-start", backgroundColor: C.card, borderRadius: 16, padding: 14, marginBottom: 10, ...shadow },
  itemUnread: { backgroundColor: "#f6fbf8", borderLeftWidth: 4, borderLeftColor: C.accent },
  icon: { width: 44, height: 44, borderRadius: 14, alignItems: "center", justifyContent: "center" },
  itemTitle: { flex: 1, color: C.ink, fontSize: 15, fontWeight: "800", lineHeight: 20 },
  time: { color: C.ink2, fontSize: 12, marginLeft: 8, marginTop: 2 },
  msg: { color: C.ink2, fontSize: 13.5, lineHeight: 19, marginTop: 3 },
  dot: { width: 9, height: 9, borderRadius: 5, backgroundColor: C.accent, marginLeft: 8, marginTop: 6 },
  empty: { alignItems: "center", backgroundColor: C.card, borderRadius: 18, paddingVertical: 30, paddingHorizontal: 24, ...shadow },
  emptyIcon: { width: 64, height: 64, borderRadius: 32, backgroundColor: C.accentSoft, alignItems: "center", justifyContent: "center" },
});
