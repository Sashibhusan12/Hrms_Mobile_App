/**
 * Platform email (website: /app/superadmin/email-settings): mail server, subscription emails, email log.
 * Same calls as the website's MailServerForm, TemplatesPanel and EmailLog with platformMailApi.
 */
import React, { useEffect, useMemo, useRef, useState } from "react";
import { Text, View } from "react-native";
import { Alert } from "../../components/AlertHost";
import { get, post, put } from "../../lib/api";
import { useSession } from "../../lib/session";
import { Badge, Button, C, Card, Empty, ErrorBox, Field, Loading, s, SwitchRow, useLoad } from "../../components/ui";
import { Chips, Line, SearchBox, Sheet, usePaged } from "../../components/kit";
import { ChooseSheet, Dirty, HtmlPreview, ListRow, Notice, PickRow, Placeholders, Result, SecretField, Stats, fmtDateTime, isEmail, paged } from "./common";

const ROOT = "/PlatformMail";

/* ── Mail server ─────────────────────────────────────────────────── */

const SECURITY = [["Auto", "Auto (pick based on the port)"], ["StartTls", "STARTTLS (port 587)"], ["SslOnConnect", "SSL/TLS (port 465)"], ["None", "None (not recommended)"]];
const PRESETS = [
  { label: "Gmail", host: "smtp.gmail.com", port: 587, security: "StartTls" },
  { label: "Outlook", host: "smtp.office365.com", port: 587, security: "StartTls" },
  { label: "Zoho", host: "smtp.zoho.in", port: 465, security: "SslOnConnect" },
];
const toForm = (d) => ({
  host: d?.host || "", port: d?.port ? String(d.port) : "587", security: d?.security || "Auto", username: d?.username || "", password: "",
  clearPassword: false, fromEmail: d?.fromEmail || "", fromName: d?.fromName || "", replyTo: d?.replyTo || "", isEnabled: d?.isEnabled ?? true,
});
const same = (a, b) => Object.keys(a).every((k) => a[k] === b[k]);

