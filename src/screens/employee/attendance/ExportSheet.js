import React, { useEffect, useState } from "react";
import { Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import * as Print from "expo-print";
import * as Sharing from "expo-sharing";
import { attendanceApi } from "../../../lib/attendanceApi";
import { Button, C, ErrorBox, Tap } from "../../../components/ui";
import { Sheet } from "../../../components/kit";
import { DateField } from "../inputs";
import { dayLabel, dayLabelYear, hhmm, hoursText, wallDate } from "./util";

const esc = (v) => String(v ?? "").replace(/[&<>"]/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[ch]));

async function allHistory(from, to) {
  const rows = [];
  for (let page = 1; page <= 10; page += 1) {
    const r = await attendanceApi.history({ from, to, page, pageSize: 100 });
    rows.push(...(r?.data || []));
    if (page >= (r?.totalPages || 1)) break;
  }
  return rows;
}

function reportHtml(from, to, rows) {
  const count = (codes) => rows.filter((r) => codes.includes(r.code)).length;
  const total = rows.reduce((a, r) => a + (Number(r.workedMinutes) || 0), 0);
  const body = [...rows].reverse().map((r) => `<tr>
    <td>${esc(dayLabel(r.date))}</td><td>${esc(r.status)}${r.hasMissed ? " · Missed check-out" : ""}</td>
    <td>${esc(r.firstIn ? hhmm(r.firstIn) : "")}</td><td>${esc(r.lastOut ? hhmm(r.lastOut) : "")}</td>
    <td class="n">${r.sessionsCount || ""}</td><td class="n">${r.workedMinutes ? esc(hoursText(r.workedMinutes)) : ""}</td>
    <td class="n">${r.lateMinutes ? `${r.lateMinutes}m` : ""}</td><td>${esc(r.holidayName || r.leaveTypeName || r.remarks || "")}</td></tr>`).join("");
  return `<!DOCTYPE html><html><head><meta charset="utf-8"><style>
    body{font-family:sans-serif;color:#1f2d29;padding:20px}h1{font-size:20px;margin:0 0 4px;color:#0b2e26}
    .m{color:#5d6c67;font-size:12px;margin-bottom:10px}.s span{display:inline-block;margin-right:14px;font-size:12px}
    table{width:100%;border-collapse:collapse;margin-top:12px;font-size:11px}th{background:#0b2e26;color:#fff;text-align:left;padding:6px}
    td{padding:5px 6px;border-bottom:1px solid #e3e8e2}.n{text-align:right}</style></head><body>
    <h1>Attendance report</h1><div class="m">${esc(dayLabelYear(from))} to ${esc(dayLabelYear(to))}</div>
    <div class="s"><span>Present: <b>${count(["P"])}</b></span><span>Late: <b>${count(["L"])}</b></span><span>Half day: <b>${count(["HD"])}</b></span>
    <span>Absent: <b>${count(["A"])}</b></span><span>Leave: <b>${count(["LV"])}</b></span><span>Total hours: <b>${esc(hoursText(total))}</b></span></div>
    <table><thead><tr><th>Day</th><th>Status</th><th>First in</th><th>Last out</th><th>Sessions</th><th>Worked</th><th>Late</th><th>Note</th></tr></thead>
    <tbody>${body}</tbody></table></body></html>`;
}

/** Choose dates, then get an Excel file (from the server) or a PDF (made on the phone). */
export default function ExportSheet({ visible, initial, todayIso, onClose }) {
  const [from, setFrom] = useState(initial?.from || "");
  const [to, setTo] = useState(initial?.to || "");
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    if (!visible) return;
    setFrom(initial?.from || ""); setTo(initial?.to || ""); setError("");
    // Reset only when the box opens, so a re-render never clears the chosen dates.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible]);

  const check = () => {
    if (!from || !to) return "Choose both dates.";
    if (to < from) return "The end date must be after the start date.";
    if (todayIso && to > todayIso) return "The end date cannot be in the future.";
    if ((wallDate(to) - wallDate(from)) / 86400000 > 365) return "Choose at most one year.";
    return "";
  };

  const run = async (kind) => {
    const bad = check();
    setError(bad);
    if (bad) return;
    setBusy(kind);
    try {
      if (kind === "excel") {
        const uri = await attendanceApi.exportExcel(from, to);
        await Sharing.shareAsync(uri, { mimeType: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", dialogTitle: "Save or share the Excel file" });
      } else {
        const rows = await allHistory(from, to);
        if (!rows.length) throw new Error("There are no days in these dates.");
        const { uri } = await Print.printToFileAsync({ html: reportHtml(from, to, rows) });
        if (await Sharing.isAvailableAsync()) await Sharing.shareAsync(uri, { mimeType: "application/pdf", dialogTitle: "Save or share the PDF", UTI: "com.adobe.pdf" });
      }
    } catch (e) {
      setError(e?.message || "Could not make the file.");
    } finally { setBusy(""); }
  };

  return (
    <Sheet visible={visible} onClose={onClose} title="Export attendance" subtitle="Choose the dates. You can save or share the file.">
      {!!error && <ErrorBox message={error} />}
      <DateField label="From" value={from} onChange={setFrom} max={to || todayIso || undefined} clearable={false} />
      <DateField label="To" value={to} onChange={setTo} min={from || undefined} max={todayIso || undefined} clearable={false} />
      <View style={{ gap: 10 }}>
        <Button title="Excel file" onPress={() => run("excel")} loading={busy === "excel"} disabled={!!busy} icon={<Ionicons name="grid-outline" size={18} color="#fff" />} />
        <Button title="PDF file" variant="dark" onPress={() => run("pdf")} loading={busy === "pdf"} disabled={!!busy} icon={<Ionicons name="document-text-outline" size={18} color="#fff" />} />
      </View>
      <Tap onPress={onClose} accessibilityRole="button" style={{ paddingTop: 12, alignItems: "center" }}>
        <Text style={{ color: C.accent, fontWeight: "700", fontSize: 15 }}>Close</Text>
      </Tap>
    </Sheet>
  );
}
