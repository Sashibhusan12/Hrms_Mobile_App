import React from "react";
import { Linking, Text, View } from "react-native";
import { useLocalSearchParams } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { ApiError, get } from "../../src/lib/api";
import { openWeb } from "../../src/lib/menus";
import { formatDate } from "../../src/lib/format";
import { Badge, Button, C, Card, ErrorBox, Loading, Screen, s, useLoad, Tap } from "../../src/components/ui";
import { Line } from "../../src/components/kit";

const unwrap = (r) => { if (r && r.success === false) throw new ApiError(r.message || "Could not load.", 200); return r?.data !== undefined && !Array.isArray(r) && r.employeeId === undefined ? r.data : r; };
const list = (p) => get(p).then(unwrap).then((x) => (Array.isArray(x) ? x : [])).catch(() => []);

function Contact({ icon, value, url }) {
  if (!value) return null;
  return (
    <Tap onPress={() => Linking.openURL(url).catch(() => {})} accessibilityRole="link" style={{ flexDirection: "row", alignItems: "center", paddingVertical: 7 }}>
      <Ionicons name={icon} size={18} color={C.accent} style={{ marginRight: 10 }} />
      <Text style={[s.body, { color: C.accent }]}>{value}</Text>
    </Tap>
  );
}

/** One employee, read only. Editing opens the website's Employee Master. */
export default function Employee() {
  const { id } = useLocalSearchParams();
  const { data, error, loading, reload } = useLoad(async () => {
    const [e, addresses, contacts] = await Promise.all([
      get(`/EmployeeMaster/GetEmployeeById/${id}`).then(unwrap),
      list(`/EmployeeMaster/GetEmployeeAddresses/${id}`),
      list(`/EmployeeMaster/GetEmployeeEmergencyContacts/${id}`),
    ]);
    return { e, addresses, contacts };
  }, [id]);
  const e = data?.e;

  return (
    <Screen onRefresh={reload} refreshing={loading && !!data}>
      {!!error && <ErrorBox message={error} onRetry={reload} />}
      {loading && !data && <Loading />}
      {e && (
        <>
          <Card>
            <Text style={{ fontSize: 20, fontWeight: "700", color: C.ink }}>{e.fullName}</Text>
            <Text style={s.muted}>{[e.employeeCode, e.designationName].filter(Boolean).join(" · ")}</Text>
            <View style={{ flexDirection: "row", gap: 8, marginTop: 8 }}>
              {!!e.status && <Badge label={e.status} tone={e.status === "Active" ? "green" : "gray"} />}
              {e.hasLogin && <Badge label="Has login" tone="blue" />}
            </View>
            <Contact icon="call" value={e.mobile} url={`tel:${e.mobile}`} />
            <Contact icon="mail" value={e.officialEmail} url={`mailto:${e.officialEmail}`} />
          </Card>
          <Card title="Work">
            <Line label="Department" value={e.departmentName} />
            <Line label="Branch" value={e.branchName} />
            <Line label="Reports to" value={e.reportingManagerName} />
            <Line label="Category" value={e.categoryName} />
            <Line label="Employment" value={e.employmentTypeName} />
            <Line label="Shift" value={e.shiftName} />
            <Line label="Joined" value={e.joiningDate ? formatDate(e.joiningDate) : ""} />
            <Line label="Confirmed" value={e.confirmationDate ? formatDate(e.confirmationDate) : ""} />
          </Card>
          <Card title="Personal">
            <Line label="Gender" value={e.gender} />
            <Line label="Date of birth" value={e.dob ? formatDate(e.dob) : ""} />
            <Line label="Personal email" value={e.personalEmail} />
          </Card>
          {data.addresses.length > 0 && (
            <Card title="Address">
              {data.addresses.map((a, i) => (
                <Text key={i} style={[s.body, { paddingVertical: 4 }]}>
                  {a.addressType ? <Text style={s.muted}>{a.addressType}: </Text> : null}
                  {[a.address1, a.address2, a.city, a.state, a.pincode, a.country].filter(Boolean).join(", ")}
                </Text>
              ))}
            </Card>
          )}
          {data.contacts.length > 0 && (
            <Card title="Emergency contacts">
              {data.contacts.map((c, i) => (
                <View key={i} style={{ paddingVertical: 4 }}>
                  <Text style={s.body}>{c.contactName} {c.relationship ? <Text style={s.muted}>({c.relationship})</Text> : null}</Text>
                  <Contact icon="call" value={c.mobile} url={`tel:${c.mobile}`} />
                </View>
              ))}
            </Card>
          )}
          <Button title="Edit on the full page" variant="ghost" onPress={() => openWeb("/app/EmployeeMaster", "Employee Master")} />
        </>
      )}
    </Screen>
  );
}
