import React, { useState } from "react";
import { ActivityIndicator, Text, View } from "react-native";
import { Alert } from "../../../components/AlertHost";
import { attendanceApi } from "../../../lib/attendanceApi";
import { Badge, Button, C, Card, Empty, ErrorBox, s } from "../../../components/ui";
import { Chips, usePaged } from "../../../components/kit";
import { dayLabel, hhmm, statusLook } from "./util";

export const CORRECTION_STATUSES = [["", "All"], ["Pending", "Waiting"], ["Approved", "Approved"], ["Rejected", "Rejected"], ["Cancelled", "Cancelled"]];

const t = (v) => (v ? hhmm(v) : "—");

/** "New session · In 09:30 · Out 18:00" or "In 09:42 → 09:28 · Out — → 18:40". */
export function CorrectionTimes({ c }) {
  const parts = [];
  if (c.requestedIn || c.currentIn) parts.push(`In ${c.sessionId && c.currentIn !== c.requestedIn && c.requestedIn ? `${t(c.currentIn)} → ` : ""}${t(c.requestedIn || c.currentIn)}`);
  if (c.requestedOut || c.currentOut) parts.push(`Out ${c.sessionId && c.currentOut !== c.requestedOut && c.requestedOut ? `${t(c.currentOut)} → ` : ""}${t(c.requestedOut || c.currentOut)}`);
  return (
    <Text style={[s.body, { flex: 1, fontWeight: "600" }]}>
      {!c.sessionId && <Text style={{ color: C.blue }}>New session · </Text>}
      {parts.join(" · ")}
    </Text>
  );
}

/** The person's own correction requests. Waiting ones can be cancelled. */
export default function MyCorrections({ reloadKey, onAsk, onChanged }) {
  const [status, setStatus] = useState("");
  const [busy, setBusy] = useState("");
  const list = usePaged((page) => attendanceApi.myCorrections({ status, page, pageSize: 20 }), [status, reloadKey]);

  const cancel = (c) => Alert.alert("Cancel this request?", `Your request for ${dayLabel(c.attendanceDate)} will be cancelled.`, [
    { text: "Keep", style: "cancel" },
    {
      text: "Cancel request", style: "destructive", onPress: async () => {
        setBusy(c.correctionId);
        try {
          await attendanceApi.cancelCorrection(c.correctionId);
          list.reload();
          onChanged?.();
        } catch (e) {
          Alert.alert("Could not cancel", e.message);
          if (e.status === 409) list.reload();
        } finally { setBusy(""); }
      },
    },
  ]);

  return (
    <Card title="My corrections" right={<Button title="Ask" small variant="soft" onPress={() => onAsk()} />}>
      <Chips options={CORRECTION_STATUSES} value={status} onChange={setStatus} />
      {!!list.error && <ErrorBox message={list.error} onRetry={list.reload} />}
      {!list.error && !list.loading && list.items.length === 0 && <Empty text="You have not asked for any correction." />}
      {list.items.map((c) => {
        const [label, tone] = statusLook(c.status);
        return (
          <View key={c.correctionId} style={{ borderTopWidth: 1, borderTopColor: C.line, paddingVertical: 10 }}>
            <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
              <Text style={{ fontWeight: "800", color: C.ink, fontSize: 15 }}>{dayLabel(c.attendanceDate)}</Text>
              <Badge label={label} tone={tone} />
            </View>
            <View style={{ flexDirection: "row", marginTop: 4 }}><CorrectionTimes c={c} /></View>
            <Text style={[s.muted, { marginTop: 2 }]} numberOfLines={3}>{c.reason}</Text>
            {!!c.approverRemarks && <Text style={[s.muted, { color: C.ink, marginTop: 2 }]}>{c.approverName ? `${c.approverName}: ` : ""}{c.approverRemarks}</Text>}
            {c.status === "Pending" && (
              <Button title="Cancel request" small variant="ghost" loading={busy === c.correctionId} onPress={() => cancel(c)} style={{ alignSelf: "flex-start", marginTop: 8 }} />
            )}
          </View>
        );
      })}
      {list.loading && <ActivityIndicator color={C.accent} style={{ marginVertical: 12 }} />}
      {list.hasMore && !list.loading && <Button title="Load more" variant="ghost" small onPress={list.more} style={{ marginTop: 8 }} />}
    </Card>
  );
}
