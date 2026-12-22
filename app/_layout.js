import React from "react";
import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { Text, View } from "react-native";
import { SessionProvider } from "../src/lib/session";
import { C } from "../src/components/ui";
import AppLock from "../src/components/AppLock";
import AlertHost from "../src/components/AlertHost";
import PickerHost from "../src/components/PickerHost";
import NotifyHost from "../src/components/NotifyHost";
// Defines the background check when the app's code loads, so Android can run it while the app is closed.
import "../src/lib/backgroundCheck";

/**
 * If a screen crashes, show what happened with a "Try again" button instead of closing the app.
 * (Expo Router uses this export for every screen under this layout.)
 */
export function ErrorBoundary({ error, retry }) {
  return (
    <View style={{ flex: 1, backgroundColor: C.bg, justifyContent: "center", padding: 24 }}>
      <Text style={{ fontSize: 22, fontWeight: "800", color: C.ink, textAlign: "center" }}>Something went wrong</Text>
      <Text style={{ fontSize: 14, color: C.ink2, textAlign: "center", marginTop: 8 }}>Please try again. If it keeps happening, send this message to support:</Text>
      <Text selectable style={{ marginTop: 14, padding: 12, borderRadius: 12, backgroundColor: C.redSoft, color: C.red, fontSize: 13 }}>
        {String(error?.message || error || "Unknown error").slice(0, 600)}
      </Text>
      <Text onPress={retry} accessibilityRole="button"
        style={{ marginTop: 18, alignSelf: "center", backgroundColor: C.brand, color: "#fff", fontWeight: "800", fontSize: 16, paddingHorizontal: 28, paddingVertical: 13, borderRadius: 14, overflow: "hidden" }}>
        Try again
      </Text>
    </View>
  );
}

