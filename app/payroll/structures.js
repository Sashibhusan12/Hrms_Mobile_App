import React, { useEffect, useMemo, useState } from "react";
import { Text, TextInput, View } from "react-native";
import { Alert } from "../../src/components/AlertHost";
import { Ionicons } from "@expo/vector-icons";
import { DateTimePickerAndroid } from "@react-native-community/datetimepicker";
import { api, get, post } from "../../src/lib/api";
import { formatDate, fromIso, money, plural, toIso } from "../../src/lib/format";
import { Badge, Button, C, Card, Empty, ErrorBox, Field, Loading, Screen, s, Tap, useLoad } from "../../src/components/ui";
import { SearchBox, Sheet } from "../../src/components/kit";
import { buildRows, isDeduction, isPercentage, recompute, totals } from "../../src/screens/payroll/salaryMath";
import { Picker, Stats } from "../../src/screens/payroll/bits";
import { shareCsv } from "../../src/screens/payroll/share";

/** Salary structures, like the website's Payroll → Salary Structures page. */
const firstOfMonth = () => `${toIso(new Date()).slice(0, 8)}01`;

export default function SalaryStructures() {
  const [query, setQuery] = useState("");
  const [departmentId, setDepartmentId] = useState("");
  const [editing, setEditing] = useState(null);
  const [exporting, setExporting] = useState(false);

  const masters = useLoad(() => api.masters(), []);
  const list = useLoad(() => get("/Payroll/structures", { search: query, departmentId }), [query, departmentId]);

  const rows = useMemo(() => list.data || [], [list.data]);
  const components = useMemo(() => masters.data?.salaryComponents || [], [masters.data]);
  const departments = useMemo(() => [["", "All departments"], ...(masters.data?.departments || []).map((d) => [d.id, d.name])], [masters.data]);

  const stats = useMemo(() => {
    const withSalary = rows.filter((r) => r.salaryStructureId);
    return {
      total: rows.length,
      configured: withSalary.length,
      missing: rows.length - withSalary.length,
      gross: withSalary.reduce((sum, r) => sum + (Number(r.monthlyGross) || 0), 0),
    };
  }, [rows]);

  const download = async () => {
    setExporting(true);
    try {
      await shareCsv("salary-structures", [
        { header: "Code", value: (r) => r.employeeCode },
        { header: "Name", value: (r) => r.fullName },
        { header: "Department", value: (r) => r.departmentName },
        { header: "Designation", value: (r) => r.designationName },
        { header: "Effective From", value: (r) => r.effectiveFrom?.slice(0, 10) },
        { header: "Monthly Gross", value: (r) => r.monthlyGross },
        { header: "Monthly Deductions", value: (r) => r.monthlyDeductions },
        { header: "Monthly Net", value: (r) => r.monthlyNet },
      ], rows);
    } catch (e) { Alert.alert("Could not export", e.message); } finally { setExporting(false); }
  };

  return (
    <Screen onRefresh={list.reload} refreshing={list.loading && !!list.data}>
      <Text style={[s.muted, { marginBottom: 12 }]}>Each save makes a new version from the date you choose. Payroll uses the version in force for the month.</Text>
      <Stats items={[
        { icon: "people-outline", label: "Employees", value: String(stats.total), hint: `${stats.configured} with salary set` },
        { icon: "alert-circle-outline", label: "Salary not set", value: String(stats.missing), hint: "Left out of payroll runs", color: C.amber },
        { icon: "wallet-outline", label: "Monthly gross (all)", value: money(stats.gross) },
      ]} />

      <SearchBox value={query} onChange={setQuery} placeholder="Name or employee code" />
      <Picker label="Department" value={departmentId} options={departments} onChange={setDepartmentId} />
      <Button title="Export CSV" variant="ghost" small icon={<Ionicons name="download-outline" size={16} color={C.accent} />}
        onPress={download} loading={exporting} disabled={!rows.length} style={{ alignSelf: "flex-start", marginBottom: 12 }} />

      {!!list.error && <ErrorBox message={list.error} onRetry={list.reload} />}
      {!!masters.error && <ErrorBox message={masters.error} onRetry={masters.reload} />}
      {list.loading && !list.data && <Loading />}
      {!!list.data && (
        <Card title={plural(rows.length, "employee")}>
          {rows.length === 0 && <Empty text="No employees match these filters." />}
          {rows.map((r, i) => {
            const set = !!r.salaryStructureId;
            return (
              <Tap key={r.employeeId} onPress={() => setEditing(r)} accessibilityRole="button" accessibilityLabel={`${set ? "Revise" : "Set salary"} for ${r.fullName}`}
                style={({ pressed }) => ({ paddingVertical: 11, borderTopWidth: i ? 1 : 0, borderTopColor: C.line, opacity: pressed ? 0.7 : 1 })}>
                <View style={{ flexDirection: "row", alignItems: "center" }}>
                  <View style={{ flex: 1, paddingRight: 10 }}>
                    <Text style={[s.body, { fontWeight: "600" }]}>{r.fullName} <Text style={s.muted}>{r.employeeCode}</Text></Text>
                    <Text style={s.muted} numberOfLines={1}>{[r.departmentName, r.designationName].filter(Boolean).join(" · ") || "—"}</Text>
                    {set ? (
                      <Text style={s.muted}>From {formatDate(r.effectiveFrom)} · gross {money(r.monthlyGross)} · deductions {money(r.monthlyDeductions)}</Text>
                    ) : null}
                  </View>
                  <View style={{ alignItems: "flex-end", gap: 4 }}>
                    {set ? <Text style={[s.body, { fontWeight: "800" }]}>{money(r.monthlyNet)}</Text> : <Badge label="Not set" tone="amber" />}
                    <Text style={{ color: C.accent, fontWeight: "700", fontSize: 13 }}>{set ? "Revise" : "Set salary"}</Text>
                  </View>
                </View>
              </Tap>
            );
          })}
        </Card>
      )}

      <StructureSheet employee={editing} components={components} onClose={() => setEditing(null)}
        onSaved={(name) => { setEditing(null); list.reload(); Alert.alert("Saved", `Salary saved for ${name}.`); }} />
    </Screen>
  );
}

