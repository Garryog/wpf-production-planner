// E (Garry 30 Nov 2026: "completed and shipped jobs cannot appear on the deliveries pages… they are clogging the deliveries page").
// A finished job (shipped / installed / invoiced — woFinished) that is not loaded / on the road / delivered is hidden from
// 🚚 Deliveries (display only: its tag, van and day are kept). Exception: on a van THIS week (or an earlier unclosed week) — it
// stays, marked 📦 SHIPPED, until 🔒 Close week files it in 📚 Past weeks as "shipped — not ticked" (not back to To plan).
// E5: a job brought back from Shipped (shipBack), delivered again, then its week closed, goes back to the 📦 Shipped tab — it no
// longer comes back to the Capacity Board. Fake Supabase only.
// Run: node tests/deliveries/e1-shipped-off.test.js
const H = require('../harness');
const res = []; const rec = (n, ok, d) => { res.push(ok); console.log((ok ? 'PASS ' : 'FAIL ') + n + (d ? '  -> ' + String(d).replace(/\s+/g, ' ').slice(0, 600) : '')); };
const S9 = '9. JOB SHIPPED', S11 = '11. COMPLETED AND INVOICED';
const W0 = '2026-11-30', W1 = '2026-12-07', WP = '2026-11-23';
const O = (wo, x) => H.order(Object.assign({ wo, dueDate: '2026-12-02', origDueDate: '2026-12-02', plannedWeek: W0, step: '8. PALLETED', delv: true, customer: 'ASPECT', title: 'House ' + wo, value: 1000 }, x));
const SH = (x) => Object.assign({ step: S9, cienStep: S9, shippedAt: '2026-11-28T10:00:00Z', shippedStep: S9 }, x);
(async () => {
  const browser = await H.chromium.launch();
  const row = { id: 'main', nid: 9, settings: { delx: [{ wo: 'JOB-M1', title: 'Spare doors', customer: 'Cairn', value: 50, manual: true, delVeh: '', delDay: '', delDone: false }] }, orders: [
    O('WO-3001-1', SH({})),                                                          // shipped, pool → hidden
    O('WO-3002-1', SH({ step: S11, cienStep: S11, shippedStep: S11, dueDate: '2027-02-01', plannedWeek: '' })), // shipped 11, Later → hidden
    O('WO-3003-1', SH({ shippedAt: '2026-12-01T10:00:00Z', delVeh: 'VOLVO', delDay: 'Tue', delWk: W0 })),             // shipped, on a van this week, no tick → stays + 📦
    O('WO-3004-1', SH({ delVeh: 'ARTIC', delDay: 'Mon', delWk: W1 })),             // shipped, booked NEXT week → hidden, booking kept
    O('WO-3005-1', SH({ delVeh: 'IVECO', delDay: 'Mon', delWk: W0, delLoadedAt: '2026-11-30T07:00:00Z', ldBy: 'Dan' })), // loaded → stays
    O('WO-3006-1', {}),                                                                // live job in the pool → shown
    O('WO-3007-1', { step: S9 }),                                                      // Cienapps 9, no shippedAt yet → hidden (woFinished)
    O('WO-3008-1', { step: S9, cienStep: S9, shipBack: { at: '2026-11-20T10:00:00Z', by: 'Mary', cs: S9 }, delVeh: 'IVECO', delDay: 'Tue', delWk: W0,
      delLoadedAt: '2026-12-01T07:00:00Z', delDispAt: '2026-12-01T08:00:00Z', delDelivAt: '2026-12-01T12:00:00Z', delDone: true, delivBy: 'Joe' }), // brought back, delivered again
    O('WO-3009-1', { cienHold: true, step: '12. ON HOLD / DELETE' }),                  // on hold → hidden (old rule)
    O('P-1001', SH({})),                                                               // P-number, shipped → hidden
    O('WO-3010-1', SH({ delVeh: 'CRAFTER', delDay: 'Thu', delWk: WP })),             // shipped, past week not closed → stays
  ] };
  const t = await H.open({ browser, now: '2026-12-02T10:00:00Z', row }); const p = t.page;
  const r1 = await p.evaluate(async () => {
    showTab('d'); delTab = '0'; render(); await new Promise(r => setTimeout(r, 150));
    const g = w => DB.orders.find(o => o.wo === w);
    const chips = sel => [...document.querySelectorAll(sel)].map(c => c.dataset.dw);
    const c3 = document.querySelector('.del-grid .dchip[data-dw="WO-3003-1"]'), c5 = document.querySelector('.del-grid .dchip[data-dw="WO-3005-1"]');
    const out = {
      all: delAll().map(o => o.wo).sort(), badge: document.getElementById('delcnt').textContent,
      pool: chips('#dpool .dchip').sort(), grid: chips('.del-grid .dchip').sort(),
      // F: on a van the mark is in the one-line card's ⚠ (hover text) and in the full card (⋯ window = dchip)
      // re-pointed (G, 3 Dec): on the one-line van row the mark is the status button's 📦 and the red ⋯ hover text
      ship3: c3 ? c3.querySelector('[data-dd]').textContent === '📦' && /📦 Shipped/.test((c3.querySelector('.dv-more.warn') || {}).title || '') && /📦 SHIPPED/.test(dchip(g('WO-3003-1'))) : null,
      ship5: c5 ? c5.querySelector('[data-dd]').textContent === '📦' || /📦 Shipped/.test((c5.querySelector('.dv-more') || {}).title || '') || /📦 SHIPPED/.test(dchip(g('WO-3005-1'))) : null,
      data: ['WO-3001-1', 'WO-3004-1', 'WO-3007-1', 'P-1001'].map(w => { const o = g(w); return w + ':' + o.delv + ':' + (o.delVeh || '') + ':' + (o.delDay || '') + ':' + (o.delWk || ''); }),
      onPage: ['WO-3001-1', 'WO-3003-1', 'WO-3004-1', 'JOB-M1'].map(w => w + '=' + delOnPage(findDel(w))),
      tab1: (document.querySelector('[data-deltab="1"] .n') || {}).textContent,
    };
    holdUntag(g('WO-3001-1')); out.afterHoldUntag = g('WO-3001-1').delv; // the import's on-hold step never untags a shipped job
    delTab = 'later'; render(); await new Promise(r => setTimeout(r, 80)); out.later = chips('#dpool .dchip');
    delTab = '1'; render(); await new Promise(r => setTimeout(r, 80)); out.next = chips('.del-grid .dchip');
    delTab = '-1'; render(); await new Promise(r => setTimeout(r, 80)); out.past = chips('.del-grid .dchip');
    showTab('h'); await new Promise(r => setTimeout(r, 120));
    const pill = w => { const b = document.querySelector('[data-shc="' + w + '"],[data-shu="' + w + '"]'); const c = b && b.closest('.sh-card'); return c ? c.querySelector('.sh-pill').textContent : ''; };
    out.pill1 = pill('WO-3001-1'); out.pill3 = pill('WO-3003-1');
    out.back1 = !!document.querySelector('[data-shd="WO-3001-1"]');
    return out;
  });
  // re-pointed (Garry 4 Dec — shipped jobs NEVER show on Deliveries, no exceptions): on a van this week, loaded, past unclosed week are hidden too
  rec('delAll: every shipped job is gone (pool, Later, next week, this week on a van, loaded, past unclosed week); live, delivered-again (brought back) and hand job stay',
    JSON.stringify(r1.all) === JSON.stringify(['JOB-M1', 'WO-3006-1', 'WO-3008-1']), JSON.stringify(r1.all));
  rec('🚚 badge counts only what is shown and not delivered (2)', r1.badge === '2', r1.badge);
  rec('This week pool: the live job and the hand job only', JSON.stringify(r1.pool) === JSON.stringify(['JOB-M1', 'WO-3006-1']), JSON.stringify(r1.pool));
  rec('This week grid: only the delivered (not shipped) job stays on its van; shipped-not-ticked and shipped+loaded are gone', JSON.stringify(r1.grid) === JSON.stringify(['WO-3008-1']), JSON.stringify(r1.grid));
  rec('no 📦 SHIPPED card left on a van (no exception any more)', r1.ship3 === null && r1.ship5 === null, JSON.stringify([r1.ship3, r1.ship5]));
  rec('display rule only: tag, van, day and week kept on the hidden jobs', JSON.stringify(r1.data) === JSON.stringify(['WO-3001-1:true:::', 'WO-3004-1:true:ARTIC:Mon:' + W1, 'WO-3007-1:true:::', 'P-1001:true:::']), JSON.stringify(r1.data));
  rec('delOnPage follows (hidden = not on the page; hand job always)', JSON.stringify(r1.onPage) === JSON.stringify(['WO-3001-1=false', 'WO-3003-1=false', 'WO-3004-1=false', 'JOB-M1=true']), JSON.stringify(r1.onPage));
  rec('holdUntag (import, on hold) leaves a shipped job\'s tag alone', r1.afterHoldUntag === true);
  rec('Later tab: the shipped step-11 job is not there', !r1.later.includes('WO-3002-1'), JSON.stringify(r1.later));
  rec('Next week: the shipped job booked there is not on the grid; tab count excludes it', !r1.next.includes('WO-3004-1') && r1.tab1 === '(0)', JSON.stringify(r1.next) + ' ' + r1.tab1);
  rec('Past unclosed week: the shipped job is not on its van either', !r1.past.includes('WO-3010-1'), JSON.stringify(r1.past));
  // re-pointed (Tester round 1, F1 — Garry 11 Dec "stay on drivers phone"): a shipped job still booked on a van + day is on the
  // DRIVER's run, so its Shipped card says "🚚 On the driver's run — <van · day>"; the pool one still says "Off Deliveries".
  rec('📦 Shipped tab pill: "Off Deliveries" for the pool job; "🚚 On the driver\'s run — Volvo …" for the one booked on a van (F1)', /Off Deliveries/.test(r1.pill1) && /On the driver's run — Volvo/.test(r1.pill3), r1.pill1 + ' | ' + r1.pill3);
  rec('📦 Shipped tab: "↩ Back to Deliveries" offered on a hidden step-9 job', r1.back1 === true);

  // ---- Close This week
  const r2 = await p.evaluate(async W0 => {
    showTab('d'); delTab = '0'; render(); await new Promise(r => setTimeout(r, 100));
    const seen = []; window.confirm = m => { seen.push(String(m)); return true; };
    closeWeek(W0); await new Promise(r => setTimeout(r, 150));
    return { seen };
  }, W0);
  const NAME = async n => { if (await p.$('#pick-other')) { await p.fill('#pick-other', n); await p.click('#pick-ok'); await p.waitForTimeout(120); } };
  await NAME('Bob'); await p.waitForTimeout(1200);
  rec('Close week confirm has its own line for shipped — not ticked (2: on a van, and loaded — both hidden, still filed)', r2.seen.length && /• 2 shipped in Cienapps, no driver tick — filed in 📚 Past weeks as "shipped — not ticked"/.test(r2.seen[0]) && /• 0 booked but not delivered/.test(r2.seen[0]), r2.seen[0]);
  const r3 = await p.evaluate(async () => {
    const g = w => DB.orders.find(o => o.wo === w);
    const ks = Object.keys(DB.delArchive || {}).sort(), a = DB.delArchive[ks[ks.length - 1]];
    const o3 = g('WO-3003-1'), o8 = g('WO-3008-1'), o5 = g('WO-3005-1');
    const out = {
      rows: a.jobs.map(j => j.wo + ':' + (j.sh ? 'sh' : '-') + ':' + (j.vAt ? 'D' : '-')).sort(),
      o3: { delv: o3.delv, veh: o3.delVeh, day: o3.delDay, rb: o3.delRebook || null, done: o3.delDone || false, log: (o3.log || []).slice(-1)[0], on: delOnPage(o3) },
      o5: { veh: o5.delVeh, day: o5.delDay, ld: !!o5.delLoadedAt },
      o8: { sb: o8.shipBack || null, sh: o8.shippedAt || '', st: o8.shippedStep || '', done: o8.delDone, fin: woFinished(o8), plan: planOrders().includes(o8), board: boardOrders().includes(o8), log: (o8.log || []).map(l => l.what) },
    };
    showTab('h'); await new Promise(r => setTimeout(r, 120));
    out.shCard8 = !!document.querySelector('[data-shc="WO-3008-1"],[data-shu="WO-3008-1"]');
    showTab('d'); delTab = '0'; render(); await new Promise(r => setTimeout(r, 100));
    out.pool = [...document.querySelectorAll('#dpool .dchip')].map(c => c.dataset.dw).sort();
    openDelArchive(ks[ks.length - 1]); await new Promise(r => setTimeout(r, 100));
    const tr = [...document.querySelectorAll('.pod-ovl tr')].find(r => r.children[2] && r.children[2].textContent === 'WO-3003-1');
    out.pastRow = tr ? tr.innerText.replace(/\s+/g, ' ') : '';
    const files = []; XLSX.writeFile = (wb, n) => files.push(XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], { header: 1 }).map(r => r.join('/')).join(';'));
    document.querySelector('.pod-ovl [data-arcx="' + ks[ks.length - 1] + '"]').click(); out.xl = files[0] || '';
    document.querySelector('.pod-ovl').remove();
    return out;
  });
  rec('archive: hidden WO-3003-1 and hidden shipped+loaded WO-3005-1 filed with sh:1, WO-3008-1 delivered', JSON.stringify(r3.rows) === JSON.stringify(['WO-3003-1:sh:-', 'WO-3005-1:sh:-', 'WO-3008-1:-:D']), JSON.stringify(r3.rows));
  rec('WO-3003-1: van and day cleared, tag kept, NOT marked rebook, not delivered, now hidden', r3.o3.delv === true && r3.o3.veh === '' && r3.o3.day === '' && !r3.o3.rb && !r3.o3.done && r3.o3.on === false, JSON.stringify(r3.o3));
  rec('…logged "Week closed — shipped in Cienapps, no driver tick" with the name', r3.o3.log && /^Week closed — shipped in Cienapps, no driver tick \(was Volvo Tue/.test(r3.o3.log.what) && r3.o3.log.by === 'Tester', JSON.stringify(r3.o3.log));
  rec('To plan does not get it back', !r3.pool.includes('WO-3003-1'), JSON.stringify(r3.pool));
  rec('shipped + loaded job: filed with the week, van and day cleared (nothing left dangling)', r3.o5.veh === '' && r3.o5.day === '', JSON.stringify(r3.o5));
  rec('📚 Past weeks row says "shipped — not ticked"', /shipped — not ticked/.test(r3.pastRow), r3.pastRow);
  rec('…and the week export says it in the Delivered column', /WO-3003-1\/[^;]*shipped — not ticked/.test(r3.xl), r3.xl.slice(0, 400));
  rec('E5: brought back + delivered again + week closed → shipBack cleared, back on Shipped (shippedAt, step 9), still delivered', !r3.o8.sb && !!r3.o8.sh && r3.o8.st === S9 && r3.o8.done === true && r3.o8.fin === true, JSON.stringify(r3.o8));
  rec('E5: …off the Capacity Board and out of the week totals', r3.o8.plan === false && r3.o8.board === false, JSON.stringify(r3.o8));
  rec('E5: …logged "delivered again — back to Shipped"', r3.o8.log.some(l => /Week closed — delivered again — back to Shipped/.test(l)), JSON.stringify(r3.o8.log));
  rec('E5: …on the 📦 Shipped tab', r3.shCard8 === true);
  // the next import still saying 9 changes nothing (already shipped)
  await H.importAoa(p, [['WO #', 'Title', 'Customer', 'Due Date', 'Step', 'Sub-Total'], ['WO-3008-1', 'House WO-3008-1', 'ASPECT', 46358, S9, 1000]]);
  const im = await p.evaluate(() => ({ sh: (IMPPLAN.shipped || []).map(s => s.wo), n: (IMPPLAN.newOrders || []).length }));
  rec('E5: next import saying 9 — not shipped twice, not a new job', im.sh.length === 0 && im.n === 0, JSON.stringify(im));
  const errs = t.server.errors || [];
  rec('no page errors', errs.length === 0, errs.join(' | '));
  await t.close(); await browser.close();
  const f = res.filter(x => !x).length; console.log((f ? 'FAILED ' : 'ALL PASS ') + (res.length - f) + '/' + res.length); process.exit(f ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
