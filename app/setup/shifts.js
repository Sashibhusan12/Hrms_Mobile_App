import React from "react";
import { Text, View } from "react-native";
import { C, s, Tap } from "../../src/components/ui";
import { badNumber, branchOptions, loadAll, MasterScreen, nameOf, Num, numOrBlank, Pick, Text1, TimeField, Toggle, yesNo } from "../../src/screens/setup/Master";

/** Shifts, like the website's Shift Management page. */
const DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

const hhmm = (v) => { const m = String(v || "").match(/^(\d{1,2}):(\d{2})/); return m ? `${m[1].padStart(2, "0")}:${m[2]}` : ""; };
const mins = (v) => { const m = String(v || "").match(/^(\d{1,2}):(\d{2})/); return m ? Number(m[1]) * 60 + Number(m[2]) : null; };
/** Minutes from start to end; a shift that ends at or before it starts runs past midnight. */
const duration = (a, b) => { const x = mins(a), y = mins(b); if (x == null || y == null) return null; return y > x ? y - x : 24 * 60 - x + y; };
const showDuration = (m) => (m == null ? "" : `${Math.floor(m / 60)}h ${m % 60}m`);
const branchOf = (i, ctx) => i.branchName || nameOf(ctx.branches, "branchId", "branchName", i.branchId, "");

function Days({ value, onChange, error }) {
  const toggle = (d) => onChange(value.includes(d) ? value.filter((x) => x !== d) : [...value, d]);
  return (
    <View style={{ marginBottom: 14 }}>
      <Text style={s.label}>Weekly off</Text>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
        {DAYS.map((d) => {
          const on = value.includes(d);
          return (
            <Tap key={d} onPress={() => toggle(d)} accessibilityRole="checkbox" accessibilityState={{ checked: on }} accessibilityLabel={d}
              style={{ paddingHorizontal: 12, paddingVertical: 8, borderRadius: 20, backgroundColor: on ? C.accent : C.card, borderWidth: 1, borderColor: on ? C.accent : C.line }}>
              <Text style={{ color: on ? "#fff" : C.ink, fontWeight: "600" }}>{d.slice(0, 3)}</Text>
            </Tap>
          );
        })}
      </View>
      {!!error && <Text style={s.error}>{error}</Text>}
    </View>
  );
}

