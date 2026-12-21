import React from "react";
import { Screen } from "../../src/components/ui";
import SmsPanel from "../../src/screens/settings/SmsPanel";
import { smsApi } from "../../src/screens/settings/shared";

const api = smsApi(false);

/** The company's own SMS account, like the website's SMS settings page. */
export default function SmsSettings() {
  return (
    <Screen>
      <SmsPanel api={api} />
    </Screen>
  );
}
