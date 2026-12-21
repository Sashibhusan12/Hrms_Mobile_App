/**
 * The website's Employee Master option lists, sections and checks
 * (HrSystem_Repo/src/pages/hr/employee-master/constants and utils/employee.js).
 */
export const GENDER_OPTIONS = ["Male", "Female", "Other"];
export const STATUS_OPTIONS = ["Active", "On Leave", "Notice Period", "Relieved", "Terminated"];
export const STATUS_TONE = { Active: "green", "On Leave": "blue", "Notice Period": "amber", Relieved: "red", Terminated: "red" };
export const ADDRESS_TYPE_OPTIONS = ["Current", "Permanent", "Other"];
export const DOCUMENT_TYPE_OPTIONS = ["Aadhaar", "PAN", "Passport", "Driving License", "Voter ID", "Other"];
export const ASSET_STATUS_OPTIONS = ["Assigned", "Returned", "Damaged", "Lost"];

export const LOGIN_ROLE_OPTIONS = [["4", "Employee"], ["5", "Manager"], ["3", "HR"]];
export const LOGIN_ROLE_NAMES = { 1: "Super Admin", 2: "Admin", 3: "HR", 4: "Employee", 5: "Manager" };
export const ROLE_HELP = {
  4: "Own attendance, leave and payslips.",
  5: "Everything an employee has, plus approving their team's leave.",
  3: "Full HR access: employees, attendance, leave, payroll and reports.",
};

export const COUNTRY_OPTIONS = ["India", "United States", "United Kingdom", "United Arab Emirates", "Australia"];
export const STATES_BY_COUNTRY = {
  India: ["Karnataka", "West Bengal", "Maharashtra", "Delhi", "Tamil Nadu", "Telangana", "Odisha", "Gujarat"],
  "United States": ["California", "New York", "Texas", "Illinois", "Washington"],
  "United Kingdom": ["England", "Scotland", "Wales", "Northern Ireland"],
  "United Arab Emirates": ["Dubai", "Abu Dhabi", "Sharjah"],
  Australia: ["New South Wales", "Victoria", "Queensland", "Western Australia"],
};
export const CITIES_BY_STATE = {
  Karnataka: ["Bengaluru", "Mysuru", "Mangaluru", "Hubballi"],
  "West Bengal": ["Kolkata", "Howrah", "Durgapur", "Siliguri"],
  Maharashtra: ["Mumbai", "Pune", "Nagpur", "Nashik"],
  Delhi: ["New Delhi", "Dwarka", "Rohini"],
  "Tamil Nadu": ["Chennai", "Coimbatore", "Madurai"],
  Telangana: ["Hyderabad", "Warangal"],
  Odisha: ["Bhubaneswar", "Cuttack", "Rourkela"],
  Gujarat: ["Ahmedabad", "Surat", "Vadodara"],
  California: ["Los Angeles", "San Francisco", "San Diego"],
  "New York": ["New York City", "Buffalo", "Albany"],
  Texas: ["Houston", "Austin", "Dallas"],
  Illinois: ["Chicago", "Springfield"],
  Washington: ["Seattle", "Spokane"],
  England: ["London", "Manchester", "Birmingham"],
  Scotland: ["Edinburgh", "Glasgow"],
  Wales: ["Cardiff", "Swansea"],
  "Northern Ireland": ["Belfast"],
  Dubai: ["Dubai City"],
  "Abu Dhabi": ["Abu Dhabi City"],
  Sharjah: ["Sharjah City"],
  "New South Wales": ["Sydney", "Newcastle"],
  Victoria: ["Melbourne", "Geelong"],
  Queensland: ["Brisbane", "Gold Coast"],
  "Western Australia": ["Perth"],
};

const thisYear = new Date().getFullYear();
export const YEAR_OPTIONS = Array.from({ length: 12 }, (_, i) => String(thisYear - i));

export const TAB_ORDER = ["personal", "address", "bank", "emergency", "education", "experience", "document", "asset"];
export const TAB_LABELS = { personal: "Personal", address: "Address", bank: "Bank", emergency: "Emergency", education: "Education", experience: "Experience", document: "Documents", asset: "Assets" };
export const TAB_ICONS = { personal: "person", address: "location", bank: "card", emergency: "medkit", education: "school", experience: "briefcase", document: "document-text", asset: "laptop" };

