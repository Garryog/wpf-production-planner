// Tester attack on 0d8827f (Garry 7 Dec): "if it is ticked on planner as delivered we need to see it on the export changes so we can
// update cienapps. we should be able to place a job back on the delivery board if a mistake is made". Fake Supabase only (tests/stage1/srv.js).
//  A. Export Changes "✓ Delivered in the planner" panel: driver single tick, Run complete, office tick in pool / on a van, cienStep blank,
//     P-number / hand job / on-hold excluded, hand-set 9 + delivered (double listing), before/after Close week, import 9/10/11 clears,
//     import 7/8 does not; round 3: hand-set 9 + delivered is held off Delivered until "Mark as applied", then listed
//  B. Changes Excel: "Delivered" sheet; every EXISTING sheet identical cell-for-cell to main (7c2fbd7, MAIN_REF=<ref>) for the same data
//  C. ↩ Undo: exact prior state (old delLoadedAt kept), two lines independent, other PC changed it, gone after 10 s
//  D. ↩ Back to Deliveries from the new Shipped section: live again, board, export line gone, badge, log, PM cannot, re-tick, import 9
//  E. HTML escaping in panel / section / toast / undo line / Excel
//  F. Phone 390 px
//  G. Backlog on day one (just report)
// Run: node tests/deliveries/h2-delivered-export-back.test.js
const { H, makeServer, open } = require('../stage1/srv');
const L = require('../dates/attack1-lib');
const res = []; const rec = (n, ok, d) => { res.push(ok); console.log((ok ? 'PASS ' : 'FAIL ') + n + (d ? '  -> ' + String(d).replace(/\s+/g, ' ').slice(0, 900) : '')); };
const NOW = '2026-12-09T10:00:00Z', WP = '2026-11-30', W0 = '2026-12-07', W1 = '2026-12-14';
const S7 = '7. ASSEMBLY', S8 = '8. PALLETED', S9 = '9. JOB SHIPPED', S10 = '10. INSTALLED TO BE INVOICE', S11 = '11. COMPLETED AND INVOICED';
const O = (wo, x) => H.order(Object.assign({ wo, dueDate: '2026-12-09', origDueDate: '2026-12-09', plannedWeek: W0, step: S8, cienStep: S8, delv: true, customer: 'ASPECT', title: 'Kitchen ' + wo, floor: 'F1', unit: 'U1', value: 1000, hours: 4 }, x));
const T = '2026-12-08T08:00:00Z';
const w = ms => new Promise(r => setTimeout(r, ms));
const who = async (p, n) => { if (await p.$('#pick-other')) { await p.fill('#pick-other', n || 'Bob'); await p.click('#pick-ok'); await p.waitForTimeout(150); } };
const save = p => p.evaluate(async () => { clearTimeout(saveT); await saveDB(); });
const reload = p => p.evaluate(async () => { await loadDB(); });
const closed = async (p, wk) => { await p.waitForFunction(wk => Object.values(DB.delArchive || {}).some(a => a.w === wk) && !document.querySelector('.pod-ovl'), wk, { timeout: 15000 }).catch(() => {}); await p.waitForTimeout(300); };
const closeWk = async (p, wk) => { await p.evaluate(wk => { window.confirm = () => true; showTab('d'); closeWeek(wk); }, wk); await who(p, 'Ann'); await closed(p, wk); };
// office: status menu → ✅ DELIVERED → name
const tick = async (p, wo, by) => {
  await p.evaluate(async wo => { showTab('d'); delTab = '0'; render(); await new Promise(r => setTimeout(r, 60)); delStatusMenu(DB.orders.find(o => o.wo === wo)); await new Promise(r => setTimeout(r, 60));
    const b = [...document.querySelectorAll('.pod-ovl [data-st="deliv"]')].pop(); b && b.click(); await new Promise(r => setTimeout(r, 60)); }, wo);
  await who(p, by || 'Dan');
  return p.evaluate(() => (document.getElementById('toast') || {}).textContent || '');
};
// Export Changes panel
const exp = p => p.evaluate(async () => { showTab('x'); render(); await new Promise(r => setTimeout(r, 120)); const el = document.getElementById('dlv-exp');
  return { wos: el ? [...el.querySelectorAll('tbody tr')].map(r => r.cells[0].innerText.trim()).sort() : [], lines: el ? Object.fromEntries([...el.querySelectorAll('tbody tr')].map(r => [r.cells[0].innerText.trim(), r.innerText])) : {}, txt: el ? el.innerText : '', rows: delivCienRows().map(o => o.wo).sort(),
    head: el ? el.querySelector('div').innerText : '', html: el ? el.innerHTML : '' }; });
