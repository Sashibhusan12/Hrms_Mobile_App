import React, { useMemo, useState } from "react";
import { StyleSheet, Text, TextInput, View } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { useSession } from "../../src/lib/session";
import { menuIcon, nativeRoute, openPath } from "../../src/lib/menus";
import { C, ErrorBox, GRADIENT, Loading, Screen, Tap } from "../../src/components/ui";

/** One colour per section, in turn. */
const TONES = [
  { fg: "#1e7b4c", bg: "#dff2e6" }, { fg: "#2c66a8", bg: "#e1ecf8" }, { fg: "#6b4aa6", bg: "#ece5f7" },
  { fg: "#a2661a", bg: "#fbf0da" }, { fg: "#0e7490", bg: "#e0f4f8" }, { fg: "#b04a3c", bg: "#f9ece8" },
];

/** Every page that can be opened in a group (children of a folder count, the folder itself does not). */
const pagesOf = (items) => items.flatMap((m) => (m.children?.length ? m.children : m.path ? [m] : []));

/** A square tile: coloured icon and the page name. A globe marks pages that open the website. */
function Tile({ m, tone }) {
  const web = !nativeRoute(m.path);
  return (
    <Tap onPress={() => openPath(m.path, m.menuName)} accessibilityRole="button"
      accessibilityLabel={web ? `${m.menuName}, opens the website page` : m.menuName} style={st.tile}>
      <View style={[st.tileIcon, { backgroundColor: tone.bg }]}>
        <Ionicons name={menuIcon(m)} size={22} color={tone.fg} />
      </View>
      <Text style={st.tileText} numberOfLines={2}>{m.menuName}</Text>
      {web && <View style={st.web}><Ionicons name="globe-outline" size={11} color={C.ink2} /></View>}
    </Tap>
  );
}

/** A full-width row, used for search results. */
function ResultRow({ m, tone, group, first }) {
  const web = !nativeRoute(m.path);
  return (
    <Tap onPress={() => openPath(m.path, m.menuName)} accessibilityRole="button" scale={0.98} style={[st.row, !first && st.rowLine]}>
      <View style={[st.rowIcon, { backgroundColor: tone.bg }]}><Ionicons name={menuIcon(m)} size={19} color={tone.fg} /></View>
      <View style={{ flex: 1, marginLeft: 12 }}>
        <Text style={{ color: C.ink, fontWeight: "700", fontSize: 15 }}>{m.menuName}</Text>
        <Text style={{ color: C.ink2, fontSize: 12.5 }}>{group}{web ? " · website page" : ""}</Text>
      </View>
      <Ionicons name="chevron-forward" size={18} color={C.ink2} />
    </Tap>
  );
}

function Grid({ items, tone }) {
  return <View style={st.grid}>{items.map((m) => <Tile key={m.menuId} m={m} tone={tone} />)}</View>;
}

function Group({ g, tone }) {
  const flat = g.items.filter((m) => !m.children?.length && m.path);
  const folders = g.items.filter((m) => m.children?.length);
  const count = pagesOf(g.items).length;
  return (
    <View style={st.group}>
      <View style={st.groupHead}>
        <View style={[st.groupBar, { backgroundColor: tone.fg }]} />
        <Text style={st.groupTitle}>{g.label}</Text>
        <View style={[st.count, { backgroundColor: tone.bg }]}><Text style={{ color: tone.fg, fontSize: 12, fontWeight: "800" }}>{count}</Text></View>
      </View>
      {flat.length > 0 && <Grid items={flat} tone={tone} />}
      {folders.map((f) => (
        <View key={f.menuId} style={{ marginTop: flat.length ? 4 : 0 }}>
          <View style={st.folder}>
            <Ionicons name={menuIcon(f)} size={14} color={tone.fg} />
            <Text style={[st.folderText, { color: tone.fg }]}>{f.menuName}</Text>
          </View>
          <Grid items={f.children} tone={tone} />
        </View>
      ))}
    </View>
  );
}

