// Tester helpers for the 27 Nov "shipped jobs drop off the sequence" + 30 Nov "PMs change fixed jobs directly" tests
// (tests/seq/ship*.test.js, tests/seq/ask1-direct.test.js). Built on fixs.js (fake Supabase only — never the live project).
// Today = Wed 21 Oct 2026 09:00 (fixs NOW); the 14-day fixed window runs to Wed 4 Nov.
// Project P1 "Aderrig" rows, in database order:
//   QC WO-1 (due 22 Oct — fixed)  QD WO-2 (due 22 Oct — fixed)  QB WO-4 (T09/13, deliv 25 Nov)  QS WO-8 (T09/13 shipped-able)
//   QA WO-3 (T09/13, due 3 Dec)   QW waiting row (T09/15)       QE WO-7 (T09/16, due 28 Oct — fixed)  QG WO-9 (T09/17, due 5 Nov)
const X = require('./fixs.js');
const { H, D, DS, sleep } = X;
function row(mut, opt = {}) {
  const r = X.v2Row();
  if (opt.seqAsk !== undefined) r.settings.seqAsk = opt.seqAsk;
  r.orders.push(H.order({ wo: 'WO-7', customer: 'Aderrig Homes', floor: 'T09', unit: '16', title: 'HOUSE TYPE F', dueDate: '2026-10-28', origDueDate: '2026-10-28', plannedWeek: '2026-10-26' }));
  r.orders.push(H.order({ wo: 'WO-8', customer: 'Aderrig Homes', floor: 'T09', unit: '13', title: 'HOUSE TYPE C ROBES', dueDate: '2026-11-18', origDueDate: '2026-11-18', plannedWeek: '2026-11-16', step: '7. ASSEMBLY COMPLETE' }));
  r.orders.push(H.order({ wo: 'WO-9', customer: 'Aderrig Homes', floor: 'T09', unit: '17', title: 'HOUSE TYPE G', dueDate: '2026-11-05', origDueDate: '2026-11-05', plannedWeek: '' }));
  if (mut) mut(r);
  return r;
}
function setup(mut, opt = {}) {
  const S = X.makeServer(row(mut, opt));
  D.update(S.db, 'projects', D.find(S.db, 'projects', 'P1'), { pms: ['John Burke', 'Mary Kelly'] });
  const rows = opt.rows || [['QC', { wo: 'WO-1', floor: 'GF', unit: '12' }], ['QD', { wo: 'WO-2', floor: '1', unit: '14' }], ['QB', { wo: 'WO-4', floor: 'T09', unit: '13' }],
    ['QS', { wo: 'WO-8', floor: 'T09', unit: '13' }], ['QA', { wo: 'WO-3', floor: 'T09', unit: '13' }], ['QW', { floor: 'T09', unit: '15', product: 'K8', name: 'HOUSE TYPE E', req_date: '2026-11-30' }],
    ['QE', { wo: 'WO-7', floor: 'T09', unit: '16' }], ['QG', { wo: 'WO-9', floor: 'T09', unit: '17' }]];
  rows.forEach(([id, f]) => X.seqRow(S, id, 'P1', f));
  return S;
}
const job = (S, wo) => S.row.orders.find(o => o.wo === wo);
const toast = p => p.evaluate(() => (document.getElementById('toast') || {}).textContent || '');
const closeDlg = p => p.evaluate(() => document.querySelectorAll('.pod-ovl').forEach(x => x.remove()));
const reload = async p => { await p.evaluate(async () => { await loadDB(); lsReset(); await lsLoad(); render(); }); await sleep(350); };
const asWho = (p, n) => p.evaluate(n => sessionStorage.setItem('wpfWho', n), n);
const pmDev = async (browser, S, who, extra) => { const p = await X.dev(browser, S, 'pm', Object.assign({ me: { pm: who } }, extra || {})); await asWho(p.page, who);
  for (let i = 0; i < 50; i++) { await p.page.evaluate(() => { pmTab = 'seq'; SEQV.pid = SEQV.pid || 'P1'; render(); }); await sleep(150); if (await p.page.evaluate(() => !!document.getElementById('seq-pg') && SEQP.st === 'ok' && LST.sq.size > 0 && (!document.querySelector('#seq-pg') || document.querySelectorAll('tr.seq-r').length > 0 || /shipped|No sequence/.test(document.getElementById('seq-pg').innerText)))) break; await sleep(150); }
  await sleep(150); return p; };
