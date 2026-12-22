import React, { useLayoutEffect, useRef, useState } from "react";
import { Linking, StyleSheet, Text, View } from "react-native";
import { Alert } from "../../src/components/AlertHost";
import { router, useLocalSearchParams, useNavigation } from "expo-router";
import { CameraView, useCameraPermissions } from "expo-camera";
import { ImageManipulator, SaveFormat } from "expo-image-manipulator";
import { post } from "../../src/lib/api";
import FaceMeasurer from "../../src/components/FaceMeasurer";
import { Button, C, Card, ErrorBox, Loading, Screen, s } from "../../src/components/ui";

/**
 * HR enrols an employee's face (Face & Location → Enrol). Same face check as the website:
 * the photo is measured inside the app and the server stores the measurement and the photo.
 */
export default function FaceEnroll() {
  const { employeeId, name = "" } = useLocalSearchParams();
  const nav = useNavigation();
  const [permission, requestPermission] = useCameraPermissions();
  const camera = useRef(null);
  const face = useRef(null);
  const [facing, setFacing] = useState("back");
  const [faceReady, setFaceReady] = useState(false);
  const [cameraReady, setCameraReady] = useState(false);
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");

  useLayoutEffect(() => { nav.setOptions({ title: name ? `Enrol face: ${name}` : "Enrol face" }); }, [nav, name]);

  const capture = async () => {
    setError("");
    setBusy("photo");
    try {
      const shot = await camera.current.takePictureAsync({ quality: 0.9, shutterSound: false });
      const small = await (await ImageManipulator.manipulate(shot.uri).resize({ width: 720 }).renderAsync()).saveAsync({ base64: true, compress: 0.85, format: SaveFormat.JPEG });
      setBusy("measure");
      const { descriptor, photo } = await face.current.measure(small.base64);
      setBusy("send");
      await post(`/Attendance/faces/${employeeId}`, { descriptor, photo }, { timeout: 60000 });
      Alert.alert("Face enrolled", `${name || "The employee"} can now check in.`, [{ text: "OK", onPress: () => router.back() }]);
    } catch (e) {
      setError(e.message || "Something went wrong. Please try again.");
    } finally { setBusy(""); }
  };

  if (!employeeId) return <Screen><ErrorBox message="No employee was chosen." /></Screen>;
  if (!permission) return <Loading />;
  if (!permission.granted) {
    return (
      <Screen>
        <Card title="Camera permission">
          <Text style={[s.muted, { marginBottom: 14 }]}>Staffique needs the camera to take the employee's face photo. It is sent only to your company's HRMS.</Text>
          {permission.canAskAgain ? <Button title="Allow camera" onPress={requestPermission} /> : <Button title="Open settings" onPress={() => Linking.openSettings()} />}
        </Card>
      </Screen>
    );
  }

  const label = { photo: "Taking the photo…", measure: "Checking the face…", send: "Saving…" }[busy];
  return (
    <View style={{ flex: 1, backgroundColor: "#000" }}>
      <FaceMeasurer ref={face} onReady={(ok, err) => { setFaceReady(ok); if (!ok) setError(`The face check couldn't start on this phone. ${err || ""}`); }} />
      <CameraView key={facing} ref={camera} style={StyleSheet.absoluteFill} facing={facing} onCameraReady={() => setCameraReady(true)} />
      <View style={st.oval} pointerEvents="none" />
      <View style={st.panel}>
        <Text style={st.info}>The employee should face the camera straight on, in good light, without a cap or sunglasses. This photo becomes the reference for every check-in.</Text>
        {!!error && <ErrorBox message={error} />}
        <View style={{ flexDirection: "row", gap: 10 }}>
          <Button title="Flip" variant="ghost" onPress={() => { setCameraReady(false); setFacing((f) => (f === "back" ? "front" : "back")); }} disabled={!!busy} style={{ flex: 1 }} />
          <Button title={label || (faceReady ? "Take photo and enrol" : "Preparing…")} onPress={capture} loading={!!busy} disabled={!faceReady || !cameraReady} style={{ flex: 2.4 }} />
        </View>
      </View>
    </View>
  );
}

const st = StyleSheet.create({
  oval: { position: "absolute", alignSelf: "center", top: "12%", width: "68%", aspectRatio: 0.78, borderRadius: 999, borderWidth: 3, borderColor: "rgba(255,255,255,0.85)" },
  panel: { position: "absolute", left: 0, right: 0, bottom: 0, backgroundColor: C.bg, borderTopLeftRadius: 18, borderTopRightRadius: 18, padding: 16, paddingBottom: 28 },
  info: { fontSize: 14.5, color: C.ink, marginBottom: 10, lineHeight: 20 },
});
