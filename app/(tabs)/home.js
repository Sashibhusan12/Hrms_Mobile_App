import React from "react";
import { Image, ScrollView, StyleSheet, Text, View } from "react-native";
import { router } from "expo-router";
import { LinearGradient } from "expo-linear-gradient";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { api, ApiError, get } from "../../src/lib/api";
import { useSession } from "../../src/lib/session";
import { openPath } from "../../src/lib/menus";
import { formatDate, formatMinutes, formatRange, fromIso, money, monthName, plural, STATUS } from "../../src/lib/format";
import { useRole } from "../../src/lib/leaveProfileApi";
import TodayCard from "../../src/components/TodayCard";
import { Avatar } from "../../src/screens/employee/profile/ProfileView";
import { Badge, C, Card, Empty, ErrorBox, GRADIENT, Loading, Screen, s, useLoad, Tap } from "../../src/components/ui";

/**
 * Home is the dashboard for the person's role, like the website:
 * SuperAdmin → the platform; Admin and HR → the company, plus their own day if their login is an employee;
 * Manager → their day and their team; Employee → their day.
 */

/** The evergreen band at the top of Home: greeting, role line, today's date and the bell. */
function Hero({ hello, first, line, unread, now, photoUrl, name, employee }) {
  const insets = useSafeAreaInsets();
  const today = now.toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "long" });
  return (
    <LinearGradient colors={GRADIENT} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ paddingTop: insets.top + 14, paddingHorizontal: 20, paddingBottom: 46, borderBottomLeftRadius: 28, borderBottomRightRadius: 28 }}>
      <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 18 }}>
        <View style={{ flexDirection: "row", alignItems: "center" }}>
          <View style={{ width: 34, height: 34, borderRadius: 10, borderWidth: 1.5, borderColor: C.gold, alignItems: "center", justifyContent: "center", marginRight: 10 }}>
            <Image source={require("../../assets/mark.png")} style={{ width: 24, height: 24 }} resizeMode="contain" />
          </View>
          <Text style={{ color: "#d8e8e1", fontWeight: "700", letterSpacing: 1.2, fontSize: 13 }}>STAFFIQUE</Text>
        </View>
        <View style={{ flexDirection: "row", gap: 10 }}>
          {/* Employees and managers have no Menu or Alerts tab: the grid opens the menu, the bell the notifications. */}
          {employee && (
            <Tap onPress={() => router.navigate("/(tabs)/menu")} scale={0.9} style={hs.heroBtn} accessibilityRole="button" accessibilityLabel="All pages">
              <Ionicons name="grid-outline" size={21} color="#fff" />
            </Tap>
          )}
          <Bell count={unread} employee={employee} />
        </View>
      </View>
      <View style={{ flexDirection: "row", alignItems: "center" }}>
        {(!!photoUrl || employee) && (
          <Tap onPress={employee ? () => router.navigate("/(tabs)/profile") : undefined} disabled={!employee} scale={0.95} style={{ marginRight: 14 }} accessibilityLabel="My profile">
            <Avatar key={photoUrl || "none"} url={photoUrl} name={name} size={56} />
          </Tap>
        )}
        <View style={{ flex: 1 }}>
          <Text style={{ color: "#a9c7bb", fontSize: 13.5, marginBottom: 4 }}>{today}</Text>
          <Text style={{ color: "#fff", fontSize: 27, fontWeight: "800", letterSpacing: -0.4 }}>{hello}{first ? `, ${first}` : ""}</Text>
        </View>
      </View>
      {!!line && <Text style={{ color: "#cfe3db", fontSize: 14.5, marginTop: 4 }}>{line}</Text>}
      <View style={{ width: 36, height: 3, borderRadius: 2, backgroundColor: C.gold, marginTop: 14 }} />
    </LinearGradient>
  );
}

