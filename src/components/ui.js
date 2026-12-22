import React, { forwardRef, useCallback, useEffect, useRef, useState } from "react";
import { ActivityIndicator, Animated, Easing, Image, Platform, Pressable, RefreshControl, ScrollView, StyleSheet, Switch, Text, TextInput, View } from "react-native";
import { useFocusEffect } from "expo-router";
import * as Haptics from "expo-haptics";

/**
 * Design: deep evergreen with a brass accent used only for highlights.
 * Every button and row reacts to a touch: it sinks slightly, springs back and gives a light tap.
 */
export const C = {
  // Easy on the eyes: a soft sage-ivory page, off-white cards, deep green-grey text instead of black,
  // and calm status colours. Every text colour still keeps strong contrast (4.5:1 or more) for reading.
  bg: "#f3f5f0", card: "#fdfdfb", ink: "#1f2d29", ink2: "#5d6c67", line: "#e3e8e2",
  brand: "#0b2e26", brand2: "#145040", accent: "#1d7356", accentSoft: "#e4eee8",
  gold: "#d4b06a", goldSoft: "#f7efdc", goldDeep: "#a27d34", goldLight: "#f6e2ae",
  red: "#b04a3c", redSoft: "#f9ece8", amber: "#94600f", amberSoft: "#faf1df", blue: "#2f6496", blueSoft: "#e8eff6", gray: "#5f6b67", graySoft: "#edf0ec", greenSoft: "#e4f1e9",
};
/** The same greens and golds as the Staffique logo. */
export const GRADIENT = ["#0b2e26", "#145040", "#1d7356"];
export const GOLD = ["#f6e2ae", "#d4b06a", "#a27d34"];

const TONES = { green: [C.greenSoft, C.accent], amber: [C.amberSoft, C.amber], red: [C.redSoft, C.red], blue: [C.blueSoft, C.blue], gray: [C.graySoft, C.gray], gold: [C.goldSoft, C.goldDeep] };

/** A short, crisp knock you can feel (stronger than a selection tick, which many Android phones barely play). */
export const tap = () => { Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {}); };

const LAYOUT = ["width", "flex", "flexGrow", "flexShrink", "flexBasis", "alignSelf", "margin", "marginTop", "marginBottom", "marginLeft", "marginRight", "marginHorizontal", "marginVertical", "position", "top", "left", "right", "bottom", "zIndex"];

/**
 * Pressable that feels like a button. The moment a finger lands it sinks and dims a little, then
 * springs back on release with a knock you can feel. The touch area reaches a few points past the
 * edges. `style` may be a function of { pressed }, like Pressable.
 */
export const Tap = forwardRef(function Tap({ style, children, onPress, onPressIn, onPressOut, disabled, scale = 0.95, haptic = true, hitSlop = 8, ...rest }, ref) {
  const v = useRef(new Animated.Value(0)).current; // 0 = resting, 1 = pressed
  // Only re-render on press when the style or children actually depend on it (keeps the press instant).
  const wantsPressed = typeof style === "function" || typeof children === "function";
  const [pressed, setPressed] = useState(false);
  const flat = StyleSheet.flatten(typeof style === "function" ? style({ pressed }) : style) || {};
  // Layout stays on the outer view so rows still stretch and line up; the look itself animates.
  const outer = {};
  const inner = {};
  Object.entries(flat).forEach(([k, val]) => { (LAYOUT.includes(k) ? outer : inner)[k] = val; });
  if (outer.flex !== undefined || outer.flexGrow !== undefined) inner.flex = 1;
  const base = inner.opacity ?? 1;
  delete inner.opacity;

  const down = () => {
    v.stopAnimation();
    Animated.timing(v, { toValue: 1, duration: 70, easing: Easing.out(Easing.quad), useNativeDriver: true }).start();
  };
  const up = () => Animated.spring(v, { toValue: 0, useNativeDriver: true, speed: 24, bounciness: 9 }).start();

  return (
    <Pressable ref={ref} disabled={disabled} hitSlop={hitSlop} {...rest} style={outer}
      onPressIn={(e) => { if (wantsPressed) setPressed(true); down(); onPressIn?.(e); }}
      onPressOut={(e) => { if (wantsPressed) setPressed(false); up(); onPressOut?.(e); }}
      /* The knock comes with the tap itself, so starting a scroll on a row does not buzz. */
      onPress={onPress ? (e) => { if (haptic) tap(); onPress(e); } : undefined}>
      <Animated.View style={[inner, {
        opacity: v.interpolate({ inputRange: [0, 1], outputRange: [base, base * 0.82] }),
        transform: [{ scale: v.interpolate({ inputRange: [0, 1], outputRange: [1, scale] }) }],
      }]}>{typeof children === "function" ? children({ pressed }) : children}</Animated.View>
    </Pressable>
  );
});

