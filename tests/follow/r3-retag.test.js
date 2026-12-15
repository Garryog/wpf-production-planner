// Tester round 3 — a job Close week has filed as DELIVERED (delDone, tag removed) whose Cienapps step is still 6 / 7 / 8 is
// re-tagged by the next import (s26 auto-tag) — does it come back as "delivered this week" and get filed AGAIN at the next Close
// week? Run on this branch and, for comparison, on main (e43bd38) and the round-2 tip (ec67d9e). Fake Supabase only.
// Run: node tests/follow/r3-retag.test.js
const L = require('./lib');
const { H, makeServer, open, rec, info, NOW, W0, W1, S5, S7, S8, O, HDR, XD, w, who, closeIt } = L;
const src = rev => { try { return require('child_process').execSync('git show ' + rev + ':index.html', { cwd: require('path').resolve(__dirname, '../..'), maxBuffer: 64 << 20 }).toString(); } catch (e) { return null; } };
const row = (wo, st) => [wo, 'Kitchen ' + wo, 'ASPECT', XD('2026-12-16'), st, 1000];
const DV = (d, h) => ({ delDelivAt: d + 'T' + (h || '12') + ':00:00Z', delDone: true, delivBy: 'Dan' });
const run = async (browser, html) => {
  const S = makeServer({ id: 'main', version: 1, nid: 90, settings: {}, orders: [
    O('WO-6201', Object.assign({ delVeh: 'VOLVO', delDay: 'Mon', delWk: W0 }, DV('2026-12-14', '11'))), // booked Mon this week, delivered, Cienapps 8
    O('WO-6202', DV('2026-12-15')),                                                                     // pool, delivered Tue, Cienapps 8
    O('WO-6203', Object.assign({ step: S7, cienStep: S7, delVeh: 'VOLVO', delDay: 'Tue', delWk: W0 }, DV('2026-12-15', '10'))), // booked, delivered, Cienapps 7
    O('WO-L5', { step: S5, cienStep: S5, delv: false })] });
  const t = await open(browser, S, { now: NOW }); const p = t.page;
  if (html) { await p.route(u => /^https:\/\/wpf\.test\/(\?.*)?$/.test(String(u)), r => r.fulfill({ status: 200, contentType: 'text/html', body: html })); await p.goto('https://wpf.test/?view=office'); await p.waitForFunction(() => typeof analyzeImport === 'function'); await p.evaluate(() => loadDB()); await w(500); }
  await closeIt(p, W0); await w(1500);
  await H.importAoa(p, [HDR, row('WO-6201', S8), row('WO-6202', S8), row('WO-6203', S7), row('WO-L5', S5)]);
  await p.evaluate(() => { window.confirm = () => true; document.getElementById('imp-apply').click(); }); await who(p, 'Ann'); await w(1800);
  const r = await p.evaluate(w1 => ({ cw1: (typeof closeWeekJobs === 'function' ? closeWeekJobs(w1) : []).map(o => o.wo).sort(), dl: (typeof delivThisWk === 'function' ? delivThisWk() : []).map(o => o.wo).sort(),
    tags: DB.orders.filter(o => /^WO-62/.test(o.wo)).map(o => o.wo + ':delv=' + !!o.delv + ',done=' + !!o.delDone + ',day=' + (o.delDay || '')), onDel: delAll().map(o => o.wo).filter(x => /^WO-62/.test(x)),
    filed: Object.values(DB.delArchive || {}).flatMap(a => a.jobs.map(j => j.wo)) }), W1);
  await t.close(); return r;
};
(async () => {
  const browser = await H.chromium.launch();
  try {
    const R = { branch: await run(browser, null) };
    for (const [k, rev] of [['main e43bd38', 'e43bd38'], ['round 2 ec67d9e', 'ec67d9e']]) { const h = src(rev); if (h) R[k] = await run(browser, h); }
    for (const [k, v] of Object.entries(R)) info(k, JSON.stringify(v));
    const b = R.branch;
    rec('jobs already filed as delivered (Cienapps still 7 / 8) are not lined up to be filed AGAIN at the next Close week', !b.cw1.some(x => b.filed.includes(x)), JSON.stringify({ again: b.cw1.filter(x => b.filed.includes(x)) }));
    rec('…and are not "delivered this week" again after the next import', !b.dl.some(x => b.filed.includes(x)), JSON.stringify(b.dl));
    const m = R['main e43bd38'];
    if (m) info('same on main: filed again next week = ' + JSON.stringify(m.cw1.filter(x => m.filed.includes(x))) + ' · delivered this week again = ' + JSON.stringify(m.dl.filter(x => m.filed.includes(x))), '');
  } catch (e) { rec('test crashed', false, e.stack); }
  await L.done(browser);
})();
