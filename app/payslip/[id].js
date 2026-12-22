import React, { useState } from "react";
import { ActivityIndicator, ScrollView, StyleSheet, Text, View } from "react-native";
import { Alert } from "../../src/components/AlertHost";
import { Stack, useLocalSearchParams } from "expo-router";
import { LinearGradient } from "expo-linear-gradient";
import { Ionicons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import * as Print from "expo-print";
import * as Sharing from "expo-sharing";
import { api } from "../../src/lib/api";
import { formatDate, monthName, money } from "../../src/lib/format";
import { C, ErrorBox, GOLD, GRADIENT, Loading, Tap, useLoad } from "../../src/components/ui";
import { MeetHeader, meetShadow } from "../../src/components/meet";
import ProgressRing from "../../src/components/ProgressRing";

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
  const insets = useSafeAreaInsets();
  const { data: p, error, loading, reload } = useLoad(() => api.payslip(id), [id]);
  const [busy, setBusy] = useState(false);

  const share = async () => {
    setBusy(true);
    try {
      const { uri } = await Print.printToFileAsync({ html: payslipHtml(p) });
      if (await Sharing.isAvailableAsync()) await Sharing.shareAsync(uri, { mimeType: "application/pdf", dialogTitle: "Save or share the payslip" });
      else Alert.alert("PDF ready", "Sharing isn't available on this phone.");
    } catch (e) { Alert.alert("Couldn't make the PDF", e.message); }
    finally { setBusy(false); }
  };

  if (!p) {
    return (
      <View style={{ flex: 1, backgroundColor: C.bg }}>
        <Stack.Screen options={{ headerShown: false }} />
        <MeetHeader title="Payslip" subtitle="Loading…" />
        <View style={{ padding: 16 }}>{error ? <ErrorBox message={error} onRetry={reload} /> : loading ? <Loading /> : null}</View>
      </View>
    );
  }

  const gross = Number(p.gross) || 0;
  const takeHome = gross ? Math.min(1, (Number(p.net) || 0) / gross) : 0;
  const e = p.employee || {};
  const draft = p.runStatus !== "Locked";
  const acct = e.accountNumber ? `•••• ${String(e.accountNumber).slice(-4)}` : "";

  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <Stack.Screen options={{ headerShown: false }} />
      <ScrollView contentContainerStyle={{ paddingBottom: 110 }}>
        <MeetHeader title={monthName(p.year, p.month)} subtitle={draft ? "Payslip · draft, not final" : "Payslip · final"} bottom={30}
          right={<Tap onPress={share} disabled={busy} accessibilityLabel="Share PDF" style={st.headBtn}><Ionicons name="share-social" size={19} color={C.goldLight} /></Tap>}>
          {/* Net pay with the take-home ring */}
          <View style={{ flexDirection: "row", alignItems: "center", marginTop: 18 }}>
            <View style={{ flex: 1 }}>
              <Text style={{ color: "#b9d3c9", fontSize: 12.5, fontWeight: "800", letterSpacing: 1 }}>NET PAY</Text>
              <Text style={{ color: "#fff", fontSize: 34, fontWeight: "800", letterSpacing: -0.8 }} numberOfLines={1} adjustsFontSizeToFit>{money(p.net)}</Text>
              <View style={{ flexDirection: "row", gap: 6, marginTop: 8, flexWrap: "wrap" }}>
                <HeroPill icon="calendar" text={`${p.paidDays} of ${p.daysInMonth} days paid`} />
                {draft && <HeroPill icon="time" text="Draft" warn />}
              </View>
            </View>
            <ProgressRing size={96} stroke={9} value={takeHome} colors={[GOLD[0], GOLD[1]]} track="rgba(255,255,255,0.15)">
              <Text style={{ color: "#fff", fontSize: 19, fontWeight: "800" }}>{Math.round(takeHome * 100)}%</Text>
              <Text style={{ color: "#b9d3c9", fontSize: 9.5, fontWeight: "800", letterSpacing: 0.5 }}>TAKE-HOME</Text>
            </ProgressRing>
          </View>
        </MeetHeader>

        <View style={{ paddingHorizontal: 16, marginTop: 16 }}>
          {/* Gross → deductions → net in one line */}
          <View style={{ flexDirection: "row", gap: 8 }}>
            <Tile icon="trending-up" tint={[C.greenSoft, C.accent]} label="Gross" value={money(p.gross)} />
            <Tile icon="remove-circle" tint={[C.redSoft, C.red]} label="Deductions" value={money(p.totalDeductions)} />
            <Tile icon="calendar-clear" tint={p.lopDays > 0 ? [C.amberSoft, C.amber] : [C.goldSoft, C.goldDeep]} label="Unpaid days" value={String(p.lopDays || 0)} />
          </View>

          <Section icon="add-circle" tint={[C.greenSoft, C.accent]} title="Earnings" total={money(p.gross)} totalLabel="Gross">
            <Lines list={p.earnings || []} base={gross} color={C.accent} empty="No earnings." />
          </Section>

          <Section icon="remove-circle" tint={[C.redSoft, C.red]} title="Deductions" total={money(p.totalDeductions)} totalLabel="Total deductions">
            <Lines list={p.deductions || []} base={gross} color={C.red} empty="No deductions this month." />
          </Section>

          {!!(e.fullName || e.bankName) && (
            <Section icon="person" tint={[C.blueSoft, C.blue]} title="Details">
              <Info label="Employee" value={[e.fullName, e.employeeCode && `(${e.employeeCode})`].filter(Boolean).join(" ")} />
              <Info label="Department" value={e.departmentName} />
              <Info label="Designation" value={e.designationName} />
              <Info label="Joined" value={e.joiningDate ? formatDate(e.joiningDate) : ""} />
              <Info label="Paid to" value={[e.bankName, acct].filter(Boolean).join(" ")} />
            </Section>
          )}
        </View>
      </ScrollView>

      {/* Fixed bottom bar */}
      <View style={[st.bottom, { paddingBottom: Math.max(insets.bottom, 12) + 6 }]}>
        <Tap onPress={share} disabled={busy} scale={0.97} accessibilityRole="button" accessibilityLabel="Save or share as PDF">
          <LinearGradient colors={GRADIENT} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={st.pdfBtn}>
            {busy ? <ActivityIndicator color={C.goldLight} /> : <Ionicons name="document-text" size={20} color={C.goldLight} />}
            <Text style={{ color: "#fff", fontSize: 16, fontWeight: "800" }}>{busy ? "Making the PDF…" : "Save or share as PDF"}</Text>
          </LinearGradient>
        </Tap>
      </View>
    </View>
  );
}