const EMAIL_RE = /^\S+@\S+\.\S+$/;
const PHONE_RE = /^[0-9+\-\s]{6,20}$/;
const dateOrder = (from, to, toKey, message) => (from && to && to < from ? { [toKey]: message } : {});

/** One entry per child table: fields for the form, a title and a line for the list. */
export const SECTION_DEFS = {
  address: {
    label: "Address", idField: "AddressId", emptyText: "No addresses added yet",
    title: (r) => r.AddressType, line: (r) => [r.Address1, r.Address2, r.City, r.State, r.Pincode, r.Country].filter(Boolean).join(", "),
    fields: [
      { name: "AddressType", label: "Address type", type: "select", options: ADDRESS_TYPE_OPTIONS, required: true },
      { name: "Address1", label: "Address line 1", maxLength: 200, required: true },
      { name: "Address2", label: "Address line 2", maxLength: 200 },
      { name: "Country", label: "Country", type: "select", options: COUNTRY_OPTIONS, required: true, resetOn: ["State", "City"] },
      { name: "State", label: "State", type: "select", optionsFn: (f) => STATES_BY_COUNTRY[f.Country] || [], disabledIf: (f) => !f.Country, disabledText: "Select country first", required: true, resetOn: ["City"] },
      { name: "City", label: "City", type: "select", optionsFn: (f) => CITIES_BY_STATE[f.State] || [], disabledIf: (f) => !f.State, disabledText: "Select state first", required: true },
      { name: "Pincode", label: "Pincode", maxLength: 20, keyboard: "number-pad" },
    ],
  },
  bank: {
    label: "Bank details", idField: "BankId", emptyText: "No bank accounts added yet",
    title: (r) => r.BankName, line: (r) => [r.AccountHolder, r.AccountNumber, r.IFSC, r.UPI].filter(Boolean).join(" · "),
    validate: (f) => (f.IFSC && !/^[A-Za-z]{4}0[A-Za-z0-9]{6}$/.test(f.IFSC) ? { IFSC: "Enter a valid 11-character IFSC (e.g. SBIN0001234)" } : {}),
    fields: [
      { name: "BankName", label: "Bank name", maxLength: 150, required: true },
      { name: "BranchName", label: "Branch name", maxLength: 150 },
      { name: "AccountHolder", label: "Account holder name", maxLength: 150, required: true },
      { name: "AccountNumber", label: "Account number", maxLength: 50, required: true, keyboard: "number-pad" },
      { name: "IFSC", label: "IFSC code", maxLength: 20, required: true, caps: true },
      { name: "UPI", label: "UPI ID", maxLength: 100 },
    ],
  },
  emergency: {
    label: "Emergency contact", idField: "EmergencyContactId", emptyText: "No emergency contacts added yet",
    title: (r) => r.ContactName, line: (r) => [r.Relationship, r.Mobile, r.Email].filter(Boolean).join(" · "),
    validate: (f) => ({
      ...(f.Email && !EMAIL_RE.test(f.Email) ? { Email: "Enter a valid email" } : {}),
      ...(f.Mobile && !PHONE_RE.test(f.Mobile) ? { Mobile: "Enter a valid phone number" } : {}),
    }),
    fields: [
      { name: "ContactName", label: "Contact name", maxLength: 150, required: true },
      { name: "Relationship", label: "Relationship", maxLength: 100, required: true },
      { name: "Mobile", label: "Mobile", maxLength: 20, required: true, keyboard: "phone-pad" },
      { name: "Email", label: "Email", maxLength: 150, keyboard: "email-address" },
    ],
  },
  education: {
    label: "Education", idField: "EducationId", emptyText: "No education records added yet",
    title: (r) => r.Qualification, line: (r) => [r.Institute, r.University, r.PassingYear, r.Percentage != null && r.Percentage !== "" ? `${r.Percentage}%` : ""].filter(Boolean).join(" · "),
    validate: (f) => ({
      ...(f.PassingYear !== undefined && f.PassingYear !== "" && (Number(f.PassingYear) < 1950 || Number(f.PassingYear) > 2100) ? { PassingYear: "Enter a year between 1950 and 2100" } : {}),
      ...(f.Percentage !== undefined && f.Percentage !== "" && (Number(f.Percentage) < 0 || Number(f.Percentage) > 100) ? { Percentage: "Enter a value between 0 and 100" } : {}),
    }),
    fields: [
      { name: "Qualification", label: "Qualification", maxLength: 150, required: true },
      { name: "Institute", label: "Institute", maxLength: 200, required: true },
      { name: "University", label: "University / board", maxLength: 200 },
      { name: "PassingYear", label: "Passing year", type: "number", keyboard: "number-pad" },
      { name: "Percentage", label: "Percentage / CGPA", type: "number", keyboard: "decimal-pad" },
    ],
  },
  experience: {
    label: "Experience", idField: "ExperienceId", emptyText: "No prior experience added yet",
    title: (r) => r.CompanyName, line: (r) => [r.Designation, [r.FromDate, r.ToDate || "now"].filter(Boolean).join(" to "), r.CTC ? `CTC ${r.CTC}` : ""].filter(Boolean).join(" · "),
    validate: (f) => ({
      ...dateOrder(f.FromDate, f.ToDate, "ToDate", "To date cannot be before from date"),
      ...(f.CTC !== undefined && f.CTC !== "" && Number(f.CTC) < 0 ? { CTC: "CTC cannot be negative" } : {}),
    }),
    fields: [
      { name: "CompanyName", label: "Company name", maxLength: 200, required: true },
      { name: "Designation", label: "Designation", maxLength: 150, required: true },
      { name: "FromDate", label: "From date", type: "date", required: true },
      { name: "ToDate", label: "To date", type: "date" },
      { name: "CTC", label: "Last drawn CTC (annual)", type: "number", keyboard: "decimal-pad" },
    ],
  },
  document: {
    label: "Documents", idField: "DocumentId", emptyText: "No documents recorded yet",
    title: (r) => r.DocumentType, line: (r) => [r.DocumentNumber, r.ExpiryDate ? `Expires ${r.ExpiryDate}` : "", r.FilePath].filter(Boolean).join(" · "),
    fields: [
      { name: "DocumentType", label: "Document type", type: "select", options: DOCUMENT_TYPE_OPTIONS, required: true },
      { name: "DocumentNumber", label: "Document number", maxLength: 100, required: true },
      { name: "ExpiryDate", label: "Expiry date", type: "date" },
      { name: "FilePath", label: "File reference", maxLength: 500, placeholder: "Path or link to the stored copy" },
    ],
  },
  asset: {
    label: "Assets", idField: "AssetId", emptyText: "No assets assigned yet",
    title: (r) => r.AssetName, line: (r) => [r.AssetCode, r.AssignedDate ? `Assigned ${r.AssignedDate}` : "", r.ReturnDate ? `Returned ${r.ReturnDate}` : "", r.Status].filter(Boolean).join(" · "),
    validate: (f) => dateOrder(f.AssignedDate, f.ReturnDate, "ReturnDate", "Return date cannot be before assigned date"),
    fields: [
      { name: "AssetName", label: "Asset name", maxLength: 150, required: true },
      { name: "AssetCode", label: "Asset code", maxLength: 100, required: true },
      { name: "AssignedDate", label: "Assigned date", type: "date", required: true },
      { name: "ReturnDate", label: "Return date", type: "date" },
      { name: "Status", label: "Status", type: "select", options: ASSET_STATUS_OPTIONS, required: true },
    ],
  },
};

