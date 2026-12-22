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
  if (!user) return <Redirect href="/login" />;
  // Employees and managers start on Attendance (check in first); everyone else on Home.
  const staff = Number(user.role) === 4 || Number(user.role) === 5;
  return <Redirect href={staff ? "/attendance" : "/home"} />;
}
