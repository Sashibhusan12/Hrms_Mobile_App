import React, { useMemo, useState } from "react";
import { ScrollView, Text, View } from "react-native";
import { Alert } from "../../components/AlertHost";
import { Ionicons } from "@expo/vector-icons";
import { DateTimePickerAndroid } from "@react-native-community/datetimepicker";
import { get, post, put } from "../../lib/api";
import { useSession } from "../../lib/session";
import { fromIso, toIso, formatDate } from "../../lib/format";
import { Badge, Button, C, Card, Empty, ErrorBox, Field, Loading, Screen, s, SwitchRow, Tap, useLoad } from "../../components/ui";
import { Chips, Line, SearchBox, Sheet } from "../../components/kit";

/**
 * Shared list + form for the Organization Setup pages (masters).
 * Each screen gives its own config: fields, rules and API paths, copied from the website page.
 */

/** Admin and HR (and SuperAdmin) may change company settings; everyone else only reads (HrChangesOnly on the API). */
export const canChange = (role) => [1, 2, 3].includes(Number(role));

/** Old controllers may answer 200 with { success: false, message }. */
const check = (r) => {
  if (r && r.success === false) throw new Error(r.message || "Something went wrong.");
  return r;
};

/** Every row of a paged master list ({ items, totalCount, totalPages }), all pages. */
export async function loadAll(path) {
  const size = 200;
  const first = check(await get(path, { page: 1, pageSize: size }));
  if (Array.isArray(first)) return first;
  let rows = first?.items || first?.data || [];
  const pages = first?.totalPages || 1;
  for (let p = 2; p <= pages && p <= 25; p++) {
    const r = check(await get(path, { page: p, pageSize: size }));
    rows = rows.concat(r?.items || r?.data || []);
  }
  return rows;
}

export const save = async (method, path, body) => check(await (method === "put" ? put(path, body) : post(path, body)));

const GUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const isGuid = (v) => GUID.test(String(v || "").trim());
export const EMPTY_GUID = "00000000-0000-0000-0000-000000000000";
export const yesNo = (v) => (v ? "Yes" : "No");
export const numOrBlank = (v) => (v === null || v === undefined ? "" : String(v));
/** "" stays "" (blank allowed); otherwise must be a number 0 or more. */
export const badNumber = (v) => v !== "" && (isNaN(Number(v)) || Number(v) < 0);

/* ---------- Form parts ---------- */

export const Text1 = ({ label, value, onChange, error, hint, ...rest }) => (
  <Field label={label} value={value ?? ""} onChangeText={onChange} error={error} hint={hint} {...rest} />
);

export const Num = ({ label, value, onChange, error, hint, decimal }) => (
  <Field label={label} value={value ?? ""} onChangeText={(t) => onChange(t.replace(decimal ? /[^0-9.]/g : /[^0-9]/g, ""))}
    keyboardType={decimal ? "decimal-pad" : "number-pad"} error={error} hint={hint} />
);

export const Toggle = ({ label, value, onChange }) => <SwitchRow label={label} value={!!value} onValueChange={onChange} />;

/** A short list of choices as chips, with a label and an error line. */
export const Choice = ({ label, options, value, onChange, error }) => (
  <View style={{ marginBottom: 4 }}>
    {!!label && <Text style={s.label}>{label}</Text>}
    <Chips options={options.map((o) => (Array.isArray(o) ? o : [o, o]))} value={value} onChange={onChange} />
    {!!error && <Text style={[s.error, { marginTop: -6, marginBottom: 10 }]}>{error}</Text>}
  </View>
);

