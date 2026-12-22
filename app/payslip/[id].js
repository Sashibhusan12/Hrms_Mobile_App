import React, { useLayoutEffect, useState } from "react";
import { Text } from "react-native";
import { Alert } from "../../src/components/AlertHost";
import { useLocalSearchParams, useNavigation } from "expo-router";
import * as Print from "expo-print";
import * as Sharing from "expo-sharing";
import { api } from "../../src/lib/api";
import { formatDate, monthName, money } from "../../src/lib/format";
import { Button, C, Card, ErrorBox, Loading, Row, Screen, s, useLoad } from "../../src/components/ui";

const esc = (v) => String(v ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

/** A one-page A4 payslip, like the website's printout. */
function payslipHtml(p) {
  const rows = (list) => list.map((x) => `<tr><td>${esc(x.componentName)}</td><td class="r">${esc(money(x.amount))}</td></tr>`).join("");
  const co = p.company || {}, e = p.employee || {};
  return `<html><head><meta charset="utf-8"><style>
    body{font-family:sans-serif;color:#10241f;margin:28px;font-size:12px} h1{font-size:20px;margin:0} .muted{color:#52625d}
    table{width:100%;border-collapse:collapse;margin-top:10px} td,th{padding:6px 8px;border-bottom:1px solid #dde6e1;text-align:left} .r{text-align:right}
    th{background:#0f3d33;color:#fff} .grid{display:flex;gap:16px} .grid>div{flex:1} .net{margin-top:16px;padding:12px;background:#e3efe9;font-size:16px;font-weight:bold;display:flex;justify-content:space-between}
  </style></head><body>
    ${co.logo ? `<img src="${co.logo}" style="height:44px;float:right">` : ""}
    <h1>${esc(co.legalName || co.name)}</h1><div class="muted">${esc(co.address)}</div>
    <h2 style="font-size:15px;margin:18px 0 6px">Payslip for ${esc(monthName(p.year, p.month))}</h2>
    <table><tr><td>Employee</td><td>${esc(e.fullName)} (${esc(e.employeeCode)})</td><td>Department</td><td>${esc(e.departmentName)}</td></tr>
    <tr><td>Designation</td><td>${esc(e.designationName)}</td><td>Joined</td><td>${esc(formatDate(e.joiningDate))}</td></tr>
    <tr><td>Bank</td><td>${esc(e.bankName)} ${esc(e.accountNumber)}</td><td>Paid days</td><td>${esc(p.paidDays)} of ${esc(p.daysInMonth)} (unpaid ${esc(p.lopDays)})</td></tr></table>
    <div class="grid"><div><table><tr><th>Earnings</th><th class="r">Amount</th></tr>${rows(p.earnings || [])}<tr><td><b>Gross</b></td><td class="r"><b>${esc(money(p.gross))}</b></td></tr></table></div>
    <div><table><tr><th>Deductions</th><th class="r">Amount</th></tr>${rows(p.deductions || [])}<tr><td><b>Total</b></td><td class="r"><b>${esc(money(p.totalDeductions))}</b></td></tr></table></div></div>
    <div class="net"><span>Net pay</span><span>${esc(money(p.net))}</span></div>
    <p class="muted" style="margin-top:24px">This is a computer-generated payslip.</p></body></html>`;
}

export default function Payslip() {
  const { id } = useLocalSearchParams();
  const nav = useNavigation();
  const { data: p, error, loading, reload } = useLoad(() => api.payslip(id), [id]);
  const [busy, setBusy] = useState(false);
  useLayoutEffect(() => { if (p) nav.setOptions({ title: monthName(p.year, p.month) }); }, [nav, p]);

  const share = async () => {
    setBusy(true);
    try {
      const { uri } = await Print.printToFileAsync({ html: payslipHtml(p) });
      if (await Sharing.isAvailableAsync()) await Sharing.shareAsync(uri, { mimeType: "application/pdf", dialogTitle: "Save or share the payslip" });
      else Alert.alert("PDF ready", "Sharing isn't available on this phone.");
    } catch (e) { Alert.alert("Couldn't make the PDF", e.message); }
    finally { setBusy(false); }
  };

  if (loading && !p) return <Loading />;
  if (error) return <Screen><ErrorBox message={error} onRetry={reload} /></Screen>;
  return (
    <Screen>
      <Card>
        <Text style={s.muted}>Net pay</Text>
        <Text style={{ fontSize: 30, fontWeight: "800", color: C.brand, marginBottom: 6 }}>{money(p.net)}</Text>
        <Row label="Paid days" value={`${p.paidDays} of ${p.daysInMonth}`} />
        {p.lopDays > 0 && <Row label="Unpaid days" value={String(p.lopDays)} />}
        {p.runStatus !== "Locked" && <Text style={{ color: C.amber, fontWeight: "700", marginTop: 6 }}>Draft, not final</Text>}
      </Card>
      <Card title="Earnings">
        {(p.earnings || []).map((x) => <Row key={x.componentName} label={x.componentName} value={money(x.amount)} />)}
        <Row label="Gross" value={money(p.gross)} strong />
      </Card>
      <Card title="Deductions">
        {(p.deductions || []).length === 0 && <Text style={s.muted}>No deductions.</Text>}
        {(p.deductions || []).map((x) => <Row key={x.componentName} label={x.componentName} value={money(x.amount)} />)}
        <Row label="Total deductions" value={money(p.totalDeductions)} strong />
      </Card>
      <Button title="Save or share as PDF" onPress={share} loading={busy} />
    </Screen>
  );
}
