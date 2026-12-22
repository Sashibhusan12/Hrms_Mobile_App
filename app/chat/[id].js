import React, { useCallback, useLayoutEffect, useRef, useState } from "react";
import { ActivityIndicator, FlatList, Image, KeyboardAvoidingView, Platform, Text, TextInput, View } from "react-native";
import { Alert } from "../../src/components/AlertHost";
import { useLocalSearchParams, useNavigation } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import * as Sharing from "expo-sharing";
import { Directory, File, Paths } from "expo-file-system";
import { authHeaders, del, fileUrl, get, post } from "../../src/lib/api";
import { useSession } from "../../src/lib/session";
import { formatDate } from "../../src/lib/format";
import { C, ErrorBox, s, Tap } from "../../src/components/ui";
import { usePoll } from "./index";

const time = (iso) => (iso ? new Date(iso).toTimeString().slice(0, 5) : "");
const newId = () => `m${Date.now()}${Math.random().toString(36).slice(2, 8)}`;

/** Newest first, no duplicates; a sent copy replaces its waiting one (same clientId). */
function merge(old, incoming) {
  const byId = new Map();
  const waiting = old.filter((m) => m.pending);
  [...old.filter((m) => !m.pending), ...incoming].forEach((m) => byId.set(m.messageId, { ...byId.get(m.messageId), ...m }));
  const sent = new Set([...byId.values()].map((m) => m.clientId).filter(Boolean));
  return [...waiting.filter((m) => !sent.has(m.clientId)), ...byId.values()].sort((a, b) => new Date(b.createdOn) - new Date(a.createdOn));
}

async function openAttachment(a) {
  try {
    const dir = new Directory(Paths.cache, "chat");
    if (!dir.exists) dir.create();
    const target = new File(dir, `${a.attachmentId}-${(a.fileName || "file").replace(/[\\/:*?"<>|]+/g, "_")}`);
    if (target.exists) target.delete();
    const f = await File.downloadFileAsync(fileUrl(`/Chat/files/${a.attachmentId}?download=true`), target, { headers: authHeaders() });
    await Sharing.shareAsync(f.uri, { mimeType: a.contentType || undefined, dialogTitle: a.fileName });
  } catch (e) {
    Alert.alert("Could not open the file", e?.message || "Please try again.");
  }
}

function Bubble({ m, mine, group, onLong }) {
  if (m.kind === "system") return <Text style={[s.muted, { textAlign: "center", marginVertical: 6 }]}>{m.body}</Text>;
  const a = m.attachment;
  return (
    <Tap onLongPress={onLong} delayLongPress={400} style={{ alignSelf: mine ? "flex-end" : "flex-start", maxWidth: "82%", marginVertical: 3 }}>
      <View style={{ backgroundColor: mine ? C.accent : C.card, borderRadius: 14, padding: 10, borderWidth: mine ? 0 : 1, borderColor: C.line, opacity: m.pending ? 0.6 : 1 }}>
        {group && !mine && <Text style={{ color: C.blue, fontWeight: "700", fontSize: 12, marginBottom: 2 }}>{m.senderName}</Text>}
        {m.isDeleted ? <Text style={{ fontStyle: "italic", color: mine ? "#e6f2ec" : C.ink2 }}>Message deleted</Text> : (
          <>
            {a && a.isImage && (
              <Tap onPress={() => openAttachment(a)}>
                <Image source={{ uri: fileUrl(`/Chat/files/${a.attachmentId}`), headers: authHeaders() }} style={{ width: 220, height: 160, borderRadius: 10, marginBottom: m.body ? 6 : 0, backgroundColor: C.bg }} resizeMode="cover" accessibilityLabel={a.fileName} />
              </Tap>
            )}
            {a && !a.isImage && (
              <Tap onPress={() => openAttachment(a)} style={{ flexDirection: "row", alignItems: "center", marginBottom: m.body ? 6 : 0 }} accessibilityRole="button">
                <Ionicons name="document-attach" size={20} color={mine ? "#fff" : C.accent} />
                <Text style={{ marginLeft: 6, color: mine ? "#fff" : C.accent, fontWeight: "600", flexShrink: 1 }} numberOfLines={2}>{a.fileName}</Text>
              </Tap>
            )}
            {!!m.body && <Text style={{ color: mine ? "#fff" : C.ink, fontSize: 15 }}>{m.body}</Text>}
          </>
        )}
        <Text style={{ fontSize: 11, color: mine ? "#d3e9de" : C.ink2, alignSelf: "flex-end", marginTop: 3 }}>{m.pending ? "Sending…" : m.failed ? "Not sent" : time(m.createdOn)}</Text>
      </View>
    </Tap>
  );
}

