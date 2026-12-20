// Tester (20 Dec, PR A step 4) — the stale retry and two PCs, attacked. PC 2 acts at exact moments (S.beforeRpc: just before a
// seq_move call lands): a field edit then a re-order before the retry; PC 2 moves the SAME row elsewhere; PC 2 removes the anchor;
// both screens press at the same moment; an OLD tab (main's code) and a new tab on the same project. Nothing may move twice, every
// landed move is logged once, both screens end = database. Fake Supabase only. Run: node tests/seq/tmv-4-twopcs.test.js
const T = require('./tmv-lib.js');
const { H, D, DS, rec, sleep, moves, view, evMoves } = T;
const MSG = 'Not moved — someone changed the order at the same time. The list is updated — move again.';
const other = (S, ids, after) => DS.RPC.seq_move(S.db, { p_ids: ids, p_after: after, p_expect: null, p_by: 'Other PC' });
const bump = (S, id) => DS.seqUpdate(S.db, D.find(S.db, 'project_seq', id), { descr: 'PC2 ' + Math.random() });
const hidOf = p => p.evaluate(() => seqRows('P1').filter(r => seqShipHid('P1', r)).map(r => r.id));
const same = async (p, S) => { const h = await hidOf(p); return (await view(p)) === T.dbOrder(S).filter(x => !h.includes(x)).join(); };
(async () => {
  const browser = await H.chromium.launch();
  {
    const S = T.big(20);
    const pm = await T.pmDev(browser, S, 'John Burke'); const p = pm.page; await T.ready(p);
    // 1. field edit (stale) → before the RETRY lands PC 2 re-orders → one retry only, refused, nothing moved twice
    {
      let n = 0; const m0 = moves(S).length, e0 = evMoves(S).length;
      S.beforeRpc = fn => { if (fn !== 'seq_move') return; n++; if (n === 1) bump(S, 'R6'); if (n === 2) { other(S, ['R15'], null); S.beforeRpc = null; } };
      await p.evaluate(() => document.querySelector('[data-sequp="R6"]').click()); await sleep(1500);
      const db = T.dbOrder(S);
      rec('1 stale (field) → PC 2 re-orders before the retry: 2 calls, refused with the message, R6 not moved, only PC 2\'s move logged',
        moves(S).length === m0 + 2 && await T.toast(p) === MSG && db[0] === 'R15' && db.indexOf('R6') === 7 && !evMoves(S).slice(e0).some(e => e.entity_id === 'R6' && e.by === 'John Burke'),
        (moves(S).length - m0) + ' calls · ' + await T.toast(p) + ' · ' + db.slice(0, 8).join());
      rec('1 … screen = database', await same(p, S));
    }
    // 2. PC 2 moves the SAME row to another place just before my move lands
    {
      const m0 = moves(S).length, e0 = evMoves(S).length;
      S.beforeRpc = fn => { if (fn === 'seq_move') { S.beforeRpc = null; other(S, ['R9'], null); } };
      await p.evaluate(() => document.querySelector('[data-seqdn="R9"]').click()); await sleep(1200);
      const db = T.dbOrder(S), mine = evMoves(S).slice(e0).filter(e => e.entity_id === 'R9' && e.by === 'John Burke');
      rec('2 PC 2 moved the same row first: mine refused (one call), R9 stays where PC 2 put it (#1), not moved twice', moves(S).length === m0 + 1 && db[0] === 'R9' && !mine.length && await T.toast(p) === MSG, (moves(S).length - m0) + ' ' + db.slice(0, 4).join() + ' ' + await T.toast(p));
    }
    // 3. PC 2 removes my anchor just before my move lands
    {
      const db0 = T.dbOrder(S), i = db0.indexOf('R12'); const anchor = db0[i - 2]; // ▲ on R12 → after the row two above
      const m0 = moves(S).length;
      S.beforeRpc = fn => { if (fn === 'seq_move') { S.beforeRpc = null; DS.seqUpdate(S.db, D.find(S.db, 'project_seq', anchor), { state: 'removed', why: 'gone' }, true); } };
      await p.evaluate(() => document.querySelector('[data-sequp="R12"]').click()); await sleep(1200);
      const t = await T.toast(p);
      rec('3 PC 2 removed the anchor: not moved, plain message (not database words like "bad anchor")', T.dbOrder(S).filter(x => x !== anchor).join() === db0.filter(x => x !== anchor).join() && /^Not moved/.test(t) && !/anchor|stale|p_after/i.test(t), (moves(S).length - m0) + ' calls · "' + t + '"');
      rec('3 … screen = database', await same(p, S));
    }
    // 4. the screen has not polled for a while: another PC changed a DATE on my row a minute ago → retry lands, one move logged
    {
      DS.seqUpdate(S.db, D.find(S.db, 'project_seq', 'R16'), { req_date: '2026-12-20' }); // R16 is a waiting row (req_date)
      const m0 = moves(S).length, e0 = evMoves(S).length;
      await p.evaluate(() => document.querySelector('[data-sequp="R16"]').click()); await sleep(1200);
      const ev = evMoves(S).slice(e0).filter(e => e.entity_id === 'R16');
      rec('4 my screen was behind on a date (not the order): moved with ONE retry, logged once', moves(S).length === m0 + 2 && ev.length === 1 && /moved/.test(await T.toast(p)), (moves(S).length - m0) + ' calls, ' + ev.length + ' logged · ' + await T.toast(p));
    }
    // 5. two new screens press at the same moment on different rows
    {
      const of = await T.offDev(browser, S); const q = of.page; await q.evaluate(() => seqOpen('P1')); await sleep(600); await T.ready(q, true);
      let rel; S.holdS = new Promise(r => { rel = r; });
      await p.evaluate(() => document.querySelector('[data-sequp="R3"]').click());
      await q.evaluate(() => document.querySelector('.seq-ovl [data-seqdn="R13"]').click());
      await sleep(300); S.holdS = null; rel(); await sleep(1800);
      const ta = await T.toast(p), tb = await T.toast(q);
      const landed = [/moved/i.test(ta) && !/Not/.test(ta), /moved/i.test(tb) && !/Not/.test(tb)].filter(Boolean).length;
      rec('5 two screens at once: at least one lands, the other is refused with the message — none moved twice, nothing lost silently', landed >= 1 && (landed === 2 || [ta, tb].includes(MSG)), 'PM: "' + ta + '" · office: "' + tb + '"');
      await q.evaluate(() => lsPoll()); await sleep(400);
      const hq = await q.evaluate(() => seqRows('P1').filter(r => seqShipHid('P1', r)).map(r => r.id));
      rec('5 … both screens = database', await same(p, S) && (await view(q)) === T.dbOrder(S).filter(x => !hq.includes(x)).join(), (await view(q)).slice(0, 80));
      await of.close();
    }
    rec('no page errors (new tab)', !(S.errors || []).length, JSON.stringify(S.errors));
    await pm.close();
  }
  // 6. an OLD tab still on main's code and a new tab, same project
  if (T.MAIN_HTML) {
    const S = T.setup();
    const old = await T.offDev(browser, S); await T.swapHtml(old, T.MAIN_HTML, 'office'); const o = old.page;
    const nw = await T.pmDev(browser, S, 'John Burke'); const p = nw.page;
    rec('(set-up) old tab runs main\'s code (no seqReqMoveOf)', await o.evaluate(() => typeof seqReqMoveOf === 'undefined') && await p.evaluate(() => typeof seqReqMoveOf === 'function'));
    // old tab moves a 🔒 row: its own reason box (main's rule) → 'direct' MOVE row logged → counted in Late changes
    await o.evaluate(() => seqOpen('P1')); await sleep(700);
    await o.evaluate(() => document.querySelector('.seq-ovl [data-sequp="QD"]').click()); await sleep(500);
    const why = await T.pickWhy(o, 'Customer delay');
    const dm = T.reqs(S).filter(r => r.kind === 'move' && r.status === 'direct');
    rec('6a [go-live note] old tab moving a 🔒 row still asks a reason and writes a \'direct\' MOVE row (counted in Late changes) — the rule only changes once every screen is reloaded', why === 'ok' && dm.length === 1, why + ' · direct move rows: ' + dm.length);
    // the new tab is NOT blocked by a 'direct' row (status direct, not open)
    const m0 = moves(S).length;
    await p.evaluate(() => { lsPoll(); }); await sleep(500); await p.evaluate(() => { render(); document.querySelector('[data-seqdn="QD"]').click(); }); await sleep(900);
    rec('6b new tab moves the same row straight after (a direct row does not block)', moves(S).length === m0 + 1 && !/withdraw|waiting/.test(await T.toast(p)), await T.toast(p));
    // both at once: old ▲ on QA, new ▼ on QB — nothing moved twice, both screens end = database
    let rel; S.holdS = new Promise(r => { rel = r; });
    await o.evaluate(() => { document.querySelectorAll('.pod-ovl').forEach(x => { if (!x.classList.contains('seq-ovl')) x.remove(); }); const b = document.querySelector('.seq-ovl [data-sequp="QA"]'); if (b) b.click(); });
    await p.evaluate(() => document.querySelector('[data-seqdn="QB"]').click());
    await sleep(300); S.holdS = null; rel(); await sleep(1800);
    await o.evaluate(() => lsPoll()); await p.evaluate(() => lsPoll()); await sleep(600);
    const oldV = await view(o), newV = await view(p), hid = await p.evaluate(() => seqRows('P1').filter(r => seqShipHid('P1', r)).map(r => r.id));
    rec('6c old + new tab pressing together: both screens = database afterwards', newV === T.dbOrder(S).filter(x => !hid.includes(x)).join() && (oldV === newV || oldV === T.dbOrder(S).join()), 'old ' + oldV + ' / new ' + newV + ' / db ' + T.dbOrder(S).join() + ' · old toast "' + await T.toast(o) + '" · new toast "' + await T.toast(p) + '"');
    const ev = evMoves(S); const dup = ev.filter((e, i) => ev.findIndex(x => x.entity_id === e.entity_id && x.at === e.at && x.by === e.by) !== i);
    rec('6c … no move logged twice', !dup.length, JSON.stringify(dup));
    await old.close(); await nw.close();
  } else rec('(main\'s index.html not readable from git — old-tab part skipped)', true);
  await browser.close();
  T.finish();
})().catch(e => { console.error(e); process.exit(1); });
