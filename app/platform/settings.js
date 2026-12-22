import React, { useState } from "react";
import { Text, View } from "react-native";
import { put } from "../../src/lib/api";
import { useSession } from "../../src/lib/session";
import { Button, C, Card, ErrorBox, Screen, s } from "../../src/components/ui";
import { Hero, Result, SecretField } from "../../src/screens/platform/common";

/** Settings (website: /app/settings). Change your own password. */
const LABEL = ["", "Weak", "Fair", "Good", "Strong"];
const COLOR = ["#cfd8d4", C.red, C.amber, C.blue, C.accent];

const strength = (p) => {
  if (!p) return 0;
  let n = 0;
  if (p.length >= 8) n++;
  if (/[A-Z]/.test(p)) n++;
  if (/[0-9]/.test(p)) n++;
  if (/[^A-Za-z0-9]/.test(p)) n++;
  return n;
};

export default function Settings() {
  const { user } = useSession();
  const [pw, setPw] = useState({ current: "", newPass: "", confirm: "" });
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [done, setDone] = useState("");
  const st = strength(pw.newPass);
  const mismatch = !!pw.confirm && pw.newPass !== pw.confirm;
  const set = (k) => (v) => { setPw((p) => ({ ...p, [k]: v })); setDone(""); setErr(""); };

  const save = async () => {
    if (!pw.current || !pw.newPass || !pw.confirm || pw.newPass !== pw.confirm) return;
    setBusy(true); setErr(""); setDone("");
    try {
      const r = await put("/LoginResistarion/change-password", { userId: user?.userId, currentPassword: pw.current, newPassword: pw.newPass });
      setPw({ current: "", newPass: "", confirm: "" });
      setDone(r?.message || "Password changed.");
    } catch (x) { setErr(x.message || "Failed to change password."); } finally { setBusy(false); }
  };

  return (
    <Screen>
      <Hero icon="settings" title="Settings" subtitle="Your account and security." />
      <Card title="Change password">
        <Text style={[s.muted, { marginTop: -6, marginBottom: 12 }]}>Use a strong password that you don't use anywhere else.</Text>
        <SecretField label="Current password" value={pw.current} onChangeText={set("current")} placeholder="Enter current password" />
        <SecretField label="New password" value={pw.newPass} onChangeText={set("newPass")} placeholder="Enter new password" />
        {!!pw.newPass && (
          <View style={{ marginTop: -6, marginBottom: 14 }}>
            <View style={{ flexDirection: "row", gap: 4, marginBottom: 4 }}>
              {[1, 2, 3, 4].map((i) => <View key={i} style={{ flex: 1, height: 5, borderRadius: 3, backgroundColor: i <= st ? COLOR[st] : "#e3e9e6" }} />)}
            </View>
            <Text style={{ color: COLOR[st], fontWeight: "700", fontSize: 12.5 }}>{LABEL[st]}</Text>
          </View>
        )}
        <SecretField label="Confirm new password" value={pw.confirm} onChangeText={set("confirm")} placeholder="Confirm new password" error={mismatch ? "Passwords do not match." : ""} />
        {!!err && <ErrorBox message={err} />}
        <Button title="Update password" onPress={save} loading={busy} disabled={!pw.current || !pw.newPass || pw.newPass !== pw.confirm} />
        {!!done && <Result ok text={done} />}
      </Card>
    </Screen>
  );
}