export default function Menu() {
  const insets = useSafeAreaInsets();
  const { menus, loadMenus, user } = useSession();
  const [q, setQ] = useState("");
  const [focus, setFocus] = useState(false);
  const term = q.trim().toLowerCase();

  const total = useMemo(() => menus.groups.reduce((n, g) => n + pagesOf(g.items).length, 0), [menus.groups]);

  // While searching: one flat list of matching pages, each with its section.
  const results = useMemo(() => {
    if (!term) return [];
    const hit = (m) => (m.menuName || "").toLowerCase().includes(term);
    return menus.groups.flatMap((g, gi) => g.items.flatMap((m) => (m.children?.length
      ? (hit(m) ? m.children : m.children.filter(hit)).map((c) => ({ m: c, group: `${g.label} · ${m.menuName}`, gi }))
      : m.path && hit(m) ? [{ m, group: g.label, gi }] : [])));
  }, [menus.groups, term]);

  return (
    <Screen onRefresh={loadMenus} refreshing={menus.loading && menus.groups.length > 0}
      header={
        <LinearGradient colors={GRADIENT} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={[st.hero, { paddingTop: insets.top + 16 }]}>
          <View style={{ flexDirection: "row", alignItems: "flex-end", justifyContent: "space-between" }}>
            <View>
              <Text style={st.title}>All pages</Text>
              <View style={{ width: 36, height: 3, borderRadius: 2, backgroundColor: C.gold, marginTop: 8 }} />
            </View>
            {total > 0 && (
              <View style={st.totalPill}>
                <Ionicons name="grid" size={13} color={C.gold} />
                <Text style={{ color: "#fff", fontWeight: "800", fontSize: 13, marginLeft: 6 }}>{total} pages</Text>
              </View>
            )}
          </View>
          {!!user?.name && <Text style={st.sub}>Everything {user.name.split(" ")[0]} can open</Text>}
          <View style={[st.search, focus && { backgroundColor: "#fff" }]}>
            <Ionicons name="search" size={19} color={focus ? C.accent : C.ink2} />
            <TextInput value={q} onChangeText={setQ} placeholder="Search pages" placeholderTextColor="#7f8d88"
              onFocus={() => setFocus(true)} onBlur={() => setFocus(false)} returnKeyType="search"
              style={st.searchInput} accessibilityLabel="Search pages" />
            {!!q && <Tap onPress={() => setQ("")} accessibilityLabel="Clear search" hitSlop={10}><Ionicons name="close-circle" size={19} color={C.ink2} /></Tap>}
          </View>
        </LinearGradient>
      }>
      {!!menus.error && <ErrorBox message={menus.error} onRetry={loadMenus} />}
      {menus.loading && !menus.groups.length && <Loading />}

      {!!term && (
        results.length ? (
          <View style={st.card}>
            <Text style={st.resultsHead}>{results.length} {results.length === 1 ? "page" : "pages"} found</Text>
            {results.map(({ m, group, gi }, i) => <ResultRow key={`${m.menuId}-${i}`} m={m} group={group} tone={TONES[gi % TONES.length]} first={!i} />)}
          </View>
        ) : (
          <Empty icon="search" title="No page found" text={`Nothing matches "${q.trim()}".`} />
        )
      )}

      {!term && !menus.loading && !menus.error && !menus.groups.length && (
        <Empty icon="lock-closed-outline" title="No pages yet" text="No pages are given to your role yet. Ask your admin to check Menu Permissions." />
      )}

      {!term && menus.groups.map((g, i) => <Group key={g.label} g={g} tone={TONES[i % TONES.length]} />)}

      {menus.groups.length > 0 && (
        <View style={st.note}>
          <Ionicons name="globe-outline" size={16} color={C.blue} />
          <Text style={{ flex: 1, marginLeft: 8, color: C.blue, fontSize: 12.5, lineHeight: 18, fontWeight: "600" }}>
            Pages with a small globe open the HRMS website inside the app.
          </Text>
        </View>
      )}
    </Screen>
  );
}

