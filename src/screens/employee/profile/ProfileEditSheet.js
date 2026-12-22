import React, { useEffect, useMemo, useRef, useState } from "react";
import { KeyboardAvoidingView, Modal, Platform, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { Alert } from "../../../components/AlertHost";
import { errorList, profileApi } from "../../../lib/leaveProfileApi";
import { C, GRADIENT, Tap } from "../../../components/ui";
import { ADDRESS_TYPES, BLOOD_GROUPS, buildUpdate, emptyAddress, emptyContact, formFromProfile, MAX_ADDRESSES, MAX_CONTACTS } from "./profileRules";

const RELATIONS = ["Father", "Mother", "Spouse", "Brother", "Sister", "Friend"];
const ADDRESS_ICONS = { Current: "home", Permanent: "business", Other: "location" };

function Problems({ list }) {
  if (!list.length) return null;
  return (
    <View style={st.problems} accessibilityRole="alert">
      <View style={{ flexDirection: "row", alignItems: "center", marginBottom: 4 }}>
        <Ionicons name="alert-circle" size={18} color={C.red} />
        <Text style={{ color: C.red, fontWeight: "800", marginLeft: 6, fontSize: 14.5 }}>Please fix this</Text>
      </View>
      {list.map((e, i) => <Text key={i} style={{ color: C.red, fontSize: 13.5, lineHeight: 20, marginLeft: 24 }}>• {e}</Text>)}
    </View>
  );
}

/** A card with a coloured icon, a title, an optional subtitle and an optional remove button. */
function Section({ icon, tone, soft, title, subtitle, onRemove, children }) {
  return (
    <View style={st.card}>
      <View style={st.cardHead}>
        <View style={[st.cardIcon, { backgroundColor: soft }]}><Ionicons name={icon} size={19} color={tone} /></View>
        <View style={{ flex: 1, marginLeft: 11 }}>
          <Text style={st.cardTitle}>{title}</Text>
          {!!subtitle && <Text style={st.cardSub}>{subtitle}</Text>}
        </View>
        {!!onRemove && (
          <Tap onPress={onRemove} accessibilityLabel={`Remove ${title}`} style={st.remove}>
            <Ionicons name="trash-outline" size={16} color={C.red} />
            <Text style={{ color: C.red, fontWeight: "700", fontSize: 12.5, marginLeft: 4 }}>Remove</Text>
          </Tap>
        )}
      </View>
      {children}
    </View>
  );
}

/** Text box with an icon inside and a clear focus ring. */
function Input({ label, icon, hint, optional, style, ...props }) {
  const [focus, setFocus] = useState(false);
  return (
    <View style={[{ marginBottom: 14 }, style]}>
      {!!label && <Text style={st.label}>{label}{optional ? <Text style={{ color: C.ink2, fontWeight: "600" }}>  (optional)</Text> : null}</Text>}
      <View style={[st.inputBox, focus && st.inputFocus]}>
        {!!icon && <Ionicons name={icon} size={18} color={focus ? C.accent : C.ink2} style={{ marginRight: 10 }} />}
        <TextInput placeholderTextColor="#8a9792" {...props} style={st.input}
          onFocus={(e) => { setFocus(true); props.onFocus?.(e); }} onBlur={(e) => { setFocus(false); props.onBlur?.(e); }} />
        {focus && !!props.value && (
          <Tap onPress={() => props.onChangeText?.("")} accessibilityLabel={`Clear ${label}`} hitSlop={10}>
            <Ionicons name="close-circle" size={18} color={C.ink2} />
          </Tap>
        )}
      </View>
      {!!hint && <Text style={st.hint}>{hint}</Text>}
    </View>
  );
}

function Pill({ text, icon, on, onPress }) {
  return (
    <Tap onPress={onPress} accessibilityRole="radio" accessibilityState={{ selected: on }} style={[st.pill, on && st.pillOn]}>
      {!!icon && <Ionicons name={icon} size={14} color={on ? C.gold : C.ink2} style={{ marginRight: 5 }} />}
      <Text style={{ color: on ? "#fff" : C.ink, fontWeight: "700", fontSize: 13.5 }}>{text}</Text>
    </Tap>
  );
}

function AddButton({ text, onPress }) {
  return (
    <Tap onPress={onPress} accessibilityRole="button" style={st.add}>
      <View style={st.addIcon}><Ionicons name="add" size={18} color="#fff" /></View>
      <Text style={{ color: C.accent, fontWeight: "800", fontSize: 14.5, marginLeft: 10 }}>{text}</Text>
    </Tap>
  );
}

/**
 * "Edit my details": only the fields the API lists in `editable` (mobile, personal email, blood group,
 * up to 2 addresses, up to 3 emergency contacts). Same checks as the API; its errors[] are shown too.
 */
export default function ProfileEditSheet({ profile, visible, onClose, onSaved }) {
  const insets = useSafeAreaInsets();
  const editable = profile?.editable || [];
  const can = (f) => editable.includes(f);
  const [form, setForm] = useState(() => formFromProfile(profile || {}));
  const [errors, setErrors] = useState([]);
  const [busy, setBusy] = useState(false);
  const scroller = useRef(null);
  const showProblems = (list) => { setErrors(list); scroller.current?.scrollTo({ y: 0, animated: true }); };

  useEffect(() => { if (visible) { setForm(formFromProfile(profile || {})); setErrors([]); } }, [visible, profile]);

  const original = useMemo(() => JSON.stringify(formFromProfile(profile || {})), [profile]);
  const dirty = JSON.stringify(form) !== original;

  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }));
  const setItem = (list, i, k, v) => setForm((f) => ({ ...f, [list]: f[list].map((x, j) => (j === i ? { ...x, [k]: v } : x)) }));
  const remove = (list, i) => setForm((f) => ({ ...f, [list]: f[list].filter((_, j) => j !== i) }));

  const close = () => {
    if (busy) return;
    if (!dirty) { onClose(); return; }
    Alert.alert("Discard changes?", "Your changes are not saved yet.", [
      { text: "Keep editing", style: "cancel" },
      { text: "Discard", style: "destructive", onPress: onClose },
    ]);
  };

  const save = async () => {
    const { errors: errs, body } = buildUpdate(form, formFromProfile(profile || {}), editable);
    if (errs.length) { showProblems(errs); return; }
    if (!body) { showProblems(["Nothing changed yet. Edit a field, then save."]); return; }
    setBusy(true); setErrors([]);
    try { onSaved(await profileApi.update(body)); }
    catch (e) { showProblems(errorList(e)); }
    finally { setBusy(false); }
  };

  return (
    <Modal visible={visible} animationType="slide" statusBarTranslucent onRequestClose={close}>
      <View style={{ flex: 1, backgroundColor: C.bg }}>
        <LinearGradient colors={GRADIENT} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={[st.head, { paddingTop: insets.top + 10 }]}>
          <View style={{ flexDirection: "row", alignItems: "center" }}>
            <Tap onPress={close} accessibilityLabel="Close" style={st.headBtn}><Ionicons name="close" size={22} color="#fff" /></Tap>
            <View style={{ flex: 1, marginLeft: 12 }}>
              <Text style={{ color: "#fff", fontSize: 21, fontWeight: "800", letterSpacing: -0.3 }}>Edit my details</Text>
              <Text style={{ color: "#cfe3da", fontSize: 13, marginTop: 1 }}>{dirty ? "You have unsaved changes" : "Contact, addresses and emergency contacts"}</Text>
            </View>
            <Tap onPress={save} disabled={busy} accessibilityRole="button" accessibilityLabel="Save changes" style={st.headSave}>
              <Ionicons name={busy ? "hourglass-outline" : "checkmark"} size={17} color={C.brand} />
              <Text style={{ color: C.brand, fontWeight: "800", fontSize: 14.5, marginLeft: 4 }}>{busy ? "Saving" : "Save"}</Text>
              {dirty && !busy && <View style={st.dirtyDot} />}
            </Tap>
          </View>
        </LinearGradient>

        <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
          <ScrollView ref={scroller} contentContainerStyle={{ padding: 16, paddingBottom: 24 }} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
            <View style={st.info}>
              <Ionicons name="shield-checkmark" size={18} color={C.blue} />
              <Text style={{ flex: 1, marginLeft: 8, color: C.blue, fontSize: 13, lineHeight: 18, fontWeight: "600" }}>
                You can change these yourself. For your name, job, bank or ID details, ask HR.
              </Text>
            </View>
            <Problems list={errors} />

            {(can("mobile") || can("personalEmail") || can("bloodGroup")) && (
              <Section icon="call" tone={C.blue} soft={C.blueSoft} title="Contact" subtitle="How the company reaches you">
                {can("mobile") && <Input label="Mobile" icon="phone-portrait-outline" value={form.mobile} onChangeText={(t) => set("mobile", t)}
                  keyboardType="phone-pad" maxLength={20} placeholder="98765 43210" hint="10 digits, or + and the country code" />}
                {can("personalEmail") && <Input label="Personal email" optional icon="mail-outline" value={form.personalEmail} onChangeText={(t) => set("personalEmail", t)}
                  keyboardType="email-address" autoCapitalize="none" maxLength={150} placeholder="name@example.com" />}
                {can("bloodGroup") && (
                  <>
                    <Text style={st.label}>Blood group</Text>
                    <View style={st.bloodGrid}>
                      {BLOOD_GROUPS.map((b) => {
                        const on = form.bloodGroup === b;
                        return (
                          <Tap key={b} onPress={() => set("bloodGroup", on ? "" : b)} accessibilityRole="radio" accessibilityState={{ selected: on }} style={[st.blood, on && st.bloodOn]}>
                            <Ionicons name="water" size={13} color={on ? "#fff" : C.red} />
                            <Text style={{ color: on ? "#fff" : C.ink, fontWeight: "800", fontSize: 14.5, marginLeft: 4 }}>{b}</Text>
                          </Tap>
                        );
                      })}
                    </View>
                    <Text style={st.hint}>{form.bloodGroup ? "Tap again to clear." : "Not set."}</Text>
                  </>
                )}
              </Section>
            )}

            {can("addresses") && (
              <>
                {form.addresses.map((a, i) => (
                  <Section key={`a${i}`} icon={ADDRESS_ICONS[a.addressType] || "location"} tone="#6b4aa6" soft="#ece5f7"
                    title={`${a.addressType || "Other"} address`} subtitle={`Address ${i + 1} of ${MAX_ADDRESSES}`} onRemove={() => remove("addresses", i)}>
                    <Text style={st.label}>Type</Text>
                    <View style={st.pills}>
                      {ADDRESS_TYPES.map((t) => <Pill key={t} text={t} icon={ADDRESS_ICONS[t]} on={a.addressType === t} onPress={() => setItem("addresses", i, "addressType", t)} />)}
                    </View>
                    <Input label="Address line 1" icon="home-outline" value={a.address1} onChangeText={(t) => setItem("addresses", i, "address1", t)} maxLength={200} placeholder="House no., street" />
                    <Input label="Address line 2" optional icon="navigate-outline" value={a.address2} onChangeText={(t) => setItem("addresses", i, "address2", t)} maxLength={200} placeholder="Area, landmark" />
                    <View style={{ flexDirection: "row", gap: 10 }}>
                      <Input style={{ flex: 1 }} label="City" value={a.city} onChangeText={(t) => setItem("addresses", i, "city", t)} maxLength={100} />
                      <Input style={{ flex: 1 }} label="State" value={a.state} onChangeText={(t) => setItem("addresses", i, "state", t)} maxLength={100} />
                    </View>
                    <View style={{ flexDirection: "row", gap: 10 }}>
                      <Input style={{ flex: 1 }} label="Country" value={a.country} onChangeText={(t) => setItem("addresses", i, "country", t)} maxLength={100} />
                      <Input style={{ flex: 1 }} label="PIN code" value={a.pincode} onChangeText={(t) => setItem("addresses", i, "pincode", t)} keyboardType="number-pad" maxLength={10} />
                    </View>
                  </Section>
                ))}
                {form.addresses.length < MAX_ADDRESSES && (
                  <AddButton text={form.addresses.length ? "Add another address" : "Add an address"} onPress={() => set("addresses", [...form.addresses, emptyAddress()])} />
                )}
              </>
            )}

            {can("emergencyContacts") && (
              <>
                {form.emergencyContacts.map((c, i) => (
                  <Section key={`c${i}`} icon="medkit" tone={C.red} soft={C.redSoft} title={c.contactName?.trim() || `Emergency contact ${i + 1}`}
                    subtitle={`Contact ${i + 1} of ${MAX_CONTACTS}`} onRemove={() => remove("emergencyContacts", i)}>
                    <Input label="Name" icon="person-outline" value={c.contactName} onChangeText={(t) => setItem("emergencyContacts", i, "contactName", t)} maxLength={150} placeholder="Full name" />
                    <Text style={st.label}>Relationship</Text>
                    <View style={[st.pills, { marginBottom: 8 }]}>
                      {RELATIONS.map((r) => <Pill key={r} text={r} on={c.relationship === r} onPress={() => setItem("emergencyContacts", i, "relationship", r)} />)}
                    </View>
                    <Input label="" icon="people-outline" value={c.relationship} onChangeText={(t) => setItem("emergencyContacts", i, "relationship", t)} maxLength={100} placeholder="Or type it" accessibilityLabel="Relationship" />
                    <Input label="Mobile" icon="call-outline" value={c.mobile} onChangeText={(t) => setItem("emergencyContacts", i, "mobile", t)} keyboardType="phone-pad" maxLength={20} placeholder="98765 43210" />
                    <Input label="Email" optional icon="mail-outline" value={c.email} onChangeText={(t) => setItem("emergencyContacts", i, "email", t)} keyboardType="email-address" autoCapitalize="none" maxLength={150} />
                  </Section>
                ))}
                {form.emergencyContacts.length < MAX_CONTACTS && (
                  <AddButton text={form.emergencyContacts.length ? "Add another emergency contact" : "Add an emergency contact"} onPress={() => set("emergencyContacts", [...form.emergencyContacts, emptyContact()])} />
                )}
              </>
            )}
          </ScrollView>

          {/* Save bar stays at the bottom (above the keyboard while typing). */}
          <View style={[st.bar, { paddingBottom: Math.max(insets.bottom, 16) + 8 }]}>
            <Tap onPress={close} disabled={busy} accessibilityRole="button" style={[st.btn, st.btnGhost]}>
              <Text style={{ color: C.ink, fontWeight: "800", fontSize: 15.5 }}>Cancel</Text>
            </Tap>
            <Tap onPress={save} disabled={busy} accessibilityRole="button" accessibilityState={{ disabled: busy }}
              style={[st.btn, st.btnMain, busy && { opacity: 0.6 }]}>
              <Ionicons name={busy ? "hourglass-outline" : "checkmark-circle"} size={19} color={C.brand} />
              <Text style={{ color: C.brand, fontWeight: "800", fontSize: 15.5, marginLeft: 8 }}>{busy ? "Saving…" : "Save changes"}</Text>
            </Tap>
          </View>
        </KeyboardAvoidingView>
      </View>
    </Modal>
  );
}

