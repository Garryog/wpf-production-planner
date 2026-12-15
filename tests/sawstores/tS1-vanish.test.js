// Tester attack (2 Dec 2026, feature/saw-stores-scheduled): can real work silently vanish from the Saw / Stores?
// Two PCs, booking removed mid-work, Undo after sign-off, Cienapps import pulling a job off the van, mixed list,
// brought-back job, no-WO sent list, WAITING + Release then ship, hold, hand jobs, unknown WO, lock vs booking.
// Fake Supabase only (tests/stage3/fix3.js). Run: node tests/sawstores/tS1-vanish.test.js
const F = require('../stage3/fix3.js');
const { H, D } = F;
const res = []; const rec = (n, ok, d) => { res.push(ok); console.log((ok ? 'PASS ' : 'FAIL ') + n + (d ? '  -> ' + String(d).slice(0, 400) : '')); };
const info = (n, d) => console.log('INFO ' + n + (d ? '  -> ' + String(d).slice(0, 300) : ''));
const O = (wo, x) => H.order(Object.assign({ wo, customer: 'Aderrig Homes', dueDate: '2026-10-22', origDueDate: '2026-10-22', step: '6. JOB CUT COMPLETE' }, x || {}));
const BOOK = (veh, day, wk) => ({ delv: true, delVeh: veh, delDay: day, delWk: wk || '2026-10-19' });
const bench = (p, m) => p.evaluate(m => workLists(m).map(l => l.id).sort().join(), m);
const on = (p, id, m) => p.evaluate(({ id, m }) => workLists(m).some(l => l.id === id), { id, m }); // the bench = workLists (parking + the rule)
const save = p => p.evaluate(async () => { clearTimeout(saveT); await saveDB(); });
const reload = p => p.evaluate(async () => { await loadDB(); render(); });
(async () => {
  const browser = await H.chromium.launch();
  // ---------------- 1. two PCs: office takes the booking off while the saw is part-way through
  {
    const row = F.v2Row(); row.orders = [O('WO-1', BOOK('VOLVO', 'Thu')), O('WO-2', BOOK('VOLVO', 'Thu'))];
    const S = F.makeServer(row);
    F.seedList(S, 'L1', { wos: ['WO-1'] }); F.seedList(S, 'L2', { wos: ['WO-2'] });
    const saw = await F.dev(browser, S, 'saw'), st = await F.dev(browser, S, 'stores'), off = await F.dev(browser, S, 'office');
    rec('1a both booked lists on saw + stores', (await bench(saw.page, 'saw')) === 'L1,L2' && (await bench(st.page, 'fit')) === 'L1,L2');
    // saw ticks one line of L1 (queued, not yet sent) while the office unbooks both
    rec('1b saw ticks L1 line 1', (await F.tapRow(saw.page, 'data-rt', 'L1:1')) === 'ok');
    await off.page.evaluate(() => { ['WO-1', 'WO-2'].forEach(w => { const o = DB.orders.find(x => x.wo === w); o.delVeh = ''; o.delDay = ''; delete o.delWk; }); });
    await save(off.page);
    await reload(saw.page); await reload(st.page);
    rec('1c saw (tick still only queued on this tablet): L1 stays, L2 leaves', (await on(saw.page, 'L1', 'saw')) === true && (await on(saw.page, 'L2', 'saw')) === false);
    await F.send(saw.page); await st.page.evaluate(async () => { await lsPoll(); render(); });
    rec('1d stores: L1 leaves (nothing started on the stores side) — by design', (await on(st.page, 'L1', 'fit')) === false);
    const chip = await off.page.evaluate(async () => { await lsPoll(); showTab('l'); render(); const r = document.querySelector('[data-lhrow="L1"] .lh-bench'); return r ? r.innerText : '(none)'; });
    info('1e Lists chip for L1 (saw started, stores not): office cannot tell it is on the saw but NOT on the stores', chip);
    rec('1e Lists chip for a saw-only start does not claim it is on the Stores', !/On saw\/stores/.test(chip) || /saw only|on the saw/i.test(chip), chip);
    for (const t of [saw, st, off]) await t.close();
  }
  // ---------------- 2. signed off, booking removed, then Undo ("Put this list back in the queue?")
  {
    const row = F.v2Row(); row.orders = [O('WO-1', BOOK('VOLVO', 'Thu'))];
    const S = F.makeServer(row);
    F.seedList(S, 'L1', { wos: ['WO-1'] });
    const saw = await F.dev(browser, S, 'saw');
    await saw.page.evaluate(() => { window.confirm = () => true; });
    const clicked = await saw.page.evaluate(() => { const b = document.querySelector('[data-wldone="L1"]'); if (!b) return false; b.click(); return true; });
    // Re-pointed (Garry 3 Dec, PR #26): Cut complete with NO lines ticked now asks "No lines are ticked. Is everything cut?".
    // This test means "the saw signs the whole list off", so answer "Yes — everything is cut". Only tapped if the question
    // appears — on a build without it the click above signs off directly, exactly as before.
    await saw.page.evaluate(() => { const o = document.querySelector('.wd-ovl'), b = o && o.querySelector('#wd-ok');
      if (b && /No lines are ticked\. Is everything cut\?/.test(o.innerText)) b.click(); });
    await F.sleep(100);
    await F.send(saw.page);
    rec('2a saw signs L1 off (cut complete)', clicked && !!D.find(S.db, 'lists', 'L1').saw_done_at);
    await saw.page.evaluate(() => { const o = DB.orders.find(x => x.wo === 'WO-1'); o.delVeh = ''; o.delDay = ''; delete o.delWk; render(); });
    rec('2b booking removed: L1 stays in saw DONE (signed off)', (await on(saw.page, 'L1', 'saw')) === true);
    const undo = await saw.page.evaluate(() => { wlShowDone = true; render(); const b = document.querySelector('[data-wlundo="L1"]'); if (!b) return false; b.click(); return true; });
    await F.send(saw.page);
    const after = await saw.page.evaluate(() => { wlShowDone = false; render(); return { on: listOnBench(lists().find(l => l.id === 'L1'), 'saw'), card: !!document.querySelector('[data-wldone="L1"]') }; });
    rec('2c Undo ("Put this list back in the queue?") puts L1 back in the TO DO — it must not vanish (plan: "Undo of a sign-off never makes a started list vanish")', undo && after.on === true && after.card, JSON.stringify({ undo, after }));
    await saw.close();
  }
  // ---------------- 3. Cienapps date change pulls a job off the van (delRebook) — nothing started
  {
    const row = F.v2Row(); row.orders = [O('WO-1', BOOK('VOLVO', 'Thu'))];
    const S = F.makeServer(row);
    F.seedList(S, 'L1', { wos: ['WO-1'] });
    const saw = await F.dev(browser, S, 'saw');
    rec('3a booked L1 on the saw', (await on(saw.page, 'L1', 'saw')) === true);
    await saw.page.evaluate(() => { const o = DB.orders.find(x => x.wo === 'WO-1'); o.delRebook = { at: new Date().toISOString(), by: '(import)', why: 'Delivery date moved', was: 'VOLVO|Thu|2026-10-19' }; o.delVeh = ''; o.delDay = ''; delete o.delWk; o.dueDate = '2026-10-23'; render(); });
    const r = await saw.page.evaluate(() => ({ on: listOnBench(lists().find(l => l.id === 'L1'), 'saw'), txt: document.getElementById('app').innerText.slice(0, 300) }));
    info('3b job pulled off the van by an import (flagged REBOOK, due tomorrow): its list leaves the saw with no note to the operator', JSON.stringify(r));
    rec('3b a list due tomorrow whose job is only waiting to be REBOOKED stays visible (or the saw is told)', r.on === true || /rebook/i.test(r.txt), JSON.stringify(r));
    await saw.close();
  }
  // ---------------- 4. assorted rule edges
  {
    const row = F.v2Row(); row.orders = [
      O('WO-S', Object.assign({ step: '9. JOB SHIPPED' }, BOOK('VOLVO', 'Mon'))),   // shipped house, still has its booking
      O('WO-T', { dueDate: '2026-10-22' }),                                          // live house in the same list, not booked
      O('WO-B', Object.assign({ step: '8. PALLETED', delDelivAt: '2026-10-10T10:00:00Z', shipBack: { at: '2026-10-15T10:00:00Z' } }, BOOK('VOLVO', 'Fri'))), // brought back + booked
      O('WO-W', BOOK('VOLVO', 'Thu')),                                               // WAITING + release, then ships
      O('WO-H', Object.assign({ cienHold: true, delLoadedAt: '2026-10-21T07:00:00Z' }, BOOK('VOLVO', 'Thu'))), // loaded then on hold
      O('WO-P', Object.assign({}, BOOK('VOLVO', 'Thu', '2026-10-12'))),              // booked LAST week, never delivered
      O('WO-L', Object.assign({ dueDate: '2026-11-20', origDueDate: '2026-11-20' }, BOOK('VOLVO', 'Thu'))), // booked tomorrow, due a month away
    ];
    row.settings.delx = [{ wo: 'HJ-1', title: 'Hand job', customer: 'X', value: 0, manual: true, delv: true, delVeh: 'VOLVO', delDay: 'Thu', delWk: '2026-10-19', delDone: false, jid: 'J1', addedAt: '2026-10-20T08:00:00Z' }];
    const S = F.makeServer(row);
    F.seedList(S, 'LM', { wos: ['WO-S', 'WO-T'] });
    F.seedList(S, 'LB', { wos: ['WO-B'] });
    F.seedList(S, 'LW', { wos: ['WO-W'], lines: [['saw', 'Side', '2', 720, 560, 'MFC White', '', '', { status: 'waiting', status_at: '2026-10-20T09:00:00.000Z', status_by: 'Op' }], ['fit', 'Hinge', '8', null, null, 'Blum hinge', '', '']] });
    F.seedList(S, 'LH', { wos: ['WO-H'] });
    F.seedList(S, 'LP', { wos: ['WO-P'] });
    F.seedList(S, 'LL', { wos: ['WO-L'] });
    F.seedList(S, 'LJ', { wos: ['HJ-1'], list: { sent_at: '2026-10-20T08:00:00Z', locked: true } });       // hand job, booked AND sent
    F.seedList(S, 'LU', { wos: ['WO-NOTYET'], list: { sent_at: '2026-10-20T08:00:00Z', locked: true } });  // sent; WO not in the planner yet
    const saw = await F.dev(browser, S, 'saw');
    info('4a mixed list, only the SHIPPED house is booked, live house due tomorrow unbooked → hidden (spec)', 'LM on saw = ' + await on(saw.page, 'LM', 'saw'));
    rec('4b brought back from Shipped and booked again: on the saw', (await on(saw.page, 'LB', 'saw')) === true);
    rec('4c WAITING line on a booked job: on the saw', (await on(saw.page, 'LW', 'saw')) === true);
    await saw.page.evaluate(() => { const o = DB.orders.find(x => x.wo === 'WO-W'); o.step = '9. JOB SHIPPED'; render(); });
    // RE-POINTED saw-stores-van-or-sent round 1 (10 Dec): PR #28 (now main) decided a shipped job's waiting rows do not count in the
    // office view either ("they come back if the job is brought back"). What this check protects is kept: the row leaves the saw,
    // the line is NOT deleted or released (still 'waiting' in the database copy), and it comes back when the job is brought back.
    const w = await saw.page.evaluate(() => [allHolds(['saw'], 'hold', true).length, allHolds(['saw'], 'hold').length, Object.values(holdsOf('LW')).filter(v => v.st === 'hold').length]);
    // re-pointed (Tester round 1 on shipped follow-ups — F3, Garry 11 Dec): the WAITING row of a job that ships is an "item to follow"
    // — it STAYS on the saw's WAITING (bench 1) and in the office view (1), and the line is kept (1), not deleted or released.
    rec('4d …job ships: its WAITING row stays on the saw as an item to follow (bench 1) and in the office view (1); the line is kept (1) (F3)', w[0] === 1 && w[1] === 1 && w[2] === 1, w.join());
    const wb = await saw.page.evaluate(() => { const o = DB.orders.find(x => x.wo === 'WO-W'); o.step = '8. PALLETED'; render(); const r = [allHolds(['saw'], 'hold', true).length, allHolds(['saw'], 'hold').length]; o.step = '9. JOB SHIPPED'; render(); return r; });
    rec('4d …back to step 8 (still booked): the WAITING row is back on the saw and the office view (1,1)', wb[0] === 1 && wb[1] === 1, wb.join());
    info('4e loaded on the van then put on hold: LH on saw = ' + await on(saw.page, 'LH', 'saw') + ' (parked rule, as main)');
    const lp = await saw.page.evaluate(() => { const l = lists().find(x => x.id === 'LP'); return { on: listOnBench(l, 'saw'), od: listOverdue(l, true), dl: listDeadline(l, true) }; });
    rec('4f booked last week and never delivered: still on the saw, OVERDUE', lp.on === true && lp.od === true, JSON.stringify(lp));
    const lj = await on(saw.page, 'LJ', 'saw');
    rec('4g list tagged to a hand job (Deliveries "Add job") that is booked and SENT shows on the saw', lj === true, 'LJ=' + lj);
    const lu = await on(saw.page, 'LU', 'saw');
    rec('4h SENT list whose WO is not in the planner yet (typo / not imported) shows on the saw (main showed it)', lu === true, 'LU=' + lu);
    const lk = await saw.page.evaluate(() => { const l = lists().find(x => x.id === 'LL'); return { todo: dueToday(l, todayLocal(), true), locked: lsLocked(l) }; });
    rec('4i list in the saw\'s TO DO today (van Thu, due date 20 Nov) is locked against silent edits (revision n+1)', lk.todo === true && lk.locked === true, JSON.stringify(lk));
    await saw.close();
  }
  // ---------------- 5. attach toast
  {
    const row = F.v2Row(); row.orders = [O('WO-1'), O('WO-9', { dueDate: '2026-10-22' })];
    const S = F.makeServer(row);
    F.seedList(S, 'L1', { wos: ['WO-1'] });
    const off = await F.dev(browser, S, 'office');
    const t = await off.page.evaluate(() => { const msgs = []; const ot = window.toast; window.toast = m => { msgs.push(m); return ot && ot(m); }; const l = lists().find(x => x.id === 'L1'); listTag(l, 'WO-9', true); return [listOnBench(lists().find(x => x.id === 'L1'), 'saw')]; });
    // the toast lives in the data-attdo handler: check its source text
    const src = await off.page.evaluate(() => /it\\'s now on the saw and stores queues|it's now on the saw and stores queues/.test(document.documentElement.innerHTML + [...document.scripts].map(s => s.text).join('')));
    rec('5 attaching a WO to an unbooked list no longer says "it\'s now on the saw and stores queues"', !src, 'onBench=' + t[0] + ' toastTextPresent=' + src);
    await off.close();
  }
  console.log('\n' + res.filter(Boolean).length + ' passed, ' + res.filter(x => !x).length + ' failed');
  await browser.close();
})().catch(e => { console.error(e); process.exit(1); });
