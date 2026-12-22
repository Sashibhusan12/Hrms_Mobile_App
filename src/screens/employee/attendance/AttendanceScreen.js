import React, { useCallback, useEffect, useRef, useState } from "react";
import { Text, View } from "react-native";
import { Alert } from "../../../components/AlertHost";
import { router } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { attendanceApi } from "../../../lib/attendanceApi";
import { monthName } from "../../../lib/format";
import { LinearGradient } from "expo-linear-gradient";
import { C, Card, ErrorBox, GOLD, GRADIENT, Loading, Screen, Tap, useLoad } from "../../../components/ui";
import TodayHero from "./TodayHero";
import { companyNow, greetingFor } from "../../../components/GreetingHero";
import { api } from "../../../lib/api";
import { useSession } from "../../../lib/session";
import { openPath } from "../../../lib/menus";
import { Dialog } from "../../../components/ConfirmDialog";
import MonthYearSheet from "./MonthYearSheet";
import { cardShadow, MonthCalendar, MonthChips } from "./MonthView";
import HistoryList from "./HistoryList";
import DaySheet from "./DaySheet";
import CorrectionSheet from "./CorrectionSheet";
import MyCorrections from "./MyCorrections";
import ExportSheet from "./ExportSheet";
import { addDays, isoDay, isoOf, useRoleFlags, wallDate } from "./util";

const pad = (n) => String(n).padStart(2, "0");
const lastDay = (y, m) => new Date(y, m, 0).getDate();

/**
 * The employee's attendance: today (check in / out), the month as a calendar or a list,
 * their correction requests, and export. `inTab` = shown as a bottom tab (no header above it).
 */
