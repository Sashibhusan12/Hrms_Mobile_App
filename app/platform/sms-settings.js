import React, { useState } from "react";
import { ErrorBox, Loading, Screen } from "../../src/components/ui";
import { Chips } from "../../src/components/kit";
import { Hero, Notice } from "../../src/screens/platform/common";
import { SmsAccount, SmsLog, SmsMessages, useSmsAccount } from "../../src/screens/platform/sms";

/**
 * Platform SMS (website: /app/superadmin/sms-settings). The platform's own SMS account.
 * It only sends subscription messages to company Admins. Companies have their own accounts.
 */
export default function SmsSettings() {
  const [tab, setTab] = useState("account");
  const { data, error, loading, reload, setData } = useSmsAccount();
  return (
    <Screen onRefresh={reload} refreshing={loading && !!data}>
      <Hero icon="chatbox-ellipses" title="SMS settings" subtitle="The platform's own SMS account. It only sends subscription messages to company Admins." />
      {error && !data ? <ErrorBox message={error} onRetry={reload} /> : !data ? <Loading /> : (
        <>
          {!data.isConfigured && <Notice text="No SMS account is saved yet, so no SMS is sent. Emails are not affected." />}
          <Chips options={[["account", "Account"], ["messages", "Messages"], ["log", "SMS log"]]} value={tab} onChange={setTab} />
          {tab === "account" ? <SmsAccount data={data} setData={setData} reload={reload} /> : tab === "messages" ? <SmsMessages /> : <SmsLog />}
        </>
      )}
    </Screen>
  );
}
