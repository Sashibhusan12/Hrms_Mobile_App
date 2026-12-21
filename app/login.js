import React, { useState } from "react";
import { KeyboardAvoidingView, ScrollView, StyleSheet, Text, View } from "react-native";
import { Redirect, router } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { LinearGradient } from "expo-linear-gradient";
import { useSession } from "../src/lib/session";
import { Button, C, ErrorBox, FadeIn, Field, GRADIENT, s, Tap } from "../src/components/ui";

export default function Login() {
  const { user, signIn, notice, server } = useSession();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  if (user) return <Redirect href="/home" />;

  const submit = async () => {
    if (!email.trim() || !password) { setError("Enter your work email and password."); return; }
    setBusy(true);
    setError("");
    try { await signIn(email, password); router.replace("/home"); }
    catch (e) { setError(e.message); }
    finally { setBusy(false); }
  };

  return (
    <LinearGradient colors={GRADIENT} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ flex: 1 }}>
    <SafeAreaView style={{ flex: 1 }}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior="height">
        <ScrollView contentContainerStyle={st.wrap} keyboardShouldPersistTaps="handled">
          <FadeIn style={st.brand}>
            <View style={st.logo}><Text style={st.logoText}>HR</Text></View>
            <Text style={st.title}>HR Elite</Text>
            <Text style={st.sub}>Sign in with your work email</Text>
            <View style={st.rule} />
          </FadeIn>
          <FadeIn delay={120} style={st.card}>
            {!!notice && !error && <ErrorBox message={notice} />}
            {!!error && <ErrorBox message={error} />}
            <Field label="Work email" value={email} onChangeText={setEmail} autoCapitalize="none" autoComplete="email" keyboardType="email-address" textContentType="emailAddress" placeholder="name@company.com" />
            <Field label="Password" value={password} onChangeText={setPassword} secureTextEntry autoComplete="password" textContentType="password" onSubmitEditing={submit} returnKeyType="go" />
            <Button title="Sign in" onPress={submit} loading={busy} />
            <Tap onPress={() => router.push("/server")} style={st.server} accessibilityRole="button">
              <Text style={s.muted}>Server: {server}</Text>
              <Text style={{ color: C.accent, fontWeight: "700", marginTop: 2 }}>Change server address</Text>
            </Tap>
          </FadeIn>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
    </LinearGradient>
  );
}

const st = StyleSheet.create({
  wrap: { flexGrow: 1, justifyContent: "center", padding: 20 },
  brand: { alignItems: "center", marginBottom: 24 },
  logo: { width: 72, height: 72, borderRadius: 22, borderWidth: 2, borderColor: C.gold, backgroundColor: "rgba(255,255,255,0.06)", alignItems: "center", justifyContent: "center", marginBottom: 14 },
  logoText: { color: C.gold, fontSize: 26, fontWeight: "800", letterSpacing: 1 },
  title: { color: "#fff", fontSize: 30, fontWeight: "800", letterSpacing: -0.4 },
  rule: { width: 36, height: 3, borderRadius: 2, backgroundColor: C.gold, marginTop: 14 },
  sub: { color: "#cfe3db", fontSize: 15, marginTop: 4 },
  card: { backgroundColor: "#fff", borderRadius: 24, padding: 22, elevation: 8, shadowColor: "#000", shadowOpacity: 0.2, shadowRadius: 20, shadowOffset: { width: 0, height: 10 } },
  server: { marginTop: 18, alignItems: "center", paddingVertical: 6 },
});
