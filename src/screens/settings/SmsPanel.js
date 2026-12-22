import React, { useEffect, useRef, useState } from "react";
import { Text, View } from "react-native";
import { Alert } from "../../components/AlertHost";
import { useNavigation } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { Badge, Button, C, Card, Empty, ErrorBox, Field, Loading, s, SwitchRow, Tap, useLoad } from "../../components/ui";
import { Chips, usePaged } from "../../components/kit";
import { plural } from "../../lib/format";
import { DirtyNote, Notice, Picker, PlaceholderChips, Result, asPaged, dateTime, insertAt, rowStyle, useLeaveGuard } from "./shared";

const PROVIDERS = [
  ["Demo", "Demo (for practice, nothing is sent)"], ["Fast2Sms", "Fast2SMS"], ["Msg91", "MSG91"], ["Twilio", "Twilio"], ["Custom", "Other provider (web address)"],
];
const HELP = {
  Demo: "Messages are written to the log so you can see what would go out. Nobody receives an SMS.",
  Fast2Sms: "Copy the API key from Dev API in your Fast2SMS account. With a DLT template ID on a message, its sender ID is used. Without one, the quick route is used.",
  Msg91: "Copy the auth key from your MSG91 account. Each message also needs its MSG91 template ID, on the Messages tab. Use the same names there, for example ##FirstName##.",
  Twilio: "Copy the account SID and auth token from the Twilio Console. The sender is your Twilio phone number, like +14155550100.",
  Custom: "Use {to}, {message}, {sender}, {templateId} and {secret} where your provider wants them.",
};
const toForm = (d) => ({
  provider: d.provider, senderId: d.senderId || "", accountId: d.accountId || "", apiSecret: "", countryCode: d.countryCode || "91",
  customUrl: d.customUrl || "", customMethod: d.customMethod || "POST", customHeader: d.customHeader || "", customBody: d.customBody || "", isEnabled: d.isEnabled,
});
const TABS = [["account", "Account"], ["messages", "Messages"], ["log", "SMS log"]];

/** SMS settings: account, messages and log. api: smsApi(false) for the company, smsApi(true) for the platform. */
export default function SmsPanel({ api, platform }) {
  const [tab, setTab] = useState("account");
  const { data, error, loading, reload, setData } = useLoad(api.get, [api]);
  if (error && !data) return <ErrorBox message={error} onRetry={reload} />;
  if (loading && !data) return <Loading />;
  return (
    <>
      <Text style={[s.muted, { marginBottom: 12 }]}>
        {platform
          ? "The platform's own SMS account. It only sends subscription messages to company Admins. Companies have their own accounts."
          : "Your company's own SMS account for leave, birthday and announcement messages."}
      </Text>
      {!data.isConfigured && <Notice>No SMS account is saved yet, so no SMS is sent. Emails are not affected.</Notice>}
      <Chips options={TABS} value={tab} onChange={setTab} />
      {tab === "account" ? <Account api={api} data={data} setData={setData} reload={reload} /> : tab === "messages" ? <Messages api={api} /> : <Log api={api} />}
    </>
  );
}

