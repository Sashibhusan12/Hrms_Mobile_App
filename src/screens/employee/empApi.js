import { ApiError, del, get, post, put } from "../../lib/api";

/**
 * The same API calls as the website's Employee Master, Exit page and User List.
 * Some EmployeeMaster endpoints answer HTTP 200 with { success: false, message }: that is an error too.
 */
const check = (fallback) => (r) => {
  if (r && typeof r === "object" && !Array.isArray(r) && r.success === false) throw new ApiError(r.message || fallback, 200);
  return r;
};

/** GetById may return the employee directly or wrapped. */
const unwrapEmployee = (d) => {
  if (!d || typeof d !== "object") return null;
  if (d.employeeId || d.EmployeeId) return d;
  return unwrapEmployee(d.data) || unwrapEmployee(d.employee) || null;
};

/** The new employee's id from a create answer, whatever shape it has. */
export const newEmployeeId = (d) => {
  if (d === null || d === undefined) return null;
  if (typeof d === "number" || typeof d === "string") return d;
  if (typeof d === "object") {
    const direct = d.employeeId ?? d.EmployeeId ?? d.id ?? d.Id ?? null;
    if (direct !== null && direct !== undefined) return direct;
    if (d.data && typeof d.data === "object") return newEmployeeId(d.data);
  }
  return null;
};

const clean = (o) => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== "" && v !== null && v !== undefined));

export const employeeApi = {
  /** { pageNumber, pageSize, search, departmentId, status, joiningYear } → paged */
  search: (body) => post("/EmployeeMaster/GetEmployees", clean(body)).then(check("Could not load employees.")),
  getById: (id) => get(`/EmployeeMaster/GetEmployeeById/${id}`).then(check("Could not load employee.")).then(unwrapEmployee),
  /** → { code, options: [], continuesSeries } */
  suggestCode: () => get("/EmployeeMaster/SuggestEmployeeCode").then(check("Could not suggest an employee code.")),
  create: (body) => post("/EmployeeMaster/CreateEmployee", body).then(check("Could not create employee.")),
  update: (body) => put("/EmployeeMaster/UpdateEmployee", body).then(check("Could not update employee.")),
  remove: (id) => del(`/EmployeeMaster/DeleteEmployee/${id}`).then(check("Could not delete employee.")),
  /** { employeeId, roleId, password } */
  createLogin: (body) => post("/EmployeeMaster/CreateLogin", body).then(check("Could not create login.")),
  /** { employeeId, roleId } */
  changeLoginRole: (body) => put("/EmployeeMaster/ChangeLoginRole", body).then(check("Could not change the login role.")),
  /** Active employees for the reporting manager list. */
  lookup: () => get("/Lookups/employees", { activeOnly: true }).then((r) => (Array.isArray(r) ? r : [])),
};

/* ---- child records (address, bank, ...) ---- */
const DATE_FIELDS = ["fromDate", "toDate", "assignedDate", "returnDate", "expiryDate"];
const NUMBER_FIELDS = ["PassingYear", "Percentage", "CTC"];
const lowerFirst = (k) => k.charAt(0).toLowerCase() + k.slice(1);

const normalise = (item) => {
  const out = { ...item };
  DATE_FIELDS.forEach((k) => { if (typeof out[k] === "string") out[k] = out[k].substring(0, 10); });
  return out;
};

/** Empty → null, numbers as numbers. */
const subPayload = (payload) => {
  const out = {};
  Object.entries(payload).forEach(([k, v]) => {
    if (v === "" || v === undefined) out[k] = null;
    else if (NUMBER_FIELDS.includes(k)) out[k] = Number(v);
    else out[k] = v;
  });
  return out;
};

