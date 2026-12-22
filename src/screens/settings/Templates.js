import React, { useEffect, useMemo, useRef, useState } from "react";
import { Text, View } from "react-native";
import { Alert } from "../../components/AlertHost";
import { router, useNavigation } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { Badge, Button, C, Card, Empty, ErrorBox, Field, Loading, s, SwitchRow, Tap, useLoad } from "../../components/ui";
import { DirtyNote, EmailPreview, Notice, Picker, PlaceholderChips, insertAt, rowStyle, useLeaveGuard } from "./shared";

const HOURS = Array.from({ length: 24 }, (_, h) => [String(h), `${String(h).padStart(2, "0")}:00`]);

const toDraft = (t) => ({
  subject: t?.subject || "", body: t?.body || "", isEnabled: !!t?.isEnabled, ccAdmin: !!t?.ccAdmin,
  sendHour: t?.sendHour === null || t?.sendHour === undefined ? "" : String(t.sendHour),
});
const same = (a, b) => Object.keys(a).every((k) => a[k] === b[k]);

/** The automatic emails. Tapping one opens the editor. */
export function TemplateList({ api, platform }) {
  const { data, error, loading, reload } = useLoad(api.templates, [api]);
  if (error && !data) return <ErrorBox message={error} onRetry={reload} />;
  if (loading && !data) return <Loading />;
  return (
    <Card>
      {(data || []).length === 0 && <Empty text="No email types found." />}
      {(data || []).map((t, i) => (
        <Tap key={t.eventKey} accessibilityRole="button" style={rowStyle(i)}
          onPress={() => router.push({ pathname: "/settings/email-template", params: { key: t.eventKey, ...(platform && { platform: "1" }) } })}>
          <View style={{ flexDirection: "row", alignItems: "center" }}>
            <View style={{ flex: 1, paddingRight: 8 }}>
              <View style={{ flexDirection: "row", alignItems: "center", flexWrap: "wrap", gap: 6 }}>
                <Text style={[s.body, { fontWeight: "700" }]}>{t.name}</Text>
                {t.isCustomised && <Badge label="Customised" tone="blue" />}
              </View>
              {!!t.description && <Text style={s.muted}>{t.description}</Text>}
              {!!t.recipients && <Text style={[s.muted, { marginTop: 2 }]}><Ionicons name="people-outline" size={13} /> Who gets it: {t.recipients}</Text>}
            </View>
            <Badge label={t.isEnabled ? "On" : "Off"} tone={t.isEnabled ? "green" : "gray"} />
            <Ionicons name="chevron-forward" size={18} color={C.ink2} style={{ marginLeft: 4 }} />
          </View>
        </Tap>
      ))}
    </Card>
  );
}

