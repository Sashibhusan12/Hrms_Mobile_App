import React, { useMemo, useState } from "react";
import { ScrollView, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { Button, C, s, Tap } from "../../components/ui";
import { SearchBox, Sheet } from "../../components/kit";

/** Small figure tiles, two per row. items: [{ icon, label, value, hint, color }] */
export function Stats({ items }) {
  return (
    <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 10, marginBottom: 14 }}>
      {items.map((x) => (
        <View key={x.label} style={{ flexGrow: 1, flexBasis: "46%", backgroundColor: C.card, borderRadius: 16, padding: 14, borderWidth: 1, borderColor: C.line }}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 6, marginBottom: 6 }}>
            {!!x.icon && <Ionicons name={x.icon} size={16} color={x.color || C.accent} />}
            <Text style={[s.muted, { fontSize: 12.5 }]}>{x.label}</Text>
          </View>
          <Text style={{ fontSize: 18, fontWeight: "800", color: x.color || C.ink }} numberOfLines={1} adjustsFontSizeToFit>{x.value}</Text>
          {!!x.hint && <Text style={[s.muted, { fontSize: 12 }]}>{x.hint}</Text>}
        </View>
      ))}
    </View>
  );
}

/** A tappable "field" that shows the current choice; opens a searchable list. options: [[value, label]] */
export function Picker({ label, value, options, onChange, placeholder = "Choose" }) {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const current = options.find(([v]) => v === value);
  const shown = useMemo(() => options.filter(([, l]) => !q || String(l).toLowerCase().includes(q.toLowerCase())), [options, q]);
  return (
    <View style={{ marginBottom: 12 }}>
      {!!label && <Text style={s.label}>{label}</Text>}
      <Tap onPress={() => setOpen(true)} accessibilityRole="button" accessibilityLabel={`${label || "Choose"}: ${current ? current[1] : placeholder}`}
        style={[s.input, { flexDirection: "row", alignItems: "center", backgroundColor: C.card }]}>
        <Text style={[s.body, { flex: 1, color: current ? C.ink : C.ink2 }]} numberOfLines={1}>{current ? current[1] : placeholder}</Text>
        <Ionicons name="chevron-down" size={18} color={C.ink2} />
      </Tap>
      <Sheet visible={open} onClose={() => setOpen(false)} title={label || "Choose"}>
        {options.length > 8 && <SearchBox value={q} onChange={setQ} placeholder="Search" delay={150} />}
        <ScrollView style={{ maxHeight: 380 }} keyboardShouldPersistTaps="handled">
          {shown.map(([v, l], i) => (
            <Tap key={String(v)} onPress={() => { onChange(v); setOpen(false); setQ(""); }} accessibilityRole="button"
              style={{ paddingVertical: 12, borderTopWidth: i ? 1 : 0, borderTopColor: C.line, flexDirection: "row", alignItems: "center" }}>
              <Text style={[s.body, { flex: 1, fontWeight: v === value ? "700" : "400" }]}>{l}</Text>
              {v === value && <Ionicons name="checkmark" size={18} color={C.accent} />}
            </Tap>
          ))}
        </ScrollView>
        <Button title="Close" variant="ghost" onPress={() => setOpen(false)} style={{ marginTop: 10 }} />
      </Sheet>
    </View>
  );
}

/** Badge colour for a payroll run status. */
export const RUN_TONE = { Draft: "amber", Locked: "green", Processed: "blue", Paid: "green" };

/** "2026-12-21T09:42:10" → "21/12/2026 09:42" (company time, as sent). */
export const formatStamp = (v) => (v ? `${String(v).slice(8, 10)}/${String(v).slice(5, 7)}/${String(v).slice(0, 4)} ${String(v).slice(11, 16)}` : "—");
