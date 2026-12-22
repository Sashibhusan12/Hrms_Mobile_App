import React, { useEffect, useState } from "react";
import { Linking, StyleSheet, Text, View } from "react-native";
import { router, Stack } from "expo-router";
import { LinearGradient } from "expo-linear-gradient";
import { Ionicons } from "@expo/vector-icons";
import { get } from "../../src/lib/api";
import { Alert } from "../../src/components/AlertHost";
import { C, ErrorBox, GOLD, Loading, Screen, Tap, useLoad } from "../../src/components/ui";
import { clock, dayLabel, durationText, FacePile, LiveDot, MeetHeader, meetShadow, PHASE, phaseOf, RESPONSE, untilText } from "../../src/components/meet";

export { clock, RESPONSE };

/** Re-render every 30 s so "in 5 min" and "Live now" stay right. */
function useNow(every = 30000) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), every); return () => clearInterval(t); }, [every]);
  return now;
}

const join = (m) => Linking.openURL(m.joinUrl).catch(() => Alert.alert("Could not open the link", m.joinUrl));

/** The next meeting, big and gold, with a Join button when it is about to start. */
function NextCard({ m, now }) {
  const phase = phaseOf(m, now);
  const canJoin = (phase === "live" || phase === "soon") && !!m.joinUrl;
  return (
    <Tap onPress={() => router.push(`/meetings/${m.meetingId}`)} accessibilityRole="button" scale={0.98} style={{ marginTop: -60, marginHorizontal: 16 }}>
      <LinearGradient colors={[GOLD[0], GOLD[1]]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={st.next}>
        <View style={{ flexDirection: "row", alignItems: "center" }}>
          <View style={st.nextTag}>
            {phase === "live" ? <LiveDot size={6} /> : <Ionicons name="sparkles" size={11} color={C.brand} />}
            <Text style={{ color: C.brand, fontSize: 11, fontWeight: "800", marginLeft: 4, letterSpacing: 0.6 }}>
              {phase === "live" ? "LIVE NOW" : "NEXT MEETING"}
            </Text>
          </View>
          <View style={{ flex: 1 }} />
          <Text style={{ color: "#5c4515", fontWeight: "800", fontSize: 13 }}>{phase === "live" ? `ends ${clock(new Date(new Date(m.startsOn).getTime() + m.durationMinutes * 60000).toISOString())}` : untilText(m.startsOn, now)}</Text>
        </View>
        <Text style={st.nextTitle} numberOfLines={2}>{m.title}</Text>
        <View style={{ flexDirection: "row", alignItems: "center", marginTop: 4 }}>
          <Ionicons name="time-outline" size={14} color="#5c4515" />
          <Text style={st.nextMeta}>{dayLabel(m.startsOn)} · {clock(m.startsOn)} · {durationText(m.durationMinutes)}</Text>
        </View>
        <View style={st.nextFoot}>
          <FacePile people={m.participants || []} size={26} ring={GOLD[1]} />
          <View style={{ flex: 1 }} />
          {canJoin ? (
            <Tap onPress={() => join(m)} accessibilityRole="button" style={st.joinBtn}>
              <Ionicons name="videocam" size={17} color="#fff" />
              <Text style={{ color: "#fff", fontWeight: "800", fontSize: 14, marginLeft: 6 }}>Join</Text>
            </Tap>
          ) : (
            <View style={{ flexDirection: "row", alignItems: "center" }}>
              <Text style={{ color: C.brand, fontWeight: "800", fontSize: 13.5 }}>Details</Text>
              <Ionicons name="chevron-forward" size={15} color={C.brand} />
            </View>
          )}
        </View>
      </LinearGradient>
    </Tap>
  );
}

function MeetingCard({ m, now }) {
  const phase = phaseOf(m, now);
  const look = PHASE[phase];
  const cancelled = phase === "cancelled";
  const [label, tone] = m.amOrganizer ? ["Organiser", "blue"] : RESPONSE[m.myResponse] || ["", "gray"];
  const toneColor = { green: C.accent, red: C.red, amber: C.amber, blue: C.blue, gray: C.gray }[tone];
  const toneSoft = { green: C.greenSoft, red: C.redSoft, amber: C.amberSoft, blue: C.blueSoft, gray: C.graySoft }[tone];
  return (
    <Tap onPress={() => router.push(`/meetings/${m.meetingId}`)} accessibilityRole="button" scale={0.98}
      style={[st.card, { borderLeftColor: phase === "live" ? C.red : cancelled || phase === "ended" ? C.line : C.accent }]}>
      <View style={st.timeBox}>
        <Text style={[st.time, (cancelled || phase === "ended") && { color: C.ink2 }]}>{clock(m.startsOn)}</Text>
        <Text style={st.dur}>{durationText(m.durationMinutes)}</Text>
      </View>
      <View style={{ flex: 1, marginLeft: 12 }}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
          {phase === "live" && <LiveDot size={6} />}
          <Text style={[st.cardTitle, cancelled && { textDecorationLine: "line-through", color: C.ink2 }]} numberOfLines={1}>{m.title}</Text>
        </View>
        <Text style={st.org} numberOfLines={1}>
          <Ionicons name="person-outline" size={12} color={C.ink2} /> {m.amOrganizer ? "You" : m.organizerName}
        </Text>
        <View style={{ flexDirection: "row", alignItems: "center", marginTop: 8, gap: 8, flexWrap: "wrap" }}>
          <FacePile people={m.participants || []} size={22} max={3} />
          {(phase === "live" || phase === "soon" || cancelled) && (
            <View style={[st.pill, { backgroundColor: look.bg }]}>
              <Text style={{ color: look.fg, fontSize: 11.5, fontWeight: "800" }}>{phase === "soon" ? untilText(m.startsOn, now) : look.label}</Text>
            </View>
          )}
          {!cancelled && !!label && (
            <View style={[st.pill, { backgroundColor: toneSoft }]}>
              <Text style={{ color: toneColor, fontSize: 11.5, fontWeight: "800" }}>{label}</Text>
            </View>
          )}
        </View>
      </View>
      <Ionicons name="chevron-forward" size={18} color={C.ink2} style={{ alignSelf: "center" }} />
    </Tap>
  );
}

/** Meetings, like the website: upcoming and past, grouped by day. */
export default function Meetings() {
  const [scope, setScope] = useState("upcoming");
  const { data, error, loading, reload } = useLoad(() => get("/Meetings", { scope }), [scope]);
  const now = useNow();

  const list = data || [];
  const next = scope === "upcoming" ? list.find((m) => m.status !== "Cancelled" && phaseOf(m, now) !== "ended") : null;
  const rest = next ? list.filter((m) => m.meetingId !== next.meetingId) : list;
  const days = [];
  rest.forEach((m) => {
    const key = new Date(m.startsOn).toDateString();
    const last = days[days.length - 1];
    if (last && last.key === key) last.items.push(m); else days.push({ key, date: m.startsOn, items: [m] });
  });
  const live = list.filter((m) => phaseOf(m, now) === "live").length;

  return (
    <>
      <Stack.Screen options={{ headerShown: false }} />
      <Screen onRefresh={reload} refreshing={loading && !!data}
        header={
          <View>
            <MeetHeader title="Meetings" bottom={next ? 80 : 20}
              subtitle={!data ? " " : live ? `${live} going on now` : scope === "upcoming" ? `${list.length} coming up` : `${list.length} past meetings`}
              right={(
                <Tap onPress={() => router.push("/meetings/new")} accessibilityRole="button" style={st.newBtn}>
                  <Ionicons name="add" size={19} color={C.brand} />
                  <Text style={{ color: C.brand, fontWeight: "800", fontSize: 14 }}>New</Text>
                </Tap>
              )}>
              <View style={st.seg}>
                {[["upcoming", "Upcoming", "calendar"], ["past", "Past", "time"]].map(([k, text, icon]) => {
                  const on = scope === k;
                  return (
                    <Tap key={k} onPress={() => setScope(k)} accessibilityRole="tab" accessibilityState={{ selected: on }} haptic={!on} style={[st.segBtn, on && st.segOn]}>
                      <Ionicons name={on ? icon : `${icon}-outline`} size={15} color={on ? C.brand : "#fff"} />
                      <Text style={{ color: on ? C.brand : "#fff", fontWeight: "800", fontSize: 13.5, marginLeft: 6 }}>{text}</Text>
                    </Tap>
                  );
                })}
              </View>
            </MeetHeader>
            {next && <NextCard m={next} now={now} />}
          </View>
        }>
        {!!error && <ErrorBox message={error} onRetry={reload} />}
        {loading && !data && <Loading />}
        {data && list.length === 0 && (
          <View style={st.empty}>
            <View style={st.emptyIcon}><Ionicons name="videocam-outline" size={30} color={C.accent} /></View>
            <Text style={{ color: C.ink, fontWeight: "800", fontSize: 17, marginTop: 12 }}>{scope === "upcoming" ? "No meetings coming up" : "No past meetings"}</Text>
            <Text style={{ color: C.ink2, fontSize: 13.5, marginTop: 4, textAlign: "center" }}>Plan one and invite your team. Everyone gets a link to join.</Text>
            {scope === "upcoming" && (
              <Tap onPress={() => router.push("/meetings/new")} accessibilityRole="button" style={st.emptyBtn}>
                <Ionicons name="add-circle" size={19} color={C.brand} />
                <Text style={{ color: C.brand, fontWeight: "800", fontSize: 15, marginLeft: 6 }}>New meeting</Text>
              </Tap>
            )}
          </View>
        )}
        {days.map((d) => (
          <View key={d.key} style={{ marginBottom: 4 }}>
            <View style={st.dayHead}>
              <Text style={st.dayText}>{dayLabel(d.date)}</Text>
              <View style={st.dayLine} />
              <Text style={{ color: C.ink2, fontSize: 12, fontWeight: "700" }}>{d.items.length}</Text>
            </View>
            {d.items.map((m) => <MeetingCard key={m.meetingId} m={m} now={now} />)}
          </View>
        ))}
      </Screen>
    </>
  );
}

const st = StyleSheet.create({
  newBtn: { flexDirection: "row", alignItems: "center", gap: 2, paddingLeft: 10, paddingRight: 14, height: 38, borderRadius: 19, backgroundColor: C.gold },
  seg: { flexDirection: "row", marginTop: 16, padding: 4, borderRadius: 16, backgroundColor: "rgba(255,255,255,0.12)", borderWidth: 1, borderColor: "rgba(255,255,255,0.16)" },
  segBtn: { flex: 1, height: 38, borderRadius: 12, flexDirection: "row", alignItems: "center", justifyContent: "center" },
  segOn: { backgroundColor: "#fff" },
  next: { borderRadius: 22, padding: 16, elevation: 6, shadowColor: "#5c4515", shadowOpacity: 0.25, shadowRadius: 12, shadowOffset: { width: 0, height: 5 } },
  nextTag: { flexDirection: "row", alignItems: "center", paddingHorizontal: 8, paddingVertical: 3, borderRadius: 8, backgroundColor: "rgba(255,255,255,0.55)" },
  nextTitle: { fontSize: 20, fontWeight: "800", color: "#2b210b", marginTop: 10, letterSpacing: -0.3 },
  nextMeta: { fontSize: 13, color: "#5c4515", fontWeight: "600", marginLeft: 5 },
  nextFoot: { flexDirection: "row", alignItems: "center", marginTop: 14, paddingTop: 12, borderTopWidth: 1, borderTopColor: "rgba(92,69,21,0.18)" },
  joinBtn: { flexDirection: "row", alignItems: "center", paddingHorizontal: 16, height: 38, borderRadius: 19, backgroundColor: C.brand },
  dayHead: { flexDirection: "row", alignItems: "center", marginTop: 6, marginBottom: 10 },
  dayText: { color: C.ink, fontSize: 16, fontWeight: "800" },
  dayLine: { flex: 1, height: 1, backgroundColor: C.line, marginHorizontal: 10 },
  card: { flexDirection: "row", backgroundColor: C.card, borderRadius: 16, padding: 14, marginBottom: 10, borderLeftWidth: 4, ...meetShadow },
  timeBox: { width: 58, alignItems: "center", justifyContent: "center", borderRadius: 12, backgroundColor: C.bg, paddingVertical: 8 },
  time: { color: C.brand, fontSize: 17, fontWeight: "800" },
  dur: { color: C.ink2, fontSize: 11.5, fontWeight: "600", marginTop: 1 },
  cardTitle: { flex: 1, color: C.ink, fontSize: 15.5, fontWeight: "800" },
  org: { color: C.ink2, fontSize: 12.5, marginTop: 2 },
  pill: { borderRadius: 9, paddingHorizontal: 8, paddingVertical: 3 },
  empty: { alignItems: "center", backgroundColor: C.card, borderRadius: 18, paddingVertical: 30, paddingHorizontal: 24, ...meetShadow },
  emptyIcon: { width: 64, height: 64, borderRadius: 32, backgroundColor: C.accentSoft, alignItems: "center", justifyContent: "center" },
  emptyBtn: { flexDirection: "row", alignItems: "center", marginTop: 16, paddingHorizontal: 18, height: 46, borderRadius: 23, backgroundColor: C.gold },
});
