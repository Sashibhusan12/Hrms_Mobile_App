import React, { useEffect, useState } from "react";
import { ActivityIndicator, Image, StyleSheet, Text, View } from "react-native";
import { Alert } from "../../../components/AlertHost";
import { router } from "expo-router";
import { LinearGradient } from "expo-linear-gradient";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import Constants from "expo-constants";
import { formatDate, formatMinutes, monthName } from "../../../lib/format";
import { ROLE_NAMES, useSession } from "../../../lib/session";
import { photoFileAsync, profileApi } from "../../../lib/leaveProfileApi";
import { Button, C, Card, ErrorBox, GRADIENT, Loading, Row, Screen, s, Tap, useLoad } from "../../../components/ui";
import { num } from "../leave/leaveUi";
import ProfileEditSheet from "./ProfileEditSheet";
import { changePhoto } from "./photo";
import { canUseFingerprint, fingerprintEmail, turnOffFingerprint } from "../../../lib/fingerprint";

const initials = (name) => (name || "?").split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]).join("").toUpperCase();
const dash = (v) => (v === null || v === undefined || v === "" ? "—" : String(v));

/** "2y 4m" since the joining date. */
function withUs(joined) {
  if (!joined) return "—";
  const [y, m] = String(joined).slice(0, 10).split("-").map(Number);
  const now = new Date();
  let months = (now.getFullYear() - y) * 12 + (now.getMonth() + 1 - m);
  if (months < 0) months = 0;
  return months >= 12 ? `${Math.floor(months / 12)}y ${months % 12}m` : `${months}m`;
}

export function Avatar({ url, name, size = 84, ring = C.gold }) {
  // The photo is downloaded with the login token and shown from the phone; initials until it is there.
  // A photo that fails shows initials, but only for that exact file: a new photo is tried again.
  const [file, setFile] = useState(null);
  const [brokenUri, setBrokenUri] = useState(null);
  useEffect(() => {
    let live = true;
    setFile(null);
    photoFileAsync(url).then((u) => { if (live) setFile(u); });
    return () => { live = false; };
  }, [url]);
  const src = file && file !== brokenUri ? { uri: file } : null;
  return (
    <View style={{ width: size, height: size, borderRadius: size / 2, borderWidth: 2.5, borderColor: ring, backgroundColor: "rgba(255,255,255,0.12)", alignItems: "center", justifyContent: "center", overflow: "hidden" }}>
      {src ? <Image source={src} style={{ width: size, height: size }} accessibilityLabel="Profile photo"
          onError={(e) => { console.warn("Photo did not load:", src.uri, e?.nativeEvent?.error); setBrokenUri(src.uri); }} />
        : <Text style={{ color: "#fff", fontSize: size * 0.34, fontWeight: "800" }}>{initials(name)}</Text>}
    </View>
  );
}

function Hero({ p, inTab, onPhoto, photoBusy, canPhoto }) {
  const insets = useSafeAreaInsets();
  const leftDays = (p.summary?.leaveBalances || []).reduce((n, b) => n + Number(b.available || 0), 0);
  const present = Number(p.summary?.attendance?.present || 0) + Number(p.summary?.attendance?.late || 0);
  return (
    <LinearGradient colors={GRADIENT} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={[ps.hero, { paddingTop: (inTab ? insets.top : 0) + 20 }]}>
      <View style={{ alignItems: "center" }}>
        <Tap onPress={canPhoto ? onPhoto : undefined} disabled={!canPhoto || photoBusy} accessibilityRole="button" accessibilityLabel="Change photo" scale={0.95}>
          <Avatar key={p.photoUrl || "none"} url={p.photoUrl} name={p.fullName} size={92} />
          {canPhoto && (
            <View style={ps.camera}>{photoBusy ? <ActivityIndicator size="small" color={C.brand} /> : <Ionicons name="camera" size={16} color={C.brand} />}</View>
          )}
        </Tap>
        <Text style={{ color: "#fff", fontSize: 23, fontWeight: "800", marginTop: 12, letterSpacing: -0.3, textAlign: "center" }}>{p.fullName}</Text>
        <Text style={{ color: "#cfe3db", fontSize: 14.5, marginTop: 2, textAlign: "center" }}>{[p.designationName, p.departmentName].filter(Boolean).join(" · ") || " "}</Text>
        {!!p.employeeCode && <View style={ps.code}><Text style={{ color: C.gold, fontWeight: "800", fontSize: 12.5, letterSpacing: 0.6 }}>{p.employeeCode}</Text></View>}
        <Text style={{ color: "#a9c7bb", fontSize: 13, marginTop: 8, textAlign: "center" }}>
          {[p.branchName, p.reportingManagerName ? `Manager: ${p.reportingManagerName}` : ""].filter(Boolean).join("  ·  ")}
        </Text>
      </View>
      <View style={ps.stats}>
        <Stat value={String(present)} label="Days at work" />
        <View style={ps.statLine} />
        <Stat value={num(leftDays)} label="Leave left" />
        <View style={ps.statLine} />
        <Stat value={withUs(p.joiningDate)} label="With us" />
      </View>
    </LinearGradient>
  );
}

