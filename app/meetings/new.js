import React, { useEffect, useState } from "react";
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { router, Stack } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { DateTimePickerAndroid } from "../../src/components/PickerHost";
import { get, post } from "../../src/lib/api";
import { C, ErrorBox, Loading, Tap } from "../../src/components/ui";
import ChatAvatar from "../../src/components/chat/ChatAvatar";
import { clock, dayLabel, durationText, MeetHeader, meetShadow } from "../../src/components/meet";

const DURATIONS = [15, 30, 45, 60, 90, 120];

/** Next half hour from now. */
function nextSlot() {
  const d = new Date();
  d.setSeconds(0, 0);
  d.setMinutes(d.getMinutes() < 30 ? 30 : 60);
  return d;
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

function Input({ label, icon, optional, multiline, ...props }) {
  const [focus, setFocus] = useState(false);
  return (
    <View style={{ marginBottom: 14 }}>
      <Text style={st.label}>{label}{optional ? <Text style={{ color: C.ink2, fontWeight: "600" }}>  (optional)</Text> : null}</Text>
      <View style={[st.inputBox, multiline && { alignItems: "flex-start", minHeight: 90 }, focus && st.inputFocus]}>
        {!!icon && <Ionicons name={icon} size={18} color={focus ? C.accent : C.ink2} style={{ marginRight: 10, marginTop: multiline ? 12 : 0 }} />}
        <TextInput placeholderTextColor="#8a9792" multiline={multiline} textAlignVertical={multiline ? "top" : "center"} {...props}
          style={[st.input, multiline && { paddingTop: 11, minHeight: 86 }]} onFocus={() => setFocus(true)} onBlur={() => setFocus(false)} />
      </View>
    </View>
  );
}

/** Plan a meeting. The server checks the same rules as the website (title, time, people, https link). */
export default function NewMeeting() {
  const insets = useSafeAreaInsets();
  const [title, setTitle] = useState("");
  const [agenda, setAgenda] = useState("");
  const [when, setWhen] = useState(nextSlot());
  const [duration, setDuration] = useState(30);
  const [linkMode, setLinkMode] = useState("auto");
  const [customUrl, setCustomUrl] = useState("");
  const [people, setPeople] = useState([]); // chosen
  const [q, setQ] = useState("");
  const [term, setTerm] = useState("");
  const [found, setFound] = useState(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");

  // Wait until typing stops, then search the company directory.
  useEffect(() => { const t = setTimeout(() => setTerm(q.trim()), 250); return () => clearTimeout(t); }, [q]);
  useEffect(() => {
    let live = true;
    setFound(null);
    get("/Chat/directory", { search: term }).then((r) => live && setFound(r || [])).catch(() => live && setFound([]));
    return () => { live = false; };
  }, [term]);

  const pickDate = () => DateTimePickerAndroid.open({ value: when, mode: "date", minimumDate: new Date(), onChange: (e, d) => {
    if (e.type !== "set" || !d) return;
    const n = new Date(when); n.setFullYear(d.getFullYear(), d.getMonth(), d.getDate()); setWhen(n);
  } });
  const pickTime = () => DateTimePickerAndroid.open({ value: when, mode: "time", is24Hour: true, onChange: (e, d) => {
    if (e.type !== "set" || !d) return;
    const n = new Date(when); n.setHours(d.getHours(), d.getMinutes(), 0, 0); setWhen(n);
  } });

  const toggle = (p) => setPeople((list) => (list.some((x) => x.userId === p.userId) ? list.filter((x) => x.userId !== p.userId) : [...list, p]));

  const save = async () => {
    if (!title.trim()) { setErr("Give the meeting a title."); return; }
    if (when.getTime() < Date.now() - 60000) { setErr("Pick a time that is still to come."); return; }
    if (!people.length) { setErr("Choose at least one person to invite."); return; }
    if (linkMode === "custom" && !/^https:\/\//i.test(customUrl.trim())) { setErr("The meeting link must start with https://"); return; }
    setBusy(true); setErr("");
    try {
      const m = await post("/Meetings", {
        title: title.trim(), agenda: agenda.trim() || null, startsOn: when.toISOString(), durationMinutes: duration,
        linkMode, customUrl: linkMode === "custom" ? customUrl.trim() : null, participantUserIds: people.map((p) => p.userId),
      });
      router.replace(`/meetings/${m.meetingId}`);
    } catch (e) { setErr(e.message); } finally { setBusy(false); }
  };

  const ends = new Date(when.getTime() + duration * 60000);
  const iso = when.toISOString();

  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <Stack.Screen options={{ headerShown: false }} />
      <MeetHeader title="New meeting" subtitle="Invite your team; everyone gets a link to join" bottom={20} />
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
        <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 20 }} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
          <Section icon="create-outline" title="Details">
            <Input label="Title" icon="text-outline" value={title} onChangeText={setTitle} maxLength={200} placeholder="e.g. Weekly team sync" />
            <Input label="Agenda" optional icon="list-outline" value={agenda} onChangeText={setAgenda} maxLength={4000} multiline placeholder="What will you talk about?" />
          </Section>

          <Section icon="calendar-outline" tone={C.blue} soft={C.blueSoft} title="When">
            <View style={{ flexDirection: "row", gap: 10 }}>
              <Tap onPress={pickDate} accessibilityRole="button" accessibilityLabel={`Date, ${dayLabel(iso)}. Change`} style={st.pick}>
                <Ionicons name="calendar" size={20} color={C.blue} />
                <View style={{ marginLeft: 10, flex: 1 }}>
                  <Text style={st.pickLabel}>Date</Text>
                  <Text style={st.pickValue} numberOfLines={1}>{dayLabel(iso)}</Text>
                </View>
              </Tap>
              <Tap onPress={pickTime} accessibilityRole="button" accessibilityLabel={`Start time, ${clock(iso)}. Change`} style={[st.pick, { flex: 0.8 }]}>
                <Ionicons name="time" size={20} color={C.blue} />
                <View style={{ marginLeft: 10, flex: 1 }}>
                  <Text style={st.pickLabel}>Starts</Text>
                  <Text style={st.pickValue}>{clock(iso)}</Text>
                </View>
              </Tap>
            </View>
            <Text style={[st.label, { marginTop: 16 }]}>How long</Text>
            <View style={st.durGrid}>
              {DURATIONS.map((d) => {
                const on = duration === d;
                return (
                  <Tap key={d} onPress={() => setDuration(d)} accessibilityRole="radio" accessibilityState={{ selected: on }} style={[st.dur, on && st.durOn]}>
                    <Text style={{ color: on ? "#fff" : C.ink, fontWeight: "800", fontSize: 14 }}>{durationText(d)}</Text>
                  </Tap>
                );
              })}
            </View>
            <View style={st.endsRow}>
              <Ionicons name="flag-outline" size={15} color={C.accent} />
              <Text style={{ color: C.accent, fontWeight: "700", fontSize: 13, marginLeft: 6 }}>Ends at {clock(ends.toISOString())}</Text>
            </View>
          </Section>

          <Section icon="link-outline" tone="#6b4aa6" soft="#ece5f7" title="Meeting link">
            {[["auto", "Make one for me", "A video room is created automatically", "sparkles"], ["custom", "Use my link", "Google Meet, Zoom, Teams…", "link"]].map(([k, text, sub, icon]) => {
              const on = linkMode === k;
              return (
                <Tap key={k} onPress={() => setLinkMode(k)} accessibilityRole="radio" accessibilityState={{ selected: on }} scale={0.98} style={[st.option, on && st.optionOn]}>
                  <View style={[st.optIcon, on && { backgroundColor: C.brand }]}><Ionicons name={icon} size={18} color={on ? C.gold : C.ink2} /></View>
                  <View style={{ flex: 1, marginLeft: 12 }}>
                    <Text style={{ color: C.ink, fontWeight: "800", fontSize: 14.5 }}>{text}</Text>
                    <Text style={{ color: C.ink2, fontSize: 12.5 }}>{sub}</Text>
                  </View>
                  <Ionicons name={on ? "radio-button-on" : "radio-button-off"} size={22} color={on ? C.accent : C.line} />
                </Tap>
              );
            })}
            {linkMode === "custom" && (
              <View style={{ marginTop: 4 }}>
                <Input label="Link" icon="globe-outline" value={customUrl} onChangeText={setCustomUrl} autoCapitalize="none" keyboardType="url" placeholder="https://…" />
              </View>
            )}
          </Section>

          <Section icon="people-outline" tone={C.goldDeep} soft={C.goldSoft} title="Invite"
            right={people.length > 0 ? <View style={st.countPill}><Text style={{ color: "#fff", fontWeight: "800", fontSize: 12 }}>{people.length}</Text></View> : null}>
            {people.length > 0 && (
              <View style={st.chosen}>
                {people.map((p) => (
                  <Tap key={p.userId} onPress={() => toggle(p)} accessibilityLabel={`Remove ${p.name}`} style={st.chip}>
                    <ChatAvatar name={p.name} userId={p.userId} hasPhoto={p.hasPhoto} size={24} />
                    <Text style={{ color: C.brand, fontWeight: "700", fontSize: 13, marginLeft: 6, maxWidth: 120 }} numberOfLines={1}>{p.name.split(" ")[0]}</Text>
                    <Ionicons name="close-circle" size={16} color={C.accent} style={{ marginLeft: 4 }} />
                  </Tap>
                ))}
              </View>
            )}
            <View style={st.search}>
              <Ionicons name="search" size={18} color={C.ink2} />
              <TextInput value={q} onChangeText={setQ} placeholder="Find people" placeholderTextColor="#8a9792" style={st.searchInput} accessibilityLabel="Find people" />
              {!!q && <Tap onPress={() => setQ("")} accessibilityLabel="Clear search" hitSlop={10}><Ionicons name="close-circle" size={18} color={C.ink2} /></Tap>}
            </View>
            {!found && <Loading />}
            {found && found.length === 0 && <Text style={{ color: C.ink2, textAlign: "center", paddingVertical: 14 }}>No one found.</Text>}
            {(found || []).slice(0, 30).map((p, i) => {
              const on = people.some((x) => x.userId === p.userId);
              return (
                <Tap key={p.userId} onPress={() => toggle(p)} accessibilityRole="checkbox" accessibilityState={{ checked: on }} scale={0.98} style={[st.person, i > 0 && st.personLine]}>
                  <ChatAvatar name={p.name} userId={p.userId} hasPhoto={p.hasPhoto} online={p.isOnline} size={40} />
                  <View style={{ flex: 1, marginLeft: 12 }}>
                    <Text style={{ color: C.ink, fontWeight: "700", fontSize: 14.5 }} numberOfLines={1}>{p.name}</Text>
                    <Text style={{ color: C.ink2, fontSize: 12.5 }} numberOfLines={1}>{[p.designationName, p.departmentName].filter(Boolean).join(" · ") || " "}</Text>
                  </View>
                  <View style={[st.check, on && st.checkOn]}>{on && <Ionicons name="checkmark" size={16} color="#fff" />}</View>
                </Tap>
              );
            })}
          </Section>
        </ScrollView>

        <View style={[st.bar, { paddingBottom: Math.max(insets.bottom, 12) + 6 }]}>
          {!!err && <View style={{ marginBottom: 10 }}><ErrorBox message={err} /></View>}
          <Tap onPress={save} disabled={busy} accessibilityRole="button" style={[st.send, busy && { opacity: 0.6 }]}>
            <Ionicons name={busy ? "hourglass-outline" : "paper-plane"} size={18} color={C.brand} />
            <Text style={{ color: C.brand, fontWeight: "800", fontSize: 16, marginLeft: 8 }}>
              {busy ? "Sending…" : people.length ? `Send ${people.length} ${people.length === 1 ? "invitation" : "invitations"}` : "Send invitations"}
            </Text>
          </Tap>
        </View>
      </KeyboardAvoidingView>
    </View>
  );
}

