import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ActivityIndicator, Animated, Easing, FlatList, Modal, Pressable, RefreshControl, StyleSheet, Text, TextInput, View } from "react-native";
import { router, Stack, useFocusEffect } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { get, post } from "../../src/lib/api";
import { useSession } from "../../src/lib/session";
import { C, ErrorBox, GRADIENT, Pulse, Tap } from "../../src/components/ui";
import ChatAvatar, { initials as nameInitials } from "../../src/components/chat/ChatAvatar";

/** Runs fn now and every `ms` while the screen is open. */
export function usePoll(fn, ms) {
  const ref = useRef(fn);
  ref.current = fn;
  useFocusEffect(useCallback(() => {
    ref.current();
    const t = setInterval(() => ref.current(), ms);
    return () => clearInterval(t);
  }, [ms]));
}

export const initials = nameInitials;

const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const pad = (n) => String(n).padStart(2, "0");

/** 14:05 today · Yesterday · Mon (this week) · 12 Dec (older). */
export const when = (iso) => {
  if (!iso) return "";
  const d = new Date(iso);
  const now = new Date();
  const start = (x) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime();
  const days = Math.round((start(now) - start(d)) / 86400000);
  if (days <= 0) return `${pad(d.getHours())}:${pad(d.getMinutes())}`;
  if (days === 1) return "Yesterday";
  if (days < 7) return DAYS[d.getDay()];
  return `${d.getDate()} ${MONTHS[d.getMonth()]}${d.getFullYear() !== now.getFullYear() ? ` ${d.getFullYear()}` : ""}`;
};

const FILTERS = [["all", "All"], ["unread", "Unread"], ["groups", "Groups"]];

