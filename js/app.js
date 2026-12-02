// UI wiring for SaaS Metrics Dashboard. Nothing is saved or sent anywhere.
import { $, money, num, pct, readForm, onInput, kpis, table, ready } from './ui.js';
import { lineChart } from './chart.js';
import { saasMetrics } from './calc.js';

const form = $('#inputs');

// Infinite values (zero churn, zero margin) read as words, never as a number.
const times = (x) => (Number.isFinite(x) ? `${num(x, 1)}x` : 'Unlimited');
const months = (x) => (Number.isFinite(x) ? `${num(x, 1)} months` : 'Never');

function render() {
  const f = readForm(form);
  const m = saasMetrics(f);
  const last = m.rows[m.rows.length - 1];

  kpis($('#kpis'), [
    { label: 'MRR', value: money(m.mrr, 0), tone: 'main' },
    { label: 'ARR', value: money(m.arr, 0) },
    { label: 'LTV to CAC', value: times(m.ltvCac), tone: m.ltvCac >= 3 ? 'good' : 'warn' },
    { label: 'CAC payback', value: months(m.payback) },
  ]);

  $('#verdict').textContent = `LTV to CAC is ${times(m.ltvCac)}, ${m.ltvCac >= 3 ? 'above' : 'below'} the usual 3x rule of thumb. `
    + `Existing customers keep ${pct(m.nrr12, 1)} of today's MRR after a year, `
    + (m.nrr12 >= 1 ? 'so revenue grows even before new sales.' : 'so new sales have to cover the gap.');

  table($('#table'), ['Metric', 'Value'], [
    ['Lifetime value per customer', Number.isFinite(m.ltv) ? money(m.ltv) : 'Unlimited'],
    ['Net revenue retention, 12 months', pct(m.nrr12, 1)],
    ['Customers in month 24', num(last.customers)],
    ['MRR in month 24', money(last.mrr, 0)],
  ], { num: [1] });

  const labels = m.rows.map((r) => num(r.month));
  lineChart($('#chartCustomers'), {
    labels,
    series: [{ name: 'Customers', data: m.rows.map((r) => r.customers) }],
    y: (v) => num(v),
  });
  lineChart($('#chart'), {
    labels,
    series: [{ name: 'MRR', data: m.rows.map((r) => r.mrr) }],
    y: (v) => money(v, 0),
  });
}

onInput(form, render);
render();
ready();