export default function AttendanceScreen({ inTab = false }) {
  const insets = useSafeAreaInsets();
  const { canReview } = useRoleFlags();
  const phoneNow = new Date();
  const [ym, setYm] = useState({ y: phoneNow.getFullYear(), m: phoneNow.getMonth() + 1 });
  const [view, setView] = useState("calendar");
  const [reloadKey, setReloadKey] = useState(0);
  const [openDay, setOpenDay] = useState(null);
  const [ask, setAsk] = useState(null);
  const [exporting, setExporting] = useState(false);

  const today = useLoad(() => attendanceApi.today(), []);
  // On the tab the header greets the person like Home: photo, name, role line and the bell.
  const { user } = useSession();
  const who = useLoad(async () => {
    if (!inTab) return null;
    const [ess, unread] = await Promise.all([api.dashboard().catch(() => null), api.unreadCount().then((u) => u?.unreadCount || 0).catch(() => 0)]);
    return { ess, unread };
  }, [inTab]);
  const settings = useLoad(() => attendanceApi.settings().catch(() => null), []);
  const month = useLoad(() => attendanceApi.month(ym.y, ym.m), [ym.y, ym.m]);

  // Company time on the server, kept as an offset from the phone clock.
  const offset = useRef(0);
  useEffect(() => {
    const server = wallDate(today.data?.serverNow);
    offset.current = server ? server.getTime() - Date.now() : 0;
  }, [today.data?.serverNow]);
  const getNow = useCallback(() => new Date(Date.now() + offset.current), []);

  const todayIso = isoDay(today.data?.serverNow) || isoDay(today.data?.date) || isoOf(phoneNow);
  const backDays = settings.data?.correctionBackDays;
  const minAsk = backDays !== null && backDays !== undefined ? addDays(todayIso, -Number(backDays)) : "";
  // Any month from 10 years back to the end of next year (future months show the holidays ahead).
  const current = { y: Number(todayIso.slice(0, 4)), m: Number(todayIso.slice(5, 7)) };
  const minYm = { y: current.y - 10, m: 1 };
  const maxYm = { y: current.y + 1, m: 12 };
  const ymKey = (v) => v.y * 12 + v.m;
  const atMin = ymKey(ym) <= ymKey(minYm);
  const atMax = ymKey(ym) >= ymKey(maxYm);
  const from = `${ym.y}-${pad(ym.m)}-01`;
  const futureMonth = from > todayIso;
  const monthEnd = `${ym.y}-${pad(ym.m)}-${pad(lastDay(ym.y, ym.m))}`;
  const to = monthEnd > todayIso ? todayIso : monthEnd;
  const [jump, setJump] = useState(false);
  const [holiday, setHoliday] = useState(null);

  const move = (d) => setYm(({ y, m }) => { const t = new Date(y, m - 1 + d, 1); return { y: t.getFullYear(), m: t.getMonth() + 1 }; });
  // A future month has no attendance list yet: show the calendar there.
  useEffect(() => { if (futureMonth && view === "list") setView("calendar"); }, [futureMonth, view]);
  const reloadAll = () => { today.reload(); month.reload(); settings.reload(); setReloadKey((k) => k + 1); };

  const askBlock = (date) => {
    if (!date) return "";
    if (date > todayIso) return "You cannot ask for a future day.";
    if (minAsk && date < minAsk) return `You can ask only for the last ${backDays} day(s).`;
    return "";
  };

  // Close the day box first, then open the form (two boxes at once can stick on Android).
  const startAsk = (date, sessionId) => {
    setOpenDay(null);
    setTimeout(() => setAsk({ date: date || todayIso, sessionId: sessionId || "" }), 250);
  };

  return (
    <Screen onRefresh={reloadAll} refreshing={today.loading && !!today.data}
      header={<TodayHero today={today.data} error={today.error} onReload={reloadAll} onExport={() => setExporting(true)}
        title={inTab ? "Attendance" : ""} topInset={inTab ? insets.top : 0} greeting={inTab ? greeting(today.data, who.data, user) : null} />}>

      {/* On the tab: company news and meetings, one tap away (Home is not in the employee tab bar). */}
      {inTab && <QuickLinks />}

      {canReview && (
        <Tap onPress={() => router.push("/attendance-review")} accessibilityRole="button" scale={0.98} style={{ marginBottom: 14 }}>
          <LinearGradient colors={[GOLD[0], "#ecd08e"]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}
            style={[{ flexDirection: "row", alignItems: "center", gap: 12, borderRadius: 18, padding: 14, borderWidth: 1, borderColor: "rgba(162,125,52,0.35)" }, cardShadow]}>
            <View style={{ width: 42, height: 42, borderRadius: 14, backgroundColor: "rgba(255,255,255,0.7)", alignItems: "center", justifyContent: "center" }}>
              <Ionicons name="checkmark-done" size={22} color={C.goldDeep} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={{ fontWeight: "800", color: C.brand, fontSize: 15.5 }}>Review attendance</Text>
              <Text style={{ fontSize: 12.5, color: "#5b4a22" }}>Correction requests and missed check-outs</Text>
            </View>
            <View style={{ width: 30, height: 30, borderRadius: 15, backgroundColor: C.brand, alignItems: "center", justifyContent: "center" }}>
              <Ionicons name="chevron-forward" size={16} color={C.goldLight} />
            </View>
          </LinearGradient>
        </Tap>
      )}

      {/* Month bar: ‹ month › on a dark card; tap the month to jump to any month or year. */}
      <LinearGradient colors={GRADIENT} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={[navCard, cardShadow]}>
        <View style={{ flexDirection: "row", alignItems: "center" }}>
          <Tap onPress={() => move(-1)} disabled={atMin} hitSlop={10} accessibilityLabel="Previous month" style={[navBtn, atMin && { opacity: 0.35 }]}><Ionicons name="chevron-back" size={20} color={C.goldLight} /></Tap>
          <Tap onPress={() => setJump(true)} hitSlop={6} accessibilityRole="button" accessibilityLabel={`${monthName(ym.y, ym.m)}, choose month and year`} scale={0.97}
            style={{ flex: 1, alignItems: "center", paddingVertical: 2 }}>
            <View style={{ flexDirection: "row", alignItems: "center" }}>
              <Text style={{ fontSize: 19, fontWeight: "800", color: "#fff" }}>{monthName(ym.y, ym.m)}</Text>
              <Ionicons name="chevron-down" size={16} color={C.gold} style={{ marginLeft: 5 }} />
            </View>
            <Text style={{ fontSize: 11.5, color: "#b9d3c9", marginTop: 1 }}>
              {ymKey(ym) === ymKey(current) ? "This month" : futureMonth ? "Upcoming month" : "Past month"} · tap to change
            </Text>
          </Tap>
          <Tap onPress={() => move(1)} disabled={atMax} hitSlop={10} accessibilityLabel="Next month" style={[navBtn, atMax && { opacity: 0.35 }]}><Ionicons name="chevron-forward" size={20} color={C.goldLight} /></Tap>
        </View>
        <View style={{ height: 3, width: 44, borderRadius: 2, backgroundColor: C.gold, alignSelf: "center", marginTop: 10 }} />
      </LinearGradient>
      {ymKey(ym) !== ymKey(current) && (
        <Tap onPress={() => setYm(current)} hitSlop={6} accessibilityRole="button"
          style={{ alignSelf: "center", marginTop: -8, marginBottom: 12, flexDirection: "row", alignItems: "center", backgroundColor: C.accentSoft, borderRadius: 14, paddingHorizontal: 12, paddingVertical: 6 }}>
          <Ionicons name="return-down-back" size={14} color={C.accent} />
          <Text style={{ color: C.accent, fontWeight: "700", marginLeft: 5, fontSize: 13 }}>Back to this month</Text>
        </Tap>
      )}

      {!!month.error && <ErrorBox message={month.error} onRetry={month.reload} />}
      {month.loading && !month.data && <Loading />}
      {month.data && <MonthChips month={month.data} />}

      <Card style={[cardShadow, { borderRadius: 20 }]}>
        <View style={{ flexDirection: "row", alignItems: "center", marginBottom: 14, gap: 10 }}>
          <View style={{ width: 38, height: 38, borderRadius: 12, backgroundColor: C.goldSoft, alignItems: "center", justifyContent: "center" }}>
            <Ionicons name={view === "calendar" ? "calendar" : "list"} size={18} color={C.goldDeep} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={{ fontSize: 16, fontWeight: "800", color: C.ink }}>{view === "calendar" ? "Calendar" : "Day by day"}</Text>
            <Text style={{ fontSize: 12, color: C.ink2 }}>{futureMonth ? "Holidays ahead" : "Tap a day for details"}</Text>
          </View>
          {!futureMonth && <Segment value={view} onChange={setView} />}
        </View>
        {view === "calendar"
          ? (month.data ? <MonthCalendar month={month.data} todayIso={todayIso} onPick={setOpenDay} onHoliday={setHoliday} /> : null)
          : <HistoryList from={from} to={to} reloadKey={reloadKey} onOpenDay={setOpenDay} />}
      </Card>

      <MyCorrections reloadKey={reloadKey} onAsk={() => startAsk(todayIso)} onChanged={() => setReloadKey((k) => k + 1)} />

      <DaySheet date={openDay} onClose={() => setOpenDay(null)} onAsk={startAsk} askBlock={askBlock(openDay)} />
      <CorrectionSheet start={ask} todayIso={todayIso} getNow={getNow} backDays={backDays} onClose={() => setAsk(null)}
        onSaved={() => { setAsk(null); setReloadKey((k) => k + 1); Alert.alert("Request sent", "HR or your manager will check it."); }} />
      <MonthYearSheet visible={jump} value={ym} min={minYm} max={maxYm} current={current} onPick={setYm} onClose={() => setJump(false)} />
      <Dialog
        visible={!!holiday}
        tone="brand"
        icon="sunny"
        title={holiday?.name || "Holiday"}
        message={holiday ? holidayLine(holiday, todayIso) : ""}
        buttons={[
          { label: "OK", kind: "primary", onPress: () => setHoliday(null) },
          ...(holiday?.past ? [{ label: "View attendance", icon: "calendar-outline", kind: "secondary", onPress: () => { const d = holiday.iso; setHoliday(null); setTimeout(() => setOpenDay(d), 250); } }] : []),
        ]}
        onDismiss={() => setHoliday(null)}
      />
      <ExportSheet visible={exporting} initial={{ from, to }} todayIso={todayIso} onClose={() => setExporting(false)} />
    </Screen>
  );
}

const WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const MONTH_NAMES = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

/** "Friday, 25 December 2026 · Company holiday · In 3 days". */
function holidayLine(h, todayIso) {
  const d = h.date;
  const when = d ? `${WEEKDAYS[d.getDay()]}, ${d.getDate()} ${MONTH_NAMES[d.getMonth()]} ${d.getFullYear()}` : h.iso;
  let rel = "";
  if (todayIso && h.iso) {
    const days = Math.round((new Date(`${h.iso}T00:00:00`) - new Date(`${todayIso}T00:00:00`)) / 86400000);
    rel = days === 0 ? "Today" : days === 1 ? "Tomorrow" : days > 1 ? `In ${days} days` : "";
  }
  return [when, "Company holiday", rel].filter(Boolean).join("\n");
}

const LINKS = [
  { path: "/app/announcements", title: "News", hint: "Company announcements", icon: "megaphone", colors: ["#fdecea", "#b42318"] },
  { path: "/app/meetings", title: "Meetings", hint: "Your schedule", icon: "videocam", colors: ["#fdf1dc", "#b54708"] },
];

/** News and Meetings tiles; each shows only when the person's role may open that page. */
function QuickLinks() {
  const { can } = useSession();
  const list = LINKS.filter((l) => can(l.path));
  if (!list.length) return null;
  return (
    <View style={{ flexDirection: "row", gap: 12, marginBottom: 14 }}>
      {list.map((l) => (
        <Tap key={l.path} onPress={() => openPath(l.path, l.title)} scale={0.96} accessibilityRole="button" accessibilityLabel={l.title}
          style={{ flex: 1, flexDirection: "row", alignItems: "center", backgroundColor: C.card, borderRadius: 18, padding: 12, borderWidth: 1, borderColor: C.line,
            elevation: 3, shadowColor: "#0b2e26", shadowOpacity: 0.08, shadowRadius: 10, shadowOffset: { width: 0, height: 4 } }}>
          <View style={{ width: 42, height: 42, borderRadius: 14, backgroundColor: l.colors[0], alignItems: "center", justifyContent: "center" }}>
            <Ionicons name={l.icon} size={21} color={l.colors[1]} />
          </View>
          <View style={{ flex: 1, marginLeft: 10 }}>
            <Text style={{ fontSize: 15, fontWeight: "800", color: C.ink }} numberOfLines={1}>{l.title}</Text>
            <Text style={{ fontSize: 12, color: C.ink2, marginTop: 1 }} numberOfLines={1}>{l.hint}</Text>
          </View>
          <Ionicons name="chevron-forward" size={16} color={C.ink2} />
        </Tap>
      ))}
    </View>
  );
}