const Stat = ({ value, label }) => (
  <View style={{ flex: 1, alignItems: "center" }}>
    <Text style={{ color: "#fff", fontSize: 19, fontWeight: "800" }}>{value}</Text>
    <Text style={{ color: "#a9c7bb", fontSize: 12.5, marginTop: 2 }}>{label}</Text>
  </View>
);

const Tag = ({ text, tone = C.ink2 }) => <Text style={{ color: tone, fontSize: 12.5, fontWeight: "700" }}>{text}</Text>;

function LinkItem({ icon, label, hint, onPress, danger }) {
  return (
    <Tap onPress={onPress} accessibilityRole="button" style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", paddingVertical: 12, opacity: pressed ? 0.6 : 1 })}>
      <View style={{ width: 38, height: 38, borderRadius: 10, backgroundColor: danger ? C.redSoft : C.accentSoft, alignItems: "center", justifyContent: "center", marginRight: 12 }}>
        <Ionicons name={icon} size={20} color={danger ? C.red : C.accent} />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={[s.body, { fontWeight: "600" }, danger && { color: C.red }]}>{label}</Text>
        {!!hint && <Text style={s.muted}>{hint}</Text>}
      </View>
      {!danger && <Ionicons name="chevron-forward" size={20} color={C.ink2} />}
    </Tap>
  );
}

/** Fingerprint sign-in on/off. It is turned on after a password sign-in (the password is needed once). */
function FingerprintRow() {
  const [st, setSt] = useState(null); // { ready, email }
  useEffect(() => {
    let live = true;
    Promise.all([canUseFingerprint(), fingerprintEmail()]).then(([ready, email]) => { if (live) setSt({ ready, email }); });
    return () => { live = false; };
  }, []);
  if (!st?.ready) return null;
  if (!st.email) {
    return <LinkItem icon="finger-print-outline" label="Fingerprint sign-in: off" hint="To turn it on, sign out and sign in with your password once." onPress={() => {}} />;
  }
  const off = () => Alert.alert("Turn off fingerprint sign-in?", "You will sign in with your password, and the app will no longer lock.", [
    { text: "Keep it", style: "cancel" },
    { text: "Turn off", style: "destructive", onPress: async () => { await turnOffFingerprint(); setSt((v) => ({ ...v, email: "" })); } },
  ]);
  return <LinkItem icon="finger-print-outline" label="Fingerprint sign-in: on" hint="Also locks the app when you open it. Tap to turn it off." onPress={off} />;
}

