import React, { useCallback, useEffect, useRef, useState } from "react";
import { ActivityIndicator, BackHandler, FlatList, Image, Keyboard, KeyboardAvoidingView, StyleSheet, Text, TextInput, View, useWindowDimensions } from "react-native";
import { useCompanyLogo } from "../../src/lib/companyLogo";
import { Alert } from "../../src/components/AlertHost";
import { router, Stack, useLocalSearchParams } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import * as Sharing from "expo-sharing";
import { Directory, File, Paths } from "expo-file-system";
import { authHeaders, del, fileUrl, get, post } from "../../src/lib/api";
import { useSession } from "../../src/lib/session";
import { C, GRADIENT, Tap } from "../../src/components/ui";
import ChatAvatar from "../../src/components/chat/ChatAvatar";
import EmojiPanel from "../../src/components/chat/EmojiPanel";
import AttachSheet, { pickChatFile } from "../../src/components/chat/AttachSheet";
import { filePart, photoFileAsync, postForm } from "../../src/lib/leaveProfileApi";
import { usePoll } from "./index";

/** A picture sent in chat: downloaded with the login token (an <Image> cannot send it reliably). */
function ChatImage({ a, style }) {
  const [uri, setUri] = useState(a.localUri || null);
  useEffect(() => {
    if (a.localUri) return undefined;
    let live = true;
    photoFileAsync(`/api/Chat/files/${a.attachmentId}`).then((u) => { if (live) setUri(u); });
    return () => { live = false; };
  }, [a.attachmentId, a.localUri]);
  if (!uri) {
    return (
      <View style={[style, { alignItems: "center", justifyContent: "center" }]}>
        <ActivityIndicator color={C.accent} />
      </View>
    );
  }
  return <Image source={{ uri }} style={style} resizeMode="cover" accessibilityLabel={a.fileName} />;
}

const pad = (n) => String(n).padStart(2, "0");
const time = (iso) => { if (!iso) return ""; const d = new Date(iso); return `${pad(d.getHours())}:${pad(d.getMinutes())}`; };
const newId = () => `m${Date.now()}${Math.random().toString(36).slice(2, 8)}`;
const DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const MINE = ["#1f7a5b", "#145040"];
const RUN_MS = 5 * 60 * 1000; // messages from one person within 5 minutes sit together

/** Today · Yesterday · Monday (this week) · 12 Dec 2026. */
function dayLabel(iso) {
  const d = new Date(iso);
  const now = new Date();
  const start = (x) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime();
  const days = Math.round((start(now) - start(d)) / 86400000);
  if (days <= 0) return "Today";
  if (days === 1) return "Yesterday";
  if (days < 7) return DAYS[d.getDay()];
  return `${d.getDate()} ${MONTHS[d.getMonth()]} ${d.getFullYear()}`;
}

