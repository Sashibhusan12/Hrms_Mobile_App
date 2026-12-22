import React, { useMemo, useState } from "react";
import { ScrollView, RefreshControl, StyleSheet, Text, View } from "react-native";
import { router, Stack } from "expo-router";
import { LinearGradient } from "expo-linear-gradient";
import { Ionicons } from "@expo/vector-icons";
import { api } from "../src/lib/api";
import { monthName, money } from "../src/lib/format";
import { C, ErrorBox, GOLD, Loading, Tap, useLoad } from "../src/components/ui";
import { MeetHeader, meetShadow } from "../src/components/meet";

const SHORT = ["JAN", "FEB", "MAR", "APR", "MAY", "JUN", "JUL", "AUG", "SEP", "OCT", "NOV", "DEC"];
const open = (p) => router.push(`/payslip/${p.payslipId}`);

/** My payslips: the latest one as a gold card, a year switch, then every month with its take-home share. */
export default function Payslips() {
  const { data, error, loading, reload } = useLoad(() => api.payslips());
  const list = useMemo(() => [...(data || [])].sort((a, b) => b.year * 12 + b.month - (a.year * 12 + a.month)), [data]);
  const years = useMemo(() => [...new Set(list.map((p) => p.year))], [list]);
  const [year, setYear] = useState(null);
  const shownYear = year ?? years[0];
  const rows = list.filter((p) => p.year === shownYear);
  const latest = list[0];
  const yearNet = rows.reduce((a, p) => a + (Number(p.net) || 0), 0);
  const yearGross = rows.reduce((a, p) => a + (Number(p.gross) || 0), 0);

  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <Stack.Screen options={{ headerShown: false }} />
      <ScrollView contentContainerStyle={{ paddingBottom: 30 }} refreshControl={<RefreshControl refreshing={loading && !!data} onRefresh={reload} colors={[C.accent]} />}>
        <MeetHeader title="My payslips" subtitle={list.length ? `${list.length} payslip${list.length === 1 ? "" : "s"} · salary history` : "Your monthly salary"} bottom={latest ? 86 : 28} />

        <View style={{ paddingHorizontal: 16, marginTop: latest ? -66 : 16 }}>
          {!!error && <ErrorBox message={error} onRetry={reload} />}
          {loading && !data && <Loading />}

          {latest && <LatestCard p={latest} />}

          {data && list.length === 0 && (
            <View style={[st.card, meetShadow, { alignItems: "center", paddingVertical: 30 }]}>
              <View style={[st.tile, { width: 64, height: 64, borderRadius: 22, backgroundColor: C.goldSoft }]}><Ionicons name="wallet" size={30} color={C.goldDeep} /></View>
              <Text style={{ fontSize: 17, fontWeight: "800", color: C.ink, marginTop: 12 }}>No payslips yet</Text>
              <Text style={{ fontSize: 13.5, color: C.ink2, textAlign: "center", marginTop: 4 }}>They appear here after HR locks the month's payroll.</Text>
            </View>
          )}

          {years.length > 0 && (
            <>
              {years.length > 1 && (
                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingVertical: 4 }} style={{ marginTop: 16 }}>
                  {years.map((y) => {
                    const on = y === shownYear;
                    return (
                      <Tap key={y} onPress={() => setYear(y)} scale={0.95} accessibilityRole="button" accessibilityState={{ selected: on }}
                        style={[st.chip, on && { backgroundColor: C.brand, borderColor: C.brand }]}>
                        <Text style={{ fontWeight: "800", color: on ? C.goldLight : C.ink2 }}>{y}</Text>
                      </Tap>
                    );
                  })}
                </ScrollView>
              )}

              {/* The year in two numbers */}
              <View style={{ flexDirection: "row", gap: 10, marginTop: 14 }}>
                <Stat icon="cash" tint={[C.greenSoft, C.accent]} label={`Take-home ${shownYear}`} value={money(yearNet)} />
                <Stat icon="trending-up" tint={[C.goldSoft, C.goldDeep]} label={`Gross ${shownYear}`} value={money(yearGross)} />
              </View>

              <Text style={st.section}>{shownYear} · {rows.length} MONTH{rows.length === 1 ? "" : "S"}</Text>
              {rows.map((p) => <SlipRow key={p.payslipId} p={p} />)}
            </>
          )}
        </View>
      </ScrollView>
    </View>
  );
}