const HeroPill = ({ icon, text, warn }) => (
  <View style={{ flexDirection: "row", alignItems: "center", gap: 5, borderRadius: 12, paddingHorizontal: 9, paddingVertical: 4,
    backgroundColor: warn ? "rgba(245,158,11,0.25)" : "rgba(212,176,106,0.18)", borderWidth: 1, borderColor: warn ? "rgba(245,158,11,0.6)" : "rgba(212,176,106,0.5)" }}>
    <Ionicons name={icon} size={12} color={warn ? "#fcd34d" : C.goldLight} />
    <Text style={{ color: warn ? "#fde68a" : C.goldLight, fontSize: 12, fontWeight: "700" }}>{text}</Text>
  </View>
);

const Tile = ({ icon, tint, label, value }) => (
  <View style={[st.card, meetShadow, { flex: 1, padding: 11 }]}>
    <View style={{ width: 30, height: 30, borderRadius: 10, backgroundColor: tint[0], alignItems: "center", justifyContent: "center" }}>
      <Ionicons name={icon} size={16} color={tint[1]} />
    </View>
    <Text style={{ fontSize: 15, fontWeight: "800", color: C.ink, marginTop: 7 }} numberOfLines={1} adjustsFontSizeToFit>{value}</Text>
    <Text style={{ fontSize: 11.5, color: C.ink2, fontWeight: "600" }} numberOfLines={1}>{label}</Text>
  </View>
);

function Section({ icon, tint, title, total, totalLabel, children }) {
  return (
    <View style={[st.card, meetShadow, { marginTop: 14, padding: 16 }]}>
      <View style={{ flexDirection: "row", alignItems: "center", marginBottom: 10 }}>
        <View style={{ width: 36, height: 36, borderRadius: 12, backgroundColor: tint[0], alignItems: "center", justifyContent: "center" }}>
          <Ionicons name={icon} size={18} color={tint[1]} />
        </View>
        <Text style={{ fontSize: 16, fontWeight: "800", color: C.ink, marginLeft: 10, flex: 1 }}>{title}</Text>
      </View>
      {children}
      {!!total && (
        <View style={[st.total, { backgroundColor: tint[0] }]}>
          <Text style={{ fontWeight: "800", color: tint[1] }}>{totalLabel}</Text>
          <Text style={{ fontWeight: "800", color: tint[1], fontSize: 16 }}>{total}</Text>
        </View>
      )}
    </View>
  );
}

/** Each pay line with a thin bar showing its share of gross. */
function Lines({ list, base, color, empty }) {
  if (!list.length) return <Text style={{ color: C.ink2, fontSize: 13.5, paddingVertical: 4 }}>{empty}</Text>;
  return list.map((x) => {
    const share = base ? Math.min(100, (Math.abs(Number(x.amount) || 0) / base) * 100) : 0;
    return (
      <View key={x.componentName} style={{ paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: C.line }}>
        <View style={{ flexDirection: "row", justifyContent: "space-between", gap: 10 }}>
          <Text style={{ fontSize: 14.5, color: C.ink, flex: 1 }} numberOfLines={2}>{x.componentName}</Text>
          <Text style={{ fontSize: 14.5, fontWeight: "700", color: C.ink }}>{money(x.amount)}</Text>
        </View>
        <View style={{ height: 4, borderRadius: 2, backgroundColor: C.graySoft, marginTop: 6, overflow: "hidden" }}>
          <View style={{ width: `${share}%`, height: "100%", backgroundColor: color, opacity: 0.75, borderRadius: 2 }} />
        </View>
      </View>
    );
  });
}

const Info = ({ label, value }) => (value ? (
  <View style={{ flexDirection: "row", paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: C.line, gap: 10 }}>
    <Text style={{ width: 100, color: C.ink2, fontSize: 13.5 }}>{label}</Text>
    <Text style={{ flex: 1, color: C.ink, fontSize: 14, fontWeight: "600" }}>{value}</Text>
  </View>
) : null);

const st = StyleSheet.create({
  card: { backgroundColor: C.card, borderRadius: 18 },
  headBtn: { width: 40, height: 40, borderRadius: 20, backgroundColor: "rgba(212,176,106,0.2)", borderWidth: 1, borderColor: "rgba(212,176,106,0.5)", alignItems: "center", justifyContent: "center" },
  total: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginTop: 12, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 10 },
  bottom: { position: "absolute", left: 0, right: 0, bottom: 0, backgroundColor: C.card, paddingHorizontal: 16, paddingTop: 12, borderTopWidth: 1, borderTopColor: C.line },
  pdfBtn: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 9, height: 54, borderRadius: 16 },
});
