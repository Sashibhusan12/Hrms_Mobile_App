import React, { useMemo, useState } from "react";
import { Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { get, post, put } from "../../src/lib/api";
import { Button, C, Card, Empty, ErrorBox, Field, Loading, Row, Screen, s, SwitchRow, Tap } from "../../src/components/ui";
import { SearchBox, Sheet } from "../../src/components/kit";
import { ExportBar, MoreButton, num, SelectRow, shareCsv, sharePdf, thisYear, toOptions, useData, useMasters, useSlice, years } from "../../src/screens/reports/common";

/** Leave → Balances: available / total days per employee and leave type. Tap one to change it. */
export default function LeaveBalances() {
  const [year, setYear] = useState(thisYear());
  const [search, setSearch] = useState("");
  const [departmentId, setDepartmentId] = useState("");
  const [adjust, setAdjust] = useState(null); // { employee, balance }
  const [allocate, setAllocate] = useState(false);
  const masters = useMasters();
  const res = useData(() => get("/Leave/balances", { year, search, departmentId }), [year, search, departmentId]);
  const rows = useMemo(() => (Array.isArray(res.data) ? res.data : res.data?.data || []), [res.data]);
  const slice = useSlice(rows, 25);

  // Leave types present in the answer, else the masters (like the website).
  const types = useMemo(() => {
    const seen = new Map();
    rows.forEach((e) => (e.balances || []).forEach((b) => { if (!seen.has(b.leaveTypeId)) seen.set(b.leaveTypeId, b.leaveTypeName); }));
    if (seen.size === 0) (masters.leaveTypes || []).forEach((t) => seen.set(t.id, t.name));
    return [...seen.entries()].map(([id, name]) => ({ id, name }));
  }, [rows, masters.leaveTypes]);

  const pick = (e, t) => (e.balances || []).find((b) => b.leaveTypeId === t.id) || {};
  const csv = [
    { header: "Employee Code", value: (e) => e.employeeCode },
    { header: "Employee", value: (e) => e.fullName },
    { header: "Department", value: (e) => e.departmentName || "" },
    ...types.flatMap((t) => [
      { header: `${t.name} Allocated`, value: (e) => pick(e, t).allocated ?? 0 },
      { header: `${t.name} Carried Fwd`, value: (e) => pick(e, t).carriedForward ?? 0 },
      { header: `${t.name} Used`, value: (e) => pick(e, t).used ?? 0 },
      { header: `${t.name} Encashed`, value: (e) => pick(e, t).encashed ?? 0 },
      { header: `${t.name} Available`, value: (e) => pick(e, t).available ?? 0 },
    ]),
  ];
  const pdf = [
    { header: "Employee", value: (e) => `${e.fullName} (${e.employeeCode})` },
    { header: "Department", value: (e) => e.departmentName || "" },
    ...types.map((t) => ({ header: `${t.name} (avail / total)`, right: true, value: (e) => {
      const b = pick(e, t);
      if (!b.leaveTypeId) return "—";
      if (!b.leaveBalanceId) return "not allocated";
      return `${num(b.available, 1)} / ${num(Number(b.allocated || 0) + Number(b.carriedForward || 0), 1)}${Number(b.pending) > 0 ? ` (${num(b.pending, 1)} pending)` : ""}`;
    } })),
  ];

  return (
    <Screen onRefresh={res.reload} refreshing={res.loading && !!res.data}>
      <View style={{ flexDirection: "row", gap: 10 }}>
        <View style={{ flex: 1 }}><SelectRow label="Year" value={year} placeholder={null} onChange={(v) => setYear(Number(v) || thisYear())} options={years(4, 1).map((y) => ({ value: y, label: String(y) }))} /></View>
        <View style={{ flex: 1.5 }}><SelectRow label="Department" value={departmentId} onChange={setDepartmentId} placeholder="All departments" options={toOptions(masters.departments)} /></View>
      </View>
      <SearchBox value={search} onChange={setSearch} placeholder="Name or code" />
      <Button title={`Allocate for ${year}`} onPress={() => setAllocate(true)} icon={<Ionicons name="layers-outline" size={18} color="#fff" />} style={{ marginBottom: 10 }} />
      <ExportBar disabled={!rows.length || res.loading}
        onCsv={() => shareCsv(`leave-balances-${year}`, csv, rows)}
        onPdf={() => sharePdf({ name: `leave-balances-${year}`, title: `Leave balances ${year}`, subtitle: `${rows.length} employees · available / total days`, columns: pdf, rows })} />

      {!!res.error && <ErrorBox message={res.error} onRetry={res.reload} />}
      {res.loading && !res.data ? <Loading /> : (
        <>
          <Text style={[s.muted, { marginBottom: 10 }]}>Available / total days. Tap a leave type to change it.</Text>
          {rows.length === 0 && <Card><Empty text="No employees found." /></Card>}
          {slice.shown.map((emp) => (
            <Card key={emp.employeeId}>
              <Text style={[s.body, { fontWeight: "700" }]}>{emp.fullName}</Text>
              <Text style={[s.muted, { marginBottom: 8 }]}>{emp.employeeCode}{emp.departmentName ? ` · ${emp.departmentName}` : ""}</Text>
              <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
                {types.map((t) => {
                  const b = (emp.balances || []).find((x) => x.leaveTypeId === t.id);
                  const editable = !!b?.leaveBalanceId;
                  const total = b ? Number(b.allocated || 0) + Number(b.carriedForward || 0) : 0;
                  const low = editable && Number(b.available) <= 0;
                  return (
                    <Tap key={t.id} disabled={!editable} onPress={() => setAdjust({ employee: emp, balance: b })} accessibilityRole="button"
                      accessibilityLabel={`${t.name}: ${editable ? `${num(b.available, 1)} of ${num(total, 1)} days` : "not allocated"}`}
                      style={{ flexBasis: "47%", flexGrow: 1, borderRadius: 12, borderWidth: 1, borderColor: C.line, backgroundColor: editable ? "#fafcfb" : C.graySoft, padding: 10 }}>
                      <Text style={{ fontSize: 12.5, color: C.ink2, fontWeight: "700" }} numberOfLines={1}>{t.name}</Text>
                      {!b ? <Text style={s.muted}>—</Text> : editable ? (
                        <>
                          <Text style={{ fontSize: 17, fontWeight: "800", color: low ? C.red : C.ink }}>
                            {num(b.available, 1)}<Text style={{ fontSize: 13, color: C.ink2, fontWeight: "600" }}> / {num(total, 1)}</Text>
                          </Text>
                          {Number(b.pending) > 0 && <Text style={{ fontSize: 12, color: C.amber, fontWeight: "600" }}>{num(b.pending, 1)} pending</Text>}
                        </>
                      ) : <Text style={s.muted}>not allocated</Text>}
                    </Tap>
                  );
                })}
              </View>
            </Card>
          ))}
          <MoreButton slice={slice} />
        </>
      )}

      {adjust && <AdjustSheet target={adjust} year={year} onClose={() => setAdjust(null)} onSaved={() => { setAdjust(null); res.reload(); }} />}
      {allocate && <AllocateSheet year={year} leaveTypes={masters.leaveTypes || []} onClose={() => setAllocate(false)} onSaved={res.reload} />}
    </Screen>
  );
}

/** Change allocated / carried forward on one balance. */
function AdjustSheet({ target, year, onClose, onSaved }) {
  const b = target.balance;
  const [form, setForm] = useState({ allocated: String(b.allocated ?? 0), carriedForward: String(b.carriedForward ?? 0) });
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");

  const save = async () => {
    const allocated = Number(form.allocated);
    const carriedForward = Number(form.carriedForward);
    if (form.allocated.trim() === "" || isNaN(allocated) || allocated < 0 || isNaN(carriedForward) || carriedForward < 0) { setErr("Enter numbers of 0 or more."); return; }
    const committed = Number(b.used || 0) + Number(b.encashed || 0);
    if (allocated + carriedForward < committed) { setErr(`The total can't be below used + encashed (${num(committed, 1)}).`); return; }
    setBusy(true); setErr("");
    try {
      await put(`/Leave/balances/${b.leaveBalanceId}`, { allocated, carriedForward });
      onSaved();
    } catch (e) { setErr(e.message); } finally { setBusy(false); }
  };

  return (
    <Sheet visible onClose={onClose} title={b.leaveTypeName} subtitle={`${target.employee.fullName} · ${year}`}>
      <Row label="Used" value={num(b.used, 1)} />
      <Row label="Encashed" value={num(b.encashed, 1)} />
      <Row label="Pending requests" value={num(b.pending, 1)} />
      <Row label="Available now" value={num(b.available, 1)} strong />
      <View style={[s.divider, { marginBottom: 12 }]} />
      <View style={{ flexDirection: "row", gap: 10 }}>
        <View style={{ flex: 1 }}><Field label="Allocated" value={form.allocated} onChangeText={(v) => setForm((f) => ({ ...f, allocated: v }))} keyboardType="decimal-pad" /></View>
        <View style={{ flex: 1 }}><Field label="Carried forward" value={form.carriedForward} onChangeText={(v) => setForm((f) => ({ ...f, carriedForward: v }))} keyboardType="decimal-pad" /></View>
      </View>
      {!!err && <ErrorBox message={err} />}
      <View style={{ flexDirection: "row", gap: 10 }}>
        <Button title="Cancel" variant="ghost" onPress={onClose} style={{ flex: 1 }} />
        <Button title="Save" onPress={save} loading={busy} style={{ flex: 1 }} />
      </View>
    </Sheet>
  );
}

/** Give every active employee each chosen leave type's maximum days for the year. */
function AllocateSheet({ year, leaveTypes, onClose, onSaved }) {
  const [selected, setSelected] = useState(() => new Set(leaveTypes.map((t) => t.id)));
  const [carryForward, setCarryForward] = useState(true);
  const [overwrite, setOverwrite] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [result, setResult] = useState(null);

  const toggle = (id) => setSelected((prev) => { const n = new Set(prev); if (n.has(id)) n.delete(id); else n.add(id); return n; });
  const run = async () => {
    if (selected.size === 0) { setErr("Choose at least one leave type."); return; }
    setBusy(true); setErr("");
    try {
      const r = await post("/Leave/balances/allocate", { year, leaveTypeIds: [...selected], carryForward, overwrite });
      setResult(r || { created: 0, updated: 0 });
      onSaved();
    } catch (e) { setErr(e.message); } finally { setBusy(false); }
  };

  return (
    <Sheet visible onClose={onClose} title={`Allocate leave for ${year}`} subtitle={result ? "" : "Each active employee gets the leave type's maximum days (gender rules apply)."}>
      {result ? (
        <>
          <Text style={[s.body, { marginBottom: 14 }]}>
            <Text style={{ fontWeight: "800" }}>{result.created ?? 0}</Text> balance{result.created === 1 ? "" : "s"} created and <Text style={{ fontWeight: "800" }}>{result.updated ?? 0}</Text> updated for {year}.
          </Text>
          <Button title="Done" onPress={onClose} />
        </>
      ) : (
        <>
          <Text style={s.label}>Leave types</Text>
          {leaveTypes.length === 0 && <Empty text="No leave types yet." />}
          {leaveTypes.map((t) => {
            const on = selected.has(t.id);
            return (
              <Tap key={t.id} onPress={() => toggle(t.id)} accessibilityRole="checkbox" accessibilityState={{ checked: on }}
                style={{ flexDirection: "row", alignItems: "center", paddingVertical: 9 }}>
                <Ionicons name={on ? "checkbox" : "square-outline"} size={22} color={on ? C.accent : C.ink2} />
                <Text style={[s.body, { marginLeft: 10, flex: 1 }]}>{t.name} <Text style={s.muted}>({num(t.maxDays, 1)} days)</Text></Text>
              </Tap>
            );
          })}
          <View style={[s.divider, { marginBottom: 12 }]} />
          <SwitchRow label={`Carry forward unused ${year - 1} balance (types that allow it)`} value={carryForward} onValueChange={setCarryForward} />
          <SwitchRow label="Overwrite this year's existing allocations" value={overwrite} onValueChange={setOverwrite} />
          {!!err && <ErrorBox message={err} />}
          <View style={{ flexDirection: "row", gap: 10 }}>
            <Button title="Cancel" variant="ghost" onPress={onClose} style={{ flex: 1 }} />
            <Button title="Allocate" onPress={run} loading={busy} style={{ flex: 1 }} />
          </View>
        </>
      )}
    </Sheet>
  );
}
