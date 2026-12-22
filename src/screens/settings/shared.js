import React, { useEffect, useState } from "react";
import { ScrollView, Text, View } from "react-native";
import { Alert } from "../../components/AlertHost";
import { Ionicons } from "@expo/vector-icons";
import { WebView } from "react-native-webview";
import { DateTimePickerAndroid } from "@react-native-community/datetimepicker";
import { del, get, post, put } from "../../lib/api";
import { formatDate, fromIso, toIso } from "../../lib/format";
import { Button, C, Loading, s, Tap } from "../../components/ui";
import { SearchBox, Sheet } from "../../components/kit";

/** Same check as the website. */
export const isEmail = (v) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(v || "").trim());

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
/** Date and time on this phone's clock, like the website's formatDateTime. */
export function dateTime(v) {
  if (!v) return "—";
  const d = new Date(v);
  if (isNaN(d)) return "—";
  const h = d.getHours();
  return `${d.getDate()} ${MONTHS[d.getMonth()]} ${d.getFullYear()}, ${String(h % 12 || 12).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")} ${h < 12 ? "am" : "pm"}`;
}
export const clockTime = (v) => dateTime(v).split(", ")[1] || "—";
export const localDate = (v) => { const d = new Date(v); return isNaN(d) ? "—" : `${d.getDate()} ${MONTHS[d.getMonth()]} ${d.getFullYear()}`; };

/** The API's { items, totalCount, totalPages } as usePaged wants it. */
export const asPaged = (r) => ({ data: r?.items || [], totalRecords: r?.totalCount ?? 0, totalPages: r?.totalPages || 1 });

/** Small coloured note. tone: info | warn | error | success */
export function Notice({ tone = "info", children }) {
  const t = { info: [C.blueSoft, C.blue, "information-circle"], warn: [C.amberSoft, C.amber, "warning"], error: [C.redSoft, C.red, "alert-circle"], success: [C.greenSoft, C.accent, "checkmark-circle"] }[tone];
  return (
    <View accessibilityRole={tone === "error" ? "alert" : undefined} style={{ flexDirection: "row", backgroundColor: t[0], borderRadius: 14, padding: 12, marginBottom: 12, gap: 8 }}>
      <Ionicons name={t[2]} size={18} color={t[1]} style={{ marginTop: 1 }} />
      <Text style={{ flex: 1, color: t[1], fontSize: 14, lineHeight: 20 }}>{children}</Text>
    </View>
  );
}

/** "Worked" / "Failed" line after a test. */
export const Result = ({ result }) => !result ? null : (
  <Notice tone={result.ok ? "success" : "error"}>{result.message || (result.ok ? "It worked." : "It failed.")}</Notice>
);

/** Shown at the bottom of a form when something is not saved yet. */
export const DirtyNote = ({ dirty }) => (dirty ? <Text style={{ color: C.amber, fontWeight: "700", marginBottom: 8 }}>Unsaved changes</Text> : null);

// Links in a preview must not open, the same as the website's sandboxed frame.
const NO_LINKS = '<meta name="viewport" content="width=device-width, initial-scale=1"><style>a{pointer-events:none}</style>';
const withoutLinks = (html) => (/<head[^>]*>/i.test(html) ? html.replace(/<head[^>]*>/i, (h) => h + NO_LINKS) : NO_LINKS + html);

/** An email's HTML. No scripts, and links do nothing. */
export function EmailPreview({ html, height = 440 }) {
  if (!html) return <Loading rows={1} label="Building preview" />;
  return (
    <View style={{ height, borderRadius: 12, overflow: "hidden", borderWidth: 1, borderColor: C.line, backgroundColor: "#fff" }}>
      <WebView
        source={{ html: withoutLinks(html) }}
        originWhitelist={["*"]}
        javaScriptEnabled={false}
        domStorageEnabled={false}
        setSupportMultipleWindows={false}
        nestedScrollEnabled
        onShouldStartLoadWithRequest={(r) => r.url === "about:blank" || r.url.startsWith("data:")}
        style={{ flex: 1, backgroundColor: "#fff" }}
      />
    </View>
  );
}