function Bell({ count, employee }) {
  return (
    <Tap onPress={() => (employee ? router.push("/notifications") : router.navigate("/alerts"))} scale={0.9} style={hs.heroBtn} accessibilityLabel={`Notifications, ${count} unread`}>
      <Ionicons name="notifications-outline" size={22} color="#fff" />
      {count > 0 && (
        <View style={{ position: "absolute", right: 4, top: 2, backgroundColor: "#e5484d", borderRadius: 10, minWidth: 18, paddingHorizontal: 4, alignItems: "center" }}>
          <Text style={{ color: "#fff", fontSize: 11, fontWeight: "700" }}>{count > 99 ? "99+" : count}</Text>
        </View>
      )}
    </Tap>
  );
}

const Heading = ({ children }) => <Text style={[s.body, { fontWeight: "700", marginBottom: 8 }]}>{children}</Text>;

/** Number tiles; a tile with a page opens it when the person may see that page. */
function Tiles({ items }) {
  const { can } = useSession();
  return (
    <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 10, marginBottom: 14 }}>
      {items.map((t) => {
        const open = !!t.path && can(t.path);
        return (
          <Tap key={t.label} disabled={!open} onPress={() => openPath(t.path, t.title || t.label)} accessibilityRole={open ? "button" : undefined}
            style={({ pressed }) => ({ width: "47%", flexGrow: 1, backgroundColor: C.card, borderRadius: 14, padding: 14, borderWidth: 1, borderColor: C.line, opacity: pressed ? 0.7 : 1 })}>
            <Text style={{ fontSize: 26, fontWeight: "800", color: t.tone || C.ink }}>{t.value ?? "—"}</Text>
            <Text style={[s.body, { fontWeight: "600" }]} numberOfLines={1}>{t.label}</Text>
            {!!t.hint && <Text style={s.muted} numberOfLines={1}>{t.hint}</Text>}
          </Tap>
        );
      })}
    </View>
  );
}

function Link({ path, title, label = "See all" }) {
  const { can } = useSession();
  if (!can(path)) return null;
  return <Tap onPress={() => openPath(path, title)}><Text style={{ color: C.accent, fontWeight: "700" }}>{label}</Text></Tap>;
}

/** Round shortcuts at the top of the employee's day. Only the pages this role may open are shown. */
const ACTIONS = [
  { icon: "airplane-outline", label: "Apply leave", path: "/app/ess/leave", go: () => router.push("/apply-leave"), color: "#1d5fa8", bg: "#e6eefa" },
  { icon: "calendar-outline", label: "Attendance", path: "/app/ess/attendance", color: "#17805f", bg: "#e2f3ea" },
  { icon: "wallet-outline", label: "Payslips", path: "/app/ess/payslips", color: "#8a6a28", bg: "#f6eedd" },
  { icon: "people-outline", label: "My team", path: "/app/ess/approvals", color: "#6941c6", bg: "#efeafc" },
  { icon: "chatbubbles-outline", label: "Chat", path: "/app/chat", color: "#0e7490", bg: "#e0f4f8" },
  { icon: "videocam-outline", label: "Meetings", path: "/app/meetings", color: "#b54708", bg: "#fdf1dc" },
  { icon: "sparkles-outline", label: "Assistant", path: "/app/assistant", color: "#0b2e26", bg: "#e2f0ea" },
  { icon: "megaphone-outline", label: "News", path: "/app/announcements", color: "#b42318", bg: "#fdecea" },
];

function QuickActions({ isManager }) {
  const { can } = useSession();
  const list = ACTIONS.filter((a) => can(a.path) && (a.path !== "/app/ess/approvals" || isManager)).slice(0, 8);
  if (!list.length) return null;
  return (
    <View style={hs.actions}>
      {list.map((a) => (
        <Tap key={a.label} onPress={a.go || (() => openPath(a.path, a.label))} scale={0.92} style={hs.action} accessibilityRole="button" accessibilityLabel={a.label}>
          <View style={[hs.actionIcon, { backgroundColor: a.bg }]}><Ionicons name={a.icon} size={22} color={a.color} /></View>
          <Text style={hs.actionText} numberOfLines={1}>{a.label}</Text>
        </Tap>
      ))}
    </View>
  );
}

