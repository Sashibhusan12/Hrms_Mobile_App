import React from "react";
import { Text } from "react-native";
import { s } from "../../src/components/ui";
import { badNumber, loadAll, MasterScreen, nameOf, Num, numOrBlank, Pick, Section, Text1, Toggle, yesNo } from "../../src/screens/setup/Master";

/** Attendance rules, like the website's Attendance Rules page. */
const MINUTES = [
  ["lateAfterMinutes", "Late after (minutes)"],
  ["halfDayAfterMinutes", "Half day after (minutes)"],
  ["absentAfterMinutes", "Absent after (minutes)"],
  ["earlyExitMinutes", "Early exit (minutes)"],
  ["overtimeAfterMinutes", "Overtime after (minutes)"],
];
const shiftOf = (i, ctx) => i.shiftName || nameOf(ctx.shifts, "shiftId", "shiftName", i.shiftId, "");
const m = (v) => `${v ?? 0} min`;

const config = {
  noun: "attendance rule", nouns: "attendance rules", icon: "alarm-outline",
  list: "/AttendanceRule/get-all", create: "/AttendanceRule/create", update: "/AttendanceRule/update", idKey: "attendanceRuleId",
  lookups: async () => ({ shifts: await loadAll("/ShiftManagement/get-all").catch(() => []) }),
  blank: () => ({ attendanceRuleId: null, shiftId: "", ruleName: "", lateAfterMinutes: "", halfDayAfterMinutes: "", absentAfterMinutes: "", earlyExitMinutes: "", overtimeAfterMinutes: "", autoCheckout: false, isActive: true }),
  fromItem: (i) => ({
    attendanceRuleId: i.attendanceRuleId, shiftId: i.shiftId ? String(i.shiftId) : "", ruleName: i.ruleName || "",
    ...Object.fromEntries(MINUTES.map(([k]) => [k, numOrBlank(i[k])])), autoCheckout: !!i.autoCheckout, isActive: !!i.isActive,
  }),
  // Same checks as the website: each limit is 0 or more, and late < half day < absent.
  validate: (f) => {
    const e = {};
    if (!f.shiftId) e.shiftId = "Choose the shift.";
    if (!f.ruleName.trim()) e.ruleName = "Rule name is required.";
    MINUTES.forEach(([k]) => { if (badNumber(f[k])) e[k] = "Enter 0 or more minutes."; });
    const n = (v) => (v !== "" ? Number(v) : null);
    const late = n(f.lateAfterMinutes), half = n(f.halfDayAfterMinutes), absent = n(f.absentAfterMinutes);
    if (late != null && half != null && !e.lateAfterMinutes && !e.halfDayAfterMinutes && late >= half) e.halfDayAfterMinutes = "Half day must be more than late.";
    if (half != null && absent != null && !e.halfDayAfterMinutes && !e.absentAfterMinutes && half >= absent) e.absentAfterMinutes = "Absent must be more than half day.";
    if (late != null && absent != null && half == null && !e.lateAfterMinutes && !e.absentAfterMinutes && late >= absent) e.absentAfterMinutes = "Absent must be more than late.";
    return e;
  },
  // The API fields are whole numbers, so an empty box is sent as 0.
  toBody: (f) => ({
    attendanceRuleId: f.attendanceRuleId, shiftId: f.shiftId || null, ruleName: f.ruleName,
    ...Object.fromEntries(MINUTES.map(([k]) => [k, f[k] !== "" ? Number(f[k]) : 0])), autoCheckout: f.autoCheckout, isActive: f.isActive,
  }),
  Form: ({ form: f, set, errors: e, ctx }) => (
    <>
      <Pick label="Shift" placeholder="Choose shift" value={f.shiftId} onChange={set("shiftId")} error={e.shiftId}
        options={(ctx.shifts || []).map((x) => [String(x.shiftId), x.shiftName, [String(x.startTime || "").slice(0, 5) + " – " + String(x.endTime || "").slice(0, 5), x.branchName].filter(Boolean).join(" · ")])} />
      <Text1 label="Rule name" value={f.ruleName} onChange={set("ruleName")} error={e.ruleName} />
      <Section title="Limits in minutes" />
      <Text style={[s.muted, { marginBottom: 12 }]}>Late must be less than half day, and half day less than absent.</Text>
      {MINUTES.map(([k, label]) => <Num key={k} label={label} value={f[k]} onChange={set(k)} error={e[k]} />)}
      <Toggle label="Check out automatically" value={f.autoCheckout} onChange={set("autoCheckout")} />
      <Toggle label="Active" value={f.isActive} onChange={set("isActive")} />
    </>
  ),
  title: (i) => i.ruleName,
  sub: (i, ctx) => [shiftOf(i, ctx), `Late ${m(i.lateAfterMinutes)} · Half day ${m(i.halfDayAfterMinutes)} · Absent ${m(i.absentAfterMinutes)}`].filter(Boolean).join("\n"),
  badges: (i) => [i.autoCheckout && ["Auto check-out", "blue"]],
  details: (i, ctx) => [
    ["Shift", shiftOf(i, ctx)], ["Late after", m(i.lateAfterMinutes)], ["Half day after", m(i.halfDayAfterMinutes)], ["Absent after", m(i.absentAfterMinutes)],
    ["Early exit", m(i.earlyExitMinutes)], ["Overtime after", m(i.overtimeAfterMinutes)], ["Auto check-out", yesNo(i.autoCheckout)],
  ],
  search: (i, ctx) => [i.ruleName, shiftOf(i, ctx)].join(" "),
};

export default function AttendanceRules() {
  return <MasterScreen config={config} />;
}
