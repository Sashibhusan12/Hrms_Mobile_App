import React, { useState } from "react";
import { Text, View } from "react-native";
import { Redirect } from "expo-router";
import { get, post } from "../src/lib/api";
import { useSession } from "../src/lib/session";
import { formatDate, formatRange, plural, STATUS } from "../src/lib/format";
import { Badge, Button, C, Card, Empty, ErrorBox, Field, Loading, Screen, s, Tap } from "../src/components/ui";
import { Chips, Line, SearchBox, Sheet, usePaged } from "../src/components/kit";
import AttachmentsSheet from "../src/screens/employee/leave/AttachmentsSheet";
import CompOffApprovals from "../src/screens/employee/leave/CompOffApprovals";
import { FilesChip, sessionLabel } from "../src/screens/employee/leave/leaveUi";

/** HR and Admin: every leave request in the company, like the website's Leave Requests page. Comp-off requests too. */
const VIEWS = [["leave", "Leave"], ["compoff", "Comp-off"]];
const TABS = [["Pending", "Pending"], ["Approved", "Approved"], ["Rejected", "Rejected"], ["Cancelled", "Cancelled"], ["", "All"]];

export default function LeaveRequests() {
  const { user } = useSession();
  // Like the website: managers and employees approve from their team page instead.
  if (![1, 2, 3].includes(Number(user?.role))) return <Redirect href="/team" />;
  return <AllRequests />;
}

