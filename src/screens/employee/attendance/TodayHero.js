import React, { useEffect, useRef, useState } from "react";
import { ActivityIndicator, Animated, Easing, StyleSheet, Text, View } from "react-native";
import { router } from "expo-router";
import { LinearGradient } from "expo-linear-gradient";
import { Ionicons } from "@expo/vector-icons";
import { Badge, C, ErrorBox, GRADIENT, GOLD, s, Tap } from "../../../components/ui";
import { clockText, dayLabel, hhmm, hoursText, isoDay, liveMinutes, liveSeconds, useServerClock, wallDate } from "./util";
import { findPosition, punchRules, sendPunch } from "./punch";
import { GreetingTop, HeroButton } from "../../../components/GreetingHero";
import ConfirmDialog from "../../../components/ConfirmDialog";
import ProgressRing from "../../../components/ProgressRing";

const pad = (n) => String(n).padStart(2, "0");
const WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const shadow = { shadowColor: "#0b2e26", shadowOpacity: 0.08, shadowRadius: 12, shadowOffset: { width: 0, height: 4 }, elevation: 3 };

/** Shift length in minutes from "09:00"–"18:00" (over midnight works too); 9 hours when unknown. */
function shiftMinutes(today) {
  const a = hhmm(today?.shiftStart), b = hhmm(today?.shiftEnd);
  if (a === "—" || b === "—") return 540;
  const m = (x) => Number(x.slice(0, 2)) * 60 + Number(x.slice(3, 5));
  let d = m(b) - m(a);
  if (d <= 0) d += 1440;
  return d > 0 ? d : 540;
}

/**
 * Top of the Attendance screen: the company-time clock, today's status, the big Check in / Check out
 * button, running hours and today's sessions. Face and location are asked only when the company needs them.
 */