/** Loads data when the screen opens and every time it comes back into view. Pull down to refresh. */
export function useLoad(fn, deps = []) {
  const [state, setState] = useState({ data: null, error: "", loading: true });
  const load = useCallback(async () => {
    setState((s) => ({ ...s, loading: true, error: "" }));
    try { setState({ data: await fn(), error: "", loading: false }); }
    catch (e) { setState((s) => ({ ...s, error: e.message, loading: false })); }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
  useFocusEffect(useCallback(() => { load(); }, [load]));
  return { ...state, reload: load, setData: (data) => setState((s) => ({ ...s, data })) };
}

/** Content rises in gently the first time a screen opens. */
export function FadeIn({ children, delay = 0, style }) {
  const a = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.timing(a, { toValue: 1, duration: 320, delay, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start();
  }, [a, delay]);
  return <Animated.View style={[style, { opacity: a, transform: [{ translateY: a.interpolate({ inputRange: [0, 1], outputRange: [10, 0] }) }] }]}>{children}</Animated.View>;
}

export function Screen({ children, onRefresh, refreshing = false, scroll = true, padded = true, header }) {
  if (!scroll) return <View style={[s.screen, padded && s.pad]}>{children}</View>;
  return (
    <ScrollView style={s.screen} contentContainerStyle={{ paddingBottom: 36 }} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}
      refreshControl={onRefresh ? <RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={[C.accent]} progressBackgroundColor="#fff" /> : undefined}>
      {header}
      <FadeIn style={padded && s.pad}>{children}</FadeIn>
    </ScrollView>
  );
}

export const Card = ({ title, right, children, style }) => (
  <View style={[s.card, style]}>
    {(title || right) && <View style={s.cardHead}>{!!title && <Text style={[s.cardTitle, { flex: 1 }]}>{title}</Text>}{right}</View>}
    {children}
  </View>
);

export function Button({ title, onPress, variant = "primary", disabled, loading, small, style, icon }) {
  const v = { primary: [C.accent, "#fff"], dark: [C.brand, "#fff"], ghost: ["#fff", C.accent], danger: [C.red, "#fff"], soft: [C.accentSoft, C.brand], gold: [C.gold, C.brand] }[variant] || [C.accent, "#fff"];
  const raised = ["primary", "dark", "danger", "gold"].includes(variant);
  return (
    <Tap accessibilityRole="button" accessibilityState={{ disabled: !!(disabled || loading) }} onPress={onPress} disabled={disabled || loading} scale={0.96}
      style={[s.btn, small && s.btnSmall, { backgroundColor: v[0], opacity: disabled ? 0.45 : 1 }, raised && !disabled && s.btnRaised, variant === "ghost" && { borderWidth: 1.5, borderColor: C.line }, style]}>
      {loading ? <ActivityIndicator color={v[1]} /> : (
        <View style={{ flexDirection: "row", alignItems: "center" }}>
          {icon}
          <Text style={[s.btnText, small && { fontSize: 14 }, { color: v[1] }, !!icon && { marginLeft: 8 }]}>{title}</Text>
        </View>
      )}
    </Tap>
  );
}

export const Badge = ({ label, tone = "gray" }) => {
  const t = TONES[tone] || TONES.gray;
  return (
    <View style={[s.badge, { backgroundColor: t[0] }]}>
      <View style={[s.badgeDot, { backgroundColor: t[1] }]} />
      <Text style={[s.badgeText, { color: t[1] }]}>{label}</Text>
    </View>
  );
};

export function Field({ label, error, hint, onFocus, onBlur, ...props }) {
  const [focus, setFocus] = useState(false);
  return (
    <View style={{ marginBottom: 14 }}>
      {!!label && <Text style={s.label}>{label}</Text>}
      <TextInput placeholderTextColor="#94a39e" selectionColor={C.accent}
        onFocus={(e) => { setFocus(true); onFocus?.(e); }} onBlur={(e) => { setFocus(false); onBlur?.(e); }}
        style={[s.input, focus && s.inputFocus, props.multiline && { minHeight: 90, textAlignVertical: "top" }, error && { borderColor: C.red }]} {...props} />
      {!!error && <Text style={s.error}>{error}</Text>}
      {!!hint && !error && <Text style={s.hint}>{hint}</Text>}
    </View>
  );
}

export const SwitchRow = ({ label, value, onValueChange }) => (
  <View style={s.switchRow}><Text style={[s.body, { flex: 1 }]}>{label}</Text><Switch value={value} onValueChange={(x) => { tap(); onValueChange(x); }} trackColor={{ true: C.accent, false: "#cfd8d4" }} thumbColor="#fff" /></View>
);

/** Soft pulsing placeholder blocks while a screen loads. */
export function Pulse({ style }) {
  const a = useRef(new Animated.Value(0.45)).current;
  useEffect(() => {
    const loop = Animated.loop(Animated.sequence([
      Animated.timing(a, { toValue: 1, duration: 650, useNativeDriver: true }),
      Animated.timing(a, { toValue: 0.45, duration: 650, useNativeDriver: true }),
    ]));
    loop.start();
    return () => loop.stop();
  }, [a]);
  return <Animated.View style={[{ backgroundColor: "#e1eae6", borderRadius: 8, opacity: a }, style]} />;
}

const MARK = require("../../assets/mark.png");

/**
 * The Staffique loader: the gold S from the logo breathes in the middle while a gold arc
 * turns around it, like the ring on the app icon. `dark` is for the green start screen.
 */
export function BrandLoader({ size = 64, label, dark = false, style }) {
  const spin = useRef(new Animated.Value(0)).current;
  const breathe = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const a = Animated.loop(Animated.timing(spin, { toValue: 1, duration: 1100, easing: Easing.linear, useNativeDriver: true }));
    const b = Animated.loop(Animated.sequence([
      Animated.timing(breathe, { toValue: 1, duration: 700, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
      Animated.timing(breathe, { toValue: 0, duration: 700, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
    ]));
    a.start(); b.start();
    return () => { a.stop(); b.stop(); };
  }, [spin, breathe]);
  const ring = size + 26;
  const rotate = spin.interpolate({ inputRange: [0, 1], outputRange: ["0deg", "360deg"] });
  const scale = breathe.interpolate({ inputRange: [0, 1], outputRange: [0.9, 1.04] });
  return (
    <View style={[{ alignItems: "center", justifyContent: "center" }, style]} accessibilityRole="progressbar" accessibilityLabel={label || "Loading"}>
      <View style={{ width: ring, height: ring, alignItems: "center", justifyContent: "center" }}>
        <View style={{ position: "absolute", width: ring, height: ring, borderRadius: ring / 2, borderWidth: 3, borderColor: dark ? "rgba(212,176,106,0.18)" : C.goldSoft }} />
        <Animated.View style={{ position: "absolute", width: ring, height: ring, borderRadius: ring / 2, borderWidth: 3, borderColor: "transparent", borderTopColor: C.gold, borderRightColor: C.goldDeep, transform: [{ rotate }] }} />
        <Animated.View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: dark ? "rgba(255,255,255,0.06)" : C.brand, alignItems: "center", justifyContent: "center", transform: [{ scale }] }}>
          <Image source={MARK} style={{ width: size * 0.78, height: size * 0.78 }} resizeMode="contain" />
        </Animated.View>
      </View>
      {!!label && <Text style={{ marginTop: 14, color: dark ? "#cfe3db" : C.ink2, fontSize: 14, fontWeight: "600" }}>{label}</Text>}
    </View>
  );
}

export const Loading = ({ label = "Loading..." }) => <BrandLoader label={label} style={{ paddingVertical: 48 }} />;

export const ErrorBox = ({ message, onRetry }) => (
  <View style={s.errorBox} accessibilityRole="alert">
    <Text style={{ color: C.red, fontSize: 14, lineHeight: 20 }}>{message}</Text>
    {onRetry && <Button title="Try again" variant="ghost" small onPress={onRetry} style={{ marginTop: 10, alignSelf: "flex-start" }} />}
  </View>
);

export const Empty = ({ text }) => <Text style={[s.muted, { paddingVertical: 18, textAlign: "center" }]}>{text}</Text>;

export const Row = ({ label, value, strong }) => (
  <View style={s.row}><Text style={s.rowLabel}>{label}</Text><Text style={[s.rowValue, strong && { fontWeight: "700", color: C.ink }]}>{value}</Text></View>
);

const shadow = Platform.select({
  android: { elevation: 2, shadowColor: "#0b2e26" },
  default: { shadowColor: "#0b2e26", shadowOpacity: 0.08, shadowRadius: 12, shadowOffset: { width: 0, height: 4 } },
});

export const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: C.bg },
  pad: { padding: 16 },
  center: { flex: 1, alignItems: "center", justifyContent: "center", padding: 24 },
  card: { backgroundColor: C.card, borderRadius: 18, padding: 16, marginBottom: 14, ...shadow },
  cardHead: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 12, gap: 10 },
  cardTitle: { fontSize: 16, fontWeight: "700", color: C.ink, letterSpacing: 0.1 },
  h1: { fontSize: 26, fontWeight: "800", color: C.ink, letterSpacing: -0.3 },
  body: { fontSize: 15, color: C.ink, lineHeight: 21 },
  muted: { fontSize: 13.5, color: C.ink2, lineHeight: 19 },
  label: { fontSize: 13.5, fontWeight: "700", color: C.ink, marginBottom: 7 },
  input: { borderWidth: 1.5, borderColor: C.line, borderRadius: 12, paddingHorizontal: 14, paddingVertical: 12, fontSize: 16, color: C.ink, backgroundColor: "#fafcfb" },
  inputFocus: { borderColor: C.accent, backgroundColor: "#fff" },
  error: { color: C.red, fontSize: 13, marginTop: 5 },
  hint: { color: C.ink2, fontSize: 13, marginTop: 5 },
  btn: { minHeight: 50, borderRadius: 14, paddingHorizontal: 18, alignItems: "center", justifyContent: "center" },
  btnSmall: { minHeight: 38, borderRadius: 11, paddingHorizontal: 12 },
  btnRaised: Platform.select({ android: { elevation: 3 }, default: { shadowColor: "#0b2e26", shadowOpacity: 0.18, shadowRadius: 8, shadowOffset: { width: 0, height: 4 } } }),
  btnText: { fontSize: 16, fontWeight: "700", letterSpacing: 0.2 },
  badge: { flexDirection: "row", alignItems: "center", borderRadius: 20, paddingHorizontal: 10, paddingVertical: 4, alignSelf: "flex-start" },
  badgeDot: { width: 6, height: 6, borderRadius: 3, marginRight: 6 },
  badgeText: { fontSize: 12.5, fontWeight: "700" },
  switchRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 14, gap: 10 },
  errorBox: { backgroundColor: C.redSoft, borderRadius: 14, padding: 14, marginBottom: 14 },
  row: { flexDirection: "row", justifyContent: "space-between", paddingVertical: 7, gap: 12 },
  rowLabel: { fontSize: 14.5, color: C.ink2, flexShrink: 1 },
  rowValue: { fontSize: 14.5, color: C.ink, textAlign: "right", flexShrink: 1 },
  divider: { height: 1, backgroundColor: C.line, marginVertical: 8 },
});
