import React, { useEffect, useMemo, useState } from "react";
import { Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { get, post } from "../../src/lib/api";
import { formatDate, money } from "../../src/lib/format";
import { Badge, Button, C, Card, Empty, ErrorBox, Field, Loading, Row, Screen, s, Tap } from "../../src/components/ui";
import { Chips, Line, Sheet } from "../../src/components/kit";
import { check, ExportBar, MoreButton, num, SelectRow, shareCsv, sharePdf, Stats, thisYear, toneOf, useData, useMasters, useSlice, years } from "../../src/screens/reports/common";

/** Leave → Encashment: unused leave turned into pay. Approved ones are paid in the next payroll run. */
const TABS = [["Pending", "Pending"], ["Approved", "Approved"], ["Paid", "Paid"], ["Rejected", "Rejected"], ["", "All"]];

const CSV = [
  { header: "Employee Code", value: (r) => r.employeeCode },
  { header: "Employee", value: (r) => r.fullName },
  { header: "Department", value: (r) => r.departmentName || "" },
  { header: "Leave Type", value: (r) => r.leaveTypeName },
  { header: "Year", value: (r) => r.year },
  { header: "Days", value: (r) => r.days },
  { header: "Per Day", value: (r) => r.perDayAmount },
  { header: "Amount", value: (r) => r.amount },
  { header: "Status", value: (r) => r.status },
  { header: "Remarks", value: (r) => r.remarks || "" },
  { header: "Requested", value: (r) => (r.createdOn || "").slice(0, 10) },
];
const PDF = [
  { header: "Employee", value: (r) => `${r.fullName} (${r.employeeCode})` },
  { header: "Leave type", value: (r) => `${r.leaveTypeName} ${r.year}` },
  { header: "Days", value: (r) => num(r.days, 1), right: true },
  { header: "Per day", value: (r) => money(r.perDayAmount), right: true },
  { header: "Amount", value: (r) => money(r.amount), right: true },
  { header: "Status", value: (r) => `${r.status}${r.approverName ? ` by ${r.approverName}` : ""}` },
  { header: "Remarks", value: (r) => r.remarks || "—" },
  { header: "Requested", value: (r) => formatDate(r.createdOn) },
];

export default function LeaveEncashment() {
  const [status, setStatus] = useState("Pending");
  const [year, setYear] = useState(thisYear());
  const [open, setOpen] = useState(null);
  const [creating, setCreating] = useState(false);
  const masters = useMasters();
  const res = useData(() => get("/Leave/encashments", { status, year }), [status, year]);
  const rows = useMemo(() => (Array.isArray(res.data) ? res.data : res.data?.data || []), [res.data]);
  const slice = useSlice(rows);
  const totals = useMemo(() => rows.reduce((t, r) => ({ days: t.days + Number(r.days || 0), amount: t.amount + Number(r.amount || 0) }), { days: 0, amount: 0 }), [rows]);
  const file = `leave-encashments-${year}${status ? `-${status.toLowerCase()}` : ""}`;

  return (
    <Screen onRefresh={res.reload} refreshing={res.loading && !!res.data}>
      <Chips options={TABS} value={status} onChange={setStatus} />
      <View style={{ flexDirection: "row", gap: 10, alignItems: "flex-start" }}>
        <View style={{ flex: 1 }}><SelectRow label="Year" value={year} placeholder={null} onChange={(v) => setYear(Number(v) || thisYear())} options={years(4, 1).map((y) => ({ value: y, label: String(y) }))} /></View>
        <Button title="New" onPress={() => setCreating(true)} icon={<Ionicons name="add" size={18} color="#fff" />} style={{ flex: 1, minHeight: 58 }} />
      </View>
      <ExportBar disabled={!rows.length || res.loading}
        onCsv={() => shareCsv(file, CSV, rows)}
        onPdf={() => sharePdf({ name: file, title: "Leave encashment", subtitle: `${year} · ${status || "All"} · ${rows.length} requests`, columns: PDF, rows, footer: ["Total", "", num(totals.days, 1), "", money(totals.amount), "", "", ""] })} />

      {!!res.error && <ErrorBox message={res.error} onRetry={res.reload} />}
      {res.loading && !res.data ? <Loading /> : (
        <>
          {!!rows.length && <Stats items={[{ label: "Requests", value: rows.length, tone: "gray" }, { label: "Days", value: num(totals.days, 1), tone: "blue" }, { label: "Amount", value: money(totals.amount), tone: "green" }]} />}
          <Card>
            {rows.length === 0 && <Empty text={status ? `No ${status.toLowerCase()} encashments for ${year}.` : `No encashments for ${year}.`} />}
            {slice.shown.map((r, i) => (
              <Tap key={r.encashmentId} onPress={() => setOpen(r)} accessibilityRole="button"
                style={{ paddingVertical: 10, borderTopWidth: i ? 1 : 0, borderTopColor: C.line }}>
                <View style={{ flexDirection: "row", alignItems: "center" }}>
                  <View style={{ flex: 1, paddingRight: 8 }}>
                    <Text style={[s.body, { fontWeight: "700" }]}>{r.fullName} <Text style={s.muted}>{r.employeeCode}</Text></Text>
                    <Text style={s.muted}>{r.leaveTypeName} {r.year} · {num(r.days, 1)} day{Number(r.days) === 1 ? "" : "s"} × {money(r.perDayAmount)}</Text>
                    <Text style={s.muted}>{r.status === "Approved" && r.payrollRunId ? "In draft payroll · " : ""}{r.approverName ? `by ${r.approverName} · ` : ""}{formatDate(r.createdOn)}</Text>
                  </View>
                  <View style={{ alignItems: "flex-end", gap: 4 }}>
                    <Text style={{ fontSize: 16, fontWeight: "800", color: C.ink }}>{money(r.amount)}</Text>
                    <Badge label={r.status} tone={toneOf(r.status)} />
                  </View>
                </View>
              </Tap>
            ))}
            <MoreButton slice={slice} />
          </Card>
        </>
      )}

      {open && <DetailSheet row={open} onClose={() => setOpen(null)} onDone={() => { setOpen(null); res.reload(); }} />}
      {creating && <NewSheet leaveTypes={masters.leaveTypes || []} onClose={() => setCreating(false)} onSaved={() => { setCreating(false); res.reload(); }} />}
    </Screen>
  );
}

/** Details, and Approve / Reject with a remark while it is pending (like the website). */
function DetailSheet({ row, onClose, onDone }) {
  const [mode, setMode] = useState("");
  const [remarks, setRemarks] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const act = async () => {
    setBusy(true); setErr("");
    try {
      check(await post(`/Leave/encashments/${row.encashmentId}/${mode}`, { remarks: remarks.trim() || null }));
      onDone();
    } catch (e) { setErr(e.message); } finally { setBusy(false); }
  };
  return (
    <Sheet visible onClose={onClose} title={row.fullName} subtitle={`${row.employeeCode}${row.departmentName ? ` · ${row.departmentName}` : ""}`}>
      <Line label="Leave type" value={`${row.leaveTypeName} (${row.year})`} />
      <Line label="Days" value={num(row.days, 1)} />
      <Line label="Per day" value={money(row.perDayAmount)} />
      <Line label="Amount" value={money(row.amount)} />
      <Line label="Status" value={`${row.status}${row.status === "Approved" && row.payrollRunId ? " (in draft payroll)" : ""}`} />
      <Line label="Decided by" value={row.approverName} />
      <Line label="Remarks" value={row.remarks} />
      <Line label="Requested" value={formatDate(row.createdOn)} />
      {row.status === "Approved" && <Text style={[s.muted, { marginTop: 6 }]}>Approved encashments are paid automatically in the next payroll run.</Text>}
      {!!mode && (
        <View style={{ marginTop: 10 }}>
          <Text style={[s.body, { marginBottom: 8 }]}>{mode === "approve" ? "Approve" : "Reject"} {num(row.days, 1)} day(s) · {money(row.amount)}?</Text>
          <Field label="Remark (optional)" value={remarks} onChangeText={setRemarks} multiline maxLength={500} />
        </View>
      )}
      {!!err && <ErrorBox message={err} />}
      <View style={{ gap: 10, marginTop: 10 }}>
        {!mode && row.status === "Pending" && (
          <View style={{ flexDirection: "row", gap: 10 }}>
            <Button title="Reject" variant="danger" onPress={() => setMode("reject")} style={{ flex: 1 }} />
            <Button title="Approve" onPress={() => setMode("approve")} style={{ flex: 1 }} />
          </View>
        )}
        {!!mode && (
          <View style={{ flexDirection: "row", gap: 10 }}>
            <Button title="Back" variant="ghost" onPress={() => { setMode(""); setErr(""); }} style={{ flex: 1 }} />
            <Button title={mode === "approve" ? "Approve" : "Reject"} variant={mode === "approve" ? "primary" : "danger"} onPress={act} loading={busy} style={{ flex: 1 }} />
          </View>
        )}
        {!mode && <Button title="Close" variant="ghost" onPress={onClose} />}
      </View>
    </Sheet>
  );
}

/** New encashment on behalf of an employee, with a live quote (available days, per-day amount). */
function NewSheet({ leaveTypes, onClose, onSaved }) {
  const [form, setForm] = useState({ employeeId: "", leaveTypeId: "", year: thisYear(), days: "", remarks: "" });
  const [errors, setErrors] = useState({});
  const [quote, setQuote] = useState(null);
  const [quoting, setQuoting] = useState(false);
  const [quoteErr, setQuoteErr] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const emps = useData(() => get("/Lookups/employees", { activeOnly: true }), []);
  const empOptions = useMemo(() => (Array.isArray(emps.data) ? emps.data : []).map((e) => ({ value: e.employeeId, label: `${e.fullName} (${e.employeeCode})` })), [emps.data]);
  const encashable = leaveTypes.filter((t) => t.encashment);
  const set = (k) => (v) => setForm((f) => ({ ...f, [k]: v }));

  useEffect(() => {
    if (!form.leaveTypeId || !form.year || !form.employeeId) { setQuote(null); setQuoteErr(""); return undefined; }
    let alive = true;
    setQuoting(true);
    const t = setTimeout(() => {
      get("/Leave/encashments/quote", { employeeId: form.employeeId, leaveTypeId: form.leaveTypeId, year: form.year, days: Number(form.days) > 0 ? form.days : undefined })
        .then((r) => { if (alive) { setQuote(check(r)); setQuoteErr(""); } })
        .catch((e) => { if (alive) { setQuote(null); setQuoteErr(e.message || "Could not get a quote."); } })
        .finally(() => { if (alive) setQuoting(false); });
    }, 350);
    return () => { alive = false; clearTimeout(t); };
  }, [form.employeeId, form.leaveTypeId, form.year, form.days]);

  const days = Number(form.days) || 0;
  const amount = quote ? (quote.amount && days > 0 ? quote.amount : Number(quote.perDayAmount || 0) * days) : 0;

  const submit = async () => {
    const e = {};
    const d = Number(form.days);
    if (!form.employeeId) e.employeeId = "Choose an employee.";
    if (!form.leaveTypeId) e.leaveTypeId = "Choose a leave type.";
    if (!(d > 0)) e.days = "Enter the number of days.";
    else if (quote && d > Number(quote.available)) e.days = `Only ${num(quote.available, 1)} day(s) available.`;
    setErrors(e);
    if (Object.keys(e).length) return;
    setBusy(true); setErr("");
    try {
      check(await post("/Leave/encashments", { employeeId: form.employeeId, leaveTypeId: form.leaveTypeId, year: Number(form.year), days: d, remarks: form.remarks.trim() || null }));
      onSaved();
    } catch (x) { setErr(x.message); } finally { setBusy(false); }
  };

  return (
    <Sheet visible onClose={onClose} title="New leave encashment">
      {encashable.length === 0 && <ErrorBox message="No leave type allows encashment. Turn it on under Organization Setup → Leave Types." />}
      {!!emps.error && <ErrorBox message={emps.error} onRetry={emps.reload} />}
      <SelectRow label="Employee" value={form.employeeId} onChange={set("employeeId")} placeholder={emps.loading ? "Loading…" : "Choose employee"} options={empOptions} search />
      {!!errors.employeeId && <Text style={[s.error, { marginTop: -6, marginBottom: 8 }]}>{errors.employeeId}</Text>}
      <SelectRow label="Leave type" value={form.leaveTypeId} onChange={set("leaveTypeId")} placeholder="Choose type" options={encashable.map((t) => ({ value: t.id, label: t.name }))} />
      {!!errors.leaveTypeId && <Text style={[s.error, { marginTop: -6, marginBottom: 8 }]}>{errors.leaveTypeId}</Text>}
      <Text style={s.label}>Balance year</Text>
      <Chips options={years(2, 0).map((y) => [y, String(y)])} value={Number(form.year)} onChange={set("year")} />
      <Field label="Days to encash" value={form.days} onChangeText={set("days")} keyboardType="decimal-pad" error={errors.days} />
      <Field label="Remarks" value={form.remarks} onChangeText={set("remarks")} placeholder="Optional" multiline maxLength={500} />

      {(quote || quoting || quoteErr) && (
        <View style={{ backgroundColor: C.accentSoft, borderRadius: 12, padding: 12, marginBottom: 12 }}>
          {quoting && !quote ? <Text style={s.muted}>Working it out…</Text> : quoteErr ? <Text style={{ color: C.red }}>{quoteErr}</Text> : (
            <>
              <Row label="Available" value={`${num(quote.available, 1)} days`} />
              <Row label="Per-day amount" value={money(quote.perDayAmount)} />
              <Row label="Estimated amount" value={money(amount)} strong />
            </>
          )}
        </View>
      )}
      {!!err && <ErrorBox message={err} />}
      <View style={{ flexDirection: "row", gap: 10 }}>
        <Button title="Cancel" variant="ghost" onPress={onClose} style={{ flex: 1 }} />
        <Button title="Submit" onPress={submit} loading={busy} disabled={quoting} style={{ flex: 1 }} />
      </View>
    </Sheet>
  );
}