export default function TodayHero({ today, error, onReload, onExport, title, topInset = 0, greeting }) {
  const now = useServerClock(today?.serverNow);
  const [busy, setBusy] = useState("");
  const [problem, setProblem] = useState("");
  const [confirmOut, setConfirmOut] = useState(false);

  const rules = punchRules(today);
  const sessions = today?.sessions || [];
  const open = today?.openSession || null;
  const onLeave = today?.status === "Leave";
  const done = !open && !rules.multipleSessions && sessions.length > 0;
  const needEnroll = rules.faceRequired && today && !today.faceEnrolled;
  const worked = liveMinutes(today, now);
  const workedSecs = liveSeconds(today, now);
  const sinceOpen = wallDate(today?.runningSince || open?.checkIn);
  const sessionSecs = sinceOpen ? Math.max(0, (now - sinceOpen) / 1000) : 0;
  const todayIso = isoDay(today?.serverNow) || isoDay(today?.date);
  const shift = shiftMinutes(today);
  const progress = Math.min(1, worked / shift);
  const pct = Math.round(progress * 100);
  const left = Math.max(0, shift - worked);

  const punch = async (kind) => {
    setProblem("");
    if (rules.faceRequired) { router.push({ pathname: "/checkin", params: { mode: kind } }); return; }
    setBusy(kind);
    try {
      const pos = await findPosition(today);
      await sendPunch(kind, pos || {});
      onReload?.();
    } catch (e) {
      setProblem(e.message || "Something went wrong. Please try again.");
      if (e.status === 409) onReload?.(); // the server state changed, e.g. a missed check-out was closed
    } finally { setBusy(""); }
  };

  const press = () => {
    if (!today || busy) return;
    if (needEnroll) { router.push({ pathname: "/checkin", params: { mode: "enroll" } }); return; }
    if (open) setConfirmOut(true);
    else punch("in");
  };

  let pill = ["Not checked in yet", C.graySoft, C.gray];
  if (open) pill = [`Checked in since ${hhmm(open.checkIn)}`, C.greenSoft, C.accent];
  else if (onLeave) pill = ["On leave today", C.blueSoft, C.blue];
  else if (sessions.length) pill = [done ? "Done for today" : `Checked out at ${hhmm(sessions[sessions.length - 1].checkOut)}`, C.goldSoft, C.goldDeep];

  const canPress = !!today && !onLeave && !done;
  const btn = needEnroll ? ["Set up face", "scan-outline", "Needed once"]
    : open ? ["Check out", "log-out-outline", "Tap to finish"]
      : ["Check in", "log-in-outline", sessions.length ? "Start a new session" : "Start your day"];

  return (
    <View>
      <LinearGradient colors={GRADIENT} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}
        style={{ paddingTop: topInset + 14, paddingHorizontal: 20, paddingBottom: 66, borderBottomLeftRadius: 28, borderBottomRightRadius: 28 }}>
        {/* On the tab: the same greeting header as Home ("Good morning, Deepak"), with Export as a top button. */}
        {greeting ? (
          <GreetingTop {...greeting} extra={onExport ? <HeroButton icon="download-outline" label="Export" onPress={onExport} /> : null} />
        ) : (
        <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", minHeight: 40 }}>
          <Text style={{ color: "#fff", fontSize: 22, fontWeight: "800" }}>{title || ""}</Text>
          {onExport && (
            <Tap onPress={onExport} accessibilityRole="button" accessibilityLabel="Export"
              style={{ flexDirection: "row", alignItems: "center", gap: 6, borderWidth: 1, borderColor: "rgba(212,176,106,0.5)", backgroundColor: "rgba(212,176,106,0.15)", borderRadius: 12, paddingHorizontal: 12, paddingVertical: 8 }}>
              <Ionicons name="download-outline" size={16} color={C.goldLight} />
              <Text style={{ color: C.goldLight, fontWeight: "700", fontSize: 13.5 }}>Export</Text>
            </Tap>
          )}
        </View>
        )}
        <View style={{ marginTop: 14, flexDirection: "row", alignItems: "flex-end", justifyContent: "space-between", gap: 10 }}>
          <View style={{ flexShrink: 1 }}>
            <Text style={{ color: "#fff", fontSize: 40, fontWeight: "800", letterSpacing: -1 }} accessibilityLabel={`Time ${pad(now.getHours())}:${pad(now.getMinutes())}`}>
              {pad(now.getHours())}:{pad(now.getMinutes())}<Text style={{ fontSize: 22, color: C.gold }}>:{pad(now.getSeconds())}</Text>
            </Text>
            {!greeting && <Text style={{ color: "#b9d3c9", fontSize: 13.5 }}>{WEEKDAYS[now.getDay()]}, {now.getDate()} {MONTHS[now.getMonth()]}</Text>}
          </View>
          {!!today?.shiftName && (
            <View style={{ backgroundColor: "rgba(212,176,106,0.18)", borderWidth: 1, borderColor: "rgba(212,176,106,0.5)", borderRadius: 20, paddingHorizontal: 12, paddingVertical: 6, flexShrink: 1 }}>
              <Text style={{ color: C.goldLight, fontSize: 12.5, fontWeight: "600" }} numberOfLines={1}>Shift {hhmm(today.shiftStart)}–{hhmm(today.shiftEnd)}</Text>
            </View>
          )}
        </View>
      </LinearGradient>

      <View style={[s.card, shadow, { marginHorizontal: 16, marginTop: -50, borderRadius: 26, alignItems: "center", paddingTop: 20 }]}>
        {!!error && !today && <View style={{ alignSelf: "stretch" }}><ErrorBox message={error} onRetry={onReload} /></View>}
        {!today && !error && <ActivityIndicator color={C.accent} style={{ marginVertical: 30 }} />}
        {today && (
          <>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 8, backgroundColor: pill[1], borderRadius: 20, paddingHorizontal: 12, paddingVertical: 6 }}>
              <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: pill[2] }} />
              <Text style={{ color: pill[2], fontWeight: "700", fontSize: 13 }}>{pill[0]}</Text>
            </View>

            {canPress ? (
              <View style={{ marginTop: 16, alignItems: "center", justifyContent: "center" }}>
                {open && <Glow />}
                <ProgressRing size={190} stroke={10} value={progress} colors={open ? [GOLD[0], GOLD[2]] : ["#3fb58a", "#145040"]} track={open ? C.goldSoft : "#e8efe9"}>
                <Tap onPress={press} disabled={!!busy} accessibilityRole="button" accessibilityLabel={btn[0]} scale={0.95}>
                  <LinearGradient colors={open ? [GOLD[1], GOLD[2]] : ["#2a8a69", "#0f3b35"]} start={{ x: 0.2, y: 0.1 }} end={{ x: 0.9, y: 1 }}
                    style={{ width: 150, height: 150, borderRadius: 75, alignItems: "center", justifyContent: "center", gap: 4 }}>
                    {busy ? <ActivityIndicator color="#fff" size="large" /> : (
                      <>
                        <Ionicons name={btn[1]} size={30} color={open ? C.brand : C.goldLight} />
                        <Text style={{ color: open ? C.brand : "#fff", fontSize: 19, fontWeight: "800" }}>{btn[0]}</Text>
                        <Text style={{ color: open ? "#3b2c0c" : "#b9d3c9", fontSize: 12 }}>{btn[2]}</Text>
                      </>
                    )}
                  </LinearGradient>
                </Tap>
                </ProgressRing>
                {/* How far into the shift: the ring above fills as the hours go by. */}
                <View style={st.goal}>
                  <Ionicons name={pct >= 100 ? "trophy" : "flag"} size={13} color={pct >= 100 ? C.goldDeep : C.accent} />
                  <Text style={st.goalText}>
                    {pct >= 100 ? "Shift hours complete" : worked > 0 ? `${pct}% of your ${hoursText(shift)} shift · ${hoursText(left)} to go` : `Today's goal: ${hoursText(shift)}`}
                  </Text>
                </View>
              </View>
            ) : (
              <Text style={[s.muted, { marginTop: 16, textAlign: "center" }]}>
                {onLeave ? "You are on leave today." : "You have checked in today. Only one check-in a day is allowed."}
              </Text>
            )}
            {!!problem && <View style={{ alignSelf: "stretch", marginTop: 14 }}><ErrorBox message={problem} /></View>}
            {needEnroll && <Text style={[s.muted, { marginTop: 10, textAlign: "center" }]}>Before your first check-in, take one photo of your face.</Text>}

            {/* Checked in: a live timer that ticks every second. */}
            {open && (
              <View style={st.running} accessibilityLiveRegion="none" accessibilityLabel={`Running, ${clockText(sessionSecs)} in this session`}>
                <LiveDot />
                <Text style={st.runningLabel}>RUNNING</Text>
                <Text style={st.runningClock}>{clockText(sessionSecs)}</Text>
                <Text style={st.runningSince}>since {hhmm(open.checkIn)}</Text>
              </View>
            )}

            <View style={{ flexDirection: "row", alignSelf: "stretch", marginTop: 16, gap: 8 }}>
              <Stat icon="hourglass" value={open ? clockText(workedSecs) : hoursText(worked)} label="Worked today" tint={[C.greenSoft, C.accent]} />
              <Stat icon="layers" value={String(sessions.length)} label="Sessions" tint={[C.blueSoft, C.blue]} />
              <Stat icon="alarm" value={today.lateMinutes ? `${today.lateMinutes}m` : "On time"} label="Late" tint={today.lateMinutes ? [C.amberSoft, C.amber] : [C.goldSoft, C.goldDeep]} />
            </View>
          </>
        )}
      </View>

      {today && (
        <View style={[s.card, shadow, { marginHorizontal: 16, borderRadius: 20 }]}>
          <View style={{ flexDirection: "row", alignItems: "center", marginBottom: 14 }}>
            <View style={st.headIcon}><Ionicons name="time" size={18} color={C.accent} /></View>
            <View style={{ flex: 1, marginLeft: 10 }}>
              <Text style={{ fontSize: 16, fontWeight: "800", color: C.ink }}>Today's sessions</Text>
              <Text style={{ fontSize: 12, color: C.ink2 }}>{dayLabel(today.serverNow || today.date)}</Text>
            </View>
            <View style={st.countPill}><Text style={{ color: C.accent, fontWeight: "800", fontSize: 12.5 }}>{sessionCount(today)}</Text></View>
          </View>
          <Timeline today={today} now={now} todayIso={todayIso} />
        </View>
      )}

      <ConfirmDialog
        visible={confirmOut && !!open}
        icon="log-out-outline"
        title="Check out now?"
        message={sessions.length > 1 || rules.multipleSessions ? "This ends your current session." : "This ends your working day."}
        details={open ? [
          { icon: "log-in-outline", label: "Checked in", value: hhmm(open.checkIn) },
          { icon: "hourglass-outline", label: "Worked", value: hoursText(worked) },
          { icon: "time-outline", label: "Now", value: `${pad(now.getHours())}:${pad(now.getMinutes())}` },
        ] : []}
        confirmLabel="Check out"
        confirmIcon="log-out-outline"
        cancelLabel="Not now"
        onCancel={() => setConfirmOut(false)}
        onConfirm={() => { setConfirmOut(false); punch("out"); }}
      />
    </View>
  );
}

