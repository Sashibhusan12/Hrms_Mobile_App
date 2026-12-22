import React from "react";
import { MasterScreen, Text1, Toggle } from "../../src/screens/setup/Master";

/** Employee categories, like the website's Employee Categories page. */
const config = {
  noun: "category", nouns: "categories", icon: "pricetags-outline",
  list: "/EmployeeCategory/get-all", create: "/EmployeeCategory/create", update: "/EmployeeCategory/update", idKey: "categoryId",
  blank: () => ({ categoryId: null, categoryName: "", description: "", isActive: true }),
  fromItem: (i) => ({ categoryId: i.categoryId, categoryName: i.categoryName || "", description: i.description || "", isActive: !!i.isActive }),
  validate: (f) => (f.categoryName.trim() ? {} : { categoryName: "Category name is required." }),
  toBody: (f) => ({ categoryId: f.categoryId, categoryName: f.categoryName, description: f.description, isActive: f.isActive }),
  Form: ({ form: f, set, errors: e }) => (
    <>
      <Text1 label="Category name" value={f.categoryName} onChange={set("categoryName")} error={e.categoryName} />
      <Text1 label="Description" value={f.description} onChange={set("description")} multiline />
      <Toggle label="Active" value={f.isActive} onChange={set("isActive")} />
    </>
  ),
  title: (i) => i.categoryName,
  sub: (i) => i.description || "",
  details: (i) => [["Name", i.categoryName], ["Description", i.description]],
  search: (i) => [i.categoryName, i.description].join(" "),
};

export default function EmployeeCategories() {
  return <MasterScreen config={config} />;
}
