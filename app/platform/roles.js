import React, { useState } from "react";
import { Text, View } from "react-native";
import { Alert } from "../../src/components/AlertHost";
import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import { del, get, post, put } from "../../src/lib/api";
import { formatDate } from "../../src/lib/format";
import { Badge, Button, Card, Empty, ErrorBox, Field, Loading, Screen, s, useLoad } from "../../src/components/ui";
import { Chips, Sheet } from "../../src/components/kit";
import { Hero, LinkAction, ListRow, Stats } from "../../src/screens/platform/common";

/** Roles (website: /app/superadmin/roles). Create, edit, delete; same name rules as the website. */
const MIN = 2, MAX = 50, PATTERN = /^[A-Za-z0-9&\-\s]+$/;
const idOf = (r) => r.roleId ?? r.id;

export default function Roles() {
  const { data, error, loading, reload } = useLoad(() => get("/Role/get-roles"));
  const [form, setForm] = useState(null); // { id?, roleName, isActive }
  const [nameErr, setNameErr] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const roles = data || [];

  const check = (raw) => {
    const v = raw.trim();
    if (!v) return "Role name is needed.";
    if (v.length < MIN) return `Role name must be at least ${MIN} characters.`;
    if (v.length > MAX) return `Role name must be under ${MAX} characters.`;
    if (!PATTERN.test(v)) return "Only letters, numbers, spaces, & and - are allowed.";
    if (roles.some((r) => !(form?.id != null && idOf(r) === form.id) && r.roleName?.trim().toLowerCase() === v.toLowerCase())) return "A role with this name already exists.";
    return "";
  };

  const open = (r) => { setErr(""); setNameErr(""); setForm(r ? { id: idOf(r), roleName: r.roleName || "", isActive: !!r.isActive } : { roleName: "", isActive: true }); };

  const save = async () => {
    const e = check(form.roleName);
    setNameErr(e);
    if (e) return;
    setBusy(true); setErr("");
    try {
      const name = form.roleName.trim();
      if (form.id) await put("/Role/update", { roleId: form.id, roleName: name, isActive: form.isActive });
      else await post("/Role/create", { roleName: name, isActive: form.isActive });
      setForm(null);
      reload();
    } catch (x) { setErr(x.message); } finally { setBusy(false); }
  };

  const remove = (r) => Alert.alert("Delete this role?", `"${r.roleName}" will be deleted. This cannot be undone.`, [
    { text: "Keep", style: "cancel" },
    { text: "Delete", style: "destructive", onPress: async () => { try { await del(`/Role/delete/${idOf(r)}`); reload(); } catch (x) { Alert.alert("Could not delete", x.message); } } },
  ]);

  return (
    <Screen onRefresh={reload} refreshing={loading && !!data}>
      <Hero icon="shield-checkmark" title="Roles" subtitle="Access roles used across all companies." />
      <View style={{ flexDirection: "row", gap: 10, marginBottom: 14 }}>
        <Button title="New role" icon={<Ionicons name="add-circle" size={20} color="#fff" />} onPress={() => open(null)} style={{ flex: 1 }} />
        <Button title="Menu access" variant="ghost" onPress={() => router.push("/platform/permissions")} style={{ flex: 1 }} />
      </View>
      {!!error && <ErrorBox message={error} onRetry={reload} />}
      {loading && !data && <Loading />}
      {data && (
        <>
          <Stats items={[
            { label: "Active", value: roles.filter((r) => r.isActive).length, icon: "checkmark-circle", tone: "green" },
            { label: "Inactive", value: roles.filter((r) => !r.isActive).length, icon: "pause-circle", tone: "gray" },
          ]} />
          <Card title="All roles">
            {roles.length === 0 && <Empty text="No roles yet." />}
            {roles.map((r, i) => (
              <ListRow key={idOf(r) ?? i} first={!i} chevron={false} title={r.roleName} sub={r.createdOn ? `Added ${formatDate(r.createdOn)}` : undefined}
                right={<Badge label={r.isActive ? "Active" : "Inactive"} tone={r.isActive ? "green" : "gray"} />}>
                <View style={{ flexDirection: "row", gap: 18, marginTop: 4 }}>
                  <LinkAction title="Edit" icon="create-outline" onPress={() => open(r)} />
                  <LinkAction title="Delete" icon="trash-outline" danger onPress={() => remove(r)} />
                </View>
              </ListRow>
            ))}
          </Card>
        </>
      )}

      <Sheet visible={!!form} onClose={() => setForm(null)} title={form?.id ? "Edit role" : "New role"}>
        {form && (
          <>
            <Field label="Role name *" value={form.roleName} maxLength={MAX} placeholder="e.g. Manager" error={nameErr}
              hint="Letters, numbers, spaces, & and - only (2 to 50 characters)."
              onChangeText={(t) => { setForm({ ...form, roleName: t }); if (nameErr) setNameErr(check(t)); }} onBlur={() => setNameErr(check(form.roleName))} />
            <Chips options={[[true, "Active"], [false, "Inactive"]]} value={form.isActive} onChange={(v) => setForm({ ...form, isActive: v })} />
            <Text style={[s.muted, { marginBottom: 10 }]}>Inactive roles can't be given to people.</Text>
            {!!err && <ErrorBox message={err} />}
            <View style={{ flexDirection: "row", gap: 10, marginTop: 6 }}>
              <Button title="Back" variant="ghost" onPress={() => setForm(null)} style={{ flex: 1 }} />
              <Button title={form.id ? "Save" : "Create role"} onPress={save} loading={busy} style={{ flex: 1 }} />
            </View>
          </>
        )}
      </Sheet>
    </Screen>
  );
}