/** Choose one from a long list. Opens in place with a search box. options: [[value, label, sub?]]. */
export function Pick({ label, options, value, onChange, error, placeholder = "Choose", emptyLabel }) {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const all = emptyLabel ? [["", emptyLabel], ...options] : options;
  const current = all.find(([v]) => String(v) === String(value ?? ""));
  const shown = all.filter(([, l, sub]) => !q || `${l} ${sub || ""}`.toLowerCase().includes(q.toLowerCase())).slice(0, 60);
  return (
    <View style={{ marginBottom: 14 }}>
      {!!label && <Text style={s.label}>{label}</Text>}
      <Tap onPress={() => setOpen((x) => !x)} accessibilityRole="button" accessibilityLabel={`${label}: ${current ? current[1] : placeholder}`}
        style={[s.input, { flexDirection: "row", alignItems: "center" }, open && s.inputFocus, error && { borderColor: C.red }]}>
        <Text style={[s.body, { flex: 1, color: current ? C.ink : "#94a39e" }]} numberOfLines={1}>{current ? current[1] : placeholder}</Text>
        <Ionicons name={open ? "chevron-up" : "chevron-down"} size={18} color={C.ink2} />
      </Tap>
      {open && (
        <View style={{ borderWidth: 1, borderColor: C.line, borderRadius: 12, marginTop: 6, padding: 8, backgroundColor: "#fff" }}>
          {all.length > 6 && <SearchBox value={q} onChange={setQ} placeholder="Search" delay={150} />}
          <ScrollView style={{ maxHeight: 240 }} nestedScrollEnabled keyboardShouldPersistTaps="handled">
            {shown.length === 0 && <Empty text="Nothing matches." />}
            {shown.map(([v, l, sub], i) => {
              const on = String(v) === String(value ?? "");
              return (
                <Tap key={String(v) || "_none"} onPress={() => { onChange(v); setOpen(false); setQ(""); }} accessibilityRole="button" accessibilityState={{ selected: on }}
                  style={{ flexDirection: "row", alignItems: "center", paddingVertical: 10, paddingHorizontal: 6, borderTopWidth: i ? 1 : 0, borderTopColor: C.line }}>
                  <View style={{ flex: 1 }}>
                    <Text style={[s.body, on && { fontWeight: "700", color: C.accent }]}>{l}</Text>
                    {!!sub && <Text style={s.muted}>{sub}</Text>}
                  </View>
                  {on && <Ionicons name="checkmark" size={18} color={C.accent} />}
                </Tap>
              );
            })}
          </ScrollView>
        </View>
      )}
      {!!error && <Text style={s.error}>{error}</Text>}
    </View>
  );
}

const PickerRow = ({ label, text, placeholder, icon, onPress, error, onClear }) => (
  <View style={{ marginBottom: 14 }}>
    <Text style={s.label}>{label}</Text>
    <Tap onPress={onPress} accessibilityRole="button" accessibilityLabel={`${label}: ${text || placeholder}`}
      style={[s.input, { flexDirection: "row", alignItems: "center" }, error && { borderColor: C.red }]}>
      <Ionicons name={icon} size={18} color={C.accent} />
      <Text style={[s.body, { flex: 1, marginLeft: 10, color: text ? C.ink : "#94a39e" }]}>{text || placeholder}</Text>
      {!!text && onClear && <Tap onPress={onClear} accessibilityLabel={`Clear ${label}`}><Ionicons name="close-circle" size={18} color={C.ink2} /></Tap>}
    </Tap>
    {!!error && <Text style={s.error}>{error}</Text>}
  </View>
);

/** "HH:mm" time, picked with the phone's clock. */
export function TimeField({ label, value, onChange, error }) {
  const open = () => {
    const [h, m] = (value || "09:00").split(":").map(Number);
    const d = new Date(); d.setHours(h || 0, m || 0, 0, 0);
    DateTimePickerAndroid.open({ value: d, mode: "time", is24Hour: true, onChange: (e, x) => {
      if (e.type === "set" && x) onChange(`${String(x.getHours()).padStart(2, "0")}:${String(x.getMinutes()).padStart(2, "0")}`);
    } });
  };
  return <PickerRow label={label} text={value} placeholder="Choose time" icon="time-outline" onPress={open} error={error} />;
}

