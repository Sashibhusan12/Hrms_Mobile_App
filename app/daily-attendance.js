import React, { useMemo, useState } from "react";
import { Text, View } from "react-native";
import { Alert } from "../src/components/AlertHost";
import { DateTimePickerAndroid } from "@react-native-community/datetimepicker";
import { Ionicons } from "@expo/vector-icons";
import { del, get, post } from "../src/lib/api";
import { formatDate, formatMinutes, formatTime, fromIso, toIso } from "../src/lib/format";
import { Badge, Button, C, Card, Empty, ErrorBox, Field, Loading, Screen, s, useLoad, Tap } from "../src/components/ui";
import { Chips, Line, SearchBox, Sheet } from "../src/components/kit";

/** HR and Admin: everyone's attendance for one day, like the website's Daily Attendance page. */
const LOOK = {
  Present: ["Present", "green"], Late: ["Late", "amber"], HalfDay: ["Half day", "amber"], Absent: ["Absent", "red"],
  Leave: ["On leave", "blue"], NotMarked: ["Not marked", "gray"], Holiday: ["Holiday", "blue"], WeeklyOff: ["Weekly off", "gray"],
};
const EDITABLE = ["Present", "Late", "HalfDay", "Absent", "NotMarked"];
const MARK = [["", "From times"], ["Present", "Present"], ["Late", "Late"], ["HalfDay", "Half day"], ["Absent", "Absent"]];
const hhmm = (v) => (v ? formatTime(v) : "");
const validTime = (t) => !t || /^([01]\d|2[0-3]):[0-5]\d$/.test(t);

