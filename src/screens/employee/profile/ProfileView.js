import React, { useEffect, useState } from "react";
import { ActivityIndicator, Image, Linking, StyleSheet, Text, View } from "react-native";
import { Alert } from "../../../components/AlertHost";
import { router } from "expo-router";
import { LinearGradient } from "expo-linear-gradient";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import Constants from "expo-constants";
import { formatDate, formatMinutes, monthName } from "../../../lib/format";
import { ROLE_NAMES, useSession } from "../../../lib/session";
import { photoFileAsync, profileApi } from "../../../lib/leaveProfileApi";
import { C, ErrorBox, GRADIENT, Loading, Screen, Tap, useLoad } from "../../../components/ui";
import { num, TYPE_TONES } from "../leave/leaveUi";
import ProfileEditSheet from "./ProfileEditSheet";
import QuickEditSheet from "./QuickEditSheet";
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

/* ── Header ───────────────────────────────────────────────────────── */

function Hero({ p, inTab, onPhoto, photoBusy, canPhoto }) {
  const insets = useSafeAreaInsets();
  const leftDays = (p.summary?.leaveBalances || []).reduce((n, b) => n + Number(b.available || 0), 0);
  const present = Number(p.summary?.attendance?.present || 0) + Number(p.summary?.attendance?.late || 0);
  const active = !p.status || /active/i.test(p.status);
  return (
    <LinearGradient colors={GRADIENT} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={[ps.hero, { paddingTop: (inTab ? insets.top : 0) + 22 }]}>
      {/* Soft gold glow behind the photo */}
      <View style={ps.glow} pointerEvents="none" />
      <View style={{ alignItems: "center" }}>
        <Tap onPress={canPhoto ? onPhoto : undefined} disabled={!canPhoto || photoBusy} accessibilityRole="button" accessibilityLabel="Change photo" scale={0.95}>
          <View style={ps.photoRing}>
            <Avatar key={p.photoUrl || "none"} url={p.photoUrl} name={p.fullName} size={96} ring="rgba(255,255,255,0.9)" />
          </View>
          {canPhoto && (
            <View style={ps.camera}>{photoBusy ? <ActivityIndicator size="small" color={C.brand} /> : <Ionicons name="camera" size={16} color={C.brand} />}</View>
          )}
        </Tap>
        <Text style={ps.name}>{p.fullName}</Text>
        <Text style={ps.role}>{[p.designationName, p.departmentName].filter(Boolean).join(" · ") || " "}</Text>
        <View style={{ flexDirection: "row", gap: 8, marginTop: 10, flexWrap: "wrap", justifyContent: "center" }}>
          {!!p.employeeCode && (
            <View style={ps.pill}>
              <Ionicons name="id-card-outline" size={13} color={C.gold} />
              <Text style={[ps.pillText, { color: C.gold }]}>{p.employeeCode}</Text>
            </View>
          )}
          <View style={ps.pill}>
            <View style={{ width: 7, height: 7, borderRadius: 4, backgroundColor: active ? "#5be49b" : C.gold }} />
            <Text style={ps.pillText}>{p.status || "Active"}</Text>
          </View>
          {!!p.branchName && (
            <View style={ps.pill}>
              <Ionicons name="location-outline" size={13} color="#cfe3da" />
              <Text style={ps.pillText}>{p.branchName}</Text>
            </View>
          )}
        </View>
      </View>
      <View style={ps.stats}>
        <Stat icon="briefcase-outline" value={String(present)} label="Days at work" />
        <View style={ps.statLine} />
        <Stat icon="airplane-outline" value={num(leftDays)} label="Leave left" />
        <View style={ps.statLine} />
        <Stat icon="ribbon-outline" value={withUs(p.joiningDate)} label="With us" />
      </View>
    </LinearGradient>
  );
}

const Stat = ({ icon, value, label }) => (
  <View style={{ flex: 1, alignItems: "center" }}>
    <Ionicons name={icon} size={15} color={C.gold} />
    <Text style={{ color: "#fff", fontSize: 19, fontWeight: "800", marginTop: 3 }}>{value}</Text>
    <Text style={{ color: "#bcd6cb", fontSize: 12, fontWeight: "600", marginTop: 1 }}>{label}</Text>
  </View>
);

