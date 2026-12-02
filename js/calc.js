// SaaS unit economics and a month-by-month projection. Pure functions, unit-tested in Node.
import { clamp } from './fin.js';

const nonNeg = (x) => Math.max(0, Number(x) || 0);

/**
 * Month-by-month customers and MRR. Churn, expansion and contraction apply to the MRR of
 * existing customers; new customers add their ARPA on top. Capped at 120 months.
 * customers(m) = customers(m-1) x (1 - churn) + new
 * MRR(m) = MRR(m-1) x (1 - churn + expansion - contraction) + new x ARPA
 */
export function projection({ start, newPerMonth, arpa, churn, expansion, contraction, months = 24 }) {
  const n = clamp(Math.round(months), 1, 120);
  let customers = start, mrr = start * arpa;
  const rows = [{ month: 0, customers, mrr }];
  for (let m = 1; m <= n; m++) {
    customers = customers * (1 - churn) + newPerMonth;
    mrr = mrr * (1 - churn + expansion - contraction) + newPerMonth * arpa;
    rows.push({ month: m, customers, mrr });
  }
  return rows;
}

/**
 * Headline SaaS metrics. Percentages are percent (2 means 2% a month).
 * LTV = ARPA x gross margin / monthly churn; CAC payback = CAC / (ARPA x gross margin).
 * Infinity when churn is zero (LTV) or margin is zero (payback), so the UI can say so.
 */
export function saasMetrics(inp = {}) {
  const start = nonNeg(inp.start), newPer = nonNeg(inp.newPerMonth), arpa = nonNeg(inp.arpa), cac = nonNeg(inp.cac);
  const churn = clamp(nonNeg(inp.churnPct) / 100, 0, 1);
  const expansion = nonNeg(inp.expansionPct) / 100;
  const contraction = clamp(nonNeg(inp.contractionPct) / 100, 0, 1);
  const margin = clamp(nonNeg(inp.grossMarginPct) / 100, 0, 1);
  const monthlyGp = arpa * margin;
  const mrr = start * arpa;
  const ltv = churn > 0 ? monthlyGp / churn : Infinity;
  const rows = projection({ start, newPerMonth: newPer, arpa, churn, expansion, contraction, months: 24 });
  return {
    mrr,
    arr: mrr * 12,
    ltv,
    ltvCac: cac > 0 ? ltv / cac : Infinity,
    payback: monthlyGp > 0 ? cac / monthlyGp : Infinity,
    // share of starting MRR kept after 12 months with no new customers
    nrr12: Math.pow(Math.max(0, 1 - churn + expansion - contraction), 12),
    rows,
  };
}
