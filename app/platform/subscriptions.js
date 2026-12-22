import React, { useMemo, useState } from "react";
import { Text, View } from "react-native";
import { Alert } from "../../src/components/AlertHost";
import { DateTimePickerAndroid } from "@react-native-community/datetimepicker";
import { get, post, put } from "../../src/lib/api";
import { formatDate, fromIso, money, toIso } from "../../src/lib/format";
import { Badge, Button, Card, Empty, ErrorBox, Field, Loading, Screen, s, SwitchRow, useLoad } from "../../src/components/ui";
import { Chips, Sheet, usePaged } from "../../src/components/kit";
import { ChooseSheet, Hero, LinkAction, ListRow, Notice, PickRow, Stats, fmtDateTime, paged, planLength } from "../../src/screens/platform/common";

/**
 * Subscriptions (website: /app/superadmin/subscriptions). Each company's plan and last day,
 * plan requests to approve or reject, and online payments.
 */
const STATE = { NoDate: ["gray", "No end date"], Active: ["green", "Active"], Expiring: ["amber", "Ending soon"], Expired: ["red", "Ended"] };
const FILTERS = [["", "All"], ["Expiring", "Ending in 7 days"], ["Expired", "Ended"], ["Active", "Active"], ["NoDate", "No end date"]];
const ORDER_TONE = { Paid: "green", Approved: "green", Requested: "amber", Created: "amber", Failed: "red", Rejected: "red", Cancelled: "gray" };
const orderText = (o) => ({ Created: "Not finished", Requested: "Waiting", Rejected: "Not approved" })[o.status] || o.status;

const endText = ({ daysLeft, endsOn }) => {
  const d = formatDate(endsOn);
  if (daysLeft > 1) return `Ends in ${daysLeft} days`;
  if (daysLeft === 1) return "Ends tomorrow";
  if (daysLeft === 0) return "Ends today";
  if (daysLeft === -1) return "Ended yesterday";
  return daysLeft < 0 ? `Ended ${-daysLeft} days ago` : d;
};

/** Last day of a plan that starts on iso and lasts n months. */
const lastDay = (iso, months) => {
  const [y, m, d] = iso.split("-").map(Number);
  const monthEnd = new Date(Date.UTC(y, m - 1 + months + 1, 0)).getUTCDate();
  return new Date(Date.UTC(y, m - 1 + months, Math.min(d, monthEnd) - 1)).toISOString().slice(0, 10);
};

