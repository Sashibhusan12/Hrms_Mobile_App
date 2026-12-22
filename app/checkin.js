import React, { useEffect, useRef, useState } from "react";
import { ActivityIndicator, Animated, Easing, Linking, ScrollView, StyleSheet, Text, View } from "react-native";
import { Alert } from "../src/components/AlertHost";
import { router, useLocalSearchParams } from "expo-router";
import { CameraView, useCameraPermissions } from "expo-camera";
import { ImageManipulator, SaveFormat } from "expo-image-manipulator";
import { LinearGradient } from "expo-linear-gradient";
import { Ionicons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { api } from "../src/lib/api";
import { distanceMeters, formatDistance } from "../src/lib/format";
import FaceMeasurer from "../src/components/FaceMeasurer";
import { C, ErrorBox, GOLD, GRADIENT, Tap, tap } from "../src/components/ui";
import { MeetHeader, meetShadow } from "../src/components/meet";
import { findPosition, punchRules, sendPunch } from "../src/screens/employee/attendance/punch";
import { CHALLENGES, checkChallenge, checkStraight, NOT_LIVE, pickChallenge } from "../src/lib/liveness";

const TITLES = { in: "Check in", out: "Check out", enroll: "Set up face check" };
const DONE = { in: "Checked in", out: "Checked out", enroll: "Face saved" };
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

/**
 * Check in / check out (and the one-time face set-up).
 * Location and face are asked only when the company settings need them; the server checks again.
 * Steps: loading (today + settings) → location → camera (face on) or sending (face off).
 * With the camera: a straight photo, then a random "smile" or "turn your head" challenge so a
 * printed photo or a picture on a screen cannot be used (see src/lib/liveness.js).
 */
export default function CheckIn() {
  const { mode = "in" } = useLocalSearchParams();
  const [permission, requestPermission] = useCameraPermissions();
  const camera = useRef(null);
  const face = useRef(null);
  const alive = useRef(true);
  const [today, setToday] = useState(null);
  const [position, setPosition] = useState(null);
  const [step, setStep] = useState(mode === "enroll" ? "camera" : "loading");
  const [faceReady, setFaceReady] = useState(false);
  const [cameraReady, setCameraReady] = useState(false);
  const [busy, setBusy] = useState("");
  const [phase, setPhase] = useState("idle"); // idle → first → challenge → send → done
  const [challenge, setChallenge] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => () => { alive.current = false; }, []);

  const title = TITLES[mode] || TITLES.in;

  /** The server answered with a state conflict (already checked in, on leave, missed check-out closed...). */
  const conflict = (e) => Alert.alert(title, e.message, [{ text: "OK", onPress: () => router.back() }]);
  const finish = (note) => Alert.alert(DONE[mode] || DONE.in, note, [{ text: "OK", onPress: () => router.back() }]);

  const send = async (pos, extra = {}) => {
    setStep("sending");
    setError("");
    try {
      await sendPunch(mode, { ...(pos || {}), ...extra });
      finish(extra.descriptor ? "Your face and location were checked." : "Saved.");
    } catch (e) {
      if (e.status === 409) conflict(e);
      else setError(e.message || "Something went wrong. Please try again.");
    }
  };

  const locate = async (t = today) => {
    setError("");
    setStep("location");
    setBusy("location");
    try {
      const pos = await findPosition(t);
      setPosition(pos);
      if (punchRules(t).faceRequired) setStep("camera");
      else await send(pos);
    } catch (e) {
      setError(e.message || "Your location could not be found. Try again near a window or outdoors.");
    } finally { setBusy(""); }
  };

  const start = async () => {
    try {
      const t = await api.today();
      setToday(t);
      if (mode !== "enroll") await locate(t);
    } catch (e) {
      if (mode !== "enroll") { setStep("location"); setError(e.message); }
    }
  };

  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { start(); }, []);

  /** One camera shot, made small, measured by the face page. */
  const shoot = async (width) => {
    const shot = await camera.current.takePictureAsync({ quality: 0.85, shutterSound: false });
    const small = await (await ImageManipulator.manipulate(shot.uri).resize({ width }).renderAsync()).saveAsync({ base64: true, compress: 0.85, format: SaveFormat.JPEG });
    return face.current.measure(small.base64);
  };

  const capture = async () => {
    if (busy) return;
    setError("");
    setBusy("run");
    try {
      // 1. Straight photo: this one is matched and saved.
      setPhase("first");
      const first = await shoot(720);
      const notStraight = checkStraight(first);
      if (notStraight) throw new Error(notStraight);

      // 2. Live check: a random move a photo cannot make.
      const ch = pickChallenge();
      setChallenge(ch);
      setPhase("challenge");
      tap();
      await wait(1400);
      let passed = false;
      for (let i = 0; i < 4 && !passed && alive.current; i++) {
        let second;
        try { second = await shoot(560); } catch (e) {
          if (/More than one face/.test(e.message || "")) throw e;
          await wait(300); // turned too far or blurred: look again
          continue;
        }
        const r = checkChallenge(ch, first, second);
        if (r.ok) passed = true;
        else if (!r.retry) throw new Error(r.message);
        else await wait(350);
      }
      if (!alive.current) return;
      if (!passed) throw new Error(NOT_LIVE);

      // 3. Live face confirmed: send the straight photo.
      setPhase("send");
      tap();
      const { descriptor, photo } = first;
      if (mode === "enroll") {
        await api.enrollFace({ descriptor, photo });
        setPhase("done");
        finish("You can now check in.");
      } else {
        await sendPunch(mode, { ...(position || {}), descriptor, photo });
        setPhase("done");
        finish("Your face and location were checked.");
      }
    } catch (e) {
      if (!alive.current) return;
      setPhase("idle");
      setChallenge(null);
      if (e.status === 409) conflict(e);
      else setError(e.message || "Something went wrong. Please try again.");
    } finally { if (alive.current) setBusy(""); }
  };

  const fence = today?.geoFence;
  const distance = fence && position ? distanceMeters(position.latitude, position.longitude, fence.latitude, fence.longitude) : null;
  const inside = distance != null && fence ? distance <= fence.radiusMeters : null;

  if (step === "loading") {
    return <InfoPage title={title} subtitle="Getting ready"><Waiting icon="time-outline" title="Getting ready…" text="Loading today's attendance and company rules." /></InfoPage>;
  }

  if (step === "location" || step === "sending") {
    const sending = step === "sending";
    const working = busy === "location" || (sending && !error);
    return (
      <InfoPage title={title} subtitle={sending ? "Saving your attendance" : "Checking where you are"}>
        {punchRules(today).faceRequired && <FaceMeasurer ref={face} onReady={setFaceReady} />}
        {working ? (
          <Waiting icon={sending ? "cloud-upload-outline" : "location-outline"} title={sending ? (mode === "out" ? "Checking you out…" : "Checking you in…") : "Finding your location…"}
            text={sending ? "This takes a moment." : "The office checks that you are inside its area. Stay near a window or outdoors for a better signal."} />
        ) : (
          <View style={[st.card, meetShadow]}>
            <View style={[st.bigIcon, { backgroundColor: C.redSoft }]}><Ionicons name="location" size={30} color={C.red} /></View>
            <Text style={st.cardTitle}>{sending ? "Couldn't save" : "Location not found"}</Text>
            {!!error && <View style={{ alignSelf: "stretch", marginTop: 12 }}><ErrorBox message={error} /></View>}
            <BigButton title="Try again" icon="refresh" onPress={() => (sending ? send(position) : today ? locate() : start())} />
            {!!error && /settings/.test(error) && <BigButton title="Open settings" icon="settings-outline" light onPress={() => Linking.openSettings()} />}
          </View>
        )}
      </InfoPage>
    );
  }

  if (!permission) return <InfoPage title={title} subtitle="Camera"><Waiting icon="camera-outline" title="Opening the camera…" /></InfoPage>;
  if (!permission.granted) {
    return (
      <InfoPage title={title} subtitle="Camera permission">
        <View style={[st.card, meetShadow]}>
          <View style={[st.bigIcon, { backgroundColor: C.goldSoft }]}><Ionicons name="camera" size={30} color={C.goldDeep} /></View>
          <Text style={st.cardTitle}>Allow the camera</Text>
          <Text style={st.cardText}>Staffique needs the front camera to check your face. The photo is sent only to your company's HRMS.</Text>
          {permission.canAskAgain
            ? <BigButton title="Allow camera" icon="checkmark" onPress={requestPermission} />
            : <BigButton title="Open settings" icon="settings-outline" onPress={() => Linking.openSettings()} />}
        </View>
      </InfoPage>
    );
  }

  return (
    <CameraStep
      mode={mode} title={title} camera={camera} face={face} phase={phase} challenge={challenge} error={error}
      faceReady={faceReady} cameraReady={cameraReady} busy={!!busy} position={position} distance={distance} fence={fence} inside={inside}
      onFaceReady={(ok, err) => { setFaceReady(ok); if (!ok) setError(`The face check couldn't start on this phone. ${err || ""}`); }}
      onCameraReady={() => setCameraReady(true)} onCapture={capture}
    />
  );
}