/* ── Building blocks ──────────────────────────────────────────────── */

/** A white card with a coloured icon, a title and an optional tag on the right. */
function Section({ icon, tone = C.accent, soft = C.accentSoft, title, tag, onEdit, children }) {
  return (
    <View style={ps.card}>
      <View style={ps.cardHead}>
        <View style={[ps.cardIcon, { backgroundColor: soft }]}><Ionicons name={icon} size={18} color={tone} /></View>
        <Text style={ps.cardTitle}>{title}</Text>
        {!!onEdit && (
          <Tap onPress={onEdit} accessibilityRole="button" accessibilityLabel={`Edit ${title}`} style={ps.editBtn}>
            <Ionicons name="pencil" size={12} color={C.brand} />
            <Text style={{ color: C.brand, fontSize: 12.5, fontWeight: "800", marginLeft: 4 }}>Edit</Text>
          </Tap>
        )}
        {!!tag && !onEdit && (
          <View style={[ps.tag, tag.locked && { backgroundColor: C.graySoft }]}>
            <Ionicons name={tag.locked ? "lock-closed" : "create-outline"} size={11} color={tag.locked ? C.gray : C.accent} />
            <Text style={{ color: tag.locked ? C.gray : C.accent, fontSize: 11.5, fontWeight: "700", marginLeft: 4 }}>{tag.text}</Text>
          </View>
        )}
      </View>
      {children}
    </View>
  );
}

/** Label over value, with an icon; tap opens a call or email when `action` is given. */
function Info({ icon, label, value, action, first, onEdit }) {
  const empty = value === "—";
  const body = (
    <View style={[ps.info, !first && ps.infoLine]}>
      <Ionicons name={icon} size={18} color={C.ink2} style={{ width: 22 }} />
      <View style={{ flex: 1, marginLeft: 10 }}>
        <Text style={ps.infoLabel}>{label}</Text>
        <Text style={[ps.infoValue, empty && { color: onEdit ? C.accent : C.ink2 }]} selectable={!onEdit}>{empty && onEdit ? "Tap to add" : value}</Text>
      </View>
      {!!action && !empty && (
        <Tap onPress={action.onPress} accessibilityRole="button" accessibilityLabel={`${action.label || "Open"} ${value}`} style={ps.infoAction}>
          <Ionicons name={action.icon} size={16} color={C.accent} />
        </Tap>
      )}
      {!!onEdit && <View style={ps.editPill}><Ionicons name="pencil" size={13} color={C.brand} /></View>}
    </View>
  );
  if (onEdit) return <Tap onPress={onEdit} accessibilityRole="button" accessibilityLabel={`Change ${label}`} scale={0.98}>{body}</Tap>;
  if (!action || empty) return body;
  return <Tap onPress={action.onPress} accessibilityRole="button" accessibilityLabel={`${label}: ${value}`} scale={0.98}>{body}</Tap>;
}

const EmptyLine = ({ text }) => <Text style={{ color: C.ink2, fontSize: 14, paddingVertical: 6 }}>{text}</Text>;

function QuickAction({ icon, label, onPress, tone }) {
  return (
    <Tap onPress={onPress} accessibilityRole="button" style={ps.quick}>
      <View style={[ps.quickIcon, { backgroundColor: tone.bg }]}><Ionicons name={icon} size={21} color={tone.fg} /></View>
      <Text style={ps.quickText} numberOfLines={1}>{label}</Text>
    </Tap>
  );
}

function Tabs({ tabs, value, onChange }) {
  return (
    <View style={ps.tabs}>
      {tabs.map(([key, label]) => {
        const on = key === value;
        return (
          <Tap key={key} onPress={() => onChange(key)} accessibilityRole="tab" accessibilityState={{ selected: on }}
            style={[ps.tab, on && ps.tabOn]} haptic={!on}>
            <Text style={{ color: on ? "#fff" : C.ink2, fontWeight: "800", fontSize: 13.5 }}>{label}</Text>
          </Tap>
        );
      })}
    </View>
  );
}

