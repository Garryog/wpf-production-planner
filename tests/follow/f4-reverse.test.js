// Tester round 1 — F4 (Garry 11 Dec: "if reversed on one needs to reverse on the other"). An import bringing a step below 9 for a job
// the planner shipped BECAUSE Cienapps said 9+ reverses it in the planner; hand-shipped (Cienapps never 9) is not reversed; 8 → 6
// unchanged; a planner bring-back while Cienapps says 9+ is listed on Export Changes "↩ Brought back"; safety backup at Apply.
// Fake Supabase only. Run: node tests/follow/f4-reverse.test.js
const L = require('./lib');
const { H, makeServer, open, attach, rec, info, NOW, W0, S5, S6, S7, S8, S9, S10, S11, S12, O, SH, T, T2, T3, HDR, XD, w, who, drv, scanDel, job } = L;
const MAIN = (() => { try { return require('child_process').execSync('git show origin/main:index.html', { cwd: require('path').resolve(__dirname, '../..'), maxBuffer: 64 << 20 }).toString(); } catch (e) { return null; } })();
const row = (wo, st) => [wo, 'Kitchen ' + wo, 'ASPECT', XD('2026-12-16'), st, 1000];
const imp = async (p, rows, apply = true) => { const r = await H.importAoa(p, [HDR, ...rows]); if (apply) { await p.evaluate(() => { window.confirm = () => true; document.getElementById('imp-apply').click(); }); await who(p, 'Ann'); await p.waitForTimeout(1800); await p.evaluate(() => document.querySelectorAll('.pod-ovl').forEach(x => x.remove())); } return r; };
const panels = p => p.evaluate(() => { const ch = DB.orders.filter(o => origStep[o.wo] !== undefined && origStep[o.wo] !== (o.step || '')).map(o => o.wo);
  return { changes: ch, deliv: delivCienRows().map(o => o.wo), ahead: aheadRows().map(o => o.wo), back: backCienRows().map(o => o.wo) }; });
const xchg = p => p.evaluate(async () => { const got = []; const ow = XLSX.writeFile; XLSX.writeFile = wb => got.push(wb.SheetNames.map(n => [n, XLSX.utils.sheet_to_json(wb.Sheets[n], { header: 1, raw: false })]));
  try { showTab('x'); await new Promise(r => setTimeout(r, 150)); if (!document.getElementById('btn-xchg')) { const o = DB.orders.find(o => o.wo === 'WO-L5' || o.wo === 'WO-X1'); orig[o.wo] = orig[o.wo] || ''; o.plannedWeek = '2026-12-28'; showTab('x'); await new Promise(r => setTimeout(r, 150)); } document.getElementById('btn-xchg').click(); } finally { XLSX.writeFile = ow; } return JSON.stringify(got[0] || []).replace(/\d{1,2}:\d{2}(:\d{2})?/g, 'HH:MM'); });

