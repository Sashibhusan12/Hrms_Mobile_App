import React from "react";
import { Text } from "react-native";
import { Redirect } from "expo-router";
import { LinearGradient } from "expo-linear-gradient";
import { useSession } from "../src/lib/session";
import { BrandLoader, GRADIENT } from "../src/components/ui";

/** While the saved sign-in is read, show the logo loader on the brand green, like the splash. */
export default function Start() {
  const { ready, user } = useSession();
  if (!ready) {
    return (
      <LinearGradient colors={GRADIENT} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ flex: 1, alignItems: "center", justifyContent: "center" }}>
        <BrandLoader dark size={84} />
        <Text style={{ color: "#fff", fontSize: 26, fontWeight: "800", marginTop: 18, letterSpacing: -0.3 }}>Staffique</Text>
      </LinearGradient>
    );
  }
  return <Redirect href={user ? "/home" : "/login"} />;
}
