import React, { useEffect, useState } from "react";
import { KeyboardAvoidingView, Modal, Platform, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { Stack } from "expo-router";
import { LinearGradient } from "expo-linear-gradient";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { Alert } from "../src/components/AlertHost";
import { DateTimePickerAndroid } from "../src/components/PickerHost";
import { api, del, get, post, put } from "../src/lib/api";
import { useSession } from "../src/lib/session";
import { dateOnly, formatDate, fromIso, toIso } from "../src/lib/format";
import { ago } from "../src/lib/notify";
import { C, ErrorBox, GOLD, GRADIENT, Loading, Screen, Tap, useLoad } from "../src/components/ui";
import ChatAvatar from "../src/components/chat/ChatAvatar";
import { MeetHeader, meetShadow } from "../src/components/meet";

/**
 * Everyone sees the live announcements. HR, Admin and SuperAdmin also see the "Manage" tab
 * (scheduled and expired ones too) and can add, edit, pin and delete, like the website.
 */
const STATE = {
  Live: { fg: C.accent, bg: C.greenSoft, icon: "radio-button-on" },
  Scheduled: { fg: C.amber, bg: C.amberSoft, icon: "time" },
  Expired: { fg: C.gray, bg: C.graySoft, icon: "archive" },
};
const blank = { title: "", body: "", departmentId: null, isPinned: false, publishOn: "", expiresOn: "" };

/** One announcement. Long messages fold after a few lines with "Read more". */
function NewsCard({ a, manage, onEdit, onPin, onDelete }) {
  const [open, setOpen] = useState(false);
  const [long, setLong] = useState(false);
  const pinned = !!a.isPinned;
  const state = manage && a.state ? STATE[a.state] : null;
  const when = a.publishOn || a.createdOn;
  const inner = (
    <>
      <View style={{ flexDirection: "row", alignItems: "center" }}>
        <View style={[st.icon, pinned && { backgroundColor: "rgba(255,255,255,0.6)" }]}>
          <Ionicons name={pinned ? "pin" : "megaphone"} size={19} color={pinned ? C.brand : "#b42318"} />
        </View>
        <View style={{ flex: 1, marginLeft: 12 }}>
          <Text style={[st.title, pinned && { color: "#2b210b" }]} numberOfLines={2}>{a.title}</Text>
          <View style={{ flexDirection: "row", alignItems: "center", flexWrap: "wrap", gap: 6, marginTop: 4 }}>
            {pinned && <View style={[st.tag, { backgroundColor: C.brand }]}><Ionicons name="pin" size={10} color={C.gold} /><Text style={[st.tagText, { color: "#fff" }]}>Pinned</Text></View>}
            <View style={[st.tag, { backgroundColor: pinned ? "rgba(255,255,255,0.55)" : C.blueSoft }]}>
              <Ionicons name={a.departmentName ? "people" : "globe-outline"} size={10} color={C.blue} />
              <Text style={[st.tagText, { color: C.blue }]}>{a.departmentName || "Everyone"}</Text>
            </View>
            {state && <View style={[st.tag, { backgroundColor: state.bg }]}><Ionicons name={state.icon} size={10} color={state.fg} /><Text style={[st.tagText, { color: state.fg }]}>{a.state}</Text></View>}
          </View>
        </View>
      </View>

      <Text style={[st.body, pinned && { color: "#3d3115" }]} numberOfLines={open ? undefined : 4} selectable
        onTextLayout={(e) => { if (!open && e.nativeEvent.lines.length >= 4) setLong(true); }}>{a.body}</Text>
      {long && (
        <Tap onPress={() => setOpen(!open)} accessibilityRole="button" hitSlop={8} style={{ alignSelf: "flex-start", marginTop: 4 }}>
          <Text style={{ color: pinned ? C.brand : C.accent, fontWeight: "800", fontSize: 13 }}>{open ? "Show less" : "Read more"}</Text>
        </Tap>
      )}

      <View style={[st.foot, pinned && { borderTopColor: "rgba(92,69,21,0.18)" }]}>
        {!!a.authorName && <ChatAvatar name={a.authorName} size={24} />}
        <Text style={[st.meta, pinned && { color: "#5c4515" }]} numberOfLines={1}>
          {a.authorName ? `${a.authorName} · ` : ""}{ago(when) === "now" ? "just now" : ago(when)}
          {a.expiresOn ? ` · until ${formatDate(a.expiresOn)}` : ""}
        </Text>
      </View>

      {manage && (
        <View style={st.actions}>
          <Tap onPress={onEdit} accessibilityRole="button" style={[st.action, { backgroundColor: C.accentSoft }]}>
            <Ionicons name="create-outline" size={15} color={C.accent} /><Text style={[st.actionText, { color: C.accent }]}>Edit</Text>
          </Tap>
          <Tap onPress={onPin} accessibilityRole="button" style={[st.action, { backgroundColor: C.goldSoft }]}>
            <Ionicons name={pinned ? "pin-outline" : "pin"} size={15} color={C.goldDeep} /><Text style={[st.actionText, { color: C.goldDeep }]}>{pinned ? "Unpin" : "Pin"}</Text>
          </Tap>
          <Tap onPress={onDelete} accessibilityRole="button" style={[st.action, { backgroundColor: C.redSoft }]}>
            <Ionicons name="trash-outline" size={15} color={C.red} /><Text style={[st.actionText, { color: C.red }]}>Delete</Text>
          </Tap>
        </View>
      )}
    </>
  );
  return pinned
    ? <LinearGradient colors={[GOLD[0], "#ecd08f"]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={[st.card, st.pinnedCard]}>{inner}</LinearGradient>
    : <View style={st.card}>{inner}</View>;
}

/** Full-screen form to write or change an announcement. */
function Editor({ form, setForm, depts, busy, err, onSave, onClose }) {
  const insets = useSafeAreaInsets();
  const [focus, setFocus] = useState("");
  if (!form) return null;
  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }));
  const pickDate = (key) => DateTimePickerAndroid.open({
    value: form[key] ? fromIso(form[key]) : new Date(), mode: "date",
    onChange: (e, d) => { if (e.type === "set" && d) setForm((f) => ({ ...f, [key]: toIso(d) })); },
  });
  return (
    <Modal visible animationType="slide" statusBarTranslucent onRequestClose={onClose}>
      <View style={{ flex: 1, backgroundColor: C.bg }}>
        <LinearGradient colors={GRADIENT} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={[st.edHead, { paddingTop: insets.top + 10 }]}>
          <View style={{ flexDirection: "row", alignItems: "center" }}>
            <Tap onPress={onClose} accessibilityLabel="Close" style={st.headBtn}><Ionicons name="close" size={22} color="#fff" /></Tap>
            <View style={{ flex: 1, marginLeft: 12 }}>
              <Text style={{ color: "#fff", fontSize: 21, fontWeight: "800" }}>{form.id ? "Edit announcement" : "New announcement"}</Text>
              <Text style={{ color: "#cfe3da", fontSize: 13 }}>Shown on everyone's phone and the website</Text>
            </View>
          </View>
        </LinearGradient>

        <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
          <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 20 }} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
            <View style={st.edCard}>
              <Text style={st.label}>Title</Text>
              <View style={[st.inputBox, focus === "t" && st.inputFocus]}>
                <Ionicons name="text-outline" size={18} color={focus === "t" ? C.accent : C.ink2} style={{ marginRight: 10 }} />
                <TextInput value={form.title} onChangeText={(t) => set("title", t)} maxLength={200} placeholder="e.g. Office closed on Friday" placeholderTextColor="#8a9792"
                  onFocus={() => setFocus("t")} onBlur={() => setFocus("")} style={st.input} />
              </View>
              <View style={{ flexDirection: "row", alignItems: "baseline", marginTop: 14 }}>
                <Text style={[st.label, { flex: 1 }]}>Message</Text>
                <Text style={{ color: C.ink2, fontSize: 12 }}>{form.body.length}/4000</Text>
              </View>
              <TextInput value={form.body} onChangeText={(t) => set("body", t)} maxLength={4000} multiline textAlignVertical="top"
                placeholder="Write the announcement…" placeholderTextColor="#8a9792" onFocus={() => setFocus("b")} onBlur={() => setFocus("")}
                style={[st.textarea, focus === "b" && st.inputFocus]} />
            </View>

            <View style={st.edCard}>
              <Text style={st.label}>Who sees it</Text>
              <View style={st.pills}>
                {depts.map(([id, name]) => {
                  const on = (form.departmentId || null) === id;
                  return (
                    <Tap key={String(id)} onPress={() => set("departmentId", id)} accessibilityRole="radio" accessibilityState={{ selected: on }} style={[st.pill, on && st.pillOn]}>
                      {id === null && <Ionicons name="globe-outline" size={14} color={on ? C.gold : C.ink2} style={{ marginRight: 5 }} />}
                      <Text style={{ color: on ? "#fff" : C.ink, fontWeight: "700", fontSize: 13.5 }}>{name}</Text>
                    </Tap>
                  );
                })}
              </View>
            </View>

            <View style={st.edCard}>
              <Text style={st.label}>When it shows</Text>
              <View style={{ flexDirection: "row", gap: 10 }}>
                {[["publishOn", "From", "Today", "play-circle-outline"], ["expiresOn", "Until", "No end", "stop-circle-outline"]].map(([k, label, none, icon]) => (
                  <Tap key={k} onPress={() => pickDate(k)} accessibilityRole="button" style={st.pick}>
                    <Ionicons name={icon} size={20} color={C.blue} />
                    <View style={{ marginLeft: 8, flex: 1 }}>
                      <Text style={{ color: C.ink2, fontSize: 11.5, fontWeight: "700" }}>{label}</Text>
                      <Text style={{ color: form[k] ? C.ink : C.ink2, fontSize: 14.5, fontWeight: "800" }} numberOfLines={1}>{form[k] ? formatDate(form[k]) : none}</Text>
                    </View>
                    {!!form[k] && <Tap onPress={() => set(k, "")} accessibilityLabel={`Clear ${label}`} hitSlop={10}><Ionicons name="close-circle" size={18} color={C.ink2} /></Tap>}
                  </Tap>
                ))}
              </View>
            </View>

            <Tap onPress={() => set("isPinned", !form.isPinned)} accessibilityRole="switch" accessibilityState={{ checked: form.isPinned }} scale={0.98}
              style={[st.edCard, st.pinRow, form.isPinned && { borderColor: C.gold, backgroundColor: "#fffbf1" }]}>
              <View style={[st.pinIcon, form.isPinned && { backgroundColor: C.gold }]}><Ionicons name="pin" size={18} color={form.isPinned ? C.brand : C.ink2} /></View>
              <View style={{ flex: 1, marginLeft: 12 }}>
                <Text style={{ color: C.ink, fontWeight: "800", fontSize: 15 }}>Pin to the top</Text>
                <Text style={{ color: C.ink2, fontSize: 12.5 }}>Stays above the others in gold</Text>
              </View>
              <View style={[st.toggle, form.isPinned && st.toggleOn]}><View style={[st.knob, form.isPinned && { alignSelf: "flex-end" }]} /></View>
            </Tap>
          </ScrollView>

          <View style={[st.bar, { paddingBottom: Math.max(insets.bottom, 12) + 6 }]}>
            {!!err && <View style={{ marginBottom: 10 }}><ErrorBox message={err} /></View>}
            <View style={{ flexDirection: "row", gap: 10 }}>
              <Tap onPress={onClose} disabled={busy} accessibilityRole="button" style={[st.btn, { flex: 1, backgroundColor: C.graySoft }]}>
                <Text style={{ color: C.ink, fontWeight: "800", fontSize: 15.5 }}>Cancel</Text>
              </Tap>
              <Tap onPress={onSave} disabled={busy} accessibilityRole="button" style={[st.btn, { flex: 1.6, backgroundColor: C.gold }, busy && { opacity: 0.6 }]}>
                <Ionicons name={busy ? "hourglass-outline" : form.id ? "checkmark-circle" : "megaphone"} size={18} color={C.brand} />
                <Text style={{ color: C.brand, fontWeight: "800", fontSize: 15.5, marginLeft: 8 }}>{busy ? "Saving…" : form.id ? "Save changes" : "Publish"}</Text>
              </Tap>
            </View>
          </View>
        </KeyboardAvoidingView>
      </View>
    </Modal>
  );
}

