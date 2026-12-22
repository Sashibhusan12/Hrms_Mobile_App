import React, { useState } from "react";
import { ActivityIndicator, Text, View } from "react-native";
import { attendanceApi } from "../src/lib/attendanceApi";
import { Badge, Button, C, Card, Empty, ErrorBox, Field, Screen, s, SwitchRow, Tap } from "../src/components/ui";
import { Chips, Sheet, usePaged } from "../src/components/kit";
import { DateField } from "../src/screens/employee/inputs";
import TimeField from "../src/screens/employee/attendance/TimeField";
import { CORRECTION_STATUSES, CorrectionTimes } from "../src/screens/employee/attendance/MyCorrections";
import { addDays, dayLabel, hhmm, hoursText, isoDay, isoOf, statusLook, TIME_RE } from "../src/screens/employee/attendance/util";

/**
 * HR (all employees) and managers (their team): attendance correction requests and missed check-outs.
 * The API decides who may see and decide what.
 */
export default function AttendanceReview() {
  const [tab, setTab] = useState("requests");
  return (
    <Screen>
      <Chips options={[["requests", "Correction requests"], ["missed", "Missed check-outs"]]} value={tab} onChange={setTab} />
      {tab === "requests" ? <Requests /> : <Missed />}
    </Screen>
  );
}

const Who = ({ r }) => (
  <View style={{ flex: 1 }}>
    <Text style={{ fontWeight: "800", color: C.ink, fontSize: 15 }}>{r.employeeName || "Employee"}</Text>
    <Text style={{ fontSize: 12.5, color: C.ink2 }}>{[r.employeeCode, r.departmentName].filter(Boolean).join(" · ")}</Text>
  </View>
);

function Requests() {
  const [status, setStatus] = useState("Pending");
  const [act, setAct] = useState(null); // { row, approve }
  const [remarks, setRemarks] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const list = usePaged((page) => attendanceApi.corrections({ status, page, pageSize: 20 }), [status]);

  const open = (row, approve) => { setAct({ row, approve }); setRemarks(""); setErr(""); };
  const decide = async () => {
    const r = remarks.trim();
    if (!act.approve && !r) { setErr("Write why it is rejected."); return; }
    if (r.length > 500) { setErr("Keep remarks under 500 letters."); return; }
    setBusy(true); setErr("");
    try {
      if (act.approve) await attendanceApi.approveCorrection(act.row.correctionId, r);
      else await attendanceApi.rejectCorrection(act.row.correctionId, r);
      setAct(null);
      list.reload();
    } catch (e) {
      setErr(e.message);
      if (e.status === 409 || e.status === 404) list.reload();
    } finally { setBusy(false); }
  };

  return (
    <>
      <Chips options={CORRECTION_STATUSES} value={status} onChange={setStatus} />
      {!!list.error && <ErrorBox message={list.error} onRetry={list.reload} />}
      {!list.error && !list.loading && list.items.length === 0 && <Empty text={status === "Pending" ? "No requests are waiting." : "No requests found."} />}
      {list.items.map((c) => {
        const [label, tone] = statusLook(c.status);
        return (
          <Card key={c.correctionId}>
            <View style={{ flexDirection: "row", alignItems: "flex-start", gap: 8 }}>
              <Who r={c} />
              <Badge label={label} tone={tone} />
            </View>
            <Text style={[s.label, { marginTop: 10, marginBottom: 2 }]}>{dayLabel(c.attendanceDate)}</Text>
            <View style={{ flexDirection: "row" }}><CorrectionTimes c={c} /></View>
            <Text style={[s.muted, { marginTop: 4 }]}>{c.reason}</Text>
            {c.status !== "Pending" && (c.approverName || c.approverRemarks) && (
              <Text style={[s.muted, { color: C.ink, marginTop: 4 }]}>{c.approverName ? `${c.approverName}: ` : ""}{c.approverRemarks || ""}</Text>
            )}
            {c.status === "Pending" && (
              <View style={{ flexDirection: "row", gap: 10, marginTop: 12 }}>
                <Button title="Approve" small onPress={() => open(c, true)} style={{ flex: 1 }} />
                <Button title="Reject" small variant="ghost" onPress={() => open(c, false)} style={{ flex: 1 }} />
              </View>
            )}
          </Card>
        );
      })}
      {list.loading && <ActivityIndicator color={C.accent} style={{ marginVertical: 12 }} />}
      {list.hasMore && !list.loading && <Button title="Load more" variant="ghost" small onPress={list.more} />}

      <Sheet visible={!!act} onClose={() => setAct(null)} title={act?.approve ? "Approve this request?" : "Reject this request?"}
        subtitle={act ? `${act.row.employeeName}, ${dayLabel(act.row.attendanceDate)}` : ""}>
        {!!err && <ErrorBox message={err} />}
        {act?.approve && <Text style={[s.muted, { marginBottom: 12 }]}>The times will be changed and the day worked out again.</Text>}
        <Field label={act?.approve ? "Remarks (optional)" : "Reason"} value={remarks} onChangeText={setRemarks} multiline maxLength={500}
          placeholder={act?.approve ? "Optional" : "Why is it rejected?"} />
        <Button title={act?.approve ? "Approve" : "Reject"} variant={act?.approve ? "primary" : "danger"} onPress={decide} loading={busy} />
        <Tap onPress={() => setAct(null)} accessibilityRole="button" style={{ paddingTop: 12, alignItems: "center" }}>
          <Text style={{ color: C.accent, fontWeight: "700", fontSize: 15 }}>Cancel</Text>
        </Tap>
      </Sheet>
    </>
  );
}

