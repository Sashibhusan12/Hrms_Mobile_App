import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import * as SecureStore from "expo-secure-store";
import { DEFAULT_SERVER, api, cleanServer, setOnExpired, setServer, setToken } from "./api";
import { allowedPaths, buildTree, groupMenus } from "./menus";
import { unregisterPush } from "./push";
import { stopBackgroundCheck } from "./backgroundCheck";

/** The website address for pages that open inside the app. On a test PC the website runs on port 3000. */
export function defaultWebsite(server) {
  const m = (server || "").match(/^(https?:\/\/[^/:]+)(:\d+)?/i);
  if (!m) return "";
  return m[2] === ":5037" ? `${m[1]}:3000` : m[0];
}

/** The sign-in is kept in the phone's secure storage, so the app opens signed in until the session ends. */
const KEYS = { server: "hr.server", token: "hr.token", user: "hr.user", web: "hr.web" };
const Session = createContext(null);

export const ROLE_NAMES = { 1: "SuperAdmin", 2: "Admin", 3: "HR", 4: "Employee", 5: "Manager" };

export function SessionProvider({ children }) {
  const [ready, setReady] = useState(false);
  const [user, setUser] = useState(null); // { name, email, role, tenantId, userId }
  const [server, setServerState] = useState(DEFAULT_SERVER);
  const [notice, setNotice] = useState("");
  const [token, setTokenState] = useState(null);
  const [website, setWebsite] = useState("");
  const [menus, setMenus] = useState({ loading: false, error: "", groups: [], allowed: new Set() });

  const clear = useCallback(async (message = "") => {
    setToken(null);
    setTokenState(null);
    setUser(null);
    setMenus({ loading: false, error: "", groups: [], allowed: new Set() });
    setNotice(message);
    await Promise.all([SecureStore.deleteItemAsync(KEYS.token), SecureStore.deleteItemAsync(KEYS.user)]);
  }, []);

  useEffect(() => {
    setOnExpired(() => clear("Your session has ended. Please sign in again."));
    (async () => {
      try {
        const [s, t, u, w] = await Promise.all([KEYS.server, KEYS.token, KEYS.user, KEYS.web].map((k) => SecureStore.getItemAsync(k)));
        if (s) { setServer(s); setServerState(cleanServer(s)); }
        if (w) setWebsite(cleanServer(w));
        if (t && u) { setToken(t); setTokenState(t); setUser(JSON.parse(u)); }
      } catch {
        // A damaged saved value only means signing in again.
      } finally {
        setReady(true);
      }
    })();
  }, [clear]);

  /** Saves a successful sign-in (password or one-time code), the same way for both. */
  const keep = useCallback(async (data, email) => {
    const role = Number(data.role);
    const next = { name: data.username, email: data.email || email.trim(), role, tenantId: data.tenantId, userId: data.userId };
    setToken(data.token);
    setTokenState(data.token);
    await SecureStore.setItemAsync(KEYS.token, data.token);
    await SecureStore.setItemAsync(KEYS.user, JSON.stringify(next));
    setNotice("");
    setUser(next);
  }, []);

  const signIn = useCallback(async (email, password) => keep(await api.login(email.trim(), password), email), [keep]);
  const signInWithCode = useCallback(async (email, code) => keep(await api.verifyOtp(email.trim(), code), email), [keep]);

  const saveServer = useCallback(async (url) => {
    const clean = cleanServer(url);
    setServer(clean);
    setServerState(clean || DEFAULT_SERVER);
    await SecureStore.setItemAsync(KEYS.server, clean || DEFAULT_SERVER);
  }, []);

  const saveWebsite = useCallback(async (url) => {
    const clean = cleanServer(url);
    setWebsite(clean);
    if (clean) await SecureStore.setItemAsync(KEYS.web, clean);
    else await SecureStore.deleteItemAsync(KEYS.web);
  }, []);

  /** The menus this role may see (Menu Permissions), loaded after sign-in. */
  const loadMenus = useCallback(async () => {
    setMenus((m) => ({ ...m, loading: true, error: "" }));
    try {
      const roots = buildTree(await api.menus());
      setMenus({ loading: false, error: "", groups: groupMenus(roots, user?.role), allowed: allowedPaths(roots) });
    } catch (e) {
      setMenus((m) => ({ ...m, loading: false, error: e.message || "Could not load the menu." }));
    }
  }, [user?.role]);

  useEffect(() => { if (user) loadMenus(); }, [user, loadMenus]);

  const websiteUrl = website || defaultWebsite(server);
  const can = useCallback((path) => menus.allowed.has((path || "").toLowerCase()), [menus.allowed]);

  const value = useMemo(() => ({ ready, user, token, server, website: websiteUrl, websiteSaved: website, notice, menus, can, loadMenus, signIn, signInWithCode, signOut: async () => { await Promise.all([unregisterPush(), stopBackgroundCheck()]); return clear(""); }, saveServer, saveWebsite }),
    [ready, user, token, server, websiteUrl, website, notice, menus, can, loadMenus, signIn, signInWithCode, clear, saveServer, saveWebsite]);
  return <Session.Provider value={value}>{children}</Session.Provider>;
}

export const useSession = () => useContext(Session);