/** Chat, like the website. The app checks for new messages every few seconds while it is open. */
export default function Chats({ inTab = false }) {
  const insets = useSafeAreaInsets();
  const { user } = useSession();
  const [list, setList] = useState(null);
  const [error, setError] = useState("");
  const [refreshing, setRefreshing] = useState(false);
  const [filter, setFilter] = useState("all");
  const [find, setFind] = useState("");
  const [picker, setPicker] = useState(false);

  const load = useCallback(async () => {
    try {
      const rows = await get("/Chat/conversations");
      setList([...(rows || [])].sort((a, b) => new Date(b.lastMessageOn || 0) - new Date(a.lastMessageOn || 0)));
      setError("");
    } catch (e) { setError(e.message); }
  }, []);
  usePoll(load, 10000);
  const refresh = async () => { setRefreshing(true); await load(); setRefreshing(false); };

  const unread = (list || []).reduce((n, c) => n + (c.unreadCount || 0), 0);
  const shown = useMemo(() => {
    const q = find.trim().toLowerCase();
    return (list || []).filter((c) => (filter === "unread" ? c.unreadCount > 0 : filter === "groups" ? c.isGroup : true)
      && (!q || `${c.title} ${c.subtitle || ""} ${c.lastMessagePreview || ""}`.toLowerCase().includes(q)));
  }, [list, filter, find]);

  const open = (c) => router.push({ pathname: "/chat/[id]", params: { id: c.conversationId, title: c.title } });

  const started = async (conv, name) => {
    setPicker(false);
    router.push({ pathname: "/chat/[id]", params: { id: conv.conversationId, title: conv.title || name } });
  };

  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      {!inTab && <Stack.Screen options={{ headerShown: false }} />}

      <LinearGradient colors={GRADIENT} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={[st.head, { paddingTop: insets.top + 8 }]}>
        <View style={st.headRow}>
          {!inTab && (
            <Tap onPress={() => router.back()} style={st.headBtn} accessibilityRole="button" accessibilityLabel="Back">
              <Ionicons name="chevron-back" size={22} color="#fff" />
            </Tap>
          )}
          <View style={{ flex: 1, marginLeft: 6 }}>
            <Text style={st.headTitle} accessibilityRole="header">Messages</Text>
            <Text style={st.headSub}>{list ? (unread ? `${unread} unread` : "All caught up") : "Loading…"}</Text>
          </View>
          <Tap onPress={() => setPicker(true)} style={st.headBtn} accessibilityRole="button" accessibilityLabel="New message">
            <Ionicons name="create-outline" size={21} color="#fff" />
          </Tap>
        </View>
        <View style={st.search}>
          <Ionicons name="search" size={18} color="#a9c7bb" />
          <TextInput value={find} onChangeText={setFind} placeholder="Search chats" placeholderTextColor="#9dbcb0" style={st.searchInput} accessibilityLabel="Search chats" returnKeyType="search" />
          {!!find && <Tap onPress={() => setFind("")} hitSlop={10} accessibilityLabel="Clear search"><Ionicons name="close-circle" size={18} color="#a9c7bb" /></Tap>}
        </View>
      </LinearGradient>

      <View style={st.filters}>
        {FILTERS.map(([k, label]) => {
          const on = filter === k;
          return (
            <Tap key={k} onPress={() => setFilter(k)} style={[st.chip, on && st.chipOn]} accessibilityRole="button" accessibilityState={{ selected: on }}>
              <Text style={[st.chipText, on && { color: "#fff" }]}>{label}{k === "unread" && unread ? `  ${unread}` : ""}</Text>
            </Tap>
          );
        })}
      </View>

      {!!error && <View style={{ paddingHorizontal: 16 }}><ErrorBox message={error} onRetry={load} /></View>}

      {!list && !error ? <Skeleton /> : (
        <FlatList
          data={shown}
          keyExtractor={(c) => String(c.conversationId)}
          contentContainerStyle={{ paddingHorizontal: 14, paddingBottom: 110 + (inTab ? 0 : insets.bottom), flexGrow: 1 }}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} colors={[C.accent]} />}
          ItemSeparatorComponent={() => <View style={{ height: 8 }} />}
          ListEmptyComponent={list && <EmptyChats searching={!!find || filter !== "all"} onNew={() => setPicker(true)} />}
          renderItem={({ item: c }) => <Row c={c} me={user?.userId} onPress={() => open(c)} />}
        />
      )}

      {/* New chat */}
      <Tap onPress={() => setPicker(true)} style={[st.fab, { bottom: 22 + (inTab ? 0 : insets.bottom) }]} scale={0.9} accessibilityRole="button" accessibilityLabel="New message">
        <LinearGradient colors={GRADIENT} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={st.fabInner}>
          <Ionicons name="chatbubble-ellipses" size={24} color="#fff" />
        </LinearGradient>
      </Tap>

      <NewChat visible={picker} list={list} onClose={() => setPicker(false)} onStarted={started} />
    </View>
  );
}

function Row({ c, me, onPress }) {
  const hot = c.unreadCount > 0;
  const other = !c.isGroup ? (c.members || []).find((m) => String(m.userId) !== String(me)) : null;
  const mine = c.lastMessageSenderId && String(c.lastMessageSenderId) === String(me);
  const preview = c.lastMessagePreview || c.subtitle || (c.isGroup ? `${c.memberCount || 0} members` : "Say hello 👋");
  return (
    <Tap onPress={onPress} scale={0.98} style={[st.row, hot && st.rowHot]} accessibilityRole="button" accessibilityLabel={`${c.title}${hot ? `, ${c.unreadCount} unread` : ""}`}>
      <ChatAvatar name={c.title} userId={c.otherUserId} hasPhoto={c.hasPhoto} group={c.isGroup} online={other?.isOnline} size={52} />
      <View style={{ flex: 1, marginLeft: 13 }}>
        <View style={{ flexDirection: "row", alignItems: "center" }}>
          <Text style={[st.rowTitle, hot && { fontWeight: "800" }]} numberOfLines={1}>{c.title}</Text>
          <Text style={[st.rowTime, hot && { color: C.accent, fontWeight: "800" }]}>{when(c.lastMessageOn)}</Text>
        </View>
        <View style={{ flexDirection: "row", alignItems: "center", marginTop: 3 }}>
          {mine && <Ionicons name="checkmark-done" size={15} color={C.ink2} style={{ marginRight: 3 }} />}
          <Text style={[st.rowPreview, hot && { color: C.ink, fontWeight: "600" }]} numberOfLines={1}>
            {mine ? "You: " : ""}{preview}
          </Text>
          {hot && (
            <LinearGradient colors={GRADIENT} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={st.badge}>
              <Text style={st.badgeText}>{c.unreadCount > 99 ? "99+" : c.unreadCount}</Text>
            </LinearGradient>
          )}
        </View>
      </View>
    </Tap>
  );
}

