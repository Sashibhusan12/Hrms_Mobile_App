import React, { useEffect, useRef } from "react";
import { Animated, Easing, Modal, Pressable, StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import * as DocumentPicker from "expo-document-picker";
import * as ImagePicker from "expo-image-picker";
import { C, Tap } from "../ui";

const OPTIONS = [
  { key: "document", icon: "document-text", label: "Document", hint: "PDF, Word, Excel…", colors: ["#e6eefa", "#2f6496"] },
  { key: "gallery", icon: "images", label: "Gallery", hint: "Photos", colors: ["#efeafc", "#6941c6"] },
  { key: "camera", icon: "camera", label: "Camera", hint: "Take a photo", colors: ["#fdeee6", "#b54708"] },
];

const extOf = (name) => String(name || "").split(".").pop().toLowerCase();
const IMAGE_TYPES = { jpg: "image/jpeg", jpeg: "image/jpeg", png: "image/png", gif: "image/gif", webp: "image/webp", heic: "image/heic" };

/**
 * Picks a file to send. → { uri, name, mimeType, size, isImage }, or null when cancelled.
 * Throws an Error with a plain message when a permission is missing.
 */
export async function pickChatFile(kind) {
  if (kind === "document") {
    const r = await DocumentPicker.getDocumentAsync({ type: "*/*", multiple: false, copyToCacheDirectory: true });
    if (r.canceled || !r.assets?.length) return null;
    const a = r.assets[0];
    const type = a.mimeType || IMAGE_TYPES[extOf(a.name)] || "application/octet-stream";
    return { uri: a.uri, name: a.name || "file", mimeType: type, size: a.size || 0, isImage: type.startsWith("image/") };
  }
  const camera = kind === "camera";
  const perm = camera ? await ImagePicker.requestCameraPermissionsAsync() : await ImagePicker.requestMediaLibraryPermissionsAsync();
  if (!perm.granted) throw new Error(camera ? "Allow the camera in the phone settings to take a photo." : "Allow photos in the phone settings to send a photo.");
  const options = { mediaTypes: ["images"], quality: 0.8, allowsEditing: false };
  const r = camera ? await ImagePicker.launchCameraAsync(options) : await ImagePicker.launchImageLibraryAsync(options);
  if (r.canceled || !r.assets?.length) return null;
  const a = r.assets[0];
  const name = a.fileName || `photo-${Date.now()}.jpg`;
  return { uri: a.uri, name, mimeType: a.mimeType || IMAGE_TYPES[extOf(name)] || "image/jpeg", size: a.fileSize || 0, isImage: true };
}

/** The "attach" sheet: Document, Gallery, Camera. onChoose(kind) is called after it closes. */
export default function AttachSheet({ visible, onClose, onChoose }) {
  const insets = useSafeAreaInsets();
  const anim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (!visible) return undefined;
    anim.setValue(0);
    const f = requestAnimationFrame(() => Animated.timing(anim, { toValue: 1, duration: 240, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start());
    return () => cancelAnimationFrame(f);
  }, [visible, anim]);

  if (!visible) return null;
  const lift = anim.interpolate({ inputRange: [0, 1], outputRange: [320, 0] });
  return (
    <Modal transparent visible animationType="none" statusBarTranslucent onRequestClose={onClose}>
      <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: "rgba(6,26,21,0.5)", opacity: anim }]}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} accessibilityLabel="Close" />
      </Animated.View>
      <View style={{ flex: 1, justifyContent: "flex-end" }} pointerEvents="box-none">
        <Animated.View style={[st.sheet, { paddingBottom: insets.bottom + 18, transform: [{ translateY: lift }] }]}>
          <View style={st.grabber} />
          <Text style={st.title}>Send a file</Text>
          <Text style={st.sub}>Files go to everyone in this chat.</Text>
          <View style={st.row}>
            {OPTIONS.map((o) => (
              <Tap key={o.key} onPress={() => { onClose(); setTimeout(() => onChoose(o.key), 220); }} scale={0.92} style={st.tile} accessibilityRole="button" accessibilityLabel={o.label}>
                <View style={[st.icon, { backgroundColor: o.colors[0] }]}>
                  <Ionicons name={o.icon} size={28} color={o.colors[1]} />
                </View>
                <Text style={st.label}>{o.label}</Text>
                <Text style={st.hint} numberOfLines={1}>{o.hint}</Text>
              </Tap>
            ))}
          </View>
        </Animated.View>
      </View>
    </Modal>
  );
}

const st = StyleSheet.create({
  sheet: { backgroundColor: C.card, borderTopLeftRadius: 28, borderTopRightRadius: 28, paddingTop: 10, paddingHorizontal: 18, elevation: 24 },
  grabber: { alignSelf: "center", width: 44, height: 5, borderRadius: 3, backgroundColor: C.line, marginBottom: 14 },
  title: { fontSize: 20, fontWeight: "800", color: C.ink, letterSpacing: -0.3 },
  sub: { fontSize: 13.5, color: C.ink2, marginTop: 2, marginBottom: 18 },
  row: { flexDirection: "row", gap: 12 },
  tile: { flex: 1, alignItems: "center", paddingVertical: 16, borderRadius: 20, backgroundColor: C.bg, borderWidth: 1, borderColor: C.line },
  icon: { width: 60, height: 60, borderRadius: 20, alignItems: "center", justifyContent: "center", marginBottom: 10 },
  label: { fontSize: 15, fontWeight: "800", color: C.ink },
  hint: { fontSize: 12, color: C.ink2, marginTop: 2 },
});
