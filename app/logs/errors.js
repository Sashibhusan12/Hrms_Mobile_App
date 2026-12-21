import React, { useEffect, useState } from "react";
import { ScrollView, Text, View } from "react-native";
import { plural } from "../../src/lib/format";
import { Button, C, Card, Empty, ErrorBox, Loading, Screen, s, Tap } from "../../src/components/ui";
import { Line, SearchBox, Sheet, usePaged } from "../../src/components/kit";
import { DateField, asPaged, clockTime, dateTime, localDate, logsApi, rowStyle } from "../../src/screens/settings/shared";

/** Every request that failed on the server, like the website's Error log. The server only lets the SuperAdmin in. */
export default function ErrorLog() {
  const [search, setSearch] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [openId, setOpenId] = useState(null);
  const list = usePaged((page) => logsApi.errors({ search, from, to, page, pageSize: 25 }).then(asPaged), [search, from, to]);
  const filtered = !!(search || from || to);

  return (
    <Screen onRefresh={list.reload} refreshing={list.loading && list.page > 0}>
      <Text style={[s.muted, { marginBottom: 12 }]}>Every request that failed on the server, newest first. Users see the reference in the error message.</Text>
      <SearchBox value={search} onChange={setSearch} placeholder="Reference, message, path or email" delay={400} />
      <View style={{ flexDirection: "row", gap: 10, marginBottom: 14 }}>
        <DateField label="From" value={from} onChange={setFrom} max={to || undefined} />
        <DateField label="To" value={to} onChange={setTo} min={from || undefined} />
      </View>

      {!!list.error && <ErrorBox message={list.error} onRetry={list.reload} />}
      {list.loading && list.page === 0 && <Loading />}
      {list.page > 0 && !list.error && (
        <Card title={plural(list.total, "error")}>
          {list.items.length === 0 && <Empty text={filtered ? "No errors match these filters." : "No errors recorded."} />}
          {list.items.map((r, i) => (
            <Tap key={r.errorId} onPress={() => setOpenId(r.errorId)} accessibilityRole="button" accessibilityLabel={`View error ${r.reference}`} style={rowStyle(i)}>
              <View style={{ flexDirection: "row", alignItems: "flex-start" }}>
                <View style={{ flex: 1, paddingRight: 8 }}>
                  <Text style={[s.body, { fontWeight: "600" }]} numberOfLines={1}>{r.errorType}</Text>
                  <Text style={s.muted} numberOfLines={2}>{r.message}</Text>
                  <Text style={s.muted} numberOfLines={1}>{r.method} {r.statusCode} · {r.path}</Text>
                  <Text style={s.muted} numberOfLines={1}>{r.userEmail || "Not signed in"}{r.companyName ? ` · ${r.companyName}` : ""}</Text>
                  <Text style={[s.muted, { fontSize: 12.5 }]}>{localDate(r.createdOn)}, {clockTime(r.createdOn)}</Text>
                </View>
                <View style={{ backgroundColor: C.redSoft, borderRadius: 8, paddingHorizontal: 8, paddingVertical: 3 }}>
                  <Text style={{ color: C.red, fontWeight: "700", fontSize: 12.5 }}>{r.reference}</Text>
                </View>
              </View>
            </Tap>
          ))}
          {list.hasMore && <Button title="Show more" variant="ghost" onPress={list.more} loading={list.loading} style={{ marginTop: 10 }} />}
        </Card>
      )}

      {!!openId && <Detail id={openId} onClose={() => setOpenId(null)} />}
    </Screen>
  );
}

function Detail({ id, onClose }) {
  const [e, setE] = useState(null);
  const [error, setError] = useState("");
  const load = () => { setError(""); logsApi.error(id).then(setE, (x) => setError(x.message)); };
  useEffect(load, [id]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <Sheet visible onClose={onClose} title={e ? `Error ${e.reference}` : "Error"}>
      {error ? <ErrorBox message={error} onRetry={load} /> : !e ? <Loading rows={1} /> : (
        <>
          <Line label="When" value={dateTime(e.createdOn)} />
          <Line label="Request" value={`${e.method} ${e.path}`} />
          <Line label="Status" value={e.statusCode} />
          <Line label="User" value={e.userEmail || "Not signed in"} />
          <Line label="Company" value={e.companyName || "—"} />
          <Line label="IP address" value={e.ipAddress || "—"} />
          <Line label="Type" value={e.errorType} />
          <Line label="Message" value={e.message} />
          {!!e.stackTrace && (
            <ScrollView style={{ maxHeight: 260, marginTop: 10, backgroundColor: C.graySoft, borderRadius: 10 }} nestedScrollEnabled accessibilityLabel="Stack trace">
              <ScrollView horizontal nestedScrollEnabled>
                <Text selectable style={{ fontFamily: "monospace", fontSize: 11.5, color: C.ink, padding: 10 }}>{e.stackTrace}</Text>
              </ScrollView>
            </ScrollView>
          )}
        </>
      )}
      <Button title="Close" variant="ghost" onPress={onClose} style={{ marginTop: 12 }} />
    </Sheet>
  );
}
