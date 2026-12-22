import React from "react";
import { Text } from "react-native";
import { Screen, s } from "../../src/components/ui";
import MailServerForm from "../../src/screens/settings/MailServerForm";
import { companyMail } from "../../src/screens/settings/shared";

/** The company's own mail account, like the website's Mail server page. */
export default function MailServer() {
  return (
    <Screen>
      <Text style={[s.muted, { marginBottom: 12 }]}>Your company's own mail account. Emails for leave, birthdays, announcements and meetings go out from it.</Text>
      <MailServerForm api={companyMail} showPlatformNotice />
    </Screen>
  );
}
