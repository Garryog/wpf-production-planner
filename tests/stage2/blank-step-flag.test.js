// Health check 7 Dec 2026: WO-BI-2857-5 (Elliotts Emmet Road) came in with the 3 Dec Cienapps import with a blank step and nobody
// was told. A NEW job with no readable Cienapps step must be flagged in the import preview ("no Cienapps step — check in Cienapps");
// the step is never invented, existing jobs are handled as before, and the coded-WO fold (cf26) keeps a coded line's step.
// Fake Supabase only. Run: node tests/stage2/blank-step-flag.test.js
const H = require('../harness');
const res = [];
const rec = (name, ok, detail) => { res.push({ name, ok }); console.log((ok ? 'PASS ' : 'FAIL ') + name + (detail ? '  -> ' + String(detail).replace(/\s+/g, ' ').slice(0, 300) : '')); };
const HDR = ['WO #', 'Title', 'Customer', 'Due Date', 'Step', 'Sub-Total', 'Reference'];
const row = (wo, step, title) => [wo, title || 'EMMET ROAD ' + wo, 'Elliotts', '2026-12-10', step, 1200, ''];
const FLAG = /no Cienapps step — check in Cienapps/;

(async () => {
  const browser = await H.chromium.launch();
  const fresh = async (orders = []) => H.open({ browser, now: '2026-12-03T10:00:00Z', row: { id: 'main', orders, nid: 5, settings: {} } });
  const flagOf = (plan, wo) => ((plan && plan.flagged) || []).filter(f => f.wo === wo).map(f => f.why).join(' | ');
  let t, r;
  try {
    // 1. the live case: BI siblings at 7. ASSEMBLY COMPLETE, one with a blank step cell; main WOs not in the file
    t = await fresh();
    r = await H.importAoa(t.page, [HDR, row('WO-BI-2857-1', '7. ASSEMBLY COMPLETE'), row('WO-BI-2857-4', '7. ASSEMBLY COMPLETE'), row('WO-BI-2857-5', ''), row('WO-BI-2857-6', '7. ASSEMBLY COMPLETE')]);
    const n5 = (r.plan.newOrders || []).find(o => o.wo === 'WO-BI-2857-5');
    rec('blank step cell: WO-BI-2857-5 is still a new job', !!n5, (r.plan.newOrders || []).map(o => o.wo).join());
    rec('…and is flagged "no Cienapps step — check in Cienapps"', FLAG.test(flagOf(r.plan, 'WO-BI-2857-5')), flagOf(r.plan, 'WO-BI-2857-5'));
    rec('…the flag is in the preview the office sees (⚑ Flagged)', /Flagged/.test(r.iprev) && FLAG.test(r.iprev), r.iprev.slice(0, 300));
    rec('…its step is NOT invented (step blank, no cienStep)', n5 && n5.step === '' && n5.cienStep === undefined, JSON.stringify(n5 && [n5.step, n5.cienStep]));
    rec('normal siblings (step 7) are NOT flagged for a missing step', ['WO-BI-2857-1', 'WO-BI-2857-4', 'WO-BI-2857-6'].every(w => !FLAG.test(flagOf(r.plan, w))), ['WO-BI-2857-1', 'WO-BI-2857-4', 'WO-BI-2857-6'].map(w => w + ':' + flagOf(r.plan, w)).join(' '));
    rec('…and keep their step 7. ASSEMBLY COMPLETE (coded line not folded: its own step)', (r.plan.newOrders || []).filter(o => /WO-BI-2857-[146]$/.test(o.wo)).every(o => o.step === '7. ASSEMBLY COMPLETE' && o.cienStep === '7. ASSEMBLY COMPLETE'), JSON.stringify((r.plan.newOrders || []).map(o => [o.wo, o.step])));
    await t.page.evaluate(() => applyImport(IMPPLAN));
    const ap = await t.page.evaluate(() => { const o = DB.orders.find(x => x.wo === 'WO-BI-2857-5'); return o ? [o.step, o.cienStep === undefined] : null; });
    rec('after Apply: the job is on the board with a blank step (nothing guessed)', ap && ap[0] === '' && ap[1], JSON.stringify(ap));
    await t.close();

    // 2. step cell holding only spaces, and a step column header with trailing spaces (Cienapps habit)
    t = await fresh();
    r = await H.importAoa(t.page, [['WO #', 'Title', 'Customer', 'Due Date', 'Step  ', 'Sub-Total'], ['WO-2900-1', 'A', 'C', '2026-12-10', '   ', 100], ['WO-2900-2', 'B', 'C', '2026-12-10', '7. ASSEMBLY COMPLETE  ', 100]]);
    rec('step cell with only spaces → flagged', FLAG.test(flagOf(r.plan, 'WO-2900-1')), flagOf(r.plan, 'WO-2900-1'));
    const s2 = (r.plan.newOrders || []).find(o => o.wo === 'WO-2900-2');
    rec('"Step  " header and "7. ASSEMBLY COMPLETE  " value (trailing spaces) are read, trimmed, not flagged', s2 && s2.step === '7. ASSEMBLY COMPLETE' && !FLAG.test(flagOf(r.plan, 'WO-2900-2')), JSON.stringify(s2 && s2.step) + ' ' + flagOf(r.plan, 'WO-2900-2'));
    await t.close();

    // 3. a file with no Step column at all: every new job is flagged (none of them has a Cienapps step)
    t = await fresh();
    r = await H.importAoa(t.page, [['WO #', 'Title', 'Customer', 'Due Date', 'Sub-Total'], ['WO-2901-1', 'A', 'C', '2026-12-10', 100]]);
    rec('no Step column: the new job is flagged too', FLAG.test(flagOf(r.plan, 'WO-2901-1')), flagOf(r.plan, 'WO-2901-1'));
    await t.close();

    // 4. coded-WO fold (cf26) keeps the step: folded into a main WO in the file, and kept as its own job when the main WO is shipped on the board
    t = await fresh([H.order({ wo: 'WO-2858-5', step: '9. JOB SHIPPED', shippedAt: '2026-11-20T09:00:00Z', plannedWeek: '' })]);
    r = await H.importAoa(t.page, [HDR, row('WO-2857-2', '5. WORK ORDER PROCESSED'), row('WO-BI-2857-2', '7. ASSEMBLY COMPLETE'), row('WO-BI-2858-5', '7. ASSEMBLY COMPLETE')]);
    const fd = (r.plan.folds || []).find(f => f.code && f.wo === 'WO-BI-2857-2');
    const m2 = (r.plan.newOrders || []).find(o => o.wo === 'WO-2857-2');
    rec('fold: WO-BI-2857-2 folded into WO-2857-2 keeps its step in the fold note', fd && fd.step === '7. ASSEMBLY COMPLETE' && m2 && m2.codes && m2.codes['WO-BI-2857-2'] && m2.codes['WO-BI-2857-2'].step === '7. ASSEMBLY COMPLETE', JSON.stringify([fd, m2 && m2.codes]));
    rec('…the main job keeps its OWN step (5), not flagged', m2 && m2.step === '5. WORK ORDER PROCESSED' && !FLAG.test(flagOf(r.plan, 'WO-2857-2')), m2 && m2.step);
    const b5 = (r.plan.newOrders || []).find(o => o.wo === 'WO-BI-2858-5');
    rec('coded line whose main WO is shipped: its own job WITH its step, not flagged', b5 && b5.step === '7. ASSEMBLY COMPLETE' && !FLAG.test(flagOf(r.plan, 'WO-BI-2858-5')), JSON.stringify(b5 && b5.step) + ' ' + flagOf(r.plan, 'WO-BI-2858-5'));
    await t.close();

    // 5. existing jobs are handled exactly as before: a blank step in the file is not flagged and changes nothing
    t = await fresh([H.order({ wo: 'WO-2857-9', step: '6. JOB CUT COMPLETE', cienStep: '6. JOB CUT COMPLETE', value: 1200, dueDate: '2026-12-10', origDueDate: '2026-12-10', title: 'EMMET ROAD WO-2857-9', customer: 'Elliotts' })]);
    r = await H.importAoa(t.page, [HDR, row('WO-2857-9', '')]);
    rec('existing job + blank step in the file: no "no Cienapps step" flag, no step change', !FLAG.test(flagOf(r.plan, 'WO-2857-9')) && !(r.plan.updates || []).some(u => u.wo === 'WO-2857-9' && u.set && 'step' in u.set), JSON.stringify([flagOf(r.plan, 'WO-2857-9'), r.plan.updates]));
    await t.close();
  } catch (e) { rec('test ran without an error', false, e && e.stack); }
  await browser.close();
  const f = res.filter(x => !x.ok).length;
  console.log(`\n${res.length - f} passed, ${f} failed`);
  process.exit(f ? 1 : 0);
})();