export function MailServer() {
  const { user } = useSession();
  const { data: settings, error, loading, reload, setData } = useLoad(() => get(ROOT));
  const { data: queue } = useLoad(() => get(`${ROOT}/queue-status`).catch(() => null));
  const [form, setForm] = useState(toForm(null));
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const [saveErr, setSaveErr] = useState("");
  const [testTo, setTestTo] = useState(user?.email || "");
  const [testErr, setTestErr] = useState("");
  const [testing, setTesting] = useState(false);
  const [result, setResult] = useState(null);
  const [pick, setPick] = useState(false);

  useEffect(() => { if (settings) setForm(toForm(settings)); }, [settings]);
  const saved = useMemo(() => toForm(settings), [settings]);
  const dirty = !!settings && !same(form, saved);

  if (loading && !settings) return <Loading />;
  if (error && !settings) return <ErrorBox message={error} onRetry={reload} />;

  const set = (k) => (v) => { setForm((f) => ({ ...f, [k]: v })); setErrors((x) => ({ ...x, [k]: undefined })); };

  const save = async () => {
    const e = {};
    const port = Number(form.port);
    if (!form.host.trim()) e.host = "Enter the mail server (SMTP host), e.g. smtp.gmail.com.";
    if (!Number.isInteger(port) || port < 1 || port > 65535) e.port = "Port must be between 1 and 65535 (usually 587 or 465).";
    if (!isEmail(form.fromEmail)) e.fromEmail = "Enter a valid sender email address.";
    if (form.replyTo.trim() && !isEmail(form.replyTo)) e.replyTo = "Reply-to must be a valid email address.";
    setErrors(e);
    if (Object.keys(e).length) return;
    setSaving(true); setSaveErr("");
    try {
      const d = await put(ROOT, {
        host: form.host.trim(), port, security: form.security, username: form.username.trim() || null,
        password: form.clearPassword ? null : form.password || null, clearPassword: form.clearPassword,
        fromEmail: form.fromEmail.trim(), fromName: form.fromName.trim() || null, replyTo: form.replyTo.trim() || null, isEnabled: form.isEnabled,
      });
      setData(d);
      Alert.alert("Saved", "Mail server saved.");
    } catch (x) { setSaveErr(x.message); } finally { setSaving(false); }
  };

  const sendTest = async () => {
    if (!isEmail(testTo)) { setTestErr("Enter a valid email address to send the test to."); return; }
    setTestErr(""); setTesting(true); setResult(null);
    try {
      setResult(await post(`${ROOT}/test`, { to: testTo.trim() }));
      try { setData(await get(ROOT)); } catch { /* keep what we have */ }
    } catch (x) { setResult({ ok: false, message: x.message || "Couldn't send the test email." }); } finally { setTesting(false); }
  };

  const hasPassword = settings?.hasPassword;
  return (
    <>
      {queue && (
        <Notice tone={queue.connected || !queue.enabled ? "info" : "warn"} text={!queue.enabled ? "Email queue is turned off. Emails are sent directly." : queue.connected ? "Email queue: connected." : "Email queue offline. Emails are sent directly until it's back."} />
      )}
      <Card title="Server details">
        <Text style={[s.muted, { marginBottom: 6 }]}>Quick setup</Text>
        <Chips options={PRESETS.map((p) => [p.label, p.label])} value={null}
          onChange={(l) => { const p = PRESETS.find((x) => x.label === l); setForm((f) => ({ ...f, host: p.host, port: String(p.port), security: p.security })); setErrors((x) => ({ ...x, host: undefined, port: undefined })); }} />
        <Field label="Host *" value={form.host} onChangeText={set("host")} placeholder="smtp.gmail.com" autoCapitalize="none" autoCorrect={false} error={errors.host} />
        <Field label="Port *" value={form.port} onChangeText={(t) => set("port")(t.replace(/[^0-9]/g, ""))} keyboardType="number-pad" error={errors.port} maxLength={5} />
        <PickRow label="Security" value={SECURITY.find((x) => x[0] === form.security)?.[1]} onPress={() => setPick(true)} />
        <Field label="Username" value={form.username} onChangeText={set("username")} placeholder="Usually your full email address" autoCapitalize="none" autoCorrect={false} />
        <SecretField label="Password" value={form.password} onChangeText={set("password")} saved={hasPassword} editable={!form.clearPassword}
          hint={`${hasPassword ? "Leave blank to keep the saved password. " : ""}Gmail and Outlook need an app password, not your normal sign-in password.`} />
        {hasPassword && <SwitchRow label="Remove saved password" value={form.clearPassword} onValueChange={set("clearPassword")} />}
        <Field label="Sender email *" value={form.fromEmail} onChangeText={set("fromEmail")} placeholder="hr@yourcompany.com" keyboardType="email-address" autoCapitalize="none" error={errors.fromEmail} />
        <Field label="Sender name" value={form.fromName} onChangeText={set("fromName")} placeholder="e.g. Acme HR" />
        <Field label="Reply-to" value={form.replyTo} onChangeText={set("replyTo")} placeholder="Optional. Where replies should go" keyboardType="email-address" autoCapitalize="none" error={errors.replyTo} />
        <SwitchRow label="Send emails from this server" value={form.isEnabled} onValueChange={set("isEnabled")} />
        <Dirty show={dirty} />
        {!!saveErr && <ErrorBox message={saveErr} />}
        <Button title="Save mail server" onPress={save} loading={saving} />
      </Card>
      <Card title="Send test email">
        <Text style={[s.muted, { marginBottom: 10 }]}>Check that the saved settings work. Login codes and password resets depend on this server, so test after every change.</Text>
        {dirty && <Notice tone="warn" text="The test uses the saved settings. Save your changes first." />}
        <Field label="Send to" value={testTo} onChangeText={(t) => { setTestTo(t); setTestErr(""); }} keyboardType="email-address" autoCapitalize="none" placeholder="you@yourcompany.com" error={testErr} />
        <Button title="Send test email" variant="dark" onPress={sendTest} loading={testing} />
        {!!result && <Result ok={result.ok} text={result.message} />}
        {!!settings?.lastTestOn && (
          <Text style={[s.muted, { marginTop: 10 }]}>Last test: {fmtDateTime(settings.lastTestOn)}, <Text style={{ color: settings.lastTestOk ? C.accent : C.red, fontWeight: "700" }}>{settings.lastTestOk ? "worked" : `failed${settings.lastTestError ? `: ${settings.lastTestError}` : ""}`}</Text></Text>
        )}
      </Card>
      <ChooseSheet visible={pick} title="Security" options={SECURITY} value={form.security} onClose={() => setPick(false)} onPick={(v) => { set("security")(v); setPick(false); }} />
    </>
  );
}

/* ── Subscription emails (templates) ─────────────────────────────── */

const HOURS = [["", "Not set"], ...Array.from({ length: 24 }, (_, h) => [String(h), `${String(h).padStart(2, "0")}:00`])];
const toDraft = (t) => ({ subject: t?.subject || "", body: t?.body || "", isEnabled: !!t?.isEnabled, ccAdmin: !!t?.ccAdmin, sendHour: t?.sendHour == null ? "" : String(t.sendHour) });

