import React, { useState } from "react";
import { Image, Linking, Text, View } from "react-native";
import { Alert } from "../../src/components/AlertHost";
import { router, useLocalSearchParams, useNavigation } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { formatDate } from "../../src/lib/format";
import { Badge, Button, C, Card, ErrorBox, Field, Loading, Screen, s, Tap, useLoad } from "../../src/components/ui";
import { Chips, Line, Sheet } from "../../src/components/kit";
import { employeeApi, sectionApis, toFormRecord } from "../../src/screens/employee/empApi";
import { fullName, initials, isPhotoUrl, LOGIN_ROLE_NAMES, LOGIN_ROLE_OPTIONS, ROLE_HELP, SECTION_DEFS, STATUS_TONE, TAB_ICONS, TAB_ORDER } from "../../src/screens/employee/sections";

function Contact({ icon, value, url }) {
  if (!value) return null;
  return (
    <Tap onPress={() => Linking.openURL(url).catch(() => {})} accessibilityRole="link" style={{ flexDirection: "row", alignItems: "center", paddingVertical: 7 }}>
      <Ionicons name={icon} size={18} color={C.accent} style={{ marginRight: 10 }} />
      <Text style={[s.body, { color: C.accent }]}>{value}</Text>
    </Tap>
  );
}

function Action({ icon, label, onPress, tone = C.accent }) {
  return (
    <Tap onPress={onPress} accessibilityRole="button" accessibilityLabel={label}
      style={{ flex: 1, minWidth: "45%", flexDirection: "row", alignItems: "center", paddingVertical: 12, paddingHorizontal: 12, borderRadius: 14, backgroundColor: C.card, borderWidth: 1.5, borderColor: C.line }}>
      <Ionicons name={icon} size={19} color={tone} style={{ marginRight: 8 }} />
      <Text style={{ color: tone === C.red ? C.red : C.ink, fontWeight: "700", fontSize: 14.5, flexShrink: 1 }}>{label}</Text>
    </Tap>
  );
}

/** Create a login (website: CreateLoginDialog). The official email is the user name. */
function LoginSheet({ employee, onClose, onDone }) {
  const [form, setForm] = useState({ roleId: "4", password: "", confirm: "" });
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const set = (k) => (v) => setForm((f) => ({ ...f, [k]: v }));
  const submit = async () => {
    const e = {};
    if (!employee.officialEmail) e.email = "Add an official email to this employee first. It is the login user name.";
    if (form.password.length < 8) e.password = "Password must be at least 8 characters";
    if (form.confirm !== form.password) e.confirm = "Passwords do not match";
    setErrors(e);
    if (Object.keys(e).length) return;
    setBusy(true); setError("");
    try {
      await employeeApi.createLogin({ employeeId: employee.employeeId, roleId: Number(form.roleId), password: form.password });
      onDone(`Login created for ${fullName(employee)}`);
    } catch (x) { setError(x.message); setBusy(false); }
  };
  return (
    <Sheet visible onClose={onClose} title="Create login" subtitle={`${fullName(employee)} will sign in with ${employee.officialEmail || "—"}.`}>
      {!!errors.email && <ErrorBox message={errors.email} />}
      {!!error && <ErrorBox message={error} />}
      <Text style={s.label}>Role</Text>
      <Chips options={LOGIN_ROLE_OPTIONS} value={form.roleId} onChange={set("roleId")} />
      <Text style={[s.hint, { marginTop: -4, marginBottom: 12 }]}>{ROLE_HELP[form.roleId]}</Text>
      <Field label="Password" secureTextEntry value={form.password} onChangeText={set("password")} error={errors.password} autoCapitalize="none" />
      <Field label="Confirm password" secureTextEntry value={form.confirm} onChangeText={set("confirm")} error={errors.confirm} autoCapitalize="none" />
      <View style={{ flexDirection: "row", gap: 10 }}>
        <Button title="Cancel" variant="ghost" onPress={onClose} style={{ flex: 1 }} />
        <Button title="Create login" onPress={submit} loading={busy} style={{ flex: 1 }} />
      </View>
    </Sheet>
  );
}