// 📦 Shipped tab section
const shp = p => p.evaluate(async () => { showTab('h'); render(); await new Promise(r => setTimeout(r, 120)); const el = document.getElementById('sh-dlv');
  return { wos: el ? [...el.querySelectorAll('.sh-card .wo-num')].map(x => x.innerText.trim()).sort() : [], back: el ? [...el.querySelectorAll('[data-shd]')].map(b => b.dataset.shd).sort() : [], txt: el ? el.innerText : '', cnt: el ? (document.getElementById('sh-dcnt') || {}).innerText : null }; });
// click a button on the export page and capture the workbook (cells as SheetJS objects)
const grab = (p, btn) => p.evaluate(async btn => { showTab('x'); render(); await new Promise(r => setTimeout(r, 100)); let out = null; const wf = XLSX.writeFile;
  XLSX.writeFile = (wb, name) => { out = { name, names: wb.SheetNames.slice(), sheets: Object.fromEntries(wb.SheetNames.map(n => [n, JSON.parse(JSON.stringify(wb.Sheets[n]))])), aoa: Object.fromEntries(wb.SheetNames.map(n => [n, XLSX.utils.sheet_to_json(wb.Sheets[n], { header: 1, defval: '' })])) }; };
  const b = document.getElementById(btn); if (b) b.click(); XLSX.writeFile = wf; return out; }, btn);
const imp = async (p, rows) => { const HDR = ['WO # ', 'Title ', 'Customer ', 'Due Date ', 'Step ', 'Sub-Total '];
  const r = await H.importAoa(p, [HDR, ...rows.map(([wo, st]) => [wo, 'Kitchen ' + wo, 'ASPECT', L.XD('2026-12-09'), st, 1000])]);
  await p.evaluate(async () => { const b = document.getElementById('imp-apply'); if (b) await b.onclick(); }); await w(300); await who(p, 'Ann'); await w(200); return r; };
const st = (p, wo) => p.evaluate(wo => { const o = DB.orders.find(x => x.wo === wo); return o ? JSON.parse(JSON.stringify(o)) : null; }, wo);
const errs = S => (S.errors || []).filter(e => !/^OLD: /.test(e));

