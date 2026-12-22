import React from "react";
import Chats from "../chat/index";

/** Chat tab (Employee and Manager): the chat list, without a back button. Register with headerShown: false. */
export default function MessagesTab() {
  return <Chats inTab />;
}