/** A labelled row that opens the phone's date picker. value: "yyyy-mm-dd" or "". */
export function DateField({ label, value, onChange, min, max, style }) {
  const open = () => DateTimePickerAndroid.open({
    value: value ? fromIso(value) : new Date(), mode: "date",
    ...(min && { minimumDate: fromIso(min) }), ...(max && { maximumDate: fromIso(max) }),
    onChange: (e, d) => { if (e.type === "set" && d) onChange(toIso(d)); },
  });
  return (
    <View style={[{ flex: 1 }, style]}>
      <Text style={s.label}>{label}</Text>
      <View style={{ flexDirection: "row", alignItems: "center" }}>
        <Tap onPress={open} accessibilityRole="button" accessibilityLabel={`${label}: ${value ? formatDate(value) : "any"}`}
          style={[s.input, { flex: 1, flexDirection: "row", alignItems: "center", paddingVertical: 11 }]}>
          <Ionicons name="calendar-outline" size={16} color={C.ink2} />
          <Text style={[s.body, { marginLeft: 8, color: value ? C.ink : "#94a39e" }]}>{value ? formatDate(value) : "Any"}</Text>
        </Tap>
        {!!value && <Tap onPress={() => onChange("")} accessibilityLabel={`Clear ${label}`} style={{ padding: 6 }}><Ionicons name="close-circle" size={20} color={C.ink2} /></Tap>}
      </View>
    </View>
  );
}

/** A labelled row that opens a list to choose from. options: [[value, label]] */
export function Picker({ label, value, options, onChange, placeholder = "Choose", search, error, hint }) {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const current = options.find(([v]) => v === value);
  const shown = q ? options.filter(([v, l]) => `${l} ${v}`.toLowerCase().includes(q.toLowerCase())) : options;
  return (
    <View style={{ marginBottom: 14 }}>
      {!!label && <Text style={s.label}>{label}</Text>}
      <Tap onPress={() => setOpen(true)} accessibilityRole="button" accessibilityLabel={`${label || "Choose"}: ${current ? current[1] : placeholder}`}
        style={[s.input, { flexDirection: "row", alignItems: "center" }, error && { borderColor: C.red }]}>
        <Text style={[s.body, { flex: 1, color: current ? C.ink : "#94a39e" }]} numberOfLines={1}>{current ? current[1] : placeholder}</Text>
        <Ionicons name="chevron-down" size={18} color={C.ink2} />
      </Tap>
      {!!error && <Text style={s.error}>{error}</Text>}
      {!!hint && !error && <Text style={s.hint}>{hint}</Text>}
      <Sheet visible={open} onClose={() => { setOpen(false); setQ(""); }} title={label || "Choose"}>
        {search && <SearchBox value={q} onChange={setQ} placeholder="Search" delay={150} />}
        <ScrollView style={{ maxHeight: 380 }} nestedScrollEnabled keyboardShouldPersistTaps="handled">
          {shown.slice(0, 300).map(([v, l], i) => (
            <Tap key={String(v)} onPress={() => { onChange(v); setOpen(false); setQ(""); }} accessibilityRole="button" accessibilityState={{ selected: v === value }}
              style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", paddingVertical: 12, borderTopWidth: i ? 1 : 0, borderTopColor: C.line, opacity: pressed ? 0.6 : 1 })}>
              <Text style={[s.body, { flex: 1 }, v === value && { fontWeight: "700", color: C.accent }]}>{l}</Text>
              {v === value && <Ionicons name="checkmark" size={18} color={C.accent} />}
            </Tap>
          ))}
          {shown.length === 0 && <Text style={[s.muted, { paddingVertical: 12 }]}>Nothing matches.</Text>}
          {shown.length > 300 && <Text style={[s.muted, { paddingVertical: 12 }]}>Type to find more.</Text>}
        </ScrollView>
        <Button title="Close" variant="ghost" onPress={() => { setOpen(false); setQ(""); }} style={{ marginTop: 10 }} />
      </Sheet>
    </View>
  );
}

/** Small "{{Name}}" buttons that add a detail to a text. */
export function PlaceholderChips({ items, onPick }) {
  if (!items?.length) return null;
  return (
    <View style={{ marginBottom: 14 }}>
      <Text style={s.label}>Insert a detail</Text>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
        {items.map((p) => (
          <Tap key={p} onPress={() => onPick(`{{${p}}}`)} accessibilityRole="button" accessibilityLabel={`Insert ${p}`}
            style={{ paddingHorizontal: 10, paddingVertical: 6, borderRadius: 10, backgroundColor: C.accentSoft }}>
            <Text style={{ color: C.brand, fontWeight: "600", fontSize: 13 }}>{`{{${p}}}`}</Text>
          </Tap>
        ))}
      </View>
    </View>
  );
}

