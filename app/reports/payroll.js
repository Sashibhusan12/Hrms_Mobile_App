import React, { useEffect, useMemo, useState } from "react";
import { Text, View } from "react-native";
import { get } from "../../src/lib/api";
import { money } from "../../src/lib/format";
import { Badge, Button, C, Card, Empty, ErrorBox, Loading, Row, Screen, s, Tap } from "../../src/components/ui";
import { SearchBox, Sheet } from "../../src/components/kit";
import { ExportBar, MONTHS, MoreButton, num, Pairs, SelectRow, shareCsv, sharePdf, Stats, thisYear, toneOf, useData, useSlice, years } from "../../src/screens/reports/common";

/** Reports → Payroll register: component-wise pay for one payroll run, with totals. Like the website. */
const runLabel = (r) => `${MONTHS[(r.month || 1) - 1]} ${r.year}`;

export default function PayrollReport() {
  const [year, setYear] = useState(thisYear());
  const [runId, setRunId] = useState("");
  const [search, setSearch] = useState("");
  const [open, setOpen] = useState(null);

  const runs = useData(() => get("/Payroll/runs", { year }), [year]);
  const runList = useMemo(() => (Array.isArray(runs.data) ? runs.data : runs.data?.data || []), [runs.data]);
  // Like the website: pick the most recent run of the year.
  useEffect(() => {
    if (!runList.length) { setRunId(""); return; }
    setRunId((cur) => (runList.some((r) => r.payrollRunId === cur) ? cur : runList[0].payrollRunId));
  }, [runList]);

  const reg = useData(() => get(`/Payroll/runs/${runId}/register`), [runId], { skip: !runId });
  const data = runId ? reg.data : null;
  const components = useMemo(() => data?.components || [], [data]);
  const rows = useMemo(() => data?.rows || [], [data]);
  const earnings = components.filter((c) => !/deduct/i.test(c.type));
  const deductions = components.filter((c) => /deduct/i.test(c.type));
  const t = data?.totals || {};
  const run = data?.run || runList.find((r) => r.payrollRunId === runId);

  const shownRows = useMemo(() => {
    const q = search.toLowerCase();
    return rows.filter((r) => !q || `${r.fullName} ${r.employeeCode}`.toLowerCase().includes(q));
  }, [rows, search]);
  const slice = useSlice(shownRows);

  const file = `payroll-register-${run?.year}-${String(run?.month).padStart(2, "0")}`;
  const csv = [
    { header: "Code", value: (r) => r.employeeCode },
    { header: "Name", value: (r) => r.fullName },
    { header: "Department", value: (r) => r.departmentName },
    { header: "Paid Days", value: (r) => r.paidDays },
    { header: "LOP Days", value: (r) => r.lopDays },
    ...earnings.map((c) => ({ header: c.name, value: (r) => r.amounts?.[c.name] ?? 0 })),
    { header: "Gross", value: (r) => r.gross },
    ...deductions.map((c) => ({ header: c.name, value: (r) => r.amounts?.[c.name] ?? 0 })),
    { header: "Deductions", value: (r) => r.deductions },
    { header: "Net", value: (r) => r.net },
  ];
  const amt = (c) => ({ header: c.name, right: true, value: (r) => (r.amounts?.[c.name] ? money(r.amounts[c.name]) : "—") });
  const pdf = [
    { header: "Employee", value: (r) => `${r.fullName} (${r.employeeCode})` },
    { header: "Department", value: (r) => r.departmentName || "" },
    { header: "Paid days", value: (r) => num(r.paidDays), right: true },
    { header: "LOP", value: (r) => num(r.lopDays), right: true },
    ...earnings.map(amt),
    { header: "Gross", value: (r) => money(r.gross), right: true },
    ...deductions.map(amt),
    { header: "Deductions", value: (r) => money(r.deductions), right: true },
    { header: "Net pay", value: (r) => money(r.net), right: true },
  ];
  const footer = ["Total", "", "", "", ...earnings.map((c) => money(t.amounts?.[c.name])), money(t.gross), ...deductions.map((c) => money(t.amounts?.[c.name])), money(t.deductions), money(t.net)];

  const loading = runs.loading || reg.loading;
  return (
    <Screen onRefresh={() => { runs.reload(); if (runId) reg.reload(); }} refreshing={loading && !!runs.data}>
      <View style={{ flexDirection: "row", gap: 10 }}>
        <View style={{ flex: 1 }}>
          <SelectRow label="Year" value={year} placeholder={null} onChange={(v) => setYear(Number(v) || thisYear())} options={years(4, 0).map((y) => ({ value: y, label: String(y) }))} />
        </View>
        <View style={{ flex: 1.6 }}>
          <SelectRow label="Payroll run" value={runId} placeholder={runList.length ? null : "No runs this year"} disabled={!runList.length} onChange={setRunId}
            options={runList.map((r) => ({ value: r.payrollRunId, label: `${runLabel(r)} · ${r.status}` }))} />
        </View>
      </View>

      <ExportBar disabled={!rows.length || loading}
        onCsv={() => shareCsv(file, csv, rows)}
        onPdf={() => sharePdf({ name: file, title: "Payroll register", subtitle: run ? `${runLabel(run)} · ${run.status} · ${rows.length} employees` : "", columns: pdf, rows, footer })} />

      {!!runs.error && <ErrorBox message={runs.error} onRetry={runs.reload} />}
      {!!reg.error && <ErrorBox message={reg.error} onRetry={reg.reload} />}
      {runs.loading && !runs.data ? <Loading /> : !runList.length ? (
        <Card><Empty text={`No payroll runs in ${year}.`} /></Card>
      ) : reg.loading && !reg.data ? <Loading /> : (
        <>
          {!!run && (
            <Card title={runLabel(run)} right={<Badge label={run.status} tone={toneOf(run.status)} />}>
              <Stats items={[
                { label: "Gross", value: money(t.gross), tone: "blue" },
                { label: "Deductions", value: money(t.deductions), tone: "red" },
                { label: "Net pay", value: money(t.net), tone: "green" },
              ]} />
              {earnings.map((c) => <Row key={c.name} label={c.name} value={money(t.amounts?.[c.name])} />)}
              {deductions.length > 0 && <View style={s.divider} />}
              {deductions.map((c) => <Row key={c.name} label={`${c.name} (deduction)`} value={money(t.amounts?.[c.name])} />)}
            </Card>
          )}
          <Card title={`${rows.length} employee${rows.length === 1 ? "" : "s"}`}>
            {rows.length > 8 && <SearchBox value={search} onChange={setSearch} placeholder="Find an employee" delay={200} />}
            {shownRows.length === 0 && <Empty text="This run has no payslips." />}
            {slice.shown.map((r, i) => (
              <Tap key={r.employeeCode || i} onPress={() => setOpen(r)} accessibilityRole="button" accessibilityLabel={`Pay details for ${r.fullName}`}
                style={{ paddingVertical: 10, borderTopWidth: i ? 1 : 0, borderTopColor: C.line }}>
                <View style={{ flexDirection: "row", alignItems: "center" }}>
                  <View style={{ flex: 1, paddingRight: 8 }}>
                    <Text style={[s.body, { fontWeight: "700" }]}>{r.fullName}</Text>
                    <Text style={s.muted}>{r.employeeCode}{r.departmentName ? ` · ${r.departmentName}` : ""}</Text>
                  </View>
                  <View style={{ alignItems: "flex-end" }}>
                    <Text style={{ fontSize: 17, fontWeight: "800", color: C.accent }}>{money(r.net)}</Text>
                    <Text style={{ fontSize: 11.5, color: C.ink2 }}>net pay</Text>
                  </View>
                </View>
                <Pairs items={[["Paid days", num(r.paidDays)], ["LOP", num(r.lopDays), Number(r.lopDays) > 0], ["Gross", money(r.gross)], ["Deductions", money(r.deductions)]]} />
              </Tap>
            ))}
            <MoreButton slice={slice} />
          </Card>
        </>
      )}

      <Sheet visible={!!open} onClose={() => setOpen(null)} title={open?.fullName} subtitle={open ? `${open.employeeCode}${open.departmentName ? ` · ${open.departmentName}` : ""}` : ""}>
        {open && (
          <>
            <Row label="Paid days" value={num(open.paidDays)} />
            <Row label="Loss of pay days" value={num(open.lopDays)} />
            <View style={s.divider} />
            {earnings.map((c) => <Row key={c.name} label={c.name} value={open.amounts?.[c.name] ? money(open.amounts[c.name]) : "—"} />)}
            <Row label="Gross" value={money(open.gross)} strong />
            <View style={s.divider} />
            {deductions.map((c) => <Row key={c.name} label={c.name} value={open.amounts?.[c.name] ? money(open.amounts[c.name]) : "—"} />)}
            <Row label="Deductions" value={money(open.deductions)} strong />
            <View style={s.divider} />
            <Row label="Net pay" value={money(open.net)} strong />
            <Button title="Close" variant="ghost" onPress={() => setOpen(null)} style={{ marginTop: 12 }} />
          </>
        )}
      </Sheet>
    </Screen>
  );
}
