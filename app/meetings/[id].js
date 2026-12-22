import React, { useState } from "react";
import { Linking, Text, View } from "react-native";
import { Alert } from "../../src/components/AlertHost";
import { useLocalSearchParams } from "expo-router";
import { get, post } from "../../src/lib/api";
import { formatDate } from "../../src/lib/format";
import { Badge, Button, C, Card, ErrorBox, Loading, Screen, s, useLoad } from "../../src/components/ui";
import { Line } from "../../src/components/kit";
import { clock, RESPONSE } from "./index";

/** One meeting: join, answer, see who is coming; the organiser can cancel it. */
export default function Meeting() {
  const { id } = useLocalSearchParams();
  const { data: m, error, loading, reload, setData } = useLoad(() => get(`/Meetings/${id}`), [id]);
  const [busy, setBusy] = useState("");
  const [err, setErr] = useState("");

  const answer = async (response) => {
    setBusy(response); setErr("");
    try { setData(await post(`/Meetings/${id}/respond`, { response })); } catch (e) { setErr(e.message); } finally { setBusy(""); }
  };
  const cancel = () => Alert.alert("Cancel this meeting?", "Everyone invited is told that it is cancelled.", [
    { text: "Keep", style: "cancel" },
    { text: "Cancel meeting", style: "destructive", onPress: async () => {
      setBusy("cancel"); setErr("");
      try { await post(`/Meetings/${id}/cancel`); reload(); } catch (e) { setErr(e.message); } finally { setBusy(""); }
    } },
  ]);

  const ended = m && new Date(m.endsOn) < new Date();
  const live = m && m.status !== "Cancelled" && !ended;

  return (
    <Screen onRefresh={reload} refreshing={loading && !!m}>
      {!!error && <ErrorBox message={error} onRetry={reload} />}
      {loading && !m && <Loading />}
      {m && (
        <>
          <Card>
            <Text style={{ fontSize: 20, fontWeight: "700", color: C.ink }}>{m.title}</Text>
            <Text style={s.muted}>{formatDate(m.startsOn)}, {clock(m.startsOn)}–{clock(m.endsOn)} ({m.durationMinutes} min)</Text>
            <View style={{ flexDirection: "row", gap: 8, marginTop: 8 }}>
              {m.status === "Cancelled" ? <Badge label="Cancelled" tone="gray" /> : ended ? <Badge label="Ended" tone="gray" /> : <Badge label="Scheduled" tone="green" />}
              {m.amOrganizer && <Badge label="You organise" tone="blue" />}
            </View>
            <Line label="Organiser" value={m.organizerName} />
            {!!m.agenda && <Text style={[s.body, { marginTop: 8 }]}>{m.agenda}</Text>}
            {!!err && <ErrorBox message={err} />}
            {live && !!m.joinUrl && <Button title="Join meeting" onPress={() => Linking.openURL(m.joinUrl).catch(() => Alert.alert("Could not open the link", m.joinUrl))} style={{ marginTop: 12 }} />}
            {live && !m.amOrganizer && (
              <View style={{ flexDirection: "row", gap: 10, marginTop: 10 }}>
                <Button title={m.myResponse === "Declined" ? "Not going ✓" : "Not going"} variant={m.myResponse === "Declined" ? "danger" : "ghost"} onPress={() => answer("Declined")} loading={busy === "Declined"} style={{ flex: 1 }} />
                <Button title={m.myResponse === "Accepted" ? "Going ✓" : "Going"} variant={m.myResponse === "Accepted" ? "primary" : "ghost"} onPress={() => answer("Accepted")} loading={busy === "Accepted"} style={{ flex: 1 }} />
              </View>
            )}
            {live && m.canManage && <Button title="Cancel meeting" variant="ghost" onPress={cancel} loading={busy === "cancel"} style={{ marginTop: 10 }} />}
          </Card>
          <Card title={`People (${(m.participants || []).length})`}>
            {(m.participants || []).map((p) => {
              const [label, tone] = p.isOrganizer ? ["Organiser", "blue"] : RESPONSE[p.response] || [p.response, "gray"];
              return (
                <View key={p.userId} style={{ flexDirection: "row", alignItems: "center", paddingVertical: 7 }}>
                  <View style={{ flex: 1, paddingRight: 8 }}>
                    <Text style={s.body}>{p.name}</Text>
                    {!!p.designationName && <Text style={s.muted}>{p.designationName}</Text>}
                  </View>
                  <Badge label={label} tone={tone} />
                </View>
              );
            })}
          </Card>
        </>
      )}
    </Screen>
  );
}
