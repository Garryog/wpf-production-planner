// Tester (G, 3 Dec 2026): the one-line rows must not change any print / export. Run sheets, poster and the Deliveries Excel export
// from this branch are compared with origin/main on the same plan (no shipped jobs, so E's "shipped off Deliveries" rule does not
// apply), including long names, quotes and <script> text. Fake Supabase only; origin/main read with git show (read-only).
// Run: node tests/deliveries/g4-prints-same.test.js
const L = require('../dates/attack1-lib');
const { H, makeServer, open, openOld, oldHtml } = L;
const res = []; const rec = (n, ok, d) => { res.push(ok); console.log((ok ? 'PASS ' : 'FAIL ') + n + (d ? '  -> ' + String(d).replace(/\s+/g, ' ').slice(0, 600) : '')); };
const W0 = '2026-11-30', S8 = '8. PALLETED', NOW = '2026-11-30T07:00:00Z';
const LONGT = 'Kitchen + utility + 2 wardrobes + vanity units — HOUSE TYPE B2 (handed) with island "rev 4" <script>x</script>';
const O = (wo, x) => H.order(Object.assign({ wo, dueDate: '2026-12-02', origDueDate: '2026-12-02', plannedWeek: W0, step: S8, cienStep: S8, delv: true, customer: 'ASPECT', title: 'Kitchen ' + wo, value: 1000, floor: '1', unit: '2' }, x));
const base = () => {
  const orders = [];
  for (let d = 0; d < 5; d++) for (let v = 0; v < 3; v++) for (let k = 0; k < 3; k++) orders.push(O('WO-' + d + v + k, { customer: k ? "O'Grady Homes" : 'Glenveagh Homes Construction Partnership Ltd', title: LONGT.slice(0, 20 + 20 * k), unit: 'Apt ' + (100 + k), floor: k === 2 ? 'Ground / Mezzanine' : '1', delVeh: ['VOLVO', 'IVECO', 'ARTIC'][v], delDay: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'][d], delWk: W0, ...(k === 1 && d === 0 ? { delLoadedAt: '2026-11-30T06:00:00Z', ldBy: 'Dan' } : {}) }));
  orders.push(O('WO-POOL1'), O('WO-POOL2', { customer: '' }));
  return { id: 'main', version: 1, nid: 9, settings: { delx: [{ wo: 'JOB-H1', title: 'Spare doors', customer: 'Cairn', value: 50, manual: true, delVeh: 'VOLVO', delDay: 'Mon', delWk: W0, delDone: false }] }, orders };
};
const grab = p => p.evaluate(async () => {
  const norm = s => String(s).replace(/\d{1,2}:\d{2}(:\d{2})?/g, 'hh:mm').replace(/\s+/g, ' ');
  const out = {};
  window.__opened = []; showTab('d'); delTab = '0'; render(); await new Promise(r => setTimeout(r, 150));
  printRunSheets('2026-11-30'); await new Promise(r => setTimeout(r, 150)); out.run = norm(window.__opened.slice(-1)[0] || '');
  window.__opened = []; printPoster('2026-11-30'); await new Promise(r => setTimeout(r, 150)); out.poster = norm(window.__opened.slice(-1)[0] || '');
  let wb = null; const wf = XLSX.writeFile; XLSX.writeFile = (b) => { wb = b; }; try { exportDeliveries('2026-11-30'); } catch (e) { out.expErr = String(e); } XLSX.writeFile = wf; await new Promise(r => setTimeout(r, 100));
  out.exp = wb ? JSON.stringify(wb.SheetNames.map(n => XLSX.utils.sheet_to_json(wb.Sheets[n], { header: 1 }))) : '(no workbook)';
  return out;
});
(async () => {
  const browser = await H.chromium.launch();
  if (!oldHtml('origin/main')) { rec('origin/main readable with git show', false); }
  else {
    const S1 = makeServer(base()), S2 = makeServer(base());
    const B = await open(browser, S1, { now: NOW }), M = await openOld(browser, S2, { now: NOW, ref: 'origin/main' });
    const b = await grab(B.page), m = await grab(M.page);
    for (const k of ['run', 'poster', 'exp']) {
      let i = 0; while (i < m[k].length && m[k][i] === b[k][i]) i++;
      rec('G: ' + { run: 'run sheets', poster: 'poster', exp: 'Deliveries Excel export' }[k] + ' identical to origin/main (45 booked jobs, long names, quotes, <script>)', m[k] === b[k] && m[k].length > 200, m[k] === b[k] ? m[k].length + ' chars' : '@' + i + ' main «' + m[k].slice(Math.max(0, i - 60), i + 120) + '» branch «' + b[k].slice(Math.max(0, i - 60), i + 120) + '»');
    }
    rec('G: run sheet escapes <script> text', !/<script>x<\/script>/.test(b.run), '');
    rec('no page errors (branch)', !(B.server.errors || []).length && !b.expErr, (B.server.errors || []).join(' | ') + (b.expErr || ''));
    await B.close(); await M.close();
  }
  await browser.close();
  const f = res.filter(x => !x).length; console.log((f ? 'FAILED ' : 'ALL PASS ') + (res.length - f) + '/' + res.length); process.exit(f ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
