import React, { useLayoutEffect, useMemo, useState } from "react";
import { Text, View } from "react-native";
import { Alert } from "../../../src/components/AlertHost";
import { router, useLocalSearchParams, useNavigation } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { del, get, post } from "../../../src/lib/api";
import { useSession } from "../../../src/lib/session";
import { monthName, money, plural } from "../../../src/lib/format";
import { Badge, Button, C, Card, Empty, ErrorBox, Loading, Screen, s, Tap, useLoad } from "../../../src/components/ui";
import { SearchBox } from "../../../src/components/kit";
import { formatStamp, RUN_TONE, Stats } from "../../../src/screens/payroll/bits";
import { num, shareCsv, sharePdf } from "../../../src/screens/payroll/share";
import PayrollCheck from "../../../src/screens/payroll/PayrollCheck";

/** One payroll run: totals, the payslip register and the draft actions, like the website's run detail. */
const sum = (rows, key) => rows.reduce((t, r) => t + (Number(r[key]) || 0), 0);

const CONFIRM = {
  lock: (p) => ({
    title: `Lock ${p} payroll?`,
    message: "Locking is final. Payslips become visible to employees, approved leave encashments in this run are marked Paid, and the run can no longer be recalculated or deleted.",
    label: "Lock payroll",
  }),
  reprocess: (p) => ({
    title: `Recalculate ${p}?`,
    message: "All payslips in this draft are rebuilt from current salary structures, attendance and approved leave.",
    label: "Recalculate",
  }),
  delete: (p) => ({
    title: `Delete ${p} draft?`,
    message: "The draft and its payslips are removed. Leave encashments in it become free for the next run.",
    label: "Delete draft",
    destructive: true,
  }),
};

