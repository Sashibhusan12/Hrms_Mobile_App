import React, { useEffect, useState } from "react";
import { Image, Text, View } from "react-native";
import { router } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { api } from "../src/lib/api";
import { formatDate, plural } from "../src/lib/format";
import { Badge, Button, C, Card, Empty, ErrorBox, Loading, Screen, s, Tap } from "../src/components/ui";
import { Chips, SearchBox, usePaged } from "../src/components/kit";
import { employeeApi } from "../src/screens/employee/empApi";
import { SelectField } from "../src/screens/employee/inputs";
import { initials, isPhotoUrl, LOGIN_ROLE_NAMES, STATUS_OPTIONS, STATUS_TONE, YEAR_OPTIONS, fullName } from "../src/screens/employee/sections";

/** HR and Admin: Employee Master list with the website's filters. Tap a person to see, edit or manage them. */
const STATUSES = [["", "All"], ...STATUS_OPTIONS.map((x) => [x, x])];

/** Kept for other screens that imported it from here. */
export const getEmployees = (body) => employeeApi.search(body);

export default function Employees() {
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");
  const [departmentId, setDepartmentId] = useState("");
  const [year, setYear] = useState("");
  const [departments, setDepartments] = useState([]);
  const [showFilters, setShowFilters] = useState(false);
  const [resetKey, setResetKey] = useState(0);

  useEffect(() => { api.masters().then((m) => setDepartments(m?.departments || [])).catch(() => {}); }, []);

  const list = usePaged((pageNumber) => employeeApi.search({ pageNumber, pageSize: 20, search, status, departmentId, joiningYear: year ? Number(year) : "" }),
    [search, status, departmentId, year]);
  const hasFilters = !!(search || status || departmentId || year);
  const extra = (departmentId ? 1 : 0) + (year ? 1 : 0);

  const clear = () => { setStatus(""); setDepartmentId(""); setYear(""); setSearch(""); setResetKey((k) => k + 1); };

  return (
    <Screen onRefresh={list.reload} refreshing={list.loading && list.items.length > 0}>
      <View style={{ flexDirection: "row", gap: 10, marginBottom: 12 }}>
        <Button title="Add employee" icon={<Ionicons name="person-add" size={18} color="#fff" />} onPress={() => router.push("/employee/edit")} style={{ flex: 1 }} />
        <Tap onPress={() => setShowFilters((x) => !x)} accessibilityRole="button" accessibilityLabel="Filters"
          style={{ width: 50, height: 50, borderRadius: 14, backgroundColor: showFilters || extra ? C.accentSoft : C.card, borderWidth: 1.5, borderColor: showFilters || extra ? C.accent : C.line, alignItems: "center", justifyContent: "center" }}>
          <Ionicons name="options" size={22} color={C.accent} />
          {extra > 0 && <View style={{ position: "absolute", top: 6, right: 6, minWidth: 16, height: 16, borderRadius: 8, backgroundColor: C.accent, alignItems: "center", justifyContent: "center" }}><Text style={{ color: "#fff", fontSize: 10, fontWeight: "800" }}>{extra}</Text></View>}
        </Tap>
      </View>
      <SearchBox key={resetKey} value={search} onChange={setSearch} placeholder="Search by name, code, email or mobile" />
      <Chips options={STATUSES} value={status} onChange={setStatus} />
      {showFilters && (
        <Card>
          <SelectField label="Department" value={departmentId} onChange={setDepartmentId} placeholder="All departments" options={departments.map((d) => ({ id: d.id, name: d.name }))} />
          <SelectField label="Joining year" value={year} onChange={setYear} placeholder="Any year" options={YEAR_OPTIONS.map((y) => ({ id: y, name: y }))} />
          {hasFilters && <Button title="Clear filters" variant="ghost" small onPress={clear} style={{ alignSelf: "flex-start" }} />}
        </Card>
      )}
      {!!list.error && <ErrorBox message={list.error} onRetry={list.reload} />}
      {list.loading && list.page === 0 && <Loading />}
      {list.page > 0 && (
        <Card title={plural(list.total, "employee")}>
          {list.items.length === 0 && <Empty text="No employees found" />}
          {list.items.map((e, i) => {
            const name = fullName(e);
            return (
              <Tap key={e.employeeId ?? i} onPress={() => router.push(`/employee/${e.employeeId}`)} accessibilityRole="button" accessibilityLabel={name}
                style={{ flexDirection: "row", alignItems: "center", paddingVertical: 11, borderTopWidth: i ? 1 : 0, borderTopColor: C.line }}>
                {isPhotoUrl(e.photoPath) ? (
                  <Image source={{ uri: e.photoPath }} style={{ width: 42, height: 42, borderRadius: 21, marginRight: 12, backgroundColor: C.accentSoft }} />
                ) : (
                  <View style={{ width: 42, height: 42, borderRadius: 21, backgroundColor: C.accentSoft, alignItems: "center", justifyContent: "center", marginRight: 12 }}>
                    <Text style={{ color: C.accent, fontWeight: "700" }}>{initials(name)}</Text>
                  </View>
                )}
                <View style={{ flex: 1, paddingRight: 8 }}>
                  <Text style={[s.body, { fontWeight: "700" }]} numberOfLines={1}>{name}</Text>
                  <Text style={s.muted} numberOfLines={1}>{[e.employeeCode, e.designationName, e.departmentName].filter(Boolean).join(" · ")}</Text>
                  <Text style={[s.muted, { fontSize: 12.5 }]} numberOfLines={1}>
                    {[e.joiningDate ? `Joined ${formatDate(e.joiningDate)}` : "", e.hasLogin ? `Login: ${LOGIN_ROLE_NAMES[e.loginRoleId] || "yes"}` : "No login", e.isActive === false ? "Inactive" : ""].filter(Boolean).join(" · ")}
                  </Text>
                </View>
                {!!e.status && <Badge label={e.status} tone={STATUS_TONE[e.status] || "gold"} />}
              </Tap>
            );
          })}
          {list.hasMore && <Button title="Show more" variant="ghost" onPress={list.more} loading={list.loading} style={{ marginTop: 10 }} />}
        </Card>
      )}
    </Screen>
  );
}
