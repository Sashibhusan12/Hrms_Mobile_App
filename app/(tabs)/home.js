import React from "react";
import { Text, View } from "react-native";
import { router } from "expo-router";
import { LinearGradient } from "expo-linear-gradient";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { api, ApiError, get } from "../../src/lib/api";
import { useSession } from "../../src/lib/session";
import { openPath } from "../../src/lib/menus";
import { formatDate, formatRange, money, monthName, plural, STATUS } from "../../src/lib/format";
import TodayCard from "../../src/components/TodayCard";
import { Badge, C, Card, Empty, ErrorBox, GRADIENT, Loading, Screen, s, useLoad, Tap } from "../../src/components/ui";

/**
 * Home is the dashboard for the person's role, like the website:
 * SuperAdmin → the platform; Admin and HR → the company, plus their own day if their login is an employee;
 * Manager → their day and their team; Employee → their day.
 */

/** The evergreen band at the top of Home: greeting, role line, today's date and the bell. */
function Hero({ hello, first, line, unread }) {
  const insets = useSafeAreaInsets();
  const today = new Date().toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "long" });
  return (
    <LinearGradient colors={GRADIENT} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ paddingTop: insets.top + 14, paddingHorizontal: 20, paddingBottom: 46, borderBottomLeftRadius: 28, borderBottomRightRadius: 28 }}>
      <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 18 }}>
        <View style={{ flexDirection: "row", alignItems: "center" }}>
          <View style={{ width: 34, height: 34, borderRadius: 10, borderWidth: 1.5, borderColor: C.gold, alignItems: "center", justifyContent: "center", marginRight: 10 }}>
            <Text style={{ color: C.gold, fontWeight: "800", fontSize: 13 }}>HR</Text>
          </View>
          <Text style={{ color: "#d8e8e1", fontWeight: "700", letterSpacing: 1.2, fontSize: 13 }}>HR ELITE</Text>
        </View>
        <Bell count={unread} />
      </View>
      <Text style={{ color: "#a9c7bb", fontSize: 13.5, marginBottom: 4 }}>{today}</Text>
      <Text style={{ color: "#fff", fontSize: 27, fontWeight: "800", letterSpacing: -0.4 }}>{hello}{first ? `, ${first}` : ""}</Text>
      {!!line && <Text style={{ color: "#cfe3db", fontSize: 14.5, marginTop: 4 }}>{line}</Text>}
      <View style={{ width: 36, height: 3, borderRadius: 2, backgroundColor: C.gold, marginTop: 14 }} />
    </LinearGradient>
  );
}

function Bell({ count }) {
  return (
    <Tap onPress={() => router.navigate("/alerts")} scale={0.9} style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: "rgba(255,255,255,0.12)", alignItems: "center", justifyContent: "center" }} accessibilityLabel={`Notifications, ${count} unread`}>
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

/** The person's own day: check in, leave left, recent requests. Needs a login linked to an employee. */
function MyDay({ ess }) {
  return (
    <>
      <TodayCard today={ess.today} />
      <Card title="Leave left" right={<Link path="/app/ess/leave" title="My leave" />}>
        {(ess.balances || []).length === 0 ? <Empty text="No leave allocated yet." /> : (
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 10 }}>
            {ess.balances.map((b) => (
              <View key={b.leaveBalanceId || b.leaveTypeId} style={{ width: "47%", backgroundColor: C.bg, borderRadius: 10, padding: 10 }}>
                <Text style={{ fontSize: 22, fontWeight: "700", color: C.ink }}>{Number(b.available)}</Text>
                <Text style={s.muted} numberOfLines={1}>{b.leaveTypeName}</Text>
              </View>
            ))}
          </View>
        )}
        {ess.pendingRequests > 0 && <Text style={[s.muted, { marginTop: 10 }]}>{plural(ess.pendingRequests, "request")} waiting for approval.</Text>}
      </Card>
      {(ess.recentRequests || []).length > 0 && (
        <Card title="Recent leave requests">
          {ess.recentRequests.slice(0, 3).map((r) => {
            const [label, tone] = STATUS[r.status] || [r.status, "gray"];
            return (
              <View key={r.leaveRequestId} style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", paddingVertical: 8 }}>
                <View style={{ flex: 1, paddingRight: 10 }}>
                  <Text style={s.body}>{r.leaveTypeName}</Text>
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

/** The employee dashboard, or null when this login is not linked to an employee. */
const essOrNull = () => api.dashboard().catch((e) => { if (e instanceof ApiError && (e.status === 404 || e.status === 403)) return null; throw e; });

export default function Home() {
  const { user } = useSession();
  const role = Number(user?.role);
  const { data, error, loading, reload } = useLoad(async () => {
    const unread = api.unreadCount().then((u) => u?.unreadCount || 0).catch(() => 0);
    if (role === 1) {
      const [dash, tenants] = await Promise.all([get("/Dashboard/dashboard").then((r) => r?.data ?? r), get("/Tenant").then((r) => r?.data ?? []).catch(() => [])]);
      return { dash, tenants, unread: await unread };
    }
    if (role === 2 || role === 3) {
      const [hr, ess] = await Promise.all([get("/HrDashboard/summary"), essOrNull()]);
      return { hr, ess, unread: await unread };
    }
    const [ess, team] = await Promise.all([api.dashboard(), role === 5 ? api.team().catch(() => null) : null]);
    return { ess, team, unread: await unread };
  }, [role]);


  const hour = new Date().getHours();
  const hello = hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening";
  const first = (data?.ess?.employee?.fullName || user?.name || "").split(" ")[0];
  const emp = data?.ess?.employee;
  const company = role === 2 || role === 3;

  return (
    <Screen onRefresh={reload} refreshing={loading && !!data}
      header={<Hero hello={hello} first={first} unread={data?.unread || 0}
        line={emp ? [emp.designationName, emp.departmentName].filter(Boolean).join(", ") : role === 1 ? "Platform overview" : company ? "Company overview" : ""} />}>
      <View style={{ marginTop: -40 }} />
      {!!error && <ErrorBox message={error} onRetry={reload} />}
      {loading && !data && <Loading />}
      {data && role === 1 && <PlatformSummary dash={data.dash} tenants={data.tenants} />}
      {data && company && (
        <>
          <CompanySummary hr={data.hr} />
          {data.ess && <><Heading>My day</Heading><MyDay ess={data.ess} /></>}
        </>
      )}
      {data && role !== 1 && !company && (
        <>
          <MyDay ess={data.ess} />
          {data.team && <TeamSummary team={data.team} />}
        </>
      )}
    </Screen>
  );
}