export default function RootLayout() {
  return (
    <SessionProvider>
      <StatusBar style="light" />
      <View style={{ flex: 1 }}>
      <Stack screenOptions={{
        headerStyle: { backgroundColor: C.brand }, headerTintColor: "#fff", headerTitleStyle: { fontWeight: "700", fontSize: 18 }, headerShadowVisible: false,
        contentStyle: { backgroundColor: C.bg }, animation: "slide_from_right", animationDuration: 260, gestureEnabled: true,
      }}>
        <Stack.Screen name="index" options={{ headerShown: false }} />
        <Stack.Screen name="login" options={{ headerShown: false }} />
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen name="server" options={{ title: "Server address" }} />
        <Stack.Screen name="checkin" options={{ title: "Check in", headerShown: false }} />
        <Stack.Screen name="apply-leave" options={{ title: "Apply for leave" }} />
        <Stack.Screen name="payslip/[id]" options={{ title: "Payslip" }} />
        <Stack.Screen name="assistant" options={{ title: "HR Assistant" }} />
        <Stack.Screen name="team" options={{ title: "My team" }} />
        <Stack.Screen name="notifications" options={{ title: "Notifications", headerShown: false }} />
        <Stack.Screen name="announcements" options={{ title: "Announcements", headerShown: false }} />
        <Stack.Screen name="my-profile" options={{ title: "My profile" }} />
        <Stack.Screen name="my-attendance" options={{ title: "My attendance" }} />
        <Stack.Screen name="attendance-review" options={{ title: "Attendance review" }} />
        <Stack.Screen name="my-leave" options={{ title: "My leave" }} />
        <Stack.Screen name="my-payslips" options={{ title: "My payslips" }} />
        <Stack.Screen name="web" options={{ title: "HRMS" }} />
        <Stack.Screen name="leave-requests" options={{ title: "Leave requests" }} />
        <Stack.Screen name="daily-attendance" options={{ title: "Daily attendance" }} />
        <Stack.Screen name="employees" options={{ title: "Employees" }} />
        <Stack.Screen name="employee/[id]" options={{ title: "Employee" }} />
        <Stack.Screen name="chat/index" options={{ title: "Chat" }} />
        <Stack.Screen name="chat/[id]" options={{ title: "Chat" }} />
        <Stack.Screen name="meetings/index" options={{ title: "Meetings", headerShown: false }} />
        <Stack.Screen name="meetings/[id]" options={{ title: "Meeting", headerShown: false }} />
        <Stack.Screen name="meetings/new" options={{ title: "New meeting", headerShown: false }} />
        <Stack.Screen name="ai-tools" options={{ title: "AI Tools" }} />
        <Stack.Screen name="payroll/structures" options={{ title: "Salary structures" }} />
        <Stack.Screen name="payroll/runs/index" options={{ title: "Payroll runs" }} />
        <Stack.Screen name="payroll/runs/[id]" options={{ title: "Payroll run" }} />
        <Stack.Screen name="reports/index" options={{ title: "Reports" }} />
        <Stack.Screen name="reports/employees" options={{ title: "Employee report" }} />
        <Stack.Screen name="reports/attendance" options={{ title: "Attendance report" }} />
        <Stack.Screen name="reports/leave" options={{ title: "Leave report" }} />
        <Stack.Screen name="reports/payroll" options={{ title: "Payroll register" }} />
        <Stack.Screen name="hr/attendance-register" options={{ title: "Attendance register" }} />
        <Stack.Screen name="hr/attendance-security" options={{ title: "Face & location" }} />
        <Stack.Screen name="hr/face-enroll" options={{ title: "Enrol face" }} />
        <Stack.Screen name="hr/leave-balances" options={{ title: "Leave balances" }} />
        <Stack.Screen name="hr/leave-encashment" options={{ title: "Leave encashment" }} />
        <Stack.Screen name="settings/mail-server" options={{ title: "Mail server" }} />
        <Stack.Screen name="settings/email-templates" options={{ title: "Email templates" }} />
        <Stack.Screen name="settings/email-template" options={{ title: "Email template" }} />
        <Stack.Screen name="settings/email-log" options={{ title: "Email log" }} />
        <Stack.Screen name="settings/communication" options={{ title: "Meetings & chat" }} />
        <Stack.Screen name="settings/sms" options={{ title: "SMS settings" }} />
        <Stack.Screen name="settings/platform-email" options={{ title: "Platform email" }} />
        <Stack.Screen name="settings/platform-sms" options={{ title: "Platform SMS" }} />
        <Stack.Screen name="settings/ai-policies" options={{ title: "Company policies" }} />
        <Stack.Screen name="subscription/index" options={{ title: "Subscription" }} />
        <Stack.Screen name="logs/audit" options={{ title: "Audit log" }} />
        <Stack.Screen name="logs/errors" options={{ title: "Error log" }} />
        <Stack.Screen name="setup/company" options={{ title: "Company profile" }} />
        <Stack.Screen name="setup/branches" options={{ title: "Branches" }} />
        <Stack.Screen name="setup/departments" options={{ title: "Departments" }} />
        <Stack.Screen name="setup/designations" options={{ title: "Designations" }} />
        <Stack.Screen name="setup/employee-categories" options={{ title: "Employee categories" }} />
        <Stack.Screen name="setup/employment-types" options={{ title: "Employment types" }} />
        <Stack.Screen name="setup/shifts" options={{ title: "Shifts" }} />
        <Stack.Screen name="setup/holidays" options={{ title: "Holiday calendar" }} />
        <Stack.Screen name="setup/leave-types" options={{ title: "Leave types" }} />
        <Stack.Screen name="setup/attendance-rules" options={{ title: "Attendance rules" }} />
        <Stack.Screen name="setup/salary-components" options={{ title: "Salary components" }} />
        <Stack.Screen name="employee/edit" options={{ title: "Edit employee" }} />
        <Stack.Screen name="employee/exit" options={{ title: "Exit and letters" }} />
        <Stack.Screen name="employee/letter" options={{ title: "Letter" }} />
        <Stack.Screen name="users/index" options={{ title: "Users" }} />
        <Stack.Screen name="users/edit" options={{ title: "User" }} />
        <Stack.Screen name="platform/tenants" options={{ title: "Tenants" }} />
        <Stack.Screen name="platform/plans" options={{ title: "Plans" }} />
        <Stack.Screen name="platform/subscriptions" options={{ title: "Subscriptions" }} />
        <Stack.Screen name="platform/roles" options={{ title: "Roles" }} />
        <Stack.Screen name="platform/permissions" options={{ title: "Menu permissions" }} />
        <Stack.Screen name="platform/payment-settings" options={{ title: "Payment settings" }} />
        <Stack.Screen name="platform/ai-settings" options={{ title: "AI settings" }} />
        <Stack.Screen name="platform/email-settings" options={{ title: "Platform email" }} />
        <Stack.Screen name="platform/sms-settings" options={{ title: "SMS settings" }} />
        <Stack.Screen name="platform/profile" options={{ title: "Profile" }} />
        <Stack.Screen name="platform/settings" options={{ title: "Settings" }} />
      </Stack>
      {/* New notifications and chat messages: WhatsApp-style banner and phone notifications. */}
      <NotifyHost />
      {/* Fingerprint lock over every screen, when fingerprint sign-in is on. */}
      <AppLock />
      {/* Branded alerts: every Alert.alert in the app shows here. */}
      <AlertHost />
      {/* Branded date and time pickers: every DateTimePickerAndroid.open in the app shows here. */}
      <PickerHost />
      </View>
    </SessionProvider>
  );
}