const shadow = { shadowColor: "#0b2e26", shadowOpacity: 0.07, shadowRadius: 10, shadowOffset: { width: 0, height: 3 }, elevation: 2 };

const st = StyleSheet.create({
  head: { paddingHorizontal: 16, paddingBottom: 18, borderBottomLeftRadius: 24, borderBottomRightRadius: 24 },
  headBtn: { width: 40, height: 40, borderRadius: 20, backgroundColor: "rgba(255,255,255,0.15)", alignItems: "center", justifyContent: "center" },
  dirtyDot: { position: "absolute", top: -3, right: -3, width: 11, height: 11, borderRadius: 6, backgroundColor: C.red, borderWidth: 2, borderColor: "#fff" },
  headSave: { flexDirection: "row", alignItems: "center", height: 38, paddingHorizontal: 14, borderRadius: 19, backgroundColor: C.gold, marginLeft: 8 },
  info: { flexDirection: "row", alignItems: "flex-start", padding: 12, borderRadius: 14, backgroundColor: C.blueSoft, marginBottom: 14 },
  problems: { backgroundColor: C.redSoft, borderRadius: 14, padding: 14, marginBottom: 14, borderWidth: 1, borderColor: "#f0d0c9" },
  card: { backgroundColor: C.card, borderRadius: 18, padding: 16, marginBottom: 12, ...shadow },
  cardHead: { flexDirection: "row", alignItems: "center", marginBottom: 14 },
  cardIcon: { width: 38, height: 38, borderRadius: 11, alignItems: "center", justifyContent: "center" },
  cardTitle: { color: C.ink, fontSize: 16, fontWeight: "800" },
  cardSub: { color: C.ink2, fontSize: 12.5, marginTop: 1 },
  remove: { flexDirection: "row", alignItems: "center", paddingHorizontal: 10, paddingVertical: 6, borderRadius: 12, backgroundColor: C.redSoft },
  label: { color: C.ink, fontSize: 13.5, fontWeight: "800", marginBottom: 7 },
  hint: { color: C.ink2, fontSize: 12, marginTop: 5 },
  inputBox: { flexDirection: "row", alignItems: "center", minHeight: 50, borderWidth: 1.5, borderColor: C.line, borderRadius: 14, paddingHorizontal: 14, backgroundColor: "#fafcfb" },
  inputFocus: { borderColor: C.accent, backgroundColor: "#fff" },
  input: { flex: 1, fontSize: 15.5, color: C.ink, paddingVertical: 10 },
  bloodGrid: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  blood: { width: "22.5%", flexGrow: 1, height: 44, borderRadius: 12, flexDirection: "row", alignItems: "center", justifyContent: "center", borderWidth: 1.5, borderColor: C.line, backgroundColor: "#fafcfb" },
  bloodOn: { backgroundColor: C.red, borderColor: C.red },
  pills: { flexDirection: "row", flexWrap: "wrap", gap: 8, marginBottom: 14 },
  pill: { flexDirection: "row", alignItems: "center", paddingHorizontal: 13, paddingVertical: 8, borderRadius: 18, borderWidth: 1.5, borderColor: C.line, backgroundColor: "#fafcfb" },
  pillOn: { backgroundColor: C.brand, borderColor: C.brand },
  add: { flexDirection: "row", alignItems: "center", justifyContent: "center", height: 54, borderRadius: 16, borderWidth: 1.5, borderStyle: "dashed", borderColor: C.accent, backgroundColor: C.accentSoft, marginBottom: 12 },
  addIcon: { width: 26, height: 26, borderRadius: 13, backgroundColor: C.accent, alignItems: "center", justifyContent: "center" },
  bar: { flexDirection: "row", gap: 10, paddingHorizontal: 16, paddingTop: 12, backgroundColor: C.card, borderTopWidth: 1, borderTopColor: C.line, elevation: 12, shadowColor: "#000", shadowOpacity: 0.08, shadowRadius: 10, shadowOffset: { width: 0, height: -3 } },
  btn: { height: 52, borderRadius: 15, flexDirection: "row", alignItems: "center", justifyContent: "center" },
  btnGhost: { flex: 1, backgroundColor: C.graySoft },
  btnMain: { flex: 1.6, backgroundColor: C.gold },
});