function Lines({ title, rows, onChange }) {
  return (
    <View style={{ marginBottom: 12 }}>
      <Text style={[s.label, { marginBottom: 4 }]}>{title}</Text>
      {rows.length === 0 && <Text style={s.muted}>No {title.toLowerCase()} components set up.</Text>}
      {rows.map((r) => (
        <View key={r.salaryComponentId} style={{ flexDirection: "row", alignItems: "center", paddingVertical: 6, gap: 10 }}>
          <View style={{ flex: 1 }}>
            <Text style={s.body}>{r.name}</Text>
            <Text style={[s.muted, { fontSize: 12.5 }]}>{r.code}{isPercentage(r) && r.percentage ? ` · ${r.percentage}% of basic` : ""}</Text>
          </View>
          <TextInput value={r.amount} onChangeText={(v) => onChange(r.salaryComponentId, v.replace(/[^0-9.]/g, ""))}
            keyboardType="decimal-pad" accessibilityLabel={`${r.name} monthly amount`} placeholder="0" placeholderTextColor="#94a39e" selectionColor={C.accent}
            style={[s.input, { width: 120, textAlign: "right", paddingVertical: 8 }]} />
        </View>
      ))}
    </View>
  );
}

/** Make a new salary-structure version for one employee (the website's SalaryStructureModal). */
function StructureSheet({ employee, components, onClose, onSaved }) {
  const [loading, setLoading] = useState(true);
  const [history, setHistory] = useState([]);
  const [rows, setRows] = useState([]);
  const [effectiveFrom, setEffectiveFrom] = useState(firstOfMonth());
  const [remarks, setRemarks] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!employee) return undefined;
    let alive = true;
    setLoading(true);
    setError("");
    get(`/Payroll/structures/employee/${employee.employeeId}`)
      .then((res) => {
        if (!alive) return;
        setHistory(res?.history || []);
        setRows(buildRows(components, res?.current));
        setEffectiveFrom(firstOfMonth());
        setRemarks("");
      })
      .catch((e) => {
        if (!alive) return;
        setError(e.message);
        setHistory([]);
        setRows(buildRows(components, null));
      })
      .finally(() => alive && setLoading(false));
    return () => { alive = false; };
  }, [employee, components]);

  const t = useMemo(() => totals(rows), [rows]);
  const earnings = rows.filter((r) => !isDeduction(r));
  const deductions = rows.filter(isDeduction);

  const change = (id, value) =>
    setRows((prev) => recompute(prev.map((r) => (r.salaryComponentId === id ? { ...r, amount: value, touched: true } : r))));

  const pickDate = () => DateTimePickerAndroid.open({
    value: effectiveFrom ? fromIso(effectiveFrom) : new Date(), mode: "date",
    onChange: (e, d) => { if (e.type === "set" && d) setEffectiveFrom(toIso(d)); },
  });

  const save = async () => {
    if (!effectiveFrom) return setError("Choose an effective-from date.");
    if (rows.some((r) => Number(r.amount) < 0)) return setError("Amounts cannot be negative.");
    if (t.gross <= 0) return setError("Enter at least one earning amount.");
    if (t.net < 0) return setError("Deductions cannot be more than gross pay.");
    setError("");
    setSaving(true);
    try {
      await post("/Payroll/structures", {
        employeeId: employee.employeeId,
        effectiveFrom,
        remarks,
        lines: rows.filter((r) => Number(r.amount) > 0).map((r) => ({ salaryComponentId: r.salaryComponentId, monthlyAmount: Number(r.amount) })),
      });
      onSaved?.(employee.fullName);
    } catch (e) { setError(e.message); } finally { setSaving(false); }
  };

  return (
    <Sheet visible={!!employee} onClose={onClose} title={employee ? `Salary: ${employee.fullName}` : ""} subtitle={employee?.employeeCode}>
      {loading ? <Loading rows={2} /> : components.length === 0 && rows.length === 0 ? (
        <Empty text="No active salary components. Add them in Organization setup → Salary components." />
      ) : (
        <>
          <Text style={s.label}>Effective from</Text>
          <Tap onPress={pickDate} accessibilityRole="button" accessibilityLabel={`Effective from ${formatDate(effectiveFrom)}`}
            style={[s.input, { flexDirection: "row", alignItems: "center", marginBottom: 14 }]}>
            <Ionicons name="calendar-outline" size={18} color={C.accent} />
            <Text style={[s.body, { marginLeft: 8 }]}>{formatDate(effectiveFrom)}</Text>
          </Tap>
          <Field label="Remarks" value={remarks} onChangeText={setRemarks} placeholder="e.g. Annual revision" maxLength={500} />

          <Lines title="Earnings" rows={earnings} onChange={change} />
          <Lines title="Deductions" rows={deductions} onChange={change} />

          <View style={{ backgroundColor: C.accentSoft, borderRadius: 14, padding: 12, marginBottom: 12 }}>
            <Total label="Monthly gross" value={money(t.gross)} />
            <Total label="Deductions" value={money(t.deductions)} />
            <Total label="Monthly net" value={money(t.net)} strong />
            <Text style={[s.muted, { fontSize: 12.5, marginTop: 4 }]}>Annual CTC (gross × 12): {money(t.gross * 12)}</Text>
          </View>

          {history.length > 0 && (
            <View style={{ marginBottom: 12 }}>
              <Text style={s.label}>History</Text>
              {history.map((h, i) => (
                <View key={h.salaryStructureId} style={{ flexDirection: "row", alignItems: "center", paddingVertical: 7, borderTopWidth: i ? 1 : 0, borderTopColor: C.line }}>
                  <View style={{ flex: 1 }}>
                    <Text style={s.body}>{formatDate(h.effectiveFrom)}</Text>
                    <Text style={s.muted}>Gross {money(h.monthlyGross)} · net {money(h.monthlyNet)}</Text>
                  </View>
                  <Badge label={h.isActive ? "Active" : "Superseded"} tone={h.isActive ? "green" : "gray"} />
                </View>
              ))}
            </View>
          )}
        </>
      )}
      {!!error && <ErrorBox message={error} />}
      <View style={{ flexDirection: "row", gap: 10 }}>
        <Button title="Cancel" variant="ghost" onPress={onClose} style={{ flex: 1 }} />
        <Button title="Save new version" onPress={save} loading={saving} disabled={loading} style={{ flex: 1.4 }} />
      </View>
    </Sheet>
  );
}

const Total = ({ label, value, strong }) => (
  <View style={{ flexDirection: "row", justifyContent: "space-between", paddingVertical: 3 }}>
    <Text style={[s.body, strong && { fontWeight: "800" }]}>{label}</Text>
    <Text style={[s.body, { fontWeight: strong ? "800" : "600", color: strong ? C.brand : C.ink }]}>{value}</Text>
  </View>
);
