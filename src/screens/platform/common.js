/**
 * Small pieces shared by the Super Admin (platform) screens.
 */
import React, { useState } from "react";
import { FlatList, Text, TextInput, View } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { Ionicons } from "@expo/vector-icons";
import { WebView } from "react-native-webview";
import { C, GRADIENT, s, Tap } from "../../components/ui";
import { SearchBox, Sheet } from "../../components/kit";
import { formatDate, formatTime } from "../../lib/format";

export const isEmail = (v) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(v || "").trim());
export const fmtDateTime = (v) => (v ? `${formatDate(v)}, ${formatTime(v)}` : "—");
export const planLength = (m) => (!m ? "" : m === 1 ? "1 month" : m === 12 ? "1 year" : m % 12 === 0 ? `${m / 12} years` : `${m} months`);
export const num = (v) => Number(v || 0).toLocaleString("en-IN");

/** The log lists answer { items, page, totalPages, totalCount }; usePaged wants { data, totalPages, totalRecords }. */
export const paged = (r) => ({ data: r?.items || [], totalPages: r?.totalPages || 1, totalRecords: r?.totalCount ?? (r?.items || []).length });

/** Gradient title band at the top of a screen. */
export function Hero({ icon, title, subtitle, right }) {
  return (
    <LinearGradient colors={GRADIENT} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ borderRadius: 20, padding: 18, marginBottom: 14, flexDirection: "row", alignItems: "center", gap: 14 }}>
      {!!icon && (
        <View style={{ width: 46, height: 46, borderRadius: 14, backgroundColor: "rgba(255,255,255,0.14)", alignItems: "center", justifyContent: "center" }}>
          <Ionicons name={icon} size={24} color={C.gold} />
        </View>
      )}
      <View style={{ flex: 1 }}>
        <Text style={{ color: "#fff", fontSize: 19, fontWeight: "800" }}>{title}</Text>
        {!!subtitle && <Text style={{ color: "rgba(255,255,255,0.78)", fontSize: 13.5, marginTop: 3, lineHeight: 19 }}>{subtitle}</Text>}
      </View>
      {right}
    </LinearGradient>
  );
}

const TONE = { green: [C.greenSoft, C.accent], amber: [C.amberSoft, C.amber], red: [C.redSoft, C.red], blue: [C.blueSoft, C.blue], gray: [C.graySoft, C.gray], gold: [C.goldSoft, "#8a6a28"] };

/** Number tiles, two per line. */
export function Stats({ items }) {
  return (
    <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 10, marginBottom: 14 }}>
      {items.map((x) => {
        const t = TONE[x.tone] || TONE.gray;
        const body = (
          <View style={[s.card, { marginBottom: 0, padding: 14 }]}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
              <View style={{ width: 30, height: 30, borderRadius: 10, backgroundColor: t[0], alignItems: "center", justifyContent: "center" }}>
                <Ionicons name={x.icon || "ellipse"} size={16} color={t[1]} />
              </View>
              <Text style={{ fontSize: 22, fontWeight: "800", color: C.ink }}>{x.value ?? "—"}</Text>
            </View>
            <Text style={[s.muted, { marginTop: 6 }]} numberOfLines={2}>{x.label}</Text>
          </View>
        );
        return x.onPress
          ? <Tap key={x.label} onPress={x.onPress} accessibilityRole="button" style={{ flexBasis: "47%", flexGrow: 1 }}>{body}</Tap>
          : <View key={x.label} style={{ flexBasis: "47%", flexGrow: 1 }}>{body}</View>;
      })}
    </View>
  );
}

/** Info or warning box. tone: info | warn | error */
export function Notice({ text, tone = "info", children }) {
  const [bg, fg, icon] = tone === "warn" ? [C.amberSoft, C.amber, "warning"] : tone === "error" ? [C.redSoft, C.red, "alert-circle"] : [C.blueSoft, C.blue, "information-circle"];
  return (
    <View style={{ flexDirection: "row", gap: 10, backgroundColor: bg, borderRadius: 14, padding: 12, marginBottom: 12 }} accessibilityRole="text">
      <Ionicons name={icon} size={18} color={fg} style={{ marginTop: 1 }} />
      <Text style={{ flex: 1, color: fg, fontSize: 14, lineHeight: 20 }}>{text}{children}</Text>
    </View>
  );
}

