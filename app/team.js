import React, { useState } from "react";
import { Modal, Text, View } from "react-native";
import { api } from "../src/lib/api";
import { formatRange, formatTime, plural, STATUS } from "../src/lib/format";
import { Badge, Button, C, Card, Empty, ErrorBox, Field, Loading, Screen, s, useLoad } from "../src/components/ui";

/** For managers: who is in today, and leave waiting for a decision. The server checks that each person reports to you. */
export default function Team() {
  const { data, error, loading, reload } = useLoad(async () => {
    const [team, pending] = await Promise.all([api.team(), api.teamRequests({ status: "Pending", pageSize: 50 })]);
    return { ...team, pendingList: pending?.data || [] };
  });
  const [decide, setDecide] = useState(null); // { request, approve }
  const [remarks, setRemarks] = useState("");
  const [busy, setBusy] = useState(false);
  const [formError, setFormError] = useState("");

  const submit = async () => {
    if (!decide.approve && !remarks.trim()) { setFormError("Give a reason for rejecting."); return; }
    setBusy(true);
    setFormError("");
    try {
      await (decide.approve ? api.approveLeave : api.rejectLeave)(decide.request.leaveRequestId, remarks.trim());
      setDecide(null);
      setRemarks("");
      reload();
    } catch (e) { setFormError(e.message); }
    finally { setBusy(false); }
  };

  return (
    <Screen onRefresh={reload} refreshing={loading && !!data}>
      {!!error && <ErrorBox message={error} onRetry={reload} />}
      {loading && !data && <Loading />}
      {data && (
        <>
          <Card title={`Waiting for you (${data.pendingList.length})`}>
            {data.pendingList.length === 0 && <Empty text="Nothing is waiting for your decision." />}
            {data.pendingList.map((r) => (
              <View key={r.leaveRequestId} style={{ paddingVertical: 10, borderTopWidth: 1, borderTopColor: C.line }}>
                <Text style={[s.body, { fontWeight: "700" }]}>{r.fullName}</Text>
                <Text style={s.muted}>{r.leaveTypeName}, {formatRange(r.fromDate, r.toDate)}{r.isHalfDay ? ", half day" : ""} ({plural(r.days, "day")})</Text>
                {!!r.reason && <Text style={s.muted}>Reason: {r.reason}</Text>}
                <View style={{ flexDirection: "row", gap: 10, marginTop: 10 }}>
                  <Button title="Approve" small onPress={() => { setRemarks(""); setFormError(""); setDecide({ request: r, approve: true }); }} style={{ flex: 1 }} />
                  <Button title="Reject" small variant="ghost" onPress={() => { setRemarks(""); setFormError(""); setDecide({ request: r, approve: false }); }} style={{ flex: 1 }} />
                </View>
              </View>
            ))}
          </Card>
          <Card title="Team today">
            {(data.team || []).length === 0 && <Empty text="No one reports to you." />}
            {(data.team || []).map((m) => {
              const [label, tone] = STATUS[m.status] || [m.status, "gray"];
              return (
                <View key={m.employeeId} style={{ flexDirection: "row", alignItems: "center", paddingVertical: 9, borderTopWidth: 1, borderTopColor: C.line }}>
                  <View style={{ flex: 1 }}>
                    <Text style={[s.body, { fontWeight: "600" }]}>{m.fullName}</Text>
                    <Text style={s.muted}>{m.leaveTypeName || (m.checkIn ? `In ${formatTime(m.checkIn)}${m.checkOut ? `, out ${formatTime(m.checkOut)}` : ""}` : m.designationName)}</Text>
                  </View>
                  <Badge label={label} tone={tone} />
                </View>
              );
            })}
          </Card>
          {(data.upcomingLeave || []).length > 0 && (
            <Card title="Coming leave">
              {data.upcomingLeave.map((r) => (
                <View key={r.leaveRequestId} style={{ paddingVertical: 8, borderTopWidth: 1, borderTopColor: C.line }}>
                  <Text style={s.body}>{r.fullName}</Text>
                  <Text style={s.muted}>{r.leaveTypeName}, {formatRange(r.fromDate, r.toDate)}</Text>
                </View>
              ))}
            </Card>
          )}
        </>
      )}
      <Modal visible={!!decide} transparent animationType="fade" onRequestClose={() => setDecide(null)}>
        <View style={{ flex: 1, backgroundColor: "rgba(0,0,0,0.4)", justifyContent: "center", padding: 20 }}>
          {decide && (
            <Card>
              <Text style={[s.h1, { fontSize: 19, marginBottom: 6 }]}>{decide.approve ? "Approve leave" : "Reject leave"}</Text>
              <Text style={[s.muted, { marginBottom: 12 }]}>{decide.request.fullName}, {formatRange(decide.request.fromDate, decide.request.toDate)}</Text>
              <Field label={decide.approve ? "Remark (optional)" : "Reason"} value={remarks} onChangeText={setRemarks} multiline maxLength={500} />
              {!!formError && <ErrorBox message={formError} />}
              <View style={{ flexDirection: "row", gap: 10 }}>
                <Button title="Back" variant="ghost" onPress={() => setDecide(null)} style={{ flex: 1 }} />
                <Button title={decide.approve ? "Approve" : "Reject"} variant={decide.approve ? "primary" : "danger"} onPress={submit} loading={busy} style={{ flex: 1 }} />
              </View>
            </Card>
          )}
        </View>
      </Modal>
    </Screen>
  );
}
