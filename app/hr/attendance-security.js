import React, { useMemo, useState } from "react";
import { Image, Linking, Text, View } from "react-native";
import { Alert } from "../../src/components/AlertHost";
import { router } from "expo-router";
import * as Location from "expo-location";
import { Ionicons } from "@expo/vector-icons";
import { del, get, put } from "../../src/lib/api";
import { formatDate } from "../../src/lib/format";
import { Badge, Button, C, Card, Empty, ErrorBox, Field, Loading, Screen, s, Tap } from "../../src/components/ui";
import { Chips, SearchBox, Sheet } from "../../src/components/kit";
import { MoreButton, Stats, useData, useSlice } from "../../src/screens/reports/common";

/** Attendance → Face & Location: who has a face enrolled, and each branch's office location and radius. */
const mapsLink = (lat, lng) => `https://www.google.com/maps?q=${lat},${lng}`;

export default function AttendanceSecurity() {
  const [tab, setTab] = useState("faces");
  return (
    <Screen>
      <Text style={[s.muted, { marginBottom: 12 }]}>Employees check in and out with a face match, from inside the office radius. Both are checked on the server.</Text>
      <Chips options={[["faces", "Face enrolment"], ["locations", "Office locations"]]} value={tab} onChange={setTab} />
      {tab === "faces" ? <Faces /> : <Locations />}
    </Screen>
  );
}

/* ── Faces ──────────────────────────────────────────────────────────── */

function Faces() {
  const { data, error, loading, reload } = useData(() => get("/Attendance/faces"), []);
  const [search, setSearch] = useState("");
  const [viewing, setViewing] = useState(null);
  const all = useMemo(() => data || [], [data]);
  const rows = useMemo(() => {
    const q = search.toLowerCase();
    return all.filter((r) => !q || `${r.fullName} ${r.employeeCode} ${r.departmentName}`.toLowerCase().includes(q));
  }, [all, search]);
  const slice = useSlice(rows);
  const enrolled = all.filter((r) => r.enrolled).length;

  const remove = (r) => Alert.alert("Remove enrolled face?", `${r.fullName} will not be able to check in or out until their face is enrolled again.`, [
    { text: "Keep", style: "cancel" },
    { text: "Remove", style: "destructive", onPress: async () => {
      try { await del(`/Attendance/faces/${r.employeeId}`); reload(); } catch (e) { Alert.alert("Could not remove", e.message); }
    } },
  ]);
  const enroll = (r) => router.push({ pathname: "/hr/face-enroll", params: { employeeId: r.employeeId, name: r.fullName } });

  return (
    <>
      <Stats items={[
        { label: "Active employees", value: all.length, tone: "gray" },
        { label: "Faces enrolled", value: enrolled, tone: "green" },
        { label: "Can't check in yet", value: all.length - enrolled, tone: "amber" },
      ]} />
      <SearchBox value={search} onChange={setSearch} placeholder="Name, code or department" delay={200} />
      {!!error && <ErrorBox message={error} onRetry={reload} />}
      {loading && !data ? <Loading /> : (
        <Card title={`${rows.length} employee${rows.length === 1 ? "" : "s"}`}>
          {rows.length === 0 && <Empty text="No active employees." />}
          {slice.shown.map((r, i) => (
            <View key={r.employeeId} style={{ paddingVertical: 11, borderTopWidth: i ? 1 : 0, borderTopColor: C.line }}>
              <View style={{ flexDirection: "row", alignItems: "center" }}>
                <View style={{ flex: 1, paddingRight: 8 }}>
                  <Text style={[s.body, { fontWeight: "700" }]}>{r.fullName}</Text>
                  <Text style={s.muted}>{r.employeeCode} · {r.departmentName || "—"}{r.branchName ? ` · ${r.branchName}` : ""}</Text>
                </View>
                {r.enrolled ? (
                  <View style={{ alignItems: "flex-end", gap: 4 }}>
                    <Badge label="Enrolled" tone="green" />
                    <Badge label={r.enrollmentSource === "Self" ? "Self" : "HR"} tone={r.enrollmentSource === "Self" ? "blue" : "gray"} />
                  </View>
                ) : <Badge label="Not enrolled" tone="amber" />}
              </View>
              {r.enrolled && <Text style={[s.muted, { marginTop: 2 }]}>{formatDate(r.enrolledOn)}{r.enrollmentSource === "Self" ? " · check the photo" : ""}</Text>}
              <View style={{ flexDirection: "row", gap: 8, marginTop: 8 }}>
                {r.enrolled && <Button small variant="ghost" title="View" onPress={() => setViewing(r)} style={{ flex: 1 }} icon={<Ionicons name="eye-outline" size={16} color={C.accent} />} />}
                <Button small variant={r.enrolled ? "ghost" : "primary"} title={r.enrolled ? "Re-enrol" : "Enrol"} onPress={() => enroll(r)} style={{ flex: 1 }}
                  icon={<Ionicons name="camera-outline" size={16} color={r.enrolled ? C.accent : "#fff"} />} />
                {r.enrolled && <Button small variant="danger" title="Remove" onPress={() => remove(r)} style={{ flex: 1 }} icon={<Ionicons name="trash-outline" size={16} color="#fff" />} />}
              </View>
            </View>
          ))}
          <MoreButton slice={slice} />
        </Card>
      )}
      {viewing && <PhotoSheet employee={viewing} onClose={() => setViewing(null)} />}
    </>
  );
}