/** Full-screen camera with an oval guide, the live-check instruction and a step tracker. */
function CameraStep({ mode, title, camera, face, phase, challenge, error, faceReady, cameraReady, busy, position, distance, fence, inside, onFaceReady, onCameraReady, onCapture }) {
  const insets = useSafeAreaInsets();
  const pulse = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const loop = Animated.loop(Animated.sequence([
      Animated.timing(pulse, { toValue: 1, duration: 900, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
      Animated.timing(pulse, { toValue: 0, duration: 900, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
    ]));
    loop.start();
    return () => loop.stop();
  }, [pulse]);

  const ch = challenge ? CHALLENGES[challenge] : null;
  const ringColor = phase === "challenge" ? C.gold : phase === "send" || phase === "done" ? "#34d399" : "rgba(255,255,255,0.9)";
  const stepNo = phase === "idle" || phase === "first" ? 0 : phase === "challenge" ? 1 : 2;
  const ready = faceReady && cameraReady;
  const action = mode === "enroll" ? "Start face set-up" : mode === "out" ? "Start check-out" : "Start check-in";
  const label = !ready ? "Preparing the face check…"
    : phase === "first" ? "Hold still…"
      : phase === "challenge" ? "Checking it's really you…"
        : phase === "send" ? "Sending…"
          : action;

  return (
    <View style={{ flex: 1, backgroundColor: "#000" }}>
      <FaceMeasurer ref={face} onReady={onFaceReady} />
      <CameraView ref={camera} style={StyleSheet.absoluteFill} facing="front" onCameraReady={onCameraReady} />

      {/* Top bar over the camera */}
      <LinearGradient colors={["rgba(5,20,16,0.85)", "rgba(5,20,16,0)"]} style={{ position: "absolute", top: 0, left: 0, right: 0, paddingTop: insets.top + 10, paddingHorizontal: 16, paddingBottom: 30 }}>
        <View style={{ flexDirection: "row", alignItems: "center" }}>
          <Tap onPress={() => router.back()} accessibilityLabel="Back" style={st.camBack}><Ionicons name="arrow-back" size={21} color="#fff" /></Tap>
          <View style={{ flex: 1, marginLeft: 12 }}>
            <Text style={{ color: "#fff", fontSize: 19, fontWeight: "800" }}>{title}</Text>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 5, marginTop: 2 }}>
              <Ionicons name="shield-checkmark" size={12} color={C.gold} />
              <Text style={{ color: "#d7e7e0", fontSize: 12, fontWeight: "600" }}>Live face check · photos can't be used</Text>
            </View>
          </View>
        </View>
        {mode !== "enroll" && position && (
          <View style={[st.locChip, { backgroundColor: inside === false ? "rgba(180,83,9,0.85)" : "rgba(29,115,86,0.85)" }]}>
            <Ionicons name={inside === false ? "warning" : "location"} size={13} color="#fff" />
            <Text style={{ color: "#fff", fontSize: 12, fontWeight: "700", flexShrink: 1 }} numberOfLines={1}>
              {distance == null ? `Location found · ±${formatDistance(position.accuracy)}` : `${formatDistance(distance)} from ${fence.branchName} · limit ${formatDistance(fence.radiusMeters)}`}
            </Text>
          </View>
        )}
      </LinearGradient>

      {/* Oval face guide */}
      <Animated.View pointerEvents="none" style={[st.oval, { borderColor: ringColor,
        transform: [{ scale: phase === "challenge" ? pulse.interpolate({ inputRange: [0, 1], outputRange: [1, 1.03] }) : 1 }] }]} />

      {/* The live-check instruction, big and clear */}
      {phase === "challenge" && ch && (
        <View pointerEvents="none" style={st.prompt}>
          <View style={st.promptIcon}><Ionicons name={ch.icon} size={26} color={C.brand} /></View>
          <View style={{ marginLeft: 12, flexShrink: 1 }}>
            <Text style={{ color: "#fff", fontSize: 18, fontWeight: "800" }}>{ch.title}</Text>
            <Text style={{ color: "#f6e2ae", fontSize: 12.5, fontWeight: "600" }}>{ch.hint}</Text>
          </View>
        </View>
      )}
      {(phase === "send" || phase === "done") && (
        <View pointerEvents="none" style={[st.prompt, { backgroundColor: "rgba(21,128,61,0.92)" }]}>
          <Ionicons name="checkmark-circle" size={28} color="#fff" />
          <Text style={{ color: "#fff", fontSize: 17, fontWeight: "800", marginLeft: 10 }}>Live face confirmed</Text>
        </View>
      )}

      {/* Bottom panel */}
      <View style={[st.panel, { paddingBottom: Math.max(insets.bottom, 14) + 12 }]}>
        <Steps current={stepNo} smile={challenge === "smile"} />
        <Text style={st.tip}>
          {phase === "idle"
            ? (mode === "enroll" ? "Look straight at the camera in good light. After the first photo, follow the instruction on screen." : "Look straight at the camera in good light, with only you in view. Then follow the instruction on screen.")
            : phase === "first" ? "Keep your face inside the oval and hold still."
              : phase === "challenge" ? (ch ? ch.hint : "") : "Almost done…"}
        </Text>
        {!!error && <View style={{ marginBottom: 12 }}><ErrorBox message={error} /></View>}
        <Tap onPress={onCapture} disabled={!ready || busy} scale={0.97} accessibilityRole="button" accessibilityLabel={label}>
          <LinearGradient colors={ready && !busy ? [GOLD[1], GOLD[2]] : ["#c9cfc9", "#aab3ad"]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={st.shutter}>
            {busy || !ready ? <ActivityIndicator color={C.brand} /> : <Ionicons name="scan" size={21} color={C.brand} />}
            <Text style={{ color: C.brand, fontSize: 16.5, fontWeight: "800" }}>{error && !busy && ready ? "Try again" : label}</Text>
          </LinearGradient>
        </Tap>
      </View>
    </View>
  );
}

/** 1 Look straight → 2 Smile/Turn → 3 Verified */
function Steps({ current, smile }) {
  const items = [["eye-outline", "Look straight"], [smile ? "happy-outline" : "swap-horizontal", smile ? "Smile" : "Move"], ["shield-checkmark-outline", "Verified"]];
  return (
    <View style={{ flexDirection: "row", alignItems: "center", marginBottom: 12 }}>
      {items.map(([icon, label], i) => {
        const done = i < current, on = i === current;
        return (
          <React.Fragment key={label}>
            {i > 0 && <View style={{ flex: 1, height: 2, borderRadius: 1, marginHorizontal: 6, marginBottom: 16, backgroundColor: i <= current ? C.accent : C.line }} />}
            <View style={{ alignItems: "center", width: 74 }}>
              <View style={{ width: 34, height: 34, borderRadius: 17, alignItems: "center", justifyContent: "center",
                backgroundColor: done ? C.accent : on ? C.goldSoft : C.graySoft, borderWidth: on ? 2 : 0, borderColor: C.gold }}>
                <Ionicons name={done ? "checkmark" : icon} size={17} color={done ? "#fff" : on ? C.goldDeep : C.ink2} />
              </View>
              <Text style={{ fontSize: 11, fontWeight: "700", marginTop: 4, color: done || on ? C.ink : C.ink2 }}>{label}</Text>
            </View>
          </React.Fragment>
        );
      })}
    </View>
  );
}

/** Page with the green header, for every step before the camera. */
function InfoPage({ title, subtitle, children }) {
  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <MeetHeader title={title} subtitle={subtitle} bottom={40} />
      <ScrollView contentContainerStyle={{ padding: 16, marginTop: -30 }}>{children}</ScrollView>
    </View>
  );
}

