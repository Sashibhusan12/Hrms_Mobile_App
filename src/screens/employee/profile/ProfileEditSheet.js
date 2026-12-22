import React, { useEffect, useState } from "react";
import { KeyboardAvoidingView, Modal, ScrollView, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { errorList, profileApi } from "../../../lib/leaveProfileApi";
import { Button, C, Card, Field, s, Tap } from "../../../components/ui";
import { Chips } from "../../../components/kit";
import { ADDRESS_TYPES, BLOOD_GROUPS, buildUpdate, emptyAddress, emptyContact, formFromProfile, MAX_ADDRESSES, MAX_CONTACTS } from "./profileRules";

function Problems({ list }) {
  if (!list.length) return null;
  return (
    <View style={{ backgroundColor: C.redSoft, borderRadius: 14, padding: 14, marginBottom: 14 }} accessibilityRole="alert">
      <Text style={{ color: C.red, fontWeight: "700", marginBottom: 4 }}>Please fix this:</Text>
      {list.map((e, i) => <Text key={i} style={{ color: C.red, fontSize: 14, lineHeight: 20 }}>• {e}</Text>)}
    </View>
  );
}

const Head = ({ title, onRemove }) => (
  <View style={{ flexDirection: "row", alignItems: "center", marginBottom: 10 }}>
    <Text style={[s.cardTitle, { flex: 1 }]}>{title}</Text>
    {onRemove && <Tap onPress={onRemove} accessibilityLabel={`Remove ${title}`} style={{ padding: 4 }}><Ionicons name="trash-outline" size={19} color={C.red} /></Tap>}
  </View>
);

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

  useEffect(() => { if (visible) { setForm(formFromProfile(profile || {})); setErrors([]); } }, [visible, profile]);

  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }));
  const setItem = (list, i, k, v) => setForm((f) => ({ ...f, [list]: f[list].map((x, j) => (j === i ? { ...x, [k]: v } : x)) }));
  const remove = (list, i) => setForm((f) => ({ ...f, [list]: f[list].filter((_, j) => j !== i) }));

  const save = async () => {
    const { errors: errs, body } = buildUpdate(form, formFromProfile(profile || {}), editable);
    if (errs.length) { setErrors(errs); return; }
    if (!body) { setErrors(["Nothing changed."]); return; }
    setBusy(true); setErrors([]);
    try { onSaved(await profileApi.update(body)); }
    catch (e) { setErrors(errorList(e)); }
    finally { setBusy(false); }
  };

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <View style={{ flex: 1, backgroundColor: C.bg, paddingTop: insets.top }}>
        <View style={{ flexDirection: "row", alignItems: "center", paddingHorizontal: 16, paddingVertical: 12, backgroundColor: C.brand }}>
          <Tap onPress={onClose} accessibilityLabel="Close" style={{ padding: 4, marginRight: 10 }}><Ionicons name="close" size={24} color="#fff" /></Tap>
          <Text style={{ color: "#fff", fontSize: 18, fontWeight: "700", flex: 1 }}>Edit my details</Text>
        </View>
        <KeyboardAvoidingView style={{ flex: 1 }} behavior="height">
          <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 40 + insets.bottom }} keyboardShouldPersistTaps="handled">
            <Text style={[s.muted, { marginBottom: 12 }]}>You can change these yourself. For your name, job, bank or ID details, ask HR.</Text>
            <Problems list={errors} />

            {(can("mobile") || can("personalEmail") || can("bloodGroup")) && (
              <Card title="Contact">
                {can("mobile") && <Field label="Mobile" value={form.mobile} onChangeText={(t) => set("mobile", t)} keyboardType="phone-pad" maxLength={20} hint="10 digits, or + and the country code" />}
                {can("personalEmail") && <Field label="Personal email" value={form.personalEmail} onChangeText={(t) => set("personalEmail", t)} keyboardType="email-address" autoCapitalize="none" maxLength={150} placeholder="Optional" />}
                {can("bloodGroup") && (
                  <>
                    <Text style={s.label}>Blood group</Text>
                    <Chips options={[["", "Not set"], ...BLOOD_GROUPS.map((b) => [b, b])]} value={form.bloodGroup} onChange={(v) => set("bloodGroup", v)} />
                  </>
                )}
              </Card>
            )}

            {can("addresses") && (
              <>
                {form.addresses.map((a, i) => (
                  <Card key={`a${i}`}>
                    <Head title={`Address ${i + 1}`} onRemove={() => remove("addresses", i)} />
                    <Chips options={ADDRESS_TYPES.map((t) => [t, t])} value={a.addressType} onChange={(v) => setItem("addresses", i, "addressType", v)} />
                    <Field label="Address line 1" value={a.address1} onChangeText={(t) => setItem("addresses", i, "address1", t)} maxLength={200} />
                    <Field label="Address line 2" value={a.address2} onChangeText={(t) => setItem("addresses", i, "address2", t)} maxLength={200} placeholder="Optional" />
                    <View style={{ flexDirection: "row", gap: 10 }}>
                      <View style={{ flex: 1 }}><Field label="City" value={a.city} onChangeText={(t) => setItem("addresses", i, "city", t)} maxLength={100} /></View>
                      <View style={{ flex: 1 }}><Field label="State" value={a.state} onChangeText={(t) => setItem("addresses", i, "state", t)} maxLength={100} /></View>
                    </View>
                    <View style={{ flexDirection: "row", gap: 10 }}>
                      <View style={{ flex: 1 }}><Field label="Country" value={a.country} onChangeText={(t) => setItem("addresses", i, "country", t)} maxLength={100} /></View>
                      <View style={{ flex: 1 }}><Field label="PIN code" value={a.pincode} onChangeText={(t) => setItem("addresses", i, "pincode", t)} keyboardType="number-pad" maxLength={10} /></View>
                    </View>
                  </Card>
                ))}
                {form.addresses.length < MAX_ADDRESSES && (
                  <Button title="Add an address" variant="ghost" onPress={() => set("addresses", [...form.addresses, emptyAddress()])} style={{ marginBottom: 14 }}
                    icon={<Ionicons name="add" size={18} color={C.accent} />} />
                )}
              </>
            )}

            {can("emergencyContacts") && (
              <>
                {form.emergencyContacts.map((c, i) => (
                  <Card key={`c${i}`}>
                    <Head title={`Emergency contact ${i + 1}`} onRemove={() => remove("emergencyContacts", i)} />
                    <Field label="Name" value={c.contactName} onChangeText={(t) => setItem("emergencyContacts", i, "contactName", t)} maxLength={150} />
                    <Field label="Relationship" value={c.relationship} onChangeText={(t) => setItem("emergencyContacts", i, "relationship", t)} maxLength={100} placeholder="For example Father" />
                    <Field label="Mobile" value={c.mobile} onChangeText={(t) => setItem("emergencyContacts", i, "mobile", t)} keyboardType="phone-pad" maxLength={20} />
                    <Field label="Email" value={c.email} onChangeText={(t) => setItem("emergencyContacts", i, "email", t)} keyboardType="email-address" autoCapitalize="none" maxLength={150} placeholder="Optional" />
                  </Card>
                ))}
                {form.emergencyContacts.length < MAX_CONTACTS && (
                  <Button title="Add an emergency contact" variant="ghost" onPress={() => set("emergencyContacts", [...form.emergencyContacts, emptyContact()])} style={{ marginBottom: 14 }}
                    icon={<Ionicons name="add" size={18} color={C.accent} />} />
                )}
              </>
            )}

            <Problems list={errors} />
            <View style={{ flexDirection: "row", gap: 10 }}>
              <Button title="Cancel" variant="ghost" onPress={onClose} style={{ flex: 1 }} />
              <Button title="Save" onPress={save} loading={busy} style={{ flex: 1 }} />
            </View>
          </ScrollView>
        </KeyboardAvoidingView>
      </View>
    </Modal>
  );
}
