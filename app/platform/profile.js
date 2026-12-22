import React, { useEffect, useState } from "react";
import { Image, Text, View } from "react-native";
import { Alert } from "../../src/components/AlertHost";
import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { router } from "expo-router";
import { get, put } from "../../src/lib/api";
import { useSession } from "../../src/lib/session";
import { openWeb } from "../../src/lib/menus";
import { formatDate } from "../../src/lib/format";
import { Button, C, Card, ErrorBox, Field, GRADIENT, Loading, Row, Screen, s, Tap, useLoad } from "../../src/components/ui";

/**
 * Profile (website: /app/profile). The signed-in user's account: name, phone and photo.
 * Changing the photo needs a file, so that one action opens the website page.
 */
const pick = (d, k) => d?.[k] ?? d?.[k.charAt(0).toLowerCase() + k.slice(1)];

export default function Profile() {
  const { user } = useSession();
  const { data, error, loading, reload } = useLoad(async () => {
    const r = await get(`/LoginResistarion/getusersbyid/${user?.userId}`);
    return Array.isArray(r) ? r[0] || null : r;
  }, [user?.userId]);
  const [editing, setEditing] = useState(false);
  const [form, setForm] = useState({ firstName: "", lastName: "", phone: "" });
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");

  useEffect(() => {
    if (data && !editing) setForm({ firstName: pick(data, "FirstName") || "", lastName: pick(data, "LastName") || "", phone: pick(data, "PhoneNumber") || "" });
  }, [data, editing]);

  if (loading && !data) return <Screen><Loading /></Screen>;
  if (error && !data) return <Screen><ErrorBox message={error} onRetry={reload} /></Screen>;

  const d = data || {};
  const name = `${form.firstName} ${form.lastName}`.trim() || user?.name || "—";
  const initials = ((form.firstName[0] || "") + (form.lastName[0] || "")).toUpperCase() || "U";
  const photo = pick(d, "ProfileUrl");
  const joined = pick(d, "JoinDate") || pick(d, "CreatedOn");

  const save = async () => {
    setBusy(true); setErr("");
    try {
      await put(`/LoginResistarion/updateuser/${user?.userId}`, { FirstName: form.firstName, LastName: form.lastName, PhoneNumber: form.phone });
      setEditing(false);
      reload();
      Alert.alert("Saved", "Profile updated.");
    } catch (x) { setErr(x.message); } finally { setBusy(false); }
  };

  return (
    <Screen onRefresh={reload} refreshing={loading && !!data}>
      <LinearGradient colors={GRADIENT} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ borderRadius: 22, padding: 20, alignItems: "center", marginBottom: 14 }}>
        <View>
          <View style={{ width: 96, height: 96, borderRadius: 48, borderWidth: 3, borderColor: C.gold, overflow: "hidden", backgroundColor: C.brand2, alignItems: "center", justifyContent: "center" }}>
            {photo ? <Image source={{ uri: photo }} style={{ width: 96, height: 96 }} accessibilityLabel="Profile photo" />
              : <Text style={{ color: "#fff", fontSize: 34, fontWeight: "800" }}>{initials}</Text>}
          </View>
          <Tap onPress={() => openWeb("/app/profile", "Profile")} accessibilityLabel="Change profile photo"
            style={{ position: "absolute", right: -2, bottom: -2, width: 34, height: 34, borderRadius: 17, backgroundColor: C.gold, alignItems: "center", justifyContent: "center", borderWidth: 2, borderColor: "#fff" }}>
            <Ionicons name="camera" size={17} color={C.brand} />
          </Tap>
        </View>
        <Text style={{ color: "#fff", fontSize: 21, fontWeight: "800", marginTop: 12 }}>{name}</Text>
        <Text style={{ color: "rgba(255,255,255,0.8)", marginTop: 2 }}>{pick(d, "RoleName") || "—"}</Text>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 6, marginTop: 10, backgroundColor: "rgba(255,255,255,0.12)", paddingHorizontal: 12, paddingVertical: 6, borderRadius: 20 }}>
          <Ionicons name="calendar" size={14} color={C.gold} />
          <Text style={{ color: "#fff", fontSize: 13 }}>Joined {joined ? formatDate(joined) : "—"}</Text>
        </View>
      </LinearGradient>

      <Card title="Personal information" right={!editing ? (
        <Tap onPress={() => { setErr(""); setEditing(true); }} accessibilityRole="button" style={{ flexDirection: "row", alignItems: "center", gap: 4 }}>
          <Ionicons name="create-outline" size={17} color={C.accent} /><Text style={{ color: C.accent, fontWeight: "700" }}>Edit</Text>
        </Tap>
      ) : null}>
        {editing ? (
          <>
            <Field label="First name" value={form.firstName} onChangeText={(t) => setForm({ ...form, firstName: t })} />
            <Field label="Last name" value={form.lastName} onChangeText={(t) => setForm({ ...form, lastName: t })} />
            <Field label="Phone number" value={form.phone} onChangeText={(t) => setForm({ ...form, phone: t })} keyboardType="phone-pad" />
            {!!err && <ErrorBox message={err} />}
            <View style={{ flexDirection: "row", gap: 10 }}>
              <Button title="Cancel" variant="ghost" onPress={() => setEditing(false)} style={{ flex: 1 }} />
              <Button title="Save changes" onPress={save} loading={busy} style={{ flex: 1 }} />
            </View>
          </>
        ) : (
          <>
            <Row label="First name" value={form.firstName || "—"} />
            <Row label="Last name" value={form.lastName || "—"} />
            <Row label="Email" value={pick(d, "Email") || user?.email || "—"} />
            <Row label="Phone" value={form.phone || "—"} />
            <Row label="Position" value={pick(d, "RoleName") || "—"} />
            <Row label="Designation" value={pick(d, "DesignationName") || "—"} />
            <Row label="Location" value={pick(d, "Loaction") || pick(d, "Location") || "—"} />
          </>
        )}
      </Card>
      <Button title="Change password" variant="soft" icon={<Ionicons name="key" size={18} color={C.brand} />} onPress={() => router.push("/platform/settings")} />
      <Text style={[s.muted, { marginTop: 10, textAlign: "center" }]}>To change the photo, tap the camera. It opens the website page.</Text>
    </Screen>
  );
}
