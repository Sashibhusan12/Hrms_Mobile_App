import React, { useEffect, useMemo, useState } from "react";
import { Text } from "react-native";
import { useNavigation } from "expo-router";
import { useSession } from "../../src/lib/session";
import { Button, Card, ErrorBox, Field, Loading, Screen, s, useLoad } from "../../src/components/ui";
import { DirtyNote, Notice, Picker, commApi, useLeaveGuard } from "../../src/screens/settings/shared";

const toForm = (x) => ({
  appBaseUrl: x?.appBaseUrl || "", timeZoneId: x?.timeZoneId || "",
  meetingBaseUrl: x?.meetingBaseUrl || "https://meet.jit.si", chatMaxFileMb: x?.chatMaxFileMb ? String(x.chatMaxFileMb) : "15",
});
const isHttpUrl = (v) => /^https?:\/\/[^\s/$.?#][^\s]*$/i.test(String(v || "").trim());

/** Meetings & chat, like the website: links in emails, time zone, video room server and chat file size. */
export default function CommunicationGeneral() {
  const navigation = useNavigation();
  const { website } = useSession();
  const { data, error, loading, reload, setData } = useLoad(async () => {
    const [settings, zones] = await Promise.all([commApi.general(), commApi.timeZones().catch(() => [])]);
    return { settings, zones: Array.isArray(zones) ? zones : [] };
  }, []);
  const [form, setForm] = useState(toForm(null));
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState(null);

  const saved = useMemo(() => toForm(data?.settings), [data?.settings]);
  const dirty = !!data && Object.keys(form).some((k) => form[k] !== saved[k]);
  useLeaveGuard(navigation, dirty);
  useEffect(() => { if (data && !dirty) setForm(toForm(data.settings)); }, [data]); // eslint-disable-line react-hooks/exhaustive-deps

  const zoneOptions = useMemo(() => {
    const zones = data?.zones || [];
    const opts = zones.map((z) => [z.id, z.name || z.id]);
    if (form.timeZoneId && !zones.some((z) => z.id === form.timeZoneId)) opts.unshift([form.timeZoneId, form.timeZoneId]);
    return opts;
  }, [data?.zones, form.timeZoneId]);

  const set = (k) => (v) => { setForm((f) => ({ ...f, [k]: v })); setErrors((x) => ({ ...x, [k]: undefined })); setMsg(null); };
  const site = (website || "").replace(/\/+$/, "");

  const save = async () => {
    const next = {};
    const mb = Number(form.chatMaxFileMb);
    if (!isHttpUrl(form.appBaseUrl)) next.appBaseUrl = "App address must be a full web address, like https://hr.yourcompany.com.";
    if (!isHttpUrl(form.meetingBaseUrl)) next.meetingBaseUrl = "Meeting room address must be a full web address, like https://meet.jit.si.";
    if (!form.timeZoneId) next.timeZoneId = "Pick a time zone from the list.";
    if (!Number.isInteger(mb) || mb < 1 || mb > 100) next.chatMaxFileMb = "Chat file size limit must be between 1 and 100 MB.";
    setErrors(next);
    if (Object.keys(next).length) return;
    setSaving(true); setMsg(null);
    try {
      const x = await commApi.saveGeneral({ appBaseUrl: form.appBaseUrl.trim(), timeZoneId: form.timeZoneId, meetingBaseUrl: form.meetingBaseUrl.trim(), chatMaxFileMb: mb });
      setData({ ...data, settings: x });
      setForm(toForm(x));
      setMsg({ tone: "success", text: "Settings saved." });
    } catch (e) { setMsg({ tone: "error", text: e.message || "Couldn't save the settings." }); } finally { setSaving(false); }
  };

  return (
    <Screen>
      <Text style={[s.muted, { marginBottom: 12 }]}>Where links in emails point, which time zone they use, and how video meetings and chat behave.</Text>
      {error && !data ? <ErrorBox message={error} onRetry={reload} /> : loading && !data ? <Loading /> : (
        <>
          <Card title="Links and time">
            <Field label="App address *" value={form.appBaseUrl} onChangeText={set("appBaseUrl")} placeholder="https://hr.yourcompany.com" autoCapitalize="none" autoCorrect={false}
              keyboardType="url" error={errors.appBaseUrl} hint="Used for the links inside emails, so people land on the right site." />
            {!!site && form.appBaseUrl.trim().replace(/\/$/, "") !== site && (
              <Button title="Use the website address" small variant="ghost" onPress={() => set("appBaseUrl")(site)} style={{ alignSelf: "flex-start", marginTop: -6, marginBottom: 14 }} />
            )}
            <Picker label="Time zone *" value={form.timeZoneId} options={zoneOptions} onChange={set("timeZoneId")} search placeholder="Choose a time zone"
              error={errors.timeZoneId} hint="Times in emails and scheduled emails, like birthday wishes, follow this zone." />
          </Card>

          <Card title="Meetings">
            <Field label="Video room address *" value={form.meetingBaseUrl} onChangeText={set("meetingBaseUrl")} placeholder="https://meet.jit.si" autoCapitalize="none" autoCorrect={false}
              keyboardType="url" error={errors.meetingBaseUrl}
              hint="New meetings get a room on this server. Point it at your own Jitsi server if you have one. On meet.jit.si the first person to join may be asked to sign in to start the room." />
          </Card>

          <Card title="Chat">
            <Field label="Largest file people can share in chat (MB) *" value={form.chatMaxFileMb} onChangeText={set("chatMaxFileMb")} keyboardType="number-pad" maxLength={3}
              error={errors.chatMaxFileMb} hint="Between 1 and 100." />
          </Card>

          {!!msg && <Notice tone={msg.tone}>{msg.text}</Notice>}
          <DirtyNote dirty={dirty} />
          <Button title="Save settings" onPress={save} loading={saving} />
        </>
      )}
    </Screen>
  );
}
