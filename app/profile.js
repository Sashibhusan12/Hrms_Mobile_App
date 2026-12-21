import React from "react";
import { Text } from "react-native";
import { api } from "../src/lib/api";
import { formatDate } from "../src/lib/format";
import { C, Card, ErrorBox, Loading, Row, Screen, s, useLoad } from "../src/components/ui";

export default function Profile() {
  const { data: me, error, loading, reload } = useLoad(() => api.me());
  if (loading && !me) return <Loading />;
  if (error) return <Screen><ErrorBox message={error} onRetry={reload} /></Screen>;
  const shift = me.shiftName ? `${me.shiftName} (${String(me.shiftStart || "").slice(0, 5)} to ${String(me.shiftEnd || "").slice(0, 5)})` : "—";
  return (
    <Screen>
      <Card>
        <Text style={{ fontSize: 20, fontWeight: "700", color: C.ink }}>{me.fullName}</Text>
        <Text style={s.muted}>{[me.designationName, me.departmentName].filter(Boolean).join(", ")}</Text>
      </Card>
      <Card title="Work">
        <Row label="Employee code" value={me.employeeCode || "—"} />
        <Row label="Branch" value={me.branchName || "—"} />
        <Row label="Reporting manager" value={me.reportingManagerName || "—"} />
        <Row label="Employment type" value={me.employmentTypeName || "—"} />
        <Row label="Shift" value={shift} />
        <Row label="Joined" value={formatDate(me.joiningDate)} />
        <Row label="Status" value={me.status || "—"} />
      </Card>
      <Card title="Contact">
        <Row label="Work email" value={me.officialEmail || me.email || "—"} />
        <Row label="Personal email" value={me.personalEmail || "—"} />
        <Row label="Mobile" value={me.mobile || "—"} />
      </Card>
      <Text style={[s.muted, { textAlign: "center" }]}>To change your details, ask HR.</Text>
    </Screen>
  );
}
