// Shared helpers for the n1-n4 sequence NUMBER attack tests (Tester, 8 Dec). Fake Supabase only (fixs.js / srvs.js).
// scen(page, {orders, rows}) replaces DB.orders and LST.sq in the page (as if loaded) and drops the per-redraw maps.
const X = require('./fixs.js');
const scen = (p, s) => p.evaluate(s => {
  if (s.orders) DB.orders = s.orders.map(o => Object.assign({ value: 100, hours: 1, step: '3. IN PRODUCTION', plannedWeek: '', dueDate: '2026-11-20', origDueDate: '2026-11-20' }, o));
  if (s.rows) { LST.sq.clear(); s.rows.forEach((r, i) => LST.sq.set(r.id, Object.assign({ state: r.wo ? 'matched' : 'waiting', pos: i + 1, version: 1, created_at: '2026-10-01T00:00:00Z' }, r))); }
  seqMapsDrop(); return true;
}, s);
const nums = (p, wos) => p.evaluate(wos => { seqMapsDrop(); const o = {}; wos.forEach(w => { const x = seqNoOf(w); o[w] = x ? x.n + (x.placed ? '' : 'g') + '@' + x.pid : null; }); return o; }, wos);
module.exports = Object.assign({}, X, { scen, nums });
