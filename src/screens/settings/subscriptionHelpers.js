import { formatDate, money } from "../../lib/format";

/** Same wording as the website's subscription helpers. */
export const rupees = (v) => money(Number(v) || 0);

export const planLength = (months) =>
  !months ? "" : months === 1 ? "1 month" : months === 12 ? "1 year" : months % 12 === 0 ? `${months / 12} years` : `${months} months`;

export const limitText = (limit) => (limit ? `Up to ${limit} employees` : "Unlimited employees");

/** "Ends in 3 days, on 23 Dec 2026." */
export const endText = ({ daysLeft, endsOn }) => {
  const d = formatDate(endsOn);
  if (daysLeft > 1) return `Ends in ${daysLeft} days, on ${d}.`;
  if (daysLeft === 1) return `Ends tomorrow, ${d}.`;
  if (daysLeft === 0) return "Ends today.";
  if (daysLeft === -1) return `Ended yesterday, ${d}.`;
  return `Ended ${-daysLeft} days ago, on ${d}.`;
};

export const ORDER_TONE = { Paid: "green", Approved: "green", Requested: "amber", Created: "amber", Failed: "red", Rejected: "red", Cancelled: "gray" };
export const orderStatusText = (o) => ({ Created: "Not finished", Requested: "Waiting", Rejected: "Not approved" })[o.status] || o.status;

export const PLAN_STATE = {
  NoDate: { tone: "gray", label: "No end date" },
  Active: { tone: "green", label: "Active" },
  Expiring: { tone: "amber", label: "Ending soon" },
  Expired: { tone: "red", label: "Ended" },
};
