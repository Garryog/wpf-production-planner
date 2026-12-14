// Tester round 5 (11 Dec) — a P-number added at the bottom (➕) while its house's waiting row is still there, then merged into its
// Cienapps WO on import: pMergeWait should retire the bottom row and put the WO on the PM's waiting row (one row per house), carrying
// Johnny's Pre-production tick / place. Refused / uncertain paths must leave both rows and warn. Fake Supabase only.
// Run: node tests/seq3/r5-a-mergewait.test.js
const X = require('../seq/fixs.js');
const { H, D, rec, sleep } = X;
const C = 'Aderrig Homes';
const HDR = ['WO #', 'Title', 'Customer', 'Due Date', 'Step', 'Sub-Total', 'Reference', 'Floor', 'Unit'];
const W = (wo, t, f, u) => [wo, t, C, 46359, '4. READY FOR PRODUCTION', 5000, '2604-' + wo, f, u];
const live = (S, f) => S.db.t.project_seq.filter(r => r.state !== 'removed' && f(r));
function server(o = {}) {
  const row = X.v2Row();
  row.orders.push(H.order({ wo: 'P-1020', pid: o.ppid || 'P1', customer: C, floor: 'T09', unit: '57', title: 'HOUSE TYPE C', step: 'Planner WO', value: 0, plannedWeek: '', dueDate: '2026-12-10', origDueDate: '2026-12-10', log: [] }));
  (o.extraOrders || []).forEach(x => row.orders.push(H.order(x)));
  const S = X.makeServer(row);
  D.update(S.db, 'projects', D.find(S.db, 'projects', 'P1'), { pms: ['John Burke'] });
  const U = (id, u, n, k, pid) => X.seqRow(S, id, pid || 'P1', { floor: 'T09', unit: u, product: 'K8', name: n, kind: k || 'kitchen', src: 'upload', upload_id: 'UP1' });
  U('U50', '50', 'HOUSE TYPE A'); U('U57', '57', 'HOUSE TYPE C'); U('U60', '60', 'HOUSE TYPE B');
  (o.extraRows || []).forEach(a => U(...a));
  return S;
}
async function run(browser, name, o = {}) {
  const S = server(o);
  const a = await X.dev(browser, S, 'office'), p = a.page;
  for (let i = 0; i < 30 && !(await p.evaluate(() => seqVis() && LST.sq.size > 0)); i++) await sleep(150);
  if (o.ppid === 'P2') { X.seqRow(S, 'QP2', 'P2', { wo: 'P-1020', floor: 'T09', unit: '57', kind: 'kitchen', src: 'manual' }); await p.evaluate(async () => { await lsPoll(); seqMapsDrop(); }); }
  else await p.evaluate(async () => { window.__confirm = false; await seqCfAdd('P1', ['P-1020'], () => {}); window.__confirm = undefined; });
  await sleep(300);
  const bot = live(S, r => r.wo === 'P-1020')[0];
  if (!bot) { rec(name + ': P-1020 placed at the bottom', false); await a.close(); return null; }
  if (o.moveAbove) { X.DS.RPC.seq_move(S.db, { p_ids: [bot.id], p_after: 'U50', p_by: 'John Burke' }); } // the PM moves it "into place" as the toast asks
  if (o.pre !== false) X.DS.preWrite(S.db, null, { seq_id: bot.id, wo: 'P-1020', processed: true, pre_key: 7, updated_by: 'Johnny', processed_by: 'Johnny' });
  await p.evaluate(async () => { await lsPoll(); await loadDB(); seqMapsDrop(); });
  if (o.setup) await o.setup(S, p, bot);
  S.beforeRpc = o.before ? (fn, args) => o.before(S, fn, args, bot) : null;
  const rows = [HDR, W('WO-57', 'HOUSE TYPE C', 'T09', '57')].concat(o.fileExtra || []);
  await H.importAoa(p, rows); await sleep(300);
  await p.evaluate(() => { const e = document.querySelector('[data-pmg="P-1020"]'); if (e && !e.checked) e.click(); });
  await p.evaluate(() => { SEQ_REC_RUN = null; document.getElementById('imp-apply').click(); });
  for (let i = 0; i < 80 && !(await p.evaluate(() => !!SEQ_REC_RUN)); i++) await sleep(100);
  await p.evaluate(async () => { if (SEQ_REC_RUN) await SEQ_REC_RUN; }); await sleep(800);
  S.beforeRpc = null; S.offlineS = false;
  const screen = (await p.evaluate(() => (document.getElementById('iprev') || {}).innerText || '')).replace(/\s+/g, ' ');
  const warn = (screen.match(/⚠[^⚠]{0,260}/g) || []);
  await p.evaluate(async () => { try { await lsPoll(); } catch (e) {} seqMapsDrop(); });
  const st = await p.evaluate(() => { seqMapsDrop(); const nums = {}; ['WO-57', 'P-1020'].forEach(w => nums[w] = seqNoTxt(w));
    const rowNo = {}; LST.sq.forEach(r => { if (r.state !== 'removed') rowNo[r.id] = seqRowNoTxt(r.id); });
    return { nums, rowNo, dup: (document.createElement('div').innerHTML = seqDupHTML('P1'), seqDupHouse('P1').map(x => x.wo + ':' + x.row.id + '/' + x.wait.id)) }; });
  const h57 = live(S, r => r.unit === '57' || r.wo === 'WO-57' || r.wo === 'P-1020').map(r => r.id + ':' + r.project_id + ':' + (r.wo || 'waiting') + ':v' + r.version);
  const sp = S.db.t.seq_pre || [];
  const pre = sp.filter(x => x.seq_id === 'U57').map(x => ({ processed: x.processed, pre_key: x.pre_key }));
  console.log('--- ' + name + '\n  ROWS57 ' + JSON.stringify(h57) + '\n  BOT ' + bot.id + ' state=' + (S.db.t.project_seq.find(r => r.id === bot.id) || {}).state + '\n  NUMS ' + JSON.stringify(st.nums) + ' ROWNO ' + JSON.stringify(st.rowNo) + '\n  DUP ' + JSON.stringify(st.dup) + '\n  PRE@U57 ' + JSON.stringify(pre) + '\n  WARN ' + JSON.stringify(warn) + '\n  CALLS ' + JSON.stringify((S.rpcCalls || []).filter(c => /^seq_(remove|match|unmatch|restore)/.test(c.fn)).map(c => c.fn + ':' + c.args.p_id + ':' + (c.args.p_wo || '') + ':' + c.args.p_expect)));
  const out = { S, p, a, bot, h57, st, warn, pre, screen };
  if (o.check) await o.check(out);
  rec(name + ': nothing deleted (every row still in the table)', S.db.t.project_seq.length >= 4);
  rec(name + ': no page errors', !(S.errors || []).length, JSON.stringify(S.errors));
  await a.close();
  return out;
}
const wo57OnU57 = x => x.h57.length === 1 && /^U57:P1:WO-57/.test(x.h57[0]);
(async () => {
  const browser = await H.chromium.launch();
  // A happy path
  await run(browser, 'A happy', { check: x => {
    rec('A: one live row for house 57 — U57 (the PM\'s place) now WO-57; the bottom row retired (kept)', wo57OnU57(x) && (x.S.db.t.project_seq.find(r => r.id === x.bot.id) || {}).state === 'removed', JSON.stringify(x.h57));
    rec('A: WO-57 = #2 (U57\'s place), U60 #3, no gap / no #4', x.st.nums['WO-57'] === '#2' && x.st.rowNo.U60 === '#3' && !Object.values(x.st.rowNo).includes('#4'), JSON.stringify(x.st));
    rec('A: Johnny\'s Processed tick and pool place carried onto U57', x.pre.length === 1 && x.pre[0].processed === true && +x.pre[0].pre_key === 7, JSON.stringify(x.pre));
    rec('A: no ⚠ on the import screen, no ⚠ on the sequence page', !x.warn.some(w => /two rows|could not|not carried/.test(w)) && !x.st.dup.length, JSON.stringify(x.warn));
  } });
  // B the PM moved the P-number's 🆕 row "into place" ABOVE the waiting row (the toast tells them to move it into place)
  await run(browser, 'B moved above the waiting row', { moveAbove: true, check: async x => {
    rec('B: P-number row moved above U57 by the PM, then merged: WO-57 on U57, one row for the house (removing the row above must not make the waiting row "stale")', wo57OnU57(x), JSON.stringify(x.h57) + ' WARN ' + JSON.stringify(x.warn));
    const pg = await x.p.evaluate(() => { seqMapsDrop(); const pl = seqWOPlan('P1'); const d = document.createElement('div'); d.innerHTML = seqPageHTML('P1'); return { conf: pl.confirm.map(j => j.o.wo), none: pl.none.map(j => j.o.wo), auto: pl.auto.map(j => j.o.wo), page: (d.textContent || '').replace(/\s+/g, ' ').match(/.{0,80}WO-57.{0,120}/g) }; });
    console.log('  B PAGE ' + JSON.stringify(pg));
    // (round 6 re-point) the swap now lands: WO-57 on U57 at the PM's place (#2), one live row, tick carried
    rec('B: WO-57 is on U57 (one live row) and numbered at the PM\'s place (#2)', wo57OnU57(x) && x.st.nums['WO-57'] === '#2', JSON.stringify(x.h57) + ' ' + JSON.stringify(x.st.nums));
    rec('B (guard): if WO-57 had ended with no live row it would be offered under To place / confirm', live(x.S, r => r.wo === 'WO-57').length > 0 || pg.conf.includes('WO-57') || pg.auto.includes('WO-57') || pg.none.includes('WO-57'), JSON.stringify(pg));
    rec('B: WO-57 still has a sequence number (every live job has one)', !!x.st.nums['WO-57'], JSON.stringify(x.st.nums));
    rec('B: Johnny\'s Processed tick / place not lost (carried onto the row WO-57 ends on)', x.pre.length === 1 && x.pre[0].processed === true && +x.pre[0].pre_key === 7, JSON.stringify(x.pre));
  } });
  // C another PC changes the bottom row just before seq_remove → refused → both rows left + ⚠
  await run(browser, 'C stale bottom row', { before: (S, fn, args, bot) => { if (fn === 'seq_remove' && args.p_id === bot.id) { S.beforeRpc = null; X.DS.seqUpdate(S.db, S.db.t.project_seq.find(r => r.id === bot.id), { why: 'note from another PC' }, true); } }, check: x => {
    rec('C: refused → both rows still live (WO-57 on the bottom row, U57 waiting), nothing lost', x.h57.length === 2 && x.h57.some(s => /WO-57/.test(s)) && x.h57.some(s => /^U57:P1:waiting/.test(s)), JSON.stringify(x.h57));
    rec('C: ⚠ "WO-57 now has two rows for this house" on the import screen', x.warn.some(w => /WO-57 now has two rows/.test(w)), JSON.stringify(x.warn));
    rec('C: ⚠ line on the sequence page (editor)', x.st.dup.length === 1, JSON.stringify(x.st.dup));
  } });
  // D stale waiting row (another PC edits U57 between the two calls) → WO left with no row? then the reconcile should match it
  await run(browser, 'D stale waiting row', { before: (S, fn, args) => { if (fn === 'seq_match' && args.p_id === 'U57' && args.p_how === 'confirmed') { S.beforeRpc = null; X.DS.seqUpdate(S.db, S.db.t.project_seq.find(r => r.id === 'U57'), { req_date: '2026-12-20' }, true); } }, check: x => {
    rec('D: in the end WO-57 has exactly one row (U57 — the reconcile after the import matched it)', wo57OnU57(x), JSON.stringify(x.h57));
    rec('D: WO-57 keeps a number throughout (#2 at the end)', x.st.nums['WO-57'] === '#2', JSON.stringify(x.st.nums));
    rec('D: Johnny\'s Processed tick / place not lost', x.pre.length === 1 && x.pre[0].processed === true && +x.pre[0].pre_key === 7, JSON.stringify(x.pre));
    rec('D: the import screen does not leave a "has no sequence row now" warning that is no longer true', !(wo57OnU57(x) && x.warn.some(w => /no sequence row now/.test(w))), JSON.stringify(x.warn));
  } });
  // E another PC matches the waiting row to ANOTHER WO between the two calls
  await run(browser, 'E other PC takes U57', {
    before: (S, fn, args) => { if (fn === 'seq_match' && args.p_id === 'U57' && args.p_how === 'confirmed') { S.beforeRpc = null; X.DS.RPC.seq_match(S.db, { p_id: 'U57', p_wo: 'WO-570', p_how: 'confirmed', p_by: 'Other PC' }); } }, check: x => {
    const w57 = live(x.S, r => r.wo === 'WO-57');
    rec('E: WO-57 ends on exactly one live row (not lost)', w57.length === 1, JSON.stringify(x.h57));
    rec('E: WO-57 has a number', !!x.st.nums['WO-57'], JSON.stringify(x.st.nums));
    rec('E: the person is told', x.warn.length > 0 || /WO-57/.test(x.screen), JSON.stringify(x.warn));
  } });
  // F network drop between seq_remove and seq_match
  await run(browser, 'F line drops between the calls', { before: (S, fn, args, bot) => { if (fn === 'seq_remove' && args.p_id === bot.id) { S.beforeRpc = null; setImmediate(() => { S.offlineS = true; }); } }, check: async x => {
    rec('F: told (⚠ on the import screen)', x.warn.length > 0, JSON.stringify(x.warn));
    const mid = await x.p.evaluate(() => { seqMapsDrop(); const n = seqNoOf('WO-57'); return n ? { n: n.n, placed: n.placed } : null; });
    console.log('  F MID ' + JSON.stringify(mid) + ' rows ' + JSON.stringify(x.h57));
    rec('F: meanwhile WO-57 still has a number (not placed is fine) — never vanishes from the numbering', !!mid, JSON.stringify(mid));
    // back on line: the sequence page's reconcile (or the next import) should match it automatically to U57
    await x.p.evaluate(async () => { SEQV.rec = {}; await seqReconcile(['P1'], null); await lsPoll(); seqMapsDrop(); }); await sleep(300);
    const after = live(x.S, r => r.unit === '57' || r.wo === 'WO-57').map(r => r.id + ':' + (r.wo || 'waiting'));
    rec('F: back on line, the next reconcile matches WO-57 to U57 automatically', after.length === 1 && after[0] === 'U57:WO-57', JSON.stringify(after));
    const pre = (x.S.db.t.seq_pre || []).filter(s => s.seq_id === 'U57');
    rec('F: Johnny\'s Processed tick / place not lost after the automatic match', pre.length === 1 && pre[0].processed === true, JSON.stringify(pre));
  } });
  // G two candidate waiting rows for the house → warn only
  await run(browser, 'G two waiting rows', { extraRows: [['U57b', '57', 'HOUSE TYPE C']], check: x => {
    rec('G: two waiting rows for house 57 → nothing retired, nothing matched (WO-57 stays on the bottom row)', x.h57.filter(s => /WO-57/.test(s)).length === 1 && x.h57.filter(s => /waiting/.test(s)).length === 2 && (x.S.db.t.project_seq.find(r => r.id === x.bot.id) || {}).state !== 'removed', JSON.stringify(x.h57));
    rec('G: warned (not sure)', x.warn.some(w => /two rows/.test(w)), JSON.stringify(x.warn));
  } });
  // H another row-less WO could be the same waiting row → warn only
  await run(browser, 'H other row-less WO', { extraOrders: [{ wo: 'WO-571', customer: C, floor: 'T09', unit: '57', title: 'HOUSE TYPE C', dueDate: '2026-12-10', origDueDate: '2026-12-10', plannedWeek: '' }], check: x => {
    rec('H: another row-less WO-571 wants U57 → WO-57 not moved onto U57, nothing retired', live(x.S, r => r.id === 'U57')[0].wo !== 'WO-57' && (x.S.db.t.project_seq.find(r => r.id === x.bot.id) || {}).state !== 'removed', JSON.stringify(x.h57));
    rec('H: warned', x.warn.some(w => /another WO could be that waiting row|two rows/.test(w)), JSON.stringify(x.warn));
    rec('H: once the reconcile (same import) has matched WO-571 to U57, the import screen does not still tell the user to "remove the waiting row" (that row is now WO-571\'s)', !(live(x.S, r => r.id === 'U57')[0].wo === 'WO-571' && x.warn.some(w => /remove the waiting row/.test(w))), JSON.stringify(x.warn));
  } });
  // I P-number's row sits in ANOTHER project (P2) than the house's waiting row (P1)
  await run(browser, 'I P-number row in P2', { ppid: 'P2', check: x => {
    const rws = live(x.S, r => r.wo === 'WO-57' || r.id === 'U57').map(r => r.id + ':' + r.project_id + ':' + (r.wo || 'waiting'));
    console.log('  I ' + JSON.stringify(rws) + ' nums ' + JSON.stringify(x.st.nums));
    rec('I: WO-57 is never on two live rows', live(x.S, r => r.wo === 'WO-57').length <= 1, JSON.stringify(rws));
    rec('I: if WO-57 ends on P2\'s row while P1\'s waiting row U57 still waits, somebody is told (import ⚠ or sequence-page ⚠)', !(rws.includes('U57:P1:waiting') && rws.some(s => /:P2:WO-57/.test(s))) || x.warn.length > 0 || x.st.dup.length > 0, JSON.stringify(rws) + ' warn ' + JSON.stringify(x.warn));
  } });
  await browser.close(); X.finish();
})().catch(e => { console.error(e); process.exit(1); });
