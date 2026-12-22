import React, { useEffect, useRef, useState } from "react";
import { Animated, Easing, KeyboardAvoidingView, Modal, Platform, Pressable, StyleSheet, Text, TextInput, View, useWindowDimensions } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { errorList, profileApi } from "../../../lib/leaveProfileApi";
import { C, Tap } from "../../../components/ui";
import { BLOOD_GROUPS, buildUpdate, formFromProfile } from "./profileRules";

/** What each one-field pop-up looks like. */
const FIELDS = {
  mobile: { title: "Mobile number", icon: "phone-portrait", tone: C.blue, soft: C.blueSoft, keyboard: "phone-pad", max: 20,
    placeholder: "98765 43210", hint: "10 digits, or + and the country code." },
  personalEmail: { title: "Personal email", icon: "mail", tone: C.blue, soft: C.blueSoft, keyboard: "email-address", max: 150,
    placeholder: "name@example.com", hint: "Leave it empty to remove it." },
  bloodGroup: { title: "Blood group", icon: "water", tone: C.red, soft: C.redSoft },
};

/**
 * A small pop-up to change one detail (mobile, personal email or blood group) and save it straight away.
 * `field` = which one, or null when closed. onSaved(freshProfile) after a save.
 */
export default function QuickEditSheet({ profile, field, onClose, onSaved }) {
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  const [value, setValue] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [focus, setFocus] = useState(false);
  const anim = useRef(new Animated.Value(0)).current;
  const look = FIELDS[field] || FIELDS.mobile;
  const visible = !!field;

  useEffect(() => {
    if (!field) return undefined;
    setValue(String(profile?.[field] || "")); setError(""); setBusy(false);
    anim.setValue(0);
    const frame = requestAnimationFrame(() =>
      Animated.timing(anim, { toValue: 1, duration: 260, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start());
    return () => cancelAnimationFrame(frame);
  }, [field]); // eslint-disable-line react-hooks/exhaustive-deps

  const close = () => { if (!busy) onClose(); };

  const save = async (next = value) => {
    const original = formFromProfile(profile || {});
    const { errors, body } = buildUpdate({ ...original, [field]: next }, original, profile?.editable || []);
    if (errors.length) { setError(errors[0]); return; }
    if (!body) { onClose(); return; } // nothing changed
    setBusy(true); setError("");
    try { const fresh = await profileApi.update(body); setBusy(false); onSaved(fresh); }
    catch (e) { setError(errorList(e).join("\n")); setBusy(false); }
  };

  const lift = anim.interpolate({ inputRange: [0, 1], outputRange: [height, 0] });

  return (
    <Modal visible={visible} transparent animationType="none" statusBarTranslucent onRequestClose={close}>
      <Animated.View style={[st.backdrop, { opacity: anim }]}>
        <Pressable style={StyleSheet.absoluteFill} onPress={close} accessibilityLabel="Close" />
      </Animated.View>
      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={st.bottom} pointerEvents="box-none">
        <Animated.View style={[st.sheet, { paddingBottom: Math.max(insets.bottom, 16) + 8, transform: [{ translateY: lift }] }]} accessibilityViewIsModal>
          <View style={st.grab} />
          <View style={{ flexDirection: "row", alignItems: "center", marginBottom: 18 }}>
            <View style={[st.icon, { backgroundColor: look.soft }]}><Ionicons name={look.icon} size={21} color={look.tone} /></View>
            <View style={{ flex: 1, marginLeft: 12 }}>
              <Text style={st.title}>{look.title}</Text>
              <Text style={st.sub}>Change it and tap Save</Text>
            </View>
            <Tap onPress={close} accessibilityLabel="Close" style={st.close}><Ionicons name="close" size={20} color={C.ink2} /></Tap>
          </View>

          {field === "bloodGroup" ? (
            <View style={st.grid}>
              {BLOOD_GROUPS.map((b) => {
                const on = value === b;
                return (
                  <Tap key={b} onPress={() => setValue(on ? "" : b)} accessibilityRole="radio" accessibilityState={{ selected: on }} style={[st.blood, on && st.bloodOn]}>
                    <Ionicons name="water" size={14} color={on ? "#fff" : C.red} />
                    <Text style={{ color: on ? "#fff" : C.ink, fontWeight: "800", fontSize: 16, marginLeft: 4 }}>{b}</Text>
                  </Tap>
                );
              })}
            </View>
          ) : (
            <View style={[st.box, focus && st.boxFocus, !!error && { borderColor: C.red }]}>
              <Ionicons name={look.icon === "mail" ? "mail-outline" : "call-outline"} size={19} color={focus ? C.accent : C.ink2} />
              <TextInput value={value} onChangeText={(t) => { setValue(t); setError(""); }} autoFocus
                keyboardType={look.keyboard} autoCapitalize="none" autoCorrect={false} maxLength={look.max}
                placeholder={look.placeholder} placeholderTextColor="#8a9792" returnKeyType="done" onSubmitEditing={() => save()}
                onFocus={() => setFocus(true)} onBlur={() => setFocus(false)} style={st.input} accessibilityLabel={look.title} />
              {!!value && (
                <Tap onPress={() => setValue("")} accessibilityLabel="Clear" hitSlop={10}><Ionicons name="close-circle" size={19} color={C.ink2} /></Tap>
              )}
            </View>
          )}
          {error ? (
            <View style={st.error}>
              <Ionicons name="alert-circle" size={16} color={C.red} />
              <Text style={{ color: C.red, fontSize: 13, fontWeight: "600", marginLeft: 6, flex: 1 }}>{error}</Text>
            </View>
          ) : (
            <Text style={st.hint}>{field === "bloodGroup" ? (value ? "Tap again to clear it." : "Not set.") : look.hint}</Text>
          )}

          <View style={{ flexDirection: "row", gap: 10, marginTop: 18 }}>
            <Tap onPress={close} disabled={busy} accessibilityRole="button" style={[st.btn, { flex: 1, backgroundColor: C.graySoft }]}>
              <Text style={{ color: C.ink, fontWeight: "800", fontSize: 15.5 }}>Cancel</Text>
            </Tap>
            <Tap onPress={() => save()} disabled={busy} accessibilityRole="button" style={[st.btn, st.btnMain, busy && { opacity: 0.6 }]}>
              <Ionicons name={busy ? "hourglass-outline" : "checkmark-circle"} size={19} color={C.brand} />
              <Text style={{ color: C.brand, fontWeight: "800", fontSize: 15.5, marginLeft: 8 }}>{busy ? "Saving…" : "Save"}</Text>
            </Tap>
          </View>
        </Animated.View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const st = StyleSheet.create({
  backdrop: { ...StyleSheet.absoluteFillObject, backgroundColor: "rgba(6,26,21,0.55)" },
  bottom: { flex: 1, justifyContent: "flex-end" },
  sheet: { backgroundColor: C.card, borderTopLeftRadius: 26, borderTopRightRadius: 26, paddingHorizontal: 20, paddingTop: 10, elevation: 24 },
  grab: { alignSelf: "center", width: 42, height: 5, borderRadius: 3, backgroundColor: C.line, marginBottom: 16 },
  icon: { width: 44, height: 44, borderRadius: 13, alignItems: "center", justifyContent: "center" },
  title: { color: C.ink, fontSize: 18, fontWeight: "800", letterSpacing: -0.2 },
  sub: { color: C.ink2, fontSize: 13, marginTop: 1 },
  close: { width: 36, height: 36, borderRadius: 18, backgroundColor: C.graySoft, alignItems: "center", justifyContent: "center" },
  box: { flexDirection: "row", alignItems: "center", height: 56, borderWidth: 1.5, borderColor: C.line, borderRadius: 16, paddingHorizontal: 14, backgroundColor: "#fafcfb" },
  boxFocus: { borderColor: C.accent, backgroundColor: "#fff" },
  input: { flex: 1, fontSize: 17, color: C.ink, marginLeft: 10, fontWeight: "600" },
  hint: { color: C.ink2, fontSize: 12.5, marginTop: 7 },
  error: { flexDirection: "row", alignItems: "flex-start", marginTop: 8, padding: 10, borderRadius: 12, backgroundColor: C.redSoft },
  grid: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  blood: { width: "22.5%", flexGrow: 1, height: 50, borderRadius: 14, flexDirection: "row", alignItems: "center", justifyContent: "center", borderWidth: 1.5, borderColor: C.line, backgroundColor: "#fafcfb" },
  bloodOn: { backgroundColor: C.red, borderColor: C.red },
  btn: { height: 52, borderRadius: 15, flexDirection: "row", alignItems: "center", justifyContent: "center" },
  btnMain: { flex: 1.5, backgroundColor: C.gold },
});
