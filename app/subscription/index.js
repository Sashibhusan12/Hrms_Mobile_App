import React, { useState } from "react";
import { Text, View } from "react-native";
import { Alert } from "../../src/components/AlertHost";
import { Redirect } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { useSession } from "../../src/lib/session";
import { openWeb } from "../../src/lib/menus";
import { formatDate } from "../../src/lib/format";
import { Badge, Button, C, Card, Empty, ErrorBox, Field, Loading, Screen, s, Tap, useLoad } from "../../src/components/ui";
import { Line, Sheet } from "../../src/components/kit";
import { Notice, dateTime, subscriptionApi } from "../../src/screens/settings/shared";
import { ORDER_TONE, PLAN_STATE, endText, limitText, orderStatusText, planLength, rupees } from "../../src/screens/settings/subscriptionHelpers";

const METHODS = [["UPI", "phone-portrait-outline", "demo@upi"], ["Card", "card-outline", "4111 1111 1111 1111"], ["Net banking", "business-outline", "Demo Bank"]];

/** The company's plan, like the website's Subscription page. Admin only. */
export default function Subscription() {
  const { user } = useSession();
  if (Number(user?.role) !== 2) return <Redirect href="/home" />;
  return <Plan />;
}

function Plan() {
  const { data, error, loading, reload } = useLoad(() => subscriptionApi.overview(), []);
  const [buying, setBuying] = useState(null);
  const [asking, setAsking] = useState(null);
  const [note, setNote] = useState("");
  const [demo, setDemo] = useState(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState(null); // { tone, text }
  const [sheetErr, setSheetErr] = useState("");

  const run = async (work, fallback, inSheet) => {
    setBusy(true); setMsg(null); setSheetErr("");
    try { await work(); } catch (e) { (inSheet ? setSheetErr : (t) => setMsg({ tone: "error", text: t }))(e.message || fallback); } finally { setBusy(false); }
  };
  const paid = (order) => {
    setMsg(order.status === "Paid"
      ? { tone: "success", text: `${order.planName} plan added: ${formatDate(order.startsOn)} to ${formatDate(order.endsOn)}.` }
      : { tone: "error", text: "The payment failed. Nothing was changed. You can try again." });
    reload();
  };

  const startPayment = () => run(async () => {
    if (data.paymentProvider !== "Demo") {
      // Razorpay runs in its own web window, so the payment itself happens on the website page.
      setBuying(null);
      openWeb("/app/subscription", "Subscription");
      return;
    }
    const order = await subscriptionApi.createOrder(buying.planId);
    setBuying(null);
    if (order.provider === "Demo") setDemo(order);
    else { reload(); openWeb("/app/subscription", "Subscription"); }
  }, "Couldn't start the payment.", true);

  const sendRequest = () => run(async () => {
    await subscriptionApi.request({ planId: asking.planId, note });
    setAsking(null); setNote("");
    setMsg({ tone: "success", text: "Request sent to the SuperAdmin. You'll get an email when it's answered." });
    reload();
  }, "Couldn't send the request.", true);

  const check = (o) => run(async () => {
    const r = await subscriptionApi.check(o.orderId);
    if (r.status === "Paid") paid(r); else setMsg({ tone: "error", text: "Razorpay has no completed payment for this order." });
  }, "Couldn't check the payment.");

  const cancel = (o) => Alert.alert("Cancel request?", `Cancel your request for the ${o.planName} plan?`, [
    { text: "Keep", style: "cancel" },
    { text: "Cancel request", style: "destructive", onPress: () => run(async () => { await subscriptionApi.cancel(o.orderId); reload(); }, "Couldn't cancel it.") },
  ]);

  const closeDemo = () => { const o = demo; setDemo(null); subscriptionApi.cancel(o.orderId).catch(() => {}).finally(reload); };

  if (error && !data) return <Screen><ErrorBox message={error} onRetry={reload} /></Screen>;
  if (loading && !data) return <Screen><Loading /></Screen>;

  const canPay = data.paymentProvider !== "Off";
  const waiting = data.orders.find((o) => o.status === "Requested");

  return (
    <Screen onRefresh={reload} refreshing={loading}>
      <CurrentPlan data={data} />
      {!!msg && <Notice tone={msg.tone}>{msg.text}</Notice>}
      {waiting && <Notice>Your request for the {waiting.planName} plan is waiting for the SuperAdmin.</Notice>}
      {data.paymentProvider === "Demo" && <Notice tone="warn">Payments are in demo mode. No real money is taken, but the plan is added as if you had paid.</Notice>}
      {!canPay && <Notice>Online payment is switched off. Send a request and the SuperAdmin will add the plan.</Notice>}

      <Text style={[s.cardTitle, { fontSize: 18, marginBottom: 10, marginTop: 4 }]}>{data.status.state === "NoDate" ? "Choose a plan" : "Renew or change your plan"}</Text>
      {data.plans.length === 0 && <Notice>No plans have been created yet. Please contact the SuperAdmin.</Notice>}
      {data.plans.map((p) => (
        <View key={p.planId} style={[s.card, p.isCurrent && { borderWidth: 2, borderColor: C.accent }]}>
          <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 6 }}>
            <Text style={[s.cardTitle, { fontSize: 17 }]}>{p.planName}</Text>
            {p.isCurrent && <Badge label="Your plan" tone="green" />}
          </View>
          <Text style={{ fontSize: 24, fontWeight: "800", color: C.brand }}>{rupees(p.price)}<Text style={[s.muted, { fontSize: 14, fontWeight: "400" }]}>{p.durationMonths ? `  for ${planLength(p.durationMonths)}` : ""}</Text></Text>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 6, marginTop: 6 }}>
            <Ionicons name="people-outline" size={15} color={C.ink2} /><Text style={s.muted}>{limitText(p.employeeLimit)}</Text>
          </View>
          {p.blocked ? <Text style={[s.muted, { color: C.amber, marginTop: 8 }]}>{p.blocked}</Text> : (
            <>
              <View style={{ flexDirection: "row", alignItems: "center", gap: 6, marginTop: 4 }}>
                <Ionicons name="checkmark" size={15} color={C.accent} /><Text style={s.muted}>{formatDate(p.wouldStartOn)} to {formatDate(p.wouldEndOn)}</Text>
              </View>
              <View style={{ flexDirection: "row", gap: 10, marginTop: 12 }}>
                {canPay && p.price >= 1 && (
                  <Button title={p.isCurrent && data.status.state !== "NoDate" ? "Renew" : "Buy plan"} onPress={() => { setSheetErr(""); setBuying(p); }} style={{ flex: 1 }}
                    icon={<Ionicons name="card-outline" size={17} color="#fff" />} />
                )}
                <Button title="Ask SuperAdmin" variant="ghost" disabled={!!waiting} onPress={() => { setSheetErr(""); setAsking(p); }} style={{ flex: 1 }} />
              </View>
              {!!waiting && <Text style={[s.hint, { marginTop: 6 }]}>You already have a request waiting.</Text>}
            </>
          )}
        </View>
      ))}

      <Card title="Payments and requests">
        {data.orders.length === 0 && <Empty text="No payments or requests yet." />}
        {data.orders.map((o, i) => (
          <View key={o.orderId} style={{ paddingVertical: 12, borderTopWidth: i ? 1 : 0, borderTopColor: C.line }}>
            <View style={{ flexDirection: "row", alignItems: "flex-start" }}>
              <View style={{ flex: 1, paddingRight: 8 }}>
                <Text style={[s.body, { fontWeight: "700" }]}>{o.planName} · {rupees(o.amount)}</Text>
                <Text style={s.muted}>No. {o.orderNo} · {dateTime(o.createdOn)}</Text>
                <Text style={s.muted}>{o.kind === "Request" ? "Request" : o.method || "Online payment"}{o.startsOn ? ` · ${formatDate(o.startsOn)} to ${formatDate(o.endsOn)}` : ""}</Text>
                {!!o.gatewayPaymentId && <Text style={[s.muted, { fontSize: 12 }]}>{o.gatewayPaymentId}</Text>}
                {!!o.reply && <Text style={[s.body, { fontSize: 13.5, marginTop: 2 }]}>SuperAdmin: {o.reply}</Text>}
              </View>
              <View style={{ alignItems: "flex-end", gap: 4 }}>
                <Badge label={orderStatusText(o)} tone={ORDER_TONE[o.status] || "gray"} />
                {o.isDemo && <Badge label="Demo" tone="blue" />}
              </View>
            </View>
            {o.gateway === "Razorpay" && ["Created", "Failed"].includes(o.status) && <Button title="Check payment" small variant="ghost" disabled={busy} onPress={() => check(o)} style={{ alignSelf: "flex-start", marginTop: 8 }} />}
            {o.status === "Requested" && <Button title="Cancel request" small variant="ghost" disabled={busy} onPress={() => cancel(o)} style={{ alignSelf: "flex-start", marginTop: 8 }} />}
          </View>
        ))}
      </Card>

      <Sheet visible={!!buying} onClose={() => setBuying(null)} title="Check your order">
        {buying && (
          <>
            <Line label="Plan" value={buying.planName} />
            <Line label="Period" value={`${formatDate(buying.wouldStartOn)} to ${formatDate(buying.wouldEndOn)}`} />
            <Line label="Employees" value={limitText(buying.employeeLimit)} />
            <Line label="Price" value={rupees(buying.price)} />
            {data.status.daysLeft >= 0 && <Text style={[s.hint, { marginTop: 8 }]}>Your current plan continues until {formatDate(data.status.endsOn)}. The new period starts the day after, so you don't lose any days.</Text>}
            {data.paymentProvider !== "Demo" && <Text style={[s.hint, { marginTop: 8 }]}>The payment opens on the website page inside the app.</Text>}
            {!!sheetErr && <View style={{ marginTop: 10 }}><ErrorBox message={sheetErr} /></View>}
            <View style={{ flexDirection: "row", gap: 10, marginTop: 14 }}>
              <Button title="Back" variant="ghost" onPress={() => setBuying(null)} style={{ flex: 1 }} />
              <Button title={`Pay ${rupees(buying.price)}`} onPress={startPayment} loading={busy} style={{ flex: 1 }} />
            </View>
          </>
        )}
      </Sheet>

      <Sheet visible={!!asking} onClose={() => setAsking(null)} title={`Ask for the ${asking?.planName || ""} plan`} subtitle="The SuperAdmin gets an email and can add the plan without online payment.">
        <Field label="Message" value={note} onChangeText={setNote} multiline maxLength={500} placeholder="Optional. For example: we will pay by bank transfer." />
        {!!sheetErr && <ErrorBox message={sheetErr} />}
        <View style={{ flexDirection: "row", gap: 10 }}>
          <Button title="Back" variant="ghost" onPress={() => setAsking(null)} style={{ flex: 1 }} />
          <Button title="Send request" onPress={sendRequest} loading={busy} style={{ flex: 1 }} />
        </View>
      </Sheet>

      {!!demo && <DemoCheckout order={demo} onClose={closeDemo} onDone={(o) => { setDemo(null); paid(o); }} />}
    </Screen>
  );
}

