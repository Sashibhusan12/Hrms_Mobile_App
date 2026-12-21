import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ScrollView, Text, View } from "react-native";
import { useFocusEffect } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { DateTimePickerAndroid } from "@react-native-community/datetimepicker";
import * as Print from "expo-print";
import * as Sharing from "expo-sharing";
import { File, Paths } from "expo-file-system";
import { ApiError, api } from "../../lib/api";
import { formatDate, fromIso, toIso } from "../../lib/format";
import { Button, C, Empty, ErrorBox, s, Tap } from "../../components/ui";
import { Chips, SearchBox, Sheet } from "../../components/kit";

/** Shared pieces for the report, register, balance and encashment screens. */

export const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
export const MONTH_CHIPS = MONTHS.map((m, i) => [i + 1, m.slice(0, 3)]);
export const thisYear = () => new Date().getFullYear();
/** Years like the website's yearOptions(back, forward): newest first. */
export const years = (back = 4, forward = 1) => {
  const y = thisYear();
  const out = [];
  for (let v = y + forward; v >= y - back; v--) out.push(v);
  return out;
};

/** 1234.5 → "1,234.5"; whole numbers stay whole. */
export const num = (v, digits = 2) => {
  const n = Number(v || 0);
  return n.toLocaleString("en-IN", { maximumFractionDigits: digits });
};

/** Old controllers answer 200 with { success:false, message }. Treat that as an error. */
export const check = (res) => {
  if (res && typeof res === "object" && !Array.isArray(res) && res.success === false) throw new ApiError(res.message || "Something went wrong.", 200);
  return res && typeof res === "object" && !Array.isArray(res) && res.success === true && "data" in res && !("totalRecords" in res) ? res.data : res;
};

/** Normalise a paged answer (also plain arrays and the old { items, totalCount }). */
const toPaged = (res) => {
  if (Array.isArray(res)) return { data: res, totalRecords: res.length, totalPages: 1 };
  const data = (Array.isArray(res?.data) && res.data) || (Array.isArray(res?.items) && res.items) || [];
  const size = Number(res?.pageSize) || data.length || 1;
  const totalRecords = Number(res?.totalRecords ?? res?.totalCount ?? data.length) || 0;
  return { data, totalRecords, totalPages: Number(res?.totalPages) || Math.max(1, Math.ceil(totalRecords / size)) };
};

/** Every page of a paged endpoint, like the website's fetchAllPages. fetchPage(pageNumber, pageSize) → paged answer. */
export async function fetchAll(fetchPage, { maxRecords = 10000, concurrency = 4 } = {}) {
  const size = 100;
  const first = toPaged(check(await fetchPage(1, size)));
  const last = Math.min(first.totalPages, Math.ceil(maxRecords / size));
  const pages = [first.data];
  for (let next = 2; next <= last && first.data.length > 0; next += concurrency) {
    const batch = [];
    for (let p = next; p < next + concurrency && p <= last; p++) batch.push(fetchPage(p, size).then((r) => toPaged(check(r))));
    const results = await Promise.all(batch);
    results.forEach((r) => pages.push(r.data));
    if (results.some((r) => r.data.length === 0)) break;
  }
  const rows = pages.flat();
  return { data: rows.slice(0, maxRecords), totalRecords: first.totalRecords, truncated: first.totalRecords > maxRecords || rows.length > maxRecords };
}

/**
 * Loads data when the screen opens, when deps change and when the screen comes back.
 * Ignores answers that arrive after a newer request (quick filter changes).
 */