function TemplateEditor({ template, onBack, onSaved }) {
  const [draft, setDraft] = useState(() => toDraft(template));
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState("");
  const [preview, setPreview] = useState({ loading: true, subject: "", html: "", error: "" });
  const [pickHour, setPickHour] = useState(false);
  const focus = useRef("body");
  const sel = useRef({ subject: null, body: null });
  const seq = useRef(0);
  const saved = useMemo(() => toDraft(template), [template]);
  const dirty = !same(draft, saved);

  useEffect(() => {
    const id = ++seq.current;
    setPreview((p) => ({ ...p, loading: true }));
    const timer = setTimeout(async () => {
      try {
        const r = await post(`${ROOT}/templates/${template.eventKey}/preview`, { subject: draft.subject, body: draft.body });
        if (id === seq.current) setPreview({ loading: false, subject: r?.subject || "", html: r?.html || "", error: "" });
      } catch (x) { if (id === seq.current) setPreview((p) => ({ ...p, loading: false, error: x.message || "Couldn't build the preview." })); }
    }, 600);
    return () => clearTimeout(timer);
  }, [template.eventKey, draft.subject, draft.body]);

  const insert = (token) => {
    const f = focus.current;
    const v = draft[f];
    const r = sel.current[f] || { start: v.length, end: v.length };
    setDraft((d) => ({ ...d, [f]: v.slice(0, r.start) + token + v.slice(r.end) }));
    sel.current[f] = { start: r.start + token.length, end: r.start + token.length };
  };

  const save = async () => {
    const e = {};
    if (!draft.subject.trim()) e.subject = "Add a subject.";
    else if (draft.subject.length > 300) e.subject = "Keep the subject under 300 characters.";
    if (!draft.body.trim()) e.body = "Write the email text.";
    setErrors(e);
    if (Object.keys(e).length) return;
    setSaving(true); setErr("");
    try {
      const t = await put(`${ROOT}/templates/${template.eventKey}`, {
        subject: draft.subject.trim(), body: draft.body, isEnabled: draft.isEnabled,
        ccAdmin: template.supportsCcAdmin ? draft.ccAdmin : false,
        sendHour: template.supportsSendHour && draft.sendHour !== "" ? Number(draft.sendHour) : null,
      });
      onSaved(t); setDraft(toDraft(t));
      Alert.alert("Saved", `"${template.name}" saved.`);
    } catch (x) { setErr(x.message); } finally { setSaving(false); }
  };

  const reset = () => Alert.alert("Reset to default?", `Replace your wording for "${template.name}" with the built-in default? Your on/off and timing choices are reset too.`, [
    { text: "Keep", style: "cancel" },
    { text: "Reset", style: "destructive", onPress: async () => {
      try { const t = await post(`${ROOT}/templates/${template.eventKey}/reset`); onSaved(t); setDraft(toDraft(t)); }
      catch (x) { Alert.alert("Could not reset", x.message); }
    } },
  ]);

  const back = () => (dirty
    ? Alert.alert("Discard changes?", "You have unsaved changes to this email. Leave without saving?", [{ text: "Stay", style: "cancel" }, { text: "Discard", style: "destructive", onPress: onBack }])
    : onBack());

  return (
    <>
      <Button title="All emails" variant="ghost" small onPress={back} style={{ alignSelf: "flex-start", marginBottom: 12 }} />
      <Card title={template.name} right={template.isCustomised ? <Badge label="Customised" tone="blue" /> : null}>
        <Text style={[s.muted, { marginBottom: 12 }]}>{template.description} Who gets it: {template.recipients}.</Text>
        <SwitchRow label="Send this email" value={draft.isEnabled} onValueChange={(v) => setDraft((d) => ({ ...d, isEnabled: v }))} />
        <Field label="Subject *" value={draft.subject} maxLength={300} error={errors.subject} onFocus={() => { focus.current = "subject"; }}
          onSelectionChange={(e) => { sel.current.subject = e.nativeEvent.selection; }} onChangeText={(t) => { setDraft((d) => ({ ...d, subject: t })); setErrors((x) => ({ ...x, subject: undefined })); }} />
        <Field label="Message *" value={draft.body} multiline error={errors.body} hint="Plain text. Leave a blank line to start a new paragraph."
          onFocus={() => { focus.current = "body"; }} onSelectionChange={(e) => { sel.current.body = e.nativeEvent.selection; }}
          onChangeText={(t) => { setDraft((d) => ({ ...d, body: t })); setErrors((x) => ({ ...x, body: undefined })); }} />
        <Placeholders names={template.placeholders} onPick={insert} />
        {template.supportsSendHour && <PickRow label="Send at (company time)" value={HOURS.find((h) => h[0] === draft.sendHour)?.[1]} onPress={() => setPickHour(true)} />}
        {template.supportsCcAdmin && <SwitchRow label="CC Admin" value={draft.ccAdmin} onValueChange={(v) => setDraft((d) => ({ ...d, ccAdmin: v }))} />}
        <Dirty show={dirty} />
        {!!err && <ErrorBox message={err} />}
        <View style={{ flexDirection: "row", gap: 10 }}>
          {template.isCustomised && <Button title="Reset" variant="ghost" onPress={reset} style={{ flex: 1 }} />}
          <Button title="Save" onPress={save} loading={saving} style={{ flex: 1 }} />
        </View>
      </Card>
      <Card title="Preview" right={preview.loading ? <Text style={s.muted}>Updating…</Text> : null}>
        {preview.error ? <ErrorBox message={preview.error} /> : (
          <>
            <Text style={s.muted}>Subject</Text>
            <Text style={[s.body, { fontWeight: "700", marginBottom: 10 }]}>{preview.subject || "—"}</Text>
            {preview.html ? <HtmlPreview html={preview.html} /> : <Loading rows={1} />}
            <Text style={[s.muted, { marginTop: 8 }]}>Filled with sample details so you can see how it reads.</Text>
          </>
        )}
      </Card>
      <ChooseSheet visible={pickHour} title="Send at" options={HOURS} value={draft.sendHour} onClose={() => setPickHour(false)}
        onPick={(v) => { setDraft((d) => ({ ...d, sendHour: v })); setPickHour(false); }} />
    </>
  );
}