export default function Announcements() {
  const { user } = useSession();
  const manager = [1, 2, 3].includes(Number(user?.role));
  const [tab, setTab] = useState("live");
  const { data, error, loading, reload } = useLoad(() => (tab === "manage" ? get("/Announcements/manage") : api.announcements()), [tab]);
  const { data: masters } = useLoad(() => (manager ? api.masters().catch(() => null) : null));
  const [form, setForm] = useState(null); // { id?, ...fields }
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const list = (data || []).filter(Boolean);
  const pinned = list.filter((a) => a.isPinned);
  const others = list.filter((a) => !a.isPinned);

  useEffect(() => { if (!manager && tab !== "live") setTab("live"); }, [manager, tab]);

  const body = (f) => ({ title: f.title.trim(), body: f.body.trim(), departmentId: f.departmentId || null, isPinned: !!f.isPinned, publishOn: f.publishOn || null, expiresOn: f.expiresOn || null });
  const edit = (a) => { setErr(""); setForm({ id: a.announcementId, title: a.title || "", body: a.body || "", departmentId: a.departmentId || null, isPinned: !!a.isPinned, publishOn: dateOnly(a.publishOn), expiresOn: dateOnly(a.expiresOn) }); };

  const save = async () => {
    if (!form.title.trim() || !form.body.trim()) { setErr("Enter a title and the message."); return; }
    if (form.publishOn && form.expiresOn && form.expiresOn < form.publishOn) { setErr("The end date must be after the start date."); return; }
    setBusy(true); setErr("");
    try {
      if (form.id) await put(`/Announcements/${form.id}`, body(form)); else await post("/Announcements", body(form));
      setForm(null); reload();
    } catch (e) { setErr(e.message); } finally { setBusy(false); }
  };
  const pin = async (a) => {
    try { await put(`/Announcements/${a.announcementId}`, body({ ...a, publishOn: dateOnly(a.publishOn), expiresOn: dateOnly(a.expiresOn), isPinned: !a.isPinned })); reload(); }
    catch (e) { Alert.alert("Could not change the pin", e.message); }
  };
  const remove = (a) => Alert.alert("Delete this announcement?", a.title, [
    { text: "Keep", style: "cancel" },
    { text: "Delete", style: "destructive", onPress: async () => { try { await del(`/Announcements/${a.announcementId}`); reload(); } catch (e) { Alert.alert("Could not delete", e.message); } } },
  ]);

  const depts = [[null, "Everyone"], ...((masters?.departments || []).map((d) => [d.id, d.name]))];
  const manage = manager && tab === "manage";
  const card = (a) => (
    <NewsCard key={a.announcementId || a.title} a={a} manage={manage} onEdit={() => edit(a)} onPin={() => pin(a)} onDelete={() => remove(a)} />
  );

  return (
    <>
      <Stack.Screen options={{ headerShown: false }} />
      <Screen onRefresh={reload} refreshing={loading && !!data}
        header={(
          <MeetHeader title="Announcements" bottom={20}
            subtitle={!data ? " " : `${list.length} ${manage ? "in all" : "live now"}${pinned.length ? ` · ${pinned.length} pinned` : ""}`}
            right={manager ? (
              <Tap onPress={() => { setErr(""); setForm({ ...blank }); }} accessibilityRole="button" style={st.newBtn}>
                <Ionicons name="add" size={19} color={C.brand} />
                <Text style={{ color: C.brand, fontWeight: "800", fontSize: 14 }}>New</Text>
              </Tap>
            ) : null}>
            {manager && (
              <View style={st.seg}>
                {[["live", "Live now", "radio"], ["manage", "Manage all", "settings"]].map(([k, text, icon]) => {
                  const on = tab === k;
                  return (
                    <Tap key={k} onPress={() => setTab(k)} accessibilityRole="tab" accessibilityState={{ selected: on }} haptic={!on} style={[st.segBtn, on && { backgroundColor: "#fff" }]}>
                      <Ionicons name={on ? icon : `${icon}-outline`} size={15} color={on ? C.brand : "#fff"} />
                      <Text style={{ color: on ? C.brand : "#fff", fontWeight: "800", fontSize: 13.5, marginLeft: 6 }}>{text}</Text>
                    </Tap>
                  );
                })}
              </View>
            )}
          </MeetHeader>
        )}>
        {!!error && <ErrorBox message={error} onRetry={reload} />}
        {loading && !data && <Loading />}
        {data && list.length === 0 && (
          <View style={st.empty}>
            <View style={st.emptyIcon}><Ionicons name="megaphone-outline" size={30} color="#b42318" /></View>
            <Text style={{ color: C.ink, fontWeight: "800", fontSize: 17, marginTop: 12 }}>No announcements right now</Text>
            <Text style={{ color: C.ink2, fontSize: 13.5, marginTop: 4, textAlign: "center" }}>Company news and updates from HR will show here.</Text>
          </View>
        )}
        {pinned.length > 0 && (
          <>
            <View style={st.groupHead}><Ionicons name="pin" size={13} color={C.goldDeep} /><Text style={st.groupText}>Pinned</Text><View style={st.groupLine} /></View>
            {pinned.map(card)}
          </>
        )}
        {others.length > 0 && (
          <>
            {pinned.length > 0 && <View style={st.groupHead}><Ionicons name="newspaper-outline" size={13} color={C.ink2} /><Text style={st.groupText}>Latest</Text><View style={st.groupLine} /></View>}
            {others.map(card)}
          </>
        )}
      </Screen>
      <Editor form={form} setForm={setForm} depts={depts} busy={busy} err={err} onSave={save} onClose={() => !busy && setForm(null)} />
    </>
  );
}