function Skeleton() {
  return (
    <View style={{ paddingHorizontal: 14 }}>
      {[0, 1, 2, 3, 4].map((i) => (
        <View key={i} style={[st.row, { marginBottom: 8 }]}>
          <Pulse style={{ width: 52, height: 52, borderRadius: 26 }} />
          <View style={{ flex: 1, marginLeft: 13, gap: 8 }}>
            <Pulse style={{ width: "55%", height: 14, borderRadius: 7 }} />
            <Pulse style={{ width: "80%", height: 12, borderRadius: 6 }} />
          </View>
        </View>
      ))}
    </View>
  );
}

function EmptyChats({ searching, onNew }) {
  return (
    <View style={{ alignItems: "center", paddingTop: 60, paddingHorizontal: 30 }}>
      <View style={st.emptyIcon}>
        <Ionicons name={searching ? "search" : "chatbubbles-outline"} size={38} color={C.accent} />
      </View>
      <Text style={st.emptyTitle}>{searching ? "No chats found" : "No conversations yet"}</Text>
      <Text style={st.emptyText}>{searching ? "Try another name or filter." : "Message a colleague to get started. Your chats will appear here."}</Text>
      {!searching && (
        <Tap onPress={onNew} style={{ marginTop: 20 }} accessibilityRole="button">
          <LinearGradient colors={GRADIENT} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={st.emptyBtn}>
            <Ionicons name="add" size={20} color="#fff" />
            <Text style={{ color: "#fff", fontWeight: "800", fontSize: 15.5, marginLeft: 6 }}>Start a chat</Text>
          </LinearGradient>
        </Tap>
      )}
    </View>
  );
}

