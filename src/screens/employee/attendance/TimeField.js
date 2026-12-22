import React from "react";
import { Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { DateTimePickerAndroid } from "@react-native-community/datetimepicker";
import { C, s, Tap } from "../../../components/ui";

const pad = (n) => String(n).padStart(2, "0");

/** A time chosen with the phone's clock picker. value / onChange use "HH:mm" ("" = empty). */
export default function TimeField({ label, value, onChange, error, hint, placeholder = "Choose a time" }) {
  const open = () => {
    const d = new Date();
    if (value) { const [h, m] = value.split(":").map(Number); d.setHours(h, m, 0, 0); }
    DateTimePickerAndroid.open({
      value: d, mode: "time", is24Hour: true,
      onChange: (e, t) => { if (e.type === "set" && t) onChange(`${pad(t.getHours())}:${pad(t.getMinutes())}`); },
    });
  };
  return (
    <View style={{ marginBottom: 14, flex: 1 }}>
      {!!label && <Text style={s.label}>{label}</Text>}
      <Tap onPress={open} accessibilityRole="button" accessibilityLabel={label} scale={0.98}
        style={[s.input, { flexDirection: "row", alignItems: "center" }, error && { borderColor: C.red }]}>
        <Text style={{ flex: 1, fontSize: 16, color: value ? C.ink : "#94a39e" }}>{value || placeholder}</Text>
        {value ? (
          <Tap onPress={() => onChange("")} hitSlop={10} accessibilityLabel={`Clear ${label || "time"}`}><Ionicons name="close-circle" size={18} color={C.ink2} /></Tap>
        ) : <Ionicons name="time-outline" size={18} color={C.ink2} />}
      </Tap>
      {!!error && <Text style={s.error}>{error}</Text>}
      {!!hint && !error && <Text style={s.hint}>{hint}</Text>}
    </View>
  );
}
