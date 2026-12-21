import React from "react";
import { Text, View } from "react-native";
import { router } from "expo-router";
import { formatDistance, formatMinutes, formatTime, STATUS } from "../lib/format";
import { Badge, Button, C, Card, Row, s } from "./ui";

/** Today's check-in and check-out, with the next action. Used on Home and Attendance. */
export default function TodayCard({ today }) {
  if (!today) return null;
  const inDone = !!today.checkIn, outDone = !!today.checkOut;
  const [label, tone] = STATUS[today.status] || [today.status, "gray"];
  const onLeave = today.status === "Leave";

  let action = null;
  if (!today.faceEnrolled) action = <Button title="Set up face check" onPress={() => router.push({ pathname: "/checkin", params: { mode: "enroll" } })} />;
  else if (onLeave) action = <Text style={s.muted}>You are on leave today.</Text>;
  else if (!inDone) action = <Button title="Check in" onPress={() => router.push({ pathname: "/checkin", params: { mode: "in" } })} />;
  else if (!outDone) action = <Button title="Check out" variant="dark" onPress={() => router.push({ pathname: "/checkin", params: { mode: "out" } })} />;
  else action = <Text style={[s.muted, { color: C.accent, fontWeight: "600" }]}>Done for today. See you tomorrow.</Text>;

  return (
    <Card title="Today" right={<Badge label={label} tone={tone} />}>
      <View style={{ flexDirection: "row", gap: 10, marginBottom: 12 }}>
        <Tile label="Check in" value={formatTime(today.checkIn)} />
        <Tile label="Check out" value={formatTime(today.checkOut)} />
        <Tile label="Worked" value={formatMinutes(today.workMinutes)} />
      </View>
      {!!today.shiftName && <Row label="Shift" value={`${today.shiftName} (${String(today.shiftStart || "").slice(0, 5)} to ${String(today.shiftEnd || "").slice(0, 5)})`} />}
      {today.lateMinutes > 0 && <Row label="Late by" value={`${today.lateMinutes} min`} />}
      {today.geoFence && <Row label="Office" value={`${today.geoFence.branchName}, within ${formatDistance(today.geoFence.radiusMeters)}`} />}
      {!today.faceEnrolled && <Text style={[s.muted, { marginVertical: 8 }]}>Before your first check-in, take one photo of your face. After that, only HR can change it.</Text>}
      <View style={{ marginTop: 10 }}>{action}</View>
    </Card>
  );
}

const Tile = ({ label, value }) => (
  <View style={{ flex: 1, backgroundColor: C.accentSoft, borderRadius: 10, padding: 10 }}>
    <Text style={{ fontSize: 12.5, color: C.ink2 }}>{label}</Text>
    <Text style={{ fontSize: 17, fontWeight: "700", color: C.ink, marginTop: 2 }}>{value}</Text>
  </View>
);
