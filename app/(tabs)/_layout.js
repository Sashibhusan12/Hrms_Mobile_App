import React, { useEffect, useRef, useState } from "react";
import { get } from "../../src/lib/api";
import { Animated, View } from "react-native";
import { Redirect, Tabs } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useSession } from "../../src/lib/session";
import { C, tap } from "../../src/components/ui";

/** Tab icon: the active one sits on a soft pill that grows in. */
function TabIcon({ name, focused, color }) {
  const a = useRef(new Animated.Value(focused ? 1 : 0)).current;
  useEffect(() => { Animated.spring(a, { toValue: focused ? 1 : 0, useNativeDriver: true, speed: 18, bounciness: 8 }).start(); }, [a, focused]);
  return (
    <View style={{ width: 56, height: 30, alignItems: "center", justifyContent: "center" }}>
      <Animated.View style={{ position: "absolute", width: 56, height: 30, borderRadius: 15, backgroundColor: C.goldSoft, opacity: a, transform: [{ scaleX: a.interpolate({ inputRange: [0, 1], outputRange: [0.5, 1] }) }] }} />
      <Ionicons name={focused ? name : `${name}-outline`} size={22} color={color} />
    </View>
  );
}

const icon = (name) => function Icon({ color, focused }) { return <TabIcon name={name} focused={focused} color={color} />; };

/** Unread chat messages for the Chat tab badge, checked every 20 seconds while signed in. */
function useChatUnread(enabled) {
  const [count, setCount] = useState(0);
  useEffect(() => {
    if (!enabled) return undefined;
    let live = true;
    const check = () => get("/Chat/unread-count").then((r) => { if (live) setCount(Number(r?.count) || 0); }).catch(() => {});
    check();
    const t = setInterval(check, 20000);
    return () => { live = false; clearInterval(t); };
  }, [enabled]);
  return count;
}

export default function TabsLayout() {
  const { user, can } = useSession();
  const insets = useSafeAreaInsets();
  // Employees and managers get their own five tabs; HR and admins keep Home, Menu, Alerts, Me.
  const staff = !!user && (user.role === 4 || user.role === 5);
  const canChat = can("/app/chat");
  const chatUnread = useChatUnread(staff && canChat);
  if (!user) return <Redirect href="/login" />;
  const only = (show) => (show ? {} : { href: null });
  return (
    <Tabs
      screenListeners={{ tabPress: () => tap() }}
      screenOptions={{
        headerStyle: { backgroundColor: C.brand }, headerTintColor: "#fff", headerTitleStyle: { fontWeight: "700", fontSize: 18 }, headerShadowVisible: false,
        tabBarActiveTintColor: C.brand, tabBarInactiveTintColor: "#8a9893",
        tabBarLabelStyle: { fontSize: 11.5, fontWeight: "700", marginTop: 2 },
        tabBarStyle: {
          height: 62 + insets.bottom, paddingTop: 8, paddingBottom: Math.max(insets.bottom, 8),
          borderTopWidth: 0, backgroundColor: C.card, elevation: 16, shadowColor: "#0b2e26", shadowOpacity: 0.08, shadowRadius: 12, shadowOffset: { width: 0, height: -2 },
        },
        sceneStyle: { backgroundColor: C.bg },
        animation: "shift",
      }}>
      {/* Employees and managers: Attendance (opens first), Chat, Leave, Holidays, Profile. Home stays for HR and admins. */}
      <Tabs.Screen name="attendance" options={{ title: "Attendance", tabBarIcon: icon("time"), headerShown: false, ...only(staff) }} />
      <Tabs.Screen name="home" options={{ title: "Home", tabBarIcon: icon("home"), headerShown: false, ...only(!staff) }} />
      <Tabs.Screen name="messages" options={{
        title: "Chat", tabBarIcon: icon("chatbubbles"), headerShown: false, ...only(staff && canChat),
        tabBarBadge: chatUnread > 0 ? (chatUnread > 99 ? "99+" : chatUnread) : undefined,
        tabBarBadgeStyle: { backgroundColor: "#e5484d", color: "#fff", fontSize: 10.5, fontWeight: "800" },
      }} />
      <Tabs.Screen name="leave" options={{ title: "Leave", tabBarIcon: icon("calendar"), headerShown: false, ...only(staff) }} />
      <Tabs.Screen name="holidays" options={{ title: "Holidays", tabBarIcon: icon("sunny"), headerShown: false, ...only(staff) }} />
      <Tabs.Screen name="profile" options={{ title: "Profile", tabBarIcon: icon("person-circle"), headerShown: false, ...only(staff) }} />
      <Tabs.Screen name="menu" options={{ title: "Menu", tabBarIcon: icon("grid"), headerShown: false, ...only(!staff) }} />
      <Tabs.Screen name="alerts" options={{ title: "Alerts", tabBarIcon: icon("notifications"), ...only(!staff) }} />
      <Tabs.Screen name="more" options={{ title: "Me", tabBarIcon: icon("person-circle"), ...only(!staff) }} />
    </Tabs>
  );
}
