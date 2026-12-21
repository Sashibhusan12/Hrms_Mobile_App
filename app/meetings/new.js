import React, { useEffect, useState } from "react";
import { Text, View } from "react-native";
import { router } from "expo-router";
import { DateTimePickerAndroid } from "@react-native-community/datetimepicker";
import { Ionicons } from "@expo/vector-icons";
import { get, post } from "../../src/lib/api";
import { formatDate } from "../../src/lib/format";
import { Button, C, Card, Empty, ErrorBox, Field, Loading, Screen, s, Tap } from "../../src/components/ui";
import { Chips, SearchBox } from "../../src/components/kit";

const DURATIONS = [[15, "15 min"], [30, "30 min"], [45, "45 min"], [60, "1 hour"], [90, "1½ hours"], [120, "2 hours"]];

/** Next half hour from now. */
function nextSlot() {
  const d = new Date();
  d.setSeconds(0, 0);
  d.setMinutes(d.getMinutes() < 30 ? 30 : 60);
  return d;
}

/** Plan a meeting. The server checks the same rules as the website (title, time, people, https link). */
export default function NewMeeting() {
  const [title, setTitle] = useState("");
  const [agenda, setAgenda] = useState("");
  const [when, setWhen] = useState(nextSlot());
  const [duration, setDuration] = useState(30);
  const [linkMode, setLinkMode] = useState("auto");
  const [customUrl, setCustomUrl] = useState("");
  const [people, setPeople] = useState([]); // chosen
  const [q, setQ] = useState("");
  const [found, setFound] = useState(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");

  useEffect(() => {
    let live = true;
    get("/Chat/directory", { search: q }).then((r) => live && setFound(r || [])).catch(() => live && setFound([]));
    return () => { live = false; };
  }, [q]);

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

  return (
    <Screen>
      <Card>
        <Field label="Title" value={title} onChangeText={setTitle} maxLength={200} />
        <Field label="Agenda (optional)" value={agenda} onChangeText={setAgenda} multiline maxLength={4000} />
        <View style={{ flexDirection: "row", gap: 10, marginBottom: 12 }}>
          <Button title={formatDate(when.toISOString())} variant="ghost" onPress={pickDate} style={{ flex: 1 }} />
          <Button title={when.toTimeString().slice(0, 5)} variant="ghost" onPress={pickTime} style={{ flex: 1 }} />
        </View>
        <Text style={[s.muted, { marginBottom: 6 }]}>How long</Text>
        <Chips options={DURATIONS} value={duration} onChange={setDuration} />
        <Text style={[s.muted, { marginBottom: 6 }]}>Meeting link</Text>
        <Chips options={[["auto", "Make one for me"], ["custom", "Use my link"]]} value={linkMode} onChange={setLinkMode} />
        {linkMode === "custom" && <Field label="Link (https://…)" value={customUrl} onChangeText={setCustomUrl} autoCapitalize="none" keyboardType="url" />}
      </Card>
      <Card title={`Invite (${people.length})`}>
        {people.length > 0 && (
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6, marginBottom: 10 }}>
            {people.map((p) => (
              <Tap key={p.userId} onPress={() => toggle(p)} accessibilityLabel={`Remove ${p.name}`} style={{ flexDirection: "row", alignItems: "center", backgroundColor: C.accentSoft, borderRadius: 16, paddingHorizontal: 10, paddingVertical: 5 }}>
                <Text style={{ color: C.accent, fontWeight: "600" }}>{p.name}</Text>
                <Ionicons name="close" size={14} color={C.accent} style={{ marginLeft: 4 }} />
              </Tap>
            ))}
          </View>
        )}
        <SearchBox value={q} onChange={setQ} placeholder="Find people" delay={250} />
        {!found && <Loading />}
        {found && found.length === 0 && <Empty text="No one found." />}
        {(found || []).slice(0, 25).map((p) => {
          const on = people.some((x) => x.userId === p.userId);
          return (
            <Tap key={p.userId} onPress={() => toggle(p)} accessibilityRole="checkbox" accessibilityState={{ checked: on }} style={{ flexDirection: "row", alignItems: "center", paddingVertical: 8 }}>
              <Ionicons name={on ? "checkbox" : "square-outline"} size={22} color={on ? C.accent : C.ink2} />
              <View style={{ flex: 1, marginLeft: 10 }}>
                <Text style={s.body}>{p.name}</Text>
                <Text style={s.muted} numberOfLines={1}>{[p.designationName, p.departmentName].filter(Boolean).join(" · ")}</Text>
              </View>
            </Tap>
          );
        })}
      </Card>
      {!!err && <ErrorBox message={err} />}
      <Button title="Send invitations" onPress={save} loading={busy} style={{ marginBottom: 20 }} />
    </Screen>
  );
}
