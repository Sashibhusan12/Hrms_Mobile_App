import React, { useEffect, useState } from "react";
import { Image, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { photoFileAsync } from "../../lib/leaveProfileApi";
import { C } from "../ui";

/** Calm, distinct colours for people without a photo (picked from the name, so a person keeps theirs). */
const PALETTE = [
  ["#dff1e8", "#1d7356"], ["#e6eefa", "#2f6496"], ["#f7efdc", "#8a6a28"], ["#efeafc", "#6941c6"],
  ["#e0f4f8", "#0e7490"], ["#fdeee6", "#b54708"], ["#fbe9ef", "#a8325e"], ["#eef0e2", "#5b6b1f"],
];
const colorFor = (name) => {
  let h = 0;
  for (const ch of String(name || "?")) h = (h * 31 + ch.charCodeAt(0)) | 0;
  return PALETTE[Math.abs(h) % PALETTE.length];
};

export const initials = (name) => (name || "?").split(" ").filter(Boolean).map((w) => w[0]).slice(0, 2).join("").toUpperCase();

/** The photo address for a chat person; ?d= refreshes it once a day so a changed photo shows up. */
const today = new Date().toISOString().slice(0, 10);
export const chatPhotoUrl = (userId) => (userId ? `/api/Chat/people/${userId}/photo?d=${today}` : null);

/**
 * A person (photo or coloured initials) or a group (icon), with an optional online dot.
 * `ring` draws a white ring, for avatars that sit on the green header.
 */
export default function ChatAvatar({ name, userId, hasPhoto, group, online, size = 48, ring }) {
  const [file, setFile] = useState(null);
  const [broken, setBroken] = useState(false);
  useEffect(() => {
    let live = true;
    setFile(null);
    setBroken(false);
    if (!group && hasPhoto && userId) photoFileAsync(chatPhotoUrl(userId)).then((u) => { if (live) setFile(u); });
    return () => { live = false; };
  }, [group, hasPhoto, userId]);

  const [bg, fg] = colorFor(name);
  const dot = Math.max(10, Math.round(size * 0.26));
  return (
    <View style={{ width: size, height: size }}>
      <View style={{ width: size, height: size, borderRadius: size / 2, overflow: "hidden", borderWidth: ring ? 2 : 0, borderColor: "rgba(255,255,255,0.85)" }}>
        {group ? (
          <LinearGradient colors={["#2f6496", "#1d7356"]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ flex: 1, alignItems: "center", justifyContent: "center" }}>
            <Ionicons name="people" size={size * 0.46} color="#fff" />
          </LinearGradient>
        ) : file && !broken ? (
          <Image source={{ uri: file }} style={{ width: "100%", height: "100%" }} onError={() => setBroken(true)} accessibilityLabel={`${name} photo`} />
        ) : (
          <View style={{ flex: 1, backgroundColor: bg, alignItems: "center", justifyContent: "center" }}>
            <Text style={{ color: fg, fontWeight: "800", fontSize: size * 0.36, letterSpacing: 0.3 }}>{initials(name)}</Text>
          </View>
        )}
      </View>
      {online && !group && (
        <View style={{ position: "absolute", right: 0, bottom: 0, width: dot, height: dot, borderRadius: dot / 2, backgroundColor: "#22c55e", borderWidth: 2, borderColor: ring ? C.brand2 : C.card }}
          accessibilityLabel="Online" />
      )}
    </View>
  );
}
