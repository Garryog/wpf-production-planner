// Set step on the sequence page = the same as the Capacity Board's step box (Garry 16 Dec). Fake Supabase only.
// 1. job identical after the same change on the board and on the sequence page (5→6, 5→7, 5→8; Cienapps / estimated / hand hours;
//    a hand-untick at that step respected). 11. hours rules: 7/8 → 0 (hand hours kept), the week's total drops on the board,
//    office back below 7 = what a real import does for that job, WO-BI / WO-PF / no value. Board behaviour for steps 1–6 is
//    byte-identical to main 4ce7ca5 (the code before this branch).
const L = require('./sslib.js'); const { H, sleep, J, rec } = L;
const CASES = [
  { n: '5→6 Cienapps hours', from: '5. WORK ORDER PROCESSED', to: '6. JOB CUT COMPLETE', f: { hoursSrc: 'cien', hours: 6 } },
  { n: '5→7 Cienapps hours', from: '5. WORK ORDER PROCESSED', to: '7. ASSEMBLY COMPLETE', f: { hoursSrc: 'cien', hours: 6 } },
  { n: '5→8 estimated hours', from: '5. WORK ORDER PROCESSED', to: '8. PALLETED', f: { hoursSrc: 'est', hoursEstimated: true, hours: 4 } },
  { n: '5→7 hand hours', from: '5. WORK ORDER PROCESSED', to: '7. ASSEMBLY COMPLETE', f: { hoursSrc: 'hand', hours: 9 } },
  { n: '5→7 untick at 8 respected', from: '5. WORK ORDER PROCESSED', to: '7. ASSEMBLY COMPLETE', f: { hoursSrc: 'cien', hours: 6, delvOverride: '8. PALLETED' } },
  { n: '5→6 untick at 6 respected', from: '5. WORK ORDER PROCESSED', to: '6. JOB CUT COMPLETE', f: { hoursSrc: 'cien', hours: 6, delvOverride: '6. JOB CUT COMPLETE' } },
];
const seedWith = f => r => Object.assign(r.orders.find(o => o.wo === 'WO-3'), { cienStep: f.from, plannedWeek: '2026-10-19' }, f);
(async () => {
  const browser = await H.chromium.launch();
  for (const c of CASES) {
    const f = Object.assign({ step: c.from }, c.f);
    const SB = L.setup(seedWith(Object.assign({ from: c.from }, f))), SQ = L.setup(seedWith(Object.assign({ from: c.from }, f)));
    const b = await L.offDev(browser, SB, 'Ann Office'); await L.boardStep(b.page, 'WO-3', c.to); await L.settle(b.page);
    const pm = await L.pmDev(browser, SQ, 'John Burke'); await L.hookConfirm(pm.page);
    const r = await L.tapStep(pm.page, 'WO-3', c.to); await L.settle(pm.page);
    const jb = L.strip(L.job(SB, 'WO-3')), jq = L.strip(L.job(SQ, 'WO-3'));
    rec('1 [' + c.n + '] sequence page leaves the job identical to the board (all fields but history wording / time)', r === 'ok' && J(jb) === J(jq) && jq.step === c.to, J({ r, board: jb, seq: jq }));
    const lb = L.job(SB, 'WO-3').log.map(l => l.what.replace(' (set on the sequence page)', '').replace(/by .*$/, '')), lq = L.job(SQ, 'WO-3').log.map(l => l.what.replace(' (set on the sequence page)', '').replace(/by .*$/, ''));
    rec('1 [' + c.n + '] the same history lines (bar "(set on the sequence page)" and the name)', J(lb) === J(lq), J({ lb, lq }));
    if (/untick/.test(c.n)) rec('1 [' + c.n + '] a hand-untick at/after that step is respected (not ticked for 🚚)', !jq.delv && !jb.delv, J({ seq: jq.delv, board: jb.delv }));
    else if (/→[678]/.test(c.n)) rec('1 [' + c.n + '] ticked for 🚚 Deliveries — To plan (no van / day)', jq.delv === true && !jq.delDay && !jq.delVeh, J(jq));
    if (/→[78]/.test(c.n)) rec('11 [' + c.n + '] hours: ' + (c.f.hoursSrc === 'hand' ? 'hand hours KEPT' : '→ 0 (off the capacity)'), c.f.hoursSrc === 'hand' ? jq.hours === 9 && jq.hoursSrc === 'hand' : jq.hours === 0, J({ hours: jq.hours, src: jq.hoursSrc }));
    await b.close(); await pm.close();
  }
  // ---- 11: week total on the board drops at once (PM sets 7 on the sequence page, office board reloads)
  {
    const S = L.setup(r => { const g = w => r.orders.find(o => o.wo === w); Object.assign(g('WO-3'), { hoursSrc: 'cien', hours: 6, plannedWeek: '2026-10-26', step: '5. WORK ORDER PROCESSED' }); Object.assign(g('WO-7'), { hoursSrc: 'cien', hours: 3 }); });
    const off = await L.offDev(browser, S, 'Ann Office'); const before = await L.weekHrs(off.page, '2026-10-26');
    const pm = await L.pmDev(browser, S, 'John Burke'); await L.hookConfirm(pm.page);
    await L.tapStep(pm.page, 'WO-3', '8. PALLETED'); await L.settle(pm.page);
    await L.reload(off.page); const after = await L.weekHrs(off.page, '2026-10-26');
    rec('11 week total on the Capacity Board drops by the job\'s 6h after a PM sets 8 on the sequence page', parseFloat(before) - parseFloat(after) === 6, J({ before, after }));
    // the hours box on the board for that job reads 0
    const hb = await off.page.evaluate(() => { tab = 'b'; render(); const i = document.querySelector('[data-hi="WO-3"]'); return i ? i.value : 'none'; });
    rec('11 board hours box for the job reads 0', hb === '0', hb);
    const lg = L.job(S, 'WO-3').log.map(l => l.what);
    rec('11 hours change is logged on the job ("Hours 6 → 0 (at 8. PALLETED …")', lg.some(w => /^Hours 6 → 0 \(at 8\. PALLETED/.test(w)), J(lg));
    await off.close(); await pm.close();
  }
  // ---- 11: office moves BACK below 7 → hours worked out as a real import (no Hours column) does for that job and step
  for (const k of [{ wo: 'WO-3', value: 4000 }, { wo: 'WO-BI-77', value: 4000 }, { wo: 'WO-PF-5', value: 9000 }, { wo: 'WO-3', value: 0 }]) {
    const S = L.setup(r => { const o = r.orders.find(o => o.wo === 'WO-3'); Object.assign(o, { wo: k.wo, value: k.value, step: '7. ASSEMBLY COMPLETE', cienStep: '7. ASSEMBLY COMPLETE', hours: 0, hoursSrc: 'est', hoursEstimated: false, plannedWeek: '2026-10-26' }); },
      { rows: [['QA', { wo: k.wo, floor: 'T09', unit: '13' }]] });
    const off = await L.offDev(browser, S, 'Ann Office'); await L.hookConfirm(off.page);
    await off.page.evaluate(() => { seqOpen('P1'); }); await sleep(900);
    const r = await L.tapStep(off.page, k.wo, '5. WORK ORDER PROCESSED'); await L.settle(off.page);
    const got = L.job(S, k.wo);
    const want = await off.page.evaluate(({ wo, value }) => importHours(woKey(wo), '5. WORK ORDER PROCESSED', value, null), k);
    // and a REAL import of the same job: planner at 5 with the 0h from the rule, Cienapps file at 5 with NO Hours column
    const S2 = L.setup(r => { const o = r.orders.find(o => o.wo === 'WO-3'); Object.assign(o, { wo: k.wo, value: k.value, step: '5. WORK ORDER PROCESSED', cienStep: '7. ASSEMBLY COMPLETE', hours: 0, hoursSrc: 'est', hoursEstimated: false, plannedWeek: '2026-10-26' }); }, { rows: [['QA', { wo: k.wo, floor: 'T09', unit: '13' }]] });
    const o2 = await L.offDev(browser, S2, 'Ann Office');
    await L.importFile(o2.page, [[k.wo, 'HOUSE TYPE C', 'Aderrig Homes', L.xl('2026-12-03'), '5. WORK ORDER PROCESSED', k.value]]);
    await L.settle(o2.page); const imp = L.job(S2, k.wo);
    rec('11 office back 7→5 [' + k.wo + ' value ' + k.value + ']: hours = what a REAL import gives that job at 5 (no Hours column)', got.hours === imp.hours && got.hoursSrc === imp.hoursSrc && !!got.hoursEstimated === !!imp.hoursEstimated, J({ seq: [got.hours, got.hoursSrc, got.hoursEstimated], import: [imp.hours, imp.hoursSrc, imp.hoursEstimated] }));
    await off.close(); await o2.close();
  }
  // ---- 11: Board steps 1–6 byte-identical to main 4ce7ca5 (same clicks on main's code and on this branch)
  if (!L.MAIN_HTML) rec('11 main 4ce7ca5 code available (git show origin/main:index.html)', false, 'no origin/main');
  else for (const c of [['3. READY FOR UPLOAD', '5. WORK ORDER PROCESSED', 'cien'], ['3. READY FOR UPLOAD', '6. JOB CUT COMPLETE', 'est'], ['1. DRAWING', '2. NO SITE MEASURE DONE', 'hand'], ['5. WORK ORDER PROCESSED', '4. READY FOR PRODUCTION', 'est'], ['6. JOB CUT COMPLETE', '1. DRAWING', 'cien']]) {
    const seed = r => Object.assign(r.orders.find(o => o.wo === 'WO-3'), { step: c[0], cienStep: c[0], hours: 5, hoursSrc: c[2], hoursEstimated: c[2] === 'est', plannedWeek: '2026-10-26' });
    const SM = L.setup(seed), SB = L.setup(seed);
    const m = await L.offDev(browser, SM, 'Ann Office'); await L.swapHtml(m, L.MAIN_HTML, 'office'); await m.page.evaluate(() => sessionStorage.setItem('wpfWho', 'Ann Office'));
    const b = await L.offDev(browser, SB, 'Ann Office');
    await L.boardStep(m.page, 'WO-3', c[1]); await L.boardStep(b.page, 'WO-3', c[1]); await L.settle(m.page); await L.settle(b.page);
    const jm = L.strip(L.job(SM, 'WO-3')), jb = L.strip(L.job(SB, 'WO-3'));
    const lm = L.job(SM, 'WO-3').log.map(l => [l.what, l.by]), lb = L.job(SB, 'WO-3').log.map(l => [l.what, l.by]);
    rec('11 board ' + c[0].slice(0, 2) + '→' + c[1].slice(0, 2) + ' (' + c[2] + ' hours): job byte-identical to main 4ce7ca5, same history lines', J(jm) === J(jb) && J(lm) === J(lb), J({ main: jm, branch: jb, lm, lb }));
    await m.close(); await b.close();
  }
  // ---- 11 (info): the board's 7 → 5 by the office DOES change on this branch (hours worked out again) — main left the 0h
  {
    const seed = r => Object.assign(r.orders.find(o => o.wo === 'WO-3'), { step: '7. ASSEMBLY COMPLETE', cienStep: '7. ASSEMBLY COMPLETE', hours: 0, hoursSrc: 'est', plannedWeek: '2026-10-26' });
    const SM = L.setup(seed), SB = L.setup(seed);
    const m = await L.offDev(browser, SM, 'Ann Office'); await L.swapHtml(m, L.MAIN_HTML, 'office'); await m.page.evaluate(() => sessionStorage.setItem('wpfWho', 'Ann Office'));
    const b = await L.offDev(browser, SB, 'Ann Office');
    await L.boardStep(m.page, 'WO-3', '5. WORK ORDER PROCESSED'); await L.boardStep(b.page, 'WO-3', '5. WORK ORDER PROCESSED'); await L.settle(m.page); await L.settle(b.page);
    console.log('INFO board 7→5 hours: main ' + L.job(SM, 'WO-3').hours + 'h, branch ' + L.job(SB, 'WO-3').hours + 'h (the plan says the board also re-works est hours)');
    rec('11 board 7→5 (office, 0h from the rule): branch re-works the hours (plan) — not left at 0h', L.job(SB, 'WO-3').hours > 0, L.job(SB, 'WO-3').hours);
    await m.close(); await b.close();
  }
  await browser.close(); L.finish();
})().catch(e => { console.error(e); process.exit(2); });
