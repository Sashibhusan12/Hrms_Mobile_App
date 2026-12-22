import React, { useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { Alert } from "../../../components/AlertHost";
import { router } from "expo-router";
import { LinearGradient } from "expo-linear-gradient";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { dateOnly, formatDate, plural, STATUS, toIso } from "../../../lib/format";
import { leaveApi } from "../../../lib/leaveProfileApi";
import { Badge, Button, C, Card, Empty, ErrorBox, GRADIENT, Loading, Screen, s, Tap, useLoad } from "../../../components/ui";
import AttachmentsSheet from "./AttachmentsSheet";
import CompOffSheet from "./CompOffSheet";
import { FilesChip, num, requestDates, requestTitle, TYPE_TONES } from "./leaveUi";

const COMPOFF_STATUS = { ...STATUS, Expired: ["Expired", "gray"] };

/** "CL" from "Casual Leave"; short code for the balance card. */
const shortCode = (name) => (name || "?").split(/\s+/).filter(Boolean).map((w) => w[0]).join("").slice(0, 3).toUpperCase();

function Hero({ inTab, year, onApply, onCompOff }) {
  const insets = useSafeAreaInsets();
  return (
    <LinearGradient colors={GRADIENT} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={[ls.hero, { paddingTop: (inTab ? insets.top : 0) + 18 }]}>
      <Text style={{ color: "#a9c7bb", fontSize: 13.5 }}>Year {year}</Text>
      <Text style={{ color: "#fff", fontSize: 27, fontWeight: "800", letterSpacing: -0.4 }}>Leave</Text>
      <View style={{ width: 36, height: 3, borderRadius: 2, backgroundColor: C.gold, marginTop: 10, marginBottom: 16 }} />
      <View style={{ flexDirection: "row", gap: 10 }}>
        <Button title="Apply leave" variant="gold" onPress={onApply} style={{ flex: 1 }} icon={<Ionicons name="add-circle" size={19} color={C.brand} />} />
        <Button title="Comp-off" variant="ghost" onPress={onCompOff} style={{ flex: 1, backgroundColor: "rgba(255,255,255,0.12)", borderColor: "rgba(255,255,255,0.25)" }}
          icon={<Ionicons name="swap-horizontal" size={18} color={C.accent} />} />
      </View>
    </LinearGradient>
  );
}

function BalanceCard({ b, tone }) {
  const total = Number(b.allocated || 0) + Number(b.carriedForward || 0);
  const left = Number(b.available || 0);
  const pct = total > 0 ? Math.max(0, Math.min(1, left / total)) : 0;
  return (
    <View style={ls.bal}>
      <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
        <View style={[ls.code, { backgroundColor: tone.bg }]}><Text style={{ color: tone.fg, fontWeight: "800", fontSize: 12 }}>{shortCode(b.leaveTypeName)}</Text></View>
        <Text style={s.muted}>of {num(total)}</Text>
      </View>
      <Text style={{ fontSize: 28, fontWeight: "800", color: C.ink, marginTop: 8, letterSpacing: -0.5 }}>{num(left)}</Text>
      <Text style={[s.body, { fontWeight: "600" }]} numberOfLines={1}>{b.leaveTypeName} left</Text>
      <View style={ls.meter}><View style={{ height: 6, borderRadius: 3, width: `${pct * 100}%`, backgroundColor: tone.fg }} /></View>
      <Text style={[s.muted, { fontSize: 12.5 }]}>Taken {num(b.used)}{Number(b.pending) > 0 ? ` · Waiting ${num(b.pending)}` : ""}</Text>
    </View>
  );
}

/**
 * The person's leave: balances, apply, comp-off, requests (with files) and comp-off credits.
 * `inTab` = shown as a bottom-bar tab (the hero then sits under the status bar).
 */
export default function LeaveHome({ inTab = false }) {
  const year = new Date().getFullYear();
  const { data, error, loading, reload } = useLoad(async () => {
    const [balances, requests, compOff] = await Promise.all([
      leaveApi.balances(year), leaveApi.requests(year), leaveApi.myCompOff().catch(() => null),
    ]);
    return { balances: balances || [], requests: requests || [], compOff };
  }, [year]);
  const [busy, setBusy] = useState(null);
  const [files, setFiles] = useState(null); // request whose files are shown
  const [compOffOpen, setCompOffOpen] = useState(false);
  const today = toIso(new Date());

  const cancel = (r) => Alert.alert("Cancel this leave?", `${requestTitle(r)}\n${requestDates(r)}`, [
    { text: "Keep it", style: "cancel" },
    { text: "Cancel leave", style: "destructive", onPress: async () => {
      setBusy(r.leaveRequestId);
      try { await leaveApi.cancel(r.leaveRequestId); await reload(); }
      catch (e) { Alert.alert("Couldn't cancel", e.message); }
      finally { setBusy(null); }
    } },
  ]);

  return (
    <Screen onRefresh={reload} refreshing={loading && !!data}
      header={<Hero inTab={inTab} year={year} onApply={() => router.push("/apply-leave")} onCompOff={() => setCompOffOpen(true)} />}>
      {!!error && <ErrorBox message={error} onRetry={reload} />}
      {loading && !data && <Loading />}
      {data && (
        <>
          {data.balances.length === 0 ? <Card><Empty text="No leave given to you yet. Ask HR." /></Card> : (
            <View style={ls.grid}>
              {data.balances.map((b, i) => <BalanceCard key={b.leaveBalanceId || b.leaveTypeId || i} b={b} tone={TYPE_TONES[i % TYPE_TONES.length]} />)}
            </View>
          )}

          <Card title="My requests">
            {data.requests.length === 0 && <Empty text="No leave requests this year." />}
            {data.requests.map((r, i) => {
              const [label, tone] = STATUS[r.status] || [r.status, "gray"];
              const pending = r.status === "Pending";
              const canCancel = pending || (r.status === "Approved" && dateOnly(r.fromDate) > today);
              const count = Number(r.attachmentCount || 0);
              return (
                <View key={r.leaveRequestId} style={{ paddingVertical: 12, borderTopWidth: i ? 1 : 0, borderTopColor: C.line }}>
                  <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
                    <Text style={[s.body, { fontWeight: "700", flex: 1 }]}>{requestTitle(r)}</Text>
                    <Badge label={label} tone={tone} />
                  </View>
                  <Text style={s.muted}>{requestDates(r)}</Text>
                  {!!r.reason && <Text style={s.muted} numberOfLines={2}>Reason: {r.reason}</Text>}
                  {!!r.approverRemarks && <Text style={s.muted}>Remark: {r.approverRemarks}</Text>}
                  {(count > 0 || pending || canCancel) && (
                    <View style={{ flexDirection: "row", alignItems: "center", gap: 10, marginTop: 8 }}>
                      {(count > 0 || pending) && <FilesChip count={count} onPress={() => setFiles(r)} />}
                      <View style={{ flex: 1 }} />
                      {canCancel && <Button title="Cancel" variant="ghost" small onPress={() => cancel(r)} loading={busy === r.leaveRequestId} />}
                    </View>
                  )}
                </View>
              );
            })}
          </Card>

          {data.compOff && (
            <Card title="My comp-off" right={<Tap onPress={() => setCompOffOpen(true)}><Text style={{ color: C.accent, fontWeight: "700" }}>Request</Text></Tap>}>
              {data.compOff.length === 0 && <Empty text="No comp-off requests yet." />}
              {data.compOff.map((c, i) => {
                const [label, tone] = COMPOFF_STATUS[c.status] || [c.status, "gray"];
                return (
                  <View key={c.creditId} style={{ paddingVertical: 10, borderTopWidth: i ? 1 : 0, borderTopColor: C.line }}>
                    <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
                      <Text style={[s.body, { fontWeight: "700", flex: 1 }]}>Worked on {formatDate(c.workedOn)}</Text>
                      <Badge label={label} tone={tone} />
                    </View>
                    <Text style={s.muted}>{Number(c.days) === 0.5 ? "Half day" : plural(num(c.days), "day")}{c.status === "Approved" && c.expiresOn ? ` · use by ${formatDate(c.expiresOn)}` : ""}</Text>
                    {!!c.reason && <Text style={s.muted} numberOfLines={2}>Reason: {c.reason}</Text>}
                    {!!c.approverRemarks && <Text style={s.muted}>Remark: {c.approverRemarks}</Text>}
                  </View>
                );
              })}
            </Card>
          )}
        </>
      )}

      <AttachmentsSheet request={files} canAdd={files?.status === "Pending"} onClose={() => setFiles(null)} onChanged={reload} />
      <CompOffSheet visible={compOffOpen} onClose={() => setCompOffOpen(false)}
        onDone={() => { setCompOffOpen(false); reload(); Alert.alert("Request sent", "HR and your manager will check it."); }} />
    </Screen>
  );
}

const ls = StyleSheet.create({
  hero: { paddingHorizontal: 20, paddingBottom: 26, borderBottomLeftRadius: 28, borderBottomRightRadius: 28 },
  grid: { flexDirection: "row", flexWrap: "wrap", gap: 10, marginBottom: 14 },
  bal: { width: "47%", flexGrow: 1, backgroundColor: C.card, borderRadius: 16, padding: 14, borderWidth: 1, borderColor: C.line },
  code: { borderRadius: 8, paddingHorizontal: 8, paddingVertical: 3 },
  meter: { height: 6, borderRadius: 3, backgroundColor: C.graySoft, overflow: "hidden", marginVertical: 8 },
});
