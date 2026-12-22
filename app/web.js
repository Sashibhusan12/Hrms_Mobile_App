import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { BackHandler, Linking, Text, View } from "react-native";
import { Alert } from "../src/components/AlertHost";
import { WebView } from "react-native-webview";
import { router, useLocalSearchParams, useNavigation } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import * as Print from "expo-print";
import * as Sharing from "expo-sharing";
import { File, Paths } from "expo-file-system";
import { useSession } from "../src/lib/session";
import { nativeRoute } from "../src/lib/menus";
import { BrandLoader, Button, C, Card, s, Tap } from "../src/components/ui";

/**
 * Shows one page of the HRMS website inside the app, already signed in.
 * The website itself still checks the role and Menu Permissions, and the API checks every request.
 * The sign-in is handed only to the HRMS website address saved in Server address, never to other sites.
 */

// Hides the website's own sidebar and top bar: the app has its own menu and title.
const HIDE_CHROME_CSS = `
  .sidebar, .sidebar-overlay, .top-navbar, .mobile-menu-btn { display: none !important; }
  .app-body, .app-shell.sidebar-collapsed .app-body { margin-left: 0 !important; }
  .app-main { padding: 8px 10px 24px !important; }
`;

function bootScript({ token, user, origin }) {
  const role = String(user.role);
  const saved = JSON.stringify({ email: user.email, role, name: user.name, username: user.name, userId: user.userId });
  return `
(function () {
  try {
    if (location.origin === ${JSON.stringify(origin)}) {
      localStorage.setItem("token", ${JSON.stringify(token)});
      localStorage.setItem("role", ${JSON.stringify(role)});
      ${user.tenantId ? `localStorage.setItem("tenantId", ${JSON.stringify(String(user.tenantId))});` : `localStorage.removeItem("tenantId");`}
      localStorage.setItem("user", ${JSON.stringify(saved)});
    }
  } catch (e) {}
  var post = function (o) { window.ReactNativeWebView.postMessage(JSON.stringify(o)); };

  // Printing (letters, payslips, reports) goes to the phone's print screen.
  window.print = function () {
    var html = "<base href='" + location.origin + "/'>" + document.documentElement.outerHTML;
    post({ type: "print", html: html });
  };

  // Downloads (Excel, PDF, CSV exports) are handed to the app, which saves and shares them.
  var send = function (href, name) {
    fetch(href).then(function (r) { return r.blob(); }).then(function (b) {
      var fr = new FileReader();
      fr.onload = function () { post({ type: "download", name: name || "download", data: String(fr.result) }); };
      fr.readAsDataURL(b);
    }).catch(function () { post({ type: "error", message: "The file could not be downloaded." }); });
  };
  var isFile = function (a) { return a && a.href && (a.hasAttribute("download") || a.href.indexOf("blob:") === 0 || a.href.indexOf("data:") === 0); };
  var click = HTMLAnchorElement.prototype.click;
  HTMLAnchorElement.prototype.click = function () {
    if (isFile(this)) { send(this.href, this.getAttribute("download")); return; }
    return click.apply(this, arguments);
  };
  document.addEventListener("click", function (e) {
    var a = e.target && e.target.closest ? e.target.closest("a") : null;
    if (isFile(a)) { e.preventDefault(); send(a.href, a.getAttribute("download")); }
  }, true);
  var open = window.open;
  window.open = function (u) {
    if (typeof u === "string" && (u.indexOf("blob:") === 0 || u.indexOf("data:") === 0)) { send(u, "file"); return null; }
    return open.apply(window, arguments);
  };

  var addCss = function () {
    if (document.getElementById("hr-app-css")) return;
    var st = document.createElement("style");
    st.id = "hr-app-css";
    st.textContent = ${JSON.stringify(HIDE_CHROME_CSS)};
    (document.head || document.documentElement).appendChild(st);
  };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", addCss); else addCss();
})();
true;`;
}

