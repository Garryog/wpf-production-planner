// Tester round 4 (confirmation) — Coder 1b5b733 (woFinished guard on the import auto-tags), 1910665 (plShip), 915a44f (stale
// cienShipped cleared by a planner ship ahead of Cienapps). Fake Supabase only (tests/stage1/srv.js) — never the live project.
// Run: node tests/follow/r4-confirm.test.js   (WO numbers need digits — "WO-DH" is read as a totals row by the importer)
const L = require('./lib');
const { H, makeServer, open, rec, info, NOW, W0, S5, S6, S7, S8, S9, S12, O, SH, HDR, XD, w, who, closeIt, job } = L;
const OLD = (() => { try { return require('child_process').execSync('git show e43bd38:index.html', { cwd: require('path').resolve(__dirname, '../..'), maxBuffer: 64 << 20 }).toString(); } catch (e) { return null; } })();
const row = (wo, st) => [wo, 'Kitchen ' + wo, 'ASPECT', XD('2026-12-16'), st, 1000];
const FILL = [row('WO-L5', S5), row('WO-L6', S6), row('WO-L7', S7)];
const FILLO = [O('WO-L5', { step: S5, cienStep: S5, delv: false }), O('WO-L6', { step: S6, cienStep: S6, delv: false }), O('WO-L7', { step: S7, cienStep: S7, delv: false })];
const DV = (d, h) => ({ delDelivAt: d + 'T' + (h || '12') + ':00:00Z', delDone: true, delivBy: 'Dan' });
const st = j => j ? JSON.stringify({ step: j.step, cs: j.cienStep, delv: !!j.delv, done: !!j.delDone, sh: !!j.shippedAt, mk: j.cienShipped || '', pl: !!j.plShip, hand: !!j.stepHand, dsd: !!j.delShipD, back: !!j.shipBack, hold: !!j.cienHold, ovr: j.delvOverride || '' }) : 'null';
const imp = async (p, rows) => { await p.evaluate(() => loadDB()); await w(400); const pv = await H.importAoa(p, [HDR, ...rows, ...FILL]); await p.evaluate(() => { window.confirm = () => true; document.getElementById('imp-apply').click(); }); await who(p, 'Ann'); await w(2000); await p.evaluate(() => document.querySelectorAll('.pod-ovl').forEach(x => x.remove())); return pv; };
const fresh = async p => { await p.evaluate(() => loadDB()); await w(500); };
const hand = async (p, wo) => { await fresh(p); await p.evaluate(([wo, v]) => { window.confirm = () => true; stepShipHand(DB.orders.find(o => o.wo === wo), v); }, [wo, S9]); await who(p, 'Ann'); await w(1500); };
const back = async (p, wo) => { await fresh(p); await p.evaluate(wo => { shipBackApply(DB.orders.find(o => o.wo === wo), 'Ann'); sched(); render(); }, wo); await w(1500); };
const openOld = async (browser, S) => { const t = await open(browser, S, { now: NOW });
  await t.page.route(u => /^https:\/\/wpf\.test\/(\?.*)?$/.test(String(u)), r => r.fulfill({ status: 200, contentType: 'text/html', body: OLD }));
  await t.page.goto('https://wpf.test/?view=office'); await t.page.waitForFunction(() => typeof analyzeImport === 'function'); await t.page.evaluate(() => loadDB()); await w(500); return t; };
const filedCount = (S, wo) => Object.values((S.row.settings || {}).delArchive || {}).filter(a => !a.off).flatMap(a => a.jobs.map(j => j.wo)).filter(x => x === wo).length;

