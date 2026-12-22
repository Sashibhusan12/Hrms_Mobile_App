import React, { useEffect, useState } from "react";
import { ActivityIndicator, Text, View } from "react-native";
import { attendanceApi } from "../../../lib/attendanceApi";
import { Badge, Button, C, ErrorBox, s, Tap } from "../../../components/ui";
import { Sheet } from "../../../components/kit";
import { CorrectionTimes } from "./MyCorrections";
import { dayLabelYear, hhmm, hoursText, isoDay, statusLook } from "./util";

/**
 * One day: status, totals, holiday or leave, the sessions and any correction requests.
 * askBlock: text why asking is not possible for this day ("" = possible).
 */
export default function DaySheet({ date, onClose, onAsk, askBlock = "" }) {
  const [st, setSt] = useState({ data: null, error: "", loading: false });

  useEffect(() => {
    if (!date) return undefined;
    let alive = true;
    setSt({ data: null, error: "", loading: true });
    attendanceApi.day(date)
      .then((data) => alive && setSt({ data, error: "", loading: false }))
      .catch((e) => alive && setSt({ data: null, error: e.message, loading: false }));
    return () => { alive = false; };
  }, [date]);

  const d = st.data;
  const sessions = d?.sessions || [];
  const pending = (d?.corrections || []).some((c) => c.status === "Pending");
  const block = pending ? "You already have a waiting request for this day." : askBlock;
  const [label, tone] = statusLook(d?.status);

  return (
    <Sheet visible={!!date} onClose={onClose} title={date ? dayLabelYear(date) : ""}>
      {st.loading && <ActivityIndicator color={C.accent} style={{ marginVertical: 24 }} />}
      {!!st.error && <ErrorBox message={st.error} />}
      {d && (
        <>
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6, marginBottom: 10 }}>
            <Badge label={label} tone={tone} />
            {d.hasMissed && <Badge label="Missed check-out" tone="red" />}
          </View>
          {!!d.holidayName && <Note text={`Holiday: ${d.holidayName}`} bg="#ece5f7" fg="#6b4aa6" />}
          {!!d.leaveTypeName && <Note text={`On leave: ${d.leaveTypeName}`} bg={C.blueSoft} fg={C.blue} />}

          <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "flex-end", marginBottom: 8 }}>
            <View>
              <Text style={s.muted}>First in {hhmm(d.firstIn)} · Last out {hhmm(d.lastOut)}</Text>
              <Text style={s.muted}>Late {d.lateMinutes ? `${d.lateMinutes} min` : "—"} · Overtime {d.overtimeMinutes ? hoursText(d.overtimeMinutes) : "—"}</Text>
            </View>
            <View style={{ alignItems: "flex-end" }}>
              <Text style={{ fontSize: 19, fontWeight: "800", color: C.accent }}>{hoursText(d.workedMinutes)}</Text>
              <Text style={{ fontSize: 12, color: C.ink2 }}>Total worked</Text>
            </View>
          </View>
          {!!d.remarks && <Text style={[s.muted, { marginBottom: 8 }]}>Note: {d.remarks}</Text>}

          <Text style={[s.label, { marginTop: 6 }]}>Sessions</Text>
          {sessions.length === 0 && <Text style={[s.muted, { marginBottom: 8 }]}>No sessions on this day.</Text>}
          {sessions.map((x, i) => {
            const fixable = !block && x.sessionId && !x.legacy;
            return (
              <View key={x.sessionId && !x.legacy ? x.sessionId : `l${i}`} style={{ backgroundColor: C.bg, borderRadius: 10, paddingHorizontal: 10, paddingVertical: 8, marginBottom: 6 }}>
                <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                  <Text style={[s.body, { flex: 1 }]}>
                    {hhmm(x.checkIn)} → {x.checkOut ? hhmm(x.checkOut) : "Open"}
                    {x.checkOut && isoDay(x.checkOut) !== date ? "  (next day)" : ""}
                  </Text>
                  <Text style={{ fontWeight: "700", color: C.ink }}>{hoursText(x.minutes)}</Text>
                  {fixable && (
                    <Tap onPress={() => onAsk(date, x.sessionId)} accessibilityRole="button" accessibilityLabel="Fix this session" hitSlop={8}>
                      <Text style={{ color: C.accent, fontWeight: "700" }}>Fix</Text>
                    </Tap>
                  )}
                </View>
                {(x.isMissed || x.closeReason === "HR") && (
                  <View style={{ flexDirection: "row", gap: 6, marginTop: 4 }}>
                    {x.isMissed && <Badge label="Missed" tone="red" />}
                    {x.closeReason === "HR" && <Badge label="Fixed by HR" tone="blue" />}
                  </View>
                )}
              </View>
            );
          })}

          {(d.corrections || []).length > 0 && (
            <>
              <Text style={[s.label, { marginTop: 8 }]}>Correction requests</Text>
              {d.corrections.map((c) => {
                const [cl, ct] = statusLook(c.status);
                return (
                  <View key={c.correctionId} style={{ borderTopWidth: 1, borderTopColor: C.line, paddingVertical: 8 }}>
                    <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
                      <CorrectionTimes c={c} />
                      <Badge label={cl} tone={ct} />
                    </View>
                    <Text style={[s.muted, { marginTop: 3 }]}>{c.reason}</Text>
                    {!!c.approverRemarks && <Text style={[s.muted, { color: C.ink }]}>{c.approverName ? `${c.approverName}: ` : ""}{c.approverRemarks}</Text>}
                  </View>
                );
              })}
            </>
          )}
        </>
      )}
      <Button title="Ask for correction" variant="soft" disabled={!!block || !d} onPress={() => onAsk(date)} style={{ marginTop: 12 }} />
      {!!block && <Text style={[s.hint, { textAlign: "center" }]}>{block}</Text>}
      <Tap onPress={onClose} accessibilityRole="button" style={{ paddingTop: 12, alignItems: "center" }}>
        <Text style={{ color: C.accent, fontWeight: "700", fontSize: 15 }}>Close</Text>
      </Tap>
    </Sheet>
  );
}

const Note = ({ text, bg, fg }) => (
  <View style={{ backgroundColor: bg, borderRadius: 10, padding: 10, marginBottom: 10 }}>
    <Text style={{ color: fg, fontWeight: "700" }}>{text}</Text>
  </View>
);