function Account({ api, data, setData, reload }) {
  const [form, setForm] = useState(() => toForm(data));
  const [busy, setBusy] = useState("");
  const [msg, setMsg] = useState(null);
  const [to, setTo] = useState("");
  const [result, setResult] = useState(null);
  const dirty = JSON.stringify(form) !== JSON.stringify(toForm(data));
  useLeaveGuard(useNavigation(), dirty);
  const last = useRef(data);
  // A fresh load replaces the form only when nothing was typed.
  useEffect(() => { if (last.current !== data) { if (JSON.stringify(form) === JSON.stringify(toForm(last.current))) setForm(toForm(data)); last.current = data; } }, [data]); // eslint-disable-line react-hooks/exhaustive-deps

  const set = (k) => (v) => { setForm((f) => ({ ...f, [k]: v })); setMsg(null); };
  const p = form.provider;
  const keySaved = data.hasSecret && data.provider === p && (p !== "Custom" || form.customUrl.trim() === (data.customUrl || ""));

  const save = async () => {
    setBusy("save"); setMsg(null);
    try { const d = await api.save(form); last.current = d; setData(d); setForm(toForm(d)); setResult(null); setMsg({ tone: "success", text: "SMS account saved." }); }
    catch (e) { setMsg({ tone: "error", text: e.message || "Couldn't save the SMS account." }); } finally { setBusy(""); }
  };
  const test = async () => {
    setBusy("test"); setResult(null);
    try { setResult(await api.test({ to })); reload(); } catch (e) { setResult({ ok: false, message: e.message }); } finally { setBusy(""); }
  };

  return (
    <>
      <Card title="SMS account">
        <Picker label="Provider *" value={p} options={PROVIDERS} onChange={set("provider")} />
        <Text style={[s.muted, { marginTop: -6, marginBottom: 14 }]}>{HELP[p]}</Text>
        <Field label="Country code *" value={form.countryCode} onChangeText={set("countryCode")} keyboardType="number-pad" maxLength={4} hint="Added to 10-digit numbers. India is 91." />
        {p === "Custom" && (
          <>
            <Field label="Web address *" value={form.customUrl} onChangeText={set("customUrl")} placeholder="https://api.provider.com/send?to={to}&text={message}" autoCapitalize="none" autoCorrect={false} />
            <Text style={s.label}>Method</Text>
            <Chips options={[["POST", "POST"], ["GET", "GET"]]} value={form.customMethod} onChange={set("customMethod")} />
            <Field label="Header" value={form.customHeader} onChangeText={set("customHeader")} placeholder="Authorization: {secret}" autoCapitalize="none" autoCorrect={false} />
            {form.customMethod === "POST" && <Field label="Body" value={form.customBody} onChangeText={set("customBody")} multiline placeholder={'{"to":"{to}","text":"{message}","from":"{sender}"}'} autoCapitalize="none" autoCorrect={false} />}
          </>
        )}
        {p !== "Demo" && (
          <>
            {p === "Twilio" && <Field label="Account SID *" value={form.accountId} onChangeText={set("accountId")} placeholder="AC..." autoCapitalize="none" autoCorrect={false} />}
            <Field label={`${p === "Twilio" ? "Auth token" : "API key"}${p !== "Custom" ? " *" : ""}`} value={form.apiSecret} onChangeText={set("apiSecret")}
              secureTextEntry autoCapitalize="none" autoCorrect={false} placeholder={keySaved ? "•••••• saved" : ""} hint={keySaved ? "Leave blank to keep the saved one." : undefined} />
            <Field label={p === "Twilio" ? "Send from *" : "Sender ID"} value={form.senderId} onChangeText={set("senderId")} placeholder={p === "Twilio" ? "+14155550100" : "e.g. ACMEHR"} maxLength={50} autoCapitalize={p === "Twilio" ? "none" : "characters"} />
          </>
        )}
        <SwitchRow label="Send SMS" value={!!form.isEnabled} onValueChange={set("isEnabled")} />
        <Text style={[s.muted, { marginTop: -8, marginBottom: 14 }]}>Turn off to stop all SMS from this account.</Text>
        {!!msg && <Notice tone={msg.tone}>{msg.text}</Notice>}
        <DirtyNote dirty={dirty} />
        <Button title="Save SMS account" onPress={save} loading={busy === "save"} disabled={busy === "test"} />
      </Card>

      <Card title="Send test SMS">
        {!data.isConfigured ? <Text style={s.muted}>Save the SMS account first, then send a test.</Text> : (
          <>
            {dirty && <Notice tone="warn">The test uses the saved account. Save your changes first.</Notice>}
            <Field label="Mobile number" value={to} onChangeText={setTo} keyboardType="phone-pad" placeholder="98765 43210" onSubmitEditing={() => to.trim() && test()} />
            <Button title="Send test SMS" onPress={test} loading={busy === "test"} disabled={!to.trim() || busy === "save"} icon={<Ionicons name="send" size={16} color="#fff" />} />
            <View style={{ height: 12 }} />
          </>
        )}
        <Result result={result} />
        {!!data.lastTestOn && !result && (
          <View style={{ flexDirection: "row", alignItems: "center", flexWrap: "wrap", gap: 6, marginTop: 6 }}>
            <Text style={s.muted}>Last test: {dateTime(data.lastTestOn)}</Text>
            <Badge label={data.lastTestOk ? "Worked" : "Failed"} tone={data.lastTestOk ? "green" : "red"} />
            {!data.lastTestOk && !!data.lastTestError && <Text style={[s.muted, { color: C.red, width: "100%" }]}>{data.lastTestError}</Text>}
          </View>
        )}
      </Card>
    </>
  );
}

function Messages({ api }) {
  const { data, error, loading, reload, setData } = useLoad(api.templates, [api]);
  if (error && !data) return <ErrorBox message={error} onRetry={reload} />;
  if (loading && !data) return <Loading />;
  if (!data?.length) return <Card><Empty text="No messages found." /></Card>;
  return data.map((t) => <Message key={t.eventKey} api={api} item={t} onSaved={(n) => setData(data.map((x) => (x.eventKey === n.eventKey ? n : x)))} />);
}

