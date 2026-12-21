import { dateOnly, toIso } from "../../lib/format";

/** The website's letter wording and rules (HrSystem_Repo/src/pages/letters/letterText.js). */
export const LETTERS = {
  Relieving: { title: "Relieving letter", about: "Confirms the employee has been released from their duties." },
  Experience: { title: "Experience letter", about: "Certifies the role held and the period worked." },
};

export const EXIT_TYPES = ["Resignation", "Retirement", "End of contract", "Termination"];

const FULL_MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

/** "20 December 2026" */
export function longDate(v) {
  const d = dateOnly(v);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(d)) return "";
  const [y, m, day] = d.split("-").map(Number);
  return `${day} ${FULL_MONTHS[m - 1]} ${y}`;
}

export const todayIso = () => toIso(new Date());

/** A letter can't be dated before the last working day. */
export const canIssue = (exit) => !!exit && dateOnly(exit.lastWorkingDay) <= todayIso();

const opening = (exit) => {
  switch (exit.exitType) {
    case "Resignation": return `With reference to your resignation dated ${longDate(exit.resignationDate)}, this is to confirm that`;
    case "Retirement": return "On your retirement, this is to confirm that";
    case "End of contract": return "On the completion of your contract, this is to confirm that";
    default: return "This is to confirm that";
  }
};

/** Starting text for HR to check and edit. Names are used instead of he/she. */
export function defaultBody(type, { employee, exit, companyName }) {
  const company = companyName || "the company";
  const from = longDate(employee.joiningDate);
  const to = longDate(exit.lastWorkingDay);
  const role = employee.designationName ? ` as ${employee.designationName}` : "";
  const dept = employee.departmentName ? ` in the ${employee.departmentName} department` : "";
  const terminated = exit.exitType === "Termination";

  if (type === "Relieving") {
    return [
      `Dear ${employee.fullName},`,
      `${opening(exit)} you are relieved from your duties at ${company} with effect from the close of working hours on ${to}.`,
      (from || role || dept) && `You worked with us${role}${dept}${from ? ` from ${from} to ${to}` : ` until ${to}`}.`,
      !terminated && "We thank you for your contribution and wish you success in your future work.",
    ].filter(Boolean).join("\n\n");
  }
  return [
    "To whom it may concern,",
    `This is to certify that ${employee.fullName}${employee.employeeCode ? ` (employee code ${employee.employeeCode})` : ""} worked with ${company}${role}${dept}${from ? ` from ${from} to ${to}` : ` until ${to}`}.`,
    !terminated && `We found ${employee.fullName} to be sincere and professional, and we wish them success in their future work.`,
  ].filter(Boolean).join("\n\n");
}

const esc = (v) => String(v ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

/** The letter as an A4 page, laid out like the website's printed letter (letterhead, reference, body, signature). */
export function letterHtml(data) {
  const company = data.company || {};
  const title = LETTERS[data.letterType]?.title || "Letter";
  const contact = [company.phone, company.email, (company.website || "").replace(/^https?:\/\/|\/$/gi, "")].filter(Boolean);
  const showLegal = company.legalName && company.legalName.trim().toLowerCase() !== (company.name || "").trim().toLowerCase();
  const logo = company.logo && /^data:image\//i.test(company.logo) ? `<img src="${esc(company.logo)}" style="max-height:60px;max-width:160px;margin-right:16px" />` : "";
  const body = esc(data.body).split(/\n{2,}/).map((p) => `<p>${p.replace(/\n/g, "<br/>")}</p>`).join("");
  return `<html><head><meta charset="utf-8"><style>
    @page { size: A4; margin: 22mm 20mm; }
    body { font-family: Georgia, 'Times New Roman', serif; color: #111; font-size: 13.5px; line-height: 1.65; }
    .head { display: flex; align-items: center; border-bottom: 2px solid #0b2e26; padding-bottom: 12px; margin-bottom: 22px; }
    .co { font-size: 20px; font-weight: bold; color: #0b2e26; font-family: Arial, sans-serif; }
    .small { font-size: 11.5px; color: #555; font-family: Arial, sans-serif; }
    .meta { display: flex; justify-content: space-between; font-size: 12.5px; color: #333; margin-bottom: 18px; font-family: Arial, sans-serif; }
    h2 { text-align: center; font-size: 17px; text-transform: uppercase; letter-spacing: 1px; margin: 8px 0 22px; }
    .sign { margin-top: 42px; }
    .space { height: 54px; }
    .foot { margin-top: 40px; border-top: 1px solid #ccc; padding-top: 8px; font-size: 11px; color: #666; font-family: Arial, sans-serif; }
  </style></head><body>
    <div class="head">${logo}<div>
      <div class="co">${esc(company.name || "Company")}</div>
      ${showLegal ? `<div class="small">${esc(company.legalName)}</div>` : ""}
      ${company.address ? `<div class="small">${esc(company.address)}</div>` : ""}
      ${contact.length ? `<div class="small">${contact.map(esc).join(" &nbsp;·&nbsp; ")}</div>` : ""}
    </div></div>
    <div class="meta"><span>Reference: ${esc(data.referenceNo)}</span><span>Date: ${esc(longDate(data.issueDate))}</span></div>
    <h2>${esc(title)}</h2>
    ${body}
    <div class="sign">
      <div>For ${esc(company.legalName || company.name || "the company")}</div>
      <div class="space"></div>
      <div><b>${esc(data.signatoryName)}</b></div>
      <div>${esc(data.signatoryTitle)}</div>
    </div>
    ${company.cin ? `<div class="foot">CIN: ${esc(company.cin)}</div>` : ""}
  </body></html>`;
}
