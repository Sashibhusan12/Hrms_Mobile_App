import { Directory, File, Paths } from "expo-file-system";
import * as Sharing from "expo-sharing";
import { ApiError, authHeaders, del, fileUrl, get, getServer, post, request } from "./api";
import { useSession } from "./session";

/**
 * Leave (attachments, comp-off) and profile calls for the employee screens.
 * Contracts: HRMS/docs/API_EMPLOYEE_LEAVE.md and API_EMPLOYEE_PROFILE.md.
 * The server checks the company, the person and the role on every call.
 */

/** Role helper: 4 Employee and 5 Manager use the employee bottom bar; 1–3 are HR / Admin / SuperAdmin. */
export function useRole() {
  const { user } = useSession();
  const role = Number(user?.role);
  return { role, isEmployee: role === 4 || role === 5, isManager: role === 5, isHr: role === 2 || role === 3 };
}

/** Photo URLs from the API start with "/api/…"; older photo paths may be full links or plain paths. */
export function photoSource(url) {
  if (!url) return null;
  const u = String(url);
  if (/^https?:\/\//i.test(u)) return { uri: u, headers: authHeaders() };
  return { uri: getServer() + (u.startsWith("/") ? u : `/${u}`), headers: authHeaders() };
}

const messageOf = (data, status) => {
  if (typeof data === "string" && data.trim() && data.length < 400) return data;
  if (data?.message) return data.message;
  if (Array.isArray(data?.errors) && data.errors.length) return String(data.errors[0]);
  if (status === 413) return "The file is too big.";
  if (status === 403) return "You don't have access to this.";
  return `Something went wrong (${status}).`;
};

/**
 * Like request() in api.js, but keeps the API's `errors[]` list and can send multipart forms.
 * A 401 is passed to api.js (one light call) so the usual "session ended" sign-out happens.
 */
async function send(method, path, { body, form, timeout = 60000 } = {}) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeout);
  let res;
  try {
    res = await fetch(`${getServer()}/api${path}`, {
      method,
      headers: { Accept: "application/json", ...(body !== undefined && { "Content-Type": "application/json" }), ...authHeaders() },
      body: form || (body !== undefined ? JSON.stringify(body) : undefined),
      signal: controller.signal,
    });
  } catch {
    throw new ApiError(controller.signal.aborted ? "The server took too long to answer. Please try again." : "Can't reach the server. Check your connection and try again.", 0);
  } finally {
    clearTimeout(timer);
  }
  const text = await res.text();
  let data = null;
  try { data = text ? JSON.parse(text) : null; } catch { data = text; }
  if (res.ok) return data;
  if (res.status === 401) {
    await request("GET", "/Ess/me").catch(() => {});
    throw new ApiError("Your session ended. Please sign in again.", 401);
  }
  const err = new ApiError(messageOf(data, res.status), res.status, data?.code);
  err.errors = Array.isArray(data?.errors) ? data.errors.map(String) : [];
  throw err;
}

/** The list of problems from an error: the API's errors[] or its one message. */
export const errorList = (e) => (e?.errors?.length ? e.errors : [e?.message || "Something went wrong. Try again."]);

const safeName = (n) => (n || "file").replace(/[\\/:*?"<>|]+/g, "_");

/** Downloads a file that needs the sign-in into the cache and opens the share box (open, save, send). */
async function openFile(path, name, mimeType) {
  const dir = new Directory(Paths.cache, "leave-files");
  if (!dir.exists) dir.create();
  const target = new File(dir, `${Date.now()}-${safeName(name)}`);
  const f = await File.downloadFileAsync(fileUrl(path), target, { headers: authHeaders() });
  await Sharing.shareAsync(f.uri, { mimeType: mimeType || undefined, dialogTitle: name });
}

// ── Leave ─────────────────────────────────────────────────────────────
export const LEAVE_FILE_TYPES = ["application/pdf", "image/jpeg", "image/png"];
export const LEAVE_FILE_MAX = 2 * 1024 * 1024;
export const LEAVE_FILE_COUNT = 3;

export const leaveApi = {
  types: () => get("/Lookups/masters").then((m) => m?.leaveTypes || []),
  balances: (year) => get("/Leave/my/balances", { year }),
  requests: (year) => get("/Leave/my/requests", { year }),
  calculateDays: (q) => get("/Leave/calculate-days", q),
  /** body: { leaveTypeId, fromDate, toDate, isHalfDay, halfDaySession: "First"|"Second", reason } */
  apply: (body) => post("/Leave/apply", body),
  cancel: (id) => post(`/Leave/requests/${id}/cancel`),

  attachments: (id) => get(`/Leave/requests/${id}/attachments`),
  /** file: { uri, name, mimeType } from the document picker. */
  upload: (id, file) => {
    const form = new FormData();
    form.append("file", { uri: file.uri, name: safeName(file.name), type: file.mimeType || "application/octet-stream" });
    return send("POST", `/Leave/requests/${id}/attachments`, { form });
  },
  openAttachment: (id, a) => openFile(`/Leave/requests/${id}/attachments/${a.attachmentId}`, a.fileName, a.contentType),
  deleteAttachment: (id, attachmentId) => del(`/Leave/requests/${id}/attachments/${attachmentId}`),

  /** body: { workedOn: "YYYY-MM-DD", days: 0.5 | 1, reason } */
  requestCompOff: (body) => post("/Leave/compoff", body),
  myCompOff: () => get("/Leave/my/compoff"),
  /** HR: all; managers: their direct reports. Paged { data, totalRecords, totalPages }. */
  compOffList: (q) => get("/Leave/compoff", q),
  approveCompOff: (id, remarks) => post(`/Leave/compoff/${id}/approve`, { remarks }),
  rejectCompOff: (id, remarks) => post(`/Leave/compoff/${id}/reject`, { remarks }),
};

// ── Profile ───────────────────────────────────────────────────────────
export const PHOTO_MAX = 2 * 1024 * 1024;

export const profileApi = {
  get: () => get("/Ess/profile"),
  /** Only the changed editable fields. Errors keep the API's errors[] (see errorList). */
  update: (body) => send("PUT", "/Ess/profile", { body }),
  /** A square JPG up to 2 MB. → { message, photoUrl, photoFromApi } */
  uploadPhoto: (uri) => {
    const form = new FormData();
    form.append("file", { uri, name: "photo.jpg", type: "image/jpeg" });
    return send("POST", "/Ess/profile/photo", { form });
  },
};
