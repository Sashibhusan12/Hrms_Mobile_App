import React from "react";
import { useLocalSearchParams } from "expo-router";
import { Screen } from "../../src/components/ui";
import { TemplateEditor } from "../../src/screens/settings/Templates";
import { mailApi } from "../../src/screens/settings/shared";

/** Edit one automatic email, with a live preview. Params: key, platform ("1" for the SuperAdmin's emails). */
export default function EmailTemplate() {
  const { key, platform } = useLocalSearchParams();
  return (
    <Screen>
      <TemplateEditor api={mailApi(platform === "1")} eventKey={String(key || "")} />
    </Screen>
  );
}