/** Change the role on an existing login (website: ChangeRoleDialog). */
function RoleSheet({ employee, onClose, onDone }) {
  const [roleId, setRoleId] = useState(employee.loginRoleId ? String(employee.loginRoleId) : "4");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const unchanged = String(employee.loginRoleId) === roleId;
  const submit = async () => {
    if (unchanged) return onClose();
    setBusy(true); setError("");
    try {
      await employeeApi.changeLoginRole({ employeeId: employee.employeeId, roleId: Number(roleId) });
      onDone(`${fullName(employee)} is now ${LOGIN_ROLE_NAMES[roleId]}. It applies at their next sign-in.`);
    } catch (x) { setError(x.message); setBusy(false); }
  };
  return (
    <Sheet visible onClose={onClose} title="Change login role" subtitle={`${fullName(employee)} signs in as ${employee.officialEmail || "—"}. The new role applies the next time they sign in.`}>
      {!!error && <ErrorBox message={error} />}
      <Chips options={LOGIN_ROLE_OPTIONS} value={roleId} onChange={setRoleId} />
      <Text style={[s.hint, { marginTop: -4, marginBottom: 14 }]}>{ROLE_HELP[roleId]}</Text>
      <View style={{ flexDirection: "row", gap: 10 }}>
        <Button title="Cancel" variant="ghost" onPress={onClose} style={{ flex: 1 }} />
        <Button title="Save role" onPress={submit} loading={busy} disabled={unchanged} style={{ flex: 1 }} />
      </View>
    </Sheet>
  );
}