const prodDev = async (browser, S, who, extra) => { const p = await X.dev(browser, S, 'prod', extra); await asWho(p.page, who); await reload(p.page); return p; };
const offDev = async (browser, S, who, extra) => { const p = await X.dev(browser, S, 'office', extra); await asWho(p.page, who || 'Ann Office'); return p; };
// the PM's sequence page (or the office's window): rows as shown
const seqShown = p => p.evaluate(() => [...document.querySelectorAll('tr.seq-r')].map(tr => ({ id: tr.dataset.seqr, n: (tr.querySelector('.seq-n') || {}).textContent || '', wo: ((tr.querySelector('td[data-l="WO"] b') || {}).textContent || ''), t: tr.innerText.replace(/\s+/g, ' ').trim() })));
const pmSeq = async p => { await p.evaluate(() => { pmTab = 'seq'; SEQV.pid = 'P1'; render(); }); await sleep(250); };
const dbOrder = (S, pid) => X.order(S, pid || 'P1');
// the pickReason dialog: tap a reason
const pickWhy = async (p, why) => { const r = await p.evaluate(w => { const b = [...document.querySelectorAll('.pod-ovl [data-why]')].find(x => x.dataset.why === w); if (!b) return 'no reason button (' + [...document.querySelectorAll('.pod-ovl')].map(o => o.innerText.slice(0, 120)).join(' | ') + ')'; b.click(); return 'ok'; }, why); await sleep(900); return r; };
const reasonOpen = p => p.evaluate(() => { const o = [...document.querySelectorAll('.pod-ovl')].find(x => x.querySelector('[data-why]')); return o ? o.innerText.replace(/\s+/g, ' ') : ''; });
const click = (p, sel) => p.evaluate(sel => { const b = document.querySelector(sel); if (!b) return 'no ' + sel; if (b.disabled) return 'disabled ' + sel; b.click(); return 'ok'; }, sel);
// the writes to project_seq rows (PATCH or rpc) since mark
const seqWrites = (S, from) => S.log.slice(from || 0).filter(x => /^(POST|PATCH) \/(project_seq|rpc\/seq_)/.test(x));
const reqs = S => S.db.t.seq_requests;
const askDate = (S, id, seq, wo, deliv, due, by, extra) => DS.reqInsert(S.db, Object.assign({ id, project_id: 'P1', kind: 'date', seq_ids: [seq], wos: [wo], change: { per: { [wo]: { deliv, due } } }, preview: { rows: [{ wo, from: (job(S, wo) || {}).dueDate || '', to: due, dFrom: (job(S, wo) || {}).delivDate || '', dTo: deliv }] }, why: 'Customer delay', asked_by: by || 'John Burke' }, extra || {}));
// Excel serial for an ISO date (Cienapps due dates arrive as serials)
const xl = iso => Math.round((Date.UTC(+iso.slice(0, 4), +iso.slice(5, 7) - 1, +iso.slice(8, 10)) - Date.UTC(1899, 11, 30)) / 86400000);
module.exports = Object.assign({}, X, { row, setup, job, toast, closeDlg, reload, asWho, pmDev, prodDev, offDev, seqShown, pmSeq, dbOrder, pickWhy, reasonOpen, click, seqWrites, reqs, askDate, xl });
// Load ANOTHER copy of the app (e.g. main's index.html from git) into an already-set-up test page — same fake servers, same
// fake clock / localStorage — so the same data can be compared on main and on this branch.
const MAIN_HTML = (() => { try { return require('child_process').execSync('git show origin/main:index.html', { cwd: require('path').resolve(__dirname, '../..'), maxBuffer: 64 << 20 }).toString(); } catch (e) { return null; } })();
async function swapHtml(t, html, role, me) {
  await t.page.route(u => /^https:\/\/wpf\.test\/(\?.*)?$/.test(String(u)), route => route.fulfill({ status: 200, contentType: 'text/html', body: html }));
  await t.page.goto('https://wpf.test/?view=office');
  await t.page.waitForFunction(() => typeof XLSX !== 'undefined' && typeof analyzeImport === 'function');
  await t.page.evaluate(async ({ role, me }) => {
    await loadDB(); localStorage.setItem('wpfPin_' + role, '9000'); setRole(role);
    localStorage.setItem('wpfOpName', 'Op'); sessionStorage.setItem('wpfWho', me && me.pm || 'Op');
    if (me) { Object.entries(me).forEach(([k, v]) => localStorage.setItem('wpfMe_' + k, v)); document.querySelectorAll('.pod-ovl').forEach(x => x.remove()); }
    window.alert = () => {}; window.prompt = () => 'Op'; window.confirm = () => true;
    if (typeof lsReset === 'function') { lsReset(); await lsLoad(); } render();
  }, { role, me: me || null });
  await sleep(800); // setRole started its own list load: load once more after it so nothing is left half-loaded
  await t.page.evaluate(async () => { if (typeof lsReset === 'function') { lsReset(); await lsLoad(); } render(); });
  await sleep(300);
}
module.exports.MAIN_HTML = MAIN_HTML; module.exports.swapHtml = swapHtml;
// wait until the sequence date window is open (slow CI: never fill a window that is not there yet)
module.exports.dlgWait = async (p, ms) => { for (let i = 0; i < (ms || 5000) / 100; i++) { if (await p.evaluate(() => !!document.querySelector('.seq-dtdlg #sd-ok'))) return true; await sleep(100); } return false; };
// open a sequence date window by its button, retrying if a live redraw swapped the button under the click
module.exports.dtGo = async (p, sel) => { for (let k = 0; k < 5; k++) { await p.evaluate(sel => { const b = document.querySelector(sel); if (b) b.click(); }, sel); if (await module.exports.dlgWait(p, 2500)) return true; }
  console.log('DEBUG dtGo ' + sel + ' — no date window: ' + await p.evaluate(sel => 'button=' + !!document.querySelector(sel) + ' ticks=' + (typeof SEQV !== 'undefined' && SEQV.ticks ? JSON.stringify(Object.fromEntries(Object.entries(SEQV.ticks).map(([k, v]) => [k, [...v]]))) : '') + ' rows=' + document.querySelectorAll('tr.seq-r').length + ' toast=' + ((document.getElementById('toast') || {}).textContent || '') + ' ovl=' + [...document.querySelectorAll('.pod-ovl')].map(o => o.innerText.slice(0, 100)).join(' | '), sel)); return false; };