export function useData(fn, deps = [], { skip = false } = {}) {
  const [st, setSt] = useState({ data: null, error: "", loading: !skip });
  const seq = useRef(0);
  const load = useCallback(async () => {
    const my = ++seq.current;
    if (skip) { setSt({ data: null, error: "", loading: false }); return; }
    setSt((x) => ({ ...x, loading: true, error: "" }));
    try {
      const data = check(await fn());
      if (my === seq.current) setSt({ data, error: "", loading: false });
    } catch (e) {
      if (my === seq.current) setSt((x) => ({ ...x, error: e.message, loading: false }));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...deps, skip]);
  useFocusEffect(useCallback(() => { load(); }, [load]));
  return { ...st, reload: load };
}

/** Masters (departments, leave types …), loaded once per screen. */
export function useMasters() {
  const [m, setM] = useState({ branches: [], departments: [], leaveTypes: [] });
  useEffect(() => {
    let alive = true;
    api.masters().then((r) => { if (alive) setM({ branches: [], departments: [], leaveTypes: [], ...check(r) }); }).catch(() => {});
    return () => { alive = false; };
  }, []);
  return m;
}

/** Shows a long list a piece at a time so the phone stays smooth. */
export function useSlice(rows, step = 30) {
  const [n, setN] = useState(step);
  useEffect(() => { setN(step); }, [rows, step]);
  return { shown: rows.slice(0, n), more: rows.length > n ? () => setN((x) => x + step) : null, left: Math.max(0, rows.length - n) };
}

/* ── Export ─────────────────────────────────────────────────────────── */

const csvCell = (v) => {
  const t = v === null || v === undefined ? "" : String(v);
  return /[",\n\r]/.test(t) ? `"${t.replace(/"/g, '""')}"` : t;
};

const safeName = (name) => String(name || "report").replace(/[^a-z0-9._-]+/gi, "-");

/** columns: [{ header, value: (row) => any }]. Writes a CSV file and opens the share box. */
export async function shareCsv(name, columns, rows) {
  const lines = [columns.map((c) => csvCell(c.header)).join(","), ...rows.map((r) => columns.map((c) => csvCell(c.value(r))).join(","))];
  const file = new File(Paths.cache, `${safeName(name)}.csv`);
  try { if (file.exists) file.delete(); } catch { /* the write below replaces it */ }
  try { file.create(); } catch { /* exists already */ }
  file.write("\uFEFF" + lines.join("\r\n"));
  if (!(await Sharing.isAvailableAsync())) throw new Error("Sharing is not available on this phone.");
  await Sharing.shareAsync(file.uri, { mimeType: "text/csv", dialogTitle: "Share CSV", UTI: "public.comma-separated-values-text" });
}

const esc = (v) => String(v === null || v === undefined ? "" : v).replace(/[&<>"]/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[ch]));

/**
 * A simple printable table as a PDF, then the share box.
 * columns: [{ header, value, right }], footer: array of cells (optional), extra: HTML placed above the table.
 */
export async function sharePdf({ name, title, subtitle, columns, rows, footer, extra = "", landscape = true }) {
  const head = columns.map((c) => `<th class="${c.right ? "r" : ""}">${esc(c.header)}</th>`).join("");
  const body = rows.map((r) => `<tr>${columns.map((c) => `<td class="${c.right ? "r" : ""}">${esc(c.value(r))}</td>`).join("")}</tr>`).join("");
  const foot = footer ? `<tfoot><tr>${footer.map((f, i) => `<td class="${columns[i]?.right ? "r" : ""}">${esc(f)}</td>`).join("")}</tr></tfoot>` : "";
  const html = `<!DOCTYPE html><html><head><meta charset="utf-8"><style>
    @page { size: A4 ${landscape ? "landscape" : "portrait"}; margin: 12mm; }
    body { font-family: -apple-system, Roboto, Arial, sans-serif; color: #0e1f1a; font-size: 9px; }
    h1 { font-size: 16px; margin: 0 0 2px; color: #0b2e26; } .sub { color: #5b6b66; margin-bottom: 10px; font-size: 10px; }
    table { border-collapse: collapse; width: 100%; margin-bottom: 12px; } th, td { border: 1px solid #dfe6e2; padding: 3px 4px; text-align: left; vertical-align: top; }
    th { background: #0b2e26; color: #fff; font-weight: 600; } tr:nth-child(even) td { background: #f6f9f7; }
    tfoot td { font-weight: 700; background: #e2f0ea !important; } .r { text-align: right; } h2 { font-size: 12px; margin: 8px 0 4px; }
  </style></head><body><h1>${esc(title)}</h1>${subtitle ? `<div class="sub">${esc(subtitle)}</div>` : ""}${extra}
  <table><thead><tr>${head}</tr></thead><tbody>${body}</tbody>${foot}</table>
  <div class="sub">Printed ${esc(formatDate(toIso(new Date())))}</div></body></html>`;
  const { uri } = await Print.printToFileAsync({ html, width: landscape ? 842 : 595, height: landscape ? 595 : 842 });
  let out = uri;
  try {
    const target = new File(Paths.cache, `${safeName(name)}.pdf`);
    if (target.exists) target.delete();
    new File(uri).move(target);
    out = target.uri;
  } catch { /* keep the printed file's own name */ }
  if (!(await Sharing.isAvailableAsync())) throw new Error("Sharing is not available on this phone.");
  await Sharing.shareAsync(out, { mimeType: "application/pdf", dialogTitle: "Share PDF", UTI: "com.adobe.pdf" });
}

/** "Share CSV" and "Share PDF" buttons. onCsv / onPdf may be async; errors show under the buttons. */
export function ExportBar({ onCsv, onPdf, disabled }) {
  const [busy, setBusy] = useState("");
  const [err, setErr] = useState("");
  const run = async (kind, fn) => {
    setBusy(kind); setErr("");
    try { await fn(); } catch (e) { setErr(e.message || "Export failed."); } finally { setBusy(""); }
  };
  return (
    <View style={{ marginBottom: 14 }}>
      <View style={{ flexDirection: "row", gap: 10 }}>
        {onCsv && <Button title="CSV" small variant="ghost" disabled={disabled || !!busy} loading={busy === "csv"} onPress={() => run("csv", onCsv)} style={{ flex: 1 }}
          icon={<Ionicons name="document-text-outline" size={17} color={C.accent} />} />}
        {onPdf && <Button title="PDF" small variant="dark" disabled={disabled || !!busy} loading={busy === "pdf"} onPress={() => run("pdf", onPdf)} style={{ flex: 1 }}
          icon={<Ionicons name="print-outline" size={17} color="#fff" />} />}
      </View>
      {!!err && <View style={{ marginTop: 10 }}><ErrorBox message={err} /></View>}
    </View>
  );
}

/* ── Filters ────────────────────────────────────────────────────────── */

/**
 * A filter row that opens a list to choose from.
 * options: [{ value, label }]; value "" means the placeholder (e.g. "All departments").
 */
export function SelectRow({ label, value, options, onChange, placeholder = "Any", search, disabled }) {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const current = options.find((o) => String(o.value) === String(value));
  const list = useMemo(() => {
    const t = q.toLowerCase();
    return options.filter((o) => !t || String(o.label).toLowerCase().includes(t));
  }, [options, q]);
  const pick = (v) => { onChange(v); setOpen(false); setQ(""); };
  return (
    <>
      <Tap onPress={() => setOpen(true)} disabled={disabled} accessibilityRole="button" accessibilityLabel={`${label}: ${current ? current.label : placeholder}`}
        style={{ flexDirection: "row", alignItems: "center", backgroundColor: C.card, borderRadius: 12, borderWidth: 1, borderColor: C.line, paddingHorizontal: 12, paddingVertical: 9, marginBottom: 10, opacity: disabled ? 0.5 : 1 }}>
        <View style={{ flex: 1 }}>
          <Text style={{ fontSize: 12, color: C.ink2, fontWeight: "600" }}>{label}</Text>
          <Text style={{ fontSize: 15, color: C.ink, fontWeight: current ? "600" : "400" }} numberOfLines={1}>{current ? current.label : placeholder}</Text>
        </View>
        <Ionicons name="chevron-down" size={18} color={C.ink2} />
      </Tap>
      <Sheet visible={open} onClose={() => setOpen(false)} title={label}>
        {(search ?? options.length > 8) && <SearchBox value={q} onChange={setQ} placeholder="Search" delay={150} />}
        <View style={{ maxHeight: 380 }}>
          <ScrollList>
            {placeholder !== null && (
              <Option label={placeholder} on={value === "" || value === null || value === undefined} onPress={() => pick("")} />
            )}
            {list.map((o) => <Option key={String(o.value)} label={o.label} on={String(o.value) === String(value)} onPress={() => pick(o.value)} />)}
            {list.length === 0 && <Empty text="Nothing matches." />}
          </ScrollList>
        </View>
        <Button title="Close" variant="ghost" onPress={() => setOpen(false)} style={{ marginTop: 10 }} />
      </Sheet>
    </>
  );
}

const ScrollList = ({ children }) => <ScrollView keyboardShouldPersistTaps="handled" nestedScrollEnabled>{children}</ScrollView>;

const Option = ({ label, on, onPress }) => (
  <Tap onPress={onPress} accessibilityRole="button" accessibilityState={{ selected: on }}
    style={{ flexDirection: "row", alignItems: "center", paddingVertical: 12, paddingHorizontal: 6, borderBottomWidth: 1, borderBottomColor: C.line }}>
    <Text style={[s.body, { flex: 1, fontWeight: on ? "700" : "400", color: on ? C.accent : C.ink }]}>{label}</Text>
    {on && <Ionicons name="checkmark" size={18} color={C.accent} />}
  </Tap>
);

/** Masters list → SelectRow options. */
export const toOptions = (list) => (list || []).map((x) => ({ value: x.id, label: x.name }));

/** A date filter row; value is "YYYY-MM-DD". */
export function DateRow({ label, value, onChange, min, max }) {
  const open = () => DateTimePickerAndroid.open({
    value: value ? fromIso(value) : new Date(), mode: "date",
    ...(min && { minimumDate: fromIso(min) }), ...(max && { maximumDate: fromIso(max) }),
    onChange: (e, d) => { if (e.type === "set" && d) onChange(toIso(d)); },
  });
  return (
    <Tap onPress={open} accessibilityRole="button" accessibilityLabel={`${label}: ${formatDate(value)}`}
      style={{ flex: 1, flexDirection: "row", alignItems: "center", backgroundColor: C.card, borderRadius: 12, borderWidth: 1, borderColor: C.line, paddingHorizontal: 12, paddingVertical: 9, marginBottom: 10 }}>
      <View style={{ flex: 1 }}>
        <Text style={{ fontSize: 12, color: C.ink2, fontWeight: "600" }}>{label}</Text>
        <Text style={{ fontSize: 15, color: C.ink, fontWeight: "600" }}>{formatDate(value)}</Text>
      </View>
      <Ionicons name="calendar-outline" size={18} color={C.ink2} />
    </Tap>
  );
}

/** Month chips and a year chooser. */
export function MonthYear({ year, month, onYear, onMonth, back = 4, forward = 0 }) {
  return (
    <>
      <SelectRow label="Year" value={year} onChange={(v) => onYear(Number(v) || thisYear())} placeholder={null}
        options={years(back, forward).map((y) => ({ value: y, label: String(y) }))} />
      {onMonth && <Chips options={MONTH_CHIPS} value={month} onChange={onMonth} />}
    </>
  );
}

/* ── Look ───────────────────────────────────────────────────────────── */

/** Small number tiles in a wrapping grid. items: [{ label, value, tone }] */
export function Stats({ items }) {
  const tones = { green: [C.greenSoft, C.accent], red: [C.redSoft, C.red], amber: [C.amberSoft, C.amber], blue: [C.blueSoft, C.blue], gold: [C.goldSoft, "#8a6a28"], gray: [C.graySoft, C.gray] };
  return (
    <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 10, marginBottom: 14 }}>
      {items.map((it) => {
        const t = tones[it.tone] || [C.card, C.ink];
        return (
          <View key={it.label} style={{ flexGrow: 1, flexBasis: "30%", minWidth: 96, backgroundColor: t[0], borderRadius: 14, paddingVertical: 10, paddingHorizontal: 12 }}>
            <Text style={{ fontSize: 19, fontWeight: "800", color: t[1] }} numberOfLines={1} adjustsFontSizeToFit>{it.value}</Text>
            <Text style={{ fontSize: 12, color: C.ink2, fontWeight: "600" }} numberOfLines={2}>{it.label}</Text>
          </View>
        );
      })}
    </View>
  );
}

/** A compact grid of label/value pairs inside a row card. */
export function Pairs({ items }) {
  return (
    <View style={{ flexDirection: "row", flexWrap: "wrap", marginTop: 6 }}>
      {items.filter(Boolean).map(([label, value, strong]) => (
        <View key={label} style={{ width: "33.3%", paddingVertical: 3, paddingRight: 6 }}>
          <Text style={{ fontSize: 11.5, color: C.ink2 }} numberOfLines={1}>{label}</Text>
          <Text style={{ fontSize: 14, color: C.ink, fontWeight: strong ? "800" : "600" }} numberOfLines={1}>{value}</Text>
        </View>
      ))}
    </View>
  );
}

/** "Show 30 more" under a long list. */
export const MoreButton = ({ slice }) => (slice.more ? <Button title={`Show more (${slice.left} left)`} variant="ghost" small onPress={slice.more} style={{ marginTop: 10 }} /> : null);

/** Status → badge tone, like the website's Badge colours. */
export const toneOf = (status) => ({
  Active: "green", Approved: "green", Paid: "green", Locked: "green", Processed: "blue", Present: "green",
  Pending: "amber", Probation: "amber", "Notice Period": "amber", "On Leave": "blue", Draft: "gray",
  Rejected: "red", Resigned: "red", Terminated: "red", Cancelled: "gray", Inactive: "gray",
}[status] || "gray");
