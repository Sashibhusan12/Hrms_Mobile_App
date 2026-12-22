import React, { useState } from "react";
import { Share, Text, View } from "react-native";
import { Alert } from "../../src/components/AlertHost";
import { Ionicons } from "@expo/vector-icons";
import { get, post, put } from "../../src/lib/api";
import { Badge, Button, C, Card, Empty, ErrorBox, Field, Loading, Screen, s, SwitchRow, useLoad } from "../../src/components/ui";
import { Chips, SearchBox, Sheet } from "../../src/components/kit";
import { ChooseSheet, Hero, LinkAction, ListRow, Notice, PickRow, Stats } from "../../src/screens/platform/common";

/**
 * Tenants (website: /app/superadmin/tenants/create). The list of companies; add, edit,
 * make active or inactive. Same checks as the website form.
 */
const INITIAL = {
  TenantId: null, CompanyName: "", CompanyEmail: "", CompanyPhone: "", Domain: "", DisplayName: "", Slug: "",
  MaxUsers: "", StorageLimitGB: "", PlanType: "", Region: "India", Notes: "", IsActive: true, IsTrial: false, CustomDomain: false,
};
const FIELDS = [
  ["CompanyName", "Company name", {}],
  ["DisplayName", "Display name", {}],
  ["CompanyEmail", "Email", { keyboardType: "email-address", autoCapitalize: "none" }],
  ["CompanyPhone", "Phone", { keyboardType: "phone-pad", maxLength: 10 }],
  ["Domain", "Domain", { autoCapitalize: "none" }],
  ["Slug", "Slug", { autoCapitalize: "none" }],
  ["MaxUsers", "Max users", { keyboardType: "number-pad" }],
  ["StorageLimitGB", "Storage GB", { keyboardType: "number-pad" }],
];

const toForm = (t) => ({
  TenantId: t.tenantId, CompanyName: t.companyName || "", CompanyEmail: t.companyEmail || "", CompanyPhone: t.companyPhone || "",
  Domain: t.domain || "", DisplayName: t.displayName || "", Slug: t.slug || "", MaxUsers: t.maxUsers ? String(t.maxUsers) : "",
  StorageLimitGB: t.storageLimitGB ? String(t.storageLimitGB) : "", PlanType: t.planType || "", Region: t.region || "India",
  Notes: t.notes || "", IsActive: !!t.isActive, IsTrial: !!t.isTrial, CustomDomain: !!t.customDomain,
});

const payload = (f) => ({
  TenantId: f.TenantId, companyName: f.CompanyName, companyEmail: f.CompanyEmail, companyPhone: f.CompanyPhone, domain: f.Domain,
  displayName: f.DisplayName, slug: f.Slug, maxUsers: f.MaxUsers ? Number(f.MaxUsers) : null, storageLimitGB: f.StorageLimitGB ? Number(f.StorageLimitGB) : null,
  planType: f.PlanType, region: f.Region, notes: f.Notes, isActive: f.IsActive, isTrial: f.IsTrial, customDomain: f.CustomDomain,
});

function validate(f) {
  const e = {};
  if (!f.CompanyName.trim()) e.CompanyName = "Company name is needed.";
  if (!f.DisplayName.trim()) e.DisplayName = "Display name is needed.";
  if (!f.CompanyEmail.trim()) e.CompanyEmail = "Email is needed.";
  else if (!/^\S+@\S+\.\S+$/.test(f.CompanyEmail)) e.CompanyEmail = "This email is not valid.";
  if (!f.CompanyPhone.trim()) e.CompanyPhone = "Phone is needed.";
  else if (!/^[0-9]{10}$/.test(f.CompanyPhone)) e.CompanyPhone = "Enter a 10 digit phone number.";
  if (!f.Domain.trim()) e.Domain = "Domain is needed.";
  if (!f.MaxUsers) e.MaxUsers = "Max users is needed.";
  else if (Number(f.MaxUsers) <= 0) e.MaxUsers = "Max users must be more than 0.";
  if (!f.PlanType) e.PlanType = "Choose a plan.";
  if (!f.Region) e.Region = "Choose a region.";
  if (!f.IsTrial && !f.CustomDomain) e.Type = "Choose Trial or Custom domain.";
  return e;
}

