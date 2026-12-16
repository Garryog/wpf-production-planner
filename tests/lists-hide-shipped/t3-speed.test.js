// Tester (16 Dec): Cutting Lists page render time with 1,200 jobs and 300 lists (77 done: 67 shipped-off, 10 snag lists with a
// deliver-by on shipped jobs, still on the saw). Reports ms; fails only if one render takes over 1.5 s.
// Run on this branch and on main (copy the file) to compare. Fake Supabase only. Run: node tests/lists-hide-shipped/t3-speed.test.js
const F = require('../stage3/fix3.js');
const { H, D } = F;
(async () => {
  const row = F.v2Row({});
  row.orders = [];
  for (let i = 0; i < 1200; i++) row.orders.push(H.order({ wo: 'WO-27-' + (1000 + i), customer: 'CUST ' + (i % 40), unit: String(i), title: 'HOUSE ' + i + ' KITCHEN', step: '5. WORK ORDER PROCESSED', dueDate: '2026-11-20', origDueDate: '2026-11-20', plannedWeek: '2026-11-16', ...(i < 77 ? { shippedAt: '2026-10-20T08:00:00Z' } : {}) }));
  const S = F.makeServer(row);
  for (let i = 0; i < 300; i++) F.seedList(S, 'S' + i, { name: 'House ' + i, wos: ['WO-27-' + (1000 + i)], list: i < 10 ? { list_type: 'snag', deliver_by: '2026-10-28' } : {} });
  const browser = await H.chromium.launch();
  let bad = 0;
  try {
    const t = await F.dev(browser, S, 'office', { viewport: { width: 1280, height: 900 } }), p = t.page;
    const r = await p.evaluate(async () => {
      setWho('Ann'); for (let k = 0; k < 50 && (!LST.loaded || lsCache().all.length < 300); k++) { if (!LST.loaded) await lsLoad(); await new Promise(r => setTimeout(r, 100)); }
      showTab('l'); render(); const nL = lsCache().all.length;
      const run = (n, f) => { const a = []; for (let i = 0; i < n; i++) { f && f(); const t0 = performance.now(); render(); a.push(performance.now() - t0); } a.sort((x, y) => x - y); return { median: +a[a.length >> 1].toFixed(1), max: +a[a.length - 1].toFixed(1) }; };
      const def = run(15), done = (LH.state = 'done', run(15)); LH.state = ''; render();
      const rows = document.querySelectorAll('[data-lhrow]').length, btn = (document.getElementById('lh-done') || {}).textContent || '(no button)';
      // just the new work: the Show-button count
      let c = 0; const t0 = performance.now(); for (let i = 0; i < 20; i++) c = typeof lsOffDone === 'function' ? lsHomeLists(false, 'done').filter(lsOffDone).length : -1; const cnt = +((performance.now() - t0) / 20).toFixed(1);
      return { def, done, rows, btn, cnt, c, nL };
    });
    console.log('INFO 1,200 jobs / 300 lists — default view render ms ' + JSON.stringify(r.def) + ', Done view ' + JSON.stringify(r.done) + ', rows shown ' + r.rows + ', ' + r.btn + ', count-only ms ' + r.cnt + ' (n=' + r.c + '), lists loaded ' + r.nL);
    if (r.nL !== 300) { console.log('FAIL lists not all loaded'); bad++; }
    const ok = r.def.max < 1500 && r.done.max < 1500;
    console.log((ok ? 'PASS' : 'FAIL') + ' every render under 1.5 s'); if (!ok) bad++;
    await p.context().close();
  } catch (e) { console.log('FAIL crashed ' + (e.stack || e)); bad++; }
  await browser.close();
  process.exit(bad ? 1 : 0);
})();