function LinkItem({ icon, label, hint, onPress, danger, first }) {
  return (
    <Tap onPress={onPress} accessibilityRole="button" scale={0.98} style={[ps.link, !first && ps.infoLine]}>
      <View style={[ps.linkIcon, { backgroundColor: danger ? C.redSoft : C.accentSoft }]}>
        <Ionicons name={icon} size={19} color={danger ? C.red : C.accent} />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={{ color: danger ? C.red : C.ink, fontSize: 15, fontWeight: "700" }}>{label}</Text>
        {!!hint && <Text style={{ color: C.ink2, fontSize: 12.5, lineHeight: 17, marginTop: 1 }}>{hint}</Text>}
      </View>
      {!danger && <Ionicons name="chevron-forward" size={18} color={C.ink2} />}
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

/** Account, security, server and sign out — the bottom bar of employees has no Menu, Alerts or Me tab. */
function Settings() {
  const { user, signOut, server, website } = useSession();
  const out = () => Alert.alert("Sign out?", "You can sign in again with your password (or fingerprint, if it is on).", [
    { text: "Stay", style: "cancel" },
    { text: "Sign out", style: "destructive", onPress: async () => { await signOut(); router.replace("/login"); } },
  ]);
  return (
    <>
      <Section icon="person-circle-outline" title="Account">
        <Info first icon="mail-outline" label="Signed in as" value={user?.email || user?.name || "—"} />
        <Info icon="shield-checkmark-outline" label="Role" value={ROLE_NAMES[user?.role] || "User"} />
      </Section>
      <Section icon="settings-outline" tone={C.blue} soft={C.blueSoft} title="App settings">
        <LinkItem first icon="notifications-outline" label="Notifications" onPress={() => router.push("/notifications")} />
        <FingerprintRow />
        <LinkItem icon="server-outline" label="Server address" hint={website && website !== server ? `${server}\nWebsite: ${website}` : server} onPress={() => router.push("/server")} />
      </Section>
      <Tap onPress={out} accessibilityRole="button" style={ps.signOut}>
        <Ionicons name="log-out-outline" size={20} color={C.red} />
        <Text style={{ color: C.red, fontWeight: "800", fontSize: 15.5, marginLeft: 8 }}>Sign out</Text>
      </Tap>
      <Text style={{ color: C.ink2, fontSize: 12.5, textAlign: "center", marginTop: 14 }}>Staffique {Constants.expoConfig?.version || ""}</Text>
    </>
  );
}

/* ── Tabs ─────────────────────────────────────────────────────────── */

function Overview({ p }) {
  const att = p.summary?.attendance || {};
  const balances = p.summary?.leaveBalances || [];
  if (!p.summary) return <Section icon="stats-chart-outline" title="This month"><EmptyLine text="No summary yet." /></Section>;
  const tiles = [["Present", att.present, C.accent, C.greenSoft], ["Late", att.late, C.amber, C.amberSoft], ["Half day", att.halfDay, C.amber, C.amberSoft],
    ["Leave", att.leave, C.blue, C.blueSoft], ["Absent", att.absent, C.red, C.redSoft]];
  return (
    <>
      <Section icon="calendar-outline" title={p.summary.year && p.summary.month ? monthName(p.summary.year, p.summary.month) : "This month"}>
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
          {tiles.map(([k, v, tone, soft]) => (
            <View key={k} style={[ps.tile, { backgroundColor: soft }]}>
              <Text style={{ fontSize: 22, fontWeight: "800", color: tone }}>{Number(v || 0)}</Text>
              <Text style={{ color: tone, fontSize: 12, fontWeight: "700" }}>{k}</Text>
            </View>
          ))}
        </View>
        <View style={ps.hours}>
          <Ionicons name="time-outline" size={18} color={C.brand} />
          <Text style={{ color: C.ink2, fontWeight: "700", fontSize: 13.5, marginLeft: 8, flex: 1 }}>Hours worked</Text>
          <Text style={{ color: C.brand, fontWeight: "800", fontSize: 16 }}>{formatMinutes(Number(att.workedMinutes || 0))}</Text>
        </View>
      </Section>

      <Section icon="airplane-outline" tone={C.goldDeep} soft={C.goldSoft} title="Leave left this year">
        {balances.length === 0 && <EmptyLine text="No leave given yet." />}
        {balances.map((b, i) => {
          const total = Number(b.allocated || 0) + Number(b.carriedForward || 0);
          const left = Number(b.available || 0);
          const pct = total > 0 ? Math.max(0, Math.min(1, left / total)) : 0;
          const tone = TYPE_TONES[i % TYPE_TONES.length];
          return (
            <View key={b.leaveTypeId || i} style={{ marginTop: i ? 14 : 0 }}>
              <View style={{ flexDirection: "row", alignItems: "baseline", marginBottom: 6 }}>
                <Text style={{ flex: 1, color: C.ink, fontWeight: "700", fontSize: 14.5 }} numberOfLines={1}>{b.leaveTypeName}</Text>
                <Text style={{ color: tone.fg, fontWeight: "800", fontSize: 16 }}>{num(left)}</Text>
                <Text style={{ color: C.ink2, fontSize: 13, fontWeight: "600" }}>{total ? ` / ${num(total)}` : ""}</Text>
              </View>
              <View style={ps.meter}><View style={{ height: 8, borderRadius: 4, width: `${pct * 100}%`, backgroundColor: tone.fg }} /></View>
            </View>
          );
        })}
      </Section>
    </>
  );
}

function Personal({ p, canEdit, onField, onAll }) {
  const ed = p.editable || [];
  const fieldEdit = (f) => (ed.includes(f) ? () => onField(f) : undefined);
  const tag = canEdit ? { text: "You can edit" } : { text: "Set by HR", locked: true };
  return (
    <>
      <Section icon="person-outline" title="Personal" tag={tag}>
        <Info first icon="male-female-outline" label="Gender" value={dash(p.gender)} />
        <Info icon="gift-outline" label="Date of birth" value={formatDate(p.dob)} />
        <Info icon="water-outline" label="Blood group" value={dash(p.bloodGroup)} onEdit={fieldEdit("bloodGroup")} />
      </Section>

      <Section icon="call-outline" tone={C.blue} soft={C.blueSoft} title="Contact">
        <Info first icon="phone-portrait-outline" label="Mobile" value={dash(p.mobile)} onEdit={fieldEdit("mobile")}
          action={{ icon: "call", label: "Call", onPress: () => Linking.openURL(`tel:${p.mobile}`) }} />
        <Info icon="briefcase-outline" label="Work email" value={dash(p.officialEmail || p.email)}
          action={{ icon: "mail", onPress: () => Linking.openURL(`mailto:${p.officialEmail || p.email}`) }} />
        <Info icon="mail-outline" label="Personal email" value={dash(p.personalEmail)} onEdit={fieldEdit("personalEmail")}
          action={{ label: "Email", icon: "mail", onPress: () => Linking.openURL(`mailto:${p.personalEmail}`) }} />
      </Section>

      <Section icon="home-outline" tone="#6b4aa6" soft="#ece5f7" title="Addresses" onEdit={ed.includes("addresses") ? onAll : undefined}>
        {(p.addresses || []).length === 0 ? <EmptyLine text="No address saved." /> : p.addresses.map((a, i) => (
          <Info key={a.addressId || i} first={!i} icon="location-outline" label={a.addressType || "Address"}
            value={[a.address1, a.address2, a.city, a.state, a.pincode, a.country].filter(Boolean).join(", ") || "—"} />
        ))}
      </Section>

      <Section icon="medkit-outline" tone={C.red} soft={C.redSoft} title="Emergency contacts" onEdit={ed.includes("emergencyContacts") ? onAll : undefined}>
        {(p.emergencyContacts || []).length === 0 ? <EmptyLine text="No emergency contact saved." /> : p.emergencyContacts.map((c, i) => (
          <Tap key={c.emergencyContactId || i} disabled={!c.mobile} onPress={() => Linking.openURL(`tel:${c.mobile}`)} scale={0.98}
            style={[ps.contact, i > 0 && ps.infoLine]}>
            <View style={ps.contactAvatar}><Text style={{ color: C.red, fontWeight: "800", fontSize: 14 }}>{initials(c.contactName)}</Text></View>
            <View style={{ flex: 1, marginLeft: 12 }}>
              <Text style={{ color: C.ink, fontWeight: "800", fontSize: 15 }}>{c.contactName}</Text>
              <Text style={{ color: C.ink2, fontSize: 13 }}>{[c.relationship, c.mobile, c.email].filter(Boolean).join(" · ")}</Text>
            </View>
            {!!c.mobile && <View style={[ps.infoAction, { backgroundColor: C.redSoft }]}><Ionicons name="call" size={16} color={C.red} /></View>}
          </Tap>
        ))}
      </Section>
    </>
  );
}

function Work({ p }) {
  const shift = p.shiftName ? `${p.shiftName} (${String(p.shiftStart || "").slice(0, 5)} to ${String(p.shiftEnd || "").slice(0, 5)})` : "—";
  const locked = { text: "Set by HR", locked: true };
  return (
    <>
      <Section icon="briefcase-outline" title="Job" tag={locked}>
        <Info first icon="id-card-outline" label="Employee code" value={dash(p.employeeCode)} />
        <Info icon="ribbon-outline" label="Designation" value={dash(p.designationName)} />
        <Info icon="people-outline" label="Department" value={dash(p.departmentName)} />
        <Info icon="business-outline" label="Branch" value={dash(p.branchName)} />
        <Info icon="person-outline" label="Reporting manager" value={dash(p.reportingManagerName)} />
        <Info icon="document-text-outline" label="Employment type" value={dash(p.employmentTypeName)} />
        {!!p.categoryName && <Info icon="pricetag-outline" label="Category" value={p.categoryName} />}
        <Info icon="time-outline" label="Shift" value={shift} />
        <Info icon="calendar-outline" label="Joined" value={formatDate(p.joiningDate)} />
        {!!p.confirmationDate && <Info icon="checkmark-done-outline" label="Confirmed" value={formatDate(p.confirmationDate)} />}
      </Section>

      <Section icon="card-outline" tone={C.goldDeep} soft={C.goldSoft} title="Bank" tag={{ text: "Hidden", locked: true }}>
        {(p.bank || []).length === 0 ? <EmptyLine text="No bank details saved." /> : p.bank.map((b, i) => (
          <LinearGradient key={b.bankId || i} colors={GRADIENT} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={[ps.bankCard, i > 0 && { marginTop: 10 }]}>
            <View style={{ flexDirection: "row", alignItems: "center" }}>
              <Ionicons name="business" size={18} color={C.gold} />
              <Text style={{ color: "#fff", fontWeight: "800", fontSize: 15, marginLeft: 8, flex: 1 }} numberOfLines={1}>{[b.bankName, b.branchName].filter(Boolean).join(", ") || "Bank"}</Text>
            </View>
            <Text style={{ color: "#fff", fontSize: 19, fontWeight: "800", letterSpacing: 2, marginTop: 14 }}>{dash(b.accountNumberMasked)}</Text>
            <View style={{ flexDirection: "row", marginTop: 12, gap: 16 }}>
              {!!b.accountHolder && <BankBit label="NAME" value={b.accountHolder} />}
              {!!b.ifsc && <BankBit label="IFSC" value={b.ifsc} />}
              {!!b.upiMasked && <BankBit label="UPI" value={b.upiMasked} />}
            </View>
          </LinearGradient>
        ))}
      </Section>

      <Section icon="folder-open-outline" tone={C.blue} soft={C.blueSoft} title="Documents" tag={{ text: "Hidden", locked: true }}>
        {(p.documents || []).length === 0 ? <EmptyLine text="No documents saved." /> : p.documents.map((d, i) => (
          <Info key={d.documentId || i} first={!i} icon="document-outline" label={d.documentType || "Document"}
            value={`${dash(d.documentNumberMasked)}${d.expiryDate ? `  ·  valid till ${formatDate(d.expiryDate)}` : ""}`} />
        ))}
      </Section>
    </>
  );
}

const BankBit = ({ label, value }) => (
  <View style={{ flexShrink: 1 }}>
    <Text style={{ color: "#9fc1b4", fontSize: 10.5, fontWeight: "800", letterSpacing: 0.8 }}>{label}</Text>
    <Text style={{ color: "#fff", fontSize: 13.5, fontWeight: "700" }} numberOfLines={1}>{value}</Text>
  </View>
);

/**
 * The person's profile: photo, work and personal details (bank and ID numbers hidden), this month and leave.
 * They can change their photo and a few contact details; HR changes the rest.
 * `inTab` = the Profile tab (also shows payslips, notifications, menu, server and sign out).
 */
export default function ProfileView({ inTab = false }) {
  const { can } = useSession();
  const { data: p, error, loading, reload, setData } = useLoad(() => profileApi.get());
  const [editing, setEditing] = useState(false);
  const [photoBusy, setPhotoBusy] = useState(false);
  const [tab, setTab] = useState("overview");
  const [quickField, setQuickField] = useState(null);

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
        {inTab && <Settings />}
      </Screen>
    );
  }

  const tabs = [["overview", "Overview"], ["personal", "Personal"], ["work", "Work"], ...(inTab ? [["settings", "Settings"]] : [])];
  const quick = [
    canEdit && { icon: "create-outline", label: "Edit details", onPress: () => setEditing(true), tone: { fg: C.accent, bg: C.accentSoft } },
    can("/app/ess/payslips") && { icon: "wallet-outline", label: "Payslips", onPress: () => router.push("/my-payslips"), tone: { fg: C.goldDeep, bg: C.goldSoft } },
    { icon: "notifications-outline", label: "Alerts", onPress: () => router.push("/notifications"), tone: { fg: C.blue, bg: C.blueSoft } },
    inTab && { icon: "grid-outline", label: "All pages", onPress: () => router.navigate("/(tabs)/menu"), tone: { fg: "#6b4aa6", bg: "#ece5f7" } },
  ].filter(Boolean);

  return (
    <Screen onRefresh={reload} refreshing={loading} header={<Hero p={p} inTab={inTab} onPhoto={photo} photoBusy={photoBusy} canPhoto={editable.includes("photo")} />}>
      {!!error && <ErrorBox message={error} onRetry={reload} />}

      <View style={ps.quickRow}>{quick.map((q) => <QuickAction key={q.label} {...q} />)}</View>

      <Tabs tabs={tabs} value={tab} onChange={setTab} />

      {tab === "overview" && <Overview p={p} />}
      {tab === "personal" && <Personal p={p} canEdit={canEdit} onField={setQuickField} onAll={() => setEditing(true)} />}
      {tab === "work" && <Work p={p} />}
      {tab === "settings" && inTab && <Settings />}

      {!canEdit && (tab === "personal" || tab === "work") && (
        <View style={ps.note}>
          <Ionicons name="information-circle" size={17} color={C.blue} />
          <Text style={{ flex: 1, marginLeft: 8, color: C.blue, fontSize: 12.5, fontWeight: "600" }}>To change your details, ask HR.</Text>
        </View>
      )}

      <QuickEditSheet profile={p} field={quickField} onClose={() => setQuickField(null)}
        onSaved={(fresh) => { setQuickField(null); if (fresh) setData(fresh); else reload(); Alert.alert("Saved", "Your details are updated."); }} />
      <ProfileEditSheet profile={p} visible={editing} onClose={() => setEditing(false)}
        onSaved={(fresh) => { setEditing(false); if (fresh) setData(fresh); else reload(); Alert.alert("Saved", "Your details are updated."); }} />
    </Screen>
  );
}

