import React, { useState } from "react";
import { Text, View } from "react-native";
import { Alert } from "../../src/components/AlertHost";
import { Ionicons } from "@expo/vector-icons";
import { useSession } from "../../src/lib/session";
import { openWeb } from "../../src/lib/menus";
import { api } from "../../src/lib/api";
import { formatDate, plural } from "../../src/lib/format";
import { Button, C, Card, Empty, ErrorBox, Loading, Screen, s, Tap, useLoad } from "../../src/components/ui";
import { Notice, policiesApi } from "../../src/screens/settings/shared";

/**
 * Company policies the HR Assistant can answer from (the website's AI Tools, "Company policies" tab).
 * List and delete here; adding a file opens the website page, because this app can't pick files.
 */
export default function AiPolicies() {
  const { user } = useSession();
  const { data, error, loading, reload } = useLoad(async () => {
    const status = await api.aiStatus();
    return { status, list: status?.tools ? await policiesApi.list() : [] };
  }, []);
  const [busy, setBusy] = useState(null);
  const [msg, setMsg] = useState(null);

  const remove = (p) => Alert.alert("Delete policy?", `The assistant will no longer know "${p.title}".`, [
    { text: "Keep", style: "cancel" },
    { text: "Delete policy", style: "destructive", onPress: async () => {
      setBusy(p.policyId); setMsg(null);
      try { await policiesApi.remove(p.policyId); setMsg({ tone: "success", text: "Policy deleted." }); reload(); }
      catch (e) { setMsg({ tone: "error", text: e.message || "Couldn't delete the policy." }); } finally { setBusy(null); }
    } },
  ]);

  if (Number(user?.role) === 1) {
    return <Screen><Card><Empty text="Company policies belong to each company. SuperAdmins manage AI in AI settings." /></Card></Screen>;
  }

  return (
    <Screen onRefresh={reload} refreshing={loading && !!data}>
      <Text style={[s.muted, { marginBottom: 12 }]}>Add your leave or work-from-home policy, and employees can ask the HR Assistant about it.</Text>
      {!!error && <ErrorBox message={error} onRetry={reload} />}
      {loading && !data && <Loading />}
      {data && !data.status?.tools && <Notice tone="warn">{data.status?.message || "AI is not turned on for your company yet."}</Notice>}
      {data && data.status?.tools && (
        <>
          {data.status.demo && <Notice>Demo mode: answers come from simple rules in the HRMS, not from AI.</Notice>}
          <Card title="Add a policy">
            <Text style={[s.muted, { marginBottom: 12 }]}>PDF, Word (.docx) or text, up to 8 MB. Everyone in your company who has the HR Assistant can ask about it, so don't add confidential files. Adding a file opens the website page.</Text>
            <Button title="Add a policy" icon={<Ionicons name="cloud-upload-outline" size={17} color="#fff" />} onPress={() => openWeb("/app/ai-tools", "AI Tools")} />
          </Card>
          {!!msg && <Notice tone={msg.tone}>{msg.text}</Notice>}
          <Card title={plural(data.list.length, "policy").replace("policys", "policies")}>
            {data.list.length === 0 && <Empty text="No policies yet." />}
            {data.list.map((p, i) => (
              <View key={p.policyId} style={{ flexDirection: "row", alignItems: "center", paddingVertical: 10, borderTopWidth: i ? 1 : 0, borderTopColor: C.line }}>
                <Ionicons name="document-text-outline" size={22} color={C.accent} />
                <View style={{ flex: 1, marginHorizontal: 10 }}>
                  <Text style={[s.body, { fontWeight: "600" }]}>{p.title}</Text>
                  <Text style={s.muted} numberOfLines={1}>{p.fileName}</Text>
                  <Text style={s.muted}>Added {formatDate(p.createdOn)}</Text>
                </View>
                <Tap onPress={() => remove(p)} disabled={busy === p.policyId} accessibilityRole="button" accessibilityLabel={`Delete ${p.title}`}
                  style={{ padding: 8, borderRadius: 10, backgroundColor: C.redSoft, opacity: busy === p.policyId ? 0.5 : 1 }}>
                  <Ionicons name="trash-outline" size={19} color={C.red} />
                </Tap>
              </View>
            ))}
          </Card>
        </>
      )}
    </Screen>
  );
}
