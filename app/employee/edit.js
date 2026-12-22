import React, { useEffect, useMemo, useRef, useState } from "react";
import { Image, ScrollView, Text, View } from "react-native";
import { router, useLocalSearchParams, useNavigation } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { api } from "../../src/lib/api";
import { Button, C, Card, ErrorBox, Field, Loading, Screen, s, SwitchRow, Tap } from "../../src/components/ui";
import { employeeApi, newEmployeeId } from "../../src/screens/employee/empApi";
import { ChoiceField, DateField, SelectField } from "../../src/screens/employee/inputs";
import SectionEditor from "../../src/screens/employee/SectionEditor";
import {
  employeePayload, filterDepartments, filterDesignations, filterRules, formFromEmployee, fullName, GENDER_OPTIONS, idInList,
  INITIAL_FORM, isPhotoUrl, STATUS_OPTIONS, TAB_ICONS, TAB_LABELS, TAB_ORDER, validateEmployee,
} from "../../src/screens/employee/sections";

const LAST = TAB_ORDER.length - 1;
const opts = (list) => (list || []).map((x) => ({ id: x.id, name: x.name }));

/**
 * Add or edit an employee, step by step like the website: personal details first,
 * then address, bank, emergency contacts, education, experience, documents and assets.
 * Params: id (edit an employee; none = add a new one).
 */
