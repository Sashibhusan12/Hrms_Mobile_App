import React from "react";
import { dateOnly, formatDate } from "../../src/lib/format";
import { branchOptions, Choice, DateField, EMPTY_GUID, loadAll, MasterScreen, nameOf, Pick, Text1, Toggle, yesNo } from "../../src/screens/setup/Master";

/** Holiday calendar, like the website's Holiday Calendar page. */
const TYPES = ["National", "Regional", "Festival", "Restricted", "Other"];
const TYPE_TONE = { National: "green", Regional: "blue", Festival: "gold", Restricted: "amber", Other: "gray" };
const DAY = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

const noBranch = (id) => !id || String(id) === EMPTY_GUID;
const branchOf = (i, ctx) => (noBranch(i.branchId) ? "All branches" : i.branchName || nameOf(ctx.branches, "branchId", "branchName", i.branchId, "—"));
const showDate = (v) => {
  const iso = dateOnly(v);
  if (!iso) return "—";
  const [y, m, d] = iso.split("-").map(Number);
  return `${DAY[new Date(y, m - 1, d).getDay()]}, ${formatDate(iso)}`;
};
const thisYear = String(new Date().getFullYear());

const config = {
  noun: "holiday", nouns: "holidays", icon: "calendar-outline",
  list: "/Holidaycalendar/get-all", create: "/Holidaycalendar/create", update: "/Holidaycalendar/update", idKey: "holidayId",
  lookups: async () => ({ branches: await loadAll("/BranchManagement/get-all").catch(() => []) }),
  blank: () => ({ holidayId: null, branchId: "", holidayName: "", holidayDate: "", holidayType: "National", description: "", isOptional: false, isActive: true }),
  fromItem: (i) => ({
    holidayId: i.holidayId, branchId: noBranch(i.branchId) ? "" : String(i.branchId), holidayName: i.holidayName || "", holidayDate: dateOnly(i.holidayDate),
    holidayType: i.holidayType || "National", description: i.description || "", isOptional: !!i.isOptional, isActive: !!i.isActive,
  }),
  validate: (f) => {
    const e = {};
    if (!f.holidayName.trim()) e.holidayName = "Holiday name is required.";
    if (!f.holidayDate) e.holidayDate = "Holiday date is required.";
    if (!f.holidayType) e.holidayType = "Holiday type is required.";
    return e;
  },
  // Like the website: no branch means the holiday is for every branch.
  toBody: (f) => ({
    holidayId: f.holidayId, branchId: f.branchId || null, holidayName: f.holidayName, holidayDate: f.holidayDate,
    holidayType: f.holidayType, description: f.description, isOptional: f.isOptional, isActive: f.isActive,
  }),
  Form: ({ form: f, set, errors: e, ctx }) => (
    <>
      <Pick label="Branch" options={branchOptions(ctx.branches)} value={f.branchId} onChange={set("branchId")} emptyLabel="All branches" placeholder="All branches" />
      <Text1 label="Holiday name" value={f.holidayName} onChange={set("holidayName")} error={e.holidayName} />
      <DateField label="Date" value={f.holidayDate} onChange={set("holidayDate")} error={e.holidayDate} />
      <Choice label="Type" options={TYPES} value={f.holidayType} onChange={set("holidayType")} error={e.holidayType} />
      <Text1 label="Description" value={f.description} onChange={set("description")} multiline />
      <Toggle label="Optional holiday" value={f.isOptional} onChange={set("isOptional")} />
      <Toggle label="Active" value={f.isActive} onChange={set("isActive")} />
    </>
  ),
  title: (i) => i.holidayName,
  sub: (i, ctx) => `${showDate(i.holidayDate)} · ${branchOf(i, ctx)}`,
  badges: (i) => [[i.holidayType || "Other", TYPE_TONE[i.holidayType] || "gray"], i.isOptional && ["Optional", "amber"]],
  details: (i, ctx) => [["Date", showDate(i.holidayDate)], ["Type", i.holidayType], ["Branch", branchOf(i, ctx)], ["Optional", yesNo(i.isOptional)], ["Description", i.description]],
  search: (i, ctx) => [i.holidayName, i.holidayType, i.description, branchOf(i, ctx)].join(" "),
  sort: (a, b) => dateOnly(a.holidayDate).localeCompare(dateOnly(b.holidayDate)),
  filter: {
    initial: thisYear,
    options: (items) => {
      const years = new Set([thisYear, ...items.map((x) => dateOnly(x.holidayDate).slice(0, 4)).filter(Boolean)]);
      return [...[...years].sort().map((y) => [y, y]), ["all", "All years"]];
    },
    test: (i, y) => y === "all" || dateOnly(i.holidayDate).startsWith(y),
  },
};

export default function Holidays() {
  return <MasterScreen config={config} />;
}
