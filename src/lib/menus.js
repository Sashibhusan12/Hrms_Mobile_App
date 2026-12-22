/**
 * The app shows exactly the menus the website shows for this role (Menu Permissions).
 * The list comes from the API (GET /Menu/get-menus); this file only arranges it the same way
 * as the website's sidebar (HrSystem_Repo/src/components/menuLayout.js) and decides,
 * for each page, whether the app has its own screen or opens the website page.
 */
import { router } from "expo-router";

export const HOME_PATH = "/app/dashboard";
export const SUPER_ADMIN_HOME = "/app/superadmin/dashboard";

const SECTIONS = [
  { label: "Overview", menus: ["Dashboard", "HR Dashboard"] },
  { label: "Platform", menus: ["Tenants", "Subscriptions", "Plans"] },
  { label: "People", menus: ["Employee Management", "Attendance", "Leave Management", "Payroll", "Reports"] },
  { label: "Workspace", menus: ["My Workspace", "HR Assistant", "AI Tools", "Announcements", "Chat", "Meetings"] },
  { label: "Administration", menus: ["My Subscription", "Organization Setup", "Masters", "Role Management", "Communication Settings", "System Settings", "Audit Logs", "Error Logs"] },
];

const PLATFORM_ONLY = ["/app/superadmin/email-settings", "/app/superadmin/sms-settings", "/app/superadmin/payment-settings", "/app/superadmin/subscriptions", "/app/superadmin/ai-settings"];
const COMPANY_ONLY = ["/app/settings/mail-server", "/app/settings/email-templates", "/app/settings/email-log", "/app/settings/communication", "/app/settings/sms", "/app/subscription", "/app/assistant", "/app/ai-tools"];
const SAME_AS_HOME = { 2: null, 3: "/app/hr/dashboard", 5: null };

export function normalizePath(path) {
  if (!path || path === "#") return null;
  if (path === "/app" || path.startsWith("/app/")) return path;
  return path.startsWith("/") ? `/app${path}` : `/app/${path}`;
}

/** Flat list from the API → tree of roots with children. */
export function buildTree(flat) {
  const map = {};
  (flat || []).forEach((m) => { map[m.menuId] = { ...m, path: normalizePath(m.path), children: [] }; });
  const roots = [];
  (flat || []).forEach((m) => {
    if (m.parentId && map[m.parentId]) map[m.parentId].children.push(map[m.menuId]);
    else roots.push(map[m.menuId]);
  });
  return roots;
}

function prune(roots, keep) {
  return roots.filter(keep).flatMap((m) => {
    const children = (m.children || []).filter(keep);
    return m.children?.length && !children.length ? [] : [{ ...m, children }];
  });
}

const key = (name) => (name || "").trim().toLowerCase();
const byId = (a, b) => a.menuId - b.menuId;

/** roots → [{ label, items }], the same sections and order as the website's sidebar. */
export function groupMenus(roots, role) {
  const r = String(role ?? "");
  let list = prune(roots || [], (m) => !(r === "1" ? COMPANY_ONLY : PLATFORM_ONLY).includes(m.path));
  if (r !== "1") {
    const same = r in SAME_AS_HOME ? SAME_AS_HOME[r] : "/app/ess/dashboard";
    list = prune(list, (m) => ![SUPER_ADMIN_HOME, HOME_PATH, same].includes(m.path));
  } else {
    list = prune(list, (m) => m.path !== SUPER_ADMIN_HOME);
  }
  const left = new Map(
    list.filter((m) => m.isActive !== false && m.menuName?.trim())
      .sort(byId)
      .map((m) => [m.menuId, { ...m, children: [...(m.children || [])].filter((c) => c.isActive !== false).sort(byId) }])
  );
  const groups = SECTIONS.map(({ label, menus }) => {
    const items = menus.flatMap((name) => [...left.values()].filter((m) => key(m.menuName) === key(name)));
    items.forEach((m) => left.delete(m.menuId));
    return { label, items };
  });
  groups.push({ label: "More", items: [...left.values()] });
  return groups.filter((g) => g.items.length > 0);
}

/** Every page path this person may open (menus and their children). */
export function allowedPaths(roots) {
  const set = new Set();
  const walk = (m) => { if (m.path) set.add(m.path.toLowerCase()); (m.children || []).forEach(walk); };
  (roots || []).forEach(walk);
  return set;
}

/**
 * Pages that have their own phone screen. Everything else opens the website page inside the app.
 * Keys are lower case website paths.
 */