/** A soft pulsing icon with a line of text, while something loads. */
function Waiting({ icon, title, text }) {
  const a = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const loop = Animated.loop(Animated.sequence([
      Animated.timing(a, { toValue: 1, duration: 1100, easing: Easing.out(Easing.quad), useNativeDriver: true }),
      Animated.timing(a, { toValue: 0, duration: 0, useNativeDriver: true }),
    ]));
    loop.start();
    return () => loop.stop();
  }, [a]);
  return (
    <View style={[st.card, meetShadow]}>
      <View style={{ width: 92, height: 92, alignItems: "center", justifyContent: "center", marginBottom: 6 }}>
        <Animated.View style={{ position: "absolute", width: 72, height: 72, borderRadius: 36, backgroundColor: C.accent,
          opacity: a.interpolate({ inputRange: [0, 1], outputRange: [0.3, 0] }), transform: [{ scale: a.interpolate({ inputRange: [0, 1], outputRange: [1, 1.6] }) }] }} />
        <LinearGradient colors={GRADIENT} style={{ width: 72, height: 72, borderRadius: 36, alignItems: "center", justifyContent: "center" }}>
          <Ionicons name={icon} size={30} color={C.goldLight} />
        </LinearGradient>
      </View>
      <Text style={st.cardTitle}>{title}</Text>
      {!!text && <Text style={st.cardText}>{text}</Text>}
    </View>
  );
}

