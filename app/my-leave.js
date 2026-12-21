import React, { useState } from "react";
import { Alert, Text, View } from "react-native";
import { router } from "expo-router";
import { api } from "../src/lib/api";
import { dateOnly, formatRange, plural, STATUS, toIso } from "../src/lib/format";
import { Badge, Button, C, Card, Empty, ErrorBox, Loading, Screen, s, useLoad } from "../src/components/ui";

export default function Leave() {
  const year = new Date().getFullYear();
  const { data, error, loading, reload } = useLoad(() => Promise.all([api.balances(year), api.requests(year)]).then(([balances, requests]) => ({ balances, requests })));
  const [busy, setBusy] = useState(null);
  const today = toIso(new Date());

  const cancel = (r) => Alert.alert("Cancel this leave?", `${r.leaveTypeName}, ${formatRange(r.fromDate, r.toDate)}`, [
    { text: "Keep it", style: "cancel" },
    { text: "Cancel leave", style: "destructive", onPress: async () => {
      setBusy(r.leaveRequestId);
      try { await api.cancelLeave(r.leaveRequestId); await reload(); }
      catch (e) { Alert.alert("Couldn't cancel", e.message); }
      finally { setBusy(null); }
    } },
  ]);

  return (
    <Screen onRefresh={reload} refreshing={loading && !!data}>
      <Button title="Apply for leave" onPress={() => router.push("/apply-leave")} style={{ marginBottom: 14 }} />
      {!!error && <ErrorBox message={error} onRetry={reload} />}
      {loading && !data && <Loading />}
      {data && (
        <>
          <Card title={`Balances ${year}`}>
            {data.balances.length === 0 ? <Empty text="No leave allocated yet." /> : data.balances.map((b) => (
              <View key={b.leaveBalanceId || b.leaveTypeId} style={{ paddingVertical: 9, borderTopWidth: 1, borderTopColor: C.line }}>
                <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
                  <Text style={[s.body, { fontWeight: "600" }]}>{b.leaveTypeName}</Text>
                  <Text style={[s.body, { fontWeight: "700", color: C.accent }]}>{plural(b.available, "day")} left</Text>
                </View>
                <Text style={s.muted}>Allocated {Number(b.allocated) + Number(b.carriedForward || 0)}, used {Number(b.used)}{b.pending > 0 ? `, ${Number(b.pending)} waiting` : ""}</Text>
              </View>
            ))}
          </Card>
          <Card title="My requests">
            {data.requests.length === 0 ? <Empty text="No leave requests this year." /> : data.requests.map((r) => {
              const [label, tone] = STATUS[r.status] || [r.status, "gray"];
              const canCancel = r.status === "Pending" || (r.status === "Approved" && dateOnly(r.fromDate) > today);
              return (
                <View key={r.leaveRequestId} style={{ paddingVertical: 10, borderTopWidth: 1, borderTopColor: C.line }}>
                  <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
                    <Text style={[s.body, { fontWeight: "600", flex: 1 }]}>{r.leaveTypeName}</Text>
                    <Badge label={label} tone={tone} />
                  </View>
                  <Text style={s.muted}>{formatRange(r.fromDate, r.toDate)}{r.isHalfDay ? ", half day" : ""} ({plural(r.days, "day")})</Text>
                  {!!r.reason && <Text style={s.muted}>Reason: {r.reason}</Text>}
                  {!!r.approverRemarks && <Text style={s.muted}>Remark: {r.approverRemarks}</Text>}
                  {canCancel && <Button title="Cancel" variant="ghost" small onPress={() => cancel(r)} loading={busy === r.leaveRequestId} style={{ alignSelf: "flex-start", marginTop: 8 }} />}
                </View>
              );
            })}
          </Card>
        </>
      )}
    </Screen>
  );
}