/** A green dot that softly pulses while the timer runs. */
function LiveDot() {
  const a = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const loop = Animated.loop(Animated.sequence([
      Animated.timing(a, { toValue: 1, duration: 900, easing: Easing.out(Easing.quad), useNativeDriver: true }),
      Animated.timing(a, { toValue: 0, duration: 0, useNativeDriver: true }),
    ]));
    loop.start();
    return () => loop.stop();
  }, [a]);
  return (
    <View style={{ width: 12, height: 12, alignItems: "center", justifyContent: "center", marginRight: 8 }}>
      <Animated.View style={{ position: "absolute", width: 12, height: 12, borderRadius: 6, backgroundColor: "#22c55e",
        opacity: a.interpolate({ inputRange: [0, 1], outputRange: [0.5, 0] }), transform: [{ scale: a.interpolate({ inputRange: [0, 1], outputRange: [1, 2.4] }) }] }} />
      <View style={{ width: 9, height: 9, borderRadius: 5, backgroundColor: "#16a34a" }} />
    </View>
  );
}

const st = StyleSheet.create({
  running: { flexDirection: "row", alignItems: "center", alignSelf: "stretch", marginTop: 16, paddingHorizontal: 14, paddingVertical: 10, borderRadius: 16, backgroundColor: "#eaf6ef", borderWidth: 1, borderColor: "rgba(22,163,74,0.25)" },
  runningLabel: { fontSize: 11.5, fontWeight: "800", color: "#15803d", letterSpacing: 1.2 },
  runningClock: { flex: 1, textAlign: "center", fontSize: 24, fontWeight: "800", color: C.brand, letterSpacing: 0.5, fontVariant: ["tabular-nums"] },
  runningSince: { fontSize: 12, color: C.ink2, fontWeight: "600" },
  goal: { flexDirection: "row", alignItems: "center", gap: 6, marginTop: 12, backgroundColor: C.bg, borderRadius: 14, paddingHorizontal: 12, paddingVertical: 6 },
  goalText: { fontSize: 12.5, fontWeight: "700", color: C.ink2, flexShrink: 1 },
  headIcon: { width: 38, height: 38, borderRadius: 12, backgroundColor: C.greenSoft, alignItems: "center", justifyContent: "center" },
  countPill: { minWidth: 30, height: 26, borderRadius: 13, paddingHorizontal: 9, backgroundColor: C.accentSoft, alignItems: "center", justifyContent: "center" },
});

