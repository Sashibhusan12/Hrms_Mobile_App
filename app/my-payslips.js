import React from "react";
import { Text, View } from "react-native";
import { router } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { api } from "../src/lib/api";
import { monthName, money } from "../src/lib/format";
import { C, Card, Empty, ErrorBox, Loading, Screen, s, useLoad, Tap } from "../src/components/ui";

export default function Payslips() {
  const { data, error, loading, reload } = useLoad(() => api.payslips());
  return (
    <Screen onRefresh={reload} refreshing={loading && !!data}>
      {!!error && <ErrorBox message={error} onRetry={reload} />}
      {loading && !data && <Loading />}
      {data && (
        <Card>
          {data.length === 0 && <Empty text="No payslips yet. They appear after HR locks the month's payroll." />}
          {data.map((p, i) => (
            <Tap key={p.payslipId} onPress={() => router.push(`/payslip/${p.payslipId}`)} accessibilityRole="button"
              style={{ flexDirection: "row", alignItems: "center", paddingVertical: 12, borderTopWidth: i ? 1 : 0, borderTopColor: C.line }}>
              <View style={{ flex: 1 }}>
                <Text style={[s.body, { fontWeight: "600" }]}>{monthName(p.year, p.month)}</Text>
                <Text style={s.muted}>Gross {money(p.gross)}, deductions {money(p.totalDeductions)}</Text>
              </View>
              <Text style={{ fontSize: 16, fontWeight: "700", color: C.accent, marginRight: 6 }}>{money(p.net)}</Text>
              <Ionicons name="chevron-forward" size={20} color={C.ink2} />
            </Tap>
          ))}
        </Card>
      )}
    </Screen>
  );
}
