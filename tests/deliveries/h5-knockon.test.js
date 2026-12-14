// Tester H5 (4 Dec 2026) — hotfix/deliveries-shipped-always-off knock-ons: the same plan (shipped jobs on vans, in the pool,
// delivered, brought back, with cutting lists tagged) opened on THIS branch and on origin/main (fake Supabase only).
// Capacity Board, Shipped tab, Saw / Stores work lists, Cutting Lists, In store, Sequence helpers and the "finished" rules
// must come out the same — the hotfix is meant to change Deliveries only. (The Shipped tab's one-line note is reworded on
// purpose — it is blanked before comparing; so are the On/Off Deliveries pill and the ↩ Back to Deliveries button, which change
// by design for a loaded shipped job.)
// Run: node tests/deliveries/h5-knockon.test.js
const { H, makeServer, open, openOld, oldHtml } = require('../dates/attack1-lib');
const res = []; const rec = (n, ok, d) => { res.push(ok); console.log((ok ? 'PASS ' : 'FAIL ') + n + (d ? '  -> ' + String(d).replace(/\s+/g, ' ').slice(0, 900) : '')); };
const S7 = '7. ASSEMBLY COMPLETE', S8 = '8. PALLETED', S9 = '9. JOB SHIPPED', S10 = '10. INSTALLED TO BE INVOICE';
const W0 = '2026-11-30', W1 = '2026-12-07';
const T = (d, h) => d + 'T' + h + ':00:00Z';
const O = (wo, x) => H.order(Object.assign({ wo, dueDate: '2026-12-03', origDueDate: '2026-12-03', plannedWeek: W0, step: S8, cienStep: S8, delv: true, customer: 'ACME', title: 'House ' + wo, value: 1000, floor: '1', unit: wo }, x));
const SH = x => Object.assign({ step: S9, cienStep: S9, shippedAt: '2026-11-20T10:00:00Z', shippedStep: S9 }, x);
const orders = [
  O('K1', SH({ delVeh: 'VOLVO', delDay: 'Thu', delWk: W0 })),
  O('K2', SH({ delVeh: 'IVECO', delDay: 'Fri', delWk: W0, delLoadedAt: T('2026-12-04', '07') })),
  O('K3', SH({ delVeh: 'VOLVO', delDay: 'Wed', delWk: W0, delDelivAt: T('2026-12-02', '12'), delDone: true })),
  O('K4', { step: S9, cienStep: S9, delVeh: 'VOLVO', delDay: 'Thu', delWk: W0 }),
  O('K5', SH({ step: S10, cienStep: S10, shippedStep: S10 })),
  O('K6', SH({ delVeh: 'ARTIC', delDay: 'Mon', delWk: W1 })),
  O('K7', { step: S9, cienStep: S9, shipBack: { at: T('2026-12-01', '10'), by: 'Ann', cs: S9 }, delVeh: 'VOLVO', delDay: 'Thu', delWk: W0 }),
  O('L1', { delVeh: 'VOLVO', delDay: 'Thu', delWk: W0 }),
  O('L2', { step: S7, cienStep: S7, delv: false }),
  O('L3', { step: '5. IN PRODUCTION', cienStep: '5. IN PRODUCTION', delv: false, plannedWeek: W1 }),
  O('L4', { delDelivAt: T('2026-12-01', '12'), delDone: true }),
];
const rows = [{ k: 'saw', item: 'Side', qty: 2, L: 2400, W: 600, mat: 'MFC White', note: '' }, { k: 'fit', item: 'Hinge', qty: 4, mat: 'Blum', note: '' }];
const lists = orders.map((o, i) => ({ id: 'LS' + i, wb: 'W1', sheet: 'H' + i, name: 'List ' + o.wo, project: 'ACME', saw: 1, fit: 1, wos: [o.wo], up: '2026-11-20T09:00:00Z' }));
const sheets = Object.fromEntries(orders.map((o, i) => ['H' + i, rows]));
const row = () => ({ id: 'main', version: 1, nid: 30, settings: { lists, listWBs: { W1: { project: 'ACME', sheets } } }, orders: JSON.parse(JSON.stringify(orders)) });
const SNAP = async () => {
  const norm = s => String(s || '').replace(/\d{1,2}:\d{2}(:\d{2})?/g, '##:##').replace(/\s+/g, ' ').trim();
  const wait = ms => new Promise(r => setTimeout(r, ms));
  const out = {};
  const txt = () => norm(document.getElementById('app').textContent);
  showTab('b'); render(); await wait(80); out.board = txt();
  showTab('h'); render(); await wait(80); out.shipped = txt().replace(/🚚 On Deliveries|Off Deliveries/g, '<pill>').replace(/↩ Back to Deliveries/g, '').replace(/shipped in total\..*?(Past weeks when its week is closed\)|until the driver confirms or the week is closed)\.?/, 'shipped in total. <note>').replace(/\s+/g, ' ');
  showTab('l'); render(); await wait(150); out.lists = txt();
  const a = document.createElement('div');
  for (const m of ['saw', 'fit']) { try { renderWorkList(a, m); out['wl:' + m] = norm(a.textContent); } catch (e) { out['wl:' + m] = 'ERR ' + e.message; } }
  out.fin = DB.orders.map(o => o.wo + ':' + woFinished(o) + ':' + isShipped(o)).join(',');
  out.lfin = (typeof listFinished === 'function' ? lists().map(l => l.id + ':' + listFinished(l)) : []).join(',');
  out.store = typeof inStoreJobs === 'function' ? inStoreJobs().map(x => x.o.wo).join(',') : '';
  out.ln = typeof listsNeeded === 'function' ? (() => { try { return JSON.stringify(listsNeeded(true).map(o => o.wo || o)); } catch (e) { return 'ERR'; } })() : '';
  return out;
};
(async () => {
  if (!oldHtml('origin/main')) { rec('origin/main available', false); process.exit(1); }
  const browser = await H.chromium.launch();
  const NOW = '2026-12-04T09:00:00Z';
  const SN = makeServer(row()), SO = makeServer(row());
  const N = await open(browser, SN, { now: NOW });
  const OL = await openOld(browser, SO, { now: NOW, ref: 'origin/main' });
  await N.page.waitForTimeout(400);
  const A = await N.page.evaluate(SNAP), B = await OL.page.evaluate(SNAP);
  const lbl = { board: 'Capacity Board', shipped: 'Shipped tab (note line blanked)', lists: 'Cutting Lists', 'wl:saw': 'Saw work list', 'wl:fit': 'Stores work list', fin: 'woFinished / isShipped per job', lfin: 'listFinished per list', store: 'In store list', ln: 'Lists needed' };
  // RE-POINTED round 5 (10 Dec) — two NAMED allowed differences vs origin/main, nothing else loosened:
  //  (a) Shipped tab: the branch adds the "✓ Delivered — not yet shipped in Cienapps (N)" section (H1/H2) — cut out before comparing,
  //      and checked separately to list exactly the delivered-not-shipped pool job L4;
  //  (b) Saw / Stores work lists: lists whose jobs are all finished (listFinished) are dropped on the branch (step-follow F1) — the
  //      remaining list blocks must be byte-identical to main's same blocks, main minus the finished lists must equal the branch,
  //      and the header (counts / sheets needed) is compared with its numbers blanked.
  const dSec = /✓ Delivered — not yet shipped in Cienapps \((\d+)\).*?(?=⏸ On hold in Cienapps)/;
  const dm = (A.shipped || '').match(dSec);
  rec('allowed difference (a): branch Shipped tab has the "✓ Delivered — not yet shipped" section with only L4 (1)', !!dm && dm[1] === '1' && /L4/.test(dm[0]) && !/\bK\d|L[123]\b/.test(dm[0].replace(/L4/g, '')), dm ? dm[0].slice(0, 300) : 'no section');
  A.shipped = (A.shipped || '').replace(dSec, '');
  // RE-POINTED saw-stores-van-or-sent round 1 (10 Dec): origin/main is now PR #28 itself, which already has this section — cut it
  // out of main's copy too (the branch's own copy is checked above), so the rest of the Shipped tab is still compared byte for byte.
  B.shipped = (B.shipped || '').replace(dSec, '');
  const finWos = (B.lfin || '').split(',').filter(x => /:true$/.test(x)).map(x => orders[+x.split(':')[0].slice(2)].wo);
  const blocks = t => { const parts = t.replace(/\s*Last update ##:##\s*$/, '').split(/(?=List [A-Z]\d+ ACME)/).map(x => x.trim()); const head = parts.shift().replace(/\d+(\.\d+)?/g, '#'); return { head, parts }; };
  for (const m of ['wl:saw', 'wl:fit']) {
    const a = blocks(A[m] || ''), b = blocks(B[m] || '');
    // the branch's booking chip ("🚚 Volvo Thu 3 Dec", PLAN-saw-stores-scheduled "Cards") — checked, then cut out before comparing
    rec('allowed difference (b) ' + lbl[m] + ': every list shown carries its van booking chip (K7 / L1: 🚚 Volvo Thu 3 Dec)', a.parts.length > 0 && a.parts.every(x => /🚚 Volvo Thu 3 Dec/.test(x)), a.parts.map(x => x.slice(0, 120)).join(' ¦ '));
    a.parts = a.parts.map(x => x.replace(/🚚 Volvo Thu 3 Dec/, '').replace(/\s+/g, ' ')); b.parts = b.parts.map(x => x.replace(/\s+/g, ' '));
    // RE-POINTED saw-stores-van-or-sent round 1 (10 Dec, Garry: "saw/store only see when on a van or when straight to saw button
    // is used"): main (PR #28) already drops the finished lists; the branch also drops lists whose job is not on a van + day
    // (L2 / L3: not ticked for delivery, no van). Worked out from the FIXTURE, not from the app's own rule:
    const onVan = w => { const o = orders.find(x => x.wo === w); return !!(o && o.delv !== false && o.delVeh && o.delDay); };
    const bKeep = b.parts.filter(x => { const w = (x.match(/^List ([A-Z]\d+)/) || [])[1]; return !finWos.includes(w) && onVan(w); });
    if (m === 'wl:saw') rec('allowed difference (b) fixture: the not-booked lists dropped are exactly L2 and L3 (main shows them)', b.parts.filter(x => /^List L[23] /.test(x)).length === 2 && !a.parts.some(x => /^List L[23] /.test(x)), JSON.stringify(a.parts.map(x => x.slice(0, 8))));
    const todo = +(((A[m] || '').match(/TO DO — (\d+)/) || [])[1]);
    rec('allowed difference (b) ' + lbl[m] + ': branch = main minus the finished lists (' + finWos.join(' ') + ') and the not-booked L2 L3, every other list block identical, header same apart from numbers, TO DO count = lists shown',
      a.head === b.head && JSON.stringify(a.parts) === JSON.stringify(bKeep) && todo === a.parts.length && a.parts.length < b.parts.length && a.parts.length > 0,
      JSON.stringify({ headSame: a.head === b.head, branch: a.parts.map(x => x.slice(0, 8)), mainKept: bKeep.map(x => x.slice(0, 8)), todo, A: a.parts.join(' ¦ ').slice(0, 300), B: bKeep.join(' ¦ ').slice(0, 300) }));
    A[m] = B[m] = '<compared above>';
  }
  // re-pointed (health check 14 Dec 2026 — named allowed difference NO_CLEARALL, same as list-window attack2-basics): the board's
  // "Clear All Orders" button was removed on purpose (Garry, 7 Dec). Only when the branch has no such button: take that one button's
  // text out of main's board text; everything else on the board must still read the same as main.
  if (/📸 Offline Snapshot Clear All Orders/.test(B.board || '') && !/Clear All Orders/.test(A.board || '')) {
    B.board = B.board.replace('📸 Offline Snapshot Clear All Orders', '📸 Offline Snapshot');
    rec('(NO_CLEARALL, allowed difference: Clear All Orders button removed) Capacity Board — branch still shows ＋ New Work Order and 📸 Offline Snapshot', /＋ New Work Order 📸 Offline Snapshot/.test(A.board || ''), '');
  }
  for (const k of Object.keys(lbl)) {
    const a = A[k] || '', b = B[k] || ''; let i = 0; while (i < a.length && a[i] === b[i]) i++;
    rec('unchanged vs origin/main: ' + lbl[k], a === b, a === b ? '' : 'BRANCH…' + a.slice(Math.max(0, i - 100), i + 150) + ' ‖ MAIN…' + b.slice(Math.max(0, i - 100), i + 150));
  }
  rec('shipped jobs still on the Shipped tab on the branch (K1 K2 K3 K5 K6)', ['K1', 'K2', 'K3', 'K5', 'K6'].every(w => A.shipped.includes(w)), '');
    // opening a plan with no exportBase yet saves once (settings only — export baseline, not this hotfix); no job may change
  const chg = SN.patches.flatMap(p => (p.orders || []).filter(o => JSON.stringify(o) !== JSON.stringify(orders.find(x => x.wo === o.wo))).map(o => o.wo));
  rec('opening + rendering changed no job in the database on the branch', !chg.length, JSON.stringify(chg));
  rec('no page errors', !(SN.errors || []).filter(e => !/^OLD:/.test(e)).length, (SN.errors || []).join(' | '));
  await N.close(); await OL.close(); await browser.close();
  const f = res.filter(x => !x).length; console.log(f ? 'FAILED ' + f + '/' + res.length : 'ALL PASS ' + res.length + '/' + res.length); process.exit(f ? 1 : 0);
})().catch(e => { console.error('FAIL crashed', e); process.exit(1); });
