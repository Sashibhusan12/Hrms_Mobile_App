import React, { useMemo, useState } from "react";
import { Text, View } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { holidayApi } from "../../../lib/attendanceApi";
import { C, Card, Empty, ErrorBox, GOLD, GRADIENT, Loading, Screen, s, Tap, useLoad } from "../../../components/ui";
import { Chips } from "../../../components/kit";

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const TYPES = ["National", "Festival", "Optional"];
/** Type colours: [text, background]. */
const TYPE_LOOK = { National: ["#2c66a8", "#e1ecf8"], Festival: ["#8a5a0c", "#fbf0da"], Optional: ["#6b4aa6", "#ece5f7"] };

const known = (t) => TYPES.find((x) => x.toLowerCase() === String(t || "").trim().toLowerCase()) || null;
const typeOf = (h) => known(h.holidayType) || (h.isOptional ? "Optional" : null);
const parts = (v) => { const [y, m, d] = String(v || "").slice(0, 10).split("-").map(Number); return { y, m, d }; };
const awayText = (n) => (n === 0 ? "Today" : n === 1 ? "Tomorrow" : `In ${n} days`);

const TypeChip = ({ h }) => {
  const t = typeOf(h);
  const [fg, bg] = TYPE_LOOK[t] || [C.gray, C.graySoft];
  return (
    <View style={{ backgroundColor: bg, borderRadius: 9, paddingHorizontal: 8, paddingVertical: 4 }}>
      <Text style={{ color: fg, fontSize: 11.5, fontWeight: "700" }}>{t || String(h.holidayType || "").trim() || "Holiday"}</Text>
    </View>
  );
};

const DateTile = ({ date, size = 44, bg = "transparent" }) => {
  const { m, d } = parts(date);
  return (
    <View style={{ width: size, minHeight: size, borderRadius: 14, backgroundColor: bg, alignItems: "center", justifyContent: "center" }}>
      <Text style={{ fontSize: 11, fontWeight: "800", color: C.goldDeep }}>{m ? MONTHS[m - 1].slice(0, 3).toUpperCase() : ""}</Text>
      <Text style={{ fontSize: size > 50 ? 28 : 19, fontWeight: "800", color: C.ink, lineHeight: size > 50 ? 32 : 23 }}>{d || "—"}</Text>
    </View>
  );
};

/** The employee's holidays for a year (their branch), with the next one on top. */
export default function HolidaysScreen({ inTab = true }) {
  const insets = useSafeAreaInsets();
  const thisYear = new Date().getFullYear();
  const [year, setYear] = useState(thisYear);
  const [filter, setFilter] = useState("");
  const { data, error, loading, reload } = useLoad(() => holidayApi.my(year), [year]);

  const groups = useMemo(() => {
    const list = (data?.items || []).filter((h) => !filter || typeOf(h) === filter);
    const by = {};
    list.forEach((h) => { const { m } = parts(h.holidayDate); (by[m] = by[m] || []).push(h); });
    return Object.keys(by).map(Number).sort((a, b) => a - b).map((m) => [m, by[m]]);
  }, [data, filter]);

  const next = data?.next;

  return (
    <Screen onRefresh={reload} refreshing={loading && !!data}
      header={
        <View>
          <LinearGradient colors={GRADIENT} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}
            style={{ paddingTop: (inTab ? insets.top : 0) + 14, paddingHorizontal: 20, paddingBottom: next ? 80 : 24, borderBottomLeftRadius: 28, borderBottomRightRadius: 28 }}>
            <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
              <Text style={{ color: "#fff", fontSize: 22, fontWeight: "800" }}>{inTab ? "Holidays" : ""}</Text>
              <View style={{ flexDirection: "row", gap: 6 }}>
                {[thisYear - 1, thisYear, thisYear + 1].map((y) => {
                  const on = y === year;
                  return (
                    <Tap key={y} onPress={() => setYear(y)} accessibilityRole="button" accessibilityState={{ selected: on }} accessibilityLabel={`Year ${y}`}
                      style={{ backgroundColor: on ? "#fff" : "rgba(255,255,255,0.12)", borderRadius: 10, paddingHorizontal: 11, paddingVertical: 7 }}>
                      <Text style={{ color: on ? C.brand : "#fff", fontWeight: "700", fontSize: 13.5 }}>{y}</Text>
                    </Tap>
                  );
                })}
              </View>
            </View>
          </LinearGradient>
          {next && (
            <LinearGradient colors={[GOLD[0], GOLD[1]]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}
              style={{ marginTop: -64, marginHorizontal: 16, borderRadius: 22, padding: 18, flexDirection: "row", alignItems: "center", gap: 14, elevation: 4 }}>
              <DateTile date={next.holidayDate} size={64} bg={C.card} />
              <View style={{ flex: 1 }}>
                <Text style={{ fontSize: 12.5, fontWeight: "700", color: "#5c4515" }}>Next holiday · {awayText(Number(next.daysAway))}</Text>
                <Text style={{ fontSize: 20, fontWeight: "800", color: "#2b210b" }} numberOfLines={2}>{next.holidayName}</Text>
                <Text style={{ fontSize: 13, color: "#5c4515" }}>{next.weekday}{typeOf(next) ? ` · ${typeOf(next)}` : ""}{parts(next.holidayDate).y !== year ? ` · ${parts(next.holidayDate).y}` : ""}</Text>
              </View>
            </LinearGradient>
          )}
        </View>
      }>
      <Chips options={[["", "All"], ...TYPES.map((t) => [t, t])]} value={filter} onChange={setFilter} />
      {!!error && <ErrorBox message={error} onRetry={reload} />}
      {loading && !data && <Loading />}
      {data && groups.length === 0 && <Empty text={filter ? `No ${filter.toLowerCase()} holidays in ${year}.` : `No holidays in ${year} yet.`} />}
      {groups.map(([m, items]) => (
        <Card key={m} title={MONTHS[m - 1]} style={{ paddingVertical: 12 }}>
          {items.map((h, i) => {
            const isToday = Number(h.daysAway) === 0;
            return (
              <View key={h.holidayId || `${h.holidayDate}${i}`} style={{ flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 10, borderTopWidth: i ? 1 : 0, borderTopColor: C.graySoft, opacity: h.isPast && !isToday ? 0.55 : 1 }}>
                <DateTile date={h.holidayDate} bg={isToday ? C.goldSoft : "transparent"} />
                <View style={{ flex: 1 }}>
                  <Text style={{ fontWeight: "700", fontSize: 15, color: C.ink }}>{h.holidayName}</Text>
                  <Text style={{ fontSize: 12.5, color: C.ink2 }}>
                    {h.weekday}{isToday ? " · Today" : !h.isPast && Number(h.daysAway) > 0 ? ` · ${awayText(Number(h.daysAway)).toLowerCase()}` : ""}
                  </Text>
                </View>
                <TypeChip h={h} />
              </View>
            );
          })}
        </Card>
      ))}
      {data && <Text style={[s.muted, { fontSize: 12.5, marginHorizontal: 2 }]}>Past holidays are faded. Optional holidays count only if you choose them.</Text>}
    </Screen>
  );
}
