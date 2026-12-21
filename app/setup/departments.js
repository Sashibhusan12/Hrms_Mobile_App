import React from "react";
import { branchOptions, employeeOptions, isGuid, loadAll, MasterScreen, nameOf, Pick, Text1, Toggle } from "../../src/screens/setup/Master";

/** Departments, like the website's Department Management page. */
const headOptions = (ctx, id) => {
  const list = ctx.employees || [];
  return id && !list.some(([v]) => v === String(id)) ? [[String(id), "Current head"], ...list] : list;
};

const config = {
  noun: "department", nouns: "departments", icon: "git-network-outline",
  list: "/DepartmentManagement/get-all", create: "/DepartmentManagement/create", update: "/DepartmentManagement/update", idKey: "departmentId",
  lookups: async () => {
    const [branches, employees] = await Promise.all([loadAll("/BranchManagement/get-all").catch(() => []), employeeOptions()]);
    return { branches, employees };
  },
  blank: () => ({ departmentId: null, branchId: "", departmentCode: "", departmentName: "", departmentHeadId: "", description: "", isActive: true }),
  fromItem: (i) => ({
    departmentId: i.departmentId, branchId: i.branchId ? String(i.branchId) : "", departmentCode: i.departmentCode || "",
    departmentName: i.departmentName || "", departmentHeadId: i.departmentHeadId ? String(i.departmentHeadId) : "", description: i.description || "", isActive: !!i.isActive,
  }),
  validate: (f) => {
    const e = {};
    if (!f.branchId) e.branchId = "Choose the branch.";
    if (!f.departmentCode.trim()) e.departmentCode = "Department code is required.";
    if (!f.departmentName.trim()) e.departmentName = "Department name is required.";
    if (f.departmentHeadId && !isGuid(f.departmentHeadId)) e.departmentHeadId = "Choose a person from the list, or leave it empty.";
    return e;
  },
  toBody: (f) => ({
    departmentId: f.departmentId, branchId: f.branchId || null, departmentCode: f.departmentCode, departmentName: f.departmentName,
    departmentHeadId: isGuid(f.departmentHeadId) ? f.departmentHeadId : null, description: f.description, isActive: f.isActive,
  }),
  Form: ({ form: f, set, errors: e, ctx }) => (
    <>
      <Pick label="Branch" options={branchOptions(ctx.branches)} value={f.branchId} onChange={set("branchId")} error={e.branchId} placeholder="Choose branch" />
      <Text1 label="Department code" value={f.departmentCode} onChange={set("departmentCode")} error={e.departmentCode} autoCapitalize="characters" />
      <Text1 label="Department name" value={f.departmentName} onChange={set("departmentName")} error={e.departmentName} />
      <Pick label="Department head (optional)" options={headOptions(ctx, f.departmentHeadId)} value={f.departmentHeadId} onChange={set("departmentHeadId")}
        error={e.departmentHeadId} placeholder="No head" emptyLabel="No head" />
      <Text1 label="Description" value={f.description} onChange={set("description")} multiline />
      <Toggle label="Active" value={f.isActive} onChange={set("isActive")} />
    </>
  ),
  title: (i) => i.departmentName,
  sub: (i, ctx) => [i.departmentCode, i.branchName || nameOf(ctx.branches, "branchId", "branchName", i.branchId, "")].filter(Boolean).join(" · "),
  details: (i, ctx) => [
    ["Code", i.departmentCode], ["Branch", i.branchName || nameOf(ctx.branches, "branchId", "branchName", i.branchId)],
    ["Head", i.departmentHeadName || (i.departmentHeadId ? (ctx.employees || []).find(([v]) => v === String(i.departmentHeadId))?.[1] || "Set" : "None")],
    ["Description", i.description],
  ],
  search: (i, ctx) => [i.departmentName, i.departmentCode, i.description, i.branchName || nameOf(ctx.branches, "branchId", "branchName", i.branchId, "")].join(" "),
};

export default function Departments() {
  return <MasterScreen config={config} />;
}
