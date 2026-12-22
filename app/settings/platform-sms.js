import React from "react";
import { Redirect } from "expo-router";
import { useSession } from "../../src/lib/session";
import { Screen } from "../../src/components/ui";
import SmsPanel from "../../src/screens/settings/SmsPanel";
import { smsApi } from "../../src/screens/settings/shared";

const api = smsApi(true);

/** SuperAdmin: the platform's own SMS account. Others go to their company's SMS settings, like the website. */
export default function PlatformSms() {
  const { user } = useSession();
  if (Number(user?.role) !== 1) return <Redirect href="/settings/sms" />;
  return (
    <Screen>
      <SmsPanel api={api} platform />
    </Screen>
  );
}
