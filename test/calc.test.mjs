import { test } from 'node:test';
import assert from 'node:assert/strict';
import { saasMetrics, projection } from '../js/calc.js';

const near = (a, b, tol = 0.01) => assert.ok(Math.abs(a - b) <= tol, `expected ${b}, got ${a}`);

test('ARPA 100, margin 80%, churn 2% gives LTV 4000; CAC 800 gives 5x LTV:CAC and 10 months payback', () => {
  // LTV = 100 x 0.80 / 0.02 = 4000; LTV:CAC = 4000 / 800 = 5; payback = 800 / (100 x 0.80) = 10
  const m = saasMetrics({ arpa: 100, grossMarginPct: 80, churnPct: 2, cac: 800 });
  near(m.ltv, 4000);
  near(m.ltvCac, 5);
  near(m.payback, 10);
});

test('NRR is 100% when expansion exactly offsets churn and contraction is zero', () => {
  // monthly factor = 1 - 0.02 + 0.02 - 0 = 1; 1^12 = 1
  const m = saasMetrics({ arpa: 100, churnPct: 2, expansionPct: 2, contractionPct: 0 });
  near(m.nrr12, 1, 0.0001);
});

test('projection with 2% churn and 10 new customers a month at ARPA 100', () => {
  // customers: 100 x 0.98 + 10 = 108; then 108 x 0.98 + 10 = 115.84
  // MRR: 10000 x 0.98 + 10 x 100 = 10800; then 10800 x 0.98 + 1000 = 11584
  const rows = projection({ start: 100, newPerMonth: 10, arpa: 100, churn: 0.02, expansion: 0, contraction: 0, months: 24 });
  assert.equal(rows.length, 25);
  near(rows[1].customers, 108, 0.0001);
  near(rows[1].mrr, 10800);
  near(rows[2].customers, 115.84, 0.0001);
  near(rows[2].mrr, 11584);
});

test('10% monthly expansion with no churn lifts MRR to 11000 from 10000', () => {
  // 100 customers x 100 = 10000; 10000 x (1 + 0.10) = 11000; customers unchanged
  const rows = projection({ start: 100, newPerMonth: 0, arpa: 100, churn: 0, expansion: 0.1, contraction: 0, months: 1 });
  near(rows[1].mrr, 11000);
  near(rows[1].customers, 100, 0.0001);
});

test('realistic example: 420 customers, 38 new, ARPA 96, 78% margin, 2.2% churn, 1.5% expansion, 0.4% contraction, CAC 620', () => {
  // MRR = 420 x 96 = 40320; ARR = 483840; LTV = 96 x 0.78 / 0.022 = 3403.64; LTV:CAC = 5.49; payback = 620 / 74.88 = 8.28
  // next month MRR = 40320 x 0.989 + 38 x 96 = 43524.48; NRR 12 months = 0.989^12 = 0.8757
  const m = saasMetrics({ start: 420, newPerMonth: 38, arpa: 96, grossMarginPct: 78, churnPct: 2.2, expansionPct: 1.5, contractionPct: 0.4, cac: 620 });
  near(m.mrr, 40320);
  near(m.arr, 483840);
  near(m.ltv, 3403.64);
  near(m.ltvCac, 5.49, 0.005);
  near(m.payback, 8.28, 0.005);
  near(m.rows[1].mrr, 43524.48);
  near(m.rows[1].customers, 448.76, 0.0001);
  near(m.nrr12, 0.8757, 0.0005);
});

test('empty input gives zeros and no NaN; zero churn shows infinite lifetime value', () => {
  const m = saasMetrics({});
  assert.equal(m.mrr, 0);
  assert.equal(m.rows[0].customers, 0);
  assert.equal(m.ltv, Infinity);
  assert.ok(!Number.isNaN(m.nrr12));
});