export default function EditEmployee() {
  const { id } = useLocalSearchParams();
  const nav = useNavigation();
  const [form, setForm] = useState(INITIAL_FORM);
  const [errors, setErrors] = useState({});
  const [tab, setTab] = useState("personal");
  const [unlocked, setUnlocked] = useState(id ? LAST : 0);
  const [masters, setMasters] = useState(null);
  const [managers, setManagers] = useState([]);
  const [suggestion, setSuggestion] = useState(null); // { code, options, continuesSeries }
  const [loading, setLoading] = useState(!!id);
  const [loadError, setLoadError] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [photoBroken, setPhotoBroken] = useState(false);
  const codeSeq = useRef(0);
  const scroll = useRef(null);

  const isNew = !form.EmployeeId;
  const title = form.EmployeeId ? `${fullName({ firstName: form.FirstName, middleName: form.MiddleName, lastName: form.LastName }) || "Employee"}${form.EmployeeCode ? ` · ${form.EmployeeCode}` : ""}` : "New employee";
  useEffect(() => { nav.setOptions?.({ title: form.EmployeeId ? "Edit employee" : "Add employee" }); }, [nav, form.EmployeeId]);

  /** Suggest a code for a new employee. Never replaces something already typed. */
  const loadSuggestion = async () => {
    const my = ++codeSeq.current;
    try {
      const r = await employeeApi.suggestCode();
      if (my !== codeSeq.current || !r?.code) return;
      setSuggestion(r);
      setForm((p) => (p.EmployeeId || p.EmployeeCode ? p : { ...p, EmployeeCode: r.code }));
    } catch { /* the code is typed by hand */ }
  };

  const loadEmployee = async () => {
    setLoading(true); setLoadError("");
    try {
      const e = await employeeApi.getById(id);
      if (!e) throw new Error("This employee could not be loaded.");
      setForm(formFromEmployee(e));
    } catch (e) { setLoadError(e.message); }
    setLoading(false);
  };

  useEffect(() => {
    api.masters().then((m) => setMasters(m || {})).catch((e) => { setMasters({}); setError(e.message); });
    employeeApi.lookup().then(setManagers).catch(() => {});
    if (id) loadEmployee(); else loadSuggestion();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  const m = masters || {};
  const departments = useMemo(() => opts(filterDepartments(m, form.BranchId)), [m, form.BranchId]);
  const designations = useMemo(() => opts(filterDesignations(m, form.DepartmentId)), [m, form.DepartmentId]);
  const rules = useMemo(() => opts(filterRules(m, form.ShiftId)), [m, form.ShiftId]);
  const shifts = useMemo(() => (m.shifts || []).map((x) => ({ id: x.id, name: x.startTime && x.endTime ? `${x.name} (${String(x.startTime).slice(0, 5)}–${String(x.endTime).slice(0, 5)})` : x.name })), [m.shifts]);
  const managerOptions = useMemo(() => managers.filter((e) => String(e.employeeId) !== String(form.EmployeeId)).map((e) => ({ id: e.employeeId, name: `${e.fullName} · ${e.employeeCode}` })), [managers, form.EmployeeId]);
  const ph = (what) => (masters ? `Select ${what}` : "Loading…");

  /** Field change with the website's cascading resets. */
  const set = (field) => (value) => {
    setForm((prev) => {
      const next = { ...prev, [field]: value };
      if (field === "BranchId" && !idInList(filterDepartments(m, value), next.DepartmentId)) next.DepartmentId = "";
      if ((field === "BranchId" || field === "DepartmentId") && !idInList(filterDesignations(m, next.DepartmentId), next.DesignationId)) next.DesignationId = "";
      if (field === "ShiftId" && !idInList(filterRules(m, value), next.AttendanceRuleId)) next.AttendanceRuleId = "";
      return next;
    });
    if (errors[field]) setErrors((e) => ({ ...e, [field]: undefined }));
    if (field === "PhotoPath") setPhotoBroken(false);
  };

  const go = (key) => { setTab(key); setMessage(""); scroll.current?.scrollTo?.({ x: Math.max(0, TAB_ORDER.indexOf(key) * 96 - 60), animated: true }); };

  const savePersonal = async () => {
    const e = validateEmployee(form);
    setErrors(e);
    if (Object.keys(e).length) { setError("Please fix the highlighted fields"); return; }
    setSaving(true); setError(""); setMessage("");
    const payload = employeePayload(form);
    // Suggested code left as it is: let the server number it, in case someone else just took it.
    if (!form.EmployeeId && suggestion && payload.employeeCode === suggestion.code) payload.employeeCode = null;
    try {
      const r = form.EmployeeId ? await employeeApi.update(payload) : await employeeApi.create(payload);
      const savedCode = r?.employeeCode || r?.data?.employeeCode || form.EmployeeCode;
      const empId = form.EmployeeId || newEmployeeId(r);
      if (!empId) {
        setSaving(false);
        setError("Saved, but the server did not return the new employee id. Open the employee from the list to add details.");
        return;
      }
      setForm((p) => ({ ...p, EmployeeId: empId, EmployeeCode: savedCode }));
      setMessage(form.EmployeeId ? "Employee updated" : `Employee ${savedCode} created`);
      setUnlocked((u) => Math.max(u, 1));
      setTab("address");
    } catch (x) {
      setError(x.message || "Could not save employee");
      if (!form.EmployeeId) loadSuggestion();
    }
    setSaving(false);
  };

  const idx = TAB_ORDER.indexOf(tab);
  const next = () => {
    if (idx === LAST) { router.back(); return; }
    setUnlocked((u) => Math.max(u, idx + 1));
    go(TAB_ORDER[idx + 1]);
  };

  if (loading) return <Screen><Loading rows={4} /></Screen>;
  if (loadError) return <Screen><ErrorBox message={loadError} onRetry={loadEmployee} /></Screen>;

  return (
    <Screen>
      <Text style={[s.h1, { fontSize: 21, marginBottom: 10 }]} numberOfLines={2}>{title}</Text>
      <ScrollView ref={scroll} horizontal showsHorizontalScrollIndicator={false} style={{ flexGrow: 0, marginBottom: 14 }} contentContainerStyle={{ gap: 8 }}>
        {TAB_ORDER.map((k, i) => {
          const on = k === tab;
          const off = i > unlocked;
          return (
            <Tap key={k} disabled={off} onPress={() => go(k)} accessibilityRole="tab" accessibilityState={{ selected: on, disabled: off }}
              style={{ flexDirection: "row", alignItems: "center", paddingHorizontal: 12, paddingVertical: 9, borderRadius: 20, backgroundColor: on ? C.brand : C.card, borderWidth: 1, borderColor: on ? C.brand : C.line, opacity: off ? 0.45 : 1 }}>
              <Ionicons name={off ? "lock-closed" : TAB_ICONS[k]} size={15} color={on ? C.gold : C.ink2} style={{ marginRight: 6 }} />
              <Text style={{ color: on ? "#fff" : C.ink, fontWeight: "700", fontSize: 13.5 }}>{TAB_LABELS[k]}</Text>
            </Tap>
          );
        })}
      </ScrollView>

      {!!message && (
        <View style={{ backgroundColor: C.greenSoft, borderRadius: 14, padding: 12, marginBottom: 12, flexDirection: "row", alignItems: "center" }}>
          <Ionicons name="checkmark-circle" size={18} color={C.accent} style={{ marginRight: 8 }} />
          <Text style={[s.body, { flex: 1, color: C.accent }]}>{message}</Text>
        </View>
      )}

      {tab === "personal" ? (
        <>
          {!!error && <ErrorBox message={error} />}
          <Card title="Basic details">
            <Field label="Employee code *" value={form.EmployeeCode} onChangeText={set("EmployeeCode")} error={errors.EmployeeCode} maxLength={20} placeholder="e.g. EMP0001" autoCapitalize="characters" />
            {isNew && suggestion?.code && (
              <View style={{ marginTop: -6, marginBottom: 14 }}>
                <Text style={s.hint}>{suggestion.continuesSeries ? "Next in your company's series." : "Made from your company name."} You can type your own.</Text>
                <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8, marginTop: 8 }}>
                  {(suggestion.options || [suggestion.code]).map((code) => {
                    const on = form.EmployeeCode.trim().toLowerCase() === code.toLowerCase();
                    return (
                      <Tap key={code} onPress={() => set("EmployeeCode")(code)} accessibilityRole="button" accessibilityState={{ selected: on }}
                        style={{ paddingHorizontal: 12, paddingVertical: 6, borderRadius: 10, borderWidth: 1.5, borderColor: on ? C.gold : C.line, backgroundColor: on ? C.goldSoft : "#fff" }}>
                        <Text style={{ color: C.ink, fontWeight: "700", fontFamily: "monospace" }}>{code}</Text>
                      </Tap>
                    );
                  })}
                </View>
              </View>
            )}
            <Field label="First name *" value={form.FirstName} onChangeText={set("FirstName")} error={errors.FirstName} maxLength={100} />
            <Field label="Middle name" value={form.MiddleName} onChangeText={set("MiddleName")} maxLength={100} />
            <Field label="Last name *" value={form.LastName} onChangeText={set("LastName")} error={errors.LastName} maxLength={100} />
            <ChoiceField label="Gender" value={form.Gender} options={GENDER_OPTIONS} onChange={set("Gender")} />
            <DateField label="Date of birth" value={form.DOB} onChange={set("DOB")} error={errors.DOB} />
          </Card>
          <Card title="Contact">
            <Field label="Mobile *" value={form.Mobile} onChangeText={set("Mobile")} error={errors.Mobile} maxLength={20} keyboardType="phone-pad" />
            <Field label="Official email" value={form.OfficialEmail} onChangeText={set("OfficialEmail")} error={errors.OfficialEmail} maxLength={150} keyboardType="email-address" autoCapitalize="none"
              hint={form.HasLogin ? undefined : "Needed to create a login. It is the user name."} />
            <Field label="Personal email" value={form.PersonalEmail} onChangeText={set("PersonalEmail")} error={errors.PersonalEmail} maxLength={150} keyboardType="email-address" autoCapitalize="none" />
          </Card>
          <Card title="Job">
            <ChoiceField label="Status" value={form.Status} options={STATUS_OPTIONS} onChange={set("Status")} />
            <DateField label="Joining date *" value={form.JoiningDate} onChange={set("JoiningDate")} error={errors.JoiningDate} />
            <DateField label="Confirmation date" value={form.ConfirmationDate} onChange={set("ConfirmationDate")} error={errors.ConfirmationDate} min={form.JoiningDate || undefined} />
            <SelectField label="Branch" value={form.BranchId} onChange={set("BranchId")} options={opts(m.branches)} placeholder={ph("branch")} />
            <SelectField label="Department" value={form.DepartmentId} onChange={set("DepartmentId")} options={departments} placeholder={ph("department")} />
            <SelectField label="Designation" value={form.DesignationId} onChange={set("DesignationId")} options={designations} placeholder={ph("designation")} />
            <SelectField label="Category" value={form.CategoryId} onChange={set("CategoryId")} options={opts(m.categories)} placeholder={ph("category")} />
            <SelectField label="Employment type" value={form.EmploymentTypeId} onChange={set("EmploymentTypeId")} options={opts(m.employmentTypes)} placeholder={ph("employment type")} />
            <SelectField label="Shift" value={form.ShiftId} onChange={set("ShiftId")} options={shifts} placeholder={ph("shift")} />
            <SelectField label="Attendance rule" value={form.AttendanceRuleId} onChange={set("AttendanceRuleId")} options={rules} placeholder={ph("attendance rule")} />
            <SelectField label="Reporting manager" value={form.ReportingManagerId} onChange={set("ReportingManagerId")} options={managerOptions} placeholder={ph("reporting manager")} error={errors.ReportingManagerId} />
          </Card>
          <Card title="Photo">
            <View style={{ flexDirection: "row", alignItems: "center", marginBottom: 10 }}>
              {isPhotoUrl(form.PhotoPath) && !photoBroken ? (
                <Image source={{ uri: form.PhotoPath }} onError={() => setPhotoBroken(true)} style={{ width: 56, height: 56, borderRadius: 12, marginRight: 12, backgroundColor: C.accentSoft }} />
              ) : (
                <View style={{ width: 56, height: 56, borderRadius: 12, borderWidth: 1.5, borderStyle: "dashed", borderColor: C.line, alignItems: "center", justifyContent: "center", marginRight: 12 }}>
                  <Ionicons name="image-outline" size={22} color={C.ink2} />
                </View>
              )}
              <Text style={[s.muted, { flex: 1 }]}>The photo is saved as a link, the same as on the website.</Text>
            </View>
            <Field label="Photo link" value={form.PhotoPath} onChangeText={set("PhotoPath")} error={errors.PhotoPath} maxLength={300} placeholder="https://… (optional)" autoCapitalize="none" keyboardType="url" />
            <SwitchRow label="Active employee" value={form.IsActive} onValueChange={set("IsActive")} />
          </Card>
          <View style={{ flexDirection: "row", gap: 10 }}>
            <Button title="Cancel" variant="ghost" onPress={() => router.back()} style={{ flex: 1 }} />
            <Button title={form.EmployeeId ? "Update and continue" : "Save and continue"} onPress={savePersonal} loading={saving} style={{ flex: 1.6 }} />
          </View>
        </>
      ) : (
        <>
          <SectionEditor sectionKey={tab} employeeId={form.EmployeeId} onMessage={setMessage} />
          <View style={{ flexDirection: "row", gap: 10, marginTop: 4 }}>
            <Button title="Back" variant="ghost" icon={<Ionicons name="chevron-back" size={18} color={C.accent} />} onPress={() => go(TAB_ORDER[idx - 1])} style={{ flex: 1 }} />
            <Button title={idx === LAST ? "Finish" : "Next"} icon={<Ionicons name={idx === LAST ? "checkmark" : "chevron-forward"} size={18} color="#fff" />} onPress={next} style={{ flex: 1 }} />
          </View>
        </>
      )}
    </Screen>
  );
}
