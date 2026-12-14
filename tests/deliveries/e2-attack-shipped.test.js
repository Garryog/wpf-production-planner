// Tester attack on E (shipped / installed / invoiced jobs off 🚚 Deliveries, display only) — 1 Dec 2026.
// Counts = cards shown; prints / export / driver run / floor screen follow the same rule; nothing deleted, delv / delVeh /
// delDay never wiped by the display rule (also in what is SAVED); Close week on a past unclosed week, shipped + loaded,
// ↩ Back to Deliveries from a "shipped — not ticked" Past-weeks row, E5 with Cienapps gone back below 9; dragging a
// shipped job off its van / onto next week; hand jobs and on-hold unchanged. Fake Supabase only (harness network guard).
// Run: node tests/deliveries/e2-attack-shipped.test.js
const H = require('../harness');
const res = []; const rec = (n, ok, d) => { res.push(ok); console.log((ok ? 'PASS ' : 'FAIL ') + n + (d ? '  -> ' + String(d).replace(/\s+/g, ' ').slice(0, 700) : '')); };
const S8 = '8. PALLETED', S9 = '9. JOB SHIPPED', S11 = '11. COMPLETED AND INVOICED';
const W0 = '2026-11-30', W1 = '2026-12-07', WP = '2026-11-23';
const O = (wo, x) => H.order(Object.assign({ wo, dueDate: '2026-12-02', origDueDate: '2026-12-02', plannedWeek: W0, step: S8, cienStep: S8, delv: true, customer: 'ASPECT', title: 'House ' + wo, value: 1000, floor: '1', unit: '2' }, x));
const SH = x => Object.assign({ step: S9, cienStep: S9, shippedAt: '2026-11-28T10:00:00Z', shippedStep: S9 }, x);
// (Coder, rule 1 — 1 Dec, Tester round 1 item 1) A1 / A9 / A12 now ship THIS week (1 Dec): a job stays on its van only when the
// booking's week is not later than the week it shipped. Before, they shipped 28 / 29 Nov (Wk 48) and would now be hidden.
const rows = () => [
  O('WO-A1', SH({ shippedAt: '2026-12-01T10:00:00Z', delVeh: 'VOLVO', delDay: 'Tue', delWk: W0, value: 1100, customer: "O'Grady <b>Homes</b>" })), // stays (this week)
  O('WO-A2', SH({ delVeh: 'VOLVO', delDay: 'Mon', delWk: W1, value: 2000 })),       // booked NEXT week → hidden, booking kept
  O('WO-A3', SH({ value: 3000 })),                                                   // pool → hidden
  O('WO-A4', SH({ delVeh: 'IVECO', delDay: 'Mon', delWk: W0, delLoadedAt: '2026-11-30T07:00:00Z', ldBy: 'Dan', value: 400 })), // shipped + loaded
  O('WO-A5', SH({ delVeh: 'CRAFTER', delDay: 'Thu', delWk: WP, value: 500 })),      // past week not closed → stays
  O('WO-A6', { delVeh: 'VOLVO', delDay: 'Tue', delWk: W0, value: 600 }),             // live on van
  O('WO-A7', { value: 700 }),                                                        // live pool
  O('WO-A8', { step: S8, cienStep: S8, shipBack: { at: '2026-11-20T10:00:00Z', by: 'Mary', cs: S9 }, delVeh: 'IVECO', delDay: 'Tue', delWk: W0,
    delLoadedAt: '2026-12-01T07:00:00Z', delDispAt: '2026-12-01T08:00:00Z', delDelivAt: '2026-12-01T12:00:00Z', delDone: true, delivBy: 'Joe', value: 800 }), // E5, Cienapps back at 8
  O('WO-A9', { step: S9, cienStep: S8, shippedAt: '2026-12-01T10:00:00Z', shippedStep: S9, stepHand: { from: S8, to: S9, at: '2026-12-01T10:00:00Z', by: 'Op' },
    delVeh: 'ARTIC', delDay: 'Wed', delWk: W0, value: 900 }),                        // shipped BY HAND, on a van this week
  O('WO-A10', { cienHold: true, step: '12. ON HOLD / DELETE', cienStep: '12. ON HOLD / DELETE', value: 100 }),            // on hold → hidden
  O('WO-A11', { cienHold: true, step: '12. ON HOLD / DELETE', cienStep: '12. ON HOLD / DELETE', delVeh: 'ARTIC', delDay: 'Thu', delWk: W0, delLoadedAt: '2026-12-01T07:00:00Z', value: 110 }), // held + loaded → stays
  O('WO-A12', SH({ shippedAt: '2026-12-01T10:00:00Z', step: S11, cienStep: S11, shippedStep: S11, delVeh: 'RENAULT', delDay: 'Fri', delWk: W0, value: 1200 })), // 11, on van this week
  O('WO-A13', SH({ delVeh: 'RENAULT', delDay: 'Fri', delWk: W1, delRebook: null, value: 1300 })), // shipped, next week (for the "next Monday" check)
];
const DELX = [{ wo: 'JOB-H1', title: 'Spare doors', customer: 'Cairn', value: 50, manual: true, delVeh: 'VOLVO', delDay: 'Wed', delWk: W0, delDone: false, step: S9 }];
// re-pointed (Coder, Garry 4 Dec — shipped jobs NEVER show on Deliveries, no exceptions): A1 / A9 / A12 (shipped, on a van this week),
// A4 (shipped + loaded) and A5 (shipped, past unclosed week) are hidden now; the held + loaded A11 and the delivered-not-shipped A8 stay
const SHOWN_W0 = ['JOB-H1', 'WO-A11', 'WO-A6', 'WO-A8'];
const HIDDEN = ['WO-A1', 'WO-A2', 'WO-A3', 'WO-A4', 'WO-A5', 'WO-A9', 'WO-A10', 'WO-A12', 'WO-A13'];
const bookOf = o => [o.wo, !!o.delv, o.delVeh || '', o.delDay || '', o.delWk || ''].join(':');
(async () => {
  const browser = await H.chromium.launch();
  const row = { id: 'main', nid: 50, settings: { delx: DELX }, orders: rows() };
  const t = await H.open({ browser, now: '2026-12-02T10:00:00Z', row }); const p = t.page;
  const before = Object.fromEntries(row.orders.map(o => [o.wo, bookOf(o)]));

  // ---------- 1. what is shown, and every count equals the cards shown
  const r1 = await p.evaluate(async () => {
    showTab('d'); delTab = '0'; render(); await new Promise(r => setTimeout(r, 150));
    const out = { tabs: {} };
    const ids = [...document.querySelectorAll('[data-deltab]')].map(b => b.dataset.deltab);
    for (const tb of ids) {
      delTab = tb; render(); await new Promise(r => setTimeout(r, 60));
      const g = [...document.querySelectorAll('.del-grid [data-cell] .dchip')].map(c => c.dataset.dw), pl = [...document.querySelectorAll('#dpool .dchip')].map(c => c.dataset.dw);
      const n = +((document.querySelector('[data-deltab="' + tb + '"] .n') || {}).textContent || '').replace(/\D/g, '');
      // value / day row: sum of € under each day vs the values of the cards in that day's cells
      const totRow = [...document.querySelectorAll('.del-grid tr')].find(r => /Value \/ day/.test(r.textContent));
      const dayTxt = totRow ? [...totRow.querySelectorAll('td.dtot')].slice(1).map(td => +((td.textContent.match(/€([\d,]+)/) || [0, '0'])[1].replace(/,/g, ''))) : [];
      const dayCards = DEL_DAYS.map(d => [...document.querySelectorAll('.del-grid [data-cell$="|' + d + '|' + delTabWk(tb) + '"] .dchip')].reduce((a, c) => a + (+(findDel(c.dataset.dw) || {}).value || 0), 0));
      const wkTxt = totRow ? +((totRow.textContent.match(/Week: €([\d,]+)/) || [0, '0'])[1].replace(/,/g, '')) : null;
      out.tabs[tb] = { n, g: g.sort(), pl: pl.sort(), dayTxt, dayCards, wkTxt, wkCards: dayCards.reduce((a, b) => a + b, 0) };
    }
    delTab = '0'; render(); await new Promise(r => setTimeout(r, 60));
    out.badge = +document.getElementById('delcnt').textContent;
    out.badgeCards = delAll().filter(o => !o.delDone).length;
    out.all = delAll().map(o => o.wo).sort();
    return out;
  });
  const t0 = r1.tabs['0'] || {};
  rec('This week grid = held + loaded A11, delivered (not shipped) A8, live A6, hand job — no shipped job', JSON.stringify(t0.g) === JSON.stringify(SHOWN_W0), JSON.stringify(t0.g));
  rec('hidden jobs (pool shipped, next-week shipped, on hold) are in no tab and not in delAll', HIDDEN.every(w => !r1.all.includes(w) && !Object.values(r1.tabs).some(x => x.g.includes(w) || x.pl.includes(w))), JSON.stringify(r1.all));
  const tabBad = Object.entries(r1.tabs).filter(([k, x]) => x.n !== x.g.length + x.pl.length).map(([k, x]) => k + ':' + x.n + '≠' + (x.g.length + x.pl.length));
  rec('every week-tab count = the cards that tab shows (grid + pool)', tabBad.length === 0, tabBad.join(' ') + ' ' + JSON.stringify(Object.fromEntries(Object.entries(r1.tabs).map(([k, x]) => [k, x.n]))));
  const valBad = Object.entries(r1.tabs).filter(([k, x]) => k !== 'later' && x.dayTxt.length && (JSON.stringify(x.dayTxt) !== JSON.stringify(x.dayCards) || x.wkTxt !== x.wkCards)).map(([k, x]) => k + ' ' + JSON.stringify([x.dayTxt, x.dayCards, x.wkTxt, x.wkCards]));
  rec('Value / day and Week € = the values of the cards shown in those cells (hidden jobs not counted)', valBad.length === 0, valBad.join(' | '));
  rec('🚚 badge = cards shown not delivered', r1.badge === r1.badgeCards, r1.badge + ' vs ' + r1.badgeCards);
  rec('past unclosed week: its tab is still there (so it can be closed) but the shipped job A5 is not shown', !!r1.tabs['-1'] && !(r1.tabs['-1'].g || []).includes('WO-A5'), JSON.stringify(r1.tabs['-1']));

  // ---------- 2. prints / export / floor / driver: hidden jobs not listed, the stays-on-van shipped job IS
  const r2 = await p.evaluate(async W0 => {
    const out = {};
    window.__opened = []; printRunSheets(W0); out.run = (window.__opened.slice(-1)[0] || '');
    window.__opened = []; printPoster(W0); out.poster = (window.__opened.slice(-1)[0] || '');
    const files = []; const wf = XLSX.writeFile; XLSX.writeFile = (wb, n) => files.push(wb.SheetNames.map(s => XLSX.utils.sheet_to_csv(wb.Sheets[s])).join('\n')); exportDeliveries(W0);
    exportDeliveries(wkPlus(W0, 1)); exportSnapshot && (() => { try { exportSnapshot(); } catch (e) { files.push('ERR ' + e); } })(); XLSX.writeFile = wf;
    out.xl0 = files[0] || ''; out.xl1 = files[1] || ''; out.snap = files[2] || '';
    return out;
  }, W0);
  const inAll = (s, ws) => ws.filter(w => !new RegExp(w.replace(/[-]/g, '\\-') + '(?!\\d)').test(s));
  const leaks = (s, ws) => ws.filter(w => new RegExp(w.replace(/[-]/g, '\\-') + '(?!\\d)').test(s));
  rec('Run sheets Wk 49: live A6 listed, no shipped job (A1, A9, A12)', inAll(r2.run, ['WO-A6']).length === 0 && leaks(r2.run, ['WO-A1', 'WO-A9', 'WO-A12']).length === 0, 'missing ' + inAll(r2.run, ['WO-A6']) + ' leaked ' + leaks(r2.run, ['WO-A1', 'WO-A9', 'WO-A12']));
  rec('Run sheets: no hidden job', leaks(r2.run, HIDDEN).length === 0, leaks(r2.run, HIDDEN).join(','));
  rec('A3 poster: has A6, no shipped / hidden job', inAll(r2.poster, ['WO-A6']).length === 0 && leaks(r2.poster, HIDDEN).length === 0, 'missing ' + inAll(r2.poster, ['WO-A6']) + ' leaked ' + leaks(r2.poster, HIDDEN));
  rec('Export Delivery Plan (this week): has A6, no shipped / hidden job', inAll(r2.xl0, ['WO-A6']).length === 0 && leaks(r2.xl0, HIDDEN).length === 0, 'missing ' + inAll(r2.xl0, ['WO-A6']) + ' leaked ' + leaks(r2.xl0, HIDDEN));
  rec('Export Delivery Plan (next week): the shipped jobs booked there (A2, A13) are not in it', leaks(r2.xl1, ['WO-A2', 'WO-A13']).length === 0, leaks(r2.xl1, ['WO-A2', 'WO-A13']).join(','));
  rec('Snapshot export: no hidden job', !r2.snap || leaks(r2.snap, HIDDEN).length === 0, leaks(r2.snap, HIDDEN).join(','));

  const scr = await p.evaluate(async () => {
    const out = {}; const keep = ROLE;
    ROLE = 'floor'; ls.set('wpfPin_floor', '9000'); render(); await new Promise(r => setTimeout(r, 80)); out.floor = document.getElementById('app').textContent;
    ROLE = 'driver'; ls.set('wpfPin_driver', '9000'); ls.set('wpfDrvName', 'Dan'); ls.set('wpfDrvVeh', 'VOLVO'); ls.set('wpfDrvDay', 'Wed|2026-11-30'); render(); await new Promise(r => setTimeout(r, 80));
    out.drvWed = document.getElementById('app').textContent;
    ls.set('wpfDrvDay', 'Tue|2026-11-30'); render(); await new Promise(r => setTimeout(r, 80)); out.drvTue = document.getElementById('app').textContent;
    ls.set('wpfDrvDay', 'Mon|2026-12-07'); render(); await new Promise(r => setTimeout(r, 80)); out.drvNext = document.getElementById('app').textContent;
    ROLE = keep; render(); return out;
  });
  rec('Floor screen (today Wed / Thu): the hand job, not A9 (shipped by hand, on Artic Wed)', !/WO-A9/.test(scr.floor) && /JOB-H1/.test(scr.floor), scr.floor.slice(0, 300));
  rec('Floor screen: no hidden job', leaks(scr.floor, HIDDEN).length === 0, leaks(scr.floor, HIDDEN).join(','));
  // re-pointed (Tester round 1, F1 — Garry 11 Dec): the shipped A1 (booked Volvo Tue this week, shipped this week) STAYS on the
  // driver's run marked 📦 SHIPPED so he can tick it; the office surfaces above still never show it.
  rec('Driver run Volvo Tue: A6 + the shipped A1 marked 📦 SHIPPED (F1: stays on the driver\'s phone)', /WO-A1(?!\d)[\s\S]{0,40}📦 SHIPPED/.test(scr.drvTue) && /WO-A6/.test(scr.drvTue), scr.drvTue.slice(0, 300));
  rec('Driver run Volvo next Mon: the hidden shipped A2 is not there', !/WO-A2(?!\d)/.test(scr.drvNext), scr.drvNext.slice(0, 300));

  // ---------- 3. display rule never wipes data — in memory and in what is saved
  await p.evaluate(async () => { const o = DB.orders.find(x => x.wo === 'WO-A7'); o.notes = 'touch'; sched(); clearTimeout(saveT); await saveDB(); });
  await p.waitForTimeout(400);
  const saved = (t.server.row.orders || []);
  const after = Object.fromEntries(saved.map(o => [o.wo, bookOf(o)]));
  const changed = Object.keys(before).filter(w => before[w] !== after[w]);
  rec('saved row: delv / delVeh / delDay / delWk of every job unchanged by viewing + a save', changed.length === 0, changed.map(w => before[w] + ' → ' + after[w]).join(' | '));
  rec('nothing deleted: every order still saved, hand job still saved', saved.length === row.orders.length && (t.server.row.settings.delx || []).some(x => x.wo === 'JOB-H1'), saved.length + '/' + row.orders.length);

  // ---------- 4. Export Changes untouched by the display rule (A9 hand-set 9 while Cienapps 8 must still be listed)
  const ex = await p.evaluate(async () => { origStep['WO-A9'] = '8. PALLETED'; showTab('x'); await new Promise(r => setTimeout(r, 120)); const s = document.getElementById('app').textContent; showTab('d'); return s; });
  rec('Export Changes still lists the hand-shipped job A9 (Cienapps behind) even though it shows on Deliveries only until close', /WO-A9/.test(ex), ex.slice(0, 300));

  // ---------- 5. drag / Return a shipped job off its van this week → it disappears: logged, booking cleared, tag kept, user told the truth?
  const r5 = await p.evaluate(async () => {
    showTab('d'); delTab = '0'; render(); await new Promise(r => setTimeout(r, 80));
    const toasts = []; const tt = window.toast; window.toast = (m, e) => { toasts.push(String(m)); return tt(m, e); };
    placeJobs([findDel('WO-A1')], '', '');
    await new Promise(r => setTimeout(r, 80));
    const b = document.querySelector('.pod-ovl [data-why]'); if (b) b.click();
    await new Promise(r => setTimeout(r, 120));
    window.toast = tt;
    const o = DB.orders.find(x => x.wo === 'WO-A1');
    return { asked: !!b, delv: o.delv, veh: o.delVeh, day: o.delDay, wk: o.delWk || '', mv: (o.delMoves || []).length, log: (o.log || []).slice(-1)[0], on: delOnPage(o),
      pool: [...document.querySelectorAll('#dpool .dchip')].map(c => c.dataset.dw), toasts, shPill: '' };
  });
  rec('a shipped job is not on Deliveries, so it cannot be moved from there: nothing asked, nothing changed', !r5.asked && r5.mv === 0, JSON.stringify(r5.log));
  rec('…booking and tag kept (display rule only), off the page', r5.delv === true && r5.veh === 'VOLVO' && r5.day === 'Tue' && r5.on === false, JSON.stringify(r5));
  rec('…the user is told it LEFT Deliveries (shipped), not "returned to the pool" (it is not in the pool)', !r5.toasts.some(m => /returned to the pool/.test(m)) || r5.pool.includes('WO-A1'), JSON.stringify(r5.toasts) + ' pool=' + JSON.stringify(r5.pool));

  // drag the shipped A12 (step 11) onto NEXT week's van → vanishes now
  const r6 = await p.evaluate(async W1 => {
    placeJobs([findDel('WO-A12')], 'VOLVO', 'Mon', W1);
    await new Promise(r => setTimeout(r, 80)); const b = document.querySelector('.pod-ovl [data-why]'); if (b) b.click(); await new Promise(r => setTimeout(r, 120));
    document.querySelectorAll('.pod-ovl').forEach(x => x.remove());
    const o = DB.orders.find(x => x.wo === 'WO-A12');
    return { veh: o.delVeh, day: o.delDay, wk: o.delWk, on: delOnPage(o) };
  }, W1);
  rec('INFO shipped job (step 11) moved to next week\'s van: booked there but hidden at once (no warning that it will vanish)', true, JSON.stringify(r6));

  // ---------- 6. Close a PAST unclosed week holding a shipped job not ticked
  const r7 = await p.evaluate(async WP => {
    const seen = []; window.confirm = m => { seen.push(String(m)); return true; };
    closeWeek(WP); await new Promise(r => setTimeout(r, 1500));
    const ks = Object.keys(DB.delArchive || {}).sort(), a = DB.delArchive[ks[ks.length - 1]];
    const o = DB.orders.find(x => x.wo === 'WO-A5');
    window.confirm = () => true;
    return { seen, rows: a ? a.jobs.map(j => j.wo + ':' + (j.sh ? 'sh' : '-')) : [], w: a && a.w, o: { delv: o.delv, veh: o.delVeh, day: o.delDay, rb: o.delRebook || null, on: delOnPage(o), log: (o.log || []).slice(-1)[0] } };
  }, WP);
  rec('Close past Wk 48: confirm counts A5 as shipped — not ticked', r7.seen.length && /• 1 shipped in Cienapps/.test(r7.seen[0]) && /• 0 booked but not delivered/.test(r7.seen[0]), r7.seen[0]);
  rec('…archived for Wk 48 with sh:1; van/day cleared, tag kept, no rebook, hidden, logged', r7.w === WP && JSON.stringify(r7.rows) === '["WO-A5:sh"]' && r7.o.delv && !r7.o.veh && !r7.o.day && !r7.o.rb && !r7.o.on && /shipped in Cienapps, no driver tick/.test((r7.o.log || {}).what), JSON.stringify(r7));

  // ---------- 7. Close THIS week: A9 (shipped by hand), A12 moved away; A4 shipped + loaded stays; A8 E5 with Cienapps back at 8
  const r8 = await p.evaluate(async W0 => {
    const seen = []; window.confirm = m => { seen.push(String(m)); return true; };
    closeWeek(W0); await new Promise(r => setTimeout(r, 1500));
    const ks = Object.keys(DB.delArchive || {}).sort(), key = ks[ks.length - 1], a = DB.delArchive[key];
    const g = w => DB.orders.find(x => x.wo === w);
    const o4 = g('WO-A4'), o8 = g('WO-A8'), o9 = g('WO-A9'), o11 = g('WO-A11');
    const out = { seen, key, rows: a.jobs.map(j => j.wo + ':' + (j.sh ? 'sh' : '-') + ':' + (j.vAt ? 'D' : '-')).sort(),
      o4: { veh: o4.delVeh, day: o4.delDay, ld: !!o4.delLoadedAt, on: delOnPage(o4) },
      o11: { veh: o11.delVeh, day: o11.delDay, on: delOnPage(o11) },
      o8: { sb: o8.shipBack || null, sh: o8.shippedAt || '', done: o8.delDone, fin: woFinished(o8), board: boardOrders().includes(o8), plan: planOrders().includes(o8), log: (o8.log || []).slice(-1)[0] },
      o9: { delv: o9.delv, veh: o9.delVeh, day: o9.delDay, on: delOnPage(o9), backOk: delBackOk(o9) },
      hand: (DB.delx || []).find(x => x.wo === 'JOB-H1') };
    openDelArchive(key); await new Promise(r => setTimeout(r, 100));
    out.arcBtnA9 = !!document.querySelector('.pod-ovl [data-arcb]') && [...document.querySelectorAll('.pod-ovl tr')].some(r => /WO-A9/.test(r.textContent) && r.querySelector('[data-arcb]'));
    document.querySelectorAll('.pod-ovl').forEach(x => x.remove());
    window.confirm = () => true;
    return out;
  }, W0);
  rec('Close Wk 49: shipped + LOADED A4 (hidden) is filed, van cleared; held + loaded A11 stays on its van', r8.o4.veh === '' && !r8.o4.on && r8.o11.veh === 'ARTIC' && r8.o11.on, JSON.stringify([r8.o4, r8.o11]));
  rec('Close Wk 49: hand-shipped A9 filed "shipped — not ticked" (sh), hidden, tag kept', r8.rows.includes('WO-A9:sh:-') && r8.o9.delv && !r8.o9.on, JSON.stringify(r8.rows) + JSON.stringify(r8.o9));
  rec('E5 with Cienapps back at 8: shipBack cleared, still delivered / finished, logged', !r8.o8.sb && r8.o8.done === true && r8.o8.fin && /delivered again/.test((r8.o8.log || {}).what || ''), JSON.stringify(r8.o8));
  rec('INFO E5 with Cienapps at 8: back on the Capacity Board / week totals like any delivered job still at 8 (until an import says 9)', true, JSON.stringify({ board: r8.o8.board, plan: r8.o8.plan }));
  rec('E5 with Cienapps at 8: NOT put on the 📦 Shipped tab (shippedAt not invented)', !r8.o8.sh, r8.o8.sh);
  rec('hand job JOB-H1 delivered? no — booked but not delivered → back to To plan with rebook (old rule, untouched by E)', r8.hand && !r8.hand.delDay && r8.hand.delRebook && r8.hand.delRebook.nd, JSON.stringify(r8.hand));
  rec('INFO hand-shipped A9 (step 9 by hand, Cienapps 8) filed shipped — not ticked: "↩ Back to Deliveries" offered on its Past-weeks row?', true, JSON.stringify({ backOk: r8.o9.backOk, btn: r8.arcBtnA9 }));

  // ---------- 8. ↩ Back to Deliveries from a "shipped — not ticked" row of a Cienapps-9 job (A5, Wk 48)
  const r9 = await p.evaluate(async () => {
    const ks = Object.keys(DB.delArchive || {}).sort(), key = ks.find(k => DB.delArchive[k].w === '2026-11-23');
    openDelArchive(key); await new Promise(r => setTimeout(r, 100));
    const tr = [...document.querySelectorAll('.pod-ovl tr')].find(r => /WO-A5/.test(r.textContent));
    const b = tr && tr.querySelector('[data-arcb]'); const had = !!b;
    if (b) b.click(); await new Promise(r => setTimeout(r, 120));
    const pk = document.getElementById('pick-other'); if (pk) { pk.value = 'Tester'; document.getElementById('pick-ok').click(); await new Promise(r => setTimeout(r, 120)); }
    const w = document.querySelector('.pod-ovl [data-why]'); if (w) w.click(); await new Promise(r => setTimeout(r, 150));
    document.querySelectorAll('.pod-ovl').forEach(x => x.remove());
    showTab('d'); delTab = '0'; render(); await new Promise(r => setTimeout(r, 100));
    const o = DB.orders.find(x => x.wo === 'WO-A5');
    return { had, on: delOnPage(o), pool: [...document.querySelectorAll('#dpool .dchip')].map(c => c.dataset.dw), sb: !!o.shipBack, sh: !!o.shippedAt, rb: o.delRebook && o.delRebook.back, board: boardOrders().includes(o), j: DB.delArchive[key].jobs.find(j => j.wo === 'WO-A5').back || null };
  });
  rec('↩ Back to Deliveries on a "shipped — not ticked" row (Cienapps 9): button there, job back in To plan "brought back", on the board again, row marked back', r9.had && r9.on && r9.pool.includes('WO-A5') && r9.rb && r9.sb && !r9.sh && r9.board && !!r9.j, JSON.stringify(r9));

  // ---------- 9. hidden next-week shipped jobs come back next Monday (same data, clock at Mon 7 Dec)
  const snap = await p.evaluate(async () => { clearTimeout(saveT); await saveDB(); return true; });
  const t2 = await H.open({ browser, now: '2026-12-07T09:00:00Z', row: JSON.parse(JSON.stringify(t.server.row)) });
  const r10 = await t2.page.evaluate(async () => { showTab('d'); delTab = '0'; render(); await new Promise(r => setTimeout(r, 120));
    return { grid: [...document.querySelectorAll('.del-grid .dchip')].map(c => c.dataset.dw).sort() }; });
  rec('INFO next Monday: shipped jobs hidden last week because booked for "next week" (A2, A13, A12) reappear on the van with 📦', true, JSON.stringify(r10.grid));
  const back = ['WO-A2', 'WO-A13'].filter(w => r10.grid.includes(w));
  rec('a shipped job hidden from next week\'s plan does not pop back onto the van on Monday (planner never saw it while planning that week)', back.length === 0, 'reappeared: ' + back.join(','));
  await t2.close();

  const errs = (t.server.errors || []);
  rec('no page errors', errs.length === 0, errs.join(' | '));
  await t.close(); await browser.close();
  const f = res.filter(x => !x).length; console.log((f ? 'FAILED ' : 'ALL PASS ') + (res.length - f) + '/' + res.length); process.exit(f ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