/** Newest first, no duplicates; a sent copy replaces its waiting one (same clientId). */
function merge(old, incoming) {
  const byId = new Map();
  const waiting = old.filter((m) => m.pending || m.failed);
  [...old.filter((m) => !m.pending && !m.failed), ...incoming].forEach((m) => byId.set(m.messageId, { ...byId.get(m.messageId), ...m }));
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

const sizeText = (b) => (!b ? "" : b < 1024 * 1024 ? `${Math.max(1, Math.round(b / 1024))} KB` : `${(b / 1024 / 1024).toFixed(1)} MB`);

/** One chat bubble. `top` / `bottom`: first / last of a run from the same person (rounder corners, name, avatar). */
function Bubble({ m, mine, group, top, bottom, read, senderHasPhoto, onLong, onRetry }) {
  if (m.kind === "system") {
    return <View style={st.systemWrap}><Text style={st.systemText}>{m.body}</Text></View>;
  }
  const a = m.attachment;
  // Round everywhere except the speaker's side: a small "tail" corner at the bottom, and a small top corner
  // when the bubble follows another from the same person, so a run reads as one block.
  const shape = mine
    ? { borderRadius: 20, borderTopRightRadius: top ? 20 : 6, borderBottomRightRadius: 6 }
    : { borderRadius: 20, borderTopLeftRadius: top ? 20 : 6, borderBottomLeftRadius: 6 };
  const metaColor = mine ? "rgba(255,255,255,0.75)" : C.ink2;

  const content = (
    <>
      {group && !mine && top && <Text style={st.sender} numberOfLines={1}>{m.senderName}</Text>}
      {m.isDeleted ? (
        <View style={{ flexDirection: "row", alignItems: "center" }}>
          <Ionicons name="ban-outline" size={15} color={metaColor} />
          <Text style={{ fontStyle: "italic", color: metaColor, marginLeft: 6, fontSize: 14.5 }}>This message was deleted</Text>
        </View>
      ) : (
        <>
          {a && a.isImage && (
            <Tap onPress={a.attachmentId ? () => openAttachment(a) : undefined} scale={0.98} style={{ marginBottom: m.body ? 6 : 0 }}>
              <ChatImage a={a} style={st.image} />
            </Tap>
          )}
          {a && !a.isImage && (
            <Tap onPress={a.attachmentId ? () => openAttachment(a) : undefined} scale={0.98} style={[st.file, mine && { backgroundColor: "rgba(255,255,255,0.14)" }]} accessibilityRole="button" accessibilityLabel={`Open ${a.fileName}`}>
              <View style={[st.fileIcon, mine && { backgroundColor: "rgba(255,255,255,0.2)" }]}>
                <Ionicons name="document-text" size={20} color={mine ? "#fff" : C.accent} />
              </View>
              <View style={{ flexShrink: 1, marginLeft: 10 }}>
                <Text style={{ color: mine ? "#fff" : C.ink, fontWeight: "700", fontSize: 14 }} numberOfLines={2}>{a.fileName}</Text>
                <Text style={{ color: metaColor, fontSize: 12, marginTop: 1 }}>{sizeText(a.sizeBytes) || "File"}{a.attachmentId ? " · Tap to open" : m.pending ? " · Uploading…" : ""}</Text>
              </View>
            </Tap>
          )}
          {!!m.body && <Text style={[st.body, mine && { color: "#fff" }]}>{m.body}</Text>}
        </>
      )}
      <View style={st.meta}>
        {m.failed ? (
          <>
            <Ionicons name="alert-circle" size={14} color="#ffd2cf" />
            <Text style={{ color: "#ffd2cf", fontSize: 11.5, fontWeight: "700", marginLeft: 3 }}>Not sent · Tap to retry</Text>
          </>
        ) : (
          <>
            <Text style={{ fontSize: 11.5, color: metaColor }}>{m.pending ? "Sending" : time(m.createdOn)}</Text>
            {mine && !m.isDeleted && (
              <Ionicons name={m.pending ? "time-outline" : read ? "checkmark-done" : "checkmark"} size={15}
                color={read ? C.goldLight : metaColor} style={{ marginLeft: 3 }} accessibilityLabel={m.pending ? "Sending" : read ? "Read" : "Sent"} />
            )}
          </>
        )}
      </View>
    </>
  );

  return (
    <View style={[st.line, { justifyContent: mine ? "flex-end" : "flex-start", marginTop: top ? 8 : 2 }]}>
      {group && !mine && (
        <View style={{ width: 34 }}>
          {bottom && <ChatAvatar name={m.senderName} userId={m.senderUserId} hasPhoto={senderHasPhoto} size={28} />}
        </View>
      )}
      <View style={{ maxWidth: "80%" }}>
        <Tap onLongPress={onLong} delayLongPress={350} onPress={m.failed ? onRetry : undefined} scale={0.98} haptic={!!m.failed}
          accessibilityHint={mine ? "Long press to delete" : undefined}>
          {mine ? (
            <LinearGradient colors={MINE} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={[st.bubble, shape, m.failed && { opacity: 0.85 }, m.pending && { opacity: 0.75 }]}>
              {content}
            </LinearGradient>
          ) : (
            <View style={[st.bubble, st.theirs, shape]}>{content}</View>
          )}
        </Tap>
      </View>
    </View>
  );
}

/** Keyboard open → the bottom safe-area gap is not needed under the message box. */
function useKeyboardOpen() {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    const a = Keyboard.addListener("keyboardDidShow", () => setOpen(true));
    const b = Keyboard.addListener("keyboardDidHide", () => setOpen(false));
    return () => { a.remove(); b.remove(); };
  }, []);
  return open;
}