/** The newest payslip, big and gold. */
function LatestCard({ p }) {
  const share = p.gross ? Math.round((p.net / p.gross) * 100) : 0;
  return (
    <Tap onPress={() => open(p)} scale={0.98} accessibilityRole="button" accessibilityLabel={`Latest payslip, ${monthName(p.year, p.month)}, net ${money(p.net)}`}>
      <LinearGradient colors={[GOLD[0], GOLD[1]]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={[st.latest, meetShadow]}>
        <View style={{ flexDirection: "row", alignItems: "center" }}>
          <View style={st.badge}><Ionicons name="sparkles" size={12} color={C.goldDeep} /><Text style={st.badgeText}>LATEST</Text></View>
          <Text style={{ marginLeft: "auto", color: "#5b4a22", fontWeight: "700" }}>{monthName(p.year, p.month)}</Text>
        </View>
        <Text style={{ color: "#5b4a22", fontSize: 12.5, fontWeight: "700", marginTop: 12 }}>NET PAY</Text>
        <Text style={{ color: C.brand, fontSize: 34, fontWeight: "800", letterSpacing: -0.8 }} numberOfLines={1} adjustsFontSizeToFit>{money(p.net)}</Text>
        <View style={st.bar}><View style={{ width: `${Math.min(100, share)}%`, height: "100%", borderRadius: 4, backgroundColor: C.brand }} /></View>
        <View style={{ flexDirection: "row", alignItems: "center", marginTop: 10 }}>
          <Text style={st.latestMini}>Gross {money(p.gross)}</Text>
          <Text style={[st.latestMini, { marginLeft: 12 }]}>Deductions {money(p.totalDeductions)}</Text>
          <View style={st.goBtn}><Ionicons name="arrow-forward" size={16} color={C.goldLight} /></View>
        </View>
      </LinearGradient>
    </Tap>
  );
}

function SlipRow({ p }) {
  const share = p.gross ? Math.min(100, Math.round((p.net / p.gross) * 100)) : 0;
  return (
    <Tap onPress={() => open(p)} scale={0.98} accessibilityRole="button" accessibilityLabel={`${monthName(p.year, p.month)}, net ${money(p.net)}`}
      style={[st.card, meetShadow, { flexDirection: "row", alignItems: "center", marginBottom: 10, padding: 14 }]}>
      <LinearGradient colors={["#145040", "#0b2e26"]} style={st.month}>
        <Text style={{ color: C.goldLight, fontSize: 14, fontWeight: "800", letterSpacing: 0.5 }}>{SHORT[p.month - 1]}</Text>
        <Text style={{ color: "#b9d3c9", fontSize: 11, fontWeight: "700" }}>{p.year}</Text>
      </LinearGradient>
      <View style={{ flex: 1, marginLeft: 12 }}>
        <View style={{ flexDirection: "row", alignItems: "center" }}>
          <Text style={{ fontSize: 18, fontWeight: "800", color: C.ink, flexShrink: 1 }} numberOfLines={1}>{money(p.net)}</Text>
          <Text style={{ fontSize: 11.5, color: C.accent, fontWeight: "800", marginLeft: 8 }}>{share}% take-home</Text>
        </View>
        <View style={[st.bar, { backgroundColor: C.graySoft, marginTop: 6, height: 6 }]}><View style={{ width: `${share}%`, height: "100%", borderRadius: 3, backgroundColor: C.accent }} /></View>
        <Text style={{ fontSize: 12, color: C.ink2, marginTop: 5 }} numberOfLines={1}>Gross {money(p.gross)} · Deductions {money(p.totalDeductions)}</Text>
      </View>
      <Ionicons name="chevron-forward" size={18} color={C.ink2} style={{ marginLeft: 6 }} />
    </Tap>
  );
}

const Stat = ({ icon, tint, label, value }) => (
  <View style={[st.card, meetShadow, { flex: 1, padding: 12 }]}>
    <View style={[st.tile, { backgroundColor: tint[0] }]}><Ionicons name={icon} size={17} color={tint[1]} /></View>
    <Text style={{ fontSize: 17, fontWeight: "800", color: C.ink, marginTop: 8 }} numberOfLines={1} adjustsFontSizeToFit>{value}</Text>
    <Text style={{ fontSize: 12, color: C.ink2, fontWeight: "600" }}>{label}</Text>
  </View>
);

const st = StyleSheet.create({
  card: { backgroundColor: C.card, borderRadius: 18 },
  tile: { width: 34, height: 34, borderRadius: 11, alignItems: "center", justifyContent: "center" },
  latest: { borderRadius: 22, padding: 18, borderWidth: 1, borderColor: "rgba(162,125,52,0.35)" },
  badge: { flexDirection: "row", alignItems: "center", gap: 4, backgroundColor: "rgba(255,255,255,0.7)", borderRadius: 10, paddingHorizontal: 8, paddingVertical: 3 },
  badgeText: { fontSize: 11, fontWeight: "800", color: C.goldDeep, letterSpacing: 0.8 },
  bar: { height: 8, borderRadius: 4, backgroundColor: "rgba(255,255,255,0.55)", overflow: "hidden", marginTop: 10 },
  latestMini: { fontSize: 12, color: "#5b4a22", fontWeight: "700" },
  goBtn: { marginLeft: "auto", width: 32, height: 32, borderRadius: 16, backgroundColor: C.brand, alignItems: "center", justifyContent: "center" },
  chip: { paddingHorizontal: 16, paddingVertical: 8, borderRadius: 14, backgroundColor: C.card, borderWidth: 1, borderColor: C.line },
  section: { fontSize: 12, fontWeight: "800", color: C.ink2, letterSpacing: 1, marginTop: 20, marginBottom: 10 },
  month: { width: 54, height: 58, borderRadius: 16, alignItems: "center", justifyContent: "center" },
});
