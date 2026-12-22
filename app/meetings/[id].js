import React, { useEffect, useState } from "react";
import { Linking, Share, StyleSheet, Text, View } from "react-native";
import { Stack, useLocalSearchParams } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { Alert } from "../../src/components/AlertHost";
import { get, post } from "../../src/lib/api";
import { C, ErrorBox, Loading, Screen, Tap, useLoad } from "../../src/components/ui";
import ChatAvatar from "../../src/components/chat/ChatAvatar";
import { clock, dayLabel, durationText, LiveDot, MeetHeader, meetShadow, PHASE, phaseOf, untilText } from "../../src/components/meet";

const ANSWER = {
  Accepted: { label: "Going", fg: C.accent, bg: C.greenSoft, icon: "checkmark-circle" },
  Declined: { label: "Not going", fg: C.red, bg: C.redSoft, icon: "close-circle" },
  Pending: { label: "Waiting", fg: C.amber, bg: C.amberSoft, icon: "help-circle" },
};

function useNow(every = 30000) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), every); return () => clearInterval(t); }, [every]);
  return now;
}

function Section({ icon, tone = C.accent, soft = C.accentSoft, title, right, children }) {
  return (
    <View style={st.card}>
      <View style={st.cardHead}>
        <View style={[st.cardIcon, { backgroundColor: soft }]}><Ionicons name={icon} size={18} color={tone} /></View>
        <Text style={st.cardTitle}>{title}</Text>
        {right}
      </View>
      {children}
    </View>
  );
}

function RsvpButton({ kind, on, busy, onPress }) {
  const a = ANSWER[kind];
  return (
    <Tap onPress={onPress} disabled={busy} accessibilityRole="radio" accessibilityState={{ selected: on }}
      style={[st.rsvp, on && { backgroundColor: a.fg, borderColor: a.fg }, busy && { opacity: 0.6 }]}>
      <Ionicons name={on ? a.icon : `${a.icon}-outline`} size={20} color={on ? "#fff" : a.fg} />
      <Text style={{ color: on ? "#fff" : C.ink, fontWeight: "800", fontSize: 15, marginLeft: 8 }}>{busy ? "Saving…" : a.label}</Text>
    </Tap>
  );
}

