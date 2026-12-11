// Tester round 1 (8 Dec) — sequence NUMBER rules (docs/PLAN-seq-number-everywhere.md, seqNoMap). Rules table, Coder doubts 1 + 3,
// two PCs with a different DB.orders order, and a property test over 200 random projects (no duplicates, no gaps, row # = pill #).
// Fake Supabase only. Run: node tests/seq/n1-numbering-rules.test.js
const X = require('./nlib.js');
const { H, rec, sleep, scen, nums } = X;
const J = (wo, f) => Object.assign({ wo, customer: 'Aderrig Homes', title: 'KITCHEN ' + wo, floor: 'G', unit: '1' }, f || {});
(async () => {
  const browser = await H.chromium.launch();
  const S = X.makeServer();
  const t = await X.dev(browser, S, 'office'); const p = t.page;

  // ---- 1. rules table (project P1 = Aderrig Homes, P2 = Lucan Homes)
  await scen(p, {
    orders: [J('WO-A'), J('WO-S', { shippedAt: '2026-10-20T10:00:00Z' }), J('WO-H', { cienHold: true }), J('WO-B'), J('WO-N10'), J('WO-N2'),
      J('WO-R'), J('MAN-1', { manual: true }), J('P-12'), J('P-13'), J('WO-BI-2542-17'), J('WO-Q', { customer: 'Nobody Ltd' }),
      J('WO-DL', { delDone: true }), J('WO-L', { customer: 'Lucan Homes' })],
    rows: [{ id: 'R1', project_id: 'P1', wo: 'WO-A' }, { id: 'R2', project_id: 'P1', wo: 'WO-S' }, { id: 'R3', project_id: 'P1', wo: null },
      { id: 'R4', project_id: 'P1', wo: 'WO-H' }, { id: 'R5', project_id: 'P1', wo: 'WO-R', state: 'removed' }, { id: 'R6', project_id: 'P1', wo: 'WO-X' },
      { id: 'R7', project_id: 'P1', wo: 'WO-B' }, { id: 'R8', project_id: 'P1', wo: 'P-12' }]
  });
  let n = await nums(p, ['WO-A', 'WO-S', 'WO-H', 'WO-B', 'WO-N2', 'WO-N10', 'WO-R', 'MAN-1', 'P-12', 'P-13', 'WO-BI-2542-17', 'WO-Q', 'WO-DL', 'WO-L', 'WO-X']);
  // rows: A=1, S shipped -, waiting=2, H hold -, X (not in planner)=3, B=4, P-12=5; not placed (WO order): WO-N2=6, WO-N10=7, WO-BI-2542-17=8? (woCmp: N2<N10<P-13 by digits: 2,10,13,2542)
  rec('rules: live row 1, shipped row skipped, waiting row counted, on-hold skipped, not-in-planner row counted', n['WO-A'] === '1@P1' && n['WO-S'] === null && n['WO-H'] === null && n['WO-B'] === '4@P1' && n['P-12'] === '5@P1', JSON.stringify(n));
  rec('rules: not placed jobs numbered after the rows in WO-number order (N2 before N10, P-13, coded)', n['WO-N2'] === '6g@P1' && n['WO-N10'] === '7g@P1' && n['P-13'] === '8g@P1' && n['WO-BI-2542-17'] === '9g@P1', JSON.stringify(n));
  rec('rules: removed row WO / hand job / delivered → no number', n['WO-R'] === null && n['MAN-1'] === null && n['WO-DL'] === null, JSON.stringify(n));
  // round 4 (Garry 11 Dec "All jobs need a customer"): a customer not linked to a project → its own customer run from #1
  rec('rules (round 4): customer not linked (WO-Q, "Nobody Ltd") → #1 in the customer run cust:nobody ltd', n['WO-Q'] === '1g@cust:nobody ltd', n['WO-Q']);
  rec('rules: other project numbered on its own from 1', n['WO-L'] === '1g@P2', n['WO-L']);
  const tbl = await p.evaluate(() => { seqMapsDrop(); const m = seqNoMap(); return ['R1', 'R2', 'R3', 'R4', 'R6', 'R7', 'R8'].map(id => (m.row.get(id) || {}).n || (m.row.get(id) || {}).st); });
  rec('PM table # column: 1, shipped, 2, hold, 3, 4, 5', JSON.stringify(tbl) === '[1,"shipped",2,"hold",3,4,5]', JSON.stringify(tbl));
  // release hold → back at its place
  await p.evaluate(() => { DB.orders.find(o => o.wo === 'WO-H').cienHold = false; });
  n = await nums(p, ['WO-A', 'WO-H', 'WO-B', 'WO-N2']);
  rec('hold released: WO-H back at its place (#3), B → 5, not placed shift by one', n['WO-H'] === '3@P1' && n['WO-B'] === '5@P1' && n['WO-N2'] === '7g@P1', JSON.stringify(n));
  // ship WO-A → everyone moves up
  await p.evaluate(() => { DB.orders.find(o => o.wo === 'WO-A').shippedAt = '2026-10-21T08:00:00Z'; });
  n = await nums(p, ['WO-A', 'WO-H', 'WO-B']);
  rec('shipping #1 renumbers the project (H → 2, B → 4)', n['WO-A'] === null && n['WO-H'] === '2@P1' && n['WO-B'] === '4@P1', JSON.stringify(n));

  // ---- 2. Coder doubt 1: stored pid differs from the customer's project
  await scen(p, { orders: [J('WO-1'), J('WO-2', { pid: 'P2' }), J('WO-3'), J('WO-9', { customer: 'Lucan Homes' })], rows: [] });
  n = await nums(p, ['WO-1', 'WO-2', 'WO-3', 'WO-9']);
  rec('doubt 1: job with pid P2 (customer Aderrig) numbered in P2 only', n['WO-2'] === '1g@P2' && n['WO-9'] === '2g@P2' && n['WO-1'] === '1g@P1' && n['WO-3'] === '2g@P1', JSON.stringify(n));
  const start = await p.evaluate(() => ({ p1: seqJobsToStart('P1').map(o => o.wo), p2: seqJobsToStart('P2').map(o => o.wo) }));
  rec('doubt 1: ▶ Start for a project adds exactly the jobs that project numbers (no job started in a project it is not numbered in)',
    JSON.stringify(start.p1) === '["WO-1","WO-3"]' && JSON.stringify(start.p2) === '["WO-2","WO-9"]', JSON.stringify(start));
  // after Start in P1 (WO-2 included per specPidOfWO) → WO-2 moves to P1's rows: the number "jumps" project
  await scen(p, { rows: start.p1.map((w, i) => ({ id: 'S' + i, project_id: 'P1', wo: w })) });
  n = await nums(p, ['WO-2', 'WO-9']);
  rec('doubt 1: after Start in P1, WO-2 (pid P2) keeps its P2 number', n['WO-2'] === '1g@P2', JSON.stringify(n));

  // ---- 3. brought back from Shipped (shipBack) — live again on the board
  await scen(p, { orders: [J('WO-1'), J('WO-2', { delDone: true, delDelivAt: '2026-10-01T10:00:00Z', shipBack: { at: '2026-10-10T10:00:00Z', by: 'Op' } })], rows: [] });
  const bb = await p.evaluate(() => { seqMapsDrop(); const o = DB.orders.find(o => o.wo === 'WO-2'); return { fin: woFinished(o), n: seqNoOf('WO-2') }; });
  rec('brought back to the board (live again, woFinished false) without a row gets a number like any live job', !bb.fin && !!bb.n, JSON.stringify(bb));
  await scen(p, { rows: [{ id: 'B1', project_id: 'P1', wo: 'WO-2' }] });
  const bb2 = await p.evaluate(() => { seqMapsDrop(); return seqNoOf('WO-2'); });
  rec('…and the same job WITH a row is numbered (rows and not-placed agree)', !!bb2 === !!bb.n, JSON.stringify([bb, bb2]));

  // ---- 4. two PCs, DB.orders in a different order → identical numbers
  const mk = seed => { let s = seed; const r = () => (s = (s * 1103515245 + 12345) % 2147483648) / 2147483648; return r; };
  const orders = [], rows = []; const rnd = mk(7);
  for (let i = 0; i < 60; i++) orders.push(J('WO-' + (1000 + Math.floor(rnd() * 900)) + '-' + i, { customer: rnd() < .5 ? 'Aderrig Homes' : 'Lucan Homes', shippedAt: rnd() < .15 ? '2026-10-01T00:00:00Z' : undefined, cienHold: rnd() < .1 }));
  orders.slice(0, 25).forEach((o, i) => rows.push({ id: 'Z' + i, project_id: o.customer === 'Lucan Homes' ? 'P2' : 'P1', wo: o.wo, pos: Math.floor(rnd() * 30) }));
  const all = orders.map(o => o.wo);
  await scen(p, { orders, rows }); const nA = await nums(p, all);
  await scen(p, { orders: orders.slice().reverse(), rows: rows.slice().reverse() }); const nB = await nums(p, all);
  const diff = all.filter(w => nA[w] !== nB[w]);
  rec('two PCs (jobs and rows loaded in a different order) → identical numbers', !diff.length, diff.slice(0, 5).map(w => w + ' ' + nA[w] + ' vs ' + nB[w]).join('; '));

  // ---- 5. property test: 200 random projects — per project the numbers are 1..of with no duplicates, no gaps, and the
  // PM table (row numbers + not placed) and the pills agree
  const prop = await p.evaluate(() => {
    const bad = []; let seed = 99; const rnd = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;
    const P = [...LST.p.values()].slice(0, 2); const pick = a => a[Math.floor(rnd() * a.length)];
    for (let it = 0; it < 200; it++) {
      const orders = [], rows = []; let w = 0;
      for (let i = 0; i < 3 + Math.floor(rnd() * 40); i++) {
        const o = { wo: (rnd() < .1 ? 'P-' : rnd() < .1 ? 'WO-BI-' : 'WO-') + (++w * 7 % 97) + '-' + it + '-' + i, customer: pick(['Aderrig Homes', 'Lucan Homes', 'Nobody', ' NOBODY  ', '', 'Smith Ltd', 'Smith Ltd (Galway)']), value: 1, hours: 1, step: '3. IN PRODUCTION', dueDate: '2026-11-20' };
        const r = rnd(); if (r < .1) o.shippedAt = '2026-10-01T00:00:00Z'; else if (r < .17) o.cienHold = true; else if (r < .2) o.manual = true; else if (r < .23) o.delDone = true; else if (r < .26) o.pid = pick(['P1', 'P2']);
        orders.push(o);
        if (rnd() < .5) rows.push({ id: 'r' + it + '-' + i, project_id: pick(['P1', 'P2']), wo: o.wo, state: rnd() < .1 ? 'removed' : 'matched', pos: Math.floor(rnd() * 50), version: 1 });
      }
      for (let k = 0; k < Math.floor(rnd() * 4); k++) rows.push({ id: 'w' + it + '-' + k, project_id: pick(['P1', 'P2']), wo: null, state: 'waiting', pos: Math.floor(rnd() * 50), version: 1 });
      if (rnd() < .3) rows.push({ id: 'x' + it, project_id: 'P1', wo: 'WO-GONE-' + it, state: 'matched', pos: 1, version: 1 });
      DB.orders = orders; LST.sq.clear(); rows.forEach(r => LST.sq.set(r.id, r)); seqMapsDrop();
      const m = seqNoMap();
      [...m.cg.keys()].forEach(k => { // round 4: every customer run is 1..of, no gaps, no duplicates
        const cn = m.cg.get(k).jobs.map(o => (m.wo.get(seqWoK(o.wo)) || {}).n);
        if (!(cn.length === (m.of.get(k) || 0) && cn.every((x, i) => x === i + 1))) bad.push(it + ' cust ' + k + ' ' + JSON.stringify(cn) + ' of ' + m.of.get(k));
        if (/^cust:/.test(k) && ['P1', 'P2'].includes(k)) bad.push(it + ' project and customer share a group ' + k);
      });
      ['P1', 'P2'].forEach(pid => {
        const rn = seqRows(pid).map(r => (m.row.get(r.id) || {}).n).filter(Boolean), npn = (m.np.get(pid) || []).map(o => (m.wo.get(seqWoK(o.wo)) || {}).n);
        const allN = rn.concat(npn), of = m.of.get(pid) || 0;
        const ok = allN.length === of && allN.every((x, i) => x === i + 1);
        if (!ok) bad.push(it + ' ' + pid + ' ' + JSON.stringify(allN) + ' of ' + of);
        // a pill number must equal its row's number (placed) or its not-placed line
        seqRows(pid).forEach(r => { if (!r.wo) return; const x = seqNoOf(r.wo), rr = m.row.get(r.id) || {}; const o = DB.orders.find(o => seqWoK(o.wo) === seqWoK(r.wo));
          if (o && rr.n && (!x || x.n !== rr.n || x.pid !== pid)) bad.push(it + ' row ' + r.wo + ' row#' + rr.n + ' pill ' + JSON.stringify(x)); });
        // a live job of this project (no row) must have a number
      });
      // every pill: no two WOs share (pid, n)
      const seen = new Map(); m.wo.forEach((v, k) => { const kk = v.pid + '#' + v.n; if (seen.has(kk)) bad.push(it + ' dup ' + kk + ' ' + seen.get(kk) + ' ' + k); seen.set(kk, k); });
      // a numbered job is never shipped / on hold / hand / unlinked
      orders.forEach(o => { const x = seqNoOf(o); if (x && (o.shippedAt || o.cienHold || o.manual || o.delDone)) bad.push(it + ' should have no number ' + o.wo + JSON.stringify(o)); });
      // round 4: every live non-hand, non-hold job has exactly one number — the one exception kept: the PM took the WO out of
      // the project it would be numbered in (a removed row, not a double)
      const gone = seqWoGone();
      orders.forEach(o => { if (o.manual || isOnHold(o) || woFinished(o)) return; const x = seqNoOf(o); if (x) return;
        const k = seqWoK(o.wo), kp = o.pid || keyProj(o) || ''; if (kp && gone.get(kp) && gone.get(kp).has(k)) return;
        bad.push(it + ' live job with NO number ' + o.wo + JSON.stringify(o)); });
      // a customer-run job's group is never a project id, and two different customer keys never merge
      m.cg.forEach((g, k) => { const ks = new Set(g.jobs.map(o => sgPh(sgNorm(o.customer)))); if (ks.size !== 1 || !k.startsWith('cust:')) bad.push(it + ' customer run ' + k + ' mixes ' + [...ks].join('/')); });
    }
    return bad;
  });
  rec('property (200 random projects): numbers 1..n, no duplicates, no gaps, pill = PM table, nothing shipped / held / hand numbered; (round 4) every live non-hand non-hold job has exactly one number, customer runs 1..n', !prop.length, prop.slice(0, 4).join(' | '));

  // ---- 6. same WO typed twice with a different case / trailing space in DB.orders (merge leftovers) → still one number
  await scen(p, { orders: [J('WO-7'), J('wo-7 ', { shippedAt: '2026-10-01T00:00:00Z' })], rows: [{ id: 'C1', project_id: 'P1', wo: 'WO-7' }] });
  const c1 = await p.evaluate(() => { seqMapsDrop(); return seqNoOf('WO-7'); });
  await scen(p, { orders: [J('wo-7 ', { shippedAt: '2026-10-01T00:00:00Z' }), J('WO-7')] });
  const c2 = await p.evaluate(() => { seqMapsDrop(); return seqNoOf('WO-7'); });
  rec('two job records whose WO differs only by case / space: the number does not depend on which loaded first', JSON.stringify(c1) === JSON.stringify(c2), JSON.stringify([c1, c2]));

  // ---- 7. sequence off → nothing numbered
  const off = await p.evaluate(() => { const s = SEQP.st; SEQP.st = 'missing'; seqMapsDrop(); const r = seqNoOf('WO-7'); const b = seqBadge('WO-7'); SEQP.st = s; seqMapsDrop(); return { r, b }; });
  rec('sequence tables missing → no number, no pill', off.r === null && off.b === '', JSON.stringify(off));
  rec('no page errors', !(S.errors || []).length, JSON.stringify(S.errors));
  await browser.close(); X.finish();
})().catch(e => { console.error(e); process.exit(1); });
