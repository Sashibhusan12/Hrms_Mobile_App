import React, { useMemo } from "react";
import { Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { C, s, Tap } from "../../../components/ui";
import { CODES, hoursText, isoDay, wallDate } from "./util";

const HEAD = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

/** Month numbers in small tiles: Present, Absent, Late, Half day, Leave, Hours worked. */
export function MonthChips({ month }) {
  const sum = month?.summary || {};
  const total = month?.totalWorkedMinutes ?? (month?.cells || []).reduce((a, c) => a + (Number(c.workMinutes) || 0), 0);
  const tiles = [
    [sum.present, "Present", CODES.P[2]], [sum.absent, "Absent", CODES.A[2]], [sum.late, "Late", CODES.L[2]],
    [sum.halfDay, "Half day", CODES.HD[2]], [sum.leave, "Leave", CODES.LV[2]], [null, "Hours worked", C.ink],
  ];
  return (
    <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8, marginBottom: 12 }}>
      {tiles.map(([v, label, color]) => (
        <View key={label} style={{ width: "31.5%", backgroundColor: C.card, borderWidth: 1, borderColor: C.line, borderRadius: 14, paddingVertical: 9, paddingHorizontal: 10 }}>
          <Text style={{ fontSize: 18, fontWeight: "800", color }}>{label === "Hours worked" ? hoursText(total) : Number(v || 0)}</Text>
          <Text style={{ fontSize: 12, color: C.ink2 }}>{label}</Text>
        </View>
      ))}
    </View>
  );
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const WEEK = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

/**
 * Month grid, Monday first, coloured by day code. Past days and today open the day; a holiday
 * (past or future) opens onHoliday({ iso, name, date }) so the person sees which holiday it is.
 */