/** Worked / failed line after a test. */
export function Result({ ok, text }) {
  return (
    <View style={{ flexDirection: "row", gap: 8, alignItems: "flex-start", backgroundColor: ok ? C.greenSoft : C.redSoft, borderRadius: 12, padding: 12, marginTop: 10 }} accessibilityRole="alert">
      <Ionicons name={ok ? "checkmark-circle" : "close-circle"} size={18} color={ok ? C.accent : C.red} />
      <Text style={{ flex: 1, color: ok ? C.accent : C.red, fontSize: 14, lineHeight: 20 }}>{text}</Text>
    </View>
  );
}

export const Dirty = ({ show }) => (show ? <Text style={{ color: C.amber, fontWeight: "700", marginBottom: 8 }}>Unsaved changes</Text> : null);

/** Radio cards: [{ value, label, hint }]. */
export function Choice({ options, value, onChange }) {
  return (
    <View style={{ gap: 8, marginBottom: 14 }}>
      {options.map((o) => {
        const on = o.value === value;
        return (
          <Tap key={o.value} onPress={() => onChange(o.value)} accessibilityRole="radio" accessibilityState={{ checked: on }}
            style={{ flexDirection: "row", gap: 12, padding: 12, borderRadius: 14, borderWidth: 1.5, borderColor: on ? C.accent : C.line, backgroundColor: on ? C.accentSoft : "#fff" }}>
            <Ionicons name={on ? "radio-button-on" : "radio-button-off"} size={20} color={on ? C.accent : C.ink2} style={{ marginTop: 1 }} />
            <View style={{ flex: 1 }}>
              <Text style={{ fontSize: 15, fontWeight: "700", color: C.ink }}>{o.label}</Text>
              {!!o.hint && <Text style={[s.muted, { marginTop: 2 }]}>{o.hint}</Text>}
            </View>
          </Tap>
        );
      })}
    </View>
  );
}

/** Password-style field with a show/hide eye. `saved` shows "•••••• saved" when empty. */
export function SecretField({ label, value, onChangeText, saved, hint, error, editable = true, placeholder }) {
  const [show, setShow] = useState(false);
  const [focus, setFocus] = useState(false);
  return (
    <View style={{ marginBottom: 14 }}>
      {!!label && <Text style={s.label}>{label}</Text>}
      <View style={[s.input, { flexDirection: "row", alignItems: "center", paddingVertical: 0, paddingRight: 4 }, focus && s.inputFocus, error && { borderColor: C.red }, !editable && { opacity: 0.5 }]}>
        <TextInput value={value} onChangeText={onChangeText} secureTextEntry={!show} autoCapitalize="none" autoCorrect={false} editable={editable}
          placeholder={placeholder ?? (saved ? "•••••• saved" : "")} placeholderTextColor="#94a39e" selectionColor={C.accent}
          onFocus={() => setFocus(true)} onBlur={() => setFocus(false)} style={{ flex: 1, paddingVertical: 12, fontSize: 16, color: C.ink }} />
        <Tap onPress={() => setShow(!show)} accessibilityLabel={show ? "Hide" : "Show"} style={{ padding: 10 }}>
          <Ionicons name={show ? "eye-off" : "eye"} size={20} color={C.ink2} />
        </Tap>
      </View>
      {!!error && <Text style={s.error}>{error}</Text>}
      {!!hint && !error && <Text style={s.hint}>{hint}</Text>}
    </View>
  );
}

/** A field that opens a list to choose from. */
export function PickRow({ label, value, placeholder = "Choose", onPress, error, disabled }) {
  return (
    <View style={{ marginBottom: 14 }}>
      {!!label && <Text style={s.label}>{label}</Text>}
      <Tap onPress={onPress} disabled={disabled} accessibilityRole="button" accessibilityLabel={label ? `${label}: ${value || placeholder}` : undefined}
        style={[s.input, { flexDirection: "row", alignItems: "center", justifyContent: "space-between" }, error && { borderColor: C.red }, disabled && { opacity: 0.5 }]}>
        <Text style={{ fontSize: 16, color: value ? C.ink : "#94a39e", flex: 1 }} numberOfLines={1}>{value || placeholder}</Text>
        <Ionicons name="chevron-down" size={18} color={C.ink2} />
      </Tap>
      {!!error && <Text style={s.error}>{error}</Text>}
    </View>
  );
}

