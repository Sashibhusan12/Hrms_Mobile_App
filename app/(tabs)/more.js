import React from "react";
import { Text, View } from "react-native";
import { Alert } from "../../src/components/AlertHost";
import { router } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import Constants from "expo-constants";
import { ROLE_NAMES, useSession } from "../../src/lib/session";
import { C, Card, Screen, s, Tap } from "../../src/components/ui";

function Item({ icon, label, hint, onPress, danger }) {
  return (
    <Tap onPress={onPress} accessibilityRole="button" style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", paddingVertical: 13, opacity: pressed ? 0.6 : 1 })}>
      <View style={{ width: 38, height: 38, borderRadius: 10, backgroundColor: danger ? C.redSoft : C.accentSoft, alignItems: "center", justifyContent: "center", marginRight: 12 }}>
        <Ionicons name={icon} size={20} color={danger ? C.red : C.accent} />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={[s.body, { fontWeight: "600" }, danger && { color: C.red }]}>{label}</Text>
        {!!hint && <Text style={s.muted}>{hint}</Text>}
      </View>
      {!danger && <Ionicons name="chevron-forward" size={20} color={C.ink2} />}
    </Tap>
  );
}

export default function More() {
  const { user, signOut, server, website, can } = useSession();

  const out = () => Alert.alert("Sign out?", "You will need your password to sign in again.", [{ text: "Stay", style: "cancel" }, { text: "Sign out", style: "destructive", onPress: async () => { await signOut(); router.replace("/login"); } }]);

  return (
    <Screen>
      <Card>
        <Text style={{ fontSize: 19, fontWeight: "700", color: C.ink }}>{user.name}</Text>
        <Text style={s.muted}>{user.email}</Text>
        <Text style={[s.muted, { marginTop: 2 }]}>{ROLE_NAMES[user.role] || "User"}</Text>
      </Card>
      {can("/app/ess/profile") && (
        <Card>
          <Item icon="person" label="My profile" onPress={() => router.push("/my-profile")} />
        </Card>
      )}
      <Card>
        <Item icon="server" label="Server address" hint={website && website !== server ? `${server}\nWebsite: ${website}` : server} onPress={() => router.push("/server")} />
        <Item icon="log-out" label="Sign out" danger onPress={out} />
      </Card>
      <Text style={[s.muted, { textAlign: "center" }]}>Staffique {Constants.expoConfig?.version || ""}</Text>
    </Screen>
  );
}
