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
  const thisMonth = `${ym.y}-${pad(ym.m)}` === todayIso.slice(0, 7);
  const from = `${ym.y}-${pad(ym.m)}-01`;
  const monthEnd = `${ym.y}-${pad(ym.m)}-${pad(lastDay(ym.y, ym.m))}`;
  const to = monthEnd > todayIso ? todayIso : monthEnd;

  const move = (d) => setYm(({ y, m }) => { const t = new Date(y, m - 1 + d, 1); return { y: t.getFullYear(), m: t.getMonth() + 1 }; });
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
        <Tap onPress={() => move(-1)} hitSlop={10} accessibilityLabel="Previous month" style={navBtn}><Ionicons name="chevron-back" size={22} color={C.brand} /></Tap>
        <Text style={{ fontSize: 17, fontWeight: "800", color: C.ink }}>{monthName(ym.y, ym.m)}</Text>
        <Tap onPress={() => move(1)} disabled={thisMonth} hitSlop={10} accessibilityLabel="Next month" style={[navBtn, thisMonth && { opacity: 0.35 }]}><Ionicons name="chevron-forward" size={22} color={C.brand} /></Tap>
      </View>

      {!!month.error && <ErrorBox message={month.error} onRetry={month.reload} />}
      {month.loading && !month.data && <Loading />}
      {month.data && <MonthChips month={month.data} />}

      <Chips options={[["calendar", "Calendar"], ["list", "List"]]} value={view} onChange={setView} />
      <Card>
        {view === "calendar"
          ? (month.data ? <MonthCalendar month={month.data} todayIso={todayIso} onPick={setOpenDay} /> : null)
          : <HistoryList from={from} to={to} reloadKey={reloadKey} onOpenDay={setOpenDay} />}
      </Card>

      <MyCorrections reloadKey={reloadKey} onAsk={() => startAsk(todayIso)} onChanged={() => setReloadKey((k) => k + 1)} />

      <DaySheet date={openDay} onClose={() => setOpenDay(null)} onAsk={startAsk} askBlock={askBlock(openDay)} />
      <CorrectionSheet start={ask} todayIso={todayIso} getNow={getNow} backDays={backDays} onClose={() => setAsk(null)}
        onSaved={() => { setAsk(null); setReloadKey((k) => k + 1); Alert.alert("Request sent", "HR or your manager will check it."); }} />
      <ExportSheet visible={exporting} initial={{ from, to }} todayIso={todayIso} onClose={() => setExporting(false)} />
    </Screen>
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
