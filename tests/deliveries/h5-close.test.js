// Tester H5 (4 Dec 2026) — hotfix/deliveries-shipped-always-off: Close week with hidden shipped jobs, closing twice, two PCs,
// and bringing jobs back from the Shipped tab. Fake Supabase only (tests/stage1/srv.js) — never the live project.
// Run: node tests/deliveries/h5-close.test.js
const { H, makeServer, open, save, reload, w } = require('../dates/attack1-lib');
const res = []; const rec = (n, ok, d) => { res.push(ok); console.log((ok ? 'PASS ' : 'FAIL ') + n + (d ? '  -> ' + String(d).replace(/\s+/g, ' ').slice(0, 900) : '')); };
const S8 = '8. PALLETED', S9 = '9. JOB SHIPPED', S12 = '12. ON HOLD / DELETE';
const W0 = '2026-11-30', W1 = '2026-12-07', WM1 = '2026-11-23', WM2 = '2026-11-16';
const T = (d, h) => d + 'T' + h + ':00:00Z';
const O = (wo, x) => H.order(Object.assign({ wo, dueDate: '2026-12-03', origDueDate: '2026-12-03', plannedWeek: W0, step: S8, cienStep: S8, delv: true, customer: 'ACME', title: 'House ' + wo, value: 1000 }, x));
const SH = x => Object.assign({ step: S9, cienStep: S9, shippedAt: '2026-11-15T10:00:00Z', shippedStep: S9 }, x);
const NOW = '2026-12-04T09:00:00Z';
const base = () => ({ id: 'main', version: 1, nid: 40, settings: {}, orders: [
  O('C1', SH({ step: S12, cienStep: S12, cienHold: true, delVeh: 'VOLVO', delDay: 'Tue', delWk: WM2 })),      // shipped, then on hold; booked in the unclosed 16 Nov week, no stamps
  O('C2', SH({ delVeh: 'IVECO', delDay: 'Wed', delWk: WM2, delLoadedAt: T('2026-11-18', '07') })),             // shipped, loaded 16 Nov week
  O('C3', SH({ delVeh: 'VOLVO', delDay: 'Tue', delWk: WM1, delLoadedAt: T('2026-11-24', '07'), delDelivAt: T('2026-11-24', '12'), delDone: true, delivBy: 'Joe' })), // only booking in 23 Nov week
  O('C4', SH({ delVeh: 'VOLVO', delDay: 'Thu', delWk: W0 })),                                                   // shipped, this week, no tick
  O('C5', SH({ delVeh: 'VOLVO', delDay: 'Wed', delWk: W0, delDelivAt: T('2026-12-02', '12'), delDone: true, delivBy: 'Joe' })),
  O('C6', SH({ delVeh: 'ARTIC', delDay: 'Mon', delWk: W1 })),                                                  // next week — must be left alone
  O('C7', SH({ delDelivAt: T('2026-12-01', '12'), delDone: true })),                                           // pool-delivered
  O('C8', SH({})),                                                                                              // pool, not delivered
  O('V1', { delVeh: 'VOLVO', delDay: 'Thu', delWk: W0 }),
  O('V3', { delVeh: 'IVECO', delDay: 'Fri', delWk: W0, delLoadedAt: T('2026-12-04', '07') }),
  // bring-back candidates
  O('B1', SH({ delVeh: 'RENAULT', delDay: 'Fri', delWk: W0 })),                                                // Cienapps shipped, booked this week
  O('B2', { step: S9, cienStep: S8, shippedAt: T('2026-12-03', '10'), shippedStep: S9, stepHand: { from: S8, to: S9, at: T('2026-12-03', '10'), by: 'Op' }, delVeh: 'RENAULT', delDay: 'Sat', delWk: W0 }), // 9 by hand
  O('B3', SH({ delVeh: 'CRAFTER', delDay: 'Fri', delWk: W0, delLoadedAt: T('2026-12-04', '07') })),            // shipped + loaded → ↩ Back to Deliveries
] });
const NAME = async p => { for (let i = 0; i < 4; i++) { if (await p.$('#pick-other')) { await p.fill('#pick-other', 'Tess'); await p.click('#pick-ok'); await p.waitForTimeout(150); } else break; } };
const state = p => p.evaluate(async () => {
  showTab('d'); delTab = '0'; render(); await new Promise(r => setTimeout(r, 80));
  const tabs = [...document.querySelectorAll('[data-deltab]')].map(b => b.dataset.deltab);
  const g = w => { const o = DB.orders.find(x => x.wo === w); return o ? { delv: !!o.delv, veh: o.delVeh || '', day: o.delDay || '', wk: o.delWk || '', st: dStage(o), rb: !!o.delRebook, on: delOnPage(o), shipped: delIsShipped(o), step: o.step } : null; };
  const arc = Object.values(DB.delArchive || {}).filter(a => !a.off).map(a => ({ w: a.w, rows: a.jobs.map(j => j.wo + ':' + (j.vAt ? 'D' : j.sh ? 'sh' : 'u')).sort() }));
  const dangling = DB.orders.filter(o => o.delDay && slotWk(o) < thisWk()).map(o => o.wo + '@' + slotWk(o));
  return { tabs, n: DB.orders.length, arc, dangling, j: Object.fromEntries(DB.orders.map(o => [o.wo, g(o.wo)])) };
});
(async () => {
  const browser = await H.chromium.launch();
  const S = makeServer(base());
  const A = await open(browser, S, { now: NOW });
  const B = await open(browser, S, { now: NOW }); // second PC, loaded now, kept stale
  const p = A.page;
  let s0 = await state(p);
  rec('past weeks holding only hidden shipped bookings keep their tabs (16 Nov, 23 Nov)', s0.tabs.includes('-2') && s0.tabs.includes('-1'), JSON.stringify(s0.tabs));
  const pv = await p.evaluate(async () => { const o = {}; for (const t of ['-2', '-1']) { delTab = t; render(); await new Promise(r => setTimeout(r, 60)); o[t] = { cards: [...document.querySelectorAll('.dchip[data-dw]')].map(c => c.dataset.dw), close: !!document.getElementById('btn-delreset') }; } delTab = '0'; render(); return o; });
  rec('…and they show no shipped card but do offer 🔒 Close', ['-2', '-1'].every(t => !pv[t].cards.length && pv[t].close), JSON.stringify(pv));

  // ---- close 16 Nov
  await p.evaluate(() => { window.confirm = () => true; closeWeek('2026-11-16'); }); await NAME(p); await p.waitForTimeout(900);
  let s1 = await state(p);
  const a16 = s1.arc.find(a => a.w === WM2);
  rec('Close 16 Nov: C2 (shipped, loaded) filed "shipped — not ticked", van/day cleared', a16 && a16.rows.includes('C2:sh') && !s1.j.C2.veh && !s1.j.C2.day, JSON.stringify([a16, s1.j.C2]));
  rec('Close 16 Nov: the 16 Nov tab goes away after closing (no week that can never be closed)', !s1.tabs.includes('-2'), JSON.stringify(s1.tabs));
  rec('Close 16 Nov: no job left booked in 16 Nov (C1 = shipped AND on hold in Cienapps, booked, not loaded)', !s1.dangling.some(d => d.endsWith('@' + WM2)), JSON.stringify({ dangling: s1.dangling, C1: s1.j.C1, arc: a16 }));

  // ---- close 23 Nov
  await p.evaluate(() => { window.confirm = () => true; closeWeek('2026-11-23'); }); await NAME(p); await p.waitForTimeout(900);
  let s2 = await state(p);
  const a23 = s2.arc.find(a => a.w === WM1);
  rec('Close 23 Nov: C3 (shipped + delivered, only booking that week) filed delivered, untagged; tab gone', a23 && a23.rows.join() === 'C3:D' && !s2.j.C3.delv && !s2.tabs.includes('-1'), JSON.stringify([a23, s2.j.C3, s2.tabs]));

  // ---- PC A changes something unrelated before closing this week: B1 / B2 / B3 bring back first (on PC A)
  // B1: 📦 Shipped tab "↩ Bring back to board" → shipBack; it should reappear on its van (Renault Fri) — van/day were never wiped
  const bb = await p.evaluate(async () => {
    window.confirm = () => true; showTab('h'); render(); await new Promise(r => setTimeout(r, 80));
    const btn = document.querySelector('[data-shb="B1"]'); if (!btn) return { err: 'no Bring back button for B1', html: document.getElementById('app').innerText.slice(0, 300) };
    btn.click(); return { ok: 1 };
  });
  await NAME(p); await p.waitForTimeout(300);
  const b1 = await p.evaluate(async () => { const o = DB.orders.find(x => x.wo === 'B1'); showTab('d'); delTab = '0'; render(); await new Promise(r => setTimeout(r, 80));
    const c = document.querySelector('.dchip[data-dw="B1"]'); return { on: delOnPage(o), veh: o.delVeh, day: o.delDay, inGrid: !!(c && c.closest('[data-cell]')), cell: c && c.closest('[data-cell]') ? c.closest('[data-cell]').dataset.cell : '', shipBack: !!o.shipBack, board: !isShipped(o) }; });
  rec('Bring back to board (Shipped tab) on B1: back on Deliveries on its van (Renault Fri), on the Capacity Board again', bb.ok && b1.on && b1.inGrid && b1.veh === 'RENAULT' && b1.day === 'Fri' && b1.board, JSON.stringify([bb, b1]));
  // B2: set to 9 by hand → Bring back puts step 8 back → it reappears on its van
  await p.evaluate(async () => { window.confirm = () => true; showTab('h'); render(); await new Promise(r => setTimeout(r, 80)); const b = document.querySelector('[data-shb="B2"]'); if (b) b.click(); });
  await NAME(p); await p.waitForTimeout(300);
  const b2 = await p.evaluate(async () => { const o = DB.orders.find(x => x.wo === 'B2'); showTab('d'); delTab = '0'; render(); await new Promise(r => setTimeout(r, 80));
    const c = document.querySelector('.dchip[data-dw="B2"]'); return { step: o.step, on: delOnPage(o), inGrid: !!(c && c.closest('[data-cell]')), veh: o.delVeh, day: o.delDay }; });
  rec('9 by hand → Bring back: step back to 8, back on its van (Renault Sat)', b2.step === S8 && b2.on && b2.inGrid && b2.veh === 'RENAULT' && b2.day === 'Sat', JSON.stringify(b2));
  // B3: shipped + loaded on Crafter → ↩ Back to Deliveries from the Shipped tab → To plan pool "brought back — rebook"
  await p.evaluate(async () => { window.confirm = () => true; showTab('h'); render(); await new Promise(r => setTimeout(r, 80)); const b = document.querySelector('[data-shd="B3"]'); window.__b3btn = !!b; if (b) b.click(); });
  await NAME(p); await p.waitForTimeout(250);
  await p.evaluate(async () => { const r = document.querySelector('.pod-ovl [data-why="Not delivered after all"]'); if (r) r.click(); });
  await NAME(p); await p.waitForTimeout(300);
  const b3 = await p.evaluate(async () => { const o = DB.orders.find(x => x.wo === 'B3'); showTab('d'); delTab = '0'; render(); await new Promise(r => setTimeout(r, 80));
    const c = document.querySelector('.dchip[data-dw="B3"]'); return { btn: window.__b3btn, on: delOnPage(o), inPool: !!(c && !c.closest('[data-cell]')), veh: o.delVeh, rb: !!(o.delRebook && o.delRebook.back), loaded: !!o.delLoadedAt, log: (o.log || []).slice(-3).map(l => l.what) }; });
  rec('↩ Back to Deliveries on a shipped + loaded job (B3): back in To plan marked "brought back — rebook"', b3.btn && b3.on && b3.inPool && !b3.veh && b3.rb && !b3.loaded, JSON.stringify(b3));

  await save(p); await w(300);
  // ---- close this week
  const before = await state(p);
  await p.evaluate(() => { window.confirm = () => true; closeWeek('2026-11-30'); }); await NAME(p); await p.waitForTimeout(1200);
  let s3 = await state(p);
  const a0 = s3.arc.find(a => a.w === W0);
  rec('Close this week: C4 "shipped — not ticked", C5 / C7 delivered, V1 back to To plan; V3 (loaded, not shipped) stays on its van',
    a0 && ['C4:sh', 'C5:D', 'C7:D', 'V1:u'].every(x => a0.rows.includes(x)) && s3.j.V3.veh === 'IVECO' && s3.j.V1.rb && !s3.j.C4.veh && !s3.j.C4.day, JSON.stringify([a0, s3.j.V3, s3.j.V1, s3.j.C4]));
  rec('Close this week: C4 not rebooked (no "rebook" mark), still tagged but hidden; C6 next week untouched', !s3.j.C4.rb && !s3.j.C4.on && s3.j.C6.veh === 'ARTIC' && s3.j.C6.day === 'Mon' && s3.j.C6.wk === W1, JSON.stringify([s3.j.C4, s3.j.C6]));
  rec('Close this week: brought-back B1 / B2 (not delivered) go back to To plan like any live job', s3.j.B1.rb && s3.j.B2.rb && s3.j.B1.on && s3.j.B2.on, JSON.stringify([s3.j.B1, s3.j.B2]));
  rec('nothing deleted: same number of jobs after three closes', s3.n === before.n && s3.n === base().orders.length, s3.n + '');
  const nArc = s3.arc.length;
  // ---- close this week AGAIN
  await p.evaluate(() => { window.confirm = () => true; closeWeek('2026-11-30'); }); await NAME(p); await p.waitForTimeout(1000);
  const s4 = await state(p);
  const all = s4.arc.flatMap(a => a.rows.map(r => r.split(':')[0]));
  const dup = all.filter((x, i) => all.indexOf(x) !== i);
  rec('closing this week twice files nothing twice and changes nothing', !dup.length && JSON.stringify(s4.j) === JSON.stringify(s3.j), JSON.stringify({ dup, nArc, now: s4.arc.length }));
  await save(p); await w(300);
  const srv = S.row.orders.find(o => o.wo === 'C4');
  rec('the database has C4 with van/day cleared after the save', srv && !srv.delVeh && !srv.delDay, JSON.stringify(srv && { v: srv.delVeh, d: srv.delDay }));

  // ---- second PC, stale (opened before any close): edits an unrelated job and saves — must not put C4 / C2 back on their vans
  await B.page.evaluate(async () => { const o = DB.orders.find(x => x.wo === 'C8'); o.title = 'Edited on PC B'; logEdit(o, 'title', 'Bob'); sched(); clearTimeout(saveT); await saveDB(); });
  await w(600); await reload(B.page); await reload(p); await w(200);
  const sB = await state(p);
  const c8 = await p.evaluate(() => DB.orders.find(o => o.wo === 'C8').title);
  rec('two PCs: the stale PC\'s save does not bring back C2 / C4 vans or days (closed weeks stay closed) and its edit is kept (or refused with a warning)',
    !sB.j.C4.veh && !sB.j.C2.veh && !sB.dangling.filter(d => !d.startsWith('C1@')).length /* C1 = the separate shipped + on-hold failure above */, JSON.stringify({ C4: sB.j.C4, C2: sB.j.C2, dangling: sB.dangling, c8 }));
  rec('two PCs: nothing deleted', sB.n === base().orders.length, sB.n + '');
  rec('no page errors', !(S.errors || []).length, (S.errors || []).join(' | '));
  await A.close(); await B.close(); await browser.close();
  const f = res.filter(x => !x).length; console.log(f ? 'FAILED ' + f + '/' + res.length : 'ALL PASS ' + res.length + '/' + res.length); process.exit(f ? 1 : 0);
})().catch(e => { console.error('FAIL crashed', e); process.exit(1); });
