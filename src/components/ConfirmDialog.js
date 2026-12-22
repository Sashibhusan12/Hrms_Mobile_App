import React, { useEffect, useRef, useState } from "react";
import { Animated, Easing, Modal, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { Ionicons } from "@expo/vector-icons";
import { C, GOLD, GRADIENT, Tap } from "./ui";

/** Badge and icon colours for each tone. */
const TONES = {
  brand: { ring: GOLD, inner: "#fffaf0", icon: C.brand, band: "#eaf3ee" },
  success: { ring: ["#8fd1aa", "#1d7356"], inner: "#effaf3", icon: "#1d7356", band: "#e6f3ec" },
  danger: { ring: ["#f0a79c", "#b04a3c"], inner: "#fff4f2", icon: "#b04a3c", band: "#f9ece8" },
  info: { ring: GOLD, inner: "#fffaf0", icon: C.brand, band: "#eef2f6" },
};
const DANGER = ["#c4584a", "#a23f32"];

/**
 * The branded dialog behind every alert and confirm in the app: dimmed backdrop, card that scales in,
 * tone badge, title, message (scrolls when long), an optional summary panel and up to three buttons.
 *
 * buttons: [{ label, icon, kind: "primary" | "danger" | "secondary" | "cancel", onPress }] — shown top to bottom.
 * details: [{ icon, label, value }] shown as a row of tiles (e.g. Checked in · Worked · Now).
 * onDismiss: back button / tap outside. onHidden: called once the close animation has finished.
 */
export function Dialog({ visible, tone = "brand", icon = "help-circle-outline", title, message, details = [], buttons = [], onDismiss, onHidden }) {
  const [shown, setShown] = useState(visible);
  const fade = useRef(new Animated.Value(0)).current;
  const hiddenRef = useRef(onHidden);
  hiddenRef.current = onHidden;
  const opened = useRef(false); // closing only animates (and reports onHidden) after it was open

  useEffect(() => {
    if (visible) {
      opened.current = true;
      setShown(true);
      Animated.timing(fade, { toValue: 1, duration: 220, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start();
    } else if (opened.current) {
      opened.current = false;
      Animated.timing(fade, { toValue: 0, duration: 150, easing: Easing.in(Easing.cubic), useNativeDriver: true }).start(({ finished }) => {
        if (finished) { setShown(false); hiddenRef.current?.(); }
      });
    }
  }, [visible, fade]);

  if (!shown) return null;
  const t = TONES[tone] || TONES.brand;
  const scale = fade.interpolate({ inputRange: [0, 1], outputRange: [0.9, 1] });
  const lift = fade.interpolate({ inputRange: [0, 1], outputRange: [18, 0] });
  const msg = message === undefined || message === null ? "" : String(message);

  return (
    <Modal transparent visible animationType="none" statusBarTranslucent onRequestClose={() => onDismiss?.()}>
      <Animated.View style={[st.backdrop, { opacity: fade }]}>
        <Pressable style={StyleSheet.absoluteFill} onPress={() => onDismiss?.()} accessibilityLabel="Close" />
      </Animated.View>

      <View style={st.center} pointerEvents="box-none">
        <Animated.View style={[st.card, { opacity: fade, transform: [{ scale }, { translateY: lift }] }]} accessibilityViewIsModal>
          <LinearGradient colors={[t.band, C.card]} style={st.band} />
          <LinearGradient colors={t.ring} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={st.badge}>
            <View style={[st.badgeInner, { backgroundColor: t.inner }]}>
              <Ionicons name={icon} size={30} color={t.icon} />
            </View>
          </LinearGradient>

          {!!title && <Text style={st.title} accessibilityRole="header">{String(title)}</Text>}
          {!!msg && (
            <ScrollView style={{ maxHeight: 240, alignSelf: "stretch" }} contentContainerStyle={{ flexGrow: 0 }} showsVerticalScrollIndicator={msg.length > 220}>
              <Text style={[st.message, !title && { marginTop: 0 }]}>{msg}</Text>
            </ScrollView>
          )}

          {details.length > 0 && (
            <View style={st.details}>
              {details.map((d, i) => (
                <React.Fragment key={d.label}>
                  {i > 0 && <View style={st.divider} />}
                  <View style={st.detail}>
                    {!!d.icon && <Ionicons name={d.icon} size={16} color={C.goldDeep} />}
                    <Text style={st.detailValue} numberOfLines={1} adjustsFontSizeToFit>{d.value}</Text>
                    <Text style={st.detailLabel} numberOfLines={1}>{d.label}</Text>
                  </View>
                </React.Fragment>
              ))}
            </View>
          )}

          <View style={{ alignSelf: "stretch", marginTop: 22 }}>
            {buttons.map((b, i) => <DialogButton key={`${b.label}-${i}`} {...b} first={i === 0} />)}
          </View>
        </Animated.View>
      </View>
    </Modal>
  );
}

function DialogButton({ label, icon, kind = "primary", onPress, first }) {
  if (kind === "cancel") {
    return (
      <Tap onPress={onPress} accessibilityRole="button" accessibilityLabel={label} scale={0.97} style={[st.cancel, !first && { marginTop: 4 }]}>
        <Text style={st.cancelText}>{label}</Text>
      </Tap>
    );
  }
  if (kind === "secondary") {
    return (
      <Tap onPress={onPress} accessibilityRole="button" accessibilityLabel={label} scale={0.97} style={[st.secondary, !first && { marginTop: 10 }]}>
        {!!icon && <Ionicons name={icon} size={19} color={C.brand} style={{ marginRight: 8 }} />}
        <Text style={st.secondaryText}>{label}</Text>
      </Tap>
    );
  }
  return (
    <Tap onPress={onPress} accessibilityRole="button" accessibilityLabel={label} scale={0.97} style={!first && { marginTop: 10 }}>
      <LinearGradient colors={kind === "danger" ? DANGER : GRADIENT} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={st.primary}>
        {!!icon && <Ionicons name={icon} size={20} color="#fff" style={{ marginRight: 8 }} />}
        <Text style={st.primaryText}>{label}</Text>
      </LinearGradient>
    </Tap>
  );
}

/** A yes / no confirm built on Dialog (used for Check out). */
export default function ConfirmDialog({
  visible, icon = "help-circle-outline", title, message, details = [],
  confirmLabel = "OK", confirmIcon, cancelLabel = "Cancel", tone = "brand", onConfirm, onCancel,
}) {
  return (
    <Dialog visible={visible} tone={tone} icon={icon} title={title} message={message} details={details} onDismiss={onCancel}
      buttons={[
        { label: confirmLabel, icon: confirmIcon, kind: tone === "danger" ? "danger" : "primary", onPress: onConfirm },
        { label: cancelLabel, kind: "cancel", onPress: onCancel },
      ]} />
  );
}

const st = StyleSheet.create({
  backdrop: { ...StyleSheet.absoluteFillObject, backgroundColor: "rgba(6,26,21,0.62)" },
  center: { flex: 1, alignItems: "center", justifyContent: "center", paddingHorizontal: 26 },
  card: {
    width: "100%", maxWidth: 380, backgroundColor: C.card, borderRadius: 28, paddingTop: 30, paddingHorizontal: 22, paddingBottom: 14,
    alignItems: "center", overflow: "hidden",
    elevation: 24, shadowColor: "#04140f", shadowOpacity: 0.3, shadowRadius: 28, shadowOffset: { width: 0, height: 14 },
  },
  band: { position: "absolute", top: 0, left: 0, right: 0, height: 92 },
  badge: { width: 72, height: 72, borderRadius: 36, padding: 3, marginBottom: 16 },
  badgeInner: { flex: 1, borderRadius: 33, alignItems: "center", justifyContent: "center" },
  title: { fontSize: 21, fontWeight: "800", color: C.ink, letterSpacing: -0.3, textAlign: "center" },
  message: { fontSize: 15, color: C.ink2, marginTop: 6, textAlign: "center", lineHeight: 21 },
  details: { flexDirection: "row", alignSelf: "stretch", marginTop: 18, backgroundColor: C.bg, borderRadius: 18, borderWidth: 1, borderColor: C.line, paddingVertical: 14 },
  detail: { flex: 1, alignItems: "center", paddingHorizontal: 4, gap: 3 },
  divider: { width: 1, backgroundColor: C.line, marginVertical: 4 },
  detailValue: { fontSize: 17, fontWeight: "800", color: C.ink, letterSpacing: -0.2 },
  detailLabel: { fontSize: 11.5, fontWeight: "600", color: C.ink2, textTransform: "uppercase", letterSpacing: 0.5 },
  primary: { height: 54, borderRadius: 16, flexDirection: "row", alignItems: "center", justifyContent: "center", paddingHorizontal: 16 },
  primaryText: { color: "#fff", fontSize: 16.5, fontWeight: "800", letterSpacing: 0.2 },
  secondary: { height: 52, borderRadius: 16, flexDirection: "row", alignItems: "center", justifyContent: "center", borderWidth: 1.5, borderColor: C.line, backgroundColor: C.card, paddingHorizontal: 16 },
  secondaryText: { color: C.brand, fontSize: 16, fontWeight: "700" },
  cancel: { height: 48, alignItems: "center", justifyContent: "center" },
  cancelText: { color: C.ink2, fontSize: 15.5, fontWeight: "700" },
});
