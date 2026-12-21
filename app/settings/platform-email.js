import React, { useState } from "react";
import { Text } from "react-native";
import { Redirect } from "expo-router";
import { useSession } from "../../src/lib/session";
import { Screen, s } from "../../src/components/ui";
import { Chips } from "../../src/components/kit";
import MailServerForm from "../../src/screens/settings/MailServerForm";
import { TemplateList } from "../../src/screens/settings/Templates";
import EmailLogPanel from "../../src/screens/settings/EmailLogPanel";
import { platformMail } from "../../src/screens/settings/shared";

const TABS = [["server", "Mail server"], ["messages", "Subscription emails"], ["log", "Email log"]];

/** SuperAdmin: the platform's mail account, its emails and its log. Others go to their company's mail server, like the website. */
export default function PlatformEmail() {
  const { user } = useSession();
  const [tab, setTab] = useState("server");
  if (Number(user?.role) !== 1) return <Redirect href="/settings/mail-server" />;
  return (
    <Screen>
      <Text style={[s.muted, { marginBottom: 12 }]}>This account sends login codes, password-reset emails and subscription emails. Companies that haven't set up their own mail server also send through it.</Text>
      <Chips options={TABS} value={tab} onChange={setTab} />
      {tab === "server"
        ? <MailServerForm api={platformMail} testHint="Check that the saved settings work. Login codes and password resets depend on this server, so test after every change." />
        : tab === "messages" ? <TemplateList api={platformMail} platform /> : <EmailLogPanel api={platformMail} />}
    </Screen>
  );
}
