import React, { useEffect, useMemo, useState } from "react";
import { Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { attendanceApi } from "../../../lib/attendanceApi";
import { Button, C, ErrorBox, Field, s, SwitchRow, Tap } from "../../../components/ui";
import { Sheet } from "../../../components/kit";
import { DateField } from "../inputs";
import TimeField from "./TimeField";
import { addDays, dayLabelYear, hhmm, isoDay, TIME_RE, wallDate } from "./util";

/**
 * "Ask for correction". Checks here only copy the API's rules so mistakes show early; the API decides.
 * start: { date?, sessionId? } opens the sheet; null closes it.
 */
export default function CorrectionSheet({ start, todayIso, getNow, backDays, onClose, onSaved }) {
  const [date, setDate] = useState("");
  const [sessionId, setSessionId] = useState("");
  const [inTime, setInTime] = useState("");
  const [outTime, setOutTime] = useState("");
  const [nextDay, setNextDay] = useState(false);
  const [reason, setReason] = useState("");
  const [day, setDay] = useState(null);
  const [errors, setErrors] = useState({});
  const [serverError, setServerError] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!start) return;
    setDate(start.date || todayIso);
    setSessionId(start.sessionId || "");
    setInTime(""); setOutTime(""); setNextDay(false); setReason("");
    setErrors({}); setServerError("");
  }, [start, todayIso]);

  // The day's sessions, so the person can pick one to fix.
  useEffect(() => {
    if (!start || !date || (todayIso && date > todayIso)) { setDay(null); return undefined; }
    let alive = true;
    attendanceApi.day(date).then((d) => alive && setDay(d)).catch(() => alive && setDay(null));
    return () => { alive = false; };
  }, [start, date, todayIso]);

  const sessions = useMemo(() => (day?.sessions || []).filter((x) => x.sessionId && !x.legacy), [day]);

  // Fill in the chosen session's times.
  useEffect(() => {
    const x = sessions.find((y) => y.sessionId === sessionId);
    if (x) {
      setInTime(hhmm(x.checkIn) === "—" ? "" : hhmm(x.checkIn));
      setOutTime(x.checkOut ? hhmm(x.checkOut) : "");
      setNextDay(!!x.checkOut && isoDay(x.checkOut) > date);
    } else if (sessionId && day) setSessionId("");
  }, [sessionId, sessions, date, day]);

  const minDate = backDays !== null && backDays !== undefined && todayIso ? addDays(todayIso, -Number(backDays)) : undefined;

  const validate = () => {
    const e = {};
    if (!date) e.date = "Choose a date.";
    else if (todayIso && date > todayIso) e.date = "The date cannot be in the future.";
    else if (minDate && date < minDate) e.date = `You can ask only for the last ${backDays} day(s).`;
    if (inTime && !TIME_RE.test(inTime)) e.inTime = "Use HH:mm, like 09:30.";
    if (outTime && !TIME_RE.test(outTime)) e.outTime = "Use HH:mm, like 18:00.";
    if (sessionId) { if (!inTime && !outTime) e.inTime = "Give at least one time."; }
    else {
      if (!inTime) e.inTime = "Check-in time is needed.";
      if (!outTime) e.outTime = "Check-out time is needed.";
    }
    const inAt = inTime && !e.inTime ? wallDate(`${date}T${inTime}:00`) : null;
    const outAt = outTime && !e.outTime ? wallDate(`${nextDay ? addDays(date, 1) : date}T${outTime}:00`) : null;
    if (inAt && outAt && outAt <= inAt) e.outTime = "Check-out must be after check-in.";
    const now = getNow?.();
    if (now) {
      if (!e.inTime && inAt && inAt > now) e.inTime = "This time is in the future.";
      if (!e.outTime && outAt && outAt > now) e.outTime = "This time is in the future.";
    }
    const r = reason.trim();
    if (!r) e.reason = "Write a reason.";
    else if (r.length > 500) e.reason = "Keep the reason under 500 letters.";
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const save = async () => {
    setServerError("");
    if (!validate()) return;
    setSaving(true);
    try {
      await attendanceApi.createCorrection({
        date,
        sessionId: sessionId || null,
        requestedIn: inTime ? `${date}T${inTime}:00` : null,
        requestedOut: outTime ? `${nextDay ? addDays(date, 1) : date}T${outTime}:00` : null,
        reason: reason.trim(),
      });
      onSaved?.();
    } catch (e) {
      setServerError(e.message || "Could not send the request.");
    } finally { setSaving(false); }
  };

  const options = [["", "Missing session (add one)"], ...sessions.map((x) => [x.sessionId, `${hhmm(x.checkIn)} → ${x.checkOut ? hhmm(x.checkOut) : "open"}${x.isMissed ? " (missed check-out)" : ""}`])];

  return (
    <Sheet visible={!!start} onClose={onClose} title="Ask for correction" subtitle="HR or your manager will check it.">
      {!!serverError && <ErrorBox message={serverError} />}
      <DateField label="Date" value={date} onChange={(v) => { setDate(v); setSessionId(""); }} min={minDate} max={todayIso || undefined}
        clearable={false} error={errors.date} hint={date ? `${dayLabelYear(date)}${day?.status ? ` · ${day.status}` : ""}` : ""} />

      <Text style={s.label}>What to fix</Text>
      <View style={{ marginBottom: 14 }}>
        {options.map(([v, label]) => {
          const on = v === sessionId;
          return (
            <Tap key={v || "new"} onPress={() => setSessionId(v)} accessibilityRole="radio" accessibilityState={{ selected: on }} scale={0.98}
              style={{ flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 10, paddingHorizontal: 12, borderRadius: 12, marginBottom: 6, borderWidth: 1.5, borderColor: on ? C.accent : C.line, backgroundColor: on ? C.accentSoft : C.card }}>
              <Ionicons name={on ? "radio-button-on" : "radio-button-off"} size={18} color={on ? C.accent : C.ink2} />
              <Text style={[s.body, { flex: 1 }]}>{label}</Text>
            </Tap>
          );
        })}
      </View>

      <View style={{ flexDirection: "row", gap: 10 }}>
        <TimeField label="Check-in" value={inTime} onChange={setInTime} error={errors.inTime} />
        <TimeField label="Check-out" value={outTime} onChange={setOutTime} error={errors.outTime} />
      </View>
      <SwitchRow label="Check-out was on the next day (night shift)" value={nextDay} onValueChange={setNextDay} />
      <Field label="Reason" value={reason} onChangeText={setReason} multiline maxLength={500} error={errors.reason}
        placeholder="For example: my phone battery died" hint={`${reason.trim().length}/500`} />

      <Button title="Send request" onPress={save} loading={saving} />
      <Tap onPress={onClose} accessibilityRole="button" style={{ paddingTop: 12, alignItems: "center" }}>
        <Text style={{ color: C.accent, fontWeight: "700", fontSize: 15 }}>Cancel</Text>
      </Tap>
    </Sheet>
  );
}
