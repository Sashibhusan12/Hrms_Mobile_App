import React from "react";
import { Choice, MasterScreen, Num, numOrBlank, Section, Text1, Toggle, yesNo } from "../../src/screens/setup/Master";

/** Leave types, like the website's Leave Types page. */
const GENDERS = [["All", "Everyone"], ["Male", "Male"], ["Female", "Female"]];

const config = {
  noun: "leave type", nouns: "leave types", icon: "airplane-outline",
  list: "/LeaveTypes/get-all", create: "/LeaveTypes/create", update: "/LeaveTypes/update", idKey: "leaveTypeId",
  blank: () => ({ leaveTypeId: null, leaveCode: "", leaveName: "", maxDays: "", carryForward: false, encashment: false, isPaid: true, genderApplicable: "All", description: "", isActive: true }),
  fromItem: (i) => ({
    leaveTypeId: i.leaveTypeId, leaveCode: i.leaveCode || "", leaveName: i.leaveName || "", maxDays: numOrBlank(i.maxDays),
    carryForward: !!i.carryForward, encashment: !!i.encashment, isPaid: !!i.isPaid, genderApplicable: i.genderApplicable || "All",
    description: i.description || "", isActive: !!i.isActive,
  }),
  validate: (f) => {
    const e = {};
    if (!f.leaveCode.trim()) e.leaveCode = "Leave code is required.";
    if (!f.leaveName.trim()) e.leaveName = "Leave name is required.";
    if (f.maxDays === "" || isNaN(Number(f.maxDays)) || Number(f.maxDays) < 0) e.maxDays = "Enter a valid number of days.";
    if (!f.genderApplicable) e.genderApplicable = "Choose who can take this leave.";
    return e;
  },
  toBody: (f) => ({
    leaveTypeId: f.leaveTypeId, leaveCode: f.leaveCode, leaveName: f.leaveName, maxDays: f.maxDays !== "" ? Number(f.maxDays) : 0,
    carryForward: f.carryForward, encashment: f.encashment, isPaid: f.isPaid, genderApplicable: f.genderApplicable, description: f.description, isActive: f.isActive,
  }),
  Form: ({ form: f, set, errors: e }) => (
    <>
      <Text1 label="Leave code" value={f.leaveCode} onChange={set("leaveCode")} error={e.leaveCode} autoCapitalize="characters" placeholder="Example: CL" />
      <Text1 label="Leave name" value={f.leaveName} onChange={set("leaveName")} error={e.leaveName} placeholder="Example: Casual leave" />
      <Num label="Days per year" value={f.maxDays} onChange={set("maxDays")} error={e.maxDays} />
      <Choice label="Who can take it" options={GENDERS} value={f.genderApplicable} onChange={set("genderApplicable")} error={e.genderApplicable} />
      <Section title="Rules" />
      <Toggle label="Paid leave" value={f.isPaid} onChange={set("isPaid")} />
      <Toggle label="Unused days carry forward" value={f.carryForward} onChange={set("carryForward")} />
      <Toggle label="Unused days can be paid out (encashment)" value={f.encashment} onChange={set("encashment")} />
      <Text1 label="Description" value={f.description} onChange={set("description")} multiline />
      <Toggle label="Active" value={f.isActive} onChange={set("isActive")} />
    </>
  ),
  title: (i) => i.leaveName,
  sub: (i) => `${i.leaveCode} · ${i.maxDays ?? 0} days${i.genderApplicable && i.genderApplicable !== "All" ? ` · ${i.genderApplicable} only` : ""}`,
  badges: (i) => [[i.isPaid ? "Paid" : "Unpaid", i.isPaid ? "green" : "amber"], i.carryForward && ["Carry forward", "blue"], i.encashment && ["Encashment", "gold"]],
  details: (i) => [
    ["Code", i.leaveCode], ["Days per year", String(i.maxDays ?? 0)], ["Paid", yesNo(i.isPaid)], ["Carry forward", yesNo(i.carryForward)],
    ["Encashment", yesNo(i.encashment)], ["Who can take it", i.genderApplicable === "All" || !i.genderApplicable ? "Everyone" : i.genderApplicable], ["Description", i.description],
  ],
  search: (i) => [i.leaveName, i.leaveCode, i.description, i.genderApplicable].join(" "),
};

export default function LeaveTypes() {
  return <MasterScreen config={config} />;
}
