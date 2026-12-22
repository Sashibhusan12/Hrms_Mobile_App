import React, { useEffect, useRef } from "react";
import { Animated, Easing, StyleSheet, Text, View } from "react-native";
import { router } from "expo-router";
import { LinearGradient } from "expo-linear-gradient";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import ChatAvatar from "./chat/ChatAvatar";
import { C, GRADIENT, Tap } from "./ui";

/** Shared look for the meeting screens. */

export const clock = (iso) => (iso ? new Date(iso).toTimeString().slice(0, 5) : "");
export const RESPONSE = { Accepted: ["Going", "green"], Declined: ["Not going", "red"], Pending: ["Not answered", "amber"] };
const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** "live" | "soon" (within 15 min) | "scheduled" | "ended" | "cancelled". */
export function phaseOf(m, now = Date.now()) {
  if (!m) return "scheduled";
  if (m.status === "Cancelled") return "cancelled";
  const start = new Date(m.startsOn).getTime();
  const end = start + Number(m.durationMinutes || 0) * 60000;
  if (now >= end) return "ended";
  if (now >= start) return "live";
  if (start - now <= 15 * 60000) return "soon";
  return "scheduled";
}

export const PHASE = {
  live: { label: "Live now", fg: "#b04a3c", bg: "#f9ece8", icon: "radio" },
  soon: { label: "Starting soon", fg: "#94600f", bg: "#faf1df", icon: "alarm" },
  scheduled: { label: "Scheduled", fg: "#1d7356", bg: "#e4eee8", icon: "calendar" },
  ended: { label: "Ended", fg: "#5f6b67", bg: "#edf0ec", icon: "checkmark-done" },
  cancelled: { label: "Cancelled", fg: "#5f6b67", bg: "#edf0ec", icon: "close-circle" },
};

/** "in 25 min", "in 2 h 10 min", "in 3 days", "started 5 min ago". */
export function untilText(iso, now = Date.now()) {
  const diff = Math.round((new Date(iso).getTime() - now) / 60000);
  if (diff <= 0) return diff > -1 ? "now" : `started ${-diff} min ago`;
  if (diff < 60) return `in ${diff} min`;
  if (diff < 24 * 60) { const h = Math.floor(diff / 60), m = diff % 60; return `in ${h} h${m ? ` ${m} min` : ""}`; }
  const d = Math.round(diff / (24 * 60));
  return d === 1 ? "tomorrow" : `in ${d} days`;
}

/** "Today", "Tomorrow", "Yesterday" or "Mon, 24 Dec". */
export function dayLabel(iso) {
  const d = new Date(iso);
  const t = new Date();
  const diff = Math.round((new Date(d.getFullYear(), d.getMonth(), d.getDate()) - new Date(t.getFullYear(), t.getMonth(), t.getDate())) / 86400000);
  if (diff === 0) return "Today";
  if (diff === 1) return "Tomorrow";
  if (diff === -1) return "Yesterday";
  return `${DAYS[d.getDay()]}, ${d.getDate()} ${MONTHS[d.getMonth()]}${d.getFullYear() !== t.getFullYear() ? ` ${d.getFullYear()}` : ""}`;
}

export const durationText = (min) => (min >= 60 ? `${Math.floor(min / 60)} h${min % 60 ? ` ${min % 60} min` : ""}` : `${min} min`);

/** A red dot that pulses, for meetings going on now. */
export function LiveDot({ color = "#e0533f", size = 8 }) {
  const a = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const loop = Animated.loop(Animated.timing(a, { toValue: 1, duration: 1200, easing: Easing.out(Easing.quad), useNativeDriver: true }));
    loop.start();
    return () => loop.stop();
  }, [a]);
  return (
    <View style={{ width: size * 2.2, height: size * 2.2, alignItems: "center", justifyContent: "center" }}>
      <Animated.View style={{ position: "absolute", width: size * 2.2, height: size * 2.2, borderRadius: size * 1.1, backgroundColor: color,
        opacity: a.interpolate({ inputRange: [0, 1], outputRange: [0.45, 0] }), transform: [{ scale: a.interpolate({ inputRange: [0, 1], outputRange: [0.4, 1] }) }] }} />
      <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: color }} />
    </View>
  );
}

/** Overlapping photos of the first few people, then "+N". */
export function FacePile({ people = [], max = 4, size = 28, ring = "#fff" }) {
  const shown = people.slice(0, max);
  const more = people.length - shown.length;
  return (
    <View style={{ flexDirection: "row", alignItems: "center" }}>
      {shown.map((p, i) => (
        <View key={p.userId || i} style={{ marginLeft: i ? -size * 0.32 : 0, borderRadius: size, borderWidth: 2, borderColor: ring, zIndex: max - i }}>
          <ChatAvatar name={p.name} userId={p.userId} hasPhoto={p.hasPhoto} size={size} />
        </View>
      ))}
      {more > 0 && (
        <View style={[st.more, { width: size + 4, height: size + 4, borderRadius: (size + 4) / 2, marginLeft: -size * 0.32, borderColor: ring }]}>
          <Text style={{ color: C.ink2, fontSize: 11, fontWeight: "800" }}>+{more}</Text>
        </View>
      )}
    </View>
  );
}

/** Green header with a back button, title, subtitle and optional right button. */
export function MeetHeader({ title, subtitle, right, children, bottom = 22 }) {
  const insets = useSafeAreaInsets();
  return (
    <LinearGradient colors={GRADIENT} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={[st.hero, { paddingTop: insets.top + 12, paddingBottom: bottom }]}>
      <View style={{ flexDirection: "row", alignItems: "center" }}>
        <Tap onPress={() => (router.canGoBack() ? router.back() : router.replace("/"))} accessibilityLabel="Back" style={st.back}>
          <Ionicons name="arrow-back" size={21} color="#fff" />
        </Tap>
        <View style={{ flex: 1 }} />
        {right}
      </View>
      {!!title && <Text style={st.title}>{title}</Text>}
      {!!subtitle && (
        <View style={{ flexDirection: "row", alignItems: "center", marginTop: 8 }}>
          <View style={{ width: 36, height: 3, borderRadius: 2, backgroundColor: C.gold }} />
          <Text style={st.sub}>{subtitle}</Text>
        </View>
      )}
      {children}
    </LinearGradient>
  );
}

export const meetShadow = { shadowColor: "#0b2e26", shadowOpacity: 0.07, shadowRadius: 10, shadowOffset: { width: 0, height: 3 }, elevation: 2 };

const st = StyleSheet.create({
  hero: { paddingHorizontal: 20, borderBottomLeftRadius: 28, borderBottomRightRadius: 28 },
  back: { width: 40, height: 40, borderRadius: 20, backgroundColor: "rgba(255,255,255,0.15)", alignItems: "center", justifyContent: "center" },
  title: { color: "#fff", fontSize: 27, fontWeight: "800", letterSpacing: -0.4, marginTop: 14 },
  sub: { color: "#cfe3da", fontSize: 13.5, fontWeight: "600", marginLeft: 10, flex: 1 },
  more: { backgroundColor: C.graySoft, alignItems: "center", justifyContent: "center", borderWidth: 2 },
});