/** One meeting: join, answer, see who is coming; the organiser can cancel it. */
export default function Meeting() {
  const { id } = useLocalSearchParams();
  const { data: m, error, loading, reload, setData } = useLoad(() => get(`/Meetings/${id}`), [id]);
  const [busy, setBusy] = useState("");
  const [err, setErr] = useState("");
  const now = useNow();

  const answer = async (response) => {
    if (m?.myResponse === response) return;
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
  const join = () => Linking.openURL(m.joinUrl).catch(() => Alert.alert("Could not open the link", m.joinUrl));
  const share = () => Share.share({ message: `${m.title}\n${dayLabel(m.startsOn)}, ${clock(m.startsOn)} (${durationText(m.durationMinutes)})\n${m.joinUrl}` }).catch(() => {});

  const phase = phaseOf(m, now);
  const look = PHASE[phase];
  const open = phase === "live" || phase === "soon" || phase === "scheduled";
  const people = m?.participants || [];
  const counts = { Accepted: 0, Declined: 0, Pending: 0 };
  people.forEach((p) => { if (!p.isOrganizer) counts[p.response] = (counts[p.response] || 0) + 1; });
  const endsIso = m ? new Date(new Date(m.startsOn).getTime() + m.durationMinutes * 60000).toISOString() : null;

  return (
    <>
      <Stack.Screen options={{ headerShown: false }} />
      <Screen onRefresh={reload} refreshing={loading && !!m}
        header={(
          <MeetHeader bottom={22}
            right={m && open && !!m.joinUrl ? (
              <Tap onPress={share} accessibilityLabel="Share meeting link" style={st.headBtn}><Ionicons name="share-social-outline" size={19} color="#fff" /></Tap>
            ) : null}>
            {m && (
              <>
                <View style={[st.phase, { backgroundColor: phase === "live" ? "#fff" : "rgba(255,255,255,0.14)" }]}>
                  {phase === "live" ? <LiveDot size={6} /> : <Ionicons name={look.icon} size={13} color={C.goldLight} />}
                  <Text style={{ color: phase === "live" ? C.red : "#fff", fontWeight: "800", fontSize: 12.5, marginLeft: 5 }}>{look.label}</Text>
                </View>
                <Text style={[st.title, phase === "cancelled" && { textDecorationLine: "line-through", opacity: 0.8 }]}>{m.title}</Text>
                <View style={st.whenRow}>
                  <View style={st.whenBit}>
                    <Ionicons name="calendar-outline" size={15} color={C.gold} />
                    <Text style={st.whenText}>{dayLabel(m.startsOn)}</Text>
                  </View>
                  <View style={st.whenBit}>
                    <Ionicons name="time-outline" size={15} color={C.gold} />
                    <Text style={st.whenText}>{clock(m.startsOn)} – {clock(endsIso)}</Text>
                  </View>
                  <View style={st.whenBit}>
                    <Ionicons name="hourglass-outline" size={15} color={C.gold} />
                    <Text style={st.whenText}>{durationText(m.durationMinutes)}</Text>
                  </View>
                </View>
                {(phase === "scheduled" || phase === "soon") && <Text style={st.countdown}>Starts {untilText(m.startsOn, now)}</Text>}
                {phase === "live" && <Text style={st.countdown}>Ends at {clock(endsIso)}</Text>}
              </>
            )}
          </MeetHeader>
        )}>
        {!!error && <ErrorBox message={error} onRetry={reload} />}
        {loading && !m && <Loading />}
        {m && (
          <>
            {open && !!m.joinUrl && (
              <Tap onPress={join} accessibilityRole="button" style={[st.join, phase === "scheduled" && st.joinLater]}>
                <View style={[st.joinIcon, phase === "scheduled" && { backgroundColor: C.accentSoft }]}>
                  <Ionicons name="videocam" size={22} color={phase === "scheduled" ? C.accent : C.brand} />
                </View>
                <View style={{ flex: 1, marginLeft: 12 }}>
                  <Text style={{ color: phase === "scheduled" ? C.ink : C.brand, fontWeight: "800", fontSize: 16.5 }}>{phase === "live" ? "Join now" : "Join meeting"}</Text>
                  <Text style={{ color: phase === "scheduled" ? C.ink2 : "#5c4515", fontSize: 12.5 }} numberOfLines={1}>{m.joinUrl.replace(/^https?:\/\//, "")}</Text>
                </View>
                <Ionicons name="arrow-forward-circle" size={28} color={phase === "scheduled" ? C.accent : C.brand} />
              </Tap>
            )}

            {!!err && <ErrorBox message={err} />}

            {open && !m.amOrganizer && (
              <Section icon="hand-right-outline" title="Are you going?">
                <View style={{ flexDirection: "row", gap: 10 }}>
                  <RsvpButton kind="Accepted" on={m.myResponse === "Accepted"} busy={busy === "Accepted"} onPress={() => answer("Accepted")} />
                  <RsvpButton kind="Declined" on={m.myResponse === "Declined"} busy={busy === "Declined"} onPress={() => answer("Declined")} />
                </View>
                {(!m.myResponse || m.myResponse === "Pending") && <Text style={st.hint}>Let the organiser know.</Text>}
              </Section>
            )}

            <Section icon="person-circle-outline" tone={C.blue} soft={C.blueSoft} title="Organiser">
              <View style={{ flexDirection: "row", alignItems: "center" }}>
                <ChatAvatar name={m.organizerName} userId={m.organizerUserId} hasPhoto={people.find((p) => p.isOrganizer)?.hasPhoto} size={42} />
                <View style={{ marginLeft: 12, flex: 1 }}>
                  <Text style={{ color: C.ink, fontWeight: "800", fontSize: 15 }}>{m.amOrganizer ? `${m.organizerName} (you)` : m.organizerName}</Text>
                  <Text style={{ color: C.ink2, fontSize: 12.5 }}>{people.find((p) => p.isOrganizer)?.designationName || "Organiser"}</Text>
                </View>
              </View>
            </Section>

            {!!m.agenda && (
              <Section icon="document-text-outline" tone="#6b4aa6" soft="#ece5f7" title="Agenda">
                <Text style={{ color: C.ink, fontSize: 14.5, lineHeight: 21 }} selectable>{m.agenda}</Text>
              </Section>
            )}

            <Section icon="people-outline" tone={C.goldDeep} soft={C.goldSoft} title={`People · ${people.length}`}>
              <View style={st.counts}>
                {["Accepted", "Pending", "Declined"].map((k) => (
                  <View key={k} style={[st.count, { backgroundColor: ANSWER[k].bg }]}>
                    <Text style={{ color: ANSWER[k].fg, fontWeight: "800", fontSize: 18 }}>{counts[k] || 0}</Text>
                    <Text style={{ color: ANSWER[k].fg, fontWeight: "700", fontSize: 11.5 }}>{ANSWER[k].label}</Text>
                  </View>
                ))}
              </View>
              {people.map((p, i) => {
                const a = p.isOrganizer ? { label: "Organiser", fg: C.blue, bg: C.blueSoft } : ANSWER[p.response] || ANSWER.Pending;
                return (
                  <View key={p.userId} style={[st.person, i > 0 && st.personLine]}>
                    <ChatAvatar name={p.name} userId={p.userId} hasPhoto={p.hasPhoto} size={38} />
                    <View style={{ flex: 1, marginLeft: 12 }}>
                      <Text style={{ color: C.ink, fontWeight: "700", fontSize: 14.5 }} numberOfLines={1}>{p.name}</Text>
                      {!!p.designationName && <Text style={{ color: C.ink2, fontSize: 12.5 }} numberOfLines={1}>{p.designationName}</Text>}
                    </View>
                    <View style={[st.answer, { backgroundColor: a.bg }]}><Text style={{ color: a.fg, fontSize: 11.5, fontWeight: "800" }}>{a.label}</Text></View>
                  </View>
                );
              })}
            </Section>

            {open && m.canManage && (
              <Tap onPress={cancel} disabled={busy === "cancel"} accessibilityRole="button" style={[st.cancel, busy === "cancel" && { opacity: 0.6 }]}>
                <Ionicons name="close-circle-outline" size={19} color={C.red} />
                <Text style={{ color: C.red, fontWeight: "800", fontSize: 15, marginLeft: 8 }}>{busy === "cancel" ? "Cancelling…" : "Cancel meeting"}</Text>
              </Tap>
            )}
          </>
        )}
      </Screen>
    </>
  );
}

const st = StyleSheet.create({
  headBtn: { width: 40, height: 40, borderRadius: 20, backgroundColor: "rgba(255,255,255,0.15)", alignItems: "center", justifyContent: "center" },
  phase: { flexDirection: "row", alignItems: "center", alignSelf: "flex-start", marginTop: 16, paddingHorizontal: 10, paddingVertical: 5, borderRadius: 12 },
  title: { color: "#fff", fontSize: 25, fontWeight: "800", letterSpacing: -0.4, marginTop: 10 },
  whenRow: { flexDirection: "row", flexWrap: "wrap", gap: 8, marginTop: 14 },
  whenBit: { flexDirection: "row", alignItems: "center", paddingHorizontal: 10, paddingVertical: 6, borderRadius: 12, backgroundColor: "rgba(255,255,255,0.12)" },
  whenText: { color: "#fff", fontWeight: "700", fontSize: 13, marginLeft: 6 },
  countdown: { color: C.goldLight, fontWeight: "800", fontSize: 14, marginTop: 12 },
  join: { flexDirection: "row", alignItems: "center", padding: 14, borderRadius: 18, backgroundColor: C.gold, marginBottom: 12, elevation: 5, shadowColor: "#5c4515", shadowOpacity: 0.2, shadowRadius: 10, shadowOffset: { width: 0, height: 4 } },
  joinLater: { backgroundColor: C.card, elevation: 2, borderWidth: 1.5, borderColor: C.accentSoft },
  joinIcon: { width: 46, height: 46, borderRadius: 14, backgroundColor: "rgba(255,255,255,0.6)", alignItems: "center", justifyContent: "center" },
  card: { backgroundColor: C.card, borderRadius: 18, padding: 16, marginBottom: 12, ...meetShadow },
  cardHead: { flexDirection: "row", alignItems: "center", marginBottom: 12 },
  cardIcon: { width: 34, height: 34, borderRadius: 10, alignItems: "center", justifyContent: "center" },
  cardTitle: { flex: 1, color: C.ink, fontSize: 16, fontWeight: "800", marginLeft: 10 },
  rsvp: { flex: 1, height: 52, borderRadius: 15, flexDirection: "row", alignItems: "center", justifyContent: "center", borderWidth: 1.5, borderColor: C.line, backgroundColor: "#fafcfb" },
  hint: { color: C.ink2, fontSize: 12.5, marginTop: 8 },
  counts: { flexDirection: "row", gap: 8, marginBottom: 8 },
  count: { flex: 1, alignItems: "center", paddingVertical: 10, borderRadius: 14 },
  person: { flexDirection: "row", alignItems: "center", paddingVertical: 10 },
  personLine: { borderTopWidth: 1, borderTopColor: C.line },
  answer: { borderRadius: 9, paddingHorizontal: 8, paddingVertical: 4, marginLeft: 8 },
  cancel: { flexDirection: "row", alignItems: "center", justifyContent: "center", height: 52, borderRadius: 16, backgroundColor: C.redSoft, borderWidth: 1, borderColor: "#f0d0c9", marginTop: 2 },
});
