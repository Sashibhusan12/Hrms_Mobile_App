import React, { useMemo, useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { Alert } from "../../../components/AlertHost";
import { router } from "expo-router";
import { LinearGradient } from "expo-linear-gradient";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { dateOnly, formatDate, plural, STATUS, toIso } from "../../../lib/format";
import { leaveApi } from "../../../lib/leaveProfileApi";
import { Badge, C, ErrorBox, GRADIENT, Loading, Screen, Tap, useLoad } from "../../../components/ui";
import AttachmentsSheet from "./AttachmentsSheet";
import CompOffSheet from "./CompOffSheet";
import { FilesChip, num, requestDates, sessionLabel, TYPE_TONES } from "./leaveUi";

const COMPOFF_STATUS = { ...STATUS, Expired: ["Expired", "gray"] };
const MON = ["JAN", "FEB", "MAR", "APR", "MAY", "JUN", "JUL", "AUG", "SEP", "OCT", "NOV", "DEC"];
/** The strip and date-block colours for each request status. */
const STATUS_COLOR = { Pending: C.amber, Approved: C.accent, Rejected: C.red, Cancelled: C.gray, Expired: C.gray };
const FILTERS = [["All", null], ["Waiting", "Pending"], ["Approved", "Approved"], ["Rejected", "Rejected"], ["Cancelled", "Cancelled"]];

/** "CL" from "Casual Leave"; short code for the balance card. */
const shortCode = (name) => (name || "?").split(/\s+/).filter(Boolean).map((w) => w[0]).join("").slice(0, 3).toUpperCase();
const sum = (list, key) => (list || []).reduce((t, b) => t + Number(b[key] || 0), 0);

function HeroStat({ value, label }) {
  return (
    <View style={{ flex: 1, alignItems: "center" }}>
      <Text style={ls.heroNum}>{value}</Text>
      <Text style={ls.heroLabel}>{label}</Text>
    </View>
  );
}

function Hero({ inTab, year, balances, onApply, onCompOff }) {
  const insets = useSafeAreaInsets();
  const ready = Array.isArray(balances);
  return (
    <LinearGradient colors={GRADIENT} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={[ls.hero, { paddingTop: (inTab ? insets.top : 0) + 18 }]}>
      <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
        <View>
          <Text style={{ color: "#fff", fontSize: 27, fontWeight: "800", letterSpacing: -0.4 }}>My Leave</Text>
          <View style={{ width: 36, height: 3, borderRadius: 2, backgroundColor: C.gold, marginTop: 8 }} />
        </View>
        <View style={ls.yearPill}>
          <Ionicons name="calendar-outline" size={14} color={C.goldLight} />
          <Text style={{ color: "#fff", fontWeight: "700", fontSize: 13.5, marginLeft: 6 }}>{year}</Text>
        </View>
      </View>

      <View style={ls.summary}>
        <HeroStat value={ready ? num(sum(balances, "available")) : "–"} label="Days left" />
        <View style={ls.divider} />
        <HeroStat value={ready ? num(sum(balances, "used")) : "–"} label="Taken" />
        <View style={ls.divider} />
        <HeroStat value={ready ? num(sum(balances, "pending")) : "–"} label="Waiting" />
      </View>

      <View style={{ flexDirection: "row", gap: 10 }}>
        <Tap onPress={onApply} accessibilityRole="button" style={[ls.heroBtn, { backgroundColor: C.gold }]}>
          <Ionicons name="add-circle" size={20} color={C.brand} />
          <Text style={[ls.heroBtnText, { color: C.brand }]}>Apply leave</Text>
        </Tap>
        <Tap onPress={onCompOff} accessibilityRole="button" style={[ls.heroBtn, { backgroundColor: "#fff" }]}>
          <Ionicons name="swap-horizontal" size={19} color={C.accent} />
          <Text style={[ls.heroBtnText, { color: C.brand }]}>Comp-off</Text>
        </Tap>
      </View>
    </LinearGradient>
  );
}

function SectionTitle({ title, count, right }) {
  return (
    <View style={ls.section}>
      <Text style={ls.sectionText}>{title}</Text>
      {count != null && <View style={ls.countPill}><Text style={{ color: C.accent, fontWeight: "800", fontSize: 12 }}>{count}</Text></View>}
      <View style={{ flex: 1 }} />
      {right}
    </View>
  );
}

function BalanceCard({ b, tone }) {
  const total = Number(b.allocated || 0) + Number(b.carriedForward || 0);
  const left = Number(b.available || 0);
  const pct = total > 0 ? Math.max(0, Math.min(1, left / total)) : 0;
  return (
    <View style={[ls.bal, { borderTopColor: tone.fg }]}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
        <View style={[ls.code, { backgroundColor: tone.bg }]}><Text style={{ color: tone.fg, fontWeight: "800", fontSize: 12 }}>{shortCode(b.leaveTypeName)}</Text></View>
        <Text style={{ flex: 1, color: C.ink, fontWeight: "700", fontSize: 14 }} numberOfLines={2}>{b.leaveTypeName}</Text>
      </View>
      <View style={{ flexDirection: "row", alignItems: "flex-end", marginTop: 12 }}>
        <Text style={{ fontSize: 32, fontWeight: "800", color: tone.fg, letterSpacing: -0.5, lineHeight: 36 }}>{num(left)}</Text>
        <Text style={{ color: C.ink2, fontSize: 14, fontWeight: "600", marginLeft: 4, marginBottom: 4 }}>/ {num(total)}</Text>
      </View>
      <Text style={{ color: C.ink2, fontSize: 12.5, fontWeight: "600" }}>days left</Text>
      <View style={ls.meter}><View style={{ height: 7, borderRadius: 4, width: `${pct * 100}%`, backgroundColor: tone.fg }} /></View>
      <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
        <Text style={ls.small}>Taken <Text style={ls.smallStrong}>{num(b.used)}</Text></Text>
        {Number(b.pending) > 0 && <Text style={[ls.small, { color: C.amber }]}>Waiting <Text style={{ fontWeight: "800" }}>{num(b.pending)}</Text></Text>}
      </View>
    </View>
  );
}

/** Big day + month block on the left of a request card. */
function DateBlock({ iso, color }) {
  const d = dateOnly(iso);
  const day = d ? Number(d.slice(8, 10)) : "–";
  const mon = d ? MON[Number(d.slice(5, 7)) - 1] : "";
  return (
    <View style={[ls.dateBlock, { backgroundColor: color + "18" }]}>
      <Text style={{ color, fontSize: 21, fontWeight: "800", lineHeight: 24 }}>{day}</Text>
      <Text style={{ color, fontSize: 11, fontWeight: "800", letterSpacing: 0.6 }}>{mon}</Text>
    </View>
  );
}

function Note({ icon, text }) {
  return (
    <View style={{ flexDirection: "row", alignItems: "flex-start", marginTop: 6 }}>
      <Ionicons name={icon} size={14} color={C.ink2} style={{ marginTop: 2 }} />
      <Text style={[ls.small, { flex: 1, marginLeft: 6, fontSize: 13.5 }]} numberOfLines={3}>{text}</Text>
    </View>
  );
}

function RequestCard({ r, today, busy, onFiles, onCancel }) {
  const [label, tone] = STATUS[r.status] || [r.status, "gray"];
  const color = STATUS_COLOR[r.status] || C.gray;
  const pending = r.status === "Pending";
  const canCancel = pending || (r.status === "Approved" && dateOnly(r.fromDate) > today);
  const count = Number(r.attachmentCount || 0);
  const length = r.isHalfDay ? sessionLabel(r) : plural(num(r.days), "day");
  return (
    <View style={[ls.req, { borderLeftColor: color }]}>
      <View style={{ flexDirection: "row", gap: 12 }}>
        <DateBlock iso={r.fromDate} color={color} />
        <View style={{ flex: 1 }}>
          <View style={{ flexDirection: "row", alignItems: "flex-start", gap: 8 }}>
            <Text style={{ flex: 1, color: C.ink, fontWeight: "800", fontSize: 15.5 }} numberOfLines={2}>{r.leaveTypeName || "Leave"}</Text>
            <Badge label={label} tone={tone} />
          </View>
          <View style={{ flexDirection: "row", alignItems: "center", marginTop: 4, flexWrap: "wrap" }}>
            <View style={ls.lenPill}><Text style={{ color: C.brand, fontWeight: "700", fontSize: 12.5 }}>{length}</Text></View>
            <Text style={[ls.small, { marginLeft: 8, color: C.ink, fontWeight: "600" }]}>{requestDates(r)}</Text>
          </View>
        </View>
      </View>
      {!!r.reason && <Note icon="chatbox-ellipses-outline" text={r.reason} />}
      {!!r.approverRemarks && <Note icon="person-circle-outline" text={`Remark: ${r.approverRemarks}`} />}
      {(count > 0 || pending || canCancel) && (
        <View style={ls.reqFoot}>
          {(count > 0 || pending) && <FilesChip count={count} onPress={onFiles} />}
          <View style={{ flex: 1 }} />
          {canCancel && (
            <Tap onPress={onCancel} disabled={busy} accessibilityRole="button" style={[ls.cancelBtn, busy && { opacity: 0.5 }]}>
              <Ionicons name="close-circle-outline" size={16} color={C.red} />
              <Text style={{ color: C.red, fontWeight: "700", fontSize: 13.5, marginLeft: 4 }}>{busy ? "Cancelling…" : "Cancel leave"}</Text>
            </Tap>
          )}
        </View>
      )}
    </View>
  );
}

function CompOffCard({ c }) {
  const [label, tone] = COMPOFF_STATUS[c.status] || [c.status, "gray"];
  const color = STATUS_COLOR[c.status] || C.gray;
  return (
    <View style={[ls.req, { borderLeftColor: color }]}>
      <View style={{ flexDirection: "row", gap: 12 }}>
        <DateBlock iso={c.workedOn} color={color} />
        <View style={{ flex: 1 }}>
          <View style={{ flexDirection: "row", alignItems: "flex-start", gap: 8 }}>
            <Text style={{ flex: 1, color: C.ink, fontWeight: "800", fontSize: 15.5 }}>Worked on {formatDate(c.workedOn)}</Text>
            <Badge label={label} tone={tone} />
          </View>
          <View style={{ flexDirection: "row", alignItems: "center", marginTop: 4, flexWrap: "wrap" }}>
            <View style={ls.lenPill}><Text style={{ color: C.brand, fontWeight: "700", fontSize: 12.5 }}>{Number(c.days) === 0.5 ? "Half day" : plural(num(c.days), "day")}</Text></View>
            {c.status === "Approved" && !!c.expiresOn && <Text style={[ls.small, { marginLeft: 8, color: C.amber, fontWeight: "700" }]}>Use by {formatDate(c.expiresOn)}</Text>}
          </View>
        </View>
      </View>
      {!!c.reason && <Note icon="chatbox-ellipses-outline" text={c.reason} />}
      {!!c.approverRemarks && <Note icon="person-circle-outline" text={`Remark: ${c.approverRemarks}`} />}
    </View>
  );
}

function EmptyBox({ icon, title, text }) {
  return (
    <View style={ls.empty}>
      <View style={ls.emptyIcon}><Ionicons name={icon} size={26} color={C.accent} /></View>
      <Text style={{ color: C.ink, fontWeight: "700", fontSize: 15, marginTop: 10 }}>{title}</Text>
      {!!text && <Text style={[ls.small, { textAlign: "center", marginTop: 3 }]}>{text}</Text>}
    </View>
  );
}

/**
 * The person's leave: balances, apply, comp-off, requests (with files) and comp-off credits.
 * `inTab` = shown as a bottom-bar tab (the hero then sits under the status bar).
 */
export default function LeaveHome({ inTab = false }) {
  const year = new Date().getFullYear();
  const { data, error, loading, reload } = useLoad(async () => {
    const [balances, requests, compOff] = await Promise.all([
      leaveApi.balances(year), leaveApi.requests(year), leaveApi.myCompOff().catch(() => null),
    ]);
    return { balances: balances || [], requests: requests || [], compOff };
  }, [year]);
  const [busy, setBusy] = useState(null);
  const [files, setFiles] = useState(null); // request whose files are shown
  const [compOffOpen, setCompOffOpen] = useState(false);
  const [filter, setFilter] = useState(null);
  const today = toIso(new Date());

  const counts = useMemo(() => {
    const c = {};
    (data?.requests || []).forEach((r) => { c[r.status] = (c[r.status] || 0) + 1; });
    return c;
  }, [data]);
  const shown = (data?.requests || []).filter((r) => !filter || r.status === filter);

  const cancel = (r) => Alert.alert("Cancel this leave?", `${r.leaveTypeName || "Leave"}\n${requestDates(r)}`, [
    { text: "Keep it", style: "cancel" },
    { text: "Cancel leave", style: "destructive", onPress: async () => {
      setBusy(r.leaveRequestId);
      try { await leaveApi.cancel(r.leaveRequestId); await reload(); }
      catch (e) { Alert.alert("Couldn't cancel", e.message); }
      finally { setBusy(null); }
    } },
  ]);

  return (
    <Screen onRefresh={reload} refreshing={loading && !!data}
      header={<Hero inTab={inTab} year={year} balances={data?.balances}
        onApply={() => router.push("/apply-leave")} onCompOff={() => setCompOffOpen(true)} />}>
      {!!error && <ErrorBox message={error} onRetry={reload} />}
      {loading && !data && <Loading />}
      {data && (
        <>
          <SectionTitle title="Leave balance" />
          {data.balances.length === 0 ? (
            <EmptyBox icon="wallet-outline" title="No leave given yet" text="Ask HR to set up your leave." />
          ) : (
            <View style={ls.grid}>
              {data.balances.map((b, i) => <BalanceCard key={b.leaveBalanceId || b.leaveTypeId || i} b={b} tone={TYPE_TONES[i % TYPE_TONES.length]} />)}
            </View>
          )}

          <SectionTitle title="My requests" count={data.requests.length || null} />
          {data.requests.length > 0 && (
            <View style={ls.chips}>
              {FILTERS.filter(([, st]) => !st || counts[st]).map(([text, st]) => {
                const on = filter === st;
                const n = st ? counts[st] : data.requests.length;
                return (
                  <Tap key={text} onPress={() => setFilter(st)} style={[ls.chip, on && ls.chipOn]}>
                    <Text style={{ color: on ? "#fff" : C.ink, fontWeight: "700", fontSize: 13 }}>{text} {n}</Text>
                  </Tap>
                );
              })}
            </View>
          )}
          {data.requests.length === 0 && <EmptyBox icon="document-text-outline" title="No leave requests" text={`Requests you make in ${year} show here.`} />}
          {shown.map((r) => (
            <RequestCard key={r.leaveRequestId} r={r} today={today} busy={busy === r.leaveRequestId}
              onFiles={() => setFiles(r)} onCancel={() => cancel(r)} />
          ))}

          {data.compOff && (
            <>
              <SectionTitle title="My comp-off" count={data.compOff.length || null}
                right={(
                  <Tap onPress={() => setCompOffOpen(true)} style={ls.linkBtn}>
                    <Ionicons name="add" size={16} color={C.accent} />
                    <Text style={{ color: C.accent, fontWeight: "800", fontSize: 13.5 }}>Request</Text>
                  </Tap>
                )} />
              {data.compOff.length === 0 && <EmptyBox icon="swap-horizontal" title="No comp-off yet" text="Worked on a holiday or weekly off? Request a comp-off." />}
              {data.compOff.map((c) => <CompOffCard key={c.creditId} c={c} />)}
            </>
          )}
        </>
      )}

      <AttachmentsSheet request={files} canAdd={files?.status === "Pending"} onClose={() => setFiles(null)} onChanged={reload} />
      <CompOffSheet visible={compOffOpen} onClose={() => setCompOffOpen(false)}
        onDone={() => { setCompOffOpen(false); reload(); Alert.alert("Request sent", "HR and your manager will check it."); }} />
    </Screen>
  );
}

const shadow = { shadowColor: "#0b2e26", shadowOpacity: 0.07, shadowRadius: 10, shadowOffset: { width: 0, height: 3 }, elevation: 2 };

const ls = StyleSheet.create({
  hero: { paddingHorizontal: 20, paddingBottom: 22, borderBottomLeftRadius: 28, borderBottomRightRadius: 28 },
  yearPill: { flexDirection: "row", alignItems: "center", paddingHorizontal: 12, paddingVertical: 6, borderRadius: 16, backgroundColor: "rgba(255,255,255,0.14)", borderWidth: 1, borderColor: "rgba(255,255,255,0.22)" },
  summary: { flexDirection: "row", alignItems: "center", marginTop: 18, marginBottom: 18, paddingVertical: 14, borderRadius: 18, backgroundColor: "rgba(255,255,255,0.1)", borderWidth: 1, borderColor: "rgba(255,255,255,0.16)" },
  heroNum: { color: "#fff", fontSize: 26, fontWeight: "800", letterSpacing: -0.4 },
  heroLabel: { color: "#cfe3da", fontSize: 12.5, fontWeight: "700", marginTop: 1 },
  divider: { width: 1, height: 34, backgroundColor: "rgba(255,255,255,0.2)" },
  heroBtn: { flex: 1, height: 50, borderRadius: 14, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, ...shadow, elevation: 4 },
  heroBtnText: { fontSize: 15.5, fontWeight: "800" },
  section: { flexDirection: "row", alignItems: "center", marginTop: 6, marginBottom: 10, gap: 8 },
  sectionText: { color: C.ink, fontSize: 17, fontWeight: "800", letterSpacing: -0.2 },
  countPill: { minWidth: 24, paddingHorizontal: 7, height: 22, borderRadius: 11, backgroundColor: C.accentSoft, alignItems: "center", justifyContent: "center" },
  grid: { flexDirection: "row", flexWrap: "wrap", gap: 10, marginBottom: 16 },
  bal: { width: "47%", flexGrow: 1, backgroundColor: C.card, borderRadius: 16, padding: 14, borderTopWidth: 4, ...shadow },
  code: { borderRadius: 8, paddingHorizontal: 8, paddingVertical: 4 },
  meter: { height: 7, borderRadius: 4, backgroundColor: C.graySoft, overflow: "hidden", marginTop: 10, marginBottom: 8 },
  small: { color: C.ink2, fontSize: 12.5, lineHeight: 18 },
  smallStrong: { color: C.ink, fontWeight: "800" },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: 8, marginBottom: 12 },
  chip: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 18, backgroundColor: C.card, borderWidth: 1, borderColor: C.line },
  chipOn: { backgroundColor: C.brand, borderColor: C.brand },
  req: { backgroundColor: C.card, borderRadius: 16, padding: 14, marginBottom: 10, borderLeftWidth: 5, ...shadow },
  dateBlock: { width: 54, height: 56, borderRadius: 12, alignItems: "center", justifyContent: "center" },
  lenPill: { paddingHorizontal: 9, paddingVertical: 3, borderRadius: 10, backgroundColor: C.goldSoft },
  reqFoot: { flexDirection: "row", alignItems: "center", marginTop: 12, paddingTop: 10, borderTopWidth: 1, borderTopColor: C.line },
  cancelBtn: { flexDirection: "row", alignItems: "center", paddingHorizontal: 12, paddingVertical: 7, borderRadius: 14, backgroundColor: C.redSoft },
  linkBtn: { flexDirection: "row", alignItems: "center", gap: 2, paddingHorizontal: 10, paddingVertical: 6, borderRadius: 14, backgroundColor: C.accentSoft },
  empty: { alignItems: "center", backgroundColor: C.card, borderRadius: 16, paddingVertical: 22, paddingHorizontal: 20, marginBottom: 16, ...shadow },
  emptyIcon: { width: 52, height: 52, borderRadius: 26, backgroundColor: C.accentSoft, alignItems: "center", justifyContent: "center" },
});
