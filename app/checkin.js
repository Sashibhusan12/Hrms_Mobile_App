import React, { useEffect, useLayoutEffect, useRef, useState } from "react";
import { Linking, StyleSheet, Text, View } from "react-native";
import { Alert } from "../src/components/AlertHost";
import { router, useLocalSearchParams, useNavigation } from "expo-router";
import { CameraView, useCameraPermissions } from "expo-camera";
import { ImageManipulator, SaveFormat } from "expo-image-manipulator";
import { api } from "../src/lib/api";
import { distanceMeters, formatDistance } from "../src/lib/format";
import FaceMeasurer from "../src/components/FaceMeasurer";
import { Button, C, Card, ErrorBox, Loading, Screen, s } from "../src/components/ui";
import { findPosition, punchRules, sendPunch } from "../src/screens/employee/attendance/punch";

const TITLES = { in: "Check in", out: "Check out", enroll: "Set up face check" };
const DONE = { in: "Checked in", out: "Checked out", enroll: "Face saved" };

/**
 * Check in / check out (and the one-time face set-up).
 * Location and face are asked only when the company settings need them; the server checks again.
 * Steps: loading (today + settings) → location → camera (face on) or sending (face off).
 */
export default function CheckIn() {
  const { mode = "in" } = useLocalSearchParams();
  const nav = useNavigation();
  const [permission, requestPermission] = useCameraPermissions();
  const camera = useRef(null);
  const face = useRef(null);
  const [today, setToday] = useState(null);
  const [position, setPosition] = useState(null);
  const [step, setStep] = useState(mode === "enroll" ? "camera" : "loading");
  const [faceReady, setFaceReady] = useState(false);
  const [cameraReady, setCameraReady] = useState(false);
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");

  useLayoutEffect(() => { nav.setOptions({ title: TITLES[mode] || TITLES.in }); }, [nav, mode]);

  /** The server answered with a state conflict (already checked in, on leave, missed check-out closed...). */
  const conflict = (e) => Alert.alert(TITLES[mode] || "Attendance", e.message, [{ text: "OK", onPress: () => router.back() }]);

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

  const capture = async () => {
    setError("");
    setBusy("photo");
    try {
      const shot = await camera.current.takePictureAsync({ quality: 0.9, shutterSound: false });
      const small = await (await ImageManipulator.manipulate(shot.uri).resize({ width: 720 }).renderAsync()).saveAsync({ base64: true, compress: 0.85, format: SaveFormat.JPEG });
      setBusy("measure");
      const { descriptor, photo } = await face.current.measure(small.base64);
      setBusy("send");
      if (mode === "enroll") {
        await api.enrollFace({ descriptor, photo });
        finish("You can now check in.");
      } else {
        await sendPunch(mode, { ...(position || {}), descriptor, photo });
        finish("Your face and location were checked.");
      }
    } catch (e) {
      if (e.status === 409) conflict(e);
      else setError(e.message || "Something went wrong. Please try again.");
    } finally { setBusy(""); }
  };

  const fence = today?.geoFence;
  const distance = fence && position ? distanceMeters(position.latitude, position.longitude, fence.latitude, fence.longitude) : null;

  if (step === "loading") return <Loading label="Getting ready…" />;

  if (step === "location" || step === "sending") {
    const sending = step === "sending";
    return (
      <Screen>
        {punchRules(today).faceRequired && <FaceMeasurer ref={face} onReady={setFaceReady} />}
        <Card title={sending ? (mode === "out" ? "Checking you out" : "Checking you in") : "Your location"}>
          {!sending && <Text style={[s.muted, { marginBottom: 14 }]}>The office checks that you are inside its area.</Text>}
          {(busy === "location" || (sending && !error)) && <Loading label={sending ? "Sending…" : "Finding your location…"} />}
          {!!error && <ErrorBox message={error} />}
          {!busy && !!error && <Button title="Try again" onPress={() => (sending ? send(position) : today ? locate() : start())} />}
          {!!error && /settings/.test(error) && <Button title="Open settings" variant="ghost" onPress={() => Linking.openSettings()} style={{ marginTop: 10 }} />}
        </Card>
      </Screen>
    );
  }

  if (!permission) return <Loading />;
  if (!permission.granted) {
    return (
      <Screen>
        <Card title="Camera permission">
          <Text style={[s.muted, { marginBottom: 14 }]}>Staffique needs the front camera to check your face. The photo is sent only to your company's HRMS.</Text>
          {permission.canAskAgain ? <Button title="Allow camera" onPress={requestPermission} /> : <Button title="Open settings" onPress={() => Linking.openSettings()} />}
        </Card>
      </Screen>
    );
  }

  const label = { photo: "Taking the photo…", measure: "Checking your face…", send: "Sending…" }[busy];
  return (
    <View style={{ flex: 1, backgroundColor: "#000" }}>
      <FaceMeasurer ref={face} onReady={(ok, err) => { setFaceReady(ok); if (!ok) setError(`The face check couldn't start on this phone. ${err || ""}`); }} />
      <CameraView ref={camera} style={StyleSheet.absoluteFill} facing="front" onCameraReady={() => setCameraReady(true)} />
      <View style={st.oval} pointerEvents="none" />
      <View style={st.panel}>
        {mode !== "enroll" && position && (
          <Text style={st.info}>
            {distance == null ? `Location found (accuracy ${formatDistance(position.accuracy)}).` : `${formatDistance(distance)} from ${fence.branchName}. The limit is ${formatDistance(fence.radiusMeters)}.`}
          </Text>
        )}
        <Text style={st.info}>{mode === "enroll" ? "Look straight at the camera in good light. This photo becomes your face check." : "Look straight at the camera in good light, with only you in view."}</Text>
        {!!error && <ErrorBox message={error} />}
        <Button title={label || (faceReady ? (mode === "enroll" ? "Take photo and save" : `Take photo and ${mode === "out" ? "check out" : "check in"}`) : "Preparing the face check…")}
          onPress={capture} loading={!!busy} disabled={!faceReady || !cameraReady} />
      </View>
    </View>
  );
}

const st = StyleSheet.create({
  oval: { position: "absolute", alignSelf: "center", top: "12%", width: "68%", aspectRatio: 0.78, borderRadius: 999, borderWidth: 3, borderColor: "rgba(255,255,255,0.85)" },
  panel: { position: "absolute", left: 0, right: 0, bottom: 0, backgroundColor: C.bg, borderTopLeftRadius: 18, borderTopRightRadius: 18, padding: 16, paddingBottom: 28 },
  info: { fontSize: 14.5, color: C.ink, marginBottom: 10, lineHeight: 20 },
});
