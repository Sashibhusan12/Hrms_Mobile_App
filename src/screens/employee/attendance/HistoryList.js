import React, { useState } from "react";
import { ActivityIndicator, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { attendanceApi } from "../../../lib/attendanceApi";
import { Badge, Button, C, Empty, ErrorBox, Tap } from "../../../components/ui";
import { Chips, usePaged } from "../../../components/kit";
import { CODES, dayLabel, hhmm, hoursText, isoDay, statusLook } from "./util";

export const HISTORY_STATUSES = [
  ["", "All"], ["P", "Present"], ["L", "Late"], ["HD", "Half day"], ["A", "Absent"], ["LV", "Leave"],
  ["H", "Holiday"], ["WO", "Weekly off"], ["NM", "Not marked"], ["Missed", "Missed"],
];

/** One row per day (my/history), newest first. Tap a row to open the day. */
export default function HistoryList({ from, to, reloadKey, onOpenDay }) {
  const [status, setStatus] = useState("");
  const list = usePaged((page) => attendanceApi.history({ from, to, status, page, pageSize: 31 }), [from, to, status, reloadKey]);

  return (
    <View>
      <Chips options={HISTORY_STATUSES} value={status} onChange={setStatus} />
      {!!list.error && <ErrorBox message={list.error} onRetry={list.reload} />}
      {!list.error && !list.loading && list.items.length === 0 && <Empty text="No days match this filter." />}
      {list.items.map((r) => {
        const look = CODES[r.code];
        const [label, tone] = statusLook(r.status);
        return (
          <Tap key={isoDay(r.date)} onPress={() => onOpenDay(isoDay(r.date))} accessibilityRole="button" accessibilityLabel={`${dayLabel(r.date)}, ${label}`} scale={0.98}
            style={{ flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 10, borderTopWidth: 1, borderTopColor: C.line }}>
            <View style={{ width: 46, height: 46, borderRadius: 12, alignItems: "center", justifyContent: "center", backgroundColor: look ? look[1] : C.graySoft }}>
              <Text style={{ fontSize: 16, fontWeight: "800", color: look ? look[2] : C.gray }}>{Number(isoDay(r.date).slice(8, 10))}</Text>
              <Text style={{ fontSize: 10, fontWeight: "700", color: look ? look[2] : C.gray }}>{String(r.weekday || "").slice(0, 3)}</Text>
            </View>
            <View style={{ flex: 1 }}>
              <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6, alignItems: "center" }}>
                <Badge label={label} tone={tone} />
                {r.hasMissed && <Badge label="Missed" tone="red" />}
              </View>
              <Text style={{ fontSize: 13, color: C.ink2, marginTop: 4 }} numberOfLines={1}>
                {r.firstIn ? `${hhmm(r.firstIn)} → ${hhmm(r.lastOut)}` : r.holidayName || r.leaveTypeName || "No check-in"}
                {r.sessionsCount > 1 ? ` · ${r.sessionsCount} sessions` : ""}
                {r.lateMinutes ? ` · late ${r.lateMinutes}m` : ""}
              </Text>
            </View>
            <Text style={{ fontWeight: "800", color: C.ink }}>{r.workedMinutes ? hoursText(r.workedMinutes) : "—"}</Text>
            <Ionicons name="chevron-forward" size={16} color={C.ink2} />
          </Tap>
        );
      })}
      {list.loading && <ActivityIndicator color={C.accent} style={{ marginVertical: 12 }} />}
      {list.hasMore && !list.loading && <Button title="Load more" variant="ghost" small onPress={list.more} style={{ marginTop: 8 }} />}
    </View>
  );
}