/** This month at a glance: a stacked bar of present, late, leave and absent days. */
function MonthGlance({ month }) {
  const sum = month?.summary;
  if (!sum) return null;
  const parts = [
    ["Present", Number(sum.present || 0), C.accent],
    ["Late", Number(sum.late || 0) + Number(sum.halfDay || 0), "#d99a1e"],
    ["Leave", Number(sum.leave || 0), C.blue],
    ["Absent", Number(sum.absent || 0), C.red],
  ];
  const total = parts.reduce((n, p) => n + p[1], 0);
  const worked = parts[0][1] + parts[1][1];
  const rate = total ? Math.round((worked / total) * 100) : 0;
  const now = new Date();
  return (
    <Card title={`${monthName(now.getFullYear(), now.getMonth() + 1)} so far`} right={<Link path="/app/ess/attendance" title="My attendance" label="Details" />}>
      <View style={{ flexDirection: "row", alignItems: "flex-end", marginBottom: 10 }}>
        <Text style={{ fontSize: 34, fontWeight: "800", color: C.ink, letterSpacing: -0.5 }}>{rate}%</Text>
        <Text style={[s.muted, { marginLeft: 8, marginBottom: 6 }]}>{total ? `at work on ${plural(worked, "day")} of ${total}` : "nothing recorded yet"}</Text>
      </View>
      <View style={hs.bar}>
        {total === 0 ? <View style={{ flex: 1, backgroundColor: C.line }} /> : parts.filter((p) => p[1] > 0).map((p) => (
          <View key={p[0]} style={{ flex: p[1], backgroundColor: p[2] }} />
        ))}
      </View>
      <View style={{ flexDirection: "row", flexWrap: "wrap", marginTop: 10 }}>
        {parts.map((p) => (
          <View key={p[0]} style={{ flexDirection: "row", alignItems: "center", marginRight: 14, marginTop: 4 }}>
            <View style={{ width: 9, height: 9, borderRadius: 5, backgroundColor: p[2], marginRight: 6 }} />
            <Text style={{ color: C.ink, fontSize: 13.5 }}><Text style={{ fontWeight: "800" }}>{p[1]}</Text> {p[0].toLowerCase()}</Text>
          </View>
        ))}
      </View>
      {Number(sum.lopDays) > 0 && <Text style={[s.muted, { marginTop: 8, color: C.red }]}>{plural(sum.lopDays, "unpaid day")} this month.</Text>}
    </Card>
  );
}

/** Each leave type as a meter: how much is left out of what was given. */
function LeaveMeters({ ess }) {
  const list = ess.balances || [];
  return (
    <Card title="Leave left" right={<Link path="/app/ess/leave" title="My leave" />}>
      {list.length === 0 ? <Empty text="No leave allocated yet." /> : list.map((b, i) => {
        const given = Number(b.allocated || 0) + Number(b.carriedForward || 0);
        const left = Number(b.available || 0);
        const pct = given > 0 ? Math.max(0, Math.min(1, left / given)) : 0;
        return (
          <View key={b.leaveBalanceId || b.leaveTypeId || i} style={{ marginTop: i ? 12 : 0 }}>
            <View style={{ flexDirection: "row", justifyContent: "space-between", marginBottom: 6 }}>
              <Text style={[s.body, { fontWeight: "600", flex: 1 }]} numberOfLines={1}>{b.leaveTypeName}</Text>
              <Text style={{ color: C.ink, fontWeight: "800" }}>{left}<Text style={s.muted}>{given ? ` of ${given}` : ""}</Text></Text>
            </View>
            <View style={hs.meter}><View style={[hs.meterFill, { width: `${pct * 100}%`, backgroundColor: pct < 0.25 ? "#d99a1e" : C.accent }]} /></View>
          </View>
        );
      })}
      {ess.pendingRequests > 0 && (
        <View style={hs.note}><Ionicons name="time-outline" size={16} color={C.amber} /><Text style={[s.body, { marginLeft: 6, color: C.amber, flex: 1 }]}>{plural(ess.pendingRequests, "request")} waiting for approval</Text></View>
      )}
    </Card>
  );
}

