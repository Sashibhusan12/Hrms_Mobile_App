import React, { useEffect, useRef, useState } from "react";
import { Dialog } from "./ConfirmDialog";

/**
 * Branded alerts for the whole app. `Alert.alert(title, message, buttons, options)` works exactly like
 * React Native's, but shows the Staffique dialog. <AlertHost /> is mounted once in app/_layout.js;
 * alerts raised together are queued and shown one after another.
 */
let push = null;
const waiting = [];

export const Alert = {
  alert(title, message, buttons, options) {
    const item = { title, message, buttons, options };
    if (push) push(item);
    else waiting.push(item);
  },
};

/** Icon and colour from what the alert says. */
function look(title, message, buttons) {
  const text = `${title || ""} ${message || ""}`;
  const t = String(title || "");
  if (buttons.some((b) => b.style === "destructive")) {
    if (/sign out|log ?out/i.test(text)) return { tone: "danger", icon: "log-out-outline" };
    if (/delete|remove|discard/i.test(text)) return { tone: "danger", icon: "trash-outline" };
    if (/cancel|withdraw|reject|turn off|stop/i.test(t)) return { tone: "danger", icon: "close-circle-outline" };
    return { tone: "danger", icon: "warning-outline" };
  }
  if (/could ?n['’o]?t|can['’]?t |cannot|failed|error|not (allowed|available|work)|problem|wrong|invalid/i.test(t)) return { tone: "danger", icon: "alert-circle-outline" };
  if (t.trim().endsWith("?")) {
    if (/sign out|log ?out/i.test(t)) return { tone: "brand", icon: "log-out-outline" };
    if (/fingerprint/i.test(t)) return { tone: "brand", icon: "finger-print-outline" };
    return { tone: "brand", icon: "help-circle-outline" };
  }
  if (/saved|sent|done|ready|enrolled|approved|added|updated|created|deleted|removed|locked|turned|success|copied|submitted|cancelled|withdrawn|checked/i.test(t)) {
    return { tone: "success", icon: "checkmark-circle-outline" };
  }
  return { tone: "info", icon: "information-circle-outline" };
}

/** React Native buttons → dialog buttons: actions first (first one prominent), the cancel button last. */
function toButtons(list, close) {
  const src = list.length ? list : [{ text: "OK" }];
  if (src.length === 1) {
    const b = src[0];
    return [{ label: b.text || "OK", kind: b.style === "destructive" ? "danger" : "primary", onPress: () => close(b) }];
  }
  const actions = src.filter((b) => b.style !== "cancel");
  const cancels = src.filter((b) => b.style === "cancel");
  const out = actions.map((b, i) => ({
    label: b.text || "OK",
    kind: b.style === "destructive" ? "danger" : i === 0 ? "primary" : "secondary",
    onPress: () => close(b),
  }));
  // No button marked cancel: the last of two plain buttons reads as "No / Not now".
  if (!cancels.length && out.length === 2 && actions.every((b) => b.style !== "destructive")) {
    const [yes, no] = [actions[actions.length - 1], actions[0]];
    return [
      { label: yes.text || "OK", kind: "primary", onPress: () => close(yes) },
      { label: no.text || "Cancel", kind: "cancel", onPress: () => close(no) },
    ];
  }
  return [...out, ...cancels.map((b) => ({ label: b.text || "Cancel", kind: "cancel", onPress: () => close(b) }))];
}

export default function AlertHost() {
  const [queue, setQueue] = useState([]);
  const [visible, setVisible] = useState(false);
  const current = queue[0] || null;

  useEffect(() => {
    push = (item) => setQueue((q) => [...q, item]);
    waiting.splice(0).forEach(push);
    return () => { push = null; };
  }, []);

  // Open each alert exactly once, when it reaches the front of the queue (not again while it is closing).
  const openedFor = useRef(null);
  const closing = useRef(null);
  useEffect(() => {
    if (current && openedFor.current !== current) {
      openedFor.current = current;
      setVisible(true);
    }
  }, [current]);

  // Take the closed alert off the queue (once), so the next one can show.
  const next = (item) => {
    if (closing.current !== item) return;
    closing.current = null;
    setQueue((q) => (q[0] === item ? q.slice(1) : q));
  };

  if (!current) return null;
  const buttons = Array.isArray(current.buttons) ? current.buttons.filter(Boolean) : [];
  const { tone, icon } = look(current.title, current.message, buttons);

  const close = (b) => {
    if (closing.current === current || !visible) return; // a second tap while it closes
    const item = current;
    closing.current = item;
    setVisible(false);
    // After the close animation; the timer is a backstop in case the animation is interrupted.
    setTimeout(() => next(item), 400);
    try { b?.onPress?.(); } catch (e) { console.warn(e); }
  };
  const dismiss = () => {
    const cancel = buttons.find((b) => b.style === "cancel");
    if (cancel) close(cancel);
    else if (buttons.length <= 1) close(buttons[0]);
    else if (current.options?.cancelable) { close(null); current.options?.onDismiss?.(); }
  };

  return (
    <Dialog
      visible={visible}
      tone={tone}
      icon={icon}
      title={current.title}
      message={current.message}
      buttons={toButtons(buttons, close)}
      onDismiss={dismiss}
      onHidden={() => next(current)}
    />
  );
}
