// Tester round 6 (11 Dec) — the shared "Use the waiting row" routine (seqUseWait) attacked through the REAL buttons: the sequence
// page's ⚠ two-rows line [Use the waiting row] (WO's own row) and the To place / confirm "⚠ Possible double" [Use the waiting row]
// (🆕 row). Every row of the Coder's failure table + extras. INVARIANT checked after every press, on both PCs:
//   every live Cienapps job has exactly one number; WO-57 never on two live rows; never zero live rows while hidden from To place;
//   after a success one live row for house 57 kitchen; nothing deleted (row count never goes down, retired rows still there).
// Fake Supabase only. Run: node tests/seq3/r6-a-usewait-fail.test.js
const X = require('../seq/fixs.js');
const { H, D, rec, sleep } = X;
const C = 'Aderrig Homes';
const live = (S, f) => S.db.t.project_seq.filter(r => r.state !== 'removed' && f(r));
const row = (S, id) => S.db.t.project_seq.find(r => r.id === id) || {};
const O = (wo, u, t, x) => H.order(Object.assign({ wo, customer: C, floor: 'T09', unit: u, title: t, dueDate: '2026-12-10', origDueDate: '2026-12-10', plannedWeek: '' }, x || {}));
function server(o = {}) {
  const r = X.v2Row();
  r.orders.push(O('WO-50', '50', 'HOUSE TYPE A'), O('WO-57', '57', 'HOUSE TYPE C'), O('WO-60', '60', 'HOUSE TYPE B'), O('WO-99', '99', 'HOUSE TYPE C'));
  const S = X.makeServer(r);
  D.update(S.db, 'projects', D.find(S.db, 'projects', 'P1'), { pms: ['John Burke'] });
  const R = (id, f) => X.seqRow(S, id, 'P1', Object.assign({ floor: 'T09', product: 'K8', kind: 'kitchen', src: 'upload', upload_id: 'UP1' }, f));
  R('R50', { unit: '50', wo: 'WO-50', name: 'HOUSE TYPE A' }); R('U57', { unit: '57', name: 'HOUSE TYPE C' }); R('R60', { unit: '60', wo: 'WO-60', name: 'HOUSE TYPE B' });
  R('R99', { unit: '99', wo: 'WO-99', name: 'HOUSE TYPE C' });
  R('Q57', { unit: '57', wo: 'WO-57', name: 'HOUSE TYPE C', descr: 'HOUSE TYPE C', is_new: !!o.isNew, src: o.isNew ? 'import' : 'upload' });
  if (o.extraWait) R('W77', { unit: '77', name: 'HOUSE TYPE C' });
  if (o.moveAbove) X.DS.RPC.seq_move(S.db, { p_ids: ['Q57'], p_after: 'R50', p_by: 'John Burke' });
  X.DS.preWrite(S.db, null, { seq_id: 'Q57', wo: 'WO-57', processed: true, pre_key: 7, updated_by: 'Johnny', processed_by: 'Johnny' });
  return S;
}
async function open(browser, S) {
  const a = await X.dev(browser, S, 'office'), p = a.page;
  for (let i = 0; i < 30 && !(await p.evaluate(() => seqVis() && LST.sq.size > 0)); i++) await sleep(150);
  await p.evaluate(async () => { await lsPoll(); await loadDB(); seqMapsDrop(); window.__toasts = []; const t = window.toast; window.toast = (m, e) => { window.__toasts.push((e ? '[ERR] ' : '') + m); return t(m, e); };
    // test hook: make the next seqFresh after a given RPC fail (a read that gets no answer), without touching the app code
    const f = window.seqFresh; window.seqFresh = async (...x) => { if (window.__failFresh > 0) { window.__failFresh--; throw new Error('no answer (test)'); } return f(...x); };
    const l = window.lsRpc; window.lsRpc = async (fn, x) => { try { return await l(fn, x); } finally { if (window.__armFn === fn) { window.__armFn = null; window.__failFresh = window.__armN || 1; } } };
    seqOpen('P1'); });
  await sleep(700);
  return a;
}
async function press(p, sel) {
  const ok = await p.evaluate(sel => { const b = document.querySelector(sel); if (!b) return false; b.click(); return true; }, sel);
  await sleep(100);
  for (let i = 0; i < 60 && await p.evaluate(() => SEQ_DLG.busy); i++) await sleep(100);
  await sleep(200);
  return ok;
}
const view = p => p.evaluate(async () => { try { await lsPoll(); } catch (e) {} seqMapsDrop(); const pl = seqWOPlan('P1');
  return { n: Object.fromEntries(['WO-50', 'WO-57', 'WO-60', 'WO-99'].map(w => [w, seqNoTxt(w)])), offered: pl.confirm.concat(pl.auto, pl.none).map(j => j.o.wo), dup: seqDupHouse('P1').map(x => x.wo + ':' + x.row.id + '/' + x.wait.id), toasts: (window.__toasts || []).slice() }; });
