// Set step on the sequence page — ROUND 2 re-test (Tester, 16 Dec): Undo refused once Cienapps has the step (B),
// the two-screen step clash (C — round 3: the clash fix seqStepMergeFix was removed, main's merge is back), the badge tooltip stepTip (D), an old main screen alongside (E).
// Fake Supabase only — nothing reaches the live project. Run: node tests/seq-step/t6-round2.test.js
const L = require('./sslib.js'); const { H, sleep, J, rec } = L;
const PU = require('../pm-upload/lib.js');
const HDRH = ['WO # ', 'Title ', 'Customer ', 'Due Date ', 'Step ', 'Sub-Total ', 'Hours '];
const S5 = '5. WORK ORDER PROCESSED', S6 = '6. JOB CUT COMPLETE', S7 = '7. ASSEMBLY COMPLETE', S8 = '8. PALLETED', S9 = '9. JOB SHIPPED';
const row = (wo, step, hrs) => [wo, 'HOUSE', 'Aderrig Homes', L.xl('2026-12-03'), step, 4000, hrs];
const seed = r => { const g = w => r.orders.find(o => o.wo === w);
  Object.assign(g('WO-3'), { step: S5, cienStep: S5, hoursSrc: 'cien', hours: 6, plannedWeek: '2026-10-26' });
  Object.assign(g('WO-4'), { step: S5, cienStep: S5, hoursSrc: 'cien', hours: 4 }); };
const pageJob = (p, wo) => p.evaluate(wo => JSON.parse(JSON.stringify(DB.orders.find(x => x.wo === wo))), wo);
const undo = async p => { await L.hookConfirm(p); const r = await p.evaluate(() => { const b = document.getElementById('seq-stepundo'); if (!b) return 'no undo button'; b.click(); return 'ok'; }); await sleep(2200); await L.settle(p);
  const d = await p.evaluate(() => [...document.querySelectorAll('.seq-stdlg')].map(x => x.innerText.replace(/\s+/g, ' ')).join(' | ') + ' || toast: ' + ((document.getElementById('toast') || {}).textContent || ''));
  await L.closeDlg(p); return r + ' :: ' + d; };
