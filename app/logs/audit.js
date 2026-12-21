import React, { useState } from "react";
import { ScrollView, Text, View } from "react-native";
import { useSession } from "../../src/lib/session";
import { plural } from "../../src/lib/format";
import { Badge, Button, C, Card, Empty, ErrorBox, Loading, Screen, s, Tap, useLoad } from "../../src/components/ui";
import { Line, SearchBox, Sheet, usePaged } from "../../src/components/kit";
import { DateField, Picker, asPaged, clockTime, localDate, logsApi, rowStyle } from "../../src/screens/settings/shared";

const tone = (action) => (/failed|deleted|rejected/i.test(action) ? "red" : /created|approved|signed in/i.test(action) ? "green" : "gray");
/** "ReportingManagerId" → "Reporting manager" */
const fieldName = (f) => {
  const words = String(f).replace(/Id$/, "").replace(/([a-z\d])([A-Z])/g, "$1 $2").trim();
  return words.charAt(0).toUpperCase() + words.slice(1).replace(/\b[A-Z][a-z]/g, (w) => w.toLowerCase());
};
const readChanges = (json) => { try { return JSON.parse(json) || []; } catch { return []; } };
const who = (r) => r.userName || r.userEmail || "Unknown";

/** Who signed in and what they changed, like the website's Audit log. SuperAdmin sees every company, Admin their own. */
export default function AuditLog() {
  const { user } = useSession();
  const isSuperAdmin = Number(user?.role) === 1;
  const [search, setSearch] = useState("");
  const [module, setModule] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [open, setOpen] = useState(null);
  const list = usePaged((page) => logsApi.audit({ search, module, from, to, page, pageSize: 25 }).then(asPaged), [search, module, from, to]);
  const modules = useLoad(() => logsApi.auditModules().catch(() => []), []);
  const filtered = !!(search || module || from || to);

  return (
    <Screen onRefresh={list.reload} refreshing={list.loading && list.page > 0}>
      <Text style={[s.muted, { marginBottom: 12 }]}>{isSuperAdmin ? "Who signed in and what they changed, in every company." : "Who signed in and what they changed in your company."}</Text>
      <SearchBox value={search} onChange={setSearch} placeholder="Email, record or action" delay={400} />
      <Picker label="Where" value={module} onChange={setModule} search options={[["", "Everywhere"], ...(modules.data || []).map((m) => [m, m])]} />
      <View style={{ flexDirection: "row", gap: 10, marginBottom: 14 }}>
        <DateField label="From" value={from} onChange={setFrom} max={to || undefined} />
        <DateField label="To" value={to} onChange={setTo} min={from || undefined} />
      </View>

      {!!list.error && <ErrorBox message={list.error} onRetry={list.reload} />}
      {list.loading && list.page === 0 && <Loading />}
      {list.page > 0 && !list.error && (
        <Card title={plural(list.total, "entry").replace("entrys", "entries")}>
          {list.items.length === 0 && <Empty text={filtered ? "Nothing matches these filters." : "Nothing recorded yet. New changes and sign-ins will appear here."} />}
          {list.items.map((r, i) => (
            <Tap key={r.auditId} onPress={() => setOpen(r)} accessibilityRole="button" accessibilityLabel={`View details of ${r.module} ${r.action}`} style={rowStyle(i)}>
              <View style={{ flexDirection: "row", alignItems: "flex-start" }}>
                <View style={{ flex: 1, paddingRight: 8 }}>
                  <Text style={[s.body, { fontWeight: "600" }]}>{who(r)}</Text>
                  <Text style={s.muted}>{[r.roleName || (r.userName ? "" : "No matching login"), isSuperAdmin && (r.companyName || "Platform")].filter(Boolean).join(" · ")}</Text>
                  <Text style={s.muted}>{r.module}{r.entityName ? ` · ${r.entityName}` : ""}</Text>
                  <Text style={[s.muted, { fontSize: 12.5 }]}>{localDate(r.createdOn)}, {clockTime(r.createdOn)}</Text>
                </View>
                <Badge label={r.action} tone={tone(r.action)} />
              </View>
            </Tap>
          ))}
          {list.hasMore && <Button title="Show more" variant="ghost" onPress={list.more} loading={list.loading} style={{ marginTop: 10 }} />}
        </Card>
      )}

      {!!open && <Detail row={open} showCompany={isSuperAdmin} onClose={() => setOpen(null)} />}
    </Screen>
  );
}

function Detail({ row, showCompany, onClose }) {
  const changes = readChanges(row.changes);
  const hasOld = changes.some((c) => c.old != null);
  const hasNew = changes.some((c) => c.new != null);
  return (
    <Sheet visible onClose={onClose} title={`${row.module}: ${String(row.action || "").toLowerCase()}`}>
      <Line label="When" value={`${localDate(row.createdOn)}, ${clockTime(row.createdOn)}`} />
      <Line label="Who" value={[who(row), row.userName && row.userEmail, row.roleName].filter(Boolean).join(", ")} />
      {showCompany && <Line label="Company" value={row.companyName || "Platform"} />}
      <Line label="Record" value={row.entityName} />
      <Line label="IP address" value={row.ipAddress || "—"} />
      <Line label="Browser" value={row.userAgent || "—"} />
      {changes.length > 0 && (
        <View style={{ marginTop: 10 }}>
          <Text style={s.label}>Changes</Text>
          <ScrollView style={{ maxHeight: 320 }} nestedScrollEnabled>
            {changes.map((c, i) => (
              <View key={`${c.field}-${i}`} style={{ paddingVertical: 8, borderTopWidth: i ? 1 : 0, borderTopColor: C.line }}>
                <Text style={[s.body, { fontWeight: "700" }]}>{fieldName(c.field)}</Text>
                {hasOld && (
                  <View style={{ flexDirection: "row", alignItems: "flex-start", marginTop: 2 }}>
                    <Text style={[s.muted, { width: 110 }]}>{hasNew ? "Before" : "Removed value"}</Text>
                    <Text style={[s.body, { flex: 1, color: C.red, textDecorationLine: hasNew ? "line-through" : "none" }]}>{c.old ?? "Empty"}</Text>
                  </View>
                )}
                {hasNew && (
                  <View style={{ flexDirection: "row", alignItems: "flex-start", marginTop: 2 }}>
                    <Text style={[s.muted, { width: 110 }]}>{hasOld ? "After" : "Value"}</Text>
                    <Text style={[s.body, { flex: 1, color: C.accent }]}>{c.new ?? "Empty"}</Text>
                  </View>
                )}
              </View>
            ))}
          </ScrollView>
        </View>
      )}
      <Button title="Close" variant="ghost" onPress={onClose} style={{ marginTop: 12 }} />
    </Sheet>
  );
}