/** Payslips, alerts, the full menu, server and sign out — the bottom bar of employees has no Menu, Alerts or Me tab. */
function Links() {
  const { user, signOut, server, website, can } = useSession();
  const out = () => Alert.alert("Sign out?", "You can sign in again with your password (or fingerprint, if it is on).", [
    { text: "Stay", style: "cancel" },
    { text: "Sign out", style: "destructive", onPress: async () => { await signOut(); router.replace("/login"); } },
  ]);
  return (
    <>
      <Card title="More">
        {can("/app/ess/payslips") && <LinkItem icon="wallet-outline" label="My payslips" onPress={() => router.push("/my-payslips")} />}
        <LinkItem icon="notifications-outline" label="Notifications" onPress={() => router.push("/notifications")} />
        <LinkItem icon="grid-outline" label="All pages (menu)" onPress={() => router.navigate("/(tabs)/menu")} />
      </Card>
      <Card title="Settings">
        <View style={{ paddingVertical: 8 }}>
          <Text style={[s.body, { fontWeight: "700" }]}>{user?.name || "Signed in"}</Text>
          <Text style={s.muted}>{user?.email}{user?.email ? " · " : ""}{ROLE_NAMES[user?.role] || "User"}</Text>
        </View>
        <FingerprintRow />
        <LinkItem icon="server-outline" label="Server address" hint={website && website !== server ? `${server}\nWebsite: ${website}` : server} onPress={() => router.push("/server")} />
        <LinkItem icon="log-out-outline" label="Sign out" danger onPress={out} />
      </Card>
      <Text style={[s.muted, { textAlign: "center" }]}>Staffique {Constants.expoConfig?.version || ""}</Text>
    </>
  );
}

/**
 * The person's profile: photo, work and personal details (bank and ID numbers hidden), this month and leave.
 * They can change their photo and a few contact details; HR changes the rest.
 * `inTab` = the Profile tab (also shows payslips, notifications, menu, server and sign out).
 */
