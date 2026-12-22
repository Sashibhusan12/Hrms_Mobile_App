import React, { useCallback, useState } from "react";
import { Text } from "react-native";
import { router, useFocusEffect } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { useSession } from "../../lib/session";
import { C, Tap } from "../../components/ui";
import { subscriptionApi } from "./shared";
import { endText } from "./subscriptionHelpers";

/**
 * Reminder for the company's Admin, from 7 days before the plan ends until it is renewed (like the website's bar).
 * The server refuses the status when the Subscription page isn't granted, and then nothing shows.
 * For the home screen: <SubscriptionBanner />
 */
export default function SubscriptionBanner() {
  const { user } = useSession();
  const [status, setStatus] = useState(null);
  const isAdmin = Number(user?.role) === 2;
  useFocusEffect(useCallback(() => {
    let live = true;
    if (isAdmin) subscriptionApi.status().then((x) => live && setStatus(x), () => {});
    return () => { live = false; };
  }, [isAdmin]));

  if (!isAdmin || !["Expiring", "Expired"].includes(status?.state)) return null;
  const ended = status.state === "Expired";
  return (
    <Tap onPress={() => router.push("/subscription")} accessibilityRole="button" accessibilityLabel="Renew plan"
      style={{ flexDirection: "row", alignItems: "center", gap: 10, backgroundColor: ended ? C.redSoft : C.amberSoft, borderRadius: 14, padding: 12, marginBottom: 12 }}>
      <Ionicons name={ended ? "warning" : "calendar"} size={18} color={ended ? C.red : C.amber} />
      <Text style={{ flex: 1, color: ended ? C.red : C.amber, fontSize: 14, lineHeight: 20 }}>
        <Text style={{ fontWeight: "700" }}>{status.planName} plan. </Text>{endText(status)}
      </Text>
      <Text style={{ color: ended ? C.red : C.amber, fontWeight: "800" }}>Renew</Text>
    </Tap>
  );
}
