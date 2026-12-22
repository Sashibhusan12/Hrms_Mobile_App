import React, { useMemo, useState } from "react";
import { Text, View } from "react-native";
import { get } from "../../src/lib/api";
import { formatDate, formatTime } from "../../src/lib/format";
import { Button, C, Card, Empty, ErrorBox, Loading, Row, Screen, s, Tap } from "../../src/components/ui";
import { SearchBox, Sheet } from "../../src/components/kit";
import { ExportBar, MONTHS, MonthYear, MoreButton, num, SelectRow, shareCsv, sharePdf, thisYear, toOptions, useData, useMasters, useSlice } from "../../src/screens/reports/common";

/** Attendance → Register: the monthly muster roll, one card per employee with a day-by-day strip. */
const CODE_LABELS = { P: "Present", L: "Late", HD: "Half day", A: "Absent", LV: "Leave", H: "Holiday", WO: "Weekly off" };
const CODE_COLORS = {
  P: [C.greenSoft, C.accent], L: [C.amberSoft, C.amber], HD: [C.amberSoft, C.amber], A: [C.redSoft, C.red],
  LV: [C.blueSoft, C.blue], H: [C.goldSoft, "#8a6a28"], WO: [C.graySoft, C.gray],
};
const SUMMARY = [
  { key: "present", label: "P", title: "Present" },
  { key: "late", label: "L", title: "Late" },
  { key: "halfDay", label: "HD", title: "Half day" },
  { key: "absent", label: "A", title: "Absent" },
  { key: "leave", label: "LV", title: "Leave" },
  { key: "lopDays", label: "LOP", title: "Loss of pay days" },
  { key: "payableDays", label: "Pay", title: "Payable days" },
];
const isOff = (d) => d.isHoliday || d.weekday === "Sunday" || d.weekday === "Saturday";