/** The latest payslip as a dark card with the net pay. */
function LastPayslip({ p }) {
  const { can } = useSession();
  if (!p) return null;
  const open = can("/app/ess/payslips");
  return (
    <Tap disabled={!open} onPress={() => router.push(`/payslip/${p.payslipId}`)} style={{ marginBottom: 14 }} accessibilityRole="button">
      <LinearGradient colors={["#0b2e26", "#145040"]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={hs.pay}>
        <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
          <Text style={{ color: "#a9c7bb", fontSize: 13.5 }}>Last payslip, {monthName(p.year, p.month)}</Text>
          <Ionicons name="wallet" size={20} color={C.gold} />
        </View>
        <Text style={{ color: "#fff", fontSize: 30, fontWeight: "800", marginTop: 6, letterSpacing: -0.5 }}>{money(p.net)}</Text>
        <Text style={{ color: "#cfe3db", fontSize: 13.5, marginTop: 2 }}>Net pay. Gross {money(p.gross)}, deductions {money(p.totalDeductions)}</Text>
        {open && <Text style={{ color: C.gold, fontWeight: "700", marginTop: 10 }}>Open payslip</Text>}
      </LinearGradient>
    </Tap>
  );
}

/** Holidays coming up, as date cards you can scroll sideways. */
function Holidays({ list }) {
  if (!list?.length) return null;
  const M = ["JAN", "FEB", "MAR", "APR", "MAY", "JUN", "JUL", "AUG", "SEP", "OCT", "NOV", "DEC"];
  return (
    <>
      <Heading>Holidays coming up</Heading>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -16, marginBottom: 14 }} contentContainerStyle={{ paddingHorizontal: 16, gap: 10 }}>
        {list.map((h, i) => {
          const d = fromIso(h.holidayDate);
          return (
            <View key={i} style={hs.holiday}>
              <View style={hs.holidayDate}>
                <Text style={{ color: "#8a6a28", fontSize: 11, fontWeight: "800" }}>{M[d.getMonth()]}</Text>
                <Text style={{ color: C.ink, fontSize: 20, fontWeight: "800", marginTop: -2 }}>{d.getDate()}</Text>
              </View>
              <View style={{ flex: 1, marginLeft: 10 }}>
                <Text style={[s.body, { fontWeight: "700" }]} numberOfLines={2}>{h.holidayName}</Text>
                <Text style={s.muted}>{d.toLocaleDateString("en-IN", { weekday: "long" })}</Text>
              </View>
            </View>
          );
        })}
      </ScrollView>
    </>
  );
}

/** Length of today's shift in minutes, or 0 when unknown (used as a soft guide for the week bar). */
function shiftMinutes(today) {
  const toMin = (t) => { const [h, m] = String(t || "").split(":").map(Number); return Number.isFinite(h) ? h * 60 + (m || 0) : null; };
  const a = toMin(today?.shiftStart), b = toMin(today?.shiftEnd);
  if (a === null || b === null) return 0;
  return b > a ? b - a : b + 1440 - a;
}

