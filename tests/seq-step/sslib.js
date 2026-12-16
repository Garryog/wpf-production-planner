// Tester helpers for "set the step on the Project Sequence page" (Garry 16 Dec, feature/seq-set-step).
// Built on tests/seq/shiplib.js (fake Supabase only — nothing ever reaches the live project). Today = Wed 21 Oct 2026 09:00.
// Project P1 "Aderrig" (PMs John Burke + Mary Kelly) rows: QC WO-1, QD WO-2, QB WO-4, QS WO-8 (at 7), QA WO-3, QW waiting, QE WO-7, QG WO-9.
// WO-6 belongs to P2 "Lucan" (no PM). WO-5 is shipped.
const L = require('../seq/shiplib.js');
const { H, sleep } = L;
const J = JSON.stringify;
// confirm() answers: window.__confirm (default true); every message kept in window.__cm
const hookConfirm = p => p.evaluate(() => { window.__cm = []; window.confirm = m => { window.__cm.push(String(m)); return window.__confirm !== undefined ? window.__confirm : true; }; });
const msgs = p => p.evaluate(() => { const m = window.__cm || []; window.__cm = []; return m; });
const dlgState = p => p.evaluate(() => [...document.querySelectorAll('.seq-stdlg [data-seqstp]')].map(b => ({ s: b.dataset.seqstp, dis: b.disabled, cur: b.classList.contains('cur'), t: b.innerText.replace(/\s+/g, ' ').trim() })));
// tap the row's step button, then a step in the dialog; waits for the save
async function tapStep(p, wo, step, ms) {
  const r = await p.evaluate(({ wo, step }) => {
    const b = [...document.querySelectorAll('[data-seqstep]')].find(x => x.dataset.seqstep === wo); if (!b) return 'no button';
    b.click(); const s = [...document.querySelectorAll('.seq-stdlg [data-seqstp]')].find(x => x.dataset.seqstp === step);
    if (!s) return 'no step button'; if (s.disabled) { document.querySelectorAll('.seq-stdlg').forEach(x => x.remove()); return 'disabled'; } s.click(); return 'ok';
  }, { wo, step });
  await sleep(ms || 1800); return r;
}
// wait until this page has nothing left to save
const settle = async p => { await sleep(1500); for (let i = 0; i < 80; i++) { if (await p.evaluate(() => !SAVING)) break; await sleep(100); } await sleep(200); };
const toastAll = p => p.evaluate(() => (document.getElementById('toast') || {}).textContent || '');
const job = L.job;
// job fields without the history and stamps that carry the time
const strip = o => { const x = JSON.parse(J(o)); delete x.log; if (x.storeAt) x.storeAt = 'SET'; if (x.shippedAt) x.shippedAt = 'SET'; if (x.plShip) x.plShip = 'SET'; if (x.stepHand) x.stepHand = Object.assign({}, x.stepHand, { at: 'SET' }); return x; };
// the step badge(s) shown next to a WO on the current page: every .stp-b whose nearest row/card holds this WO and no other WO
const badgesFor = (p, wo) => p.evaluate(wo => {
  const out = []; const re = /\bWO-\d+\b/g;
  document.querySelectorAll('#app .stp-b, .pod-ovl .stp-b, .seq-ovl .stp-b').forEach(b => {
    let e = b; for (let i = 0; i < 12 && e; i++) { e = e.parentElement; if (!e) break; const t = e.innerText || ''; const ws = new Set(t.match(re) || []); if (ws.size) { if (ws.size === 1 && ws.has(wo)) out.push((b.getAttribute('title') || '') + ' | ' + b.textContent); break; } }
  });
  return out;
}, wo);
const appText = p => p.evaluate(() => (document.getElementById('app') || {}).innerText || '');
module.exports = Object.assign({}, L, { J, hookConfirm, msgs, dlgState, tapStep, settle, toastAll, job, strip, badgesFor, appText });
// the Capacity Board's step box, as a person uses it (office)
async function boardStep(p, wo, v) {
  const r = await p.evaluate(({ wo, v }) => { tab = 'b'; render(); const s = [...document.querySelectorAll('[data-stepsel]')].find(x => x.dataset.stepsel === wo); if (!s) return 'no step box';
    s.value = v; s.dispatchEvent(new Event('change')); return 'ok'; }, { wo, v });
  await sleep(300); return r;
}
// the week's "Xh / Yh" on the board
const weekHrs = (p, wk) => p.evaluate(wk => { tab = 'b'; render(); const e = document.querySelector('.wk-cap[data-wk="' + wk + '"] .wk-hours'); return e ? e.textContent : 'none'; }, wk);
module.exports.boardStep = boardStep; module.exports.weekHrs = weekHrs;
// a real Cienapps import through the Import tab (headers with Cienapps' trailing spaces), applied
const HDR = ['WO # ', 'Title ', 'Customer ', 'Due Date ', 'Step ', 'Sub-Total '];
async function importFile(p, rows, hdr) {
  await p.evaluate(() => { if (ROLE !== 'office') setRole('office'); document.querySelectorAll('.pod-ovl').forEach(x => x.remove()); });
  const pv = await H.importAoa(p, [hdr || HDR, ...rows]);
  const plan = await p.evaluate(() => IMPPLAN ? { sd: (IMPPLAN.stepDiffs || []).map(x => x.wo + ':' + x.why), up: (IMPPLAN.updates || []).map(u => u.wo + ':' + u.what) } : null);
  const ap = await p.evaluate(async () => {
    for (let i = 0; i < 3; i++) { const b = document.getElementById('imp-apply'); if (!b) return i ? 'applied after re-show' : 'no apply button'; b.click(); await new Promise(r => setTimeout(r, 1500)); if (!IMPPLAN) return 'applied'; }
    return 'still open'; });
  await p.evaluate(async () => { clearTimeout(saveT); await saveDB(); }); await sleep(300);
  return { plan, ap, iprev: pv.iprev };
}
module.exports.HDR = HDR; module.exports.importFile = importFile;