function TopSpace() {
  const insets = useSafeAreaInsets();
  return <View style={{ height: insets.top + 8 }} />;
}

const shadow = { shadowColor: "#0b2e26", shadowOpacity: 0.07, shadowRadius: 10, shadowOffset: { width: 0, height: 3 }, elevation: 2 };

const ps = StyleSheet.create({
  hero: { paddingHorizontal: 20, paddingBottom: 20, borderBottomLeftRadius: 30, borderBottomRightRadius: 30, marginBottom: 2, overflow: "hidden" },
  glow: { position: "absolute", top: -60, alignSelf: "center", width: 280, height: 280, borderRadius: 140, backgroundColor: "rgba(212,176,106,0.12)" },
  photoRing: { padding: 4, borderRadius: 60, borderWidth: 2, borderColor: C.gold },
  camera: { position: "absolute", right: 2, bottom: 2, width: 32, height: 32, borderRadius: 16, backgroundColor: C.gold, alignItems: "center", justifyContent: "center", borderWidth: 2.5, borderColor: C.brand },
  name: { color: "#fff", fontSize: 24, fontWeight: "800", marginTop: 12, letterSpacing: -0.3, textAlign: "center" },
  role: { color: "#cfe3db", fontSize: 14.5, marginTop: 2, textAlign: "center", fontWeight: "600" },
  pill: { flexDirection: "row", alignItems: "center", gap: 5, paddingHorizontal: 10, paddingVertical: 5, borderRadius: 12, backgroundColor: "rgba(255,255,255,0.12)", borderWidth: 1, borderColor: "rgba(255,255,255,0.18)" },
  pillText: { color: "#fff", fontSize: 12.5, fontWeight: "700" },
  stats: { flexDirection: "row", alignItems: "center", marginTop: 18, backgroundColor: "rgba(255,255,255,0.1)", borderRadius: 18, paddingVertical: 12, borderWidth: 1, borderColor: "rgba(255,255,255,0.14)" },
  statLine: { width: 1, height: 40, backgroundColor: "rgba(255,255,255,0.18)" },
  quickRow: { flexDirection: "row", gap: 10, marginBottom: 14 },
  quick: { flex: 1, alignItems: "center", backgroundColor: C.card, borderRadius: 16, paddingVertical: 12, ...shadow },
  quickIcon: { width: 42, height: 42, borderRadius: 13, alignItems: "center", justifyContent: "center" },
  quickText: { color: C.ink, fontSize: 12.5, fontWeight: "700", marginTop: 6 },
  tabs: { flexDirection: "row", backgroundColor: C.graySoft, borderRadius: 14, padding: 4, marginBottom: 14 },
  tab: { flex: 1, height: 38, borderRadius: 11, alignItems: "center", justifyContent: "center" },
  tabOn: { backgroundColor: C.brand, ...shadow, elevation: 3 },
  card: { backgroundColor: C.card, borderRadius: 18, padding: 16, marginBottom: 12, ...shadow },
  cardHead: { flexDirection: "row", alignItems: "center", marginBottom: 8 },
  cardIcon: { width: 34, height: 34, borderRadius: 10, alignItems: "center", justifyContent: "center" },
  cardTitle: { flex: 1, color: C.ink, fontSize: 16, fontWeight: "800", marginLeft: 10, letterSpacing: -0.1 },
  tag: { flexDirection: "row", alignItems: "center", paddingHorizontal: 8, paddingVertical: 4, borderRadius: 9, backgroundColor: C.accentSoft },
  info: { flexDirection: "row", alignItems: "center", paddingVertical: 11 },
  infoLine: { borderTopWidth: 1, borderTopColor: C.line },
  infoLabel: { color: C.ink2, fontSize: 12, fontWeight: "700", letterSpacing: 0.2 },
  infoValue: { color: C.ink, fontSize: 15, fontWeight: "600", marginTop: 2, lineHeight: 20 },
  editPill: { width: 28, height: 28, borderRadius: 14, backgroundColor: C.goldSoft, alignItems: "center", justifyContent: "center", marginLeft: 8 },
  editBtn: { flexDirection: "row", alignItems: "center", paddingHorizontal: 10, paddingVertical: 5, borderRadius: 10, backgroundColor: C.goldSoft },
  infoAction: { width: 34, height: 34, borderRadius: 17, backgroundColor: C.accentSoft, alignItems: "center", justifyContent: "center", marginLeft: 8 },
  contact: { flexDirection: "row", alignItems: "center", paddingVertical: 11 },
  contactAvatar: { width: 40, height: 40, borderRadius: 20, backgroundColor: C.redSoft, alignItems: "center", justifyContent: "center" },
  bankCard: { borderRadius: 16, padding: 16, marginTop: 4 },
  tile: { flexGrow: 1, minWidth: "28%", borderRadius: 14, paddingVertical: 12, alignItems: "center" },
  hours: { flexDirection: "row", alignItems: "center", marginTop: 12, padding: 12, borderRadius: 14, backgroundColor: C.goldSoft },
  meter: { height: 8, borderRadius: 4, backgroundColor: C.graySoft, overflow: "hidden" },
  link: { flexDirection: "row", alignItems: "center", paddingVertical: 12 },
  linkIcon: { width: 38, height: 38, borderRadius: 11, alignItems: "center", justifyContent: "center", marginRight: 12 },
  signOut: { flexDirection: "row", alignItems: "center", justifyContent: "center", height: 52, borderRadius: 16, backgroundColor: C.redSoft, borderWidth: 1, borderColor: "#f0d0c9", marginTop: 2 },
  note: { flexDirection: "row", alignItems: "center", padding: 12, borderRadius: 14, backgroundColor: C.blueSoft },
});
