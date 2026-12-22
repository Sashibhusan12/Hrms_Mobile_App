import React, { useEffect, useRef, useState } from "react";
import { Animated, Image, KeyboardAvoidingView, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { Alert } from "../src/components/AlertHost";
import { Redirect, router } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { LinearGradient } from "expo-linear-gradient";
import { Ionicons } from "@expo/vector-icons";
import { useSession } from "../src/lib/session";
import { api } from "../src/lib/api";
import { canUseFingerprint, fingerprintEmail, turnOffFingerprint, turnOnFingerprint, unlockWithFingerprint } from "../src/lib/fingerprint";
import { Button, C, ErrorBox, FadeIn, GRADIENT, s, Tap } from "../src/components/ui";

/**
 * Sign in, the same ways as the website:
 *  - email and password
 *  - a 6-digit code sent to the email (one-time code)
 *  - "Forgot password?" sends a reset link to the email
 *  - people who have left the company see a clear message
 */
const RESEND_AFTER = 30; // seconds before "Send the code again" can be used
const LOCK_MINUTES = 15; // the API locks sign-in for 15 minutes after 5 wrong tries

/**
 * When sign-in may be tried again, as a phone timestamp (ms), for a 423 "locked" or 429 "too many attempts" answer.
 * Uses `lockedUntil` (UTC) / Retry-After when the error carries them; otherwise the "after HH:mm" in the message
 * (company time, read with the phone clock), else 15 minutes (423) or 60 seconds (429).
 */
function retryAt(e) {
  const now = Date.now();
  if (e.status === 429) {
    const after = Number(e.retryAfter ?? e.data?.retryAfter);
    return now + (Number.isFinite(after) && after > 0 ? after : 60) * 1000;
  }
  const until = e.lockedUntil || e.data?.lockedUntil;
  if (until) {
    const t = Date.parse(/[zZ]|[+-]\d\d:?\d\d$/.test(until) ? until : `${until}Z`); // lockedUntil is UTC
    if (Number.isFinite(t) && t > now) return Math.min(t, now + (LOCK_MINUTES + 1) * 60000);
  }
  const m = String(e.message || "").match(/(\d{1,2}):(\d{2})/);
  if (m) {
    const d = new Date();
    d.setHours(Number(m[1]), Number(m[2]), 0, 0);
    if (d.getTime() < now - 60000) d.setDate(d.getDate() + 1);
    const t = d.getTime();
    if (t > now && t <= now + (LOCK_MINUTES + 1) * 60000) return t;
  }
  return now + LOCK_MINUTES * 60000;
}

const clock = (sec) => `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, "0")}`;

function InputRow({ icon, right, focusKey, focus, setFocus, ...props }) {
  const on = focus === focusKey;
  return (
    <View style={[st.inputRow, on && st.inputRowOn]}>
      <Ionicons name={icon} size={19} color={on ? C.accent : "#8a9a95"} style={{ marginRight: 10 }} />
      <TextInput placeholderTextColor="#94a39e" selectionColor={C.accent} style={st.input}
        onFocus={() => setFocus(focusKey)} onBlur={() => setFocus("")} {...props} />
      {right}
    </View>
  );
}

/** Six boxes for the code. One hidden input underneath, so typing, deleting and pasting all work. */
function CodeBoxes({ value, onChange, onDone, inputRef }) {
  return (
    <Tap haptic={false} scale={1} onPress={() => inputRef.current?.focus()} accessibilityLabel="6-digit code">
      <View style={st.codeRow}>
        {Array.from({ length: 6 }).map((_, i) => {
          const ch = value[i] || "";
          const active = i === Math.min(value.length, 5);
          return (
            <View key={i} style={[st.codeBox, !!ch && st.codeBoxFilled, active && st.codeBoxActive]}>
              <Text style={st.codeText}>{ch}</Text>
            </View>
          );
        })}
      </View>
      <TextInput ref={inputRef} value={value} autoFocus keyboardType="number-pad" textContentType="oneTimeCode" autoComplete="sms-otp" maxLength={6}
        onChangeText={(t) => { const v = t.replace(/\D/g, "").slice(0, 6); onChange(v); if (v.length === 6) onDone?.(v); }}
        style={st.hiddenInput} caretHidden />
    </Tap>
  );
}

function Segment({ mode, setMode }) {
  const x = useRef(new Animated.Value(mode === "password" ? 0 : 1)).current;
  const [w, setW] = useState(0);
  useEffect(() => { Animated.spring(x, { toValue: mode === "password" ? 0 : 1, useNativeDriver: true, speed: 18, bounciness: 4 }).start(); }, [mode, x]);
  return (
    <View style={st.seg} onLayout={(e) => setW((e.nativeEvent.layout.width - 8) / 2)}>
      {w > 0 && <Animated.View style={[st.segPill, { width: w, transform: [{ translateX: x.interpolate({ inputRange: [0, 1], outputRange: [0, w] }) }] }]} />}
      {[["password", "Password", "key-outline"], ["otp", "Email code", "mail-unread-outline"]].map(([k, label, icon]) => (
        <Tap key={k} style={st.segBtn} onPress={() => setMode(k)} accessibilityRole="tab" accessibilityState={{ selected: mode === k }}>
          <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "center" }}>
            <Ionicons name={icon} size={15} color={mode === k ? C.brand : "#7d8c87"} />
            <Text style={[st.segText, mode === k && { color: C.brand }]}>{label}</Text>
          </View>
        </Tap>
      ))}
    </View>
  );
}

