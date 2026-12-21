import React, { useCallback, useEffect, useRef, useState } from "react";
import { Text, View } from "react-native";
import { router, useFocusEffect } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { get, post } from "../../src/lib/api";
import { formatDate } from "../../src/lib/format";
import { Button, C, Card, Empty, ErrorBox, Loading, Screen, s, Tap } from "../../src/components/ui";
import { SearchBox, Sheet } from "../../src/components/kit";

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

const when = (iso) => {
  if (!iso) return "";
  const d = new Date(iso);
  const now = new Date();
  return d.toDateString() === now.toDateString() ? d.toTimeString().slice(0, 5) : formatDate(iso);
};

export const initials = (name) => (name || "?").split(" ").filter(Boolean).map((w) => w[0]).slice(0, 2).join("").toUpperCase();

export function Avatar({ name, group, size = 42 }) {
  return (
    <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: group ? C.blueSoft : C.accentSoft, alignItems: "center", justifyContent: "center" }}>
      {group ? <Ionicons name="people" size={size / 2} color={C.blue} /> : <Text style={{ color: C.accent, fontWeight: "700" }}>{initials(name)}</Text>}
    </View>
  );
}

/** Chat, like the website. The app checks for new messages every few seconds while it is open. */
export default function Chats() {
  const [list, setList] = useState(null);
  const [error, setError] = useState("");
  const [picker, setPicker] = useState(false);
  const [q, setQ] = useState("");
  const [people, setPeople] = useState(null);
  const [busy, setBusy] = useState(0);

  const load = useCallback(async () => {
    try {
      const rows = await get("/Chat/conversations");
      setList([...(rows || [])].sort((a, b) => new Date(b.lastMessageOn || 0) - new Date(a.lastMessageOn || 0)));
      setError("");
    } catch (e) { setError(e.message); }
  }, []);
  usePoll(load, 10000);

  useEffect(() => {
    if (!picker) return;
    let live = true;
    get("/Chat/directory", { search: q }).then((r) => live && setPeople(r || [])).catch(() => live && setPeople([]));
    return () => { live = false; };
  }, [picker, q]);

  const start = async (p) => {
    setBusy(p.userId);
    try {
      const have = (list || []).find((c) => !c.isGroup && c.otherUserId === p.userId);
      const conv = have || (await post(`/Chat/direct/${p.userId}`));
      setPicker(false);
      router.push({ pathname: "/chat/[id]", params: { id: conv.conversationId, title: conv.title || p.name } });
    } catch (e) { setError(e.message); setPicker(false); } finally { setBusy(0); }
  };

  return (
    <Screen onRefresh={load} refreshing={false}>
      <Button title="New chat" onPress={() => { setPeople(null); setQ(""); setPicker(true); }} style={{ marginBottom: 12 }} />
      {!!error && <ErrorBox message={error} onRetry={load} />}
      {!list && !error && <Loading />}
      {list && (
        <Card>
          {list.length === 0 && <Empty text="No chats yet. Tap New chat to message a colleague." />}
          {list.map((c, i) => (
            <Tap key={c.conversationId} onPress={() => router.push({ pathname: "/chat/[id]", params: { id: c.conversationId, title: c.title } })} accessibilityRole="button"
              style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", paddingVertical: 10, borderTopWidth: i ? 1 : 0, borderTopColor: C.line, opacity: pressed ? 0.6 : 1 })}>
              <Avatar name={c.title} group={c.isGroup} />
              <View style={{ flex: 1, marginLeft: 12, paddingRight: 8 }}>
                <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
                  <Text style={[s.body, { fontWeight: c.unreadCount ? "800" : "600", flex: 1 }]} numberOfLines={1}>{c.title}</Text>
                  <Text style={s.muted}>{when(c.lastMessageOn)}</Text>
                </View>
                <View style={{ flexDirection: "row", alignItems: "center" }}>
                  <Text style={[s.muted, { flex: 1 }]} numberOfLines={1}>{c.lastMessagePreview || c.subtitle || ""}</Text>
                  {c.unreadCount > 0 && (
                    <View style={{ backgroundColor: C.accent, borderRadius: 10, minWidth: 20, paddingHorizontal: 6, alignItems: "center", marginLeft: 6 }}>
                      <Text style={{ color: "#fff", fontSize: 12, fontWeight: "700" }}>{c.unreadCount}</Text>
                    </View>
                  )}
                </View>
              </View>
            </Tap>
          ))}
        </Card>
      )}

      <Sheet visible={picker} onClose={() => setPicker(false)} title="New chat" subtitle="Find a colleague">
        <SearchBox value={q} onChange={setQ} placeholder="Name, code or email" delay={250} />
        {!people && <Loading />}
        {people && people.length === 0 && <Empty text="No one found." />}
        {(people || []).slice(0, 30).map((p) => (
          <Tap key={p.userId} onPress={() => start(p)} disabled={!!busy} accessibilityRole="button" style={{ flexDirection: "row", alignItems: "center", paddingVertical: 8, opacity: busy && busy !== p.userId ? 0.5 : 1 }}>
            <Avatar name={p.name} size={36} />
            <View style={{ flex: 1, marginLeft: 10 }}>
              <Text style={[s.body, { fontWeight: "600" }]}>{p.name}{p.isOnline ? <Text style={{ color: C.accent }}>  ●</Text> : null}</Text>
              <Text style={s.muted} numberOfLines={1}>{[p.designationName, p.departmentName].filter(Boolean).join(" · ")}</Text>
            </View>
          </Tap>
        ))}
        <Button title="Close" variant="ghost" onPress={() => setPicker(false)} style={{ marginTop: 10 }} />
      </Sheet>
    </Screen>
  );
}
