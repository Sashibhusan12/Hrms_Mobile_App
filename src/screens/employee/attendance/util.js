import { useEffect, useRef, useState } from "react";
import { useSession } from "../../../lib/session";

/**
 * API times are company time without an offset ("2026-12-21T09:05:00").
 * We read the numbers as written, so the phone's time zone never shifts them.
 */
const PARTS = /^(\d{4})-(\d{2})-(\d{2})(?:[T ](\d{2}):(\d{2})(?::(\d{2}))?)?/;
const pad = (n) => String(n).padStart(2, "0");
const WD = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const MO = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** A Date whose wall-clock fields are the API's company time. */
export const wallDate = (v) => {
  const m = v ? PARTS.exec(String(v)) : null;
  return m ? new Date(+m[1], +m[2] - 1, +m[3], +(m[4] || 0), +(m[5] || 0), +(m[6] || 0)) : null;
};

/** "09:05" or "—". */
export const hhmm = (v) => {
  const m = v ? PARTS.exec(String(v)) : null;
  if (m && m[4] !== undefined) return `${m[4]}:${m[5]}`;
  if (v && /^\d{2}:\d{2}/.test(String(v))) return String(v).slice(0, 5);
  return "—";
};

export const isoDay = (v) => (v ? String(v).slice(0, 10) : "");
export const isoOf = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

/** "Mon, 21 Dec" */
export const dayLabel = (v) => {
  const d = wallDate(v);
  return d ? `${WD[d.getDay()]}, ${d.getDate()} ${MO[d.getMonth()]}` : "—";
};
/** "Mon, 21 Dec 2026" */
export const dayLabelYear = (v) => {
  const d = wallDate(v);
  return d ? `${dayLabel(v)} ${d.getFullYear()}` : "—";
};

export const addDays = (iso, n) => {
  const d = wallDate(iso);
  if (!d) return iso;
  d.setDate(d.getDate() + n);
  return isoOf(d);
};

/** "8h 05m" (under an hour: "25m"). */
export const hoursText = (mins) => {
  const m = Math.max(0, Math.round(Number(mins) || 0));
  const h = Math.floor(m / 60);
  return h ? `${h}h ${pad(m % 60)}m` : `${m}m`;
};

export const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/;

/** Day codes: label, soft background, strong colour (same as the approved demo). */
export const CODES = {
  P: ["Present", "#dff2e6", "#1e7b4c"],
  L: ["Late", "#fbf0da", "#8a5a0c"],
  HD: ["Half day", "#fbe7da", "#a2481a"],
  A: ["Absent", "#f8e4e1", "#a63a33"],
  LV: ["Leave", "#e1ecf8", "#2c66a8"],
  H: ["Holiday", "#ece5f7", "#6b4aa6"],
  WO: ["Weekly off", "#edf0ec", "#5f6b67"],
};

/** Status name from the API → [label, Badge tone]. */
export const DAY_STATUS = {
  Present: ["Present", "green"], Late: ["Late", "amber"], HalfDay: ["Half day", "amber"], Absent: ["Absent", "red"],
  Leave: ["On leave", "blue"], Holiday: ["Holiday", "blue"], WeeklyOff: ["Weekly off", "gray"], NotMarked: ["Not marked", "gray"],
  Pending: ["Waiting", "amber"], Approved: ["Approved", "green"], Rejected: ["Rejected", "red"], Cancelled: ["Cancelled", "gray"],
};
export const statusLook = (st) => DAY_STATUS[st] || [st || "—", "gray"];

/**
 * A clock that follows the server's company time (serverNow from my/today).
 * Until it arrives the phone clock is used. Ticks every `ms`.
 */
export function useServerClock(serverNow, ms = 1000) {
  const offset = useRef(0);
  const [, setTick] = useState(0);
  useEffect(() => {
    const server = wallDate(serverNow);
    offset.current = server ? server.getTime() - Date.now() : 0;
    setTick((t) => t + 1);
  }, [serverNow]);
  useEffect(() => {
    const t = setInterval(() => setTick((n) => n + 1), ms);
    return () => clearInterval(t);
  }, [ms]);
  return new Date(Date.now() + offset.current);
}

/** Minutes worked today, counting the open session up to `now`. */
export function liveMinutes(today, now) {
  if (!today) return 0;
  const start = wallDate(today.runningSince);
  const running = start ? Math.max(0, Math.floor((now - start) / 60000)) : 0;
  const total = (Number(today.workedMinutes) || 0) + running;
  const legacy = (today.sessions || []).length === 0 ? Number(today.workMinutes) || 0 : 0;
  return Math.max(total, legacy);
}

/** Seconds worked today, ticking while a session is open (for the live HH:MM:SS timer). */
export function liveSeconds(today, now) {
  if (!today) return 0;
  const start = wallDate(today.runningSince);
  const running = start ? Math.max(0, Math.floor((now - start) / 1000)) : 0;
  const total = (Number(today.workedMinutes) || 0) * 60 + running;
  const legacy = (today.sessions || []).length === 0 ? (Number(today.workMinutes) || 0) * 60 : 0;
  return Math.max(total, legacy);
}

/** 7265 → "02:01:05". */
export const clockText = (secs) => {
  const s = Math.max(0, Math.floor(secs));
  return `${pad(Math.floor(s / 3600))}:${pad(Math.floor((s % 3600) / 60))}:${pad(s % 60)}`;
};

/** UI hint only (the API does the real checks): HR roles 1-3, and managers (role 5) may review. */
export function useRoleFlags() {
  const { user } = useSession();
  const role = Number(user?.role);
  return { isHr: [1, 2, 3].includes(role), canReview: [1, 2, 3, 5].includes(role) };
}
