import React, { useMemo, useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { holidayApi } from "../../../lib/attendanceApi";
import { C, ErrorBox, GOLD, GRADIENT, Loading, Screen, Tap, useLoad } from "../../../components/ui";

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const TYPES = ["National", "Festival", "Optional"];
/** Type looks: text colour, soft background, icon. */
const TYPE_LOOK = {
  National: { fg: "#2c66a8", bg: "#e1ecf8", icon: "flag" },
  Festival: { fg: "#a2661a", bg: "#fbf0da", icon: "sparkles" },
  Optional: { fg: "#6b4aa6", bg: "#ece5f7", icon: "hand-left" },
};
const PLAIN = { fg: C.accent, bg: C.accentSoft, icon: "sunny" };

const known = (t) => TYPES.find((x) => x.toLowerCase() === String(t || "").trim().toLowerCase()) || null;
const typeOf = (h) => known(h.holidayType) || (h.isOptional ? "Optional" : null);
const lookOf = (h) => TYPE_LOOK[typeOf(h)] || PLAIN;
const parts = (v) => { const [y, m, d] = String(v || "").slice(0, 10).split("-").map(Number); return { y, m, d }; };
const awayText = (n) => (n === 0 ? "Today" : n === 1 ? "Tomorrow" : `In ${n} days`);
/** Friday or Monday off joins the weekend. */
const longWeekend = (h) => h.weekday === "Friday" || h.weekday === "Monday";

function TypeChip({ h }) {
  const t = typeOf(h);
  const look = lookOf(h);
  return (
    <View style={[st.typeChip, { backgroundColor: look.bg }]}>
      <Ionicons name={look.icon} size={11} color={look.fg} />
      <Text style={{ color: look.fg, fontSize: 11.5, fontWeight: "800", marginLeft: 4 }}>{t || String(h.holidayType || "").trim() || "Holiday"}</Text>
    </View>
  );
}

function HeroStat({ value, label }) {
  return (
    <View style={{ flex: 1, alignItems: "center" }}>
      <Text style={{ color: "#fff", fontSize: 24, fontWeight: "800" }}>{value}</Text>
      <Text style={{ color: "#cfe3da", fontSize: 12, fontWeight: "700" }}>{label}</Text>
    </View>
  );
}

/** The big gold card for the next holiday, with a countdown. */
function NextCard({ h, year }) {
  const { y, m, d } = parts(h.holidayDate);
  const away = Number(h.daysAway);
  return (
    <LinearGradient colors={[GOLD[0], GOLD[1]]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={st.next}>
      <View style={{ flexDirection: "row", alignItems: "center" }}>
        <View style={st.nextTile}>
          <Text style={{ fontSize: 11, fontWeight: "800", color: C.goldDeep, letterSpacing: 0.8 }}>{MONTHS[m - 1]?.slice(0, 3).toUpperCase()}</Text>
          <Text style={{ fontSize: 30, fontWeight: "800", color: C.brand, lineHeight: 34 }}>{d}</Text>
          <Text style={{ fontSize: 10.5, fontWeight: "700", color: C.ink2 }}>{h.weekday?.slice(0, 3)}</Text>
        </View>
        <View style={{ flex: 1, marginLeft: 14 }}>
          <View style={st.nextTag}>
            <Ionicons name="sparkles" size={11} color={C.brand} />
            <Text style={{ color: C.brand, fontSize: 11, fontWeight: "800", marginLeft: 4, letterSpacing: 0.6 }}>NEXT HOLIDAY</Text>
          </View>
          <Text style={{ fontSize: 20, fontWeight: "800", color: "#2b210b", marginTop: 6, letterSpacing: -0.3 }} numberOfLines={2}>{h.holidayName}</Text>
          <Text style={{ fontSize: 13, color: "#5c4515", fontWeight: "600", marginTop: 2 }}>
            {h.weekday}, {d} {MONTHS[m - 1]}{y !== year ? ` ${y}` : ""}
          </Text>
        </View>
      </View>
      <View style={st.nextFoot}>
        <View style={{ flexDirection: "row", alignItems: "center", flex: 1 }}>
          <Ionicons name={away === 0 ? "happy" : "time-outline"} size={17} color={C.brand} />
          <Text style={{ color: C.brand, fontWeight: "800", fontSize: 14.5, marginLeft: 6 }}>
            {away === 0 ? "It's today — enjoy!" : away === 1 ? "Tomorrow" : `${away} days to go`}
          </Text>
        </View>
        {longWeekend(h) && <View style={st.longPill}><Text style={{ color: "#fff", fontSize: 11, fontWeight: "800" }}>LONG WEEKEND</Text></View>}
      </View>
    </LinearGradient>
  );
}

function HolidayRow({ h }) {
  const { d } = parts(h.holidayDate);
  const look = lookOf(h);
  const away = Number(h.daysAway);
  const isToday = away === 0;
  const past = h.isPast && !isToday;
  return (
    <View style={[st.row, isToday && st.rowToday]}>
      <View style={[st.tile, { backgroundColor: past ? C.graySoft : look.bg }]}>
        <Text style={{ fontSize: 22, fontWeight: "800", color: past ? C.gray : look.fg, lineHeight: 25 }}>{d}</Text>
        <Text style={{ fontSize: 10.5, fontWeight: "800", color: past ? C.gray : look.fg, letterSpacing: 0.5 }}>{h.weekday?.slice(0, 3).toUpperCase()}</Text>
      </View>
      <View style={{ flex: 1, marginLeft: 12 }}>
        <Text style={{ fontWeight: "800", fontSize: 15.5, color: past ? C.ink2 : C.ink }} numberOfLines={2}>{h.holidayName}</Text>
        <View style={{ flexDirection: "row", alignItems: "center", flexWrap: "wrap", marginTop: 5, gap: 6 }}>
          <TypeChip h={h} />
          {past && (
            <View style={st.donePill}>
              <Ionicons name="checkmark" size={12} color={C.gray} />
              <Text style={{ color: C.gray, fontSize: 11.5, fontWeight: "700", marginLeft: 2 }}>Done</Text>
            </View>
          )}
          {!past && (
            <View style={[st.awayPill, isToday && { backgroundColor: C.gold }]}>
              <Text style={{ color: isToday ? C.brand : C.accent, fontSize: 11.5, fontWeight: "800" }}>{awayText(away)}</Text>
            </View>
          )}
          {!past && longWeekend(h) && (
            <View style={st.weekendPill}><Text style={{ color: C.goldDeep, fontSize: 11.5, fontWeight: "800" }}>Long weekend</Text></View>
          )}
        </View>
      </View>
    </View>
  );
}

/** The employee's holidays for a year (their branch), with the next one on top. */
export default function HolidaysScreen({ inTab = true }) {
  const insets = useSafeAreaInsets();
  const thisYear = new Date().getFullYear();
  const [year, setYear] = useState(thisYear);
  const [filter, setFilter] = useState("");
  const { data, error, loading, reload } = useLoad(() => holidayApi.my(year), [year]);
  const minYear = thisYear - 5;
  const maxYear = thisYear + 1;

  const all = data?.items || [];
  const counts = useMemo(() => {
    const c = { "": all.length };
    all.forEach((h) => { const t = typeOf(h); if (t) c[t] = (c[t] || 0) + 1; });
    return c;
  }, [all]);
  const upcoming = all.filter((h) => !h.isPast || Number(h.daysAway) === 0).length;

  const groups = useMemo(() => {
    const list = all.filter((h) => !filter || typeOf(h) === filter);
    const by = {};
    list.forEach((h) => { const { m } = parts(h.holidayDate); (by[m] = by[m] || []).push(h); });
    return Object.keys(by).map(Number).sort((a, b) => a - b).map((m) => [m, by[m]]);
  }, [all, filter]);

  const next = data?.next;

  return (
    <Screen onRefresh={reload} refreshing={loading && !!data}
      header={
        <View>
          <LinearGradient colors={GRADIENT} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}
            style={[st.hero, { paddingTop: (inTab ? insets.top : 0) + 16, paddingBottom: next ? 92 : 22 }]}>
            <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
              <View>
                <Text style={{ color: "#fff", fontSize: 27, fontWeight: "800", letterSpacing: -0.4 }}>Holidays</Text>
                <View style={{ width: 36, height: 3, borderRadius: 2, backgroundColor: C.gold, marginTop: 8 }} />
              </View>
              <View style={st.yearBox}>
                <Tap onPress={() => setYear(year - 1)} disabled={year <= minYear} accessibilityLabel="Previous year" style={[st.yearArrow, year <= minYear && { opacity: 0.3 }]}>
                  <Ionicons name="chevron-back" size={18} color="#fff" />
                </Tap>
                <Text style={{ color: "#fff", fontWeight: "800", fontSize: 16, marginHorizontal: 6 }}>{year}</Text>
                <Tap onPress={() => setYear(year + 1)} disabled={year >= maxYear} accessibilityLabel="Next year" style={[st.yearArrow, year >= maxYear && { opacity: 0.3 }]}>
                  <Ionicons name="chevron-forward" size={18} color="#fff" />
                </Tap>
              </View>
            </View>
            <View style={st.stats}>
              <HeroStat value={data ? all.length : "–"} label="Total" />
              <View style={st.divider} />
              <HeroStat value={data ? upcoming : "–"} label="Coming up" />
              <View style={st.divider} />
              <HeroStat value={data ? counts.Optional || 0 : "–"} label="Optional" />
            </View>
            {year !== thisYear && (
              <Tap onPress={() => setYear(thisYear)} style={st.backYear}>
                <Ionicons name="return-up-back" size={14} color={C.goldLight} />
                <Text style={{ color: C.goldLight, fontWeight: "700", fontSize: 13, marginLeft: 5 }}>Back to {thisYear}</Text>
              </Tap>
            )}
          </LinearGradient>
          {next && <NextCard h={next} year={year} />}
        </View>
      }>
      {data && all.length > 0 && (
        <View style={st.chips}>
          {["", ...TYPES].filter((t) => !t || counts[t]).map((t) => {
            const on = filter === t;
            const look = TYPE_LOOK[t];
            return (
              <Tap key={t || "all"} onPress={() => setFilter(t)} accessibilityRole="button" accessibilityState={{ selected: on }}
                style={[st.chip, on && st.chipOn]}>
                {!!look && <Ionicons name={look.icon} size={13} color={on ? C.gold : look.fg} style={{ marginRight: 5 }} />}
                <Text style={{ color: on ? "#fff" : C.ink, fontWeight: "700", fontSize: 13 }}>{t || "All"}</Text>
                <View style={[st.chipCount, on && { backgroundColor: "rgba(255,255,255,0.2)" }]}>
                  <Text style={{ color: on ? "#fff" : C.ink2, fontSize: 11.5, fontWeight: "800" }}>{counts[t] || 0}</Text>
                </View>
              </Tap>
            );
          })}
        </View>
      )}
      {!!error && <ErrorBox message={error} onRetry={reload} />}
      {loading && !data && <Loading />}
      {data && groups.length === 0 && (
        <View style={st.empty}>
          <View style={st.emptyIcon}><Ionicons name="sunny-outline" size={28} color={C.accent} /></View>
          <Text style={{ color: C.ink, fontWeight: "800", fontSize: 16, marginTop: 10 }}>No holidays</Text>
          <Text style={{ color: C.ink2, fontSize: 13.5, marginTop: 3, textAlign: "center" }}>
            {filter ? `No ${filter.toLowerCase()} holidays in ${year}.` : `HR hasn't added holidays for ${year} yet.`}
          </Text>
        </View>
      )}
      {groups.map(([m, items]) => (
        <View key={m} style={{ marginBottom: 6 }}>
          <View style={st.monthHead}>
            <Text style={st.monthText}>{MONTHS[m - 1]}</Text>
            <View style={st.monthLine} />
            <Text style={{ color: C.ink2, fontSize: 12.5, fontWeight: "700" }}>{items.length} {items.length === 1 ? "holiday" : "holidays"}</Text>
          </View>
          {items.map((h, i) => <HolidayRow key={h.holidayId || `${h.holidayDate}${i}`} h={h} />)}
        </View>
      ))}
      {data && all.length > 0 && (
        <View style={st.note}>
          <Ionicons name="information-circle" size={17} color={C.blue} />
          <Text style={{ flex: 1, marginLeft: 8, color: C.blue, fontSize: 12.5, lineHeight: 18, fontWeight: "600" }}>
            Optional holidays count only if you choose them. Holidays shown are for your branch.
          </Text>
        </View>
      )}
    </Screen>
  );
}

const shadow = { shadowColor: "#0b2e26", shadowOpacity: 0.07, shadowRadius: 10, shadowOffset: { width: 0, height: 3 }, elevation: 2 };

const st = StyleSheet.create({
  hero: { paddingHorizontal: 20, borderBottomLeftRadius: 28, borderBottomRightRadius: 28 },
  yearBox: { flexDirection: "row", alignItems: "center", borderRadius: 18, backgroundColor: "rgba(255,255,255,0.14)", borderWidth: 1, borderColor: "rgba(255,255,255,0.22)", padding: 3 },
  yearArrow: { width: 32, height: 32, borderRadius: 16, alignItems: "center", justifyContent: "center" },
  stats: { flexDirection: "row", alignItems: "center", marginTop: 18, paddingVertical: 12, borderRadius: 18, backgroundColor: "rgba(255,255,255,0.1)", borderWidth: 1, borderColor: "rgba(255,255,255,0.16)" },
  divider: { width: 1, height: 30, backgroundColor: "rgba(255,255,255,0.2)" },
  backYear: { flexDirection: "row", alignItems: "center", alignSelf: "center", marginTop: 12 },
  next: { marginTop: -74, marginHorizontal: 16, borderRadius: 22, padding: 16, elevation: 6, shadowColor: "#5c4515", shadowOpacity: 0.25, shadowRadius: 12, shadowOffset: { width: 0, height: 5 } },
  nextTile: { width: 72, paddingVertical: 8, borderRadius: 16, backgroundColor: C.card, alignItems: "center" },
  nextTag: { flexDirection: "row", alignItems: "center", alignSelf: "flex-start", paddingHorizontal: 8, paddingVertical: 3, borderRadius: 8, backgroundColor: "rgba(255,255,255,0.55)" },
  nextFoot: { flexDirection: "row", alignItems: "center", marginTop: 14, paddingTop: 12, borderTopWidth: 1, borderTopColor: "rgba(92,69,21,0.18)" },
  longPill: { paddingHorizontal: 9, paddingVertical: 4, borderRadius: 9, backgroundColor: C.brand },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: 8, marginBottom: 14 },
  chip: { flexDirection: "row", alignItems: "center", paddingLeft: 12, paddingRight: 6, paddingVertical: 6, borderRadius: 18, backgroundColor: C.card, borderWidth: 1, borderColor: C.line },
  chipOn: { backgroundColor: C.brand, borderColor: C.brand },
  chipCount: { marginLeft: 6, minWidth: 22, height: 20, paddingHorizontal: 5, borderRadius: 10, backgroundColor: C.graySoft, alignItems: "center", justifyContent: "center" },
  monthHead: { flexDirection: "row", alignItems: "center", marginTop: 6, marginBottom: 10 },
  monthText: { color: C.ink, fontSize: 16.5, fontWeight: "800", letterSpacing: -0.2 },
  monthLine: { flex: 1, height: 1, backgroundColor: C.line, marginHorizontal: 10 },
  row: { flexDirection: "row", alignItems: "center", backgroundColor: C.card, borderRadius: 16, padding: 12, marginBottom: 10, borderWidth: 1.5, borderColor: "transparent", ...shadow },
  rowToday: { borderColor: C.gold, backgroundColor: "#fffbf1" },
  tile: { width: 54, height: 58, borderRadius: 14, alignItems: "center", justifyContent: "center" },
  typeChip: { flexDirection: "row", alignItems: "center", borderRadius: 9, paddingHorizontal: 8, paddingVertical: 3 },
  awayPill: { borderRadius: 9, paddingHorizontal: 8, paddingVertical: 3, backgroundColor: C.accentSoft },
  donePill: { flexDirection: "row", alignItems: "center", borderRadius: 9, paddingHorizontal: 7, paddingVertical: 3, backgroundColor: C.graySoft },
  weekendPill: { borderRadius: 9, paddingHorizontal: 8, paddingVertical: 3, backgroundColor: C.goldSoft },
  empty: { alignItems: "center", backgroundColor: C.card, borderRadius: 16, paddingVertical: 26, paddingHorizontal: 20, marginBottom: 14, ...shadow },
  emptyIcon: { width: 56, height: 56, borderRadius: 28, backgroundColor: C.accentSoft, alignItems: "center", justifyContent: "center" },
  note: { flexDirection: "row", alignItems: "flex-start", padding: 12, borderRadius: 14, backgroundColor: C.blueSoft, marginTop: 4 },
});