/** "New message": a sheet that slides up with a search and the company directory, online people first. */
function NewChat({ visible, list, onClose, onStarted }) {
  const insets = useSafeAreaInsets();
  const [q, setQ] = useState("");
  const [people, setPeople] = useState(null);
  const [busy, setBusy] = useState(null);
  const [problem, setProblem] = useState("");
  const anim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (!visible) return;
    setQ(""); setPeople(null); setProblem("");
    anim.setValue(0);
    const f = requestAnimationFrame(() => Animated.timing(anim, { toValue: 1, duration: 260, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start());
    return () => cancelAnimationFrame(f);
  }, [visible, anim]);

  useEffect(() => {
    if (!visible) return undefined;
    let live = true;
    const t = setTimeout(() => {
      get("/Chat/directory", { search: q }).then((r) => live && setPeople(r || [])).catch((e) => { if (live) { setPeople([]); setProblem(e.message); } });
    }, 250);
    return () => { live = false; clearTimeout(t); };
  }, [visible, q]);

  const sorted = useMemo(() => [...(people || [])].sort((a, b) => (b.isOnline ? 1 : 0) - (a.isOnline ? 1 : 0) || a.name.localeCompare(b.name)).slice(0, 50), [people]);

  const start = async (p) => {
    setBusy(p.userId); setProblem("");
    try {
      const have = (list || []).find((c) => !c.isGroup && String(c.otherUserId) === String(p.userId));
      const conv = have || (await post(`/Chat/direct/${p.userId}`));
      onStarted(conv, p.name);
    } catch (e) { setProblem(e.message); } finally { setBusy(null); }
  };

  if (!visible) return null;
  const lift = anim.interpolate({ inputRange: [0, 1], outputRange: [700, 0] });
  return (
    <Modal transparent visible animationType="none" statusBarTranslucent onRequestClose={onClose}>
      <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: "rgba(6,26,21,0.55)", opacity: anim }]}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} accessibilityLabel="Close" />
      </Animated.View>
      <View style={{ flex: 1, justifyContent: "flex-end" }} pointerEvents="box-none">
        <Animated.View style={[st.sheet, { paddingBottom: insets.bottom + 8, top: insets.top + 40, transform: [{ translateY: lift }] }]}>
          <View style={st.grabber} />
          <View style={{ flexDirection: "row", alignItems: "center", paddingHorizontal: 20, marginBottom: 12 }}>
            <Text style={{ flex: 1, fontSize: 21, fontWeight: "800", color: C.ink, letterSpacing: -0.3 }}>New message</Text>
            <Tap onPress={onClose} style={st.closeBtn} accessibilityRole="button" accessibilityLabel="Close"><Ionicons name="close" size={20} color={C.ink2} /></Tap>
          </View>
          <View style={[st.search, st.searchLight]}>
            <Ionicons name="search" size={18} color={C.ink2} />
            <TextInput value={q} onChangeText={setQ} placeholder="Name, code or email" placeholderTextColor={C.ink2} style={[st.searchInput, { color: C.ink }]} autoFocus={false} accessibilityLabel="Search people" />
          </View>
          {!!problem && <Text style={{ color: C.red, paddingHorizontal: 20, marginBottom: 6 }}>{problem}</Text>}
          {!people ? <ActivityIndicator style={{ marginTop: 30 }} color={C.accent} /> : (
            <FlatList
              data={sorted}
              keyExtractor={(p) => String(p.userId)}
              keyboardShouldPersistTaps="handled"
              contentContainerStyle={{ paddingHorizontal: 12, paddingBottom: 12 }}
              ListEmptyComponent={<Text style={{ textAlign: "center", color: C.ink2, marginTop: 30 }}>No one found.</Text>}
              renderItem={({ item: p }) => (
                <Tap onPress={() => start(p)} disabled={!!busy} style={[st.person, busy && busy !== p.userId && { opacity: 0.45 }]} accessibilityRole="button" accessibilityLabel={`Message ${p.name}`}>
                  <ChatAvatar name={p.name} userId={p.userId} hasPhoto={p.hasPhoto} online={p.isOnline} size={46} />
                  <View style={{ flex: 1, marginLeft: 12 }}>
                    <Text style={{ fontSize: 15.5, fontWeight: "700", color: C.ink }} numberOfLines={1}>{p.name}</Text>
                    <Text style={{ fontSize: 13, color: C.ink2, marginTop: 1 }} numberOfLines={1}>
                      {p.isOnline ? <Text style={{ color: "#16a34a", fontWeight: "700" }}>Online · </Text> : null}
                      {[p.designationName, p.departmentName].filter(Boolean).join(" · ") || p.email || ""}
                    </Text>
                  </View>
                  {busy === p.userId ? <ActivityIndicator color={C.accent} /> : <Ionicons name="chatbubble-outline" size={20} color={C.accent} />}
                </Tap>
              )}
            />
          )}
        </Animated.View>
      </View>
    </Modal>
  );
}