(async () => {
  const browser = await H.chromium.launch();
  try {
    const BK = { delVeh: 'VOLVO', delDay: 'Wed', delWk: W0 };
    const orders = [
      O('WO-R1', SH(Object.assign({}, BK, { delLoadedAt: T, ldBy: 'Dan' }))),                         // 9 → 7, booked + loaded today (on the phone, F1)
      O('WO-R2', SH({ step: S10, cienStep: S10, shippedStep: S10, installedAt: T, delv: false })),       // 10 → 8 (untagged)
      O('WO-R3', SH({ step: S11, cienStep: S11, shippedStep: S11, completeAt: T, completeBy: 'Ann', delv: false })), // 11 → 6
      O('WO-R4', SH({ delv: false })),                                                                  // 9 → 12 ON HOLD
      O('WO-R5', SH({ delv: false })),                                                                  // 9 → blank
      O('WO-R6', { step: S9, cienStep: S8, shippedAt: '2026-12-15T09:00:00Z', shippedStep: S9, stepHand: { at: '2026-12-15T09:00:00Z', by: 'Ann', from: S8, to: S9 }, delv: false }), // hand-shipped, Cienapps 8 → import 7
      O('WO-R7', SH({ delv: false })),                                                                  // brought back in the planner, import still 9
      O('WO-R8', SH(Object.assign({}, BK, { delLoadedAt: T, delDispAt: T2, delDelivAt: T3, delDone: true, delivBy: 'Dan' }))), // driver ticked DELIVERED, then 9 → 7
      O('WO-R9', { step: S9, shippedAt: '2026-10-01T09:00:00Z', shippedStep: S9, cienStep: undefined, delv: false }), // old: shipped by import before cienStep existed → 7
      O('WO-R10', SH({ delv: false })),                                                                 // 9 → 9 unchanged
      O('WO-R11', { step: S8, cienStep: S8, delv: true }),                                              // 8 → 6 (not shipped)
      O('WO-L5', { step: S5, cienStep: S5, delv: false }),
    ];
    delete orders.find(o => o.wo === 'WO-R9').cienStep;
    const settings = { lists: [{ id: 'LR1', wb: 'WB', sheet: 'H', name: 'List R1', project: 'P', saw: 1, fit: 0, wos: ['WO-R1'], up: NOW, sentAt: '2026-12-10T10:00:00Z', sentBy: 'Ann' }],
      listWBs: { WB: { project: 'P', sheets: { H: [{ k: 'saw', item: 'Side', qty: 2, L: 2400, W: 600, mat: 'MFC', note: '' }] } } } };
    const S = makeServer({ id: 'main', version: 1, nid: 90, settings, orders });
    const A = await open(browser, S, { now: NOW }); const p = A.page;
    // planner-side bring-back of R7 (Cienapps still 9)
    await p.evaluate(() => { shipBackApply(DB.orders.find(o => o.wo === 'WO-R7'), 'Ann'); sched(); render(); }); await w(1500);
    let pn = await panels(p);
    rec('P1 brought back in the planner while Cienapps says 9 → "↩ Brought back" panel lists it', pn.back.includes('WO-R7'), JSON.stringify(pn));
    const xb = await p.evaluate(async () => { showTab('x'); await new Promise(r => setTimeout(r, 100)); return document.getElementById('bkb-exp') ? document.getElementById('bkb-exp').innerText : ''; });
    rec('P1 panel text "↩ Brought back in the planner — reverse the shipment in Cienapps (1)"', /Brought back in the planner — reverse the shipment in Cienapps \(1\)/.test(xb), xb.slice(0, 200));
    const lsSawBefore = await p.evaluate(() => listBenchWhy(lists()[0], 'saw'));
    const drvBefore = await drv(p, 'VOLVO', 'Wed', W0);
    rec('P2 before the import: R1 (shipped, loaded) and R8 (ticked) on the driver\'s phone', drvBefore.t.includes('WO-R1') && drvBefore.t.includes('WO-R8'), '');
    const nBk0 = S.backups.length;
    const file = [row('WO-R1', S7), row('WO-R2', S8), row('WO-R3', S6), row('WO-R4', S12), row('WO-R5', ''), row('WO-R6', S7), row('WO-R7', S9), row('WO-R8', S7), row('WO-R9', S7), row('WO-R10', S9), row('WO-R11', S6), row('WO-L5', S5)];
    const pv = await imp(p, file, false);
    const rv = (pv.plan.reversed || []).map(x => x.wo).sort();
    // round 2 (M2 b132382): the old import-shipped job with no cienStep (R9) now counts as "Cienapps shipped it" → reversed too
    rec('I1 preview: reversed = R1, R2, R3, R8, R9 (9→7, 10→8, 11→6, delivered-then-7, old no-cienStep → 7)', JSON.stringify(rv) === JSON.stringify(['WO-R1', 'WO-R2', 'WO-R3', 'WO-R8', 'WO-R9']), JSON.stringify(rv));
    rec('I1 preview: 9→12 hold, 9→blank, hand-shipped (Cienapps 8)→7, brought-back→9, 9→9, 8→6 are NOT reversals', !['WO-R4', 'WO-R5', 'WO-R6', 'WO-R7', 'WO-R10', 'WO-R11'].some(x => rv.includes(x)), JSON.stringify(rv));
    info('I1 old job shipped by import before cienStep existed (WO-R9, shippedStep 9, no cienStep) → import 7: reversed?', String(rv.includes('WO-R9')));
    rec('I2 preview summary: "↩ 5 shipments reversed in Cienapps — back on the board" + its own section', /↩ 5 shipments reversed in Cienapps/.test(pv.iprev) && /Shipment reversed in Cienapps — 5 jobs/.test(pv.iprev), pv.iprev.slice(0, 400));
    const revSec = (pv.iprev.match(/Shipment reversed in Cienapps — 5 jobs[\s\S]*?(?=📦 Moving|$)/) || [''])[0];
    rec('I2 preview reversed section lists R9 (old import-shipped, no cienStep)', /WO-R9/.test(revSec), revSec.slice(0, 500));
    rec('I2 preview reversed section: R1 says "was Volvo …"', /WO-R1[\s\S]{0,120}was Volvo/.test(revSec), revSec.slice(0, 500));
    const fl = (pv.plan.flagged || []).map(f => JSON.stringify(f)).join(' ');
    rec('I3 blank step on R5 is flagged "no Cienapps step"', /WO-R5[\s\S]{0,200}no Cienapps step/.test(fl), fl.slice(0, 300));
    // apply
    await p.evaluate(() => { window.confirm = () => true; document.getElementById('imp-apply').click(); }); await who(p, 'Ann'); await p.waitForTimeout(2000); await p.evaluate(() => document.querySelectorAll('.pod-ovl').forEach(x => x.remove()));
    rec('I4 a safety backup is taken at Apply (reversals)', S.backups.length > nBk0, 'backups ' + nBk0 + ' → ' + S.backups.length);
    const J = {}; for (const x of ['WO-R1', 'WO-R2', 'WO-R3', 'WO-R4', 'WO-R5', 'WO-R6', 'WO-R7', 'WO-R8', 'WO-R9', 'WO-R10', 'WO-R11']) J[x] = await job(p, x);
    rec('A1 R1: step 7, not shipped, cienStep 7, off van / day, To plan with "rev" rebook, stamps cleared', J['WO-R1'].step === S7 && !J['WO-R1'].shippedAt && J['WO-R1'].cienStep === S7 && !J['WO-R1'].delDay && !J['WO-R1'].delVeh && J['WO-R1'].delv && (J['WO-R1'].delRebook || {}).rev && !J['WO-R1'].delLoadedAt, JSON.stringify({ s: J['WO-R1'].step, sa: J['WO-R1'].shippedAt, d: J['WO-R1'].delDay, rb: J['WO-R1'].delRebook, ld: J['WO-R1'].delLoadedAt }));
    const lg = (J['WO-R1'].log || []).map(x => x.what).join(' | ');
    rec('A1 R1 history: "Shipment reversed in Cienapps: 9 … → 7 … (was · loaded … by Dan · Volvo …)"', /Shipment reversed in Cienapps[^|]*loaded[^|]*Dan/.test(lg), lg.slice(-300));
    rec('A2 R2: 10 → 8, installedAt cleared, auto-tagged for delivery (8)', J['WO-R2'].step === S8 && !J['WO-R2'].shippedAt && !J['WO-R2'].installedAt && J['WO-R2'].delv, JSON.stringify({ s: J['WO-R2'].step, i: J['WO-R2'].installedAt, d: J['WO-R2'].delv }));
    rec('A3 R3: 11 → 6, completeAt cleared, on the board', J['WO-R3'].step === S6 && !J['WO-R3'].completeAt && !J['WO-R3'].shippedAt, JSON.stringify({ s: J['WO-R3'].step, c: J['WO-R3'].completeAt }));
    rec('A4 R4 (9 → 12 hold): still shipped', !!J['WO-R4'].shippedAt && J['WO-R4'].step === S9, JSON.stringify({ s: J['WO-R4'].step, sa: J['WO-R4'].shippedAt, h: J['WO-R4'].cienHold }));
    rec('A5 R5 (9 → blank): still shipped, step unchanged, cienNoStep set', !!J['WO-R5'].shippedAt && J['WO-R5'].step === S9 && !!J['WO-R5'].cienNoStep, JSON.stringify({ s: J['WO-R5'].step, ns: J['WO-R5'].cienNoStep }));
    rec('A6 R6 (hand-shipped, Cienapps 8 → 7): NOT reversed, still shipped, on Ahead', !!J['WO-R6'].shippedAt && J['WO-R6'].step === S9, JSON.stringify({ s: J['WO-R6'].step, cs: J['WO-R6'].cienStep }));
    rec('A7 R7 (brought back, import still 9): stays on the board (not re-shipped)', !J['WO-R7'].shippedAt && !!J['WO-R7'].shipBack, JSON.stringify({ sa: J['WO-R7'].shippedAt, sb: J['WO-R7'].shipBack }));
    rec('A8 R10 (9 → 9): unchanged', !!J['WO-R10'].shippedAt && J['WO-R10'].step === S9, '');
    rec('A9 R11 (8 → 6, not shipped): planner keeps 8', J['WO-R11'].step === S8, J['WO-R11'].step);
    info('A10 R8 — driver had ticked it DELIVERED (Dan, 09:00) before Cienapps reversed the shipment: stamps after reversal', JSON.stringify({ step: J['WO-R8'].step, delDelivAt: J['WO-R8'].delDelivAt, delivBy: J['WO-R8'].delivBy, delDone: J['WO-R8'].delDone, rebook: J['WO-R8'].delRebook, log: (J['WO-R8'].log || []).slice(-1).map(x => x.what) }));
    rec('A10 R8: the driver\'s DELIVERED tick (who / when) is not silently lost by a reversal — kept on the job or at least in its history', !!J['WO-R8'].delDelivAt || /delivered[^|]*by Dan/.test((J['WO-R8'].log || []).map(x => x.what).join(' | ')), '');
    // M1 — pending Garry (round 2): a reversal clears the driver's DELIVERED tick and sends the job to "To plan — rebook".
    // Recorded as INFO (not a failure) until Garry decides; the tick survives in the job's history (checked just above).
    const m1 = !(J['WO-R8'].delRebook && !J['WO-R8'].delDay && !J['WO-R8'].delDelivAt);
    info('A10 M1 — pending Garry: a job the driver ticked DELIVERED and then reversed by Cienapps ' + (m1 ? 'is NOT' : 'IS') + ' sent back to "To plan — rebook" (current behaviour recorded, not judged)', JSON.stringify({ rebook: J['WO-R8'].delRebook, delDay: J['WO-R8'].delDay, delDelivAt: J['WO-R8'].delDelivAt }));
    rec('A12 R9 (old import-shipped, no cienStep) → 7: reversed (M2), step 7, not shipped', J['WO-R9'].step === S7 && !J['WO-R9'].shippedAt, JSON.stringify({ s: J['WO-R9'].step, sa: J['WO-R9'].shippedAt }));
    info('A11 WO-R9 (old, no cienStep) after import 7', JSON.stringify({ step: J['WO-R9'].step, sa: J['WO-R9'].shippedAt, cs: J['WO-R9'].cienStep }));
    // surfaces
    const sc = await scanDel(p);
    rec('S1 Deliveries To plan: R1 with "↩ shipment reversed in Cienapps — was Volvo · Wed … — rebook"', sc.all.includes('WO-R1') && /shipment reversed in Cienapps — was Volvo/.test(await p.evaluate(() => dRebookTxt(DB.orders.find(o => o.wo === 'WO-R1')))), JSON.stringify(sc.all));
    const drvAfter = await drv(p, 'VOLVO', 'Wed', W0);
    info('S2 driver\'s phone after the reversal (R1 was loaded on his van)', JSON.stringify({ R1: drvAfter.t.includes('WO-R1'), R8: drvAfter.t.includes('WO-R8') }));
    const brd = await p.evaluate(() => boardOrders().map(o => o.wo));
    rec('S3 Capacity Board has R1 / R2 / R3 / R8 again', ['WO-R1', 'WO-R2', 'WO-R3', 'WO-R8'].every(x => brd.includes(x)), JSON.stringify(brd));
    const shT = await p.evaluate(() => { showTab('h'); render(); return document.getElementById('app').innerText; });
    rec('S4 Shipped tab without the reversed ones', !/WO-R1\b|WO-R2\b|WO-R3\b/.test(shT), (shT.match(/WO-R[123]\b/g) || []).join(','));
    const lsSawAfter = await p.evaluate(() => listBenchWhy(lists()[0], 'saw'));
    rec('S5 R1\'s list (sent to the saw) back on the saw by #29\'s rule (before: fin)', lsSawBefore === 'fin' && lsSawAfter === 'sent', lsSawBefore + ' → ' + lsSawAfter);
    pn = await panels(p);
    info('E1 Export Changes panels after the import', JSON.stringify(pn));
    const multi = [...new Set([...pn.changes, ...pn.deliv, ...pn.ahead, ...pn.back])].filter(x => [pn.changes, pn.deliv, pn.ahead, pn.back].filter(a => a.includes(x)).length > 1);
    rec('E1 no job on two Export Changes panels at once', !multi.length, JSON.stringify(multi));
    rec('E1 R7 still on "Brought back" (Cienapps still 9)', pn.back.includes('WO-R7'), JSON.stringify(pn.back));
    rec('E1 R6 (hand-shipped, Cienapps 7) on Ahead', pn.ahead.includes('WO-R6'), JSON.stringify(pn.ahead));
    const x1 = await xchg(p);
    const names = JSON.parse(x1).map(s => s[0]);
    rec('E2 Changes Excel: "Brought back" is the LAST sheet', names[names.length - 1] === 'Brought back', JSON.stringify(names));
    // Brought back clears when Cienapps goes below 9
    await imp(p, [row('WO-R7', S7), ...file.filter(r => r[0] !== 'WO-R7').map(r => r[0] === 'WO-R5' ? row('WO-R5', S9) : r)]);
    const J7 = await job(p, 'WO-R7'); pn = await panels(p);
    rec('E3 Cienapps brings R7 to 7 → off "Brought back", planner step 7', !pn.back.includes('WO-R7') && J7.step === S7, JSON.stringify({ s: J7.step, back: pn.back }));
    rec('E3 blank-step mark on R5 cleared by an import with a step', !(await job(p, 'WO-R5')).cienNoStep, '');
    rec('no page errors', !(S.errors || []).length && !(A.server.errors || []).length, (S.errors || []).concat(A.server.errors || []).join(' | '));
    await A.close();

    // ============ Changes Excel sheets cell-for-cell = main (same data, no Brought-back row) + the new sheet last
    if (!MAIN) rec('origin/main index.html readable', false);
    else {
      const ords = [O('WO-X1', { step: S8, cienStep: S7, delv: false }), O('WO-X2', SH({ step: S9, cienStep: S8, stepHand: { at: T, by: 'Ann', from: S8, to: S9 }, delv: false })), O('WO-X3', SH({ delv: false })), O('WO-X4', { step: S7, cienStep: S7, delv: true, delDelivAt: T3, delDone: true, delivBy: 'Dan' })];
      const grab = async (html, bring) => { const S2 = makeServer({ id: 'main', version: 1, nid: 90, settings: {}, orders: ords }); const t = await open(browser, S2, { now: NOW });
        if (html) { await t.page.route(u => /^https:\/\/wpf\.test\/(\?.*)?$/.test(String(u)), r => r.fulfill({ status: 200, contentType: 'text/html', body: html })); await t.page.goto('https://wpf.test/?view=office'); await t.page.waitForFunction(() => typeof analyzeImport === 'function'); await t.page.evaluate(() => loadDB()); await w(400); }
        if (bring) await t.page.evaluate(() => { shipBackApply(DB.orders.find(o => o.wo === 'WO-X3'), 'Ann'); });
        await t.page.evaluate(() => { DB.orders.find(o => o.wo === 'WO-X1').plannedWeek = '2026-12-21'; });
        const x = await xchg(t.page); await t.close(); return JSON.parse(x); };
      const m = await grab(MAIN, true), b = await grab(null, true);
      const bNames = b.map(s => s[0]), mNames = m.map(s => s[0]);
      // RE-POINTED (Tester, PM upload 15 Dec): once main has the "Brought back" sheet itself (main 50bba85, PR #33), the sheet names must simply be the same
      const mainHasBack = mNames.includes('Brought back');
      rec('E4 Changes Excel: the sheets main has are the same names in the same order, "Brought back" appended last' + (mainHasBack ? ' (main already has it: same sheets)' : ''), JSON.stringify(bNames.slice(0, mNames.length)) === JSON.stringify(mNames) && (mainHasBack ? bNames.length === mNames.length : bNames.length === mNames.length + 1) && bNames[bNames.length - 1] === 'Brought back', JSON.stringify({ main: mNames, branch: bNames }));
      const diff = mNames.filter((n, i) => JSON.stringify(m[i]) !== JSON.stringify(b[i]));
      rec('E4 …and every sheet main has is cell-for-cell the same', !diff.length, JSON.stringify(diff) + ' ' + (diff[0] ? JSON.stringify(m[mNames.indexOf(diff[0])]).slice(0, 300) + ' VS ' + JSON.stringify(b[mNames.indexOf(diff[0])]).slice(0, 300) : ''));
    }

    // ============ two PCs: one applies the reversing import while the driver ticks it DELIVERED on his phone
    {
      const S3 = makeServer({ id: 'main', version: 1, nid: 90, settings: {}, orders: [O('WO-T1', SH(Object.assign({}, BK, { delLoadedAt: T, ldBy: 'Dan' }))), O('WO-T2', SH(Object.assign({}, BK, { delLoadedAt: T, ldBy: 'Dan' }))), O('WO-L5', { step: S5, cienStep: S5, delv: false })] });
      const pc = await open(browser, S3, { now: NOW }), ph = await open(browser, S3, { now: NOW, role: 'driver' });
      await ph.page.evaluate(() => { localStorage.setItem('wpfDrvName', 'Dan'); localStorage.setItem('wpfDrvVeh', 'VOLVO'); localStorage.setItem('wpfDrvDay', 'Wed|2026-12-14'); window.confirm = () => true; render(); });
      // T1: phone ticks first (saved), then the PC applies an import reversing it (preview opened before the tick)
      const pv2 = await imp(pc.page, [row('WO-T1', S7), row('WO-T2', S7), row('WO-L5', S5)], false);
      await ph.page.evaluate(() => document.querySelector('[data-ddv="WO-T1"]').click()); await w(2500);
      await pc.page.evaluate(() => { window.confirm = () => true; document.getElementById('imp-apply').click(); }); await who(pc.page, 'Ann'); await w(2500);
      // T2: phone ticks while the PC's apply is saving (no reload on the phone in between)
      await ph.page.evaluate(() => document.querySelector('[data-ddv="WO-T2"]') && document.querySelector('[data-ddv="WO-T2"]').click()); await w(4000);
      await pc.page.evaluate(() => loadDB()); await w(500);
      const s1 = S3.row.orders.find(o => o.wo === 'WO-T1'), s2 = S3.row.orders.find(o => o.wo === 'WO-T2');
      const show = o => ({ step: o.step, sa: o.shippedAt || '', delDay: o.delDay || '', deliv: o.delDelivAt || '', by: o.delivBy || '', rebook: o.delRebook ? o.delRebook.why : '', log: (o.log || []).slice(-2).map(x => x.what) });
      info('T1 phone ticked DELIVERED, then the PC applied the reversing import — database copy', JSON.stringify(show(s1)));
      info('T2 PC applied the reversing import, then the phone (not refreshed) ticked DELIVERED — database copy', JSON.stringify(show(s2)));
      rec('T the job is never left half-and-half (shipped with step 7, or reversed but still on the old van with no tick)', [s1, s2].every(o => !(o.shippedAt && o.step === S7) && !(!o.shippedAt && o.delDay && !o.delDelivAt && o.delRebook)), JSON.stringify([show(s1), show(s2)]));
      rec('T the driver\'s DELIVERED tick is not lost without trace (on the job or in its history) in either order', [s1, s2].every(o => !!o.delDelivAt || /Dan/.test((o.log || []).map(x => x.what).join(' '))), JSON.stringify([show(s1), show(s2)]));
      rec('T no page errors', !(S3.errors || []).length && !(pc.server.errors || []).length && !(ph.server.errors || []).length, (S3.errors || []).join(' | '));
      await pc.close(); await ph.close();
    }
  } catch (e) { rec('test crashed', false, e.stack); }
  await L.done(browser);
})();
