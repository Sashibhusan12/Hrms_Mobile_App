import React, { useState } from "react";
import { Screen } from "../../src/components/ui";
import { Chips } from "../../src/components/kit";
import { Hero } from "../../src/screens/platform/common";
import { MailLog, MailServer, Templates } from "../../src/screens/platform/mail";

/**
 * Platform email (website: /app/superadmin/email-settings). This account sends login codes,
 * password-reset emails and subscription emails, and emails of companies without their own server.
 */
export default function EmailSettings() {
  const [tab, setTab] = useState("server");
  const [n, setN] = useState(0);
  return (
    <Screen onRefresh={() => setN((x) => x + 1)} refreshing={false}>
      <Hero icon="mail" title="Platform email" subtitle="Sends login codes, password resets and subscription emails. Companies without their own mail server also send through it." />
      <Chips options={[["server", "Mail server"], ["messages", "Subscription emails"], ["log", "Email log"]]} value={tab} onChange={setTab} />
      {tab === "server" ? <MailServer key={`s${n}`} /> : tab === "messages" ? <Templates key={`t${n}`} /> : <MailLog key={`l${n}`} />}
    </Screen>
  );
}
