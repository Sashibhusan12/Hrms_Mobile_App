import React, { useState } from "react";
import { Text, View } from "react-native";
import { router } from "expo-router";
import { ApiError, post } from "../src/lib/api";
import { openWeb } from "../src/lib/menus";
import { plural } from "../src/lib/format";
import { Badge, Button, C, Card, Empty, ErrorBox, Loading, Screen, s, Tap } from "../src/components/ui";
import { Chips, SearchBox, usePaged } from "../src/components/kit";

/** HR and Admin: the employee list, like the website's Employee Master. Adding and editing open the website page. */
const STATUSES = [["", "All"], ["Active", "Active"], ["On Leave", "On leave"], ["Notice Period", "Notice period"], ["Relieved", "Relieved"], ["Terminated", "Terminated"]];
const TONE = { Active: "green", "On Leave": "blue", "Notice Period": "amber", Relieved: "gray", Terminated: "red" };

export async function getEmployees(body) {
  const r = await post("/EmployeeMaster/GetEmployees", body);
  if (r && r.success === false) throw new ApiError(r.message || "Could not load employees.", 200);
  return r;
}

export default function Employees() {
  const [status, setStatus] = useState("Active");
  const [search, setSearch] = useState("");
  const list = usePaged((pageNumber) => getEmployees({ pageNumber, pageSize: 20, ...(search && { search }), ...(status && { status }) }), [status, search]);

  return (
    <Screen onRefresh={list.reload} refreshing={list.loading && list.items.length > 0}>
      <SearchBox value={search} onChange={setSearch} placeholder="Search name, code, mobile or email" />
      <Chips options={STATUSES} value={status} onChange={setStatus} />
      <Button title="Add or edit on the full page" variant="ghost" small onPress={() => openWeb("/app/EmployeeMaster", "Employee Master")} style={{ alignSelf: "flex-start", marginBottom: 12 }} />
      {!!list.error && <ErrorBox message={list.error} onRetry={list.reload} />}
      {list.loading && list.page === 0 && <Loading />}
      {list.page > 0 && (
        <Card title={plural(list.total, "employee")}>
          {list.items.length === 0 && <Empty text="No employees match." />}
          {list.items.map((e, i) => (
            <Tap key={e.employeeId} onPress={() => router.push(`/employee/${e.employeeId}`)} accessibilityRole="button"
              style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", paddingVertical: 10, borderTopWidth: i ? 1 : 0, borderTopColor: C.line, opacity: pressed ? 0.6 : 1 })}>
              <View style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: C.accentSoft, alignItems: "center", justifyContent: "center", marginRight: 12 }}>
                <Text style={{ color: C.accent, fontWeight: "700" }}>{(e.fullName || "?").split(" ").map((w) => w[0]).slice(0, 2).join("").toUpperCase()}</Text>
              </View>
              <View style={{ flex: 1, paddingRight: 8 }}>
                <Text style={[s.body, { fontWeight: "600" }]} numberOfLines={1}>{e.fullName}</Text>
                <Text style={s.muted} numberOfLines={1}>{[e.employeeCode, e.designationName, e.departmentName].filter(Boolean).join(" · ")}</Text>
              </View>
              {!!e.status && <Badge label={e.status} tone={TONE[e.status] || "gray"} />}
            </Tap>
          ))}
          {list.hasMore && <Button title="Show more" variant="ghost" onPress={list.more} loading={list.loading} style={{ marginTop: 10 }} />}
        </Card>
      )}
    </Screen>
  );
}
