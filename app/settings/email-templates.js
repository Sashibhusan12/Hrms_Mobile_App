import React from "react";
import { Text } from "react-native";
import { Screen, s } from "../../src/components/ui";
import { TemplateList } from "../../src/screens/settings/Templates";
import { companyMail } from "../../src/screens/settings/shared";

/** Which automatic emails go out, like the website's Email templates page. Tap one to edit it. */
export default function EmailTemplates() {
  return (
    <Screen>
      <Text style={[s.muted, { marginBottom: 12 }]}>Choose which automatic emails go out and change what they say.</Text>
      <TemplateList api={companyMail} />
    </Screen>
  );
}
