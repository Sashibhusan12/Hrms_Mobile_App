import React, { useCallback, useEffect, useState } from "react";
import { ActivityIndicator, Text, View } from "react-native";
import { Alert } from "../../../components/AlertHost";
import { Ionicons } from "@expo/vector-icons";
import { formatDate } from "../../../lib/format";
import { leaveApi, LEAVE_FILE_COUNT } from "../../../lib/leaveProfileApi";
import { Button, C, ErrorBox, Loading, s, Tap } from "../../../components/ui";
import { Sheet } from "../../../components/kit";
import { fileSize, pickLeaveFiles, requestDates, requestTitle } from "./leaveUi";

/**
 * The files of one leave request: open (download and share), and — when `canAdd` — add or delete.
 * The API decides who may delete each file (`canDelete`). `onChanged` runs after an add or delete.
 */
export default function AttachmentsSheet({ request, canAdd, onClose, onChanged }) {
  const id = request?.leaveRequestId;
  const [list, setList] = useState(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(""); // "add" or an attachmentId

  const load = useCallback(async () => {
    if (!id) return;
    setError("");
    try { setList(await leaveApi.attachments(id)); } catch (e) { setError(e.message); setList((l) => l || []); }
  }, [id]);

  useEffect(() => { setList(null); load(); }, [load]);

  const add = async () => {
    setError("");
    const { files, problems } = await pickLeaveFiles(LEAVE_FILE_COUNT - (list?.length || 0));
    const errs = [...problems];
    if (files.length) {
      setBusy("add");
      for (const f of files) {
        try { await leaveApi.upload(id, f); } catch (e) { errs.push(`${f.name}: ${e.message}`); }
      }
      setBusy("");
      await load();
      onChanged?.();
    }
    if (errs.length) setError(errs.join("\n"));
  };

  const open = async (a) => {
    setBusy(a.attachmentId);
    try { await leaveApi.openAttachment(id, a); } catch (e) { Alert.alert("Could not open the file", e?.message || "Please try again."); }
    finally { setBusy(""); }
  };

  const remove = (a) => Alert.alert("Delete this file?", a.fileName, [
    { text: "Keep it", style: "cancel" },
    { text: "Delete", style: "destructive", onPress: async () => {
      setBusy(a.attachmentId);
      try { await leaveApi.deleteAttachment(id, a.attachmentId); await load(); onChanged?.(); }
      catch (e) { setError(e.message); }
      finally { setBusy(""); }
    } },
  ]);

  const full = (list?.length || 0) >= LEAVE_FILE_COUNT;
  return (
    <Sheet visible={!!request} onClose={onClose} title="Files" subtitle={request ? `${requestTitle(request)}\n${requestDates(request)}` : ""}>
      {list === null && !error && <Loading label="Loading files..." />}
      {!!error && <ErrorBox message={error} />}
      {list?.length === 0 && <Text style={[s.muted, { paddingVertical: 10 }]}>No files yet.</Text>}
      {(list || []).map((a, i) => (
        <View key={a.attachmentId} style={{ flexDirection: "row", alignItems: "center", paddingVertical: 10, borderTopWidth: i ? 1 : 0, borderTopColor: C.line }}>
          <View style={{ width: 36, height: 36, borderRadius: 10, backgroundColor: C.blueSoft, alignItems: "center", justifyContent: "center" }}>
            <Ionicons name={a.contentType === "application/pdf" ? "document-text-outline" : "image-outline"} size={19} color={C.blue} />
          </View>
          <View style={{ flex: 1, marginLeft: 10 }}>
            <Text style={[s.body, { fontWeight: "600" }]} numberOfLines={1}>{a.fileName}</Text>
            <Text style={s.muted}>{fileSize(a.sizeBytes)} · {formatDate(a.createdOn)}</Text>
          </View>
          {busy === a.attachmentId ? <ActivityIndicator color={C.accent} style={{ marginHorizontal: 10 }} /> : (
            <>
              <Tap onPress={() => open(a)} accessibilityLabel={`Open ${a.fileName}`} style={{ padding: 8 }}>
                <Ionicons name="download-outline" size={21} color={C.accent} />
              </Tap>
              {canAdd && a.canDelete && (
                <Tap onPress={() => remove(a)} accessibilityLabel={`Delete ${a.fileName}`} style={{ padding: 8 }}>
                  <Ionicons name="trash-outline" size={20} color={C.red} />
                </Tap>
              )}
            </>
          )}
        </View>
      ))}
      {canAdd && list !== null && (
        <>
          <Text style={[s.muted, { marginTop: 8 }]}>PDF, JPG or PNG. Up to 2 MB each, {LEAVE_FILE_COUNT} files in all.</Text>
          <Button title={full ? `${LEAVE_FILE_COUNT} files added` : "Add a file"} variant="soft" disabled={full} loading={busy === "add"} onPress={add} style={{ marginTop: 10 }}
            icon={<Ionicons name="attach" size={18} color={C.brand} />} />
        </>
      )}
      <Button title="Close" variant="ghost" onPress={onClose} style={{ marginTop: 10 }} />
    </Sheet>
  );
}
