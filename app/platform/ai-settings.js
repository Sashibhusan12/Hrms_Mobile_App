import React, { useEffect, useState } from "react";
import { Text, View } from "react-native";
import { Alert } from "../../src/components/AlertHost";
import { router } from "expo-router";
import { get, post, put } from "../../src/lib/api";
import { formatDate } from "../../src/lib/format";
import { Badge, Button, Card, Empty, ErrorBox, Field, Loading, Screen, s, SwitchRow, useLoad } from "../../src/components/ui";
import { Sheet } from "../../src/components/kit";
import { Choice, Dirty, Hero, LinkAction, ListRow, Notice, Result, SecretField, fmtDateTime, num } from "../../src/screens/platform/common";

/**
 * AI settings (website: /app/superadmin/ai-settings). The AI account (key, model incl. Demo,
 * monthly uses, on/off, Test) and which companies may use AI.
 */
const companyState = (c) => (!c.isEnabled ? ["gray", "Off"] : c.agreedOn ? ["green", "On"] : ["amber", "Waiting for Admin"]);

function Companies({ platformLimit }) {
  const { data, error, loading, reload } = useLoad(() => get("/PlatformAi/companies"));
  const [edit, setEdit] = useState(null); // { company, isEnabled, monthlyLimit }
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");

  const save = async () => {
    setBusy(true); setErr("");
    try {
      await put(`/PlatformAi/companies/${edit.company.tenantId}`, { isEnabled: edit.isEnabled, monthlyLimit: edit.monthlyLimit === "" ? null : Number(edit.monthlyLimit) });
      setEdit(null);
      reload();
    } catch (e) { setErr(e.message); } finally { setBusy(false); }
  };

  return (
    <Card title="Companies">
      {!!error && !data && <ErrorBox message={error} onRetry={reload} />}
      {loading && !data && <Loading rows={2} />}
      {data && data.length === 0 && <Empty text="No companies yet." />}
      {(data || []).map((c, i) => {
        const st = companyState(c);
        return (
          <ListRow key={c.tenantId} first={!i} title={c.companyName} label={`Change AI for ${c.companyName}`}
            onPress={() => { setErr(""); setEdit({ company: c, isEnabled: !!c.isEnabled, monthlyLimit: c.monthlyLimit != null ? String(c.monthlyLimit) : "" }); }}
            sub={`Uses this month: ${num(c.used)} / ${num(c.monthlyLimit ?? platformLimit)} · Cost about US$ ${Number(c.cost || 0).toFixed(2)}`}
            right={<Badge label={st[1]} tone={st[0]} />}>
            {!!c.agreedOn && <Text style={s.muted}>Agreed {formatDate(c.agreedOn)}</Text>}
          </ListRow>
        );
      })}
      <Sheet visible={!!edit} onClose={() => setEdit(null)} title={edit?.company.companyName}>
        {edit && (
          <>
            <SwitchRow label="This company may use AI" value={edit.isEnabled} onValueChange={(v) => setEdit({ ...edit, isEnabled: v })} />
            <Text style={[s.muted, { marginTop: -6, marginBottom: 12 }]}>It starts after the company's Admin reads what is sent to the AI and agrees.</Text>
            <Field label="Uses per month" value={edit.monthlyLimit} keyboardType="number-pad" placeholder={`${platformLimit} (same as all companies)`}
              onChangeText={(t) => setEdit({ ...edit, monthlyLimit: t.replace(/[^0-9]/g, "") })} />
            {!!err && <ErrorBox message={err} />}
            <View style={{ flexDirection: "row", gap: 10 }}>
              <Button title="Cancel" variant="ghost" onPress={() => setEdit(null)} style={{ flex: 1 }} />
              <Button title="Save" loading={busy} onPress={save} style={{ flex: 1 }} />
            </View>
          </>
        )}
      </Sheet>
    </Card>
  );
}

