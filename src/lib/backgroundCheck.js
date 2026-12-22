import * as SecureStore from "expo-secure-store";

/**
 * "Seen" marks: the newest notification and chat times the open app has already shown, kept on
 * the phone. NotifyHost moves them forward.
 *
 * The 15-minute background check (expo-background-task) was taken out: its native part made the
 * app crash ("Staffique keeps stopping") on a real phone. Alerts for a closed app come from
 * Firebase push (src/lib/push.js) once Firebase is set up.
 */
const MARK = "hr.bgSeen";

const readMarks = async () => {
  try { return JSON.parse((await SecureStore.getItemAsync(MARK)) || "null"); } catch { return null; }
};
const later = (a, b) => (!a ? b : !b ? a : a > b ? a : b);

let chain = Promise.resolve(); // one update at a time, so two at once never undo each other
export function markSeen({ notesAt, chatsAt }) {
  chain = chain.then(async () => {
    const m = (await readMarks()) || {};
    const next = { notesAt: later(m.notesAt, notesAt), chatsAt: later(m.chatsAt, chatsAt) };
    if (next.notesAt !== m.notesAt || next.chatsAt !== m.chatsAt) await SecureStore.setItemAsync(MARK, JSON.stringify(next));
  }).catch(() => {});
  return chain;
}

export const newestOf = (list, field) => list.reduce((a, x) => later(a, x?.[field] || ""), "");

/** Kept so callers need no change; there is no background job any more. */
export async function startBackgroundCheck() {}

/** Sign-out: forget the marks. */
export async function stopBackgroundCheck() {
  try { await SecureStore.deleteItemAsync(MARK); } catch { /* nothing to forget */ }
}
