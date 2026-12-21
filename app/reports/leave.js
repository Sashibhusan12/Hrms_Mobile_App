import React, { useMemo, useState } from "react";
import { Text, View } from "react-native";
import { get } from "../../src/lib/api";
import { formatDate, formatRange, toIso } from "../../src/lib/format";
import { Badge, C, Card, Empty, ErrorBox, Loading, Screen, s } from "../../src/components/ui";
import { DateRow, ExportBar, fetchAll, MoreButton, num, SelectRow, shareCsv, sharePdf, toneOf, toOptions, useData, useMasters, useSlice } from "../../src/screens/reports/common";

/** Reports → Leave report: requests in a date range, a summary by leave type, CSV and PDF. Like the website. */
const STATUSES = ["Pending", "Approved", "Rejected", "Cancelled"];
const esc = (v) => String(v ?? "").replace(/[&<>"]/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[ch]));

const CSV = [
  { header: "Code", value: (r) => r.employeeCode },
  { header: "Name", value: (r) => r.fullName },
  { header: "Department", value: (r) => r.departmentName },
  { header: "Leave Type", value: (r) => r.leaveTypeName },
  { header: "From", value: (r) => r.fromDate?.slice(0, 10) },
  { header: "To", value: (r) => r.toDate?.slice(0, 10) },
  { header: "Half Day", value: (r) => (r.isHalfDay ? "Yes" : "No") },
  { header: "Days", value: (r) => r.days },
  { header: "Status", value: (r) => r.status },
  { header: "Approver", value: (r) => r.approverName },
  { header: "Reason", value: (r) => r.reason },
  { header: "Applied On", value: (r) => r.createdOn?.slice(0, 10) },
];
const PDF = [
  { header: "Employee", value: (r) => `${r.fullName} (${r.employeeCode})` },
  { header: "Department", value: (r) => r.departmentName || "" },
  { header: "Leave type", value: (r) => `${r.leaveTypeName || ""}${r.isPaid === false ? " (unpaid)" : ""}` },
  { header: "Period", value: (r) => `${formatDate(r.fromDate)} – ${formatDate(r.toDate)}${r.isHalfDay ? " (½)" : ""}` },
  { header: "Days", value: (r) => num(r.days), right: true },
  { header: "Status", value: (r) => r.status },
  { header: "Decided by", value: (r) => (r.approverName ? `${r.approverName} ${formatDate(r.approvedOn)}` : "—") },
  { header: "Reason", value: (r) => r.reason || "—" },
];

export default function LeaveReport() {
  const y = new Date().getFullYear();
  const [f, setF] = useState({ fromDate: toIso(new Date(y, 0, 1)), toDate: toIso(new Date(y, 11, 31)), status: "", leaveTypeId: "", departmentId: "" });
  const set = (k) => (v) => setF((x) => ({ ...x, [k]: v }));
  const masters = useMasters();
  const res = useData(() => fetchAll((pageNumber, pageSize) => get("/Leave/requests", { ...f, pageNumber, pageSize })), [f]);
  const rows = useMemo(() => res.data?.data || [], [res.data]);
  const slice = useSlice(rows);

  const byType = useMemo(() => {
    const map = new Map();
    rows.forEach((r) => {
      const k = r.leaveTypeName || "—";
      const cur = map.get(k) || { name: k, count: 0, days: 0, approvedDays: 0 };
      cur.count += 1;
      cur.days += Number(r.days) || 0;
      if (r.status === "Approved") cur.approvedDays += Number(r.days) || 0;
      map.set(k, cur);
    });
    return [...map.values()].sort((a, b) => b.days - a.days);
  }, [rows]);
  const totalDays = rows.reduce((sum, r) => sum + (Number(r.days) || 0), 0);
  const subtitle = `${rows.length} request${rows.length === 1 ? "" : "s"}${res.data?.truncated ? ` (first ${rows.length} of ${res.data.totalRecords})` : ""} · ${num(totalDays)} days`;

  const typeTable = byType.length
    ? `<h2>By leave type</h2><table><thead><tr><th>Leave type</th><th class="r">Requests</th><th class="r">Days (all statuses)</th><th class="r">Approved days</th></tr></thead><tbody>${
      byType.map((t) => `<tr><td>${esc(t.name)}</td><td class="r">${t.count}</td><td class="r">${num(t.days)}</td><td class="r">${num(t.approvedDays)}</td></tr>`).join("")}</tbody></table><h2>Requests</h2>`
    : "";

  return (
    <Screen onRefresh={res.reload} refreshing={res.loading && !!res.data}>
      <View style={{ flexDirection: "row", gap: 10 }}>
        <DateRow label="From" value={f.fromDate} onChange={set("fromDate")} max={f.toDate} />
        <DateRow label="To" value={f.toDate} onChange={set("toDate")} min={f.fromDate} />
      </View>
      <View style={{ flexDirection: "row", gap: 10 }}>
        <View style={{ flex: 1 }}><SelectRow label="Status" value={f.status} onChange={set("status")} placeholder="Any status" options={STATUSES.map((x) => ({ value: x, label: x }))} /></View>
        <View style={{ flex: 1 }}><SelectRow label="Leave type" value={f.leaveTypeId} onChange={set("leaveTypeId")} placeholder="All types" options={toOptions(masters.leaveTypes)} /></View>
      </View>
      <SelectRow label="Department" value={f.departmentId} onChange={set("departmentId")} placeholder="All departments" options={toOptions(masters.departments)} />

      <ExportBar disabled={!rows.length || res.loading}
        onCsv={() => shareCsv("leave-report", CSV, rows)}
        onPdf={() => sharePdf({ name: "leave-report", title: "Leave report", subtitle: `${formatRange(f.fromDate, f.toDate)} · ${subtitle}`, columns: PDF, rows, extra: typeTable })} />

      {!!res.error && <ErrorBox message={res.error} onRetry={res.reload} />}
      {res.loading && !res.data ? <Loading /> : (
        <>
          {byType.length > 0 && (
            <Card title="By leave type">
              <View style={{ flexDirection: "row", paddingBottom: 6 }}>
                <Text style={[st.h, { flex: 1 }]}>Leave type</Text>
                <Text style={[st.h, st.n]}>Requests</Text>
                <Text style={[st.h, st.n]}>Days</Text>
                <Text style={[st.h, st.n]}>Approved</Text>
              </View>
              {byType.map((t) => (
                <View key={t.name} style={{ flexDirection: "row", paddingVertical: 7, borderTopWidth: 1, borderTopColor: C.line }}>
                  <Text style={[s.body, { flex: 1, fontWeight: "600" }]} numberOfLines={1}>{t.name}</Text>
                  <Text style={[s.body, st.n]}>{t.count}</Text>
                  <Text style={[s.body, st.n]}>{num(t.days)}</Text>
                  <Text style={[s.body, st.n, { color: C.accent, fontWeight: "700" }]}>{num(t.approvedDays)}</Text>
                </View>
              ))}
            </Card>
          )}
          <Card title={subtitle} right={res.loading ? <Text style={s.muted}>Loading…</Text> : null}>
            {rows.length === 0 && <Empty text="No leave requests for these filters." />}
            {slice.shown.map((r, i) => (
              <View key={r.leaveRequestId || i} style={{ paddingVertical: 10, borderTopWidth: i ? 1 : 0, borderTopColor: C.line }}>
                <View style={{ flexDirection: "row", alignItems: "center" }}>
                  <View style={{ flex: 1, paddingRight: 8 }}>
                    <Text style={[s.body, { fontWeight: "700" }]}>{r.fullName} <Text style={s.muted}>{r.employeeCode}</Text></Text>
                    <Text style={s.muted}>{r.departmentName || "—"}</Text>
                  </View>
                  <Badge label={r.status} tone={toneOf(r.status)} />
                </View>
                <Text style={[s.body, { marginTop: 4 }]}>
                  {r.leaveTypeName}{r.isPaid === false ? " (unpaid)" : ""} · <Text style={{ fontWeight: "700" }}>{num(r.days)} day{Number(r.days) === 1 ? "" : "s"}</Text>{r.isHalfDay ? " (half)" : ""}
                </Text>
                <Text style={s.muted}>{formatRange(r.fromDate, r.toDate)}</Text>
                {!!r.approverName && <Text style={s.muted}>Decided by {r.approverName}{r.approvedOn ? `, ${formatDate(r.approvedOn)}` : ""}</Text>}
                {!!r.reason && <Text style={[s.muted, { fontStyle: "italic" }]} numberOfLines={2}>“{r.reason}”</Text>}
              </View>
            ))}
            <MoreButton slice={slice} />
          </Card>
        </>
      )}
    </Screen>
  );
}

const st = { h: { fontSize: 12, color: C.ink2, fontWeight: "700" }, n: { width: 70, textAlign: "right" } };