(async () => {
  const browser = await H.chromium.launch();
  try {
    // ================= A. panel content
    {
      const orders = [
        O('WO-A1', { delVeh: 'VOLVO', delDay: 'Wed', delWk: W0, delLoadedAt: T, ldBy: 'Dan' }),   // driver single tick (DELIVERED ✓ per drop shows once loaded)
        O('WO-A2', { delVeh: 'IVECO', delDay: 'Wed', delWk: W0, step: S7, cienStep: S7 }),          // driver Run complete
        O('WO-A3', { delVeh: 'IVECO', delDay: 'Wed', delWk: W0 }),                                  // driver Run complete
        O('WO-A4'),                                                                                  // office tick in pool
        O('WO-A5', { delVeh: 'VOLVO', delDay: 'Thu', delWk: W0 }),                                  // office tick on a van
        O('WO-A6', { step: '', cienStep: '' }),                                                      // cienStep blank
        O('WO-A7', { step: S7, cienStep: '' }),                                                      // cienStep blank, step 7 (old data)
        O('P-1234', { step: '', cienStep: '' }),                                                     // P-number
        O('WO-A8', { manual: true }),                                                                // hand job flag on an order
        O('WO-A9', { cienHold: true, step: '12. ON HOLD', cienStep: '12. ON HOLD', delVeh: 'VOLVO', delDay: 'Thu', delWk: W0 }), // on hold, on a van
        O('WO-A10'),                                                                                 // hand-set 9 AND delivered
        O('WO-A11', { step: S9, cienStep: S9, shippedAt: '2026-12-01T09:00:00Z', shippedStep: S9 }),// already 9 — delivered: no line
        O('WO-A12', { step: '8 palleted', cienStep: '8 palleted' })];                                // odd step text
      const S = makeServer({ id: 'main', version: 1, nid: 50, settings: { delx: [{ wo: 'JOB-H1', title: 'Spare doors', customer: 'Cairn', value: 50, manual: true, delVeh: '', delDay: '', delDone: false }] }, orders });
      const A = await open(browser, S, { now: NOW }); const p = A.page;
      const e0 = await exp(p);
      rec('A: nothing delivered yet → no Delivered panel', !e0.txt && !e0.rows.length, JSON.stringify(e0.rows));
      // driver: single tick WO-A1 on VOLVO Wed; Run complete on IVECO Wed
      await p.evaluate(async () => { window.confirm = () => true; localStorage.setItem('wpfDrvName', 'Dan'); localStorage.setItem('wpfDrvVeh', 'VOLVO'); localStorage.setItem('wpfDrvDay', 'Wed|2026-12-07');
        const app = document.getElementById('app'); renderDriver(app); await new Promise(r => setTimeout(r, 80));
        const b = document.querySelector('[data-ddv="WO-A1"]'); b && b.click(); await new Promise(r => setTimeout(r, 80));
        localStorage.setItem('wpfDrvVeh', 'IVECO'); localStorage.setItem('wpfDrvName', 'Eoin'); renderDriver(app); await new Promise(r => setTimeout(r, 80));
        const a = document.getElementById('drv-alldeliv'); a && a.click(); await new Promise(r => setTimeout(r, 80)); });
      const tA4 = await tick(p, 'WO-A4', 'Ann'); const tA5 = await tick(p, 'WO-A5', 'Ann');
      await tick(p, 'WO-A6', 'Ann'); await tick(p, 'WO-A7', 'Ann'); await tick(p, 'P-1234', 'Ann'); await tick(p, 'WO-A9', 'Ann'); await tick(p, 'WO-A10', 'Ann'); await tick(p, 'WO-A12', 'Ann');
      await p.evaluate(() => { const o = DB.orders.find(x => x.wo === 'WO-A8'); o.delDelivAt = '2026-12-08T12:00:00Z'; o.delDone = true; o.delivBy = 'Dan';
        const s = DB.orders.find(x => x.wo === 'WO-A11'); s.delDelivAt = '2026-12-08T12:00:00Z'; s.delDone = true; });
      // WO-A10 set to 9 by hand (the real apply function) after the tick
      await p.evaluate(() => { stepShipApply(DB.orders.find(o => o.wo === 'WO-A10'), '9. JOB SHIPPED', 'Ann', nowISO()); sched(); });
      const st1 = await p.evaluate(() => Object.fromEntries(['WO-A1', 'WO-A2', 'WO-A3'].map(w => [w, dStage(DB.orders.find(o => o.wo === w))])));
      rec('A: driver single tick (A1) and Run complete (A2, A3) stamped delivered', Object.values(st1).every(x => x === 'deliv'), JSON.stringify(st1));
      const e1 = await exp(p);
      const want = ['WO-A1', 'WO-A10', 'WO-A12', 'WO-A2', 'WO-A3', 'WO-A4', 'WO-A5', 'WO-A6', 'WO-A7'].sort();
      rec('A: panel lists driver single tick, Run complete, office pool tick, office van tick, cienStep blank — and the table rows == delivCienRows', ['WO-A1', 'WO-A2', 'WO-A3', 'WO-A4', 'WO-A5', 'WO-A6', 'WO-A7'].every(x => e1.wos.includes(x)) && e1.wos.join() === e1.rows.join(), JSON.stringify(e1.wos));
      rec('A: P-number, hand job, on-hold, already-9 jobs NOT listed', !['P-1234', 'WO-A8', 'WO-A9', 'WO-A11', 'JOB-H1'].some(x => e1.wos.includes(x)), JSON.stringify(e1.wos));
      rec('A: heading count matches rows', new RegExp('\\(' + e1.wos.length + '\\)').test(e1.head), e1.head);
      rec('A: odd step text "8 palleted" still read as below 9', e1.wos.includes('WO-A12'), JSON.stringify(e1.wos));
      rec('INFO A: toasts — pool tick / van tick', true, JSON.stringify([tA4, tA5]));
      rec('A: office tick ON a van → no "off Deliveries" toast (it stays on the van)', !/off Deliveries/.test(tA5) && /off Deliveries/.test(tA4), JSON.stringify([tA4, tA5]));
      // hand-set 9 + delivered: what does the office see
      const ch = await grab(p, 'btn-xchg');
      const inChanges = ch && ch.aoa.Changes ? ch.aoa.Changes.filter(r => r[0] === 'WO-A10').map(r => r.join(' | ')) : [];
      const inDel = ch && ch.aoa.Delivered ? ch.aoa.Delivered.filter(r => r[0] === 'WO-A10').map(r => r.join(' | ')) : [];
      const steps = await p.evaluate(() => (document.body.innerText.match(/WO-A10[^\n]*/g) || []).slice(0, 6));
      rec('A (round 3): job set to 9 by hand AND delivered is listed ONCE — on the Changes sheet, not on Delivered (panel, rows, Excel) until "Mark as applied"', inChanges.length === 1 && !inDel.length && !e1.wos.includes('WO-A10') && !e1.rows.includes('WO-A10'), JSON.stringify({ changes: inChanges, delivered: inDel, panel: e1.wos, sheets: ch && ch.names, page: steps }));
      // Mark as applied
      await p.evaluate(() => { showTab('x'); render(); }); await w(100);
      await p.evaluate(() => { const b = document.getElementById('btn-mark'); b && b.click(); }); await w(150);
      const e2 = await exp(p);
      const a10 = await st(p, 'WO-A10');
      // re-pointed (Tester round 1, 14 Dec — F1, Garry 11 Dec): a job the planner has SHIPPED (here set to 9 by hand) that the driver
      // ticked delivered is never on "✓ Delivered in the planner" — it IS shipped; once applied it is on "⬆ Planner is ahead of
      // Cienapps" (set 9. JOB SHIPPED) — Cienapps is still told, exactly once.
      const ah2 = await p.evaluate(() => aheadRows().map(o => o.wo));
      rec('A (round 3): after "Mark as applied" the hand-set-9 job (Cienapps still 8) is on "Ahead of Cienapps" (set 9), not on Delivered (F1)', !e2.wos.includes('WO-A10') && !e2.rows.includes('WO-A10') && ah2.includes('WO-A10') && /^8/.test(a10.cienStep), JSON.stringify({ wos: e2.wos, ahead: ah2, cs: a10.cienStep, step: a10.step }));
      const others = e2.wos.filter(x => x !== 'WO-A10');
      rec('A (round 3): every other Delivered line is identical before / after "Mark as applied" (same jobs, same text)', others.join() === e1.wos.join() && others.every(x => e2.lines[x] === e1.lines[x]), JSON.stringify({ before: e1.wos, after: e2.wos, diff: others.filter(x => e2.lines[x] !== e1.lines[x]) }));
      // Close week this week → still listed (stamps partly cleared by close)
      await save(p); await closeWk(p, W0);
      const e3 = await exp(p);
      rec('A: after Close week the same jobs are still listed', e1.wos.every(x => e3.wos.includes(x)), JSON.stringify({ before: e1.wos, after: e3.wos }));
      const byWhen = await p.evaluate(() => delivCienRows().map(o => ({ wo: o.wo, by: o.delivBy || '', at: o.delDelivAt || '' })));
      rec('A (round 3, was FINDING): after Close week the "Delivered by" and "When" columns are blank (Close week deletes delivBy / delDelivAt; only delDone stays)', byWhen.every(x => x.by && x.at), JSON.stringify(byWhen));
      const s3 = await shp(p);
      rec('INFO A: 📦 Shipped "✓ Delivered — not yet shipped" section after Close week', true, JSON.stringify(s3));
      // import: A1→9, A2→10, A3→11, A4→7, A5→8 (A6, A7, A12 not in file)
      await save(p);
      await imp(p, [['WO-A1', S9], ['WO-A2', S10], ['WO-A3', S11], ['WO-A4', S7], ['WO-A5', S8], ['WO-A10', S8]]);
      const e4 = await exp(p);
      rec('A: import bringing 9 / 10 / 11 clears those lines (A1, A2, A3)', !['WO-A1', 'WO-A2', 'WO-A3'].some(x => e4.wos.includes(x)), JSON.stringify(e4.wos));
      rec('A: import still at 7 / 8 does NOT clear (A4, A5); jobs not in the file stay (A6, A7)', ['WO-A4', 'WO-A5', 'WO-A6', 'WO-A7'].every(x => e4.wos.includes(x)), JSON.stringify(e4.wos));
      const a4 = await st(p, 'WO-A4');
      rec('A: an import at a LOWER step (8 → 7) on a delivered job keeps the delivered tick', a4.delDone === true, JSON.stringify({ step: a4.step, cs: a4.cienStep, done: a4.delDone }));
      const s4 = await shp(p);
      rec('A: after the import the 9/10/11 jobs left the "not yet shipped" section', !['WO-A1', 'WO-A2', 'WO-A3'].some(x => s4.wos.includes(x)), JSON.stringify(s4.wos));
      rec('A: no page errors', !errs(S).length, errs(S).join(' | '));
      await A.close();
    }
    // ================= B. Changes Excel vs main
    {
      const mk = () => makeServer({ id: 'main', version: 1, nid: 50, settings: {}, orders: [
        O('WO-B1', { delDelivAt: '2026-12-08T12:00:00Z', delDone: true, delivBy: 'Dan', delLoadedAt: T, delDispAt: T }),
        O('WO-B2', { delVeh: 'VOLVO', delDay: 'Wed', delWk: W0, delDelivAt: '2026-12-08T13:00:00Z', delDone: true, delivBy: 'Eoin' }),
        O('WO-B3', { plannedWeek: WP }), O('WO-B4', { step: S7, cienStep: S7 }), O('WO-B5', { step: '3. In production', cienStep: '3. In production' })] });
      const act = async p => { await p.evaluate(() => { const g = w => DB.orders.find(o => o.wo === w);
        g('WO-B3').plannedWeek = '2026-12-14'; g('WO-B5').plannedWeek = '2026-12-21'; g('WO-B4').step = S8; // week + step changes for the Changes sheet
        if (typeof moveDates === 'function') try { moveDates(['WO-B5'], { due: '2026-12-18' }, { why: 'Customer delay' }, 'Ann').apply(); } catch (e) {}
        sched(); }); await w(100); return grab(p, 'btn-xchg'); };
      const Sb = mk(); const A = await open(browser, Sb, { now: NOW }); global.S8 = S8;
      await A.page.evaluate(S8 => { window.S8 = S8; }, S8);
      const br = await act(A.page); const brD = await grab(A.page, 'btn-xdlv'); await A.close();
      rec('B: Changes Excel has a "Delivered" sheet with B1 + B2, Set To = 9. JOB SHIPPED, By + When filled', br && br.names.includes('Delivered') && br.aoa.Delivered.length === 3 && br.aoa.Delivered.slice(1).every(r => r[6] === S9 && r[7] && r[8]), JSON.stringify(br && br.aoa.Delivered));
      rec('B: "Download Delivered Excel" gives the same rows', brD && JSON.stringify(brD.aoa.Delivered) === JSON.stringify(br.aoa.Delivered), JSON.stringify(brD && brD.names));
      const MAIN = process.env.MAIN_REF || '7c2fbd7';
      if (L.oldHtml(MAIN)) {
        const Sm = mk(); const M = await L.openOld(browser, Sm, { now: NOW, ref: MAIN });
        await M.page.evaluate(S8 => { window.S8 = S8; }, S8);
        const mn = await act(M.page); await M.close();
        const same = mn.names.every(n => JSON.stringify(mn.sheets[n]) === JSON.stringify(br.sheets[n]));
        rec('B: every sheet main produces is identical cell-for-cell (values, types, widths) on the branch; branch only ADDS "Delivered" at the end', same && JSON.stringify(br.names) === JSON.stringify(mn.names.concat(['Delivered'])),
          JSON.stringify({ main: mn.names, branch: br.names, diff: mn.names.filter(n => JSON.stringify(mn.sheets[n]) !== JSON.stringify(br.sheets[n])) }));
        rec('INFO B: Changes sheet rows (main)', true, JSON.stringify(mn.aoa.Changes));
      } else rec('INFO B: main comparison skipped (' + MAIN + ' not in clone)', true);
    }
    // ================= C. Undo
    {
      const S = makeServer({ id: 'main', version: 1, nid: 50, settings: {}, orders: [
        O('WO-C1', { delLoadedAt: '2026-12-07T08:00:00Z', ldBy: 'Ann', delWk: WP }), O('WO-C2'), O('WO-C3'), O('WO-C4'), O('WO-C5'), O('WO-C6')] });
      const A = await open(browser, S, { now: NOW }); const p = A.page;
      const strip = o => { const c = Object.assign({}, o); delete c.log; return c; };
      const b1 = await st(p, 'WO-C1');
      await tick(p, 'WO-C1', 'Dan');
      const lines = await p.evaluate(() => [...document.querySelectorAll('#ship-undo .ship-undo-l')].map(l => l.innerText));
      rec('C: tick in the pool → one ↩ Undo line in #ship-undo', lines.length === 1 && /WO-C1/.test(lines[0]), JSON.stringify(lines));
      await p.click('#ship-undo .ship-undo-b'); await w(150);
      const a1 = await st(p, 'WO-C1');
      rec('C: Undo restores EXACTLY the prior state (old delLoadedAt + ldBy kept; no delDisp/Deliv/delDone/delivBy added)', JSON.stringify(strip(a1)) === JSON.stringify(strip(b1)), JSON.stringify({ before: strip(b1), after: strip(a1) }));
      rec('C: Undo writes a log line and the job is back on Deliveries', (a1.log || []).some(l => /undone/.test(l.what)) && await p.evaluate(() => delOnPage(DB.orders.find(o => o.wo === 'WO-C1'))), JSON.stringify(a1.log));
      // two quick ticks
      await tick(p, 'WO-C2', 'Dan'); await tick(p, 'WO-C3', 'Dan');
      const l2 = await p.evaluate(() => [...document.querySelectorAll('#ship-undo .ship-undo-l')].map(l => l.innerText));
      rec('C: two quick ticks → two lines', l2.length === 2, JSON.stringify(l2));
      await p.evaluate(() => [...document.querySelectorAll('#ship-undo .ship-undo-l')].find(l => /WO-C3/.test(l.innerText)).querySelector('button').click()); await w(150);
      const s23 = await p.evaluate(() => ['WO-C2', 'WO-C3'].map(w => dStage(DB.orders.find(o => o.wo === w))));
      rec('C: undo the 2nd only → C3 back, C2 still delivered', s23[0] === 'deliv' && s23[1] === '', JSON.stringify(s23));
      await p.click('#ship-undo .ship-undo-b'); await w(150);
      const s2 = await p.evaluate(() => dStage(DB.orders.find(o => o.wo === 'WO-C2')));
      rec('C: then undo the 1st → C2 back too; bar gone', s2 === '' && !(await p.$('#ship-undo')), s2);
      // other PC changed it: (a) re-ticked delivered (new stamp)  (b) booked it on a van  (c) brought back
      const B = await open(browser, S, { now: NOW }); const q = B.page; // B open BEFORE the ticks (another office PC)
      await tick(p, 'WO-C4', 'Dan'); await tick(p, 'WO-C5', 'Dan'); await tick(p, 'WO-C6', 'Dan'); await save(p); await w(200);
      await q.evaluate(async W0 => { window.confirm = () => true; showTab('d'); placeJobs([findDel('WO-C5')], 'VOLVO', 'Thu', W0); await new Promise(r => setTimeout(r, 150)); }, W0); await who(q, 'Bea');
      await save(q); await w(300);
      await reload(q); await q.evaluate(() => { const o = DB.orders.find(x => x.wo === 'WO-C4'); o.delDelivAt = '2026-12-09T10:00:05.000Z'; o.delivBy = 'Eoin'; sched(); }); // re-ticked
      await save(q); await w(200);
      await save(q); await w(200);
      await reload(p); await w(100);
      const c5srv = S.row.orders.find(o => o.wo === 'WO-C5');
      const pre = { c4: await st(p, 'WO-C4'), c5: await st(p, 'WO-C5') };
      const undoOf = async wo => { await p.evaluate(wo => { const l = [...document.querySelectorAll('#ship-undo .ship-undo-l')].find(l => l.innerText.includes(wo)); l && l.querySelector('button').click(); }, wo); await w(150);
        return p.evaluate(() => (document.getElementById('toast') || {}).textContent || ''); };
      const t4 = await undoOf('WO-C4'); const c4 = await st(p, 'WO-C4');
      rec('C: other PC re-ticked it (new stamp) → "changed since — left as it is", Eoin\'s tick kept', /changed since/.test(t4) && c4.delivBy === 'Eoin', JSON.stringify({ t4, by: c4.delivBy }));
      const t5 = await undoOf('WO-C5'); const c5 = await st(p, 'WO-C5');
      rec('C (round 3, was FINDING Low): other PC booked the delivered job on a van → Undo should say changed since and leave it (booking + tick kept)', /changed since/.test(t5) && c5.delDay === 'Thu' && c5.delDone === true,
        JSON.stringify({ toast: t5, srvBefore: { day: c5srv.delDay, veh: c5srv.delVeh, done: c5srv.delDone }, after: { day: c5.delDay, veh: c5.delVeh, done: c5.delDone, dl: c5.delDelivAt } }));
      await save(p); await w(200);
      const c5s = S.row.orders.find(o => o.wo === 'WO-C5');
      rec('C: nothing lost on the server for C5 (still on the Volvo Thu)', c5s.delDay === 'Thu' && c5s.delVeh === 'VOLVO', JSON.stringify({ day: c5s.delDay, veh: c5s.delVeh, done: c5s.delDone }));
      await B.close();
      // after 10 s
      await w(10500);
      const gone = await p.evaluate(() => !document.getElementById('ship-undo'));
      rec('C: the line for C6 is gone after 10 s', gone, '');
      rec('C: no page errors', !errs(S).length, errs(S).join(' | '));
      await A.close();
    }
    // ================= D. ↩ Back to Deliveries from the new section
    {
      const S = makeServer({ id: 'main', version: 1, nid: 50, settings: {}, orders: [O('WO-D1', { hours: 6 }), O('WO-D2')] });
      const A = await open(browser, S, { now: NOW }); const p = A.page;
      await tick(p, 'WO-D1', 'Dan'); await tick(p, 'WO-D2', 'Dan');
      const s0 = await shp(p); const e0 = await exp(p);
      rec('D: both in the new section with ↩ Back buttons; both on Export', s0.back.join() === 'WO-D1,WO-D2' && e0.wos.join() === 'WO-D1,WO-D2', JSON.stringify({ s0, e: e0.wos }));
      const badge0 = await p.evaluate(() => { updDelBadge(); return +(document.getElementById('delcnt').textContent || 0); });
      await p.evaluate(() => { showTab('h'); render(); }); await w(100);
      await p.click('#sh-dlv [data-shd="WO-D1"]'); await who(p, 'Ann'); await p.evaluate(() => { const b = document.querySelector('.pod-ovl [data-why]'); b && b.click(); }); await w(200);
      const d = await p.evaluate(() => { const o = DB.orders.find(x => x.wo === 'WO-D1'); updDelBadge();
        return { onPage: delOnPage(o), rebook: !!(o.delRebook && o.delRebook.back), stage: dStage(o), board: boardOrders().includes(o), fin: woFinished(o), log: (o.log || []).map(l => l.what), badge: +(document.getElementById('delcnt').textContent || 0),
          notDone: delAll().filter(x => dStage(x) !== 'deliv').length }; });
      const e1 = await exp(p); const s1 = await shp(p);
      rec('D: brought back → live in To plan (rebook mark), not delivered, not finished, on the Capacity Board', d.onPage && d.rebook && d.stage === '' && !d.fin && d.board, JSON.stringify(d));
      rec('D: Export line gone, Shipped section line gone', !e1.wos.includes('WO-D1') && !s1.wos.includes('WO-D1'), JSON.stringify({ e: e1.wos, s: s1.wos }));
      rec('D: badge == not-delivered jobs on Deliveries (was ' + badge0 + ')', d.badge === d.notDone && d.badge === badge0 + 1, JSON.stringify(d));
      rec('D: log line written', d.log.some(x => /Brought back to Deliveries/.test(x)), JSON.stringify(d.log));
      const lists = await p.evaluate(async () => { showTab('d'); delTab = '0'; render(); await new Promise(r => setTimeout(r, 80)); return !!document.querySelector('.dchip[data-dw="WO-D1"]'); });
      rec('D: drawn on the Deliveries To plan list', lists, '');
      // tick again → off again, export again
      const t2 = await tick(p, 'WO-D1', 'Eoin'); const e2 = await exp(p);
      rec('D: ticked delivered again → off Deliveries again, back on Export', /off Deliveries/.test(t2) && e2.wos.includes('WO-D1'), JSON.stringify({ t2, e: e2.wos }));
      // bring back again, then import says 9
      await p.evaluate(() => { showTab('h'); render(); }); await w(100);
      await p.click('#sh-dlv [data-shd="WO-D1"]'); await who(p, 'Ann'); await p.evaluate(() => { const b = document.querySelector('.pod-ovl [data-why]'); b && b.click(); }); await w(200);
      await save(p);
      await imp(p, [['WO-D1', S9], ['WO-D2', S8]]);
      const di = await st(p, 'WO-D1'); const e3 = await exp(p);
      const onD = await p.evaluate(() => delOnPage(DB.orders.find(o => o.wo === 'WO-D1')));
      rec('INFO D: brought back (Cienapps was 8, so no shipBack mark) then import says 9 → ships like any job (off Deliveries if not on a van)', true, JSON.stringify({ shipped: !!di.shippedAt, shipBack: !!di.shipBack, onDeliveries: onD, export: e3.wos }));
      rec('D: no page errors', !errs(S).length, errs(S).join(' | '));
      await A.close();
      // PM role: no button
      const S2 = makeServer({ id: 'main', version: 1, nid: 50, settings: {}, orders: [O('WO-D3', { delDelivAt: T, delDone: true, delivBy: 'Dan' })] });
      const P = await open(browser, S2, { now: NOW, role: 'pm' });
      const sp = await shp(P.page);
      const pmAny = await P.page.evaluate(() => document.querySelectorAll('[data-shd]').length);
      rec('D: PM cannot bring it back — PM screen has no 📦 Shipped section and no ↩ Back to Deliveries button anywhere', !sp.back.length && !pmAny, JSON.stringify({ sp, pmAny }));
      const forced = await P.page.evaluate(() => { try { delBackAsk(DB.orders.find(o => o.wo === 'WO-D3')); } catch (e) { return 'ERR ' + e; } return !!document.querySelector('.pod-ovl, #pick-other'); });
      rec('D (round 3): calling delBackAsk directly as PM (no button) opens no picker', forced === false, String(forced));
      await P.close();
    }
    // ================= E. escaping
    {
      const X = '<img src=x onerror="window.__x=(window.__x||0)+1">"\'O\'Grady';
      const S = makeServer({ id: 'main', version: 1, nid: 50, settings: {}, orders: [O('WO-E1', { title: X, customer: X, unit: X, floor: X }), O('WO-E2', { title: X, customer: X })] });
      const A = await open(browser, S, { now: NOW }); const p = A.page;
      await p.evaluate(X => { window.prompt = () => X; }, X);
      await tick(p, 'WO-E1', X); await p.evaluate(() => { window.prompt = () => 'Dan'; }); await tick(p, 'WO-E2', 'Dan');
      const byE1 = (await st(p, 'WO-E1')).delivBy;
      rec('E: the evil name went in as Delivered by (so the checks below mean something)', byE1 === X, byE1);
      const toastHtml = await p.evaluate(() => document.getElementById('toast').innerHTML);
      const undoHtml = await p.evaluate(() => (document.getElementById('ship-undo') || {}).innerHTML || '');
      const e = await exp(p); const s = await shp(p);
      const sHtml = await p.evaluate(() => (document.getElementById('sh-dlv') || {}).innerHTML || '');
      await w(300);
      const fired = await p.evaluate(() => window.__x || 0);
      const imgs = await p.evaluate(() => document.querySelectorAll('#dlv-exp img, #sh-dlv img, #toast img, #ship-undo img').length);
      rec('E: no onerror fired and no <img> injected in panel / section / toast / undo line', !fired && !imgs && !/<img/.test(e.html) && !/<img/.test(sHtml) && !/<img/.test(toastHtml) && !/<img/.test(undoHtml), JSON.stringify({ fired, imgs }));
      rec('E: the text shows as typed (quotes, O\'Grady) in panel and section', e.txt.includes('O\'Grady') && s.txt.includes('O\'Grady') && e.txt.includes('<img'), e.txt.slice(0, 200));
      const x = await grab(p, 'btn-xdlv');
      const r = x && x.aoa.Delivered.find(r => r[0] === 'WO-E1');
      rec('E: Excel keeps the raw text (title, customer, delivered by)', r && r[3] === X && r[4] === X && r[7] === X, JSON.stringify(r));
      rec('E: no page errors', !errs(S).length, errs(S).join(' | '));
      await A.close();
    }
    // ================= F. phone 390 px
    {
      const long = 'Very long customer name Limited Partnership Development Number Seventeen Block C Apartments';
      const orders = []; for (let i = 0; i < 12; i++) orders.push(O('WO-F' + i, { title: long + ' ' + i, customer: long, delDelivAt: T, delDone: true, delivBy: 'Driver with a long name ' + i }));
      const S = makeServer({ id: 'main', version: 1, nid: 50, settings: {}, orders });
      const A = await open(browser, S, { now: NOW, viewport: { width: 390, height: 800 } }); const p = A.page;
      const m = async tab => p.evaluate(async tab => { showTab(tab); render(); await new Promise(r => setTimeout(r, 150)); const id = tab === 'h' ? 'sh-dlv' : 'dlv-exp'; const el = document.getElementById(id);
        const r = el ? el.getBoundingClientRect() : null; return { doc: document.documentElement.scrollWidth, body: document.body.scrollWidth, el: r ? Math.round(r.right) : null, vw: innerWidth }; }, tab);
      const h = await m('h'), x = await m('x');
      rec('F: 390 px — 📦 Shipped "Delivered" section fits the page', h.el !== null && h.el <= 390 && h.doc <= 392, JSON.stringify(h));
      rec('F: 390 px — Export Changes Delivered panel fits the page (table scrolls inside)', x.el !== null && x.el <= 390 && x.doc <= 392, JSON.stringify(x));
      await A.close();
    }
    // ================= G. backlog on day one
    {
      // like live: weeks Wk 47..49 closed with delivered jobs, Cienapps mostly caught up but not all; some pool ticks never filed
      const orders = []; let n = 0;
      const weeks = ['2026-11-16', '2026-11-23', '2026-11-30'];
      for (const wk of weeks) for (let i = 0; i < 10; i++) { n++; const cs = [S7, S8, S8, S9, S9, S9, S10, S10, S11, S11][i];
        orders.push(O('WO-G' + n, Object.assign({ step: cs, cienStep: cs, delVeh: i % 2 ? 'VOLVO' : 'IVECO', delDay: 'Tue', delWk: wk, delDelivAt: addD(wk, 1), delDone: true, delivBy: 'Dan' }, /9|10|11/.test(cs[0] + cs[1]) ? { shippedAt: addD(wk, 2), shippedStep: cs } : {}))); }
      for (let i = 0; i < 4; i++) { n++; orders.push(O('WO-G' + n, { step: S8, cienStep: S8, delDelivAt: '2026-11-20T10:00:00Z', delDone: true, delivBy: 'Ann' })); } // pool ticks
      for (let i = 0; i < 3; i++) { n++; orders.push(O('WO-G' + n, { delv: false, step: S8, cienStep: S8, delDone: true })); }           // old close: delDone only
      const S = makeServer({ id: 'main', version: 1, nid: 99, settings: { delLegacyWk: '2026-11-16' }, orders });
      const A = await open(browser, S, { now: NOW }); const p = A.page;
      for (const wk of weeks) await closeWk(p, wk);
      const e = await exp(p); const s = await shp(p);
      rec('INFO G: backlog with 37 old delivered jobs (3 closed weeks, 6/30 still at 7-8 in Cienapps; 4 pool ticks; 3 old delDone-only) → Export Delivered lines / Shipped section', true, JSON.stringify({ exportLines: e.wos.length, shippedSection: s.cnt, wos: e.wos }));
      rec('G: no page errors', !errs(S).length, errs(S).join(' | '));
      await A.close();
    }
  } catch (e) { console.error(e); res.push(false); }
  await browser.close();
  const f = res.filter(x => !x).length; console.log((f ? 'FAILED ' : 'ALL PASS ') + (res.length - f) + '/' + res.length); process.exit(f ? 1 : 0);
})();
function addD(wk, d) { const x = new Date(wk + 'T12:00:00Z'); x.setUTCDate(x.getUTCDate() + d); return x.toISOString(); }
