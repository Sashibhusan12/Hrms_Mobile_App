import React, { useEffect, useState } from "react";
import { Image, Text, View } from "react-native";
import { Alert } from "../../src/components/AlertHost";
import { useLocalSearchParams, useNavigation } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import * as Print from "expo-print";
import * as Sharing from "expo-sharing";
import { Button, C, Card, ErrorBox, Loading, Screen, s, useLoad } from "../../src/components/ui";
import { exitApi } from "../../src/screens/employee/empApi";
import { LETTERS, letterHtml, longDate } from "../../src/screens/employee/letterText";

/** One relieving or experience letter, as issued. Save it as a PDF to share, or print it. Param: letterId. */
export default function LetterScreen() {
  const { letterId } = useLocalSearchParams();
  const nav = useNavigation();
  const { data, error, loading, reload } = useLoad(() => exitApi.letter(letterId), [letterId]);
  const [busy, setBusy] = useState("");
  const title = LETTERS[data?.letterType]?.title || "Letter";
  const company = data?.company || {};

  useEffect(() => { if (data) nav.setOptions?.({ title }); }, [nav, data, title]);

  const share = async () => {
    setBusy("pdf");
    try {
      const { uri } = await Print.printToFileAsync({ html: letterHtml(data) });
      if (await Sharing.isAvailableAsync()) await Sharing.shareAsync(uri, { mimeType: "application/pdf", dialogTitle: `${title} ${data.recipientName}`, UTI: "com.adobe.pdf" });
      else Alert.alert("PDF ready", "Sharing isn't available on this phone.");
    } catch (e) { Alert.alert("Could not make the PDF", e.message); }
    setBusy("");
  };

  const print = async () => {
    setBusy("print");
    try { await Print.printAsync({ html: letterHtml(data) }); }
    catch (e) { if (!/cancel/i.test(e.message || "")) Alert.alert("Could not print", e.message); }
    setBusy("");
  };

  return (
    <Screen onRefresh={reload} refreshing={loading && !!data}>
      {loading && !data && <Loading rows={3} />}
      {!loading && !data && <ErrorBox message={error ? `${error} It may have been withdrawn.` : "This letter could not be loaded. It may have been withdrawn."} onRetry={reload} />}
      {data && (
        <>
          <View style={{ flexDirection: "row", gap: 10, marginBottom: 14 }}>
            <Button title="Save PDF" icon={<Ionicons name="share-social" size={18} color="#fff" />} onPress={share} loading={busy === "pdf"} disabled={!!busy} style={{ flex: 1 }} />
            <Button title="Print" variant="ghost" icon={<Ionicons name="print" size={18} color={C.accent} />} onPress={print} loading={busy === "print"} disabled={!!busy} style={{ flex: 1 }} />
          </View>
          <Card style={{ padding: 20 }}>
            <View style={{ flexDirection: "row", alignItems: "center", borderBottomWidth: 2, borderBottomColor: C.brand, paddingBottom: 12, marginBottom: 16 }}>
              {!!company.logo && /^data:image\//i.test(company.logo) && (
                <Image source={{ uri: company.logo }} resizeMode="contain" style={{ width: 52, height: 52, marginRight: 12 }} />
              )}
              <View style={{ flex: 1 }}>
                <Text style={{ fontSize: 18, fontWeight: "800", color: C.brand }}>{company.name || "Company"}</Text>
                {!!company.address && <Text style={[s.muted, { fontSize: 12 }]}>{company.address}</Text>}
                {!!(company.phone || company.email) && <Text style={[s.muted, { fontSize: 12 }]}>{[company.phone, company.email].filter(Boolean).join(" · ")}</Text>}
              </View>
            </View>
            <View style={{ flexDirection: "row", justifyContent: "space-between", flexWrap: "wrap", gap: 6, marginBottom: 14 }}>
              <Text style={[s.muted, { fontSize: 12.5 }]}>Reference: {data.referenceNo}</Text>
              <Text style={[s.muted, { fontSize: 12.5 }]}>Date: {longDate(data.issueDate)}</Text>
            </View>
            <Text style={{ textAlign: "center", fontSize: 16, fontWeight: "800", letterSpacing: 1, color: C.ink, marginBottom: 16, textTransform: "uppercase" }}>{title}</Text>
            <Text style={[s.body, { lineHeight: 23 }]} selectable>{data.body}</Text>
            <View style={{ marginTop: 28 }}>
              <Text style={s.body}>For {company.legalName || company.name || "the company"}</Text>
              <View style={{ height: 36 }} />
              <Text style={[s.body, { fontWeight: "800" }]}>{data.signatoryName}</Text>
              <Text style={s.muted}>{data.signatoryTitle}</Text>
            </View>
            {!!company.cin && <Text style={[s.muted, { fontSize: 11.5, marginTop: 20, borderTopWidth: 1, borderTopColor: C.line, paddingTop: 8 }]}>CIN: {company.cin}</Text>}
          </Card>
        </>
      )}
    </Screen>
  );
}
