// Tester attack on H1 "a finished job not on a van never shows on Deliveries" (Garry 7 Dec 2026). Fake Supabase only (tests/stage1/srv.js).
//  delShipOff(o) = !manual && woFinished(o) && (no stage ? !delShipKeep : !delDay)
//  1. no-van job x every mix of loaded / on the road / delivered / delDone, at steps 9, 10, 11 → not on any Deliveries tab, not in the badge,
//     data untouched after a save
//  2. step 8, no van, ticked DELIVERED from the pool status menu → leaves Deliveries; toast; still on the Capacity Board; any way back?
//  3. same stamps ON a van (this week, last unclosed week, next week) → re-pointed 10 Dec (PR #27): shipped is never on Deliveries, driver or floor
//  4. shipBack job with old stamps → shows; delivered again with no van → hidden
//  5. Close week files hidden delivered pool jobs exactly once; not if delivered after that week; compare with main (scratchpad/wt-main)
//  6. hand jobs (delx) and on-hold jobs unchanged
//  7. two PCs: one ticks delivered in the pool while the other books it on a van
//  8. badge == rows on the page; Excel export has no hidden jobs
// Run: node tests/deliveries/h1-delivered-off.test.js   (section 5 compares with main 7c2fbd7 via git show; MAIN_REF=<ref> to change)
const fs = require('fs'), path = require('path');
const { H, makeServer, open } = require('../stage1/srv');
const res = []; const rec = (n, ok, d) => { res.push(ok); console.log((ok ? 'PASS ' : 'FAIL ') + n + (d ? '  -> ' + String(d).replace(/\s+/g, ' ').slice(0, 700) : '')); };
const NOW = '2026-12-09T10:00:00Z', WP = '2026-11-30', W0 = '2026-12-07', W1 = '2026-12-14';
const S8 = '8. PALLETED', S9 = '9. JOB SHIPPED', S10 = '10. INSTALLED TO BE INVOICE', S11 = '11. COMPLETED AND INVOICED';
const O = (wo, x) => H.order(Object.assign({ wo, dueDate: '2026-12-09', origDueDate: '2026-12-09', plannedWeek: W0, step: S8, cienStep: S8, delv: true, customer: 'ASPECT', title: 'Kitchen ' + wo, value: 1000 }, x));
const SH = (st, x) => Object.assign({ step: st, cienStep: st, shippedAt: '2026-12-08T09:00:00Z', shippedStep: st }, x);
const T = '2026-12-08T08:00:00Z', T2 = '2026-12-08T11:00:00Z', T3 = '2026-12-08T15:00:00Z';
const who = async (p, n) => { if (await p.$('#pick-other')) { await p.fill('#pick-other', n || 'Bob'); await p.click('#pick-ok'); await p.waitForTimeout(150); } };
const save = p => p.evaluate(async () => { clearTimeout(saveT); await saveDB(); });
const reload = p => p.evaluate(async () => { await loadDB(); });
const w = ms => new Promise(r => setTimeout(r, ms));
// Close week is async (who → backup → reload → archive → save): wait until the week is in Past weeks and no save is pending, not a fixed 1.5 s
const closed = async (p, wk, n) => { await p.waitForFunction(([wk, n]) => Object.values(DB.delArchive || {}).filter(a => a.w === wk).length >= (n || 1) && !document.querySelector('.pod-ovl'), [wk, n], { timeout: 15000 }).catch(() => {}); await p.waitForTimeout(250); };
// every Deliveries tab: which WOs are drawn as rows / chips, and the badge
const scan = p => p.evaluate(async () => {
  showTab('d'); delTab = '0'; render(); await new Promise(r => setTimeout(r, 100));
  const tabs = [...document.querySelectorAll('[data-deltab]')].map(b => b.dataset.deltab); const seen = {};
  for (const t of (tabs.length ? tabs : ['0'])) { delTab = t; render(); await new Promise(r => setTimeout(r, 60));
    seen[t] = [...new Set([...document.querySelectorAll('.dchip[data-dw]')].map(c => c.dataset.dw))].sort(); }
  delTab = '0'; render(); await new Promise(r => setTimeout(r, 60)); updDelBadge();
  return { seen, any: [...new Set(Object.values(seen).flat())].sort(), badge: +(document.getElementById('delcnt').textContent || 0), all: delAll().map(o => o.wo).sort() };
});
// 1: the combos
const STAMPS = []; for (let m = 1; m < 16; m++) STAMPS.push(m); // bit0 loaded, bit1 on the road, bit2 delivered, bit3 delDone
const stampOf = m => Object.assign({}, m & 1 ? { delLoadedAt: T, ldBy: 'Dan' } : {}, m & 2 ? { delDispAt: T2 } : {}, m & 4 ? { delDelivAt: T3, delivBy: 'Dan' } : {}, m & 8 ? { delDone: true } : {});
(async () => {
  const browser = await H.chromium.launch();
  try {
    // ================= 1. no-van finished jobs with stamps
    {
      const orders = [O('WO-LIVE')]; const ids = [];
      for (const st of [S9, S10, S11]) for (const m of STAMPS) {
        const wo = 'WO-' + st[0] + st[1].replace('.', '') + '-' + m; ids.push(wo);
        // half with a stale delWk (was on a van once, taken off) — still no van/day
        orders.push(O(wo, Object.assign(SH(st), stampOf(m), m % 2 ? { delWk: WP } : {})));
      }
      // Cienapps 9 with no shippedAt (step only) — woFinished via stepIsShipped
      orders.push(O('WO-NOSHAT', { step: S9, cienStep: S9, delDelivAt: T3, delDone: true }));
      ids.push('WO-NOSHAT');
      const S = makeServer({ id: 'main', version: 1, nid: 50, settings: {}, orders });
      const A = await open(browser, S, { now: NOW });
      const r = await scan(A.page);
      const shown = ids.filter(x => r.any.includes(x) || r.all.includes(x));
      rec('1: no van + any mix of loaded / on the road / delivered / delDone at 9, 10, 11 → on no Deliveries tab (pool, Later, rebook, weeks)', shown.length === 0, JSON.stringify(shown));
      rec('1: the badge counts only the live pool job (1)', r.badge === 1 && r.any.join() === 'WO-LIVE', JSON.stringify({ badge: r.badge, any: r.any, tabs: Object.keys(r.seen) }));
      // an unrelated save → stamps, tag and delv all still in the database
      await A.page.evaluate(async () => { DB.orders.find(o => o.wo === 'WO-LIVE').notes = 'x'; sched(); clearTimeout(saveT); await saveDB(); }); await w(300);
      const lost = ids.filter(wo => { const s = S.row.orders.find(o => o.wo === wo), b = orders.find(o => o.wo === wo);
        return !s || ['delv', 'delLoadedAt', 'delDispAt', 'delDelivAt', 'delDone', 'delivBy', 'ldBy', 'delWk', 'shippedAt'].some(k => JSON.stringify(s[k]) !== JSON.stringify(b[k])); });
      rec('1: after a save every hidden job still has its tag and stamps (display only)', lost.length === 0 && S.row.orders.length === orders.length, JSON.stringify(lost));
      // search box / finder on Deliveries — does it surface a hidden job?
      const f = await A.page.evaluate(() => { const o = findDel('WO-9-7'); return { findDel: !!o, onPage: delOnPage(o) }; });
      rec('INFO 1: findDel still returns a hidden job (used by menus) but delOnPage is false', true, JSON.stringify(f));
      rec('1: no page errors', !(S.errors || []).length, (S.errors || []).join(' | '));
      await A.close();
    }
    // ================= 2. step 8, no van, ticked DELIVERED in the pool
    {
      const S = makeServer({ id: 'main', version: 1, nid: 9, settings: {}, orders: [O('WO-P1', { hours: 5 }), O('WO-P2', { step: '7. ASSEMBLY', cienStep: '7. ASSEMBLY', hours: 5 })] });
      const A = await open(browser, S, { now: NOW }); const p = A.page;
      const before = await scan(p);
      const out = {};
      for (const wo of ['WO-P1', 'WO-P2']) {
        await p.evaluate(async wo => { showTab('d'); delTab = '0'; render(); await new Promise(r => setTimeout(r, 80)); delStatusMenu(DB.orders.find(o => o.wo === wo)); await new Promise(r => setTimeout(r, 60));
          const b = [...document.querySelectorAll('.pod-ovl [data-st="deliv"]')].pop(); b && b.click(); await new Promise(r => setTimeout(r, 80)); }, wo);
        await who(p, 'Dan');
        out[wo] = await p.evaluate(async wo => { const o = DB.orders.find(x => x.wo === wo); const t = (document.getElementById('toast') || {}).textContent || '';
          showTab('b'); render(); await new Promise(r => setTimeout(r, 120)); const board = boardOrders().some(x => x.wo === wo), boardTxt = (document.getElementById('app') || document.body).innerText.includes(wo);
          showTab('d'); delTab = '0'; render(); await new Promise(r => setTimeout(r, 80));
          return { toast: t, deliv: !!o.delDelivAt, done: o.delDone, onPage: delOnPage(o), chip: !!document.querySelector('.dchip[data-dw="' + wo + '"]'), board, boardTxt, delBackOk: typeof delBackOk === 'function' ? delBackOk(o) : 'n/a' }; }, wo);
      }
      const r = await scan(p);
      rec('2: before: both step 7/8 jobs on To plan', before.any.includes('WO-P1') && before.any.includes('WO-P2'), JSON.stringify(before.any));
      rec('2: step 8 / step 7 ticked DELIVERED in the pool (no van) → stamped (who + when)', out['WO-P1'].deliv && out['WO-P2'].deliv, JSON.stringify(out));
      rec('2: …and leaves Deliveries at once (hidden by the new rule)', !r.any.includes('WO-P1') && !r.any.includes('WO-P2'), JSON.stringify(r.any));
      rec('2 (was FINDING 2, fixed 0d8827f): the toast says the job is off Deliveries and on the 📦 Shipped tab', /off Deliveries/.test(out['WO-P1'].toast) && /Shipped/.test(out['WO-P1'].toast) && /off Deliveries/.test(out['WO-P2'].toast), JSON.stringify([out['WO-P1'].toast, out['WO-P2'].toast]));
      rec('INFO 2: still on the Capacity Board after the pool tick (board list / board text)', true, JSON.stringify({ P1: [out['WO-P1'].board, out['WO-P1'].boardTxt], P2: [out['WO-P2'].board, out['WO-P2'].boardTxt] }));
      // way back? the only "Clear status" is in the status menu of a row on Deliveries — not reachable when hidden. Shipped tab?
      const back = await p.evaluate(async () => { showTab('h'); render(); await new Promise(r => setTimeout(r, 120)); const txt = (document.getElementById('app') || document.body).innerText;
        const sec = document.getElementById('sh-dlv'); const ub = document.getElementById('ship-undo');
        return { shippedTab: /WO-P1/.test(txt), section: !!sec && /WO-P1/.test(sec.innerText) && /WO-P2/.test(sec.innerText), backBtn: !!(sec && sec.querySelector('[data-shd="WO-P1"]')),
          undoLines: ub ? [...ub.querySelectorAll('.ship-undo-l')].map(l => l.innerText) : [] }; });
      rec('2 (was FINDING 2, fixed 0d8827f): a way back before Close week — 10 s ↩ Undo line in #ship-undo for each tick, and the job is in the 📦 Shipped "✓ Delivered — not yet shipped" section with ↩ Back to Deliveries', back.section && back.backBtn && back.undoLines.length === 2 && back.undoLines.some(t => /WO-P1/.test(t)) && back.undoLines.some(t => /WO-P2/.test(t)) && !out['WO-P1'].onPage, JSON.stringify(back));
      // Close week files it (so it is not lost for good) — then ↩ Back to Deliveries from Past weeks?
      await p.evaluate(async W0 => { window.confirm = () => true; showTab('d'); closeWeek(W0); }, W0); await who(p, 'Ann'); await closed(p, W0);
      const c = await p.evaluate(() => { const a = Object.values(DB.delArchive || {}); const o = DB.orders.find(x => x.wo === 'WO-P1');
        return { filed: a.flatMap(x => x.jobs.map(j => j.wo)), delv: !!o.delv, back: typeof delBackOk === 'function' ? delBackOk(o) : 'n/a' }; });
      rec('2: Close week this week files both pool-delivered jobs in 📚 Past weeks', c.filed.includes('WO-P1') && c.filed.includes('WO-P2'), JSON.stringify(c));
      rec('INFO 2: after Close week ↩ Back to Deliveries offered from Past weeks (the only way back)', true, JSON.stringify({ back: c.back }));
      rec('2: no page errors', !(S.errors || []).length, (S.errors || []).join(' | '));
      await A.close();
    }
    // ================= 3. stamps ON a van
    {
      const orders = []; const exp = [];
      const slots = [['T', W0, 'Wed'], ['P', WP, 'Fri'], ['N', W1, 'Mon']];
      for (const [k, wk, d] of slots) for (const m of [1, 3, 7, 15, 12]) { const wo = 'WO-V' + k + m; exp.push([wo, wk, d, m]);
        orders.push(O(wo, Object.assign(SH(S9, { shippedAt: '2026-11-28T09:00:00Z' }), stampOf(m), { delVeh: 'VOLVO', delDay: d, delWk: wk }))); }
      const S = makeServer({ id: 'main', version: 1, nid: 9, settings: { delLegacyWk: WP }, orders });
      const A = await open(browser, S, { now: NOW }); const p = A.page;
      const r = await scan(p);
      // RE-POINTED round 5 (Garry 10 Dec, PR #27 merged): a SHIPPED job never appears on Deliveries, even booked on a van with stamps
      const shown = exp.filter(e => r.all.includes(e[0]) || r.any.includes(e[0])).map(e => e[0]);
      rec('3 (re-pointed 10 Dec): shipped job with loaded / on the road / delivered stamps ON a van (this week, last unclosed week, next week) → NOT on Deliveries (no tab, no badge)', shown.length === 0 && r.badge === 0, JSON.stringify({ shown, badge: r.badge, all: r.all }));
      const flo = await p.evaluate(() => { const d = document.createElement('div'); renderFloor(d); return d.innerText; });
      const todayVan = exp.filter(e => e[1] === W0 && e[2] === 'Wed').map(e => e[0]);
      rec('3 (re-pointed 10 Dec): floor screen (today Wed) does NOT list this week\'s shipped Volvo Wed jobs', todayVan.every(x => !flo.includes(x)), JSON.stringify(todayVan.filter(x => flo.includes(x))));
      const drv = await p.evaluate(async () => { localStorage.setItem('wpfDrvName', 'Dan'); localStorage.setItem('wpfDrvVeh', 'VOLVO'); localStorage.setItem('wpfDrvDay', 'Wed|2026-12-07');
        const d = document.createElement('div'); try { renderDriver(d); } catch (e) { return 'ERR ' + e; } return d.innerText; });
      rec('3 (re-pointed 10 Dec): driver screen (Dan, Volvo, Wed) does NOT list them', !/^ERR/.test(drv) && todayVan.every(x => !drv.includes(x)), String(drv).slice(0, 300));
      rec('3: no page errors', !(S.errors || []).length, (S.errors || []).join(' | '));
      await A.close();
    }
    // ================= 4. shipBack
    {
      const B = { at: '2026-12-01T10:00:00Z', by: 'Ann', cs: S9 };
      const S = makeServer({ id: 'main', version: 1, nid: 9, settings: {}, orders: [
        O('WO-SB1', { step: S9, cienStep: S9, shipBack: B, delLoadedAt: '2026-11-20T08:00:00Z', delDispAt: '2026-11-20T09:00:00Z', delDelivAt: '2026-11-20T12:00:00Z', delDone: true }), // old stamps from before the bring-back
        O('WO-SB2', { step: S9, cienStep: S9, shipBack: B }),
        O('WO-SB3', { step: S9, cienStep: S9, shipBack: B, delLoadedAt: '2026-11-20T08:00:00Z' })] });
      const A = await open(browser, S, { now: NOW }); const p = A.page;
      const r = await scan(p);
      rec('4: brought back (shipBack) with OLD delivered stamps (before the bring-back) → still shows', r.all.includes('WO-SB1'), JSON.stringify(r.all));
      rec('4: brought back, no stamps / old loaded stamp → shows', r.all.includes('WO-SB2') && r.all.includes('WO-SB3'), JSON.stringify(r.all));
      rec('INFO 4: SB1 with delDone=true from before the bring-back is counted delivered in the badge? (badge excludes delDone)', true, JSON.stringify({ badge: r.badge }));
      await p.evaluate(async () => { const o = DB.orders.find(x => x.wo === 'WO-SB2'); delStatusMenu(o); await new Promise(r => setTimeout(r, 60)); [...document.querySelectorAll('.pod-ovl [data-st="deliv"]')].pop().click(); });
      await who(p, 'Dan');
      const r2 = await scan(p);
      rec('4: brought back then delivered again in the pool (no van) → hidden', !r2.all.includes('WO-SB2'), JSON.stringify(r2.all));
      await p.evaluate(async W0 => { window.confirm = () => true; showTab('d'); closeWeek(W0); }, W0); await who(p, 'Ann'); await closed(p, W0);
      const c = await p.evaluate(() => { const o = DB.orders.find(x => x.wo === 'WO-SB2'); return { filed: Object.values(DB.delArchive || {}).flatMap(a => a.jobs.map(j => j.wo)), sb: !!o.shipBack, sh: !!o.shippedAt }; });
      rec('4: Close week files the re-delivered shipBack job and puts it back on Shipped (shipBack cleared)', c.filed.filter(x => x === 'WO-SB2').length === 1 && !c.sb && c.sh, JSON.stringify(c));
      rec('4: no page errors', !(S.errors || []).length, (S.errors || []).join(' | '));
      await A.close();
    }
    // ================= 5. Close week filing
    const errsOf = S => (S.errors || []).filter(e => !/^OLD: /.test(e));
    const s5 = async (htmlFile) => {
      const orders = [
        O('WO-C1', SH(S9, { delDelivAt: '2026-12-01T12:00:00Z', delDone: true, delivBy: 'Dan' })),  // delivered last week (WP), pool
        O('WO-C2', SH(S9, { delDelivAt: '2026-12-08T12:00:00Z', delDone: true, delivBy: 'Dan' })),  // delivered this week
        O('WO-C3', SH(S10, { delDone: true })),                                                         // delDone, no date
        O('WO-C4', { delDelivAt: '2026-12-08T12:00:00Z', delDone: true }),                               // step 8, delivered in pool this week
        O('WO-C5', SH(S9, { delLoadedAt: '2026-12-08T08:00:00Z' })),                                    // shipped, loaded only, pool: not delivered → never filed
        O('WO-C6', SH(S9, {})),                                                                          // shipped, no stamps, pool → never filed
        O('WO-C7', { cienHold: true, step: '12. ON HOLD', cienStep: '12. ON HOLD', delDelivAt: '2026-12-08T12:00:00Z', delDone: true }), // on hold + delivered
        O('WO-C8', { delVeh: 'VOLVO', delDay: 'Tue', delWk: W0 })];
      const S = makeServer({ id: 'main', version: 1, nid: 9, settings: { delLegacyWk: WP }, orders });
      const A = htmlFile ? await require('../dates/attack1-lib').openOld(browser, S, { now: NOW, ref: htmlFile }) : await open(browser, S, { now: NOW });
      const p = A.page;
      const jobsOf = wk => p.evaluate(wk => closeWeekJobs(wk).map(o => o.wo).sort(), wk);
      const pre = { WP: await jobsOf(WP), W0: await jobsOf(W0) };
      await p.evaluate(async WP => { window.confirm = () => true; showTab('d'); closeWeek(WP); }, WP); await who(p, 'Ann'); await p.waitForTimeout(1500);
      const a1 = await p.evaluate(() => Object.values(DB.delArchive || {}).map(a => ({ w: a.w, jobs: a.jobs.map(j => j.wo).sort() })));
      await p.evaluate(async WP => { window.confirm = () => true; showTab('d'); closeWeek(WP); }, WP); await who(p, 'Ann'); await p.waitForTimeout(1500); // same week again
      await p.evaluate(async W0 => { window.confirm = () => true; showTab('d'); closeWeek(W0); }, W0); await who(p, 'Ann'); await p.waitForTimeout(1500);
      await p.evaluate(async W0 => { window.confirm = () => true; showTab('d'); closeWeek(W0); }, W0); await who(p, 'Ann'); await p.waitForTimeout(1500); // twice
      await save(p); await w(200);
      const a2 = await p.evaluate(() => { const c = {}; Object.values(DB.delArchive || {}).forEach(a => a.jobs.forEach(j => { c[j.wo] = (c[j.wo] || 0) + 1; })); return c; });
      const st = await p.evaluate(() => DB.orders.map(o => o.wo + ':' + (o.delv ? 'tag' : '-') + ':' + (o.delDone ? 'done' : '')).sort());
      await A.close();
      return { pre, a1, a2, st, errs: htmlFile ? (S.errors || []) : errsOf(S) };
    };
    {
      const br = await s5();
      rec('5: closing LAST week (Wk 49) files only C1 (delivered 1 Dec) — not C2 / C4 (delivered after that week) nor C3? (delDone no date: see INFO)', br.a1.length === 1 && br.a1[0].jobs.includes('WO-C1') && !br.a1[0].jobs.includes('WO-C2') && !br.a1[0].jobs.includes('WO-C4'), JSON.stringify(br.a1));
      rec('5: closing the same week twice / two weeks → every delivered pool job filed EXACTLY once', ['WO-C1', 'WO-C2', 'WO-C3', 'WO-C4'].every(x => br.a2[x] === 1), JSON.stringify(br.a2));
      rec('5: not delivered (C5 loaded only, C6 shipped no stamps) never filed', !br.a2['WO-C5'] && !br.a2['WO-C6'], JSON.stringify(br.a2));
      rec('INFO 5: closeWeekJobs before closing (branch)', true, JSON.stringify(br.pre) + ' on-hold C7 filed=' + (br.a2['WO-C7'] || 0));
      rec('5: no page errors', !br.errs.length, br.errs.join(' | '));
      const MAIN = process.env.MAIN_REF || '7c2fbd7'; // main before H1
      if (require('../dates/attack1-lib').oldHtml(MAIN)) {
        const mn = await s5(MAIN);
        rec('5: same filing as main (closeWeekJobs lists for Wk 49 and Wk 50 before closing)', JSON.stringify(mn.pre) === JSON.stringify(br.pre), JSON.stringify({ main: mn.pre, branch: br.pre }));
        rec('5: same Past weeks counts as main after the close sequence', JSON.stringify(Object.entries(mn.a2).sort()) === JSON.stringify(Object.entries(br.a2).sort()), JSON.stringify({ main: mn.a2, branch: br.a2 }));
        rec('5: same end state of every job as main', JSON.stringify(mn.st) === JSON.stringify(br.st), JSON.stringify({ main: mn.st, branch: br.st }));
      } else rec('INFO 5: main comparison skipped (' + MAIN + ' not in this clone)', true);
    }
    // ================= 6. hand jobs + on hold
    {
      const S = makeServer({ id: 'main', version: 1, nid: 9, settings: { delx: [
        { wo: 'JOB-H1', title: 'Spare doors', customer: 'Cairn', value: 50, manual: true, delVeh: '', delDay: '', delDone: true, delDelivAt: T3 },
        { wo: 'JOB-H2', title: 'Plinths', customer: 'Cairn', value: 50, manual: true, delVeh: '', delDay: '', delDone: false }] }, orders: [
        O('WO-H3', { cienHold: true, step: '12. ON HOLD', cienStep: '12. ON HOLD' }),
        O('WO-H4', { cienHold: true, step: '12. ON HOLD', cienStep: '12. ON HOLD', delLoadedAt: T, delVeh: 'IVECO', delDay: 'Wed', delWk: W0 }),
        O('WO-H5', { manual: true, step: S9, cienStep: S9, delDelivAt: T3, delDone: true })] });
      const A = await open(browser, S, { now: NOW });
      const r = await scan(A.page);
      rec('6: hand jobs (delx) still show — delivered and not', r.all.includes('JOB-H1') && r.all.includes('JOB-H2'), JSON.stringify(r.all));
      rec('6: on hold with no stamps hidden; on hold loaded on a van still shows', !r.all.includes('WO-H3') && r.all.includes('WO-H4'), JSON.stringify(r.all));
      rec('6: an order flagged manual (old data) delivered in the pool is not hidden by the new rule', r.all.includes('WO-H5'), JSON.stringify(r.all));
      rec('6: no page errors', !(S.errors || []).length, (S.errors || []).join(' | '));
      await A.close();
    }
    // ================= 7. two PCs
    {
      const S = makeServer({ id: 'main', version: 1, nid: 9, settings: {}, orders: [O('WO-T1'), O('WO-T2', SH(S9, {}))] });
      const A = await open(browser, S, { now: NOW }), B = await open(browser, S, { now: NOW });
      for (const pg of [A.page, B.page]) await pg.evaluate(async () => { showTab('d'); delTab = '0'; render(); await new Promise(r => setTimeout(r, 80)); });
      // A ticks DELIVERED on WO-T1 in the pool
      await A.page.evaluate(async () => { delStatusMenu(DB.orders.find(o => o.wo === 'WO-T1')); await new Promise(r => setTimeout(r, 60)); [...document.querySelectorAll('.pod-ovl [data-st="deliv"]')].pop().click(); });
      await who(A.page, 'Dan');
      // B (stale) books WO-T1 on Volvo Thu this week
      await B.page.evaluate(async W0 => { window.confirm = () => true; placeJobs([findDel('WO-T1')], 'VOLVO', 'Thu', W0); await new Promise(r => setTimeout(r, 150)); }, W0);
      await save(A.page); await w(200); await save(B.page); await w(400);
      await reload(A.page); await reload(B.page);
      const srv = S.row.orders.find(o => o.wo === 'WO-T1');
      const ra = await scan(A.page);
      rec('7: the DELIVERED tick survives the other PC\'s booking — not lost', !!(srv.delDelivAt && srv.delivBy && srv.delDone), JSON.stringify({ v: srv.delVeh, d: srv.delDay, dl: srv.delDelivAt, by: srv.delivBy }));
      rec('7: end state sensible — either on Volvo Thu shown as delivered, or hidden delivered pool job (both PCs agree)', (srv.delDay === 'Thu' && ra.all.includes('WO-T1')) || (!srv.delDay && !ra.all.includes('WO-T1')), JSON.stringify({ day: srv.delDay, onA: ra.all.includes('WO-T1') }));
      rec('7: no page errors', !(S.errors || []).length, (S.errors || []).join(' | '));
      await A.close(); await B.close();
    }
    {
      const S = makeServer({ id: 'main', version: 1, nid: 9, settings: {}, orders: [O('WO-T3')] });
      const A = await open(browser, S, { now: NOW }), B = await open(browser, S, { now: NOW });
      await B.page.evaluate(async W0 => { window.confirm = () => true; showTab('d'); placeJobs([findDel('WO-T3')], 'VOLVO', 'Thu', W0); await new Promise(r => setTimeout(r, 150)); clearTimeout(saveT); await saveDB(); }, W0);
      await A.page.evaluate(async () => { showTab('d'); delTab = '0'; render(); await new Promise(r => setTimeout(r, 80)); delStatusMenu(DB.orders.find(o => o.wo === 'WO-T3')); await new Promise(r => setTimeout(r, 60)); [...document.querySelectorAll('.pod-ovl [data-st="deliv"]')].pop().click(); });
      await who(A.page, 'Dan'); await save(A.page); await w(400); await reload(A.page); await reload(B.page);
      const srv = S.row.orders.find(o => o.wo === 'WO-T3'); const rb = await scan(B.page);
      rec('7b: booked first on PC B, then ticked DELIVERED on stale PC A → booking AND tick both kept, visible on the van as delivered', srv.delDay === 'Thu' && srv.delVeh === 'VOLVO' && !!srv.delDelivAt && rb.all.includes('WO-T3'), JSON.stringify({ v: srv.delVeh, d: srv.delDay, dl: srv.delDelivAt, onB: rb.all.includes('WO-T3') }));
      await A.close(); await B.close();
    }
    // ================= 8. badge == rows; export
    {
      const S = makeServer({ id: 'main', version: 1, nid: 9, settings: {}, orders: [
        O('WO-E1'), O('WO-E2', { delVeh: 'VOLVO', delDay: 'Tue', delWk: W0 }),
        O('WO-E3', SH(S9, { delDelivAt: T3, delDone: true, delWk: W0 })), O('WO-E4', SH(S10, { delLoadedAt: T, delDispAt: T2 })),
        O('WO-E5', { delDelivAt: T3, delDone: true }), O('WO-E6', SH(S9, { delVeh: 'IVECO', delDay: 'Tue', delWk: W0, delDelivAt: T3, delDone: true }))] });
      const A = await open(browser, S, { now: NOW });
      const r = await scan(A.page);
      const notDone = r.all.filter(x => !['WO-E6'].includes(x));
      rec('8: tab badge == jobs drawn that are not delivered (hidden ones not counted)', r.badge === notDone.length && r.any.join() === r.all.join(), JSON.stringify(r));
      const x = await A.page.evaluate(() => { const files = []; const wf = XLSX.writeFile; XLSX.writeFile = (wb) => files.push(wb.SheetNames.map(s => XLSX.utils.sheet_to_csv(wb.Sheets[s])).join('\n')); try { exportDeliveries('2026-12-07'); } catch (e) { files.push('ERR ' + e); } XLSX.writeFile = wf; return files.join('\n'); });
      rec('8 (re-pointed 10 Dec): Excel export of Wk 50 has no hidden job (E3, E4, E5, and shipped-on-a-van E6)', !/WO-E3|WO-E4|WO-E5|WO-E6/.test(x) && /WO-E2/.test(x), x.slice(0, 400));
      const pr = await A.page.evaluate(() => { const wo = window.open; let html = ''; window.open = () => ({ document: { write: h => { html += h; }, close() {} }, focus() {}, print() {} });
        try { const f = ['printDelWeek', 'printDeliveries', 'delPrint', 'printDelSheet'].find(n => typeof window[n] === 'function'); if (f) window[f]('2026-12-07'); } catch (e) { html += 'ERR ' + e; } window.open = wo; return html; });
      rec('8: print of the week (if a print function was found) has no hidden job', !pr || !/WO-E3|WO-E4|WO-E5/.test(pr), pr ? pr.slice(0, 200) : 'no print fn found');
      rec('8: no page errors', !(S.errors || []).length, (S.errors || []).join(' | '));
      await A.close();
    }
  } catch (e) { console.error(e); res.push(false); }
  await browser.close();
  const f = res.filter(x => !x).length; console.log((f ? 'FAILED ' : 'ALL PASS ') + (res.length - f) + '/' + res.length); process.exit(f ? 1 : 0);
})();
