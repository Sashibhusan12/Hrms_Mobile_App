const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const FULL_MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

/** The server sends dates like 2026-12-21T00:00:00 (company time, no zone). Read the date part as written. */
export const dateOnly = (s) => (s ? String(s).slice(0, 10) : "");
export const toIso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
export const fromIso = (s) => { const [y, m, d] = dateOnly(s).split("-").map(Number); return new Date(y, m - 1, d); };

export function formatDate(s) {
  if (!s) return "—";
  const [y, m, d] = dateOnly(s).split("-").map(Number);
  return `${d} ${MONTHS[m - 1]} ${y}`;
}

export const formatRange = (a, b) => (dateOnly(a) === dateOnly(b) ? formatDate(a) : `${formatDate(a)} to ${formatDate(b)}`);
export const monthName = (year, month) => `${FULL_MONTHS[month - 1]} ${year}`;

/** "2026-12-21T09:42:10" → "09:42". Times are company time, as on the website. */
export const formatTime = (s) => (s ? String(s).slice(11, 16) : "—");

export function formatMinutes(min) {
  if (!min) return "0h 0m";
  return `${Math.floor(min / 60)}h ${min % 60}m`;
}

export function money(v) {
  const n = Number(v || 0);
  return "₹" + n.toLocaleString("en-IN", { minimumFractionDigits: n % 1 ? 2 : 0, maximumFractionDigits: 2 });
}

export const plural = (n, word) => `${Number(n)} ${word}${Number(n) === 1 ? "" : "s"}`;

export const STATUS = {
  Present: ["Present", "green"], Late: ["Late", "amber"], HalfDay: ["Half day", "amber"], Absent: ["Absent", "red"],
  Leave: ["On leave", "blue"], Holiday: ["Holiday", "blue"], WeeklyOff: ["Weekly off", "gray"], NotMarked: ["Not marked", "gray"],
  Pending: ["Waiting", "amber"], Approved: ["Approved", "green"], Rejected: ["Rejected", "red"], Cancelled: ["Cancelled", "gray"],
};

export function distanceMeters(lat1, lng1, lat2, lng2) {
  const R = 6371000, rad = (d) => (d * Math.PI) / 180;
  const a = Math.sin(rad(lat2 - lat1) / 2) ** 2 + Math.cos(rad(lat1)) * Math.cos(rad(lat2)) * Math.sin(rad(lng2 - lng1) / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(a)));
}
export const formatDistance = (m) => (m == null ? "—" : m >= 1000 ? `${(m / 1000).toFixed(1)} km` : `${Math.round(m)} m`);