function SetDates({ company, plans, onClose, onSaved }) {
  const { data: periods } = useLoad(() => get(`/PlatformSubscriptions/companies/${company.tenantId}/periods`).catch(() => []), [company.tenantId]);
  const start = plans.find((p) => p.planName === company.planName) || plans[0];
  const today = toIso(new Date());
  const [form, setForm] = useState({ planId: start?.planId || null, startsOn: today, endsOn: start?.durationMonths ? lastDay(today, start.durationMonths) : "", isTrial: !!company.isTrial, note: "" });
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [pick, setPick] = useState(false);

  const change = (k, v) => setForm((f) => {
    const next = { ...f, [k]: v };
    const months = plans.find((p) => p.planId === next.planId)?.durationMonths;
    if ((k === "planId" || k === "startsOn") && months && next.startsOn) next.endsOn = lastDay(next.startsOn, months);
    return next;
  });
  const pickDate = (k) => DateTimePickerAndroid.open({
    value: form[k] ? fromIso(form[k]) : new Date(), mode: "date",
    minimumDate: k === "endsOn" && form.startsOn ? fromIso(form.startsOn) : undefined,
    onChange: (e, d) => { if (e.type === "set" && d) change(k, toIso(d)); },
  });

  const save = async () => {
    if (form.endsOn < form.startsOn) { setErr("The last day must be on or after the start date."); return; }
    setBusy(true); setErr("");
    try {
      await put(`/PlatformSubscriptions/companies/${company.tenantId}`, { ...form, planId: Number(form.planId) });
      Alert.alert("Saved", `Subscription of ${company.companyName} saved.`);
      onSaved();
    } catch (e) { setErr(e.message); setBusy(false); }
  };

  const plan = plans.find((p) => p.planId === form.planId);
  const active = (periods || []).filter((p) => p.status === "Active");
  return (
    <>
      <Sheet visible={!pick} onClose={onClose} title="Set dates" subtitle={company.companyName}>
        <PickRow label="Plan *" value={plan ? `${plan.planName} (${money(plan.price)})` : ""} onPress={() => setPick(true)} />
        <View style={{ flexDirection: "row", gap: 10 }}>
          <View style={{ flex: 1 }}><PickRow label="Start date *" value={formatDate(form.startsOn)} onPress={() => pickDate("startsOn")} /></View>
          <View style={{ flex: 1 }}><PickRow label="Last day *" value={form.endsOn ? formatDate(form.endsOn) : ""} placeholder="Choose" onPress={() => pickDate("endsOn")} /></View>
        </View>
        <Field label="Note" value={form.note} maxLength={300} onChangeText={(t) => change("note", t)} placeholder="Optional. For example: paid by bank transfer" />
        <SwitchRow label="This is a trial" value={form.isTrial} onValueChange={(v) => change("isTrial", v)} />
        {active.length > 0 && (
          <Notice tone="warn" text={`Saving replaces: ${active.map((p) => `${p.planName}, ${formatDate(p.startsOn)} to ${formatDate(p.endsOn)}${p.source === "Payment" ? " (paid online)" : ""}`).join("; ")}.`} />
        )}
        {!!err && <ErrorBox message={err} />}
        <View style={{ flexDirection: "row", gap: 10 }}>
          <Button title="Back" variant="ghost" onPress={onClose} style={{ flex: 1 }} />
          <Button title="Save" loading={busy} disabled={!form.planId || !form.startsOn || !form.endsOn} onPress={save} style={{ flex: 1 }} />
        </View>
      </Sheet>
      <ChooseSheet visible={pick} title="Plan" value={form.planId} onClose={() => setPick(false)}
        options={plans.map((p) => [p.planId, `${p.planName} (${money(p.price)})`, planLength(p.durationMonths) || "No length set"])}
        onPick={(v) => { change("planId", v); setPick(false); }} />
    </>
  );
}