const config = {
  noun: "shift", nouns: "shifts", icon: "time-outline",
  list: "/ShiftManagement/get-all", create: "/ShiftManagement/create", update: "/ShiftManagement/update", idKey: "shiftId",
  lookups: async () => ({ branches: await loadAll("/BranchManagement/get-all").catch(() => []) }),
  blank: () => ({ shiftId: null, branchId: "", shiftName: "", startTime: "", endTime: "", breakMinutes: "", graceMinutes: "", weeklyOff: [], isNightShift: false, isActive: true }),
  fromItem: (i) => ({
    shiftId: i.shiftId, branchId: i.branchId ? String(i.branchId) : "", shiftName: i.shiftName || "", startTime: hhmm(i.startTime), endTime: hhmm(i.endTime),
    breakMinutes: numOrBlank(i.breakMinutes), graceMinutes: numOrBlank(i.graceMinutes),
    weeklyOff: i.weeklyOff ? String(i.weeklyOff).split(",").map((d) => d.trim()).filter(Boolean) : [], isNightShift: !!i.isNightShift, isActive: !!i.isActive,
  }),
  // Same checks as the website.
  validate: (f) => {
    const e = {};
    if (!f.branchId) e.branchId = "Choose the branch.";
    if (!f.shiftName.trim()) e.shiftName = "Shift name is required.";
    if (!f.startTime) e.startTime = "Start time is required.";
    if (!f.endTime) e.endTime = "End time is required.";
    if (f.startTime && f.endTime) {
      if (f.startTime === f.endTime) e.endTime = "Start time and end time can't be the same.";
      else {
        const crosses = mins(f.endTime) <= mins(f.startTime);
        if (!f.isNightShift && crosses) e.endTime = "End time must be after start time for a day shift. If this shift runs past midnight, turn on Night shift.";
        if (f.isNightShift && !crosses) e.endTime = "This is a night shift, but it ends on the same day. Turn off Night shift, or set an end time earlier than the start time.";
        const d = duration(f.startTime, f.endTime);
        if (d != null && f.breakMinutes !== "" && !isNaN(Number(f.breakMinutes)) && Number(f.breakMinutes) >= d) e.breakMinutes = "Break can't be as long as the whole shift or longer.";
      }
    }
    if (badNumber(f.breakMinutes)) e.breakMinutes = "Enter a valid number of minutes.";
    if (badNumber(f.graceMinutes)) e.graceMinutes = "Enter a valid number of minutes.";
    if (!f.weeklyOff.length) e.weeklyOff = "Choose at least one weekly off day.";
    return e;
  },
  toBody: (f) => ({
    shiftId: f.shiftId, branchId: f.branchId || null, shiftName: f.shiftName,
    startTime: f.startTime ? `${f.startTime}:00` : null, endTime: f.endTime ? `${f.endTime}:00` : null,
    breakMinutes: f.breakMinutes !== "" ? Number(f.breakMinutes) : 0, graceMinutes: f.graceMinutes !== "" ? Number(f.graceMinutes) : 0,
    weeklyOff: f.weeklyOff.join(","), isNightShift: f.isNightShift, isActive: f.isActive,
  }),
  Form: ({ form: f, set, errors: e, ctx }) => {
    const d = f.startTime && f.endTime && f.startTime !== f.endTime ? duration(f.startTime, f.endTime) : null;
    return (
      <>
        <Pick label="Branch" options={branchOptions(ctx.branches)} value={f.branchId} onChange={set("branchId")} error={e.branchId} placeholder="Choose branch" />
        <Text1 label="Shift name" value={f.shiftName} onChange={set("shiftName")} error={e.shiftName} />
        <View style={{ flexDirection: "row", gap: 10 }}>
          <View style={{ flex: 1 }}><TimeField label="Start time" value={f.startTime} onChange={set("startTime")} error={e.startTime} /></View>
          <View style={{ flex: 1 }}><TimeField label="End time" value={f.endTime} onChange={set("endTime")} /></View>
        </View>
        {!!e.endTime && <Text style={[s.error, { marginTop: -8, marginBottom: 10 }]}>{e.endTime}</Text>}
        {d != null && <Text style={[s.muted, { marginTop: -6, marginBottom: 12 }]}>Duration: {showDuration(d)}</Text>}
        <Toggle label="Night shift (ends after midnight)" value={f.isNightShift} onChange={set("isNightShift")} />
        <View style={{ flexDirection: "row", gap: 10 }}>
          <View style={{ flex: 1 }}><Num label="Break (minutes)" value={f.breakMinutes} onChange={set("breakMinutes")} error={e.breakMinutes} /></View>
          <View style={{ flex: 1 }}><Num label="Grace (minutes)" value={f.graceMinutes} onChange={set("graceMinutes")} error={e.graceMinutes} /></View>
        </View>
        <Days value={f.weeklyOff} onChange={set("weeklyOff")} error={e.weeklyOff} />
        <Toggle label="Active" value={f.isActive} onChange={set("isActive")} />
      </>
    );
  },
  title: (i) => i.shiftName,
  sub: (i, ctx) => [`${hhmm(i.startTime)} – ${hhmm(i.endTime)}`, branchOf(i, ctx)].filter(Boolean).join(" · "),
  badges: (i) => [i.isNightShift && ["Night", "blue"], ["Off: " + (i.weeklyOff ? String(i.weeklyOff).split(",").map((x) => x.trim().slice(0, 3)).join(", ") : "—"), "gray"]],
  details: (i, ctx) => [
    ["Branch", branchOf(i, ctx)], ["Timing", `${hhmm(i.startTime)} – ${hhmm(i.endTime)}`], ["Duration", showDuration(duration(i.startTime, i.endTime))],
    ["Break", `${i.breakMinutes ?? 0} min`], ["Grace", `${i.graceMinutes ?? 0} min`], ["Weekly off", i.weeklyOff || "—"], ["Night shift", yesNo(i.isNightShift)],
  ],
  search: (i, ctx) => [i.shiftName, branchOf(i, ctx), i.weeklyOff].join(" "),
};

export default function Shifts() {
  return <MasterScreen config={config} />;
}
