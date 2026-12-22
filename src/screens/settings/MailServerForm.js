import React, { useEffect, useMemo, useState } from "react";
import { Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useNavigation } from "expo-router";
import { useSession } from "../../lib/session";
import { Badge, Button, C, Card, ErrorBox, Field, Loading, s, SwitchRow, useLoad } from "../../components/ui";
import { DirtyNote, Notice, Picker, Result, dateTime, isEmail, useLeaveGuard } from "./shared";

const SECURITY = [
  ["Auto", "Auto (pick based on the port)"],
  ["StartTls", "STARTTLS (port 587)"],
  ["SslOnConnect", "SSL/TLS (port 465)"],
  ["None", "None (not recommended)"],
];
const PRESETS = [
  { label: "Gmail", host: "smtp.gmail.com", port: 587, security: "StartTls" },
  { label: "Outlook / Office 365", host: "smtp.office365.com", port: 587, security: "StartTls" },
  { label: "Zoho", host: "smtp.zoho.in", port: 465, security: "SslOnConnect" },
];

const toForm = (d) => ({
  host: d?.host || "", port: d?.port ? String(d.port) : "587", security: d?.security || "Auto",
  username: d?.username || "", password: "", clearPassword: false,
  fromEmail: d?.fromEmail || "", fromName: d?.fromName || "", replyTo: d?.replyTo || "", isEnabled: d?.isEnabled ?? true,
});
const same = (a, b) => Object.keys(a).every((k) => a[k] === b[k]);

