// Tester round 1 on E/F (1 Dec 2026), Coder fixes: rule 1 — a shipped job stays on its van only when the booking's week is not later
// than the week it shipped; a later booking never shows (not even when that week arrives) and Close week of that week files it
// "shipped — not ticked"; booking a shipped job onto a later van is refused. Also: Return to pool of a shipped job says it left
// Deliveries; 📦 mark on the driver run and floor screen; step-by-hand confirm says which applies; ↩ Back to Deliveries for a job
// shipped by hand (Cienapps still 8); Shipped pill "Off Deliveries". Fake Supabase only.
// Run: node tests/deliveries/e3-ship-rule1.test.js
const H = require('../harness');
const res = []; const rec = (n, ok, d) => { res.push(ok); console.log((ok ? 'PASS ' : 'FAIL ') + n + (d ? '  -> ' + String(d).replace(/\s+/g, ' ').slice(0, 600) : '')); };
const S8 = '8. PALLETED', S9 = '9. JOB SHIPPED';
const W0 = '2026-11-30', W1 = '2026-12-07';
const O = (wo, x) => H.order(Object.assign({ wo, dueDate: '2026-12-02', origDueDate: '2026-12-02', plannedWeek: W0, step: S8, cienStep: S8, delv: true, customer: 'ASPECT', title: 'House ' + wo, value: 1000, floor: '1', unit: '2' }, x));
const SH = (at, x) => Object.assign({ step: S9, cienStep: S9, shippedAt: at, shippedStep: S9 }, x);
(async () => {
  const browser = await H.chromium.launch();
  const row = { id: 'main', nid: 9, settings: {}, orders: [
    O('WO-B1', SH('2026-12-01T10:00:00Z', { delVeh: 'VOLVO', delDay: 'Wed', delWk: W0 })),   // shipped this week, booked this week → stays
    O('WO-B2', SH('2026-11-27T10:00:00Z', { delVeh: 'VOLVO', delDay: 'Thu', delWk: W0 })),   // shipped LAST week, booked this week → hidden
    O('WO-B3', SH('2026-12-01T10:00:00Z', { delVeh: 'ARTIC', delDay: 'Mon', delWk: W1 })),   // booked next week → hidden now and next week
    O('WO-B4', { step: S9, cienStep: S8, shippedAt: '2026-12-01T09:00:00Z', shippedStep: S9, stepHand: { from: S8, to: S9, at: '2026-12-01T09:00:00Z', by: 'Op' } }), // shipped by hand, pool
    O('WO-B5', {}),
    O('WO-B6', { delVeh: 'IVECO', delDay: 'Fri', delWk: W0 }),
  ] };
  const t = await H.open({ browser, now: '2026-12-02T10:00:00Z', row }); const p = t.page;
  const r1 = await p.evaluate(async () => {
    showTab('d'); delTab = '0'; render(); await new Promise(r => setTimeout(r, 120));
    const g = w => DB.orders.find(o => o.wo === w);
    return { all: delAll().map(o => o.wo).sort(), b4back: delBackOk(g('WO-B4')) };
  });
  rec('rule 1: shipped this week + booked this week stays; shipped last week + booked this week and booked next week are hidden', JSON.stringify(r1.all) === JSON.stringify(['WO-B1', 'WO-B5', 'WO-B6']), JSON.stringify(r1.all));
  rec('↩ Back to Deliveries offered for a job shipped by hand (Cienapps still 8)', r1.b4back === true);
  // booking a shipped job onto next week's van → refused
  const r2 = await p.evaluate(async W1 => {
    const ts = []; const t0 = window.toast; window.toast = (m) => ts.push(String(m));
    placeJobs([findDel('WO-B1')], 'IVECO', 'Mon', W1); await new Promise(r => setTimeout(r, 200));
    window.toast = t0; const o = DB.orders.find(x => x.wo === 'WO-B1'); return { ts, veh: o.delVeh, day: o.delDay, wk: o.delWk };
  }, W1);
  rec('booking a shipped job onto a later van is refused with the Shipped-tab hint, booking unchanged', r2.ts.some(m => /WO-B1 is shipped — use ↩ Back to Deliveries on the Shipped tab first/.test(m)) && r2.veh === 'VOLVO' && r2.day === 'Wed' && r2.wk === W0, JSON.stringify(r2));
  // driver run + floor screen show the mark (driver: Volvo Wed; floor: today Wed)
  const r3 = await p.evaluate(async () => {
    const d = document.createElement('div'); renderFloor(d); const floor = d.innerText;
    return { floor: /WO-B1[\s\S]*📦 SHIPPED/.test(floor) };
  });
  rec('floor screen: 📦 SHIPPED on the shipped-not-ticked job', r3.floor);
  const html = await p.evaluate(() => { const o = DB.orders.find(x => x.wo === 'WO-B1'); return delShipNT(o) ? 'y' : 'n'; });
  rec('driver run uses the same mark (delShipNT on the job)', html === 'y' && /📦 SHIPPED in Cienapps — tick it if it is on the van/.test(require('fs').readFileSync(require('path').join(__dirname, '../../index.html'), 'utf8')));
  // step-by-hand confirm wording
  const r4 = await p.evaluate(async () => {
    const seen = []; window.confirm = m => { seen.push(String(m)); return false; };
    stepShipHand(DB.orders.find(x => x.wo === 'WO-B6'), '9. JOB SHIPPED'); stepShipHand(DB.orders.find(x => x.wo === 'WO-B5'), '9. JOB SHIPPED');
    return seen;
  });
  rec('step-by-hand confirm: on a van this week → "stays on Iveco Fri … until the week is closed"; pool → "leaves 🚚 Deliveries now"', /stays on Iveco Fri 4 Dec on 🚚 Deliveries until the week is closed/.test(r4[0]) && /it leaves 🚚 Deliveries now/.test(r4[1]), JSON.stringify(r4));
  // Return to pool of the shipped job → "left Deliveries" toast, not "returned to the pool"
  const r5 = await p.evaluate(async () => {
    const ts = []; const t0 = window.toast; window.toast = (m) => ts.push(String(m));
    placeJobs([findDel('WO-B1')], '', ''); await new Promise(r => setTimeout(r, 150));
    if (document.getElementById('pick-other')) { document.getElementById('pick-other').value = 'Ann'; document.getElementById('pick-ok').click(); }
    await new Promise(r => setTimeout(r, 150));
    const w = document.querySelector('.pod-ovl [data-why]'); if (w) { w.click(); await new Promise(r => setTimeout(r, 200)); }
    window.toast = t0; const o = DB.orders.find(x => x.wo === 'WO-B1');
    return { ts, day: o.delDay, delv: o.delv, on: delOnPage(o) };
  });
  rec('Return to pool of a shipped job: told it left 🚚 Deliveries (📦 Shipped tab), tag kept, off the page', r5.ts.some(m => /WO-B1 left 🚚 Deliveries — shipped/.test(m)) && !r5.ts.some(m => /returned to the pool/.test(m)) && r5.day === '' && r5.delv && !r5.on, JSON.stringify(r5));
  // Shipped tab pill
  const pill = await p.evaluate(async () => { showTab('h'); await new Promise(r => setTimeout(r, 100)); const b = document.querySelector('[data-shc="WO-B3"]'); return b ? b.closest('.sh-card').querySelector('.sh-pill').textContent : ''; });
  rec('Shipped tab pill for a hidden tagged job: "Off Deliveries"', /Off Deliveries/.test(pill), pill);
  await p.evaluate(async () => { clearTimeout(saveT); await saveDB(); });
  // next week: WO-B3 (booked Wk 50, shipped Wk 49) still hidden; Close Wk 50 files it shipped — not ticked
  const t2 = await H.open({ browser, now: '2026-12-09T09:00:00Z', row: JSON.parse(JSON.stringify(t.server.row)) }); const q = t2.page;
  const r6 = await q.evaluate(async W1 => {
    showTab('d'); delTab = '0'; render(); await new Promise(r => setTimeout(r, 120));
    const grid = [...document.querySelectorAll('.del-grid .dchip')].map(c => c.dataset.dw);
    const btn = !!document.getElementById('btn-delreset'), jobs = closeWeekJobs(W1).map(o => o.wo);
    const seen = []; window.confirm = m => { seen.push(String(m)); return true; };
    closeWeek(W1); await new Promise(r => setTimeout(r, 150));
    return { grid, btn, jobs, seen };
  }, W1);
  if (await q.$('#pick-other')) { await q.fill('#pick-other', 'Bob'); await q.click('#pick-ok'); }
  await q.waitForTimeout(1200);
  const r7 = await q.evaluate(() => { const o = DB.orders.find(x => x.wo === 'WO-B3'); const ks = Object.keys(DB.delArchive || {}).sort(), a = ks.length && DB.delArchive[ks[ks.length - 1]];
    return { veh: o.delVeh, day: o.delDay, delv: o.delv, row: a ? a.jobs.map(j => j.wo + ':' + (j.sh ? 'sh' : '-')) : [] }; });
  rec('next week: the job booked after it shipped does not appear on the van', !r6.grid.includes('WO-B3'), JSON.stringify(r6.grid));
  rec('Close Wk 50 counts it as shipped — not ticked', r6.jobs.includes('WO-B3') && r6.btn && /• 1 shipped in Cienapps, no driver tick/.test(r6.seen[0] || ''), JSON.stringify({ jobs: r6.jobs, btn: r6.btn }));
  rec('…filed sh:1, van and day cleared, tag kept', JSON.stringify(r7.row) === '["WO-B3:sh"]' && r7.veh === '' && r7.day === '' && r7.delv === true, JSON.stringify(r7));
  const errs = [...(t.server.errors || []), ...(t2.server.errors || [])];
  rec('no page errors', errs.length === 0, errs.join(' | '));
  await t2.close(); await t.close(); await browser.close();
  const f = res.filter(x => !x).length; console.log((f ? 'FAILED ' : 'ALL PASS ') + (res.length - f) + '/' + res.length); process.exit(f ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
