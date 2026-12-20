// Tester (20 Dec, PR A step 3) — the "saving" state attacked: double / triple presses on a slow fake server (300 ms, 2 s), a
// Move to / drag during the save, a redraw and a poll mid-save, a save that fails (HTTP 500, network down, reply lost, a server that
// never answers for 20 s), PM tab and office window. The controls must always come back and seq-saving must never stay on.
// Fake Supabase only. Run: node tests/seq/tmv-3-saving.test.js
const T = require('./tmv-lib.js');
const { H, D, DS, rec, sleep, moves, view, sel } = T;
const state = p => p.evaluate(() => ({ saving: SEQV.saving, cls: document.querySelectorAll('.seq-saving').length, dis: [...document.querySelectorAll('[data-sequp],[data-seqdn],[data-seqto]')].filter(b => b.disabled).length,
  drag: document.querySelectorAll('tr[data-seqr][draggable]').length, rows: document.querySelectorAll('tr.seq-r').length, busy: SEQ_DLG.busy }));
const backOk = s => !s.saving && !s.cls && s.drag === s.rows && s.rows > 0 && !s.busy && s.dis <= 2; // only the top ▲ / bottom ▼ disabled
const slow = (S, ms) => { S.beforeRpc = null; const h = new Promise(r => setTimeout(r, ms)); S.holdS = h; h.then(() => { if (S.holdS === h) S.holdS = null; }); };
(async () => {
  const browser = await H.chromium.launch();
  for (const where of ['pm', 'office']) {
    const W = where === 'pm' ? 'PM' : 'office';
    const S = T.big(30);
    const dev = where === 'pm' ? await T.pmDev(browser, S, 'John Burke', { viewport: { width: 1400, height: 1000 } }) : await T.offDev(browser, S, null, { viewport: { width: 1400, height: 1000 } });
    const p = dev.page; if (where === 'office') { await p.evaluate(() => seqOpen('P1')); await sleep(700); } await T.ready(p, where === 'office');
    await p.evaluate(() => { window.__prompt = '1'; });
    // 1. triple real clicks on ▲ on a 300 ms server
    {
      const m0 = moves(S).length; slow(S, 300);
      const b = p.locator('[data-sequp="R6"]'); await b.scrollIntoViewIfNeeded();
      await b.click(); await b.click({ force: true, timeout: 1000 }).catch(() => {}); await b.click({ force: true, timeout: 1000 }).catch(() => {});
      await sleep(1200); const s = await state(p);
      rec(`${W} 300 ms server, ▲ clicked 3× fast: ONE seq_move, row up exactly one place; controls back`, moves(S).length === m0 + 1 && T.dbOrder(S).indexOf('R6') === 4 && backOk(s), (moves(S).length - m0) + ' ' + T.dbOrder(S).slice(0, 8).join() + ' ' + JSON.stringify(s));
    }
    // 2. a 2 s server: ▲, then Move to 1 (prompt), ▼ on another row, a render() and a poll — all during the save
    {
      const m0 = moves(S).length; slow(S, 2000);
      await p.evaluate(() => document.querySelector('[data-seqdn="R10"]').click()); await sleep(200);
      const mid = await state(p);
      const r1 = await p.evaluate(() => { const b = document.querySelector('[data-seqto="R12"]'); const was = b.disabled; b.click(); return was; });
      await p.evaluate(() => { seqMoveReq('P1', 'R14', { up: 1 }, () => render()); render(); lsPoll(); }); await sleep(200); // (poll not awaited: its reads wait for the slow server too)
      const mid2 = await state(p);
      // try a real drag during the save
      const hb = await p.locator(sel('R3') + ' td.seq-hd').boundingBox(); await p.mouse.move(hb.x + 5, hb.y + 10); await p.mouse.down(); await p.mouse.move(hb.x + 30, hb.y + 80, { steps: 6 }); const dr = await p.evaluate(() => SEQV.drag); await p.mouse.up();
      await sleep(2300); const s = await state(p);
      rec(`${W} 2 s server: while saving — table greyed, buttons disabled, rows not draggable (also after a redraw / poll mid-save)`, mid.saving && mid.cls && mid.drag === 0 && mid2.saving && mid2.cls && mid2.drag === 0 && mid2.dis === mid2.rows * 3, JSON.stringify([mid, mid2]));
      rec(`${W} 2 s server: Move to / ▲ / a drag during the save are ignored (ONE seq_move: the first ▼)`, moves(S).length === m0 + 1 && moves(S)[m0].p_ids.join() === 'R10' && r1 === true && !dr, JSON.stringify(moves(S).slice(m0).map(m => m.p_ids)) + ' drag armed: ' + dr);
      rec(`${W} 2 s server: after the save the controls come back and the move landed`, backOk(s) && /moved/.test(await T.toast(p)), JSON.stringify(s) + ' ' + await T.toast(p));
    }
    // 3. HTTP 500 from seq_move
    {
      await p.route('**/rpc/seq_move', r => r.fulfill({ status: 500, contentType: 'application/json', body: JSON.stringify({ message: 'internal error', code: 'XX000' }) }));
      const db0 = T.dbOrder(S).join(); await p.evaluate(() => document.querySelector('[data-sequp="R20"]').click()); await sleep(900);
      const s = await state(p), t = await T.toast(p);
      rec(`${W} HTTP 500: "Not moved — …" shown, nothing moved, controls back`, /Not moved/.test(t) && T.dbOrder(S).join() === db0 && backOk(s), t + ' ' + JSON.stringify(s));
      await p.unroute('**/rpc/seq_move');
    }
    // 4. network down (all sequence calls fail) → told, controls back
    {
      S.offlineS = true; const db0 = T.dbOrder(S).join();
      await p.evaluate(() => document.querySelector('[data-sequp="R21"]').click()); await sleep(900);
      const s = await state(p), t = await T.toast(p); S.offlineS = false;
      rec(`${W} network down: told ("Not sure it saved — check the list"), nothing moved, controls back`, /Not sure it saved|Not moved/.test(t) && T.dbOrder(S).join() === db0 && backOk(s), t + ' ' + JSON.stringify(s));
    }
    // 5. reply lost (the move landed, the answer did not come back)
    {
      S.dropReplyS = 1; await p.evaluate(() => document.querySelector('[data-sequp="R22"]').click()); await sleep(1000);
      const s = await state(p), t = await T.toast(p), db = T.dbOrder(S);
      rec(`${W} reply lost: the move landed once, the screen says "Moved (#n)", list = database, controls back`, /^Moved/.test(t) && moves(S).filter(m => m.p_ids[0] === 'R22').length === 1 && backOk(s), t + ' ' + JSON.stringify(s));
      const n = await p.evaluate(() => (seqNoMap().row.get('R22') || {}).n);
      rec(`${W} reply lost: the number in the toast is the row's real number`, t.includes('#' + n), t + ' real #' + n);
    }
    // 6. a server that does not answer for 20 s: what does the user see? (no time-out in fetch)
    {
      await p.evaluate(() => { const t = document.getElementById('toast'); t._stick = null; t.classList.remove('show', 'stick'); }); // clear the sticky warning of step 4
      let rel; S.holdS = new Promise(r => { rel = r; });
      await p.evaluate(() => document.querySelector('[data-seqdn="R2"]').click()); await sleep(5000);
      const s5 = await state(p), t5 = await p.evaluate(() => { const t = document.getElementById('toast'); return t.classList.contains('show') ? t.textContent : ''; });
      rec(`${W} server silent 5 s: the user is told something is happening (a "saving…" message), not just greyed buttons`, /sav|wait|moving/i.test(t5), 'toast showing: "' + t5 + '" · state ' + JSON.stringify(s5));
      await sleep(15000); const s20 = await state(p);
      rec(`${W} server silent 20 s: moves still blocked (seq-saving on) — no time-out lets the user carry on or tells him`, !s20.saving, JSON.stringify(s20));
      S.holdS = null; rel(); await sleep(1200);
      rec(`${W} … the answer comes: controls back`, backOk(await state(p)), JSON.stringify(await state(p)));
    }
    { const v = await view(p), hid = await p.evaluate(() => seqRows('P1').filter(r => seqShipHid('P1', r)).map(r => r.id));
      rec(`${W}: screen = database at the end`, v === T.dbOrder(S).filter(x => !hid.includes(x)).join(), v); }
    rec(`${W}: no page errors`, !(S.errors || []).length, JSON.stringify(S.errors));
    await dev.close();
  }
  // 7. saving on one project blocks moves on another project (SEQV.saving is per screen, not per project)
  {
    const S = T.big(20);
    T.seqRow(S, 'Z1', 'P2', { wo: 'WO-6', floor: 'A1', unit: '4' }); T.seqRow(S, 'Z2', 'P2', { floor: 'A1', unit: '5', product: 'K', name: 'Z wait' });
    const of = await T.offDev(browser, S, null, { viewport: { width: 1400, height: 1000 } }); const p = of.page;
    let rel; S.holdS = new Promise(r => { rel = r; });
    await p.evaluate(() => { seqMoveReq('P1', 'R5', { up: 1 }, () => {}); }); await sleep(200);
    const m0 = moves(S).length;
    await p.evaluate(() => { seqMoveReq('P2', 'Z2', { up: 1 }, () => {}); }); await sleep(200);
    const t = await T.toast(p); S.holdS = null; rel(); await sleep(1000);
    rec('office: a move on project B while project A is still saving — refused silently (no message) [info]', moves(S).length === m0 + 1 || /saving|wait/i.test(t), 'seq_move calls after the B press: ' + (moves(S).length - m0) + ', toast "' + t + '"');
    await of.close();
  }
  await browser.close();
  T.finish();
})().catch(e => { console.error(e); process.exit(1); });
