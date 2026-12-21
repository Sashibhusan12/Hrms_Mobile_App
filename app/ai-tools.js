import React, { useState } from "react";
import { Share, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { del, get, post } from "../src/lib/api";
import { formatDate, money, monthName } from "../src/lib/format";
import { Button, C, Card, ErrorBox, Field, Loading, Screen, s, useLoad, Tap } from "../src/components/ui";
import { Chips } from "../src/components/kit";

/** AI Tools, like the website: ask for a report, write a draft, and the monthly summary. */
const TOOLS = [["report", "Ask for a report"], ["write", "Write"], ["summary", "Monthly summary"]];
const KINDS = [["Announcement", "Announcement"], ["Email", "Email"], ["Letter", "Letter"], ["Message", "Message"]];
const LANGS = [["English", "English"], ["Hindi", "हिन्दी"], ["Odia", "ଓଡ଼ିଆ"]];

const show = (v, type) => (v === null || v === undefined || v === "" ? "—" : type === "money" ? money(v) : type === "date" ? formatDate(v) : type === "number" ? Number(v).toLocaleString("en-IN") : String(v));

function Report() {
  const [question, setQuestion] = useState("");
  const [busy, setBusy] = useState(false);
  const [res, setRes] = useState(null);
  const [err, setErr] = useState("");
  const ask = async () => {
    const qn = question.trim();
    if (qn.length < 3) { setErr("Write a question, for example: Who was late most this month?"); return; }
    setBusy(true); setErr(""); setRes(null);
    try { setRes(await post("/Ai/report", { question: qn }, { timeout: 120000 })); } catch (e) { setErr(e.message); } finally { setBusy(false); }
  };
  const shareCsv = () => {
    const cols = res.columns || [];
    const esc = (v) => `"${String(v ?? "").replace(/"/g, '""')}"`;
    const csv = [cols.map((c) => esc(c.label)).join(","), ...(res.rows || []).map((r) => cols.map((c) => esc(r[c.key])).join(","))].join("\n");
    Share.share({ title: res.title || "Report", message: csv });
  };
  return (
    <>
      <Card>
        <Field label="Your question" value={question} onChangeText={setQuestion} multiline maxLength={500} placeholder="For example: leave taken by department this year" />
        {!!err && <ErrorBox message={err} />}
        <Button title="Get report" onPress={ask} loading={busy} />
      </Card>
      {res && !res.ok && <Card><Text style={s.body}>{res.message || "No report could be made for this question."}</Text></Card>}
      {res && res.ok && (
        <Card title={res.title} right={<Tap onPress={shareCsv} accessibilityLabel="Share as CSV"><Ionicons name="share-outline" size={22} color={C.accent} /></Tap>}>
          {!!res.filters && <Text style={[s.muted, { marginBottom: 8 }]}>{typeof res.filters === "string" ? res.filters : JSON.stringify(res.filters)}</Text>}
          <Text style={[s.muted, { marginBottom: 6 }]}>{res.totalRows ?? (res.rows || []).length} rows</Text>
          {(res.rows || []).slice(0, 100).map((r, i) => (
            <View key={i} style={{ paddingVertical: 8, borderTopWidth: i ? 1 : 0, borderTopColor: C.line }}>
              {(res.columns || []).map((c, j) => (
                <View key={c.key} style={{ flexDirection: "row" }}>
                  <Text style={[s.muted, { width: 130 }]} numberOfLines={1}>{c.label}</Text>
                  <Text style={[s.body, { flex: 1, fontWeight: j === 0 ? "700" : "400" }]}>{show(r[c.key], c.type)}</Text>
                </View>
              ))}
            </View>
          ))}
        </Card>
      )}
    </>
  );
}

function Write() {
  const [kind, setKind] = useState("Announcement");
  const [language, setLanguage] = useState("English");
  const [brief, setBrief] = useState("");
  const [busy, setBusy] = useState(false);
  const [res, setRes] = useState(null);
  const [err, setErr] = useState("");
  const go = async () => {
    if (brief.trim().length < 3) { setErr("Say in a few words what it should be about."); return; }
    setBusy(true); setErr("");
    try { setRes(await post("/Ai/write", { kind, language, brief: brief.trim() }, { timeout: 120000 })); } catch (e) { setErr(e.message); } finally { setBusy(false); }
  };
  return (
    <>
      <Card>
        <Chips options={KINDS} value={kind} onChange={setKind} />
        <Chips options={LANGS} value={language} onChange={setLanguage} />
        <Field label="What is it about?" value={brief} onChangeText={setBrief} multiline maxLength={1000} placeholder="For example: office closed on Friday for Diwali" />
        {!!err && <ErrorBox message={err} />}
        <Button title="Write draft" onPress={go} loading={busy} />
      </Card>
      {res && (
        <Card title={res.title || "Draft"} right={<Tap onPress={() => Share.share({ title: res.title, message: `${res.title ? res.title + "\n\n" : ""}${res.body}` })} accessibilityLabel="Share draft"><Ionicons name="share-outline" size={22} color={C.accent} /></Tap>}>
          <Text selectable style={s.body}>{res.body}</Text>
          <Text style={[s.muted, { marginTop: 10 }]}>Check the draft before you send it. Press and hold the text to copy it.</Text>
        </Card>
      )}
    </>
  );
}

function Summary() {
  const now = new Date();
  const [ym, setYm] = useState(() => { const d = new Date(now.getFullYear(), now.getMonth() - 1, 1); return { y: d.getFullYear(), m: d.getMonth() + 1 }; });
  const [busy, setBusy] = useState(false);
  const [res, setRes] = useState(null);
  const [err, setErr] = useState("");
  const move = (n) => { const d = new Date(ym.y, ym.m - 1 + n, 1); if (d > now) return; setYm({ y: d.getFullYear(), m: d.getMonth() + 1 }); setRes(null); };
  const go = async () => {
    setBusy(true); setErr("");
    try { setRes(await post(`/Ai/summary?year=${ym.y}&month=${ym.m}`, undefined, { timeout: 120000 })); } catch (e) { setErr(e.message); } finally { setBusy(false); }
  };
  return (
    <>
      <Card>
        <View style={{ flexDirection: "row", alignItems: "center", marginBottom: 12 }}>
          <Tap onPress={() => move(-1)} accessibilityLabel="Previous month" style={{ padding: 6 }}><Ionicons name="chevron-back" size={22} color={C.accent} /></Tap>
          <Text style={[s.body, { flex: 1, textAlign: "center", fontWeight: "700" }]}>{monthName(ym.y, ym.m)}</Text>
          <Tap onPress={() => move(1)} accessibilityLabel="Next month" style={{ padding: 6 }}><Ionicons name="chevron-forward" size={22} color={C.accent} /></Tap>
        </View>
        {!!err && <ErrorBox message={err} />}
        <Button title="Make summary" onPress={go} loading={busy} />
      </Card>
      {res && (
        <Card title={res.period}>
          {!!res.headline && <Text style={[s.body, { fontWeight: "700", marginBottom: 10 }]}>{res.headline}</Text>}
          {(res.figures || []).map((f, i) => (
            <View key={i} style={{ flexDirection: "row", paddingVertical: 5 }}>
              <Text style={[s.body, { flex: 1 }]}>{f.label}</Text>
              <Text style={[s.body, { fontWeight: "700" }]}>{String(f.value)}</Text>
              {f.before !== undefined && f.before !== null && <Text style={[s.muted, { width: 70, textAlign: "right" }]}>was {String(f.before)}</Text>}
            </View>
          ))}
          {(res.points || []).map((p, i) => <Text key={i} style={[s.body, { marginTop: 6 }]}>• {p}</Text>)}
          {!!res.comparedWith && <Text style={[s.muted, { marginTop: 8 }]}>Compared with {res.comparedWith}.</Text>}
        </Card>
      )}
    </>
  );
}

export default function AiTools() {
  const [tool, setTool] = useState("report");
  const { data: st, error, loading, reload } = useLoad(() => get("/Ai/status"));
  const [busy, setBusy] = useState(false);

  const agree = async (yes) => {
    setBusy(true);
    try { await (yes ? post("/Ai/agreement") : del("/Ai/agreement")); reload(); } catch { reload(); } finally { setBusy(false); }
  };

  return (
    <Screen onRefresh={reload} refreshing={loading && !!st}>
      {!!error && <ErrorBox message={error} onRetry={reload} />}
      {loading && !st && <Loading />}
      {st && !st.tools && (
        <Card title="AI Tools are not on">
          <Text style={[s.body, { marginBottom: 10 }]}>{st.message || "AI Tools are not switched on for your company."}</Text>
          {st.needsAgreement && st.canAgree && <Button title="Agree and switch on" onPress={() => agree(true)} loading={busy} />}
        </Card>
      )}
      {st && st.tools && (
        <>
          {st.demo && <Card><Text style={s.muted}>Demo mode: answers are made by simple rules, without a paid AI service.</Text></Card>}
          <Chips options={TOOLS} value={tool} onChange={setTool} />
          {tool === "report" && <Report />}
          {tool === "write" && <Write />}
          {tool === "summary" && <Summary />}
          {st.limit ? <Text style={[s.muted, { textAlign: "center", marginTop: 6 }]}>Used {st.used} of {st.limit} this month.</Text> : null}
        </>
      )}
    </Screen>
  );
}
