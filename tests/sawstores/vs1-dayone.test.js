// Tester round 1 (10 Dec 2026, feature/saw-stores-van-or-sent): DAY ONE with live-LIKE numbers (no live data read by this test —
// the counts below are the read-only facts given to the Tester for 10 Dec: 1,196 jobs; ~269 live cutting lists, 50 of them with every
// job shipped; 25 jobs booked on a van + day; 1 list sent; Saw / Stores barely used: 150 lines cut, 28 got out, all by Garry).
// The SPREAD of Garry's 150 cut / 28 got-out lines over lists is NOT known — assumed here (see SPREAD) and printed, so the
// Manager can redo the sum with the real spread. Fake Supabase only. Run: node tests/sawstores/vs1-dayone.test.js
const F = require('../stage3/fix3.js');
const { H } = F;
const res = []; const rec = (n, ok, d) => { res.push(ok); console.log((ok ? 'PASS ' : 'FAIL ') + n + (d ? '  -> ' + String(d).replace(/\s+/g, ' ').slice(0, 600) : '')); };
const info = (n, d) => console.log('INFO ' + n + (d ? '  -> ' + String(d).replace(/\s+/g, ' ').slice(0, 900) : ''));
const NOW = '2026-12-10T09:00:00Z'; // Thu 10 Dec 2026, week Mon 7 Dec
const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'];
// assumed spread of Garry's trial ticks: 150 cut lines over 12 lists (12-13 each), 28 got-out lines over 4 lists (7 each)
// of the 12 "cut" lists: 4 are all-shipped, 3 have a booked job, 5 are live and NOT booked; of the 4 "got out": 1 shipped, 1 booked, 2 live unbooked
const SPREAD = { cut: { shipped: 4, booked: 3, unbooked: 5 }, got: { shipped: 1, booked: 1, unbooked: 2 } };
(async () => {
  const browser = await H.chromium.launch();
  const row = F.v2Row(); row.orders = [];
  for (let i = 0; i < 1196; i++) {
    const x = { wo: 'WO-' + (5000 + i) + '-1', customer: 'Cust ' + (i % 40), title: 'House ' + i, dueDate: '2027-01-' + String(4 + (i % 20)).padStart(2, '0'), origDueDate: '2027-01-04', plannedWeek: '2027-01-04', step: '5. WORK ORDER PROCESSED', cienStep: '5. WORK ORDER PROCESSED' };
    if (i < 300) Object.assign(x, { step: '9. JOB SHIPPED', cienStep: '9. JOB SHIPPED', dueDate: '2026-11-20' });     // shipped history
    row.orders.push(H.order(x));
  }
  const W = i => row.orders[i].wo;
  // 269 live lists: 0..49 all-shipped (jobs 0..49), 50..268 live (jobs 300..518)
  const lists = [];
  for (let i = 0; i < 269; i++) lists.push({ id: 'D' + i, wos: [i < 50 ? W(i) : W(250 + i)] });
  // 25 booked jobs on lists D50..D74 (one per list), this week and next
  for (let k = 0; k < 25; k++) { const o = row.orders.find(x => x.wo === lists[50 + k].wos[0]); Object.assign(o, { step: '8. PALLETED', cienStep: '8. PALLETED', delv: true, delVeh: k % 2 ? 'VOLVO' : 'IVECO', delDay: DAYS[k % 5], delWk: k < 12 ? '2026-12-07' : '2026-12-14' }); }
  // 40 more jobs ticked for delivery but only in To plan (not booked)
  for (let k = 0; k < 40; k++) Object.assign(row.orders.find(x => x.wo === lists[100 + k].wos[0]), { delv: true });
  const S = F.makeServer(row);
  const cut = { status: 'cut', status_at: '2026-11-20T09:00:00.000Z', status_by: 'Garry' }, got = { status: 'got-out', status_at: '2026-11-20T09:00:00.000Z', status_by: 'Garry' };
  const pick = { cutShipped: [0, 1, 2, 3], cutBooked: [50, 51, 52], cutUnbooked: [200, 201, 202, 203, 204], gotShipped: [4], gotBooked: [53], gotUnbooked: [205, 206] };
  const isIn = (a, i) => a.includes(i);
  lists.forEach((l, i) => {
    const c = [...pick.cutShipped, ...pick.cutBooked, ...pick.cutUnbooked].includes(i), g = [...pick.gotShipped, ...pick.gotBooked, ...pick.gotUnbooked].includes(i);
    const lines = [];
    for (let n = 0; n < 13; n++) lines.push(['saw', 'Part ' + n, '1', 700, 500, 'MFC White', '', '', c ? cut : {}]);
    for (let n = 0; n < 7; n++) lines.push(['fit', 'Fit ' + n, '2', null, null, 'Blum hinge', '', '', g ? got : {}]);
    F.seedList(S, l.id, { wos: l.wos, name: 'List ' + l.id, lines, list: i === 150 ? { sent_at: '2026-12-01T08:00:00Z', locked: true } : {} });
  });
  const saw = await F.dev(browser, S, 'saw', { now: NOW });
  await saw.page.waitForFunction(() => lsCache().all.length >= 269, null, { timeout: 60000 }).catch(() => {});
  // (flake fix) the list rows can arrive before their line ticks: wait until the ticked lines of every seeded list are loaded
  // (each list's 20 lines present, and the 12 "cut" + 4 "got out" lists show as started) before counting — under c8 it
  // sometimes counted 26 instead of 31. Then wait for two equal counts in a row, so nothing is still arriving.
  const sawStarted = [...pick.cutShipped, ...pick.cutBooked, ...pick.cutUnbooked].map(i => 'D' + i), fitStarted = [...pick.gotShipped, ...pick.gotBooked, ...pick.gotUnbooked].map(i => 'D' + i);
  await saw.page.waitForFunction(({ a, b }) => { try { return a.every(id => { const l = lsList(id); return l && listStarted(l, 'saw'); }) && b.every(id => { const l = lsList(id); return l && listStarted(l, 'fit'); }); } catch (e) { return false; } }, { a: sawStarted, b: fitStarted }, { timeout: 60000 }).catch(() => info('ticks: timed out waiting for the line ticks to load'));
  { let last = -1; for (let i = 0; i < 40; i++) { const n = await saw.page.evaluate(() => lsCache().all.filter(l => !l.tpl && !l.archived && !listParked(l) && listBenchWhy(l, 'saw') && listBenchWhy(l, 'saw') !== 'fin').length); if (n === last) break; last = n; await new Promise(r => setTimeout(r, 250)); } }
  const r = await saw.page.evaluate(() => {
    const L = lsCache().all.filter(l => !l.tpl && !l.archived);
    const by = m => { const o = {}; L.forEach(l => { if (listParked(l)) return; const w = listBenchWhy(l, m); if (w && w !== 'fin') (o[w] = o[w] || []).push(l.id); }); return o; };
    const s = by('saw'), f = by('fit');
    wlShowUpcoming = true; wlShowDone = false; render(); const sawCards = document.querySelectorAll('[data-wldone]').length; wlShowUpcoming = false; render();
    const oldMain = L.filter(l => !listParked(l) && !listShipOff(l)).length; // what main (PR #28) shows: every list not shipped
    return { total: L.length, sawN: Object.values(s).flat().length, fitN: Object.values(f).flat().length, s: Object.fromEntries(Object.entries(s).map(([k, v]) => [k, v.length + ' ' + v.slice(0, 8).join(' ')])), f: Object.fromEntries(Object.entries(f).map(([k, v]) => [k, v.length + ' ' + v.slice(0, 8).join(' ')])), sawCards, oldMain };
  });
  info('day one: lists in the fixture', r.total);
  info('day one: main (PR #28) shows on the saw', r.oldMain);
  info('day one: SAW sees ' + r.sawN + ' lists, by reason', JSON.stringify(r.s));
  info('day one: STORES sees ' + r.fitN + ' lists, by reason', JSON.stringify(r.f));
  rec('day one: saw = 25 booked + 1 sent + 5 lists Garry cut on live UNBOOKED jobs (started) = 31', r.sawN === 31, r.sawN);
  rec('day one: stores = 25 booked + 1 sent + 2 lists Garry got out on live UNBOOKED jobs = 28', r.fitN === 28, r.fitN);
  rec('day one: none of the 50 all-shipped lists is on either page (even the 5 Garry ticked)', !JSON.stringify(r.s).match(/\bD([0-9]|[1-4][0-9])\b/) && !JSON.stringify(r.f).match(/\bD([0-9]|[1-4][0-9])\b/));
  info('day one: saw cards on screen (TO DO + work ahead, DONE excluded)', r.sawCards);
  rec('no page errors', !(S.errors || []).length, (S.errors || []).join(' | '));
  await saw.close(); await browser.close();
  const f = res.filter(x => !x).length; console.log((res.length - f) + ' passed, ' + f + ' failed'); process.exit(f ? 1 : 0);
})().catch(e => { console.error('FAIL crashed', e); process.exit(1); });