export default function AiSettings() {
  const { data, error, loading, reload, setData } = useLoad(() => get("/PlatformAi/settings"));
  const [form, setForm] = useState({ apiSecret: "", model: "", isEnabled: false, monthlyLimit: "500" });
  const [busy, setBusy] = useState("");
  const [err, setErr] = useState("");

  useEffect(() => { if (data) setForm({ apiSecret: "", model: data.model, isEnabled: !!data.isEnabled, monthlyLimit: String(data.monthlyLimit ?? "") }); }, [data]);

  if (loading && !data) return <Screen><Loading /></Screen>;
  if (error && !data) return <Screen><ErrorBox message={error} onRetry={reload} /></Screen>;

  const demo = data.model === "demo";
  const dirty = !!form.apiSecret || form.model !== data.model || form.isEnabled !== !!data.isEnabled || Number(form.monthlyLimit) !== data.monthlyLimit;

  const save = async () => {
    setBusy("save"); setErr("");
    try { setData(await put("/PlatformAi/settings", { ...form, monthlyLimit: Number(form.monthlyLimit) || 0 })); Alert.alert("Saved", "AI settings saved."); }
    catch (e) { setErr(e.message); } finally { setBusy(""); }
  };
  const test = async () => {
    setBusy("test"); setErr("");
    try { await post("/PlatformAi/settings/test"); setData(await get("/PlatformAi/settings")); }
    catch (e) { setErr(e.message); } finally { setBusy(""); }
  };

  return (
    <Screen onRefresh={reload} refreshing={false}>
      <Hero icon="sparkles" title="AI settings" subtitle="The AI account for the HR Assistant and AI tools, and which companies may use them." />
      <Card title="AI account" right={<Badge label={data.isEnabled ? (demo ? "On (Demo)" : "On") : "Off"} tone={data.isEnabled ? "green" : "gray"} />}>
        <SecretField label="API key (optional)" value={form.apiSecret} onChangeText={(t) => setForm({ ...form, apiSecret: t })} saved={data.hasSecret} placeholder={data.hasSecret ? "•••••• saved" : "sk-ant-..."} />
        <Text style={[s.muted, { marginTop: -6, marginBottom: 12 }]}>Needed only for the Claude models. Create the key at platform.claude.com, under API keys. That account pays for the use, so add credit and set a spending limit there. The key is kept encrypted and is never shown again. Demo needs no key and costs nothing.</Text>
        <Text style={s.label}>Model</Text>
        <Choice options={(data.models || []).map((m) => ({ value: m.id, label: m.name, hint: m.hint }))} value={form.model} onChange={(v) => setForm({ ...form, model: v })} />
        <Field label="Monthly uses per company" value={form.monthlyLimit} keyboardType="number-pad" onChangeText={(t) => setForm({ ...form, monthlyLimit: t.replace(/[^0-9]/g, "") })} />
        <SwitchRow label="AI is on" value={form.isEnabled} onValueChange={(v) => setForm({ ...form, isEnabled: v })} />
        <Text style={[s.muted, { marginTop: -6, marginBottom: 12 }]}>Off stops AI for all companies at once.</Text>
        <Dirty show={dirty} />
        {!!err && <ErrorBox message={err} />}
        <View style={{ flexDirection: "row", gap: 10 }}>
          {(data.hasSecret || demo) && !dirty && <Button title={demo ? "Test" : "Test key"} variant="ghost" loading={busy === "test"} onPress={test} style={{ flex: 1 }} />}
          <Button title="Save" loading={busy === "save"} onPress={save} style={{ flex: 1 }} />
        </View>
        {data.isEnabled && !data.hasSecret && !demo && !dirty && <Result ok={false} text="No API key is saved, so AI stays off. Add a key, or choose Demo." />}
        {!!data.lastTestOn && !dirty && (
          <Result ok={!!data.lastTestOk} text={`${data.lastTestOk ? (demo ? "Demo mode works." : "The key works.") : data.lastTestError || "The test failed."} Tested ${fmtDateTime(data.lastTestOn)}.`} />
        )}
      </Card>
      <Notice text="To give a company AI, tap it below and switch it on. Then turn on HR Assistant and AI Tools in Menu permissions. Last, the company's Admin opens the page and agrees." />
      <Companies platformLimit={data.monthlyLimit} />
      <LinkAction title="Open Menu permissions" icon="key-outline" onPress={() => router.push("/platform/permissions")} />
    </Screen>
  );
}