export default function Thread() {
  const { id, title } = useLocalSearchParams();
  const { user } = useSession();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const logo = useCompanyLogo();
  const keyboard = useKeyboardOpen();
  const [msgs, setMsgs] = useState([]);
  const [ready, setReady] = useState(false);
  const [conv, setConv] = useState(null);
  const [text, setText] = useState("");
  const [error, setError] = useState("");
  const [older, setOlder] = useState({ busy: false, done: false });
  const lastRead = useRef("");
  const me = String(user?.userId);

  const markRead = useCallback((list) => {
    const newest = list.find((m) => !m.pending && !m.failed);
    if (newest && newest.messageId !== lastRead.current && String(newest.senderUserId) !== me) {
      lastRead.current = newest.messageId;
      post(`/Chat/conversations/${id}/read`).catch(() => {});
    }
  }, [id, me]);

  const load = useCallback(async () => {
    try {
      // The conversation comes along each time: online status and how far the others have read.
      const [rows, c] = await Promise.all([get(`/Chat/conversations/${id}/messages`, { take: 50 }), get(`/Chat/conversations/${id}`).catch(() => null)]);
      if (c) setConv(c);
      setMsgs((old) => { const next = merge(old, rows || []); markRead(next); return next; });
      if (!ready && (rows || []).length < 50) setOlder((o) => ({ ...o, done: true }));
      setReady(true);
      setError("");
    } catch (e) { setError(e.message); setReady(true); }
  }, [id, ready, markRead]);
  usePoll(load, 4000);

  const loadOlder = async () => {
    if (older.busy || older.done || !msgs.length) return;
    const oldest = [...msgs].reverse().find((m) => !m.pending && !m.failed);
    if (!oldest) return;
    setOlder({ busy: true, done: false });
    try {
      const rows = await get(`/Chat/conversations/${id}/messages`, { before: oldest.createdOn, take: 50 });
      setMsgs((old) => merge(old, rows || []));
      setOlder({ busy: false, done: (rows || []).length < 50 });
    } catch { setOlder({ busy: false, done: false }); }
  };

  const deliver = async (body, clientId) => {
    try {
      const saved = await post(`/Chat/conversations/${id}/messages`, { body, clientId });
      setMsgs((old) => merge(old.filter((m) => m.messageId !== clientId), [saved]));
    } catch (e) {
      setMsgs((old) => old.map((m) => (m.messageId === clientId ? { ...m, pending: false, failed: true } : m)));
      setError(e.message);
    }
  };

  const send = () => {
    const body = text.trim();
    if (!body) return;
    const clientId = newId();
    setMsgs((old) => [{ messageId: clientId, clientId, body, kind: "text", senderUserId: user.userId, senderName: user.name, createdOn: new Date().toISOString(), pending: true }, ...old]);
    setText("");
    deliver(body, clientId);
  };

  /** Sends a picked file; what is typed goes along as its caption. A waiting bubble shows at once. */
  const upload = async (file, clientId, caption) => {
    try {
      const form = new FormData();
      form.append("file", filePart(file.uri, file.name, file.mimeType));
      if (caption) form.append("caption", caption);
      form.append("clientId", clientId);
      const saved = await postForm(`/Chat/conversations/${id}/files`, form);
      setMsgs((old) => merge(old.filter((m) => m.messageId !== clientId), [saved]));
    } catch (e) {
      setMsgs((old) => old.map((m) => (m.messageId === clientId ? { ...m, pending: false, failed: true } : m)));
      setError(e.message);
    }
  };

  const sendFile = (file) => {
    const clientId = newId();
    const caption = text.trim();
    setText("");
    setMsgs((old) => [{
      messageId: clientId, clientId, body: caption || null, kind: "file", senderUserId: user.userId, senderName: user.name, createdOn: new Date().toISOString(), pending: true,
      attachment: { fileName: file.name, sizeBytes: file.size, isImage: file.isImage, contentType: file.mimeType, localUri: file.isImage ? file.uri : null },
      upload: file,
    }, ...old]);
    upload(file, clientId, caption);
  };

  const attach = async (kind) => {
    try {
      const file = await pickChatFile(kind);
      if (file) sendFile(file);
    } catch (e) { Alert.alert("Could not add the file", e.message || "Please try again."); }
  };

  const retry = (m) => {
    setMsgs((old) => old.map((x) => (x.messageId === m.messageId ? { ...x, pending: true, failed: false } : x)));
    if (m.upload) upload(m.upload, m.clientId || m.messageId, m.body || "");
    else deliver(m.body, m.clientId || m.messageId);
  };

  // Emoji go in where the cursor is.
  const [emoji, setEmoji] = useState(false);
  const [attachOpen, setAttachOpen] = useState(false);
  const sel = useRef({ start: 0, end: 0 });
  const input = useRef(null);
  const insertEmoji = (e) => {
    const { start, end } = sel.current;
    const s = Math.min(start, text.length), en = Math.min(end, text.length);
    setText(text.slice(0, s) + e + text.slice(en));
    sel.current = { start: s + e.length, end: s + e.length };
  };
  const backspace = () => {
    const { start, end } = sel.current;
    if (start !== end) { setText(text.slice(0, start) + text.slice(end)); sel.current = { start, end: start }; return; }
    if (start <= 0) return;
    const chars = Array.from(text.slice(0, start)); // whole emoji, not half of one
    const last = chars.pop() || "";
    setText(chars.join("") + text.slice(start));
    sel.current = { start: start - last.length, end: start - last.length };
  };
  const toggleEmoji = () => {
    if (emoji) { setEmoji(false); input.current?.focus(); return; }
    Keyboard.dismiss();
    setEmoji(true);
  };
  useEffect(() => {
    if (!emoji) return undefined;
    const sub = BackHandler.addEventListener("hardwareBackPress", () => { setEmoji(false); return true; });
    return () => sub.remove();
  }, [emoji]);

  const remove = (m) => {
    if (String(m.senderUserId) !== me || m.isDeleted || m.pending || m.failed) return;
    Alert.alert("Delete this message?", "It will show as deleted for everyone.", [
      { text: "Keep", style: "cancel" },
      { text: "Delete", style: "destructive", onPress: () => del(`/Chat/messages/${m.messageId}`).then(load).catch((e) => setError(e.message)) },
    ]);
  };

  const group = !!conv?.isGroup;
  const others = (conv?.members || []).filter((x) => String(x.userId) !== me);
  const other = !group ? others[0] : null;
  const online = others.filter((x) => x.isOnline).length;
  const name = conv?.title || title || "Chat";
  const status = group
    ? `${conv?.memberCount || others.length + 1} members${online ? ` · ${online} online` : ""}`
    : other?.isOnline ? "Online" : other?.designationName || (conv ? "Offline" : "");
  // A message of mine is read once everyone else has opened the chat after it.
  const readBy = (m) => others.length > 0 && others.every((x) => x.lastReadOn && new Date(x.lastReadOn) >= new Date(m.createdOn));

  const sameRun = (a, b) => a && b && a.kind !== "system" && b.kind !== "system" && String(a.senderUserId) === String(b.senderUserId)
    && new Date(a.createdOn).toDateString() === new Date(b.createdOn).toDateString()
    && Math.abs(new Date(a.createdOn) - new Date(b.createdOn)) < RUN_MS;

  const items = [];
  msgs.forEach((m, i) => {
    const newer = msgs[i - 1];
    const olderMsg = msgs[i + 1];
    items.push({ key: m.messageId, m, top: !sameRun(m, olderMsg), bottom: !sameRun(m, newer) });
    const day = new Date(m.createdOn).toDateString();
    if (!olderMsg || new Date(olderMsg.createdOn).toDateString() !== day) items.push({ key: `d${day}`, day: m.createdOn });
  });

  const canSend = !!text.trim();
  return (
    <View style={{ flex: 1, backgroundColor: "#eef2ec" }}>
      <Stack.Screen options={{ headerShown: false }} />

      <LinearGradient colors={GRADIENT} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={[st.head, { paddingTop: insets.top + 8 }]}>
        <Tap onPress={() => router.back()} style={st.headBtn} accessibilityRole="button" accessibilityLabel="Back">
          <Ionicons name="chevron-back" size={22} color="#fff" />
        </Tap>
        <ChatAvatar name={name} userId={conv?.otherUserId} hasPhoto={conv?.hasPhoto} group={group} online={other?.isOnline} size={42} ring />
        <View style={{ flex: 1, marginLeft: 11 }}>
          <Text style={st.headTitle} numberOfLines={1} accessibilityRole="header">{name}</Text>
          {!!status && (
            <View style={{ flexDirection: "row", alignItems: "center", marginTop: 1 }}>
              {!group && other?.isOnline && <View style={st.liveDot} />}
              <Text style={[st.headSub, !group && other?.isOnline && { color: "#86efac" }]} numberOfLines={1}>{status}</Text>
            </View>
          )}
        </View>
      </LinearGradient>

      <KeyboardAvoidingView style={{ flex: 1 }} behavior="padding" keyboardVerticalOffset={0}>
        {!!error && (
          <Tap onPress={load} style={st.errorBar} accessibilityRole="button">
            <Ionicons name="cloud-offline-outline" size={16} color={C.red} />
            <Text style={{ color: C.red, fontWeight: "600", marginLeft: 6, flex: 1 }} numberOfLines={2}>{error}</Text>
            <Text style={{ color: C.red, fontWeight: "800" }}>Retry</Text>
          </Tap>
        )}
        <View style={{ flex: 1 }}>
        {/* The company logo, faded, behind the messages (the Staffique mark when the company has none). */}
        <View style={st.watermark} pointerEvents="none" importantForAccessibility="no-hide-descendants">
          <Image source={logo.source} onError={logo.onError} resizeMode="contain"
            style={[st.watermarkImg, { width: Math.min(width * 0.62, 300), height: Math.min(width * 0.62, 300), opacity: logo.isCompany ? 0.07 : 0.05 }]} />
        </View>
        {!ready ? <ActivityIndicator style={{ marginTop: 40 }} color={C.accent} /> : (
          <FlatList
            inverted
            data={items}
            keyExtractor={(x) => x.key}
            contentContainerStyle={{ paddingHorizontal: 12, paddingVertical: 10, flexGrow: 1 }}
            onEndReached={loadOlder}
            onEndReachedThreshold={0.3}
            keyboardShouldPersistTaps="handled"
            ListFooterComponent={older.busy ? <ActivityIndicator style={{ marginVertical: 10 }} color={C.accent} /> : null}
            ListEmptyComponent={(
              <View style={[st.empty, { transform: [{ scaleY: -1 }] }]}>
                <View style={st.emptyIcon}><Text style={{ fontSize: 34 }}>👋</Text></View>
                <Text style={st.emptyTitle}>Say hello to {name.split(" ")[0]}</Text>
                <Text style={st.emptyText}>Messages are private to the people in this chat.</Text>
              </View>
            )}
            renderItem={({ item }) => item.day
              ? <View style={st.dayWrap}><Text style={st.dayText}>{dayLabel(item.day)}</Text></View>
              : <Bubble m={item.m} mine={String(item.m.senderUserId) === me} group={group} top={item.top} bottom={item.bottom}
                  read={readBy(item.m)} senderHasPhoto={!!others.find((x) => String(x.userId) === String(item.m.senderUserId))?.hasPhoto}
                  onLong={() => remove(item.m)} onRetry={() => retry(item.m)} />}
          />
        )}
        </View>

        <View style={[st.composer, { paddingBottom: keyboard || emoji ? 10 : Math.max(insets.bottom, 10) }]}>
          <Tap onPress={() => { Keyboard.dismiss(); setEmoji(false); setAttachOpen(true); }} scale={0.88} style={st.tool} accessibilityRole="button" accessibilityLabel="Attach a file">
            <Ionicons name="attach" size={24} color={C.accent} style={{ transform: [{ rotate: "45deg" }] }} />
          </Tap>
          <View style={st.inputWrap}>
            <TextInput ref={input} value={text} onChangeText={setText} placeholder="Type a message" placeholderTextColor="#8a9893" multiline maxLength={4000}
              onSelectionChange={(e) => { sel.current = e.nativeEvent.selection; }}
              onFocus={() => setEmoji(false)}
              accessibilityLabel="Message" style={st.input} />
            <Tap onPress={toggleEmoji} hitSlop={6} scale={0.85} style={st.emojiBtn} accessibilityRole="button" accessibilityLabel={emoji ? "Show keyboard" : "Emoji"}>
              <Ionicons name={emoji ? "keypad-outline" : "happy-outline"} size={23} color={emoji ? C.accent : C.ink2} />
            </Tap>
          </View>
          <Tap onPress={send} disabled={!canSend} scale={0.88} accessibilityRole="button" accessibilityLabel="Send" style={{ marginLeft: 8 }}>
            {canSend ? (
              <LinearGradient colors={GRADIENT} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={st.send}>
                <Ionicons name="send" size={19} color="#fff" style={{ marginLeft: 3 }} />
              </LinearGradient>
            ) : (
              <View style={[st.send, { backgroundColor: "#d8dfd9" }]}>
                <Ionicons name="send" size={19} color="#fff" style={{ marginLeft: 3 }} />
              </View>
            )}
          </Tap>
        </View>
        {emoji && (
          <View style={{ paddingBottom: insets.bottom, backgroundColor: C.card }}>
            <EmojiPanel onPick={insertEmoji} onBackspace={backspace} />
          </View>
        )}
      </KeyboardAvoidingView>

      <AttachSheet visible={attachOpen} onClose={() => setAttachOpen(false)} onChoose={attach} />
    </View>
  );
}