export default function DailyAttendance() {
  const [date, setDate] = useState(toIso(new Date()));
  const [search, setSearch] = useState("");
  const [only, setOnly] = useState("");
  const { data, error, loading, reload } = useLoad(() => get("/Attendance/daily", { date }), [date]);
  const [edit, setEdit] = useState(null); // { row, status, checkIn, checkOut, remarks }
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");

  const rows = data || [];
  const counts = useMemo(() => rows.reduce((a, r) => ({ ...a, [r.status]: (a[r.status] || 0) + 1 }), {}), [rows]);
  const shown = rows.filter((r) => (!only || r.status === only) && (!search || `${r.fullName} ${r.employeeCode}`.toLowerCase().includes(search.toLowerCase())));
  const today = toIso(new Date());
  const future = date > today;

  const move = (days) => { const d = fromIso(date); d.setDate(d.getDate() + days); setDate(toIso(d)); };
  const pick = () => DateTimePickerAndroid.open({ value: fromIso(date), mode: "date", maximumDate: new Date(), onChange: (e, d) => { if (e.type === "set" && d) setDate(toIso(d)); } });

  const openRow = (r) => {
    if (!EDITABLE.includes(r.status) || future) return;
    setErr("");
    setEdit({ row: r, status: "", checkIn: hhmm(r.checkIn), checkOut: hhmm(r.checkOut), remarks: r.remarks || "" });
  };

  const save = async () => {
    if (!validTime(edit.checkIn) || !validTime(edit.checkOut)) { setErr("Write times as HH:MM, for example 09:30."); return; }
    if (!edit.checkIn && !edit.status) { setErr("Enter a check-in time or choose a status."); return; }
    setBusy(true); setErr("");
    try {
      await post("/Attendance/mark", {
        employeeId: edit.row.employeeId, date,
        checkIn: edit.checkIn || null, checkOut: edit.checkOut || null,
        status: edit.status || null, remarks: edit.remarks.trim() || null,
      });
      setEdit(null);
      reload();
    } catch (e) { setErr(e.message); } finally { setBusy(false); }
  };

  const remove = () => Alert.alert("Delete this attendance?", `${edit.row.fullName}, ${formatDate(date)}. The day goes back to Not marked.`, [
    { text: "Keep", style: "cancel" },
    { text: "Delete", style: "destructive", onPress: async () => {
      try { await del(`/Attendance/${edit.row.attendanceId}`); setEdit(null); reload(); } catch (e) { setErr(e.message); }
    } },
  ]);

  const filters = [["", `All ${rows.length}`], ...Object.keys(LOOK).filter((k) => counts[k]).map((k) => [k, `${LOOK[k][0]} ${counts[k]}`])];

  return (
    <Screen onRefresh={reload} refreshing={loading && !!data}>
      <View style={{ flexDirection: "row", alignItems: "center", marginBottom: 12 }}>
        <Tap onPress={() => move(-1)} accessibilityLabel="Previous day" style={{ padding: 8 }}><Ionicons name="chevron-back" size={24} color={C.accent} /></Tap>
        <Tap onPress={pick} style={{ flex: 1, alignItems: "center" }} accessibilityRole="button" accessibilityLabel="Choose a date">
          <Text style={[s.body, { fontWeight: "700", fontSize: 17 }]}>{formatDate(date)}</Text>
          <Text style={s.muted}>{date === today ? "Today" : "Tap to choose a date"}</Text>
        </Tap>
        <Tap onPress={() => move(1)} disabled={date >= today} accessibilityLabel="Next day" style={{ padding: 8, opacity: date >= today ? 0.3 : 1 }}><Ionicons name="chevron-forward" size={24} color={C.accent} /></Tap>
      </View>
      <Chips options={filters} value={only} onChange={setOnly} />
      <SearchBox value={search} onChange={setSearch} placeholder="Search name or employee code" delay={150} />
      {!!error && <ErrorBox message={error} onRetry={reload} />}
      {loading && !data && <Loading />}
      {data && (
        <Card>
          {shown.length === 0 && <Empty text="No one matches." />}
          {shown.map((r, i) => {
            const [label, tone] = LOOK[r.status] || [r.status, "gray"];
            const can = EDITABLE.includes(r.status) && !future;
            return (
              <Tap key={r.employeeId} onPress={() => openRow(r)} disabled={!can} accessibilityRole={can ? "button" : undefined}
                style={({ pressed }) => ({ paddingVertical: 10, borderTopWidth: i ? 1 : 0, borderTopColor: C.line, opacity: pressed ? 0.6 : 1 })}>
                <View style={{ flexDirection: "row", alignItems: "center" }}>
                  <View style={{ flex: 1, paddingRight: 10 }}>
                    <Text style={[s.body, { fontWeight: "600" }]}>{r.fullName} <Text style={s.muted}>{r.employeeCode}</Text></Text>
                    <Text style={s.muted}>
                      {r.checkIn ? `In ${formatTime(r.checkIn)}` : "No check-in"}{r.checkOut ? ` · Out ${formatTime(r.checkOut)}` : ""}
                      {r.workMinutes ? ` · ${formatMinutes(r.workMinutes)}` : ""}{r.lateMinutes ? ` · ${r.lateMinutes} min late` : ""}
                    </Text>
                    {r.status === "Leave" && !!r.leaveTypeName && <Text style={s.muted}>{r.leaveTypeName}</Text>}
                  </View>
                  <Badge label={label} tone={tone} />
                </View>
              </Tap>
            );
          })}
        </Card>
      )}

      <Sheet visible={!!edit} onClose={() => setEdit(null)} title={edit ? `Mark ${edit.row.fullName}` : ""} subtitle={edit ? `${formatDate(date)}${edit.row.shiftName ? ` · ${edit.row.shiftName} ${(edit.row.shiftStart || "").slice(0, 5)}–${(edit.row.shiftEnd || "").slice(0, 5)}` : ""}` : ""}>
        {edit && (
          <>
            <Text style={[s.muted, { marginBottom: 6 }]}>Status</Text>
            <Chips options={MARK} value={edit.status} onChange={(v) => setEdit({ ...edit, status: v })} />
            {edit.status !== "Absent" && (
              <View style={{ flexDirection: "row", gap: 10 }}>
                <View style={{ flex: 1 }}><Field label="Check in (HH:MM)" value={edit.checkIn} onChangeText={(t) => setEdit({ ...edit, checkIn: t })} placeholder="09:30" keyboardType="numbers-and-punctuation" maxLength={5} /></View>
                <View style={{ flex: 1 }}><Field label="Check out (HH:MM)" value={edit.checkOut} onChangeText={(t) => setEdit({ ...edit, checkOut: t })} placeholder="18:00" keyboardType="numbers-and-punctuation" maxLength={5} /></View>
              </View>
            )}
            <Field label="Remark (optional)" value={edit.remarks} onChangeText={(t) => setEdit({ ...edit, remarks: t })} maxLength={500} />
            {!edit.status && <Text style={[s.muted, { marginBottom: 8 }]}>With "From times", the status is worked out from the times and the shift.</Text>}
            {edit.row.attendanceId && <Line label="Source" value={edit.row.source} />}
            {!!err && <ErrorBox message={err} />}
            <View style={{ flexDirection: "row", gap: 10, marginTop: 6 }}>
              <Button title="Back" variant="ghost" onPress={() => setEdit(null)} style={{ flex: 1 }} />
              <Button title="Save" onPress={save} loading={busy} style={{ flex: 1 }} />
            </View>
            {!!edit.row.attendanceId && <Button title="Delete attendance" variant="ghost" onPress={remove} style={{ marginTop: 10 }} />}
          </>
        )}
      </Sheet>
    </Screen>
  );
}
