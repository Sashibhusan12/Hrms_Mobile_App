import React from "react";
import { get } from "../../src/lib/api";
import { isGuid, MasterScreen, Pick, Section, Text1, Toggle, yesNo } from "../../src/screens/setup/Master";

/** Branches, like the website's Branch Management page. */
async function companies() {
  try {
    const c = await get("/Company/get-profile");
    const list = Array.isArray(c) ? c : c?.items || (c ? [c] : []);
    return list.filter((x) => x && x.companyId).map((x) => [String(x.companyId), x.displayName || x.legalCompanyName || "Company"]);
  } catch {
    return []; // No company profile yet: the list stays empty, as on the website.
  }
}

const config = {
  noun: "branch", nouns: "branches", icon: "business-outline",
  list: "/BranchManagement/get-all", create: "/BranchManagement/create-branch", update: "/BranchManagement/update", idKey: "branchId",
  lookups: async () => ({ companies: await companies() }),
  blank: (ctx) => ({
    branchId: null, companyId: ctx.companies?.length === 1 ? ctx.companies[0][0] : "", branchCode: "", branchName: "", address: "", city: "", state: "",
    country: "India", pinCode: "", phone: "", email: "", managerEmployeeId: "", isHeadOffice: false, isActive: true,
  }),
  fromItem: (i) => ({
    branchId: i.branchId, companyId: i.companyId ? String(i.companyId) : "", branchCode: i.branchCode || "", branchName: i.branchName || "",
    address: i.address || "", city: i.city || "", state: i.state || "", country: i.country || "India", pinCode: i.pinCode || "",
    phone: i.phone || "", email: i.email || "", managerEmployeeId: i.managerEmployeeId || "", isHeadOffice: !!i.isHeadOffice, isActive: !!i.isActive,
  }),
  validate: (f) => {
    const e = {};
    if (!f.companyId) e.companyId = "Choose the company.";
    if (!f.branchCode.trim()) e.branchCode = "Branch code is required.";
    if (!f.branchName.trim()) e.branchName = "Branch name is required.";
    if (!f.address.trim()) e.address = "Address is required.";
    if (!f.city.trim()) e.city = "City is required.";
    if (!f.state.trim()) e.state = "State is required.";
    if (!f.country.trim()) e.country = "Country is required.";
    if (!f.pinCode.trim()) e.pinCode = "PIN code is required.";
    else if (!/^[0-9]{4,10}$/.test(f.pinCode)) e.pinCode = "Enter a valid PIN code (4 to 10 digits).";
    if (!f.phone.trim()) e.phone = "Phone is required.";
    else if (!/^[0-9]{10}$/.test(f.phone)) e.phone = "Enter a 10 digit phone number.";
    if (!f.email.trim()) e.email = "Email is required.";
    else if (!/^\S+@\S+\.\S+$/.test(f.email)) e.email = "Enter a valid email.";
    return e;
  },
  toBody: (f) => ({
    branchId: f.branchId, companyId: f.companyId || null, branchCode: f.branchCode, branchName: f.branchName, address: f.address,
    city: f.city, state: f.state, country: f.country, pinCode: f.pinCode, phone: f.phone, email: f.email,
    managerEmployeeId: isGuid(f.managerEmployeeId) ? String(f.managerEmployeeId).trim() : null,
    isHeadOffice: f.isHeadOffice, isActive: f.isActive,
  }),
  Form: ({ form: f, set, errors: e, ctx }) => (
    <>
      <Pick label="Company" options={ctx.companies || []} value={f.companyId} onChange={set("companyId")} placeholder="Choose company"
        error={e.companyId || (ctx.companies?.length ? undefined : "Save the company profile first.")} />
      <Text1 label="Branch code" value={f.branchCode} onChange={set("branchCode")} error={e.branchCode} autoCapitalize="characters" />
      <Text1 label="Branch name" value={f.branchName} onChange={set("branchName")} error={e.branchName} />
      <Section title="Address" />
      <Text1 label="Address" value={f.address} onChange={set("address")} error={e.address} multiline />
      <Text1 label="City" value={f.city} onChange={set("city")} error={e.city} />
      <Text1 label="State" value={f.state} onChange={set("state")} error={e.state} />
      <Text1 label="Country" value={f.country} onChange={set("country")} error={e.country} />
      <Text1 label="PIN code" value={f.pinCode} onChange={set("pinCode")} error={e.pinCode} keyboardType="number-pad" maxLength={10} />
      <Section title="Contact" />
      <Text1 label="Phone" value={f.phone} onChange={set("phone")} error={e.phone} keyboardType="phone-pad" maxLength={10} />
      <Text1 label="Email" value={f.email} onChange={set("email")} error={e.email} keyboardType="email-address" autoCapitalize="none" />
      <Toggle label="Head office" value={f.isHeadOffice} onChange={set("isHeadOffice")} />
      <Toggle label="Active" value={f.isActive} onChange={set("isActive")} />
    </>
  ),
  title: (i) => i.branchName,
  sub: (i) => [i.branchCode, [i.city, i.state].filter(Boolean).join(", ")].filter(Boolean).join(" · "),
  badges: (i) => [i.isHeadOffice && ["Head office", "gold"]],
  details: (i) => [
    ["Code", i.branchCode], ["Company", i.companyName], ["Address", i.address], ["City", i.city], ["State", i.state], ["Country", i.country],
    ["PIN code", i.pinCode], ["Phone", i.phone], ["Email", i.email], ["Head office", yesNo(i.isHeadOffice)],
  ],
  search: (i) => [i.branchName, i.branchCode, i.city, i.state, i.country, i.phone, i.email].join(" "),
};

export default function Branches() {
  return <MasterScreen config={config} />;
}