export function Templates() {
  const { data, error, loading, reload, setData } = useLoad(() => get(`${ROOT}/templates`));
  const [key, setKey] = useState(null);
  if (loading && !data) return <Loading />;
  if (error && !data) return <ErrorBox message={error} onRetry={reload} />;
  const list = data || [];
  const selected = list.find((t) => t.eventKey === key);
  if (selected) return <TemplateEditor key={selected.eventKey} template={selected} onBack={() => setKey(null)} onSaved={(t) => setData(list.map((x) => (x.eventKey === t.eventKey ? t : x)))} />;
  return (
    <Card>
      {list.length === 0 && <Empty text="No email types found." />}
      {list.map((t, i) => (
        <ListRow key={t.eventKey} first={!i} onPress={() => setKey(t.eventKey)} title={t.name} sub={t.description}
          right={<Badge label={t.isEnabled ? "On" : "Off"} tone={t.isEnabled ? "green" : "gray"} />}>
          <Text style={[s.muted, { fontSize: 12.5 }]}>Who gets it: {t.recipients}</Text>
          {t.isCustomised && <View style={{ marginTop: 4 }}><Badge label="Customised" tone="blue" /></View>}
        </ListRow>
      ))}
    </Card>
  );
}

/* ── Email log ───────────────────────────────────────────────────── */

const STATUS = [["", "All"], ["Queued", "Queued"], ["Sending", "Sending"], ["Sent", "Sent"], ["Failed", "Failed"]];
const TONE = { Sent: "green", Failed: "red", Queued: "amber", Sending: "amber" };
const canResend = (m) => (m.status === "Sent" || m.status === "Failed") && m.eventKey !== "test";

