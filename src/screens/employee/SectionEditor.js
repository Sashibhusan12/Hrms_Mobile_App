import React, { useCallback, useEffect, useState } from "react";
import { Text, View } from "react-native";
import { Alert } from "../../components/AlertHost";
import { Ionicons } from "@expo/vector-icons";
import { Button, C, Card, ErrorBox, Field, Loading, s, Tap } from "../../components/ui";
import { readKey, sectionApis, toFormRecord } from "./empApi";
import { ChoiceField, DateField } from "./inputs";
import { SECTION_DEFS, TAB_ICONS } from "./sections";

/** One field of a section form, by its type. */
function SectionInput({ field, value, form, error, onChange }) {
  if (field.type === "select") {
    const options = field.optionsFn ? field.optionsFn(form) : field.options;
    const disabled = field.disabledIf?.(form);
    return <ChoiceField label={`${field.label}${field.required ? " *" : ""}`} value={value} options={options} onChange={(v) => onChange(field.name, v)}
      error={error} disabled={disabled} disabledText={field.disabledText} />;
  }
  if (field.type === "date") {
    return <DateField label={`${field.label}${field.required ? " *" : ""}`} value={value} onChange={(v) => onChange(field.name, v)} error={error} />;
  }
  return (
    <Field label={`${field.label}${field.required ? " *" : ""}`} value={value ?? ""} onChangeText={(v) => onChange(field.name, field.caps ? v.toUpperCase() : v)}
      error={error} maxLength={field.maxLength} keyboardType={field.keyboard || "default"} placeholder={field.placeholder}
      autoCapitalize={field.caps ? "characters" : field.keyboard === "email-address" ? "none" : "sentences"} />
  );
}

/**
 * Address, bank, emergency, education, experience, documents and assets for one employee:
 * a list with add, edit and remove, like the website's RepeatableSection.
 */
export default function SectionEditor({ sectionKey, employeeId, readOnly, onMessage }) {
  const def = SECTION_DEFS[sectionKey];
  const api = sectionApis[sectionKey];
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [formOpen, setFormOpen] = useState(false);
  const [form, setForm] = useState({});
  const [errors, setErrors] = useState({});
  const [editingId, setEditingId] = useState(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    if (!employeeId) return;
    setLoading(true); setLoadError("");
    try { setItems(await api.list(employeeId)); }
    catch (e) { setLoadError(e.message); }
    setLoading(false);
  }, [employeeId, api]);

  useEffect(() => { setFormOpen(false); load(); }, [load]);

  const openAdd = () => { setForm({}); setErrors({}); setError(""); setEditingId(null); setFormOpen(true); };
  const openEdit = (item) => { setForm(toFormRecord(def, item)); setErrors({}); setError(""); setEditingId(readKey(item, def.idField)); setFormOpen(true); };
  const cancel = () => { setFormOpen(false); setForm({}); setErrors({}); setEditingId(null); setError(""); };

  const change = (name, value) => {
    setForm((prev) => {
      const next = { ...prev, [name]: value };
      def.fields.find((f) => f.name === name)?.resetOn?.forEach((dep) => { next[dep] = ""; });
      return next;
    });
    if (errors[name]) setErrors((e) => ({ ...e, [name]: undefined }));
  };

  const validate = () => {
    const next = {};
    def.fields.forEach((f) => {
      const v = form[f.name];
      if (f.required && (v === undefined || v === null || String(v).trim() === "")) next[f.name] = `${f.label} is required`;
    });
    Object.entries(def.validate?.(form) || {}).forEach(([k, msg]) => { if (!next[k]) next[k] = msg; });
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const save = async () => {
    if (!validate()) return;
    setSaving(true); setError("");
    const payload = { [def.idField]: editingId, EmployeeId: employeeId, ...form };
    try {
      if (editingId) await api.update(payload); else await api.create(payload);
      onMessage?.(`${def.label} ${editingId ? "updated" : "added"}`);
      cancel();
      load();
    } catch (e) { setError(e.message); }
    setSaving(false);
  };

  const remove = (item) => Alert.alert(`Remove ${def.label.toLowerCase()}`, "This record will be removed from the employee's file.", [
    { text: "Keep", style: "cancel" },
    { text: "Remove", style: "destructive", onPress: async () => {
      try { await api.remove(readKey(item, def.idField)); onMessage?.(`${def.label} removed`); load(); }
      catch (e) { Alert.alert("Could not remove", e.message); }
    } },
  ]);

  if (!employeeId) return <Card><Text style={s.muted}>Save the employee's personal details first to add {def.label.toLowerCase()}.</Text></Card>;

  return (
    <View>
      {formOpen && (
        <Card title={`${editingId ? "Edit" : "Add"} ${def.label.toLowerCase()}`}>
          {!!error && <ErrorBox message={error} />}
          {def.fields.map((f) => <SectionInput key={f.name} field={f} value={form[f.name] ?? ""} form={form} error={errors[f.name]} onChange={change} />)}
          <View style={{ flexDirection: "row", gap: 10, marginTop: 4 }}>
            <Button title="Cancel" variant="ghost" onPress={cancel} style={{ flex: 1 }} />
            <Button title={editingId ? "Update" : "Save"} onPress={save} loading={saving} style={{ flex: 1 }} />
          </View>
        </Card>
      )}
      <Card title={def.label} right={!formOpen && !readOnly ? (
        <Button title="Add" small icon={<Ionicons name="add" size={18} color="#fff" />} onPress={openAdd} />
      ) : <Ionicons name={TAB_ICONS[sectionKey]} size={18} color={C.gold} />}>
        {!!loadError && <ErrorBox message={loadError} onRetry={load} />}
        {loading && items.length === 0 && <Loading rows={1} />}
        {!loading && !loadError && items.length === 0 && <Text style={[s.muted, { paddingVertical: 10 }]}>{def.emptyText}</Text>}
        {items.map((item, i) => {
          const r = toFormRecord(def, item);
          return (
            <View key={String(readKey(item, def.idField) ?? i)} style={{ flexDirection: "row", alignItems: "center", paddingVertical: 10, borderTopWidth: i ? 1 : 0, borderTopColor: C.line }}>
              <View style={{ flex: 1, paddingRight: 8 }}>
                <Text style={[s.body, { fontWeight: "700" }]}>{def.title(r) || "—"}</Text>
                {!!def.line(r) && <Text style={s.muted}>{def.line(r)}</Text>}
              </View>
              {!readOnly && (
                <>
                  <Tap onPress={() => openEdit(item)} accessibilityLabel={`Edit ${def.label.toLowerCase()}`} hitSlop={8} style={{ padding: 8 }}>
                    <Ionicons name="create-outline" size={20} color={C.accent} />
                  </Tap>
                  <Tap onPress={() => remove(item)} accessibilityLabel={`Remove ${def.label.toLowerCase()}`} hitSlop={8} style={{ padding: 8 }}>
                    <Ionicons name="trash-outline" size={20} color={C.red} />
                  </Tap>
                </>
              )}
            </View>
          );
        })}
      </Card>
    </View>
  );
}