/* ---- personal details (the employee record itself) ---- */
export const INITIAL_FORM = {
  EmployeeId: null, EmployeeCode: "", FirstName: "", MiddleName: "", LastName: "", Gender: "Male", DOB: "",
  Mobile: "", OfficialEmail: "", PersonalEmail: "", BranchId: "", DepartmentId: "", DesignationId: "", CategoryId: "",
  EmploymentTypeId: "", ShiftId: "", AttendanceRuleId: "", ReportingManagerId: "", JoiningDate: "", ConfirmationDate: "",
  Status: "Active", PhotoPath: "", IsActive: true, HasLogin: false,
};

export const fullName = (e) => e?.fullName || [e?.firstName, e?.middleName, e?.lastName].filter(Boolean).join(" ");
const d10 = (v) => (typeof v === "string" && v.length >= 10 ? v.substring(0, 10) : "");
const str = (v) => (v === null || v === undefined ? "" : String(v));
const orNull = (v) => (v === "" || v === undefined ? null : v);

export const formFromEmployee = (e) => ({
  EmployeeId: e.employeeId ?? e.EmployeeId ?? e.id ?? null,
  EmployeeCode: e.employeeCode || "", FirstName: e.firstName || "", MiddleName: e.middleName || "", LastName: e.lastName || "",
  Gender: e.gender || "Male", DOB: d10(e.dob), Mobile: e.mobile || "", OfficialEmail: e.officialEmail || "", PersonalEmail: e.personalEmail || "",
  BranchId: str(e.branchId), DepartmentId: str(e.departmentId), DesignationId: str(e.designationId), CategoryId: str(e.categoryId),
  EmploymentTypeId: str(e.employmentTypeId), ShiftId: str(e.shiftId), AttendanceRuleId: str(e.attendanceRuleId), ReportingManagerId: str(e.reportingManagerId),
  JoiningDate: d10(e.joiningDate), ConfirmationDate: d10(e.confirmationDate), Status: e.status || "Active", PhotoPath: e.photoPath || "",
  IsActive: e.isActive !== false, HasLogin: !!e.hasLogin,
});