export function MonthCalendar({ month, todayIso, onPick, onHoliday }) {
  const cells = useMemo(() => {
    const days = month?.days || [];
    if (!days.length) return [];
    const byDay = Object.fromEntries((month.cells || []).map((c) => [c.day, c]));
    const first = wallDate(days[0].date);
    const lead = first ? (first.getDay() + 6) % 7 : 0;
    const list = [...Array.from({ length: lead }, (_, i) => ({ key: `b${i}` })),
      ...days.map((d) => ({ ...d, key: String(d.day), iso: isoDay(d.date), cell: byDay[d.day] || {} }))];
    while (list.length % 7) list.push({ key: `e${list.length}` });
    return list;
  }, [month]);

  const holidays = cells.filter((c) => c.iso && (c.isHoliday || c.holidayName))
    .map((c) => ({ iso: c.iso, name: c.holidayName || "Holiday", date: wallDate(c.date), past: !(todayIso && c.iso > todayIso) }));

  if (!cells.length) return <Text style={[s.muted, { textAlign: "center", paddingVertical: 16 }]}>No attendance data for this month.</Text>;

  const rows = [];
  for (let i = 0; i < cells.length; i += 7) rows.push(cells.slice(i, i + 7));

  return (
    <View>
      <View style={{ flexDirection: "row", marginBottom: 6 }}>
        {HEAD.map((h) => <Text key={h} style={{ flex: 1, textAlign: "center", fontSize: 11.5, fontWeight: "700", color: C.ink2 }}>{h}</Text>)}
      </View>
      {rows.map((row, r) => (
        <View key={r} style={{ flexDirection: "row", gap: 4, marginBottom: 4 }}>
          {row.map((c) => {
            if (!c.iso) return <View key={c.key} style={{ flex: 1, height: 44 }} />;
            const code = c.cell.code || (c.isHoliday ? "H" : "");
            const look = CODES[code];
            const future = todayIso && c.iso > todayIso;
            const isToday = c.iso === todayIso;
            const holiday = c.isHoliday || !!c.holidayName;
            const label = `${c.day}${look ? `, ${look[0]}` : ""}${c.holidayName ? `, ${c.holidayName}` : ""}`;
            const press = holiday && onHoliday ? () => onHoliday({ iso: c.iso, name: c.holidayName || "Holiday", date: wallDate(c.date), past: !future })
              : future ? undefined : () => onPick(c.iso);
            return (
              <Tap key={c.key} onPress={press} disabled={!press} accessibilityRole="button" accessibilityLabel={label} scale={0.92} hitSlop={0}
                style={{ flex: 1, height: 44, borderRadius: 10, alignItems: "center", justifyContent: "center", backgroundColor: look ? look[1] : "transparent",
                  borderWidth: isToday ? 2 : holiday ? 1 : 0, borderColor: isToday ? C.brand : "rgba(212,176,106,0.6)", opacity: future && !holiday ? 0.45 : 1 }}>
                <Text style={{ fontSize: 13.5, fontWeight: "700", color: look ? look[2] : C.ink2 }}>{c.day}</Text>
                {!!code && <Text style={{ fontSize: 9.5, fontWeight: "800", color: look ? look[2] : C.ink2, letterSpacing: 0.3 }}>{code}</Text>}
                {holiday && <View style={{ position: "absolute", top: 4, right: 5, width: 6, height: 6, borderRadius: 3, backgroundColor: C.gold }} />}
              </Tap>
            );
          })}
        </View>
      ))}
      <View style={{ flexDirection: "row", flexWrap: "wrap", columnGap: 12, rowGap: 6, marginTop: 8 }}>
        {Object.entries(CODES).map(([k, [label, , fg]]) => (
          <View key={k} style={{ flexDirection: "row", alignItems: "center", gap: 5 }}>
            <View style={{ width: 9, height: 9, borderRadius: 3, backgroundColor: fg }} />
            <Text style={{ fontSize: 11.5, color: C.ink2 }}>{label}</Text>
          </View>
        ))}
      </View>

      {/* This month's holidays, by name; each opens like the day in the grid. */}
      {holidays.length > 0 && (
        <View style={{ marginTop: 14, borderTopWidth: 1, borderTopColor: C.line, paddingTop: 12 }}>
          <Text style={{ fontSize: 12, fontWeight: "800", color: C.ink2, letterSpacing: 1, marginBottom: 8 }}>HOLIDAYS THIS MONTH</Text>
          {holidays.map((h) => (
            <Tap key={h.iso} onPress={onHoliday ? () => onHoliday(h) : undefined} scale={0.98} accessibilityRole="button" accessibilityLabel={`${h.name}, ${h.date ? h.date.getDate() : ""} ${h.date ? MONTHS[h.date.getMonth()] : ""}`}
              style={{ flexDirection: "row", alignItems: "center", paddingVertical: 8 }}>
              <View style={{ width: 44, height: 44, borderRadius: 14, backgroundColor: C.goldSoft, alignItems: "center", justifyContent: "center", borderWidth: 1, borderColor: "rgba(212,176,106,0.5)" }}>
                <Text style={{ fontSize: 16, fontWeight: "800", color: C.goldDeep, lineHeight: 18 }}>{h.date?.getDate()}</Text>
                <Text style={{ fontSize: 10, fontWeight: "800", color: C.goldDeep }}>{h.date ? MONTHS[h.date.getMonth()].toUpperCase() : ""}</Text>
              </View>
              <View style={{ flex: 1, marginLeft: 12 }}>
                <Text style={{ fontSize: 15, fontWeight: "700", color: C.ink }} numberOfLines={1}>{h.name}</Text>
                <Text style={{ fontSize: 12.5, color: C.ink2 }}>{h.date ? WEEK[h.date.getDay()] : ""}{todayIso && h.iso > todayIso ? " · Upcoming" : ""}</Text>
              </View>
              <Ionicons name="sunny" size={18} color={C.gold} />
            </Tap>
          ))}
        </View>
      )}
    </View>
  );
}
