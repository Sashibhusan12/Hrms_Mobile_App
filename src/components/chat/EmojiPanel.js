import React, { useMemo, useState } from "react";
import { FlatList, Pressable, StyleSheet, Text, View, useWindowDimensions } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { C, Tap, tap } from "../ui";

/** Emoji by group; plain Unicode, so they show on every phone without an extra library. */
const GROUPS = [
  ["happy-outline", "Smileys", "😀 😃 😄 😁 😆 😅 😂 🤣 😊 😇 🙂 🙃 😉 😌 😍 🥰 😘 😗 😙 😚 😋 😛 😜 🤪 😝 🤗 🤭 🤫 🤔 🤐 🤨 😐 😑 😶 😏 😒 🙄 😬 😮‍💨 🤥 😔 😪 😴 😷 🤒 🤕 🥵 🥶 😵 🤯 🥳 😎 🤓 🧐 😕 😟 🙁 😮 😯 😲 😳 🥺 😦 😧 😨 😰 😥 😢 😭 😱 😖 😣 😞 😓 😩 😫 🥱 😤 😡 😠"],
  ["hand-left-outline", "Gestures", "👍 👎 👌 🤌 🤏 ✌️ 🤞 🤟 🤘 🤙 👈 👉 👆 👇 ☝️ ✋ 🤚 🖐️ 🖖 👋 🤝 🙏 👏 🙌 👐 🤲 💪 ✍️ 🫡 🫶 🙋 🙆 🙅 🤷 🤦 💁 🙇"],
  ["heart-outline", "Hearts", "❤️ 🧡 💛 💚 💙 💜 🤎 🖤 🤍 💔 ❣️ 💕 💞 💓 💗 💖 💘 💝 💟 ✨ 🌟 ⭐ 🔥 💯 ✅ ☑️ ✔️ ❌ ❗ ❓ ⚠️ 🎉 🎊 🥂 🍾 🎂 🎁 🏆 🥇 🎯"],
  ["briefcase-outline", "Work", "💼 📁 📂 📄 📃 📑 📊 📈 📉 🗂️ 📅 📆 🗓️ ⏰ ⏳ ⌛ 🕘 📌 📍 📎 🖇️ ✏️ 📝 🖊️ 📧 📨 📩 📞 ☎️ 📱 💻 🖥️ 🖨️ ⌨️ 💡 🔑 🔒 🔓 🏢 🏠 🚗 ✈️ 🧾 💰 💵 💳 🧮"],
  ["cafe-outline", "Food", "☕ 🍵 🥤 🧃 🍺 🍕 🍔 🍟 🌭 🥪 🌮 🌯 🥗 🍝 🍜 🍲 🍛 🍣 🍱 🥟 🍚 🍞 🥐 🥞 🧇 🍳 🥚 🍎 🍌 🍉 🍇 🍓 🥭 🍍 🥥 🍰 🧁 🍩 🍪 🍫 🍬 🍦"],
  ["leaf-outline", "Nature", "☀️ 🌤️ ⛅ 🌧️ ⛈️ 🌈 ❄️ 🌊 🌸 🌼 🌻 🌹 🌷 🌱 🌿 🍀 🌳 🌴 🌵 🍁 🍂 🐶 🐱 🐭 🐰 🦊 🐻 🐼 🐨 🐯 🦁 🐮 🐵 🐔 🐧 🐦 🦋 🐝 🐢 🐬"],
].map(([icon, name, list]) => ({ icon, name, list: list.split(" ") }));

let recent = []; // the last ones used, kept while the app runs

/** The emoji panel shown in place of the keyboard. onPick(emoji) inserts it. */
export default function EmojiPanel({ onPick, onBackspace, height = 290 }) {
  const { width } = useWindowDimensions();
  const [tab, setTab] = useState(recent.length ? -1 : 0);
  const cols = Math.max(7, Math.floor((width - 16) / 46));
  const list = useMemo(() => (tab === -1 ? recent : GROUPS[tab].list), [tab]);

  const pick = (e) => {
    tap();
    recent = [e, ...recent.filter((x) => x !== e)].slice(0, 32);
    onPick(e);
  };

  return (
    <View style={[st.panel, { height }]}>
      <View style={st.tabs}>
        <TabBtn icon="time-outline" on={tab === -1} onPress={() => setTab(-1)} label="Recent" />
        {GROUPS.map((g, i) => <TabBtn key={g.name} icon={g.icon} on={tab === i} onPress={() => setTab(i)} label={g.name} />)}
        <Tap onPress={onBackspace} hitSlop={4} style={st.tab} accessibilityRole="button" accessibilityLabel="Delete">
          <Ionicons name="backspace-outline" size={21} color={C.ink2} />
        </Tap>
      </View>
      <Text style={st.groupName}>{tab === -1 ? "Recently used" : GROUPS[tab].name}</Text>
      {list.length === 0 ? (
        <Text style={st.none}>Emoji you use will show here.</Text>
      ) : (
        <FlatList
          key={`${tab}-${cols}`}
          data={list}
          numColumns={cols}
          keyExtractor={(e, i) => `${e}${i}`}
          contentContainerStyle={{ paddingHorizontal: 8, paddingBottom: 8 }}
          keyboardShouldPersistTaps="always"
          renderItem={({ item }) => (
            <Pressable onPress={() => pick(item)} style={({ pressed }) => [st.cell, { width: `${100 / cols}%` }, pressed && st.cellOn]} accessibilityRole="button" accessibilityLabel={item}>
              <Text style={st.emoji}>{item}</Text>
            </Pressable>
          )}
        />
      )}
    </View>
  );
}

const TabBtn = ({ icon, on, onPress, label }) => (
  <Tap onPress={onPress} hitSlop={2} style={[st.tab, on && st.tabOn]} accessibilityRole="button" accessibilityState={{ selected: on }} accessibilityLabel={label}>
    <Ionicons name={icon} size={20} color={on ? C.brand : C.ink2} />
  </Tap>
);

const st = StyleSheet.create({
  panel: { backgroundColor: C.card, borderTopWidth: 1, borderTopColor: C.line },
  tabs: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 8, paddingTop: 8 },
  tab: { width: 40, height: 36, borderRadius: 12, alignItems: "center", justifyContent: "center" },
  tabOn: { backgroundColor: C.goldSoft },
  groupName: { fontSize: 11.5, fontWeight: "800", color: C.ink2, letterSpacing: 1, textTransform: "uppercase", marginLeft: 16, marginTop: 8, marginBottom: 2 },
  cell: { height: 46, alignItems: "center", justifyContent: "center", borderRadius: 12 },
  cellOn: { backgroundColor: C.accentSoft },
  emoji: { fontSize: 27 },
  none: { textAlign: "center", color: C.ink2, marginTop: 40 },
});
