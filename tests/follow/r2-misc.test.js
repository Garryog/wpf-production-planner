// Tester round 2 — (1) step filter "no step" (Coder 4a569ff) finds a job with no step AND one whose Cienapps step came blank;
// what else the hidden words make the step filter match; (2) F1 + sequence ON: on the driver's phone the 📦 SHIPPED row shows no
// sequence pill and the live rows show theirs (rendered, not read from the code). Fake Supabase only.
// Run: node tests/follow/r2-misc.test.js
const L = require('./lib');
const X = require('../seq/nlib.js');
const { H, makeServer, open, rec, info, NOW, W0, S5, S8, S9, O, SH } = L;
(async () => {
  const browser = await H.chromium.launch();
  try {
    // ---- (1) step filter
    const S = makeServer({ id: 'main', version: 1, nid: 90, settings: {}, orders: [
      O('WO-N1', { step: '', cienStep: '', delv: false }), O('WO-N2', { step: S5, cienStep: S5, cienNoStep: '2026-12-15T10:00:00Z', delv: false }),
      O('WO-N3', { step: S5, cienStep: S5, delv: false }), O('WO-N4', { step: '10. INSTALLED TO BE INVOICED', cienStep: '10. INSTALLED TO BE INVOICED', delv: false }),
      O('WO-N5', { step: '3. IN PRODUCTION', cienStep: '3. IN PRODUCTION', delv: false })] });
    const A = await open(browser, S, { now: NOW }); const p = A.page;
    const f = q => p.evaluate(q => { showTab('b'); colF = { step: q }; render(); const ids = [...new Set([...document.querySelectorAll('[data-stepsel]')].map(s => s.dataset.stepsel))].sort(); colF = {}; render(); return ids; }, q);
    const ns = await f('no step');
    rec('step filter "no step": WO-N1 (no step) and WO-N2 (step 5, Cienapps sent a blank) — not WO-N3 (plain step 5)', ns.includes('WO-N1') && ns.includes('WO-N2') && !ns.includes('WO-N3'), JSON.stringify(ns));
    const s5 = await f('5.');
    rec('step filter "5." still finds both step-5 jobs (N2 and N3)', s5.includes('WO-N2') && s5.includes('WO-N3'), JSON.stringify(s5));
    const stl = {}; for (const q of ['in', 'st', 'ci', 'step', 'apps']) stl[q] = await f(q);
    info('step filter words that also hit the hidden "· no step in cienapps · no cienapps step" text on WO-N2', JSON.stringify(stl));
    rec('step filter "step" does not pull in plain jobs (N3 / N5)', !stl.step.includes('WO-N3') && !stl.step.includes('WO-N5'), JSON.stringify(stl.step));
    rec('step filter "in" (for IN PRODUCTION / INSTALLED): the hidden words add WO-N2 (step 5) — noise, not a miss', stl.in.includes('WO-N5') && stl.in.includes('WO-N4'), JSON.stringify(stl.in));
    info('step filter "in" includes WO-N2 (a step-5 job) only because of the hidden words?', String(stl.in.includes('WO-N2')));
    await A.close();

    // ---- (2) F1 + sequence ON (list store v2 + sequence rows) — driver phone
    const r = X.v2Row(); r.orders = [];
    const add = (wo, f) => r.orders.push(H.order(Object.assign({ wo, customer: 'Aderrig Homes', floor: 'T1', unit: wo.slice(3), title: 'HOUSE ' + wo, dueDate: '2026-10-21', origDueDate: '2026-10-21', delv: true, delVeh: 'VOLVO', delDay: 'Wed', delWk: '2026-10-19', step: S8, cienStep: S8 }, f)));
    add('WO-1'); add('WO-2', { delLoadedAt: '2026-10-21T07:00:00Z', ldBy: 'Dan' });
    add('WO-3', { step: S9, cienStep: S9, shippedAt: '2026-10-21T06:00:00Z', shippedStep: S9 });                                  // shipped, booked this day (F1)
    add('WO-4', { step: S9, cienStep: S9, shippedAt: '2026-10-21T06:00:00Z', shippedStep: S9, delLoadedAt: '2026-10-21T07:00:00Z', ldBy: 'Dan' }); // shipped + loaded
    const S2 = X.makeServer(r);
    ['WO-1', 'WO-3', 'WO-2', 'WO-4'].forEach((w, i) => X.seqRow(S2, 'Q' + i, 'P1', { wo: w, state: 'matched', pos: i + 1 }));
    const B = await X.dev(browser, S2, 'driver');
    const out = await B.page.evaluate(() => { localStorage.setItem('wpfDrvName', 'Dan'); localStorage.setItem('wpfDrvVeh', 'VOLVO'); localStorage.setItem('wpfDrvDay', 'Wed|2026-10-19'); seqMapsDrop(); render();
      const rows = {}; document.querySelectorAll('.drv-job').forEach(j => { const wo = (j.querySelector('b') || {}).textContent; rows[wo] = { seq: (j.querySelector('.seq-no') || {}).textContent || '', shp: !!j.querySelector('.drv-shp') }; });
      return { rows, nums: Object.fromEntries(['WO-1', 'WO-2', 'WO-3', 'WO-4'].map(w => [w, (x => x ? x.n : null)(seqNoOf(w))])), sw: document.documentElement.scrollWidth, iw: innerWidth };
    });
    info('driver rows (sequence ON)', JSON.stringify(out));
    rec('driver phone (sequence ON): both 📦 SHIPPED rows (WO-3, WO-4) on the run, marked shipped', out.rows['WO-3'] && out.rows['WO-3'].shp && out.rows['WO-4'] && out.rows['WO-4'].shp, JSON.stringify(out.rows));
    rec('…the 📦 SHIPPED rows show no sequence pill', out.rows['WO-3'] && !out.rows['WO-3'].seq && out.rows['WO-4'] && !out.rows['WO-4'].seq, JSON.stringify(out.rows));
    rec('…the live rows (WO-1, WO-2) show their sequence pill, matching the numbering', out.rows['WO-1'] && out.rows['WO-1'].seq === '#' + out.nums['WO-1'] && out.rows['WO-2'] && out.rows['WO-2'].seq === '#' + out.nums['WO-2'] && out.nums['WO-1'] != null, JSON.stringify({ rows: out.rows, nums: out.nums }));
    rec('no page errors', !(S.errors || []).length && !(S2.errors || []).length, (S.errors || []).concat(S2.errors || []).join(' | ').slice(0, 300));
    await B.close();
  } catch (e) { rec('test crashed', false, e.stack); }
  await L.done(browser);
})();
