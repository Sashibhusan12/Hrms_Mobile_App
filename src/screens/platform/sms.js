/**
 * Platform SMS (website: /app/superadmin/sms-settings → PlatformSmsSettings): account, messages, SMS log.
 */
import React, { useEffect, useRef, useState } from "react";
import { Text, View } from "react-native";
import { Alert } from "../../components/AlertHost";
import { get, post, put } from "../../lib/api";
import { Badge, Button, C, Card, Empty, ErrorBox, Field, Loading, s, SwitchRow, useLoad } from "../../components/ui";
import { Chips, usePaged } from "../../components/kit";
import { ChooseSheet, Dirty, ListRow, Notice, PickRow, Placeholders, Result, SecretField, fmtDateTime, paged } from "./common";

const ROOT = "/PlatformSms";

const PROVIDERS = [["Demo", "Demo (for practice, nothing is sent)"], ["Fast2Sms", "Fast2SMS"], ["Msg91", "MSG91"], ["Twilio", "Twilio"], ["Custom", "Other provider (web address)"]];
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

/** Loads the account once for all tabs. */
export const useSmsAccount = () => useLoad(() => get(ROOT));

export function SmsAccount({ data, setData, reload }) {
  const [form, setForm] = useState(() => toForm(data));
  const [busy, setBusy] = useState("");
  const [to, setTo] = useState("");
  const [result, setResult] = useState(null);
  const [err, setErr] = useState("");
  const [pick, setPick] = useState(null);
  useEffect(() => setForm(toForm(data)), [data]);

  const dirty = JSON.stringify(form) !== JSON.stringify(toForm(data));
  const set = (k) => (v) => setForm((f) => ({ ...f, [k]: v }));
  const p = form.provider;
  const keySaved = data.hasSecret && data.provider === p && (p !== "Custom" || form.customUrl.trim() === (data.customUrl || ""));

  const save = async () => {
    setBusy("save"); setErr("");
    try { setData(await put(ROOT, form)); setResult(null); Alert.alert("Saved", "SMS account saved."); }
    catch (x) { setErr(x.message); } finally { setBusy(""); }
  };
  const test = async () => {
    setBusy("test"); setResult(null);
    try { setResult(await post(`${ROOT}/test`, { to })); reload(); } catch (x) { setResult({ ok: false, message: x.message }); } finally { setBusy(""); }
  };

  return (
    <>
      <Card title="SMS account">
        <PickRow label="Provider *" value={PROVIDERS.find((x) => x[0] === p)?.[1] || p} onPress={() => setPick("provider")} />
        <Field label="Country code *" value={form.countryCode} onChangeText={(t) => set("countryCode")(t.replace(/[^0-9]/g, ""))} keyboardType="number-pad" maxLength={4} hint="Added to 10-digit numbers. India is 91." />
        <Text style={[s.muted, { marginBottom: 12 }]}>{HELP[p]}</Text>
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
            <SecretField label={`${p === "Twilio" ? "Auth token" : "API key"}${p !== "Custom" ? " *" : ""}`} value={form.apiSecret} onChangeText={set("apiSecret")} saved={keySaved}
              hint={keySaved ? "Leave blank to keep the saved one." : undefined} />
            <Field label={p === "Twilio" ? "Send from *" : "Sender ID"} value={form.senderId} onChangeText={set("senderId")} placeholder={p === "Twilio" ? "+14155550100" : "e.g. ACMEHR"} maxLength={50} autoCapitalize="characters" />
          </>
        )}
        <SwitchRow label="Send SMS" value={!!form.isEnabled} onValueChange={set("isEnabled")} />
        <Text style={[s.muted, { marginTop: -6, marginBottom: 12 }]}>Turn off to stop all SMS from this account.</Text>
        <Dirty show={dirty} />
        {!!err && <ErrorBox message={err} />}
        <Button title="Save SMS account" loading={busy === "save"} onPress={save} />
      </Card>
      <Card title="Send test SMS">
        {!data.isConfigured ? <Text style={s.muted}>Save the SMS account first, then send a test.</Text> : (
          <>
            {dirty && <Notice tone="warn" text="The test uses the saved account. Save your changes first." />}
            <Field label="Mobile number" value={to} onChangeText={setTo} keyboardType="phone-pad" placeholder="98765 43210" />
            <Button title="Send test SMS" variant="dark" loading={busy === "test"} disabled={!to.trim()} onPress={test} />
          </>
        )}
        {!!result && <Result ok={result.ok} text={result.message} />}
        {!!data.lastTestOn && !result && (
          <Text style={[s.muted, { marginTop: 10 }]}>Last test: {fmtDateTime(data.lastTestOn)}, <Text style={{ color: data.lastTestOk ? C.accent : C.red, fontWeight: "700" }}>{data.lastTestOk ? "worked" : `failed. ${data.lastTestError || ""}`}</Text></Text>
        )}
      </Card>
      <ChooseSheet visible={pick === "provider"} title="Provider" options={PROVIDERS} value={p} onClose={() => setPick(null)} onPick={(v) => { set("provider")(v); setPick(null); }} />
    </>
  );
}

