import { File, Paths } from "expo-file-system";
import * as Print from "expo-print";
import * as Sharing from "expo-sharing";
import { money } from "../../lib/format";

/** Shared helpers for payroll exports: build a CSV or PDF on the phone and open the share box. */

const csvCell = (v) => {
  const t = v === null || v === undefined ? "" : String(v);
  return /[",\n]/.test(t) ? `"${t.replace(/"/g, '""')}"` : t;
};

/** columns: [{ header, value: (row) => any }] — same shape as the website's exportCsv. */
export function toCsv(columns, rows) {
  const lines = [columns.map((c) => csvCell(c.header)).join(",")];
  rows.forEach((r) => lines.push(columns.map((c) => csvCell(c.value(r))).join(",")));
  return "\uFEFF" + lines.join("\n");
}

export async function shareCsv(name, columns, rows) {
  const file = new File(Paths.cache, `${name}.csv`);
  if (file.exists) file.delete();
  await file.write(toCsv(columns, rows), { encoding: "utf8" });
  await Sharing.shareAsync(file.uri, { mimeType: "text/csv", dialogTitle: name, UTI: "public.comma-separated-values-text" });
}

export const esc = (v) => String(v ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

/**
 * A simple A4 table as a PDF. columns: [{ header, value(row), right? }]; footer: array of cells or null.
 */
export async function sharePdf({ title, subtitle, columns, rows, footer, landscape }) {
  const head = columns.map((c) => `<th class="${c.right ? "r" : ""}">${esc(c.header)}</th>`).join("");
  const body = rows.map((r) => `<tr>${columns.map((c) => `<td class="${c.right ? "r" : ""}">${esc(c.value(r))}</td>`).join("")}</tr>`).join("");
  const foot = footer ? `<tr class="f">${footer.map((v, i) => `<td class="${columns[i]?.right ? "r" : ""}">${esc(v)}</td>`).join("")}</tr>` : "";
  const html = `<html><head><meta charset="utf-8"><style>
    @page{size:A4 ${landscape ? "landscape" : "portrait"};margin:14mm}
    body{font-family:sans-serif;color:#0e1f1a;font-size:10.5px} h1{font-size:17px;margin:0 0 2px} .muted{color:#5b6b66;margin-bottom:10px}
    table{width:100%;border-collapse:collapse} th{background:#0b2e26;color:#fff;text-align:left;padding:6px} td{padding:5px 6px;border-bottom:1px solid #e2e9e5}
    .r{text-align:right} tr.f td{font-weight:bold;background:#e2f0ea}
  </style></head><body><h1>${esc(title)}</h1><div class="muted">${esc(subtitle || "")}</div>
  <table><thead><tr>${head}</tr></thead><tbody>${body}${foot}</tbody></table></body></html>`;
  const { uri } = await Print.printToFileAsync({ html });
  await Sharing.shareAsync(uri, { mimeType: "application/pdf", dialogTitle: title, UTI: "com.adobe.pdf" });
}

export const num = (v) => {
  const n = Number(v || 0);
  return n % 1 ? n.toFixed(1).replace(/\.0$/, "") : String(n);
};
export { money };
