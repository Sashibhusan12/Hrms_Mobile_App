import React, { useEffect, useState } from "react";
import { Text, View } from "react-native";
import { router } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { plural } from "../../src/lib/format";
import { useSession } from "../../src/lib/session";
import { Badge, Button, C, Card, Empty, ErrorBox, Loading, Screen, s, Tap } from "../../src/components/ui";
import { Chips, SearchBox, usePaged } from "../../src/components/kit";
import { userApi } from "../../src/screens/employee/empApi";
import { normalizeRole, normalizeUser } from "../../src/screens/employee/users";

const STATUSES = [["", "All"], ["true", "Active"], ["false", "Inactive"]];

/** SuperAdmin and Admin: the User List from the website (search, role and status filters, add and edit). */
export default function Users() {
  const { user } = useSession();
  const [search, setSearch] = useState("");
  const [roleId, setRoleId] = useState("");
  const [isActive, setIsActive] = useState("");
  const [roles, setRoles] = useState([]);

  useEffect(() => { userApi.roles().then((r) => setRoles(r.map(normalizeRole))).catch(() => {}); }, []);

  const list = usePaged((pageNumber) => userApi.list({ role: user?.role, tenantId: user?.tenantId, pageNumber, pageSize: 20, search, roleId, isActive }),
    [search, roleId, isActive, user?.role, user?.tenantId]);
  const hasFilters = !!(search || roleId || isActive);

  return (
    <Screen onRefresh={list.reload} refreshing={list.loading && list.items.length > 0}>
      <Button title="Add user" icon={<Ionicons name="person-add" size={18} color="#fff" />} onPress={() => router.push("/users/edit")} style={{ marginBottom: 12 }} />
      <SearchBox value={search} onChange={setSearch} placeholder="Search name, email or phone" />
      {roles.length > 0 && <Chips options={[["", "All roles"], ...roles.map((r) => [String(r.roleId), r.roleName])]} value={roleId} onChange={setRoleId} />}
      <Chips options={STATUSES} value={isActive} onChange={setIsActive} />
      {!!list.error && <ErrorBox message={list.error} onRetry={list.reload} />}
      {list.loading && list.page === 0 && <Loading />}
      {list.page > 0 && (
        <Card title={plural(list.total, "user")}>
          {list.items.length === 0 && <Empty text={hasFilters ? "No users match these filters" : "No users found"} />}
          {list.items.map((raw, i) => {
            const u = normalizeUser(raw);
            const name = `${u.firstName} ${u.lastName}`.trim() || u.email;
            return (
              <Tap key={u.userId ?? i} onPress={() => router.push({ pathname: "/users/edit", params: { user: JSON.stringify(u) } })} accessibilityRole="button" accessibilityLabel={`Edit ${name}`}
                style={{ flexDirection: "row", alignItems: "center", paddingVertical: 11, borderTopWidth: i ? 1 : 0, borderTopColor: C.line }}>
                <View style={{ width: 42, height: 42, borderRadius: 21, backgroundColor: u.isActive ? C.accentSoft : C.graySoft, alignItems: "center", justifyContent: "center", marginRight: 12 }}>
                  <Text style={{ color: u.isActive ? C.accent : C.gray, fontWeight: "700" }}>{(name[0] || "?").toUpperCase()}</Text>
                </View>
                <View style={{ flex: 1, paddingRight: 8 }}>
                  <Text style={[s.body, { fontWeight: "700" }]} numberOfLines={1}>{name}</Text>
                  <Text style={s.muted} numberOfLines={1}>{u.email}</Text>
                  <Text style={[s.muted, { fontSize: 12.5 }]} numberOfLines={1}>{[u.roleName || (u.roleId ? `Role ${u.roleId}` : ""), u.designationName, u.phoneNumber].filter(Boolean).join(" · ")}</Text>
                </View>
                <View style={{ alignItems: "flex-end", gap: 6 }}>
                  <Badge label={u.isActive ? "Active" : "Inactive"} tone={u.isActive ? "green" : "red"} />
                  <Ionicons name="chevron-forward" size={16} color={C.ink2} />
                </View>
              </Tap>
            );
          })}
          {list.hasMore && <Button title="Show more" variant="ghost" onPress={list.more} loading={list.loading} style={{ marginTop: 10 }} />}
        </Card>
      )}
    </Screen>
  );
}