/** Puts a token into a text at the cursor (selection from the TextInput), or at the end. */
export const insertAt = (text, sel, token) => {
  const a = sel?.start ?? text.length;
  const b = sel?.end ?? text.length;
  return { text: text.slice(0, a) + token + text.slice(b), cursor: a + token.length };
};

/** Pressed-down row used in lists. */
export const rowStyle = (i) => ({ pressed }) => ({ paddingVertical: 12, borderTopWidth: i ? 1 : 0, borderTopColor: C.line, opacity: pressed ? 0.6 : 1 });

/** Ask before leaving with unsaved changes. */
export const confirmDiscard = (go) => Alert.alert("Discard changes?", "You have unsaved changes. Leave without saving?", [
  { text: "Keep editing", style: "cancel" },
  { text: "Discard", style: "destructive", onPress: go },
]);

/** While there are unsaved changes, the back button asks first. */
export function useLeaveGuard(navigation, dirty) {
  useEffect(() => navigation.addListener("beforeRemove", (e) => {
    if (!dirty) return;
    e.preventDefault();
    confirmDiscard(() => navigation.dispatch(e.data.action));
  }), [navigation, dirty]);
}

/** Debounced value. */
export function useDebounced(value, ms = 400) {
  const [v, setV] = useState(value);
  useEffect(() => { const t = setTimeout(() => setV(value), ms); return () => clearTimeout(t); }, [value, ms]);
  return v;
}

/* ── API: the same calls the website makes ───────────────────────────── */

/** Mail: the company's (Communication settings) or the platform's (SuperAdmin). */
const mailClient = (root, server) => ({
  get: () => get(server),
  save: (body) => put(server, body),
  test: (to) => post(`${server}/test`, { to }),
  queueStatus: () => get(root === "/PlatformMail" ? "/PlatformMail/queue-status" : `${root}/queue-status`),
  templates: () => get(`${root}/templates`),
  saveTemplate: (key, body) => put(`${root}/templates/${encodeURIComponent(key)}`, body),
  resetTemplate: (key) => post(`${root}/templates/${encodeURIComponent(key)}/reset`),
  previewTemplate: (key, body) => post(`${root}/templates/${encodeURIComponent(key)}/preview`, body),
  log: (q) => get(`${root}/log`, q),
  logSummary: () => get(`${root}/log/summary`),
  logItem: (id) => get(`${root}/log/${id}`),
  resend: (id) => post(`${root}/log/${id}/resend`),
});
export const companyMail = mailClient("/CommunicationSettings", "/CommunicationSettings/mail-server");
export const platformMail = mailClient("/PlatformMail", "/PlatformMail");
export const mailApi = (platform) => (platform ? platformMail : companyMail);

const smsClient = (root) => ({
  get: () => get(root),
  save: (body) => put(root, body),
  test: (body) => post(`${root}/test`, body),
  templates: () => get(`${root}/templates`),
  saveTemplate: (key, body) => put(`${root}/templates/${encodeURIComponent(key)}`, body),
  resetTemplate: (key) => post(`${root}/templates/${encodeURIComponent(key)}/reset`),
  log: (q) => get(`${root}/log`, q),
});
export const smsApi = (platform) => smsClient(platform ? "/PlatformSms" : "/SmsSettings");

export const commApi = {
  general: () => get("/CommunicationSettings/general"),
  saveGeneral: (body) => put("/CommunicationSettings/general", body),
  timeZones: () => get("/CommunicationSettings/time-zones"),
};

export const subscriptionApi = {
  overview: () => get("/Subscription"),
  status: () => get("/Subscription/status"),
  createOrder: (planId) => post("/Subscription/orders", { planId }),
  demoPay: (orderId, body) => post(`/Subscription/orders/${orderId}/demo-pay`, body),
  check: (orderId) => post(`/Subscription/orders/${orderId}/check`),
  cancel: (orderId) => post(`/Subscription/orders/${orderId}/cancel`),
  request: (body) => post("/Subscription/requests", body),
};

export const logsApi = {
  audit: (q) => get("/Logs/audit", q),
  auditModules: () => get("/Logs/audit/modules"),
  errors: (q) => get("/Logs/errors", q),
  error: (id) => get(`/Logs/errors/${id}`),
};

export const policiesApi = {
  list: () => get("/Ai/policies"),
  remove: (id) => del(`/Ai/policies/${id}`),
};