const st = StyleSheet.create({
  card: { backgroundColor: C.card, borderRadius: 18, padding: 16, marginBottom: 12, ...meetShadow },
  cardHead: { flexDirection: "row", alignItems: "center", marginBottom: 14 },
  cardIcon: { width: 34, height: 34, borderRadius: 10, alignItems: "center", justifyContent: "center" },
  cardTitle: { flex: 1, color: C.ink, fontSize: 16, fontWeight: "800", marginLeft: 10 },
  label: { color: C.ink, fontSize: 13.5, fontWeight: "800", marginBottom: 7 },
  inputBox: { flexDirection: "row", alignItems: "center", minHeight: 50, borderWidth: 1.5, borderColor: C.line, borderRadius: 14, paddingHorizontal: 14, backgroundColor: "#fafcfb" },
  inputFocus: { borderColor: C.accent, backgroundColor: "#fff" },
  input: { flex: 1, fontSize: 15.5, color: C.ink, paddingVertical: 10 },
  pick: { flex: 1, flexDirection: "row", alignItems: "center", padding: 12, borderRadius: 15, borderWidth: 1.5, borderColor: C.line, backgroundColor: "#fafcfb" },
  pickLabel: { color: C.ink2, fontSize: 11.5, fontWeight: "700" },
  pickValue: { color: C.ink, fontSize: 15.5, fontWeight: "800", marginTop: 1 },
  durGrid: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  dur: { width: "31%", flexGrow: 1, height: 42, borderRadius: 12, alignItems: "center", justifyContent: "center", borderWidth: 1.5, borderColor: C.line, backgroundColor: "#fafcfb" },
  durOn: { backgroundColor: C.brand, borderColor: C.brand },
  endsRow: { flexDirection: "row", alignItems: "center", marginTop: 12, padding: 10, borderRadius: 12, backgroundColor: C.accentSoft },
  option: { flexDirection: "row", alignItems: "center", padding: 12, borderRadius: 15, borderWidth: 1.5, borderColor: C.line, backgroundColor: "#fafcfb", marginBottom: 10 },
  optionOn: { borderColor: C.accent, backgroundColor: "#f4faf7" },
  optIcon: { width: 38, height: 38, borderRadius: 11, backgroundColor: C.graySoft, alignItems: "center", justifyContent: "center" },
  countPill: { minWidth: 26, height: 22, paddingHorizontal: 7, borderRadius: 11, backgroundColor: C.accent, alignItems: "center", justifyContent: "center" },
  chosen: { flexDirection: "row", flexWrap: "wrap", gap: 6, marginBottom: 12 },
  chip: { flexDirection: "row", alignItems: "center", paddingLeft: 4, paddingRight: 8, paddingVertical: 4, borderRadius: 18, backgroundColor: C.accentSoft },
  search: { flexDirection: "row", alignItems: "center", height: 46, borderRadius: 14, paddingHorizontal: 12, backgroundColor: C.bg, marginBottom: 6 },
  searchInput: { flex: 1, marginLeft: 8, fontSize: 15, color: C.ink },
  person: { flexDirection: "row", alignItems: "center", paddingVertical: 10 },
  personLine: { borderTopWidth: 1, borderTopColor: C.line },
  check: { width: 26, height: 26, borderRadius: 13, borderWidth: 2, borderColor: C.line, alignItems: "center", justifyContent: "center" },
  checkOn: { backgroundColor: C.accent, borderColor: C.accent },
  bar: { paddingHorizontal: 16, paddingTop: 12, backgroundColor: C.card, borderTopWidth: 1, borderTopColor: C.line, elevation: 12, shadowColor: "#000", shadowOpacity: 0.08, shadowRadius: 10, shadowOffset: { width: 0, height: -3 } },
  send: { height: 54, borderRadius: 16, flexDirection: "row", alignItems: "center", justifyContent: "center", backgroundColor: C.gold },
});
