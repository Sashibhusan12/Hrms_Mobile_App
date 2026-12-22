/** Helpers for building salary-structure lines from salary components. Same rules as the website (src/pages/payroll/salaryMath.js). */

export const isBasic = (c) =>
  /basic/i.test(c?.code || c?.componentCode || "") || /basic/i.test(c?.name || c?.componentName || "");

export const isPercentage = (c) => /percent/i.test(c?.calculationType || "");
export const isDeduction = (c) => /deduct/i.test(c?.componentType || "");

const round2 = (n) => Math.round((Number(n) || 0) * 100) / 100;

/**
 * Initial editable rows for a structure.
 * components: lookups.salaryComponents; current: structure.current (or null).
 * Row: { salaryComponentId, name, code, componentType, calculationType, percentage, amount, touched }
 */
export const buildRows = (components = [], current) => {
  const existing = new Map((current?.lines || []).map((l) => [l.salaryComponentId, l]));
  const rows = components.map((c) => {
    const line = existing.get(c.id);
    return {
      salaryComponentId: c.id,
      name: c.name,
      code: c.code,
      componentType: c.componentType,
      calculationType: c.calculationType,
      percentage: Number(c.percentage) || 0,
      amount: line ? String(line.monthlyAmount ?? "") : isPercentage(c) ? "" : String(c.defaultAmount ?? ""),
      // Lines loaded from a saved structure are never auto-recomputed.
      touched: !!line,
    };
  });
  // Lines whose component is no longer active are kept so nothing silently disappears.
  (current?.lines || []).forEach((l) => {
    if (!components.some((c) => c.id === l.salaryComponentId)) {
      rows.push({
        salaryComponentId: l.salaryComponentId,
        name: l.componentName,
        code: l.componentCode,
        componentType: l.componentType,
        calculationType: l.calculationType,
        percentage: 0,
        amount: String(l.monthlyAmount ?? ""),
        touched: true,
      });
    }
  });
  return recompute(rows);
};

/** Recompute untouched percentage rows as % of the basic earning row. */
export const recompute = (rows) => {
  const basic = rows.find((r) => !isDeduction(r) && isBasic(r));
  const basicAmount = Number(basic?.amount) || 0;
  return rows.map((r) =>
    r !== basic && !r.touched && isPercentage(r)
      ? { ...r, amount: basicAmount ? String(round2((basicAmount * r.percentage) / 100)) : "" }
      : r
  );
};

export const totals = (rows) => {
  let gross = 0;
  let deductions = 0;
  rows.forEach((r) => {
    const v = Number(r.amount) || 0;
    if (isDeduction(r)) deductions += v;
    else gross += v;
  });
  return { gross: round2(gross), deductions: round2(deductions), net: round2(gross - deductions) };
};