/** "yyyy-MM-dd" date, picked with the phone's calendar. */
export function DateField({ label, value, onChange, error }) {
  const open = () => DateTimePickerAndroid.open({ value: value ? fromIso(value) : new Date(), mode: "date", onChange: (e, x) => {
    if (e.type === "set" && x) onChange(toIso(x));
  } });
  return <PickerRow label={label} text={value ? formatDate(value) : ""} placeholder="Choose date" icon="calendar-outline" onPress={open} error={error} />;
}

export const Section = ({ title }) => (
  <Text style={[s.muted, { fontWeight: "800", textTransform: "uppercase", letterSpacing: 0.8, fontSize: 12, marginTop: 6, marginBottom: 10, color: C.accent }]}>{title}</Text>
);

/* ---------- The screen ---------- */

const STATUS_TABS = [["all", "All"], ["active", "Active"], ["inactive", "Inactive"]];

/**
 * config:
 *  noun, nouns, icon            words and icon for this master
 *  list: "/X/get-all", create: "/X/create", update: "/X/update", idKey: "branchId"
 *  lookups?: async () => ctx    extra lists for dropdowns (branches, shifts...)
 *  blank(ctx), fromItem(item), validate(form, ctx) → errors, toBody(form)
 *  Form({ form, set, errors, ctx })
 *  title(item), sub(item, ctx), badges?(item) → [[label, tone]], details(item, ctx) → [[label, value]]
 *  search(item, ctx) → text, sort?(a, b), filter?: { options, initial, test(item, value) }, intro?
 */
