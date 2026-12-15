// Tester round 3 — Coder 6f930ce: 12 ON HOLD never counts as "Cienapps caught up". "Undo complete" (completeOverride) across
// 11 → 12 → 11 and 10 → 12 → 11; the set-by-hand mark (stepHand) across 12; ↩ Bring back to board (the real Shipped-tab button)
// after a hold import puts the old step back. Fake Supabase only. Run: node tests/follow/r3-hold.test.js
const L = require('./lib');
const { H, makeServer, open, rec, info, NOW, S5, S6, S7, S8, S9, S10, S11, S12, O, SH, HDR, XD, w, who, job } = L;
const row = (wo, st) => [wo, 'Kitchen ' + wo, 'ASPECT', XD('2026-12-16'), st, 1000];
const FILL = [row('WO-L5', S5), row('WO-L6', S6), row('WO-L7', S7)];
const st = j => JSON.stringify({ step: j.step, cs: j.cienStep, sh: !!j.shippedAt, inst: !!j.installedAt, done: !!j.completeAt, ovr: j.completeOverride || '', hand: j.stepHand ? j.stepHand.from + '→' + j.stepHand.to : '', back: !!j.shipBack, hold: !!j.cienHold });
(async () => {
  const browser = await H.chromium.launch();
  try {
    const C = { completeAt: '2026-12-15T10:00:00Z', completeBy: 'Ann', installedAt: '2026-12-15T09:00:00Z' };
    const orders = [
      O('WO-9101', SH(Object.assign({ step: S11, cienStep: S11, shippedStep: S11, delv: false }, C))),   // 11 complete → Undo → 12 → 11
      O('WO-9102', SH(Object.assign({ step: S10, cienStep: S10, shippedStep: S10, delv: false, installedAt: C.installedAt }))), // 10, ✓ complete by hand → Undo → 12 → 11
      O('WO-9103', { step: S8, cienStep: S8, delv: false }),                                              // hand 9 at 8 → 12 → ↩ Bring back (button) → step 8
      O('WO-9104', { step: S7, cienStep: S7, delv: false }),                                              // hand 10 at 7 → 12 → 12 → ↩ → step 7, installedAt cleared
      O('WO-9105', { step: S8, cienStep: S8, delv: false }),                                              // hand 9 → 12 → 9 (caught up) → hand mark gone
      O('WO-9106', { step: S8, cienStep: S8, delv: false }),                                              // hand 9 → 12 → 8 (released to old step) → ↩ → step 8
      O('WO-9107', SH(Object.assign({ step: S11, cienStep: S11, shippedStep: S11, delv: false }, C))),   // 11 complete → Undo while ON HOLD (after the 12) → 11
      O('WO-L5', { step: S5, cienStep: S5, delv: false }), O('WO-L6', { step: S6, cienStep: S6, delv: false }), O('WO-L7', { step: S7, cienStep: S7, delv: false }),
    ];
    const S = makeServer({ id: 'main', version: 1, nid: 90, settings: {}, orders });
    const A = await open(browser, S, { now: NOW }); const p = A.page;
    const imp = async rows => { await w(1200); const pv = await H.importAoa(p, [HDR, ...rows, ...FILL]); await p.evaluate(() => { window.confirm = () => true; document.getElementById('imp-apply').click(); }); await who(p, 'Ann'); await w(1800); await p.evaluate(() => document.querySelectorAll('.pod-ovl').forEach(x => x.remove())); return pv; };
    const btn = async (attr, wo) => { const ok = await p.evaluate(async ([attr, wo]) => { window.confirm = () => true; showTab('h'); shSrch = ''; shDone = true; render(); await new Promise(r => setTimeout(r, 120)); const b = document.querySelector('[' + attr + '="' + wo + '"]'); if (!b) return false; b.click(); return true; }, [attr, wo]); if (ok) await who(p, 'Ann'); await w(300); return ok; };
    const hand = async (wo, v) => { await p.evaluate(([wo, v]) => { window.confirm = () => true; stepShipHand(DB.orders.find(o => o.wo === wo), v); }, [wo, v]); await who(p, 'Ann'); await w(200); };
    const log = {}; const snap = async (tag, wos) => { for (const x of wos) (log[x] = log[x] || []).push(tag + ' ' + st(await job(p, x))); };
    // Undo complete on 9101; ✓ complete then Undo on 9102 (step 10)
    const u1 = await btn('data-shu', 'WO-9101');
    const c2 = await btn('data-shc', 'WO-9102'); const u2 = await btn('data-shu', 'WO-9102');
    rec('Shipped tab buttons found (Undo complete / ✓ Installation complete)', u1 && c2 && u2, JSON.stringify({ u1, c2, u2 }));
    await hand('WO-9103', S9); await hand('WO-9104', S10); await hand('WO-9105', S9); await hand('WO-9106', S9);
    await snap('start', ['WO-9101', 'WO-9102', 'WO-9103', 'WO-9104', 'WO-9105', 'WO-9106', 'WO-9107']);
    // import 1: all on hold
    await imp(['WO-9101', 'WO-9102', 'WO-9103', 'WO-9104', 'WO-9105', 'WO-9106', 'WO-9107'].map(x => row(x, S12)));
    await snap('12', ['WO-9101', 'WO-9102', 'WO-9103', 'WO-9104', 'WO-9105', 'WO-9106', 'WO-9107']);
    const u7 = await btn('data-shu', 'WO-9107'); await snap('undo-on-hold', ['WO-9107']);
    // import 2
    await imp([row('WO-9101', S11), row('WO-9102', S11), row('WO-9103', S12), row('WO-9104', S12), row('WO-9105', S9), row('WO-9106', S8), row('WO-9107', S11)]);
    await snap('2nd', ['WO-9101', 'WO-9102', 'WO-9103', 'WO-9104', 'WO-9105', 'WO-9106', 'WO-9107']);
    const b3 = await btn('data-shb', 'WO-9103'), b4 = await btn('data-shb', 'WO-9104'), b6 = await btn('data-shb', 'WO-9106');
    await snap('↩', ['WO-9103', 'WO-9104', 'WO-9106']);
    const J = {}; for (const o of orders) J[o.wo] = await job(p, o.wo);
    for (const [k, v] of Object.entries(log)) info(k, v.join(' | '));
    rec('11 → (Undo complete) → 12: the Undo is kept through the hold', /^12 .*"ovr":"11/.test(log['WO-9101'][1]), log['WO-9101'][1]);
    rec('11 → Undo → 12 → 11: NOT marked complete again (Cienapps has not moved on from 11)', !J['WO-9101'].completeAt && !!J['WO-9101'].completeOverride, st(J['WO-9101']));
    rec('10 → ✓ complete → Undo → 12 → 11: Cienapps moved on past 10 → marked complete, Undo mark cleared', !!J['WO-9102'].completeAt && !J['WO-9102'].completeOverride, st(J['WO-9102']));
    info('Undo complete pressed WHILE on hold (Cienapps 12) — completeOverride = ' + JSON.stringify((log['WO-9107'][2] || '').match(/"ovr":"[^"]*"/)) + '; after 11: ' + st(J['WO-9107']), u7 ? '' : 'no Undo button on hold');
    rec('hand 9 at 8 → 12: the set-by-hand mark is kept through the hold', /^12 .*"hand":"8\. PALLETED→9/.test(log['WO-9103'][1]) && /^12 .*"hand":"7\. ASSEMBLY COMPLETE→10/.test(log['WO-9104'][1]), log['WO-9103'][1] + ' ## ' + log['WO-9104'][1]);
    rec('hand 9 at 8 → 12 → 12 → ↩ Bring back to board (Shipped tab button): back on the board at step 8', b3 && !J['WO-9103'].shippedAt && J['WO-9103'].step === S8, st(J['WO-9103']));
    rec('hand 10 at 7 → 12 → 12 → ↩ Bring back: back at step 7, installedAt cleared', b4 && !J['WO-9104'].shippedAt && J['WO-9104'].step === S7 && !J['WO-9104'].installedAt, st(J['WO-9104']));
    rec('hand 9 → 12 → 9: Cienapps caught up at 9 → the hand mark is cleared (job stays shipped)', !J['WO-9105'].stepHand && !!J['WO-9105'].shippedAt, st(J['WO-9105']));
    rec('hand 9 → 12 → 8 (hold released to the old step) → ↩ Bring back: step 8, not shipped', b6 && !J['WO-9106'].shippedAt && J['WO-9106'].step === S8, st(J['WO-9106']));
    const boardWos = await p.evaluate(() => DB.orders.filter(o => !isShipped(o) && !isOnHold(o)).map(o => o.wo));
    rec('brought back: 9106 (Cienapps 8) live on the board; 9103 / 9104 (Cienapps still ON HOLD) not shipped and held, as Cienapps says', boardWos.includes('WO-9106') && !!J['WO-9103'].cienHold && !!J['WO-9104'].cienHold && !J['WO-9103'].shippedAt && !J['WO-9104'].shippedAt, JSON.stringify(boardWos));
    info('brought-back jobs on hold in the planner?', ['WO-9103', 'WO-9104'].map(x => x + ' cienHold=' + !!J[x].cienHold).join(' · '));
    rec('no page errors', !(S.errors || []).length && !(A.server.errors || []).length, (S.errors || []).concat(A.server.errors || []).join(' | '));
    await A.close();
  } catch (e) { rec('test crashed', false, e.stack); }
  await L.done(browser);
})();
