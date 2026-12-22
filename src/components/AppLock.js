import React, { useCallback, useEffect, useRef, useState } from "react";
import { AppState, Image, StyleSheet, Text, View } from "react-native";
import { router } from "expo-router";
import { LinearGradient } from "expo-linear-gradient";
import { Ionicons } from "@expo/vector-icons";
import { useSession } from "../lib/session";
import { appLockOn, confirmFingerprint } from "../lib/fingerprint";
import { setLocked } from "../lib/lockState";
import { BrandLoader, C, GRADIENT, Tap } from "./ui";

/** Back in the app after this long in the background: ask for the fingerprint again. */
const AWAY_MS = 60 * 1000;

/**
 * App lock: when fingerprint sign-in is on, a signed-in person must use their fingerprint to see the app,
 * on open and after a minute away. It covers every screen; "Sign in with password" signs out instead.
 */
export default function AppLock() {
  const { ready, user, signOut } = useSession();
  // checking: deciding (shows the splash, so no screen flashes before the lock) · locked · open
  const [state, setState] = useState("checking");
  const [problem, setProblem] = useState("");
  const asking = useRef(false); // the fingerprint prompt is up: app state changes are not the person leaving
  const awaySince = useRef(0);
  const started = useRef(false);
  const userRef = useRef(user);
  userRef.current = user;

  // Tell the alerts to wait while the lock screen is up.
  useEffect(() => { setLocked(state !== "open"); }, [state]);

  const unlock = useCallback(async () => {
    if (asking.current) return;
    asking.current = true;
    setProblem("");
    try {
      const r = await confirmFingerprint();
      if (r.ok) setState("open");
      else if (!r.cancelled) setProblem("Fingerprint not recognised. Try again, or sign in with your password.");
    } catch {
      setProblem("Fingerprint is not working right now. Sign in with your password.");
    } finally {
      asking.current = false;
      awaySince.current = 0;
    }
  }, []);

  const lockIfOn = useCallback(async () => {
    let on = false;
    try { on = await appLockOn(); } catch { on = false; }
    if (on && userRef.current) { setState("locked"); unlock(); } else setState("open");
  }, [unlock]);

  // Opening the app: once the saved sign-in is read, lock if this person uses fingerprint.
  useEffect(() => {
    if (!ready || started.current) return;
    started.current = true;
    if (user) lockIfOn(); else setState("open");
  }, [ready, user, lockIfOn]);

  // Signed out (or the session ended) while locked: the sign-in screen takes over.
  useEffect(() => { if (started.current && !user) setState("open"); }, [user]);

  // Coming back after a minute or more in the background.
  useEffect(() => {
    const sub = AppState.addEventListener("change", (next) => {
      if (asking.current) return;
      if (next === "background") awaySince.current = Date.now();
      else if (next === "active" && awaySince.current) {
        const away = Date.now() - awaySince.current;
        awaySince.current = 0;
        if (away >= AWAY_MS && userRef.current) lockIfOn();
      }
    });
    return () => sub.remove();
  }, [lockIfOn]);

  const toPassword = async () => {
    await signOut();
    setState("open");
    router.replace("/login");
  };

  if (state === "open") return null;
  return (
    <LinearGradient colors={GRADIENT} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={[StyleSheet.absoluteFill, st.wrap]}>
      {state === "checking" ? (
        <>
          <BrandLoader dark size={84} />
          <Text style={st.brand}>Staffique</Text>
        </>
      ) : (
        <>
          <View style={st.mark}>
            <Image source={require("../../assets/mark.png")} style={{ width: 44, height: 44 }} resizeMode="contain" />
          </View>
          <Text style={st.brand}>Staffique is locked</Text>
          <Text style={st.sub}>{user?.name ? `Hi ${user.name.split(" ")[0]}, use` : "Use"} your fingerprint to open the app.</Text>

          <Tap onPress={unlock} accessibilityRole="button" accessibilityLabel="Unlock with fingerprint" scale={0.94} style={{ alignItems: "center", marginTop: 36 }}>
            <View style={st.finger}>
              <Ionicons name="finger-print" size={46} color={C.gold} />
            </View>
            <Text style={{ color: "#fff", fontWeight: "700", fontSize: 15.5, marginTop: 12 }}>Unlock with fingerprint</Text>
          </Tap>

          {!!problem && <Text style={st.problem}>{problem}</Text>}

          <Tap onPress={toPassword} accessibilityRole="button" style={{ marginTop: 34, padding: 10 }}>
            <Text style={{ color: "#cfe3db", fontWeight: "600", textDecorationLine: "underline" }}>Sign in with password instead</Text>
          </Tap>
        </>
      )}
    </LinearGradient>
  );
}

const st = StyleSheet.create({
  wrap: { alignItems: "center", justifyContent: "center", paddingHorizontal: 32, zIndex: 100, elevation: 100 },
  mark: { width: 76, height: 76, borderRadius: 22, borderWidth: 1.5, borderColor: C.gold, alignItems: "center", justifyContent: "center", marginBottom: 20 },
  brand: { color: "#fff", fontSize: 26, fontWeight: "800", marginTop: 18, letterSpacing: -0.3, textAlign: "center" },
  sub: { color: "#b9d3c9", fontSize: 15, marginTop: 8, textAlign: "center" },
  finger: { width: 92, height: 92, borderRadius: 46, borderWidth: 1.5, borderColor: "rgba(212,176,106,0.7)", backgroundColor: "rgba(212,176,106,0.14)", alignItems: "center", justifyContent: "center" },
  problem: { color: "#ffd2cf", fontSize: 14, marginTop: 18, textAlign: "center" },
});
