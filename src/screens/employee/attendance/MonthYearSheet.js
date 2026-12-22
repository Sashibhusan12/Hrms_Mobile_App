import React, { useEffect, useRef, useState } from "react";
import { Animated, Easing, Modal, Pressable, StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { C, GRADIENT, Tap } from "../../../components/ui";

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const key = (y, m) => y * 12 + m; // m: 1-12

/**
 * Jump to any month and year. value / min / max: { y, m } with m 1-12; onPick({ y, m }).
 * The current month has a gold ring; months outside min…max are faded.
 */
export default function MonthYearSheet({ visible, value, min, max, current, onPick, onClose }) {
  const insets = useSafeAreaInsets();
  const [year, setYear] = useState(value?.y || new Date().getFullYear());
  const anim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (!visible) return undefined;
    setYear(value?.y || new Date().getFullYear());
    anim.setValue(0);
    const f = requestAnimationFrame(() => Animated.timing(anim, { toValue: 1, duration: 240, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start());
    return () => cancelAnimationFrame(f);
  }, [visible]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!visible) return null;
  const ok = (y, m) => (!min || key(y, m) >= key(min.y, min.m)) && (!max || key(y, m) <= key(max.y, max.m));
  const lift = anim.interpolate({ inputRange: [0, 1], outputRange: [420, 0] });

  return (
    <Modal transparent visible animationType="none" statusBarTranslucent onRequestClose={onClose}>
      <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: "rgba(6,26,21,0.55)", opacity: anim }]}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} accessibilityLabel="Close" />
      </Animated.View>
      <View style={{ flex: 1, justifyContent: "flex-end" }} pointerEvents="box-none">
        <Animated.View style={[st.sheet, { paddingBottom: insets.bottom + 16, transform: [{ translateY: lift }] }]}>
          <LinearGradient colors={GRADIENT} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={st.head}>
            <Text style={st.headLabel}>GO TO MONTH</Text>
            <View style={st.yearRow}>
              <Tap onPress={() => setYear((y) => y - 1)} disabled={!!min && year - 1 < min.y} style={[st.yearBtn, !!min && year - 1 < min.y && { opacity: 0.3 }]} accessibilityRole="button" accessibilityLabel="Previous year">
                <Ionicons name="chevron-back" size={22} color="#fff" />
              </Tap>
              <Text style={st.year}>{year}</Text>
              <Tap onPress={() => setYear((y) => y + 1)} disabled={!!max && year + 1 > max.y} style={[st.yearBtn, !!max && year + 1 > max.y && { opacity: 0.3 }]} accessibilityRole="button" accessibilityLabel="Next year">
                <Ionicons name="chevron-forward" size={22} color="#fff" />
              </Tap>
            </View>
          </LinearGradient>

          <View style={st.grid}>
            {MONTHS.map((name, i) => {
              const m = i + 1;
              const enabled = ok(year, m);
              const on = value && value.y === year && value.m === m;
              const now = current && current.y === year && current.m === m;
              return (
                <Tap key={name} hitSlop={0} disabled={!enabled} onPress={() => { onPick({ y: year, m }); onClose(); }} style={st.cell} accessibilityRole="button" accessibilityState={{ selected: on, disabled: !enabled }} accessibilityLabel={`${name} ${year}`}>
                  {on ? (
                    <LinearGradient colors={GRADIENT} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={st.pill}>
                      <Text style={[st.pillText, { color: "#fff" }]}>{name}</Text>
                    </LinearGradient>
                  ) : (
                    <View style={[st.pill, st.pillOff, now && { borderColor: C.gold, borderWidth: 2, backgroundColor: C.goldSoft }, !enabled && { opacity: 0.3 }]}>
                      <Text style={[st.pillText, now && { color: C.goldDeep }]}>{name}</Text>
                    </View>
                  )}
                </Tap>
              );
            })}
          </View>

          <View style={{ flexDirection: "row", gap: 10, paddingHorizontal: 18, marginTop: 6 }}>
            {current && ok(current.y, current.m) && (
              <Tap onPress={() => { onPick(current); onClose(); }} style={[st.btn, { backgroundColor: C.goldSoft, borderColor: "rgba(212,176,106,0.5)" }]} accessibilityRole="button">
                <Ionicons name="today-outline" size={17} color={C.brand} />
                <Text style={[st.btnText, { marginLeft: 6 }]}>This month</Text>
              </Tap>
            )}
            <Tap onPress={onClose} style={st.btn} accessibilityRole="button"><Text style={[st.btnText, { color: C.ink2 }]}>Close</Text></Tap>
          </View>
        </Animated.View>
      </View>
    </Modal>
  );
}

const st = StyleSheet.create({
  sheet: { backgroundColor: C.card, borderTopLeftRadius: 28, borderTopRightRadius: 28, overflow: "hidden", elevation: 24 },
  head: { paddingTop: 18, paddingBottom: 14, alignItems: "center" },
  headLabel: { color: C.gold, fontSize: 11.5, fontWeight: "800", letterSpacing: 1.6 },
  yearRow: { flexDirection: "row", alignItems: "center", marginTop: 6 },
  yearBtn: { width: 44, height: 44, borderRadius: 22, backgroundColor: "rgba(255,255,255,0.12)", alignItems: "center", justifyContent: "center" },
  year: { color: "#fff", fontSize: 32, fontWeight: "800", marginHorizontal: 26, letterSpacing: -0.5 },
  grid: { flexDirection: "row", flexWrap: "wrap", padding: 12 },
  cell: { width: "33.33%", padding: 6 },
  pill: { height: 52, borderRadius: 16, alignItems: "center", justifyContent: "center" },
  pillOff: { backgroundColor: C.bg, borderWidth: 1, borderColor: C.line },
  pillText: { fontSize: 16, fontWeight: "700", color: C.ink },
  btn: { flex: 1, height: 50, borderRadius: 16, flexDirection: "row", alignItems: "center", justifyContent: "center", borderWidth: 1.5, borderColor: C.line },
  btnText: { fontSize: 15.5, fontWeight: "800", color: C.brand },
});
