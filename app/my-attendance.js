import React, { useState } from "react";
import { Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { api } from "../src/lib/api";
import { formatTime, monthName } from "../src/lib/format";
import TodayCard from "../src/components/TodayCard";
import { C, Card, ErrorBox, Loading, Screen, s, useLoad, Tap } from "../src/components/ui";

const CODES = {
  P: ["Present", C.greenSoft, C.accent], L: ["Late", C.amberSoft, C.amber], HD: ["Half day", C.amberSoft, C.amber], A: ["Absent", C.redSoft, C.red],
  LV: ["Leave", C.blueSoft, C.blue], H: ["Holiday", C.blueSoft, C.blue], WO: ["Weekly off", C.graySoft, C.gray],
};

export default function Attendance() {
  const now = new Date();
  const [ym, setYm] = useState({ y: now.getFullYear(), m: now.getMonth() + 1 });
  const { data, error, loading, reload } = useLoad(() => Promise.all([api.today(), api.month(ym.y, ym.m)]).then(([today, month]) => ({ today, month })), [ym.y, ym.m]);
  const thisMonth = ym.y === now.getFullYear() && ym.m === now.getMonth() + 1;
  const move = (d) => setYm(({ y, m }) => { const t = new Date(y, m - 1 + d, 1); return { y: t.getFullYear(), m: t.getMonth() + 1 }; });

  const sum = data?.month?.summary;
  const cells = data?.month?.cells || [];
  const days = data?.month?.days || [];

  return (
    <Screen onRefresh={reload} refreshing={loading && !!data}>
      {!!error && <ErrorBox message={error} onRetry={reload} />}
      {loading && !data && <Loading />}
      {data && thisMonth && <TodayCard today={data.today} />}
      {data && (
        <Card>
          <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 12 }}>
            <Tap onPress={() => move(-1)} hitSlop={12} accessibilityLabel="Previous month"><Ionicons name="chevron-back" size={24} color={C.accent} /></Tap>
            <Text style={{ fontSize: 17, fontWeight: "700", color: C.ink }}>{monthName(ym.y, ym.m)}</Text>
            <Tap onPress={() => move(1)} disabled={thisMonth} hitSlop={12} accessibilityLabel="Next month"><Ionicons name="chevron-forward" size={24} color={thisMonth ? C.line : C.accent} /></Tap>
          </View>
          {sum && (
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8, marginBottom: 12 }}>
              {[["Present", sum.present], ["Late", sum.late], ["Half day", sum.halfDay], ["Absent", sum.absent], ["Leave", sum.leave], ["Unpaid days", sum.lopDays]].map(([k, v]) => (
                <View key={k} style={{ width: "31%", backgroundColor: C.bg, borderRadius: 10, padding: 8 }}>
                  <Text style={{ fontSize: 18, fontWeight: "700", color: C.ink }}>{Number(v || 0)}</Text>
                  <Text style={{ fontSize: 12.5, color: C.ink2 }}>{k}</Text>
                </View>
              ))}
            </View>
          )}
          {cells.filter((c) => c.code).length === 0 && <Text style={s.muted}>Nothing recorded this month yet.</Text>}
          {cells.map((c, i) => {
            const day = days[i] || {};
            if (!c.code && !day.isHoliday) return null;
            const [name, bg, fg] = CODES[c.code] || [day.holidayName || c.code || "", C.graySoft, C.gray];
            return (
              <View key={c.day} style={{ flexDirection: "row", alignItems: "center", paddingVertical: 8, borderTopWidth: 1, borderTopColor: C.line }}>
                <View style={{ width: 52 }}>
                  <Text style={{ fontSize: 17, fontWeight: "700", color: C.ink }}>{c.day}</Text>
                  <Text style={{ fontSize: 12, color: C.ink2 }}>{(day.weekday || "").slice(0, 3)}</Text>
                </View>
                <View style={{ flex: 1 }}>
                  <View style={{ alignSelf: "flex-start", backgroundColor: bg, borderRadius: 12, paddingHorizontal: 9, paddingVertical: 2 }}><Text style={{ color: fg, fontWeight: "700", fontSize: 12.5 }}>{c.code === "H" && day.holidayName ? day.holidayName : name}</Text></View>
                </View>
                {(c.checkIn || c.checkOut) && <Text style={s.muted}>{formatTime(c.checkIn)} to {formatTime(c.checkOut)}</Text>}
              </View>
            );
          })}
        </Card>
      )}
    </Screen>
  );
}
