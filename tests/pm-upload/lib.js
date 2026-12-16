// PM upload (Garry 15 Dec — docs/PLAN-pm-upload-work-orders.md) shared set-up for the Tester's attack files.
// Built on the PM sequence fixtures (tests/seq/fixs.js — untouched): project P1 "Aderrig" (customer Aderrig Homes) belongs to
// PM John Burke, P2 "Lucan" (Lucan Homes) to PM Mary Kelly. Fake Supabase only — nothing reaches the network.
const path = require('path');
const X = require('../seq/fixs.js');
const B = require('../seq/b10fix.js');
const { H, D, sleep } = X;
const A = 'Aderrig Homes', L = 'Lucan Homes';
const JOHN = 'John Burke', MARY = 'Mary Kelly';
// a real Cienapps work-order export header (trailing spaces as Cienapps sends them)
const HDR = ['WO # ', 'Title ', 'Customer ', 'Due Date ', 'Step ', 'Sub-Total ', 'Floor ', 'Unit ', 'Delivery Date '];
const S5 = '5. WORK ORDER PROCESSED', S6 = '6. JOB CUT COMPLETE', S7 = '7. ASSEMBLY COMPLETE', S8 = '8. PALLETED', S9 = '9. JOB SHIPPED',
  S10 = '10. INSTALLED TO BE INVOICE', S11 = '11. COMPLETED AND INVOICED', S12 = '12. ON HOLD / DELETE';
const O = (wo, x) => H.order(Object.assign({ wo, customer: A, title: 'JOB ' + wo, step: S5, cienStep: S5, dueDate: '2026-11-20', origDueDate: '2026-11-20', plannedWeek: '', value: 1000 }, x || {}));
// dd/mm/yyyy as Cienapps writes it
const dmy = iso => iso ? iso.slice(8, 10) + '/' + iso.slice(5, 7) + '/' + iso.slice(0, 4) : '';
const R = (wo, cust, step, due, x) => { x = x || {}; return [wo, x.title || 'JOB ' + wo, cust, dmy(due || '2026-11-20'), step, x.value != null ? x.value : 1000, x.floor || '', x.unit || '', x.deliv ? dmy(x.deliv) : '']; };

