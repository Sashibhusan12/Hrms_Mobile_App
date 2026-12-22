import React, { useEffect, useRef, useState } from "react";
import { KeyboardAvoidingView, ScrollView, Text, TextInput, View } from "react-native";
import { router } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { api } from "../src/lib/api";
import { formatRange, plural } from "../src/lib/format";
import { Button, C, ErrorBox, Loading, s, Tap } from "../src/components/ui";

const IDEAS = ["How many leaves do I have left?", "Why did my salary change last month?", "I need leave next Monday", "When is the next holiday?"];

/** Plain text with **bold** and "- " lists. Links and pictures are never made from the answer. */
function Answer({ text }) {
  const bold = (line) => line.split(/(\*\*[^*]+\*\*)/).map((part, i) => (/^\*\*[^*]+\*\*$/.test(part) ? <Text key={i} style={{ fontWeight: "700" }}>{part.slice(2, -2)}</Text> : part));
  return text.split("\n").filter((l) => l.trim()).map((raw, i) => {
    const line = raw.trim();
    const item = line.match(/^[-•*]\s+(.*)$/);
    return <Text key={i} style={[s.body, { marginBottom: 4 }, item && { paddingLeft: 8 }]}>{item ? "•  " : ""}{bold(item ? item[1] : line)}</Text>;
  });
}

export default function Assistant() {
  const [status, setStatus] = useState(null);
  const [messages, setMessages] = useState([]);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const scroll = useRef(null);

  useEffect(() => { api.aiStatus().then(setStatus).catch((e) => setStatus({ message: e.message })); }, []);

  const ask = async (list) => {
    setMessages(list);
    setError("");
    setBusy(true);
    try {
      const r = await api.aiChat(list.slice(-20).map((m) => ({ role: m.role, text: m.text })));
      setMessages([...list, { role: "assistant", text: r.text, leaveDraft: r.leaveDraft }]);
    } catch (e) { setError(e.message); }
    finally { setBusy(false); }
  };
  const send = (q = text) => {
    if (!q.trim() || busy) return;
    setText("");
    ask([...messages, { role: "user", text: q.trim() }]);
  };
  const openDraft = (d) => router.push({ pathname: "/apply-leave", params: { leaveTypeId: d.leaveTypeId, fromDate: d.fromDate, toDate: d.toDate, isHalfDay: String(!!d.isHalfDay), reason: d.reason || "" } });

  if (!status) return <Loading />;
  if (!status.assistant) return <View style={{ padding: 16 }}><ErrorBox message={status.message || "The HR Assistant isn't available for you. Ask your Admin."} /></View>;

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: C.bg }} behavior="height" keyboardVerticalOffset={90}>
      <ScrollView ref={scroll} contentContainerStyle={{ padding: 16, paddingBottom: 24 }} onContentSizeChange={() => scroll.current?.scrollToEnd({ animated: true })}>
        {messages.length === 0 && (
          <View>
            <Text style={[s.h1, { fontSize: 21, marginBottom: 12 }]}>What do you want to know?</Text>
            {IDEAS.map((q) => (
              <Tap key={q} onPress={() => send(q)} style={{ backgroundColor: "#fff", borderWidth: 1, borderColor: C.line, borderRadius: 12, padding: 12, marginBottom: 8 }}>
                <Text style={s.body}>{q}</Text>
              </Tap>
            ))}
            <Text style={[s.muted, { marginTop: 8 }]}>{status.demo ? "Demo mode: answers come from simple rules in the HRMS, not from AI. English only." : "You can write in English, Hindi or Odia. This chat isn't saved."}</Text>
          </View>
        )}
        {messages.map((m, i) => (
          <View key={i} style={m.role === "user"
            ? { alignSelf: "flex-end", backgroundColor: C.accentSoft, borderRadius: 14, padding: 11, marginBottom: 10, maxWidth: "85%" }
            : { alignSelf: "stretch", marginBottom: 12 }}>
            {m.role === "user" ? <Text style={s.body}>{m.text}</Text> : <Answer text={m.text} />}
            {m.leaveDraft && (
              <View style={{ backgroundColor: "#fff", borderWidth: 1, borderColor: C.accent, borderRadius: 12, padding: 12, marginTop: 6 }}>
                <Text style={[s.body, { fontWeight: "700" }]}>{m.leaveDraft.leaveTypeName}</Text>
                <Text style={s.muted}>{formatRange(m.leaveDraft.fromDate, m.leaveDraft.toDate)}{m.leaveDraft.isHalfDay ? ", half day" : ""} ({plural(m.leaveDraft.days, "day")})</Text>
                {!!m.leaveDraft.reason && <Text style={s.muted}>Reason: {m.leaveDraft.reason}</Text>}
                <Button title="Check and submit" small onPress={() => openDraft(m.leaveDraft)} style={{ marginTop: 10, alignSelf: "flex-start" }} />
              </View>
            )}
          </View>
        ))}
        {busy && <Text style={s.muted}>Looking it up…</Text>}
        {!!error && !busy && <ErrorBox message={error} onRetry={() => ask(messages)} />}
      </ScrollView>
      <View style={{ flexDirection: "row", alignItems: "flex-end", padding: 10, gap: 8, borderTopWidth: 1, borderTopColor: C.line, backgroundColor: "#fff" }}>
        <TextInput value={text} onChangeText={setText} placeholder="Ask a question" placeholderTextColor="#8a9893" multiline maxLength={2000}
          style={[s.input, { flex: 1, maxHeight: 120, paddingVertical: 9 }]} accessibilityLabel="Your question" />
        <Tap onPress={() => send()} disabled={busy || !text.trim()} accessibilityRole="button" accessibilityLabel="Ask"
          style={{ width: 46, height: 46, borderRadius: 12, backgroundColor: C.accent, alignItems: "center", justifyContent: "center", opacity: busy || !text.trim() ? 0.45 : 1 }}>
          <Ionicons name="send" size={20} color="#fff" />
        </Tap>
      </View>
      <Text style={{ fontSize: 11.5, color: C.ink2, textAlign: "center", paddingBottom: 6, backgroundColor: "#fff" }}>
        {status.demo ? "Demo mode" : "AI can make mistakes. Check important answers with HR."}
      </Text>
    </KeyboardAvoidingView>
  );
}
