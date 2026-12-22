import React, { useEffect, useState } from "react";
import { Text, View } from "react-native";
import { Alert } from "../../src/components/AlertHost";
import { get, post, put } from "../../src/lib/api";
import { Button, Card, ErrorBox, Field, Loading, Screen, s, useLoad } from "../../src/components/ui";
import { Choice, Dirty, Hero, Notice, Result, SecretField } from "../../src/screens/platform/common";

/** Payment settings (website: /app/superadmin/payment-settings). How companies pay for a plan. */
const CHOICES = [
  { value: "Demo", label: "Demo payment", hint: "For practice. No money is taken, but the plan is added as if the company had paid. Don't use this with real customers." },
  { value: "Razorpay", label: "Razorpay", hint: "Companies pay by UPI, card or net banking in Razorpay's own window. Needs your Razorpay keys." },
  { value: "Off", label: "No online payment", hint: "Companies can only send a request, and you approve it." },
];

export default function PaymentSettings() {
  const { data, error, loading, reload, setData } = useLoad(() => get("/PlatformSubscriptions/payment-settings"));
  const [form, setForm] = useState({ provider: "Demo", keyId: "", keySecret: "" });
  const [busy, setBusy] = useState("");
  const [result, setResult] = useState(null);
  const [err, setErr] = useState("");

  useEffect(() => { if (data) setForm({ provider: data.provider, keyId: data.keyId || "", keySecret: "" }); }, [data]);

  if (loading && !data) return <Screen><Loading /></Screen>;
  if (error && !data) return <Screen><ErrorBox message={error} onRetry={reload} /></Screen>;

  const set = (k) => (v) => { setForm((f) => ({ ...f, [k]: v })); setResult(null); };
  const sameKey = form.keyId.trim() === (data.keyId || "");
  const dirty = form.provider !== data.provider || !sameKey || !!form.keySecret;

  const save = async () => {
    setBusy("save"); setErr("");
    try { setData(await put("/PlatformSubscriptions/payment-settings", form)); Alert.alert("Saved", "Payment settings saved."); }
    catch (e) { setErr(e.message); } finally { setBusy(""); }
  };
  const test = async () => {
    setBusy("test"); setErr("");
    try { setResult(await post("/PlatformSubscriptions/payment-settings/test")); } catch (e) { setErr(e.message); } finally { setBusy(""); }
  };

  return (
    <Screen onRefresh={reload} refreshing={false}>
      <Hero icon="wallet" title="Payment settings" subtitle="How companies pay when they buy or renew a plan." />
      {data.provider === "Demo" && <Notice tone="warn" text="Demo payment is on now: any company Admin can add a plan without paying. Change this before you go live." />}
      <Card title="How companies pay">
        <Choice options={CHOICES} value={form.provider} onChange={set("provider")} />
        {form.provider === "Razorpay" && (
          <>
            <Field label="Key ID *" value={form.keyId} onChangeText={set("keyId")} placeholder="rzp_test_..." autoCapitalize="none" autoCorrect={false} />
            <SecretField label={!data.hasSecret || !sameKey ? "Key secret *" : "Key secret"} value={form.keySecret} onChangeText={set("keySecret")} saved={data.hasSecret && sameKey}
              hint={data.hasSecret && sameKey ? "Leave blank to keep the saved one." : undefined} />
            <Text style={[s.muted, { marginBottom: 12 }]}>In the Razorpay Dashboard, open Account & Settings, then API Keys. Keys that start with rzp_test_ take no real money. Keys that start with rzp_live_ take real money.</Text>
          </>
        )}
        <Dirty show={dirty} />
        {!!err && <ErrorBox message={err} />}
        <View style={{ flexDirection: "row", gap: 10 }}>
          {data.provider === "Razorpay" && !dirty && <Button title="Test keys" variant="ghost" loading={busy === "test"} onPress={test} style={{ flex: 1 }} />}
          <Button title="Save" loading={busy === "save"} onPress={save} style={{ flex: 1 }} />
        </View>
        {!!result && <Result ok={result.ok} text={result.message} />}
      </Card>
    </Screen>
  );
}