export default function ProfileView({ inTab = false }) {
  const { data: p, error, loading, reload, setData } = useLoad(() => profileApi.get());
  const [editing, setEditing] = useState(false);
  const [photoBusy, setPhotoBusy] = useState(false);

  const editable = p?.editable || [];
  const canEdit = ["mobile", "personalEmail", "bloodGroup", "addresses", "emergencyContacts"].some((f) => editable.includes(f));

  const photo = () => Alert.alert("Change photo", "Your photo must be square. You can crop it after you pick it.", [
    { text: "Cancel", style: "cancel" },
    { text: "Gallery", onPress: () => upload("gallery") },
    { text: "Camera", onPress: () => upload("camera") },
  ]);
  const upload = async (source) => {
    setPhotoBusy(true);
    try {
      const r = await changePhoto(source);
      if (__DEV__) console.log("[photo] upload result", r ? "saved" : "cancelled");
      if (r) {
        console.log("Photo upload answer:", JSON.stringify(r));
        setData({ ...p, photoUrl: r.photoUrl || p.photoUrl, photoFromApi: true });
        reload(); // fetch the profile again so the photo address is the server's own
        Alert.alert("Photo saved", r.message || "Profile photo updated.");
      }
    } catch (e) {
      if (__DEV__) console.log("[photo] failed", e?.status, e?.message, String(e?.stack || "").split("\n").slice(0, 3).join(" | "));
      Alert.alert("Photo not saved", e.message || "Please try again."); }
    finally { setPhotoBusy(false); }
  };

  if (loading && !p) return inTab ? <Screen header={<View style={{ height: 40 }} />}><Loading /></Screen> : <Loading />;
  if (!p) {
    return (
      <Screen onRefresh={reload} header={inTab ? <TopSpace /> : null}>
        {!!error && <ErrorBox message={error} onRetry={reload} />}
        {inTab && <Links />}
      </Screen>
    );
  }

  const shift = p.shiftName ? `${p.shiftName} (${String(p.shiftStart || "").slice(0, 5)} to ${String(p.shiftEnd || "").slice(0, 5)})` : "—";
  const att = p.summary?.attendance || {};
  const balances = p.summary?.leaveBalances || [];
  return (
    <Screen onRefresh={reload} refreshing={loading} header={<Hero p={p} inTab={inTab} onPhoto={photo} photoBusy={photoBusy} canPhoto={editable.includes("photo")} />}>
      {!!error && <ErrorBox message={error} onRetry={reload} />}
      {canEdit && <Button title="Edit my details" variant="soft" onPress={() => setEditing(true)} style={{ marginBottom: 14 }} icon={<Ionicons name="create-outline" size={18} color={C.brand} />} />}

      <Card title="Personal" right={<Tag text={canEdit ? "You can edit" : "Set by HR"} tone={canEdit ? C.accent : C.ink2} />}>
        <Row label="Gender" value={dash(p.gender)} />
        <Row label="Date of birth" value={formatDate(p.dob)} />
        <Row label="Blood group" value={dash(p.bloodGroup)} />
      </Card>

      <Card title="Contact">
        <Row label="Mobile" value={dash(p.mobile)} />
        <Row label="Work email" value={dash(p.officialEmail || p.email)} />
        <Row label="Personal email" value={dash(p.personalEmail)} />
      </Card>

      <Card title="Addresses">
        {(p.addresses || []).length === 0 ? <Text style={s.muted}>No address saved.</Text> : p.addresses.map((a, i) => (
          <View key={a.addressId || i} style={{ paddingVertical: 6, borderTopWidth: i ? 1 : 0, borderTopColor: C.line }}>
            <Text style={[s.body, { fontWeight: "700" }]}>{a.addressType || "Address"}</Text>
            <Text style={s.muted}>{[a.address1, a.address2, a.city, a.state, a.pincode, a.country].filter(Boolean).join(", ")}</Text>
          </View>
        ))}
      </Card>

      <Card title="Emergency contacts">
        {(p.emergencyContacts || []).length === 0 ? <Text style={s.muted}>No emergency contact saved.</Text> : p.emergencyContacts.map((c, i) => (
          <View key={c.emergencyContactId || i} style={{ paddingVertical: 6, borderTopWidth: i ? 1 : 0, borderTopColor: C.line }}>
            <Text style={[s.body, { fontWeight: "700" }]}>{c.contactName}{c.relationship ? <Text style={s.muted}> ({c.relationship})</Text> : null}</Text>
            <Text style={s.muted}>{[c.mobile, c.email].filter(Boolean).join(" · ")}</Text>
          </View>
        ))}
      </Card>

      <Card title="Bank" right={<Tag text="Hidden · set by HR" />}>
        {(p.bank || []).length === 0 ? <Text style={s.muted}>No bank details saved.</Text> : p.bank.map((b, i) => (
          <View key={b.bankId || i} style={{ paddingVertical: 4, borderTopWidth: i ? 1 : 0, borderTopColor: C.line }}>
            <Row label="Bank" value={[b.bankName, b.branchName].filter(Boolean).join(", ") || "—"} />
            <Row label="Account" value={dash(b.accountNumberMasked)} />
            {!!b.accountHolder && <Row label="Name on account" value={b.accountHolder} />}
            {!!b.ifsc && <Row label="IFSC" value={b.ifsc} />}
            {!!b.upiMasked && <Row label="UPI" value={b.upiMasked} />}
          </View>
        ))}
      </Card>

      <Card title="Documents" right={<Tag text="Hidden · set by HR" />}>
        {(p.documents || []).length === 0 ? <Text style={s.muted}>No documents saved.</Text> : p.documents.map((d, i) => (
          <Row key={d.documentId || i} label={d.documentType || "Document"} value={`${dash(d.documentNumberMasked)}${d.expiryDate ? `\nValid till ${formatDate(d.expiryDate)}` : ""}`} />
        ))}
      </Card>

      <Card title="Job" right={<Tag text="Set by HR" />}>
        <Row label="Employee code" value={dash(p.employeeCode)} />
        <Row label="Department" value={dash(p.departmentName)} />
        <Row label="Designation" value={dash(p.designationName)} />
        <Row label="Branch" value={dash(p.branchName)} />
        <Row label="Reporting manager" value={dash(p.reportingManagerName)} />
        <Row label="Employment type" value={dash(p.employmentTypeName)} />
        {!!p.categoryName && <Row label="Category" value={p.categoryName} />}
        <Row label="Shift" value={shift} />
        <Row label="Joined" value={formatDate(p.joiningDate)} />
        {!!p.confirmationDate && <Row label="Confirmed" value={formatDate(p.confirmationDate)} />}
        <Row label="Status" value={dash(p.status)} />
      </Card>

      {p.summary && (
        <Card title={p.summary.year && p.summary.month ? monthName(p.summary.year, p.summary.month) : "This month"}>
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8, marginBottom: 6 }}>
            {[["Present", att.present, C.accent], ["Late", att.late, C.amber], ["Half day", att.halfDay, C.amber], ["Leave", att.leave, C.blue], ["Absent", att.absent, C.red]].map(([k, v, tone]) => (
              <View key={k} style={ps.tile}><Text style={{ fontSize: 20, fontWeight: "800", color: tone }}>{Number(v || 0)}</Text><Text style={s.muted}>{k}</Text></View>
            ))}
          </View>
          <Row label="Hours worked" value={formatMinutes(Number(att.workedMinutes || 0))} />
          {balances.length > 0 && <Text style={[s.label, { marginTop: 10 }]}>Leave left this year</Text>}
          {balances.map((b, i) => {
            const total = Number(b.allocated || 0) + Number(b.carriedForward || 0);
            const left = Number(b.available || 0);
            const pct = total > 0 ? Math.max(0, Math.min(1, left / total)) : 0;
            return (
              <View key={b.leaveTypeId || i} style={{ marginTop: i ? 10 : 2 }}>
                <View style={{ flexDirection: "row", justifyContent: "space-between", marginBottom: 5 }}>
                  <Text style={[s.body, { flex: 1 }]} numberOfLines={1}>{b.leaveTypeName}</Text>
                  <Text style={{ color: C.ink, fontWeight: "800" }}>{num(left)}<Text style={s.muted}>{total ? ` of ${num(total)}` : ""}</Text></Text>
                </View>
                <View style={ps.meter}><View style={{ height: 7, borderRadius: 4, width: `${pct * 100}%`, backgroundColor: pct < 0.25 ? "#d99a1e" : C.accent }} /></View>
              </View>
            );
          })}
        </Card>
      )}

      {!canEdit && <Text style={[s.muted, { textAlign: "center", marginBottom: 14 }]}>To change your details, ask HR.</Text>}
      {inTab && <Links />}

      <ProfileEditSheet profile={p} visible={editing} onClose={() => setEditing(false)}
        onSaved={(fresh) => { setEditing(false); if (fresh) setData(fresh); else reload(); Alert.alert("Saved", "Your details are updated."); }} />
    </Screen>
  );
}

