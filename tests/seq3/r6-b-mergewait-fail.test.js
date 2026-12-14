// Tester round 6 (11 Dec) — the P-number merge (pMergeWait → seqUseWait) through the REAL import (Cienapps file, merge ticked, Apply):
// every row of the Coder's failure table, on two PCs, with the INVARIANT after the import + reconcile: every live job one number;
// WO-57 never on two live rows; zero live rows only if offered under To place; after a success one live row for house 57;
// nothing deleted. Plus: the import-screen ⚠ lines re-checked after the reconcile ("→ checked again … nothing to do").
// Fake Supabase only. Run: node tests/seq3/r6-b-mergewait-fail.test.js
const X = require('../seq/fixs.js');
const { H, D, rec, sleep } = X;
const C = 'Aderrig Homes';
const HDR = ['WO #', 'Title', 'Customer', 'Due Date', 'Step', 'Sub-Total', 'Reference', 'Floor', 'Unit'];
const W = (wo, t, f, u) => [wo, t, C, 46359, '4. READY FOR PRODUCTION', 5000, '2604-' + wo, f, u];
const live = (S, f) => S.db.t.project_seq.filter(r => r.state !== 'removed' && f(r));
const row = (S, id) => S.db.t.project_seq.find(r => r.id === id) || {};
const calls = (S, k) => (S.rpcCalls || []).filter(c => c.fn === k).length;
const preU57 = S => (S.db.t.seq_pre || []).filter(x => x.seq_id === 'U57').map(x => [x.processed, +x.pre_key]);
function server(o = {}) {
  const r = X.v2Row();
  r.orders.push(H.order({ wo: 'P-1020', pid: 'P1', customer: C, floor: 'T09', unit: '57', title: 'HOUSE TYPE C', step: 'Planner WO', value: 0, plannedWeek: '', dueDate: '2026-12-10', origDueDate: '2026-12-10', log: [] }));
  const S = X.makeServer(r);
  D.update(S.db, 'projects', D.find(S.db, 'projects', 'P1'), { pms: ['John Burke'] });
  const U = (id, u, n) => X.seqRow(S, id, 'P1', { floor: 'T09', unit: u, product: 'K8', name: n, kind: 'kitchen', src: 'upload', upload_id: 'UP1' });
  U('U50', '50', 'HOUSE TYPE A'); U('U57', '57', 'HOUSE TYPE C'); U('U60', '60', 'HOUSE TYPE B');
  if (o.extraWait) U('W77', '77', 'HOUSE TYPE C');
  return S;
}
const hooks = () => {
  window.__toasts = []; const t = window.toast; window.toast = (m, e) => { window.__toasts.push((e ? '[ERR] ' : '') + m); return t(m, e); };
  const f = window.seqFresh; window.seqFresh = async (...x) => { if (window.__failFresh > 0) { window.__failFresh--; throw new Error('no answer (test)'); } return f(...x); };
  const l = window.lsRpc; window.lsRpc = async (fn, x) => { const k = fn + ':' + (x && x.p_id === 'U57' ? 'U57' : fn === 'seq_restore' ? 'own' : '-'); if (window.__failRpc && window.__failRpc[k] > 0) { window.__failRpc[k]--; throw new TypeError('Failed to fetch'); }
    try { return await l(fn, x); } finally { if (window.__armFn === k) { window.__armFn = null; window.__failFresh = 1; } } };
};
async function run(browser, name, o = {}) {
  const S = server(o);
  const a = await X.dev(browser, S, 'office'), p = a.page, b = await X.dev(browser, S, 'office');
  for (let i = 0; i < 30 && !(await p.evaluate(() => seqVis() && LST.sq.size > 0)); i++) await sleep(150);
  await p.evaluate(async () => { window.__confirm = false; await seqCfAdd('P1', ['P-1020'], () => {}); window.__confirm = undefined; });
  await sleep(300);
  const bot = live(S, r => r.wo === 'P-1020')[0];
  if (!bot) { rec(name + ': P-1020 placed at the bottom', false); await a.close(); await b.close(); return; }
  if (o.moveAbove) X.DS.RPC.seq_move(S.db, { p_ids: [bot.id], p_after: 'U50', p_by: 'John Burke' });
  X.DS.preWrite(S.db, null, { seq_id: bot.id, wo: 'P-1020', processed: true, pre_key: 7, updated_by: 'Johnny', processed_by: 'Johnny' });
  await p.evaluate(async () => { await lsPoll(); await loadDB(); seqMapsDrop(); });
  await p.evaluate(hooks);
  if (o.page) await p.evaluate(o.page);
  const n0 = S.db.t.project_seq.length, pos0 = X.DS.liveOf(S.db, 'P1').map(r => r.id);
  S.beforeRpc = o.before ? (fn, args) => o.before(S, fn, args, bot) : null;
  await H.importAoa(p, [HDR, W('WO-57', 'HOUSE TYPE C', 'T09', '57')]); await sleep(300);
  await p.evaluate(() => { const e = document.querySelector('[data-pmg="P-1020"]'); if (e && !e.checked) e.click(); });
  await p.evaluate(() => { SEQ_REC_RUN = null; document.getElementById('imp-apply').click(); });
  for (let i = 0; i < 80 && !(await p.evaluate(() => !!SEQ_REC_RUN)); i++) await sleep(100);
  await p.evaluate(async () => { if (SEQ_REC_RUN) await SEQ_REC_RUN; }); await sleep(800);
  S.beforeRpc = null; S.offlineS = false;
  await p.evaluate(async () => { try { await saveDB(); } catch (e) {} }); await sleep(300);
  const screen = (await p.evaluate(() => (document.getElementById('imp-pmres') || document.getElementById('iprev') || {}).innerText || '')).replace(/\s+/g, ' ');
  const warn = screen.match(/⚠[^⚠]{0,400}/g) || [];
  const st = () => JSON.stringify(live(S, r => r.unit === '57' || r.wo === 'WO-57' || r.wo === 'P-1020').map(r => r.id + ':' + (r.wo || 'waiting') + '@' + r.pos)) + ' bot=' + row(S, bot.id).state + '/' + row(S, bot.id).why;
  console.log('--- ' + name + '\n  STATE ' + st() + '\n  PRE@U57 ' + JSON.stringify(preU57(S)) + '\n  WARN ' + JSON.stringify(warn) + '\n  CALLS ' + JSON.stringify((S.rpcCalls || []).filter(c => /^seq_(remove|match|restore)/.test(c.fn)).map(c => c.fn + ':' + c.args.p_id + ':' + (c.args.p_wo || ''))));
  for (const [lbl, q] of [['PC A', p], ['PC B', b.page]]) {
    const v = await q.evaluate(async () => { try { await lsPoll(); await loadDB(); } catch (e) {} seqMapsDrop(); const pl = seqWOPlan('P1'); return { n: seqNoTxt('WO-57'), all: [...LST.sq.values()].filter(r => r.project_id === 'P1' && r.state !== 'removed').map(r => seqRowNoTxt(r.id)), offered: pl.confirm.concat(pl.auto, pl.none).map(j => j.o.wo) }; });
    const w57 = live(S, r => r.wo === 'WO-57').length;
    rec(name + ' [' + lbl + ']: WO-57 has a number; row numbers unique', !!v.n && new Set(v.all).size === v.all.length, JSON.stringify(v));
    rec(name + ' [' + lbl + ']: WO-57 one live row, or zero AND offered under To place', w57 === 1 || (w57 === 0 && v.offered.includes('WO-57')), w57 + ' ' + JSON.stringify(v.offered));
  }
  rec(name + ': P-1020 not left on a live row', !live(S, r => r.wo === 'P-1020').length);
  rec(name + ': nothing deleted', S.db.t.project_seq.length === n0 && !!row(S, bot.id).id);
  if (o.success) {
    rec(name + ': success → WO-57 on U57, one live row for house 57', row(S, 'U57').wo === 'WO-57' && live(S, r => r.unit === '57').length === 1, st());
    rec(name + ': Johnny\'s tick carried once', JSON.stringify(preU57(S)) === '[[true,7]]', JSON.stringify(preU57(S)));
    rec(name + ': no ⚠ left on the import screen that is not settled', warn.every(w => /checked again after the matching/.test(w)), JSON.stringify(warn));
  }
  if (o.check) await o.check({ S, p, warn, bot, st, pos0 });
  rec(name + ': no page errors', !(S.errors || []).length, JSON.stringify(S.errors));
  await a.close(); await b.close();
}
const bump = (S, id, f) => X.DS.seqUpdate(S.db, row(S, id), f, true);
(async () => {
  const browser = await H.chromium.launch();
  await run(browser, 'M1 happy', { success: true });
  await run(browser, 'M2 retire landed, reply lost', { success: true, before: (S, fn, a, bot) => { if (fn === 'seq_remove' && a.p_id === bot.id) { S.beforeRpc = null; S.dropReplyS = 1; } } });
  await run(browser, 'M3 match stale once', { success: true, before: (S, fn, a) => { if (fn === 'seq_match' && a.p_id === 'U57' && a.p_how === 'confirmed') { S.beforeRpc = null; bump(S, 'U57', { req_date: '2026-12-20' }); } } });
  await run(browser, 'M4 match stale every time', { before: (S, fn, a) => { if (fn === 'seq_match' && a.p_id === 'U57' && a.p_how === 'confirmed') bump(S, 'U57', { req_date: '2026-12-' + (10 + calls(S, 'seq_match')) }); }, check: ({ S, warn, bot, st }) => {
    rec('M4: seq_match on U57 tried exactly twice (no loop)', (S.rpcCalls || []).filter(c => c.fn === 'seq_match' && c.args.p_id === 'U57').length === 2);
    rec('M4: WO-57 back on its own row, U57 still waiting, ⚠ "back on its own row (at the bottom)"', row(S, bot.id).state === 'matched' && row(S, 'U57').state === 'waiting' && warn.some(w => /back on its own row/.test(w)), st() + JSON.stringify(warn)); } });
  await run(browser, 'M5 waiting row re-housed', { before: (S, fn, a, bot) => { if (fn === 'seq_remove' && a.p_id === bot.id) { S.beforeRpc = null; bump(S, 'U57', { unit: '58' }); } }, check: ({ S, bot, st, warn }) => rec('M5: WO-57 back on its row, U57 (now 58) untouched, told', row(S, bot.id).state === 'matched' && !row(S, 'U57').wo && warn.length > 0, st() + JSON.stringify(warn)) });
  await run(browser, 'M6 match landed, reply lost', { success: true, before: (S, fn, a) => { if (fn === 'seq_match' && a.p_id === 'U57' && a.p_how === 'confirmed') { S.beforeRpc = null; S.dropReplyS = 1; } } });
  // no answer to the match AND the put-back (did not land), line back before the reconcile of the same import → auto-match + tick
  await run(browser, 'M7 line blips after the retire (match + put-back get no answer), back for the reconcile', { success: true, page: () => { window.__failRpc = { 'seq_match:U57': 1, 'seq_restore:own': 1 }; window.__failFresh = 0; }, check: ({ warn }) => {
    rec('M7: the import ⚠ line is re-checked after the reconcile ("→ checked again after the matching … nothing to do")', warn.length > 0 && warn.every(w => /checked again after the matching/.test(w)), JSON.stringify(warn)); } });
  await run(browser, 'M8 another PC put WO-57 on another row meanwhile', { extraWait: true, before: (S, fn, a) => { if (fn === 'seq_match' && a.p_id === 'U57' && a.p_how === 'confirmed') { S.beforeRpc = null; X.DS.RPC.seq_match(S.db, { p_id: 'W77', p_wo: 'WO-57', p_how: 'confirmed', p_by: 'Other PC' }); } }, check: ({ S, st }) => rec('M8: WO-57 only on W77; U57 still waiting', live(S, r => r.wo === 'WO-57').map(r => r.id).join() === 'W77' && row(S, 'U57').state === 'waiting', st()) });
  await run(browser, 'M9 match landed, reply lost, read after it fails', { success: true, page: () => { window.__armFn = 'seq_match:U57'; }, before: (S, fn, a) => { if (fn === 'seq_match' && a.p_id === 'U57' && a.p_how === 'confirmed') { S.beforeRpc = null; S.dropReplyS = 1; } } });
  await run(browser, 'M10 moved into place above U57, then stale every time', { moveAbove: true, before: (S, fn, a) => { if (fn === 'seq_match' && a.p_id === 'U57' && a.p_how === 'confirmed') bump(S, 'U57', { req_date: '2026-12-' + (10 + calls(S, 'seq_match')) }); }, check: ({ S, bot, pos0, warn }) => {
    const ord = X.DS.liveOf(S.db, 'P1').map(r => r.id);
    console.log('  ORDER before ' + JSON.stringify(pos0) + ' after ' + JSON.stringify(ord));
    rec('INFO M10: the row the PM moved to #' + (pos0.indexOf(bot.id) + 1) + ' is now #' + (ord.indexOf(bot.id) + 1) + ' (bottom); import ⚠ says "(at the bottom)": ' + warn.some(w => /at the bottom/.test(w)), true); } });
  await browser.close(); X.finish();
})().catch(e => { console.error(e); process.exit(1); });