/** Mail server settings and a test email. api: companyMail or platformMail. The saved password is never shown. */
export default function MailServerForm({ api, showPlatformNotice = false, testHint }) {
  const { user } = useSession();
  const { data, error, loading, reload, setData } = useLoad(api.get, [api]);
  const queueLoad = useLoad(() => api.queueStatus().catch(() => null), [api]);
  const queue = queueLoad.data;

  const [form, setForm] = useState(toForm(null));
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const [saveErr, setSaveErr] = useState("");
  const [saved, setSaved] = useState(false);
  const [testTo, setTestTo] = useState(user?.email || "");
  const [testErr, setTestErr] = useState("");
  const [testing, setTesting] = useState(false);
  const [result, setResult] = useState(null);

  const base = useMemo(() => toForm(data), [data]);
  const dirty = !!data && !same(form, base);
  useLeaveGuard(useNavigation(), dirty);
  // Keep what the user typed when the screen comes back into view.
  useEffect(() => { if (data && !dirty) setForm(toForm(data)); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [data]);

  const set = (k) => (v) => { setForm((f) => ({ ...f, [k]: v })); setErrors((x) => ({ ...x, [k]: undefined })); setSaved(false); };

  const validate = () => {
    const next = {};
    const port = Number(form.port);
    if (!form.host.trim()) next.host = "Enter the mail server (SMTP host), e.g. smtp.gmail.com.";
    if (!Number.isInteger(port) || port < 1 || port > 65535) next.port = "Port must be between 1 and 65535 (usually 587 or 465).";
    if (!isEmail(form.fromEmail)) next.fromEmail = "Enter a valid sender email address.";
    if (form.replyTo.trim() && !isEmail(form.replyTo)) next.replyTo = "Reply-to must be a valid email address.";
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const save = async () => {
    if (!validate()) return;
    setSaving(true); setSaveErr("");
    try {
      const d = await api.save({
        host: form.host.trim(), port: Number(form.port), security: form.security,
        username: form.username.trim() || null,
        password: form.clearPassword ? null : form.password || null,
        clearPassword: form.clearPassword,
        fromEmail: form.fromEmail.trim(), fromName: form.fromName.trim() || null, replyTo: form.replyTo.trim() || null,
        isEnabled: form.isEnabled,
      });
      setData(d); setForm(toForm(d)); setSaved(true);
    } catch (e) { setSaveErr(e.message); } finally { setSaving(false); }
  };

  const sendTest = async () => {
    if (!isEmail(testTo)) { setTestErr("Enter a valid email address to send the test to."); return; }
    setTestErr(""); setTesting(true); setResult(null);
    try {
      setResult(await api.test(testTo.trim()));
      try { setData(await api.get()); } catch { /* keep what we have */ }
    } catch (e) { setResult({ ok: false, message: e.message || "Couldn't send the test email." }); } finally { setTesting(false); }
  };

  if (loading && !data) return <Loading />;
  if (error && !data) return <ErrorBox message={error} onRetry={reload} />;
  const hasPassword = data?.hasPassword;

  return (
    <>
      {showPlatformNotice && data?.usingPlatformDefault && <Notice>You haven't set up your own mail server yet, so emails are sent from the platform's default account.</Notice>}
      {queue && (
        <View style={{ flexDirection: "row", alignItems: "center", marginBottom: 12, gap: 6 }}>
          <Ionicons name="radio" size={15} color={queue.connected ? C.accent : C.amber} />
          <Text style={[s.muted, { flex: 1 }]}>
            {!queue.enabled ? "Email queue is turned off. Emails are sent directly." : queue.connected ? "Email queue: connected" : "Email queue offline. Emails are sent directly until it's back."}
          </Text>
        </View>
      )}

      <Card title="Server details">
        <Text style={s.label}>Quick setup</Text>
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8, marginBottom: 14 }}>
          {PRESETS.map((p) => (
            <Button key={p.label} title={p.label} small variant="ghost" icon={<Ionicons name="server-outline" size={15} color={C.accent} />}
              onPress={() => { setForm((f) => ({ ...f, host: p.host, port: String(p.port), security: p.security })); setErrors((x) => ({ ...x, host: undefined, port: undefined })); }} />
          ))}
        </View>
        <Field label="Host *" value={form.host} onChangeText={set("host")} placeholder="smtp.gmail.com" autoCapitalize="none" autoCorrect={false} error={errors.host} />
        <Field label="Port *" value={form.port} onChangeText={set("port")} keyboardType="number-pad" maxLength={5} error={errors.port} />
        <Picker label="Security" value={form.security} options={SECURITY} onChange={set("security")} />
        <Field label="Username" value={form.username} onChangeText={set("username")} placeholder="Usually your full email address" autoCapitalize="none" autoCorrect={false} />
        <Field label="Password" value={form.password} onChangeText={set("password")} secureTextEntry autoCapitalize="none" autoCorrect={false}
          editable={!form.clearPassword} placeholder={hasPassword ? "•••••• saved" : ""}
          hint={`${hasPassword ? "Leave blank to keep the saved password. " : ""}Gmail and Outlook need an app password, not your normal sign-in password.`} />
        {hasPassword && <SwitchRow label="Remove saved password" value={form.clearPassword} onValueChange={set("clearPassword")} />}
        <Field label="Sender email *" value={form.fromEmail} onChangeText={set("fromEmail")} placeholder="hr@yourcompany.com" keyboardType="email-address" autoCapitalize="none" error={errors.fromEmail} />
        <Field label="Sender name" value={form.fromName} onChangeText={set("fromName")} placeholder="e.g. Acme HR" />
        <Field label="Reply-to" value={form.replyTo} onChangeText={set("replyTo")} placeholder="Optional. Where replies should go" keyboardType="email-address" autoCapitalize="none" error={errors.replyTo} />
        <SwitchRow label="Send emails from this server" value={form.isEnabled} onValueChange={set("isEnabled")} />
        <Text style={[s.muted, { marginTop: -8, marginBottom: 14 }]}>{showPlatformNotice ? "Turn off to fall back to the platform's default account." : "Turn off to stop using this server."}</Text>
        {!!saveErr && <ErrorBox message={saveErr} />}
        {saved && !dirty && <Notice tone="success">Mail server saved.</Notice>}
        <DirtyNote dirty={dirty} />
        <Button title="Save mail server" onPress={save} loading={saving} />
      </Card>

      <Card title="Send test email">
        <Text style={[s.muted, { marginBottom: 12 }]}>{testHint || "Check that the saved settings work by sending a short email."}</Text>
        {dirty && <Notice tone="warn">The test uses the saved settings. Save your changes first.</Notice>}
        <Field label="Send to" value={testTo} onChangeText={(t) => { setTestTo(t); setTestErr(""); }} placeholder="you@yourcompany.com"
          keyboardType="email-address" autoCapitalize="none" error={testErr} onSubmitEditing={sendTest} />
        <Button title="Send test email" onPress={sendTest} loading={testing} icon={<Ionicons name="send" size={16} color="#fff" />} />
        <View style={{ height: 12 }} />
        <Result result={result} />
        {!!data?.lastTestOn && (
          <View style={{ flexDirection: "row", alignItems: "center", flexWrap: "wrap", gap: 6 }}>
            <Text style={s.muted}>Last test: {dateTime(data.lastTestOn)}</Text>
            <Badge label={data.lastTestOk ? "Worked" : "Failed"} tone={data.lastTestOk ? "green" : "red"} />
          </View>
        )}
        {!!data?.lastTestOn && !data.lastTestOk && !!data.lastTestError && <Text style={[s.muted, { color: C.red, marginTop: 6 }]}>{data.lastTestError}</Text>}
      </Card>
    </>
  );
}
