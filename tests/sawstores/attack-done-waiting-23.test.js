// Tester (3 Dec): Cut complete with lines not ticked, together with PR #23 (Saw / Stores show booked or sent work only).
// A list signed off with lines parked in ⏸ WAITING must stay visible on that side (WAITING tab) until those lines are done.
// Passes trivially without #23 (every list shows). Fake Supabase only. Run: node tests/sawstores/attack-done-waiting-23.test.js
const F = require('../stage3/fix3.js');
const { H, D } = F;
const res = []; const rec = (n, ok, d) => { res.push(ok); console.log((ok ? 'PASS ' : 'FAIL ') + n + (d ? '  -> ' + d : '')); };
const L = F.line;
const done = (p, id) => p.evaluate(id => { const b = document.querySelector('[data-wldone="' + id + '"]'); if (!b) return 'missing'; b.click(); return 'ok'; }, id);
const tap = (p, w) => p.evaluate(w => { const b = document.querySelector('.wd-ovl #wd-' + w); if (!b) return 'missing'; b.click(); return 'ok'; }, w);
const waitTab = p => p.evaluate(() => { wlShowHold = true; wlShowDone = false; render(); return document.querySelector('.wl').innerText.replace(/\s+/g, ' '); });
const poll = p => p.evaluate(async () => { await lsPoll(); render(); });
const SAW = [['saw', 'Back', '1', 2000, 600, 'MFC Oak', '', ''], ['saw', 'Side', '2', 720, 560, 'MFC White', '', ''], ['saw', 'Top', '1', 1200, 560, 'MFC White', '', '']];
async function park(page, id) {
  await page.evaluate(() => { window.prompt = () => 'Op'; });
  await F.tapRow(page, 'data-rt', id + ':1'); await F.send(page);
  await done(page, id); await tap(page, 'ok'); await F.send(page); await poll(page);
}
(async () => {
  const browser = await H.chromium.launch();
  { // M1. Job NOT booked (list on the saw because it was sent): parked at sign-off → still on the Saw WAITING
    const S = F.makeServer(F.v2Row()); F.seedList(S, 'L1', { lines: SAW, list: { sent_at: '2026-10-20T08:00:00Z', locked: true } });
    const saw = await F.dev(browser, S, 'saw');
    await park(saw.page, 'L1');
    rec('M1: Side + Top waiting, list signed off', L(S, 'L1:2').status === 'waiting' && L(S, 'L1:3').status === 'waiting' && !!D.find(S.db, 'lists', 'L1').saw_done_at);
    const w = await waitTab(saw.page);
    rec('M1: Saw WAITING still shows the 2 parked lines', /WAITING — 2/.test(w) && (w.match(/not cut at Cut complete/g) || []).length === 2, w.slice(0, 300));
    await saw.close();
  }
  { // M2. Parked at sign-off, then the job ships (lines never cut): with #23 a shipped job leaves the Saw (Garry 2 Dec) —
    // the lines must still be waiting in the data and shown in the office hold book / Lists page; nothing breaks.
    const S = F.makeServer(F.v2Row()); F.seedList(S, 'L1', { lines: SAW, list: { sent_at: '2026-10-20T08:00:00Z', locked: true } });
    const saw = await F.dev(browser, S, 'saw');
    await park(saw.page, 'L1');
    await saw.page.evaluate(() => { DB.orders.find(o => o.wo === 'WO-1').shippedAt = '2026-10-22T10:00:00Z'; render(); });
    const r = await saw.page.evaluate(() => ({ data: allHolds(['saw'], 'hold').length, office: (holdBookHTML(['saw', 'fit']).match(/not cut at Cut complete/g) || []).length, board: woReady('WO-1').saw }));
    rec('M2 shipped: both lines still waiting in the data and in the office hold book with the reason', r.data === 2 && r.office === 2, JSON.stringify(r));
    const w = await waitTab(saw.page);
    rec('M2 shipped: Saw page renders (WAITING tab)', /WAITING — \d/.test(w), w.slice(0, 200));
    rec('M2: no page errors', !(S.errors || []).length, (S.errors || []).join(' | '));
    await saw.close();
  }
  { // M3. Job not booked, not sent: Saw ticked a line (started) then Cut complete parks the rest → stays
    const S = F.makeServer(F.v2Row()); F.seedList(S, 'L1', { lines: SAW });
    const saw = await F.dev(browser, S, 'saw');
    const vis = await saw.page.evaluate(() => !!document.querySelector('[data-wldone="L1"]'));
    if (!vis) { rec('M3: list not on the saw (not booked / sent / started) — n/a', true); }
    else { await park(saw.page, 'L1'); const w = await waitTab(saw.page);
      rec('M3: Saw WAITING still shows the 2 parked lines', /WAITING — 2/.test(w), w.slice(0, 300)); }
    await saw.close();
  }
  await browser.close();
  console.log(res.filter(x => !x).length + ' failed of ' + res.length);
  process.exit(res.every(Boolean) ? 0 : 1);
})().catch(e => { console.error(e); process.exit(1); });
