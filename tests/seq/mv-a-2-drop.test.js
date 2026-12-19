// Coder (18 Dec, PR A step 2) — the drop lands where the line shows: top half of a row = above it (blue line on its top edge,
// .seq-ovt), bottom half = below it (.seq-ovb). Only the row under the pointer has a line; crossing cells inside a row keeps it.
// Drop sends {onto, side}. Whole house: the block goes in at the line. Drag guard seqDragOn(): no redraw (merge / poll / dialog poll)
// under a drag; what was held off runs once the drag ends; lapses after 30 s. Real Playwright mouse drags. Fake Supabase only.
// Rows (shiplib): QC WO-1, QD WO-2, QB WO-4 (T09/13), QS WO-8 (T09/13), QA WO-3 (T09/13), QW waiting, QE WO-7, QG WO-9.
// Run: node tests/seq/mv-a-2-drop.test.js
const L = require('./shiplib.js');
const { H, DS, rec, sleep } = L;
const moves = S => (S.rpcCalls || []).filter(c => c.fn === 'seq_move').map(c => c.args);
const view = p => p.evaluate(() => [...document.querySelectorAll('tr.seq-r')].map(t => t.dataset.seqr).join());
const lines = p => p.evaluate(() => [...document.querySelectorAll('.seq-ovt,.seq-ovb')].map(t => t.dataset.seqr + ':' + (t.classList.contains('seq-ovt') ? 'top' : 'bottom')).join());
const box = (p, id) => p.locator('tr[data-seqr="' + id + '"]').boundingBox();
async function startDrag(p, id) { const b = await p.locator('tr[data-seqr="' + id + '"] td.seq-hd').boundingBox(); await p.mouse.move(b.x + 5, b.y + 5); await p.mouse.down(); await p.mouse.move(b.x + 30, b.y + 25, { steps: 6 }); await sleep(150); }
async function over(p, id, side, dx) { const b = await box(p, id); await p.mouse.move(b.x + (dx || 120), side === 'above' ? b.y + 4 : b.y + b.height - 4, { steps: 6 }); await sleep(150); }
(async () => {
  const browser = await H.chromium.launch();
  {
    const S = L.setup();
    const pm = await L.pmDev(browser, S, 'John Burke', { viewport: { width: 1500, height: 1000 } }); const p = pm.page;
    rec('(set-up) order', await view(p) === 'QC,QD,QB,QS,QA,QW,QE,QG', await view(p));
    // drag WO-9 (last) up over the TOP half of WO-4
    await startDrag(p, 'QG'); await over(p, 'QB', 'above');
    rec('top half of WO-4: one line, on its TOP edge', await lines(p) === 'QB:top', await lines(p));
    rec('guard on mid-drag (seqDragOn)', await p.evaluate(() => seqDragOn() && SEQV.drag === 'QG'));
    // cross the cells of the same row (left → right, still top half): the line stays, never cleared
    await p.evaluate(() => { window.__clr = 0; const t = document.querySelector('tr[data-seqr="QB"]'); new MutationObserver(() => { if (!t.classList.contains('seq-ovt')) window.__clr++; }).observe(t, { attributes: true, attributeFilter: ['class'] }); });
    { const b = await box(p, 'QB'); for (const x of [60, 160, 260, 360, 460]) { await p.mouse.move(b.x + x, b.y + 5, { steps: 3 }); await sleep(60); } }
    rec('moving across the cells of WO-4: the top line never goes off (no flicker)', await p.evaluate(() => window.__clr) === 0 && await lines(p) === 'QB:top', await p.evaluate(() => window.__clr) + ' ' + await lines(p));
    // a redraw that would come in under the drag is held off
    await p.evaluate(() => { document.getElementById('seq-pg').__mark = 1; mergedRender(); lsRedraw(); });
    rec('merge / poll redraw under the drag: held off (the table on screen is the same one), SEQV.held', await p.evaluate(() => document.getElementById('seq-pg').__mark === 1 && SEQV.held === true));
    // bottom half of WO-4 → line moves to its bottom edge
    await over(p, 'QB', 'below');
    rec('bottom half of WO-4: line on its BOTTOM edge, only one line', await lines(p) === 'QB:bottom', await lines(p));
    await over(p, 'QB', 'above');
    rec('back to the top half: top line again', await lines(p) === 'QB:top', await lines(p));
    await p.mouse.up(); await sleep(900);
    let m = moves(S).pop();
    rec('drop on the top line of WO-4: WO-9 lands ABOVE WO-4 (after WO-2)', m && m.p_ids.join() === 'QG' && m.p_after === 'QD' && await view(p) === 'QC,QD,QG,QB,QS,QA,QW,QE', JSON.stringify(m) + ' ' + await view(p));
    rec('after the drop: no line left, guard off, the held redraw ran (new table)', !(await lines(p)) && await p.evaluate(() => !seqDragOn() && !SEQV.held && !document.getElementById('seq-pg').__mark), await lines(p));
    // drag WO-1 (top) DOWN over the BOTTOM half of WO-3
    await startDrag(p, 'QC'); await over(p, 'QA', 'below');
    rec('dragging down, bottom half of WO-3: bottom line', await lines(p) === 'QA:bottom', await lines(p));
    await p.mouse.up(); await sleep(900);
    m = moves(S).pop();
    rec('drop: WO-1 lands BELOW WO-3', m.p_ids.join() === 'QC' && m.p_after === 'QA' && await view(p) === 'QD,QG,QB,QS,QA,QC,QW,QE', JSON.stringify(m) + ' ' + await view(p));
    // dragging DOWN onto the TOP half lands above (the old rule put it below)
    await startDrag(p, 'QD'); await over(p, 'QW', 'above'); await p.mouse.up(); await sleep(900);
    rec('dragging down onto the TOP half of the waiting row: lands above it', await view(p) === 'QG,QB,QS,QA,QC,QD,QW,QE', await view(p));
    // dragging UP onto the BOTTOM half lands below (the old rule put it above)
    await startDrag(p, 'QE'); await over(p, 'QG', 'below'); await p.mouse.up(); await sleep(900);
    rec('dragging up onto the BOTTOM half of the top row: lands below it (#2)', await view(p) === 'QG,QE,QB,QS,QA,QC,QD,QW', await view(p));
    // on itself: nothing
    const n0 = moves(S).length;
    await startDrag(p, 'QB'); rec('no line on the row being dragged', !(await lines(p)) || !/QB/.test(await lines(p)), await lines(p));
    await over(p, 'QB', 'below'); await p.mouse.up(); await sleep(500);
    rec('dropped on itself: nothing sent', moves(S).length === n0);
    // the line just above itself = already there
    await startDrag(p, 'QB'); await over(p, 'QE', 'below'); await p.mouse.up(); await sleep(500);
    rec('dropped on the bottom half of the row just above: "Already there", nothing sent', moves(S).length === n0 && /Already there/.test(await L.toast(p)), await L.toast(p));
    // Whole house: the block goes in at the line
    await p.evaluate(() => { SEQV.house = true; render(); }); await sleep(200);
    await startDrag(p, 'QA'); await over(p, 'QW', 'below'); await p.mouse.up(); await sleep(900);
    m = moves(S).pop();
    rec('Whole house: WO-3 dragged below the waiting row takes WO-4 + WO-8 with it, at the line', m.p_ids.join() === 'QB,QS,QA' && m.p_after === 'QW' && await view(p) === 'QG,QE,QC,QD,QW,QB,QS,QA', JSON.stringify(m) + ' ' + await view(p));
    await p.evaluate(() => { SEQV.house = false; render(); });
    // seqMoveReq with side
    await p.evaluate(() => seqMoveReq('P1', 'QG', { onto: 'QD', side: 'below' }, () => render())); await sleep(800);
    rec('seqMoveReq {onto, side:"below"} → after the target', await view(p) === 'QE,QC,QD,QG,QW,QB,QS,QA', await view(p));
    await p.evaluate(() => seqMoveReq('P1', 'QA', { onto: 'QE', side: 'above' }, () => render())); await sleep(800);
    rec('seqMoveReq {onto, side:"above"} → before the target', await view(p) === 'QA,QE,QC,QD,QG,QW,QB,QS', await view(p));
    // the guard lets go: Escape, 30 s
    await startDrag(p, 'QB'); rec('guard on', await p.evaluate(() => seqDragOn()));
    await p.evaluate(() => { SEQV.dragAt = Date.now() - 31000; });
    rec('guard lapses after 30 s', await p.evaluate(() => !seqDragOn() && !SEQV.drag));
    await p.keyboard.press('Escape'); await p.mouse.up(); await sleep(300);
    await startDrag(p, 'QB'); await p.keyboard.press('Escape'); await sleep(100);
    rec('Escape lets the guard go', await p.evaluate(() => !seqDragOn()));
    await p.mouse.up(); await sleep(300);
    rec('the 2-minute refresh is held off by the guard (code)', await p.evaluate(() => /if\(seqDragOn\(\)\)\{SEQV\.held=true;return;\}/.test(startAutoRefresh.toString())));
    rec('screen = database', await view(p) === L.dbOrder(S).join(), L.dbOrder(S).join());
    rec('PM page: no page errors', !(S.errors || []).length, JSON.stringify(S.errors));
    await pm.close();
  }
  // office window (SEQ_DLG): the 10-second poll redraw is held off under a drag, runs once it ends
  {
    const S = L.setup();
    const of = await L.offDev(browser, S, null, { viewport: { width: 1500, height: 1000 } }); const p = of.page;
    await p.evaluate(() => seqOpen('P1')); await sleep(700);
    await startDrag(p, 'QG'); await over(p, 'QB', 'above');
    // another PC changes a row's date → the poll brings it
    DS.seqUpdate(S.db, L.D.find(S.db, 'project_seq', 'QW'), { req_date: '2026-12-01' });
    await p.evaluate(() => { document.getElementById('seq-dlg').firstElementChild.__mark = 1; return lsPoll(); }); await sleep(400);
    rec('office window: the poll under a drag does not redraw (same table, line still there)', await p.evaluate(() => document.getElementById('seq-dlg').firstElementChild.__mark === 1 && SEQV.held === true) && await lines(p) === 'QB:top', await lines(p));
    await p.mouse.up(); await sleep(1000);
    rec('… dropped: WO-9 above WO-4; the window redrawn (held redraw / move redraw)', await view(p) === 'QC,QD,QG,QB,QS,QA,QW,QE' && await p.evaluate(() => !document.getElementById('seq-dlg').firstElementChild.__mark && !SEQV.held), await view(p));
    // drag cancelled with Escape: the held poll redraw runs at the end of the drag
    await startDrag(p, 'QE'); await over(p, 'QB', 'below');
    DS.seqUpdate(S.db, L.D.find(S.db, 'project_seq', 'QW'), { req_date: '2026-12-02' });
    await p.evaluate(() => { document.getElementById('seq-dlg').firstElementChild.__mark = 2; return lsPoll(); }); await sleep(300);
    const held = await p.evaluate(() => document.getElementById('seq-dlg').firstElementChild.__mark === 2);
    await p.keyboard.press('Escape'); await p.mouse.move(5, 5, { steps: 3 }); await p.mouse.up(); await sleep(600);
    rec('drag ended without a drop: the held redraw runs (window redrawn with the new date)', held && await p.evaluate(() => !document.getElementById('seq-dlg').firstElementChild.__mark && !SEQV.held && !seqDragOn()), String(held));
    rec('office: no page errors', !(S.errors || []).length, JSON.stringify(S.errors));
    await of.close();
  }
  await browser.close();
  L.finish();
})().catch(e => { console.error(e); process.exit(1); });
