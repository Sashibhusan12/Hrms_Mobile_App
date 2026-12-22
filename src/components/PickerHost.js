import React, { useEffect, useRef, useState } from "react";
import { Animated, Easing, Keyboard, Modal, Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { Ionicons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { C, GRADIENT, Tap } from "./ui";

/**
 * Branded date and time pickers for the whole app. `DateTimePickerAndroid.open(options)` takes the same
 * options as @react-native-community/datetimepicker (value, mode "date" | "time", minimumDate, maximumDate,
 * is24Hour, onChange(event, date) with event.type "set" | "dismissed"), but shows a Staffique bottom sheet.
 * <PickerHost /> is mounted once in app/_layout.js.
 */
let show = null;

export const DateTimePickerAndroid = {
  open(options) { show?.(options); },
  dismiss() { show?.(null); },
};

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const pad = (n) => String(n).padStart(2, "0");
const day = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate());
const sameDay = (a, b) => !!a && !!b && a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
const validDate = (d) => (d instanceof Date && !Number.isNaN(d.getTime()) ? d : null);

export default function PickerHost() {
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  const [req, setReq] = useState(null);
  const reqRef = useRef(null);
  const anim = useRef(new Animated.Value(0)).current;

  const finish = (event, date) => {
    const r = reqRef.current;
    if (!r) return;
    reqRef.current = null;
    Animated.timing(anim, { toValue: 0, duration: 180, easing: Easing.in(Easing.cubic), useNativeDriver: true }).start(() => {
      if (!reqRef.current) setReq(null);
    });
    try { r.onChange?.(event, date); } catch (e) { console.warn(e); }
  };

  useEffect(() => {
    show = (options) => {
      if (!options) { finish({ type: "dismissed" }); return; }
      Keyboard.dismiss(); // like the system picker: the keyboard would cover the sheet
      const next = { ...options, id: Date.now() };
      reqRef.current = next;
      anim.setValue(0);
      setReq(next);
    };
    return () => { show = null; };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // Slide in only once the sheet is on screen (starting earlier can leave it stuck off screen).
  const slideIn = () => Animated.timing(anim, { toValue: 1, duration: 260, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start();
  const shownId = useRef(null);
  useEffect(() => {
    if (!req || shownId.current === req.id) return undefined;
    shownId.current = req.id;
    const frame = requestAnimationFrame(slideIn);
    return () => cancelAnimationFrame(frame);
  }, [req]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!req) return null;
  const value = validDate(req.value) || new Date();
  const cancel = () => finish({ type: "dismissed" });
  const done = (d) => finish({ type: "set", nativeEvent: { timestamp: d.getTime() } }, d);
  const lift = anim.interpolate({ inputRange: [0, 1], outputRange: [height, 0] });

  return (
    <Modal transparent visible animationType="none" statusBarTranslucent onRequestClose={cancel}>
      <Animated.View style={[st.backdrop, { opacity: anim }]}>
        <Pressable style={StyleSheet.absoluteFill} onPress={cancel} accessibilityLabel="Close" />
      </Animated.View>
      <View style={st.bottom} pointerEvents="box-none">
        <Animated.View style={[st.sheet, { maxHeight: height - insets.top - 16, transform: [{ translateY: lift }] }]} accessibilityViewIsModal>
          {/* On a small phone the sheet scrolls instead of being cut off. */}
          <ScrollView bounces={false} showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: Math.max(insets.bottom, 12) + 8 }}>
            {req.mode === "time"
              ? <TimeBody key={req.id} value={value} onCancel={cancel} onDone={done} />
              : <DateBody key={req.id} value={value} min={validDate(req.minimumDate)} max={validDate(req.maximumDate)} onCancel={cancel} onDone={done} />}
          </ScrollView>
        </Animated.View>
      </View>
    </Modal>
  );
}

/* ── Date ─────────────────────────────────────────────────────────── */

function DateBody({ value, min, max, onCancel, onDone }) {
  const lo = min ? day(min) : null;
  const hi = max ? day(max) : null;
  const allowed = (d) => (!lo || d >= lo) && (!hi || d <= hi);
  const clamp = (d) => (lo && d < lo ? lo : hi && d > hi ? hi : d);

  const [sel, setSel] = useState(() => clamp(day(value)));
  const [view, setView] = useState({ y: sel.getFullYear(), m: sel.getMonth() });
  const [months, setMonths] = useState(false); // month & year view
  const today = day(new Date());

  // A month can be chosen when any of its days is inside the allowed range.
  const monthOpen = (y, m) => (!hi || new Date(y, m, 1) <= hi) && (!lo || new Date(y, m + 1, 0) >= lo);
  const step = (n) => setView(({ y, m }) => { const d = new Date(y, m + n, 1); return { y: d.getFullYear(), m: d.getMonth() }; });
  const prevOk = !lo || new Date(view.y, view.m, 0) >= lo;
  const nextOk = !hi || new Date(view.y, view.m + 1, 1) <= hi;

  const first = new Date(view.y, view.m, 1).getDay();
  const count = new Date(view.y, view.m + 1, 0).getDate();
  const cells = Array.from({ length: Math.ceil((first + count) / 7) * 7 }, (_, i) => {
    const n = i - first + 1;
    return n >= 1 && n <= count ? new Date(view.y, view.m, n) : null;
  });
  const rows = [];
  for (let i = 0; i < cells.length; i += 7) rows.push(cells.slice(i, i + 7));

  const pick = (d) => { setSel(d); };
  const goToday = () => { setSel(today); setView({ y: today.getFullYear(), m: today.getMonth() }); setMonths(false); };

  return (
    <>
      <LinearGradient colors={GRADIENT} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={st.head}>
        <Text style={st.headLabel}>SELECT DATE</Text>
        <Text style={st.headBig}>{DAYS[sel.getDay()].slice(0, 3)}, {sel.getDate()} {MONTHS[sel.getMonth()].slice(0, 3)}</Text>
        <Text style={st.headSub}>{sel.getFullYear()}</Text>
      </LinearGradient>

      <View style={st.nav}>
        <NavBtn icon="chevron-back" disabled={months ? !!lo && view.y - 1 < lo.getFullYear() : !prevOk} onPress={() => (months ? setView((v) => ({ ...v, y: v.y - 1 })) : step(-1))} label={months ? "Previous year" : "Previous month"} />
        <Tap onPress={() => setMonths((x) => !x)} hitSlop={4} style={st.navTitle} accessibilityRole="button" accessibilityLabel="Choose month and year">
          <Text style={st.navText}>{months ? view.y : `${MONTHS[view.m]} ${view.y}`}</Text>
          <Ionicons name={months ? "chevron-up" : "chevron-down"} size={16} color={C.goldDeep} style={{ marginLeft: 4 }} />
        </Tap>
        <NavBtn icon="chevron-forward" disabled={months ? !!hi && view.y + 1 > hi.getFullYear() : !nextOk} onPress={() => (months ? setView((v) => ({ ...v, y: v.y + 1 })) : step(1))} label={months ? "Next year" : "Next month"} />
      </View>

      {months ? (
        <View style={st.monthGrid}>
          {MONTHS.map((name, m) => {
            const ok = monthOpen(view.y, m);
            const on = sel.getFullYear() === view.y && sel.getMonth() === m;
            return (
              <Tap key={name} hitSlop={0} disabled={!ok} onPress={() => { setView({ y: view.y, m }); setMonths(false); }} style={st.monthCell} accessibilityRole="button" accessibilityLabel={`${name} ${view.y}`}>
                <View style={[st.monthPill, on && st.monthPillOn, !ok && { opacity: 0.3 }]}>
                  <Text style={[st.monthText, on && { color: "#fff" }]}>{name.slice(0, 3)}</Text>
                </View>
              </Tap>
            );
          })}
        </View>
      ) : (
        <View style={{ paddingHorizontal: 14 }}>
          <View style={st.week}>
            {DAYS.map((d, i) => <Text key={d} style={[st.weekText, (i === 0) && { color: C.red }]}>{d[0]}</Text>)}
          </View>
          {rows.map((r, ri) => (
            <View key={ri} style={st.row}>
              {r.map((d, ci) => {
                if (!d) return <View key={ci} style={st.cell} />;
                const ok = allowed(d);
                const on = sameDay(d, sel);
                const isToday = sameDay(d, today);
                return (
                  <Tap key={ci} hitSlop={0} disabled={!ok} onPress={() => pick(d)} scale={0.88} style={st.cell}
                    accessibilityRole="button" accessibilityState={{ selected: on, disabled: !ok }} accessibilityLabel={`${DAYS[d.getDay()]} ${d.getDate()} ${MONTHS[d.getMonth()]}`}>
                    {on ? (
                      <LinearGradient colors={GRADIENT} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={st.dot}>
                        <Text style={[st.dayText, { color: "#fff", fontWeight: "800" }]}>{d.getDate()}</Text>
                      </LinearGradient>
                    ) : (
                      <View style={[st.dot, isToday && st.todayRing]}>
                        <Text style={[st.dayText, ci === 0 && { color: C.red }, isToday && { color: C.goldDeep, fontWeight: "800" }, !ok && { opacity: 0.28 }]}>{d.getDate()}</Text>
                      </View>
                    )}
                  </Tap>
                );
              })}
            </View>
          ))}
        </View>
      )}

      <View style={st.footer}>
        {allowed(today) && !sameDay(sel, today) ? (
          <Tap onPress={goToday} style={st.todayBtn} accessibilityRole="button">
            <Ionicons name="today-outline" size={16} color={C.brand} />
            <Text style={st.todayText}>Today</Text>
          </Tap>
        ) : <View style={{ flex: 0.6 }} />}
        <Tap onPress={onCancel} style={st.cancelBtn} accessibilityRole="button"><Text style={st.cancelText}>Cancel</Text></Tap>
        <Tap onPress={() => onDone(new Date(sel.getFullYear(), sel.getMonth(), sel.getDate(), value.getHours(), value.getMinutes()))} style={{ flex: 1.3 }} accessibilityRole="button">
          <LinearGradient colors={GRADIENT} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={st.okBtn}>
            <Ionicons name="checkmark" size={19} color="#fff" style={{ marginRight: 6 }} />
            <Text style={st.okText}>Select</Text>
          </LinearGradient>
        </Tap>
      </View>
    </>
  );
}

const NavBtn = ({ icon, disabled, onPress, label }) => (
  <Tap onPress={onPress} disabled={disabled} hitSlop={4} style={[st.navBtn, disabled && { opacity: 0.3 }]} accessibilityRole="button" accessibilityLabel={label}>
    <Ionicons name={icon} size={20} color={C.brand} />
  </Tap>
);

/* ── Time ─────────────────────────────────────────────────────────── */

function TimeBody({ value, onCancel, onDone }) {
  const [h, setH] = useState(value.getHours());
  const [m, setM] = useState(value.getMinutes());
  const [part, setPart] = useState("h");
  const twelve = `${((h + 11) % 12) + 1}:${pad(m)} ${h < 12 ? "AM" : "PM"}`;
  const nudge = (n) => {
    const total = (h * 60 + m + n + 1440) % 1440;
    setH(Math.floor(total / 60));
    setM(total % 60);
  };

  return (
    <>
      <LinearGradient colors={GRADIENT} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={[st.head, { alignItems: "center" }]}>
        <Text style={st.headLabel}>SELECT TIME</Text>
        <View style={{ flexDirection: "row", alignItems: "center", marginTop: 6 }}>
          <Seg text={pad(h)} on={part === "h"} onPress={() => setPart("h")} label="Hours" />
          <Text style={st.colon}>:</Text>
          <Seg text={pad(m)} on={part === "m"} onPress={() => setPart("m")} label="Minutes" />
        </View>
        <Text style={st.headSub}>{twelve}</Text>
      </LinearGradient>

      <Text style={st.partTitle}>{part === "h" ? "Hour" : "Minute"}</Text>
      {part === "h" ? (
        <View style={st.timeGrid}>
          {Array.from({ length: 24 }, (_, x) => (
            <TimeCell key={x} text={pad(x)} on={x === h} dim={x < 6 || x > 21} onPress={() => { setH(x); setPart("m"); }} />
          ))}
        </View>
      ) : (
        <>
          <View style={st.timeGrid}>
            {Array.from({ length: 12 }, (_, i) => i * 5).map((x) => (
              <TimeCell key={x} text={pad(x)} on={x === m} near={m % 5 !== 0 && Math.floor(m / 5) * 5 === x} onPress={() => setM(x)} />
            ))}
          </View>
          <View style={st.nudgeRow}>
            <Tap onPress={() => nudge(-1)} style={st.nudge} accessibilityRole="button" accessibilityLabel="One minute earlier">
              <Ionicons name="remove" size={18} color={C.brand} /><Text style={st.nudgeText}>1 min</Text>
            </Tap>
            <Tap onPress={() => nudge(1)} style={st.nudge} accessibilityRole="button" accessibilityLabel="One minute later">
              <Ionicons name="add" size={18} color={C.brand} /><Text style={st.nudgeText}>1 min</Text>
            </Tap>
          </View>
        </>
      )}

      <View style={st.footer}>
        <Tap onPress={onCancel} style={st.cancelBtn} accessibilityRole="button"><Text style={st.cancelText}>Cancel</Text></Tap>
        <Tap onPress={() => { const d = new Date(value); d.setHours(h, m, 0, 0); onDone(d); }} style={{ flex: 1.5 }} accessibilityRole="button">
          <LinearGradient colors={GRADIENT} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={st.okBtn}>
            <Ionicons name="checkmark" size={19} color="#fff" style={{ marginRight: 6 }} />
            <Text style={st.okText}>Set {pad(h)}:{pad(m)}</Text>
          </LinearGradient>
        </Tap>
      </View>
    </>
  );
}

const Seg = ({ text, on, onPress, label }) => (
  <Tap onPress={onPress} hitSlop={4} style={[st.seg, on && st.segOn]} accessibilityRole="button" accessibilityState={{ selected: on }} accessibilityLabel={`${label} ${text}`}>
    <Text style={[st.segText, on && { color: C.brand }]}>{text}</Text>
  </Tap>
);

const TimeCell = ({ text, on, dim, near, onPress }) => (
  <Tap onPress={onPress} hitSlop={0} scale={0.9} style={st.timeCell} accessibilityRole="button" accessibilityState={{ selected: on }}>
    {on ? (
      <LinearGradient colors={GRADIENT} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={st.timePill}>
        <Text style={[st.timeText, { color: "#fff", fontWeight: "800" }]}>{text}</Text>
      </LinearGradient>
    ) : (
      <View style={[st.timePill, st.timePillOff, near && { borderColor: C.gold }]}>
        <Text style={[st.timeText, dim && { color: C.ink2 }]}>{text}</Text>
      </View>
    )}
  </Tap>
);

const st = StyleSheet.create({
  backdrop: { ...StyleSheet.absoluteFillObject, backgroundColor: "rgba(6,26,21,0.55)" },
  bottom: { flex: 1, justifyContent: "flex-end" },
  sheet: {
    backgroundColor: C.card, borderTopLeftRadius: 30, borderTopRightRadius: 30, overflow: "hidden",
    elevation: 24, shadowColor: "#04140f", shadowOpacity: 0.25, shadowRadius: 24, shadowOffset: { width: 0, height: -8 },
  },
  head: { paddingHorizontal: 24, paddingTop: 22, paddingBottom: 20 },
  headLabel: { color: C.gold, fontSize: 11.5, fontWeight: "800", letterSpacing: 1.6 },
  headBig: { color: "#fff", fontSize: 30, fontWeight: "800", letterSpacing: -0.6, marginTop: 6 },
  headSub: { color: "#a9c7bb", fontSize: 14, marginTop: 2, fontWeight: "600" },
  colon: { color: "rgba(255,255,255,0.7)", fontSize: 40, fontWeight: "800", marginHorizontal: 6, marginTop: -4 },
  seg: { paddingHorizontal: 14, paddingVertical: 2, borderRadius: 14, backgroundColor: "rgba(255,255,255,0.1)" },
  segOn: { backgroundColor: C.goldLight },
  segText: { color: "#fff", fontSize: 44, fontWeight: "800", letterSpacing: -1 },

  nav: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 16, paddingTop: 14, paddingBottom: 6 },
  navBtn: { width: 40, height: 40, borderRadius: 20, backgroundColor: C.bg, borderWidth: 1, borderColor: C.line, alignItems: "center", justifyContent: "center" },
  navTitle: { flexDirection: "row", alignItems: "center", paddingHorizontal: 14, paddingVertical: 8, borderRadius: 14, backgroundColor: C.goldSoft },
  navText: { fontSize: 16.5, fontWeight: "800", color: C.ink, letterSpacing: -0.2 },

  week: { flexDirection: "row", marginTop: 6, marginBottom: 2 },
  weekText: { flex: 1, textAlign: "center", fontSize: 12, fontWeight: "700", color: C.ink2, letterSpacing: 0.5 },
  row: { flexDirection: "row" },
  cell: { flex: 1, height: 46, alignItems: "center", justifyContent: "center" },
  dot: { width: 40, height: 40, borderRadius: 20, alignItems: "center", justifyContent: "center" },
  todayRing: { borderWidth: 1.8, borderColor: C.gold, backgroundColor: C.goldSoft },
  dayText: { fontSize: 15.5, fontWeight: "600", color: C.ink },

  monthGrid: { flexDirection: "row", flexWrap: "wrap", paddingHorizontal: 12, paddingVertical: 8 },
  monthCell: { width: "33.33%", padding: 6 },
  monthPill: { height: 50, borderRadius: 16, alignItems: "center", justifyContent: "center", backgroundColor: C.bg, borderWidth: 1, borderColor: C.line },
  monthPillOn: { backgroundColor: C.accent, borderColor: C.accent },
  monthText: { fontSize: 15.5, fontWeight: "700", color: C.ink },

  partTitle: { fontSize: 12, fontWeight: "800", color: C.ink2, letterSpacing: 1.2, textTransform: "uppercase", marginTop: 16, marginLeft: 22 },
  timeGrid: { flexDirection: "row", flexWrap: "wrap", paddingHorizontal: 14, paddingTop: 6 },
  timeCell: { width: "16.66%", padding: 4 },
  timePill: { height: 46, borderRadius: 14, alignItems: "center", justifyContent: "center" },
  timePillOff: { backgroundColor: C.bg, borderWidth: 1, borderColor: C.line },
  timeText: { fontSize: 16, fontWeight: "700", color: C.ink },
  nudgeRow: { flexDirection: "row", justifyContent: "center", gap: 12, marginTop: 10 },
  nudge: { flexDirection: "row", alignItems: "center", gap: 4, paddingHorizontal: 16, height: 40, borderRadius: 20, backgroundColor: C.accentSoft },
  nudgeText: { color: C.brand, fontWeight: "700", fontSize: 14 },

  footer: { flexDirection: "row", alignItems: "center", gap: 10, paddingHorizontal: 18, paddingTop: 16 },
  todayBtn: { flex: 0.9, height: 50, borderRadius: 16, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6, backgroundColor: C.goldSoft, borderWidth: 1, borderColor: "rgba(212,176,106,0.5)" },
  todayText: { color: C.brand, fontWeight: "800", fontSize: 14.5 },
  cancelBtn: { flex: 0.9, height: 50, borderRadius: 16, alignItems: "center", justifyContent: "center", borderWidth: 1.5, borderColor: C.line },
  cancelText: { color: C.ink2, fontWeight: "700", fontSize: 15.5 },
  okBtn: { height: 50, borderRadius: 16, flexDirection: "row", alignItems: "center", justifyContent: "center" },
  okText: { color: "#fff", fontWeight: "800", fontSize: 16 },
});