export function MasterScreen({ config: cfg }) {
  const { user } = useSession();
  const edit = canChange(user?.role);
  const data = useLoad(async () => {
    const [items, ctx] = await Promise.all([loadAll(cfg.list), cfg.lookups ? cfg.lookups() : {}]);
    return { items, ctx: ctx || {} };
  }, []);
  const items = data.data?.items || [];
  const ctx = data.data?.ctx || {};

  const [q, setQ] = useState("");
  const [status, setStatus] = useState("all");
  const [extra, setExtra] = useState(cfg.filter?.initial);
  const [view, setView] = useState(null); // item shown in the box
  const [form, setForm] = useState(null); // form being edited (null = closed)
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [done, setDone] = useState("");

  const shown = useMemo(() => {
    let list = items.filter((x) => (status === "all" ? true : status === "active" ? x.isActive : !x.isActive));
    if (cfg.filter) list = list.filter((x) => cfg.filter.test(x, extra));
    if (q) list = list.filter((x) => (cfg.search(x, ctx) || "").toLowerCase().includes(q.toLowerCase()));
    return cfg.sort ? [...list].sort(cfg.sort) : list;
  }, [items, status, q, extra, ctx, cfg]);
  const active = items.filter((x) => x.isActive).length;

  const set = (k) => (v) => { setForm((f) => ({ ...f, [k]: v })); if (errors[k]) setErrors((e) => ({ ...e, [k]: undefined })); };
  const openAdd = () => { setView(null); setErr(""); setErrors({}); setForm(cfg.blank(ctx)); };
  const openEdit = (item) => { setErr(""); setErrors({}); setForm(cfg.fromItem(item)); };
  const close = () => { setView(null); setForm(null); setErr(""); setErrors({}); };

  const submit = async () => {
    const e = cfg.validate(form, ctx) || {};
    Object.keys(e).forEach((k) => e[k] === undefined && delete e[k]);
    setErrors(e);
    if (Object.keys(e).length) { setErr("Please fix the fields marked in red."); return; }
    setBusy(true); setErr("");
    try {
      const isNew = !form[cfg.idKey];
      await save(isNew ? "post" : "put", isNew ? cfg.create : cfg.update, cfg.toBody(form));
      setDone(isNew ? `${cap(cfg.noun)} added.` : `${cap(cfg.noun)} saved.`);
      close();
      data.reload();
    } catch (x) { setErr(x.message); } finally { setBusy(false); }
  };

  const flip = (item) => {
    const off = item.isActive;
    Alert.alert(off ? `Make this ${cfg.noun} inactive?` : `Make this ${cfg.noun} active again?`,
      off ? `It stays in the records but can't be chosen for new entries.` : "", [
        { text: "Keep", style: "cancel" },
        { text: off ? "Make inactive" : "Make active", style: off ? "destructive" : "default", onPress: async () => {
          setBusy(true); setErr("");
          try {
            await save("put", cfg.update, cfg.toBody({ ...cfg.fromItem(item), isActive: !off }));
            setDone(off ? `${cap(cfg.noun)} is now inactive.` : `${cap(cfg.noun)} is active again.`);
            close();
            data.reload();
          } catch (x) { setErr(x.message); } finally { setBusy(false); }
        } },
      ]);
  };

  const Form = cfg.Form;
  const isNew = form && !form[cfg.idKey];

  return (
    <Screen onRefresh={data.reload} refreshing={data.loading && !!data.data}>
      <View style={{ flexDirection: "row", gap: 10, marginBottom: 12 }}>
        <Stat label="Total" value={items.length} icon={cfg.icon} />
        <Stat label="Active" value={active} icon="checkmark-circle-outline" />
        <Stat label="Inactive" value={items.length - active} icon="pause-circle-outline" />
      </View>
      {!!cfg.intro && <Text style={[s.muted, { marginBottom: 12 }]}>{cfg.intro}</Text>}
      {edit && <Button title={`Add ${cfg.noun}`} onPress={openAdd} icon={<Ionicons name="add-circle-outline" size={20} color="#fff" />} style={{ marginBottom: 12 }} />}
      {!!done && (
        <Tap onPress={() => setDone("")} accessibilityLabel="Hide message" style={{ backgroundColor: C.greenSoft, borderRadius: 12, padding: 12, marginBottom: 12, flexDirection: "row", alignItems: "center" }}>
          <Ionicons name="checkmark-circle" size={18} color={C.accent} />
          <Text style={[s.body, { color: C.accent, marginLeft: 8, flex: 1 }]}>{done}</Text>
        </Tap>
      )}
      <SearchBox value={q} onChange={setQ} placeholder={`Search ${cfg.nouns}`} />
      {cfg.filter && <Chips options={cfg.filter.options(items)} value={extra} onChange={setExtra} />}
      <Chips options={STATUS_TABS} value={status} onChange={setStatus} />
      {!!data.error && <ErrorBox message={data.error} onRetry={data.reload} />}
      {data.loading && !data.data && <Loading />}
      {!!data.data && (
        <Card title={`${shown.length} ${shown.length === 1 ? cfg.noun : cfg.nouns}`}>
          {shown.length === 0 && <Empty text={items.length ? "Nothing matches." : `No ${cfg.nouns} yet.`} />}
          {shown.map((item, i) => (
            <Tap key={String(item[cfg.idKey])} onPress={() => { setErr(""); setView(item); }} accessibilityRole="button"
              style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", paddingVertical: 11, borderTopWidth: i ? 1 : 0, borderTopColor: C.line, opacity: pressed ? 0.7 : 1 })}>
              <View style={{ width: 38, height: 38, borderRadius: 12, backgroundColor: item.isActive ? C.accentSoft : C.graySoft, alignItems: "center", justifyContent: "center", marginRight: 12 }}>
                <Ionicons name={cfg.icon} size={19} color={item.isActive ? C.accent : C.gray} />
              </View>
              <View style={{ flex: 1, paddingRight: 8 }}>
                <Text style={[s.body, { fontWeight: "700" }]} numberOfLines={1}>{cfg.title(item)}</Text>
                {!!cfg.sub(item, ctx) && <Text style={s.muted} numberOfLines={2}>{cfg.sub(item, ctx)}</Text>}
                {!!cfg.badges && (
                  <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6, marginTop: 4 }}>
                    {cfg.badges(item).filter(Boolean).map(([l, t]) => <Badge key={l} label={l} tone={t} />)}
                  </View>
                )}
              </View>
              <Badge label={item.isActive ? "Active" : "Inactive"} tone={item.isActive ? "green" : "gray"} />
            </Tap>
          ))}
        </Card>
      )}

      {/* Details */}
      <Sheet visible={!!view && !form} onClose={close} title={view ? cfg.title(view) : ""} subtitle={view ? cfg.sub(view, ctx) : ""}>
        {view && (
          <>
            <Badge label={view.isActive ? "Active" : "Inactive"} tone={view.isActive ? "green" : "gray"} />
            <View style={{ height: 8 }} />
            {cfg.details(view, ctx).map(([l, v]) => <Line key={l} label={l} value={v === "" || v == null ? "—" : v} />)}
            {!!err && <View style={{ marginTop: 10 }}><ErrorBox message={err} /></View>}
            <View style={{ gap: 10, marginTop: 14 }}>
              {edit && (
                <View style={{ flexDirection: "row", gap: 10 }}>
                  <Button title={view.isActive ? "Make inactive" : "Make active"} variant={view.isActive ? "ghost" : "soft"} onPress={() => flip(view)} loading={busy} style={{ flex: 1 }} />
                  <Button title="Edit" onPress={() => openEdit(view)} icon={<Ionicons name="create-outline" size={18} color="#fff" />} style={{ flex: 1 }} />
                </View>
              )}
              <Button title="Close" variant="ghost" onPress={close} />
            </View>
          </>
        )}
      </Sheet>

      {/* Add / edit */}
      <Sheet visible={!!form} onClose={close} title={isNew ? `Add ${cfg.noun}` : `Edit ${cfg.noun}`}>
        {form && (
          <>
            <Form form={form} set={set} errors={errors} ctx={ctx} />
            {!!err && <ErrorBox message={err} />}
            <View style={{ flexDirection: "row", gap: 10, marginTop: 4 }}>
              <Button title="Cancel" variant="ghost" onPress={close} style={{ flex: 1 }} />
              <Button title={isNew ? "Add" : "Save"} onPress={submit} loading={busy} style={{ flex: 1 }} />
            </View>
          </>
        )}
      </Sheet>
    </Screen>
  );
}

