// Tester round 4 (11 Dec) — redraw speed with CUSTOMER RUNS, this branch vs parent #29 (1265cb9), interleaved 3 times:
// 1,500 jobs / 40 projects / 3,000 sequence rows, of which 300 live jobs have no usable project (60 unlinked customers, a customer
// with two projects, an inactive project) → customer runs + the Lists home panel. Board, Deliveries, Cutting Lists (home + panel), PM page.
// Fails only if the branch is more than 2x the parent AND over 1 s. Fake Supabase only. Run: node tests/seq3/r3-f-speed.test.js
const L = require('../seq/shiplib.js');
const { H, rec, sleep } = L;
const PARENT = require('child_process').execSync('git show 1265cb9:index.html', { cwd: require('path').resolve(__dirname, '../..'), maxBuffer: 64 << 20 }).toString();
const BRANCH = require('fs').readFileSync(require('path').resolve(__dirname, '../../index.html'), 'utf8');
async function run(browser, html) {
  const S = L.setup(); const t = await L.offDev(browser, S); await L.swapHtml(t, html, 'office');
  await t.page.setViewportSize({ width: 1366, height: 900 });
  const r = await t.page.evaluate(async () => {
    for (let i = 0; i < 40; i++) { const id = 'PX' + i; LST.p.set(id, { id, name: 'Proj ' + i, customer: 'Cust ' + i, cien_names: ['Cust ' + i] }); }
    LST.p.set('PTA', { id: 'PTA', name: 'Two A', customer: 'Two Homes', cien_names: ['Two Homes'] }); LST.p.set('PTB', { id: 'PTB', name: 'Two B', customer: 'Two Homes', cien_names: ['Two Homes'] });
    LST.p.set('PIN', { id: 'PIN', name: 'Sleepy', customer: 'Sleepy Homes', cien_names: ['Sleepy Homes'], active: false });
    const os = []; for (let i = 0; i < 1500; i++) os.push({ wo: 'WO-' + (20000 + i), customer: i >= 1200 ? (i % 5 === 0 ? 'Two Homes' : i % 5 === 1 ? 'Sleepy Homes' : 'Free ' + (i % 60)) : 'Cust ' + (i % 40), title: 'HOUSE ' + i, floor: 'F' + (i % 5), unit: String(i % 37), value: 1000, hours: 2, step: '3. IN PRODUCTION', dueDate: '2026-1' + (1 + i % 2) + '-' + String(1 + i % 28).padStart(2, '0'), plannedWeek: i % 3 ? '2026-10-26' : '', delv: i % 4 === 0, delVeh: i % 8 === 0 ? 'VOLVO' : '', delDay: i % 8 === 0 ? 'Thu' : '', delWk: i % 8 === 0 ? '2026-10-19' : '', shippedAt: i % 10 === 9 ? '2026-10-01T09:00:00Z' : undefined });
    DB.orders = DB.orders.concat(os);
    LST.sq.clear(); for (let i = 0; i < 3000; i++) { const id = 'QQ' + i; LST.sq.set(id, { id, project_id: 'PX' + (i % 40), wo: i < 1200 ? 'WO-' + (20000 + i) : null, state: i < 1200 ? 'matched' : 'waiting', pos: Math.floor(i / 40) + 1, version: 1 }); }
    const drop = () => { if (typeof seqMapsDrop === 'function') seqMapsDrop(); };
    const time = async f => { const a = []; for (let k = 0; k < 5; k++) { drop(); const t0 = performance.now(); f(); a.push(performance.now() - t0); await new Promise(r => setTimeout(r, 30)); } a.sort((x, y) => x - y); return Math.round(a[2]); };
    const out = {};
    if (typeof seqNoMap === 'function') { drop(); let c = 0; DB.orders.forEach(o => { const x = seqNoOf(o); if (x && x.cust) c++; }); out.cust = c; }
    for (const tb of ['b', 'd', 'l']) out[tb] = await time(() => showTab(tb));
    out.panel = !!document.getElementById('lh-seqcu');
    if (typeof seqOpen === 'function') { out.seq = await time(() => { document.querySelectorAll('.pod-ovl').forEach(o => o.remove()); seqOpen('PX0'); }); document.querySelectorAll('.pod-ovl').forEach(o => o.remove()); }
    return out; });
  await t.close(); return r;
}
(async () => {
  const browser = await H.chromium.launch();
  const R = { branch: [], parent: [] };
  for (let k = 0; k < 3; k++) { R.branch.push(await run(browser, BRANCH)); R.parent.push(await run(browser, PARENT)); }
  const med = (a, key) => a.map(x => x[key]).sort((x, y) => x - y)[1];
  console.log('CUSTOMER-RUN JOBS ' + R.branch[0].cust + ' · panel on Lists home ' + R.branch[0].panel);
  rec('fixture: ~300 live jobs in customer runs (shipped every 10th not counted), panel shown', R.branch[0].cust >= 250 && R.branch[0].panel, R.branch[0].cust);
  for (const key of ['b', 'd', 'l', 'seq']) {
    const b = med(R.branch, key), p = med(R.parent, key);
    console.log('SPEED ' + key + ' branch ' + b + ' ms · parent ' + p + ' ms');
    rec('speed ' + key + ': branch ' + b + ' ms vs parent ' + p + ' ms (fail only if > 2x and > 1 s)', !(b > 2 * p && b > 1000), JSON.stringify(R));
  }
  await browser.close(); L.finish();
})().catch(e => { console.error(e); process.exit(1); });