function PhotoSheet({ employee, onClose }) {
  const { data, error, loading } = useData(() => get(`/Attendance/faces/${employee.employeeId}`), [employee.employeeId]);
  return (
    <Sheet visible onClose={onClose} title="Enrolled face" subtitle={employee.fullName}>
      {loading ? <Loading rows={1} /> : error ? <ErrorBox message={error} /> : data?.photo ? (
        <Image source={{ uri: data.photo }} accessibilityLabel={`Enrolled face of ${employee.fullName}`}
          style={{ width: "100%", aspectRatio: 0.78, borderRadius: 14, transform: [{ scaleX: -1 }], backgroundColor: C.graySoft }} resizeMode="cover" />
      ) : <Empty text="No photo stored." />}
      {!!data?.enrolledOn && <Text style={[s.muted, { marginTop: 8 }]}>Enrolled on {formatDate(data.enrolledOn)}</Text>}
      <Button title="Close" variant="ghost" onPress={onClose} style={{ marginTop: 12 }} />
    </Sheet>
  );
}

/* ── Office locations ───────────────────────────────────────────────── */

function Locations() {
  const { data, error, loading, reload } = useData(() => get("/Attendance/geo-fences"), []);
  const [editing, setEditing] = useState(null);
  const rows = data || [];
  return (
    <>
      <Text style={[s.muted, { marginBottom: 12 }]}>When a branch has a location, its employees must be inside the radius to check in or out. Branches without a location skip the distance check (the face check still applies).</Text>
      {!!error && <ErrorBox message={error} onRetry={reload} />}
      {loading && !data ? <Loading /> : (
        <Card>
          {rows.length === 0 && <Empty text="No branches yet. Add one in Organization Setup → Branch." />}
          {rows.map((r, i) => (
            <Tap key={r.branchId} onPress={() => setEditing(r)} accessibilityRole="button" accessibilityLabel={`Office location for ${r.branchName}`}
              style={{ paddingVertical: 11, borderTopWidth: i ? 1 : 0, borderTopColor: C.line }}>
              <View style={{ flexDirection: "row", alignItems: "center" }}>
                <View style={{ width: 40, height: 40, borderRadius: 12, backgroundColor: r.isConfigured ? C.accentSoft : C.graySoft, alignItems: "center", justifyContent: "center", marginRight: 12 }}>
                  <Ionicons name="location" size={20} color={r.isConfigured ? C.accent : C.gray} />
                </View>
                <View style={{ flex: 1, paddingRight: 8 }}>
                  <Text style={[s.body, { fontWeight: "700" }]}>{r.branchName}</Text>
                  <Text style={s.muted}>{[r.city, `${r.employeeCount ?? 0} employees`].filter(Boolean).join(" · ")}</Text>
                  <Text style={s.muted}>{r.isConfigured ? `${Number(r.latitude).toFixed(5)}, ${Number(r.longitude).toFixed(5)} · ${r.radiusMeters} m` : "Location not set"}</Text>
                </View>
                <Badge label={r.isConfigured ? "On" : "Off"} tone={r.isConfigured ? "green" : "gray"} />
              </View>
            </Tap>
          ))}
        </Card>
      )}
      {editing && <LocationSheet branch={editing} onClose={() => setEditing(null)} onSaved={() => { setEditing(null); reload(); }} />}
    </>
  );
}

