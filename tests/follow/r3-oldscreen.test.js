// Tester round 3 — the marker cienShipped with an OLD screen (parent main e43bd38, still open on another PC) in the mix, and two
// new screens importing at once. Same fake database for both screens (never the live project).
// Run: node tests/follow/r3-oldscreen.test.js
const L = require('./lib');
const { H, makeServer, open, rec, info, NOW, S5, S6, S7, S8, S9, S12, O, SH, HDR, XD, w, who, job } = L;
const OLD = (() => { try { return require('child_process').execSync('git show e43bd38:index.html', { cwd: require('path').resolve(__dirname, '../..'), maxBuffer: 64 << 20 }).toString(); } catch (e) { return null; } })();
const row = (wo, st) => [wo, 'Kitchen ' + wo, 'ASPECT', XD('2026-12-16'), st, 1000];
const FILL = [row('WO-L5', S5), row('WO-L6', S6), row('WO-L7', S7)];
const FILLO = [O('WO-L5', { step: S5, cienStep: S5, delv: false }), O('WO-L6', { step: S6, cienStep: S6, delv: false }), O('WO-L7', { step: S7, cienStep: S7, delv: false })];
const st = j => j ? JSON.stringify({ step: j.step, cs: j.cienStep, sh: !!j.shippedAt, mk: j.cienShipped || '', hand: !!j.stepHand, dsd: !!j.delShipD, back: !!j.shipBack }) : 'null';
const openOld = async (browser, S) => { const t = await open(browser, S, { now: NOW });
  await t.page.route(u => /^https:\/\/wpf\.test\/(\?.*)?$/.test(String(u)), r => r.fulfill({ status: 200, contentType: 'text/html', body: OLD }));
  await t.page.goto('https://wpf.test/?view=office'); await t.page.waitForFunction(() => typeof analyzeImport === 'function'); await t.page.evaluate(() => loadDB()); await w(500); return t; };
