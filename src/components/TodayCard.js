import React from "react";
import { Text, View } from "react-native";
import { router } from "expo-router";
import { formatDistance, STATUS } from "../lib/format";
import { hhmm, hoursText, liveMinutes, useServerClock } from "../screens/employee/attendance/util";
import { punchRules } from "../screens/employee/attendance/punch";
import { Badge, Button, C, Card, Row, s } from "./ui";

/**
 * Today's attendance with the next action. Used on Home.
 * Works with sessions (many check-ins a day) and follows the company settings: face set-up is asked
 * only when the face check is on. The check-in itself happens on /checkin (it sends client "app").
 */
export default function TodayCard({ today }) {
  const now = useServerClock(today?.serverNow, 30000);
  if (!today) return null;
  const rules = punchRules(today);
  const sessions = today.sessions || [];
  const open = today.openSession || null;
  const first = sessions[0]?.checkIn || today.checkIn;
  const lastOut = open ? null : sessions.length ? sessions[sessions.length - 1].checkOut : today.checkOut;
  const missed = sessions.some((x) => x.isMissed);
  const [label, tone] = STATUS[today.status] || [today.status || "Not marked", "gray"];
  const onLeave = today.status === "Leave";
  const done = !open && !rules.multipleSessions && (sessions.length > 0 || !!today.checkIn);
  const go = (mode) => router.push({ pathname: "/checkin", params: { mode } });

  let action;
  if (rules.faceRequired && !today.faceEnrolled) action = <Button title="Set up face check" onPress={() => go("enroll")} />;
  else if (onLeave) action = <Text style={s.muted}>You are on leave today.</Text>;
  else if (open) action = <Button title="Check out" variant="dark" onPress={() => go("out")} />;
  else if (done) action = <Text style={[s.muted, { color: C.accent, fontWeight: "600" }]}>Done for today. See you tomorrow.</Text>;
  else action = <Button title={sessions.length ? "Check in again" : "Check in"} onPress={() => go("in")} />;

  return (
    <Card title="Today" right={<Badge label={label} tone={tone} />}>
      <View style={{ flexDirection: "row", gap: 10, marginBottom: 12 }}>
        <Tile label="First in" value={hhmm(first)} />
        <Tile label={open ? "Since" : "Last out"} value={hhmm(open ? open.checkIn : lastOut)} />
        <Tile label="Worked" value={hoursText(liveMinutes(today, now))} strong={!!open} />
      </View>
      {open && <Row label="Status" value={`Checked in since ${hhmm(open.checkIn)}`} />}
      {sessions.length > 1 && <Row label="Sessions" value={String(sessions.length)} />}
      {missed && <View style={{ marginVertical: 4 }}><Badge label="Missed check-out" tone="red" /></View>}
      {!!today.shiftName && <Row label="Shift" value={`${today.shiftName} (${hhmm(today.shiftStart)} to ${hhmm(today.shiftEnd)})`} />}
      {today.lateMinutes > 0 && <Row label="Late by" value={`${today.lateMinutes} min`} />}
      {rules.locationRequired && today.geoFence && <Row label="Office" value={`${today.geoFence.branchName}, within ${formatDistance(today.geoFence.radiusMeters)}`} />}
      {rules.faceRequired && !today.faceEnrolled && <Text style={[s.muted, { marginVertical: 8 }]}>Before your first check-in, take one photo of your face. After that, only HR can change it.</Text>}
      <View style={{ marginTop: 10 }}>{action}</View>
    </Card>
  );
}

const Tile = ({ label, value, strong }) => (
  <View style={{ flex: 1, backgroundColor: C.accentSoft, borderRadius: 10, padding: 10 }}>
    <Text style={{ fontSize: 12.5, color: C.ink2 }}>{label}</Text>
    <Text style={{ fontSize: 17, fontWeight: "700", color: strong ? C.accent : C.ink, marginTop: 2 }}>{value}</Text>
  </View>
);
