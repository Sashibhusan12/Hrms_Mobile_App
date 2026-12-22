import React, { useState } from "react";
import { Text, View } from "react-native";
import { formatDate, plural, STATUS } from "../../../lib/format";
import { leaveApi } from "../../../lib/leaveProfileApi";
import { Badge, Button, C, Card, Empty, ErrorBox, Field, Loading, s, Tap } from "../../../components/ui";
import { Chips, Line, Sheet, usePaged } from "../../../components/kit";
import { num } from "./leaveUi";

const TABS = [["Pending", "Waiting"], ["Approved", "Approved"], ["Rejected", "Rejected"], ["Expired", "Expired"], ["", "All"]];
const COMPOFF_STATUS = { ...STATUS, Expired: ["Expired", "gray"] };
const daysText = (d) => (Number(d) === 0.5 ? "Half day" : plural(num(d), "day"));

/**
 * Comp-off requests to decide: HR sees everyone, a manager sees their direct reports (the API decides).
 * Approve or reject with a remark. Used on My team and Leave requests.
 */
export default function CompOffApprovals() {
  const [status, setStatus] = useState("Pending");
  const list = usePaged((pageNumber) => leaveApi.compOffList({ status, pageNumber, pageSize: 15 }), [status]);
  const [open, setOpen] = useState(null);
  const [mode, setMode] = useState(""); // "", "approve", "reject"
  const [remarks, setRemarks] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");

  const close = () => { setOpen(null); setMode(""); setRemarks(""); setErr(""); };
  const act = async () => {
    if (mode === "reject" && !remarks.trim()) { setErr("Give a reason for rejecting."); return; }
    setBusy(true); setErr("");
    try {
      await (mode === "approve" ? leaveApi.approveCompOff : leaveApi.rejectCompOff)(open.creditId, remarks.trim());
      close();
      list.reload();
    } catch (e) { setErr(e.message); } finally { setBusy(false); }
  };

  return (
    <>
      <Chips options={TABS} value={status} onChange={setStatus} />
      {!!list.error && <ErrorBox message={list.error} onRetry={list.reload} />}
      {list.loading && list.page === 0 && <Loading />}
      {list.page > 0 && (
        <Card title={`Comp-off: ${plural(list.total, "request")}`}>
          {list.items.length === 0 && <Empty text={status === "Pending" ? "No comp-off requests waiting." : "No comp-off requests here."} />}
          {list.items.map((c, i) => {
            const [label, tone] = COMPOFF_STATUS[c.status] || [c.status, "gray"];
            return (
              <Tap key={c.creditId} onPress={() => setOpen(c)} accessibilityRole="button"
                style={({ pressed }) => ({ paddingVertical: 10, borderTopWidth: i ? 1 : 0, borderTopColor: C.line, opacity: pressed ? 0.6 : 1 })}>
                <View style={{ flexDirection: "row", alignItems: "center" }}>
                  <View style={{ flex: 1, paddingRight: 10 }}>
                    <Text style={[s.body, { fontWeight: "600" }]}>{c.fullName} <Text style={s.muted}>{c.employeeCode}</Text></Text>
                    <Text style={s.muted}>Worked on {formatDate(c.workedOn)} · {daysText(c.days)}</Text>
                    {c.status === "Approved" && !!c.expiresOn && <Text style={s.muted}>Use by {formatDate(c.expiresOn)}</Text>}
                  </View>
                  <Badge label={label} tone={tone} />
                </View>
              </Tap>
            );
          })}
          {list.hasMore && <Button title="Show more" variant="ghost" onPress={list.more} loading={list.loading} style={{ marginTop: 10 }} />}
        </Card>
      )}

      <Sheet visible={!!open} onClose={close} title={open ? open.fullName : ""} subtitle={open ? `${open.employeeCode || ""}${open.departmentName ? " · " + open.departmentName : ""}` : ""}>
        {open && (
          <>
            <Line label="Worked on" value={formatDate(open.workedOn)} />
            <Line label="Days" value={daysText(open.days)} />
            <Line label="Use by" value={open.expiresOn ? formatDate(open.expiresOn) : ""} />
            <Line label="Reason" value={open.reason} />
            <Line label="Status" value={(COMPOFF_STATUS[open.status] || [open.status])[0]} />
            <Line label="Asked on" value={formatDate(open.createdOn)} />
            {!!open.approverName && <Line label="Decided by" value={`${open.approverName}${open.approvedOn ? ", " + formatDate(open.approvedOn) : ""}`} />}
            <Line label="Remark" value={open.approverRemarks} />
            {!!mode && <Field label={mode === "approve" ? "Remark (optional)" : "Reason"} value={remarks} onChangeText={setRemarks} multiline maxLength={500} />}
            {!!err && <ErrorBox message={err} />}
            <View style={{ gap: 10, marginTop: 10 }}>
              {!mode && open.status === "Pending" && (
                <View style={{ flexDirection: "row", gap: 10 }}>
                  <Button title="Reject" variant="danger" onPress={() => setMode("reject")} style={{ flex: 1 }} />
                  <Button title="Approve" onPress={() => setMode("approve")} style={{ flex: 1 }} />
                </View>
              )}
              {!!mode && (
                <View style={{ flexDirection: "row", gap: 10 }}>
                  <Button title="Back" variant="ghost" onPress={() => { setMode(""); setErr(""); }} style={{ flex: 1 }} />
                  <Button title={mode === "approve" ? "Approve" : "Reject"} variant={mode === "approve" ? "primary" : "danger"} onPress={act} loading={busy} style={{ flex: 1 }} />
                </View>
              )}
              {!mode && <Button title="Close" variant="ghost" onPress={close} />}
            </View>
          </>
        )}
      </Sheet>
    </>
  );
}
