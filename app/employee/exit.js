import React, { useEffect, useState } from "react";
import { Text, View } from "react-native";
import { Alert } from "../../src/components/AlertHost";
import { router, useLocalSearchParams } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { dateOnly, formatDate } from "../../src/lib/format";
import { Badge, Button, C, Card, ErrorBox, Field, Loading, Screen, s, useLoad } from "../../src/components/ui";
import { Sheet } from "../../src/components/kit";
import { exitApi } from "../../src/screens/employee/empApi";
import { ChoiceField, DateField } from "../../src/screens/employee/inputs";
import { canIssue, defaultBody, EXIT_TYPES, LETTERS, longDate, todayIso } from "../../src/screens/employee/letterText";
import { STATUS_TONE } from "../../src/screens/employee/sections";

const toForm = (exit) => ({
  exitType: exit?.exitType || "Resignation",
  resignationDate: dateOnly(exit?.resignationDate),
  lastWorkingDay: dateOnly(exit?.lastWorkingDay),
  reason: exit?.reason || "",
});

/** Issue or edit one letter (website: LetterEditor). */
function LetterEditor({ type, detail, onClose, onSaved }) {
  const existing = detail.letters.find((l) => l.letterType === type);
  const [form, setForm] = useState(() => ({
    issueDate: dateOnly(existing?.issueDate) || todayIso(),
    signatoryName: existing?.signatoryName || detail.lastSignatoryName || "",
    signatoryTitle: existing?.signatoryTitle || detail.lastSignatoryTitle || "",
    body: existing?.body || defaultBody(type, detail),
  }));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const set = (k) => (v) => setForm((f) => ({ ...f, [k]: v }));
  const ready = form.issueDate && form.signatoryName.trim() && form.signatoryTitle.trim() && form.body.trim();

  const save = async () => {
    setBusy(true); setError("");
    try {
      await exitApi.issueLetter(detail.employee.employeeId, { letterType: type, ...form });
      onSaved(`${LETTERS[type].title} ${existing ? "updated" : "issued"}`);
    } catch (e) { setError(e.message || "Could not save the letter."); setBusy(false); }
  };

  return (
    <Sheet visible onClose={onClose} title={`${existing ? "Edit" : "Issue"} ${LETTERS[type].title.toLowerCase()}`}
      subtitle="Check the wording before you issue it. The employee can read and download this letter.">
      {!!error && <ErrorBox message={error} />}
      <DateField label="Letter date *" value={form.issueDate} onChange={set("issueDate")} min={dateOnly(detail.exit.lastWorkingDay)} max={todayIso()} clearable={false} />
      <Field label="Signed by *" value={form.signatoryName} onChangeText={set("signatoryName")} maxLength={150} placeholder="Full name" />
      <Field label="Designation *" value={form.signatoryTitle} onChangeText={set("signatoryTitle")} maxLength={150} placeholder="For example, HR Manager" />
      <Field label="Letter text *" value={form.body} onChangeText={set("body")} multiline maxLength={4000} />
      <Button title="Use standard wording" variant="soft" small icon={<Ionicons name="refresh" size={16} color={C.brand} />}
        onPress={() => setForm((f) => ({ ...f, body: defaultBody(type, detail) }))} style={{ alignSelf: "flex-start", marginBottom: 14 }} />
      <View style={{ flexDirection: "row", gap: 10 }}>
        <Button title="Cancel" variant="ghost" onPress={onClose} style={{ flex: 1 }} />
        <Button title={existing ? "Save letter" : "Issue letter"} onPress={save} loading={busy} disabled={!ready} style={{ flex: 1 }} />
      </View>
    </Sheet>
  );
}

