import React, { useEffect, useState } from "react";
import { Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { Badge, Button, C, Card, Empty, ErrorBox, Loading, s, Tap, useLoad } from "../../components/ui";
import { Chips, Line, SearchBox, Sheet, usePaged } from "../../components/kit";
import { plural } from "../../lib/format";
import { EmailPreview, Notice, Picker, asPaged, dateTime, rowStyle } from "./shared";

const PAGE_SIZE = 25;
const REFRESH_MS = 15000;
const STATUSES = [["", "All"], ["Queued", "Queued"], ["Sending", "Sending"], ["Sent", "Sent"], ["Failed", "Failed"]];
const TONE = { Sent: "green", Failed: "red", Queued: "amber", Sending: "amber" };
// Used when the templates list isn't available (e.g. no access to that page).
const FALLBACK_TYPES = [
  ["birthday_wish", "Birthday wish"], ["birthday_announce", "Birthday announcement"], ["leave_applied", "Leave applied"],
  ["leave_cancelled", "Leave cancelled"], ["leave_approved", "Leave approved"], ["leave_rejected", "Leave rejected"],
  ["announcement", "Announcement"], ["meeting_invite", "Meeting invite"], ["meeting_updated", "Meeting updated"], ["meeting_cancelled", "Meeting cancelled"],
];
const canResend = (m) => (m.status === "Sent" || m.status === "Failed") && m.eventKey !== "test";

const StatusBadge = ({ m }) => (
  <View style={{ alignItems: "flex-end" }}>
    <Badge label={m.status} tone={TONE[m.status] || "gray"} />
    {m.attempts > 1 && <Text style={[s.muted, { fontSize: 12 }]}>{m.attempts} tries</Text>}
  </View>
);

function Stat({ label, value, color }) {
  return (
    <View style={[s.card, { flex: 1, padding: 12, marginBottom: 12, alignItems: "center" }]}>
      <Text style={{ fontSize: 22, fontWeight: "800", color }}>{value ?? "—"}</Text>
      <Text style={[s.muted, { fontSize: 12.5 }]}>{label}</Text>
    </View>
  );
}

/** Every email the system has sent or tried to send, newest first. api: companyMail or platformMail. */
export default function EmailLogPanel({ api }) {
  const [status, setStatus] = useState("");
  const [eventKey, setEventKey] = useState("");
  const [search, setSearch] = useState("");
  const [openId, setOpenId] = useState(null);
  const list = usePaged((page) => api.log({ status, eventKey, search, page, pageSize: PAGE_SIZE }).then(asPaged), [api, status, eventKey, search]);
  const summary = useLoad(() => api.logSummary().catch(() => null), [api]);
  const types = useLoad(() => api.templates().then((l) => (Array.isArray(l) && l.length ? l.map((t) => [t.eventKey, t.name]) : FALLBACK_TYPES)).catch(() => FALLBACK_TYPES), [api]);

  const pending = list.items.some((m) => m.status === "Queued" || m.status === "Sending");
  // Keep refreshing while something is still on its way.
  useEffect(() => {
    if (!pending) return undefined;
    const t = setInterval(() => { list.reload(); summary.reload(); }, REFRESH_MS);
    return () => clearInterval(t);
  }, [pending, list.reload, summary.reload]); // eslint-disable-line react-hooks/exhaustive-deps

  const sum = summary.data;
  const typeOptions = [["", "All types"], ...(types.data || FALLBACK_TYPES), ["test", "Test email"]];
  const filtered = !!(status || eventKey || search);

  return (
    <>
      <Text style={[s.muted, { marginBottom: 6 }]}>Last 30 days</Text>
      <View style={{ flexDirection: "row", gap: 10 }}>
        <Stat label="Queued" value={sum?.queued} color={C.amber} />
        <Stat label="Sent" value={sum?.sent} color={C.accent} />
        <Stat label="Failed" value={sum?.failed} color={C.red} />
      </View>

      <Chips options={STATUSES} value={status} onChange={setStatus} />
      <Picker label="Email type" value={eventKey} options={typeOptions} onChange={setEventKey} search />
      <SearchBox value={search} onChange={setSearch} placeholder="Subject or email address" />

      {!!list.error && <ErrorBox message={list.error} onRetry={list.reload} />}
      {list.loading && list.page === 0 && <Loading />}
      {list.page > 0 && (
        <Card title={plural(list.total, "email")} right={<Tap onPress={() => { list.reload(); summary.reload(); }} accessibilityLabel="Refresh"><Ionicons name="refresh" size={20} color={C.accent} /></Tap>}>
          {list.items.length === 0 && <Empty text={filtered ? "No emails match these filters." : "No emails have been sent yet."} />}
          {list.items.map((m, i) => (
            <Tap key={m.mailId} onPress={() => setOpenId(m.mailId)} accessibilityRole="button" style={rowStyle(i)}>
              <View style={{ flexDirection: "row" }}>
                <View style={{ flex: 1, paddingRight: 8 }}>
                  <Text style={[s.body, { fontWeight: "600" }]} numberOfLines={2}>{m.subject || "(no subject)"}</Text>
                  <Text style={s.muted} numberOfLines={1}>{m.toAddresses}</Text>
                  <Text style={s.muted}>{m.eventName || m.eventKey} · {dateTime(m.createdOn)}{m.sentVia ? ` · via ${m.sentVia}` : ""}</Text>
                </View>
                <StatusBadge m={m} />
              </View>
            </Tap>
          ))}
          {list.hasMore && <Button title="Show more" variant="ghost" onPress={list.more} loading={list.loading} style={{ marginTop: 10 }} />}
          {pending && <Text style={[s.hint, { marginTop: 8 }]}>Refreshing every 15 seconds while emails are on their way.</Text>}
        </Card>
      )}

      {!!openId && <Detail api={api} id={openId} onClose={() => setOpenId(null)} onResent={() => { setOpenId(null); list.reload(); summary.reload(); }} />}
    </>
  );
}

function Detail({ api, id, onClose, onResent }) {
  const [item, setItem] = useState(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState(null);

  useEffect(() => {
    let live = true;
    api.logItem(id).then((d) => live && setItem(d), (e) => live && setError(e.message));
    return () => { live = false; };
  }, [api, id]);

  const resend = async () => {
    setBusy(true); setMsg(null);
    try {
      const r = await api.resend(id);
      setMsg({ tone: "success", text: r?.message || "Queued to send again." });
      setTimeout(onResent, 900);
    } catch (e) { setMsg({ tone: "error", text: e.message || "Couldn't send it again." }); } finally { setBusy(false); }
  };

  return (
    <Sheet visible onClose={onClose} title={item?.subject || "Email"}>
      {error ? <ErrorBox message={error} /> : !item ? <Loading rows={1} /> : (
        <>
          <Line label="Type" value={item.eventName || item.eventKey} />
          <Line label="To" value={item.toAddresses || "—"} />
          <Line label="Cc" value={item.ccAddresses} />
          <Line label="Bcc" value={item.bccAddresses} />
          <View style={{ flexDirection: "row", paddingVertical: 5, alignItems: "center" }}>
            <Text style={[s.muted, { width: 120 }]}>Status</Text>
            <Badge label={item.status} tone={TONE[item.status] || "gray"} />
            {item.attempts > 1 && <Text style={[s.muted, { marginLeft: 8 }]}>{item.attempts} tries</Text>}
          </View>
          <Line label="Created" value={dateTime(item.createdOn)} />
          <Line label="Sent" value={item.sentOn ? dateTime(item.sentOn) : "Not yet"} />
          {!!item.sentVia && <Line label="Sent via" value={item.sentVia === "Platform" ? "Platform default account" : "Company mail server"} />}
          {item.hasCalendarInvite && <Line label="Attachment" value="Calendar invite attached" />}
          <View style={{ height: 8 }} />
          {!!item.lastError && <Notice tone="error">{item.lastError}</Notice>}
          <EmailPreview html={item.bodyHtml || "<p></p>"} height={380} />
          {!!msg && <View style={{ marginTop: 10 }}><Notice tone={msg.tone}>{msg.text}</Notice></View>}
        </>
      )}
      <View style={{ flexDirection: "row", gap: 10, marginTop: 12 }}>
        <Button title="Close" variant="ghost" onPress={onClose} style={{ flex: 1 }} />
        {item && canResend(item) && <Button title="Send again" onPress={resend} loading={busy} style={{ flex: 1 }} />}
      </View>
    </Sheet>
  );
}
