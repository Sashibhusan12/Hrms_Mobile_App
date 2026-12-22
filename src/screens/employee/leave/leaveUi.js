import React from "react";
import { Text, View } from "react-native";
import * as DocumentPicker from "expo-document-picker";
import { Ionicons } from "@expo/vector-icons";
import { formatRange, plural } from "../../../lib/format";
import { LEAVE_FILE_COUNT, LEAVE_FILE_MAX, LEAVE_FILE_TYPES } from "../../../lib/leaveProfileApi";
import { C, Tap } from "../../../components/ui";

/** Colours for the balance cards, one per leave type in turn. */
export const TYPE_TONES = [
  { fg: "#1e7b4c", bg: "#dff2e6" }, { fg: "#2c66a8", bg: "#e1ecf8" }, { fg: "#6b4aa6", bg: "#ece5f7" },
  { fg: "#8a5a0c", bg: "#fbf0da" }, { fg: "#0e7490", bg: "#e0f4f8" }, { fg: "#b42318", bg: "#fdecea" },
];

export const num = (v) => {
  const n = Number(v || 0);
  return n % 1 ? String(Math.round(n * 10) / 10) : String(n);
};

/** "First half" / "Second half" for half days, "" for full days. */
export const sessionLabel = (r) => (r?.isHalfDay ? (r.halfDaySession === "Second" ? "Second half" : "First half") : "");

/** "Casual Leave · 2 days" or "Sick Leave · First half". */
export const requestTitle = (r) => `${r.leaveTypeName || "Leave"} · ${r.isHalfDay ? sessionLabel(r) : plural(num(r.days), "day")}`;
export const requestDates = (r) => formatRange(r.fromDate, r.toDate);

export const fileSize = (b) => (b >= 1024 * 1024 ? `${(b / 1024 / 1024).toFixed(1)} MB` : `${Math.max(1, Math.round((b || 0) / 1024))} KB`);

const EXT_TYPES = { pdf: "application/pdf", jpg: "image/jpeg", jpeg: "image/jpeg", png: "image/png" };

/**
 * Opens the file picker for PDF, JPG or PNG files (2 MB each). `room` = how many more files may be added.
 * → { files: [{ uri, name, mimeType, size }], problems: [text] }; files is empty when the person cancels.
 */
export async function pickLeaveFiles(room) {
  if (room <= 0) return { files: [], problems: [`You can attach up to ${LEAVE_FILE_COUNT} files.`] };
  const r = await DocumentPicker.getDocumentAsync({ type: LEAVE_FILE_TYPES, multiple: true, copyToCacheDirectory: true });
  if (r.canceled || !r.assets?.length) return { files: [], problems: [] };
  const files = [];
  const problems = [];
  r.assets.forEach((a) => {
    const ext = String(a.name || "").split(".").pop().toLowerCase();
    const type = LEAVE_FILE_TYPES.includes(a.mimeType) ? a.mimeType : EXT_TYPES[ext];
    if (!type) problems.push(`${a.name}: only PDF, JPG or PNG files.`);
    else if (a.size && a.size > LEAVE_FILE_MAX) problems.push(`${a.name}: the file is bigger than 2 MB.`);
    else if (files.length >= room) problems.push(`${a.name}: you can attach up to ${LEAVE_FILE_COUNT} files.`);
    else files.push({ uri: a.uri, name: a.name || `file.${ext || "pdf"}`, mimeType: type, size: a.size || 0 });
  });
  return { files, problems };
}

/** A small pill with a paperclip and the number of files; tap to see them. */
export function FilesChip({ count, onPress }) {
  return (
    <Tap onPress={onPress} accessibilityRole="button" accessibilityLabel={`Files, ${count}`}
      style={{ flexDirection: "row", alignItems: "center", paddingHorizontal: 10, paddingVertical: 5, borderRadius: 14, backgroundColor: C.blueSoft }}>
      <Ionicons name="attach" size={15} color={C.blue} />
      <Text style={{ color: C.blue, fontWeight: "700", fontSize: 13, marginLeft: 3 }}>{count ? plural(count, "file") : "Add file"}</Text>
    </Tap>
  );
}

/** A file waiting to be sent, with a remove button (used on the apply form). */
export function LocalFile({ file, onRemove }) {
  return (
    <View style={{ flexDirection: "row", alignItems: "center", paddingVertical: 8, borderTopWidth: 1, borderTopColor: C.line }}>
      <Ionicons name={file.mimeType === "application/pdf" ? "document-text-outline" : "image-outline"} size={20} color={C.ink2} />
      <View style={{ flex: 1, marginLeft: 8 }}>
        <Text style={{ color: C.ink, fontSize: 14.5 }} numberOfLines={1}>{file.name}</Text>
        {!!file.size && <Text style={{ color: C.ink2, fontSize: 12.5 }}>{fileSize(file.size)}</Text>}
      </View>
      <Tap onPress={onRemove} accessibilityLabel={`Remove ${file.name}`} style={{ padding: 6 }}>
        <Ionicons name="close-circle" size={20} color={C.red} />
      </Tap>
    </View>
  );
}