/** HR: record how and when an employee is leaving, then issue their relieving and experience letters. Param: employeeId. */
export default function ExitScreen() {
  const { employeeId } = useLocalSearchParams();
  const { data, error, loading, reload } = useLoad(() => exitApi.get(employeeId), [employeeId]);
  const [form, setForm] = useState(toForm());
  const [busy, setBusy] = useState(false);
  const [saveError, setSaveError] = useState("");
  const [message, setMessage] = useState("");
  const [editing, setEditing] = useState(null);

  useEffect(() => { if (data) setForm(toForm(data.exit)); }, [data]);

  if (loading && !data) return <Screen><Loading rows={3} /></Screen>;
  if (!data) return <Screen><ErrorBox message={error || "This employee could not be loaded."} onRetry={reload} /></Screen>;

  const { employee, exit, letters = [] } = data;
  const set = (k) => (v) => setForm((f) => ({ ...f, [k]: v }));
  const changed = JSON.stringify(form) !== JSON.stringify(toForm(exit));
  const needsResignation = form.exitType === "Resignation";
  const complete = form.lastWorkingDay && (!needsResignation || form.resignationDate);

  const save = async () => {
    setBusy(true); setSaveError(""); setMessage("");
    try {
      await exitApi.save(employeeId, { ...form, resignationDate: form.resignationDate || null });
      setMessage("Exit details saved");
      await reload();
    } catch (e) { setSaveError(e.message || "Could not save the exit details."); }
    setBusy(false);
  };

  const remove = () => Alert.alert("Remove exit details",
    "Use this when the employee is staying. Payroll will include them as usual again. Check their status in Employee Master too, because it stays as it is.", [
      { text: "Keep", style: "cancel" },
      { text: "Remove", style: "destructive", onPress: async () => {
        try { await exitApi.remove(employeeId); setMessage("Exit details removed"); reload(); }
        catch (e) { Alert.alert("Could not remove", e.message || "Could not remove the exit details."); }
      } },
    ]);

  const withdraw = (letter) => Alert.alert("Withdraw letter",
    "The employee will no longer see this letter. You can issue a new one, which gets a new reference number. The employee's status stays as it is.", [
      { text: "Keep", style: "cancel" },
      { text: "Withdraw", style: "destructive", onPress: async () => {
        try { await exitApi.withdrawLetter(letter.letterId); setMessage("Letter withdrawn"); reload(); }
        catch (e) { Alert.alert("Could not withdraw", e.message || "Could not withdraw the letter."); }
      } },
    ]);

  const waiting = !exit ? "Save the exit details first."
    : changed ? "Save your changes to the exit details first."
      : !canIssue(exit) ? `You can issue letters from the last working day, ${longDate(exit.lastWorkingDay)}.` : null;

  return (
    <Screen onRefresh={reload} refreshing={loading}>
      <Card>
        <Text style={{ fontSize: 20, fontWeight: "800", color: C.ink }}>{employee.fullName}</Text>
        <Text style={s.muted}>{[employee.employeeCode, employee.designationName, employee.departmentName].filter(Boolean).join(" · ")}</Text>
        {!!employee.status && <View style={{ marginTop: 8 }}><Badge label={employee.status} tone={STATUS_TONE[employee.status] || "gold"} /></View>}
      </Card>

      {!!message && (
        <View style={{ backgroundColor: C.greenSoft, borderRadius: 14, padding: 12, marginBottom: 12, flexDirection: "row", alignItems: "center" }}>
          <Ionicons name="checkmark-circle" size={18} color={C.accent} style={{ marginRight: 8 }} />
          <Text style={[s.body, { flex: 1, color: C.accent }]}>{message}</Text>
        </View>
      )}

      <Card title="Exit details">
        {!!saveError && <ErrorBox message={saveError} />}
        <ChoiceField label="How they are leaving *" value={form.exitType} options={EXIT_TYPES} onChange={set("exitType")} />
        <DateField label={needsResignation ? "Resignation date *" : "Notice date"} value={form.resignationDate} onChange={set("resignationDate")} max={form.lastWorkingDay || undefined} />
        <DateField label="Last working day *" value={form.lastWorkingDay} onChange={set("lastWorkingDay")} min={form.resignationDate || dateOnly(employee.joiningDate) || undefined} />
        <Field label="Reason (for HR only, not printed on letters)" value={form.reason} onChangeText={set("reason")} multiline maxLength={500} />
        <Text style={[s.muted, { marginBottom: 12 }]}>
          {employee.joiningDate ? `Joined on ${formatDate(employee.joiningDate)}.` : "No joining date recorded. Add it in Employee Master so the letters can show it."}
        </Text>
        <Button title="Save exit details" onPress={save} loading={busy} disabled={!complete || (!changed && !!exit)} />
        {exit && letters.length === 0 && (
          <Button title="Remove exit details" variant="ghost" onPress={remove} style={{ marginTop: 10 }} icon={<Ionicons name="trash-outline" size={18} color={C.accent} />} />
        )}
        <Text style={[s.muted, { marginTop: 12, fontSize: 12.5 }]}>
          Salary is paid up to the last working day. Days after it are unpaid, and later months have no payslip. If a month is already processed as a draft, process it again after changing this date.
        </Text>
      </Card>

      <Card title="Letters">
        {!!waiting && (
          <View style={{ backgroundColor: C.amberSoft, borderRadius: 12, padding: 10, marginBottom: 12 }}>
            <Text style={{ color: C.amber, fontSize: 14 }}>{waiting}</Text>
          </View>
        )}
        {Object.entries(LETTERS).map(([type, info], i) => {
          const letter = letters.find((l) => l.letterType === type);
          return (
            <View key={type} style={{ paddingVertical: 12, borderTopWidth: i ? 1 : 0, borderTopColor: C.line }}>
              <Text style={[s.body, { fontWeight: "700" }]}>{info.title}</Text>
              <Text style={[s.muted, { marginBottom: 10 }]}>{letter ? `Issued on ${formatDate(letter.issueDate)}, reference ${letter.referenceNo}` : info.about}</Text>
              {letter ? (
                <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
                  <Button title="View and share" small icon={<Ionicons name="eye" size={16} color="#fff" />} onPress={() => router.push({ pathname: "/employee/letter", params: { letterId: letter.letterId } })} />
                  <Button title="Edit" small variant="ghost" disabled={!!waiting} onPress={() => setEditing(type)} />
                  <Button title="Withdraw" small variant="ghost" onPress={() => withdraw(letter)} />
                </View>
              ) : (
                <Button title="Issue letter" small icon={<Ionicons name="document-text" size={16} color="#fff" />} disabled={!!waiting} onPress={() => setEditing(type)} style={{ alignSelf: "flex-start" }} />
              )}
            </View>
          );
        })}
        <Text style={[s.muted, { fontSize: 12.5, marginTop: 6 }]}>
          Issuing the relieving letter changes the employee's status to Relieved. From then on, or after the last working day, they can't sign in, so save the letters as PDF and send them. Letters already issued keep their wording if you change the details above.
        </Text>
      </Card>

      {editing && (
        <LetterEditor type={editing} detail={data} onClose={() => setEditing(null)}
          onSaved={(msg) => { setEditing(null); setMessage(msg); reload(); }} />
      )}
    </Screen>
  );
}