export default function Login() {
  const { user, signIn, signInWithCode, notice, server } = useSession();
  const [view, setView] = useState("login"); // login | forgot | forgot-sent | left
  const [mode, setMode] = useState("password"); // password | otp
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPw, setShowPw] = useState(false);
  const [codeSent, setCodeSent] = useState(false);
  const [code, setCode] = useState("");
  const [wait, setWait] = useState(0);
  const [info, setInfo] = useState("");
  const [error, setError] = useState("");
  const [leftMsg, setLeftMsg] = useState("");
  const [resetEmail, setResetEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [focus, setFocus] = useState("");
  const [resetMsg, setResetMsg] = useState("");
  const [lock, setLock] = useState(null); // { until: ms, message, kind: "locked" | "limit" }
  const [lockLeft, setLockLeft] = useState(0); // seconds
  const codeRef = useRef(null);
  const [bio, setBio] = useState({ ready: false, email: "" }); // fingerprint sign-in: phone can do it + saved email

  useEffect(() => {
    let live = true;
    Promise.all([canUseFingerprint(), fingerprintEmail()]).then(([ready, saved]) => { if (live) setBio({ ready, email: saved }); });
    return () => { live = false; };
  }, []);

  useEffect(() => {
    if (wait <= 0) return undefined;
    const t = setTimeout(() => setWait((n) => n - 1), 1000);
    return () => clearTimeout(t);
  }, [wait]);

  // Counts down a lock (423) or a "too many attempts" wait (429); the buttons stay off until it ends.
  useEffect(() => {
    if (!lock) { setLockLeft(0); return undefined; }
    const tick = () => {
      const left = Math.max(0, Math.ceil((lock.until - Date.now()) / 1000));
      setLockLeft(left);
      if (left === 0) setLock(null);
    };
    tick();
    const t = setInterval(tick, 1000);
    return () => clearInterval(t);
  }, [lock]);
  const locked = lockLeft > 0;

  if (user) return <Redirect href="/" />;

  const validEmail = (e) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e.trim());
  const go = (v) => { setError(""); setInfo(""); setView(v); };
  const changeMode = (m) => { setMode(m); setError(""); setInfo(""); setCode(""); setCodeSent(false); };

  /** 423 = locked after wrong tries, 429 = too many attempts: show the message and count down. True when handled. */
  const limited = (e) => {
    if (e.status !== 423 && e.status !== 429) return false;
    setError("");
    setLock({
      until: retryAt(e),
      kind: e.status === 423 ? "locked" : "limit",
      message: e.message || (e.status === 423 ? "Too many wrong tries. Please wait." : "Too many attempts. Wait a minute and try again."),
    });
    return true;
  };

  /** The server says "LeftCompany" for people who no longer work here. Wrong-code and other messages are shown as sent. */
  const failed = (e) => {
    if (limited(e)) return;
    if (e.code === "LeftCompany") { setLeftMsg(e.message); go("left"); return; }
    setError(e.message);
  };

  const submitPassword = async () => {
    if (locked) return;
    if (!validEmail(email) || !password) { setError("Enter your work email and password."); return; }
    setBusy(true); setError("");
    try {
      await signIn(email, password);
      await offerFingerprint(email, password);
      router.replace("/");
    }
    catch (e) { failed(e); }
    finally { setBusy(false); }
  };

  /** After a password sign-in: keep the saved password fresh, or offer to turn fingerprint sign-in on. */
  const offerFingerprint = async (mail, pw) => {
    if (!(await canUseFingerprint())) return;
    const saved = await fingerprintEmail();
    if (saved && saved.toLowerCase() === mail.trim().toLowerCase()) { await turnOnFingerprint(mail, pw); return; }
    Alert.alert("Use fingerprint next time?", "Sign in and open the app with your fingerprint instead of typing your password.", [
      { text: "Not now", style: "cancel" },
      { text: "Turn on", onPress: () => { turnOnFingerprint(mail, pw).catch(() => {}); } },
    ]);
  };

  const fingerprintSignIn = async () => {
    if (locked || busy) return;
    setError(""); setInfo("");
    let cred = null;
    try { cred = await unlockWithFingerprint(); } catch { setError("Fingerprint did not work. Sign in with your password."); return; }
    if (!cred) return; // cancelled
    setBusy(true);
    try { await signIn(cred.email, cred.password); router.replace("/"); }
    catch (e) {
      if (e.status === 400 && !e.code) {
        // The saved password no longer works (it was changed): turn fingerprint off.
        await turnOffFingerprint();
        setBio((b) => ({ ...b, email: "" }));
        setEmail(cred.email);
        setError("Your password has changed. Sign in with your new password, then turn fingerprint on again.");
      } else failed(e);
    }
    finally { setBusy(false); }
  };

  const sendCode = async () => {
    if (locked) return;
    if (!validEmail(email)) { setError("Enter a valid work email."); return; }
    setBusy(true); setError(""); setInfo("");
    try {
      const r = await api.sendOtp(email.trim());
      setCodeSent(true); setCode(""); setWait(RESEND_AFTER);
      setInfo(r?.message || `We sent a 6-digit code to ${email.trim()}.`);
      setTimeout(() => codeRef.current?.focus(), 200);
    } catch (e) { if (!limited(e)) setError(e.message); }
    finally { setBusy(false); }
  };

  const verifyCode = async (value = code) => {
    if (locked) return;
    if (value.length !== 6) { setError("Enter the 6-digit code from the email."); return; }
    setBusy(true); setError("");
    try { await signInWithCode(email, value); router.replace("/"); }
    catch (e) { setCode(""); failed(e); }
    finally { setBusy(false); }
  };

  const sendReset = async () => {
    if (locked) return;
    if (!validEmail(resetEmail)) { setError("Enter a valid work email."); return; }
    setBusy(true); setError("");
    try {
      const r = await api.forgotPassword(resetEmail.trim());
      setResetMsg(r?.message || "If this email is registered, we have sent a reset link.");
      go("forgot-sent");
    } catch (e) { if (!limited(e)) setError(e.message); }
    finally { setBusy(false); }
  };

  /** The lock or wait message with a live countdown. */
  const lockBox = locked && (
    <View style={st.lock} accessibilityRole="alert" accessibilityLiveRegion="polite">
      <Ionicons name={lock?.kind === "locked" ? "lock-closed" : "hourglass-outline"} size={20} color={C.amber} />
      <View style={{ flex: 1, marginLeft: 10 }}>
        <Text style={st.lockText}>{lock?.message}</Text>
        <Text style={st.lockTime}>Try again in {clock(lockLeft)}</Text>
      </View>
    </View>
  );

  const emailField = (
    <InputRow icon="mail-outline" focusKey="email" focus={focus} setFocus={setFocus} value={email} editable={!codeSent}
      onChangeText={setEmail} autoCapitalize="none" autoComplete="email" keyboardType="email-address" textContentType="emailAddress"
      placeholder="name@company.com" returnKeyType="next" />
  );

  return (
    <LinearGradient colors={GRADIENT} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ flex: 1 }}>
      {/* Soft brass rings behind the brand, for depth */}
      <View pointerEvents="none" style={[st.ring, { width: 340, height: 340, top: -120, right: -140 }]} />
      <View pointerEvents="none" style={[st.ring, { width: 220, height: 220, top: 40, left: -120, opacity: 0.5 }]} />
      <SafeAreaView style={{ flex: 1 }}>
        <KeyboardAvoidingView style={{ flex: 1 }} behavior="height">
          <ScrollView contentContainerStyle={st.wrap} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
            <FadeIn style={st.brand}>
              <View style={st.logo}><Image source={require("../assets/mark.png")} style={{ width: 52, height: 52 }} resizeMode="contain" /></View>
              <Text style={st.title}>Staffique</Text>
              <Text style={st.tag}>Your work, in your pocket</Text>
              <View style={st.rule} />
            </FadeIn>

            <FadeIn delay={120} style={st.card}>
              {view === "login" && (
                <>
                  <Text style={st.h}>Welcome back</Text>
                  <Text style={st.sub}>Sign in with your work email</Text>
                  <Segment mode={mode} setMode={changeMode} />
                  {/* notice is set only when the session was cleared after a 401 (session.js → setOnExpired). */}
                  {!!notice && !error && !locked && (
                    <View style={st.expired} accessibilityRole="alert">
                      <Ionicons name="time-outline" size={18} color={C.blue} />
                      <Text style={st.expiredText}>Your session ended. Please sign in again.</Text>
                    </View>
                  )}
                  {lockBox}
                  {!!error && <ErrorBox message={error} />}
                  {!!info && !error && (
                    <View style={st.info}><Ionicons name="checkmark-circle" size={18} color={C.accent} /><Text style={st.infoText}>{info}</Text></View>
                  )}

                  <Text style={s.label}>Work email</Text>
                  {emailField}

                  {mode === "password" ? (
                    <>
                      <View style={st.labelRow}>
                        <Text style={[s.label, { marginBottom: 0 }]}>Password</Text>
                        <Tap onPress={() => { setResetEmail(email); go("forgot"); }} accessibilityRole="link">
                          <Text style={st.link}>Forgot password?</Text>
                        </Tap>
                      </View>
                      <InputRow icon="lock-closed-outline" focusKey="pw" focus={focus} setFocus={setFocus} value={password} onChangeText={setPassword}
                        secureTextEntry={!showPw} autoComplete="password" textContentType="password" placeholder="Your password"
                        onSubmitEditing={submitPassword} returnKeyType="go"
                        right={(
                          <Tap onPress={() => setShowPw((v) => !v)} haptic={false} accessibilityLabel={showPw ? "Hide password" : "Show password"} style={{ padding: 6 }}>
                            <Ionicons name={showPw ? "eye-off-outline" : "eye-outline"} size={20} color="#7d8c87" />
                          </Tap>
                        )} />
                      <Button title="Sign in" onPress={submitPassword} loading={busy} disabled={locked} style={{ marginTop: 8 }} icon={!busy && <Ionicons name="arrow-forward-circle" size={20} color="#fff" />} />
                      {bio.ready && !!bio.email && (
                        <Tap onPress={fingerprintSignIn} disabled={locked || busy} accessibilityRole="button" accessibilityLabel={`Sign in with fingerprint as ${bio.email}`}
                          style={{ marginTop: 14, alignItems: "center", gap: 6 }}>
                          <View style={{ width: 62, height: 62, borderRadius: 31, borderWidth: 1.5, borderColor: C.gold, backgroundColor: C.goldSoft, alignItems: "center", justifyContent: "center" }}>
                            <Ionicons name="finger-print" size={34} color={C.goldDeep} />
                          </View>
                          <Text style={{ color: C.brand, fontWeight: "700" }}>Sign in with fingerprint</Text>
                          <Text style={{ color: "#7d8c87", fontSize: 12.5 }} numberOfLines={1}>{bio.email}</Text>
                        </Tap>
                      )}
                    </>
                  ) : !codeSent ? (
                    <>
                      <Text style={st.note}>We will email you a 6-digit code. No password needed.</Text>
                      <Button title="Send code" onPress={sendCode} loading={busy} disabled={locked} icon={!busy && <Ionicons name="paper-plane" size={17} color="#fff" />} />
                    </>
                  ) : (
                    <>
                      <View style={st.labelRow}>
                        <Text style={[s.label, { marginBottom: 0 }]}>6-digit code</Text>
                        <Tap onPress={() => { setCodeSent(false); setCode(""); setInfo(""); }} accessibilityRole="link">
                          <Text style={st.link}>Change email</Text>
                        </Tap>
                      </View>
                      <CodeBoxes value={code} onChange={setCode} onDone={verifyCode} inputRef={codeRef} />
                      <Button title="Verify and sign in" onPress={() => verifyCode()} loading={busy} disabled={code.length !== 6 || locked} style={{ marginTop: 14 }}
                        icon={!busy && <Ionicons name="shield-checkmark" size={18} color="#fff" />} />
                      <Tap onPress={wait > 0 || busy || locked ? undefined : sendCode} disabled={wait > 0 || busy || locked} style={{ alignItems: "center", marginTop: 14 }}>
                        <Text style={[st.link, (wait > 0 || busy || locked) && { color: "#9aa8a3" }]}>
                          {wait > 0 ? `Send the code again in ${wait}s` : "Send the code again"}
                        </Text>
                      </Tap>
                    </>
                  )}
                </>
              )}

              {view === "forgot" && (
                <>
                  <View style={[st.icon, { backgroundColor: C.goldSoft }]}><Ionicons name="key" size={24} color="#8a6a28" /></View>
                  <Text style={st.h}>Reset your password</Text>
                  <Text style={st.sub}>Enter your work email. We will send you a link to set a new password.</Text>
                  {lockBox}
                  {!!error && <ErrorBox message={error} />}
                  <Text style={s.label}>Work email</Text>
                  <InputRow icon="mail-outline" focusKey="reset" focus={focus} setFocus={setFocus} value={resetEmail} onChangeText={setResetEmail}
                    autoCapitalize="none" autoComplete="email" keyboardType="email-address" placeholder="name@company.com" onSubmitEditing={sendReset} returnKeyType="send" />
                  <Button title="Send reset link" onPress={sendReset} loading={busy} disabled={locked} style={{ marginTop: 8 }} />
                  <Button title="Back to sign in" variant="ghost" onPress={() => go("login")} style={{ marginTop: 10 }} />
                </>
              )}

              {view === "forgot-sent" && (
                <>
                  <View style={st.icon}><Ionicons name="mail-open" size={24} color={C.accent} /></View>
                  <Text style={st.h}>Check your inbox</Text>
                  <Text style={st.sub}>
                    {resetMsg} <Text style={{ fontWeight: "800", color: C.ink }}>{resetEmail.trim()}</Text>{"\n"}Open the link within 15 minutes to set a new password, then sign in here.
                  </Text>
                  <Text style={[st.note, { marginTop: 4 }]}>Nothing arrived? Check your spam folder, or send it again.</Text>
                  <Button title="Back to sign in" onPress={() => { setEmail(resetEmail.trim()); changeMode("password"); go("login"); }} />
                  <Button title="Send it again" variant="ghost" onPress={() => go("forgot")} style={{ marginTop: 10 }} />
                </>
              )}

              {view === "left" && (
                <>
                  <View style={[st.icon, { backgroundColor: C.redSoft }]}><Ionicons name="lock-closed" size={24} color={C.red} /></View>
                  <Text style={st.h}>Your access has ended</Text>
                  <Text style={st.sub}>{leftMsg}</Text>
                  <Button title="Back to sign in" variant="ghost" onPress={() => { setPassword(""); go("login"); }} />
                </>
              )}
            </FadeIn>

            <FadeIn delay={220}>
              <Tap onPress={() => router.push("/server")} style={st.server} accessibilityRole="button">
                <View style={{ flexDirection: "row", alignItems: "center" }}>
                  <Ionicons name="server-outline" size={14} color="#cfe3db" />
                  <Text style={st.serverText} numberOfLines={1}>{server}</Text>
                </View>
                <Text style={st.serverLink}>Change server address</Text>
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
  ring: { position: "absolute", borderRadius: 999, borderWidth: 1.5, borderColor: "rgba(201,164,92,0.22)" },
  brand: { alignItems: "center", marginBottom: 22 },
  logo: { width: 74, height: 74, borderRadius: 24, borderWidth: 2, borderColor: C.gold, backgroundColor: "rgba(255,255,255,0.07)", alignItems: "center", justifyContent: "center", marginBottom: 14 },
  title: { color: "#fff", fontSize: 31, fontWeight: "800", letterSpacing: -0.4 },
  tag: { color: "#cfe3db", fontSize: 15, marginTop: 4 },
  rule: { width: 36, height: 3, borderRadius: 2, backgroundColor: C.gold, marginTop: 14 },
  card: { backgroundColor: C.card, borderRadius: 26, padding: 22, elevation: 10, shadowColor: "#000", shadowOpacity: 0.22, shadowRadius: 22, shadowOffset: { width: 0, height: 12 } },
  h: { fontSize: 22, fontWeight: "800", color: C.ink, letterSpacing: -0.3 },
  sub: { fontSize: 14.5, color: C.ink2, marginTop: 4, marginBottom: 16, lineHeight: 21 },
  seg: { flexDirection: "row", backgroundColor: "#eef3f1", borderRadius: 14, padding: 4, marginBottom: 16 },
  segPill: { position: "absolute", top: 4, left: 4, bottom: 4, borderRadius: 11, backgroundColor: "#fff", elevation: 2, shadowColor: "#000", shadowOpacity: 0.08, shadowRadius: 6, shadowOffset: { width: 0, height: 2 } },
  segBtn: { flex: 1, paddingVertical: 10 },
  segText: { marginLeft: 6, fontWeight: "700", fontSize: 14, color: "#7d8c87" },
  labelRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 6 },
  link: { color: C.accent, fontWeight: "700", fontSize: 14 },
  inputRow: { flexDirection: "row", alignItems: "center", borderWidth: 1.5, borderColor: C.line, borderRadius: 14, paddingHorizontal: 12, backgroundColor: "#fafcfb", marginBottom: 14, minHeight: 52 },
  inputRowOn: { borderColor: C.accent, backgroundColor: "#fff" },
  input: { flex: 1, fontSize: 16, color: C.ink, paddingVertical: 12 },
  note: { color: C.ink2, fontSize: 14, marginBottom: 14, lineHeight: 20 },
  info: { flexDirection: "row", alignItems: "center", backgroundColor: C.accentSoft, borderRadius: 12, padding: 10, marginBottom: 12 },
  infoText: { color: C.brand, marginLeft: 8, flex: 1, fontSize: 14 },
  codeRow: { flexDirection: "row", justifyContent: "space-between" },
  codeBox: { width: 46, height: 56, borderRadius: 14, borderWidth: 1.5, borderColor: C.line, backgroundColor: "#fafcfb", alignItems: "center", justifyContent: "center" },
  codeBoxFilled: { borderColor: C.brand2, backgroundColor: "#fff" },
  codeBoxActive: { borderColor: C.accent, borderWidth: 2 },
  codeText: { fontSize: 24, fontWeight: "800", color: C.ink },
  hiddenInput: { position: "absolute", width: 1, height: 1, opacity: 0 },
  icon: { width: 52, height: 52, borderRadius: 16, backgroundColor: C.accentSoft, alignItems: "center", justifyContent: "center", marginBottom: 14 },
  lock: { flexDirection: "row", alignItems: "flex-start", backgroundColor: C.amberSoft, borderRadius: 14, padding: 12, marginBottom: 14, borderWidth: 1, borderColor: "#f3d9a8" },
  lockText: { color: C.amber, fontSize: 14, lineHeight: 20, fontWeight: "600" },
  lockTime: { color: C.ink, fontSize: 15, fontWeight: "800", marginTop: 4 },
  expired: { flexDirection: "row", alignItems: "center", backgroundColor: C.blueSoft, borderRadius: 12, padding: 10, marginBottom: 12 },
  expiredText: { color: C.blue, marginLeft: 8, flex: 1, fontSize: 14, fontWeight: "600" },
  server: { marginTop: 20, alignItems: "center", paddingVertical: 8 },
  serverText: { color: "#cfe3db", fontSize: 13, marginLeft: 6, maxWidth: 260 },
  serverLink: { color: C.gold, fontWeight: "700", marginTop: 3 },
});
