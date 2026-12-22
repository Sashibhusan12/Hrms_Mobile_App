import React, { useEffect, useRef, useState } from "react";
import { Animated, Easing, KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View, useWindowDimensions } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { DateTimePickerAndroid } from "../../../components/PickerHost";
import { formatDate, fromIso, toIso } from "../../../lib/format";
import { leaveApi } from "../../../lib/leaveProfileApi";
import { C, ErrorBox, GRADIENT, Tap } from "../../../components/ui";

const WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const AMOUNTS = [[1, "Full day", "sunny"], [0.5, "Half day", "partly-sunny"]];

/** "Today" / "Yesterday" / "5 days ago" for the day worked. */
function ago(iso) {
  const days = Math.round((fromIso(toIso(new Date())) - fromIso(iso)) / 86400000);
  return days <= 0 ? "Today" : days === 1 ? "Yesterday" : `${days} days ago`;
}

/** Ask for a comp-off: the holiday or weekly off you worked on (last 30 days), half or full day, and why. */
export default function CompOffSheet({ visible, onClose, onDone }) {
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  const [workedOn, setWorkedOn] = useState(toIso(new Date()));
  const [days, setDays] = useState(1);
  const [reason, setReason] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [focused, setFocused] = useState(false);
  const anim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (!visible) return undefined;
    setWorkedOn(toIso(new Date())); setDays(1); setReason(""); setError(""); setBusy(false);
    anim.setValue(0);
    // Slide in once the sheet is on screen (starting earlier can leave it stuck off screen).
    const frame = requestAnimationFrame(() =>
      Animated.timing(anim, { toValue: 1, duration: 280, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start());
    return () => cancelAnimationFrame(frame);
  }, [visible]); // eslint-disable-line react-hooks/exhaustive-deps

  const close = () => { if (!busy) onClose?.(); };

  const pick = () => {
    const min = new Date(); min.setDate(min.getDate() - 30);
    DateTimePickerAndroid.open({ value: fromIso(workedOn), mode: "date", maximumDate: new Date(), minimumDate: min,
      onChange: (e, d) => { if (e.type === "set" && d) setWorkedOn(toIso(d)); } });
  };

  const submit = async () => {
    setError("");
    if (reason.length > 500) { setError("The reason can be up to 500 characters."); return; }
    setBusy(true);
    try {
      await leaveApi.requestCompOff({ workedOn, days, reason: reason.trim() });
      setBusy(false);
      onDone?.();
    } catch (e) { setError(e.message); setBusy(false); }
  };

  const lift = anim.interpolate({ inputRange: [0, 1], outputRange: [height, 0] });
  const weekday = WEEKDAYS[fromIso(workedOn).getDay()];

  return (
    <Modal visible={visible} transparent animationType="none" statusBarTranslucent navigationBarTranslucent onRequestClose={close}>
      <Animated.View style={[st.backdrop, { opacity: anim }]}>
        <Pressable style={StyleSheet.absoluteFill} onPress={close} accessibilityLabel="Close" />
      </Animated.View>
      {/* The sheet rides up with the keyboard so the reason box and Send stay in view. */}
      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={st.bottom} pointerEvents="box-none">
        <Animated.View style={[st.sheet, { maxHeight: height - insets.top - 12, transform: [{ translateY: lift }] }]} accessibilityViewIsModal>
          <LinearGradient colors={GRADIENT} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={st.head}>
            <View style={st.grab} />
            <View style={{ flexDirection: "row", alignItems: "center" }}>
              <View style={st.headIcon}><Ionicons name="swap-horizontal" size={22} color={C.brand} /></View>
              <View style={{ flex: 1, marginLeft: 12 }}>
                <Text style={st.title}>Request comp-off</Text>
                <Text style={st.subtitle}>Worked on a holiday or weekly off? Get a day off in return.</Text>
              </View>
              <Tap onPress={close} accessibilityLabel="Close" style={st.closeBtn}>
                <Ionicons name="close" size={20} color="#fff" />
              </Tap>
            </View>
          </LinearGradient>

          <ScrollView bounces={false} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}
            contentContainerStyle={{ padding: 20, paddingBottom: Math.max(insets.bottom, 14) + 10 }}>
            <Text style={st.label}>Day you worked</Text>
            <Tap onPress={pick} accessibilityRole="button" accessibilityLabel={`Day you worked, ${formatDate(workedOn)}. Change`} style={st.dateCard}>
              <View style={st.dateIcon}><Ionicons name="calendar" size={22} color={C.accent} /></View>
              <View style={{ flex: 1, marginLeft: 12 }}>
                <Text style={{ color: C.ink, fontSize: 17, fontWeight: "800" }}>{formatDate(workedOn)}</Text>
                <Text style={{ color: C.ink2, fontSize: 13, fontWeight: "600", marginTop: 1 }}>{weekday} · {ago(workedOn)}</Text>
              </View>
              <View style={st.change}><Text style={{ color: C.accent, fontWeight: "800", fontSize: 13 }}>Change</Text></View>
            </Tap>
            <Text style={st.hint}>Any day in the last 30 days.</Text>

            <Text style={[st.label, { marginTop: 18 }]}>How much</Text>
            <View style={{ flexDirection: "row", gap: 10 }}>
              {AMOUNTS.map(([v, text, icon]) => {
                const on = days === v;
                return (
                  <Tap key={text} onPress={() => setDays(v)} accessibilityRole="radio" accessibilityState={{ selected: on }}
                    style={[st.amount, on && st.amountOn]}>
                    <Ionicons name={icon} size={20} color={on ? C.gold : C.ink2} />
                    <Text style={{ color: on ? "#fff" : C.ink, fontWeight: "800", fontSize: 15, marginLeft: 8 }}>{text}</Text>
                    {on && <Ionicons name="checkmark-circle" size={18} color={C.gold} style={{ marginLeft: 6 }} />}
                  </Tap>
                );
              })}
            </View>

            <View style={{ flexDirection: "row", alignItems: "baseline", marginTop: 18 }}>
              <Text style={[st.label, { flex: 1 }]}>Reason <Text style={{ color: C.ink2, fontWeight: "600" }}>(optional)</Text></Text>
              <Text style={{ color: reason.length > 450 ? C.amber : C.ink2, fontSize: 12 }}>{reason.length}/500</Text>
            </View>
            <TextInput value={reason} onChangeText={setReason} multiline maxLength={500} textAlignVertical="top"
              placeholder="What did you work on?" placeholderTextColor="#8a9792"
              onFocus={() => setFocused(true)} onBlur={() => setFocused(false)}
              style={[st.input, focused && { borderColor: C.accent, backgroundColor: "#fff" }]} />

            <View style={st.info}>
              <Ionicons name="information-circle" size={18} color={C.blue} />
              <Text style={{ flex: 1, marginLeft: 8, color: C.blue, fontSize: 13, lineHeight: 18, fontWeight: "600" }}>
                HR and your manager will check it. Once approved, use it within 90 days.
              </Text>
            </View>

            {!!error && <View style={{ marginTop: 12 }}><ErrorBox message={error} /></View>}

            <View style={{ flexDirection: "row", gap: 10, marginTop: 18 }}>
              <Tap onPress={close} disabled={busy} accessibilityRole="button" style={[st.btn, st.btnGhost]}>
                <Text style={{ color: C.ink, fontWeight: "800", fontSize: 15.5 }}>Cancel</Text>
              </Tap>
              <Tap onPress={submit} disabled={busy} accessibilityRole="button" style={[st.btn, st.btnMain, { flex: 1.4 }, busy && { opacity: 0.7 }]}>
                <Ionicons name={busy ? "hourglass-outline" : "send"} size={17} color={C.brand} />
                <Text style={{ color: C.brand, fontWeight: "800", fontSize: 15.5, marginLeft: 8 }}>{busy ? "Sending…" : "Send request"}</Text>
              </Tap>
            </View>
          </ScrollView>
        </Animated.View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const st = StyleSheet.create({
  backdrop: { ...StyleSheet.absoluteFillObject, backgroundColor: "rgba(6,26,21,0.6)" },
  bottom: { flex: 1, justifyContent: "flex-end" },
  sheet: { backgroundColor: C.card, borderTopLeftRadius: 26, borderTopRightRadius: 26, overflow: "hidden", elevation: 24 },
  head: { paddingHorizontal: 20, paddingTop: 10, paddingBottom: 20 },
  grab: { alignSelf: "center", width: 42, height: 5, borderRadius: 3, backgroundColor: "rgba(255,255,255,0.35)", marginBottom: 14 },
  headIcon: { width: 44, height: 44, borderRadius: 14, backgroundColor: C.gold, alignItems: "center", justifyContent: "center" },
  title: { color: "#fff", fontSize: 20, fontWeight: "800", letterSpacing: -0.3 },
  subtitle: { color: "#cfe3da", fontSize: 13, lineHeight: 18, marginTop: 2 },
  closeBtn: { width: 36, height: 36, borderRadius: 18, backgroundColor: "rgba(255,255,255,0.16)", alignItems: "center", justifyContent: "center", marginLeft: 8 },
  label: { color: C.ink, fontSize: 14, fontWeight: "800", marginBottom: 8 },
  hint: { color: C.ink2, fontSize: 12.5, marginTop: 6 },
  dateCard: { flexDirection: "row", alignItems: "center", padding: 12, borderRadius: 16, borderWidth: 1.5, borderColor: C.line, backgroundColor: "#fafcfb" },
  dateIcon: { width: 46, height: 46, borderRadius: 13, backgroundColor: C.accentSoft, alignItems: "center", justifyContent: "center" },
  change: { paddingHorizontal: 12, paddingVertical: 7, borderRadius: 12, backgroundColor: C.accentSoft },
  amount: { flex: 1, height: 54, borderRadius: 15, flexDirection: "row", alignItems: "center", justifyContent: "center", borderWidth: 1.5, borderColor: C.line, backgroundColor: "#fafcfb" },
  amountOn: { backgroundColor: C.brand, borderColor: C.brand },
  input: { minHeight: 96, maxHeight: 160, borderWidth: 1.5, borderColor: C.line, borderRadius: 14, paddingHorizontal: 14, paddingVertical: 12, fontSize: 15.5, color: C.ink, backgroundColor: "#fafcfb" },
  info: { flexDirection: "row", alignItems: "flex-start", marginTop: 14, padding: 12, borderRadius: 14, backgroundColor: C.blueSoft },
  btn: { flex: 1, height: 52, borderRadius: 15, flexDirection: "row", alignItems: "center", justifyContent: "center" },
  btnGhost: { backgroundColor: C.graySoft },
  btnMain: { backgroundColor: C.gold, elevation: 3, shadowColor: "#0b2e26", shadowOpacity: 0.15, shadowRadius: 8, shadowOffset: { width: 0, height: 3 } },
});