/** One employee's whole file, with the website's actions: edit, exit and letters, login, delete. */
export default function Employee() {
  const { id } = useLocalSearchParams();
  const nav = useNavigation();
  const [sheet, setSheet] = useState(null); // "login" | "role"
  const [notice, setNotice] = useState("");
  const { data, error, loading, reload } = useLoad(async () => {
    const [e, ...lists] = await Promise.all([
      employeeApi.getById(id),
      ...TAB_ORDER.slice(1).map((k) => sectionApis[k].list(id).catch(() => [])),
    ]);
    if (!e) throw new Error("This employee could not be loaded.");
    const sections = {};
    TAB_ORDER.slice(1).forEach((k, i) => { sections[k] = lists[i]; });
    return { e, sections };
  }, [id]);
  const e = data?.e;
  const name = e ? fullName(e) : "";

  React.useEffect(() => { if (name) nav.setOptions?.({ title: name }); }, [nav, name]);

  const remove = () => Alert.alert("Delete employee", `Delete ${name} (${e.employeeCode})? The record is hidden from all lists; attendance, leave and payroll history is kept.`, [
    { text: "Keep", style: "cancel" },
    { text: "Delete", style: "destructive", onPress: async () => {
      try { await employeeApi.remove(e.employeeId); router.back(); }
      catch (x) { Alert.alert("Could not delete", x.message); }
    } },
  ]);

  const done = (msg) => { setSheet(null); setNotice(msg); reload(); };
  const canChangeRole = e?.hasLogin && [3, 4, 5].includes(Number(e.loginRoleId));

  return (
    <Screen onRefresh={reload} refreshing={loading && !!data}>
      {!!error && <ErrorBox message={error} onRetry={reload} />}
      {loading && !data && <Loading />}
      {!!notice && (
        <View style={{ backgroundColor: C.greenSoft, borderRadius: 14, padding: 12, marginBottom: 12, flexDirection: "row", alignItems: "center" }}>
          <Ionicons name="checkmark-circle" size={18} color={C.accent} style={{ marginRight: 8 }} />
          <Text style={[s.body, { flex: 1, color: C.accent }]}>{notice}</Text>
        </View>
      )}
      {e && (
        <>
          <Card>
            <View style={{ flexDirection: "row", alignItems: "center" }}>
              {isPhotoUrl(e.photoPath) ? (
                <Image source={{ uri: e.photoPath }} style={{ width: 60, height: 60, borderRadius: 30, marginRight: 14, backgroundColor: C.accentSoft }} />
              ) : (
                <View style={{ width: 60, height: 60, borderRadius: 30, backgroundColor: C.accentSoft, alignItems: "center", justifyContent: "center", marginRight: 14 }}>
                  <Text style={{ color: C.accent, fontWeight: "800", fontSize: 20 }}>{initials(name)}</Text>
                </View>
              )}
              <View style={{ flex: 1 }}>
                <Text style={{ fontSize: 20, fontWeight: "800", color: C.ink }}>{name}</Text>
                <Text style={s.muted}>{[e.employeeCode, e.designationName].filter(Boolean).join(" · ")}</Text>
              </View>
            </View>
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8, marginTop: 10 }}>
              {!!e.status && <Badge label={e.status} tone={STATUS_TONE[e.status] || "gold"} />}
              {e.isActive === false && <Badge label="Inactive" tone="red" />}
              {e.hasLogin ? <Badge label={`Login: ${LOGIN_ROLE_NAMES[e.loginRoleId] || "role unknown"}`} tone="blue" /> : <Badge label="No login" tone="gray" />}
            </View>
            <Contact icon="call" value={e.mobile} url={`tel:${e.mobile}`} />
            <Contact icon="mail" value={e.officialEmail} url={`mailto:${e.officialEmail}`} />
          </Card>

          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 10, marginBottom: 14 }}>
            <Action icon="create" label="Edit" onPress={() => router.push({ pathname: "/employee/edit", params: { id: e.employeeId } })} />
            <Action icon="exit" label="Exit and letters" onPress={() => router.push({ pathname: "/employee/exit", params: { employeeId: e.employeeId } })} />
            {!e.hasLogin && <Action icon="key" label="Create login" onPress={() => setSheet("login")} />}
            {canChangeRole && <Action icon="shield-checkmark" label="Change role" onPress={() => setSheet("role")} />}
            <Action icon="trash" label="Delete" tone={C.red} onPress={remove} />
          </View>

          <Card title="Work">
            <Line label="Department" value={e.departmentName} />
            <Line label="Branch" value={e.branchName} />
            <Line label="Reports to" value={e.reportingManagerName} />
            <Line label="Category" value={e.categoryName} />
            <Line label="Employment" value={e.employmentTypeName} />
            <Line label="Shift" value={e.shiftName} />
            <Line label="Attendance rule" value={e.attendanceRuleName} />
            <Line label="Joined" value={e.joiningDate ? formatDate(e.joiningDate) : ""} />
            <Line label="Confirmed" value={e.confirmationDate ? formatDate(e.confirmationDate) : ""} />
          </Card>
          <Card title="Personal">
            <Line label="Gender" value={e.gender} />
            <Line label="Date of birth" value={e.dob ? formatDate(e.dob) : ""} />
            <Line label="Personal email" value={e.personalEmail} />
          </Card>

          {TAB_ORDER.slice(1).map((k) => {
            const def = SECTION_DEFS[k];
            const rows = data.sections[k] || [];
            return (
              <Card key={k} title={def.label} right={<Ionicons name={TAB_ICONS[k]} size={18} color={C.gold} />}>
                {rows.length === 0 && <Text style={s.muted}>{def.emptyText}</Text>}
                {rows.map((item, i) => {
                  const r = toFormRecord(def, item);
                  return (
                    <View key={i} style={{ paddingVertical: 8, borderTopWidth: i ? 1 : 0, borderTopColor: C.line }}>
                      <Text style={[s.body, { fontWeight: "700" }]}>{def.title(r) || "—"}</Text>
                      {!!def.line(r) && <Text style={s.muted}>{def.line(r)}</Text>}
                      {k === "emergency" && <Contact icon="call" value={r.Mobile} url={`tel:${r.Mobile}`} />}
                    </View>
                  );
                })}
              </Card>
            );
          })}
        </>
      )}
      {e && sheet === "login" && <LoginSheet employee={e} onClose={() => setSheet(null)} onDone={done} />}
      {e && sheet === "role" && <RoleSheet employee={e} onClose={() => setSheet(null)} onDone={done} />}
    </Screen>
  );
}
