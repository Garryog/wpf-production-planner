// Tester attack (14 Dec 2026, PR #26 feature/done-unticked-waiting): the Coder's one-line merge fix in listBenchWhy —
// a list with no job in the planner, both sides signed off, now stays on the Saw while it has lines on ⏸ WAITING.
// Does it leave once the waiting lines are cleared / cut? Does released-but-not-cut work stay? Does a shipped job's list still never show?
// Fake Supabase only (tests/stage3/fix3.js). Run: node tests/sawstores/m26-bench-waiting.test.js
const F = require('../stage3/fix3.js');
const { H, D } = F;
const res = []; const rec = (n, ok, d) => { res.push(ok); console.log((ok ? 'PASS ' : 'FAIL ') + n + (d ? '  -> ' + String(d).slice(0, 400) : '')); };
const L = F.line;
const st = (S, ids) => ids.map(id => L(S, id).status).join();
const SENT = { sent_at: '2026-10-20T08:00:00Z', locked: true };
const on = (p, id, m) => p.evaluate(({ id, m }) => { const l = lists().find(x => x.id === id); return { why: listBenchWhy(l, m), bench: workLists(m).some(x => x.id === id) }; }, { id, m });
const done = (p, id) => p.evaluate(id => { const b = document.querySelector('[data-wldone="' + id + '"]'); if (!b) return 'missing'; b.click(); return 'ok'; }, id);
const tap = (p, w) => p.evaluate(w => { const b = document.querySelector('.wd-ovl #wd-' + w); if (!b) return 'missing'; b.click(); return 'ok'; }, w);
// Release one waiting line the way the WAITING book's Release button does (releaseHolds). A sent list with no WO sits in
// "Work ahead" (no date), so the app functions are used rather than taps; the rule under test is listBenchWhy.
const release = (p, key) => p.evaluate(key => { const i = key.indexOf('|'), id = key.slice(0, i), k = key.slice(i + 1);
  const it = allHolds(['saw'], 'hold').filter(x => x.l.id === id && x.k === k); if (!it.length) return 'missing'; releaseHolds(it, 'Op'); render(); return 'ok'; }, key);
