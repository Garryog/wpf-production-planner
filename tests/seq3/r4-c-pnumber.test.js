// Tester round 4 (11 Dec) — P-numbers in "📌 To place / confirm" (Garry: all jobs the same). Offered; placed by a person only;
// never takes a waiting row on its own; never blocks a Cienapps WO's certain match; placed by hand then merged into its Cienapps WO
// → ONE row per house and the number follows: (A) P placed INTO the house's waiting row, (B) P added at the bottom while the house's
// waiting row is still there, (C) the WO already has its own row. Fake Supabase only. Run: node tests/seq3/r4-c-pnumber.test.js
const X = require('../seq/fixs.js');
const { H, D, rec, sleep } = X;
const C = 'Aderrig Homes';
const HDR = ['WO #', 'Title', 'Customer', 'Due Date', 'Step', 'Sub-Total', 'Reference', 'Floor', 'Unit'];
const W = (wo, t, f, u) => [wo, t, C, 46359, '4. READY FOR PRODUCTION', 5000, '2604-' + wo, f, u];
function server() {
  const row = X.v2Row();
  const P = (wo, u, t) => H.order({ wo, pid: 'P1', customer: C, floor: 'T09', unit: u, title: t, step: 'Planner WO', value: 0, plannedWeek: '', dueDate: '2026-12-10', origDueDate: '2026-12-10', log: [] });
  row.orders.push(P('P-1010', '47', 'HOUSE TYPE C'), P('P-1020', '57', 'HOUSE TYPE C'), P('P-1030', '67', 'HOUSE TYPE C'), P('P-1040', '77', 'HOUSE TYPE E'));
  const S = X.makeServer(row);
  D.update(S.db, 'projects', D.find(S.db, 'projects', 'P1'), { pms: ['John Burke'] });
  const U = (id, u, n) => X.seqRow(S, id, 'P1', { floor: 'T09', unit: u, product: 'K8', name: n, kind: 'kitchen', src: 'upload', upload_id: 'UP1' });
  U('U47', '47', 'HOUSE TYPE C'); U('U57', '57', 'HOUSE TYPE C'); U('U67', '67', 'HOUSE TYPE C'); U('U77', '77', 'HOUSE TYPE E');
  return S;
}
const live = (S, f) => S.db.t.project_seq.filter(r => r.state !== 'removed' && f(r));
(async () => {
  const browser = await H.chromium.launch();
  const S = server();
  const a = await X.dev(browser, S, 'office'), p = a.page;
  for (let i = 0; i < 30 && !(await p.evaluate(() => seqVis() && LST.sq.size > 0)); i++) await sleep(150);
  const pl = await p.evaluate(() => { seqMapsDrop(); const x = seqWOPlan('P1'); return { confirm: x.confirm.map(j => j.o.wo + ':' + j.c.map(c => c.r.id).join('/')), auto: x.auto.map(j => j.o.wo), start: seqJobsToStart('P1').map(o => o.wo) }; });
  rec('P-numbers offered under To place / confirm with their house\'s row as the choice; none auto', ['P-1010:U47', 'P-1020:U57', 'P-1030:U67'].every(s => pl.confirm.includes(s)) && !pl.auto.length, JSON.stringify(pl));
  // a Cienapps WO for the house of P-1040 (not merged, e.g. merge not ticked): its certain match is NOT blocked by the P-number
  const blk = await p.evaluate(() => { DB.orders.push(Object.assign({}, DB.orders.find(o => o.wo === 'P-1040'), { wo: 'WO-99', pid: undefined, step: '4. READY FOR PRODUCTION' })); seqMapsDrop();
    const x = seqWOPlan('P1'); const r = { auto: x.auto.map(j => j.o.wo + '→' + j.auto.id), conf: x.confirm.map(j => j.o.wo) }; DB.orders = DB.orders.filter(o => o.wo !== 'WO-99'); seqMapsDrop(); return r; });
  rec('a Cienapps WO-99 for the same house as P-1040: still matched automatically (U77), the P-number never blocks it', blk.auto.includes('WO-99→U77'), JSON.stringify(blk));
  // (A) P-1010 placed by a person INTO U47; (B) P-1020 added at the bottom (➕) while U57 waits; (C) P-1030 at the bottom, WO-67 has U67 already
  await p.evaluate(async () => { await seqCfMatch('P1', 'U47', 'P-1010', () => {}); await seqCfAdd('P1', ['P-1020'], () => {}); await seqCfAdd('P1', ['P-1030'], () => {}); }); await sleep(600);
  S.row.orders.push(H.order({ wo: 'WO-67', customer: C, floor: 'T09', unit: '67', title: 'HOUSE TYPE C', dueDate: '2026-12-10', origDueDate: '2026-12-10', plannedWeek: '' }));
  await p.evaluate(async () => { await loadDB(); });
  X.DS.RPC.seq_match(S.db, { p_id: 'U67', p_wo: 'WO-67', p_how: 'confirmed', p_by: 'Other PC' }); // another PC confirms WO-67 → U67
  const before = await p.evaluate(async () => { await lsPoll(); await loadDB(); seqMapsDrop(); return ['P-1010', 'P-1020', 'P-1030'].map(w => w + seqNoTxt(w)); });
  console.log('PAGE SEES U67 = ' + await p.evaluate(() => (LST.sq.get('U67') || {}).wo));
  console.log('PLACED ' + JSON.stringify(before) + ' rows ' + JSON.stringify(S.db.t.project_seq.filter(r => r.state !== 'removed').map(r => r.id + ':' + (r.wo || 'wait') + ':' + r.created_at)));
  rec('placed by hand: P-1010 on U47, P-1020 and P-1030 at the bottom (each one row)', live(S, r => r.wo === 'P-1010').length === 1 && live(S, r => r.id === 'U47')[0].wo === 'P-1010' && live(S, r => r.wo === 'P-1020').length === 1 && live(S, r => r.wo === 'P-1030').length === 1);
  // the Cienapps import brings WO-47, WO-57 for those houses (+ WO-67 again); merge offered for the P-numbers
  const FILE = [HDR, W('WO-47', 'HOUSE TYPE C', 'T09', '47'), W('WO-57', 'HOUSE TYPE C', 'T09', '57'), W('WO-67', 'HOUSE TYPE C', 'T09', '67')];
  await H.importAoa(p, FILE); await sleep(300);
  const offer = await p.evaluate(() => [...document.querySelectorAll('[data-pmg]')].map(e => e.dataset.pmg + '→' + e.value + (e.checked ? ' ✓' : '')));
  console.log('MERGE OFFER ' + JSON.stringify(offer));
  await p.evaluate(() => { ['P-1010', 'P-1020', 'P-1030'].forEach(pn => { const e = document.querySelector('[data-pmg="' + pn + '"]'); if (e && !e.checked) e.click(); }); });
  await p.evaluate(() => { SEQ_REC_RUN = null; document.getElementById('imp-apply').click(); });
  for (let i = 0; i < 80 && !(await p.evaluate(() => !!SEQ_REC_RUN)); i++) await sleep(100);
  await p.evaluate(async () => { if (SEQ_REC_RUN) await SEQ_REC_RUN; }); await sleep(800);
  console.log('IMPORT SCREEN ' + (await p.evaluate(() => (document.getElementById('iprev') || {}).innerText || '')).replace(/\s+/g, ' ').match(/.{0,200}(sequence|⚠).{0,300}/gi));
  console.log('SEQ CALLS ' + JSON.stringify((S.rpcCalls || []).filter(c => /^seq_/.test(c.fn)).map(c => c.fn + ':' + (c.args.p_id || '') + ':' + (c.args.p_wo || '') + ':' + JSON.stringify(c.res || c.out || '').slice(0, 60))));
  await p.evaluate(async () => { await lsPoll(); seqMapsDrop(); render(); }); await sleep(300);
  const house = u => live(S, r => String(r.unit) === u || (r.wo && ['WO-' + u, 'P-10' + (u === '47' ? '10' : u === '57' ? '20' : '30')].includes(r.wo))).map(r => r.id + ':' + (r.wo || 'waiting'));
  const h47 = house('47'), h57 = house('57'), h67 = house('67');
  console.log('HOUSES 47 ' + JSON.stringify(h47) + ' · 57 ' + JSON.stringify(h57) + ' · 67 ' + JSON.stringify(h67));
  const nums = await p.evaluate(() => { seqMapsDrop(); return Object.fromEntries(['WO-47', 'WO-57', 'WO-67', 'P-1010', 'P-1020', 'P-1030'].map(w => [w, seqNoTxt(w)])); });
  console.log('NUMBERS ' + JSON.stringify(nums));
  rec('(A) P placed INTO the waiting row, then merged: one row for house 47, now WO-47, number kept', h47.length === 1 && /:WO-47$/.test(h47[0]) && !!nums['WO-47'] && !nums['P-1010'], JSON.stringify(h47));
  rec('(B) P added at the bottom while the house\'s waiting row U57 was still there, then merged: ONE live row for house 57 (no left-over waiting row counted in the numbers)', h57.length === 1, JSON.stringify(h57));
  rec('(C) P at the bottom + the WO already on its own row: one row kept for house 67 (the earlier-placed), the other retired', h67.length === 1, JSON.stringify(h67));
  rec('every WO on at most one live row', (() => { const m = {}; live(S, r => r.wo).forEach(r => { m[r.wo] = (m[r.wo] || 0) + 1; }); return Object.values(m).every(n => n === 1); })());
  rec('no page errors', !(S.errors || []).length, JSON.stringify(S.errors));
  await a.close(); await browser.close(); X.finish();
})().catch(e => { console.error(e); process.exit(1); });
