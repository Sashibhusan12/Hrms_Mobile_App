/**
 * Attendance (sessions, history, corrections, HR review) and the employee's holidays.
 * Contract: HRMS/docs/API_EMPLOYEE_ATTENDANCE.md and API_EMPLOYEE_LEAVE.md (holidays).
 * The server checks the company, the person and the role on every call.
 */
import { Directory, File, Paths } from "expo-file-system";
import { authHeaders, fileUrl, get, post, request } from "./api";

/** Check-in / check-out bodies from the phone always say client "app". */
const punchBody = (body) => ({ ...body, client: "app" });

export const attendanceApi = {
  today: () => get("/Attendance/my/today"),
  settings: () => get("/Attendance/settings"),
  month: (year, month) => get("/Attendance/my/month", { year, month }),
  day: (date) => get(`/Attendance/my/day/${date}`),
  /** q: { from, to, status, page, pageSize } */
  history: (q) => get("/Attendance/my/history", q),
  checkIn: (body = {}) => post("/Attendance/my/check-in", punchBody(body), { timeout: 60000 }),
  checkOut: (body = {}) => post("/Attendance/my/check-out", punchBody(body), { timeout: 60000 }),

  myCorrections: (q) => get("/Attendance/my/corrections", q),
  createCorrection: (body) => post("/Attendance/my/corrections", body),
  cancelCorrection: (id) => post(`/Attendance/my/corrections/${id}/cancel`),

  corrections: (q) => get("/Attendance/corrections", q),
  approveCorrection: (id, remarks) => post(`/Attendance/corrections/${id}/approve`, { remarks: remarks || null }),
  rejectCorrection: (id, remarks) => post(`/Attendance/corrections/${id}/reject`, { remarks }),
  missed: (q) => get("/Attendance/missed", q),
  fixSession: (id, body) => post(`/Attendance/sessions/${id}/fix`, body),

  /** Downloads my/export as an .xlsx into the cache and returns the file's uri. */
  async exportExcel(from, to) {
    const dir = new Directory(Paths.cache, "attendance");
    if (!dir.exists) dir.create();
    const target = new File(dir, `attendance-${from}_${to}.xlsx`);
    if (target.exists) target.delete();
    const qs = `from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}`;
    try {
      const f = await File.downloadFileAsync(fileUrl(`/Attendance/my/export?${qs}`), target, { headers: authHeaders() });
      return f.uri;
    } catch (e) {
      // The download error has only the status code. Ask again to get the API's own message.
      await request("GET", "/Attendance/my/export", { query: { from, to } });
      throw e;
    }
  },
};

export const holidayApi = {
  /** { year, today, items: [...], next } */
  my: (year) => get("/Holidaycalendar/my", { year }),
};