function server(orders, opt = {}) {
  const row = X.v2Row(opt.extra);
  row.orders.push(...(orders || []));
  const S = X.makeServer(row, opt);
  D.update(S.db, 'projects', D.find(S.db, 'projects', 'P1'), { pms: [JOHN] });
  D.update(S.db, 'projects', D.find(S.db, 'projects', 'P2'), { pms: [MARY] });
  return S;
}
async function pm(browser, S, name, extra = {}) {
  const t = await X.dev(browser, S, 'pm', Object.assign({ me: { pm: name } }, extra));
  // (harness) under load the test's first lists load can run before the planner record says lists v2 — load the projects for sure
  await t.page.evaluate(async () => { for (let i = 0; i < 25 && (!LST.loaded || LST.loading); i++) await new Promise(r => setTimeout(r, 200)); if (!LST.loaded) await lsLoad(); pmTab = ''; render(); }); await sleep(300);
  return t;
}
async function office(browser, S, extra = {}) {
  const t = await X.dev(browser, S, 'office', extra);
  await t.page.evaluate(async () => { for (let i = 0; i < 25 && (!LST.loaded || LST.loading); i++) await new Promise(r => setTimeout(r, 200)); if (!LST.loaded) await lsLoad(); render(); }); await sleep(200);
  return t;
}
// the PM picks a file under ⬆ Upload work orders (pmImpFile is what the button's file chooser calls)
async function upload(p, aoa, name) {
  await B.makeFile(p, aoa, name || 'wo-export.xlsx');
  await p.evaluate(() => pmImpFile(window.__upFile)); await sleep(900);
}
// the preview window as the PM sees it
const view = p => p.evaluate(() => {
  const o = document.querySelector('.pmimp-dlg'); if (!o) return null; const g = id => (o.querySelector('#' + id) || {}).innerText || '';
  const ap = o.querySelector('#imp-apply');
  return { t: o.innerText, head: g('pmimp-head'), skip: g('pmimp-skip'), pick: g('pmimp-pick'), res: g('pmimp-res'), ap: ap ? ap.textContent : '', dis: ap ? ap.disabled : null,
    onestep: !!o.querySelector('#imp-onestep'), sel: [...o.querySelectorAll('[data-pmpick]')].map(s => ({ k: s.dataset.pmpick, v: s.value, opts: [...s.options].map(x => x.value + '=' + x.textContent) })) };
});
// press ✓ Apply upload and wait until it is applied (or stopped) and saved
async function apply(p, ms) {
  await p.evaluate(() => { const b = document.getElementById('imp-apply'); if (b) b.click(); });
  const t0 = Date.now();
  while (Date.now() - t0 < (ms || 15000)) {
    await sleep(250);
    const st = await p.evaluate(() => ({ busy: PMIMP_BUSY, plan: !!IMPPLAN, saving: SAVING || !!saveT, res: !!document.getElementById('pmimp-res') }));
    if (!st.busy && !st.saving && (st.res || st.plan)) { await sleep(300); const s2 = await p.evaluate(() => SAVING || !!saveT); if (!s2) break; }
  }
}
const settle = async (p, ms) => { const t0 = Date.now(); await sleep(200); while (Date.now() - t0 < (ms || 10000)) { if (!(await p.evaluate(() => SAVING || !!saveT))) return; await sleep(200); } };
// the office Import tab: load a file and press Apply (real UI)
async function officeImport(p, aoa, opt = {}) {
  await p.evaluate(() => { showTab('i'); }); await sleep(200);
  await B.makeFile(p, aoa, opt.name || 'office.xlsx');
  await p.evaluate(() => doImport(window.__upFile)); await sleep(900);
  if (opt.apply === false) return;
  await p.evaluate(() => { window.confirm = () => true; const b = document.getElementById('imp-apply'); if (b) b.click(); });
  await sleep(2500); await settle(p);
}
const dbo = (S, wo) => { const o = (S.row.orders || []).find(x => x.wo === wo); return o ? JSON.parse(JSON.stringify(o)) : null; };
const pageo = (p, wo) => p.evaluate(wo => { const o = DB.orders.find(x => x.wo === wo); return o ? JSON.parse(JSON.stringify(o)) : null; }, wo);
const diffKeys = (a, b) => { if (!a || !b) return a === b ? [] : ['(missing)']; return [...new Set(Object.keys(a).concat(Object.keys(b)))].filter(k => JSON.stringify(a[k]) !== JSON.stringify(b[k])).map(k => k + ': ' + JSON.stringify(a[k]) + ' → ' + JSON.stringify(b[k])); };
const MAIN50 = (() => { try { return require('child_process').execSync('git show 50bba85:index.html', { cwd: path.resolve(__dirname, '../..'), maxBuffer: 64 << 20 }).toString(); } catch (e) { return null; } })();
// open a screen running main 50bba85's code (an "old screen") on the same fake database
async function oldScreen(browser, S, role, extra = {}) {
  const t = await X.SS.open(browser, S, Object.assign({ now: X.NOW, role }, extra));
  await t.page.route(u => /^https:\/\/wpf\.test\/(\?.*)?$/.test(String(u)), r => r.fulfill({ status: 200, contentType: 'text/html', body: MAIN50 }));
  await t.page.goto('https://wpf.test/?view=' + role); await t.page.waitForFunction(() => typeof analyzeImport === 'function');
  t.page.on('pageerror', e => (S.errors = S.errors || []).push('OLD: ' + String(e)));
  await t.page.evaluate(async r => { localStorage.setItem('wpfPin_' + r, '9000'); setRole(r); await loadDB(); localStorage.setItem('wpfOpName', 'Op'); sessionStorage.setItem('wpfWho', 'Op'); window.confirm = () => true; window.prompt = () => 'Op'; if (typeof lsReset === 'function') { lsReset(); await lsLoad(); } render(); }, role);
  await t.page.evaluate(async () => { for (let i = 0; i < 25 && (!LST.loaded || LST.loading); i++) await new Promise(r => setTimeout(r, 200)); if (!LST.loaded) await lsLoad(); render(); }); // (harness) projects loaded for sure
  await sleep(400);
  return t;
}
module.exports = { X, B, H, D, sleep, A, L, JOHN, MARY, HDR, S5, S6, S7, S8, S9, S10, S11, S12, O, R, dmy, server, pm, office, upload, view, apply, settle, officeImport, dbo, pageo, diffKeys, MAIN50, oldScreen, rec: X.rec, finish: X.finish };