/** Edit one email: on/off, subject, text, details, send hour, CC Admin; live preview. */
export function TemplateEditor({ api, eventKey }) {
  const navigation = useNavigation();
  const { data, error, loading, reload, setData } = useLoad(api.templates, [api]);
  const template = (data || []).find((t) => t.eventKey === eventKey) || null;

  const [draft, setDraft] = useState(toDraft(null));
  const [loadedKey, setLoadedKey] = useState(null);
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState("");
  const [msg, setMsg] = useState(null); // { tone, text }
  const [preview, setPreview] = useState({ loading: true, subject: "", html: "", error: "" });
  const sel = useRef({ subject: null, body: null });
  const lastFocus = useRef("body");
  const seq = useRef(0);

  useEffect(() => { if (template && loadedKey !== eventKey) { setDraft(toDraft(template)); setLoadedKey(eventKey); } }, [template, loadedKey, eventKey]);
  useEffect(() => { navigation.setOptions({ title: template?.name || "Email template" }); }, [navigation, template?.name]);

  const saved = useMemo(() => toDraft(template), [template]);
  const dirty = !!template && loadedKey === eventKey && !same(draft, saved);
  useLeaveGuard(navigation, dirty);

  // Live preview, after a short pause in typing.
  useEffect(() => {
    if (!template) return undefined;
    const id = ++seq.current;
    setPreview((p) => ({ ...p, loading: true }));
    const timer = setTimeout(async () => {
      try {
        const r = await api.previewTemplate(eventKey, { subject: draft.subject, body: draft.body });
        if (id === seq.current) setPreview({ loading: false, subject: r?.subject || "", html: r?.html || "", error: "" });
      } catch (e) {
        if (id === seq.current) setPreview((p) => ({ ...p, loading: false, error: e.message || "Couldn't build the preview." }));
      }
    }, 500);
    return () => clearTimeout(timer);
  }, [api, eventKey, !!template, draft.subject, draft.body]); // eslint-disable-line react-hooks/exhaustive-deps

  if (error && !data) return <ErrorBox message={error} onRetry={reload} />;
  if (loading && !data) return <Loading />;
  if (!template) return <Card><Empty text="This email type was not found." /></Card>;

  const set = (k) => (v) => { setDraft((d) => ({ ...d, [k]: v })); setErrors((x) => ({ ...x, [k]: undefined })); setMsg(null); };
  const insert = (token) => {
    const field = lastFocus.current === "subject" ? "subject" : "body";
    const { text } = insertAt(draft[field], sel.current[field], token);
    set(field)(field === "subject" ? text.slice(0, 300) : text);
  };
  const replace = (t) => {
    setData(data.map((x) => (x.eventKey === t.eventKey ? t : x)));
    setDraft(toDraft(t));
  };

  const save = async () => {
    const next = {};
    if (!draft.subject.trim()) next.subject = "Add a subject.";
    else if (draft.subject.length > 300) next.subject = "Keep the subject under 300 characters.";
    if (!draft.body.trim()) next.body = "Write the email text.";
    setErrors(next);
    if (Object.keys(next).length) return;
    setBusy("save"); setMsg(null);
    try {
      const t = await api.saveTemplate(eventKey, {
        subject: draft.subject.trim(), body: draft.body, isEnabled: draft.isEnabled,
        ccAdmin: template.supportsCcAdmin ? draft.ccAdmin : false,
        sendHour: template.supportsSendHour && draft.sendHour !== "" ? Number(draft.sendHour) : null,
      });
      replace(t);
      setMsg({ tone: "success", text: `"${template.name}" saved.` });
    } catch (e) { setMsg({ tone: "error", text: e.message || "Couldn't save the template." }); } finally { setBusy(""); }
  };

  const reset = () => Alert.alert("Reset to default", `Replace your wording for "${template.name}" with the built-in default? Your on/off and timing choices are reset too.`, [
    { text: "Keep", style: "cancel" },
    { text: "Reset to default", style: "destructive", onPress: async () => {
      setBusy("reset"); setMsg(null);
      try { replace(await api.resetTemplate(eventKey)); setMsg({ tone: "success", text: `"${template.name}" is back to the default wording.` }); }
      catch (e) { setMsg({ tone: "error", text: e.message || "Couldn't reset the template." }); } finally { setBusy(""); }
    } },
  ]);

  return (
    <>
      <View style={{ marginBottom: 12 }}>
        <View style={{ flexDirection: "row", alignItems: "center", flexWrap: "wrap", gap: 8 }}>
          <Text style={[s.h1, { fontSize: 21 }]}>{template.name}</Text>
          {template.isCustomised && <Badge label="Customised" tone="blue" />}
        </View>
        <Text style={[s.muted, { marginTop: 4 }]}>{template.description}{template.recipients ? ` Who gets it: ${template.recipients}.` : ""}</Text>
      </View>

      <Card title="Email">
        <SwitchRow label="Send this email" value={draft.isEnabled} onValueChange={set("isEnabled")} />
        <Text style={[s.muted, { marginTop: -8, marginBottom: 14 }]}>{draft.isEnabled ? "This email goes out automatically." : "This email is switched off and won't be sent."}</Text>
        <Field label="Subject *" value={draft.subject} onChangeText={set("subject")} maxLength={300} error={errors.subject}
          onFocus={() => { lastFocus.current = "subject"; }} onSelectionChange={(e) => { sel.current.subject = e.nativeEvent.selection; }} />
        <Field label="Message *" value={draft.body} onChangeText={set("body")} multiline error={errors.body}
          hint="Plain text. Leave a blank line to start a new paragraph."
          onFocus={() => { lastFocus.current = "body"; }} onSelectionChange={(e) => { sel.current.body = e.nativeEvent.selection; }} />
        <PlaceholderChips items={template.placeholders} onPick={insert} />
        {template.supportsSendHour && <Picker label="Send at (company time)" value={draft.sendHour} options={HOURS} onChange={set("sendHour")} placeholder="Choose an hour" />}
        {template.supportsCcAdmin && <SwitchRow label="CC Admin" value={draft.ccAdmin} onValueChange={set("ccAdmin")} />}
        {!!msg && <Notice tone={msg.tone}>{msg.text}</Notice>}
        <DirtyNote dirty={dirty} />
        <View style={{ gap: 10 }}>
          <Button title="Save template" onPress={save} loading={busy === "save"} disabled={!!busy && busy !== "save"} />
          {template.isCustomised && <Button title="Reset to default" variant="ghost" onPress={reset} loading={busy === "reset"} disabled={!!busy && busy !== "reset"} />}
        </View>
      </Card>

      <Card title="Preview" right={preview.loading ? <Text style={s.muted}>Updating…</Text> : null}>
        {preview.error ? <Notice tone="error">{preview.error}</Notice> : (
          <>
            <Text style={s.muted}>Subject</Text>
            <Text style={[s.body, { fontWeight: "700", marginBottom: 10 }]}>{preview.subject || "—"}</Text>
            <EmailPreview html={preview.html} />
            <Text style={[s.hint, { marginTop: 8 }]}>Filled with sample details so you can see how it reads.</Text>
          </>
        )}
      </Card>
    </>
  );
}