function Message({ item, onSaved }) {
  const [form, setForm] = useState({ body: item.body, providerTemplateId: item.providerTemplateId || "", isEnabled: item.isEnabled });
  const [busy, setBusy] = useState("");
  const sel = useRef(null);
  const dirty = form.body !== item.body || form.providerTemplateId !== (item.providerTemplateId || "") || form.isEnabled !== item.isEnabled;

  const run = (what, work, done) => async () => {
    setBusy(what);
    try {
      const t = await work();
      setForm({ body: t.body, providerTemplateId: t.providerTemplateId || "", isEnabled: t.isEnabled });
      onSaved(t);
      Alert.alert("Saved", done);
    } catch (x) { Alert.alert("Couldn't save the message", x.message); } finally { setBusy(""); }
  };
  const insert = (token) => {
    const r = sel.current || { start: form.body.length, end: form.body.length };
    setForm((f) => ({ ...f, body: `${f.body.slice(0, r.start)}${token}${f.body.slice(r.end)}`.slice(0, 500) }));
    sel.current = { start: r.start + token.length, end: r.start + token.length };
  };

  return (
    <Card title={item.name} right={<Badge label={form.isEnabled ? "On" : "Off"} tone={form.isEnabled ? "green" : "gray"} />}>
      <Text style={[s.muted, { marginBottom: 10 }]}>{item.description} Who gets it: {item.recipients}.</Text>
      <SwitchRow label="Send this SMS" value={!!form.isEnabled} onValueChange={(v) => setForm((f) => ({ ...f, isEnabled: v }))} />
      <Field label="Message" value={form.body} multiline maxLength={500} onSelectionChange={(e) => { sel.current = e.nativeEvent.selection; }}
        onChangeText={(t) => setForm((f) => ({ ...f, body: t }))} hint={`${form.body.length} of 500 characters. A long SMS can be charged as two or more.`} />
      <Placeholders names={item.placeholders} onPick={insert} />
      <Field label="DLT / provider template ID" value={form.providerTemplateId} maxLength={100} placeholder="From your SMS provider"
        onChangeText={(t) => setForm((f) => ({ ...f, providerTemplateId: t }))} hint="Indian mobile networks only deliver registered (DLT) messages. Use the same text here as in the registered one." />
      <Dirty show={dirty} />
      <View style={{ flexDirection: "row", gap: 10 }}>
        {item.isCustomised && <Button title="Reset" variant="ghost" loading={busy === "reset"} onPress={run("reset", () => post(`${ROOT}/templates/${item.eventKey}/reset`), "Back to the default message.")} style={{ flex: 1 }} />}
        <Button title="Save message" loading={busy === "save"} disabled={!dirty} onPress={run("save", () => put(`${ROOT}/templates/${item.eventKey}`, form), "Message saved.")} style={{ flex: 1 }} />
      </View>
    </Card>
  );
}

export function SmsMessages() {
  const { data, error, reload, setData } = useLoad(() => get(`${ROOT}/templates`));
  if (error && !data) return <ErrorBox message={error} onRetry={reload} />;
  if (!data) return <Loading />;
  if (!data.length) return <Card><Empty text="No messages found." /></Card>;
  return data.map((t) => <Message key={t.eventKey} item={t} onSaved={(n) => setData(data.map((x) => (x.eventKey === n.eventKey ? n : x)))} />);
}

const TONE = { Sent: "green", Failed: "red", Queued: "amber", Sending: "amber", Demo: "blue" };

export function SmsLog() {
  const [status, setStatus] = useState("");
  const list = usePaged(async (page) => paged(await get(`${ROOT}/log`, { status, page, pageSize: 25 })), [status]);
  return (
    <>
      <Chips options={[["", "All"], ["Sent", "Sent"], ["Failed", "Failed"], ["Queued", "Queued"], ["Demo", "Demo (not sent)"]]} value={status} onChange={setStatus} />
      {!!list.error && <ErrorBox message={list.error} onRetry={list.reload} />}
      {list.loading && !list.items.length && <Loading />}
      <Card>
        {!list.loading && !list.items.length && <Empty text="No SMS yet." />}
        {list.items.map((m, i) => (
          <ListRow key={m.smsId} first={!i} chevron={false} title={`+${m.toNumber}`} sub={`${m.eventName || ""} · ${fmtDateTime(m.createdOn)}`}
            right={<Badge label={m.status === "Demo" ? "Demo, not sent" : m.status} tone={TONE[m.status] || "gray"} />}>
            <Text style={[s.body, { marginTop: 4 }]}>{m.body}</Text>
            {!!m.lastError && <Text style={[s.error, { marginTop: 4 }]}>{m.lastError}</Text>}
          </ListRow>
        ))}
        {list.hasMore && <Button title="Show more" variant="ghost" onPress={list.more} loading={list.loading} style={{ marginTop: 10 }} />}
      </Card>
    </>
  );
}