function AllRequests() {
  const [view, setView] = useState("leave");
  const [files, setFiles] = useState(null); // the request whose files are shown
  const [status, setStatus] = useState("Pending");
  const [search, setSearch] = useState("");
  const list = usePaged((pageNumber) => get("/Leave/requests", { status, search, pageNumber, pageSize: 15 }), [status, search]);
  const [open, setOpen] = useState(null); // the request shown in the box
  const [mode, setMode] = useState(""); // "", "approve", "reject", "cancel"
  const [remarks, setRemarks] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");

  const close = () => { setOpen(null); setMode(""); setRemarks(""); setErr(""); };
  const act = async () => {
    if (mode === "reject" && !remarks.trim()) { setErr("Give a reason for rejecting."); return; }
    setBusy(true); setErr("");
    try {
      const id = open.leaveRequestId;
      if (mode === "cancel") await post(`/Leave/requests/${id}/cancel`);
      else await post(`/Leave/requests/${id}/${mode}`, { remarks: remarks.trim() });
      close();
      list.reload();
    } catch (e) {
      // 409: this leave needs a document and none is attached yet ("Ask the employee to attach the document first.").
      setErr(e.status === 409 ? `${e.message} Tap Files to check.` : e.message);
    } finally { setBusy(false); }
  };

  if (view === "compoff") {
    return (
      <Screen>
        <Chips options={VIEWS} value={view} onChange={setView} />
        <CompOffApprovals />
      </Screen>
    );
  }

  return (
    <Screen onRefresh={list.reload} refreshing={list.loading && list.items.length > 0}>
      <Chips options={VIEWS} value={view} onChange={setView} />
      <Chips options={TABS} value={status} onChange={setStatus} />
      <SearchBox value={search} onChange={setSearch} placeholder="Search name or employee code" />
      {!!list.error && <ErrorBox message={list.error} onRetry={list.reload} />}
      {list.loading && list.page === 0 && <Loading />}
      {list.page > 0 && (
        <Card title={plural(list.total, "request")}>
          {list.items.length === 0 && <Empty text={status === "Pending" ? "Nothing is waiting for approval." : "No requests match."} />}
          {list.items.map((r, i) => {
            const [label, tone] = STATUS[r.status] || [r.status, "gray"];
            return (
              <Tap key={r.leaveRequestId} onPress={() => setOpen(r)} accessibilityRole="button"
                style={({ pressed }) => ({ paddingVertical: 10, borderTopWidth: i ? 1 : 0, borderTopColor: C.line, opacity: pressed ? 0.6 : 1 })}>
                <View style={{ flexDirection: "row", alignItems: "center" }}>
                  <View style={{ flex: 1, paddingRight: 10 }}>
                    <Text style={[s.body, { fontWeight: "600" }]}>{r.fullName} <Text style={s.muted}>{r.employeeCode}</Text></Text>
                    <Text style={s.muted}>{r.leaveTypeName} · {r.isHalfDay ? sessionLabel(r) : plural(r.days, "day")}{r.attachmentCount > 0 ? ` · ${plural(r.attachmentCount, "file")}` : ""}</Text>
                    <Text style={s.muted}>{formatRange(r.fromDate, r.toDate)}</Text>
                  </View>
                  <Badge label={label} tone={tone} />
                </View>
              </Tap>
            );
          })}
          {list.hasMore && <Button title="Show more" variant="ghost" onPress={list.more} loading={list.loading} style={{ marginTop: 10 }} />}
        </Card>
      )}

      <Sheet visible={!!open} onClose={close} title={open ? open.fullName : ""} subtitle={open ? `${open.employeeCode || ""} ${open.departmentName ? "· " + open.departmentName : ""}` : ""}>
        {open && (
          <>
            <Line label="Leave" value={`${open.leaveTypeName}${open.isPaid === false ? " (unpaid)" : ""}`} />
            <Line label="Dates" value={formatRange(open.fromDate, open.toDate)} />
            <Line label="Days" value={open.isHalfDay ? `Half day, ${sessionLabel(open).toLowerCase()}` : `${Number(open.days)}`} />
            <Line label="Reason" value={open.reason} />
            <Line label="Status" value={(STATUS[open.status] || [open.status])[0]} />
            <Line label="Applied" value={formatDate(open.createdOn)} />
            {!!open.approverName && <Line label="Decided by" value={`${open.approverName}${open.approvedOn ? ", " + formatDate(open.approvedOn) : ""}`} />}
            <Line label="Remark" value={open.approverRemarks} />
            <View style={{ flexDirection: "row", marginVertical: 6 }}><FilesChip count={Number(open.attachmentCount || 0)} onPress={() => setFiles(open)} /></View>
            {(mode === "approve" || mode === "reject") && (
              <Field label={mode === "approve" ? "Remark (optional)" : "Reason"} value={remarks} onChangeText={setRemarks} multiline maxLength={500} />
            )}
            {mode === "cancel" && <Text style={[s.body, { marginVertical: 8 }]}>Cancel this leave? Any days used go back to the balance.</Text>}
            {!!err && <ErrorBox message={err} />}
            <View style={{ gap: 10, marginTop: 10 }}>
              {!mode && open.status === "Pending" && (
                <View style={{ flexDirection: "row", gap: 10 }}>
                  <Button title="Reject" variant="danger" onPress={() => setMode("reject")} style={{ flex: 1 }} />
                  <Button title="Approve" onPress={() => setMode("approve")} style={{ flex: 1 }} />
                </View>
              )}
              {!mode && (open.status === "Pending" || open.status === "Approved") && <Button title="Cancel this leave" variant="ghost" onPress={() => setMode("cancel")} />}
              {!!mode && (
                <View style={{ flexDirection: "row", gap: 10 }}>
                  <Button title="Back" variant="ghost" onPress={() => { setMode(""); setErr(""); }} style={{ flex: 1 }} />
                  <Button title={mode === "approve" ? "Approve" : mode === "reject" ? "Reject" : "Cancel leave"} variant={mode === "approve" ? "primary" : "danger"} onPress={act} loading={busy} style={{ flex: 1 }} />
                </View>
              )}
              {!mode && <Button title="Close" variant="ghost" onPress={close} />}
            </View>
          </>
        )}
      </Sheet>
      <AttachmentsSheet request={files} canAdd={false} onClose={() => setFiles(null)} onChanged={list.reload} />
    </Screen>
  );
}
