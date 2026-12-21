import React, { useState } from "react";
import { Text } from "react-native";
import { router } from "expo-router";
import { defaultWebsite, useSession } from "../src/lib/session";
import { cleanServer, DEFAULT_SERVER, ping } from "../src/lib/api";
import { Button, C, Card, ErrorBox, Field, Screen, s } from "../src/components/ui";

/** True when a web page answers at this address. */
async function pingWebsite(url) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 10000);
  try {
    const res = await fetch(url, { signal: controller.signal });
    return res.ok;
  } catch {
    return false;
  } finally {
    clearTimeout(timer);
  }
}

export default function Server() {
  const { server, saveServer, websiteSaved, saveWebsite } = useSession();
  const [value, setValue] = useState(server);
  const [web, setWeb] = useState(websiteSaved);
  const [result, setResult] = useState(null); // { ok, warn, text }
  const [busy, setBusy] = useState("");
  const webDefault = defaultWebsite(cleanServer(value));

  const test = async () => {
    const url = cleanServer(value);
    if (!url) { setResult({ ok: false, text: "Enter the server address." }); return; }
    setBusy("test");
    const ok = await ping(url);
    const site = cleanServer(web) || defaultWebsite(url);
    const siteOk = ok && site ? await pingWebsite(site) : false;
    setResult(!ok
      ? { ok: false, text: `No HRMS server answered at ${url}. Check the address, that this phone is on the same Wi-Fi, and that the API is running.` }
      : siteOk ? { ok: true, text: "The server and the website answered. You can sign in." }
      : { ok: true, warn: true, text: `The server answered, so you can sign in. The website at ${site} did not answer, so pages that open the website will not load until it runs.` });
    setBusy("");
  };

  const save = async () => {
    setBusy("save");
    await saveServer(value);
    await saveWebsite(web);
    setBusy("");
    router.back();
  };

  return (
    <Screen>
      <Card>
        <Text style={[s.muted, { marginBottom: 12 }]}>The address of the HRMS API. On office Wi-Fi this is the server PC, for example {DEFAULT_SERVER}. Ask your HR or IT team if you are not sure.</Text>
        <Field label="Server address" value={value} onChangeText={(t) => { setValue(t); setResult(null); }} autoCapitalize="none" autoCorrect={false} keyboardType="url" placeholder={DEFAULT_SERVER} />
        <Field label="Website address (optional)" value={web} onChangeText={(t) => { setWeb(t); setResult(null); }} autoCapitalize="none" autoCorrect={false} keyboardType="url" placeholder={webDefault || "Same as the server"} />
        <Text style={[s.muted, { marginTop: -6, marginBottom: 12 }]}>Some pages open the HRMS website inside the app. Leave this empty to use {webDefault || "the server address"}.</Text>
        {result && (result.ok
          ? <Text style={{ color: result.warn ? C.amber : C.accent, marginBottom: 12, fontWeight: "600" }}>{result.text}</Text>
          : <ErrorBox message={result.text} />)}
        <Button title="Test connection" variant="ghost" onPress={test} loading={busy === "test"} style={{ marginBottom: 10 }} />
        <Button title="Save" onPress={save} loading={busy === "save"} />
      </Card>
    </Screen>
  );
}
