import React, { useEffect, useState } from "react";
import { Text, View } from "react-native";
import { Alert } from "../../src/components/AlertHost";
import { useLocalSearchParams } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { del, get, post, put } from "../../src/lib/api";
import { money } from "../../src/lib/format";
import { Badge, Button, Card, Empty, ErrorBox, Field, Loading, Screen, s, useLoad } from "../../src/components/ui";
import { Sheet } from "../../src/components/kit";
import { Hero, LinkAction, ListRow, Stats, planLength } from "../../src/screens/platform/common";

/**
 * Plans (website: /app/plans and /app/superadmin/plans/create).
 * List, create, edit and delete subscription plans. SuperAdmin only on the server.
 */
const blank = { planName: "", price: "", employees: "", months: "" };

export default function Plans() {
  const params = useLocalSearchParams();
  const { data, error, loading, reload } = useLoad(() => get("/Plan/get-plans"));
  const [form, setForm] = useState(null); // { id?, ...blank }
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const plans = data || [];

  useEffect(() => { if (params.new) { setErr(""); setForm({ ...blank }); } }, [params.new]);

  const open = (p) => {
    setErr("");
    setForm(p ? {
      id: p.planId ?? p.id, planName: p.planName || "", price: String(p.price ?? ""),
      employees: p.employeeLimit != null ? String(p.employeeLimit) : "", months: p.durationMonths != null ? String(p.durationMonths) : "",
    } : { ...blank });
  };

  const save = async () => {
    const name = form.planName.trim();
    if (!name) { setErr("Enter the plan name."); return; }
    if (!(Number(form.months) >= 1 && Number(form.months) <= 60)) { setErr("Enter the plan length: 1 to 60 months."); return; }
    if (form.price === "" || Number.isNaN(parseFloat(form.price)) || parseFloat(form.price) < 0) { setErr("Enter the price."); return; }
    if (form.employees !== "" && !(parseInt(form.employees, 10) >= 1)) { setErr("The employee limit must be 1 or more, or blank for unlimited."); return; }
    const body = {
      planName: name,
      price: parseFloat(form.price),
      employeeLimit: form.employees !== "" ? parseInt(form.employees, 10) : null,
      durationMonths: form.months ? parseInt(form.months, 10) : null,
    };
    setBusy(true); setErr("");
    try {
      if (form.id) await put(`/Plan/update-plan/${form.id}`, body); else await post("/Plan/create-plan", body);
      setForm(null);
      reload();
      Alert.alert(form.id ? "Plan saved" : "Plan created", `"${name}" is saved.`);
    } catch (e) { setErr(e.message); } finally { setBusy(false); }
  };

  const remove = (p) => Alert.alert("Delete this plan?", `"${p.planName}" will be deleted. This cannot be undone.`, [
    { text: "Keep", style: "cancel" },
    { text: "Delete", style: "destructive", onPress: async () => {
      try { await del(`/Plan/delete-plan/${p.planId ?? p.id}`); reload(); } catch (e) { Alert.alert("Could not delete", e.message); }
    } },
  ]);

  const noLength = plans.filter((p) => !p.durationMonths).length;

  return (
    <Screen onRefresh={reload} refreshing={loading && !!data}>
      <Hero icon="layers" title="Plans" subtitle="Subscription plans that companies can buy." />
      <Button title="New plan" icon={<Ionicons name="add-circle" size={20} color="#fff" />} onPress={() => open(null)} style={{ marginBottom: 14 }} />
      {!!error && <ErrorBox message={error} onRetry={reload} />}
      {loading && !data && <Loading />}
      {data && (
        <>
          <Stats items={[
            { label: "Plans", value: plans.length, icon: "layers", tone: "green" },
            { label: "Unlimited employees", value: plans.filter((p) => p.employeeLimit == null).length, icon: "people", tone: "blue" },
          ]} />
          {noLength > 0 && <Text style={[s.muted, { marginBottom: 10 }]}>{noLength === 1 ? "1 plan has" : `${noLength} plans have`} no length. Companies can't buy them until you set the months.</Text>}
          <Card title="All plans">
            {plans.length === 0 && <Empty text="No plans yet. Add the first one." />}
            {plans.map((p, i) => (
              <ListRow key={p.planId ?? p.id ?? i} first={!i} chevron={false} title={p.planName}
                sub={`${money(p.price)} for ${planLength(p.durationMonths) || "length not set"}`}
                right={<Badge label={p.employeeLimit != null ? `${p.employeeLimit} people` : "Unlimited"} tone={p.employeeLimit != null ? "blue" : "green"} />}>
                <View style={{ flexDirection: "row", gap: 18, marginTop: 4 }}>
                  <LinkAction title="Edit" icon="create-outline" onPress={() => open(p)} />
                  <LinkAction title="Delete" icon="trash-outline" danger onPress={() => remove(p)} />
                </View>
              </ListRow>
            ))}
          </Card>
        </>
      )}

      <Sheet visible={!!form} onClose={() => setForm(null)} title={form?.id ? "Edit plan" : "New plan"} subtitle="Fields with * are needed.">
        {form && (
          <>
            <Field label="Plan name *" value={form.planName} onChangeText={(t) => setForm({ ...form, planName: t })} placeholder="e.g. Enterprise Gold" maxLength={100} />
            <Field label="Plan length in months *" value={form.months} onChangeText={(t) => setForm({ ...form, months: t.replace(/[^0-9]/g, "") })} keyboardType="number-pad" placeholder="e.g. 12" hint="How long one payment lasts. 12 is one year." maxLength={2} />
            <Field label="Price (₹) *" value={form.price} onChangeText={(t) => setForm({ ...form, price: t.replace(/[^0-9.]/g, "") })} keyboardType="decimal-pad" placeholder="0.00" hint="Price for the whole plan length." />
            <Field label="Employee limit" value={form.employees} onChangeText={(t) => setForm({ ...form, employees: t.replace(/[^0-9]/g, "") })} keyboardType="number-pad" placeholder="e.g. 50" hint="Leave blank for unlimited." />
            {!!form.planName.trim() && (
              <View style={{ backgroundColor: "#f6f9f7", borderRadius: 14, padding: 12, marginBottom: 12 }}>
                <Text style={s.muted}>Preview</Text>
                <Text style={{ fontSize: 17, fontWeight: "800" }}>{form.planName.trim()}</Text>
                <Text style={s.body}>{money(form.price)}{form.months ? ` for ${planLength(Number(form.months))}` : ""}, {form.employees ? `up to ${form.employees} employees` : "unlimited employees"}</Text>
              </View>
            )}
            {!!err && <ErrorBox message={err} />}
            <View style={{ flexDirection: "row", gap: 10 }}>
              <Button title="Back" variant="ghost" onPress={() => setForm(null)} style={{ flex: 1 }} />
              <Button title={form.id ? "Save" : "Create plan"} onPress={save} loading={busy} style={{ flex: 1 }} />
            </View>
          </>
        )}
      </Sheet>
    </Screen>
  );
}
