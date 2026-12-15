// Tester (30 Nov) — plan PLAN-seq-steps-shipped.md Risks: a waiting move / date request on a row that has since SHIPPED.
// Approving says it is no longer in the sequence / already shipped and changes nothing; a move whose ANCHOR row has shipped
// lands at the same position number among the rows on screen (never next to a hidden row by accident).
// Fake Supabase only. Run: node tests/seq/ship8-requests-shipped.test.js
const L = require('./shiplib.js');
const { H, D, DS, rec, sleep } = L;
const ship = (S, wo) => { Object.assign(L.job(S, wo), { step: '9. JOB SHIPPED', cienStep: '9. JOB SHIPPED', shippedAt: '2026-10-21T08:00:00Z', shippedStep: '9. JOB SHIPPED' }); S.row.version++; };
const approve = async (p, id) => { await p.evaluate(() => { prodTab = 'req'; render(); }); await sleep(300); const r = await p.evaluate(id => { const b = document.querySelector('[data-srok="' + id + '"]'); if (!b) return 'no button'; b.click(); return 'ok'; }, id); await sleep(2500); return r; };
(async () => {
  const browser = await H.chromium.launch();
  const P = n => console.log('\n--- ' + n);
  P('date request, job shipped since');
  {
    const S = L.setup(null, { seqAsk: true });
    L.askDate(S, 'R-D', 'QE', 'WO-7', '2026-11-03', '2026-10-30', 'John Burke');
    ship(S, 'WO-7');
    const d0 = JSON.stringify([L.job(S, 'WO-7').dueDate, L.job(S, 'WO-7').delivDate || '']);
    const pr = await L.prodDev(browser, S, 'Pat Prod');
    const card = await pr.page.evaluate(() => { prodTab = 'req'; render(); return (document.getElementById('sr-pg') || {}).innerText || ''; });
    const r = await approve(pr.page, 'R-D');
    const msg = await L.toast(pr.page) + ' | ' + await pr.page.evaluate(() => [...document.querySelectorAll('.pod-ovl, #sr-pg')].map(x => x.innerText).join(' | '));
    rec('date request on a shipped job: approving does not change WO-7', r === 'ok' && JSON.stringify([L.job(S, 'WO-7').dueDate, L.job(S, 'WO-7').delivDate || '']) === d0, r + ' ' + d0 + ' → ' + JSON.stringify([L.job(S, 'WO-7').dueDate, L.job(S, 'WO-7').delivDate]));
    rec('… and says it has shipped (card or result)', /shipped/i.test(card + ' ' + msg), (card + ' || ' + msg).slice(0, 400));
    rec('no page errors', !(S.errors || []).length, JSON.stringify(S.errors));
    await pr.close();
  }
  P('move request, row shipped since');
  {
    const S = L.setup(null, { seqAsk: true });
    DS.reqInsert(S.db, { id: 'R-M', project_id: 'P1', kind: 'move', seq_ids: ['QE'], wos: ['WO-7'], change: { ids: ['QE'], after: null, to: 1 }, preview: { line: 'WO-7 from #7 to #1' }, why: 'Customer delay', asked_by: 'John Burke' });
    ship(S, 'WO-7');
    const before = L.dbOrder(S).join();
    const pr = await L.prodDev(browser, S, 'Pat Prod');
    const r = await approve(pr.page, 'R-M');
    const msg = await L.toast(pr.page) + ' | ' + await pr.page.evaluate(() => [...document.querySelectorAll('.pod-ovl, #sr-pg')].map(x => x.innerText).join(' | '));
    rec('move request for a shipped row: nothing moved; says it is no longer in the sequence', r === 'ok' && L.dbOrder(S).join() === before && /no longer in the sequence|shipped/i.test(msg), before + ' → ' + L.dbOrder(S).join() + ' | ' + msg.slice(0, 300));
    await pr.close();
  }
  P('move request whose anchor row shipped since');
  {
    const S = L.setup(null, { seqAsk: true });
    // WO-9 (QG, #8) asked to go under WO-4 (QB, #3) → #4; then WO-4 ships: visible rows QC,QD,QS,QA,QW,QE,QG
    DS.reqInsert(S.db, { id: 'R-A', project_id: 'P1', kind: 'move', seq_ids: ['QG'], wos: ['WO-9'], change: { ids: ['QG'], after: 'QB', to: 4 }, preview: { line: 'WO-9 from #8 to #4' }, why: 'Customer delay', asked_by: 'John Burke' });
    ship(S, 'WO-4');
    const pr = await L.prodDev(browser, S, 'Pat Prod');
    const r = await approve(pr.page, 'R-A');
    const mv = (S.rpcCalls || []).filter(c => c.fn === 'seq_move').slice(-1)[0];
    const vis = await pr.page.evaluate(() => { seqMapsDrop(); return seqVisRows('P1').map(r => r.id).join(); }); // RE-POINTED round 3: rows on screen = seqVisRows
    rec('anchor shipped: WO-9 lands #4 among the rows on screen (round 3 one rule: the # on screen is asserted, not which row is the database anchor)', r === 'ok' && mv && vis.split(',').indexOf('QG') === 3 && !vis.split(',').includes('QB'), JSON.stringify(mv && mv.args) + ' visible ' + vis);
    rec('no page errors', !(S.errors || []).length, JSON.stringify(S.errors));
    await pr.close();
  }
  await browser.close();
  L.finish();
})().catch(e => { console.error(e); process.exit(1); });
