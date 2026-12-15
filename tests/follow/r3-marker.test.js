// Tester round 3 — the explicit marker cienShipped (Coder 5ae31a1) + ON HOLD never catching up (6f930ce).
// Every row of the marker lifecycle table, for a hand ship (stepShipHand), a Deliveries ship (delShipDo) and an import ship.
// Each job runs a small script of planner actions and Cienapps imports; all jobs share the same import rounds.
// Tokens: 'H' hand ship to 9 · 'D' 📦 shipped on Deliveries · 'B' ↩ Bring back to board · step text = that job's Cienapps step in the
// next import ('' = blank cell, 'MISS' = not in that file). Fake Supabase only. Run: node tests/follow/r3-marker.test.js
const L = require('./lib');
const { H, makeServer, open, rec, info, NOW, S5, S6, S7, S8, S9, S10, S11, S12, O, HDR, XD, w, who, job } = L;
const row = (wo, st) => [wo, 'Kitchen ' + wo, 'ASPECT', XD('2026-12-16'), st, 1000];
const FILL = [row('WO-L5', S5), row('WO-L6', S6), row('WO-L7', S7)];
const UNREC = 'QC RECHECK';
const SCR = {
  // A: 9 → 12 → 7 reversed (+ J: after the reversal, ship again then 7 → NOT reversed)
  'WO-7101': ['H', S9, S12, S7, 'H', S7], 'WO-7102': ['D', S9, S12, S7, 'D', S7], 'WO-7104': [S9, S12, S7, 'H', S7], 'WO-7103': [S9, S12, S7, 'D', S7],
  // B: 8 → 12 → 7 stays shipped (planner ship, Cienapps never said 9)
  'WO-7105': ['H', S12, S7], 'WO-7106': ['D', S12, S7],
  // C: 8 → 12 → 8 stays shipped
  'WO-7107': ['H', S12, S8], 'WO-7108': ['D', S12, S8],
  // D: 9 → 12 → 9 stays
  'WO-7109': ['H', S9, S12, S9], 'WO-7110': ['D', S9, S12, S9], 'WO-7111': [S9, S12, S9],
  // E: 9 → (planner brings it back) → 7: marker cleared; then hand ship again → 7: NOT reversed
  'WO-7112': ['H', S9, 'B', S7, 'H', S7], 'WO-7113': ['D', S9, 'B', S7, 'D', S7], 'WO-7114': [S9, 'B', S7, 'H', S7],
  // F: 9 → blank → missing → 7 reversed
  'WO-7115': ['H', S9, '', 'MISS', S7], 'WO-7116': ['D', S9, '', 'MISS', S7], 'WO-7117': [S9, '', 'MISS', S7],
  // G: unrecognised step text keeps the marker → 7 reversed
  'WO-7118': ['H', S9, UNREC, S7], 'WO-7119': ['D', S9, UNREC, S7], 'WO-7120': [S9, UNREC, S7],
  // extra: 10 → 12 → 9 → 7 (marker follows the latest shipped step, then reversed)
  'WO-7121': [S10, S12, S9, S7],
  // extra: 9 → 12 → 12 → missing → 8 reversed
  'WO-7122': [S9, S12, S12, 'MISS', S8],
  // extra (question): Cienapps 9 → planner brings it back → ON HOLD → planner ships by hand again → 7
  'WO-7123': [S9, 'B', S12, 'H', S7],
  // extra: hand ship while Cienapps 8, then Cienapps 9, then planner hand to 10, then 7 → reversed (Cienapps had 9)
  'WO-7124': ['H', S9, 'H10', S7],
};
const LBL = {'WO-7101':'AH','WO-7102':'AD','WO-7103':'AI2','WO-7104':'AI','WO-7105':'BH','WO-7106':'BD','WO-7107':'CH','WO-7108':'CD','WO-7109':'DH','WO-7110':'DD','WO-7111':'DI','WO-7112':'EH','WO-7113':'ED','WO-7114':'EI','WO-7115':'FH','WO-7116':'FD','WO-7117':'FI','WO-7118':'GH','WO-7119':'GD','WO-7120':'GI','WO-7121':'XI10','WO-7122':'XI12','WO-7123':'KI','WO-7124':'MH'};
const KIND = wo => { const l = LBL[wo] || ''; return /H$/.test(l) ? 'H' : /D$/.test(l) ? 'D' : 'I'; };
(async () => {
  const browser = await H.chromium.launch();
  try {
    const orders = Object.keys(SCR).map(wo => O(wo, { step: S8, cienStep: S8, delv: true }))
      .concat([O('WO-L5', { step: S5, cienStep: S5, delv: false }), O('WO-L6', { step: S6, cienStep: S6, delv: false }), O('WO-L7', { step: S7, cienStep: S7, delv: false })]);
    const S = makeServer({ id: 'main', version: 1, nid: 90, settings: {}, orders });
    const A = await open(browser, S, { now: NOW }); const p = A.page;
    const act = async (wo, t) => {
      if (t === 'H' || t === 'H10') { await p.evaluate(([wo, v]) => { window.confirm = () => true; stepShipHand(DB.orders.find(o => o.wo === wo), v); }, [wo, t === 'H' ? S9 : S10]); await who(p, 'Ann'); await w(150); }
      else if (t === 'D') { await p.evaluate(wo => { window.confirm = () => true; showTab('d'); delShipDo([DB.orders.find(o => o.wo === wo)]); }, wo); await who(p, 'Ann'); await w(150); await p.evaluate(() => document.querySelectorAll('.pod-ovl').forEach(x => x.remove())); }
      else if (t === 'B') await p.evaluate(wo => { shipBackApply(DB.orders.find(o => o.wo === wo), 'Ann'); sched(); render(); }, wo);
    };
    const isAct = t => ['H', 'H10', 'D', 'B'].includes(t);
    const pos = Object.fromEntries(Object.keys(SCR).map(k => [k, 0]));
    const hist = Object.fromEntries(Object.keys(SCR).map(k => [k, []]));
    const st = j => ({ step: j.step, cs: j.cienStep, sh: !!j.shippedAt, mk: j.cienShipped || '', hand: !!j.stepHand, dsd: !!j.delShipD, back: !!j.shipBack });
    for (let round = 0; round < 8; round++) {
      const rows = [];
      for (const wo of Object.keys(SCR)) {
        const s = SCR[wo];
        while (pos[wo] < s.length && isAct(s[pos[wo]])) { await act(wo, s[pos[wo]]); hist[wo].push(s[pos[wo]] + '→' + JSON.stringify(st(await job(p, wo)))); pos[wo]++; }
        if (pos[wo] < s.length) { const t = s[pos[wo]++]; if (t !== 'MISS') rows.push(row(wo, t)); hist[wo].push('imp ' + (t === '' ? 'blank' : t.split('.')[0])); }
      }
      if (!rows.length) break;
      await w(1200);
      const pv = await H.importAoa(p, [HDR, ...rows, ...FILL]);
      const rv = (pv.plan && pv.plan.reversed || []).map(x => x.wo);
      await p.evaluate(() => { window.confirm = () => true; document.getElementById('imp-apply').click(); }); await who(p, 'Ann'); await w(1800);
      await p.evaluate(() => document.querySelectorAll('.pod-ovl').forEach(x => x.remove()));
      for (const wo of Object.keys(SCR)) { const j = await job(p, wo); const h = hist[wo]; if (h.length && /^imp /.test(h[h.length - 1])) h[h.length - 1] += (rv.includes(wo) ? ' [REVERSED]' : '') + '→' + JSON.stringify(st(j)); }
    }
    const J = {}; for (const wo of Object.keys(SCR)) J[wo] = await job(p, wo);
    const H_ = wo => hist[wo].join(' | ');
    const revCount = wo => hist[wo].filter(x => /\[REVERSED\]/.test(x)).length;
    const shipped = wo => !!J[wo].shippedAt;
    for (const wo of Object.keys(SCR)) info(wo + ' (' + LBL[wo] + ')', H_(wo));
    // A
    for (const wo of ['WO-7101', 'WO-7102', 'WO-7104', 'WO-7103']) {
      const h = hist[wo]; const iRev = h.findIndex(x => /\[REVERSED\]/.test(x));
      rec('A [' + KIND(wo) + '] ' + wo + ' 9 → 12 → 7: reversed at the 7, marker cleared by the reversal', iRev >= 0 && /imp 7/.test(h[iRev]) && /"mk":""/.test(h[iRev]) && /"sh":false/.test(h[iRev]), H_(wo));
      rec('J [' + KIND(wo) + '] ' + wo + ' after the reversal, shipped again by the planner, then import 7: NOT reversed (only one reversal, still shipped)', revCount(wo) === 1 && shipped(wo), H_(wo));
    }
    // B / C
    for (const wo of ['WO-7105', 'WO-7106', 'WO-7107', 'WO-7108']) rec((LBL[wo][0]) + ' [' + KIND(wo) + '] ' + wo + ' planner ship at Cienapps 8 → 12 → ' + (LBL[wo][0] === 'B' ? '7' : '8') + ': stays shipped, never a marker', !revCount(wo) && shipped(wo) && !hist[wo].some(x => /"mk":"9/.test(x)), H_(wo));
    rec('B/C [H] the set-by-hand mark (stepHand) survives the ON HOLD import', hist['WO-7105'][1] && /"hand":true/.test(hist['WO-7105'][1]) && /"hand":true/.test(hist['WO-7107'][1]), hist['WO-7105'][1]);
    // D
    for (const wo of ['WO-7109', 'WO-7110', 'WO-7111']) rec('D [' + KIND(wo) + '] ' + wo + ' 9 → 12 → 9: stays shipped, marker 9 throughout', !revCount(wo) && shipped(wo) && J[wo].cienShipped === S9, H_(wo));
    // E
    for (const wo of ['WO-7112', 'WO-7113', 'WO-7114']) {
      const h = hist[wo]; const i7 = h.findIndex(x => /^imp 7/.test(x));
      rec('E [' + KIND(wo) + '] ' + wo + ' 9 → brought back → 7 (planner not shipped): marker cleared, nothing reversed', i7 >= 0 && /"mk":""/.test(h[i7]) && !/\[REVERSED\]/.test(h[i7]), h[i7]);
      rec('E [' + KIND(wo) + '] ' + wo + ' …then shipped again by the planner → 7: NOT reversed, still shipped', !revCount(wo) && shipped(wo), H_(wo));
    }
    // F
    for (const wo of ['WO-7115', 'WO-7116', 'WO-7117']) {
      const h = hist[wo];
      rec('F [' + KIND(wo) + '] ' + wo + ' 9 → blank → missing → 7: marker kept through blank + missing, reversed at the 7', h.filter(x => /^imp (blank|MISS)/.test(x)).every(x => /"mk":"9/.test(x)) && revCount(wo) === 1 && !shipped(wo) && J[wo].step === S7, H_(wo));
    }
    // G
    for (const wo of ['WO-7118', 'WO-7119', 'WO-7120']) {
      const h = hist[wo]; const iu = h.findIndex(x => x.startsWith('imp ' + UNREC));
      rec('G [' + KIND(wo) + '] ' + wo + ' 9 → "' + UNREC + '" (unrecognised) keeps the marker and the shipment; → 7 reversed', iu >= 0 && /"mk":"9/.test(h[iu]) && /"sh":true/.test(h[iu]) && revCount(wo) === 1 && !shipped(wo), H_(wo));
    }
    rec('X 10 → 12 → 9 → 7: marker follows Cienapps (10 then 9), reversed at the 7', revCount('WO-7121') === 1 && !shipped('WO-7121') && hist['WO-7121'].some(x => /^imp 9/.test(x) && /"mk":"9/.test(x)), H_('WO-7121'));
    rec('X 9 → 12 → 12 → missing → 8: reversed at the 8', revCount('WO-7122') === 1 && !shipped('WO-7122') && J['WO-7122'].step === S8, H_('WO-7122'));
    rec('X hand-shipped at 8, Cienapps 9, planner hand 10, Cienapps 7: reversed (Cienapps itself had 9), installedAt cleared', revCount('WO-7124') === 1 && !shipped('WO-7124') && !J['WO-7124'].installedAt, H_('WO-7124'));
    info('QUESTION K: Cienapps 9 → planner ↩ brings it back → Cienapps ON HOLD → planner ships by hand again → Cienapps 7 → ' + (revCount('WO-7123') ? 'REVERSED (the marker from before the bring-back survived the hold)' : 'NOT reversed'), H_('WO-7123'));
    // the marker never leaks to a job whose last Cienapps step is below 9 and is not shipped
    const bad = Object.keys(SCR).filter(wo => J[wo].cienShipped && !J[wo].shippedAt && (parseInt(J[wo].cienStep, 10) || 99) < 9);
    rec('no job is left with a marker while not shipped and Cienapps below 9', !bad.length, bad.join(','));
    // database copy = screen copy for the marker
    await w(1500);
    const dbm = Object.keys(SCR).filter(wo => ((S.row.orders.find(o => o.wo === wo) || {}).cienShipped || '') !== (J[wo].cienShipped || ''));
    rec('the marker reaches the database (saved copy = screen) for every job', !dbm.length, dbm.join(','));
    rec('no page errors', !(S.errors || []).length && !(A.server.errors || []).length, (S.errors || []).concat(A.server.errors || []).join(' | '));
    // P-number merge never copies the marker
    {
      const S2 = makeServer({ id: 'main', version: 1, nid: 1001, settings: {}, orders: [
        O('P-1001', { step: S9, cienStep: '', shippedAt: '2026-12-15T09:00:00Z', shippedStep: S9, cienShipped: S9, stepHand: { at: '2026-12-15T09:00:00Z', by: 'Ann', from: 'Planner WO', to: S9 }, title: 'Kitchen 12 Main St', floor: '1', unit: '2', delv: false }),
        O('WO-7201', { step: S8, cienStep: S8, title: 'Kitchen 12 Main St', floor: '1', unit: '2', delv: false }),
        O('P-1002', { step: S7, cienStep: '', cienShipped: S9, title: 'Kitchen 14 Main St', floor: '1', unit: '4', delv: false }),
        O('WO-7202', { step: S6, cienStep: S6, title: 'Kitchen 14 Main St', floor: '1', unit: '4', delv: false })] });
      const B = await open(browser, S2, { now: NOW });
      const r = await B.page.evaluate(async () => { lsLiveFor = async () => []; /* stub: the cutting-list tables are not in the fake database */ const a = await pMerge('P-1001', 'WO-7201', 'Ann', false), b = await pMerge('P-1002', 'WO-7202', 'Ann', false); const f = wo => { const o = DB.orders.find(x => x.wo === wo); return o ? { mk: o.cienShipped || '', sh: !!o.shippedAt, hand: !!o.stepHand, step: o.step } : null; }; return { a: { ok: a.ok, why: a.why }, b: { ok: b.ok, why: b.why }, m1: f('WO-7201'), m2: f('WO-7202') }; });
      info('P-number merge', JSON.stringify(r));
      rec('P-number merge: the marker on a P-number (shipped or not) is never copied onto the WO', r.m1 && !r.m1.mk && r.m2 && !r.m2.mk, JSON.stringify(r));
      rec('P-number merge of a hand-shipped P: the WO is shipped and keeps the set-by-hand mark (so a later 12 → 7 does not reverse it)', !r.a.ok || (r.m1.sh && r.m1.hand), JSON.stringify(r));
      if (r.a.ok) {
        await w(1200);
        for (const st2 of [S12, S7]) { await H.importAoa(B.page, [HDR, row('WO-7201', st2), row('WO-7202', S6), ...FILL]); await B.page.evaluate(() => { window.confirm = () => true; document.getElementById('imp-apply').click(); }); await who(B.page, 'Ann'); await w(1800); await B.page.evaluate(() => document.querySelectorAll('.pod-ovl').forEach(x => x.remove())); }
        const m1 = await job(B.page, 'WO-7201');
        rec('P-number merge: merged hand-shipped job, Cienapps 8 → 12 → 7: NOT reversed', !!m1.shippedAt, JSON.stringify(st(m1)));
      }
      await B.close();
    }
    await A.close();
  } catch (e) { rec('test crashed', false, e.stack); }
  await L.done(browser);
})();