function TopSpace() {
  const insets = useSafeAreaInsets();
  return <View style={{ height: insets.top + 8 }} />;
}

const ps = StyleSheet.create({
  hero: { paddingHorizontal: 20, paddingBottom: 20, borderBottomLeftRadius: 28, borderBottomRightRadius: 28, marginBottom: 2 },
  camera: { position: "absolute", right: 0, bottom: 0, width: 30, height: 30, borderRadius: 15, backgroundColor: C.gold, alignItems: "center", justifyContent: "center", borderWidth: 2, borderColor: C.brand },
  code: { marginTop: 8, borderWidth: 1, borderColor: "rgba(212,176,106,0.5)", borderRadius: 10, paddingHorizontal: 10, paddingVertical: 3 },
  stats: { flexDirection: "row", alignItems: "center", marginTop: 18, backgroundColor: "rgba(255,255,255,0.08)", borderRadius: 16, paddingVertical: 12 },
  statLine: { width: 1, height: 28, backgroundColor: "rgba(255,255,255,0.15)" },
  tile: { flexGrow: 1, minWidth: "28%", backgroundColor: C.bg, borderRadius: 12, padding: 10, alignItems: "center" },
  meter: { height: 7, borderRadius: 4, backgroundColor: C.graySoft, overflow: "hidden" },
});
