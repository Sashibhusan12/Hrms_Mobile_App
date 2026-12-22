/**
 * Whether the app lock (fingerprint screen) is covering the app right now.
 * AppLock sets it; NotifyHost reads it so no alert shows on top of the lock screen.
 */
let locked = false;
const subs = new Set();

export const isLocked = () => locked;

export function setLocked(v) {
  if (locked === !!v) return;
  locked = !!v;
  subs.forEach((f) => f(locked));
}

export function onLockChange(f) {
  subs.add(f);
  return () => subs.delete(f);
}
