import React from "react";
import { Image, StyleSheet, Text, View } from "react-native";
import { router } from "expo-router";
import { LinearGradient } from "expo-linear-gradient";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { C, GRADIENT, Tap } from "./ui";
import { Avatar } from "../screens/employee/profile/ProfileView";

/** "2026-12-21T13:22:18" (company time, no zone) → a Date with those numbers; the phone clock when missing. */
export function companyNow(serverNow) {
  const m = String(serverNow || "").match(/^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/);
  return m ? new Date(+m[1], +m[2] - 1, +m[3], +m[4], +m[5]) : new Date();
}

export const greetingFor = (now) => {
  const hour = now.getHours();
  return hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening";
};

export function Bell({ count, employee }) {
  return (
    <Tap onPress={() => (employee ? router.push("/notifications") : router.navigate("/alerts"))} scale={0.9} style={gs.heroBtn} accessibilityLabel={`Notifications, ${count} unread`}>
      <Ionicons name="notifications-outline" size={22} color="#fff" />
      {count > 0 && (
        <View style={{ position: "absolute", right: 4, top: 2, backgroundColor: "#e5484d", borderRadius: 10, minWidth: 18, paddingHorizontal: 4, alignItems: "center" }}>
          <Text style={{ color: "#fff", fontSize: 11, fontWeight: "700" }}>{count > 99 ? "99+" : count}</Text>
        </View>
      )}
    </Tap>
  );
}

/** A round button for the top bar of the greeting header (same look as the bell). */
export const HeroButton = ({ icon, label, onPress }) => (
  <Tap onPress={onPress} scale={0.9} style={gs.heroBtn} accessibilityRole="button" accessibilityLabel={label}>
    <Ionicons name={icon} size={21} color="#fff" />
  </Tap>
);

/**
 * The inside of the greeting header: brand row with the buttons, the photo, today's date and
 * "Good morning, Deepak", the role line and the gold bar. Used on Home and on the Attendance tab.
 * `extra` = more buttons placed before the grid and the bell.
 */
export function GreetingTop({ hello, first, line, unread = 0, now, photoUrl, name, employee, extra }) {
  const today = now.toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "long" });
  return (
    <>
      <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 18 }}>
        <View style={{ flexDirection: "row", alignItems: "center" }}>
          <View style={{ width: 34, height: 34, borderRadius: 10, borderWidth: 1.5, borderColor: C.gold, alignItems: "center", justifyContent: "center", marginRight: 10 }}>
            <Image source={require("../../assets/mark.png")} style={{ width: 24, height: 24 }} resizeMode="contain" />
          </View>
          <Text style={{ color: "#d8e8e1", fontWeight: "700", letterSpacing: 1.2, fontSize: 13 }}>STAFFIQUE</Text>
        </View>
        <View style={{ flexDirection: "row", gap: 10 }}>
          {extra}
          {/* Employees and managers have no Menu or Alerts tab: the grid opens the menu, the bell the notifications. */}
          {employee && <HeroButton icon="grid-outline" label="All pages" onPress={() => router.navigate("/(tabs)/menu")} />}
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
    </>
  );
}

/** The evergreen band at the top of Home: greeting, role line, today's date and the bell. */
export default function GreetingHero(props) {
  const insets = useSafeAreaInsets();
  return (
    <LinearGradient colors={GRADIENT} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ paddingTop: insets.top + 14, paddingHorizontal: 20, paddingBottom: 46, borderBottomLeftRadius: 28, borderBottomRightRadius: 28 }}>
      <GreetingTop {...props} />
    </LinearGradient>
  );
}

/**
 * A slim green band with just a page title and the grid / bell buttons — for employees' Home, where the
 * greeting and Check in already sit on the Attendance tab.
 */
export function SlimHero({ title, subtitle, unread = 0, employee }) {
  const insets = useSafeAreaInsets();
  return (
    <LinearGradient colors={GRADIENT} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ paddingTop: insets.top + 14, paddingHorizontal: 20, paddingBottom: 54, borderBottomLeftRadius: 28, borderBottomRightRadius: 28 }}>
      <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
        <View style={{ flexShrink: 1 }}>
          <Text style={{ color: "#fff", fontSize: 26, fontWeight: "800", letterSpacing: -0.4 }} accessibilityRole="header">{title}</Text>
          {!!subtitle && <Text style={{ color: "#a9c7bb", fontSize: 13.5, marginTop: 2 }}>{subtitle}</Text>}
        </View>
        <View style={{ flexDirection: "row", gap: 10 }}>
          {employee && <HeroButton icon="grid-outline" label="All pages" onPress={() => router.navigate("/(tabs)/menu")} />}
          <Bell count={unread} employee={employee} />
        </View>
      </View>
      <View style={{ width: 36, height: 3, borderRadius: 2, backgroundColor: C.gold, marginTop: 12 }} />
    </LinearGradient>
  );
}

const gs = StyleSheet.create({
  heroBtn: { width: 44, height: 44, borderRadius: 22, backgroundColor: "rgba(255,255,255,0.12)", alignItems: "center", justifyContent: "center" },
});