async function inv(name, S, pages, n0, success) {
  for (const [lbl, p] of pages) {
    const v = await view(p);
    const w57 = live(S, r => r.wo === 'WO-57').length;
    rec(name + ' [' + lbl + ']: every live job numbered exactly once (WO-50/57/60/99)', Object.values(v.n).every(x => /^#\d+/.test(x)) && new Set(Object.values(v.n).filter(x => /^#\d+$/.test(x))).size === Object.values(v.n).filter(x => /^#\d+$/.test(x)).length, JSON.stringify(v.n));
    rec(name + ' [' + lbl + ']: WO-57 never on two live rows; zero live rows only if offered under To place', w57 === 1 || (w57 === 0 && v.offered.includes('WO-57')), w57 + ' ' + JSON.stringify(v.offered));
  }
  if (success) rec(name + ': success → one live row for house 57 (kitchen), U57 = WO-57', live(S, r => r.unit === '57' && r.kind === 'kitchen').length === 1 && row(S, 'U57').wo === 'WO-57' && row(S, 'U57').state === 'matched', JSON.stringify(live(S, r => r.unit === '57').map(r => r.id + ':' + r.wo)));
  rec(name + ': nothing deleted (row count ' + n0 + ' kept, Q57 still in the table)', S.db.t.project_seq.length === n0 && !!row(S, 'Q57').id);
}
const preU57 = S => (S.db.t.seq_pre || []).filter(x => x.seq_id === 'U57').map(x => [x.processed, +x.pre_key]);
const calls = (S, k) => (S.rpcCalls || []).filter(c => c.fn === k).length;
const stateTxt = S => JSON.stringify(live(S, r => r.unit === '57' || r.wo === 'WO-57').map(r => r.id + ':' + (r.wo || 'waiting') + '@' + r.pos)) + ' Q57=' + row(S, 'Q57').state + '/' + row(S, 'Q57').why;

async function scen(browser, name, o) {
  const S = server(o); const n0 = S.db.t.project_seq.length;
  const A = await open(browser, S), B = await open(browser, S);
  const sel = o.sel || (o.isNew ? '.seq-cf [data-seqdbl="Q57"]' : '.seq-dup [data-seqdbl="Q57"]');
  const has = await A.page.evaluate(s => !!document.querySelector(s), sel);
  rec(name + ': the button is there (' + sel + ')', has);
  if (o.armFresh) await A.page.evaluate(([fn, n]) => { window.__armFn = fn; window.__armN = n; }, o.armFresh);
  S.beforeRpc = o.before ? (fn, args) => o.before(S, fn, args) : null;
  if (o.both) { await Promise.all([press(A.page, sel), press(B.page, sel)]); } else await press(A.page, sel);
  S.beforeRpc = null;
  if (o.thenOnline) { S.offlineS = false; }
  const v = await view(A.page);
  console.log('--- ' + name + '\n  STATE ' + stateTxt(S) + '\n  PRE@U57 ' + JSON.stringify(preU57(S)) + '\n  TOASTS ' + JSON.stringify(v.toasts.filter(t => /WO-57|Not changed|changed|waiting row/.test(t))) + '\n  CALLS ' + JSON.stringify((S.rpcCalls || []).filter(c => /^seq_(remove|match|restore)/.test(c.fn)).map(c => c.fn + ':' + c.args.p_id)));
  await inv(name, S, [['PC A', A.page], ['PC B', B.page]], n0, !!o.success);
  if (o.check) await o.check({ S, A, B, v });
  rec(name + ': no page errors', !(S.errors || []).length, JSON.stringify(S.errors));
  await A.close(); await B.close();
}
const okTick = (name, S) => rec(name + ': Johnny\'s tick + place carried onto U57 exactly once', JSON.stringify(preU57(S)) === '[[true,7]]', JSON.stringify(preU57(S)));
const bump = (S, id, f) => X.DS.seqUpdate(S.db, row(S, id), f, true);

(async () => {
  const browser = await H.chromium.launch();
  for (const isNew of [false, true]) {
    const T = isNew ? '[🆕 Possible double] ' : '[⚠ line] ';
    await scen(browser, T + 'happy', { isNew, success: true, check: ({ S, v }) => { okTick(T + 'happy', S); rec(T + 'happy: told ("now on the waiting row")', v.toasts.some(t => /WO-57 now on the waiting row/.test(t)), JSON.stringify(v.toasts)); rec(T + 'happy: ⚠ gone', !v.dup.length); } });
    await scen(browser, T + 'retire refused (own row changed on another PC)', { isNew, before: (S, fn) => { if (fn === 'seq_remove') { S.beforeRpc = null; bump(S, 'Q57', { req_date: '2026-12-21' }); } }, check: ({ S, v }) => {
      rec(T + 'retire refused: nothing changed (Q57 live with WO-57, U57 waiting), told', row(S, 'Q57').state === 'matched' && row(S, 'U57').state === 'waiting' && v.toasts.some(t => /^\[ERR\] Not changed/.test(t)), stateTxt(S) + JSON.stringify(v.toasts));
      rec(T + 'retire refused: tick still on Q57, not on U57', !preU57(S).length); } });
    await scen(browser, T + 'retire landed, reply lost', { isNew, success: true, before: (S, fn) => { if (fn === 'seq_remove') { S.beforeRpc = null; S.dropReplyS = 1; } }, check: ({ S }) => okTick(T + 'retire reply lost', S) });
    await scen(browser, T + 'match stale once (retried)', { isNew, success: true, before: (S, fn) => { if (fn === 'seq_match') { S.beforeRpc = null; bump(S, 'U57', { req_date: '2026-12-20' }); } }, check: ({ S }) => { okTick(T + 'stale once', S); rec(T + 'stale once: seq_match called exactly twice', calls(S, 'seq_match') === 2, calls(S, 'seq_match')); } });
    await scen(browser, T + 'match stale every time (waiting row edited repeatedly)', { isNew, before: (S, fn) => { if (fn === 'seq_match') bump(S, 'U57', { req_date: '2026-12-' + (10 + calls(S, 'seq_match')) }); }, check: ({ S, v }) => {
      rec(T + 'stale x N: retry-once rule — seq_match called exactly twice, no loop', calls(S, 'seq_match') === 2, calls(S, 'seq_match'));
      rec(T + 'stale x N: own row put back (Q57 live with WO-57), U57 waiting, told it is back', row(S, 'Q57').state === 'matched' && row(S, 'U57').state === 'waiting' && v.toasts.some(t => /is back/.test(t)), stateTxt(S) + JSON.stringify(v.toasts));
      rec(T + 'stale x N: ⚠ two-rows line / Possible double offered again', v.dup.length === 1 || isNew, JSON.stringify(v.dup));
      rec(T + 'stale x N: tick not on U57 (stays on Q57)', !preU57(S).length); } });
    await scen(browser, T + 'waiting row re-housed meanwhile', { isNew, before: (S, fn) => { if (fn === 'seq_remove') { S.beforeRpc = null; bump(S, 'U57', { unit: '58' }); } }, check: ({ S }) => rec(T + 're-housed: Q57 put back, U57 still waiting, not matched to WO-57', row(S, 'Q57').state === 'matched' && row(S, 'U57').state === 'waiting' && !row(S, 'U57').wo, stateTxt(S)) });
    await scen(browser, T + 'waiting row taken by another WO meanwhile', { isNew, before: (S, fn) => { if (fn === 'seq_match') { S.beforeRpc = null; X.DS.RPC.seq_match(S.db, { p_id: 'U57', p_wo: 'WO-5700', p_how: 'confirmed', p_by: 'Other PC' }); } }, check: ({ S, v }) => {
      rec(T + 'taken: WO-57 back on Q57, U57 = WO-5700', row(S, 'Q57').state === 'matched' && row(S, 'U57').wo === 'WO-5700', stateTxt(S)); rec(T + 'taken: told', v.toasts.some(t => /^\[ERR\]/.test(t)), JSON.stringify(v.toasts)); } });
    await scen(browser, T + 'match landed, reply lost', { isNew, success: true, before: (S, fn) => { if (fn === 'seq_match') { S.beforeRpc = null; S.dropReplyS = 1; } }, check: ({ S, v }) => { okTick(T + 'match reply lost', S); rec(T + 'match reply lost: no seq_restore sent', !calls(S, 'seq_restore'), calls(S, 'seq_restore')); rec(T + 'match reply lost: success told', v.toasts.some(t => /now on the waiting row/.test(t)), JSON.stringify(v.toasts)); } });
    await scen(browser, T + 'line drops after the retire (match + put-back fail)', { isNew, before: (S, fn) => { if (fn === 'seq_remove') { S.beforeRpc = null; setImmediate(() => { S.offlineS = true; }); } }, thenOnline: true, check: async ({ S, A, v }) => {
      rec(T + 'line drop: told (could not be put back / not placed yet)', v.toasts.some(t => /could not be put back|not placed yet|Not saved|no answer/.test(t)), JSON.stringify(v.toasts));
      const mid = { w57: live(S, r => r.wo === 'WO-57').length, q: row(S, 'Q57').state + '/' + row(S, 'Q57').why };
      console.log('  MID ' + JSON.stringify(mid));
      await A.page.evaluate(async () => { SEQV.rec = {}; await seqReconcile(['P1'], null); await lsPoll(); seqMapsDrop(); }); await sleep(300);
      rec(T + 'line drop → back online → reconcile matches WO-57 to U57', row(S, 'U57').wo === 'WO-57' && live(S, r => r.wo === 'WO-57').length === 1, stateTxt(S));
      okTick(T + 'line drop → reconcile (seqDblCarry)', S);
      await inv(T + 'line drop after reconcile', S, [['PC A', A.page]], S.db.t.project_seq.length, true); } });
    await scen(browser, T + 'another PC put WO-57 on a different row meanwhile', { isNew, extraWait: true, before: (S, fn) => { if (fn === 'seq_match') { S.beforeRpc = null; X.DS.RPC.seq_match(S.db, { p_id: 'W77', p_wo: 'WO-57', p_how: 'confirmed', p_by: 'Other PC' }); } }, check: ({ S, v }) => {
      rec(T + 'other row: WO-57 on W77 only, Q57 stays retired, U57 waiting', live(S, r => r.wo === 'WO-57').map(r => r.id).join() === 'W77' && row(S, 'U57').state === 'waiting', stateTxt(S));
      rec(T + 'other row: told it is already on another row', v.toasts.some(t => /already on another row|already in a sequence/.test(t)), JSON.stringify(v.toasts)); } });
    await scen(browser, T + 'two PCs press at the same moment', { isNew, both: true, success: true, check: ({ S }) => { okTick(T + 'two PCs', S); rec(T + 'two PCs: one retire landed, at most one match landed', (S.rpcCalls || []).filter(c => c.fn === 'seq_remove').length <= 2 && live(S, r => r.wo === 'WO-57').length === 1); } });
    // extra: match landed, reply lost AND the read after it gets no answer (line flickers) → put-back refused "WO already in a sequence"
    await scen(browser, T + 'match landed, reply lost, the read after it fails', { isNew, armFresh: ['seq_match', 1], success: true, before: (S, fn) => { if (fn === 'seq_match') { S.beforeRpc = null; S.dropReplyS = 1; } }, check: ({ S, v }) => {
      rec(T + 'match lost + read fails: the person is told the truth (WO-57 IS on the waiting row), not "another screen"', v.toasts.some(t => /now on the waiting row/.test(t)) && !v.toasts.some(t => /already on another row \(another screen\)/.test(t)), JSON.stringify(v.toasts));
      okTick(T + 'match lost + read fails', S); } });
    // extra: retire landed, reply lost AND the read after it fails → routine says "Not changed" while the retire DID land
    await scen(browser, T + 'retire landed, reply lost, the read after it fails', { isNew, armFresh: ['seq_remove', 1], before: (S, fn) => { if (fn === 'seq_remove') { S.beforeRpc = null; S.dropReplyS = 1; } }, check: async ({ S, A, v }) => {
      const st = { q: row(S, 'Q57').state, w57: live(S, r => r.wo === 'WO-57').length };
      rec(T + 'retire lost + read fails: not told "Not changed" when the row WAS retired', !(st.q === 'removed' && v.toasts.some(t => /^\[ERR\] Not changed — (no answer|Failed|.*fetch)/i.test(t) && !/put back|not placed/.test(t))), JSON.stringify(st) + JSON.stringify(v.toasts));
      await A.page.evaluate(async () => { SEQV.rec = {}; await seqReconcile(['P1'], null); await lsPoll(); seqMapsDrop(); }); await sleep(300);
      rec(T + 'retire lost + read fails → next reconcile puts WO-57 on U57, tick carried', row(S, 'U57').wo === 'WO-57' && JSON.stringify(preU57(S)) === '[[true,7]]', stateTxt(S) + ' ' + JSON.stringify(preU57(S))); } });
  }
  // put-back goes to the bottom: a 🆕 row the PM had moved into place (above U57) loses its place when the swap fails
  await scen(browser, '[🆕 moved into place] stale twice → put back', { isNew: true, moveAbove: true, sel: '.seq-dup [data-seqdbl="Q57"]', before: (S, fn) => { if (fn === 'seq_match') bump(S, 'U57', { req_date: '2026-12-' + (10 + calls(S, 'seq_match')) }); }, check: ({ S, v }) => {
    const ord = X.DS.liveOf(S.db, 'P1').map(r => r.id);
    console.log('  ORDER after failed swap ' + JSON.stringify(ord) + ' toasts ' + JSON.stringify(v.toasts));
    rec('INFO put-back: Q57 (moved by the PM to #2) now at the bottom (' + ord.indexOf('Q57') + '/' + (ord.length - 1) + ') — told "at the bottom"? ' + v.toasts.some(t => /bottom/.test(t)), true);
    rec('put-back: the toast says where the row went (at the bottom) so the PM can move it back', v.toasts.some(t => /bottom/.test(t)) || ord.indexOf('Q57') === 1, JSON.stringify(v.toasts)); } });
  // retired "double" row must not resurrect a tick later: swap OK → Johnny unticks U57 → WO-57 unmatched (wrong house) → auto-matched
  // again to the same row by the reconcile → seqDblCarry must not tick it again from the old retired row
  {
    const S = server({}); const A = await open(browser, S);
    await press(A.page, '.seq-dup [data-seqdbl="Q57"]');
    const sp = (S.db.t.seq_pre || []).find(x => x.seq_id === 'U57');
    if (sp) X.DS.preWrite(S.db, sp, { processed: false, updated_by: 'Johnny' });
    X.DS.RPC.seq_unmatch(S.db, { p_id: 'U57', p_why: 'checking', p_by: 'John Burke' });
    await A.page.evaluate(async () => { SEQV.rec = {}; await lsPoll(); seqMapsDrop(); await seqReconcile(['P1'], null); await lsPoll(); seqMapsDrop(); }); await sleep(300);
    console.log('--- untick then re-match: U57 ' + row(S, 'U57').wo + ' PRE ' + JSON.stringify(preU57(S)));
    rec('Johnny\'s later UN-tick is not undone by an old "double —" row when the WO is auto-matched again', row(S, 'U57').wo !== 'WO-57' || JSON.stringify(preU57(S).map(x => x[0])) === '[false]', JSON.stringify(preU57(S)));
    await A.close();
  }
  // editors only: the ⚠ line button not drawn for pre / stores / driver
  {
    const S = server({});
    for (const role of ['pre', 'stores', 'driver']) { const b = await X.dev(browser, S, role); const t = await b.page.evaluate(() => { try { const x = document.createElement('div'); x.innerHTML = seqPageHTML('P1'); return x.querySelectorAll('[data-seqdbl]').length; } catch (e) { return 'err ' + e.message; } }); rec('no [Use the waiting row] for ' + role, t === 0, String(t)); await b.close(); }
    // a non-editor calling the routine directly cannot change anything (seqCfDo checks seqCanEdit)
    const b = await X.dev(browser, S, 'stores'); const n0 = (S.rpcCalls || []).length;
    await b.page.evaluate(async () => { try { await seqCfDouble('P1', 'Q57', 'U57', null); } catch (e) {} }); await sleep(300);
    rec('stores calling seqCfDouble directly: nothing sent', !(S.rpcCalls || []).slice(n0).some(c => /^seq_/.test(c.fn)), JSON.stringify((S.rpcCalls || []).slice(n0).map(c => c.fn))); await b.close();
    // phone 390 px: the ⚠ line and its button fit, no sideways scroll
    const ph = await X.dev(browser, S, 'office', { viewport: { width: 390, height: 844 } });
    await ph.page.setViewportSize({ width: 390, height: 844 });
    await ph.page.evaluate(() => { seqOpen('P1'); }); await sleep(800);
    const m = await ph.page.evaluate(() => { const b = document.querySelector('.seq-dup [data-seqdbl]'); if (!b) return null; const r = b.getBoundingClientRect(), d = b.closest('.seq-dup').getBoundingClientRect(); return { bl: r.left, br: r.right, bw: r.width, bh: r.height, dr: d.right, vw: innerWidth, sw: document.documentElement.scrollWidth }; });
    console.log('390px ' + JSON.stringify(m));
    rec('390 px: ⚠ line button on screen, tappable (≥ 28 px tall), no sideways scroll', !!m && m.br <= m.vw + 1 && m.bl >= 0 && m.bh >= 28 && m.sw <= m.vw + 1, JSON.stringify(m));
    if (process.env.R6SHOT) await ph.page.screenshot({ path: process.env.R6SHOT, fullPage: false }).catch(() => {});
    await ph.close();
  }
  await browser.close(); X.finish();
})().catch(e => { console.error(e); process.exit(1); });
