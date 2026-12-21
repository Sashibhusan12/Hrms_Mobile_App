import React, { useEffect, useLayoutEffect, useRef, useState } from "react";
import { Alert, Linking, StyleSheet, Text, View } from "react-native";
import { router, useLocalSearchParams, useNavigation } from "expo-router";
import { CameraView, useCameraPermissions } from "expo-camera";
import * as Location from "expo-location";
import { ImageManipulator, SaveFormat } from "expo-image-manipulator";
import { api } from "../src/lib/api";
import { distanceMeters, formatDistance } from "../src/lib/format";
import FaceMeasurer from "../src/components/FaceMeasurer";
import { Button, C, Card, ErrorBox, Loading, Screen, s } from "../src/components/ui";

const TITLES = { in: "Check in", out: "Check out", enroll: "Set up face check" };

export default function CheckIn() {
  const { mode = "in" } = useLocalSearchParams();
  const nav = useNavigation();
  const [permission, requestPermission] = useCameraPermissions();
  const camera = useRef(null);
  const face = useRef(null);
  const [today, setToday] = useState(null);
  const [position, setPosition] = useState(null);
  const [step, setStep] = useState(mode === "enroll" ? "camera" : "location"); // location → camera → sending
  const [faceReady, setFaceReady] = useState(false);
  const [cameraReady, setCameraReady] = useState(false);
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");

  useLayoutEffect(() => { nav.setOptions({ title: TITLES[mode] || TITLES.in }); }, [nav, mode]);
  useEffect(() => { api.today().then(setToday).catch(() => {}); }, []);

  const locate = async () => {
    setError("");
    setBusy("location");
    try {
      const perm = await Location.requestForegroundPermissionsAsync();
      if (perm.status !== "granted") throw new Error("Location permission is off. Allow location for Staffique in the phone's settings, then try again.");
      if (!(await Location.hasServicesEnabledAsync())) throw new Error("Location (GPS) is off. Turn it on and try again.");
      const pos = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Highest });
      setPosition({ latitude: pos.coords.latitude, longitude: pos.coords.longitude, accuracy: pos.coords.accuracy });
      setStep("camera");
    } catch (e) {
      setError(e.message || "Your location could not be found. Try again near a window or outdoors.");
    } finally { setBusy(""); }
  };

  useEffect(() => { if (mode !== "enroll") locate(); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, []);

  const capture = async () => {
    setError("");
    setBusy("photo");
    try {
      const shot = await camera.current.takePictureAsync({ quality: 0.9, shutterSound: false });
      const small = await (await ImageManipulator.manipulate(shot.uri).resize({ width: 720 }).renderAsync()).saveAsync({ base64: true, compress: 0.85, format: SaveFormat.JPEG });
      setBusy("measure");
      const { descriptor, photo } = await face.current.measure(small.base64);
      setBusy("send");
      if (mode === "enroll") await api.enrollFace({ descriptor, photo });
      else {
        const body = { ...position, descriptor, photo };
        await (mode === "out" ? api.checkOut(body) : api.checkIn(body));
      }
      Alert.alert(
        mode === "enroll" ? "Face saved" : mode === "out" ? "Checked out" : "Checked in",
        mode === "enroll" ? "You can now check in." : "Your face and location were checked.",
        [{ text: "OK", onPress: () => router.back() }]
      );
    } catch (e) {
      setError(e.message || "Something went wrong. Please try again.");
    } finally { setBusy(""); }
  };

  const fence = today?.geoFence;
  const distance = fence && position ? distanceMeters(position.latitude, position.longitude, fence.latitude, fence.longitude) : null;

  if (step === "location") {
    return (
      <Screen>
        <FaceMeasurer ref={face} onReady={setFaceReady} />
        <Card title="Step 1 of 2: your location">
          <Text style={[s.muted, { marginBottom: 14 }]}>The office checks that you are inside its area.</Text>
          {busy === "location" && <Loading label="Finding your location…" />}
          {!!error && <ErrorBox message={error} />}
          {!busy && <Button title="Try again" onPress={locate} />}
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