const EXT = { "application/pdf": "pdf", "text/csv": "csv", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet": "xlsx", "application/vnd.ms-excel": "xls", "image/png": "png", "image/jpeg": "jpg", "text/plain": "txt", "text/html": "html" };

async function saveAndShare(name, dataUrl) {
  const m = /^data:([^;,]+)?(;base64)?,(.*)$/s.exec(dataUrl || "");
  if (!m) throw new Error("The file was empty.");
  const mime = m[1] || "application/octet-stream";
  let file = (name || "download").replace(/[\\/:*?"<>|]+/g, "_");
  if (!/\.[a-z0-9]{2,5}$/i.test(file) && EXT[mime]) file += "." + EXT[mime];
  const f = new File(Paths.cache, file);
  if (f.exists) f.delete();
  await f.write(m[2] ? m[3] : decodeURIComponent(m[3]), { encoding: m[2] ? "base64" : "utf8" });
  if (!(await Sharing.isAvailableAsync())) throw new Error("Sharing is not available on this phone.");
  await Sharing.shareAsync(f.uri, { mimeType: mime, dialogTitle: file });
}

export default function WebPage() {
  const { path = "/app/dashboard", title } = useLocalSearchParams();
  const { user, token, website, signOut } = useSession();
  const nav = useNavigation();
  const ref = useRef(null);
  const [canBack, setCanBack] = useState(false);
  const [state, setState] = useState({ loading: true, error: "" });
  const [ended, setEnded] = useState(false);

  const origin = useMemo(() => { try { return new URL(website).origin; } catch { return ""; } }, [website]);
  const uri = origin ? origin + path : "";
  const boot = useMemo(() => (user && token && origin ? bootScript({ token, user, origin }) : ""), [user, token, origin]);

  useLayoutEffect(() => {
    nav.setOptions({
      title: title || "HRMS",
      headerRight: () => (
        <Tap onPress={() => { setState({ loading: true, error: "" }); ref.current?.reload(); }} style={{ paddingHorizontal: 8 }} accessibilityLabel="Reload page">
          <Ionicons name="refresh" size={22} color="#fff" />
        </Tap>
      ),
    });
  }, [nav, title]);

  // The phone's Back button goes back inside the website first.
  useEffect(() => {
    const sub = BackHandler.addEventListener("hardwareBackPress", () => {
      if (canBack) { ref.current?.goBack(); return true; }
      return false;
    });
    return () => sub.remove();
  }, [canBack]);

  const onMessage = useCallback(async (e) => {
    let msg;
    try { msg = JSON.parse(e.nativeEvent.data); } catch { return; }
    try {
      if (msg.type === "print") await Print.printAsync({ html: msg.html });
      else if (msg.type === "download") await saveAndShare(msg.name, msg.data);
      else if (msg.type === "error") Alert.alert("Download", msg.message);
    } catch (err) {
      if (!/cancel/i.test(String(err?.message))) Alert.alert("Could not finish", err?.message || "Please try again.");
    }
  }, []);

  const allow = useCallback((req) => {
    const url = req.url || "";
    if (url.startsWith("about:") || url.startsWith("blob:") || url.startsWith("data:")) return true;
    if (origin && url.startsWith(origin)) {
      const p = url.slice(origin.length).split("?")[0] || "/";
      // The website went to its sign-in page: its session ended.
      if (p === "/" || p === "/login") { setEnded(true); return false; }
      // A page the app has its own screen for opens that screen.
      const own = nativeRoute(p);
      if (own && req.isTopFrame !== false && url !== uri && own !== "/home") { router.push(own); return false; }
      return true;
    }
    Linking.openURL(url).catch(() => {});
    return false;
  }, [origin, uri]);

  if (!origin) {
    return (
      <View style={{ flex: 1, padding: 16 }}>
        <Card><Text style={s.body}>The website address is not set. Open Me → Server address and enter it.</Text></Card>
      </View>
    );
  }

  if (ended) {
    return (
      <View style={{ flex: 1, padding: 16 }}>
        <Card title="Please sign in again">
          <Text style={[s.body, { marginBottom: 14 }]}>The website asked for a new sign-in. Your session may have ended.</Text>
          <Button title="Sign in again" onPress={async () => { await signOut(); router.replace("/login"); }} />
        </Card>
      </View>
    );
  }

  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <WebView
        ref={ref}
        source={{ uri }}
        injectedJavaScriptBeforeContentLoaded={boot}
        injectedJavaScriptBeforeContentLoadedForMainFrameOnly
        onMessage={onMessage}
        onShouldStartLoadWithRequest={allow}
        onNavigationStateChange={(n) => setCanBack(n.canGoBack)}
        onLoadStart={() => setState((x) => ({ ...x, loading: true }))}
        onLoadEnd={() => setState((x) => ({ ...x, loading: false }))}
        onError={(e) => setState({ loading: false, error: e.nativeEvent?.description || "The page could not load." })}
        onHttpError={(e) => { if (e.nativeEvent.statusCode >= 500) setState({ loading: false, error: `The website answered with an error (${e.nativeEvent.statusCode}).` }); }}
        javaScriptEnabled
        domStorageEnabled
        geolocationEnabled
        setSupportMultipleWindows={false}
        allowsBackForwardNavigationGestures
        style={{ flex: 1, backgroundColor: C.bg }}
      />
      {state.loading && !state.error && (
        <View pointerEvents="none" style={{ position: "absolute", top: 0, left: 0, right: 0, alignItems: "center", paddingTop: 60, bottom: 0, backgroundColor: "rgba(243,246,244,0.85)" }}>
          <BrandLoader size={44} label="Opening the page..." />
        </View>
      )}
      {!!state.error && (
        <View style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0, padding: 16, backgroundColor: C.bg }}>
          <Card title="This page could not open">
            <Text style={[s.body, { marginBottom: 6 }]}>{state.error}</Text>
            <Text style={[s.muted, { marginBottom: 14 }]}>The app opens this page from the HRMS website at {origin}. Check that the website is running and that this phone is on the same Wi-Fi.</Text>
            <Button title="Try again" onPress={() => { setState({ loading: true, error: "" }); ref.current?.reload(); }} />
          </Card>
        </View>
      )}
    </View>
  );
}
