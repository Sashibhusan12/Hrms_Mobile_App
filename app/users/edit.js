import React, { useEffect, useMemo, useState } from "react";
import { Text, View } from "react-native";
import { router, useLocalSearchParams, useNavigation } from "expo-router";
import { useSession } from "../../src/lib/session";
import { Button, Card, ErrorBox, Field, Screen, s, SwitchRow } from "../../src/components/ui";
import { userApi } from "../../src/screens/employee/empApi";
import { ChoiceField, DateField, SelectField } from "../../src/screens/employee/inputs";
import { EMPTY_USER, formFromUser, normalizeDesignation, normalizeRole, userPayload, validateUser } from "../../src/screens/employee/users";

/** Create or edit a user, like the website's User List form. Param: user (JSON of the list row) to edit. */
export default function EditUser() {
  const { user: param } = useLocalSearchParams();
  const nav = useNavigation();
  const { user: me } = useSession();
  const editing = useMemo(() => { try { return param ? JSON.parse(param) : null; } catch { return null; } }, [param]);
  const [form, setForm] = useState(() => (editing ? formFromUser(editing) : EMPTY_USER));
  const [errors, setErrors] = useState({});
  const [roles, setRoles] = useState([]);
  const [designations, setDesignations] = useState([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => { nav.setOptions?.({ title: editing ? "Edit user" : "Create user" }); }, [nav, editing]);
  useEffect(() => {
    userApi.roles().then((r) => setRoles(r.map(normalizeRole))).catch((e) => setError(e.message));
    userApi.designations().then((d) => setDesignations(d.map(normalizeDesignation))).catch((e) => setError(e.message));
  }, []);

  /** Designations belong to a role, so changing the role clears the designation. */
  const set = (k) => (v) => {
    setForm((f) => ({ ...f, [k]: v, ...(k === "RoleId" ? { DesignationId: "" } : {}) }));
    if (errors[k]) setErrors((e) => ({ ...e, [k]: undefined }));
  };

  // Only the platform administrator can grant SuperAdmin; the server refuses it for others.
  const roleOptions = roles.filter((r) => Number(me?.role) === 1 || Number(r.roleId) !== 1 || String(r.roleId) === form.RoleId)
    .map((r) => [String(r.roleId), r.roleName]);
  const designationOptions = designations
    .filter((d) => String(d.roleId) === String(form.RoleId) || String(d.designationId) === String(form.DesignationId))
    .map((d) => ({ id: String(d.designationId), name: d.designationName }));

  const save = async () => {
    const e = validateUser(form);
    setErrors(e);
    if (Object.keys(e).length) return;
    setBusy(true); setError("");
    try {
      if (form.UserId) await userApi.update(form.UserId, userPayload(form));
      else await userApi.create(userPayload(form));
      router.back();
    } catch (x) { setError(x.message || (form.UserId ? "Failed to update user." : "Failed to create user.")); setBusy(false); }
  };

  return (
    <Screen>
      {!!error && <ErrorBox message={error} />}
      <Card title="Details">
        <Field label="First name" value={form.FirstName} onChangeText={set("FirstName")} error={errors.FirstName} />
        <Field label="Last name" value={form.LastName} onChangeText={set("LastName")} error={errors.LastName} />
        <Field label="Email" value={form.Email} onChangeText={set("Email")} error={errors.Email} keyboardType="email-address" autoCapitalize="none" />
        <Field label="Phone" value={form.PhoneNumber} onChangeText={set("PhoneNumber")} error={errors.PhoneNumber} keyboardType="number-pad" maxLength={10} />
        <Field label="Location" value={form.Location} onChangeText={set("Location")} />
        {!form.UserId ? (
          <Field label="Password" value={form.Password} onChangeText={set("Password")} error={errors.Password} secureTextEntry autoCapitalize="none" />
        ) : (
          <Field label="New password (optional)" value={form.Password} onChangeText={set("Password")} error={errors.Password} secureTextEntry autoCapitalize="none"
            hint="Leave empty to keep the current password." />
        )}
      </Card>
      <Card title="Role and job">
        {roleOptions.length > 0
          ? <ChoiceField label="Role" value={form.RoleId} options={roleOptions} onChange={set("RoleId")} error={errors.RoleId} />
          : <Text style={[s.muted, { marginBottom: 12 }]}>Loading roles…</Text>}
        <SelectField label="Designation" value={form.DesignationId} onChange={set("DesignationId")} options={designationOptions} error={errors.DesignationId}
          placeholder={form.RoleId ? "Select designation" : "Select a role first"} disabled={!form.RoleId} clearable={false} />
        <DateField label="Join date" value={form.JoinDate} onChange={set("JoinDate")} error={errors.JoinDate} />
        <SwitchRow label="Active" value={form.IsActive} onValueChange={set("IsActive")} />
        <SwitchRow label="Email verified" value={form.IsEmailVerified} onValueChange={set("IsEmailVerified")} />
      </Card>
      <View style={{ flexDirection: "row", gap: 10 }}>
        <Button title="Cancel" variant="ghost" onPress={() => router.back()} style={{ flex: 1 }} />
        <Button title={form.UserId ? "Update user" : "Save user"} onPress={save} loading={busy} style={{ flex: 1 }} />
      </View>
    </Screen>
  );
}