const st = StyleSheet.create({
  head: { flexDirection: "row", alignItems: "center", paddingHorizontal: 12, paddingBottom: 14, elevation: 6, shadowColor: "#04140f", shadowOpacity: 0.2, shadowRadius: 10, shadowOffset: { width: 0, height: 4 }, zIndex: 2 },
  headBtn: { width: 40, height: 40, borderRadius: 20, alignItems: "center", justifyContent: "center", marginRight: 4 },
  headTitle: { color: "#fff", fontSize: 17.5, fontWeight: "800", letterSpacing: -0.2 },
  headSub: { color: "#a9c7bb", fontSize: 12.5, fontWeight: "600" },
  liveDot: { width: 7, height: 7, borderRadius: 4, backgroundColor: "#22c55e", marginRight: 5 },

  watermark: { ...StyleSheet.absoluteFillObject, alignItems: "center", justifyContent: "center" },
  watermarkImg: {},
  errorBar: { flexDirection: "row", alignItems: "center", marginHorizontal: 12, marginTop: 10, padding: 10, borderRadius: 14, backgroundColor: C.redSoft, borderWidth: 1, borderColor: "rgba(176,74,60,0.25)" },

  line: { flexDirection: "row", alignItems: "flex-end" },
  bubble: { paddingHorizontal: 13, paddingTop: 9, paddingBottom: 6, minWidth: 74 },
  theirs: { backgroundColor: C.card, borderWidth: 1, borderColor: "#e4e9e3", elevation: 1, shadowColor: "#0b2e26", shadowOpacity: 0.06, shadowRadius: 4, shadowOffset: { width: 0, height: 1 } },
  sender: { color: C.goldDeep, fontWeight: "800", fontSize: 12.5, marginBottom: 3 },
  body: { color: C.ink, fontSize: 15.5, lineHeight: 21 },
  meta: { flexDirection: "row", alignItems: "center", justifyContent: "flex-end", marginTop: 3 },
  image: { width: 230, height: 170, borderRadius: 14, backgroundColor: "#e3e8e2" },
  file: { flexDirection: "row", alignItems: "center", padding: 8, borderRadius: 14, backgroundColor: C.bg, marginBottom: 4 },
  fileIcon: { width: 38, height: 38, borderRadius: 11, backgroundColor: C.accentSoft, alignItems: "center", justifyContent: "center" },

  systemWrap: { alignSelf: "center", backgroundColor: "rgba(11,46,38,0.07)", paddingHorizontal: 12, paddingVertical: 5, borderRadius: 12, marginVertical: 8, maxWidth: "85%" },
  systemText: { color: C.ink2, fontSize: 12.5, textAlign: "center", fontWeight: "600" },
  dayWrap: { alignSelf: "center", backgroundColor: C.card, paddingHorizontal: 14, paddingVertical: 5, borderRadius: 14, marginVertical: 12, borderWidth: 1, borderColor: C.line },
  dayText: { color: C.ink2, fontSize: 12.5, fontWeight: "700", letterSpacing: 0.3 },

  empty: { flex: 1, alignItems: "center", justifyContent: "center", paddingHorizontal: 30, paddingVertical: 60 },
  emptyIcon: { width: 80, height: 80, borderRadius: 40, backgroundColor: C.card, alignItems: "center", justifyContent: "center", borderWidth: 1, borderColor: C.line },
  emptyTitle: { fontSize: 18, fontWeight: "800", color: C.ink, marginTop: 16 },
  emptyText: { fontSize: 14, color: C.ink2, marginTop: 6, textAlign: "center" },

  composer: { flexDirection: "row", alignItems: "flex-end", paddingHorizontal: 10, paddingTop: 10, backgroundColor: C.card, borderTopWidth: 1, borderTopColor: C.line },
  tool: { width: 40, height: 46, alignItems: "center", justifyContent: "center", marginRight: 4 },
  inputWrap: { flex: 1, flexDirection: "row", alignItems: "flex-end", minHeight: 46, maxHeight: 130, borderRadius: 23, backgroundColor: C.bg, borderWidth: 1, borderColor: C.line, paddingLeft: 16, paddingRight: 4 },
  input: { flex: 1, color: C.ink, fontSize: 15.5, paddingVertical: 11, maxHeight: 120 },
  emojiBtn: { width: 38, height: 44, alignItems: "center", justifyContent: "center" },
  send: { width: 46, height: 46, borderRadius: 23, alignItems: "center", justifyContent: "center" },
});