/** List of choices in a box. options: [[value, label, sub?]]. */
export function ChooseSheet({ visible, title, options, value, onPick, onClose, searchable }) {
  const [q, setQ] = useState("");
  const list = (options || []).filter(([, l, sub]) => !q || `${l} ${sub || ""}`.toLowerCase().includes(q.toLowerCase()));
  return (
    <Sheet visible={visible} onClose={() => { setQ(""); onClose(); }} title={title}>
      {searchable && <SearchBox value={q} onChange={setQ} placeholder="Search" delay={150} />}
      <View style={{ maxHeight: 420 }}>
        <FlatList data={list} keyExtractor={(x) => String(x[0])} keyboardShouldPersistTaps="handled" nestedScrollEnabled
          ListEmptyComponent={<Text style={[s.muted, { padding: 12 }]}>Nothing found.</Text>}
          renderItem={({ item: [v, l, sub], index }) => {
            const on = v === value;
            return (
              <Tap onPress={() => { setQ(""); onPick(v); }} accessibilityRole="button" accessibilityState={{ selected: on }}
                style={{ flexDirection: "row", alignItems: "center", paddingVertical: 12, paddingHorizontal: 4, borderTopWidth: index ? 1 : 0, borderTopColor: C.line }}>
                <View style={{ flex: 1 }}>
                  <Text style={{ fontSize: 15.5, color: C.ink, fontWeight: on ? "700" : "500" }}>{l}</Text>
                  {!!sub && <Text style={s.muted}>{sub}</Text>}
                </View>
                {on && <Ionicons name="checkmark-circle" size={20} color={C.accent} />}
              </Tap>
            );
          }} />
      </View>
    </Sheet>
  );
}

/** Tap row inside a card list. */
export function ListRow({ first, onPress, title, sub, right, chevron = true, children, label }) {
  return (
    <Tap onPress={onPress} disabled={!onPress} accessibilityRole={onPress ? "button" : undefined} accessibilityLabel={label}
      style={{ paddingVertical: 12, borderTopWidth: first ? 0 : 1, borderTopColor: C.line, flexDirection: "row", alignItems: "center", gap: 10 }}>
      <View style={{ flex: 1 }}>
        <Text style={{ fontSize: 15.5, fontWeight: "700", color: C.ink }} numberOfLines={2}>{title}</Text>
        {!!sub && <Text style={[s.muted, { marginTop: 2 }]}>{sub}</Text>}
        {children}
      </View>
      {right}
      {chevron && !!onPress && <Ionicons name="chevron-forward" size={18} color={C.ink2} />}
    </Tap>
  );
}

/** Small text-link style action. */
export const LinkAction = ({ title, onPress, danger, disabled, icon }) => (
  <Tap onPress={onPress} disabled={disabled} accessibilityRole="button" style={{ flexDirection: "row", alignItems: "center", gap: 4, paddingVertical: 6, opacity: disabled ? 0.4 : 1 }}>
    {!!icon && <Ionicons name={icon} size={16} color={danger ? C.red : C.accent} />}
    <Text style={{ color: danger ? C.red : C.accent, fontWeight: "700", fontSize: 14.5 }}>{title}</Text>
  </Tap>
);

// Links in a preview must not open anything.
const NO_LINKS = "<style>a{pointer-events:none}body{margin:0;padding:8px;font-family:sans-serif}</style>";

/** Shows an email's HTML, read-only. */
export function HtmlPreview({ html, height = 380 }) {
  if (!html) return null;
  return (
    <View style={{ height, borderRadius: 12, overflow: "hidden", borderWidth: 1, borderColor: C.line, backgroundColor: "#fff" }}>
      <WebView originWhitelist={["*"]} source={{ html: `<meta name="viewport" content="width=device-width, initial-scale=1">${NO_LINKS}${html}` }}
        javaScriptEnabled={false} nestedScrollEnabled setSupportMultipleWindows={false}
        onShouldStartLoadWithRequest={(r) => r.url === "about:blank" || r.url.startsWith("data:")} />
    </View>
  );
}

/** Inserts {{name}} chips. */
export function Placeholders({ names, onPick }) {
  if (!names?.length) return null;
  return (
    <View style={{ marginBottom: 14 }}>
      <Text style={[s.muted, { marginBottom: 6 }]}>Tap to add a detail where the cursor is</Text>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
        {names.map((p) => (
          <Tap key={p} onPress={() => onPick(`{{${p}}}`)} accessibilityRole="button" accessibilityLabel={`Insert ${p}`}
            style={{ paddingHorizontal: 10, paddingVertical: 6, borderRadius: 10, backgroundColor: C.accentSoft }}>
            <Text style={{ color: C.brand, fontWeight: "600", fontSize: 13 }}>{`{{${p}}}`}</Text>
          </Tap>
        ))}
      </View>
    </View>
  );
}
