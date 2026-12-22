import React, { useMemo, useState } from "react";
import { Text, View } from "react-native";
import { router } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { get, post } from "../../../src/lib/api";
import { monthName, money, plural } from "../../../src/lib/format";
import { Badge, Button, C, Card, Empty, ErrorBox, Loading, Screen, s, Tap, useLoad } from "../../../src/components/ui";
import { Chips, Sheet } from "../../../src/components/kit";
import { formatStamp, Picker, RUN_TONE } from "../../../src/screens/payroll/bits";

/** Payroll runs, like the website's Payroll → Payroll Runs page. */
const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

const years = (back, forward) => {
  const y = new Date().getFullYear();
  const out = [];
  for (let i = y + forward; i >= y - back; i--) out.push(i);
  return out;
};


export default function PayrollRuns() {
  const [year, setYear] = useState(new Date().getFullYear());
  const [processing, setProcessing] = useState(false);
  const runs = useLoad(() => get("/Payroll/runs", { year }), [year]);
  const rows = runs.data || [];

  return (
    <Screen onRefresh={runs.reload} refreshing={runs.loading && !!runs.data}>
      <Text style={[s.muted, { marginBottom: 12 }]}>Process a month as a draft, check the payslips, then lock it to publish payslips to employees.</Text>
      <Button title="Process payroll" icon={<Ionicons name="play" size={16} color="#fff" />} onPress={() => setProcessing(true)} style={{ marginBottom: 14 }} />
      <Chips options={years(4, 0).map((y) => [y, String(y)])} value={year} onChange={setYear} />

      {!!runs.error && <ErrorBox message={runs.error} onRetry={runs.reload} />}
      {runs.loading && !runs.data && <Loading />}
      {!!runs.data && (
        <Card title={plural(rows.length, "run")}>
          {rows.length === 0 && <Empty text={`No payroll runs in ${year}. Use "Process payroll" to make one.`} />}
          {rows.map((r, i) => (
            <Tap key={r.payrollRunId} onPress={() => router.push(`/payroll/runs/${r.payrollRunId}`)} accessibilityRole="button"
              accessibilityLabel={`${monthName(r.year, r.month)}, ${r.status}`}
              style={({ pressed }) => ({ paddingVertical: 12, borderTopWidth: i ? 1 : 0, borderTopColor: C.line, opacity: pressed ? 0.7 : 1 })}>
              <View style={{ flexDirection: "row", alignItems: "center" }}>
                <View style={{ flex: 1, paddingRight: 10 }}>
                  <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                    <Text style={[s.body, { fontWeight: "700" }]}>{monthName(r.year, r.month)}</Text>
                    <Badge label={r.status} tone={RUN_TONE[r.status] || "gray"} />
                  </View>
                  <Text style={s.muted}>{plural(r.employeeCount || 0, "employee")} · gross {money(r.totalGross)} · deductions {money(r.totalDeductions)}</Text>
                  <Text style={[s.muted, { fontSize: 12.5 }]}>Processed {formatStamp(r.processedOn)}</Text>
                </View>
                <View style={{ alignItems: "flex-end" }}>
                  <Text style={[s.muted, { fontSize: 12 }]}>Net pay</Text>
                  <Text style={[s.body, { fontWeight: "800" }]}>{money(r.totalNet)}</Text>
                </View>
                <Ionicons name="chevron-forward" size={18} color={C.ink2} style={{ marginLeft: 6 }} />
              </View>
            </Tap>
          ))}
        </Card>
      )}

      <ProcessSheet visible={processing} onClose={() => setProcessing(false)}
        onDone={(runId, y) => {
          setProcessing(false);
          if (y !== year) setYear(y); else runs.reload();
          if (runId) router.push(`/payroll/runs/${runId}`);
        }} />
    </Screen>
  );
}

function ProcessSheet({ visible, onClose, onDone }) {
  // Like the website: default to last month, since payroll is usually run after month end.
  const prev = useMemo(() => { const n = new Date(); return new Date(n.getFullYear(), n.getMonth() - 1, 1); }, []);
  const [month, setMonth] = useState(prev.getMonth() + 1);
  const [year, setYear] = useState(prev.getFullYear());
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");

  const run = async () => {
    setBusy(true); setErr("");
    try {
      const res = await post("/Payroll/runs/process", { year: Number(year), month: Number(month) });
      onDone(res?.payrollRunId, Number(year));
    } catch (e) { setErr(e.message); } finally { setBusy(false); }
  };

  return (
    <Sheet visible={visible} onClose={onClose} title="Process payroll">
      <Picker label="Month" value={month} options={MONTHS.map((m, i) => [i + 1, m])} onChange={setMonth} />
      <Text style={s.label}>Year</Text>
      <Chips options={years(3, 0).map((y) => [y, String(y)])} value={year} onChange={setYear} />
      <Text style={[s.muted, { marginBottom: 12 }]}>
        Makes a draft run (or recalculates an existing draft) for every active employee with a salary structure in force.
        Pay is cut by paid days: absent and half days, unpaid leave and days before joining count as loss of pay.
        Days with no attendance marked are not counted as loss of pay. Approved leave encashments are added as an earning.
        Employees see nothing until you lock the run.
      </Text>
      {!!err && <ErrorBox message={err} />}
      <View style={{ flexDirection: "row", gap: 10 }}>
        <Button title="Cancel" variant="ghost" onPress={onClose} style={{ flex: 1 }} />
        <Button title="Process" icon={<Ionicons name="play" size={16} color="#fff" />} onPress={run} loading={busy} style={{ flex: 1 }} />
      </View>
    </Sheet>
  );
}
