import React, { useEffect, useState } from "react";
import { Alert, Text, View } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { DateTimePickerAndroid } from "@react-native-community/datetimepicker";
import { api } from "../src/lib/api";
import { formatDate, fromIso, plural, toIso } from "../src/lib/format";
import { Button, C, Card, ErrorBox, Field, Loading, Screen, SwitchRow, s, Tap } from "../src/components/ui";

/** The same form as the website. The HR Assistant can open it filled in; the person still checks and submits. */
export default function ApplyLeave() {
  const p = useLocalSearchParams();
  const [types, setTypes] = useState(null);
  const [form, setForm] = useState({
    leaveTypeId: p.leaveTypeId || "", fromDate: p.fromDate || toIso(new Date()), toDate: p.toDate || p.fromDate || toIso(new Date()),
    isHalfDay: p.isHalfDay === "true", reason: p.reason || "",
  });
  const [calc, setCalc] = useState(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    Promise.all([api.masters(), api.me().catch(() => null)]).then(([m, me]) => {
      const g = (me?.gender || "").toLowerCase();
      setTypes((m.leaveTypes || []).filter((t) => !t.genderApplicable || t.genderApplicable === "All" || !g || t.genderApplicable.toLowerCase() === g));
    }).catch((e) => setError(e.message));
  }, []);

  useEffect(() => {
    if (!form.leaveTypeId || form.fromDate > form.toDate) { setCalc(null); return; }
    let live = true;
    api.calculateDays({ leaveTypeId: form.leaveTypeId, fromDate: form.fromDate, toDate: form.toDate, isHalfDay: form.isHalfDay })
      .then((r) => live && setCalc(r)).catch((e) => live && setCalc({ error: e.message }));
    return () => { live = false; };
  }, [form.leaveTypeId, form.fromDate, form.toDate, form.isHalfDay]);

  const set = (k, v) => setForm((f) => {
    const n = { ...f, [k]: v };
    if (k === "fromDate" && n.toDate < v) n.toDate = v;
    if (n.fromDate !== n.toDate) n.isHalfDay = false;
    return n;
  });
  const pick = (k) => DateTimePickerAndroid.open({ value: fromIso(form[k]), mode: "date", onChange: (e, d) => { if (e.type === "set" && d) set(k, toIso(d)); } });

  const submit = async () => {
    setError("");
    if (!form.leaveTypeId) { setError("Choose a leave type."); return; }
    if (form.fromDate > form.toDate) { setError("The last day can't be before the first day."); return; }
    setBusy(true);
    try {
      await api.applyLeave({ ...form, reason: form.reason.trim() });
      Alert.alert("Request sent", "Your manager and HR are told. You can follow it under Leave.", [{ text: "OK", onPress: () => router.back() }]);
    } catch (e) { setError(e.message); }
    finally { setBusy(false); }
  };

  if (!types && !error) return <Loading />;
  const chosen = types?.find((t) => t.id === form.leaveTypeId);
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
        <View style={{ flexDirection: "row", gap: 10 }}>
          <DateBox label="First day" value={form.fromDate} onPress={() => pick("fromDate")} />
          <DateBox label="Last day" value={form.toDate} onPress={() => pick("toDate")} />
        </View>
        {form.fromDate === form.toDate && <SwitchRow label="Half day" value={form.isHalfDay} onValueChange={(v) => set("isHalfDay", v)} />}
        <Field label="Reason" value={form.reason} onChangeText={(t) => set("reason", t)} multiline maxLength={500} placeholder="Optional" />
        {calc && !calc.error && (
          <View style={{ backgroundColor: C.accentSoft, borderRadius: 10, padding: 12, marginBottom: 14 }}>
            <Text style={[s.body, { fontWeight: "700" }]}>{plural(calc.days, "working day")}</Text>
            {calc.available != null && chosen?.isPaid && <Text style={s.muted}>{plural(calc.available, "day")} available</Text>}
            {(calc.excludedDates || []).length > 0 && <Text style={s.muted}>Not counted: {calc.excludedDates.map((d) => `${formatDate(d.date)} (${d.reason})`).join(", ")}</Text>}
          </View>
        )}
        {calc?.error && <ErrorBox message={calc.error} />}
        {!!error && <ErrorBox message={error} />}
        <Button title="Submit request" onPress={submit} loading={busy} />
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
