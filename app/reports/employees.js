import React, { useMemo, useState } from "react";
import { Text, View } from "react-native";
import { post } from "../../src/lib/api";
import { formatDate } from "../../src/lib/format";
import { Badge, C, Card, Empty, ErrorBox, Loading, Screen, s } from "../../src/components/ui";
import { SearchBox } from "../../src/components/kit";
import { ExportBar, fetchAll, MoreButton, Pairs, SelectRow, shareCsv, sharePdf, toneOf, toOptions, useData, useMasters, useSlice, years } from "../../src/screens/reports/common";

/** Reports → Employee report, like the website page: filters, the same columns, CSV and PDF. */
const STATUSES = ["Active", "On Leave", "Probation", "Notice Period", "Resigned", "Terminated", "Inactive"];
const nameOf = (r) => r.fullName || [r.firstName, r.lastName].filter(Boolean).join(" ");
const clean = (o) => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== "" && v !== null && v !== undefined));

const COLUMNS = [
  { header: "Code", value: (r) => r.employeeCode },
  { header: "Name", value: nameOf },
  { header: "Department", value: (r) => r.departmentName },
  { header: "Designation", value: (r) => r.designationName },
  { header: "Branch", value: (r) => r.branchName },
  { header: "Employment Type", value: (r) => r.employmentTypeName },
  { header: "Joining Date", value: (r) => r.joiningDate?.slice(0, 10) },
  { header: "Status", value: (r) => r.status },
  { header: "Mobile", value: (r) => r.mobile },
  { header: "Official Email", value: (r) => r.officialEmail },
];

export default function EmployeeReport() {
  const [search, setSearch] = useState("");
  const [f, setF] = useState({ departmentId: "", branchId: "", status: "", joiningYear: "" });
  const set = (k) => (v) => setF((x) => ({ ...x, [k]: v }));
  const masters = useMasters();
  const res = useData(() => fetchAll((pageNumber, pageSize) => post("/EmployeeMaster/GetEmployees", clean({ search, ...f, pageNumber, pageSize }))), [search, f]);
  const rows = useMemo(() => res.data?.data || [], [res.data]);
  const slice = useSlice(rows);
  const counts = useMemo(() => rows.reduce((a, r) => ({ ...a, [r.status]: (a[r.status] || 0) + 1 }), {}), [rows]);
  const subtitle = `${rows.length} employee${rows.length === 1 ? "" : "s"}${res.data?.truncated ? ` (first ${rows.length} of ${res.data.totalRecords})` : ""}`;

  return (
    <Screen onRefresh={res.reload} refreshing={res.loading && !!res.data}>
      <SearchBox value={search} onChange={setSearch} placeholder="Name, code, email or mobile" />
      <View style={{ flexDirection: "row", gap: 10 }}>
        <View style={{ flex: 1 }}><SelectRow label="Branch" value={f.branchId} onChange={set("branchId")} placeholder="All branches" options={toOptions(masters.branches)} /></View>
        <View style={{ flex: 1 }}><SelectRow label="Department" value={f.departmentId} onChange={set("departmentId")} placeholder="All departments" options={toOptions(masters.departments)} /></View>
      </View>
      <View style={{ flexDirection: "row", gap: 10 }}>
        <View style={{ flex: 1 }}><SelectRow label="Status" value={f.status} onChange={set("status")} placeholder="Any status" options={STATUSES.map((x) => ({ value: x, label: x }))} /></View>
        <View style={{ flex: 1 }}><SelectRow label="Joining year" value={f.joiningYear} onChange={set("joiningYear")} placeholder="Any year" options={years(15, 0).map((y) => ({ value: y, label: String(y) }))} /></View>
      </View>

      <ExportBar disabled={!rows.length || res.loading}
        onCsv={() => shareCsv("employee-report", COLUMNS, rows)}
        onPdf={() => sharePdf({ name: "employee-report", title: "Employee report", subtitle, columns: COLUMNS, rows })} />

      {!!res.error && <ErrorBox message={res.error} onRetry={res.reload} />}
      {res.loading && !res.data ? <Loading /> : (
        <Card title={subtitle} right={res.loading ? <Text style={s.muted}>Loading…</Text> : null}>
          {!!rows.length && (
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6, marginBottom: 8 }}>
              {Object.entries(counts).map(([k, n]) => <Badge key={k} label={`${k || "—"} ${n}`} tone={toneOf(k)} />)}
            </View>
          )}
          {rows.length === 0 && <Empty text="No employees match these filters." />}
          {slice.shown.map((r, i) => (
            <View key={r.employeeId || i} style={{ paddingVertical: 10, borderTopWidth: i ? 1 : 0, borderTopColor: C.line }}>
              <View style={{ flexDirection: "row", alignItems: "center" }}>
                <View style={{ flex: 1, paddingRight: 8 }}>
                  <Text style={[s.body, { fontWeight: "700" }]}>{nameOf(r)}</Text>
                  <Text style={s.muted}>{r.employeeCode}{r.designationName ? ` · ${r.designationName}` : ""}</Text>
                </View>
                <Badge label={r.status || "—"} tone={toneOf(r.status)} />
              </View>
              <Pairs items={[
                ["Department", r.departmentName || "—"],
                ["Branch", r.branchName || "—"],
                ["Type", r.employmentTypeName || "—"],
                ["Joined", formatDate(r.joiningDate)],
                ["Mobile", r.mobile || "—"],
              ]} />
              {!!r.officialEmail && <Text style={[s.muted, { marginTop: 2 }]} numberOfLines={1}>{r.officialEmail}</Text>}
            </View>
          ))}
          <MoreButton slice={slice} />
        </Card>
      )}
    </Screen>
  );
}
