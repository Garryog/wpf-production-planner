// Tester round 1 — F4 edge: Cienapps 9 → 12 ON HOLD (one import) → 7 (next import). The first import is "not a reversal" (hold) but
// it stores cienStep = 12; the second import then sees cienStep 12, not 9 — is the shipment still reversed? Also 9 → 10 → 7 and
// 9 → (job missing from a file) → 7. Fake Supabase only. Run: node tests/follow/f4b-hold-then-reverse.test.js
const L = require('./lib');
const { H, makeServer, open, rec, info, NOW, S5, S7, S9, S10, S12, O, SH, HDR, XD, w, who, job } = L;
const row = (wo, st) => [wo, 'Kitchen ' + wo, 'ASPECT', XD('2026-12-16'), st, 1000];
const imp = async (p, rows) => { await H.importAoa(p, [HDR, ...rows]); await p.evaluate(() => { window.confirm = () => true; document.getElementById('imp-apply').click(); }); await who(p, 'Ann'); await p.waitForTimeout(1800); await p.evaluate(() => document.querySelectorAll('.pod-ovl').forEach(x => x.remove())); };
(async () => {
  const browser = await H.chromium.launch();
  try {
    const S = makeServer({ id: 'main', version: 1, nid: 90, settings: {}, orders: [O('WO-H1', SH({ delv: false })), O('WO-H2', SH({ delv: false })), O('WO-H3', SH({ delv: false })), O('WO-L5', { step: S5, cienStep: S5, delv: false }), O('WO-L7', { step: S7, cienStep: S7, delv: false })] });
    const A = await open(browser, S, { now: NOW }); const p = A.page;
    await imp(p, [row('WO-H1', S12), row('WO-H2', S10), row('WO-L5', S5), row('WO-L7', S7)]);
    const m = { h1: await job(p, 'WO-H1'), h2: await job(p, 'WO-H2') };
    info('after 9 → 12 (H1) / 9 → 10 (H2)', JSON.stringify({ h1: [m.h1.step, m.h1.cienStep, !!m.h1.shippedAt, !!m.h1.cienHold], h2: [m.h2.step, m.h2.cienStep, !!m.h2.shippedAt] }));
    await imp(p, [row('WO-H1', S7), row('WO-H2', S7), row('WO-H3', S7), row('WO-L5', S5), row('WO-L7', S7)]);
    const r = { h1: await job(p, 'WO-H1'), h2: await job(p, 'WO-H2'), h3: await job(p, 'WO-H3') };
    const ah = await p.evaluate(() => aheadRows().map(o => o.wo));
    rec('9 → 12 ON HOLD → 7: Cienapps reversed its shipment (via a hold) — the planner reverses too (F4)', !r.h1.shippedAt && r.h1.step === S7, JSON.stringify({ step: r.h1.step, cs: r.h1.cienStep, sh: !!r.h1.shippedAt, ahead: ah.includes('WO-H1') }));
    rec('9 → 10 → 7: reversed (cienStep 10 is still 9+)', !r.h2.shippedAt && r.h2.step === S7, JSON.stringify({ step: r.h2.step, cs: r.h2.cienStep }));
    rec('9 → missing from one file → 7: reversed', !r.h3.shippedAt && r.h3.step === S7, JSON.stringify({ step: r.h3.step, cs: r.h3.cienStep }));
    rec('no page errors', !(S.errors || []).length && !(A.server.errors || []).length, (S.errors || []).join(' | '));
    await A.close();
  } catch (e) { rec('test crashed', false, e.stack); }
  await L.done(browser);
})();