export const employeePayload = (f) => ({
  ...(f.EmployeeId ? { employeeId: f.EmployeeId } : {}),
  employeeCode: f.EmployeeCode.trim(), firstName: f.FirstName.trim(), middleName: orNull(f.MiddleName.trim()), lastName: f.LastName.trim(),
  gender: f.Gender, dob: orNull(f.DOB), mobile: f.Mobile.trim(), officialEmail: orNull(f.OfficialEmail.trim()), personalEmail: orNull(f.PersonalEmail.trim()),
  branchId: orNull(f.BranchId), departmentId: orNull(f.DepartmentId), designationId: orNull(f.DesignationId), categoryId: orNull(f.CategoryId),
  employmentTypeId: orNull(f.EmploymentTypeId), shiftId: orNull(f.ShiftId), attendanceRuleId: orNull(f.AttendanceRuleId), reportingManagerId: orNull(f.ReportingManagerId),
  joiningDate: orNull(f.JoiningDate), confirmationDate: orNull(f.ConfirmationDate), status: f.Status, photoPath: orNull(f.PhotoPath.trim()), isActive: f.IsActive,
});

const todayIso = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};

export function validateEmployee(f) {
  const e = {};
  if (!f.EmployeeCode.trim()) e.EmployeeCode = "Employee code is required";
  else if (f.EmployeeCode.trim().length > 20) e.EmployeeCode = "Employee code can be at most 20 characters";
  if (!f.FirstName.trim()) e.FirstName = "First name is required";
  if (!f.LastName.trim()) e.LastName = "Last name is required";
  if (!f.Mobile.trim()) e.Mobile = "Mobile number is required";
  else if (!PHONE_RE.test(f.Mobile.trim())) e.Mobile = "Enter a valid mobile number";
  if (!f.JoiningDate) e.JoiningDate = "Joining date is required";
  if (f.DOB && f.DOB >= todayIso()) e.DOB = "Date of birth must be in the past";
  if (f.ConfirmationDate && f.JoiningDate && f.ConfirmationDate < f.JoiningDate) e.ConfirmationDate = "Confirmation date cannot be before joining date";
  if (f.OfficialEmail && !EMAIL_RE.test(f.OfficialEmail.trim())) e.OfficialEmail = "Enter a valid email";
  if (f.PersonalEmail && !EMAIL_RE.test(f.PersonalEmail.trim())) e.PersonalEmail = "Enter a valid email";
  if (f.PhotoPath && f.PhotoPath.length > 300) e.PhotoPath = "Photo link can be at most 300 characters";
  if (f.ReportingManagerId && String(f.ReportingManagerId) === String(f.EmployeeId)) e.ReportingManagerId = "An employee cannot report to themselves";
  return e;
}

/* Cascading master lists: branch → department → designation, shift → attendance rule. */
const same = (a, b) => String(a ?? "").toLowerCase() === String(b ?? "").toLowerCase();
export const filterDepartments = (m, branchId) => (m.departments || []).filter((d) => !branchId || !d.branchId || same(d.branchId, branchId));
export const filterDesignations = (m, departmentId) => (m.designations || []).filter((d) => !departmentId || !d.departmentId || same(d.departmentId, departmentId));
export const filterRules = (m, shiftId) => (m.attendanceRules || []).filter((r) => !shiftId || !r.shiftId || same(r.shiftId, shiftId));
export const idInList = (list, id) => !id || list.some((x) => same(x.id, id));
export const nameOf = (list, id) => (list || []).find((x) => same(x.id, id))?.name || "";

export const initials = (name) => (name || "?").split(" ").filter(Boolean).map((w) => w[0]).slice(0, 2).join("").toUpperCase();
export const isPhotoUrl = (p) => !!p && /^https?:/i.test(p);
