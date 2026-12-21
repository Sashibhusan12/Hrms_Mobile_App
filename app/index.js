import React from "react";
import { Redirect } from "expo-router";
import { useSession } from "../src/lib/session";
import { Loading } from "../src/components/ui";

export default function Start() {
  const { ready, user } = useSession();
  if (!ready) return <Loading />;
  return <Redirect href={user ? "/home" : "/login"} />;
}
