import React, { useCallback, useEffect, useRef, useState } from "react";
import { Text, View } from "react-native";
import { Alert } from "../../../components/AlertHost";
import { router } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { attendanceApi } from "../../../lib/attendanceApi";
import { monthName } from "../../../lib/format";
import { C, Card, ErrorBox, Loading, Screen, Tap, useLoad } from "../../../components/ui";
import { Chips } from "../../../components/kit";
import TodayHero from "./TodayHero";
import { companyNow, greetingFor } from "../../../components/GreetingHero";
import { api } from "../../../lib/api";
import { useSession } from "../../../lib/session";
import { openPath } from "../../../lib/menus";
import { Dialog } from "../../../components/ConfirmDialog";
import MonthYearSheet from "./MonthYearSheet";
import { MonthCalendar, MonthChips } from "./MonthView";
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
        <Tap onPress={() => router.push("/attendance-review")} accessibilityRole="button" scale={0.98}
          style={{ flexDirection: "row", alignItems: "center", gap: 12, backgroundColor: C.goldSoft, borderRadius: 16, padding: 14, marginBottom: 14 }}>
          <Ionicons name="checkmark-done-outline" size={22} color={C.goldDeep} />
          <View style={{ flex: 1 }}>
            <Text style={{ fontWeight: "800", color: C.ink, fontSize: 15 }}>Review attendance</Text>
            <Text style={{ fontSize: 13, color: C.ink2 }}>Correction requests and missed check-outs</Text>
          </View>
          <Ionicons name="chevron-forward" size={18} color={C.goldDeep} />
        </Tap>
      )}

      <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 12 }}>
        <Tap onPress={() => move(-1)} disabled={atMin} hitSlop={10} accessibilityLabel="Previous month" style={[navBtn, atMin && { opacity: 0.35 }]}><Ionicons name="chevron-back" size={22} color={C.brand} /></Tap>
        {/* Tap the month to jump to any month or year. */}
        <Tap onPress={() => setJump(true)} hitSlop={6} accessibilityRole="button" accessibilityLabel={`${monthName(ym.y, ym.m)}, choose month and year`}
          style={{ flexDirection: "row", alignItems: "center", paddingHorizontal: 14, paddingVertical: 8, borderRadius: 14, backgroundColor: C.goldSoft, borderWidth: 1, borderColor: "rgba(212,176,106,0.45)" }}>
          <Ionicons name="calendar" size={16} color={C.goldDeep} style={{ marginRight: 7 }} />
          <Text style={{ fontSize: 16.5, fontWeight: "800", color: C.ink }}>{monthName(ym.y, ym.m)}</Text>
          <Ionicons name="chevron-down" size={16} color={C.goldDeep} style={{ marginLeft: 5 }} />
        </Tap>
        <Tap onPress={() => move(1)} disabled={atMax} hitSlop={10} accessibilityLabel="Next month" style={[navBtn, atMax && { opacity: 0.35 }]}><Ionicons name="chevron-forward" size={22} color={C.brand} /></Tap>
      </View>
      {ymKey(ym) !== ymKey(current) && (
        <Tap onPress={() => setYm(current)} hitSlop={6} accessibilityRole="button" style={{ alignSelf: "center", marginTop: -4, marginBottom: 10, flexDirection: "row", alignItems: "center" }}>
          <Ionicons name="return-down-back" size={15} color={C.accent} />
          <Text style={{ color: C.accent, fontWeight: "700", marginLeft: 5 }}>Back to this month</Text>
        </Tap>
      )}

      {!!month.error && <ErrorBox message={month.error} onRetry={month.reload} />}
      {month.loading && !month.data && <Loading />}
      {month.data && <MonthChips month={month.data} />}

      {!futureMonth && <Chips options={[["calendar", "Calendar"], ["list", "List"]]} value={view} onChange={setView} />}
      <Card>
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

const navBtn = { width: 42, height: 42, borderRadius: 21, backgroundColor: C.card, borderWidth: 1, borderColor: C.line, alignItems: "center", justifyContent: "center" };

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