export default function PayrollRunDetail() {
  const { id } = useLocalSearchParams();
  const navigation = useNavigation();
  const { user } = useSession();
  const { data, error, loading, reload } = useLoad(() => get(`/Payroll/runs/${id}`), [id]);
  // Like the website, AI tools are offered only to Admin and HR, and only when switched on.
  const canAi = [2, 3].includes(Number(user?.role));
  const ai = useLoad(() => (canAi ? get("/Ai/status").catch(() => null) : Promise.resolve(null)), [canAi]);
  const aiTools = !!ai.data?.tools;

  const [busy, setBusy] = useState("");
  const [actErr, setActErr] = useState("");
  const [check, setCheck] = useState(null);
  const [search, setSearch] = useState("");

  const run = data?.run;
  const payslips = useMemo(() => data?.payslips || [], [data]);
  const isDraft = run?.status === "Draft";
  const period = run ? monthName(run.year, run.month) : "";

  useLayoutEffect(() => { if (period) navigation.setOptions({ title: period }); }, [navigation, period]);

  const shown = useMemo(() => {
    const q = search.toLowerCase();
    return q ? payslips.filter((r) => `${r.fullName} ${r.employeeCode} ${r.departmentName}`.toLowerCase().includes(q)) : payslips;
  }, [payslips, search]);

  const doAct = async (kind) => {
    setBusy(kind); setActErr("");
    try {
      if (kind === "reprocess") setCheck(null); // it was about the old figures
      if (kind === "lock") {
        await post(`/Payroll/runs/${id}/lock`);
        await reload();
        Alert.alert("Locked", `${period} payroll locked.`);
      } else if (kind === "reprocess") {
        await post("/Payroll/runs/process", { year: run.year, month: run.month });
        await reload();
        Alert.alert("Done", `${period} payroll recalculated.`);
      } else if (kind === "delete") {
        await del(`/Payroll/runs/${id}`);
        Alert.alert("Deleted", `${period} draft deleted.`);
        router.back();
      }
    } catch (e) { setActErr(e.message); } finally { setBusy(""); }
  };

  const confirm = (kind) => {
    const c = CONFIRM[kind](period);
    Alert.alert(c.title, c.message, [
      { text: "Keep", style: "cancel" },
      { text: c.label, style: c.destructive ? "destructive" : "default", onPress: () => doAct(kind) },
    ]);
  };

  const runCheck = async () => {
    setBusy("check"); setActErr("");
    try { setCheck(await post(`/Ai/payroll-check/${id}`, {}, { timeout: 120000 })); }
    catch (e) { setActErr(e.message || "Couldn't check the payroll."); }
    finally { setBusy(""); }
  };

  const fileName = run ? `payroll-${run.year}-${String(run.month).padStart(2, "0")}` : "payroll";
  const exportCsv = async () => {
    setBusy("csv");
    try {
      await shareCsv(fileName, [
        { header: "Code", value: (r) => r.employeeCode },
        { header: "Name", value: (r) => r.fullName },
        { header: "Department", value: (r) => r.departmentName },
        { header: "Designation", value: (r) => r.designationName },
        { header: "Days In Month", value: (r) => r.daysInMonth },
        { header: "LOP Days", value: (r) => r.lopDays },
        { header: "Paid Days", value: (r) => r.paidDays },
        { header: "Gross", value: (r) => r.gross },
        { header: "Deductions", value: (r) => r.deductions },
        { header: "Net", value: (r) => r.net },
      ], payslips);
    } catch (e) { Alert.alert("Could not export", e.message); } finally { setBusy(""); }
  };
  const exportPdf = async () => {
    setBusy("pdf");
    try {
      await sharePdf({
        title: `Payroll register: ${period}`,
        subtitle: `${run.status} · ${plural(payslips.length, "employee")} · processed ${formatStamp(run.processedOn)}${run.lockedOn ? ` · locked ${formatStamp(run.lockedOn)}` : ""}`,
        landscape: true,
        columns: [
          { header: "Code", value: (r) => r.employeeCode },
          { header: "Name", value: (r) => r.fullName },
          { header: "Department", value: (r) => r.departmentName || "—" },
          { header: "Designation", value: (r) => r.designationName || "—" },
          { header: "Paid days", value: (r) => `${num(r.paidDays)} / ${num(r.daysInMonth)}`, right: true },
          { header: "LOP", value: (r) => (Number(r.lopDays) ? num(r.lopDays) : "—"), right: true },
          { header: "Gross", value: (r) => money(r.gross), right: true },
          { header: "Deductions", value: (r) => money(r.deductions), right: true },
          { header: "Net pay", value: (r) => money(r.net), right: true },
        ],
        rows: payslips,
        footer: ["Total", "", "", "", "", "", money(sum(payslips, "gross")), money(sum(payslips, "deductions")), money(sum(payslips, "net"))],
      });
    } catch (e) { Alert.alert("Could not export", e.message); } finally { setBusy(""); }
  };

  if (loading && !data) return <Screen><Loading rows={4} /></Screen>;
  if (error && !data) return <Screen><ErrorBox message={error} onRetry={reload} /></Screen>;
  if (!run) return <Screen><Empty text="Payroll run not found." /></Screen>;

  const icon = (name, color = C.accent) => <Ionicons name={name} size={16} color={color} />;

  return (
    <Screen onRefresh={reload} refreshing={loading}>
      <Card>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 10, marginBottom: 6 }}>
          <Text style={[s.h1, { fontSize: 22, flex: 1 }]}>{period}</Text>
          <Badge label={run.status} tone={RUN_TONE[run.status] || "gray"} />
        </View>
        <Text style={s.muted}>Processed {formatStamp(run.processedOn)}{run.lockedOn ? ` · locked ${formatStamp(run.lockedOn)}` : ""}</Text>
      </Card>

      <Stats items={[
        { icon: "people-outline", label: "Employees", value: String(run.employeeCount ?? payslips.length) },
        { icon: "wallet-outline", label: "Gross", value: money(run.totalGross) },
        { icon: "remove-circle-outline", label: "Deductions", value: money(run.totalDeductions), color: C.red },
        { icon: "cash-outline", label: "Net pay", value: money(run.totalNet), color: C.brand },
      ]} />

      {!!actErr && <ErrorBox message={actErr} />}

      <View style={{ flexDirection: "row", gap: 10, marginBottom: 10 }}>
        <Button title="CSV" variant="ghost" small icon={icon("download-outline")} onPress={exportCsv} loading={busy === "csv"} disabled={!payslips.length || !!busy} style={{ flex: 1 }} />
        <Button title="PDF" variant="ghost" small icon={icon("document-text-outline")} onPress={exportPdf} loading={busy === "pdf"} disabled={!payslips.length || !!busy} style={{ flex: 1 }} />
      </View>

      {isDraft && (
        <View style={{ gap: 10, marginBottom: 14 }}>
          {aiTools && (
            <Button title="Check with AI" variant="gold" icon={icon("sparkles", C.brand)} onPress={runCheck} loading={busy === "check"} disabled={!payslips.length || (!!busy && busy !== "check")} />
          )}
          <View style={{ flexDirection: "row", gap: 10 }}>
            <Button title="Recalculate" variant="soft" icon={icon("refresh", C.brand)} onPress={() => confirm("reprocess")} loading={busy === "reprocess"} disabled={!!busy && busy !== "reprocess"} style={{ flex: 1 }} />
            <Button title="Delete draft" variant="danger" icon={icon("trash-outline", "#fff")} onPress={() => confirm("delete")} loading={busy === "delete"} disabled={!!busy && busy !== "delete"} style={{ flex: 1 }} />
          </View>
          <Button title="Lock payroll" icon={icon("lock-closed", "#fff")} onPress={() => confirm("lock")} loading={busy === "lock"} disabled={!payslips.length || (!!busy && busy !== "lock")} />
        </View>
      )}

      {!!check && <PayrollCheck result={check} />}

      {payslips.length > 8 && <SearchBox value={search} onChange={setSearch} placeholder="Search name, code or department" delay={200} />}

      <Card title={`Payslips (${payslips.length})`}>
        {payslips.length === 0 && <Empty text="No employees had a salary structure for this month." />}
        {payslips.length > 0 && shown.length === 0 && <Empty text="No payslips match." />}
        {shown.map((r, i) => (
          <Tap key={r.payslipId} onPress={() => router.push(`/payslip/${r.payslipId}`)} accessibilityRole="button" accessibilityLabel={`Payslip for ${r.fullName}`}
            style={({ pressed }) => ({ paddingVertical: 11, borderTopWidth: i ? 1 : 0, borderTopColor: C.line, opacity: pressed ? 0.7 : 1 })}>
            <View style={{ flexDirection: "row", alignItems: "center" }}>
              <View style={{ flex: 1, paddingRight: 10 }}>
                <Text style={[s.body, { fontWeight: "600" }]}>{r.fullName} <Text style={s.muted}>{r.employeeCode}</Text></Text>
                <Text style={s.muted} numberOfLines={1}>{[r.departmentName, r.designationName].filter(Boolean).join(" · ") || "—"}</Text>
                <Text style={s.muted}>
                  Paid {num(r.paidDays)} / {num(r.daysInMonth)} days{Number(r.lopDays) ? ` · LOP ${num(r.lopDays)}` : ""} · gross {money(r.gross)} · deductions {money(r.deductions)}
                </Text>
              </View>
              <View style={{ alignItems: "flex-end" }}>
                <Text style={[s.body, { fontWeight: "800" }]}>{money(r.net)}</Text>
                <Text style={{ color: C.accent, fontWeight: "700", fontSize: 13 }}>Payslip</Text>
              </View>
            </View>
          </Tap>
        ))}
        {payslips.length > 0 && (
          <View style={{ borderTopWidth: 2, borderTopColor: C.line, marginTop: 4, paddingTop: 8 }}>
            <Tot label="Total gross" value={money(sum(payslips, "gross"))} />
            <Tot label="Total deductions" value={money(sum(payslips, "deductions"))} />
            <Tot label="Total net pay" value={money(sum(payslips, "net"))} strong />
          </View>
        )}
      </Card>
    </Screen>
  );
}

const Tot = ({ label, value, strong }) => (
  <View style={{ flexDirection: "row", justifyContent: "space-between", paddingVertical: 3 }}>
    <Text style={[s.body, strong && { fontWeight: "800" }]}>{label}</Text>
    <Text style={[s.body, { fontWeight: strong ? "800" : "600" }]}>{value}</Text>
  </View>
);
