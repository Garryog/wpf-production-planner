// Tester (16 Dec): the fix stores nothing and changes nothing outside the Cutting Lists table. Prints one JSON fingerprint of
// every list's state, Saw / Stores bench, Lists-to-issue and the requests sent; run on this branch and on main and diff the
// FINGERPRINT line (it must be identical). Fake Supabase only. Run: node tests/lists-hide-shipped/t4-same.test.js
const X = require('../lists-filter/fixl.js');
const { F } = X;
(async () => {
  const S = X.server();
  F.seedList(S, 'LODD', { name: 'Odd', wos: ['wo-26-4007 '], list: { project_id: 'P4' } });
  F.seedList(S, 'LGONE', { name: 'Gone', wos: ['WO-99-0001'] });
  F.seedList(S, 'LSN', { name: 'Snag', wos: ['WO-26-3106'], list: { list_type: 'snag', deliver_by: '2026-10-28' } });
  const browser = await X.H.chromium.launch();
  let bad = 0;
  try {
    const t = await F.dev(browser, S, 'office', { viewport: { width: 1280, height: 900 } }), p = t.page;
    const fp = await p.evaluate(async () => {
      setWho('Ann'); showTab('l'); render();
      ['WO-26-3106', 'WO-26-1410', 'WO-26-2301'].forEach(w => { DB.orders.find(o => o.wo === w).shippedAt = '2026-10-21T08:00:00Z'; });
      for (const st of ['', 'done', 'any', 'archived']) { LH.state = st; render(); }
      LH.state = ''; render(); showTab('saw'); render(); showTab('l'); render();
      await new Promise(r => setTimeout(r, 300));
      return { st: lsCache().all.map(l => [l.id, lsState(l), listFinished(l), listBenchWhy(l), listParked(l)]), saw: workLists('saw').map(l => l.id).sort(), fit: workLists('fit').map(l => l.id).sort(), any: workLists().map(l => l.id).sort(), need: listsNeeded().map(o => o.wo).sort(), needSoon: listsNeeded(true).map(o => o.wo).sort() };
    });
    console.log('FINGERPRINT ' + JSON.stringify(fp));
    const w = S.log.filter(x => !/^GET/.test(x));
    console.log((w.length ? 'FAIL' : 'PASS') + ' no writes from viewing / filtering  -> ' + JSON.stringify(w)); if (w.length) bad++;
    if ((S.errors || []).length) { console.log('FAIL page errors ' + JSON.stringify(S.errors)); bad++; }
  } catch (e) { console.log('FAIL crashed ' + (e.stack || e)); bad++; }
  await browser.close();
  process.exit(bad ? 1 : 0);
})();