function Orders({ kind, onChange }) {
  const list = usePaged(async (page) => paged(await get("/PlatformSubscriptions/orders", { kind, page, pageSize: 20 })), [kind]);
  const [answer, setAnswer] = useState(null); // { order, approve }
  const [reply, setReply] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const request = kind === "Request";

  const send = async () => {
    setBusy(true); setErr("");
    try {
      const r = await post(`/PlatformSubscriptions/requests/${answer.order.orderId}/${answer.approve ? "approve" : "reject"}`, { remarks: reply });
      setAnswer(null); setReply("");
      if (r?.message) Alert.alert("Done", r.message);
      list.reload(); onChange();
    } catch (e) { setErr(e.message); } finally { setBusy(false); }
  };

  return (
    <>
      {!!list.error && <ErrorBox message={list.error} onRetry={list.reload} />}
      {list.loading && !list.items.length && <Loading />}
      <Card>
        {!list.loading && !list.items.length && <Empty text={request ? "No plan requests yet." : "No payments yet."} />}
        {list.items.map((o, i) => (
          <ListRow key={o.orderId} first={!i} chevron={false} title={o.companyName}
            sub={`${o.planName} (${planLength(o.durationMonths)}) · ${money(o.amount)}`}
            right={<Badge label={orderText(o)} tone={ORDER_TONE[o.status] || "gray"} />}>
            <Text style={[s.muted, { marginTop: 2 }]}>No. {o.orderNo} · {fmtDateTime(o.createdOn)}</Text>
            {request
              ? <>{!!o.note && <Text style={[s.body, { marginTop: 4 }]}>"{o.note}"</Text>}{!!o.reply && <Text style={s.muted}>Your reply: {o.reply}</Text>}</>
              : <Text style={s.muted}>Paid by {o.method || o.gateway || "—"}{o.gatewayPaymentId ? ` · ${o.gatewayPaymentId}` : ""}</Text>}
            {!!o.startsOn && <Text style={s.muted}>Period: {formatDate(o.startsOn)} to {formatDate(o.endsOn)}</Text>}
            {o.isDemo && <View style={{ marginTop: 4 }}><Badge label="Demo" tone="blue" /></View>}
            {request && o.status === "Requested" && (
              <View style={{ flexDirection: "row", gap: 10, marginTop: 8 }}>
                <Button title="Approve" small onPress={() => { setErr(""); setReply(""); setAnswer({ order: o, approve: true }); }} style={{ flex: 1 }} />
                <Button title="Reject" small variant="ghost" onPress={() => { setErr(""); setReply(""); setAnswer({ order: o, approve: false }); }} style={{ flex: 1 }} />
              </View>
            )}
          </ListRow>
        ))}
        {list.hasMore && <Button title="Show more" variant="ghost" onPress={list.more} loading={list.loading} style={{ marginTop: 10 }} />}
      </Card>
      <Sheet visible={!!answer} onClose={() => setAnswer(null)} title={answer?.approve ? "Approve this plan?" : "Reject this request?"}>
        {answer && (
          <>
            <Text style={[s.body, { marginBottom: 12 }]}>
              {answer.approve
                ? `${answer.order.companyName} gets the ${answer.order.planName} plan for ${planLength(answer.order.durationMonths)}, without online payment. Collect ${money(answer.order.amount)} yourself. It starts when the current plan ends, or today.`
                : "The company's Admin gets an email with your reason."}
            </Text>
            <Field label={answer.approve ? "Message to the company" : "Reason"} value={reply} onChangeText={setReply} multiline maxLength={500} placeholder="Optional" />
            {!!err && <ErrorBox message={err} />}
            <View style={{ flexDirection: "row", gap: 10 }}>
              <Button title="Back" variant="ghost" onPress={() => setAnswer(null)} style={{ flex: 1 }} />
              <Button title={answer.approve ? "Approve plan" : "Reject request"} variant={answer.approve ? "primary" : "danger"} loading={busy} onPress={send} style={{ flex: 1 }} />
            </View>
          </>
        )}
      </Sheet>
    </>
  );
}

