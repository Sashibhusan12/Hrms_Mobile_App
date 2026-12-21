import React, { useEffect, useRef } from "react";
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
      <Animated.View style={{ position: "absolute", width: 56, height: 30, borderRadius: 15, backgroundColor: C.accentSoft, opacity: a, transform: [{ scaleX: a.interpolate({ inputRange: [0, 1], outputRange: [0.5, 1] }) }] }} />
      <Ionicons name={focused ? name : `${name}-outline`} size={22} color={color} />
    </View>
  );
}

const icon = (name) => function Icon({ color, focused }) { return <TabIcon name={name} focused={focused} color={color} />; };

export default function TabsLayout() {
  const { user } = useSession();
  const insets = useSafeAreaInsets();
  if (!user) return <Redirect href="/login" />;
  return (
    <Tabs
      screenListeners={{ tabPress: () => tap() }}
      screenOptions={{
        headerStyle: { backgroundColor: C.brand }, headerTintColor: "#fff", headerTitleStyle: { fontWeight: "700", fontSize: 18 }, headerShadowVisible: false,
        tabBarActiveTintColor: C.brand, tabBarInactiveTintColor: "#8a9893",
        tabBarLabelStyle: { fontSize: 11.5, fontWeight: "700", marginTop: 2 },
        tabBarStyle: {
          height: 62 + insets.bottom, paddingTop: 8, paddingBottom: Math.max(insets.bottom, 8),
          borderTopWidth: 0, backgroundColor: "#fff", elevation: 16, shadowColor: "#0b2e26", shadowOpacity: 0.08, shadowRadius: 12, shadowOffset: { width: 0, height: -2 },
        },
        sceneStyle: { backgroundColor: C.bg },
        animation: "shift",
      }}>
      <Tabs.Screen name="home" options={{ title: "Home", tabBarIcon: icon("home"), headerShown: false }} />
      <Tabs.Screen name="menu" options={{ title: "Menu", tabBarIcon: icon("grid") }} />
      <Tabs.Screen name="alerts" options={{ title: "Alerts", tabBarIcon: icon("notifications") }} />
      <Tabs.Screen name="more" options={{ title: "Me", tabBarIcon: icon("person-circle") }} />
    </Tabs>
  );
}