const todo = p => p.evaluate(() => { wlShowDone = false; wlShowHold = false; render(); return document.querySelector('.wl') ? document.querySelector('.wl').innerText.replace(/\s+/g, ' ') : ''; });
// saw: tick L:1, sign off with the unticked lines parked (= Cut complete -> Confirm) -> L:2 + L:3 on WAITING. stores: Hinge picked, signed off.
async function setup(browser, S, id) {
  const saw = await F.dev(browser, S, 'saw'), sto = await F.dev(browser, S, 'stores');
  await saw.page.evaluate(id => { const l = lists().find(x => x.id === id); setRowTick(l, id + ':1', 'saw', 'Op', true); wlSignOff(l, 'saw', 'Op', true); render(); }, id); await F.send(saw.page);
  await sto.page.evaluate(async () => { await lsPoll(); render(); });
  await sto.page.evaluate(id => { const l = lists().find(x => x.id === id); setRowTick(l, id + ':4', 'fit', 'Op', true); wlSignOff(l, 'fit', 'Op', true); render(); }, id); await F.send(sto.page);
  await saw.page.evaluate(async () => { await lsPoll(); render(); });
  return { saw, sto };
}
(async () => {
  const browser = await H.chromium.launch();
  { // ---- A: hand list (no WO), sent straight to saw; both sides signed off, 2 lines waiting → release one, cut it, then the other
    const row = F.v2Row(); const S = F.makeServer(row);
    F.seedList(S, 'LA', { wos: [], list: SENT });
    const { saw, sto } = await setup(browser, S, 'LA');
    const d = D.find(S.db, 'lists', 'LA');
    rec('A0 set-up: saw + stores signed off, L2/L3 waiting', !!d.saw_done_at && !!d.fit_done_at && st(S, ['LA:1', 'LA:2', 'LA:3', 'LA:4']) === 'cut,waiting,waiting,got-out', st(S, ['LA:1', 'LA:2', 'LA:3', 'LA:4']) + ' ' + d.saw_done_at + ' ' + d.fit_done_at);
    let a = await on(saw.page, 'LA', 'saw');
    rec('A1 lines on WAITING keep the list on the Saw (the fix)', a.why !== 'fin' && a.bench, JSON.stringify(a));
    a = await on(sto.page, 'LA', 'fit');
    rec('A2 Stores side has nothing waiting → it leaves the Stores (or shows only on DONE)', a.why === 'fin', JSON.stringify(a));
    // release LA:3 → back on TO DO as released work, not yet cut
    rec('A3 Release LA:3', (await release(saw.page, 'LA|LA:3')) === 'ok'); await F.send(saw.page);
    a = await on(saw.page, 'LA', 'saw');
    rec('A4 one still waiting + one released: still on the Saw', a.bench, JSON.stringify(a));
    // release the last one too — both released, neither cut yet: they must still be on the Saw TO DO
    rec('A5 Release LA:2', (await release(saw.page, 'LA|LA:2')) === 'ok'); await F.send(saw.page);
    a = await on(saw.page, 'LA', 'saw');
    const ro = await saw.page.evaluate(() => { const l = lists().find(x => x.id === 'LA'); return { relOpen: relOpen(l, 'saw'), rel: listHoldRows(l, 'saw', 'rel').map(x => x.k).join() }; });
    rec('A6 both lines released but NOT cut yet: list stays on the Saw (released work must not vanish)', a.bench && a.why !== 'fin', JSON.stringify(a) + ' ' + st(S, ['LA:2', 'LA:3']) + ' ' + JSON.stringify(ro));
    // cut them
    await saw.page.evaluate(() => { const l = lists().find(x => x.id === 'LA'); setRowTick(l, 'LA:2', 'saw', 'Op', true); setRowTick(l, 'LA:3', 'saw', 'Op', true); render(); }); await F.send(saw.page);
    a = await on(saw.page, 'LA', 'saw');
    rec('A7 all cut: list leaves the Saw (finished)', st(S, ['LA:2', 'LA:3']) === 'cut,cut' && a.why === 'fin', st(S, ['LA:2', 'LA:3']) + ' ' + JSON.stringify(a));
    rec('A8 no page errors', !(S.errors || []).length, (S.errors || []).join(' | '));
    await saw.close(); await sto.close();
  }
  { // ---- B: same, then the saw sign-off is UNDONE → the waiting lines go back to plain todo: list on TO DO (not finished)
    const S = F.makeServer(F.v2Row());
    F.seedList(S, 'LB', { wos: [], list: SENT });
    const { saw, sto } = await setup(browser, S, 'LB');
    // Undo (same steps as the DONE tab's Undo button handler)
    await saw.page.evaluate(() => { const lu = lists().find(x => x.id === 'LB'), auto = [...wlAutoKeys(lu, 'saw')]; listSetDone(lu, 'saw', false, 'Op'); clearRowTicks(lu, 'saw', 'Op'); auto.forEach(k => unholdOne(lu, k, 'saw', 'Op')); render(); }); await F.send(saw.page);
    const a = await on(saw.page, 'LB', 'saw');
    rec('B1 Undo the saw sign-off: list back on the Saw (sent, not finished)', !D.find(S.db, 'lists', 'LB').saw_done_at && a.bench && a.why === 'sent', JSON.stringify(a));
    // sign off again with Yes → every line cut → leaves
    await saw.page.evaluate(() => { const l = lists().find(x => x.id === 'LB'); wlSignOff(l, 'saw', 'Op', false); render(); }); await F.send(saw.page); // = Yes, everything is cut
    const b = await on(saw.page, 'LB', 'saw');
    rec('B2 "Yes — everything is cut": nothing waiting, list finished → leaves the Saw', st(S, ['LB:1', 'LB:2', 'LB:3']) === 'cut,cut,cut' && b.why === 'fin', st(S, ['LB:1', 'LB:2', 'LB:3']) + ' ' + JSON.stringify(b));
    await saw.close(); await sto.close();
  }
  { // ---- C: unsent hand list (no WO) started by a tick → same leave-on-cut behaviour
    const S = F.makeServer(F.v2Row());
    F.seedList(S, 'LC', { wos: [] });
    const saw = await F.dev(browser, S, 'saw');
    const a0 = await on(saw.page, 'LC', 'saw');
    info('C0 unsent hand list, nothing started (not on the bench by the 2/10 Dec rule)', JSON.stringify(a0));
    await saw.page.evaluate(() => { const l = lists().find(x => x.id === 'LC'); setRowTick(l, 'LC:1', 'saw', 'Op', true); setRowTick(l, 'LC:4', 'fit', 'Op', true); render(); }); await F.send(saw.page);
    // sign off both via the app functions (no UI on the bench for an unsent list that is not started on the stores side)
    await saw.page.evaluate(() => { const l = lists().find(x => x.id === 'LC'); wlSignOff(l, 'saw', 'Op', true); wlSignOff(l, 'fit', 'Op', true); render(); }); await F.send(saw.page);
    const a = await on(saw.page, 'LC', 'saw');
    rec('C1 unsent, both signed off, 2 waiting on saw: stays on the Saw as started', st(S, ['LC:2', 'LC:3']) === 'waiting,waiting' && a.bench && a.why === 'started', st(S, ['LC:1', 'LC:2', 'LC:3', 'LC:4']) + ' ' + JSON.stringify(a));
    await saw.close();
  }
  { // ---- D: shipped job's list leaves TO DO; its WAITING lines stay on WAITING only (booked AND sent).
    // Was "never shows" (shipped wins over WAITING); main's F3 (Garry 11 Dec, "items to follow") changed it — see ROADMAP F3.
    const row = F.v2Row(); Object.assign(row.orders[0], { delv: true, delVeh: 'VOLVO', delDay: 'Thu', delWk: '2026-10-19' });
    const S = F.makeServer(row);
    F.seedList(S, 'LD', { wos: ['WO-1'], list: SENT });
    const { saw, sto } = await setup(browser, S, 'LD');
    let a = await on(saw.page, 'LD', 'saw');
    rec('D1 before shipping: on the Saw (booked)', a.bench && a.why === 'booked', JSON.stringify(a));
    for (const p of [saw.page, sto.page]) await p.evaluate(() => { DB.orders.find(o => o.wo === 'WO-1').shippedAt = '2026-10-21T10:00:00Z'; render(); });
    a = await on(saw.page, 'LD', 'saw');
    const wt = await saw.page.evaluate(() => { wlShowHold = true; wlShowDone = false; render(); return document.querySelector('.wl') ? document.querySelector('.wl').innerText.replace(/\s+/g, ' ') : ''; });
    const td = await todo(saw.page);
    rec('D2 shipped: listBenchWhy = follow (F3: shipped, but lines still on WAITING)', a.why === 'follow', JSON.stringify(a));
    rec('D3 shipped: not on TO DO, still on WAITING (F3)', !/House LD/.test(td) && /House LD/.test(wt), 'todo: ' + td.slice(0, 200) + ' | waiting: ' + wt.slice(0, 200));
    const s2 = await on(sto.page, 'LD', 'fit');
    rec('D4 shipped: not on the Stores bench either', s2.why === 'fin', JSON.stringify(s2));
    await saw.close(); await sto.close();
  }
  { // ---- E: list with a WO not in the planner, UNSENT, lines waiting → never on the bench (missing ≠ live), as before the fix
    const S = F.makeServer(F.v2Row());
    F.seedList(S, 'LE', { wos: ['WO-GONE'] });
    const saw = await F.dev(browser, S, 'saw');
    await saw.page.evaluate(() => { const l = lists().find(x => x.id === 'LE'); holdRows(l, ['LE:2'], 'saw', 'Op'); render(); }); await F.send(saw.page);
    const a = await on(saw.page, 'LE', 'saw');
    info('E1 unsent list for a WO the planner does not have, one line on WAITING', JSON.stringify(a) + ' ' + L(S, 'LE:2').status);
    await saw.close();
  }
  await browser.close();
  const f = res.filter(x => !x).length;
  console.log(`\n${res.length - f} passed, ${f} failed`);
  process.exit(f ? 1 : 0);
})().catch(e => { console.error(e); process.exit(2); });
function info(n, d) { console.log('INFO ' + n + (d ? '  -> ' + String(d).slice(0, 300) : '')); }
