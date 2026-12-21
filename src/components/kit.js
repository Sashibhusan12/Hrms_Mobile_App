import React, { useCallback, useEffect, useRef, useState } from "react";
import { KeyboardAvoidingView, Modal, Platform, ScrollView, Text, TextInput, View } from "react-native";
import { useFocusEffect } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { C, Card, s, Tap } from "./ui";

/** A box over the screen for a short form or a choice. */
export function Sheet({ visible, onClose, title, subtitle, children }) {
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={{ flex: 1, backgroundColor: "rgba(0,0,0,0.4)", justifyContent: "center", padding: 18 }}>
        <ScrollView contentContainerStyle={{ flexGrow: 1, justifyContent: "center" }} keyboardShouldPersistTaps="handled">
          <Card>
            {!!title && <Text style={[s.h1, { fontSize: 19, marginBottom: subtitle ? 4 : 12 }]}>{title}</Text>}
            {!!subtitle && <Text style={[s.muted, { marginBottom: 12 }]}>{subtitle}</Text>}
            {children}
          </Card>
        </ScrollView>
      </KeyboardAvoidingView>
    </Modal>
  );
}

/** One-line choice, like the status tabs on the website. */
export function Chips({ options, value, onChange }) {
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 12, flexGrow: 0 }} contentContainerStyle={{ gap: 8 }}>
      {options.map(([v, label]) => {
        const on = v === value;
        return (
          <Tap key={String(v)} onPress={() => onChange(v)} accessibilityRole="button" accessibilityState={{ selected: on }}
            style={{ paddingHorizontal: 14, paddingVertical: 8, borderRadius: 20, backgroundColor: on ? C.accent : C.card, borderWidth: 1, borderColor: on ? C.accent : C.line }}>
            <Text style={{ color: on ? "#fff" : C.ink, fontWeight: "600" }}>{label}</Text>
          </Tap>
        );
      })}
    </ScrollView>
  );
}

/** Search box that waits until typing stops. */
export function SearchBox({ value, onChange, placeholder = "Search", delay = 350 }) {
  const [text, setText] = useState(value || "");
  const timer = useRef(null);
  useEffect(() => () => clearTimeout(timer.current), []);
  return (
    <View style={{ flexDirection: "row", alignItems: "center", backgroundColor: C.card, borderRadius: 12, paddingHorizontal: 12, marginBottom: 12, borderWidth: 1, borderColor: C.line }}>
      <Ionicons name="search" size={18} color={C.ink2} />
      <TextInput value={text} placeholder={placeholder} placeholderTextColor={C.ink2} accessibilityLabel={placeholder}
        onChangeText={(t) => { setText(t); clearTimeout(timer.current); timer.current = setTimeout(() => onChange(t.trim()), delay); }}
        style={{ flex: 1, paddingVertical: 10, paddingHorizontal: 8, color: C.ink, fontSize: 15 }} />
      {!!text && <Tap onPress={() => { setText(""); onChange(""); }} accessibilityLabel="Clear search"><Ionicons name="close-circle" size={18} color={C.ink2} /></Tap>}
    </View>
  );
}

/**
 * Loads a paged list ({ data, totalRecords, totalPages }) page by page.
 * fetchPage(pageNumber) must return the API's paged answer. Reloads when deps change and when the screen comes back.
 */
export function usePaged(fetchPage, deps = []) {
  const [st, setSt] = useState({ items: [], page: 0, totalPages: 1, total: 0, loading: true, error: "" });
  const seq = useRef(0);
  const load = useCallback(async (page) => {
    const my = ++seq.current;
    setSt((x) => ({ ...x, loading: true, error: "" }));
    try {
      const r = await fetchPage(page);
      if (my !== seq.current) return;
      const rows = Array.isArray(r) ? r : r?.data || [];
      setSt((x) => ({
        items: page === 1 ? rows : [...x.items, ...rows],
        page,
        totalPages: Array.isArray(r) ? 1 : r?.totalPages || 1,
        total: Array.isArray(r) ? rows.length : r?.totalRecords ?? rows.length,
        loading: false,
        error: "",
      }));
    } catch (e) {
      if (my === seq.current) setSt((x) => ({ ...x, loading: false, error: e.message }));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
  const first = useRef(true);
  useEffect(() => { load(1); }, [load]);
  useFocusEffect(useCallback(() => { if (first.current) { first.current = false; return; } load(1); }, [load]));
  return {
    ...st,
    reload: () => load(1),
    more: () => { if (!st.loading && st.page < st.totalPages) load(st.page + 1); },
    hasMore: st.page < st.totalPages,
    setItems: (fn) => setSt((x) => ({ ...x, items: fn(x.items) })),
  };
}

/** A row of label and value, wrapping long values. */
export const Line = ({ label, value }) => (value === undefined || value === null || value === "" ? null : (
  <View style={{ flexDirection: "row", paddingVertical: 5 }}>
    <Text style={[s.muted, { width: 120 }]}>{label}</Text>
    <Text style={[s.body, { flex: 1 }]}>{String(value)}</Text>
  </View>
));
