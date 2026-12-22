import React, { useMemo, useState } from "react";
import { Text, View } from "react-native";
import { get } from "../../src/lib/api";
import { C, Card, Empty, ErrorBox, Loading, Screen, s } from "../../src/components/ui";
import { SearchBox } from "../../src/components/kit";
import { ExportBar, MONTHS, MonthYear, MoreButton, num, Pairs, SelectRow, shareCsv, sharePdf, Stats, thisYear, toOptions, useData, useMasters, useSlice } from "../../src/screens/reports/common";

/** Reports → Attendance report: monthly summary per employee with totals, like the website. */
const METRICS = [
  { key: "present", header: "P", title: "Present", tone: "green" },
  { key: "late", header: "L", title: "Late", tone: "amber" },
  { key: "halfDay", header: "HD", title: "Half day", tone: "amber" },
  { key: "absent", header: "A", title: "Absent", tone: "red" },
  { key: "leave", header: "LV", title: "Leave", tone: "blue" },
  { key: "holiday", header: "H", title: "Holiday", tone: "blue" },
  { key: "weeklyOff", header: "WO", title: "Weekly off", tone: "gray" },
  { key: "notMarked", header: "NM", title: "Not marked", tone: "gray" },
  { key: "lopDays", header: "LOP", title: "Loss of pay days", tone: "red" },
  { key: "payableDays", header: "Payable", title: "Payable days", tone: "green" },
];

export default function AttendanceReport() {
  const now = new Date();
  const [year, setYear] = useState(thisYear());
  const [month, setMonth] = useState(now.getMonth() + 1);
  const [departmentId, setDepartmentId] = useState("");
  const [search, setSearch] = useState("");
  const masters = useMasters();
  const reg = useData(() => get("/Attendance/register", { year, month, departmentId }), [year, month, departmentId]);
  const rows = useMemo(() => reg.data?.employees || [], [reg.data]);
  const shownRows = useMemo(() => {
    const q = search.toLowerCase();
    return rows.filter((r) => !q || `${r.fullName} ${r.employeeCode}`.toLowerCase().includes(q));
  }, [rows, search]);
  const slice = useSlice(shownRows);

  const totals = useMemo(() => {
    const t = {};
    METRICS.forEach((m) => { t[m.key] = rows.reduce((sum, r) => sum + (Number(r.summary?.[m.key]) || 0), 0); });
    return t;
  }, [rows]);

  const label = `${MONTHS[month - 1]} ${year}`;
  const subtitle = `${label} · ${reg.data?.daysInMonth ?? "—"} days · ${rows.length} employee${rows.length === 1 ? "" : "s"}`;
  const file = `attendance-${year}-${String(month).padStart(2, "0")}`;
  const csvCols = [
    { header: "Code", value: (r) => r.employeeCode },
    { header: "Name", value: (r) => r.fullName },
    { header: "Department", value: (r) => r.departmentName },
    ...METRICS.map((m) => ({ header: m.title, value: (r) => r.summary?.[m.key] ?? 0, right: true })),
  ];
  const pdfCols = [
    { header: "Employee", value: (r) => `${r.fullName} (${r.employeeCode})` },
    { header: "Department", value: (r) => r.departmentName || "" },
    ...METRICS.map((m) => ({ header: m.header, value: (r) => num(r.summary?.[m.key] ?? 0), right: true })),
  ];

  return (
    <Screen onRefresh={reg.reload} refreshing={reg.loading && !!reg.data}>
      <MonthYear year={year} month={month} onYear={setYear} onMonth={setMonth} />
      <SelectRow label="Department" value={departmentId} onChange={setDepartmentId} placeholder="All departments" options={toOptions(masters.departments)} />

      <ExportBar disabled={!rows.length || reg.loading}
        onCsv={() => shareCsv(file, csvCols, rows)}
        onPdf={() => sharePdf({
          name: file, title: "Attendance report", columns: pdfCols, rows,
          subtitle: `${subtitle} · P present, L late, HD half day, A absent, LV leave, H holiday, WO weekly off, NM not marked, LOP loss of pay`,
          footer: ["Total", "", ...METRICS.map((m) => num(totals[m.key]))],
        })} />

      {!!reg.error && <ErrorBox message={reg.error} onRetry={reg.reload} />}
      {reg.loading && !reg.data ? <Loading /> : (
        <>
          {!!rows.length && (
            <Card title={`Totals · ${label}`}>
              <Stats items={METRICS.map((m) => ({ label: m.title, value: num(totals[m.key]), tone: m.tone }))} />
            </Card>
          )}
          <Card title={subtitle} right={reg.loading ? <Text style={s.muted}>Loading…</Text> : null}>
            {rows.length > 8 && <SearchBox value={search} onChange={setSearch} placeholder="Find an employee" delay={200} />}
            {shownRows.length === 0 && <Empty text="No employees for this selection." />}
            {slice.shown.map((r, i) => (
              <View key={r.employeeId || i} style={{ paddingVertical: 10, borderTopWidth: i ? 1 : 0, borderTopColor: C.line }}>
                <View style={{ flexDirection: "row", alignItems: "flex-end" }}>
                  <View style={{ flex: 1, paddingRight: 8 }}>
                    <Text style={[s.body, { fontWeight: "700" }]}>{r.fullName}</Text>
                    <Text style={s.muted}>{r.employeeCode}{r.departmentName ? ` · ${r.departmentName}` : ""}</Text>
                  </View>
                  <View style={{ alignItems: "flex-end" }}>
                    <Text style={{ fontSize: 18, fontWeight: "800", color: C.accent }}>{num(r.summary?.payableDays ?? 0)}</Text>
                    <Text style={{ fontSize: 11.5, color: C.ink2 }}>payable days</Text>
                  </View>
                </View>
                <Pairs items={METRICS.filter((m) => m.key !== "payableDays").map((m) => [m.title, num(r.summary?.[m.key] ?? 0), m.key === "lopDays" && Number(r.summary?.lopDays) > 0])} />
              </View>
            ))}
            <MoreButton slice={slice} />
          </Card>
        </>
      )}
    </Screen>
  );
}