function CurrentPlan({ data }) {
  const { status, current, upcoming, employeeCount, employeeLimit } = data;
  const state = PLAN_STATE[status.state] || PLAN_STATE.NoDate;
  const used = employeeLimit ? Math.min(100, Math.round((employeeCount / employeeLimit) * 100)) : 0;
  return (
    <View style={{ backgroundColor: C.brand, borderRadius: 20, padding: 18, marginBottom: 14 }}>
      <View style={{ flexDirection: "row", alignItems: "center", flexWrap: "wrap", gap: 8 }}>
        <Text style={{ color: "#fff", fontSize: 22, fontWeight: "800", marginRight: 4 }}>{status.planName || "No plan"}</Text>
        <Badge label={state.label} tone={state.tone} />
        {status.isTrial && <Badge label="Trial" tone="gold" />}
      </View>
      <Text style={{ color: "#d6e6df", marginTop: 6, fontSize: 14.5, lineHeight: 20 }}>
        {status.state === "NoDate" ? "No end date is recorded for your plan, so you won't get reminders. Buying a plan starts it today." : endText(status)}
      </Text>
      {(upcoming || []).map((p) => (
        <Text key={p.subscriptionId} style={{ color: C.gold, marginTop: 6, fontSize: 14 }}>Next: {p.planName}, {formatDate(p.startsOn)} to {formatDate(p.endsOn)}</Text>
      ))}
      <View style={{ flexDirection: "row", marginTop: 14, gap: 16 }}>
        {current && <Fact label="Started" value={formatDate(current.startsOn)} />}
        {!!status.endsOn && <Fact label="Last day" value={formatDate(status.endsOn)} />}
        <Fact label="Employees" value={`${employeeCount} of ${employeeLimit ?? "unlimited"}`} />
      </View>
      {employeeLimit > 0 && (
        <View style={{ height: 6, backgroundColor: "rgba(255,255,255,0.18)", borderRadius: 3, marginTop: 10, overflow: "hidden" }} accessibilityLabel={`${used}% of employee limit used`}>
          <View style={{ width: `${used}%`, height: 6, backgroundColor: used >= 90 ? "#f59e8b" : C.gold }} />
        </View>
      )}
    </View>
  );
}