export default function Subscriptions() {
  const [tab, setTab] = useState("companies");
  const [filter, setFilter] = useState("");
  const [editing, setEditing] = useState(null);
  const [resetting, setResetting] = useState(null); // { emails, email, company }
  const [sending, setSending] = useState(false);
  const { data: companies, error, loading, reload } = useLoad(() => get("/PlatformSubscriptions/companies"));
  const waiting = useLoad(() => get("/PlatformSubscriptions/orders", { kind: "Request", status: "Requested", pageSize: 5 }).catch(() => null));
  const { data: plans } = useLoad(() => get("/Plan/get-plans").catch(() => []));

  const count = useMemo(() => (companies || []).reduce((n, c) => ({ ...n, [c.state]: (n[c.state] || 0) + 1 }), {}), [companies]);
  const refresh = () => { reload(); waiting.reload(); };
  const open = waiting.data?.totalCount || 0;

  const sendReset = async () => {
    setSending(true);
    try {
      await post("/LoginResistarion/forgot-password", { email: resetting.email });
      Alert.alert("Email sent", `Password reset email sent to ${resetting.email}.`);
      setResetting(null);
    } catch (e) {
      Alert.alert("Could not send", e.message || "Couldn't send the password reset email. Check the platform email settings.");
    } finally { setSending(false); }
  };

  const rows = (companies || []).filter((c) => !filter || c.state === filter);
  return (
    <Screen onRefresh={refresh} refreshing={loading && !!companies}>
      <Hero icon="card" title="Subscriptions" subtitle="Each company's plan, when it ends, and what they paid or asked for." />
      {!!error && !companies && <ErrorBox message={error} onRetry={reload} />}
      {loading && !companies && <Loading />}
      {companies && (
        <>
          <Stats items={[
            { label: "Requests waiting", value: open, icon: "mail-unread", tone: "blue", onPress: () => setTab("Request") },
            { label: "Ending in 7 days", value: count.Expiring || 0, icon: "time", tone: "amber", onPress: () => { setTab("companies"); setFilter("Expiring"); } },
            { label: "Ended", value: count.Expired || 0, icon: "alert-circle", tone: "red", onPress: () => { setTab("companies"); setFilter("Expired"); } },
            { label: "No end date", value: count.NoDate || 0, icon: "help-circle", tone: "gray", onPress: () => { setTab("companies"); setFilter("NoDate"); } },
          ]} />
          {count.NoDate > 0 && <Notice text="Companies with no end date get no reminders. Press Set dates to add one." />}
          {plans && plans.some((p) => !p.durationMonths) && <Notice tone="warn" text="Some plans have no length, so companies can't buy them. Open Plans and set how many months each one lasts." />}
          <Chips options={[["companies", "Companies"], ["Request", open ? `Requests (${open})` : "Requests"], ["Payment", "Payments"]]} value={tab} onChange={setTab} />
          {tab === "companies" ? (
            <>
              <Chips options={FILTERS} value={filter} onChange={setFilter} />
              <Card>
                {rows.length === 0 && <Empty text="No companies here." />}
                {rows.map((c, i) => (
                  <ListRow key={c.tenantId} first={!i} chevron={false} title={c.companyName} sub={c.companyEmail}
                    right={<Badge label={STATE[c.state]?.[1] || c.state} tone={STATE[c.state]?.[0] || "gray"} />}>
                    <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6, marginTop: 6 }}>
                      <Badge label={c.planName || "No plan"} tone="gold" />
                      {c.isTrial && <Badge label="Trial" tone="blue" />}
                      {!c.isActive && <Badge label="Company inactive" tone="gray" />}
                    </View>
                    <Text style={[s.muted, { marginTop: 6 }]}>
                      {c.endsOn ? `Last day ${formatDate(c.endsOn)}${c.state !== "Active" ? ` · ${endText(c)}` : ""}` : "No last day"} · Employees {c.employeeCount} / {c.employeeLimit ?? "∞"}
                    </Text>
                    <View style={{ flexDirection: "row", gap: 18, marginTop: 4 }}>
                      <LinkAction title="Set dates" icon="calendar-outline" disabled={!plans?.length} onPress={() => setEditing(c)} />
                      <LinkAction title="Reset password" icon="key-outline" disabled={!c.adminEmails?.length}
                        onPress={() => setResetting({ emails: c.adminEmails, email: c.adminEmails[0], company: c.companyName })} />
                    </View>
                  </ListRow>
                ))}
              </Card>
            </>
          ) : <Orders key={tab} kind={tab} onChange={refresh} />}
        </>
      )}

      {editing && <SetDates company={editing} plans={plans || []} onClose={() => setEditing(null)} onSaved={() => { setEditing(null); refresh(); }} />}
      <Sheet visible={!!resetting} onClose={() => setResetting(null)} title="Send password reset email?">
        {resetting && (
          <>
            <Text style={[s.body, { marginBottom: 12 }]}>{resetting.email} gets an email from the platform's mail account with a link to choose a new password. Their current password keeps working until they do.</Text>
            {resetting.emails.length > 1 && (
              <>
                <Text style={s.label}>Admin login</Text>
                <Chips options={resetting.emails.map((e) => [e, e])} value={resetting.email} onChange={(e) => setResetting({ ...resetting, email: e })} />
              </>
            )}
            <View style={{ flexDirection: "row", gap: 10 }}>
              <Button title="Back" variant="ghost" onPress={() => setResetting(null)} style={{ flex: 1 }} />
              <Button title="Send email" loading={sending} onPress={sendReset} style={{ flex: 1 }} />
            </View>
          </>
        )}
      </Sheet>
    </Screen>
  );
}