/** Hours this week (bar), leave left and the next holiday, side by side. */
function WeekGlance({ ess }) {
  const { isEmployee } = useRole();
  const worked = Number(ess.hoursThisWeek || 0);
  const goal = (shiftMinutes(ess.today) || 540) * 5;
  const pct = Math.max(0, Math.min(1, worked / goal));
  const left = (ess.balances || []).reduce((n, b) => n + Number(b.available || 0), 0);
  const next = ess.nextHoliday;
  const nextLabel = next ? (Number(next.daysAway) === 0 ? "Today" : Number(next.daysAway) === 1 ? "Tomorrow" : `In ${next.daysAway} days`) : "";
  const goLeave = () => (isEmployee ? router.navigate("/(tabs)/leave") : router.push("/my-leave"));
  return (
    <View style={{ flexDirection: "row", gap: 10, marginBottom: 14 }}>
      <View style={[hs.mini, { flex: 1.25 }]}>
        <Text style={s.muted}>This week</Text>
        <Text style={hs.miniValue}>{formatMinutes(worked)}</Text>
        <View style={[hs.meter, { marginTop: 8 }]}><View style={[hs.meterFill, { width: `${pct * 100}%`, backgroundColor: C.accent }]} /></View>
        <Text style={[s.muted, { fontSize: 12, marginTop: 4 }]}>of about {Math.round(goal / 60)}h</Text>
      </View>
      <Tap onPress={goLeave} style={[hs.mini, { flex: 1 }]} accessibilityRole="button" accessibilityLabel={`Leave left, ${left} days`}>
        <Text style={s.muted}>Leave left</Text>
        <Text style={hs.miniValue}>{Math.round(left * 10) / 10}</Text>
        <Text style={[s.muted, { fontSize: 12 }]}>{left === 1 ? "day" : "days"}</Text>
      </Tap>
      <Tap onPress={isEmployee ? () => router.navigate("/(tabs)/holidays") : undefined} disabled={!isEmployee || !next} style={[hs.mini, { flex: 1 }]}
        accessibilityRole={isEmployee ? "button" : undefined} accessibilityLabel={next ? `Next holiday, ${next.holidayName}` : "No holiday coming"}>
        <Text style={s.muted}>Next holiday</Text>
        {next ? (
          <>
            <Text style={hs.miniValue}>{formatDate(next.holidayDate).replace(/ \d{4}$/, "")}</Text>
            <Text style={[s.muted, { fontSize: 12 }]} numberOfLines={1}>{nextLabel} · {next.holidayName}</Text>
          </>
        ) : <Text style={[s.muted, { marginTop: 6 }]}>None soon</Text>}
      </Tap>
    </View>
  );
}

/** My own requests that are still waiting: leave and attendance corrections. */
function Waiting({ ess }) {
  const { isEmployee } = useRole();
  const leave = Number(ess.pendingRequests || 0);
  const fixes = Number(ess.pendingCorrections || 0);
  if (!leave && !fixes) return null;
  const rows = [
    leave > 0 && { key: "l", icon: "airplane-outline", text: `${plural(leave, "leave request")} waiting`, go: () => (isEmployee ? router.navigate("/(tabs)/leave") : router.push("/my-leave")) },
    fixes > 0 && { key: "c", icon: "create-outline", text: `${plural(fixes, "attendance correction")} waiting`, go: () => (isEmployee ? router.navigate("/(tabs)/attendance") : router.push("/my-attendance")) },
  ].filter(Boolean);
  return (
    <Card title="Waiting for approval">
      {rows.map((r, i) => (
        <Tap key={r.key} onPress={r.go} accessibilityRole="button" style={{ flexDirection: "row", alignItems: "center", paddingVertical: 8, borderTopWidth: i ? 1 : 0, borderTopColor: C.line }}>
          <View style={[hs.bannerIcon, { width: 30, height: 30 }]}><Ionicons name={r.icon} size={16} color="#fff" /></View>
          <Text style={[s.body, { flex: 1, marginLeft: 10, color: C.amber, fontWeight: "600" }]}>{r.text}</Text>
          <Ionicons name="chevron-forward" size={18} color={C.ink2} />
        </Tap>
      ))}
    </Card>
  );
}

/** The person's own day: shortcuts, check in, the month, leave, pay, holidays and recent requests. */
function MyDay({ ess, month }) {
  const { can } = useSession();
  return (
    <>
      <QuickActions isManager={ess.isManager} />
      {ess.teamPending > 0 && can("/app/ess/approvals") && (
        <Tap onPress={() => openPath("/app/ess/approvals", "My team")} style={hs.banner} accessibilityRole="button">
          <View style={{ flexDirection: "row", alignItems: "center" }}>
            <View style={hs.bannerIcon}><Ionicons name="checkmark-done" size={18} color="#fff" /></View>
            <Text style={[s.body, { flex: 1, marginLeft: 10, fontWeight: "700", color: C.amber }]}>{plural(ess.teamPending, "leave request")} waiting for you</Text>
            <Ionicons name="chevron-forward" size={18} color={C.amber} />
          </View>
        </Tap>
      )}
      <TodayCard today={ess.today} />
      <WeekGlance ess={ess} />
      <Waiting ess={ess} />
      <MonthGlance month={month} />
      <LastPayslip p={ess.lastPayslip} />
      <LeaveMeters ess={ess} />
      <Holidays list={ess.upcomingHolidays} />
      {(ess.recentRequests || []).length > 0 && (
        <Card title="Recent leave requests" right={<Link path="/app/ess/leave" title="My leave" />}>
          {ess.recentRequests.slice(0, 3).map((r, i) => {
            const [label, tone] = STATUS[r.status] || [r.status, "gray"];
            return (
              <View key={r.leaveRequestId} style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", paddingVertical: 10, borderTopWidth: i ? 1 : 0, borderTopColor: C.line }}>
                <View style={{ flex: 1, paddingRight: 10 }}>
                  <Text style={[s.body, { fontWeight: "600" }]}>{r.leaveTypeName}</Text>
                  <Text style={s.muted}>{formatRange(r.fromDate, r.toDate)}</Text>
                </View>
                <Badge label={label} tone={tone} />
              </View>
            );
          })}
        </Card>
      )}
    </>
  );
}

