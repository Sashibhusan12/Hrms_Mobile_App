/**
 * Talks to the HRMS API. The same endpoints as the website, with the token from the saved sign-in.
 * The server checks the company, the person and the role on every request.
 */
export const DEFAULT_SERVER = "http://192.168.1.153:5037";

let server = DEFAULT_SERVER;
let token = null;
let onExpired = null;

export const setServer = (url) => { server = cleanServer(url) || DEFAULT_SERVER; };
export const getServer = () => server;
/** For files and pictures that need the sign-in (chat attachments). */
export const authHeaders = () => (token ? { Authorization: `Bearer ${token}` } : {});
export const fileUrl = (path) => `${server}/api${path}`;
export const setToken = (t) => { token = t; };
export const setOnExpired = (fn) => { onExpired = fn; };

/** "192.168.1.5:5037" → "http://192.168.1.5:5037"; trailing slashes and "/api" are removed. */
export function cleanServer(url) {
  let u = (url || "").trim().replace(/\/+$/, "").replace(/\/api$/i, "");
  if (!u) return "";
  if (!/^https?:\/\//i.test(u)) u = "http://" + u;
  return u;
}

export class ApiError extends Error {
  constructor(message, status, code) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

const messageFrom = (data, fallback) => {
  if (typeof data === "string" && data.trim() && data.length < 400) return data;
  if (data?.message) return data.message;
  if (data?.errors) {
    const first = Object.values(data.errors).flat()[0];
    if (first) return first;
  }
  return data?.title || fallback;
};

export async function request(method, path, { query, body, timeout = 30000, base } = {}) {
  const qs = query ? "?" + Object.entries(query).filter(([, v]) => v !== undefined && v !== null && v !== "").map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(v)}`).join("&") : "";
  const root = base || server;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeout);
  let res;
  try {
    res = await fetch(`${root}/api${path}${qs}`, {
      method,
      headers: { Accept: "application/json", ...(body !== undefined && { "Content-Type": "application/json" }), ...(token && { Authorization: `Bearer ${token}` }) },
      body: body !== undefined ? JSON.stringify(body) : undefined,
      signal: controller.signal,
    });
  } catch (e) {
    throw new ApiError(
      controller.signal.aborted
        ? "The server took too long to answer. Please try again."
        : `Can't reach the server at ${root}. Check that this phone is on the same Wi-Fi as the server and that the HRMS API is running.`,
      0
    );
  } finally {
    clearTimeout(timer);
  }

  const text = await res.text();
  let data = null;
  try { data = text ? JSON.parse(text) : null; } catch { data = text; }
  if (res.ok) return data;

  if (res.status === 401 && token) {
    onExpired?.();
    throw new ApiError("Your session has ended. Please sign in again.", 401);
  }
  const err = new ApiError(messageFrom(data, res.status === 403 ? "You don't have access to this." : `Something went wrong (${res.status}).`), res.status, data?.code);
  // Sign-in lock (423) and too many tries (429): the login screen shows a countdown from these.
  err.lockedUntil = data?.lockedUntil;
  err.retryAfter = Number(res.headers.get("Retry-After")) || undefined;
  throw err;
}

export const get = (path, query, opts) => request("GET", path, { query, ...opts });
export const post = (path, body = {}, opts) => request("POST", path, { body, ...opts });
export const put = (path, body = {}, opts) => request("PUT", path, { body, ...opts });
export const del = (path, query, opts) => request("DELETE", path, { query, ...opts });

/** True when an HRMS API answers at this address. Any answer counts, even "please sign in". */
export async function ping(base) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 10000);
  try {
    const res = await fetch(`${base}/api/Ess/me`, { signal: controller.signal });
    return res.status === 401 || res.ok;
  } catch {
    return false;
  } finally {
    clearTimeout(timer);
  }
}

export const api = {
  login: (email, password, base) => request("POST", "/LoginResistarion/login", { body: { email, password }, base }),
  sendOtp: (email) => request("POST", "/LoginResistarion/send-otp", { body: { email } }),
  verifyOtp: (email, otp) => request("POST", "/LoginResistarion/verify-otp", { body: { email, otp } }),
  forgotPassword: (email) => request("POST", "/LoginResistarion/forgot-password", { body: { email } }),
  menus: () => get("/Menu/get-menus"),
  me: () => get("/Ess/me"),
  dashboard: () => get("/Ess/dashboard"),
  team: () => get("/Ess/team"),
  today: () => get("/Attendance/my/today"),
  month: (year, month) => get("/Attendance/my/month", { year, month }),
  checkIn: (body) => post("/Attendance/my/check-in", body, { timeout: 60000 }),
  checkOut: (body) => post("/Attendance/my/check-out", body, { timeout: 60000 }),
  enrollFace: (body) => post("/Attendance/my/face", body, { timeout: 60000 }),
  masters: () => get("/Lookups/masters"),
  balances: (year) => get("/Leave/my/balances", { year }),
  requests: (year) => get("/Leave/my/requests", { year }),
  calculateDays: (q) => get("/Leave/calculate-days", q),
  applyLeave: (body) => post("/Leave/apply", body),
  cancelLeave: (id) => post(`/Leave/requests/${id}/cancel`),
  teamRequests: (q) => get("/Leave/team-requests", q),
  approveLeave: (id, remarks) => post(`/Leave/requests/${id}/approve`, { remarks }),
  rejectLeave: (id, remarks) => post(`/Leave/requests/${id}/reject`, { remarks }),
  payslips: () => get("/Payroll/my/payslips"),
  payslip: (id) => get(`/Payroll/payslips/${id}`),
  notifications: (take = 40) => get("/Notifications", { take }),
  unreadCount: () => get("/Notifications/unread-count"),
  markRead: (id) => post(`/Notifications/${id}/read`),
  markAllRead: () => post("/Notifications/read-all"),
  announcements: () => get("/Announcements"),
  aiStatus: () => get("/Ai/status"),
  aiChat: (messages) => post("/Ai/chat", { messages }, { timeout: 120000 }),
};