const NATIVE = {
  "/app/dashboard": "/home",
  "/app/superadmin/dashboard": "/home",
  "/app/ess/dashboard": "/home",
  "/app/ess/attendance": "/my-attendance",
  "/app/ess/holidays": "/holidays",
  "/app/attendance/review": "/attendance-review",
  "/app/ess/leave": "/my-leave",
  "/app/ess/payslips": "/my-payslips",
  "/app/ess/profile": "/my-profile",
  "/app/ess/approvals": "/team",
  "/app/announcements": "/announcements",
  "/app/assistant": "/assistant",
  "/app/leave/requests": "/leave-requests",
  "/app/attendance/daily": "/daily-attendance",
  "/app/employeemaster": "/employees",
  "/app/chat": "/chat",
  "/app/meetings": "/meetings",
  "/app/ai-tools": "/ai-tools",
  "/app/payroll/structures": "/payroll/structures",
  "/app/payroll/runs": "/payroll/runs",
  "/app/reports": "/reports",
  "/app/reports/employees": "/reports/employees",
  "/app/reports/attendance": "/reports/attendance",
  "/app/reports/leave": "/reports/leave",
  "/app/reports/payroll": "/reports/payroll",
  "/app/attendance/register": "/hr/attendance-register",
  "/app/attendance/security": "/hr/attendance-security",
  "/app/leave/balances": "/hr/leave-balances",
  "/app/leave/encashment": "/hr/leave-encashment",
  "/app/settings/mail-server": "/settings/mail-server",
  "/app/settings/email-templates": "/settings/email-templates",
  "/app/settings/email-log": "/settings/email-log",
  "/app/settings/communication": "/settings/communication",
  "/app/settings/sms": "/settings/sms",
  "/app/subscription": "/subscription",
  "/app/superadmin/audit-logs": "/logs/audit",
  "/app/superadmin/error-logs": "/logs/errors",
  "/app/companyprofile": "/setup/company",
  "/app/branchmanagement": "/setup/branches",
  "/app/departmentmanagement": "/setup/departments",
  "/app/designationmanagement": "/setup/designations",
  "/app/employeecategories": "/setup/employee-categories",
  "/app/employmenttypes": "/setup/employment-types",
  "/app/shiftmanagement": "/setup/shifts",
  "/app/holidaycalendar": "/setup/holidays",
  "/app/leavetypes": "/setup/leave-types",
  "/app/attendancerules": "/setup/attendance-rules",
  "/app/salarycomponents": "/setup/salary-components",
  "/app/superadmin/user": "/users",
  "/app/superadmin/tenants": "/platform/tenants",
  "/app/superadmin/tenants/create": "/platform/tenants",
  "/app/plans": "/platform/plans",
  "/app/superadmin/plans/create": "/platform/plans?new=1",
  "/app/superadmin/subscriptions": "/platform/subscriptions",
  "/app/superadmin/roles": "/platform/roles",
  "/app/superadmin/menu-permissions": "/platform/permissions",
  "/app/superadmin/payment-settings": "/platform/payment-settings",
  "/app/superadmin/ai-settings": "/platform/ai-settings",
  "/app/superadmin/email-settings": "/platform/email-settings",
  "/app/superadmin/sms-settings": "/platform/sms-settings",
  "/app/profile": "/platform/profile",
  "/app/settings": "/platform/settings",
};

/** Screens added later register here (see registerNative). */
export function registerNative(map) { Object.assign(NATIVE, map); }

export function nativeRoute(path) {
  if (!path) return null;
  const p = path.split("?")[0].replace(/\/+$/, "").toLowerCase();
  if (NATIVE[p]) return NATIVE[p];
  const slip = p.match(/^\/app\/payroll\/payslips\/([0-9a-f-]+)$/i);
  if (slip) return `/payslip/${slip[1]}`;
  const run = p.match(/^\/app\/payroll\/runs\/([0-9a-f-]+)$/i);
  if (run) return `/payroll/runs/${run[1]}`;
  const exit = p.match(/^\/app\/employees\/([0-9a-f-]+)\/exit$/);
  if (exit) return `/employee/exit?employeeId=${exit[1]}`;
  const letter = p.match(/^\/app\/letters\/([0-9a-f-]+)$/);
  if (letter) return `/employee/letter?letterId=${letter[1]}`;
  return null;
}

/** Always opens the website page, even when the app has its own screen for it (for adding and editing). */
export function openWeb(path, title) {
  const p = normalizePath(path);
  if (p) router.push({ pathname: "/web", params: { path: p, title: title || "" } });
}

/** Opens a website path: the app's own screen when there is one, otherwise the website page. */
export function openPath(path, title) {
  const p = normalizePath(path);
  if (!p) return;
  const native = nativeRoute(p);
  if (native === "/home") return router.navigate("/home");
  if (native) return router.push(native);
  router.push({ pathname: "/web", params: { path: p, title: title || "" } });
}

/** Website icon names (lucide) → app icons (Ionicons). */
const ICONS = {
  home: "home", creditcard: "card", activity: "pulse", shield: "shield-checkmark", settings: "settings", filetext: "document-text",
  list: "list", pluscircle: "add-circle", clipboardlist: "clipboard", plus: "add", users: "people", lock: "lock-closed",
  mail: "mail", messagesquare: "chatbox", piechart: "pie-chart", clock: "time", calendar: "calendar", dollarsign: "cash",
  barchart2: "bar-chart", user: "person", clipboard: "clipboard", layers: "layers", bell: "megaphone", messagecircle: "chatbubbles",
  video: "videocam", server: "server", send: "send", sparkles: "sparkles", bot: "chatbubble-ellipses", building2: "business",
  database: "server", keyround: "key",
};
const NAME_ICONS = { tenants: "business", masters: "server", "menu permissions": "key", "face & location": "scan" };

export function menuIcon(m) {
  return NAME_ICONS[key(m.menuName)] || ICONS[key(m.icon).replace(/[^a-z0-9]/g, "")] || "ellipse";
}
