import React, { useState } from "react";
import { Text, View } from "react-native";
import { router } from "expo-router";
import { get } from "../../src/lib/api";
import { formatDate } from "../../src/lib/format";
import { Badge, Button, C, Card, Empty, ErrorBox, Loading, Screen, s, useLoad, Tap } from "../../src/components/ui";
import { Chips } from "../../src/components/kit";

export const clock = (iso) => (iso ? new Date(iso).toTimeString().slice(0, 5) : "");
export const RESPONSE = { Accepted: ["Going", "green"], Declined: ["Not going", "red"], Pending: ["Not answered", "amber"] };

/** Meetings, like the website: upcoming and past, grouped by day. */
export default function Meetings() {
  const [scope, setScope] = useState("upcoming");
  const { data, error, loading, reload } = useLoad(() => get("/Meetings", { scope }), [scope]);

  const days = [];
  (data || []).forEach((m) => {
    const key = new Date(m.startsOn).toDateString();
    const last = days[days.length - 1];
    if (last && last.key === key) last.items.push(m); else days.push({ key, date: m.startsOn, items: [m] });
  });

  return (
    <Screen onRefresh={reload} refreshing={loading && !!data}>
      <Button title="New meeting" onPress={() => router.push("/meetings/new")} style={{ marginBottom: 12 }} />
      <Chips options={[["upcoming", "Upcoming"], ["past", "Past"]]} value={scope} onChange={setScope} />
      {!!error && <ErrorBox message={error} onRetry={reload} />}
      {loading && !data && <Loading />}
      {data && days.length === 0 && <Card><Empty text={scope === "upcoming" ? "No meetings coming up." : "No past meetings."} /></Card>}
      {days.map((d) => (
        <View key={d.key}>
          <Text style={[s.muted, { fontWeight: "700", marginBottom: 6, marginLeft: 4 }]}>{new Date(d.date).toDateString() === new Date().toDateString() ? "Today" : formatDate(d.date)}</Text>
          <Card>
            {d.items.map((m, i) => {
              const [label, tone] = m.status === "Cancelled" ? ["Cancelled", "gray"] : m.amOrganizer ? ["Organiser", "blue"] : RESPONSE[m.myResponse] || ["", "gray"];
              return (
                <Tap key={m.meetingId} onPress={() => router.push(`/meetings/${m.meetingId}`)} accessibilityRole="button"
                  style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", paddingVertical: 10, borderTopWidth: i ? 1 : 0, borderTopColor: C.line, opacity: pressed ? 0.6 : 1 })}>
                  <View style={{ width: 58 }}>
                    <Text style={[s.body, { fontWeight: "700" }]}>{clock(m.startsOn)}</Text>
                    <Text style={s.muted}>{m.durationMinutes} min</Text>
                  </View>
                  <View style={{ flex: 1, paddingRight: 8 }}>
                    <Text style={[s.body, { fontWeight: "600", textDecorationLine: m.status === "Cancelled" ? "line-through" : "none" }]} numberOfLines={1}>{m.title}</Text>
                    <Text style={s.muted} numberOfLines={1}>{m.organizerName} · {(m.participants || []).length} people</Text>
                  </View>
                  {!!label && <Badge label={label} tone={tone} />}
                </Tap>
              );
            })}
          </Card>
        </View>
      ))}
    </Screen>
  );
}