const Fact = ({ label, value }) => (
  <View style={{ flex: 1 }}>
    <Text style={{ color: "#9fbcb1", fontSize: 12.5 }}>{label}</Text>
    <Text style={{ color: "#fff", fontWeight: "700", fontSize: 14.5 }}>{value}</Text>
  </View>
);

/** Practice payment. It never asks for real card or bank details. */
function DemoCheckout({ order, onClose, onDone }) {
  const [method, setMethod] = useState("UPI");
  const [busy, setBusy] = useState("");
  const [err, setErr] = useState("");
  const finish = async (succeed) => {
    setBusy(succeed ? "pay" : "fail"); setErr("");
    try { onDone(await subscriptionApi.demoPay(order.orderId, { succeed, method })); }
    catch (e) { setErr(e.message || "Couldn't finish the demo payment."); setBusy(""); }
  };
  return (
    <Sheet visible onClose={busy ? () => {} : onClose} title="Demo payment">
      <Notice tone="warn">This is a practice payment. No money is taken, and you don't enter any card or bank details.</Notice>
      <View style={{ flexDirection: "row", alignItems: "center", backgroundColor: C.bg, borderRadius: 12, padding: 12, marginBottom: 12 }}>
        <View style={{ flex: 1 }}>
          <Text style={[s.body, { fontWeight: "700" }]}>{order.planName} plan, {planLength(order.durationMonths)}</Text>
          <Text style={s.muted}>Order {order.orderNo} for {order.companyName}</Text>
        </View>
        <Text style={{ fontSize: 18, fontWeight: "800", color: C.brand }}>{rupees(order.amount)}</Text>
      </View>
      <Text style={s.label}>Pay with</Text>
      {METHODS.map(([value, icon, hint]) => {
        const on = method === value;
        return (
          <Tap key={value} onPress={() => setMethod(value)} disabled={!!busy} accessibilityRole="radio" accessibilityState={{ checked: on }}
            style={{ flexDirection: "row", alignItems: "center", gap: 10, padding: 12, borderRadius: 12, borderWidth: 1.5, borderColor: on ? C.accent : C.line, backgroundColor: on ? C.accentSoft : "#fff", marginBottom: 8 }}>
            <Ionicons name={on ? "radio-button-on" : "radio-button-off"} size={18} color={on ? C.accent : C.ink2} />
            <Ionicons name={icon} size={18} color={C.ink} />
            <View style={{ flex: 1 }}>
              <Text style={[s.body, { fontWeight: "600" }]}>{value}</Text>
              <Text style={[s.muted, { fontSize: 12.5 }]}>{hint}</Text>
            </View>
          </Tap>
        );
      })}
      {!!err && <ErrorBox message={err} />}
      <View style={{ gap: 10, marginTop: 6 }}>
        <Button title={`Pay ${rupees(order.amount)} (demo)`} onPress={() => finish(true)} loading={busy === "pay"} disabled={!!busy} />
        <Button title="Test a failed payment" variant="ghost" onPress={() => finish(false)} loading={busy === "fail"} disabled={!!busy} />
        <Button title="Cancel" variant="ghost" onPress={onClose} disabled={!!busy} />
      </View>
    </Sheet>
  );
}
