import React from "react";
import { badNumber, loadAll, MasterScreen, nameOf, Num, numOrBlank, Pick, Text1, Toggle } from "../../src/screens/setup/Master";

/** Designations, like the website's Designation Management page. */
const deptName = (i, ctx) => i.departmentName || nameOf(ctx.departments, "departmentId", "departmentName", i.departmentId, "");

const config = {
  noun: "designation", nouns: "designations", icon: "ribbon-outline",
  list: "/DesignationManagement/get-all", create: "/DesignationManagement/create", update: "/DesignationManagement/update", idKey: "designationId",
  lookups: async () => ({ departments: await loadAll("/DepartmentManagement/get-all").catch(() => []) }),
  blank: () => ({ designationId: null, departmentId: "", designationCode: "", designationName: "", designationLevel: "", description: "", isActive: true }),
  fromItem: (i) => ({
    designationId: i.designationId, departmentId: i.departmentId ? String(i.departmentId) : "", designationCode: i.designationCode || "",
    designationName: i.designationName || "", designationLevel: numOrBlank(i.designationLevel), description: i.description || "", isActive: !!i.isActive,
  }),
  validate: (f) => {
    const e = {};
    if (!f.departmentId) e.departmentId = "Choose the department.";
    if (!f.designationCode.trim()) e.designationCode = "Designation code is required.";
    if (!f.designationName.trim()) e.designationName = "Designation name is required.";
    if (badNumber(f.designationLevel)) e.designationLevel = "Enter a valid level (0 or more).";
    return e;
  },
  toBody: (f) => ({
    designationId: f.designationId, departmentId: f.departmentId || null, designationCode: f.designationCode, designationName: f.designationName,
    designationLevel: f.designationLevel !== "" ? Number(f.designationLevel) : null, description: f.description, isActive: f.isActive,
  }),
  Form: ({ form: f, set, errors: e, ctx }) => (
    <>
      <Pick label="Department" placeholder="Choose department" value={f.departmentId} onChange={set("departmentId")} error={e.departmentId}
        options={(ctx.departments || []).map((d) => [String(d.departmentId), d.departmentName, [d.departmentCode, d.branchName].filter(Boolean).join(" · ")])} />
      <Text1 label="Designation code" value={f.designationCode} onChange={set("designationCode")} error={e.designationCode} autoCapitalize="characters" />
      <Text1 label="Designation name" value={f.designationName} onChange={set("designationName")} error={e.designationName} />
      <Num label="Level (optional)" value={f.designationLevel} onChange={set("designationLevel")} error={e.designationLevel} />
      <Text1 label="Description" value={f.description} onChange={set("description")} multiline />
      <Toggle label="Active" value={f.isActive} onChange={set("isActive")} />
    </>
  ),
  title: (i) => i.designationName,
  sub: (i, ctx) => [i.designationCode, deptName(i, ctx)].filter(Boolean).join(" · "),
  badges: (i) => [i.designationLevel != null && [`Level ${i.designationLevel}`, "blue"]],
  details: (i, ctx) => [["Code", i.designationCode], ["Department", deptName(i, ctx)], ["Level", numOrBlank(i.designationLevel)], ["Description", i.description]],
  search: (i, ctx) => [i.designationName, i.designationCode, i.description, deptName(i, ctx)].join(" "),
};

export default function Designations() {
  return <MasterScreen config={config} />;
}
