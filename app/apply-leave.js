import React, { useEffect, useState } from "react";
import { Text, View } from "react-native";
import { Alert } from "../src/components/AlertHost";
import { router, useLocalSearchParams } from "expo-router";
import { DateTimePickerAndroid } from "@react-native-community/datetimepicker";
import { Ionicons } from "@expo/vector-icons";
import { api } from "../src/lib/api";
import { formatDate, fromIso, plural, toIso } from "../src/lib/format";
import { leaveApi, LEAVE_FILE_COUNT } from "../src/lib/leaveProfileApi";
import { Button, C, Card, ErrorBox, Field, Loading, Screen, s, Tap } from "../src/components/ui";
import { Chips } from "../src/components/kit";
import { LocalFile, num, pickLeaveFiles } from "../src/screens/employee/leave/leaveUi";

const MODES = [["full", "Full day(s)"], ["First", "First half"], ["Second", "Second half"]];

/**
 * The same form as the website. The HR Assistant can open it filled in; the person still checks and submits.
 * Files picked here are sent right after the request is made.
 */
export default function ApplyLeave() {
  const p = useLocalSearchParams();
  const [types, setTypes] = useState(null);
  const [form, setForm] = useState({
    leaveTypeId: p.leaveTypeId || "", fromDate: p.fromDate || toIso(new Date()), toDate: p.toDate || p.fromDate || toIso(new Date()),
    mode: p.isHalfDay === "true" ? (p.halfDaySession === "Second" ? "Second" : "First") : "full", reason: p.reason || "",
  });
  const [files, setFiles] = useState([]);
  const [calc, setCalc] = useState(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    Promise.all([api.masters(), api.me().catch(() => null)]).then(([m, me]) => {
      const g = (me?.gender || "").toLowerCase();
      setTypes((m.leaveTypes || []).filter((t) => !t.genderApplicable || t.genderApplicable === "All" || !g || t.genderApplicable.toLowerCase() === g));
    }).catch((e) => setError(e.message));
  }, []);

  const isHalfDay = form.mode !== "full";
  useEffect(() => {
    if (!form.leaveTypeId || form.fromDate > form.toDate) { setCalc(null); return undefined; }
    let live = true;
    setCalc((c) => (c ? { ...c, loading: true } : { loading: true }));
    leaveApi.calculateDays({ leaveTypeId: form.leaveTypeId, fromDate: form.fromDate, toDate: form.toDate, isHalfDay })
      .then((r) => live && setCalc(r)).catch((e) => live && setCalc({ error: e.message }));
    return () => { live = false; };
  }, [form.leaveTypeId, form.fromDate, form.toDate, isHalfDay]);

  const set = (k, v) => setForm((f) => {
    const n = { ...f, [k]: v };
    if (k === "fromDate" && n.toDate < v) n.toDate = v;
    if (n.mode !== "full") n.toDate = n.fromDate; // a half day is one day
    return n;
  });
  const pick = (k) => DateTimePickerAndroid.open({ value: fromIso(form[k]), mode: "date", minimumDate: k === "toDate" ? fromIso(form.fromDate) : undefined,
    onChange: (e, d) => { if (e.type === "set" && d) set(k, toIso(d)); } });

  const addFiles = async () => {
    try {
      const r = await pickLeaveFiles(LEAVE_FILE_COUNT - files.length);
      if (r.files.length) setFiles((f) => [...f, ...r.files]);
      setError(r.problems.join("\n"));
    } catch (e) { setError(e.message); }
  };

  const submit = async () => {
    setError("");
    if (!form.leaveTypeId) { setError("Choose a leave type."); return; }
    if (form.fromDate > form.toDate) { setError("The last day can't be before the first day."); return; }
    if (form.reason.length > 1000) { setError("The reason can be up to 1000 characters."); return; }
    setBusy(true);
    let created;
    try {
      created = await leaveApi.apply({
        leaveTypeId: form.leaveTypeId, fromDate: form.fromDate, toDate: form.toDate,
        isHalfDay, halfDaySession: isHalfDay ? form.mode : null, reason: form.reason.trim(),
      });
    } catch (e) { setError(e.message); setBusy(false); return; }

    const failed = [];
    if (files.length && created?.leaveRequestId) {
      for (const f of files) {
        try { await leaveApi.upload(created.leaveRequestId, f); } catch (e) { failed.push(`${f.name}: ${e.message}`); }
      }
    }
    setBusy(false);
    const done = () => router.back();
    if (failed.length) {
      Alert.alert("Request sent, some files were not added", `${failed.join("\n")}\n\nOpen the request under Leave and add the file again.`, [{ text: "OK", onPress: done }]);
    } else if (created?.attachmentRequired && !files.length) {
      Alert.alert("Request sent", "This leave needs a document. Open the request under Leave and add the file. Your manager can approve it only after that.", [{ text: "OK", onPress: done }]);
    } else {
      Alert.alert("Request sent", "Your manager and HR are told. You can follow it under Leave.", [{ text: "OK", onPress: done }]);
    }
  };

  if (!types && !error) return <Loading />;
  const chosen = types?.find((t) => t.id === form.leaveTypeId);
  const needFile = !!calc?.attachmentRequired;
  return (
    <Screen>
      <Card>
        <Text style={s.label}>Leave type</Text>
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8, marginBottom: 14 }}>
          {(types || []).map((t) => {
            const on = t.id === form.leaveTypeId;
            return (
              <Tap key={t.id} onPress={() => set("leaveTypeId", t.id)} accessibilityRole="radio" accessibilityState={{ checked: on }}
                style={{ paddingHorizontal: 12, paddingVertical: 8, borderRadius: 20, borderWidth: 1, borderColor: on ? C.accent : C.line, backgroundColor: on ? C.accentSoft : "#fff" }}>
                <Text style={{ color: on ? C.brand : C.ink, fontWeight: on ? "700" : "500" }}>{t.name}</Text>
              </Tap>
            );
          })}
        </View>

        <Text style={s.label}>How long</Text>
        <Chips options={MODES} value={form.mode} onChange={(v) => set("mode", v)} />

        <View style={{ flexDirection: "row", gap: 10 }}>
          <DateBox label={isHalfDay ? "Day" : "First day"} value={form.fromDate} onPress={() => pick("fromDate")} />
          {!isHalfDay && <DateBox label="Last day" value={form.toDate} onPress={() => pick("toDate")} />}
        </View>

        {calc && !calc.error && calc.days !== undefined && (
          <View style={{ backgroundColor: C.accentSoft, borderRadius: 12, padding: 12, marginBottom: 14, opacity: calc.loading ? 0.6 : 1 }}>
            <Text style={[s.body, { fontWeight: "700" }]}>{isHalfDay ? `Half day (${form.mode === "Second" ? "second" : "first"} half)` : `${plural(num(calc.days), "day")} of leave`}</Text>
            {calc.available != null && chosen?.isPaid !== false && <Text style={s.muted}>{plural(num(calc.available), "day")} available</Text>}
            {(calc.excludedDates || []).length > 0 && <Text style={s.muted}>Not counted: {calc.excludedDates.map((d) => `${formatDate(d.date)} (${d.reason})`).join(", ")}</Text>}
          </View>
        )}
        {calc?.error && <ErrorBox message={calc.error} />}

        {needFile && (
          <View style={{ flexDirection: "row", backgroundColor: C.amberSoft, borderRadius: 12, padding: 12, marginBottom: 14 }}>
            <Ionicons name="document-attach-outline" size={19} color={C.amber} />
            <Text style={[s.body, { color: C.amber, marginLeft: 8, flex: 1 }]}>Document needed. Leave this long needs a file (for example a doctor's note). Your manager can approve only after it is added.</Text>
          </View>
        )}

        <Field label="Reason" value={form.reason} onChangeText={(t) => set("reason", t)} multiline maxLength={1000} placeholder="Optional" />

        <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 4 }}>
          <Text style={[s.label, { marginBottom: 0 }]}>Files {needFile ? "(needed)" : "(optional)"}</Text>
          {files.length < LEAVE_FILE_COUNT && <Tap onPress={addFiles} accessibilityRole="button"><Text style={{ color: C.accent, fontWeight: "700" }}>Add</Text></Tap>}
        </View>
        <Text style={[s.muted, { marginBottom: 6 }]}>PDF, JPG or PNG. Up to 2 MB each, {LEAVE_FILE_COUNT} files in all.</Text>
        {files.map((f, i) => <LocalFile key={`${f.uri}-${i}`} file={f} onRemove={() => setFiles((l) => l.filter((_, j) => j !== i))} />)}

        {!!error && <View style={{ marginTop: 10 }}><ErrorBox message={error} /></View>}
        <Button title="Submit request" onPress={submit} loading={busy} style={{ marginTop: 10 }} />
      </Card>
    </Screen>
  );
}

const DateBox = ({ label, value, onPress }) => (
  <Tap onPress={onPress} accessibilityRole="button" accessibilityLabel={`${label}, ${formatDate(value)}`} style={{ flex: 1, marginBottom: 14 }}>
    <Text style={s.label}>{label}</Text>
    <View style={[s.input, { justifyContent: "center" }]}><Text style={{ fontSize: 16, color: C.ink }}>{formatDate(value)}</Text></View>
  </Tap>
);
