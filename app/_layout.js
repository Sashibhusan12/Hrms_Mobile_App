import React from "react";
import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { SessionProvider } from "../src/lib/session";
import { C } from "../src/components/ui";

export default function RootLayout() {
  return (
    <SessionProvider>
      <StatusBar style="light" />
      <Stack screenOptions={{
        headerStyle: { backgroundColor: C.brand }, headerTintColor: "#fff", headerTitleStyle: { fontWeight: "700", fontSize: 18 }, headerShadowVisible: false,
        contentStyle: { backgroundColor: C.bg }, animation: "slide_from_right", animationDuration: 260, gestureEnabled: true,
      }}>
        <Stack.Screen name="index" options={{ headerShown: false }} />
        <Stack.Screen name="login" options={{ headerShown: false }} />
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen name="server" options={{ title: "Server address" }} />
        <Stack.Screen name="checkin" options={{ title: "Check in" }} />
        <Stack.Screen name="apply-leave" options={{ title: "Apply for leave" }} />
        <Stack.Screen name="payslip/[id]" options={{ title: "Payslip" }} />
        <Stack.Screen name="assistant" options={{ title: "HR Assistant" }} />
        <Stack.Screen name="team" options={{ title: "My team" }} />
        <Stack.Screen name="notifications" options={{ title: "Notifications" }} />
        <Stack.Screen name="announcements" options={{ title: "Announcements" }} />
        <Stack.Screen name="profile" options={{ title: "My profile" }} />
        <Stack.Screen name="my-attendance" options={{ title: "My attendance" }} />
        <Stack.Screen name="my-leave" options={{ title: "My leave" }} />
        <Stack.Screen name="my-payslips" options={{ title: "My payslips" }} />
        <Stack.Screen name="web" options={{ title: "HRMS" }} />
        <Stack.Screen name="leave-requests" options={{ title: "Leave requests" }} />
        <Stack.Screen name="daily-attendance" options={{ title: "Daily attendance" }} />
        <Stack.Screen name="employees" options={{ title: "Employees" }} />
        <Stack.Screen name="employee/[id]" options={{ title: "Employee" }} />
        <Stack.Screen name="chat/index" options={{ title: "Chat" }} />
        <Stack.Screen name="chat/[id]" options={{ title: "Chat" }} />
        <Stack.Screen name="meetings/index" options={{ title: "Meetings" }} />
        <Stack.Screen name="meetings/[id]" options={{ title: "Meeting" }} />
        <Stack.Screen name="meetings/new" options={{ title: "New meeting" }} />
        <Stack.Screen name="ai-tools" options={{ title: "AI Tools" }} />
      </Stack>
    </SessionProvider>
  );
}
