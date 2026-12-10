// Tester attack on E with two screens (1 Dec 2026). Shared fake Supabase (tests/stage1/srv.js) — never the live project.
//  A. office closes the week (shipped job not ticked → Past weeks) while the driver's stale phone still shows it on the van and
//     marks it DELIVERED, then saves: the delivery stamp must survive, nothing deleted.
//  B. an OLD screen (origin/main, still open somewhere) shows the hidden shipped jobs in To plan, books one, closes the week, saves:
//     the new screen must not lose any data and must not show a hidden job in the pool.
// Run: node tests/deliveries/e3-attack-twopc.test.js
const L = require('../dates/attack1-lib');
const { H, makeServer, open, openOld, oldHtml, save, reload, w } = L;
const res = []; const rec = (n, ok, d) => { res.push(ok); console.log((ok ? 'PASS ' : 'FAIL ') + n + (d ? '  -> ' + String(d).replace(/\s+/g, ' ').slice(0, 600) : '')); };
const NOW = '2026-12-02T10:00:00Z', W0 = '2026-11-30', W1 = '2026-12-07';
const S8 = '8. PALLETED', S9 = '9. JOB SHIPPED';
const O = (wo, x) => H.order(Object.assign({ wo, dueDate: '2026-12-02', origDueDate: '2026-12-02', plannedWeek: W0, step: S8, cienStep: S8, delv: true, customer: 'ASPECT', title: 'House ' + wo, value: 1000 }, x));
const SH = x => Object.assign({ step: S9, cienStep: S9, shippedAt: '2026-11-28T10:00:00Z', shippedStep: S9 }, x);
const base = () => ({ id: 'main', version: 1, nid: 20, settings: {}, orders: [
  O('WO-B1', SH({ delVeh: 'VOLVO', delDay: 'Tue', delWk: W0 })),   // shipped, on a van this week, not ticked
  O('WO-B2', SH({})),                                              // shipped, pool → hidden on the new screen
  O('WO-B3', { delVeh: 'VOLVO', delDay: 'Tue', delWk: W0 }),       // live, same van
  O('WO-B4', {}),                                                  // live pool
] });
const who = async p => { if (await p.$('#pick-other')) { await p.fill('#pick-other', 'Bob'); await p.click('#pick-ok'); await p.waitForTimeout(150); } };
(async () => {
  const browser = await H.chromium.launch();
  // ---------- A
  {
    const S = makeServer(base());
    const A = await open(browser, S, { now: NOW }), D = await open(browser, S, { now: NOW });
    // driver phone (D) loaded the page before the week was closed
    await A.page.evaluate(async W0 => { window.confirm = () => true; showTab('d'); closeWeek(W0); }, W0); await who(A.page); await A.page.waitForTimeout(1500);
    await save(A.page); await w(300);
    const aRow = JSON.parse(JSON.stringify(S.row.orders.find(o => o.wo === 'WO-B1')));
    // stale phone: still has B1 on Volvo Tue — marks it DELIVERED and saves
    await D.page.evaluate(async () => { const o = DB.orders.find(x => x.wo === 'WO-B1'); const now = new Date().toISOString(); o.delLoadedAt = now; o.delDispAt = now; o.delDelivAt = now; o.delDone = true; o.delivBy = 'Dan'; sched(); clearTimeout(saveT); await saveDB(); });
    await w(800);
    await reload(A.page); await w(200);
    const r = await A.page.evaluate(async () => { const o = DB.orders.find(x => x.wo === 'WO-B1');
      showTab('d'); delTab = '0'; render(); await new Promise(r => setTimeout(r, 100));
      return { delv: o.delv, veh: o.delVeh, day: o.delDay, deliv: o.delDelivAt || '', by: o.delivBy || '', done: o.delDone, on: delOnPage(o), stage: dStage(o),
        where: [...document.querySelectorAll('.dchip[data-dw="WO-B1"]')].map(c => c.closest('[data-cell]') ? 'grid' : 'pool'), n: DB.orders.length, close: closeWeekJobs(thisWk()).some(x => x.wo === 'WO-B1'), shipped: delIsShipped(o) }; });
    const srvB1 = S.row.orders.find(o => o.wo === 'WO-B1');
    rec('A: after Close week the closing PC saved van/day cleared for B1', aRow.delVeh === '' && aRow.delDay === '', JSON.stringify({ v: aRow.delVeh, d: aRow.delDay }));
    rec('A: the stale phone\'s DELIVERED (Dan) survives the merge in the database — not lost', !!(srvB1 && srvB1.delDelivAt && srvB1.delivBy === 'Dan'), JSON.stringify(srvB1 && { v: srvB1.delVeh, d: srvB1.delDay, dl: srvB1.delDelivAt, by: srvB1.delivBy }));
    // re-pointed (Coder, Garry 4 Dec): B1 is shipped, so it is hidden even though delivered — the next Close week still files it
    rec('A: delivered and shipped → not shown on Deliveries, but the next Close week files it — not lost', r.stage === 'deliv' && r.shipped && !r.on && !r.where.length && r.close, JSON.stringify(r));
    /* re-pointed (H1, Garry 7 Dec): a shipped job delivered but NOT on a van is hidden from Deliveries now. What this check protects
       is "not lost from sight": it shows ✓ Delivered on the 📦 Shipped tab, and the next Close week still files it in 📚 Past weeks (once). */
    const sh = await A.page.evaluate(async () => { showTab('h'); render(); await new Promise(r => setTimeout(r, 120));
      const row = [...document.querySelectorAll('#app *')].find(e => e.children.length < 40 && /WO-B1/.test(e.textContent) && /✓ Delivered/.test(e.textContent));
      return { shown: !!row }; });
    rec('A: and it shows ✓ Delivered on the 📦 Shipped tab — not lost from sight', r.stage === 'deliv' && sh.shown, JSON.stringify(Object.assign({}, r, sh)));
    await A.page.evaluate(async W0 => { window.confirm = () => true; showTab('d'); closeWeek(W0); }, W0); await who(A.page); await A.page.waitForTimeout(1500);
    const fl = await A.page.evaluate(() => Object.values(DB.delArchive || {}).flatMap(a => a.jobs.filter(j => j.wo === 'WO-B1').map(j => (j.sh ? 'sh' : '') + (j.vAt ? 'deliv' : ''))));
    rec('A: …and the next Close week files it in 📚 Past weeks as delivered (B1 in two closes: shipped-not-ticked, then delivered)', fl.length === 2 && fl.some(x => /deliv/.test(x) && !/sh/.test(x)), JSON.stringify(fl));
    rec('A: nothing deleted (4 jobs)', r.n === 4 && S.row.orders.length === 4, r.n + '/' + S.row.orders.length);
    rec('A: no page errors', !(S.errors || []).length, (S.errors || []).join(' | '));
    await A.close(); await D.close();
  }
  // ---------- B. old screen (origin/main)
  if (!oldHtml('origin/main')) rec('origin/main available for the old-screen check', false);
  else {
    const S = makeServer(base());
    const N = await open(browser, S, { now: NOW });
    const OL = await openOld(browser, S, { now: NOW, ref: 'origin/main' });
    const oldPool = await OL.page.evaluate(async () => { showTab('d'); delTab = '0'; render(); await new Promise(r => setTimeout(r, 120)); return [...document.querySelectorAll('#dpool .dchip')].map(c => c.dataset.dw).sort(); });
    rec('B: INFO the old screen still shows the shipped B2 in To plan (expected until it reloads the new code)', true, JSON.stringify(oldPool));
    // old screen books hidden B2 on next week's Volvo Mon, saves
    await OL.page.evaluate(async W1 => { const o = DB.orders.find(x => x.wo === 'WO-B2'); o.delVeh = 'VOLVO'; o.delDay = 'Mon'; o.delWk = W1; o.delPlacedBy = 'Old'; o.delPlacedAt = new Date().toISOString(); sched(); clearTimeout(saveT); await saveDB(); }, W1);
    await w(500); await reload(N.page);
    const n1 = await N.page.evaluate(async () => { showTab('d'); delTab = '1'; render(); await new Promise(r => setTimeout(r, 100));
      const o = DB.orders.find(x => x.wo === 'WO-B2'); return { veh: o.delVeh, day: o.delDay, wk: o.delWk, on: delOnPage(o), grid: [...document.querySelectorAll('.del-grid .dchip')].map(c => c.dataset.dw), tab1: (document.querySelector('[data-deltab="1"] .n') || {}).textContent }; });
    rec('B: old screen books the shipped B2 on next week → new screen keeps the booking data (hidden, display only)', n1.veh === 'VOLVO' && n1.day === 'Mon' && n1.wk === W1 && !n1.on && !n1.grid.includes('WO-B2') && n1.tab1 === '(0)', JSON.stringify(n1));
    // old screen closes this week (old rule: B1 back to To plan, "not delivered — rebook")
    await OL.page.evaluate(async W0 => { window.confirm = () => true; showTab('d'); closeWeek(W0); }, W0); await who(OL.page); await OL.page.waitForTimeout(1500);
    await save(OL.page); await w(400);
    await reload(N.page);
    const n2 = await N.page.evaluate(async () => { showTab('d'); delTab = '0'; render(); await new Promise(r => setTimeout(r, 100));
      const g = w => DB.orders.find(x => x.wo === w); const o1 = g('WO-B1');
      return { b1: { delv: o1.delv, veh: o1.delVeh, day: o1.delDay, rb: o1.delRebook || null, on: delOnPage(o1) }, pool: [...document.querySelectorAll('#dpool .dchip')].map(c => c.dataset.dw).sort(),
        arc: Object.values(DB.delArchive || {}).map(a => a.jobs.map(j => j.wo + (j.sh ? ':sh' : '')).join(',')), n: DB.orders.length, badge: document.getElementById('delcnt').textContent }; });
    rec('B: after the OLD screen closes the week, the new screen does not show the shipped B1 in To plan (hidden), tag kept', n2.b1.delv && !n2.b1.on && !n2.pool.includes('WO-B1'), JSON.stringify(n2));
    rec('B: INFO the old screen\'s archive row for B1 has no "shipped — not ticked" mark (old code) and B1 carries an old "rebook" flag', true, JSON.stringify({ arc: n2.arc, rb: n2.b1.rb }));
    rec('B: nothing deleted', n2.n === 4 && S.row.orders.length === 4);
    // the new screen saves something unrelated → must not undo the old screen's work
    await N.page.evaluate(async () => { DB.orders.find(x => x.wo === 'WO-B4').notes = 'x'; sched(); clearTimeout(saveT); await saveDB(); }); await w(400);
    const s2 = S.row.orders.find(o => o.wo === 'WO-B2');
    rec('B: a later save on the new screen keeps the old screen\'s booking of B2 (display rule writes nothing)', s2.delVeh === 'VOLVO' && s2.delDay === 'Mon' && s2.delWk === W1, JSON.stringify({ v: s2.delVeh, d: s2.delDay, w: s2.delWk }));
    const errs = (S.errors || []).filter(e => !/^OLD: /.test(e));
    rec('B: no page errors on the new screen', errs.length === 0, errs.join(' | '));
    await N.close(); await OL.close();
  }
  await browser.close();
  const f = res.filter(x => !x).length; console.log((f ? 'FAILED ' : 'ALL PASS ') + (res.length - f) + '/' + res.length); process.exit(f ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