/** A small coloured tile: icon, number, label. */
const Stat = ({ icon, value, label, tint }) => (
  <View style={{ flex: 1, backgroundColor: tint[0], borderRadius: 16, paddingVertical: 11, paddingHorizontal: 8, alignItems: "center" }}>
    <View style={{ width: 30, height: 30, borderRadius: 10, backgroundColor: "rgba(255,255,255,0.75)", alignItems: "center", justifyContent: "center", marginBottom: 6 }}>
      <Ionicons name={icon} size={16} color={tint[1]} />
    </View>
    <Text style={{ fontSize: 16.5, fontWeight: "800", color: tint[1], fontVariant: ["tabular-nums"] }} numberOfLines={1} adjustsFontSizeToFit>{value}</Text>
    <Text style={{ fontSize: 11.5, color: C.ink2, fontWeight: "600", marginTop: 1 }}>{label}</Text>
  </View>
);

/** Sessions shown in the list (the open one counts even before it is saved in `sessions`). */
function sessionCount(today) {
  const list = today.sessions || [];
  const open = today.openSession;
  return list.length + (open && !list.some((x) => x.sessionId === open.sessionId) ? 1 : 0);
}

/** A soft gold halo that breathes behind the ring while checked in. */
function Glow() {
  const a = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const loop = Animated.loop(Animated.sequence([
      Animated.timing(a, { toValue: 1, duration: 1600, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
      Animated.timing(a, { toValue: 0, duration: 1600, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
    ]));
    loop.start();
    return () => loop.stop();
  }, [a]);
  return (
    <Animated.View pointerEvents="none" style={{ position: "absolute", top: 0, width: 190, height: 190, borderRadius: 95, backgroundColor: "rgba(212,176,106,0.28)",
      opacity: a.interpolate({ inputRange: [0, 1], outputRange: [0.35, 0.9] }), transform: [{ scale: a.interpolate({ inputRange: [0, 1], outputRange: [1, 1.09] }) }] }} />
  );
}

/** Today's sessions, oldest first. The open one ticks. */
function Timeline({ today, now, todayIso }) {
  const sessions = today.sessions || [];
  const open = today.openSession;
  const list = open && !sessions.some((x) => x.sessionId === open.sessionId) ? [open, ...sessions] : sessions;
  if (list.length === 0) return <Text style={s.muted}>No check-in yet today.</Text>;
  return list.map((x, i) => {
    const isOpen = !!open && x.sessionId === open.sessionId && !x.checkOut;
    const start = wallDate(x.checkIn);
    const mins = isOpen && start ? Math.max(0, Math.floor((now - start) / 60000)) : x.minutes;
    const other = isoDay(x.attendanceDate) && isoDay(x.attendanceDate) !== todayIso;
    const last = i === list.length - 1;
    return (
      <View key={x.sessionId && !x.legacy ? x.sessionId : `l${i}`} style={{ flexDirection: "row", gap: 12 }}>
        <View style={{ alignItems: "center", width: 14 }}>
          <View style={{ width: 10, height: 10, borderRadius: 5, marginTop: 5, backgroundColor: x.isMissed ? C.red : isOpen ? C.accent : C.goldDeep, ...(isOpen && { borderWidth: 3, borderColor: C.greenSoft, width: 14, height: 14, borderRadius: 7 }) }} />
          {!last && <View style={{ width: 2, flex: 1, backgroundColor: C.line, marginVertical: 2 }} />}
        </View>
        <View style={{ flex: 1, paddingBottom: last ? 0 : 14 }}>
          <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
            <Text style={[s.body, { fontWeight: "600" }]}>{hhmm(x.checkIn)}  →  {isOpen ? "Now" : hhmm(x.checkOut)}</Text>
            <Text style={{ fontWeight: "700", color: isOpen ? C.accent : C.ink }}>{hoursText(mins)}{isOpen ? " running" : ""}</Text>
          </View>
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6, marginTop: 4 }}>
            {other && <Text style={s.muted}>From {dayLabel(x.attendanceDate)}</Text>}
            {x.isMissed && <Badge label="Missed check-out" tone="red" />}
            {x.closeReason === "HR" && <Badge label="Fixed by HR" tone="blue" />}
          </View>
        </View>
      </View>
    );
  });
}