(async () => {
  const browser = await H.chromium.launch();
  const killer = setTimeout(() => { console.log('FAIL hard timeout (240 s)'); process.exit(2); }, 240000);
  try {
    // ================= 1. delivered + filed jobs over 3 weeks of imports; brought back; ship then reverse
    {
      const orders = [
        O('WO-A1', Object.assign({ delVeh: 'VOLVO', delDay: 'Mon', delWk: W0 }, DV('2026-12-14', '11'))),        // booked, delivered, Cienapps 8
        O('WO-A2', Object.assign({ step: S7, cienStep: S7 }, DV('2026-12-15'))),                                  // pool, delivered, Cienapps 7 (step-up 7→8 later)
        O('WO-A3', Object.assign({ step: S6, cienStep: S6 }, DV('2026-12-15'))),                                  // delivered at 6, goes ON HOLD then released 8
        O('WO-B1', SH(Object.assign({ step: S9, cienStep: S7, shippedStep: S9, stepHand: { from: S7, to: S9, at: '2026-12-15T08:00:00Z', by: 'Ann' }, plShip: { at: '2026-12-15T08:00:00Z', by: 'Ann' } }, DV('2026-12-15')))), // hand-shipped at 7, delivered → brought back
        O('WO-C1', Object.assign({ step: S7, cienStep: S7 }, DV('2026-12-15'))),                                  // delivered/filed, Cienapps later 9 then 7
        ...FILLO];
      const S = makeServer({ id: 'main', version: 1, nid: 90, settings: {}, orders });
      const D = wo => S.row.orders.find(x => x.wo === wo);
      let A = await open(browser, S, { now: NOW }); let p = A.page;
      await closeIt(p, W0); await w(1500);
      info('after Close week 14 Dec', ['WO-A1', 'WO-A2', 'WO-A3', 'WO-B1', 'WO-C1'].map(x => x + ' ' + st(D(x)) + ' filed×' + filedCount(S, x)).join(' · '));
      // bring back B1 (on purpose) — planner says it is not done
      await back(p, 'WO-B1');
      info('B1 after ↩ bring back', st(D('WO-B1')));
      rec('B1 ↩ bring back clears plShip', !D('WO-B1').plShip && !D('WO-B1').shippedAt, st(D('WO-B1')));
      // week 1 imports: same steps; then A2 7→8 (step-up), A3 → 12; B1 7→8 (step-up, brought back → tag); C1 → 9
      const pv1 = await imp(p, [row('WO-A1', S8), row('WO-A2', S7), row('WO-A3', S6), row('WO-B1', S7), row('WO-C1', S7)]);
      const pv2 = await imp(p, [row('WO-A1', S8), row('WO-A2', S8), row('WO-A3', S12), row('WO-B1', S8), row('WO-C1', S9)]);
      info('week 1 import 2 auto-tag list', JSON.stringify(pv2.plan && pv2.plan.autoTag));
      rec('W1: delivered+filed A1 (8, same) not re-tagged', !D('WO-A1').delv, st(D('WO-A1')));
      rec('W1: delivered+filed A2 step-up 7→8 not re-tagged', !D('WO-A2').delv && D('WO-A2').step === S8, st(D('WO-A2')));
      rec('W1: brought-back B1 (hand ship undone, Cienapps 7→8) IS auto-tagged', !!D('WO-B1').delv, st(D('WO-B1')));
      rec('W1: C1 shipped by Cienapps 9 (marker set)', !!D('WO-C1').shippedAt && D('WO-C1').cienShipped === S9, st(D('WO-C1')));
      await A.close();
      // week 2 (Wed 23 Dec): A3 released from hold to 8; C1 reversed 9→7
      A = await open(browser, S, { now: '2026-12-23T10:00:00Z' }); p = A.page;
      const pv3 = await imp(p, [row('WO-A1', S8), row('WO-A2', S8), row('WO-A3', S8), row('WO-B1', S8), row('WO-C1', S7)]);
      const rv = (pv3.plan && pv3.plan.reversed || []).map(x => x.wo);
      rec('W2: delivered+filed A3 released from ON HOLD → 8: NOT back in To plan', !D('WO-A3').delv, st(D('WO-A3')));
      rec('W2: C1 reversed by Cienapps 9→7 (F4)', rv.includes('WO-C1') && !D('WO-C1').shippedAt && !D('WO-C1').cienShipped, st(D('WO-C1')));
      const c1 = D('WO-C1');
      const onDel = await p.evaluate(() => delAll().map(o => o.wo));
      info('FOR GARRY C1 end state (delivered + filed 14 Dec, Cienapps 9 then back to 7)', st(c1) + ' delDelivAt=' + (c1.delDelivAt || '') + ' delRebook=' + JSON.stringify(c1.delRebook || null) + ' on Deliveries=' + onDel.includes('WO-C1') + ' woFinished=' + await p.evaluate(() => woFinished(DB.orders.find(o => o.wo === 'WO-C1'))));
      await closeIt(p, '2026-12-21'); await w(1500);
      await A.close();
      // week 3 (Wed 30 Dec, year end)
      A = await open(browser, S, { now: '2026-12-30T10:00:00Z' }); p = A.page;
      await imp(p, [row('WO-A1', S8), row('WO-A2', S8), row('WO-A3', S8), row('WO-B1', S8), row('WO-C1', S7)]);
      await closeIt(p, '2026-12-28'); await w(1500);
      for (const x of ['WO-A1', 'WO-A2', 'WO-A3']) rec('3 weeks: ' + x + ' never re-tagged and filed exactly once', !D(x).delv && filedCount(S, x) === 1, st(D(x)) + ' filed×' + filedCount(S, x));
      info('after 3 weeks', ['WO-B1', 'WO-C1'].map(x => x + ' ' + st(D(x)) + ' filed×' + filedCount(S, x)).join(' · '));
      rec('no page errors (section 1)', !(S.errors || []).length, (S.errors || []).join(' | '));
      await A.close();
    }
    // ================= 2. live jobs: step-up tag at 6/7/8, released from hold → To plan, hand-untick respected
    {
      const orders = [O('WO-D6', { step: S5, cienStep: S5, delv: false }), O('WO-D7', { step: S6, cienStep: S6, delv: false }), O('WO-D8', { step: S7, cienStep: S7, delv: false }),
        O('WO-4401', { step: S7, cienStep: S7, delv: false }), O('WO-4402', { step: S6, cienStep: S6, delv: false, delvOverride: S7 }), O('WO-4403', { step: S6, cienStep: S6, delv: false, delvOverride: S8 }), ...FILLO];
      const S = makeServer({ id: 'main', version: 1, nid: 90, settings: {}, orders }); const D = wo => S.row.orders.find(x => x.wo === wo);
      const A = await open(browser, S, { now: NOW }); const p = A.page;
      await imp(p, [row('WO-D6', S6), row('WO-D7', S7), row('WO-D8', S8), row('WO-4401', S12), row('WO-4402', S7), row('WO-4403', S8)]);
      rec('live job step-up 5→6 / 6→7 / 7→8 auto-tagged', ['WO-D6', 'WO-D7', 'WO-D8'].every(x => D(x).delv), ['WO-D6', 'WO-D7', 'WO-D8'].map(x => x + st(D(x))).join(' '));
      rec('hand-untick at 7: 6→7 not tagged; untick at 8: 6→8 not tagged', !D('WO-4402').delv && !D('WO-4403').delv, st(D('WO-4402')) + st(D('WO-4403')));
      rec('held job not tagged while ON HOLD', !D('WO-4401').delv, st(D('WO-4401')));
      await imp(p, [row('WO-4401', S8), row('WO-4402', S8)]);
      rec('released from ON HOLD → 8: back on Deliveries (To plan)', !!D('WO-4401').delv && !D('WO-4401').delDay, st(D('WO-4401')));
      rec('untick at 7 then Cienapps 8 (further): tagged', !!D('WO-4402').delv, st(D('WO-4402')));
      rec('no page errors (section 2)', !(S.errors || []).length, (S.errors || []).join(' | '));
      await A.close();
    }
    // ================= 3. Deliveries 📦 Shipped clears a stale marker; Undo restores it and plShip exactly
    {
      const PL0 = { at: '2026-12-01T08:00:00Z', by: 'OldPC' };
      const orders = [O('WO-E1', { cienShipped: S9 }),                                         // stale marker, Cienapps 8
        O('WO-E2', { step: S9, cienStep: S8, cienShipped: S9, shipBack: { at: '2026-12-10T08:00:00Z', by: 'Ann', cs: S9 }, plShip: PL0 }), // step 9 not shipped (else-branch), leftover plShip
        O('WO-E3', { cienStep: S9, step: S9, cienShipped: S9, shipBack: { at: '2026-12-10T08:00:00Z', by: 'Ann', cs: S9 } }), // Cienapps really 9 → marker kept
        ...FILLO];
      const S = makeServer({ id: 'main', version: 1, nid: 90, settings: {}, orders }); const D = wo => S.row.orders.find(x => x.wo === wo);
      const A = await open(browser, S, { now: NOW }); const p = A.page;
      const before = {}; for (const x of ['WO-E1', 'WO-E2', 'WO-E3']) before[x] = JSON.parse(JSON.stringify(D(x)));
      await p.evaluate(() => { window.confirm = () => true; showTab('d'); delShipDo(['WO-E1', 'WO-E2', 'WO-E3'].map(x => DB.orders.find(o => o.wo === x))); }); await who(p, 'Ann'); await w(1500);
      const mid = {}; for (const x of ['WO-E1', 'WO-E2', 'WO-E3']) mid[x] = await job(p, x);
      info('after 📦 Shipped', Object.entries(mid).map(([k, v]) => k + ' ' + st(v)).join(' · '));
      rec('E1 shipped (Cienapps 8): stale marker cleared, plShip set', !!mid['WO-E1'].shippedAt && !mid['WO-E1'].cienShipped && !!mid['WO-E1'].plShip, st(mid['WO-E1']));
      rec('E2 step 9 brought back (Cienapps 8): stale marker cleared', !!mid['WO-E2'].shippedAt && !mid['WO-E2'].cienShipped, st(mid['WO-E2']) + ' plShip=' + JSON.stringify(mid['WO-E2'].plShip));
      info('E2 (else-branch ship, step already 9): plShip after ship = ' + JSON.stringify(mid['WO-E2'].plShip || null) + ' (old leftover was ' + JSON.stringify(PL0) + ')', '');
      rec('E3 Cienapps really at 9: marker kept', mid['WO-E3'].cienShipped === S9, st(mid['WO-E3']));
      const clicked = await p.evaluate(() => { const b = document.getElementById('ship-undo-b'); if (!b) return false; b.click(); return true; });
      await w(2000);
      rec('Undo bar present within 10 s and clicked', clicked, '');
      const K = ['step', 'shippedAt', 'shippedStep', 'stepHand', 'installedAt', 'shipBack', 'delShipD', 'plShip', 'cienShipped', 'delv', 'delDay', 'delVeh'];
      for (const x of ['WO-E1', 'WO-E2', 'WO-E3']) { const a = D(x), b = before[x]; const diff = K.filter(k => JSON.stringify(a[k]) !== JSON.stringify(b[k]));
        rec('Undo: ' + x + ' back exactly (marker, plShip, step, shipBack)', !diff.length, diff.map(k => k + ': ' + JSON.stringify(b[k]) + ' → ' + JSON.stringify(a[k])).join('; ')); }
      rec('no page errors (section 3)', !(S.errors || []).length, (S.errors || []).join(' | '));
      await A.close();
    }
    // ================= 4. plShip lifecycle and the old-data guess
    {
      const orders = [O('WO-F1', { delv: false }), O('WO-F2', { delv: true }), O('WO-F3', { delv: false }), O('WO-F4', { delv: false }), O('WO-F5', { delv: false }),
        O('WO-G1', { delv: false }), O('WO-G2', { delv: false }), O('WO-G3', { delv: false }), O('WO-G4', { delv: false }), ...FILLO];
      const S = makeServer({ id: 'main', version: 1, nid: 90, settings: {}, orders }); const D = wo => S.row.orders.find(x => x.wo === wo);
      const N = await open(browser, S, { now: NOW }); const n = N.page;
      for (const x of ['WO-F1', 'WO-F3', 'WO-F4', 'WO-F5', 'WO-G1', 'WO-G2', 'WO-G3', 'WO-G4']) await hand(n, x);
      await fresh(n); await n.evaluate(() => { window.confirm = () => true; showTab('d'); delShipDo([DB.orders.find(o => o.wo === 'WO-F2')]); }); await who(n, 'Ann'); await w(1500);
      rec('plShip set by the step box (F1) and by Deliveries 📦 Shipped (F2, Cienapps 8)', !!D('WO-F1').plShip && typeof D('WO-F1').plShip.by === 'string' && !!D('WO-F2').plShip, JSON.stringify([D('WO-F1').plShip, D('WO-F2').plShip]));
      await back(n, 'WO-F3');
      rec('↩ Back to board clears plShip', !D('WO-F3').plShip, st(D('WO-F3')));
      // F4: Cienapps catches up (9) then reverses (7) → reversed, plShip cleared
      await imp(n, [row('WO-F4', S9)]); const f4a = JSON.parse(JSON.stringify(D('WO-F4')));
      const pvR = await imp(n, [row('WO-F4', S7)]);
      info('F4 hand-shipped, import 9 (already shipped so plShip kept?) = ' + st(f4a), '');
      rec('F4 hand ship → Cienapps 9 → Cienapps 7: reversed (Cienapps itself said shipped), plShip cleared', (pvR.plan.reversed || []).some(x => x.wo === 'WO-F4') && !D('WO-F4').shippedAt && !D('WO-F4').plShip, st(D('WO-F4')));
      // F5: hand ship at 8 → new-screen 12 → 7 : not reversed
      await imp(n, [row('WO-F5', S12)]); const pv5 = await imp(n, [row('WO-F5', S7)]);
      rec('F5 hand ship at 8 → 12 → 7 (new screens only): NOT reversed', !(pv5.plan.reversed || []).some(x => x.wo === 'WO-F5') && !!D('WO-F5').shippedAt, st(D('WO-F5')));
      if (OLD) {
        const Od = await openOld(browser, S); const o = Od.page;
        // O2: hand-shipped (G1) → OLD screen 12 (deletes stepHand) → new 7
        await imp(o, [row('WO-G1', S12)]);
        info('G1 after OLD screen ON HOLD import', st(D('WO-G1')));
        const pvG = await imp(n, [row('WO-G1', S7)]);
        rec('O2: hand ship → OLD screen ON HOLD → new 7: NOT reversed (plShip survives the old screen)', !(pvG.plan.reversed || []).some(x => x.wo === 'WO-G1') && !!D('WO-G1').shippedAt, st(D('WO-G1')));
        // Coder's doubt: OLD screen brings G2 back (plShip left), then new import 9, then new 7
        await back(o, 'WO-G2'); info('G2 after OLD-screen bring back', st(D('WO-G2')));
        await imp(n, [row('WO-G2', S9)]); info('G2 after new import 9', st(D('WO-G2')));
        const pvG2 = await imp(n, [row('WO-G2', S7)]);
        rec('doubt A: plShip left by OLD bring back → new import 9 → new 7: reversed', (pvG2.plan.reversed || []).some(x => x.wo === 'WO-G2') && !D('WO-G2').shippedAt, st(D('WO-G2')));
        // variant: OLD bring back, OLD import 9 (no marker, plShip left), new 12, new 7
        await back(o, 'WO-G3'); await imp(o, [row('WO-G3', S9)]); info('G3 after OLD bring back + OLD import 9', st(D('WO-G3')));
        await imp(n, [row('WO-G3', S12)]); info('G3 after new 12', st(D('WO-G3')));
        const pvG3 = await imp(n, [row('WO-G3', S7)]);
        const r3 = (pvG3.plan.reversed || []).some(x => x.wo === 'WO-G3');
        info('doubt B: OLD bring back → OLD import 9 → new 12 → new 7: ' + (r3 ? 'REVERSED' : 'REFUSED — stays shipped while Cienapps says 7'), st(D('WO-G3')) + ' Ahead list: ' + (await n.evaluate(() => aheadRows().map(o => o.wo))).includes('WO-G3'));
        rec('doubt B: reversed (Cienapps itself said 9 via the old screen)', r3, st(D('WO-G3')));
        // doubt C: everything before the last import on OLD screens — OLD bring back, OLD 9, OLD 12 — then new 7
        await back(o, 'WO-G4'); await imp(o, [row('WO-G4', S9)]); await imp(o, [row('WO-G4', S12)]); info('G4 after OLD bring back + OLD 9 + OLD 12', st(D('WO-G4')));
        const pvG4 = await imp(n, [row('WO-G4', S7)]); const r4 = (pvG4.plan.reversed || []).some(x => x.wo === 'WO-G4');
        const ah4 = (await n.evaluate(() => aheadRows().map(o => o.wo))).includes('WO-G4');
        info('doubt C: OLD bring back → OLD 9 → OLD 12 → new 7: ' + (r4 ? 'REVERSED' : 'REFUSED — stays shipped while Cienapps says 7'), st(D('WO-G4')) + ' · on Export Changes "Ahead": ' + ah4);
        rec('doubt C: if refused, it is at least on Export Changes "Ahead" (office can see the mismatch)', r4 || ah4, st(D('WO-G4')));
        await Od.close();
      } else rec('e43bd38 index.html readable', false);
      rec('no page errors (section 4)', !(S.errors || []).length && !(N.server.errors || []).length, (S.errors || []).join(' | '));
      await N.close();
    }
  } catch (e) { rec('test crashed', false, e.stack); }
  clearTimeout(killer);
  await L.done(browser);
})();
