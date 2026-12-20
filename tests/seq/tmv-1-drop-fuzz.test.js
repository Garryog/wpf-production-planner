// Tester (20 Dec, PR A) — "the drop lands where the line shows", attacked with real Chromium mouse drags on a 120-row project
// (hidden shipped rows, on-hold rows, 🔒 rows, waiting rows, grey not-placed rows). For every drag: read the blue line at the moment
// of release, then check the database: the dragged row sits straight above / below the row with the line, every other row keeps its
// order, exactly one seq_move (or none when there is no line / "Already there"). Also: the exact edge between two rows, the first
// and last rows, the dragged row itself, on-hold rows, shipped rows with "Show shipped" on, the grey rows, outside the table;
// PM tab (1400px) and the office window. Fake Supabase only. Run: node tests/seq/tmv-1-drop-fuzz.test.js
const T = require('./tmv-lib.js');
const { H, rec, sleep, moves, view, lines, sel, see, startDrag, overY, expect } = T;
let seed = 7; const rnd = n => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed % n; };
async function fuzz(p, S, tag, N, showShip) {
  let bad = 0, nMoves = 0, nNone = 0, unarmed = 0; const log = [];
  for (let k = 0; k < N; k++) {
    const ids = (await view(p)).split(',');
    const a = rnd(ids.length); let b = a + rnd(15) - 7; b = Math.max(0, Math.min(ids.length - 1, b));
    const src = ids[a], dst = ids[b], frac = [0.02, 0.25, 0.49, 0.51, 0.75, 0.98][rnd(6)];
    await see(p, ids[Math.floor((a + b) / 2)]);
    const db0 = T.dbOrder(S), m0 = moves(S).length;
    if (!(await p.locator(sel(src) + ' td.seq-hd').boundingBox())) { const st = await p.evaluate(s => { const e = document.querySelector(s); return { found: !!e, ovl: document.querySelectorAll('.pod-ovl').length, ovlTxt: [...document.querySelectorAll('.pod-ovl')].map(o => o.innerText.slice(0, 150)).join(' | '), rows: document.querySelectorAll('tr.seq-r').length, disp: e ? getComputedStyle(e).display : '', inDoc: e ? document.body.contains(e) : false }; }, sel(src)); rec(`${tag}: row ${src} not visible before drag #${k}`, false, JSON.stringify(st)); continue; }
    await startDrag(p, src); const dr = await p.evaluate(() => SEQV.drag); await overY(p, dst, frac);
    const ln = await lines(p);
    await p.mouse.up(); await sleep(700);
    const db1 = T.dbOrder(S), m1 = moves(S).length;
    let ok;
    if (!ln) { ok = m1 === m0 && db1.join() === db0.join() && (dst === src || !dr); if (!dr) unarmed++; }
    else { const [on, side] = ln.split(':'); const ex = expect(db0, src, on, side);
      ok = db1.join() === ex.join() && (ex.join() === db0.join() ? m1 === m0 : m1 === m0 + 1) && on === dst && side === (frac < 0.5 ? 'top' : 'bottom'); }
    if (ln && T.dbOrder(S).join() !== db0.join()) nMoves++; else nNone++;
    if (!ok) { bad++; log.push(`${src}->${dst} f${frac} line=${ln} moves+${m1 - m0} dragArmed=${dr}`); }
    if (await p.evaluate(() => !!document.querySelector('.seq-saving,.seq-ovt,.seq-ovb') || seqDragOn())) { bad++; log.push('left over: saving/line/guard after ' + src); }
  }
  rec(`${tag}: ${N} random drags — each lands exactly at the line shown at release (moved ${nMoves}, nothing ${nNone}, drag never started ${unarmed})`, !bad, log.slice(0, 6).join(' | '));
  rec(`${tag}: screen = database`, (await view(p)) === T.dbOrder(S).filter(x => showShip || !(seqHidden.has(x))).join(), (await view(p)).slice(0, 200));
}
let seqHidden = new Set();
(async () => {
  const browser = await H.chromium.launch();
  {
    const S = T.big(120);
    const pm = await T.pmDev(browser, S, 'John Burke', { viewport: { width: 1400, height: 1000 } }); const p = pm.page; await T.ready(p);
    const st = await p.evaluate(() => { const M = seqNoMap(); const r = [...document.querySelectorAll('tr.seq-r')]; return { n: r.length, hold: r.filter(t => /⏸/.test(t.querySelector('.seq-n').textContent)).length, fx: document.querySelectorAll('.seq-fx').length, np: document.querySelectorAll('tr.seq-npr').length, shl: (document.getElementById('seq-shipt') || {}).textContent }; });
    seqHidden = new Set(await p.evaluate(() => seqRows('P1').filter(r => seqShipHid('P1', r)).map(r => r.id)));
    rec('(set-up) 120-row project: shipped hidden, on-hold, 🔒 and grey rows present', st.n === 120 - seqHidden.size && st.hold > 3 && st.fx > 5 && st.np >= 5 && /Show shipped/.test(st.shl), JSON.stringify(st));
    // exact edge between two rows: y = bottom of R20 = top of R21 (whatever row the browser gives, the drop must match the line)
    {
      await see(p, 'R21'); const db0 = T.dbOrder(S);
      await startDrag(p, 'R30'); await overY(p, 'R21', 0); const ln = await lines(p);
      await p.mouse.up(); await sleep(700);
      const [on, side] = (ln || ':').split(':');
      rec('exact edge between R20 / R21: one line shown and the row lands at it', !!ln && T.dbOrder(S).join() === expect(db0, 'R30', on, side).join(), ln + ' ' + T.dbOrder(S).slice(18, 24).join());
    }
    // first row: top half → #1; last row: bottom half → last
    {
      await see(p, 'R0'); await startDrag(p, 'R3'); await overY(p, 'R0', 0.1); const ln = await lines(p); await p.mouse.up(); await sleep(700);
      rec('drop on the top half of the first row: to the very top (#1)', ln === 'R0:top' && T.dbOrder(S)[0] === 'R3' && await p.evaluate(() => seqNoMap().row.get('R3').n) === 1, ln + ' ' + T.dbOrder(S).slice(0, 4).join());
      const shown = (await view(p)).split(','); const last = shown[shown.length - 1];
      await see(p, last); const src = shown[shown.length - 5];
      await startDrag(p, src); await overY(p, last, 0.9); const l2 = await lines(p); await p.mouse.up(); await sleep(700);
      const db = T.dbOrder(S);
      rec('drop on the bottom half of the last row: straight below it', l2 === last + ':bottom' && db.indexOf(src) === db.indexOf(last) + 1, l2 + ' ' + db.slice(-4).join());
    }
    // on the dragged row itself: no line, nothing sent
    {
      const m0 = moves(S).length; await see(p, 'R50'); await startDrag(p, 'R50'); await overY(p, 'R50', 0.8); const ln = await lines(p); await p.mouse.up(); await sleep(500);
      rec('dropped on itself: no line, nothing sent', !ln && moves(S).length === m0, ln);
    }
    // on an on-hold row (R7 is on hold): lands at the line
    {
      const db0 = T.dbOrder(S); await see(p, 'R7'); await startDrag(p, 'R10'); await overY(p, 'R7', 0.2); const ln = await lines(p); await p.mouse.up(); await sleep(700);
      rec('drop on the top half of an on-hold row (⏸): straight above it', ln === 'R7:top' && T.dbOrder(S).join() === expect(db0, 'R10', 'R7', 'top').join(), ln);
    }
    // a grey "not placed yet" row: nothing happens in PR A (PR B makes it "bottom of the placed rows"), no line left behind
    {
      const m0 = moves(S).length; const g = await p.locator('tr.seq-npr').first(); await g.scrollIntoViewIfNeeded(); const shown = (await view(p)).split(',');
      await startDrag(p, shown[shown.length - 2]); const bb = await g.boundingBox(); await p.mouse.move(bb.x + 200, bb.y + bb.height / 2, { steps: 6 }); await sleep(150);
      const ln = await lines(p); await p.mouse.up(); await sleep(500);
      rec('drop on a grey "not placed yet" row: nothing sent, no stale line, guard off (PR A: no target there)', moves(S).length === m0 && !(await lines(p)) && await p.evaluate(() => !seqDragOn() && !SEQV.held), 'line while over grey row: ' + ln);
      if (ln) rec('[UX] while over a grey row the blue line of the last real row stays on — the user sees a line but the drop does nothing', false, ln);
    }
    // outside the table (the page title): nothing sent, guard off
    {
      const m0 = moves(S).length; await p.evaluate(() => window.scrollTo(0, 0)); await sleep(100); await startDrag(p, 'R2'); await overY(p, 'R4', 0.7);
      const tb = await p.locator('#seq-pg .seq-top').boundingBox(); await p.mouse.move(tb.x + 300, tb.y + tb.height / 2, { steps: 8 }); await p.mouse.move(tb.x + 301, tb.y + tb.height / 2); await sleep(150); const ln = await lines(p); await p.mouse.up(); await sleep(500);
      rec('dragged out of the table and released: nothing sent, no line left, guard off', moves(S).length === m0 && !(await lines(p)) && await p.evaluate(() => !seqDragOn()), 'line after leaving the table: ' + ln);
    }
    await fuzz(p, S, 'PM tab 1400px, shipped hidden', 40, false);
    // Show shipped ON: shipped rows are targets too
    await p.evaluate(() => { SEQV.ship = 'P1'; render(); }); await sleep(300);
    {
      const sh = [...seqHidden][2]; const db0 = T.dbOrder(S); const i = db0.indexOf(sh); const src = db0[Math.min(db0.length - 1, i + 4)];
      await see(p, sh); await startDrag(p, src); await overY(p, sh, 0.8); const ln = await lines(p); await p.mouse.up(); await sleep(700);
      rec('Show shipped on: drop on the bottom half of a shipped row (✓) — straight below it', ln === sh + ':bottom' && T.dbOrder(S).join() === expect(db0, src, sh, 'bottom').join(), ln + ' ' + src);
    }
    await fuzz(p, S, 'PM tab, Show shipped ON', 25, true);
    rec('PM: no page errors', !(S.errors || []).length, JSON.stringify(S.errors));
    // the numbers on other pages follow (spot check: board badge = sequence page number)
    const cmp = await p.evaluate(() => { seqMapsDrop(); const r = [...document.querySelectorAll('tr.seq-r')].filter(t => t.querySelector('td[data-l="WO"] b')).slice(0, 30);
      return r.filter(t => { const wo = t.querySelector('td[data-l="WO"] b').textContent, n = t.querySelector('.seq-n').textContent, x = seqNoOf(wo); return /^\d+$/.test(n) && (!x || String(x.n) !== n); }).map(t => t.dataset.seqr); });
    rec('seqNoOf (the number every other page shows) = the # on the sequence page for the first 30 rows', !cmp.length, cmp.join());
    await pm.close();
  }
  // office window, 213 rows
  {
    seed = 99;
    const S = T.big(213);
    const of = await T.offDev(browser, S, null, { viewport: { width: 1400, height: 1000 } }); const p = of.page;
    await p.evaluate(() => seqOpen('P1')); await sleep(900); await T.ready(p, true);
    seqHidden = new Set(await p.evaluate(() => seqRows('P1').filter(r => seqShipHid('P1', r)).map(r => r.id)));
    const t0 = Date.now(); await see(p, 'R100'); await startDrag(p, 'R100'); await overY(p, 'R95', 0.2); await p.mouse.up();
    await T.until(() => T.dbOrder(S).indexOf('R100') === T.dbOrder(S).indexOf('R95') - 1, 4000); const ms = Date.now() - t0;
    rec('office window, 213 rows: drag + save + redraw < 2.5 s (incl. test waits)', ms < 2500, ms + ' ms');
    await fuzz(p, S, 'office window 213 rows', 30, false);
    rec('office: no page errors', !(S.errors || []).length, JSON.stringify(S.errors));
    await of.close();
  }
  await browser.close();
  T.finish();
})().catch(e => { console.error(e); process.exit(1); });
