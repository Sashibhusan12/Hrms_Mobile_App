import React from "react";
import { Text, View } from "react-native";
import { api } from "../src/lib/api";
import { openPath } from "../src/lib/menus";
import { formatDate, formatTime } from "../src/lib/format";
import { Button, C, Card, Empty, ErrorBox, Loading, Screen, s, useLoad, Tap } from "../src/components/ui";


export default function Notifications() {
  const { data, error, loading, reload, setData } = useLoad(() => api.notifications(40));

  const open = async (n) => {
    if (!n.isRead) {
      api.markRead(n.notificationId).catch(() => {});
      setData({ ...data, items: data.items.map((x) => (x.notificationId === n.notificationId ? { ...x, isRead: true } : x)) });
    }
    // Links are website paths; the app opens its own screen or the website page.
    if (n.link) openPath(n.link, n.title);
  };
  const readAll = async () => { await api.markAllRead().catch(() => {}); reload(); };

  return (
    <Screen onRefresh={reload} refreshing={loading && !!data}>
      {!!error && <ErrorBox message={error} onRetry={reload} />}
      {loading && !data && <Loading />}
      {data && (
        <>
          {data.unreadCount > 0 && <Button title="Mark all as read" variant="ghost" small onPress={readAll} style={{ alignSelf: "flex-end", marginBottom: 10 }} />}
          <Card>
            {(data.items || []).length === 0 && <Empty text="No notifications." />}
            {(data.items || []).map((n, i) => (
              <Tap key={n.notificationId} onPress={() => open(n)} accessibilityRole="button"
                style={{ flexDirection: "row", paddingVertical: 11, borderTopWidth: i ? 1 : 0, borderTopColor: C.line }}>
                <View style={{ width: 10, paddingTop: 7 }}>{!n.isRead && <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: C.accent }} />}</View>
                <View style={{ flex: 1, paddingLeft: 6 }}>
                  <Text style={[s.body, { fontWeight: n.isRead ? "500" : "700" }]}>{n.title}</Text>
                  {!!n.message && <Text style={s.muted}>{n.message}</Text>}
                  <Text style={{ fontSize: 12, color: C.ink2, marginTop: 3 }}>{formatDate(n.createdOn)}, {formatTime(n.createdOn)}</Text>
                </View>
              </Tap>
            ))}
          </Card>
        </>
      )}
    </Screen>
  );
}