export default function Tenants() {
  const { data, error, loading, reload } = useLoad(async () => (await get("/Tenant"))?.data || []);
  const { data: plans } = useLoad(() => get("/Plan/get-plans").catch(() => []));
  const [q, setQ] = useState("");
  const [show, setShow] = useState("all");
  const [form, setForm] = useState(null);
  const [errors, setErrors] = useState({});
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const [pick, setPick] = useState(null); // "plan" | "region"
  const [login, setLogin] = useState(null);
  const [switching, setSwitching] = useState(null);

  const all = data || [];
  const list = all.filter((t) => (show === "all" || (show === "active" ? t.isActive : !t.isActive))
    && (!q || `${t.companyName} ${t.companyEmail} ${t.domain} ${t.planType}`.toLowerCase().includes(q.toLowerCase())));

  const open = (t) => { setErrors({}); setErr(""); setForm(t ? toForm(t) : { ...INITIAL }); };
  const set = (k) => (v) => { setForm((f) => ({ ...f, [k]: v })); setErrors((x) => ({ ...x, [k]: undefined })); };

  const save = async () => {
    const e = validate(form);
    setErrors(e);
    if (Object.keys(e).length) { setErr("Please fix the marked fields."); return; }
    setBusy(true); setErr("");
    try {
      const r = form.TenantId ? await put(`/Tenant/${form.TenantId}`, payload(form)) : await post("/Tenant", payload(form));
      if (r && r.success === false) throw new Error(r.message || "Could not save the tenant.");
      const d = r?.data;
      if (!form.TenantId && d?.temporaryPassword) setLogin({ company: d.companyName, email: d.companyEmail, password: d.temporaryPassword, active: d.isActive });
      else Alert.alert("Saved", form.TenantId ? "Tenant updated." : "Tenant created.");
      setForm(null);
      reload();
    } catch (x) { setErr(x.message); } finally { setBusy(false); }
  };

  const toggleActive = (t) => {
    const next = !t.isActive;
    Alert.alert(next ? "Make this company active?" : "Make this company inactive?",
      next ? `${t.companyName} can sign in again.` : `People at ${t.companyName} can't sign in while it is inactive.`, [
        { text: "Back", style: "cancel" },
        { text: next ? "Make active" : "Make inactive", style: next ? "default" : "destructive", onPress: async () => {
          setSwitching(t.tenantId);
          try { await put(`/Tenant/${t.tenantId}`, payload({ ...toForm(t), IsActive: next })); reload(); }
          catch (x) { Alert.alert("Could not change it", x.message); } finally { setSwitching(null); }
        } },
      ]);
  };

  const planOptions = (plans || []).map((p) => [p.planName, `${p.planName} (₹${p.price})`]);
  const active = all.filter((t) => t.isActive).length;

  return (
    <Screen onRefresh={reload} refreshing={loading && !!data}>
      <Hero icon="business" title="Tenants" subtitle="Create and manage company accounts." />
      {login && (
        <Card style={{ borderWidth: 2, borderColor: C.gold }}>
          <Text style={[s.cardTitle, { marginBottom: 6 }]}>First login for {login.company}</Text>
          <Text style={[s.muted, { marginBottom: 10 }]}>Save this password now. It won't be shown again. Send it to the company's admin privately and ask them to change it after signing in.{!login.active ? " The company is inactive, so they can't sign in until you make it active." : ""}</Text>
          <View style={{ backgroundColor: C.goldSoft, borderRadius: 12, padding: 12, marginBottom: 12 }}>
            <Text style={s.muted}>Email</Text>
            <Text selectable style={[s.body, { fontWeight: "700", marginBottom: 6 }]}>{login.email}</Text>
            <Text style={s.muted}>Password</Text>
            <Text selectable style={{ fontSize: 20, fontWeight: "800", letterSpacing: 1, color: C.brand }}>{login.password}</Text>
          </View>
          <View style={{ flexDirection: "row", gap: 10 }}>
            <Button title="Share login" variant="ghost" icon={<Ionicons name="share-social" size={18} color={C.accent} />} style={{ flex: 1 }}
              onPress={() => Share.share({ message: `Email: ${login.email}\nPassword: ${login.password}` }).catch(() => {})} />
            <Button title="I've saved it" onPress={() => setLogin(null)} style={{ flex: 1 }} />
          </View>
        </Card>
      )}
      <Button title="Add tenant" icon={<Ionicons name="add-circle" size={20} color="#fff" />} onPress={() => open(null)} style={{ marginBottom: 14 }} />
      {!!error && <ErrorBox message={error} onRetry={reload} />}
      {loading && !data && <Loading />}
      {data && (
        <>
          <Stats items={[
            { label: "Active", value: active, icon: "checkmark-circle", tone: "green", onPress: () => setShow("active") },
            { label: "Inactive", value: all.length - active, icon: "pause-circle", tone: "gray", onPress: () => setShow("inactive") },
          ]} />
          <SearchBox value={q} onChange={setQ} placeholder="Search company, email or plan" />
          <Chips options={[["all", `All (${all.length})`], ["active", "Active"], ["inactive", "Inactive"]]} value={show} onChange={setShow} />
          <Card>
            {list.length === 0 && <Empty text={q || show !== "all" ? "No company matches." : "No tenants yet."} />}
            {list.map((t, i) => (
              <ListRow key={t.tenantId} first={!i} onPress={() => open(t)} label={`Edit ${t.companyName}`} title={t.companyName}
                sub={[t.domain, t.companyEmail].filter(Boolean).join(" · ")}
                right={<Badge label={t.isActive ? "Active" : "Inactive"} tone={t.isActive ? "green" : "gray"} />}>
                <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6, marginTop: 6, alignItems: "center" }}>
                  {!!t.planType && <Badge label={t.planType} tone="gold" />}
                  <Text style={s.muted}>Users: {t.maxUsers || "—"}</Text>
                </View>
                <View style={{ flexDirection: "row", gap: 18, marginTop: 4 }}>
                  <LinkAction title="Edit" icon="create-outline" onPress={() => open(t)} />
                  <LinkAction title={t.isActive ? "Make inactive" : "Make active"} icon={t.isActive ? "pause-outline" : "play-outline"} danger={t.isActive}
                    disabled={switching === t.tenantId} onPress={() => toggleActive(t)} />
                </View>
              </ListRow>
            ))}
          </Card>
        </>
      )}

      <Sheet visible={!!form && !pick} onClose={() => setForm(null)} title={form?.TenantId ? "Edit tenant" : "Create tenant"}>
        {form && (
          <>
            {FIELDS.map(([k, label, props]) => (
              <Field key={k} label={label} value={form[k]} error={errors[k]} {...props}
                onChangeText={(t) => set(k)(["MaxUsers", "StorageLimitGB", "CompanyPhone"].includes(k) ? t.replace(/[^0-9]/g, "") : t)} />
            ))}
            <PickRow label="Plan type" value={form.PlanType} placeholder="Choose a plan" error={errors.PlanType} onPress={() => setPick("plan")} />
            <PickRow label="Region" value={form.Region} error={errors.Region} onPress={() => setPick("region")} />
            <Field label="Notes" value={form.Notes} onChangeText={set("Notes")} multiline placeholder="Notes about this tenant" />
            <SwitchRow label="Active" value={form.IsActive} onValueChange={set("IsActive")} />
            <Text style={[s.label, { marginTop: 4 }]}>Type</Text>
            <Chips options={[["trial", "Trial"], ["custom", "Custom domain"]]} value={form.IsTrial ? "trial" : form.CustomDomain ? "custom" : null}
              onChange={(v) => { setForm((f) => ({ ...f, IsTrial: v === "trial", CustomDomain: v === "custom" })); setErrors((x) => ({ ...x, Type: undefined })); }} />
            {!!errors.Type && <Text style={[s.error, { marginTop: -6, marginBottom: 10 }]}>{errors.Type}</Text>}
            {!form.TenantId && <Notice text="After saving, the first login and a one-time password are shown here." />}
            {!!err && <ErrorBox message={err} />}
            <View style={{ flexDirection: "row", gap: 10 }}>
              <Button title="Cancel" variant="ghost" onPress={() => setForm(null)} style={{ flex: 1 }} />
              <Button title={form.TenantId ? "Update tenant" : "Save tenant"} onPress={save} loading={busy} style={{ flex: 1 }} />
            </View>
          </>
        )}
      </Sheet>
      <ChooseSheet visible={pick === "plan"} title="Plan type" options={planOptions} value={form?.PlanType} searchable
        onPick={(v) => { set("PlanType")(v); setPick(null); }} onClose={() => setPick(null)} />
      <ChooseSheet visible={pick === "region"} title="Region" options={[["India", "India"], ["US", "US"]]} value={form?.Region}
        onPick={(v) => { set("Region")(v); setPick(null); }} onClose={() => setPick(null)} />
    </Screen>
  );
}