const st = StyleSheet.create({
  head: { paddingHorizontal: 14, paddingBottom: 16, borderBottomLeftRadius: 26, borderBottomRightRadius: 26 },
  headRow: { flexDirection: "row", alignItems: "center", marginBottom: 14 },
  headBtn: { width: 42, height: 42, borderRadius: 21, backgroundColor: "rgba(255,255,255,0.12)", alignItems: "center", justifyContent: "center" },
  headTitle: { color: "#fff", fontSize: 24, fontWeight: "800", letterSpacing: -0.4 },
  headSub: { color: "#a9c7bb", fontSize: 13, marginTop: 1, fontWeight: "600" },
  search: { flexDirection: "row", alignItems: "center", height: 46, borderRadius: 16, paddingHorizontal: 14, backgroundColor: "rgba(255,255,255,0.12)", borderWidth: 1, borderColor: "rgba(255,255,255,0.14)" },
  searchLight: { backgroundColor: C.bg, borderColor: C.line, marginHorizontal: 16, marginBottom: 10 },
  searchInput: { flex: 1, marginLeft: 10, color: "#fff", fontSize: 15.5, paddingVertical: 0 },

  filters: { flexDirection: "row", gap: 8, paddingHorizontal: 16, paddingTop: 14, paddingBottom: 12 },
  chip: { paddingHorizontal: 16, height: 36, borderRadius: 18, justifyContent: "center", backgroundColor: C.card, borderWidth: 1, borderColor: C.line },
  chipOn: { backgroundColor: C.accent, borderColor: C.accent },
  chipText: { fontSize: 14, fontWeight: "700", color: C.ink2 },

  row: { flexDirection: "row", alignItems: "center", backgroundColor: C.card, borderRadius: 20, paddingHorizontal: 14, paddingVertical: 12, borderWidth: 1, borderColor: C.line },
  rowHot: { borderColor: "rgba(29,115,86,0.28)", elevation: 3, shadowColor: "#0b2e26", shadowOpacity: 0.08, shadowRadius: 10, shadowOffset: { width: 0, height: 4 } },
  rowTitle: { flex: 1, fontSize: 16, fontWeight: "700", color: C.ink, marginRight: 8 },
  rowTime: { fontSize: 12.5, color: C.ink2, fontWeight: "600" },
  rowPreview: { flex: 1, fontSize: 14, color: C.ink2 },
  badge: { minWidth: 22, height: 22, borderRadius: 11, paddingHorizontal: 6, alignItems: "center", justifyContent: "center", marginLeft: 8 },
  badgeText: { color: "#fff", fontSize: 12, fontWeight: "800" },

  fab: { position: "absolute", right: 20, borderRadius: 30, elevation: 10, shadowColor: "#0b2e26", shadowOpacity: 0.3, shadowRadius: 14, shadowOffset: { width: 0, height: 6 } },
  fabInner: { width: 60, height: 60, borderRadius: 30, alignItems: "center", justifyContent: "center", borderWidth: 2, borderColor: "rgba(212,176,106,0.7)" },

  emptyIcon: { width: 88, height: 88, borderRadius: 44, backgroundColor: C.accentSoft, alignItems: "center", justifyContent: "center", borderWidth: 1.5, borderColor: "rgba(29,115,86,0.2)" },
  emptyTitle: { fontSize: 19, fontWeight: "800", color: C.ink, marginTop: 18 },
  emptyText: { fontSize: 14.5, color: C.ink2, textAlign: "center", marginTop: 6, lineHeight: 21 },
  emptyBtn: { flexDirection: "row", alignItems: "center", paddingHorizontal: 22, height: 50, borderRadius: 16 },

  sheet: { position: "absolute", left: 0, right: 0, bottom: 0, backgroundColor: C.card, borderTopLeftRadius: 28, borderTopRightRadius: 28, paddingTop: 10, elevation: 24 },
  grabber: { alignSelf: "center", width: 44, height: 5, borderRadius: 3, backgroundColor: C.line, marginBottom: 12 },
  closeBtn: { width: 36, height: 36, borderRadius: 18, backgroundColor: C.bg, alignItems: "center", justifyContent: "center" },
  person: { flexDirection: "row", alignItems: "center", paddingHorizontal: 10, paddingVertical: 10, borderRadius: 16 },
});
