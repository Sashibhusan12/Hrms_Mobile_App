import React from "react";
import { Text, View } from "react-native";
import { router } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { useSession } from "../../src/lib/session";
import { C, Card, Empty, Screen, s, Tap } from "../../src/components/ui";

/** All reports this person may open (Menu Permissions decide, like the website's sidebar). */
const REPORTS = [
  { path: "/app/reports/employees", route: "/reports/employees", title: "Employee report", text: "Everyone with branch, department and status", icon: "people" },
  { path: "/app/reports/attendance", route: "/reports/attendance", title: "Attendance report", text: "Monthly days present, absent, LOP and payable", icon: "time" },
  { path: "/app/reports/leave", route: "/reports/leave", title: "Leave report", text: "Leave requests in a date range, by type", icon: "calendar" },
  { path: "/app/reports/payroll", route: "/reports/payroll", title: "Payroll register", text: "Pay by component for a payroll run", icon: "cash" },
];

export default function Reports() {
  const { can } = useSession();
  const list = REPORTS.filter((r) => can(r.path));
  return (
    <Screen>
      <Card>
        {list.length === 0 && <Empty text="You don't have access to any report." />}
        {list.map((r, i) => (
          <Tap key={r.path} onPress={() => router.push(r.route)} accessibilityRole="button"
            style={{ flexDirection: "row", alignItems: "center", paddingVertical: 12, borderTopWidth: i ? 1 : 0, borderTopColor: C.line }}>
            <View style={{ width: 42, height: 42, borderRadius: 12, backgroundColor: C.accentSoft, alignItems: "center", justifyContent: "center", marginRight: 12 }}>
              <Ionicons name={r.icon} size={21} color={C.accent} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={[s.body, { fontWeight: "700" }]}>{r.title}</Text>
              <Text style={s.muted}>{r.text}</Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color={C.ink2} />
          </Tap>
        ))}
      </Card>
    </Screen>
  );
}