const patches = S => +S.row.version || 0; // the database version: a write bumps it
// another screen's save landing in the database (what a new-code screen would have written), version bumped
const inject = (S, wo, f, line) => { const o = S.row.orders.find(x => x.wo === wo); Object.assign(o, f); if (line) o.log = (o.log || []).concat([{ at: new Date().toISOString(), by: line.by, what: line.what }]); S.row.version = (+S.row.version || 1) + 1; };
const mergeLines = o => (o.log || []).filter(l => /auto-merge/.test(l.by || '') || /two screens/.test(l.what || '')).map(l => l.what);
// tap a step and wait until the change is made on the page but NOT yet saved (sched's 1.2 s timer pending)
async function tapUnsaved(p, wo, step) {
  const r = await p.evaluate(({ wo, step }) => { const b = [...document.querySelectorAll('[data-seqstep]')].find(x => x.dataset.seqstep === wo); if (!b) return 'no button'; b.click();
    const s = [...document.querySelectorAll('.seq-stdlg [data-seqstp]')].find(x => x.dataset.seqstp === step); if (!s || s.disabled) return 'no/disabled step'; s.click(); return 'ok'; }, { wo, step });
  for (let i = 0; i < 60; i++) { if (await p.evaluate(wo => !!(SEQ_STEP_UNDO && SEQ_STEP_UNDO.items.some(i => i.wo === wo)) && !!saveT && !SAVING, wo)) break; await sleep(25); }
  return r;
}
(async () => {
  const browser = await H.chromium.launch();
  // ================= B. Undo refused once Cienapps has the step =================
  const caseImport = async (label, cienStep, opt = {}) => {
    const S = L.setup(seed); const off = await L.offDev(browser, S, 'Ann Office'), pm = await L.pmDev(browser, S, 'John Burke'); await L.hookConfirm(pm.page);
    await L.tapStep(pm.page, 'WO-3', S7); await L.settle(pm.page);
    await L.reload(off.page);
    await L.importFile(off.page, [row(opt.wo || 'WO-3', cienStep, 0)], HDRH); await L.settle(off.page);
    await L.reload(pm.page); await L.pmSeq(pm.page);
    const before = L.job(S, 'WO-3'), dbBefore = J(S.row.orders), pBefore = await pageJob(pm.page, 'WO-3'), n0 = patches(S);
    const d = await undo(pm.page); await sleep(1500); await L.settle(pm.page);
    const after = L.job(S, 'WO-3');
    const out = { label, d, before: { step: before.step, cien: before.cienStep, hours: before.hours }, after: { step: after.step, cien: after.cienStep, hours: after.hours, hoursSrc: after.hoursSrc, delv: !!after.delv, storeAt: !!after.storeAt }, writes: patches(S) - n0, same: J(S.row.orders) === dbBefore, pSame: J(await pageJob(pm.page, 'WO-3')) === J(pBefore) };
    await off.close(); await pm.close(); return out;
  };
  {
    const r = await caseImport('import 7', S7);
    rec('B1 PM 5→7, import says 7: Undo refused with "Cienapps has the step now — … WO-3: Cienapps now has 7 — not undone"', r.after.step === S7 && /Cienapps has the step now/.test(r.d) && /WO-3: Cienapps now has 7 — not undone/.test(r.d), J(r));
    rec('B1 refusal leaves the database byte-identical and writes nothing; the page copy of WO-3 unchanged', r.same && r.writes === 0 && r.pSame, J({ writes: r.writes, same: r.same, pSame: r.pSame }));
  }
  {
    const r = await caseImport('import 8', S8);
    rec('B2 import says 8 (past the 7 set): Undo refused, step stays 8', r.after.step === S8 && /not undone/.test(r.d) && r.same, J(r));
  }
  {
    const r = await caseImport('import 6', S6);
    console.log('INFO B3 import 6 then Undo: ' + J(r));
    // round 3 (coordinator): re-pointed — Undo never puts the planner behind Cienapps. Cienapps moved to 6, past the 5 Undo would go back to → refused
    rec('B3 import says 6 (past the 5 Undo would go back to): Undo refused, "WO-3: Cienapps now has 6 — not undone", nothing written', r.after.step === S7 && /WO-3: Cienapps now has 6 — not undone/.test(r.d) && r.same && r.writes === 0, J(r));
    rec('B3 [check result is sane] after that Undo the planner is NOT behind Cienapps (step not 5 while Cienapps says 6)', !(r.after.step === S5 && r.after.cien === S6), J(r.after));
  }
  {
    const r = await caseImport('unrelated', S7, { wo: 'WO-4' });
    rec('B4 import of an unrelated job (WO-4 at 7): Undo of WO-3 allowed → 5, hours 6 cien', r.after.step === S5 && r.after.hours === 6 && r.after.hoursSrc === 'cien', J(r));
  }
  // office ship then import 9 / 7
  for (const [lab, cs] of [['9', S9], ['7', S7]]) {
    const S = L.setup(r => { seed(r); Object.assign(r.orders.find(o => o.wo === 'WO-3'), { delv: true, delVeh: 'VOLVO', delDay: 'Thu', delWk: '2026-10-19' }); });
    const off = await L.offDev(browser, S, 'Ann Office'); await L.hookConfirm(off.page); await off.page.evaluate(() => seqOpen('P1')); await sleep(900);
    await L.tapStep(off.page, 'WO-3', S9); await L.settle(off.page); await L.closeDlg(off.page);
    await L.importFile(off.page, [row('WO-3', cs, 0)], HDRH); await L.settle(off.page);
    await off.page.evaluate(() => { document.querySelectorAll('.pod-ovl').forEach(x => x.remove()); tab = 'b'; render(); seqOpen('P1'); }); await sleep(900);
    const b = L.job(S, 'WO-3'), n0 = patches(S), dbB = J(S.row.orders);
    const d = await undo(off.page); const a = L.job(S, 'WO-3');
    const res = { d, before: { step: b.step, cien: b.cienStep, sh: !!b.shippedAt }, after: { step: a.step, cien: a.cienStep, sh: !!a.shippedAt, stepHand: a.stepHand || null, hours: a.hours, delv: !!a.delv }, writes: patches(S) - n0 };
    console.log('INFO B5 office ship then import ' + lab + ': ' + J(res));
    if (lab === '9') rec('B5 office ship, then import says 9: Undo refused, still shipped, nothing written', a.step === S9 && !!a.shippedAt && /Cienapps now has 9/.test(d) && res.writes === 0 && J(S.row.orders) === dbB, J(res));
    else {
      // round 3 (coordinator): re-pointed — Cienapps moved to 7, past the 5 Undo would go back to → refused, still shipped
      rec('B5 office ship, then import says 7: Undo refused, still shipped, "WO-3: Cienapps now has 7 — not undone", nothing written', a.step === S9 && !!a.shippedAt && /WO-3: Cienapps now has 7 — not undone/.test(d) && res.writes === 0 && J(S.row.orders) === dbB, J(res));
      rec('B5 [sane] after that Undo the planner is not behind Cienapps (not 5 while Cienapps says 7)', !(a.step === S5 && a.cienStep === S7), J(res.after));
    }
    await off.close();
  }
  // office move back 7 → 5 with Cienapps 7, then Undo
  {
    const S = L.setup(r => { seed(r); Object.assign(r.orders.find(o => o.wo === 'WO-3'), { step: S7, cienStep: S7, hours: 0 }); });
    const off = await L.offDev(browser, S, 'Ann Office'); await L.hookConfirm(off.page); await off.page.evaluate(() => seqOpen('P1')); await sleep(900);
    const r1 = await L.tapStep(off.page, 'WO-3', S5); await L.settle(off.page); const mid = L.job(S, 'WO-3').step;
    await off.page.evaluate(() => { document.querySelectorAll('.pod-ovl').forEach(x => x.remove()); seqOpen('P1'); }); await sleep(700);
    const d = await undo(off.page);
    rec('B6 office moves 7 → 5 while Cienapps has 7, then Undo: allowed, back to 7', r1 === 'ok' && mid === S5 && L.job(S, 'WO-3').step === S7 && /put back/.test(d), J({ r1, mid, now: L.job(S, 'WO-3').step, d }));
    await off.close();
  }
  // batch: WO-3 + WO-4 set to 7 (ticked rows), import WO-3 at 7 → Undo puts WO-4 back, WO-3 listed
  {
    const S = L.setup(seed); const off = await L.offDev(browser, S, 'Ann Office'), pm = await L.pmDev(browser, S, 'John Burke'); const q = pm.page; await L.hookConfirm(q);
    await q.evaluate(() => { const tk = seqTicks('P1'); tk.clear(); ['QA', 'QB'].forEach(i => tk.add(i)); render(); document.querySelector('[data-seqsteptool]').click();
      [...document.querySelectorAll('.seq-stdlg [data-seqstpb]')].find(x => x.dataset.seqstpb === '7. ASSEMBLY COMPLETE').click(); }); await sleep(2500); await L.settle(q);
    await L.closeDlg(q);
    const set = [L.job(S, 'WO-3').step, L.job(S, 'WO-4').step];
    await L.reload(off.page); await L.importFile(off.page, [row('WO-3', S7, 0)], HDRH); await L.settle(off.page);
    await L.reload(q); await L.pmSeq(q);
    const d = await undo(q);
    rec('B7 batch: WO-4 put back to 5, WO-3 refused and listed "WO-3: Cienapps now has 7 — not undone"', J(set) === J([S7, S7]) && L.job(S, 'WO-4').step === S5 && L.job(S, 'WO-3').step === S7 && /1 put back/.test(d) && /WO-3: Cienapps now has 7 — not undone/.test(d) && !/WO-4: Cienapps/.test(d), J({ set, w3: L.job(S, 'WO-3').step, w4: L.job(S, 'WO-4').step, d }));
    await off.close(); await pm.close();
  }
  // a PM upload (PR #34) confirming the step counts like an office import
  {
    const S = L.setup(seed); const pm = await L.pmDev(browser, S, 'John Burke'); const p = pm.page; await L.hookConfirm(p);
    await L.tapStep(p, 'WO-3', S7); await L.settle(p);
    await PU.upload(p, [PU.HDR, PU.R('WO-3', 'Aderrig Homes', S7, '2026-12-03', { floor: 'T09', unit: '13' })]);
    const v = await PU.view(p); await PU.apply(p); await L.settle(p);
    const c = L.job(S, 'WO-3').cienStep;
    await L.closeDlg(p); await L.pmSeq(p);
    const n0 = patches(S); const d = await undo(p);
    rec('B8 PM upload brings Cienapps to 7: Undo refused like after an office import, nothing written', c === S7 && L.job(S, 'WO-3').step === S7 && /Cienapps now has 7/.test(d) && patches(S) - n0 === 0, J({ cien: c, step: L.job(S, 'WO-3').step, d, writes: patches(S) - n0, head: v && v.head }));
    await pm.close();
  }
  // ================= C. the noteMerge step-clash fix =================
  // C1: ordinary edits on another screen (dates / notes / delivery tick) on a job whose step this screen set earlier — no clash → nothing changed by the fix
  {
    const S = L.setup(seed); const pm = await L.pmDev(browser, S, 'John Burke'); const p = pm.page; await L.hookConfirm(p);
    await L.tapStep(p, 'WO-3', S7); await L.settle(p);
    inject(S, 'WO-3', { notes: 'office note', dueDate: '2026-12-10', delDay: 'Fri', delVeh: 'VOLVO' }, { by: 'Ann Office', what: 'Notes' });
    const exp = JSON.parse(J(L.job(S, 'WO-3')));
    await p.evaluate(() => { const o = DB.orders.find(x => x.wo === 'WO-4'); o.notes = 'pm note'; sched(); }); await sleep(1500); await L.settle(p);
    const o = L.job(S, 'WO-3'); const dk = Object.keys(exp).filter(k => k !== 'log' && J(exp[k]) !== J(o[k]));
    rec('C1 no step clash: an ordinary two-screen merge leaves WO-3 exactly as the other screen saved it (no hours / stamp put back, no auto-merge line)', !dk.length && !mergeLines(o).length && L.job(S, 'WO-4').notes === 'pm note', J({ dk, lines: mergeLines(o) }));
    await pm.close();
  }
  // C2: a real clash — this screen 7, other screen 6 lands between this screen's re-read and save
  {
    const S = L.setup(seed); const pm = await L.pmDev(browser, S, 'John Burke'); const p = pm.page; await L.hookConfirm(p);
    const r = await tapUnsaved(p, 'WO-3', S7);
    inject(S, 'WO-3', { step: S6 }, { by: 'Mary Kelly (PM)', what: 'Step 5. WORK ORDER PROCESSED → 6. JOB CUT COMPLETE (set on the sequence page)' });
    await sleep(2500); await L.settle(p);
    const o = L.job(S, 'WO-3'), t = await L.toastAll(p);
    console.log('INFO C2 ' + J({ r, step: o.step, hours: o.hours, src: o.hoursSrc, storeAt: o.storeAt || '', delv: o.delv, lines: mergeLines(o), t }));
    rec('C2 clash 7 (here) vs 6 (other): 7 kept with 0h, stamp, on Deliveries', o.step === S7 && o.hours === 0 && !!o.storeAt && o.delv === true, J({ step: o.step, hours: o.hours, storeAt: o.storeAt, delv: o.delv }));
    // later saves do not repeat anything
    const n1 = mergeLines(o).length;
    for (let i = 0; i < 2; i++) { inject(S, 'WO-4', { notes: 'other ' + i }); await p.evaluate(i => { DB.orders.find(x => x.wo === 'WO-9').notes = 'pm ' + i; sched(); }, i); await sleep(1500); await L.settle(p); }
    const n2 = mergeLines(L.job(S, 'WO-3')).length, t2 = await L.toastAll(p);
    rec('C2 later merges on this screen add no more auto-merge lines on WO-3 and no repeat "not kept" toast', n2 === n1 && !/not kept/.test(t2), J({ n1, n2, t2 }));
    await pm.close();
  }
  // C3: clash and the other screen typed hours by hand on the same job
  {
    const S = L.setup(seed); const pm = await L.pmDev(browser, S, 'John Burke'); const p = pm.page; await L.hookConfirm(p);
    await tapUnsaved(p, 'WO-3', S7);
    inject(S, 'WO-3', { step: S6, hours: 12, hoursSrc: 'hand', hoursEstimated: false }, { by: 'Ann Office', what: 'Hours 6 → 12' });
    await sleep(2500); await L.settle(p);
    const o = L.job(S, 'WO-3');
    rec('C3 clash + hours typed by hand on the other screen: hand 12h kept (fix does not put 0h back)', o.hours === 12 && o.hoursSrc === 'hand', J({ step: o.step, hours: o.hours, src: o.hoursSrc, lines: mergeLines(o) }));
    await pm.close();
  }
  // C4: a ship (9, office on another screen) vs a step (7 here)
  {
    const S = L.setup(seed); const pm = await L.pmDev(browser, S, 'John Burke'); const p = pm.page; await L.hookConfirm(p);
    await tapUnsaved(p, 'WO-3', S7);
    const at = new Date().toISOString();
    inject(S, 'WO-3', { step: S9, shippedAt: at, shippedStep: S9, stepHand: { from: S5, to: S9, at, by: 'Ann Office' }, plShip: at }, { by: 'Ann Office', what: 'Step 5. WORK ORDER PROCESSED → 9. JOB SHIPPED (set on the sequence page)' });
    await sleep(2500); await L.settle(p);
    const o = L.job(S, 'WO-3');
    console.log('INFO C4 ship vs step: ' + J({ step: o.step, shippedAt: !!o.shippedAt, stepHand: o.stepHand, plShip: !!o.plShip, hours: o.hours, delv: o.delv, lines: mergeLines(o), toast: await L.toastAll(p) }));
    rec('C4 ship (9) on another screen vs 7 here: the job is consistent — not "shipped" (shippedAt / stepHand to 9) while its step says 7', !(o.step === S7 && (o.shippedAt || (o.stepHand && o.stepHand.to === S9))), J({ step: o.step, shippedAt: o.shippedAt, stepHand: o.stepHand }));
    await pm.close();
  }
  // C5: three screens — two others land 6 then 8 before this screen's save
  {
    const S = L.setup(seed); const pm = await L.pmDev(browser, S, 'John Burke'); const p = pm.page; await L.hookConfirm(p);
    await tapUnsaved(p, 'WO-3', S7);
    inject(S, 'WO-3', { step: S6 }, { by: 'Mary Kelly (PM)', what: 'Step 5 → 6' });
    inject(S, 'WO-3', { step: S8, hours: 0, storeAt: new Date().toISOString(), delv: true }, { by: 'Ann Office', what: 'Step 6 → 8' });
    await sleep(2500); await L.settle(p);
    const o = L.job(S, 'WO-3');
    rec('C5 three screens: one step kept, hours 0 at 7/8, stamp present, no error', [S7, S8].includes(o.step) && o.hours === 0 && !!o.storeAt && !(S.errors || []).length, J({ step: o.step, hours: o.hours, storeAt: !!o.storeAt, errs: S.errors, lines: mergeLines(o) }));
    await pm.close();
  }
  // C6: stale record — office sets 7 from the sequence window; much later (>10 min, no reload) it moves the job back to 6 on the
  // Capacity Board while a PM's 8 lands. The 6 is THIS screen's; the fix must not tell the office "another screen set 6, your 7 was not kept"
  {
    const S = L.setup(seed); const off = await L.offDev(browser, S, 'Ann Office'); const o0 = off.page; await L.hookConfirm(o0);
    await o0.evaluate(() => seqOpen('P1')); await sleep(900);
    await L.tapStep(o0, 'WO-3', S7); await L.settle(o0); await L.closeDlg(o0);
    await o0.evaluate(() => { SEQ_STEP_UNDO.at -= 3 * 3600000; }); // three hours later, same page
    inject(S, 'WO-3', { step: S8 }, { by: 'Mary Kelly (PM)', what: 'Step 7. ASSEMBLY COMPLETE → 8. PALLETED (set on the sequence page)' });
    const br = await L.boardStep(o0, 'WO-3', S6); await sleep(2800); await L.settle(o0);
    const o = L.job(S, 'WO-3'), t = await L.toastAll(o0), st = await o0.evaluate(() => SEQ_STEP_UNDO && SEQ_STEP_UNDO.items.map(i => i.wo));
    console.log('INFO C6 ' + J({ br, step: o.step, hours: o.hours, src: o.hoursSrc, storeAt: o.storeAt || '', lines: mergeLines(o), t, undoRecord: st }));
    rec('C6 [stale record] a board step change hours after a sequence-page step: no false "was set to 6 … on another screen — your 7 was not kept"', !/your 7 was not kept/.test(t), t);
    // round 3 (coordinator): the clash fix (seqStepMergeFix) that read this record was removed — the record now only feeds Undo
    // (which checks its own 10 minutes). Re-pointed: the stale record changes nothing in the merge (main's behaviour, no fix line).
    rec('C6 the stale record changes nothing in the merge: no "Step set on two screens at once" fix line, main\'s "also changed … kept" message', !(o.log || []).some(l => /Step set on two screens at once/.test(l.what || '')) && /also changed by .* — kept 6\. JOB CUT COMPLETE/.test(t), J({ undoRecord: st, lines: mergeLines(o), t }));
    await off.close();
  }
  // ================= D. tooltip =================
  {
    const S = L.setup(r => { seed(r); const g = w => r.orders.find(o => o.wo === w);
      Object.assign(g('WO-4'), { step: S6, cienStep: S6 });                  // equal
      Object.assign(g('WO-9'), { step: S6, cienStep: undefined });            // never imported
      Object.assign(g('WO-1'), { step: '6. <img src=x onerror="window.__x=1">"\'&', cienStep: '5. "><b id=inj>X</b>' }); });
    const off = await L.offDev(browser, S, 'Ann Office'), pm = await L.pmDev(browser, S, 'John Burke'); await L.hookConfirm(pm.page);
    await L.tapStep(pm.page, 'WO-3', S7); await L.settle(pm.page); await L.reload(off.page);
    const tips = await off.page.evaluate(() => { const g = w => DB.orders.find(x => x.wo === w); return { w3: stepTip(g('WO-3')), w4: stepTip(g('WO-4')), w9: stepTip(g('WO-9')), mini3: stepMini(g('WO-3')), b1: stepBadge(g('WO-1')) }; });
    rec('D1 tooltip: "Step: 7. ASSEMBLY COMPLETE · Cienapps: 5. WORK ORDER PROCESSED"; equal → no Cienapps part; no cienStep → no Cienapps part', tips.w3 === 'Step: 7. ASSEMBLY COMPLETE · Cienapps: 5. WORK ORDER PROCESSED' && tips.w4 === 'Step: 6. JOB CUT COMPLETE' && tips.w9 === 'Step: 6. JOB CUT COMPLETE' && /title="Step: 7\. ASSEMBLY COMPLETE · Cienapps: 5\. WORK ORDER PROCESSED"/.test(tips.mini3), J(tips));
    const pages = {};
    for (const [k, fn] of [['board', () => { tab = 'b'; render(); }], ['deliveries', () => { tab = 'd'; delTab = '0'; render(); }], ['lists', () => { tab = 'l'; render(); }]]) {
      await off.page.evaluate(fn); await sleep(300); pages[k] = await off.page.evaluate(() => ({ old: [...document.querySelectorAll('.stp-b')].filter(b => /^Step in Cienapps/.test(b.title)).length, w3: [...document.querySelectorAll('.stp-b')].filter(b => /Cienapps: 5\. WORK ORDER PROCESSED/.test(b.title)).length }));
    }
    await L.pmSeq(pm.page); pages.pmSeq = await pm.page.evaluate(() => ({ old: [...document.querySelectorAll('.stp-b')].filter(b => /^Step in Cienapps/.test(b.title)).length, w3: [...document.querySelectorAll('.stp-b')].filter(b => /^Step: 7\. ASSEMBLY COMPLETE · Cienapps: 5/.test(b.title)).length }));
    rec('D2 no "Step in Cienapps:" tooltip left on board / Deliveries / lists / PM sequence page; WO-3 shows the new wording where it appears', Object.values(pages).every(x => x.old === 0) && pages.lists.w3 > 0 && pages.pmSeq.w3 > 0 /* the board shows a step box, not a badge, for WO-3; Deliveries mini badge covered by D1 (stepMini) */, J(pages));
    await off.page.evaluate(() => { tab = 'b'; render(); }); await sleep(300);
    const inj = await off.page.evaluate(() => ({ x: window.__x, inj: !!document.getElementById('inj'), img: [...document.querySelectorAll('#app img')].filter(i => /x$/.test(i.getAttribute('src') || '')).length }));
    rec('D3 HTML in a step / Cienapps step text is escaped in the tooltip (no element injected, no script ran)', inj.x === undefined && !inj.inj && inj.img === 0 && /&lt;img/.test(tips.b1) && /&quot;>&lt;b/.test(tips.b1) /* " and < escaped; a bare > inside a quoted attribute is harmless */, J({ inj, b1: tips.b1 }));
    await off.close(); await pm.close();
  }
  // ================= E. old main screen merging a clash with a new screen =================
  if (L.MAIN_HTML) {
    const S = L.setup(seed); const old = await L.offDev(browser, S, 'Ann Office'); await L.swapHtml(old, L.MAIN_HTML, 'office'); await old.page.evaluate(() => sessionStorage.setItem('wpfWho', 'Old PC'));
    const pm = await L.pmDev(browser, S, 'John Burke'); await L.hookConfirm(pm.page);
    await L.tapStep(pm.page, 'WO-3', S7); await L.settle(pm.page);                         // new screen: 7, 0h, stamp, tick (saved)
    await old.page.evaluate(() => { window.confirm = () => true; const o = DB.orders.find(x => x.wo === 'WO-3'); logEdit(o, 'Step ' + o.step + ' → 6. JOB CUT COMPLETE', 'Old PC'); o.step = '6. JOB CUT COMPLETE'; o.notes = 'old note'; sched(); }); // old screen (not refreshed): 5 → 6 + a note
    await sleep(1500); await L.settle(old.page); await sleep(500);
    let o = L.job(S, 'WO-3');
    console.log('INFO E old screen clash result: ' + J({ step: o.step, hours: o.hours, src: o.hoursSrc, storeAt: !!o.storeAt, delv: o.delv, notes: o.notes, lines: mergeLines(o) }));
    rec('E1 old screen merges a step clash with the new screen: nothing lost (note kept, history of both steps kept)', o.notes === 'old note' && (o.log || []).some(l => /7\. ASSEMBLY COMPLETE \(set on the sequence page\)/.test(l.what)) && (o.log || []).some(l => /→ 6\. JOB CUT COMPLETE/.test(l.what)), J({ notes: o.notes, log: (o.log || []).map(l => l.what) }));
    rec('E1 [consistency] whichever step was kept, hours match it (0h only at 7/8)', /^[78]\./.test(o.step) ? o.hours === 0 : o.hours === 6, J({ step: o.step, hours: o.hours }));
    const n1 = mergeLines(o).length;
    for (let i = 0; i < 3; i++) {
      await pm.page.evaluate(i => { DB.orders.find(x => x.wo === 'WO-4').notes = 'pm ' + i; sched(); }, i); await old.page.evaluate(i => { DB.orders.find(x => x.wo === 'WO-9').notes = 'old ' + i; sched(); }, i);
      await sleep(1600); await L.settle(pm.page); await L.settle(old.page);
    }
    o = L.job(S, 'WO-3'); const n2 = mergeLines(o).length;
    rec('E2 no loop: further saves on both screens add no more auto-merge lines on WO-3', n2 === n1, J({ n1, n2, lines: mergeLines(o) }));
    await old.close(); await pm.close();
  } else rec('E main (origin/main) index.html available', false, 'git show origin/main failed');
  await browser.close(); L.finish();
})().catch(e => { console.error(e); process.exit(2); });
