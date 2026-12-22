import React from "react";
import { money } from "../../src/lib/format";
import { Choice, MasterScreen, Num, numOrBlank, Text1, Toggle, yesNo } from "../../src/screens/setup/Master";

/** Salary components, like the website's Salary Components page. */
const TYPES = [["Earning", "Earning"], ["Deduction", "Deduction"]];
const CALC = [["Fixed", "Fixed amount"], ["Percentage", "Percentage"]];
const value = (i) => (i.calculationType === "Percentage" ? `${i.percentage ?? 0}%` : money(i.defaultAmount));

const config = {
  noun: "salary component", nouns: "salary components", icon: "wallet-outline",
  list: "/SalaryComponents/get-all", create: "/SalaryComponents/create", update: "/SalaryComponents/update", idKey: "salaryComponentId",
  blank: () => ({ salaryComponentId: null, componentCode: "", componentName: "", componentType: "Earning", calculationType: "Fixed", defaultAmount: "", percentage: "", isTaxable: true, isActive: true }),
  fromItem: (i) => ({
    salaryComponentId: i.salaryComponentId, componentCode: i.componentCode || "", componentName: i.componentName || "",
    componentType: i.componentType || "Earning", calculationType: i.calculationType || "Fixed",
    defaultAmount: numOrBlank(i.defaultAmount), percentage: numOrBlank(i.percentage), isTaxable: !!i.isTaxable, isActive: !!i.isActive,
  }),
  // Only the value for the chosen calculation is needed, as on the website.
  validate: (f) => {
    const e = {};
    if (!f.componentCode.trim()) e.componentCode = "Component code is required.";
    if (!f.componentName.trim()) e.componentName = "Component name is required.";
    if (!f.componentType) e.componentType = "Choose earning or deduction.";
    if (!f.calculationType) e.calculationType = "Choose how it is calculated.";
    if (f.calculationType === "Fixed" && (f.defaultAmount === "" || isNaN(Number(f.defaultAmount)) || Number(f.defaultAmount) < 0)) e.defaultAmount = "Enter a valid amount (0 or more).";
    if (f.calculationType === "Percentage" && (f.percentage === "" || isNaN(Number(f.percentage)) || Number(f.percentage) < 0 || Number(f.percentage) > 100)) e.percentage = "Enter a percentage from 0 to 100.";
    return e;
  },
  toBody: (f) => ({
    salaryComponentId: f.salaryComponentId, componentCode: f.componentCode, componentName: f.componentName, componentType: f.componentType,
    calculationType: f.calculationType,
    defaultAmount: f.calculationType === "Fixed" && f.defaultAmount !== "" ? Number(f.defaultAmount) : null,
    percentage: f.calculationType === "Percentage" && f.percentage !== "" ? Number(f.percentage) : null,
    isTaxable: f.isTaxable, isActive: f.isActive,
  }),
  Form: ({ form: f, set, errors: e }) => (
    <>
      <Text1 label="Component code" value={f.componentCode} onChange={set("componentCode")} error={e.componentCode} autoCapitalize="characters" placeholder="Example: HRA" />
      <Text1 label="Component name" value={f.componentName} onChange={set("componentName")} error={e.componentName} placeholder="Example: House rent allowance" />
      <Choice label="Type" options={TYPES} value={f.componentType} onChange={set("componentType")} error={e.componentType} />
      <Choice label="Calculation" options={CALC} value={f.calculationType} onChange={set("calculationType")} error={e.calculationType} />
      {f.calculationType === "Fixed"
        ? <Num label="Amount (₹)" value={f.defaultAmount} onChange={set("defaultAmount")} error={e.defaultAmount} decimal />
        : <Num label="Percentage (%)" value={f.percentage} onChange={set("percentage")} error={e.percentage} decimal />}
      <Toggle label="Taxable" value={f.isTaxable} onChange={set("isTaxable")} />
      <Toggle label="Active" value={f.isActive} onChange={set("isActive")} />
    </>
  ),
  title: (i) => i.componentName,
  sub: (i) => `${i.componentCode} · ${i.calculationType === "Percentage" ? "Percentage" : "Fixed"}: ${value(i)}`,
  badges: (i) => [[i.componentType || "Earning", i.componentType === "Deduction" ? "red" : "green"], i.isTaxable && ["Taxable", "amber"]],
  details: (i) => [
    ["Code", i.componentCode], ["Type", i.componentType], ["Calculation", i.calculationType === "Percentage" ? "Percentage" : "Fixed amount"],
    ["Value", value(i)], ["Taxable", yesNo(i.isTaxable)],
  ],
  search: (i) => [i.componentName, i.componentCode, i.componentType, i.calculationType].join(" "),
  filter: {
    initial: "all",
    options: () => [["all", "All types"], ["Earning", "Earnings"], ["Deduction", "Deductions"]],
    test: (i, v) => v === "all" || i.componentType === v,
  },
};

export default function SalaryComponents() {
  return <MasterScreen config={config} />;
}
