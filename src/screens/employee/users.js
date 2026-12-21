/** User List helpers, the same as the website's User.jsx (PascalCase or camelCase from the API). */
export const normalizeUser = (u) => ({
  userId: u.userId ?? u.UserId,
  tenantId: u.tenantId ?? u.TenantId,
  firstName: u.firstName ?? u.FirstName ?? "",
  lastName: u.lastName ?? u.LastName ?? "",
  email: u.email ?? u.Email ?? "",
  phoneNumber: u.phoneNumber ?? u.PhoneNumber ?? "",
  designationId: u.designationId ?? u.DesignationId ?? "",
  designationName: u.designationName ?? u.DesignationName ?? "",
  location: u.location ?? u.Location ?? "",
  joinDate: u.joinDate ?? u.JoinDate ?? "",
  roleId: u.roleId ?? u.RoleId ?? "",
  roleName: u.roleName ?? u.RoleName ?? "",
  isActive: u.isActive ?? u.IsActive ?? false,
  isEmailVerified: u.isEmailVerified ?? u.IsEmailVerified ?? false,
});

export const normalizeRole = (r) => ({ roleId: r.roleId ?? r.RoleId, roleName: r.roleName ?? r.RoleName ?? "" });

/** Each designation belongs to a role, and the designation list is filtered by it. */
export const normalizeDesignation = (d) => ({
  designationId: d.designationId ?? d.DesignationId,
  designationName: d.designationName ?? d.DesignationName ?? "",
  roleId: d.roleId ?? d.RoleId ?? "",
});

export const EMPTY_USER = {
  UserId: null, FirstName: "", LastName: "", Email: "", PhoneNumber: "", Password: "",
  DesignationId: "", Location: "", JoinDate: "", RoleId: "", IsActive: true, IsEmailVerified: false,
};

export const formFromUser = (u) => ({
  UserId: u.userId,
  FirstName: u.firstName || "",
  LastName: u.lastName || "",
  Email: u.email || "",
  PhoneNumber: u.phoneNumber || "",
  Password: "",
  DesignationId: u.designationId !== undefined && u.designationId !== null && u.designationId !== "" ? String(u.designationId) : "",
  Location: u.location || "",
  JoinDate: u.joinDate ? String(u.joinDate).substring(0, 10) : "",
  RoleId: u.roleId !== undefined && u.roleId !== null && u.roleId !== "" ? String(u.roleId) : "",
  IsActive: !!u.isActive,
  IsEmailVerified: !!u.isEmailVerified,
});

export function validateUser(f) {
  const e = {};
  if (!f.FirstName.trim()) e.FirstName = "First name is required";
  if (!f.LastName.trim()) e.LastName = "Last name is required";
  if (!f.Email.trim()) e.Email = "Email is required";
  else if (!/^\S+@\S+\.\S+$/.test(f.Email)) e.Email = "Invalid email format";
  if (!f.PhoneNumber.trim()) e.PhoneNumber = "Phone is required";
  else if (!/^[0-9]{10}$/.test(f.PhoneNumber)) e.PhoneNumber = "Enter valid 10 digit phone number";
  if (!f.UserId && !f.Password.trim()) e.Password = "Password is required";
  else if (f.Password && f.Password.length < 6) e.Password = "Password must be at least 6 characters";
  if (!f.RoleId) e.RoleId = "Role is required";
  if (!f.DesignationId) e.DesignationId = "Designation is required";
  if (!f.JoinDate) e.JoinDate = "Join date is required";
  return e;
}

export const userPayload = (f) => ({
  firstName: f.FirstName,
  lastName: f.LastName,
  email: f.Email,
  phoneNumber: f.PhoneNumber,
  ...(f.Password ? { password: f.Password } : {}),
  designationId: Number(f.DesignationId),
  location: f.Location,
  joinDate: f.JoinDate,
  roleId: Number(f.RoleId),
  isActive: f.IsActive,
  isEmailVerified: f.IsEmailVerified,
});