export default function AttendanceRegister() {
  const now = new Date();
  const [year, setYear] = useState(thisYear());
  const [month, setMonth] = useState(now.getMonth() + 1);
  const [departmentId, setDepartmentId] = useState("");
  const [search, setSearch] = useState("");
  const [cell, setCell] = useState(null); // { emp, day, cell }
  const masters = useMasters();
  const res = useData(() => get("/Attendance/register", { year, month, departmentId }), [year, month, departmentId]);
  const data = res.data;
  const days = useMemo(() => data?.days || [], [data]);
  const employees = useMemo(() => data?.employees || [], [data]);
  const shownEmp = useMemo(() => {
    const q = search.toLowerCase();
    return employees.filter((e) => !q || `${e.fullName} ${e.employeeCode} ${e.departmentName || ""}`.toLowerCase().includes(q));
  }, [employees, search]);
  const slice = useSlice(shownEmp, 20);
  const count = employees.length;
  const label = `${MONTHS[month - 1]} ${year}`;
  const file = `attendance-register-${year}-${String(month).padStart(2, "0")}`;

  const codeOf = (e, day) => (e.cells || []).find((c) => c.day === day)?.code || "";
  const csv = [
    { header: "Employee Code", value: (e) => e.employeeCode },
    { header: "Employee", value: (e) => e.fullName },
    { header: "Department", value: (e) => e.departmentName || "" },
    ...days.map((d) => ({ header: String(d.day), value: (e) => codeOf(e, d.day) })),
    ...SUMMARY.map((c) => ({ header: c.title, value: (e) => e.summary?.[c.key] ?? 0 })),
  ];
  const pdf = [
    { header: "Employee", value: (e) => `${e.fullName} (${e.employeeCode})` },
    ...days.map((d) => ({ header: String(d.day), value: (e) => codeOf(e, d.day) || "·" })),
    ...SUMMARY.map((c) => ({ header: c.label, value: (e) => num(e.summary?.[c.key] ?? 0, 1), right: true })),
  ];

  return (
    <Screen onRefresh={res.reload} refreshing={res.loading && !!data}>
      <MonthYear year={year} month={month} onYear={setYear} onMonth={setMonth} back={4} forward={1} />
      <SelectRow label="Department" value={departmentId} onChange={setDepartmentId} placeholder="All departments" options={toOptions(masters.departments)} />
      <ExportBar disabled={!count || res.loading}
        onCsv={() => shareCsv(file, csv, employees)}
        onPdf={() => sharePdf({ name: file, title: "Attendance register", subtitle: `${label} · ${count} employees · P present, L late, HD half day, A absent, LV leave, H holiday, WO weekly off, · not marked`, columns: pdf, rows: employees })} />

      <Card>
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
          {Object.entries(CODE_LABELS).map(([code, text]) => (
            <View key={code} style={{ flexDirection: "row", alignItems: "center" }}>
              <View style={[st.cell, st.mini, { backgroundColor: CODE_COLORS[code][0], marginRight: 4 }]}><Text style={[st.code, { color: CODE_COLORS[code][1] }]}>{code}</Text></View>
              <Text style={s.muted}>{text}</Text>
            </View>
          ))}
          <View style={{ flexDirection: "row", alignItems: "center" }}>
            <View style={[st.cell, st.mini, { marginRight: 4 }]}><Text style={st.code}>·</Text></View>
            <Text style={s.muted}>Not marked</Text>
          </View>
        </View>
        <Text style={[s.muted, { marginTop: 10 }]}>Tap a day to see check-in and check-out. LOP counts absences, half days, unpaid leave and days before joining.</Text>
      </Card>

      {!!res.error && <ErrorBox message={res.error} onRetry={res.reload} />}
      {res.loading && !data ? <Loading /> : (
        <>
          <Text style={[s.cardTitle, { marginBottom: 10 }]}>{label} · {count} employee{count === 1 ? "" : "s"}{res.loading ? " · loading…" : ""}</Text>
          {count > 8 && <SearchBox value={search} onChange={setSearch} placeholder="Find an employee" delay={200} />}
          {shownEmp.length === 0 && <Card><Empty text="No employees for this month." /></Card>}
          {slice.shown.map((e) => {
            const byDay = Object.fromEntries((e.cells || []).map((c) => [c.day, c]));
            return (
              <Card key={e.employeeId}>
                <Text style={[s.body, { fontWeight: "700" }]}>{e.fullName}</Text>
                <Text style={[s.muted, { marginBottom: 8 }]}>{e.employeeCode}{e.departmentName ? ` · ${e.departmentName}` : ""}</Text>
                <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 4 }}>
                  {days.map((d) => {
                    const c = byDay[d.day];
                    const code = c?.code || "";
                    const col = CODE_COLORS[code];
                    return (
                      <Tap key={d.day} onPress={() => setCell({ emp: e, day: d, cell: c })} scale={0.9}
                        accessibilityLabel={`Day ${d.day}: ${CODE_LABELS[code] || "Not marked"}`}
                        style={[st.cell, col && { backgroundColor: col[0] }, !col && isOff(d) && { backgroundColor: "#f1f3f2" }]}>
                        <Text style={st.day}>{d.day}</Text>
                        <Text style={[st.code, col && { color: col[1] }]}>{code || "·"}</Text>
                      </Tap>
                    );
                  })}
                </View>
                <View style={{ flexDirection: "row", marginTop: 10, borderTopWidth: 1, borderTopColor: C.line, paddingTop: 8 }}>
                  {SUMMARY.map((c) => (
                    <View key={c.key} style={{ flex: 1, alignItems: "center" }}>
                      <Text style={{ fontSize: 15, fontWeight: "800", color: c.key === "payableDays" ? C.accent : c.key === "lopDays" && Number(e.summary?.lopDays) > 0 ? C.red : C.ink }}>{num(e.summary?.[c.key] ?? 0, 1)}</Text>
                      <Text style={{ fontSize: 11, color: C.ink2, fontWeight: "600" }}>{c.label}</Text>
                    </View>
                  ))}
                </View>
              </Card>
            );
          })}
          <MoreButton slice={slice} />
        </>
      )}

      <Sheet visible={!!cell} onClose={() => setCell(null)} title={cell?.emp.fullName} subtitle={cell ? `${cell.day.date ? formatDate(cell.day.date) : `Day ${cell.day.day}`}${cell.day.weekday ? ` · ${cell.day.weekday}` : ""}` : ""}>
        {cell && (
          <>
            <Row label="Status" value={CODE_LABELS[cell.cell?.code] || "Not marked"} strong />
            {!!cell.day.holidayName && <Row label="Holiday" value={cell.day.holidayName} />}
            <Row label="Check in" value={cell.cell?.checkIn ? formatTime(cell.cell.checkIn) : "—"} />
            <Row label="Check out" value={cell.cell?.checkOut ? formatTime(cell.cell.checkOut) : "—"} />
            <Button title="Close" variant="ghost" onPress={() => setCell(null)} style={{ marginTop: 12 }} />
          </>
        )}
      </Sheet>
    </Screen>
  );
}

const st = {
  cell: { width: 38, height: 40, borderRadius: 8, alignItems: "center", justifyContent: "center", backgroundColor: "#f7f9f8", borderWidth: 1, borderColor: C.line },
  mini: { width: 28, height: 24 },
  day: { fontSize: 9.5, color: C.ink2, fontWeight: "600" },
  code: { fontSize: 12, fontWeight: "800", color: C.ink2 },
};
