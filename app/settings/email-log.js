import React from "react";
import { Text } from "react-native";
import { Screen, s } from "../../src/components/ui";
import EmailLogPanel from "../../src/screens/settings/EmailLogPanel";
import { companyMail } from "../../src/screens/settings/shared";

/** Every email the system has sent or tried to send, like the website's Email log page. */
export default function EmailLog() {
  return (
    <Screen>
      <Text style={[s.muted, { marginBottom: 12 }]}>Every email the system has sent or tried to send, newest first.</Text>
      <EmailLogPanel api={companyMail} />
    </Screen>
  );
}
