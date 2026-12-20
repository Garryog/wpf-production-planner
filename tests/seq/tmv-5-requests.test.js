// Tester (20 Dec, PR A steps 1 + 3) — leftover requests and the un-numbered-row rules, attacked:
// an open MOVE request blocks pm / office / prod (right words, no HTML from the request text); approving an OLD move request after
// other moves; an open DATE request on a row that is then moved, then the date request approved (order kept, dates applied);
// seqAsk ON (PM 📅 inside the window still a request, moves straight); old 'direct' MOVE rows still counted in their week;
// ▲ ▼ with only un-numbered rows above / below. Shiplib rows: QC WO-1, QD WO-2, QB WO-4, QS WO-8, QA WO-3, QW waiting, QE WO-7, QG WO-9.
// Fake Supabase only. Run: node tests/seq/tmv-5-requests.test.js
const T = require('./tmv-lib.js');
const { H, D, DS, rec, sleep, moves, view } = T;
const XSS = '<img src=x onerror="window.__xss=1">';
const askMove = (S, id, seq, change, line, by) => DS.reqInsert(S.db, { id, project_id: 'P1', kind: 'move', seq_ids: seq, wos: [], change, preview: { line: line || 'old move' }, why: 'Customer delay', asked_by: by || 'Mary Kelly' });
(async () => {
  const browser = await H.chromium.launch();
  // A. open MOVE request (text with HTML in it): pm / office / prod all blocked, right words, no HTML
  {
    const S = T.setup();
    askMove(S, 'R-MV', ['QB'], { ids: ['QB'], after: null, to: 1 }, 'WO-4 ' + XSS + ' from #3 to #1');
    const pm = await T.pmDev(browser, S, 'John Burke'); const p = pm.page;
    const of = await T.offDev(browser, S); const o = of.page; await o.evaluate(() => seqOpen('P1')); await sleep(600);
    const pr = await T.prodDev(browser, S, 'Production Manager'); const q = pr.page; await q.evaluate(() => { document.querySelectorAll('.pod-ovl').forEach(x => x.remove()); seqOpen('P1'); }); await sleep(700);
    const out = {};
    for (const [nm, pg, pre] of [['pm', p, ''], ['office', o, '.seq-ovl '], ['prod', q, '.seq-ovl ']]) {
      const m0 = moves(S).length;
      const r = await pg.evaluate(s => { const b = document.querySelector(s); if (!b) return 'no button'; b.click(); return 'ok'; }, pre + '[data-sequp="QB"]'); await sleep(500);
      out[nm] = { r, sent: moves(S).length - m0, t: await T.toast(pg), html: await pg.evaluate(() => !!document.querySelector('#toast img') || !!window.__xss) };
    }
    rec('A pm blocked: "withdraw that request first", nothing sent, no HTML run', out.pm.sent === 0 && /withdraw that request first/.test(out.pm.t) && !out.pm.html, JSON.stringify(out.pm));
    rec('A office blocked: "approve or refuse it first, or the PM withdraws it"', out.office.sent === 0 && /approve or refuse it first, or the PM withdraws it/.test(out.office.t) && !out.office.html, JSON.stringify(out.office));
    rec('A prod (Production Manager) blocked with the same words', out.prod.r === 'ok' && out.prod.sent === 0 && /approve or refuse it first/.test(out.prod.t) && !out.prod.html, JSON.stringify(out.prod));
    rec('A the request text with HTML shows as text on the row (✋ request sent …), never as HTML', await p.evaluate(() => !document.querySelector('.seq-rq img') && /<img/.test((document.querySelector('.seq-rq') || {}).textContent || '') && !window.__xss));
    // drag of the blocked row is refused too (all paths)
    { const m0 = moves(S).length; await p.evaluate(() => seqMoveReq('P1', 'QB', { onto: 'QG', side: 'below' }, () => render())); await sleep(400);
      rec('A drop of the blocked row: refused, nothing sent', moves(S).length === m0 && /withdraw/.test(await T.toast(p))); }
    // B. meanwhile other rows move (QC to the bottom, QG to the top); then prod APPROVES the old request (to #1, no anchor)
    await p.evaluate(() => { window.__prompt = '8'; document.querySelector('[data-seqto="QC"]').click(); }); await sleep(800);
    await p.evaluate(() => { window.__prompt = '1'; document.querySelector('[data-seqto="QG"]').click(); }); await sleep(800);
    const before = T.dbOrder(S).join();
    await q.evaluate(async () => { await seqReqFreshP('P1'); await seqFresh('P1'); return seqDecide('R-MV', 'approved', '', 'Production Manager'); }); await sleep(800);
    const db = T.dbOrder(S);
    rec('B approving the old move request after other moves: only WO-4 moves (to #1 as asked), every other row keeps its new order', db[0] === 'QB' && db.slice(1).join() === before.split(',').filter(x => x !== 'QB').join() && D.find(S.db, 'seq_requests', 'R-MV').status === 'approved', before + ' → ' + db.join() + ' · ' + await T.toast(q));
    await p.evaluate(async () => { await seqReqFreshP('P1'); await seqFresh('P1'); render(); }); await sleep(300);
    { const m0 = moves(S).length; await p.evaluate(() => document.querySelector('[data-seqdn="QB"]').click()); await sleep(800);
      rec('B … afterwards WO-4 moves normally again', moves(S).length === m0 + 1 && T.dbOrder(S)[1] === 'QB', await T.toast(p)); }
    rec('A/B no page errors', !(S.errors || []).length, JSON.stringify(S.errors));
    await pm.close(); await of.close(); await pr.close();
  }
  // C. an OLD move request with an ANCHOR ("put WO-3 below WO-1"); the PM then moves the anchor WO-1 to the bottom; approve
  {
    const S = T.setup();
    askMove(S, 'R-MV2', ['QA'], { ids: ['QA'], after: 'QC', to: 2 }, 'WO-3 from #5 to #2');
    const pm = await T.pmDev(browser, S, 'John Burke'); const p = pm.page;
    await p.evaluate(() => { window.__prompt = '8'; document.querySelector('[data-seqto="QC"]').click(); }); await sleep(800);
    const pr = await T.prodDev(browser, S, 'Production Manager'); const q = pr.page;
    const now = await q.evaluate(() => { const r = LST.sr.get('R-MV2'); return r ? seqReqNow(r).line : 'no request'; });
    await q.evaluate(async () => { await seqReqFreshP('P1'); await seqFresh('P1'); return seqDecide('R-MV2', 'approved', '', 'Production Manager'); }); await sleep(800);
    const db = T.dbOrder(S), n = db.indexOf('QA') + 1;
    rec('C [pre-existing: seqReqApplyMove is identical on main] old move request "WO-3 to #2 (below WO-1)" approved after WO-1 was moved to the bottom: WO-3 lands at #2 as the request says (not dragged to the bottom with its anchor)', n === 2,
      'WO-3 landed at position ' + n + ' of ' + db.length + ' (' + db.join() + ') · approver saw: "' + now + '" · toast "' + await T.toast(q) + '"');
    await pm.close(); await pr.close();
  }
  // D. open DATE request on WO-3; the PM moves WO-3 (allowed now); then the Production Manager approves the date request
  {
    const S = T.setup(null, { seqAsk: true });
    T.askDate(S, 'R-DT', 'QA', 'WO-3', '2026-12-18', '2026-12-16', 'John Burke');
    const pm = await T.pmDev(browser, S, 'John Burke'); const p = pm.page;
    await p.evaluate(() => { window.__prompt = '1'; document.querySelector('[data-seqto="QA"]').click(); }); await sleep(800);
    const afterMove = T.dbOrder(S).join();
    rec('D a row with an open DATE request moves (Coder\'s choice)', afterMove.startsWith('QA'), afterMove);
    const pr = await T.prodDev(browser, S, 'Production Manager'); const q = pr.page;
    await q.evaluate(async () => { await seqReqFreshP('P1'); return seqDecide('R-DT', 'approved', '', 'Production Manager'); }); await sleep(1500);
    const j = T.job(S, 'WO-3') || {};
    rec('D … approving the date request afterwards: dates applied, the order (WO-3 at #1) untouched', T.dbOrder(S).join() === afterMove && j.delivDate === '2026-12-18' && j.dueDate === '2026-12-16', 'order ' + T.dbOrder(S).join() + ' · deliv ' + j.delivDate + ' due ' + j.dueDate + ' · ' + await T.toast(q));
    // seqAsk ON: a PM's 📅 inside the window still becomes a request; a move of the same 🔒 row goes straight
    const r0 = T.reqs(S).length;
    await T.dtGo(p, '[data-seqdate="QE"]'); await T.dtFill(p, { 'sd-date': '2026-11-02' }); await T.dtWhy(p, 'Customer delay'); await T.dtSave(p); await T.closeDlg(p); await sleep(600);
    const nr = T.reqs(S).slice(r0);
    rec('D seqAsk ON: PM 📅 on 🔒 WO-7 → an OPEN date request (not changed directly)', nr.length === 1 && nr[0].kind === 'date' && nr[0].status === 'open', JSON.stringify(nr.map(r => [r.kind, r.status])));
    const m0 = moves(S).length; await p.evaluate(() => { render(); document.querySelector('[data-sequp="QE"]').click(); }); await sleep(800);
    rec('D seqAsk ON: … the same 🔒 row with an open DATE request still moves straight (no box, no request)', moves(S).length === m0 + 1 && T.reqs(S).length === r0 + 1, await T.toast(p));
    await pm.close(); await pr.close();
  }
  // E. old 'direct' MOVE rows still counted in their week; a new move adds nothing
  {
    const S = T.setup();
    DS.reqInsert(S.db, { id: 'R-OLD', project_id: 'P1', kind: 'move', status: 'direct', seq_ids: ['QD'], wos: ['WO-2'], change: { ids: ['QD'], after: null, to: 1 }, preview: { line: 'WO-2 from #2 to #1' }, why: 'Customer delay', asked_by: 'John Burke', asked_at: '2026-10-20T10:00:00Z' });
    const pm = await T.pmDev(browser, S, 'John Burke'); const p = pm.page;
    const at = D.find(S.db, 'seq_requests', 'R-OLD').asked_at; const wk = await p.evaluate(a => wkOf(isoOf(new Date(a))), at);
    const lc0 = await p.evaluate(w => { return seqLateChanges(w); }, wk);
    await p.evaluate(() => document.querySelector('[data-sequp="QE"]').click()); await sleep(800);
    const lc1 = await p.evaluate(async w => { await seqReqFreshP('P1'); return seqLateChanges(w); }, wk);
    rec('E old direct MOVE row still counted in its week ("1 direct"); a new 🔒 move adds nothing', lc0 === '1 direct' && lc1 === '1 direct', lc0 + ' → ' + lc1);
    await pm.close();
  }
  // F. ▲ ▼ with only un-numbered rows above / below
  {
    const S = T.setup(r => { r.orders.find(x => x.wo === 'WO-1').cienHold = true; r.orders.find(x => x.wo === 'WO-2').cienHold = true; r.orders.find(x => x.wo === 'WO-9').cienHold = true; });
    const pm = await T.pmDev(browser, S, 'John Burke'); const p = pm.page;
    const nums = await p.evaluate(() => [...document.querySelectorAll('tr.seq-r')].map(t => t.dataset.seqr + '=' + t.querySelector('.seq-n').textContent).join());
    const up = await p.evaluate(() => { const b = document.querySelector('[data-sequp="QB"]'); return b.disabled; });
    const m0 = moves(S).length; await T.click(p, '[data-sequp="QB"]'); await sleep(500);
    rec('F ▲ on #1 with only on-hold rows above: disabled (Coder fix 4, re-pointed) or "Already at the top", nothing sent', moves(S).length === m0 && (up === true || /Already at the top/.test(await T.toast(p))), nums + ' · ▲ disabled: ' + up + ' · ' + await T.toast(p));
    rec('F [UX] that ▲ looks pressable (enabled) though it can do nothing', up === true, '▲ disabled: ' + up);
    const dn = await p.evaluate(() => document.querySelector('[data-seqdn="QE"]').disabled);
    await T.click(p, '[data-seqdn="QE"]'); await sleep(500);
    rec('F ▼ on the last numbered row with only an on-hold row below: disabled (Coder fix 4, re-pointed) or "Already at the bottom", nothing sent', moves(S).length === m0 && (dn === true || /Already at the bottom/.test(await T.toast(p))), dn + ' ' + await T.toast(p));
    // an on-hold row itself: ▲ goes above the numbered row above it; the toast must not claim a number it does not have
    await T.click(p, '[data-sequp="QG"]'); await sleep(800);
    const t = await T.toast(p);
    rec('F ▲ on an on-hold row: moved above the row above it; toast has no false number', moves(S).length === m0 + 1 && /^Row moved$/.test(t), t);
    rec('F screen = database, no page errors', (await view(p)) === T.dbOrder(S).join() && !(S.errors || []).length, (await view(p)) + ' / ' + T.dbOrder(S).join());
    await pm.close();
  }
  await browser.close();
  T.finish();
})().catch(e => { console.error(e); process.exit(1); });