function Message({ api, item, onSaved }) {
  const [form, setForm] = useState({ body: item.body, providerTemplateId: item.providerTemplateId || "", isEnabled: item.isEnabled });
  const [busy, setBusy] = useState("");
  const [msg, setMsg] = useState(null);
  const sel = useRef(null);
  const dirty = form.body !== item.body || form.providerTemplateId !== (item.providerTemplateId || "") || form.isEnabled !== item.isEnabled;

  const run = (what, work, done) => async () => {
    setBusy(what); setMsg(null);
    try {
      const t = await work();
      setForm({ body: t.body, providerTemplateId: t.providerTemplateId || "", isEnabled: t.isEnabled });
      onSaved(t);
      setMsg({ tone: "success", text: done });
    } catch (e) { setMsg({ tone: "error", text: e.message || "Couldn't save the message." }); } finally { setBusy(""); }
  };
  const reset = () => Alert.alert("Reset to default", `Use the default text for "${item.name}"?`, [
    { text: "Keep", style: "cancel" },
    { text: "Reset", style: "destructive", onPress: run("reset", () => api.resetTemplate(item.eventKey), "Back to the default message.") },
  ]);

  return (
    <Card title={item.name}>
      <Text style={[s.muted, { marginBottom: 10 }]}>{item.description}{item.recipients ? ` · ${item.recipients}` : ""}</Text>
      <SwitchRow label="Send this SMS" value={!!form.isEnabled} onValueChange={(v) => { setForm((f) => ({ ...f, isEnabled: v })); setMsg(null); }} />
      <Field label="Message" value={form.body} multiline maxLength={500} onSelectionChange={(e) => { sel.current = e.nativeEvent.selection; }}
        onChangeText={(v) => { setForm((f) => ({ ...f, body: v })); setMsg(null); }}
        hint={`${form.body.length} of 500 characters. A long SMS can be charged as two or more.`} />
      <PlaceholderChips items={item.placeholders} onPick={(token) => setForm((f) => ({ ...f, body: insertAt(f.body, sel.current, token).text.slice(0, 500) }))} />
      <Field label="DLT / provider template ID" value={form.providerTemplateId} maxLength={100} placeholder="From your SMS provider" autoCapitalize="none"
        onChangeText={(v) => { setForm((f) => ({ ...f, providerTemplateId: v })); setMsg(null); }}
        hint="Indian mobile networks only deliver registered (DLT) messages. Use the same text here as in the registered one." />
      {!!msg && <Notice tone={msg.tone}>{msg.text}</Notice>}
      <DirtyNote dirty={dirty} />
      <View style={{ gap: 10 }}>
        <Button title="Save message" onPress={run("save", () => api.saveTemplate(item.eventKey, form), "Message saved.")} loading={busy === "save"} disabled={!dirty || busy === "reset"} />
        {item.isCustomised && <Button title="Reset to default" variant="ghost" onPress={reset} loading={busy === "reset"} disabled={busy === "save"} />}
      </View>
    </Card>
  );
}

const TONE = { Sent: "green", Failed: "red", Queued: "amber", Sending: "amber", Demo: "blue" };
const LOG_STATUS = [["", "All"], ["Sent", "Sent"], ["Failed", "Failed"], ["Queued", "Queued"], ["Demo", "Demo (not sent)"]];

function Log({ api }) {
  const [status, setStatus] = useState("");
  const list = usePaged((page) => api.log({ status, page, pageSize: 25 }).then(asPaged), [api, status]);
  return (
    <>
      <Chips options={LOG_STATUS} value={status} onChange={setStatus} />
      {!!list.error && <ErrorBox message={list.error} onRetry={list.reload} />}
      {list.loading && list.page === 0 && <Loading />}
      {list.page > 0 && (
        <Card title={plural(list.total, "SMS")} right={<Tap onPress={list.reload} accessibilityLabel="Refresh"><Ionicons name="refresh" size={20} color={C.accent} /></Tap>}>
          {list.items.length === 0 && <Empty text="No SMS yet." />}
          {list.items.map((m, i) => (
            <View key={m.smsId} style={rowStyle(i)({ pressed: false })}>
              <View style={{ flexDirection: "row", alignItems: "flex-start" }}>
                <View style={{ flex: 1, paddingRight: 8 }}>
                  <Text style={[s.body, { fontWeight: "600" }]}>+{m.toNumber}</Text>
                  <Text style={s.muted}>{m.eventName} · {dateTime(m.createdOn)}</Text>
                </View>
                <Badge label={m.status === "Demo" ? "Demo, not sent" : m.status} tone={TONE[m.status] || "gray"} />
              </View>
              <Text style={[s.body, { marginTop: 4 }]}>{m.body}</Text>
              {!!m.lastError && <Text style={[s.muted, { color: C.red, marginTop: 2 }]}>{m.lastError}</Text>}
            </View>
          ))}
          {list.hasMore && <Button title="Show more" variant="ghost" onPress={list.more} loading={list.loading} style={{ marginTop: 10 }} />}
        </Card>
      )}
    </>
  );
}
