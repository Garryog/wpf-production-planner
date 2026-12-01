// Shared set-up for the customer-pick tests (Garry 30 Nov / 1 Dec: a job made by hand takes an EXISTING customer — picked,
// never typed). The PM sequence fixtures (tests/seq/fixs.js — untouched): project P1 "Aderrig" (customer Aderrig Homes) and
// P2 "Lucan" (Lucan Homes). Added here: project P3 "Parkside Phase 2" (customer Parkside Developments), and Cienapps jobs
// with spelling variants — "ADERRIG HOMES LTD" (folds into Aderrig), "Parkside Ph 2" (folds into Parkside Phase 2),
// "Zed Builders" (no project — its own entry), a SHIPPED job "Old Shipped Co" (still a customer), plus a P-number
// "Typed Junk" and a hand job "Hand Typed" (neither may be offered). Fake Supabase only.
const X = require('../seq/fixs.js');
const { H, D, rec, sleep } = X;
function row(extra) {
  const r = X.v2Row(extra);
  r.orders.push(
    H.order({ wo: 'WO-20', customer: 'ADERRIG HOMES LTD', floor: 'T10', unit: '1', title: 'HOUSE TYPE A', dueDate: '2026-12-15', origDueDate: '2026-12-15', plannedWeek: '' }),
    H.order({ wo: 'WO-21', customer: 'Parkside Ph 2', floor: 'B', unit: '7', title: 'APT KITCHEN', dueDate: '2026-12-16', origDueDate: '2026-12-16', plannedWeek: '' }),
    H.order({ wo: 'WO-22', customer: 'Zed Builders', floor: '1', unit: '2', title: 'KITCHEN', dueDate: '2026-12-17', origDueDate: '2026-12-17', plannedWeek: '' }),
    H.order({ wo: 'WO-23', customer: 'Old Shipped Co', floor: '1', unit: '3', title: 'KITCHEN', dueDate: '2026-10-01', origDueDate: '2026-10-01', step: '9. JOB SHIPPED', shippedAt: '2026-10-02T10:00:00Z' }),
    H.order({ wo: 'P-1001', customer: 'Typed Junk', floor: '9', unit: '9', title: 'OLD P JOB', dueDate: '2026-12-20', origDueDate: '2026-12-20', step: 'Planner WO', plannedWeek: '' }));
  r.settings.delx = (r.settings.delx || []).concat([{ wo: 'JOB-OLD', title: 'Old hand job', customer: 'Hand Typed', value: 10, manual: true, delVeh: '', delDay: '', delDone: false }]);
  return r;
}
function v1Row() { const r = row(); delete r.settings.listStore; delete r.settings.listStoreAt; return r; } // lists switched OFF
function makeServer(r) {
  const S = X.makeServer(r || row());
  D.insert(S.db, 'projects', { id: 'P3', name: 'Parkside Phase 2', customer: 'Parkside Developments', cien_names: [] });
  return S;
}
// the open picker window: its rows as text, and the "New customer?" line
const dlg = p => p.evaluate(() => { const o = document.querySelector('.cp-dlg'); if (!o) return null;
  return { rows: [...o.querySelectorAll('[data-cp]')].map(b => b.innerText.replace(/\s+/g, ' ').trim()), txt: o.innerText, datalist: !!o.querySelector('datalist,input[list]'), inputs: [...o.querySelectorAll('input')].map(i => i.id) }; });
const search = (p, q) => p.evaluate(q => { const i = document.querySelector('.cp-dlg #cp-q'); i.value = q; i.dispatchEvent(new Event('input')); }, q);
// tap the row whose bold name is exactly `name`
const tap = (p, name) => p.evaluate(name => { const b = [...document.querySelectorAll('.cp-dlg [data-cp]')].find(x => x.querySelector('b').textContent === name); if (!b) return 'no row ' + name; b.click(); return 'ok'; }, name);
const click = async (p, sel) => { const r = await p.evaluate(sel => { const e = document.querySelector(sel); if (!e) return 'no ' + sel; e.click(); return 'ok'; }, sel); await sleep(120); return r; };
const toasts = p => p.evaluate(() => [...document.querySelectorAll('.toast,#toast,[class*="toast"]')].map(t => t.innerText).join(' | '));
module.exports = Object.assign({}, X, { row, v1Row, makeServer, dlg, search, tap, click, toasts });
