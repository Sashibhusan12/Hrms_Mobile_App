import React from "react";
import { Text, View } from "react-native";
import { router } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { Badge, Button, C, Card, s } from "../../components/ui";

/** Result of POST /Ai/payroll-check/{runId}, shown like the website's PayrollCheck card. */
const LEVEL = { High: ["red", "Check first"], Medium: ["amber", "Check"], Info: ["gray", "For information"] };

export default function PayrollCheck({ result }) {
  const findings = result?.findings || [];
  const n = findings.length;
  return (
    <Card title={`Payroll check: ${n === 0 ? "nothing unusual found" : `${n} ${n === 1 ? "employee" : "employees"} to look at`}`}
      right={<Ionicons name="sparkles" size={18} color={C.gold} />}>
      <Text style={[s.muted, { marginBottom: 10 }]}>
        {result.employeesChecked} payslips checked{result.comparedWith ? ` against ${result.comparedWith}` : ". There is no earlier payroll to compare with"}.
        {" "}Nothing is changed. You decide whether to fix something or lock the payroll.
      </Text>
      {!!result.note && (
        <View style={{ backgroundColor: C.amberSoft, borderRadius: 12, padding: 12, marginBottom: 10 }}>
          <Text style={{ color: C.amber, fontSize: 14, lineHeight: 20 }}>{result.note}</Text>
        </View>
      )}
      {findings.map((f, i) => {
        const [tone, label] = LEVEL[f.level] || ["gray", f.level];
        return (
          <View key={f.payslipId || i} style={{ paddingVertical: 10, borderTopWidth: 1, borderTopColor: C.line }}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
              <Text style={[s.body, { fontWeight: "700" }]}>{f.fullName}</Text>
              <Text style={s.muted}>{f.employeeCode}</Text>
              <Badge label={label} tone={tone} />
            </View>
            {(f.facts || []).map((x) => (
              <Text key={x} style={[s.body, { fontSize: 14, marginTop: 4 }]}>• {x}</Text>
            ))}
            {!!f.explanation && (
              <Text style={[s.muted, { marginTop: 6 }]}><Text style={{ fontWeight: "700", color: C.ink }}>AI: </Text>{f.explanation}</Text>
            )}
            {!!f.payslipId && (
              <Button title="Payslip" variant="ghost" small onPress={() => router.push(`/payslip/${f.payslipId}`)} style={{ alignSelf: "flex-start", marginTop: 8 }} />
            )}
          </View>
        );
      })}
    </Card>
  );
}