export default function Thread() {
  const { id, title } = useLocalSearchParams();
  const { user } = useSession();
  const nav = useNavigation();
  const [msgs, setMsgs] = useState([]);
  const [ready, setReady] = useState(false);
  const [conv, setConv] = useState(null);
  const [text, setText] = useState("");
  const [error, setError] = useState("");
  const [older, setOlder] = useState({ busy: false, done: false });
  const lastRead = useRef("");

  useLayoutEffect(() => { nav.setOptions({ title: conv?.title || title || "Chat" }); }, [nav, conv?.title, title]);

  const markRead = useCallback((list) => {
    const newest = list.find((m) => !m.pending);
    if (newest && newest.messageId !== lastRead.current && String(newest.senderUserId) !== String(user.userId)) {
      lastRead.current = newest.messageId;
      post(`/Chat/conversations/${id}/read`).catch(() => {});
    }
  }, [id, user.userId]);

  const load = useCallback(async () => {
    try {
      const [rows, c] = await Promise.all([get(`/Chat/conversations/${id}/messages`, { take: 50 }), conv ? null : get(`/Chat/conversations/${id}`).catch(() => null)]);
      if (c) setConv(c);
      setMsgs((old) => { const next = merge(old, rows || []); markRead(next); return next; });
      if (!ready && (rows || []).length < 50) setOlder((o) => ({ ...o, done: true }));
      setReady(true);
      setError("");
    } catch (e) { setError(e.message); setReady(true); }
  }, [id, conv, ready, markRead]);
  usePoll(load, 4000);

  const loadOlder = async () => {
    if (older.busy || older.done || !msgs.length) return;
    const oldest = [...msgs].reverse().find((m) => !m.pending);
    if (!oldest) return;
    setOlder({ busy: true, done: false });
    try {
      const rows = await get(`/Chat/conversations/${id}/messages`, { before: oldest.createdOn, take: 50 });
      setMsgs((old) => merge(old, rows || []));
      setOlder({ busy: false, done: (rows || []).length < 50 });
    } catch { setOlder({ busy: false, done: false }); }
  };

  const send = async () => {
    const body = text.trim();
    if (!body) return;
    const clientId = newId();
    const temp = { messageId: clientId, clientId, body, kind: "text", senderUserId: user.userId, senderName: user.name, createdOn: new Date().toISOString(), pending: true };
    setMsgs((old) => [temp, ...old]);
    setText("");
    try {
      const saved = await post(`/Chat/conversations/${id}/messages`, { body, clientId });
      setMsgs((old) => merge(old.filter((m) => m.messageId !== clientId), [saved]));
    } catch (e) {
      setMsgs((old) => old.map((m) => (m.messageId === clientId ? { ...m, pending: false, failed: true } : m)));
      setError(e.message);
    }
  };

  const remove = (m) => {
    if (String(m.senderUserId) !== String(user.userId) || m.isDeleted || m.pending || m.failed) return;
    Alert.alert("Delete this message?", "It will show as deleted for everyone.", [
      { text: "Keep", style: "cancel" },
      { text: "Delete", style: "destructive", onPress: () => del(`/Chat/messages/${m.messageId}`).then(load).catch((e) => setError(e.message)) },
    ]);
  };

  const group = !!conv?.isGroup;
  const withDays = [];
  msgs.forEach((m, i) => {
    withDays.push({ key: m.messageId, m });
    const next = msgs[i + 1];
    const day = new Date(m.createdOn).toDateString();
    if (!next || new Date(next.createdOn).toDateString() !== day) withDays.push({ key: `d${day}`, day: m.createdOn });
  });

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: C.bg }} behavior={Platform.OS === "ios" ? "padding" : undefined} keyboardVerticalOffset={90}>
      {!!error && <View style={{ padding: 10 }}><ErrorBox message={error} onRetry={load} /></View>}
      {!ready ? <ActivityIndicator style={{ marginTop: 30 }} color={C.accent} /> : (
        <FlatList
          inverted
          data={withDays}
          keyExtractor={(x) => x.key}
          contentContainerStyle={{ padding: 12 }}
          onEndReached={loadOlder}
          onEndReachedThreshold={0.3}
          ListFooterComponent={older.busy ? <ActivityIndicator color={C.accent} /> : null}
          ListEmptyComponent={<Text style={[s.muted, { textAlign: "center", marginTop: 20, transform: [{ scaleY: -1 }] }]}>No messages yet. Say hello.</Text>}
          renderItem={({ item }) => item.day
            ? <Text style={[s.muted, { textAlign: "center", marginVertical: 8, fontWeight: "600" }]}>{formatDate(item.day)}</Text>
            : <Bubble m={item.m} mine={String(item.m.senderUserId) === String(user.userId)} group={group} onLong={() => remove(item.m)} />}
        />
      )}
      <View style={{ flexDirection: "row", alignItems: "flex-end", padding: 8, backgroundColor: C.card, borderTopWidth: 1, borderTopColor: C.line }}>
        <TextInput value={text} onChangeText={setText} placeholder="Message" placeholderTextColor={C.ink2} multiline maxLength={4000} accessibilityLabel="Message"
          style={{ flex: 1, maxHeight: 120, backgroundColor: C.bg, borderRadius: 20, paddingHorizontal: 14, paddingVertical: 9, color: C.ink, fontSize: 15 }} />
        <Tap onPress={send} disabled={!text.trim()} accessibilityLabel="Send" style={{ marginLeft: 8, width: 42, height: 42, borderRadius: 21, backgroundColor: text.trim() ? C.accent : C.line, alignItems: "center", justifyContent: "center" }}>
          <Ionicons name="send" size={19} color="#fff" />
        </Tap>
      </View>
    </KeyboardAvoidingView>
  );
}
