import React, { useMemo, useState } from "react";
import { Text, TextInput, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useSession } from "../../src/lib/session";
import { menuIcon, nativeRoute, openPath } from "../../src/lib/menus";
import { C, Card, Empty, ErrorBox, Loading, Screen, s, Tap } from "../../src/components/ui";

function Entry({ m, sub }) {
  const own = !!nativeRoute(m.path);
  return (
    <Tap onPress={() => openPath(m.path, m.menuName)} accessibilityRole="button" accessibilityLabel={m.menuName}
      style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", paddingVertical: 11, paddingLeft: sub ? 8 : 0, opacity: pressed ? 0.6 : 1 })}>
      <View style={{ width: 36, height: 36, borderRadius: 10, backgroundColor: C.accentSoft, alignItems: "center", justifyContent: "center", marginRight: 12 }}>
        <Ionicons name={menuIcon(m)} size={19} color={C.accent} />
      </View>
      <Text style={[s.body, { flex: 1, fontWeight: "600" }]}>{m.menuName}</Text>
      {!own && <Ionicons name="globe-outline" size={15} color={C.ink2} style={{ marginRight: 6 }} accessibilityLabel="Opens the website page" />}
      <Ionicons name="chevron-forward" size={19} color={C.ink2} />
    </Tap>
  );
}

export default function Menu() {
  const { menus, loadMenus } = useSession();
  const [q, setQ] = useState("");

  const groups = useMemo(() => {
    const term = q.trim().toLowerCase();
    if (!term) return menus.groups;
    const hit = (m) => (m.menuName || "").toLowerCase().includes(term);
    return menus.groups
      .map((g) => ({ ...g, items: g.items.flatMap((m) => (m.children?.length ? (hit(m) ? [m] : (() => { const c = m.children.filter(hit); return c.length ? [{ ...m, children: c }] : []; })()) : hit(m) ? [m] : [])) }))
      .filter((g) => g.items.length);
  }, [menus.groups, q]);

  return (
    <Screen onRefresh={loadMenus} refreshing={menus.loading && menus.groups.length > 0}>
      <View style={{ flexDirection: "row", alignItems: "center", backgroundColor: C.card, borderRadius: 12, paddingHorizontal: 12, marginBottom: 14, borderWidth: 1, borderColor: C.line }}>
        <Ionicons name="search" size={18} color={C.ink2} />
        <TextInput value={q} onChangeText={setQ} placeholder="Search pages" placeholderTextColor={C.ink2} style={{ flex: 1, paddingVertical: 11, paddingHorizontal: 8, color: C.ink, fontSize: 15 }} accessibilityLabel="Search pages" />
      </View>
      {!!menus.error && <ErrorBox message={menus.error} onRetry={loadMenus} />}
      {menus.loading && !menus.groups.length && <Loading />}
      {!menus.loading && !menus.error && !groups.length && <Card><Empty text={q ? "No page matches your search." : "No pages are given to your role yet. Ask your admin to check Menu Permissions."} /></Card>}
      {groups.map((g) => (
        <View key={g.label}>
          <Text style={[s.muted, { fontWeight: "700", marginBottom: 6, marginLeft: 4 }]}>{g.label}</Text>
          <Card>
            {g.items.map((m) => m.children?.length ? (
              <View key={m.menuId} style={{ paddingTop: 6 }}>
                <View style={{ flexDirection: "row", alignItems: "center", marginBottom: 2 }}>
                  <Ionicons name={menuIcon(m)} size={16} color={C.ink2} />
                  <Text style={[s.muted, { fontWeight: "700", marginLeft: 6 }]}>{m.menuName}</Text>
                </View>
                {m.children.map((c) => <Entry key={c.menuId} m={c} sub />)}
              </View>
            ) : m.path ? <Entry key={m.menuId} m={m} /> : null)}
          </Card>
        </View>
      ))}
      <Text style={[s.muted, { textAlign: "center", marginTop: 4 }]}>Pages marked with a globe open the HRMS website inside the app.</Text>
    </Screen>
  );
}
