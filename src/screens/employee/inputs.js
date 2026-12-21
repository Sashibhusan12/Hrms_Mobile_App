import React, { useMemo, useState } from "react";
import { ScrollView, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { DateTimePickerAndroid } from "@react-native-community/datetimepicker";
import { C, s, Tap } from "../../components/ui";
import { Chips, SearchBox, Sheet } from "../../components/kit";
import { formatDate, fromIso, toIso } from "../../lib/format";

const same = (a, b) => String(a ?? "").toLowerCase() === String(b ?? "").toLowerCase();

/** A field that looks like an input and opens something when tapped. */
function Box({ label, text, placeholder, error, hint, disabled, icon, onPress, onClear }) {
  return (
    <View style={{ marginBottom: 14 }}>
      {!!label && <Text style={s.label}>{label}</Text>}
      <Tap onPress={disabled ? undefined : onPress} disabled={disabled} accessibilityRole="button" accessibilityLabel={label} scale={0.98}
        style={[s.input, { flexDirection: "row", alignItems: "center", opacity: disabled ? 0.55 : 1 }, error && { borderColor: C.red }]}>
        <Text style={{ flex: 1, fontSize: 16, color: text ? C.ink : "#94a39e" }} numberOfLines={1}>{text || placeholder}</Text>
        {!!text && onClear && !disabled ? (
          <Tap onPress={onClear} accessibilityLabel={`Clear ${label || "value"}`} hitSlop={10}><Ionicons name="close-circle" size={18} color={C.ink2} /></Tap>
        ) : (
          <Ionicons name={icon} size={18} color={C.ink2} />
        )}
      </Tap>
      {!!error && <Text style={s.error}>{error}</Text>}
      {!!hint && !error && <Text style={s.hint}>{hint}</Text>}
    </View>
  );
}

/** Choice from a long list: a row that opens a box with a search and the list. options: [{ id, name }]. */
export function SelectField({ label, value, options, onChange, placeholder = "Select", error, hint, disabled, clearable = true }) {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const picked = options.find((o) => same(o.id, value));
  const shown = useMemo(() => {
    const t = q.toLowerCase();
    return t ? options.filter((o) => String(o.name).toLowerCase().includes(t)) : options;
  }, [options, q]);
  return (
    <>
      <Box label={label} text={picked?.name || ""} placeholder={placeholder} error={error} hint={hint} disabled={disabled} icon="chevron-down"
        onPress={() => { setQ(""); setOpen(true); }} onClear={clearable ? () => onChange("") : undefined} />
      <Sheet visible={open} onClose={() => setOpen(false)} title={label}>
        {options.length > 8 && <SearchBox value={q} onChange={setQ} placeholder="Search" delay={150} />}
        <ScrollView style={{ maxHeight: 380 }} keyboardShouldPersistTaps="handled" nestedScrollEnabled>
          {shown.length === 0 && <Text style={[s.muted, { paddingVertical: 14, textAlign: "center" }]}>Nothing to choose.</Text>}
          {shown.slice(0, 150).map((item, index) => {
            const on = same(item.id, value);
            return (
              <Tap key={String(item.id)} onPress={() => { onChange(String(item.id)); setOpen(false); }} accessibilityRole="button" accessibilityState={{ selected: on }}
                style={{ flexDirection: "row", alignItems: "center", paddingVertical: 12, borderTopWidth: index ? 1 : 0, borderTopColor: C.line }}>
                <Text style={[s.body, { flex: 1 }, on && { color: C.accent, fontWeight: "700" }]}>{item.name}</Text>
                {on && <Ionicons name="checkmark" size={18} color={C.accent} />}
              </Tap>
            );
          })}
          {shown.length > 150 && <Text style={[s.muted, { paddingVertical: 10, textAlign: "center" }]}>Type to find more.</Text>}
        </ScrollView>
        <Tap onPress={() => setOpen(false)} accessibilityRole="button" style={{ paddingTop: 12, alignItems: "center" }}>
          <Text style={{ color: C.accent, fontWeight: "700", fontSize: 15 }}>Close</Text>
        </Tap>
      </Sheet>
    </>
  );
}

/** A date chosen with the phone's calendar. value / onChange use "YYYY-MM-DD". */
export function DateField({ label, value, onChange, error, hint, disabled, min, max, clearable = true }) {
  const open = () => DateTimePickerAndroid.open({
    value: value ? fromIso(value) : max && toIso(new Date()) > max ? fromIso(max) : new Date(),
    mode: "date",
    ...(min && { minimumDate: fromIso(min) }),
    ...(max && { maximumDate: fromIso(max) }),
    onChange: (e, d) => { if (e.type === "set" && d) onChange(toIso(d)); },
  });
  return <Box label={label} text={value ? formatDate(value) : ""} placeholder="Choose a date" error={error} hint={hint} disabled={disabled} icon="calendar"
    onPress={open} onClear={clearable ? () => onChange("") : undefined} />;
}

/** A short list of choices shown as chips, with a label and an error line. options: string[] or [[value, label]]. */
export function ChoiceField({ label, value, options, onChange, error, hint, disabled, disabledText }) {
  const opts = options.map((o) => (Array.isArray(o) ? o : [o, o]));
  return (
    <View style={{ marginBottom: 6 }}>
      {!!label && <Text style={s.label}>{label}</Text>}
      {disabled ? <Text style={[s.muted, { marginBottom: 12 }]}>{disabledText || "Not available"}</Text>
        : <Chips options={opts} value={value} onChange={onChange} />}
      {!!error && <Text style={[s.error, { marginTop: -6, marginBottom: 8 }]}>{error}</Text>}
      {!!hint && !error && <Text style={[s.hint, { marginTop: -6, marginBottom: 8 }]}>{hint}</Text>}
    </View>
  );
}