const st = StyleSheet.create({
  newBtn: { flexDirection: "row", alignItems: "center", gap: 2, paddingLeft: 10, paddingRight: 14, height: 38, borderRadius: 19, backgroundColor: C.gold },
  seg: { flexDirection: "row", marginTop: 16, padding: 4, borderRadius: 16, backgroundColor: "rgba(255,255,255,0.12)", borderWidth: 1, borderColor: "rgba(255,255,255,0.16)" },
  segBtn: { flex: 1, height: 38, borderRadius: 12, flexDirection: "row", alignItems: "center", justifyContent: "center" },
  groupHead: { flexDirection: "row", alignItems: "center", marginTop: 4, marginBottom: 10 },
  groupText: { color: C.ink2, fontSize: 12.5, fontWeight: "800", letterSpacing: 0.8, textTransform: "uppercase", marginLeft: 6 },
  groupLine: { flex: 1, height: 1, backgroundColor: C.line, marginLeft: 10 },
  card: { backgroundColor: C.card, borderRadius: 18, padding: 16, marginBottom: 12, ...meetShadow },
  pinnedCard: { elevation: 5, shadowColor: "#5c4515", shadowOpacity: 0.2 },
  icon: { width: 42, height: 42, borderRadius: 13, backgroundColor: "#fdecea", alignItems: "center", justifyContent: "center" },
  title: { color: C.ink, fontSize: 16, fontWeight: "800", letterSpacing: -0.2 },
  tag: { flexDirection: "row", alignItems: "center", gap: 3, borderRadius: 8, paddingHorizontal: 7, paddingVertical: 3 },
  tagText: { fontSize: 11, fontWeight: "800" },
  body: { color: C.ink, fontSize: 14.5, lineHeight: 21, marginTop: 12 },
  foot: { flexDirection: "row", alignItems: "center", gap: 8, marginTop: 12, paddingTop: 10, borderTopWidth: 1, borderTopColor: C.line },
  meta: { flex: 1, color: C.ink2, fontSize: 12.5, fontWeight: "600" },
  actions: { flexDirection: "row", gap: 8, marginTop: 12 },
  action: { flex: 1, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 5, height: 36, borderRadius: 12 },
  actionText: { fontWeight: "800", fontSize: 13 },
  empty: { alignItems: "center", backgroundColor: C.card, borderRadius: 18, paddingVertical: 30, paddingHorizontal: 24, ...meetShadow },
  emptyIcon: { width: 64, height: 64, borderRadius: 32, backgroundColor: "#fdecea", alignItems: "center", justifyContent: "center" },
  edHead: { paddingHorizontal: 16, paddingBottom: 18, borderBottomLeftRadius: 24, borderBottomRightRadius: 24 },
  headBtn: { width: 40, height: 40, borderRadius: 20, backgroundColor: "rgba(255,255,255,0.15)", alignItems: "center", justifyContent: "center" },
  edCard: { backgroundColor: C.card, borderRadius: 18, padding: 16, marginBottom: 12, borderWidth: 1.5, borderColor: "transparent", ...meetShadow },
  label: { color: C.ink, fontSize: 13.5, fontWeight: "800", marginBottom: 7 },
  inputBox: { flexDirection: "row", alignItems: "center", minHeight: 50, borderWidth: 1.5, borderColor: C.line, borderRadius: 14, paddingHorizontal: 14, backgroundColor: "#fafcfb" },
  inputFocus: { borderColor: C.accent, backgroundColor: "#fff" },
  input: { flex: 1, fontSize: 15.5, color: C.ink, paddingVertical: 10 },
  textarea: { minHeight: 130, maxHeight: 260, borderWidth: 1.5, borderColor: C.line, borderRadius: 14, padding: 14, fontSize: 15, lineHeight: 21, color: C.ink, backgroundColor: "#fafcfb" },
  pills: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  pill: { flexDirection: "row", alignItems: "center", paddingHorizontal: 13, paddingVertical: 8, borderRadius: 18, borderWidth: 1.5, borderColor: C.line, backgroundColor: "#fafcfb" },
  pillOn: { backgroundColor: C.brand, borderColor: C.brand },
  pick: { flex: 1, flexDirection: "row", alignItems: "center", padding: 12, borderRadius: 15, borderWidth: 1.5, borderColor: C.line, backgroundColor: "#fafcfb" },
  pinRow: { flexDirection: "row", alignItems: "center" },
  pinIcon: { width: 40, height: 40, borderRadius: 12, backgroundColor: C.graySoft, alignItems: "center", justifyContent: "center" },
  toggle: { width: 46, height: 28, borderRadius: 14, backgroundColor: C.line, padding: 3, justifyContent: "center" },
  toggleOn: { backgroundColor: C.accent },
  knob: { width: 22, height: 22, borderRadius: 11, backgroundColor: "#fff" },
  bar: { paddingHorizontal: 16, paddingTop: 12, backgroundColor: C.card, borderTopWidth: 1, borderTopColor: C.line, elevation: 12, shadowColor: "#000", shadowOpacity: 0.08, shadowRadius: 10, shadowOffset: { width: 0, height: -3 } },
  btn: { height: 52, borderRadius: 15, flexDirection: "row", alignItems: "center", justifyContent: "center" },
});
