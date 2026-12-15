// Tester round 1 — F1 (Garry 11 Dec: "stay on drivers phone … we cannot lose the office update to shipped").
// A shipped job booked on a van + day stays on the DRIVER run (📦 SHIPPED) until he ticks it or the week is closed; never on the
// office's Deliveries / floor / counts; his tick records who / when and never changes the shipped status; Close week files it once.
// Fake Supabase only. Run: node tests/follow/f1-driver.test.js
const L = require('./lib');
const { H, makeServer, open, rec, info, NOW, W0, WP, W1, W16, W30, S7, S8, S9, S10, S11, O, SH, T, T2, T3, STG, drv, scanDel, closeIt, job, w, who } = L;

(async () => {
  const browser = await H.chromium.launch();
  try {
    // ============ A. the matrix on this week's Volvo Wed + edge bookings
    const orders = [O('WO-LIVE', { delVeh: 'VOLVO', delDay: 'Wed', delWk: W0 })];
    for (const st of ['none', 'load', 'disp']) orders.push(O('WO-IMP-' + st, SH(Object.assign({ delVeh: 'VOLVO', delDay: 'Wed', delWk: W0 }, STG[st]))));
    orders.push(O('WO-HAND', { step: S9, cienStep: S8, shippedAt: '2026-12-15T09:00:00Z', shippedStep: S9, stepHand: { at: '2026-12-15T09:00:00Z', by: 'Ann', from: S8, to: S9 }, delVeh: 'VOLVO', delDay: 'Wed', delWk: W0 }));
    orders.push(O('WO-BTN', { step: S9, cienStep: S8, shippedAt: '2026-12-15T09:00:00Z', shippedStep: S9, delShipD: { at: '2026-12-15T09:00:00Z', by: 'Ann', was: 'VOLVO|Wed|' + W0 }, delVeh: 'VOLVO', delDay: 'Wed', delWk: W0 }));
    orders.push(O('WO-S10', SH({ step: S10, cienStep: S10, shippedStep: S10, installedAt: '2026-12-15T10:00:00Z', delVeh: 'VOLVO', delDay: 'Wed', delWk: W0 })));
    orders.push(O('WO-S11', SH({ step: S11, cienStep: S11, shippedStep: S11, completeAt: '2026-12-15T10:00:00Z', delVeh: 'VOLVO', delDay: 'Wed', delWk: W0 })));
    // booked NEXT week, shipped this week → a leftover, never on the phone
    orders.push(O('WO-NEXT', SH({ delVeh: 'VOLVO', delDay: 'Mon', delWk: W1 })));
    // booked last (unclosed) week, shipped this week
    orders.push(O('WO-LASTWK', SH({ delVeh: 'VOLVO', delDay: 'Fri', delWk: WP })));
    // live case: weeks of 16 Nov / 30 Nov never closed — shipped jobs still booked there (shipped in Dec)
    for (let i = 1; i <= 7; i++) orders.push(O('WO-OLD16-' + i, SH({ shippedAt: '2026-12-02T09:00:00Z', delVeh: 'IVECO', delDay: 'Tue', delWk: W16, value: 2000 })));
    for (let i = 1; i <= 7; i++) orders.push(O('WO-OLD30-' + i, SH({ shippedAt: '2026-12-03T09:00:00Z', delVeh: 'IVECO', delDay: 'Wed', delWk: W30, value: 2000 })));
    orders.push(O('WO-IVE-LIVE', { delVeh: 'IVECO', delDay: 'Wed', delWk: W0 }));
    const S = makeServer({ id: 'main', version: 1, nid: 90, settings: {}, orders });
    const A = await open(browser, S, { now: NOW }); const p = A.page;
    const SHIP = ['WO-IMP-none', 'WO-IMP-load', 'WO-IMP-disp', 'WO-HAND', 'WO-BTN'];
    let d = await drv(p, 'VOLVO', 'Wed', W0);
    rec('A1 driver Volvo Wed: live job + every shipped booking (import none/loaded/on the road, by hand, by 📦 Shipped) listed', ['WO-LIVE', ...SHIP].every(x => d.t.includes(x)), d.t.slice(0, 600));
    const nShp = (d.h.match(/class="drv-shp"/g) || []).length;
    rec('A1 each shipped row marked 📦 SHIPPED, the live row not', nShp === 7 && /📦 SHIPPED/.test(d.t), 'drv-shp=' + nShp);
    info('A1 steps 10 / 11 on today\'s van (Coder\'s doubt): shown on the phone as 📦 SHIPPED', JSON.stringify({ s10: d.t.includes('WO-S10'), s11: d.t.includes('WO-S11') }));
    rec('A1 next week\'s leftover booking (shipped before it) never on the phone', !d.t.includes('WO-NEXT'), '');
    const dn = await drv(p, 'VOLVO', 'Mon', W1);
    rec('A1 …not on next Monday\'s run either', !dn.t.includes('WO-NEXT'), dn.t.slice(-300));
    rec('A1 count line says 8 jobs (live + 7 shipped)', /8 jobs/.test(d.t), (d.t.match(/\d+ jobs?[^\n]*/) || [''])[0]);
    // the office never sees them
    const sc = await scanDel(p);
    const leak = [...SHIP, 'WO-S10', 'WO-S11', 'WO-NEXT', 'WO-LASTWK'].filter(x => sc.txt.includes(x) || sc.all.includes(x));
    rec('A2 office Deliveries (every tab), pool, delAll: no shipped job', !leak.length, leak.join(','));
    rec('A2 badge counts only live jobs (2)', sc.badge === 2, 'badge ' + sc.badge);
    const flo = await p.evaluate(() => { const d = document.createElement('div'); renderFloor(d); return d.innerText; });
    rec('A2 floor screen: no shipped job', !SHIP.some(x => flo.includes(x)), SHIP.filter(x => flo.includes(x)).join(','));
    const pr = await p.evaluate(async wks => { const ow = window.open; let html = ''; window.open = () => ({ document: { write: h => { html += h; }, close() {}, open() {} }, focus() {}, print() {}, close() {} });
      const fns = Object.keys(window).filter(k => /^print[A-Z]|Print$/.test(k) && typeof window[k] === 'function' && /del|run|van|drv|Week/i.test(k));
      for (const f of fns) for (const k of wks) { try { await window[f](k); } catch (e) {} }
      window.open = ow; return html; }, [W0]);
    rec('A2 Deliveries prints: no shipped job', !SHIP.some(x => pr.includes(x)), SHIP.filter(x => pr.includes(x)).join(','));
    // the 14 jobs from the never-closed weeks
    const old16 = await drv(p, 'IVECO', 'Tue', W16), ivW = await drv(p, 'IVECO', 'Wed', W0);
    info('A3 live case (weeks 16 / 30 Nov never closed): driver asks for Iveco Tue 17 Nov → the phone falls back to today; shows old jobs?', /WO-OLD16/.test(old16.t) + ' · ' + (old16.t.match(/Iveco[^\n]{0,40}/) || [''])[0]);
    rec('A3 the 14 old-week shipped bookings never appear on today\'s run (Iveco Wed this week)', !/WO-OLD/.test(ivW.t) && ivW.t.includes('WO-IVE-LIVE'), ivW.t.slice(-300));
    const dash = await p.evaluate(() => { const d = document.createElement('div'); renderDash(d); const t = d.innerText; const m = t.match(/(\d+)\s*DELIVERED\s*this week · €([\d,]+)/); return { t, n: m ? +m[1] : -1, v: m ? m[2] : '' }; });
    rec('A3 Management DELIVERED "this week" tile does not count the 14 shipped jobs booked in the never-closed weeks of 16 / 30 Nov', !/WO-OLD/.test(dash.t) && dash.n < 14, 'tile ' + dash.n + ' €' + dash.v + ' · old listed: ' + (dash.t.match(/WO-OLD\S+/g) || []).length);
    const lastWkDrv = await drv(p, 'VOLVO', 'Fri', WP);
    info('A3 last unclosed week\'s shipped booking (Volvo Fri ' + WP + ') — the driver cannot pick a past day; on phone?', String(lastWkDrv.t.includes('WO-LASTWK')));

    // ============ B. driver ticks (real buttons, on a driver-role page)
    const B = await open(browser, S, { now: NOW, role: 'driver', viewport: { width: 390, height: 800 } }); const q = B.page;
    await q.evaluate(() => { localStorage.setItem('wpfDrvName', 'Dan'); localStorage.setItem('wpfDrvVeh', 'VOLVO'); localStorage.setItem('wpfDrvDay', 'Wed|2026-12-14'); render(); });
    await q.waitForTimeout(200);
    const ov = await q.evaluate(() => ({ sw: document.documentElement.scrollWidth, iw: innerWidth, wide: [...document.querySelectorAll('.drv-job,.drv-shp,.drv-ji')].filter(e => e.getBoundingClientRect().right > innerWidth + 1).length }));
    rec('B0 phone 390 px: no sideways overflow with 📦 SHIPPED rows', ov.sw <= ov.iw + 1 && !ov.wide, JSON.stringify(ov));
    const sb = await q.evaluate(() => { const r = {}; document.querySelectorAll('.drv-job').forEach(j => { const wo = (j.querySelector('b') || {}).textContent; r[wo] = { seq: !!j.querySelector('.seq-no'), shp: !!j.querySelector('.drv-shp') }; }); return r; });
    info('B0 sequence pill per row (sequence is OFF here — no numbers expected)', JSON.stringify(sb));
    // ON VAN on a shipped (not loaded) job
    await q.evaluate(() => { document.querySelector('[data-dl="WO-IMP-none"]').click(); }); await q.waitForTimeout(300);
    // DELIVERED on a loaded shipped job
    await q.evaluate(() => { window.confirm = () => true; document.querySelector('[data-ddv="WO-IMP-load"]').click(); }); await q.waitForTimeout(300);
    const j1 = await q.evaluate(() => { const o = DB.orders.find(x => x.wo === 'WO-IMP-load'), n = DB.orders.find(x => x.wo === 'WO-IMP-none'); return { o: JSON.parse(JSON.stringify(o)), nLoaded: !!n.delLoadedAt, nBy: n.ldBy }; });
    rec('B1 ON VAN on a shipped job records loaded + his name', j1.nLoaded && j1.nBy === 'Dan', JSON.stringify(j1).slice(0, 200));
    rec('B1 DELIVERED tick records who / when', !!j1.o.delDelivAt && j1.o.delivBy === 'Dan' && j1.o.delDone === true, JSON.stringify({ at: j1.o.delDelivAt, by: j1.o.delivBy }));
    rec('B1 …and never changes the shipped status (step 9, shippedAt, shippedStep unchanged, still tagged + booked)', j1.o.step === S9 && j1.o.shippedAt === '2026-12-15T09:00:00Z' && j1.o.shippedStep === S9 && j1.o.delVeh === 'VOLVO' && j1.o.delDay === 'Wed', JSON.stringify({ s: j1.o.step, sa: j1.o.shippedAt, v: j1.o.delVeh, d: j1.o.delDay }));
    await q.waitForTimeout(1500);
    const srvJ = S.row.orders.find(x => x.wo === 'WO-IMP-load');
    rec('B1 saved to the (fake) database', !!srvJ.delDelivAt && srvJ.delivBy === 'Dan', JSON.stringify({ at: srvJ.delDelivAt, by: srvJ.delivBy }));
    const qt = await q.evaluate(() => document.getElementById('app').innerText);
    rec('B1 phone shows it ✓ delivered by Dan, still 📦 SHIPPED', /WO-IMP-load[\s\S]{0,300}delivered[\s\S]{0,40}by Dan/.test(qt), qt.slice(0, 500));
    // office side after the tick
    await p.evaluate(() => loadDB()); await p.waitForTimeout(400);
    const sh = await p.evaluate(() => { showTab('h'); render(); return document.getElementById('app').innerText; });
    rec('B2 office Shipped tab card: "✓ Delivered … by Dan"', /WO-IMP-load[\s\S]{0,200}✓ Delivered[^\n]*by Dan/.test(sh), (sh.match(/WO-IMP-load[\s\S]{0,200}/) || [''])[0]);
    rec('B2 Shipped tab: a not-yet-ticked booked one says "🚚 On the driver\'s run — Volvo …" / "On the road"', /WO-IMP-none[\s\S]{0,200}On the (driver's run|road)/.test(sh) && /WO-IMP-disp[\s\S]{0,200}On the road/.test(sh), (sh.match(/WO-IMP-none[\s\S]{0,160}/) || [''])[0]);
    const sc2 = await scanDel(p);
    rec('B2 office Deliveries still without the ticked shipped job', !SHIP.some(x => sc2.txt.includes(x)) && sc2.badge === 2, 'badge ' + sc2.badge);
    const exp = await p.evaluate(() => ({ dl: delivCienRows().map(o => o.wo), ah: aheadRows().map(o => o.wo) }));
    rec('B3 Export Changes "Delivered" never lists a shipped job (ticked or not)', !SHIP.some(x => exp.dl.includes(x)), JSON.stringify(exp));
    rec('B3 the hand-shipped ones (Cienapps 8) stay on "Ahead" after the driver\'s tick', exp.ah.includes('WO-HAND') && exp.ah.includes('WO-BTN'), JSON.stringify(exp.ah));
    // Run complete with mixed live + shipped
    await q.evaluate(() => { window.confirm = () => true; render(); }); await q.waitForTimeout(150);
    await q.evaluate(() => document.getElementById('drv-alldeliv').click()); await q.waitForTimeout(400);
    const rc = await q.evaluate(() => DB.orders.filter(o => o.delVeh === 'VOLVO' && o.delDay === 'Wed').map(o => ({ wo: o.wo, d: !!o.delDelivAt, by: o.delivBy, st: o.step, sa: !!o.shippedAt })));
    rec('B4 ✓ ALL DELIVERED ticks every job on the run (live + shipped) with his name', rc.every(x => x.d && x.by === 'Dan'), JSON.stringify(rc));
    rec('B4 …shipped ones stay shipped (step 9+ and shippedAt)', rc.filter(x => x.wo !== 'WO-LIVE').every(x => x.sa && /^(9|10|11)\./.test(x.st)), JSON.stringify(rc.filter(x => !x.sa)));
    await q.waitForTimeout(1500);
    // Close week: each once, "delivered by Dan"
    await p.evaluate(() => loadDB()); await p.waitForTimeout(400);
    await closeIt(p, W0);
    const ar = await p.evaluate(wk => Object.values(DB.delArchive || {}).filter(a => a.w === wk).flatMap(a => a.jobs.map(j => ({ wo: j.wo, sh: j.sh || 0, vBy: j.vBy, sAt: j.sAt || '' }))), W0);
    const dup = ar.map(x => x.wo).filter((x, i, a) => a.indexOf(x) !== i);
    rec('B5 Close week files every Volvo Wed job once', !dup.length && ['WO-LIVE', ...SHIP].every(x => ar.some(y => y.wo === x)), JSON.stringify(ar.map(x => x.wo)) + ' dup ' + dup);
    rec('B5 ticked shipped jobs filed as delivered by Dan (never "shipped — not ticked")', ar.filter(x => SHIP.includes(x.wo)).every(x => !x.sh && x.vBy === 'Dan'), JSON.stringify(ar.filter(x => SHIP.includes(x.wo))));
    rec('B5 closed rows carry the shipped time (sAt)', ar.filter(x => SHIP.includes(x.wo)).every(x => x.sAt), JSON.stringify(ar.map(x => x.sAt)));
    const after = await Promise.all(SHIP.map(x => job(p, x)));
    rec('B5 after Close week: still shipped, off the van, off the phone', after.every(o => o.shippedAt && !o.delDay && !o.delVeh), JSON.stringify(after.map(o => [o.wo, o.shippedAt, o.delVeh, o.delDay, o.delv])));
    const d2 = await drv(p, 'VOLVO', 'Wed', W0);
    rec('B5 driver run after Close week: empty', !SHIP.some(x => d2.t.includes(x)), d2.t.slice(-200));
    const sh2 = await p.evaluate(() => { showTab('h'); render(); return document.getElementById('app').innerText; });
    rec('B5 Shipped card after Close week still "✓ Delivered … by Dan" (from Past weeks)', /WO-IMP-load[\s\S]{0,200}✓ Delivered[^\n]*by Dan/.test(sh2), (sh2.match(/WO-IMP-load[\s\S]{0,160}/) || [''])[0]);
    const close2 = await p.evaluate(wk => { window.confirm = () => true; return closeWeekJobs(wk).map(o => o.wo); }, W0);
    rec('B5 closing again would file nothing twice', !close2.some(x => SHIP.includes(x)), JSON.stringify(close2));
    if ((S.errors || []).length) info('page errors', S.errors.join(' | '));
    rec('B6 no page errors (office + driver)', !(S.errors || []).length && !(A.server.errors || []).length && !(B.server.errors || []).length, (S.errors || []).concat(A.server.errors || [], B.server.errors || []).join(' | '));
    await A.close(); await B.close();

    // ============ C. never ticked → "shipped — not ticked"; un-ship while on the phone; two phones; offline
    {
      const os = [O('WO-NT', SH({ delVeh: 'RENAULT', delDay: 'Tue', delWk: W0, delLoadedAt: T, ldBy: 'Tom' })), O('WO-UNS', SH({ delVeh: 'RENAULT', delDay: 'Tue', delWk: W0 })),
        O('WO-P1', SH({ delVeh: 'CRAFTER', delDay: 'Wed', delWk: W0, delLoadedAt: T })), O('WO-P2', SH({ delVeh: 'CRAFTER', delDay: 'Wed', delWk: W0, delLoadedAt: T })),
        O('WO-OFF', SH({ delVeh: 'SMART', delDay: 'Wed', delWk: W0, delLoadedAt: T }))];
      const S2 = makeServer({ id: 'main', version: 1, nid: 90, settings: {}, orders: os });
      const P = await open(browser, S2, { now: NOW }); const p2 = P.page;
      // office brings WO-UNS back to the board while it is on the phone
      await p2.evaluate(() => { const o = DB.orders.find(x => x.wo === 'WO-UNS'); shipBackApply(o, 'Ann'); sched(); render(); }); await p2.waitForTimeout(1200);
      const dr = await drv(p2, 'RENAULT', 'Tue', W0);
      const sb = (dr.h.match(/WO-UNS[\s\S]*?drv-job|WO-UNS[\s\S]*$/) || [''])[0];
      rec('C1 ↩ back to board while on the phone: still on his run, no longer marked 📦 (live job again)', dr.t.includes('WO-UNS') && !/WO-UNS<\/b>[^]*?drv-shp[^]*?WO-NT|WO-UNS<\/b>(?:(?!drv-job).)*drv-shp/s.test(dr.h), dr.t.slice(-300));
      const scU = await scanDel(p2);
      rec('C1 …and back on the office Deliveries board', scU.all.includes('WO-UNS'), JSON.stringify(scU.all));
      // two phones tick two different shipped jobs at the same moment
      const ph1 = await open(browser, S2, { now: NOW, role: 'driver' }), ph2 = await open(browser, S2, { now: NOW, role: 'driver' });
      for (const [ph, nm] of [[ph1, 'Pat'], [ph2, 'Sam']]) await ph.page.evaluate(nm => { localStorage.setItem('wpfDrvName', nm); localStorage.setItem('wpfDrvVeh', 'CRAFTER'); localStorage.setItem('wpfDrvDay', 'Wed|2026-12-14'); window.confirm = () => true; render(); }, nm);
      await Promise.all([ph1.page.evaluate(() => document.querySelector('[data-ddv="WO-P1"]').click()), ph2.page.evaluate(() => document.querySelector('[data-ddv="WO-P2"]').click())]);
      await w(4000);
      const sv = S2.row.orders.filter(o => /WO-P/.test(o.wo)).map(o => ({ wo: o.wo, by: o.delivBy, at: !!o.delDelivAt, sa: !!o.shippedAt }));
      rec('C2 two phones tick two shipped jobs at once: both ticks saved, both still shipped', sv.length === 2 && sv.every(x => x.at && x.sa) && sv.find(x => x.wo === 'WO-P1').by === 'Pat' && sv.find(x => x.wo === 'WO-P2').by === 'Sam', JSON.stringify(sv));
      // offline tick then back online
      const ph3 = await open(browser, S2, { now: NOW, role: 'driver' });
      await ph3.page.evaluate(() => { localStorage.setItem('wpfDrvName', 'Liam'); localStorage.setItem('wpfDrvVeh', 'SMART'); localStorage.setItem('wpfDrvDay', 'Wed|2026-12-14'); window.confirm = () => true; render(); });
      S2.offline = true;
      await ph3.page.evaluate(() => document.querySelector('[data-ddv="WO-OFF"]').click());
      await ph3.page.waitForFunction(() => /NOT SAVED YET/.test(document.getElementById('app').innerText), null, { timeout: 20000 }).catch(() => {});
      const offTxt = await ph3.page.evaluate(() => (DB.saveFailed ? '[saveFailed] ' : '[no saveFailed] ') + document.getElementById('app').innerText);
      rec('C3 offline tick: the phone says NOT SAVED YET', /NOT SAVED YET/.test(offTxt), offTxt.slice(0, 200));
      S2.offline = false;
      await ph3.page.waitForFunction(() => !DB.saveFailed, null, { timeout: 70000 }).catch(() => {}); await w(2000);
      const so = S2.row.orders.find(o => o.wo === 'WO-OFF');
      rec('C3 back online: his tick reaches the database, job still shipped', so.delivBy === 'Liam' && !!so.delDelivAt && !!so.shippedAt, JSON.stringify({ by: so.delivBy, at: so.delDelivAt, sa: so.shippedAt }));
      // never ticked → Close week files "shipped — not ticked"
      await p2.evaluate(() => loadDB()); await p2.waitForTimeout(400);
      await closeIt(p2, W0);
      const ar2 = await p2.evaluate(wk => Object.values(DB.delArchive || {}).filter(a => a.w === wk).flatMap(a => a.jobs.map(j => ({ wo: j.wo, sh: j.sh || 0, vBy: j.vBy, sAt: !!j.sAt }))), W0);
      const nt = ar2.find(x => x.wo === 'WO-NT');
      rec('C4 loaded but never ticked → filed "shipped — not ticked" once (with sAt)', nt && nt.sh === 1 && nt.sAt && ar2.filter(x => x.wo === 'WO-NT').length === 1, JSON.stringify(ar2));
      rec('C4 the two-phones and offline ticks filed as delivered by Pat / Sam / Liam', ['WO-P1:Pat', 'WO-P2:Sam', 'WO-OFF:Liam'].every(s => { const [wo, b] = s.split(':'); const r = ar2.find(x => x.wo === wo); return r && !r.sh && r.vBy === b; }), JSON.stringify(ar2));
      rec('C5 no page errors', ![S2.errors, P.server.errors, ph1.server.errors, ph2.server.errors, ph3.server.errors].some(e => (e || []).length), JSON.stringify([S2.errors, P.server.errors]));
      for (const t of [P, ph1, ph2, ph3]) await t.close();
    }

    // ============ D. phone 360 px, long names, sequence ON
    {
      const long = 'Ballymaguire Road Residential Phase Two — Block C Apartments 101-140 (kitchens + wardrobes) O\'Grady <b>x</b> 🚚';
      const os = [O('WO-77777-12', SH({ title: long, customer: long, delVeh: 'VOLVO', delDay: 'Wed', delWk: W0, delLoadedAt: T })), O('WO-77777-13', { title: long, customer: long, delVeh: 'VOLVO', delDay: 'Wed', delWk: W0 })];
      const S3 = makeServer({ id: 'main', version: 1, nid: 90, settings: {}, orders: os });
      for (const vw of [360, 390]) {
        const P = await open(browser, S3, { now: NOW, role: 'driver', viewport: { width: vw, height: 780 } });
        await P.page.evaluate(() => { localStorage.setItem('wpfDrvName', 'Dan'); localStorage.setItem('wpfDrvVeh', 'VOLVO'); localStorage.setItem('wpfDrvDay', 'Wed|2026-12-14'); render(); });
        const r = await P.page.evaluate(() => ({ sw: document.documentElement.scrollWidth, iw: innerWidth, inj: !!document.querySelector('.drv-job b b'), shp: document.querySelectorAll('.drv-shp').length, txt: document.getElementById('app').innerText.slice(0, 50) }));
        rec('D1 phone ' + vw + ' px: long names + 📦 SHIPPED, no sideways overflow, no injected HTML', r.sw <= r.iw + 1 && !r.inj && r.shp === 1, JSON.stringify(r));
        await P.close();
      }
    }
  } catch (e) { rec('test crashed', false, e.stack); }
  await L.done(browser);
})();