function LocationSheet({ branch, onClose, onSaved }) {
  const [form, setForm] = useState({
    latitude: branch.latitude != null ? String(branch.latitude) : "",
    longitude: branch.longitude != null ? String(branch.longitude) : "",
    radiusMeters: String(branch.radiusMeters ?? 100),
  });
  const [accuracy, setAccuracy] = useState(null);
  const [busy, setBusy] = useState("");
  const [err, setErr] = useState("");
  const set = (k) => (v) => setForm((f) => ({ ...f, [k]: v }));

  const useMine = async () => {
    setBusy("locate"); setErr("");
    try {
      const perm = await Location.requestForegroundPermissionsAsync();
      if (perm.status !== "granted") throw new Error("Location permission is off. Allow location for Staffique in the phone's settings.");
      if (!(await Location.hasServicesEnabledAsync())) throw new Error("Location (GPS) is off. Turn it on and try again.");
      const p = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Highest });
      setForm((f) => ({ ...f, latitude: p.coords.latitude.toFixed(6), longitude: p.coords.longitude.toFixed(6) }));
      setAccuracy(Math.round(p.coords.accuracy || 0));
    } catch (e) { setErr(e.message); } finally { setBusy(""); }
  };

  const save = async (clear) => {
    const body = clear
      ? { latitude: null, longitude: null, radiusMeters: null }
      : { latitude: Number(form.latitude), longitude: Number(form.longitude), radiusMeters: Number(form.radiusMeters) || 100 };
    if (!clear && (form.latitude.trim() === "" || form.longitude.trim() === "" || isNaN(body.latitude) || isNaN(body.longitude))) {
      setErr("Enter both latitude and longitude, or use your current location.");
      return;
    }
    setBusy(clear ? "off" : "save"); setErr("");
    try {
      await put(`/Attendance/geo-fences/${branch.branchId}`, body);
      Alert.alert(clear ? "Location check turned off" : "Office location saved", clear ? `${branch.branchName} no longer checks distance.` : `${branch.branchName} now checks distance.`);
      onSaved();
    } catch (e) { setErr(e.message); } finally { setBusy(""); }
  };

  const hasPoint = form.latitude.trim() !== "" && form.longitude.trim() !== "";
  return (
    <Sheet visible onClose={onClose} title="Office location" subtitle={branch.branchName}>
      <Text style={[s.muted, { marginBottom: 12 }]}>Employees of this branch can only check in or out inside the radius. Stand at the office and use your current location for the best point.</Text>
      <Button title="Use my current location" variant="soft" onPress={useMine} loading={busy === "locate"} disabled={!!busy && busy !== "locate"}
        icon={<Ionicons name="locate" size={18} color={C.brand} />} style={{ marginBottom: 10 }} />
      {accuracy !== null && <Text style={[s.muted, { marginBottom: 10 }]}>Found to within about {accuracy} m.{accuracy > 50 ? " That's not very exact. Try again near a window or outdoors." : ""}</Text>}
      <View style={{ flexDirection: "row", gap: 10 }}>
        <View style={{ flex: 1 }}><Field label="Latitude" value={form.latitude} onChangeText={set("latitude")} keyboardType="numbers-and-punctuation" placeholder="20.296100" /></View>
        <View style={{ flex: 1 }}><Field label="Longitude" value={form.longitude} onChangeText={set("longitude")} keyboardType="numbers-and-punctuation" placeholder="85.824500" /></View>
      </View>
      <Field label="Allowed radius (metres)" value={form.radiusMeters} onChangeText={set("radiusMeters")} keyboardType="number-pad" hint="Between 10 and 50000" />
      {hasPoint && (
        <Tap onPress={() => Linking.openURL(mapsLink(form.latitude, form.longitude))} accessibilityRole="link" style={{ marginBottom: 12 }}>
          <Text style={{ color: C.accent, fontWeight: "700" }}>Check this point on Google Maps ↗</Text>
        </Tap>
      )}
      {!!err && <ErrorBox message={err} />}
      <View style={{ flexDirection: "row", gap: 10 }}>
        <Button title="Cancel" variant="ghost" onPress={onClose} style={{ flex: 1 }} />
        <Button title="Save" onPress={() => save(false)} loading={busy === "save"} disabled={!!busy && busy !== "save"} style={{ flex: 1 }} />
      </View>
      {branch.isConfigured && (
        <Button title="Turn off location check" variant="danger" onPress={() => Alert.alert("Turn off location check?", `${branch.branchName} will stop checking distance.`, [
          { text: "Keep", style: "cancel" }, { text: "Turn off", style: "destructive", onPress: () => save(true) },
        ])} loading={busy === "off"} disabled={!!busy && busy !== "off"} style={{ marginTop: 10 }} />
      )}
    </Sheet>
  );
}
