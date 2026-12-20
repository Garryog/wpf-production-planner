// Coder (18 Dec, PR A step 4) — a move refused as "stale" only because another field changed (moved row or anchor) is retried ONCE
// with the fresh versions and lands; if the ORDER changed meanwhile (or a moved row / the anchor went) it is refused:
// "Not moved — someone changed the order at the same time. The list is updated — move again." Refusals: one at a time, not sticky,
// close by themselves after ~6 s (toast(m,false,6000)); other toasts unchanged (2.5 s). Fake Supabase only.
// Rows (shiplib): QC WO-1, QD WO-2, QB WO-4, QS WO-8, QA WO-3, QW waiting, QE WO-7, QG WO-9.
// Run: node tests/seq/mv-a-4-stale.test.js
const L = require('./shiplib.js');
const { H, D, DS, rec, sleep } = L;
const moves = S => (S.rpcCalls || []).filter(c => c.fn === 'seq_move').map(c => c.args);
const view = p => p.evaluate(() => [...document.querySelectorAll('tr.seq-r')].map(t => t.dataset.seqr).join());
const bump = (S, id, f) => DS.seqUpdate(S.db, D.find(S.db, 'project_seq', id), f || { descr: 'changed on another PC ' + Math.random() });
const MSG = 'Not moved — someone changed the order at the same time. The list is updated — move again.';
(async () => {
  const browser = await H.chromium.launch();
  const S = L.setup();
  const pm = await L.pmDev(browser, S, 'John Burke'); const p = pm.page;
  // A. the moved row's other field changed on another PC just before the move lands
  let n = moves(S).length; const v0 = D.find(S.db, 'project_seq', 'QA').version;
  S.beforeRpc = (fn, a) => { if (fn === 'seq_move') { S.beforeRpc = null; bump(S, 'QA'); } };
  await L.click(p, '[data-sequp="QA"]'); await sleep(1200);
  let m = moves(S).slice(n);
  rec('A moved row changed elsewhere (not the order): tried twice, the second with the fresh version, and it LANDS', m.length === 2 && m[0].p_expect[0] === v0 && m[1].p_expect[0] === v0 + 1 && L.dbOrder(S).join() === 'QC,QD,QB,QA,QS,QW,QE,QG', JSON.stringify(m.map(x => x.p_expect)) + ' ' + L.dbOrder(S).join());
  rec('A … toast "Row moved to #4", no refusal; screen = database', /Row moved to #4/.test(await L.toast(p)) && await view(p) === L.dbOrder(S).join(), await L.toast(p));
  // B. the anchor's other field changed
  n = moves(S).length;
  S.beforeRpc = (fn, a) => { if (fn === 'seq_move') { S.beforeRpc = null; bump(S, a.p_after); } };
  await L.click(p, '[data-seqdn="QC"]'); await sleep(1200);
  m = moves(S).slice(n);
  rec('B the anchor changed elsewhere (a field, not the order): retried once with its fresh version, lands', m.length === 2 && m[1].p_after === 'QD' && m[1].p_after_ver === m[0].p_after_ver + 1 && L.dbOrder(S).join() === 'QD,QC,QB,QA,QS,QW,QE,QG', JSON.stringify(m.map(x => [x.p_after, x.p_after_ver])) + ' ' + L.dbOrder(S).join());
  // C. the ORDER changed on another PC → refused, list updated
  n = moves(S).length;
  S.beforeRpc = (fn) => { if (fn === 'seq_move') { S.beforeRpc = null; DS.RPC.seq_move(S.db, { p_ids: ['QG'], p_after: null, p_expect: null, p_by: 'Other PC' }); } };
  await L.click(p, '[data-sequp="QE"]'); await sleep(1200);
  m = moves(S).slice(n);
  const tC = await L.toast(p);
  rec('C another PC changed the ORDER: not retried (one call), refused with the new message', m.length === 1 && tC === MSG && L.dbOrder(S).join() === 'QG,QD,QC,QB,QA,QS,QW,QE', JSON.stringify(m.length) + ' ' + tC + ' ' + L.dbOrder(S).join());
  rec('C … the list on screen is the database\'s, toast not sticky', await view(p) === L.dbOrder(S).join() && await p.evaluate(() => !document.getElementById('toast').classList.contains('stick')), await view(p));
  // D. a field changed twice (both tries stale) → refused after ONE retry
  n = moves(S).length;
  S.beforeRpc = (fn, a) => { if (fn === 'seq_move') bump(S, a.p_ids[0]); };
  await L.click(p, '[data-sequp="QW"]'); await sleep(1500); S.beforeRpc = null;
  m = moves(S).slice(n);
  rec('D stale twice: retried only ONCE (2 calls), then refused with the message, nothing moved', m.length === 2 && await L.toast(p) === MSG && L.dbOrder(S).join() === 'QG,QD,QC,QB,QA,QS,QW,QE', m.length + ' ' + await L.toast(p));
  // E. the moved row is removed on another PC → refused, no retry
  n = moves(S).length;
  S.beforeRpc = (fn) => { if (fn === 'seq_move') { S.beforeRpc = null; DS.RPC.seq_remove ? DS.RPC.seq_remove(S.db, { p_id: 'QB', p_expect: null, p_by: 'Other PC', p_why: 'gone' }) : bump(S, 'QB', { state: 'removed' }); } };
  await L.click(p, '[data-sequp="QB"]'); await sleep(1200);
  m = moves(S).slice(n);
  const gone = D.find(S.db, 'project_seq', 'QB').state === 'removed';
  rec('E the moved row went (removed on another PC): ' + (gone ? 'no retry, refused' : '(could not remove it in the fake database — skipped)'), !gone || (m.length === 1 && /Not moved/.test(await L.toast(p)) && !(await view(p)).includes('QB')), m.length + ' ' + await L.toast(p) + ' ' + await view(p));
  // F. refusals: one at a time, replaced, close by themselves after ~6 s
  S.beforeRpc = (fn) => { if (fn === 'seq_move') { S.beforeRpc = null; DS.RPC.seq_move(S.db, { p_ids: ['QE'], p_after: null, p_expect: null, p_by: 'Other PC' }); } };
  await L.click(p, '[data-seqdn="QD"]'); await sleep(900);
  await p.evaluate(() => toast('Not moved — something else', false, 6000)); await sleep(100);
  const f1 = await p.evaluate(() => { const t = document.getElementById('toast'); return { txt: t.textContent, show: t.classList.contains('show'), stick: t.classList.contains('stick') }; });
  rec('F a new refusal replaces the old one (one message on screen), not sticky', f1.txt === 'Not moved — something else' && f1.show && !f1.stick, JSON.stringify(f1));
  await sleep(4000);
  rec('F … still showing after 4 s', await p.evaluate(() => document.getElementById('toast').classList.contains('show')));
  await sleep(2400);
  rec('F … gone by itself after ~6 s', await p.evaluate(() => !document.getElementById('toast').classList.contains('show')));
  await p.evaluate(() => toast('plain message')); await sleep(2800);
  rec('G other toasts unchanged: a plain toast is gone after 2.5 s', await p.evaluate(() => !document.getElementById('toast').classList.contains('show')));
  await p.evaluate(() => toast('sticky warning', true)); await sleep(3000);
  rec('G a sticky toast still stays', await p.evaluate(() => document.getElementById('toast').classList.contains('show') && document.getElementById('toast').classList.contains('stick')));
  rec('History: every move that landed is logged once (no double log from the retry)', S.db.t.project_events.filter(e => e.act === 'move' && e.entity_id === 'QA' && e.by === 'John Burke').length === 1, JSON.stringify(S.db.t.project_events.filter(e => e.act === 'move').map(e => [e.entity_id, e.by])));
  rec('no page errors', !(S.errors || []).length, JSON.stringify(S.errors));
  await pm.close();
  await browser.close();
  L.finish();
})().catch(e => { console.error(e); process.exit(1); });
