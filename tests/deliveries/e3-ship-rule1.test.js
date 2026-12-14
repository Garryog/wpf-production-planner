// Garry 4 Dec 2026 ("job shipped is still appearing on delivery page" — shipped = gone): REPLACES the round-1 rule this file used to
// test ("a shipped job stays on its van while the booking's week is not later than the week it shipped"). Now a shipped job (Shipped
// tab, or Cienapps 9 / 10 / 11 not brought back) NEVER shows on Deliveries — booked, loaded, on the road or delivered, any week —
// while 🔒 Close week still files it for its week. The three live cases: (a) shipped jobs on vans in a past week never closed
// (loaded / dispatched / delivered); (b) set to 9 by hand while booked this week, no driver tick; (c) shipped and delivered in the
// pool, no van. Delivered by the driver but NOT shipped (Cienapps still 8) stays green until the week is closed. Fake Supabase only.
// Run: node tests/deliveries/e3-ship-rule1.test.js
const H = require('../harness');
const res = []; const rec = (n, ok, d) => { res.push(ok); console.log((ok ? 'PASS ' : 'FAIL ') + n + (d ? '  -> ' + String(d).replace(/\s+/g, ' ').slice(0, 600) : '')); };
const S8 = '8. PALLETED', S9 = '9. JOB SHIPPED', S11 = '11. COMPLETED AND INVOICED';
const W0 = '2026-11-30', W16 = '2026-11-16';
const O = (wo, x) => H.order(Object.assign({ wo, dueDate: '2026-12-02', origDueDate: '2026-12-02', plannedWeek: W0, step: S8, cienStep: S8, delv: true, customer: 'ASPECT ATHENRY', title: 'House ' + wo, value: 1000, floor: '1', unit: '2' }, x));
const SH = (x) => Object.assign({ step: S9, cienStep: S9, shippedAt: '2026-11-20T10:00:00Z', shippedStep: S9 }, x);
const T = (d, h) => d + 'T' + h + ':00:00Z';
(async () => {
  const browser = await H.chromium.launch();
  const row = { id: 'main', nid: 9, settings: { delx: [{ wo: 'JOB-H1', title: 'Spare doors', customer: 'Cairn', value: 50, manual: true, delVeh: '', delDay: '', delDone: false }] }, orders: [
    // (a) week of 16 Nov never closed — shipped, on vans: delivered / dispatched / loaded
    O('WO-A1', SH({ delVeh: 'VOLVO', delDay: 'Mon', delWk: W16, delLoadedAt: T('2026-11-16', '07'), delDispAt: T('2026-11-16', '08'), delDelivAt: T('2026-11-16', '12'), delDone: true, delivBy: 'Joe' })),
    O('WO-A2', SH({ delVeh: 'VOLVO', delDay: 'Tue', delWk: W16, delLoadedAt: T('2026-11-17', '07'), delDispAt: T('2026-11-17', '08') })),
    O('WO-A3', SH({ delVeh: 'IVECO', delDay: 'Wed', delWk: W16, delLoadedAt: T('2026-11-18', '07') })),
    // (b) set to 9 by hand yesterday while booked on a van this week, no driver tick
    O('WO-B1', { step: S9, cienStep: S8, shippedAt: T('2026-12-03', '10'), shippedStep: S9, stepHand: { from: S8, to: S9, at: T('2026-12-03', '10'), by: 'Op' }, delVeh: 'IVECO', delDay: 'Thu', delWk: W0 }),
    O('WO-B2', { step: S9, cienStep: S8, shippedAt: T('2026-12-03', '10'), shippedStep: S9, stepHand: { from: S8, to: S9, at: T('2026-12-03', '10'), by: 'Op' }, delVeh: 'IVECO', delDay: 'Fri', delWk: W0 }),
    // (c) shipped / invoiced, no van, delivered in the pool, never closed
    O('WO-C1', SH({ delDelivAt: T('2026-11-25', '12'), delDone: true, delivBy: 'Joe' })),
    O('WO-C2', SH({ step: S11, cienStep: S11, shippedStep: S11, delDone: true })),
    // delivered by the driver but NOT shipped (Cienapps still 8) → stays green on its van
    O('WO-D1', { delVeh: 'IVECO', delDay: 'Wed', delWk: W0, delLoadedAt: T('2026-12-02', '07'), delDispAt: T('2026-12-02', '08'), delDelivAt: T('2026-12-02', '12'), delDone: true, delivBy: 'Joe' }),
    // loaded, not shipped → stays
    O('WO-L1', { delVeh: 'ARTIC', delDay: 'Fri', delWk: W0, delLoadedAt: T('2026-12-04', '07') }),
  ] };
  const t = await H.open({ browser, now: '2026-12-04T09:00:00Z', row }); const p = t.page;
  const NAME = async n => { if (await p.$('#pick-other')) { await p.fill('#pick-other', n); await p.click('#pick-ok'); await p.waitForTimeout(120); } };
  const r1 = await p.evaluate(async () => {
    showTab('d'); delTab = '0'; render(); await new Promise(r => setTimeout(r, 150));
    const g = w => DB.orders.find(o => o.wo === w);
    const dom = [...document.querySelectorAll('.dchip[data-dw]')].map(c => c.dataset.dw).sort();
    const tabs = [...document.querySelectorAll('[data-deltab]')].map(b => b.dataset.deltab);
    delTab = '-2'; render(); await new Promise(r => setTimeout(r, 80));
    const past = { grid: [...document.querySelectorAll('.del-grid .dchip')].map(c => c.dataset.dw), close: !!document.getElementById('btn-delreset') };
    delTab = '0'; render();
    const fl = document.createElement('div'); renderFloor(fl);
    return { all: delAll().map(o => o.wo).sort(), dom, badge: document.getElementById('delcnt').textContent, tabs, past, floor: fl.innerText,
      data: ['WO-A2', 'WO-B1', 'WO-C1'].map(w => { const o = g(w); return w + ':' + o.delv + ':' + (o.delVeh || '') + ':' + (o.delDay || '') + ':' + (o.delLoadedAt ? 'L' : '') + (o.delDone ? 'D' : ''); }),
      jobs16: closeWeekJobs('2026-11-16').map(o => o.wo).sort(), jobs0: closeWeekJobs('2026-11-30').map(o => o.wo).sort() };
  });
  rec('only the not-shipped jobs are on Deliveries (delivered-not-shipped D1, loaded L1, hand job); (a) (b) (c) all gone', JSON.stringify(r1.all) === JSON.stringify(['JOB-H1', 'WO-D1', 'WO-L1']) && !r1.dom.some(w => /^WO-[ABC]/.test(w)), JSON.stringify([r1.all, r1.dom]));
  rec('🚚 badge counts what is shown and not delivered (L1 + hand job = 2)', r1.badge === '2', r1.badge);
  rec('display rule only: tags, vans, days and stamps kept on the hidden jobs', JSON.stringify(r1.data) === JSON.stringify(['WO-A2:true:VOLVO:Tue:L', 'WO-B1:true:IVECO:Thu:', 'WO-C1:true:::D']), JSON.stringify(r1.data));
  rec('(a) the unclosed week of 16 Nov keeps its tab (so it can be closed), shows no shipped job, offers 🔒 Close', r1.tabs.includes('-2') && !r1.past.grid.length && r1.past.close, JSON.stringify([r1.tabs, r1.past]));
  rec('floor screen: no shipped job (B1 on Iveco Thu)', !/WO-B1|WO-B2/.test(r1.floor), r1.floor.slice(0, 200));
  rec('Close week picks up the hidden jobs: 16 Nov = A1 / A2 / A3 + C2 (delivered in the pool with no time — the first week closed takes it, as before); this week = B1 / B2 (booked), C1 / C2 (delivered in the pool), D1', JSON.stringify(r1.jobs16) === JSON.stringify(['WO-A1', 'WO-A2', 'WO-A3', 'WO-C2']) && JSON.stringify(r1.jobs0) === JSON.stringify(['WO-B1', 'WO-B2', 'WO-C1', 'WO-C2', 'WO-D1']), JSON.stringify([r1.jobs16, r1.jobs0]));
  // step-by-hand confirm wording on a booked, loaded, not-shipped job
  const cw = await p.evaluate(() => { const seen = []; const c0 = window.confirm; window.confirm = m => { seen.push(String(m)); return false; }; stepShipHand(DB.orders.find(x => x.wo === 'WO-L1'), '9. JOB SHIPPED'); window.confirm = c0; return seen[0] || ''; });
  rec('step-by-hand confirm (job on a van, loaded): "it leaves 🚚 Deliveries now"', /it leaves 🚚 Deliveries now/.test(cw) && !/stays on/.test(cw), cw);
  // ---- close the week of 16 Nov
  await p.evaluate(async () => { window.confirm = () => true; closeWeek('2026-11-16'); await new Promise(r => setTimeout(r, 150)); });
  await NAME('Bob'); await p.waitForTimeout(1200);
  const r2 = await p.evaluate(() => {
    const ks = Object.keys(DB.delArchive || {}).sort(), a = DB.delArchive[ks[ks.length - 1]], g = w => DB.orders.find(o => o.wo === w);
    const st = w => { const o = g(w); return { delv: !!o.delv, veh: o.delVeh || '', day: o.delDay || '', done: !!o.delDone, rb: !!o.delRebook, on: delOnPage(o) }; };
    return { w: a && a.w, rows: a ? a.jobs.map(j => j.wo + ':' + (j.sh ? 'sh' : 'D')).sort() : [], a1: st('WO-A1'), a2: st('WO-A2'), a3: st('WO-A3'), tabs: (render(), [...document.querySelectorAll('[data-deltab]')].map(b => b.dataset.deltab)) };
  });
  rec('(a) Close Wk 47 (16 Nov): A1 filed delivered, A2 / A3 (dispatched / loaded, no tick) filed "shipped — not ticked"; (c) C2 (delivered, no time) filed delivered', r2.w === W16 && JSON.stringify(r2.rows) === JSON.stringify(['WO-A1:D', 'WO-A2:sh', 'WO-A3:sh', 'WO-C2:D']), JSON.stringify([r2.w, r2.rows]));
  rec('(a) …vans and days cleared, no rebook, nothing back on Deliveries; the week tab is gone', [r2.a1, r2.a2, r2.a3].every(s => !s.veh && !s.day && !s.rb && !s.on) && r2.a1.done && !r2.tabs.includes('-2'), JSON.stringify(r2));
  // ---- close this week
  await p.evaluate(async () => { window.confirm = () => true; closeWeek('2026-11-30'); await new Promise(r => setTimeout(r, 150)); });
  await NAME('Bob'); await p.waitForTimeout(1200);
  const r3 = await p.evaluate(async () => {
    const ks = Object.keys(DB.delArchive || {}).sort(), a = DB.delArchive[ks[ks.length - 1]], g = w => DB.orders.find(o => o.wo === w);
    const out = { rows: a.jobs.map(j => j.wo + ':' + (j.sh ? 'sh' : 'D')).sort(),
      b1: { veh: g('WO-B1').delVeh || '', rb: !!g('WO-B1').delRebook, delv: !!g('WO-B1').delv }, c2: { done: !!g('WO-C2').delDone, delv: !!g('WO-C2').delv },
      l1: { veh: g('WO-L1').delVeh, on: delOnPage(g('WO-L1')) }, d1: { on: delOnPage(g('WO-D1')), done: !!g('WO-D1').delDone } };
    openDelArchive(ks[ks.length - 1]); await new Promise(r => setTimeout(r, 80));
    const tr = [...document.querySelectorAll('.pod-ovl tr')].find(r => r.children[2] && r.children[2].textContent === 'WO-B1'); out.pastB1 = tr ? tr.innerText.replace(/\s+/g, ' ') : ''; document.querySelector('.pod-ovl').remove();
    showTab('h'); await new Promise(r => setTimeout(r, 120)); out.backC1 = !!document.querySelector('[data-shd="WO-C1"]'); out.shTab = ['WO-A1', 'WO-B1', 'WO-C1', 'WO-C2'].every(w => !!document.querySelector('[data-shc="' + w + '"],[data-shu="' + w + '"]'));
    return out;
  });
  rec('(b)(c) Close this week: B1 / B2 "shipped — not ticked", C1 (pool-delivered 25 Nov) and D1 filed delivered; L1 (loaded, not shipped) stays on its van', JSON.stringify(r3.rows) === JSON.stringify(['WO-B1:sh', 'WO-B2:sh', 'WO-C1:D', 'WO-D1:D']) && r3.l1.veh === 'ARTIC' && r3.l1.on, JSON.stringify([r3.rows, r3.l1]));
  rec('(b) …B1 van cleared, tag kept, no rebook; Past weeks row says "shipped — not ticked"', !r3.b1.veh && !r3.b1.rb && r3.b1.delv && /shipped — not ticked/.test(r3.pastB1), JSON.stringify([r3.b1, r3.pastB1]));
  rec('(c) …C2 delivered and untagged like any delivered job; D1 (delivered, not shipped) leaves at the close as before', r3.c2.done && !r3.c2.delv && !r3.d1.on && r3.d1.done, JSON.stringify([r3.c2, r3.d1]));
  rec('the shipped jobs are all still on the 📦 Shipped tab; ↩ Back to Deliveries offered on C1 (delivered, step 9)', r3.shTab && r3.backC1, JSON.stringify([r3.shTab, r3.backC1]));
  const errs = t.server.errors || [];
  rec('no page errors', errs.length === 0, errs.join(' | '));
  await t.close(); await browser.close();
  const f = res.filter(x => !x).length; console.log((f ? 'FAILED ' : 'ALL PASS ') + (res.length - f) + '/' + res.length); process.exit(f ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