const imp = async (p, rows) => { await p.evaluate(() => loadDB()); await w(400); const pv = await H.importAoa(p, [HDR, ...rows, ...FILL]); await p.evaluate(() => { window.confirm = () => true; document.getElementById('imp-apply').click(); }); await who(p, 'Ann'); await w(2000); await p.evaluate(() => document.querySelectorAll('.pod-ovl').forEach(x => x.remove())); return pv; };
const fresh = async p => { await p.evaluate(() => loadDB()); await w(500); };
const hand = async (p, wo) => { await fresh(p); await p.evaluate(([wo, v]) => { window.confirm = () => true; stepShipHand(DB.orders.find(o => o.wo === wo), v); }, [wo, S9]); await who(p, 'Ann'); await w(1500); };
const back = async (p, wo) => { await fresh(p); await p.evaluate(wo => { shipBackApply(DB.orders.find(o => o.wo === wo), 'Ann'); sched(); render(); }, wo); await w(1500); };
(async () => {
  const browser = await H.chromium.launch();
  try {
    if (!OLD) { rec('e43bd38 index.html readable', false); return; }
    const orders = [
      O('WO-8101', { delv: false }),                                   // O1 old screen ships (import 9) → new 12 → new 7
      O('WO-8102', { delv: false }),                                   // O2 new hand ship (Cienapps 8) → OLD screen applies 12 → new 7
      O('WO-8103', { delv: true }),                                    // O2b Deliveries ship (Cienapps 8) → OLD 12 → new 7
      O('WO-8104', { delv: false }),                                   // O3 new import 9 (marker) → OLD screen applies 7 → new 7
      O('WO-8105', SH({ delv: false, cienShipped: S9 })),             // O4 old screen saves (edit on another job + an edit on this one)
      O('WO-8106', { delv: false }),                                   // O5 new 9 (marker) → old bring back → old 7 → new hand ship → new 7
      O('WO-8107', { delv: false }),                                   // O5b … same, then new 12 before the 7
      ...FILLO];
    const S = makeServer({ id: 'main', version: 1, nid: 90, settings: {}, orders });
    const N = await open(browser, S, { now: NOW }); const n = N.page;
    const Od = await openOld(browser, S); const o = Od.page;
    rec('old screen really is the e43bd38 code (no shipRevOk)', await o.evaluate(() => typeof shipRevOk === 'undefined') && await n.evaluate(() => typeof shipRevOk === 'function'), '');
    const DBj = wo => S.row.orders.find(x => x.wo === wo);
    // step 1: new screen — hand ship 8102, Deliveries ship 8103; import 9 for 8104, 8106, 8107
    await hand(n, 'WO-8102');
    await fresh(n); await n.evaluate(() => { window.confirm = () => true; showTab('d'); delShipDo([DB.orders.find(o => o.wo === 'WO-8103')]); }); await who(n, 'Ann'); await w(1500);
    await imp(n, [row('WO-8104', S9), row('WO-8106', S9), row('WO-8107', S9)]);
    info('after new-screen step 1 (database)', ['WO-8102', 'WO-8103', 'WO-8104', 'WO-8106'].map(x => x + ' ' + st(DBj(x))).join(' · '));
    // step 2: OLD screen — import ships 8101 (9), holds 8102 / 8103 (12), brings 8104 to 7
    await imp(o, [row('WO-8101', S9), row('WO-8102', S12), row('WO-8103', S12), row('WO-8104', S7)]);
    info('after OLD-screen import (database)', ['WO-8101', 'WO-8102', 'WO-8103', 'WO-8104'].map(x => x + ' ' + st(DBj(x))).join(' · '));
    // O4: old screen edits WO-8105 (notes) and saves
    await fresh(o); await o.evaluate(() => { const j = DB.orders.find(x => x.wo === 'WO-8105'); j.notes = 'old screen note'; sched(); }); await w(2500);
    rec('O4 an old screen saving a job keeps the marker (cienShipped) in the database', DBj('WO-8105').cienShipped === S9 && DBj('WO-8105').notes === 'old screen note', st(DBj('WO-8105')));
    // O5: old screen brings back 8106 / 8107, then old import 7 for both
    await back(o, 'WO-8106'); await back(o, 'WO-8107');
    await imp(o, [row('WO-8106', S7), row('WO-8107', S7)]);
    info('after OLD-screen bring back + 7 (database)', ['WO-8106', 'WO-8107'].map(x => x + ' ' + st(DBj(x))).join(' · '));
    // step 3: new screen — 12 for 8101
    await imp(n, [row('WO-8101', S12)]);
    // O5: new screen hand-ships 8106 / 8107 again; 8107 gets an ON HOLD import
    await hand(n, 'WO-8106'); await hand(n, 'WO-8107');
    await imp(n, [row('WO-8107', S12)]);
    info('before the final new-screen import (database)', ['WO-8101', 'WO-8102', 'WO-8103', 'WO-8104', 'WO-8106', 'WO-8107'].map(x => x + ' ' + st(DBj(x))).join(' · '));
    // step 4: the final new-screen import at 7
    const pv = await imp(n, ['WO-8101', 'WO-8102', 'WO-8103', 'WO-8104', 'WO-8106', 'WO-8107'].map(x => row(x, S7)));
    const rv = (pv.plan && pv.plan.reversed || []).map(x => x.wo);
    await w(1500);
    const J = {}; for (const x of ['WO-8101', 'WO-8102', 'WO-8103', 'WO-8104', 'WO-8106', 'WO-8107']) J[x] = DBj(x);
    info('final (database), reversed by the last import: ' + JSON.stringify(rv), Object.entries(J).map(([k, v]) => k + ' ' + st(v)).join(' · '));
    rec('O1 shipped by an OLD screen import (9, no marker) → new 12 → new 7: reversed', rv.includes('WO-8101') && !J['WO-8101'].shippedAt, st(J['WO-8101']));
    rec('O2 hand-shipped (Cienapps 8) → OLD screen applies ON HOLD → new 7: NOT reversed', !rv.includes('WO-8102') && !!J['WO-8102'].shippedAt, st(J['WO-8102']));
    rec('O2b shipped on Deliveries (Cienapps 8) → OLD screen applies ON HOLD → new 7: NOT reversed', !rv.includes('WO-8103') && !!J['WO-8103'].shippedAt, st(J['WO-8103']));
    const ah = await n.evaluate(() => aheadRows().map(o => o.wo));
    info('O3 import-shipped (marker 9) → OLD screen applies 7 (old code cannot reverse) → new 7 → ' + (J['WO-8104'].shippedAt ? 'still SHIPPED (the reversal is never done)' : 'reversed'), st(J['WO-8104']) + ' · on Export Changes "Ahead": ' + ah.includes('WO-8104'));
    rec('O3 …if it stays shipped while Cienapps says 7, it is at least listed on Export Changes "Ahead"', !J['WO-8104'].shippedAt || ah.includes('WO-8104'), JSON.stringify(ah));
    rec('O5 stale marker left by an old screen (bring back + 7) → planner hand-ships again → new 7: NOT reversed (guard)', !rv.includes('WO-8106') && !!J['WO-8106'].shippedAt, st(J['WO-8106']));
    rec('O5b same, but an ON HOLD import comes between the hand ship and the 7: NOT reversed', !rv.includes('WO-8107') && !!J['WO-8107'].shippedAt, st(J['WO-8107']));
    rec('no page errors (new screen)', !(N.server.errors || []).length, (N.server.errors || []).join(' | '));
    await Od.close(); await N.close();

    // ===== two new screens importing at once (each preview made before the other applied)
    {
      const S2 = makeServer({ id: 'main', version: 1, nid: 90, settings: {}, orders: [O('WO-8201', { delv: false }), O('WO-8202', SH({ delv: false, cienShipped: S9 })), O('WO-8203', SH({ delv: false, cienShipped: S9 })), ...FILLO] });
      const a = await open(browser, S2, { now: NOW }), b = await open(browser, S2, { now: NOW });
      const pa = await H.importAoa(a.page, [HDR, row('WO-8201', S9), row('WO-8202', S7), row('WO-8203', S12), ...FILL]);
      const pb = await H.importAoa(b.page, [HDR, row('WO-8201', S12), row('WO-8202', S12), row('WO-8203', S7), ...FILL]);
      await a.page.evaluate(() => { window.confirm = () => true; document.getElementById('imp-apply').click(); }); await who(a.page, 'Ann');
      await b.page.evaluate(() => { window.confirm = () => true; document.getElementById('imp-apply').click(); }); await who(b.page, 'Bob');
      await w(5000);
      for (const t of [a, b]) await t.page.evaluate(() => document.querySelectorAll('.pod-ovl').forEach(x => x.remove()));
      const D = wo => S2.row.orders.find(x => x.wo === wo);
      info('two PCs: A file 8201=9, 8202=7, 8203=12 · B file 8201=12, 8202=12, 8203=7 · A reversed ' + JSON.stringify((pa.plan.reversed || []).map(x => x.wo)) + ' B reversed ' + JSON.stringify((pb.plan.reversed || []).map(x => x.wo)), ['WO-8201', 'WO-8202', 'WO-8203'].map(x => x + ' ' + st(D(x))).join(' · '));
      const bad = ['WO-8201', 'WO-8202', 'WO-8203'].filter(x => { const j = D(x), r = parseInt(j.cienStep, 10); return (j.shippedAt && !j.cienShipped && !j.stepHand && !j.delShipD && r === 12 && false) || (!j.shippedAt && j.cienShipped) || (j.shippedAt && /^9/.test(j.step) === false && r < 9); });
      rec('two PCs: no job left half-and-half (marker on an unshipped job, or shipped with a step below 9)', !bad.length, bad.map(x => x + ' ' + st(D(x))).join(' · '));
      const j1 = D('WO-8201');
      rec('two PCs: 8201 shipped by A (9) then B (stale file) says 12: still shipped and the marker kept (the hold is not progress)', !!j1.shippedAt && j1.cienShipped === S9, st(j1));
      rec('two PCs: the database copy, A and B agree after a reload', await (async () => { await a.page.evaluate(() => loadDB()); await b.page.evaluate(() => loadDB()); await w(600); const x = await job(a.page, 'WO-8202'), y = await job(b.page, 'WO-8202'); return st(x) === st(y) && st(x) === st(D('WO-8202')); })(), st(D('WO-8202')));
      rec('two PCs: no page errors', !(S2.errors || []).length && !(a.server.errors || []).length && !(b.server.errors || []).length, (S2.errors || []).join(' | '));
      await a.close(); await b.close();
    }
  } catch (e) { rec('test crashed', false, e.stack); }
  await L.done(browser);
})();