const BigButton = ({ title, icon, onPress, light }) => (
  <Tap onPress={onPress} scale={0.97} accessibilityRole="button" style={{ alignSelf: "stretch", marginTop: 14 }}>
    <LinearGradient colors={light ? ["#fff", "#fff"] : GRADIENT} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}
      style={[st.shutter, light && { borderWidth: 1.5, borderColor: C.line }]}>
      <Ionicons name={icon} size={19} color={light ? C.accent : C.goldLight} />
      <Text style={{ color: light ? C.accent : "#fff", fontSize: 16, fontWeight: "800" }}>{title}</Text>
    </LinearGradient>
  </Tap>
);

const st = StyleSheet.create({
  oval: { position: "absolute", alignSelf: "center", top: "17%", width: "68%", aspectRatio: 0.78, borderRadius: 999, borderWidth: 4 },
  prompt: { position: "absolute", alignSelf: "center", top: "56%", flexDirection: "row", alignItems: "center", backgroundColor: "rgba(11,46,38,0.9)",
    borderRadius: 20, paddingVertical: 12, paddingHorizontal: 16, borderWidth: 1, borderColor: "rgba(212,176,106,0.6)", maxWidth: "90%" },
  promptIcon: { width: 44, height: 44, borderRadius: 22, backgroundColor: C.gold, alignItems: "center", justifyContent: "center" },
  panel: { position: "absolute", left: 0, right: 0, bottom: 0, backgroundColor: C.card, borderTopLeftRadius: 26, borderTopRightRadius: 26, paddingHorizontal: 18, paddingTop: 16 },
  tip: { fontSize: 14, color: C.ink, lineHeight: 20, marginBottom: 12, textAlign: "center" },
  shutter: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 9, height: 56, borderRadius: 18 },
  camBack: { width: 40, height: 40, borderRadius: 20, backgroundColor: "rgba(255,255,255,0.18)", alignItems: "center", justifyContent: "center" },
  locChip: { flexDirection: "row", alignItems: "center", gap: 6, alignSelf: "flex-start", marginTop: 12, borderRadius: 14, paddingHorizontal: 10, paddingVertical: 5, maxWidth: "100%" },
  card: { backgroundColor: C.card, borderRadius: 22, padding: 22, alignItems: "center" },
  bigIcon: { width: 68, height: 68, borderRadius: 34, alignItems: "center", justifyContent: "center", marginBottom: 10 },
  cardTitle: { fontSize: 18, fontWeight: "800", color: C.ink, textAlign: "center" },
  cardText: { fontSize: 14, color: C.ink2, textAlign: "center", lineHeight: 20, marginTop: 6 },
});