const hs = StyleSheet.create({
  heroBtn: { width: 44, height: 44, borderRadius: 22, backgroundColor: "rgba(255,255,255,0.12)", alignItems: "center", justifyContent: "center" },
  mini: { backgroundColor: C.card, borderRadius: 16, padding: 12, borderWidth: 1, borderColor: C.line },
  miniValue: { fontSize: 19, fontWeight: "800", color: C.ink, marginTop: 4, letterSpacing: -0.3 },
  actions: { flexDirection: "row", flexWrap: "wrap", backgroundColor: C.card, borderRadius: 20, paddingVertical: 12, paddingHorizontal: 4, marginBottom: 14, elevation: 4, shadowColor: "#0b2e26", shadowOpacity: 0.1, shadowRadius: 14, shadowOffset: { width: 0, height: 6 } },
  action: { width: "25%", alignItems: "center", paddingVertical: 6 },
  actionIcon: { width: 50, height: 50, borderRadius: 16, alignItems: "center", justifyContent: "center", marginBottom: 6 },
  actionText: { fontSize: 12.5, fontWeight: "600", color: C.ink },
  banner: { backgroundColor: C.amberSoft, borderRadius: 16, padding: 12, marginBottom: 14, borderWidth: 1, borderColor: "#f3d9a8" },
  bannerIcon: { width: 32, height: 32, borderRadius: 10, backgroundColor: "#d99a1e", alignItems: "center", justifyContent: "center" },
  bar: { flexDirection: "row", height: 12, borderRadius: 6, overflow: "hidden", gap: 2, backgroundColor: C.card },
  meter: { height: 8, borderRadius: 4, backgroundColor: C.graySoft, overflow: "hidden" },
  meterFill: { height: 8, borderRadius: 4 },
  note: { flexDirection: "row", alignItems: "center", marginTop: 12, backgroundColor: C.amberSoft, borderRadius: 10, padding: 8 },
  pay: { borderRadius: 20, padding: 18 },
  holiday: { width: 210, flexDirection: "row", alignItems: "center", backgroundColor: C.card, borderRadius: 16, padding: 12, borderWidth: 1, borderColor: C.line },
  holidayDate: { width: 48, height: 52, borderRadius: 12, backgroundColor: C.goldSoft, alignItems: "center", justifyContent: "center" },
});

function TeamSummary({ team }) {
  const list = team.team || [];
  const inToday = list.filter((t) => ["Present", "Late", "HalfDay"].includes(t.status)).length;
  const onLeave = list.filter((t) => t.status === "Leave").length;
  return (
    <>
      <Heading>My team</Heading>
      <Tiles items={[
        { label: "In my team", value: list.length, path: "/app/ess/approvals", title: "My team" },
        { label: "In today", value: inToday, path: "/app/ess/approvals", title: "My team" },
        { label: "On leave", value: onLeave, path: "/app/ess/approvals", title: "My team" },
        { label: "Waiting for me", value: team.pendingTotal || 0, tone: team.pendingTotal ? C.amber : undefined, path: "/app/ess/approvals", title: "My team" },
      ]} />
    </>
  );
}