const sub = (plural, single, idField, label) => ({
  list: (employeeId) => get(`/EmployeeMaster/GetEmployee${plural}/${employeeId}`).then(check(`Could not load ${label}.`))
    .then((r) => (Array.isArray(r) ? r : r?.items || r?.data || []).map(normalise)),
  create: (payload) => { const b = subPayload(payload); delete b[idField]; return post(`/EmployeeMaster/CreateEmployee${single}`, b).then(check(`Could not add ${label}.`)); },
  update: (payload) => put(`/EmployeeMaster/UpdateEmployee${single}`, subPayload(payload)).then(check(`Could not update ${label}.`)),
  remove: (id) => del(`/EmployeeMaster/DeleteEmployee${single}/${id}`).then(check(`Could not remove ${label}.`)),
});

export const sectionApis = {
  address: sub("Addresses", "Address", "AddressId", "address"),
  bank: sub("BankDetails", "BankDetail", "BankId", "bank details"),
  emergency: sub("EmergencyContacts", "EmergencyContact", "EmergencyContactId", "emergency contact"),
  education: sub("Education", "Education", "EducationId", "education"),
  experience: sub("Experience", "Experience", "ExperienceId", "experience"),
  document: sub("Documents", "Document", "DocumentId", "document"),
  asset: sub("Assets", "Asset", "AssetId", "asset"),
};

/** A value from a record whether the server sent PascalCase or camelCase. */
export const readKey = (item, key) => item?.[key] ?? item?.[lowerFirst(key)] ?? item?.[key.toLowerCase()];

/** A list record (camelCase from the server) → form values keyed like the section fields. */
export const toFormRecord = (def, item) => {
  const out = {};
  def.fields.forEach((f) => {
    const v = readKey(item, f.name);
    out[f.name] = v === null || v === undefined ? "" : f.type === "date" ? String(v).substring(0, 10) : String(v);
  });
  return out;
};

/* ---- exit and letters ---- */
export const exitApi = {
  /** → { employee, companyName, exit | null, letters: [], lastSignatoryName, lastSignatoryTitle } */
  get: (employeeId) => get(`/EmployeeExit/${employeeId}`),
  /** { exitType, resignationDate, lastWorkingDay, reason } */
  save: (employeeId, body) => put(`/EmployeeExit/${employeeId}`, body),
  remove: (employeeId) => del(`/EmployeeExit/${employeeId}`),
  /** { letterType, issueDate, body, signatoryName, signatoryTitle } */
  issueLetter: (employeeId, body) => post(`/EmployeeExit/letters/${employeeId}`, body),
  withdrawLetter: (letterId) => del(`/EmployeeExit/letters/${letterId}`),
  letter: (letterId) => get(`/EmployeeExit/letters/${letterId}`),
};

/* ---- user list (SuperAdmin and Admin) ---- */
export const userApi = {
  /** SuperAdmin sees every company; Admin only their own. */
  list: ({ role, tenantId, ...q }) => {
    if (Number(role) !== 1 && !tenantId) return Promise.reject(new ApiError("Tenant ID is missing.", 0));
    const path = Number(role) === 1 ? "/LoginResistarion/users" : `/LoginResistarion/users/${tenantId}`;
    return get(path, clean(q)).then((r) => {
      if (Array.isArray(r)) return { data: r, totalRecords: r.length, totalPages: 1 };
      const data = r?.data || r?.items || [];
      const totalRecords = Number(r?.totalRecords ?? r?.totalCount ?? data.length) || 0;
      const size = Number(r?.pageSize) || q.pageSize || 20;
      return { data, totalRecords, totalPages: Number(r?.totalPages) || Math.max(1, Math.ceil(totalRecords / size)) };
    });
  },
  create: (body) => post("/LoginResistarion/create-user", body),
  update: (userId, body) => put(`/LoginResistarion/updateuserlist/${userId}`, body),
  roles: () => get("/Role/get-roles").then((r) => (Array.isArray(r) ? r : r?.data || [])),
  designations: () => get("/Role/get-designations").then((r) => (Array.isArray(r) ? r : r?.data || [])),
};