function Missed() {
  const now = new Date();
  const [from, setFrom] = useState(isoOf(new Date(now.getFullYear(), now.getMonth(), 1)));
  const [to, setTo] = useState(isoOf(now));
  const [fix, setFix] = useState(null); // { row, inTime, outTime, nextDay, remarks }
  const [errors, setErrors] = useState({});
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const list = usePaged((page) => attendanceApi.missed({ from, to, page, pageSize: 20 }), [from, to]);

  const open = (row) => {
    setErrors({}); setErr("");
    setFix({ row, inTime: hhmm(row.checkIn) === "—" ? "" : hhmm(row.checkIn), outTime: "", nextDay: false, remarks: "" });
  };
  const set = (k) => (v) => setFix((f) => ({ ...f, [k]: v }));

  const save = async () => {
    const e = {};
    if (!TIME_RE.test(fix.inTime)) e.inTime = "Enter the check-in time.";
    if (!TIME_RE.test(fix.outTime)) e.outTime = "Enter the check-out time.";
    if (!e.inTime && !e.outTime && !fix.nextDay && fix.outTime <= fix.inTime) e.outTime = "Check-out must be after check-in.";
    if (fix.remarks.trim().length > 500) e.remarks = "Keep remarks under 500 letters.";
    setErrors(e);
    if (Object.keys(e).length) return;
    const date = isoDay(fix.row.attendanceDate);
    setBusy(true); setErr("");
    try {
      await attendanceApi.fixSession(fix.row.sessionId, {
        checkIn: `${date}T${fix.inTime}:00`,
        checkOut: `${fix.nextDay ? addDays(date, 1) : date}T${fix.outTime}:00`,
        remarks: fix.remarks.trim() || null,
      });
      setFix(null);
      list.reload();
    } catch (x) {
      setErr(x.message);
    } finally { setBusy(false); }
  };

  return (
    <>
      <Text style={[s.muted, { marginBottom: 12 }]}>These sessions were still open at the end of the day, so the system closed them. Fix the time here, or let the employee ask for a correction.</Text>
      <View style={{ flexDirection: "row", gap: 10 }}>
        <View style={{ flex: 1 }}><DateField label="From" value={from} onChange={setFrom} max={to} clearable={false} /></View>
        <View style={{ flex: 1 }}><DateField label="To" value={to} onChange={setTo} min={from} max={isoOf(now)} clearable={false} /></View>
      </View>
      {!!list.error && <ErrorBox message={list.error} onRetry={list.reload} />}
      {!list.error && !list.loading && list.items.length === 0 && <Empty text="No missed check-outs in these dates." />}
      {list.items.map((r) => (
        <Card key={r.sessionId}>
          <View style={{ flexDirection: "row", alignItems: "flex-start", gap: 8 }}>
            <Who r={r} />
            <Badge label="Missed" tone="red" />
          </View>
          <Text style={[s.label, { marginTop: 10, marginBottom: 2 }]}>{dayLabel(r.attendanceDate)}</Text>
          <Text style={s.body}>In {hhmm(r.checkIn)} · closed by the system at {hhmm(r.checkOut)} · counted {hoursText(r.minutes)}</Text>
          {r.hasPendingCorrection && <View style={{ marginTop: 6 }}><Badge label="Employee asked for a correction" tone="amber" /></View>}
          <Button title="Fix" small variant="soft" onPress={() => open(r)} style={{ alignSelf: "flex-start", marginTop: 10, minWidth: 90 }} />
        </Card>
      ))}
      {list.loading && <ActivityIndicator color={C.accent} style={{ marginVertical: 12 }} />}
      {list.hasMore && !list.loading && <Button title="Load more" variant="ghost" small onPress={list.more} />}

      <Sheet visible={!!fix} onClose={() => setFix(null)} title="Fix missed check-out"
        subtitle={fix ? `${fix.row.employeeName}, ${dayLabel(fix.row.attendanceDate)}` : ""}>
        {!!err && <ErrorBox message={err} />}
        {fix?.row.hasPendingCorrection && <Text style={[s.muted, { marginBottom: 10, color: C.amber }]}>This employee has a waiting correction request. You may want to check it first.</Text>}
        {fix && (
          <>
            <View style={{ flexDirection: "row", gap: 10 }}>
              <TimeField label="Check-in" value={fix.inTime} onChange={set("inTime")} error={errors.inTime} />
              <TimeField label="Check-out" value={fix.outTime} onChange={set("outTime")} error={errors.outTime} />
            </View>
            <SwitchRow label="Check-out was on the next day (night shift)" value={fix.nextDay} onValueChange={set("nextDay")} />
            <Field label="Remarks (optional)" value={fix.remarks} onChangeText={set("remarks")} multiline maxLength={500} error={errors.remarks}
              placeholder="Replaces the day's note." />
          </>
        )}
        <Button title="Save" onPress={save} loading={busy} />
        <Tap onPress={() => setFix(null)} accessibilityRole="button" style={{ paddingTop: 12, alignItems: "center" }}>
          <Text style={{ color: C.accent, fontWeight: "700", fontSize: 15 }}>Cancel</Text>
        </Tap>
      </Sheet>
    </>
  );
}
