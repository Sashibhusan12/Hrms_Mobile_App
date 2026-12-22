import React from "react";
import { MasterScreen, Text1, Toggle } from "../../src/screens/setup/Master";

/** Employment types, like the website's Employment Types page. */
const config = {
  noun: "employment type", nouns: "employment types", icon: "briefcase-outline",
  list: "/EmploymentTypes/get-all", create: "/EmploymentTypes/create", update: "/EmploymentTypes/update", idKey: "employmentTypeId",
  blank: () => ({ employmentTypeId: null, employmentTypeName: "", description: "", isActive: true }),
  fromItem: (i) => ({ employmentTypeId: i.employmentTypeId, employmentTypeName: i.employmentTypeName || "", description: i.description || "", isActive: !!i.isActive }),
  validate: (f) => (f.employmentTypeName.trim() ? {} : { employmentTypeName: "Employment type name is required." }),
  toBody: (f) => ({ employmentTypeId: f.employmentTypeId, employmentTypeName: f.employmentTypeName, description: f.description, isActive: f.isActive }),
  Form: ({ form: f, set, errors: e }) => (
    <>
      <Text1 label="Employment type name" value={f.employmentTypeName} onChange={set("employmentTypeName")} error={e.employmentTypeName} />
      <Text1 label="Description" value={f.description} onChange={set("description")} multiline />
      <Toggle label="Active" value={f.isActive} onChange={set("isActive")} />
    </>
  ),
  title: (i) => i.employmentTypeName,
  sub: (i) => i.description || "",
  details: (i) => [["Name", i.employmentTypeName], ["Description", i.description]],
  search: (i) => [i.employmentTypeName, i.description].join(" "),
};

export default function EmploymentTypes() {
  return <MasterScreen config={config} />;
}