function CompanySummary({ hr }) {
  const t = hr.today || {};
  const inToday = (t.present || 0) + (t.late || 0) + (t.halfDay || 0);
  const lastPay = (hr.payrollTrend || []).slice(-1)[0];
  return (
    <>
      <Tiles items={[
        { label: "Active employees", value: hr.headcount?.active, hint: hr.headcount?.newThisMonth ? `${hr.headcount.newThisMonth} new this month` : "", path: "/app/EmployeeMaster", title: "Employees" },
        { label: "In today", value: inToday, hint: t.onLeave ? `${t.onLeave} on leave` : "", path: "/app/attendance/daily", title: "Daily attendance" },
        { label: "Not marked", value: t.notMarked, hint: t.absent ? `${t.absent} absent` : "", tone: t.notMarked ? C.amber : undefined, path: "/app/attendance/daily", title: "Daily attendance" },
        { label: "Leave waiting", value: hr.pendingLeaveRequests, hint: hr.pendingEncashments ? `${hr.pendingEncashments} encashments` : "", tone: hr.pendingLeaveRequests ? C.amber : undefined, path: "/app/leave/requests", title: "Leave requests" },
      ]} />
      {lastPay && (
        <Card title="Last payroll" right={<Link path="/app/payroll/runs" title="Run payroll" />}>
          <Text style={{ fontSize: 22, fontWeight: "700", color: C.ink }}>{money(lastPay.totalNet)}</Text>
          <Text style={s.muted}>{monthName(lastPay.year, lastPay.month)}, {lastPay.status}</Text>
        </Card>
      )}
      {(hr.upcomingBirthdays || []).length > 0 && (
        <Card title="Birthdays coming up">
          {hr.upcomingBirthdays.slice(0, 5).map((b, i) => <Text key={i} style={[s.body, { paddingVertical: 4 }]}>{b.fullName} <Text style={s.muted}>· {formatDate(b.date)}</Text></Text>)}
        </Card>
      )}
      {(hr.upcomingHolidays || []).length > 0 && (
        <Card title="Holidays coming up">
          {hr.upcomingHolidays.slice(0, 4).map((h, i) => <Text key={i} style={[s.body, { paddingVertical: 4 }]}>{h.holidayName} <Text style={s.muted}>· {formatDate(h.holidayDate)}</Text></Text>)}
        </Card>
      )}
      {(hr.departmentHeadcount || []).length > 0 && (
        <Card title="People by department">
          {hr.departmentHeadcount.map((d, i) => (
            <View key={i} style={{ flexDirection: "row", justifyContent: "space-between", paddingVertical: 5 }}>
              <Text style={s.body}>{d.departmentName || "No department"}</Text>
              <Text style={[s.body, { fontWeight: "700" }]}>{d.count}</Text>
            </View>
          ))}
        </Card>
      )}
    </>
  );
}

function PlatformSummary({ dash, tenants }) {
  const live = (tenants || []).filter((t) => !t.isDeleted);
  const now = new Date();
  const newThisMonth = live.filter((t) => { const d = new Date(t.createdOn); return d.getFullYear() === now.getFullYear() && d.getMonth() === now.getMonth(); }).length;
  const trial = live.filter((t) => t.isActive && t.isTrial).length;
  const newest = [...live].sort((a, b) => new Date(b.createdOn) - new Date(a.createdOn)).slice(0, 6);
  return (
    <>
      <Tiles items={[
        { label: "Companies", value: dash?.totalTenants, hint: dash ? `${dash.activeTenants} active` : "", path: "/app/superadmin/tenants/create", title: "Tenants" },
        { label: "Users", value: dash?.totalUsers, hint: dash ? `${dash.activeUsers} active` : "", path: "/app/superadmin/User", title: "User list" },
        { label: "On trial", value: trial, path: "/app/superadmin/subscriptions", title: "Subscriptions" },
        { label: "New this month", value: newThisMonth, path: "/app/superadmin/tenants/create", title: "Tenants" },
      ]} />
      {newest.length > 0 && (
        <Card title="Newest companies">
          {newest.map((t) => (
            <View key={t.tenantId} style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", paddingVertical: 7 }}>
              <View style={{ flex: 1, paddingRight: 10 }}>
                <Text style={s.body} numberOfLines={1}>{t.displayName || t.companyName}</Text>
                <Text style={s.muted}>{t.planType || "No plan"} · {formatDate(t.createdOn)}</Text>
              </View>
              <Badge label={!t.isActive ? "Inactive" : t.isTrial ? "Trial" : "Active"} tone={!t.isActive ? "gray" : t.isTrial ? "amber" : "green"} />
            </View>
          ))}
        </Card>
      )}
      {(dash?.activities || []).length > 0 && (
        <Card title="Recent activity">
          {dash.activities.slice(0, 6).map((a, i) => (
            <View key={i} style={{ paddingVertical: 6 }}>
              <Text style={s.body}>{a.title}</Text>
              {!!a.description && <Text style={s.muted}>{a.description}</Text>}
            </View>
          ))}
        </Card>
      )}
    </>
  );
}

