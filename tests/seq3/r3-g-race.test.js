// Tester round 3 (11 Dec) — the leftover open request: the PM WITHDRAWS it on his PC at the same moment the Production Manager
// APPROVES it on his (both screens loaded while it was open). Exactly one wins; never "withdrawn" AND the move applied; the
// loser is told. Then: tick ON, two PMs ask for the same row at once → two open requests? Fake Supabase only.
// Run: node tests/seq3/r3-g-race.test.js
const L = require('../seq/shiplib.js');
const { H, D, DS, rec, sleep } = L;
const moves = S => (S.rpcCalls || []).filter(c => c.fn === 'seq_move').map(c => c.args);
(async () => {
  const browser = await H.chromium.launch();
  for (const order of ['withdraw-first', 'approve-first']) {
    const S = L.setup();
    DS.reqInsert(S.db, { id: 'R-OLD', project_id: 'P1', kind: 'move', seq_ids: ['QE'], wos: ['WO-7'], change: { ids: ['QE'], after: null, to: 1 }, preview: { line: 'WO-7 from #7 to #1' }, why: 'Customer delay', asked_by: 'John Burke' });
    const pm = await L.pmDev(browser, S, 'John Burke'), pr = await L.prodDev(browser, S, 'Pat Prod');
    await pr.page.evaluate(() => { prodTab = 'req'; render(); }); await sleep(300);
    const hasW = await pm.page.evaluate(() => !!document.querySelector('[data-seqrqw="R-OLD"]'));
    const wd = () => pm.page.evaluate(() => { window.confirm = () => true; const b = document.querySelector('[data-seqrqw="R-OLD"]'); if (b) b.click(); });
    const ap = () => pr.page.evaluate(() => { const b = document.querySelector('[data-srok="R-OLD"]'); if (b) b.click(); });
    if (order === 'withdraw-first') { await wd(); await ap(); } else { await ap(); await wd(); }
    await sleep(3500);
    const q = D.find(S.db, 'seq_requests', 'R-OLD'), mv = moves(S), first = L.dbOrder(S)[0];
    const msgs = (await L.toast(pm.page)) + ' || ' + (await L.toast(pr.page));
    rec(order + ': consistent end — withdrawn and NOT moved, or approved and moved (status ' + q.status + ', moved ' + (first === 'QE') + ')', hasW && ((q.status === 'withdrawn' && first !== 'QE') || (q.status === 'approved' && first === 'QE')), JSON.stringify({ hasW, st: q.status, applied: q.applied, mv, msgs }));
    rec(order + ': no page errors', !(S.errors || []).length, JSON.stringify(S.errors));
    await pm.close(); await pr.close();
  }
  {
    const S = L.setup(null, { seqAsk: true });
    const a = await L.pmDev(browser, S, 'John Burke'), b = await L.pmDev(browser, S, 'Mary Kelly');
    for (const t of [a, b]) await t.page.evaluate(() => { window.prompt = () => '1'; document.querySelector('[data-seqto="QE"]').click(); });
    await sleep(500);
    for (const t of [a, b]) await L.pickWhy(t.page, 'Customer delay');
    await sleep(1500);
    const open = L.reqs(S).filter(q => q.status === 'open' && q.seq_ids.includes('QE'));
    rec('tick ON, John and Mary ask for WO-7 at the same moment: at most ONE open request for the row (or the second is told one is waiting)', open.length <= 1, JSON.stringify(open.map(q => [q.id, q.asked_by])) + ' | ' + (await L.toast(b.page)));
    await a.close(); await b.close();
  }
  await browser.close(); L.finish();
})().catch(e => { console.error(e); process.exit(1); });
