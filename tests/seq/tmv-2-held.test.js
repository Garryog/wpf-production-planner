// Tester (20 Dec, PR A step 2) — the drag guard / held redraw, attacked: a poll that brings another PC's re-order, a removed target
// row or a removed dragged row WHILE the screen is held, then the drop; the 30-second lapse followed by a real drop on the redrawn
// table; Escape; page hidden; release outside the table; and afterwards the screen must still refresh (never stuck).
// PM tab and the office window. Fake Supabase only. Run: node tests/seq/tmv-2-held.test.js
const T = require('./tmv-lib.js');
const { H, D, DS, rec, sleep, moves, view, lines, sel, see, startDrag, overY, expect } = T;
const other = (S, ids, after) => DS.RPC.seq_move(S.db, { p_ids: ids, p_after: after, p_expect: null, p_by: 'Other PC' });
const shown = async p => (await view(p)).split(',');
(async () => {
  const browser = await H.chromium.launch();
  for (const where of ['pm', 'office']) {
    const W = where === 'pm' ? 'PM tab' : 'office window';
    const S = T.big(40);
    const dev = where === 'pm' ? await T.pmDev(browser, S, 'John Burke', { viewport: { width: 1400, height: 1000 } }) : await T.offDev(browser, S, null, { viewport: { width: 1400, height: 1000 } });
    const p = dev.page; if (where === 'office') { await p.evaluate(() => seqOpen('P1')); await sleep(700); } await T.ready(p, where === 'office');
    const poll = () => p.evaluate(() => lsPoll()).then(() => sleep(300));

    // A. another PC re-orders while I drag. The screen still shows the old order (held). I drop "below R3" where the line shows.
    {
      await see(p, 'R3'); const before = await shown(p);
      await startDrag(p, 'R8'); await overY(p, 'R3', 0.8);
      other(S, ['R3'], 'R20'); // PC 2 moves R3 (my target) far down
      await poll();
      const scr = await shown(p), ln = await lines(p);
      rec(`${W} A: poll under the drag: the table on screen is unchanged (held) and the line still on R3`, scr.join() === before.join() && ln === 'R3:bottom', ln);
      const m0 = moves(S).length; await p.mouse.up(); await sleep(900);
      const db = T.dbOrder(S), i8 = db.indexOf('R8');
      const userSaw = before.filter(x => x !== 'R8'); userSaw.splice(userSaw.indexOf('R3') + 1, 0, 'R8'); // where the user saw the line: between R3 and R4
      rec(`${W} A: drop after another PC moved the target — the move is NOT made silently somewhere the user did not point (lands where the line was, or is refused with a message)`,
        (moves(S).length === m0 && /changed the order|Not moved/.test(await T.toast(p))) || db[i8 - 1] === 'R2' || db[i8 + 1] === 'R4',
        'R8 now between ' + db[i8 - 1] + ' and ' + db[i8 + 1] + ' (#' + (i8 + 1) + '); user saw the line between R3 and R4 (#4) · toast: ' + await T.toast(p) + ' · seq_move sent ' + (moves(S).length - m0));
      const hid = await p.evaluate(() => seqRows('P1').filter(r => seqShipHid('P1', r)).map(r => r.id));
      rec(`${W} A: after the drop the held redraw ran (screen = database)`, (await view(p)) === db.filter(x => !hid.includes(x)).join() && !(await p.evaluate(() => SEQV.held || seqDragOn())));
    }
    // B. the TARGET row is removed on another PC during the drag
    {
      const sc0 = await shown(p); const tgt = sc0[10], src = sc0[14];
      await see(p, sc0[12]); await startDrag(p, src); await overY(p, tgt, 0.2);
      DS.seqUpdate(S.db, D.find(S.db, 'project_seq', tgt), { state: 'removed', why: 'gone' }, true);
      await poll();
      const stillThere = await p.evaluate(s => !!document.querySelector(s), sel(tgt));
      const m0 = moves(S).length; await p.mouse.up(); await sleep(900);
      const t = await T.toast(p);
      rec(`${W} B: drop on a row removed by another PC (screen held): the user is told something (not a silent nothing)`, moves(S).length !== m0 || /Not moved|removed|changed/.test(t), 'row still on screen at drop: ' + stillThere + ' · seq_move sent: ' + (moves(S).length - m0) + ' · toast: "' + t + '"');
      rec(`${W} B: the removed row is gone from the screen after the drop (held redraw ran)`, !(await p.evaluate(s => !!document.querySelector(s), sel(tgt))) && !(await p.evaluate(() => SEQV.held)));
    }
    // C. the DRAGGED row is removed on another PC during the drag
    {
      const sc0 = await shown(p); const tgt = sc0[3], src = sc0[6];
      await see(p, sc0[5]); await startDrag(p, src); await overY(p, tgt, 0.8);
      DS.seqUpdate(S.db, D.find(S.db, 'project_seq', src), { state: 'removed', why: 'gone' }, true);
      await poll();
      const m0 = moves(S).length; await p.mouse.up(); await sleep(900);
      const t = await T.toast(p);
      rec(`${W} C: drop of a row removed by another PC meanwhile: not moved, and the user is told`, moves(S).length === m0 && /Not moved|removed|changed/.test(t), 'seq_move sent: ' + (moves(S).length - m0) + ' · toast: "' + t + '"');
      rec(`${W} C: no half-state left (no line, guard off, not saving)`, !(await lines(p)) && await p.evaluate(() => !seqDragOn() && !SEQV.held && !SEQV.saving));
    }
    // D. guard lapses (30 s) mid-drag → the held redraw runs while the mouse is still down → the drop on the NEW table still works
    {
      const sc0 = await shown(p); const src = sc0[9], tgt = sc0[6];
      await see(p, sc0[7]); await startDrag(p, src); rec(`${W} D: (drag started)`, await p.evaluate(() => !!SEQV.drag)); await overY(p, tgt, 0.3);
      DS.seqUpdate(S.db, D.find(S.db, 'project_seq', sc0[20]), { descr: 'edited on PC 2' }); await poll();
      await p.evaluate(() => { SEQV.dragAt = Date.now() - 31000; seqDragOn(); }); await sleep(400);
      const redrawn = await p.evaluate(() => !SEQV.held);
      await overY(p, tgt, 0.25); const ln = await lines(p);
      const db0 = T.dbOrder(S), m0 = moves(S).length; await p.mouse.up(); await sleep(900);
      rec(`${W} D: after the 30-s lapse the held redraw ran; the drop on the redrawn table lands at the line (drag data carries the row)`, redrawn && ln === tgt + ':top' && T.dbOrder(S).join() === expect(db0, src, tgt, 'top').join() && moves(S).length === m0 + 1, 'line ' + ln + ' redrawn ' + redrawn);
    }
    // E. Escape mid-drag, with a held poll → redrawn, nothing moved
    {
      const sc0 = await shown(p); await see(p, sc0[6]);
      await startDrag(p, sc0[8]); await overY(p, sc0[4], 0.7);
      DS.seqUpdate(S.db, D.find(S.db, 'project_seq', sc0[1]), { descr: 'esc ' + where }); await poll();
      const held = await p.evaluate(() => SEQV.held);
      const m0 = moves(S).length; await p.keyboard.press('Escape'); await sleep(200); await p.mouse.up(); await sleep(600);
      rec(`${W} E: Escape during a held drag: guard off, held redraw ran, nothing moved`, held && moves(S).length === m0 && await p.evaluate(() => !seqDragOn() && !SEQV.held) && !(await lines(p)), 'held ' + held + ' moves+' + (moves(S).length - m0));
    }
    // F. page hidden mid-drag (switch app / tab) → guard off and the held redraw runs
    {
      const sc0 = await shown(p); await see(p, sc0[6]);
      await startDrag(p, sc0[8]); await overY(p, sc0[4], 0.7);
      DS.seqUpdate(S.db, D.find(S.db, 'project_seq', sc0[2]), { descr: 'hidden ' + where }); await poll();
      await p.evaluate(() => { Object.defineProperty(document, 'hidden', { configurable: true, get: () => true }); document.dispatchEvent(new Event('visibilitychange')); }); await sleep(300);
      const ok = await p.evaluate(() => !seqDragOn() && !SEQV.held);
      await p.evaluate(() => { delete document.hidden; }); await p.mouse.up(); await sleep(500);
      rec(`${W} F: page hidden mid-drag: guard off, held redraw ran`, ok);
    }
    // G. never stuck: after all that, a change on another PC reaches the screen with the next poll
    {
      const db = T.dbOrder(S); other(S, [db[db.length - 1]], null); await poll();
      const scr = await shown(p);
      rec(`${W} G: not stuck — the next poll redraws (another PC's move to the top shows)`, scr[0] === db[db.length - 1] && await p.evaluate(() => !SEQV.held && !SEQV.saving && !seqDragOn() && !SEQ_DLG.busy), scr.slice(0, 3).join());
    }
    rec(`${W}: no page errors`, !(S.errors || []).length, JSON.stringify(S.errors));
    await dev.close();
  }
  await browser.close();
  T.finish();
})().catch(e => { console.error(e); process.exit(1); });
