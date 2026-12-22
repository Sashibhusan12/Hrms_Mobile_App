import React, { useMemo } from "react";
import { Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { C, GOLD, s, Tap } from "../../../components/ui";
import ProgressRing from "../../../components/ProgressRing";
import { CODES, hoursText, isoDay, wallDate } from "./util";

const HEAD = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

export const cardShadow = { shadowColor: "#0b2e26", shadowOpacity: 0.07, shadowRadius: 10, shadowOffset: { width: 0, height: 3 }, elevation: 2 };

/**
 * Month summary: an attendance ring (days attended out of working days so far), hours worked,
 * and coloured tiles for Present, Late, Half day, Absent and Leave.
 */
export function MonthChips({ month }) {
  const sum = month?.summary || {};
  const n = (v) => Number(v || 0);
  const total = month?.totalWorkedMinutes ?? (month?.cells || []).reduce((a, c) => a + (Number(c.workMinutes) || 0), 0);
  const attended = n(sum.present) + n(sum.late) + n(sum.halfDay);
  const base = attended + n(sum.absent);
  const rate = base ? Math.min(1, attended / base) : 0;
  const avg = attended ? total / attended : 0;
  const ringColors = !base ? [C.line, C.line] : rate >= 0.9 ? ["#3fb58a", "#145040"] : rate >= 0.75 ? [GOLD[0], GOLD[2]] : ["#e7907f", C.red];
  const tiles = [
    ["P", sum.present, "checkmark-circle"], ["L", sum.late, "alarm"], ["HD", sum.halfDay, "contrast"],
    ["A", sum.absent, "close-circle"], ["LV", sum.leave, "airplane"],
  ];
  return (
    <View style={[s.card, cardShadow, { borderRadius: 20, marginBottom: 14 }]}>
      <View style={{ flexDirection: "row", alignItems: "center" }}>
        <ProgressRing size={104} stroke={10} value={rate} colors={ringColors} track={C.graySoft}>
          <Text style={{ fontSize: 22, fontWeight: "800", color: C.ink }}>{base ? `${Math.round(rate * 100)}%` : "—"}</Text>
          <Text style={{ fontSize: 10.5, fontWeight: "700", color: C.ink2, letterSpacing: 0.5 }}>ATTENDED</Text>
        </ProgressRing>
        <View style={{ flex: 1, marginLeft: 16 }}>
          <Text style={{ fontSize: 12, fontWeight: "800", color: C.ink2, letterSpacing: 1 }}>HOURS WORKED</Text>
          <Text style={{ fontSize: 26, fontWeight: "800", color: C.brand, letterSpacing: -0.5 }} numberOfLines={1} adjustsFontSizeToFit>{hoursText(total)}</Text>
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6, marginTop: 6 }}>
            <Pill icon="calendar" text={`${attended} day${attended === 1 ? "" : "s"} in`} />
            {avg > 0 && <Pill icon="speedometer" text={`${hoursText(avg)} / day`} />}
          </View>
        </View>
      </View>
      <View style={{ flexDirection: "row", gap: 6, marginTop: 16 }}>
        {tiles.map(([code, v, icon]) => {
          const [label, bg, fg] = CODES[code];
          return (
            <View key={code} style={{ flex: 1, backgroundColor: bg, borderRadius: 14, paddingVertical: 9, alignItems: "center" }} accessibilityLabel={`${label} ${n(v)}`}>
              <Ionicons name={icon} size={15} color={fg} />
              <Text style={{ fontSize: 17, fontWeight: "800", color: fg, marginTop: 2 }}>{n(v)}</Text>
              <Text style={{ fontSize: 10.5, fontWeight: "700", color: fg }} numberOfLines={1} adjustsFontSizeToFit>{label}</Text>
            </View>
          );
        })}
      </View>
    </View>
  );
}

const Pill = ({ icon, text }) => (
  <View style={{ flexDirection: "row", alignItems: "center", gap: 4, backgroundColor: C.accentSoft, borderRadius: 10, paddingHorizontal: 8, paddingVertical: 3 }}>
    <Ionicons name={icon} size={11} color={C.accent} />
    <Text style={{ fontSize: 11.5, fontWeight: "700", color: C.accent }}>{text}</Text>
  </View>
);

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
        {HEAD.map((h, i) => <Text key={h} style={{ flex: 1, textAlign: "center", fontSize: 11.5, fontWeight: "800", letterSpacing: 0.3, color: i >= 5 ? C.goldDeep : C.ink2 }}>{h.toUpperCase()}</Text>)}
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
                style={{ flex: 1, height: 46, borderRadius: 12, alignItems: "center", justifyContent: "center", backgroundColor: look ? look[1] : "transparent",
                  borderWidth: isToday ? 2.5 : holiday ? 1 : 0, borderColor: isToday ? C.brand : "rgba(212,176,106,0.6)", opacity: future && !holiday ? 0.45 : 1 }}>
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