function LogDetail({ id, onClose, onResent }) {
  const { data: item, error } = useLoad(() => get(`${ROOT}/log/${id}`), [id]);
  const [busy, setBusy] = useState(false);
  const resend = async () => {
    setBusy(true);
    try { const r = await post(`${ROOT}/log/${id}/resend`); Alert.alert("Done", r?.message || "Queued to send again."); onResent(); }
    catch (x) { Alert.alert("Could not send it again", x.message); } finally { setBusy(false); }
  };
  return (
    <Sheet visible onClose={onClose} title={item?.subject || "Email"}>
      {error ? <ErrorBox message={error} /> : !item ? <Loading rows={1} /> : (
        <>
          <Line label="Type" value={item.eventName || item.eventKey} />
          <Line label="To" value={item.toAddresses || "—"} />
          <Line label="Cc" value={item.ccAddresses} />
          <Line label="Bcc" value={item.bccAddresses} />
          <Line label="Status" value={`${item.status}${item.attempts > 1 ? ` (${item.attempts} tries)` : ""}`} />
          <Line label="Created" value={fmtDateTime(item.createdOn)} />
          <Line label="Sent" value={item.sentOn ? fmtDateTime(item.sentOn) : "Not yet"} />
          {!!item.sentVia && <Line label="Sent via" value={item.sentVia === "Platform" ? "Platform default account" : "Company mail server"} />}
          {item.hasCalendarInvite && <Line label="Attachment" value="Calendar invite attached" />}
          {!!item.lastError && <View style={{ marginTop: 8 }}><Notice tone="error" text={item.lastError} /></View>}
          <View style={{ marginVertical: 10 }}><HtmlPreview html={item.bodyHtml} height={320} /></View>
          <View style={{ flexDirection: "row", gap: 10 }}>
            <Button title="Close" variant="ghost" onPress={onClose} style={{ flex: 1 }} />
            {canResend(item) && <Button title="Send again" onPress={resend} loading={busy} style={{ flex: 1 }} />}
          </View>
        </>
      )}
    </Sheet>
  );
}

export function MailLog() {
  const [status, setStatus] = useState("");
  const [eventKey, setEventKey] = useState("");
  const [search, setSearch] = useState("");
  const [openId, setOpenId] = useState(null);
  const [pick, setPick] = useState(false);
  const list = usePaged(async (page) => paged(await get(`${ROOT}/log`, { status, eventKey, search, page, pageSize: 25 })), [status, eventKey, search]);
  const summary = useLoad(() => get(`${ROOT}/log/summary`).catch(() => null));
  const types = useLoad(() => get(`${ROOT}/templates`).then((l) => (l || []).map((t) => [t.eventKey, t.name])).catch(() => []));
  const typeOptions = [["", "All types"], ...(types.data || []), ["test", "Test email"]];
  const pending = list.items.some((m) => m.status === "Queued" || m.status === "Sending");

  // Keep refreshing while something is still on its way.
  const reloadRef = useRef(list.reload);
  reloadRef.current = list.reload;
  useEffect(() => {
    if (!pending) return undefined;
    const t = setInterval(() => reloadRef.current(), 15000);
    return () => clearInterval(t);
  }, [pending]);

  return (
    <>
      <Stats items={[
        { label: "Queued (30 days)", value: summary.data?.queued, icon: "time", tone: "amber" },
        { label: "Sent (30 days)", value: summary.data?.sent, icon: "checkmark-circle", tone: "green" },
        { label: "Failed (30 days)", value: summary.data?.failed, icon: "close-circle", tone: "red", onPress: () => setStatus("Failed") },
      ]} />
      <SearchBox value={search} onChange={setSearch} placeholder="Subject or email address" />
      <Chips options={STATUS} value={status} onChange={setStatus} />
      <PickRow value={typeOptions.find((x) => x[0] === eventKey)?.[1]} onPress={() => setPick(true)} />
      {!!list.error && <ErrorBox message={list.error} onRetry={list.reload} />}
      {list.loading && !list.items.length && <Loading />}
      <Card>
        {!list.loading && !list.items.length && <Empty text={status || eventKey || search ? "No emails match these filters." : "No emails have been sent yet."} />}
        {list.items.map((m, i) => (
          <ListRow key={m.mailId} first={!i} onPress={() => setOpenId(m.mailId)} title={m.subject || "(no subject)"}
            sub={`${m.eventName || m.eventKey} · ${fmtDateTime(m.createdOn)}`} right={<Badge label={m.status} tone={TONE[m.status] || "gray"} />}>
            <Text style={s.muted} numberOfLines={1}>To {m.toAddresses}{m.sentVia ? ` · via ${m.sentVia}` : ""}{m.attempts > 1 ? ` · ${m.attempts} tries` : ""}</Text>
          </ListRow>
        ))}
        {list.hasMore && <Button title="Show more" variant="ghost" onPress={list.more} loading={list.loading} style={{ marginTop: 10 }} />}
        {pending && <Text style={[s.muted, { marginTop: 8 }]}>Refreshing every 15 seconds while emails are on their way.</Text>}
      </Card>
      {openId && <LogDetail id={openId} onClose={() => setOpenId(null)} onResent={() => { setOpenId(null); list.reload(); summary.reload(); }} />}
      <ChooseSheet visible={pick} title="Email type" options={typeOptions} value={eventKey} searchable onClose={() => setPick(false)} onPick={(v) => { setEventKey(v); setPick(false); }} />
    </>
  );
}
