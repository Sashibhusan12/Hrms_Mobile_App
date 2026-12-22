import React, { useState } from "react";
import { Image, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { get, getServer } from "../../src/lib/api";
import { useSession } from "../../src/lib/session";
import { openWeb } from "../../src/lib/menus";
import { Button, C, Card, Empty, ErrorBox, Loading, Screen, s, Tap, useLoad } from "../../src/components/ui";
import { Line } from "../../src/components/kit";
import { canChange, Choice, save, Text1, Toggle } from "../../src/screens/setup/Master";

/**
 * Company profile, like the website's Company Profile page: one record per company,
 * created the first time (filled in from the tenant) and updated after that.
 * The logo upload needs a file picker, so that one action opens the website page.
 */
const BLANK = {
  companyId: null, companyCode: "", legalCompanyName: "", displayName: "", email: "", phone: "", website: "", logoUrl: "",
  gstNumber: "", pan: "", tan: "", cin: "", pfNumber: "", esiNumber: "",
  registeredAddress: "", corporateAddress: "", country: "", state: "", city: "", pinCode: "",
  timeZone: "(UTC +05:30) India", currency: "INR", dateFormat: "dd/MM/yyyy", financialYearStart: "01-Apr", isActive: true,
};
const LIMITS = {
  companyCode: 20, legalCompanyName: 200, displayName: 150, email: 150, phone: 15, website: 200,
  gstNumber: 15, pan: 10, tan: 10, cin: 21, pfNumber: 50, esiNumber: 50,
  registeredAddress: 500, corporateAddress: 500, country: 100, state: 100, city: 100, pinCode: 10,
};
const ZONES = ["(UTC +05:30) India", "(UTC +00:00) London", "(UTC -05:00) New York", "(UTC +08:00) Singapore"];
const CURRENCIES = ["INR", "USD", "EUR", "GBP"];
const DATE_FORMATS = ["dd/MM/yyyy", "MM/dd/yyyy", "yyyy-MM-dd"];
const withCurrent = (list, v) => (v && !list.includes(v) ? [...list, v] : list);

const normalize = (c) => {
  const f = { ...BLANK };
  Object.keys(BLANK).forEach((k) => {
    const v = c?.[k] ?? c?.[k[0].toUpperCase() + k.slice(1)];
    if (v !== undefined && v !== null) f[k] = k === "isActive" ? !!v : k === "companyId" ? v : String(v);
  });
  return f;
};

async function loadProfile() {
  try {
    return { form: normalize(await get("/Company/get-profile")), isNew: false };
  } catch (e) {
    if (e.status !== 404) throw e;
  }
  // No company yet: start from the tenant's details, as the website does.
  let t = {};
  try { const r = await get("/Tenant"); t = (Array.isArray(r) ? r[0] : r) || {}; } catch { /* start empty */ }
  return {
    form: { ...BLANK, legalCompanyName: t.companyName || "", displayName: t.displayName || "", email: t.companyEmail || "", phone: t.companyPhone || "" },
    isNew: true,
  };
}

function validate(f) {
  const e = {};
  if (!f.companyCode.trim()) e.companyCode = "Company code is required.";
  if (!f.legalCompanyName.trim()) e.legalCompanyName = "Legal company name is required.";
  if (!f.displayName.trim()) e.displayName = "Display name is required.";
  if (!f.email.trim()) e.email = "Email is required.";
  else if (!/^\S+@\S+\.\S+$/.test(f.email)) e.email = "Enter a valid email.";
  if (!f.phone.trim()) e.phone = "Phone is required.";
  else if (!/^[0-9]{10,15}$/.test(f.phone)) e.phone = "Phone must be 10 to 15 digits.";
  if (f.website && !/^https?:\/\/.+\..+/.test(f.website)) e.website = "Enter a full address, like https://example.com";
  if (f.gstNumber && f.gstNumber.trim().length !== 15) e.gstNumber = "GST number must be 15 characters.";
  if (f.pan && f.pan.trim().length !== 10) e.pan = "PAN must be 10 characters.";
  Object.entries(LIMITS).forEach(([k, max]) => { if (!e[k] && (f[k] || "").length > max) e[k] = `Use at most ${max} characters.`; });
  return e;
}

const logoSrc = (url) => (!url ? null : /^https?:\/\//i.test(url) ? url : `${getServer()}${url.startsWith("/") ? "" : "/"}${url}`);

export default function CompanyProfile() {
  const { user } = useSession();
  const edit = canChange(user?.role);
  const data = useLoad(loadProfile, []);
  const [form, setForm] = useState(null);
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [done, setDone] = useState("");
  const [logoBroken, setLogoBroken] = useState(false);

  const original = data.data?.form;
  const isNew = !!data.data?.isNew;
  const f = form || original;
  const changed = !!form && JSON.stringify(form) !== JSON.stringify(original);
  const set = (k) => (v) => { setForm((x) => ({ ...(x || original), [k]: v })); setDone(""); if (errors[k]) setErrors((e) => ({ ...e, [k]: undefined })); };

  const submit = async () => {
    const e = validate(f);
    setErrors(e);
    if (Object.keys(e).length) { setErr("Please fix the fields marked in red."); return; }
    setBusy(true); setErr("");
    const body = { ...f };
    if (!body.companyId) delete body.companyId;
    try {
      const saved = await save(isNew ? "post" : "put", isNew ? "/Company/save" : "/Company/update", body);
      data.setData({ form: normalize(saved || body), isNew: false });
      setForm(null);
      setDone(isNew ? "Company profile saved." : "Company profile updated.");
      history.reload();
    } catch (x) { setErr(x.message); } finally { setBusy(false); }
  };
  const reset = () => { setForm(null); setErrors({}); setErr(""); };

  const history = useHistory(!isNew && !!original?.companyId);

  if (data.loading && !data.data) return <Screen><Loading rows={4} /></Screen>;
  if (data.error && !data.data) return <Screen><ErrorBox message={data.error} onRetry={data.reload} /></Screen>;
  if (!f) return null;

  const T = (k, label, extra = {}) => (
    <Text1 key={k} label={label} value={f[k]} onChange={set(k)} error={errors[k]} maxLength={LIMITS[k]} editable={edit} {...extra} />
  );

  return (
    <Screen onRefresh={() => { reset(); data.reload(); history.reload(); }} refreshing={data.loading && !!data.data}>
      <Card>
        <View style={{ flexDirection: "row", alignItems: "center" }}>
          <View style={{ width: 64, height: 64, borderRadius: 16, backgroundColor: C.accentSoft, alignItems: "center", justifyContent: "center", overflow: "hidden", marginRight: 14 }}>
            {logoSrc(f.logoUrl) && !logoBroken
              ? <Image source={{ uri: logoSrc(f.logoUrl) }} style={{ width: 64, height: 64 }} resizeMode="contain" onError={() => setLogoBroken(true)} accessibilityLabel="Company logo" />
              : <Ionicons name="business" size={30} color={C.accent} />}
          </View>
          <View style={{ flex: 1 }}>
            <Text style={[s.h1, { fontSize: 20 }]} numberOfLines={2}>{f.displayName || f.legalCompanyName || "Your company"}</Text>
            <Text style={s.muted}>{isNew ? "Not set up yet. Fill in the details and save." : [f.companyCode, f.city].filter(Boolean).join(" · ")}</Text>
          </View>
        </View>
        {edit && !isNew && (
          <Button title="Change logo on the full page" variant="ghost" small icon={<Ionicons name="image-outline" size={16} color={C.accent} />}
            onPress={() => openWeb("/app/CompanyProfile", "Company profile")} style={{ marginTop: 12, alignSelf: "flex-start" }} />
        )}
      </Card>

      {!edit && <Text style={[s.muted, { marginBottom: 12 }]}>Only Admin and HR can change the company profile.</Text>}
      {!!done && (
        <Tap onPress={() => setDone("")} accessibilityLabel="Hide message" style={{ backgroundColor: C.greenSoft, borderRadius: 12, padding: 12, marginBottom: 12, flexDirection: "row", alignItems: "center" }}>
          <Ionicons name="checkmark-circle" size={18} color={C.accent} />
          <Text style={[s.body, { color: C.accent, marginLeft: 8, flex: 1 }]}>{done}</Text>
        </Tap>
      )}

      <Card title="1. Basic information">
        {T("companyCode", "Company code", { autoCapitalize: "characters", hint: "A short code, up to 20 characters. Example: ORI" })}
        {T("legalCompanyName", "Legal company name")}
        {T("displayName", "Display name")}
        {T("email", "Email", { keyboardType: "email-address", autoCapitalize: "none" })}
        {T("phone", "Phone", { keyboardType: "phone-pad" })}
        {T("website", "Website (optional)", { keyboardType: "url", autoCapitalize: "none", placeholder: "https://" })}
      </Card>

      <Card title="2. Registration details">
        {T("gstNumber", "GST number", { autoCapitalize: "characters" })}
        {T("pan", "PAN", { autoCapitalize: "characters" })}
        {T("tan", "TAN", { autoCapitalize: "characters" })}
        {T("cin", "CIN", { autoCapitalize: "characters" })}
        {T("pfNumber", "PF number", { autoCapitalize: "characters" })}
        {T("esiNumber", "ESI number", { autoCapitalize: "characters" })}
      </Card>

      <Card title="3. Address">
        {T("registeredAddress", "Registered address", { multiline: true })}
        {T("corporateAddress", "Corporate address", { multiline: true })}
        {T("country", "Country")}
        {T("state", "State")}
        {T("city", "City")}
        {T("pinCode", "PIN code", { keyboardType: "number-pad" })}
      </Card>

      <Card title="4. HR settings">
        {edit ? (
          <>
            <Choice label="Time zone" options={withCurrent(ZONES, f.timeZone)} value={f.timeZone} onChange={set("timeZone")} />
            <Choice label="Currency" options={withCurrent(CURRENCIES, f.currency)} value={f.currency} onChange={set("currency")} />
            <Choice label="Date format" options={withCurrent(DATE_FORMATS, f.dateFormat)} value={f.dateFormat} onChange={set("dateFormat")} />
            <Text1 label="Financial year start" value={f.financialYearStart} onChange={set("financialYearStart")} placeholder="01-Apr" hint="Day and month, like 01-Apr" />
          </>
        ) : (
          <>
            <Line label="Time zone" value={f.timeZone} />
            <Line label="Currency" value={f.currency} />
            <Line label="Date format" value={f.dateFormat} />
            <Line label="Year starts" value={f.financialYearStart} />
          </>
        )}
      </Card>

      <Card title="5. Status">
        {edit ? <Toggle label="Active" value={f.isActive} onChange={set("isActive")} /> : <Line label="Status" value={f.isActive ? "Active" : "Inactive"} />}
      </Card>

      {!!err && <ErrorBox message={err} />}
      {edit && (
        <View style={{ flexDirection: "row", gap: 10, marginBottom: 14 }}>
          <Button title="Undo changes" variant="ghost" onPress={reset} disabled={!changed || busy} style={{ flex: 1 }} />
          <Button title={isNew ? "Save profile" : "Save changes"} onPress={submit} loading={busy} disabled={!isNew && !changed} style={{ flex: 1 }} />
        </View>
      )}

      {!isNew && (
        <Card title="Recent changes">
          {!!history.error && <ErrorBox message={history.error} onRetry={history.reload} />}
          {history.loading && history.items.length === 0 && <Loading rows={1} />}
          {!history.loading && !history.error && history.items.length === 0 && <Empty text="No changes yet." />}
          {history.items.map((h, i) => (
            <View key={h.id ?? i} style={{ paddingVertical: 9, borderTopWidth: i ? 1 : 0, borderTopColor: C.line }}>
              <Text style={[s.body, { fontWeight: "700" }]}>{h.fieldName ?? h.FieldName ?? "—"}</Text>
              <Text style={s.muted}>{String(h.oldValue ?? h.OldValue ?? "—") || "—"}  →  {String(h.newValue ?? h.NewValue ?? "—") || "—"}</Text>
              <Text style={[s.muted, { fontSize: 12.5 }]}>{[h.changedBy ?? h.ChangedBy, fmtWhen(h.changedAt ?? h.ChangedAt)].filter(Boolean).join(" · ")}</Text>
            </View>
          ))}
          {history.hasMore && <Button title="Show more" variant="ghost" onPress={history.more} loading={history.loading} style={{ marginTop: 10 }} />}
        </Card>
      )}
    </Screen>
  );
}

const fmtWhen = (v) => (v ? String(v).replace("T", " ").slice(0, 16) : "");

/** The company's change history, five at a time like the website. */
function useHistory(enabled) {
  const [st, setSt] = useState({ items: [], page: 0, total: 0, loading: false, error: "" });
  const load = async (page) => {
    if (!enabled) return;
    setSt((x) => ({ ...x, loading: true, error: "" }));
    try {
      const r = await get("/Company/get-history", { page, pageSize: 5 });
      const rows = Array.isArray(r) ? r : r?.items || [];
      setSt((x) => ({ items: page === 1 ? rows : [...x.items, ...rows], page, total: Array.isArray(r) ? rows.length : r?.totalCount ?? rows.length, loading: false, error: "" }));
    } catch (e) { setSt((x) => ({ ...x, loading: false, error: e.message })); }
  };
  React.useEffect(() => { if (enabled) load(1); }, [enabled]); // eslint-disable-line react-hooks/exhaustive-deps
  return { ...st, reload: () => load(1), more: () => load(st.page + 1), hasMore: st.items.length < st.total };
}
