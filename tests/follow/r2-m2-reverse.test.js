// Tester round 2 — M2 (Coder b132382, shipRevImp): a shipment Cienapps made is reversed in the planner when Cienapps goes below 9,
// also across a hold (9 → 12 → 7), across a file the job is missing from, and for old jobs with no cienStep. A planner ship
// (stepHand = set by hand, delShipD = from Deliveries) is NOT reversed through a hold — even when Cienapps did say 9 in between
// (the gap is recorded as INFO here and reported). Fake Supabase only. Run: node tests/follow/r2-m2-reverse.test.js
const L = require('./lib');
const { H, makeServer, open, rec, info, NOW, S5, S6, S7, S8, S9, S10, S12, O, SH, HDR, XD, w, who, job } = L;
const row = (wo, st) => [wo, 'Kitchen ' + wo, 'ASPECT', XD('2026-12-16'), st, 1000];
const FILL = [row('WO-L5', S5), row('WO-L6', S6), row('WO-L7', S7)];
const imp = async (p, rows) => { await H.importAoa(p, [HDR, ...rows, ...FILL]); await p.evaluate(() => { window.confirm = () => true; document.getElementById('imp-apply').click(); }); await who(p, 'Ann'); await p.waitForTimeout(1800); await p.evaluate(() => document.querySelectorAll('.pod-ovl').forEach(x => x.remove())); };
const st = j => JSON.stringify({ step: j.step, cs: j.cienStep, sh: !!j.shippedAt, hand: !!j.stepHand, dsd: !!j.delShipD, back: !!j.shipBack });
(async () => {
  const browser = await H.chromium.launch();
  try {
    const HAND = { at: '2026-12-15T09:00:00Z', by: 'Ann', from: S8, to: S9 };
    const orders = [
      O('WO-J1', SH({ delv: false })),                       // 9 → 12 → 7            reversed
      O('WO-J2', SH({ delv: false })),                       // 9 → 12 → 9            NOT reversed
      O('WO-J3', SH({ delv: false })),                       // 9 → (missing) → 12 → 6 reversed
      O('WO-J4', { step: S9, shippedAt: '2026-10-01T09:00:00Z', shippedStep: S9, delv: false }), // old, no cienStep → 7 reversed
      O('WO-J4b', { step: S9, cienStep: '', shippedAt: '2026-10-01T09:00:00Z', shippedStep: S9, delv: false }), // cienStep '' → 7
      O('WO-J5', { step: S9, cienStep: S8, shippedAt: '2026-12-15T09:00:00Z', shippedStep: S9, stepHand: HAND, delv: false }), // hand, Cienapps 8 → 12 → 7: NOT
      O('WO-J5b', { step: S9, cienStep: S8, shippedAt: '2026-12-15T09:00:00Z', shippedStep: S9, stepHand: HAND, delv: false }), // hand, Cienapps 8 → 12 → 8 (hold released back to its old step): NOT
      O('WO-J6', { step: S9, cienStep: S8, shippedAt: '2026-12-15T09:00:00Z', shippedStep: S9, stepHand: HAND, delv: false }), // hand, Cienapps 8 → 9 → 12 → 7 (gap?)
      O('WO-J7', SH({ cienStep: S8, delShipD: { at: '2026-12-15T09:00:00Z', by: 'Ann', was: '' } })), // from Deliveries, Cienapps 8 → 9 → 12 → 7 (gap?)
      O('WO-J8', SH({ cienStep: S8, delShipD: { at: '2026-12-15T09:00:00Z', by: 'Ann', was: '' } })), // from Deliveries, Cienapps 8 → 9 → 7 (direct: reversed)
      O('WO-J9', SH({ delv: false })),                       // ↩ Back to board, then 9 → 12 → 7
      O('WO-J10', SH({ delv: false })),                      // 9 → blank → 7
      O('WO-J11', SH({ step: S10, cienStep: S10, shippedStep: S10, installedAt: '2026-12-15T10:00:00Z', delv: false })), // 10 → 12 → 8
      O('WO-L5', { step: S5, cienStep: S5, delv: false }), O('WO-L6', { step: S6, cienStep: S6, delv: false }), O('WO-L7', { step: S7, cienStep: S7, delv: false }),
    ];
    delete orders.find(o => o.wo === 'WO-J4').cienStep;
    const S = makeServer({ id: 'main', version: 1, nid: 90, settings: {}, orders });
    const A = await open(browser, S, { now: NOW }); const p = A.page;
    await p.evaluate(() => { shipBackApply(DB.orders.find(o => o.wo === 'WO-J9'), 'Ann'); sched(); render(); }); await w(1200);
    // import 1
    await imp(p, [row('WO-J1', S12), row('WO-J2', S12), row('WO-J5', S12), row('WO-J5b', S12), row('WO-J6', S9), row('WO-J7', S9), row('WO-J8', S9), row('WO-J9', S12), row('WO-J10', ''), row('WO-J11', S12)]);
    const m1 = {}; for (const x of ['WO-J1', 'WO-J2', 'WO-J5', 'WO-J5b', 'WO-J6', 'WO-J7', 'WO-J9', 'WO-J10', 'WO-J11']) m1[x] = await job(p, x);
    info('after import 1', Object.entries(m1).map(([k, v]) => k + ' ' + st(v)).join(' · '));
    rec('import 1: a hold (12) never reverses (J1, J2, J11 still shipped)', ['WO-J1', 'WO-J2', 'WO-J11'].every(x => m1[x].shippedAt), '');
    // import 2
    await imp(p, [row('WO-J1', S12), row('WO-J2', S12), row('WO-J3', S12), row('WO-J6', S12), row('WO-J7', S12), row('WO-J9', S12), row('WO-J10', ''), row('WO-J11', S12)]);
    // import 3
    const pv = await H.importAoa(p, [HDR, row('WO-J1', S7), row('WO-J2', S9), row('WO-J3', S6), row('WO-J4', S7), row('WO-J4b', S7), row('WO-J5', S7), row('WO-J5b', S8), row('WO-J6', S7), row('WO-J7', S7), row('WO-J8', S7), row('WO-J9', S7), row('WO-J10', S7), row('WO-J11', S8), ...FILL]);
    const rv = (pv.plan.reversed || []).map(x => x.wo).sort();
    info('import 3 preview: reversed', JSON.stringify(rv));
    await p.evaluate(() => { window.confirm = () => true; document.getElementById('imp-apply').click(); }); await who(p, 'Ann'); await p.waitForTimeout(1800); await p.evaluate(() => document.querySelectorAll('.pod-ovl').forEach(x => x.remove()));
    const J = {}; for (const o of orders) J[o.wo] = await job(p, o.wo);
    const rev = x => !J[x].shippedAt && stepRankLike(J[x].step) < 9, kept = x => !!J[x].shippedAt;
    function stepRankLike(s) { return parseInt(String(s || '0'), 10); }
    rec('J1 9 → 12 → 7: reversed, step 7', rev('WO-J1') && J['WO-J1'].step === S7, st(J['WO-J1']));
    rec('J2 9 → 12 → 9: NOT reversed (still shipped, step 9)', kept('WO-J2') && J['WO-J2'].step === S9, st(J['WO-J2']));
    rec('J3 9 → missing → 12 → 6: reversed, step 6', rev('WO-J3') && J['WO-J3'].step === S6, st(J['WO-J3']));
    rec('J4 old job with no cienStep → 7: reversed', rev('WO-J4'), st(J['WO-J4']));
    rec('J4b old job with cienStep "" → 7: reversed', rev('WO-J4b'), st(J['WO-J4b']));
    rec('J5 hand-shipped, Cienapps 8 → 12 → 7: NOT reversed', kept('WO-J5'), st(J['WO-J5']));
    rec('J5b hand-shipped, Cienapps 8 → 12 → 8 (hold released to its old step): NOT reversed', kept('WO-J5b'), st(J['WO-J5b']));
    rec('J5 / J5b: an ON HOLD import does not wipe the "set by hand" mark (stepHand) — Cienapps 12 has not caught up with a hand 9', !!m1['WO-J5'].stepHand && !!m1['WO-J5b'].stepHand, st(m1['WO-J5']) + ' ' + st(m1['WO-J5b']));
    rec('J6 hand-shipped, Cienapps then said 9 (caught up), then 12, then 7: reversed (Cienapps had it)', rev('WO-J6'), st(J['WO-J6']));
    rec('J8 shipped from Deliveries, Cienapps then 9 → 7 (no hold between): reversed', rev('WO-J8'), st(J['WO-J8']));
    rec('J10 9 → blank → 7: reversed (blank keeps the 9)', rev('WO-J10'), st(J['WO-J10']));
    rec('J11 10 → 12 → 8: reversed, installedAt cleared', rev('WO-J11') && !J['WO-J11'].installedAt, st(J['WO-J11']));
    rec('J9 brought back, then 12 → 7: on the board at 7, not re-shipped, off "Brought back"', !J['WO-J9'].shippedAt && J['WO-J9'].step === S7 && !(await p.evaluate(() => backCienRows().map(o => o.wo))).includes('WO-J9'), st(J['WO-J9']));
    // the gap: a planner ship that Cienapps then confirmed (9) and later reversed via a hold
    const g6 = kept('WO-J6'), g7 = kept('WO-J7');
    info('GAP J7 shipped from Deliveries, Cienapps later said 9, then 12, then 7 → ' + (g7 ? 'NOT reversed (still shipped)' : 'reversed'), st(J['WO-J7']));
    const ah = await p.evaluate(() => aheadRows().map(o => o.wo));
    rec('GAP visibility: if J6 / J7 stay shipped they are at least on Export Changes "Ahead" (planner 9, Cienapps 7)', (!g6 || ah.includes('WO-J6')) && (!g7 || ah.includes('WO-J7')), JSON.stringify(ah));
    rec('preview "reversed" = exactly the jobs the apply reversed', JSON.stringify(rv) === JSON.stringify(orders.map(o => o.wo).filter(x => J[x] && !J[x].shippedAt && (orders.find(o => o.wo === x).shippedAt) && x !== 'WO-J9').sort()), JSON.stringify(rv));
    rec('no page errors', !(S.errors || []).length && !(A.server.errors || []).length, (S.errors || []).join(' | '));
    await A.close();
  } catch (e) { rec('test crashed', false, e.stack); }
  await L.done(browser);
})();