const cap = (w) => (w ? w[0].toUpperCase() + w.slice(1) : "");

function Stat({ label, value, icon }) {
  return (
    <View style={[s.card, { flex: 1, marginBottom: 0, padding: 12 }]}>
      <Ionicons name={icon} size={18} color={C.gold} />
      <Text style={[s.h1, { fontSize: 22, marginTop: 4 }]}>{value}</Text>
      <Text style={s.muted}>{label}</Text>
    </View>
  );
}

/* ---------- Lists used by several masters ---------- */

/** Active employees as [[employeeId, name, code · designation]]. Empty if the list can't be read. */
export async function employeeOptions() {
  try {
    const r = check(await post("/EmployeeMaster/GetEmployees", { pageNumber: 1, pageSize: 500, status: "Active" }));
    const rows = Array.isArray(r) ? r : r?.data || r?.items || [];
    return rows.map((x) => [String(x.employeeId), x.fullName || x.employeeCode || "Employee", [x.employeeCode, x.designationName].filter(Boolean).join(" · ")]);
  } catch {
    return [];
  }
}

export const branchOptions = (list) => (list || []).map((b) => [String(b.branchId), b.branchName || "Branch", [b.branchCode, b.city].filter(Boolean).join(" · ")]);
export const nameOf = (list, idKey, nameKey, id, fallback = "—") => {
  if (!id) return fallback;
  const x = (list || []).find((r) => String(r[idKey]) === String(id));
  return x ? x[nameKey] : fallback;
};
