import React, { useCallback, useEffect, useMemo, useState } from "react";
import { ActivityIndicator, Switch, Text, View } from "react-native";
import { del, get, post } from "../../src/lib/api";
import { useSession } from "../../src/lib/session";
import { C, Card, Empty, ErrorBox, Loading, Screen, s, tap, useLoad } from "../../src/components/ui";
import { SearchBox } from "../../src/components/kit";
import { ChooseSheet, Hero, PickRow, Result } from "../../src/screens/platform/common";

/**
 * Menu permissions (website: /app/superadmin/menu-permissions).
 * Choose a role (and, if wanted, one company), then switch the menus it may see.
 * Every switch saves at once, like the website. A parent switch changes all its sub-menus.
 */
function buildTree(flat) {
  const map = {};
  flat.forEach((m) => { map[m.menuId] = { ...m, children: [] }; });
  const roots = [];
  flat.forEach((m) => { if (m.parentId && map[m.parentId]) map[m.parentId].children.push(map[m.menuId]); else roots.push(map[m.menuId]); });
  return roots;
}
const idsOf = (m) => [m.menuId, ...(m.children || []).flatMap(idsOf)];

export default function Permissions() {
  const { loadMenus } = useSession();
  const roles = useLoad(() => get("/Role/get-roles"));
  const menus = useLoad(() => get("/Menu/get-all-menus"));
  const tenants = useLoad(async () => (await get("/Tenant").catch(() => null))?.data || []);
  const [roleId, setRoleId] = useState(null);
  const [tenantId, setTenantId] = useState("");
  const [pick, setPick] = useState(null);
  const [checked, setChecked] = useState(new Set());
  const [perms, setPerms] = useState({ loading: false, error: "" });
  const [pending, setPending] = useState(new Set());
  const [msg, setMsg] = useState(null); // { ok, text }
  const [q, setQ] = useState("");

  const roleList = roles.data || [];
  useEffect(() => { if (roleId == null && roleList.length) setRoleId(roleList[0].roleId ?? roleList[0].id); }, [roleList, roleId]);

  const loadPerms = useCallback(async () => {
    if (roleId == null) return;
    setPerms({ loading: true, error: "" });
    try {
      const r = await get("/RoleMenuPermission", { roleId: Number(roleId), tenantId: tenantId || undefined });
      setChecked(new Set((r || []).filter((p) => p.isActive !== false).map((p) => p.menuId)));
      setPerms({ loading: false, error: "" });
    } catch (e) { setChecked(new Set()); setPerms({ loading: false, error: e.message }); }
  }, [roleId, tenantId]);
  useEffect(() => { loadPerms(); }, [loadPerms]);

  const tree = useMemo(() => buildTree(menus.data || []), [menus.data]);
  const full = (m) => idsOf(m).every((id) => checked.has(id));
  const some = (m) => { const ids = idsOf(m); const n = ids.filter((id) => checked.has(id)).length; return n > 0 && n < ids.length; };
  const busy = (m) => idsOf(m).some((id) => pending.has(id));

  const toggle = async (menu) => {
    const target = !full(menu);
    const ids = idsOf(menu).filter((id) => checked.has(id) !== target);
    if (!ids.length || roleId == null) return;
    setMsg(null);
    setPending((p) => new Set([...p, ...ids]));
    setChecked((p) => { const n = new Set(p); ids.forEach((id) => (target ? n.add(id) : n.delete(id))); return n; });
    const results = await Promise.all(ids.map((id) => (target
      ? post("/RoleMenuPermission", { roleId: Number(roleId), menuId: id, tenantId: tenantId || null, isActive: true })
      : del("/RoleMenuPermission", { roleId: Number(roleId), menuId: id, tenantId: tenantId || undefined }))
      .then((r) => (r && r.success === false ? { ok: false, message: r.message } : { ok: true }))
      .catch((e) => ({ ok: false, message: e.message }))));
    const failed = ids.filter((_, i) => !results[i].ok);
    if (failed.length) {
      setChecked((p) => { const n = new Set(p); failed.forEach((id) => (target ? n.delete(id) : n.add(id))); return n; });
      setMsg({ ok: false, text: results.find((r) => !r.ok)?.message || "Some changes were not saved." });
    } else {
      setMsg({ ok: true, text: target ? `"${menu.menuName}" access given.` : `"${menu.menuName}" access removed.` });
      loadMenus?.();
    }
    setPending((p) => { const n = new Set(p); ids.forEach((id) => n.delete(id)); return n; });
  };

  const role = roleList.find((r) => (r.roleId ?? r.id) === roleId);
  const tenant = (tenants.data || []).find((t) => t.tenantId === tenantId);
  const filtered = tree.filter((m) => !q || `${m.menuName} ${(m.children || []).map((c) => c.menuName).join(" ")}`.toLowerCase().includes(q.toLowerCase()));
  const reloadAll = () => { roles.reload(); menus.reload(); loadPerms(); };
  const anyPending = pending.size > 0;

  const row = (m, child) => {
    const b = busy(m);
    const on = full(m);
    return (
      <View key={m.menuId} style={{ flexDirection: "row", alignItems: "center", paddingVertical: child ? 8 : 10, paddingLeft: child ? 14 : 0, gap: 10,
        borderLeftWidth: child ? 2 : 0, borderLeftColor: C.line, marginLeft: child ? 6 : 0 }}>
        <View style={{ flex: 1 }}>
          <Text style={{ fontSize: child ? 14.5 : 15.5, fontWeight: child ? "500" : "700", color: C.ink }}>{m.menuName}</Text>
          {!child && some(m) && <Text style={[s.muted, { fontSize: 12.5 }]}>Some sub-menus are on</Text>}
        </View>
        {b ? <ActivityIndicator color={C.accent} style={{ marginRight: 12 }} /> : (
          <Switch value={on} onValueChange={() => { tap(); toggle(m); }} accessibilityLabel={m.menuName}
            trackColor={{ true: C.accent, false: some(m) ? C.gold : "#cfd8d4" }} thumbColor="#fff" />
        )}
      </View>
    );
  };

  return (
    <Screen onRefresh={reloadAll} refreshing={false}>
      <Hero icon="key" title="Menu permissions" subtitle="Choose a role, then switch on the menus it may see. Each switch saves at once." />
      {!!roles.error && <ErrorBox message={roles.error} onRetry={roles.reload} />}
      <Card>
        <PickRow label="Role" value={role ? `${role.roleName}${role.isActive === false ? " (inactive)" : ""}` : roles.loading ? "Loading roles…" : ""}
          placeholder="No roles found" disabled={!roleList.length || anyPending} onPress={() => setPick("role")} />
        <PickRow label="Company (optional)" value={tenantId ? tenant?.companyName || "Company" : "All companies"} disabled={anyPending} onPress={() => setPick("tenant")} />
        <Text style={s.muted}>{checked.size} of {(menus.data || []).length} menus on for this role{tenantId ? " in this company" : ""}.</Text>
      </Card>
      {!!msg && <View style={{ marginTop: -4, marginBottom: 10 }}><Result ok={msg.ok} text={msg.text} /></View>}
      {!!menus.error && <ErrorBox message={menus.error} onRetry={menus.reload} />}
      {!!perms.error && <ErrorBox message={perms.error} onRetry={loadPerms} />}
      {(menus.loading && !menus.data) || perms.loading ? <Loading rows={4} /> : (
        <>
          {tree.length > 6 && <SearchBox value={q} onChange={setQ} placeholder="Find a menu" delay={150} />}
          {filtered.length === 0 && <Card><Empty text="No menus found." /></Card>}
          {filtered.map((m) => (
            <Card key={m.menuId} style={{ paddingVertical: 6, borderLeftWidth: 4, borderLeftColor: full(m) ? C.accent : some(m) ? C.gold : C.line }}>
              {row(m, false)}
              {(m.children || []).map((c) => row(c, true))}
            </Card>
          ))}
        </>
      )}
      <ChooseSheet visible={pick === "role"} title="Role" value={roleId} onClose={() => setPick(null)}
        options={roleList.map((r) => [r.roleId ?? r.id, r.roleName, r.isActive === false ? "Inactive" : undefined])}
        onPick={(v) => { setRoleId(v); setPick(null); setMsg(null); }} />
      <ChooseSheet visible={pick === "tenant"} title="Company" value={tenantId} searchable onClose={() => setPick(null)}
        options={[["", "All companies"], ...(tenants.data || []).map((t) => [t.tenantId, t.companyName])]}
        onPick={(v) => { setTenantId(v); setPick(null); setMsg(null); }} />
    </Screen>
  );
}
