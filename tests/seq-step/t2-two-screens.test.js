// Set step on the sequence page — two screens, offline / save failing, Undo, an old (main 4ce7ca5) screen alongside.
// Plan items 8, 9, 10, 14. Fake Supabase only.
const L = require('./sslib.js'); const { H, sleep, J, rec } = L;
const W5 = r => Object.assign(r.orders.find(o => o.wo === 'WO-3'), { step: '5. WORK ORDER PROCESSED', cienStep: '5. WORK ORDER PROCESSED', hoursSrc: 'cien', hours: 6, plannedWeek: '2026-10-26' });
const stepLines = o => (o.log || []).filter(l => /^Step /.test(l.what));
(async () => {
  const browser = await H.chromium.launch();
  // ---------- 8a: stale step refused with the "now at" message, no double history line
  {
    const S = L.setup(W5); const a = await L.pmDev(browser, S, 'John Burke'), b = await L.pmDev(browser, S, 'Mary Kelly');
    await L.hookConfirm(a.page); await L.hookConfirm(b.page);
    await L.tapStep(a.page, 'WO-3', '6. JOB CUT COMPLETE'); await L.settle(a.page);
    // Mary's page still shows 5 (no refresh): she taps 7
    const shown = await b.page.evaluate(() => { const x = [...document.querySelectorAll('[data-seqstep]')].find(e => e.dataset.seqstep === 'WO-3'); return x ? x.innerText.replace(/\s+/g, ' ') : ''; });
    const r = await L.tapStep(b.page, 'WO-3', '7. ASSEMBLY COMPLETE'); await L.settle(b.page); const t = await L.toastAll(b.page);
    const o = L.job(S, 'WO-3');
    rec('8a stale screen (showed ' + shown + '): refused, "WO-3 is now at 6 (set by John Burke (PM) hh:mm) — step not changed"', /^5/.test(shown) && o.step === '6. JOB CUT COMPLETE' && /WO-3 is now at 6 \(set by John Burke \(PM\) \d\d:\d\d\) — step not changed/.test(t), J({ r, t, step: o.step }));
    rec('8a no second history line, hours untouched', stepLines(o).length === 1 && o.hours === 6, J(stepLines(o)));
    await a.close(); await b.close();
  }
  // ---------- 8b: two PMs, the same job, different steps, within a second (both re-read before either saves)
  {
    const S = L.setup(W5); const a = await L.pmDev(browser, S, 'John Burke'), b = await L.pmDev(browser, S, 'Mary Kelly');
    await L.hookConfirm(a.page); await L.hookConfirm(b.page);
    const pa = L.tapStep(a.page, 'WO-3', '7. ASSEMBLY COMPLETE', 10); await sleep(150); const pb = L.tapStep(b.page, 'WO-3', '6. JOB CUT COMPLETE', 10);
    await pa; await pb; await sleep(3000); await L.settle(a.page); await L.settle(b.page); await sleep(1500);
    const o = L.job(S, 'WO-3'), ta = await L.toastAll(a.page), tb = await L.toastAll(b.page);
    console.log('INFO 8b result: step ' + o.step + ', hours ' + o.hours + ' (' + o.hoursSrc + '), storeAt ' + (o.storeAt || '-') + ' | A: ' + ta + ' | B: ' + tb);
    console.log('INFO 8b history: ' + J(o.log.map(l => l.by + ': ' + l.what)));
    const z = /^[78]\./.test(o.step);
    rec('8b [MINOR] two PMs within a second: the job is left consistent — hours 0 only if it ended at 7/8, in-store stamp only at 7/8', z ? o.hours === 0 : (o.hours === 6 && !o.storeAt), J({ step: o.step, hours: o.hours, src: o.hoursSrc, storeAt: o.storeAt || '' }));
    rec('8b [MINOR, known risk in the plan] the PM whose step did NOT win is told on his screen (not just "✓")', !(o.step === '6. JOB CUT COMPLETE' && /ASSEMBLY COMPLETE ✓/.test(ta) && !/also changed|kept/.test(ta)) && !(o.step === '7. ASSEMBLY COMPLETE' && /JOB CUT COMPLETE ✓/.test(tb) && !/also changed|kept/.test(tb)), J({ step: o.step, ta, tb }));
    await a.close(); await b.close();
  }
  // ---------- 8c: office import preview open while a PM sets a step; then Apply
  {
    const S = L.setup(W5); const off = await L.offDev(browser, S, 'Ann Office'), pm = await L.pmDev(browser, S, 'John Burke'); await L.hookConfirm(pm.page);
    const HDRH = ['WO # ', 'Title ', 'Customer ', 'Due Date ', 'Step ', 'Sub-Total ', 'Hours '];
    const pv = await H.importAoa(off.page, [HDRH, ['WO-3', 'HOUSE TYPE C', 'Aderrig Homes', L.xl('2026-12-03'), '5. WORK ORDER PROCESSED', 4000, 6]]);
    await L.tapStep(pm.page, 'WO-3', '7. ASSEMBLY COMPLETE'); await L.settle(pm.page);
    const ap = await off.page.evaluate(async () => { const b = document.getElementById('imp-apply'); if (!b) return 'no apply'; b.click(); await new Promise(r => setTimeout(r, 2000)); return IMPPLAN ? 'still open' : 'applied'; });
    await L.settle(off.page); const o = L.job(S, 'WO-3');
    rec('8c import preview built at 5, PM sets 7, office applies: step 7 kept, hours stay 0 (not Cienapps\' 6h)', o.step === '7. ASSEMBLY COMPLETE' && o.hours === 0, J({ ap, step: o.step, hours: o.hours, src: o.hoursSrc }));
    await off.close(); await pm.close();
  }
  // ---------- 8d: the reverse — PM's dialog shows 5, office import moves the job to 6, PM taps 7
  {
    const S = L.setup(W5); const off = await L.offDev(browser, S, 'Ann Office'), pm = await L.pmDev(browser, S, 'John Burke'); await L.hookConfirm(pm.page);
    await pm.page.evaluate(() => [...document.querySelectorAll('[data-seqstep]')].find(e => e.dataset.seqstep === 'WO-3').click());
    await L.importFile(off.page, [['WO-3', 'HOUSE TYPE C', 'Aderrig Homes', L.xl('2026-12-03'), '6. JOB CUT COMPLETE', 4000]]); await L.settle(off.page);
    await pm.page.evaluate(() => [...document.querySelectorAll('.seq-stdlg [data-seqstp]')].find(e => e.dataset.seqstp === '7. ASSEMBLY COMPLETE').click()); await sleep(1800); await L.settle(pm.page);
    const o = L.job(S, 'WO-3'), t = await L.toastAll(pm.page);
    rec('8d dialog open at 5, import moves it to 6, PM taps 7: refused "now at 6 (set by Cienapps import …)"', o.step === '6. JOB CUT COMPLETE' && /now at 6 \(set by Cienapps import/.test(t), J({ step: o.step, t }));
    await off.close(); await pm.close();
  }
  // ---------- 9: offline → nothing changes, message, nothing queued; back online → works
  {
    const S = L.setup(W5); const pm = await L.pmDev(browser, S, 'John Burke'); await L.hookConfirm(pm.page);
    const pend0 = await pm.page.evaluate(() => JSON.stringify(readPend().map(x => x.d))); // what this device already holds (start-up copy)
    S.offline = true;
    await L.tapStep(pm.page, 'WO-3', '7. ASSEMBLY COMPLETE', 2500); const t = await L.toastAll(pm.page);
    const local = await pm.page.evaluate(() => { const o = DB.orders.find(x => x.wo === 'WO-3'); return { step: o.step, hours: o.hours, delv: !!o.delv, pend: JSON.stringify(readPend().map(x => x.d)), undo: !!document.getElementById('seq-stepundo') }; });
    rec('9 offline: "No connection — step not changed.", nothing changed on this screen, nothing queued, no Undo', /No connection — step not changed\./.test(t) && local.step === '5. WORK ORDER PROCESSED' && local.hours === 6 && !local.delv && !/set on the sequence page|ASSEMBLY COMPLETE → |Hours 6 → 0/.test(local.pend) && !local.undo, J({ t, local: Object.assign({}, local, { pend: /set on the sequence page/.test(local.pend) ? 'QUEUED: ' + local.pend.slice(0, 200) : 'no step change queued' }) }));
    S.offline = false; await sleep(500);
    const r = await L.tapStep(pm.page, 'WO-3', '7. ASSEMBLY COMPLETE'); await L.settle(pm.page);
    rec('9 back online: the same tap works', r === 'ok' && L.job(S, 'WO-3').step === '7. ASSEMBLY COMPLETE', J({ r, step: L.job(S, 'WO-3').step }));
    // save failing AFTER the re-read (connection drops between read and save): is the person told? is the change kept to retry?
    S.failSaves = true;
    const r2 = await L.tapStep(pm.page, 'WO-3', '8. PALLETED', 3500); const t2 = await L.toastAll(pm.page);
    const st = await pm.page.evaluate(() => ({ stxt: (document.getElementById('stxt') || {}).textContent || '', pend: readPend().length, step: DB.orders.find(x => x.wo === 'WO-3').step }));
    console.log('INFO 9 save failing after the re-read: toast "' + t2 + '" status "' + st.stxt + '" pending copies ' + st.pend);
    rec('9 save fails after the re-read: the person sees it did not save (status / toast), change kept on this device to retry', (/fail|retry|Waiting for signal/i.test(t2) || /fail|Waiting for signal/i.test(st.stxt)) && st.pend > 0 && st.step === '8. PALLETED' && L.job(S, 'WO-3').step === '7. ASSEMBLY COMPLETE', J({ r2, t2, st }));
    S.failSaves = false; await sleep(33000); await L.settle(pm.page); // the app retries every 30 s
    rec('9 save works again (automatic retry): the 8 reaches the database', L.job(S, 'WO-3').step === '8. PALLETED', L.job(S, 'WO-3').step);
    await pm.close();
  }
  // ---------- 10: Undo
  {
    const S = L.setup(W5); const pm = await L.pmDev(browser, S, 'John Burke'); await L.hookConfirm(pm.page);
    await L.tapStep(pm.page, 'WO-3', '7. ASSEMBLY COMPLETE'); await L.settle(pm.page);
    const mid = L.strip(L.job(S, 'WO-3'));
    await L.hookConfirm(pm.page); await pm.page.evaluate(() => document.getElementById('seq-stepundo').click()); await sleep(1800); await L.settle(pm.page);
    const o = L.job(S, 'WO-3');
    rec('10a Undo within 10 min: step 5, hours 6 (Cienapps) back, off Deliveries, in-store stamp cleared', mid.storeAt === 'SET' && o.step === '5. WORK ORDER PROCESSED' && o.hours === 6 && o.hoursSrc === 'cien' && !o.delv && !o.storeAt, J({ mid: [mid.step, mid.hours, mid.delv, mid.storeAt], now: [o.step, o.hours, o.hoursSrc, o.delv, o.storeAt] }));
    rec('10a Undo button gone after use', !(await pm.page.evaluate(() => !!document.getElementById('seq-stepundo'))), '');
    // booked on a van meanwhile → tick stays with a message
    await L.tapStep(pm.page, 'WO-3', '7. ASSEMBLY COMPLETE'); await L.settle(pm.page);
    Object.assign(L.job(S, 'WO-3'), { delVeh: 'VOLVO', delDay: 'Thu', delWk: '2026-10-19' }); S.row.version++;
    await L.hookConfirm(pm.page); await pm.page.evaluate(() => document.getElementById('seq-stepundo').click()); await sleep(1800); await L.settle(pm.page);
    const o2 = L.job(S, 'WO-3'), dl = await pm.page.evaluate(() => [...document.querySelectorAll('.seq-stdlg')].map(x => x.innerText).join(' | '));
    rec('10b booked on a van since: step put back, tick + van kept, said "stays on 🚚 Deliveries — booked on a van since"', o2.step === '5. WORK ORDER PROCESSED' && o2.delv === true && o2.delVeh === 'VOLVO' && /stays on 🚚 Deliveries — booked on a van since/.test(dl), J({ step: o2.step, delv: o2.delv, veh: o2.delVeh, dl }));
    await L.closeDlg(pm.page);
    // a step changed since → left alone
    Object.assign(L.job(S, 'WO-3'), { delVeh: '', delDay: '', delWk: '', delv: false });
    await L.tapStep(pm.page, 'WO-3', '6. JOB CUT COMPLETE'); await L.settle(pm.page);
    { const j = L.job(S, 'WO-3'); j.step = '7. ASSEMBLY COMPLETE'; j.log.push({ at: '2026-10-21T09:05:00Z', by: 'Ann Office', what: 'Step 6. JOB CUT COMPLETE → 7. ASSEMBLY COMPLETE', why: '' }); S.row.version++; }
    await L.hookConfirm(pm.page); await pm.page.evaluate(() => document.getElementById('seq-stepundo').click()); await sleep(1800); await L.settle(pm.page);
    const dl3 = await pm.page.evaluate(() => [...document.querySelectorAll('.seq-stdlg')].map(x => x.innerText).join(' | '));
    rec('10c step changed since by someone else: Undo leaves it ("changed since by Ann Office — not undone")', L.job(S, 'WO-3').step === '7. ASSEMBLY COMPLETE' && /changed since by Ann Office/.test(dl3), J({ step: L.job(S, 'WO-3').step, dl3 }));
    await L.closeDlg(pm.page);
    // second change replaces the first Undo; button gone after 10 minutes
    { const j = L.job(S, 'WO-3'); j.step = '5. WORK ORDER PROCESSED'; S.row.version++; }
    await L.reload(pm.page); await L.pmSeq(pm.page);
    await L.tapStep(pm.page, 'WO-4', '5. WORK ORDER PROCESSED'); await L.settle(pm.page);
    await L.tapStep(pm.page, 'WO-3', '6. JOB CUT COMPLETE'); await L.settle(pm.page);
    const u = await pm.page.evaluate(() => SEQ_STEP_UNDO && SEQ_STEP_UNDO.items.map(i => i.wo));
    rec('10d a second change replaces the first Undo (only WO-3 in it)', J(u) === '["WO-3"]', J(u));
    await pm.page.evaluate(() => { SEQ_STEP_UNDO.at -= 10 * 60000 + 1000; render(); }); await sleep(300);
    const gone = await pm.page.evaluate(() => !document.getElementById('seq-stepundo'));
    const called = await pm.page.evaluate(() => { seqStepUndo('P1', () => render()); return (document.getElementById('toast') || {}).textContent; });
    rec('10e after 10 minutes the Undo button is gone, a stale call says "no longer available"', gone && /no longer available/.test(called) && L.job(S, 'WO-3').step === '6. JOB CUT COMPLETE', J({ gone, called }));
    await pm.close();
  }
  // ---------- 10f: office ship from the sequence page, then Undo; and a step Undo must not touch stepHand
  {
    const S = L.setup(r => { W5(r); Object.assign(r.orders.find(o => o.wo === 'WO-3'), { delv: true, delVeh: 'VOLVO', delDay: 'Thu', delWk: '2026-10-19' }); });
    const off = await L.offDev(browser, S, 'Ann Office'); await L.hookConfirm(off.page); await off.page.evaluate(() => seqOpen('P1')); await sleep(900);
    const before = L.strip(L.job(S, 'WO-3'));
    const r = await L.tapStep(off.page, 'WO-3', '9. JOB SHIPPED'); await L.settle(off.page);
    const sh = L.job(S, 'WO-3');
    rec('10f office ships WO-3 from the sequence window: shippedAt, stepHand {from 5}, plShip set, van kept for the driver', r === 'ok' && !!sh.shippedAt && sh.stepHand && sh.stepHand.from === '5. WORK ORDER PROCESSED' && !!sh.plShip && sh.delVeh === 'VOLVO', J({ r, sh: L.strip(sh) }));
    await L.hookConfirm(off.page); await off.page.evaluate(() => document.getElementById('seq-stepundo').click()); await sleep(1800); await L.settle(off.page);
    const after = L.strip(L.job(S, 'WO-3'));
    rec('10f Undo of the office ship: every field as before the ship', J(after) === J(before), J({ before, after }));
    await off.close();
  }
  // ---------- 10g: Undo AFTER a Cienapps import has confirmed the step (inside the 10 minutes)
  {
    const HDRH = ['WO # ', 'Title ', 'Customer ', 'Due Date ', 'Step ', 'Sub-Total ', 'Hours '];
    const S = L.setup(W5); const off = await L.offDev(browser, S, 'Ann Office'), pm = await L.pmDev(browser, S, 'John Burke'); await L.hookConfirm(pm.page);
    await L.tapStep(pm.page, 'WO-3', '7. ASSEMBLY COMPLETE'); await L.settle(pm.page);
    await L.reload(off.page);
    await L.importFile(off.page, [['WO-3', 'HOUSE TYPE C', 'Aderrig Homes', L.xl('2026-12-03'), '7. ASSEMBLY COMPLETE', 4000, 0]], HDRH); await L.settle(off.page);
    const c7 = L.job(S, 'WO-3').cienStep;
    await L.hookConfirm(pm.page); await pm.page.evaluate(() => document.getElementById('seq-stepundo').click()); await sleep(2000); await L.settle(pm.page);
    const j = L.job(S, 'WO-3');
    await L.reload(off.page);
    const exp = await off.page.evaluate(() => { tab = 'x'; render(); const t = document.getElementById('app').innerText; const i = t.indexOf('WO-3'); return i < 0 ? '' : t.slice(i, i + 160).replace(/\s+/g, ' '); });
    console.log('INFO 10g after the PM\'s Undo: step ' + j.step + ' (Cienapps ' + j.cienStep + '), hours ' + j.hours + ' ' + j.hoursSrc + ', 🚚 ' + !!j.delv + ' | Export Changes: ' + (exp || 'not listed'));
    rec('10g [MAJOR] Cienapps confirmed 7 after the PM set it: his Undo must NOT move the job back to 5 (a PM never moves back) nor list "ASSEMBLY COMPLETE → WORK ORDER PROCESSED" on Export Changes for Cienapps', c7 === '7. ASSEMBLY COMPLETE' && j.step === '7. ASSEMBLY COMPLETE' && !/ASSEMBLY COMPLETE WORK ORDER PROCESSED/.test(exp), J({ step: j.step, cien: j.cienStep, hours: j.hours, delv: !!j.delv, exp }));
    await off.close(); await pm.close();
  }
  // ---------- 14: an old screen (main 4ce7ca5 code) alongside
  if (L.MAIN_HTML) {
    const S = L.setup(W5); const old = await L.offDev(browser, S, 'Ann Office'); await L.swapHtml(old, L.MAIN_HTML, 'office'); await old.page.evaluate(() => sessionStorage.setItem('wpfWho', 'Old PC'));
    const pm = await L.pmDev(browser, S, 'John Burke'); await L.hookConfirm(pm.page);
    // the old screen is open BEFORE the change and is not refreshed; it edits a note on the same job, then the hours of another job
    await L.tapStep(pm.page, 'WO-3', '7. ASSEMBLY COMPLETE'); await L.settle(pm.page);
    await old.page.evaluate(() => { const o = DB.orders.find(x => x.wo === 'WO-3'); o.notes = 'old screen note'; logEdit(o, 'Notes', 'Old PC'); const o7 = DB.orders.find(x => x.wo === 'WO-7'); o7.hours = 11; o7.hoursSrc = 'hand'; sched(); });
    await L.settle(old.page); await sleep(1000);
    const o = L.job(S, 'WO-3');
    rec('14 old (main) screen saving an edit on the same job, without a refresh, does not undo the step / hours / tick', o.step === '7. ASSEMBLY COMPLETE' && o.hours === 0 && o.delv === true && o.notes === 'old screen note', J({ step: o.step, hours: o.hours, delv: o.delv, notes: o.notes }));
    await L.reload(old.page); await old.page.evaluate(() => { tab = 'b'; render(); }); await sleep(300);
    const sel = await old.page.evaluate(() => { const s = [...document.querySelectorAll('[data-stepsel]')].find(x => x.dataset.stepsel === 'WO-3'); return s ? s.value : 'none'; });
    rec('14 old screen sees the step after refresh (its board step box = 7)', sel === '7. ASSEMBLY COMPLETE', sel);
    await old.close(); await pm.close();
  }
  await browser.close(); L.finish();
})().catch(e => { console.error(e); process.exit(2); });
