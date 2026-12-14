// Tester round 2 — H1 cost: 300 finished lists (jobs shipped), 5 of them with a waiting line, + 20 live lists. Start-up (lsReset +
// lsLoad) on the branch tip vs the commit before H1 (0e701a3): the tip may add only the two small list_lines reads plus the lines
// of those 5 lists (in the same 60-id batches) — count every request, and time it. Then 3 polls: no extra requests.
// Fake Supabase only. Run: node tests/follow/r2-h1-perf.test.js
const F = require('../stage3/fix3.js');
const { H } = F;
const res = []; const rec = (n, ok, d) => { res.push(ok); console.log((ok ? 'PASS ' : 'FAIL ') + n + (d ? '  -> ' + String(d).replace(/\s+/g, ' ').slice(0, 700) : '')); };
const info = (n, d) => console.log('INFO ' + n + (d ? '  -> ' + String(d).replace(/\s+/g, ' ').slice(0, 900) : ''));
const PARENT = (() => { try { return require('child_process').execSync('git show 0e701a3:index.html', { cwd: require('path').resolve(__dirname, '../..'), maxBuffer: 64 << 20 }).toString(); } catch (e) { return null; } })();
const S9 = '9. JOB SHIPPED';
const WAIT = { status: 'waiting', status_at: '2026-10-20T09:00:00.000Z', status_by: 'Op' };
function build() {
  const row = F.v2Row(); row.orders = [];
  const S = F.makeServer(row);
  for (let i = 0; i < 300; i++) {
    const wo = 'WO-' + (5000 + i); row.orders.push(H.order({ wo, customer: 'Aderrig Homes', dueDate: '2026-10-01', origDueDate: '2026-10-01', step: S9, cienStep: S9, shippedAt: '2026-10-05T10:00:00Z', shippedStep: S9 }));
    const lines = [['saw', 'Side', '2', 720, 560, 'MFC White', '', ''], ['saw', 'Top', '1', 1200, 560, 'MFC White', '', ''], ['fit', 'Hinge', '8', null, null, 'Blum hinge', '', '']];
    if (i % 60 === 7) lines[0] = lines[0].concat([WAIT]);
    F.seedList(S, 'F' + i, { wos: [wo], name: 'Finished ' + i, lines });
  }
  for (let i = 0; i < 20; i++) { const wo = 'WO-' + (7000 + i); row.orders.push(H.order({ wo, customer: 'Aderrig Homes', dueDate: '2026-10-22', origDueDate: '2026-10-22', delv: true, delVeh: 'VOLVO', delDay: 'Thu', delWk: '2026-10-19' })); F.seedList(S, 'V' + i, { wos: [wo], name: 'Live ' + i }); }
  S.row = JSON.parse(JSON.stringify(row));
  return S;
}
const startup = async (browser, html) => {
  const S = build(); const t = await F.open(browser, S, { now: F.NOW, role: 'saw' });
  if (html) { await t.page.route(u => /^https:\/\/wpf\.test\/(\?.*)?$/.test(String(u)), r => r.fulfill({ status: 200, contentType: 'text/html', body: html })); await t.page.goto('https://wpf.test/?view=office'); await t.page.waitForFunction(() => typeof lsLoad === 'function'); await t.page.evaluate(async () => { await loadDB(); localStorage.setItem('wpfPin_saw', '9000'); setRole('saw'); }); }
  await t.page.waitForTimeout(500);
  const runs = [];
  for (let k = 0; k < 3; k++) {
    const n0 = S.log.length;
    const ms = await t.page.evaluate(async () => { localStorage.setItem('wpfOpName', 'Op'); const a = performance.now(); lsReset(); await lsLoad(); render(); return performance.now() - a; });
    runs.push({ ms, req: S.log.slice(n0).filter(x => /^GET \/(projects|project_materials|lists|list_lines|snags)/.test(x)) });
  }
  const st = await t.page.evaluate(() => ({ full: [...LST.full].filter(x => /^F/.test(x)).sort(), hold: allHolds(['saw', 'fit'], 'hold', true).length }));
  const n1 = S.log.length;
  for (let k = 0; k < 3; k++) await t.page.evaluate(async () => { await lsPoll(); });
  const poll = S.log.slice(n1).filter(x => /^GET /.test(x)).length;
  await t.close();
  return { runs, st, poll, errors: S.errors || [] };
};
(async () => {
  const browser = await H.chromium.launch();
  try {
    if (!PARENT) { rec('parent commit 0e701a3 readable', false); }
    const tip = await startup(browser, null), par = PARENT ? await startup(browser, PARENT) : null;
    const med = a => a.map(x => x.ms).sort((x, y) => x - y)[1];
    info('tip: start-up requests (last run)', tip.runs[2].req.length + ' · ' + tip.runs[2].req.map(x => x.replace(/select=[^&]*&?/, '').slice(0, 90)).join(' | '));
    if (par) info('parent: start-up requests (last run)', par.runs[2].req.length + ' · ' + par.runs[2].req.map(x => x.replace(/select=[^&]*&?/, '').slice(0, 90)).join(' | '));
    info('start-up time (median of 3, ms) tip vs parent', Math.round(med(tip.runs)) + ' vs ' + (par ? Math.round(med(par.runs)) : '—'));
    rec('tip loads exactly the 5 finished lists with a waiting line (F7 F67 F127 F187 F247)', JSON.stringify(tip.st.full) === JSON.stringify(['F127', 'F187', 'F247', 'F67', 'F7']), JSON.stringify(tip.st.full));
    rec('tip bench holds = 5', tip.st.hold === 5, tip.st.hold);
    const fw = tip.runs[2].req.filter(x => /list_lines\?select=id,list_id,status/.test(x)).length;
    rec('tip start-up: exactly two "items to follow" reads', fw === 2, fw);
    if (par) {
      const d = tip.runs[2].req.length - par.runs[2].req.length;
      rec('tip start-up = parent + 2 reads (+ at most 1 extra line batch for the 5 lists)', d >= 2 && d <= 3, 'tip ' + tip.runs[2].req.length + ' parent ' + par.runs[2].req.length);
      rec('polls: no extra requests vs parent (3 polls)', tip.poll === par.poll, 'tip ' + tip.poll + ' parent ' + par.poll);
      rec('start-up time: tip no more than parent + 50 % + 300 ms', med(tip.runs) <= med(par.runs) * 1.5 + 300, Math.round(med(tip.runs)) + ' vs ' + Math.round(med(par.runs)));
      info('parent loads (should be none of the finished lists)', JSON.stringify(par.st));
    }
    rec('no page errors', !tip.errors.length, tip.errors.join(' | ').slice(0, 300));
  } catch (e) { rec('test crashed', false, e.stack); }
  await browser.close();
  const f = res.filter(x => !x).length; console.log(`\n${res.length - f}/${res.length} passed`); process.exit(f ? 1 : 0);
})();
