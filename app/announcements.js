import React, { useState } from "react";
import { Text, View } from "react-native";
import { Alert } from "../src/components/AlertHost";
import { DateTimePickerAndroid } from "@react-native-community/datetimepicker";
import { api, del, get, post, put } from "../src/lib/api";
import { useSession } from "../src/lib/session";
import { dateOnly, formatDate, fromIso, toIso } from "../src/lib/format";
import { Badge, Button, C, Card, Empty, ErrorBox, Field, Loading, Screen, s, SwitchRow, useLoad, Tap } from "../src/components/ui";
import { Chips, Sheet } from "../src/components/kit";

/**
 * Everyone sees the live announcements. HR, Admin and SuperAdmin also see the "Manage" tab
 * (scheduled and expired ones too) and can add, edit, pin and delete, like the website.
 */
const STATE = { Live: "green", Scheduled: "amber", Expired: "gray" };
const blank = { title: "", body: "", departmentId: null, isPinned: false, publishOn: "", expiresOn: "" };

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
  const pickDate = (key) => DateTimePickerAndroid.open({ value: form[key] ? fromIso(form[key]) : new Date(), mode: "date", onChange: (e, d) => { if (e.type === "set" && d) setForm((f) => ({ ...f, [key]: toIso(d) })); } });

  const depts = [[null, "Everyone"], ...((masters?.departments || []).map((d) => [d.id, d.name]))];

  return (
    <Screen onRefresh={reload} refreshing={loading && !!data}>
      {manager && (
        <>
          <Button title="New announcement" onPress={() => { setErr(""); setForm({ ...blank }); }} style={{ marginBottom: 12 }} />
          <Chips options={[["live", "Live now"], ["manage", "All (manage)"]]} value={tab} onChange={setTab} />
        </>
      )}
      {!!error && <ErrorBox message={error} onRetry={reload} />}
      {loading && !data && <Loading />}
      {data && list.length === 0 && <Card><Empty text="No announcements right now." /></Card>}
      {list.map((a) => (
        <Card key={a.announcementId || a.title} title={a.title} right={
          <View style={{ flexDirection: "row", gap: 6 }}>
            {a.isPinned && <Badge label="Pinned" tone="blue" />}
            {tab === "manage" && !!a.state && <Badge label={a.state} tone={STATE[a.state] || "gray"} />}
          </View>
        }>
          <Text style={[s.body, { marginBottom: 8 }]}>{a.body}</Text>
          <Text style={s.muted}>{formatDate(a.publishOn || a.createdOn)}{a.expiresOn ? ` to ${formatDate(a.expiresOn)}` : ""}{a.departmentName ? `, ${a.departmentName}` : ""}{a.authorName ? `, by ${a.authorName}` : ""}</Text>
          {manager && tab === "manage" && (
            <View style={{ flexDirection: "row", gap: 16, marginTop: 10 }}>
              <Tap onPress={() => edit(a)}><Text style={{ color: C.accent, fontWeight: "700" }}>Edit</Text></Tap>
              <Tap onPress={() => pin(a)}><Text style={{ color: C.accent, fontWeight: "700" }}>{a.isPinned ? "Unpin" : "Pin"}</Text></Tap>
              <Tap onPress={() => remove(a)}><Text style={{ color: C.red, fontWeight: "700" }}>Delete</Text></Tap>
            </View>
          )}
        </Card>
      ))}

      <Sheet visible={!!form} onClose={() => setForm(null)} title={form?.id ? "Edit announcement" : "New announcement"}>
        {form && (
          <>
            <Field label="Title" value={form.title} onChangeText={(t) => setForm({ ...form, title: t })} maxLength={200} />
            <Field label="Message" value={form.body} onChangeText={(t) => setForm({ ...form, body: t })} multiline maxLength={4000} />
            <Text style={[s.muted, { marginBottom: 6 }]}>Who sees it</Text>
            <Chips options={depts} value={form.departmentId} onChange={(v) => setForm({ ...form, departmentId: v })} />
            <View style={{ flexDirection: "row", gap: 10, marginBottom: 10 }}>
              <Button title={form.publishOn ? `From ${formatDate(form.publishOn)}` : "Show from today"} variant="ghost" small onPress={() => pickDate("publishOn")} style={{ flex: 1 }} />
              <Button title={form.expiresOn ? `Until ${formatDate(form.expiresOn)}` : "No end date"} variant="ghost" small onPress={() => pickDate("expiresOn")} style={{ flex: 1 }} />
            </View>
            {(!!form.publishOn || !!form.expiresOn) && <Button title="Clear dates" variant="ghost" small onPress={() => setForm({ ...form, publishOn: "", expiresOn: "" })} style={{ marginBottom: 10 }} />}
            <SwitchRow label="Pin to the top" value={form.isPinned} onValueChange={(v) => setForm({ ...form, isPinned: v })} />
            {!!err && <ErrorBox message={err} />}
            <View style={{ flexDirection: "row", gap: 10, marginTop: 10 }}>
              <Button title="Back" variant="ghost" onPress={() => setForm(null)} style={{ flex: 1 }} />
              <Button title={form.id ? "Save" : "Publish"} onPress={save} loading={busy} style={{ flex: 1 }} />
            </View>
          </>
        )}
      </Sheet>
    </Screen>
  );
}