const navBtn = { width: 40, height: 40, borderRadius: 20, backgroundColor: "rgba(255,255,255,0.1)", borderWidth: 1, borderColor: "rgba(212,176,106,0.45)", alignItems: "center", justifyContent: "center" };
const navCard = { borderRadius: 20, paddingHorizontal: 12, paddingTop: 12, paddingBottom: 10, marginBottom: 14 };

/** Calendar / List switch: two icons in a pill, the chosen one raised. */
function Segment({ value, onChange }) {
  const opts = [["calendar", "calendar-outline", "Calendar"], ["list", "list-outline", "List"]];
  return (
    <View style={{ flexDirection: "row", backgroundColor: C.graySoft, borderRadius: 12, padding: 3 }}>
      {opts.map(([k, icon, label]) => {
        const on = value === k;
        return (
          <Tap key={k} onPress={() => onChange(k)} accessibilityRole="button" accessibilityState={{ selected: on }} accessibilityLabel={label} hitSlop={4} scale={0.94}
            style={{ flexDirection: "row", alignItems: "center", gap: 4, paddingHorizontal: 10, paddingVertical: 6, borderRadius: 10, backgroundColor: on ? C.brand : "transparent" }}>
            <Ionicons name={icon} size={15} color={on ? C.goldLight : C.ink2} />
            <Text style={{ fontSize: 12.5, fontWeight: "700", color: on ? "#fff" : C.ink2 }}>{label}</Text>
          </Tap>
        );
      })}
    </View>
  );
}

/** Props for the greeting header (same as Home). */
function greeting(today, who, user) {
  const now = companyNow(today?.serverNow);
  const emp = who?.ess?.employee;
  const name = emp?.fullName || user?.name || "";
  return {
    hello: greetingFor(now), first: name.split(" ")[0], now, employee: true, unread: who?.unread || 0,
    photoUrl: who?.ess?.photoUrl, name, line: emp ? [emp.designationName, emp.departmentName].filter(Boolean).join(", ") : "",
  };
}