/** "2026-12-21T13:22:18" (company time, no zone) → a Date with those numbers; the phone clock when missing. */
function companyNow(serverNow) {
  const m = String(serverNow || "").match(/^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/);
  return m ? new Date(+m[1], +m[2] - 1, +m[3], +m[4], +m[5]) : new Date();
}

/** The employee dashboard, or null when this login is not linked to an employee. */
const essOrNull = () => api.dashboard().catch((e) => { if (e instanceof ApiError && (e.status === 404 || e.status === 403)) return null; throw e; });

/** This month's attendance for the bar on Home; missing data only hides the bar. */
const thisMonth = () => { const d = new Date(); return api.month(d.getFullYear(), d.getMonth() + 1).catch(() => null); };

export default function Home() {
  const { user } = useSession();
  const { role, isEmployee } = useRole();
  const { data, error, loading, reload } = useLoad(async () => {
    const unread = api.unreadCount().then((u) => u?.unreadCount || 0).catch(() => 0);
    if (role === 1) {
      const [dash, tenants] = await Promise.all([get("/Dashboard/dashboard").then((r) => r?.data ?? r), get("/Tenant").then((r) => r?.data ?? []).catch(() => [])]);
      return { dash, tenants, unread: await unread };
    }
    if (role === 2 || role === 3) {
      const [hr, ess, month] = await Promise.all([get("/HrDashboard/summary"), essOrNull(), thisMonth()]);
      return { hr, ess, month, unread: await unread };
    }
    const [ess, team, month] = await Promise.all([api.dashboard(), role === 5 ? api.team().catch(() => null) : null, thisMonth()]);
    return { ess, team, month, unread: await unread };
  }, [role]);


  // Greeting and date by company time (the server's clock in today's attendance); the phone clock only as a fallback.
  const now = companyNow(data?.ess?.today?.serverNow);
  const hour = now.getHours();
  const hello = hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening";
  const first = (data?.ess?.employee?.fullName || user?.name || "").split(" ")[0];
  const emp = data?.ess?.employee;
  const company = role === 2 || role === 3;

  return (
    <Screen onRefresh={reload} refreshing={loading && !!data}
      header={<Hero hello={hello} first={first} unread={data?.unread || 0} now={now} employee={isEmployee}
        photoUrl={data?.ess?.photoUrl} name={emp?.fullName || user?.name}
        line={emp ? [emp.designationName, emp.departmentName].filter(Boolean).join(", ") : role === 1 ? "Platform overview" : company ? "Company overview" : ""} />}>
      <View style={{ marginTop: -40 }} />
      {!!error && <ErrorBox message={error} onRetry={reload} />}
      {loading && !data && <Loading />}
      {data && role === 1 && <PlatformSummary dash={data.dash} tenants={data.tenants} />}
      {data && company && (
        <>
          <CompanySummary hr={data.hr} />
          {data.ess && <><Heading>My day</Heading><MyDay ess={data.ess} month={data.month} /></>}
        </>
      )}
      {data && role !== 1 && !company && (
        <>
          <MyDay ess={data.ess} month={data.month} />
          {data.team && <TeamSummary team={data.team} />}
        </>
      )}
    </Screen>
  );
}