function Empty({ icon, title, text }) {
  return (
    <View style={[st.card, { alignItems: "center", paddingVertical: 26 }]}>
      <View style={st.emptyIcon}><Ionicons name={icon} size={26} color={C.accent} /></View>
      <Text style={{ color: C.ink, fontWeight: "800", fontSize: 16, marginTop: 10 }}>{title}</Text>
      <Text style={{ color: C.ink2, fontSize: 13.5, marginTop: 3, textAlign: "center" }}>{text}</Text>
    </View>
  );
}

const shadow = { shadowColor: "#0b2e26", shadowOpacity: 0.07, shadowRadius: 10, shadowOffset: { width: 0, height: 3 }, elevation: 2 };

const st = StyleSheet.create({
  hero: { paddingHorizontal: 20, paddingBottom: 20, borderBottomLeftRadius: 28, borderBottomRightRadius: 28 },
  title: { color: "#fff", fontSize: 27, fontWeight: "800", letterSpacing: -0.4 },
  sub: { color: "#cfe3da", fontSize: 13.5, marginTop: 10 },
  totalPill: { flexDirection: "row", alignItems: "center", paddingHorizontal: 11, paddingVertical: 6, borderRadius: 14, backgroundColor: "rgba(255,255,255,0.14)", borderWidth: 1, borderColor: "rgba(255,255,255,0.22)" },
  search: { flexDirection: "row", alignItems: "center", height: 50, marginTop: 16, borderRadius: 16, paddingHorizontal: 14, backgroundColor: "#f1f5f2" },
  searchInput: { flex: 1, marginLeft: 10, fontSize: 15.5, color: C.ink },
  group: { marginBottom: 16 },
  groupHead: { flexDirection: "row", alignItems: "center", marginBottom: 10 },
  groupBar: { width: 4, height: 18, borderRadius: 2 },
  groupTitle: { flex: 1, color: C.ink, fontSize: 16.5, fontWeight: "800", marginLeft: 8, letterSpacing: -0.2 },
  count: { minWidth: 26, height: 22, paddingHorizontal: 7, borderRadius: 11, alignItems: "center", justifyContent: "center" },
  folder: { flexDirection: "row", alignItems: "center", marginBottom: 8, marginTop: 2, marginLeft: 2 },
  folderText: { fontSize: 13, fontWeight: "800", marginLeft: 6, letterSpacing: 0.2 },
  grid: { flexDirection: "row", flexWrap: "wrap", gap: 10, marginBottom: 6 },
  tile: { width: "31%", flexGrow: 0, minHeight: 104, backgroundColor: C.card, borderRadius: 18, paddingVertical: 14, paddingHorizontal: 8, alignItems: "center", ...shadow },
  tileIcon: { width: 46, height: 46, borderRadius: 14, alignItems: "center", justifyContent: "center" },
  tileText: { color: C.ink, fontSize: 12.5, fontWeight: "700", textAlign: "center", marginTop: 8, lineHeight: 16 },
  web: { position: "absolute", top: 7, right: 7, width: 20, height: 20, borderRadius: 10, backgroundColor: C.graySoft, alignItems: "center", justifyContent: "center" },
  card: { backgroundColor: C.card, borderRadius: 18, padding: 14, marginBottom: 14, ...shadow },
  resultsHead: { color: C.ink2, fontSize: 12.5, fontWeight: "800", letterSpacing: 0.4, marginBottom: 4, textTransform: "uppercase" },
  row: { flexDirection: "row", alignItems: "center", paddingVertical: 11 },
  rowLine: { borderTopWidth: 1, borderTopColor: C.line },
  rowIcon: { width: 40, height: 40, borderRadius: 12, alignItems: "center", justifyContent: "center" },
  emptyIcon: { width: 56, height: 56, borderRadius: 28, backgroundColor: C.accentSoft, alignItems: "center", justifyContent: "center" },
  note: { flexDirection: "row", alignItems: "center", padding: 12, borderRadius: 14, backgroundColor: C.blueSoft },
});
