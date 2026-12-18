// Set step on the sequence page — Export Changes (plan item 4), the next Cienapps import / PM upload (5), ticked rows (7).
// Fake Supabase only.
const L = require('./sslib.js'); const { H, sleep, J, rec } = L;
const PU = require('../pm-upload/lib.js');
const HDRH = ['WO # ', 'Title ', 'Customer ', 'Due Date ', 'Step ', 'Sub-Total ', 'Hours '];
const row = (wo, step, hrs) => [wo, 'HOUSE', 'Aderrig Homes', L.xl('2026-12-03'), step, 4000, hrs];
const seed = r => { const g = w => r.orders.find(o => o.wo === w);
  Object.assign(g('WO-3'), { step: '5. WORK ORDER PROCESSED', cienStep: '5. WORK ORDER PROCESSED', hoursSrc: 'cien', hours: 6, plannedWeek: '2026-10-26' });
  Object.assign(g('WO-4'), { step: '5. WORK ORDER PROCESSED', cienStep: '5. WORK ORDER PROCESSED', hoursSrc: 'cien', hours: 4 });
  Object.assign(g('WO-7'), { step: '3. In production', cienStep: '3. In production' }); };
const aheadOf = (p, wo) => p.evaluate(wo => { const a = aheadRows().find(x => x.wo === wo); return a ? { by: a.aBy, at: a.aAt, step: a.step, cien: a.cienStep } : null; }, wo);
(async () => {
  const browser = await H.chromium.launch();
  // ---------- 4: Export Changes
  const S = L.setup(seed);
  const off = await L.offDev(browser, S, 'Ann Office'); const o = off.page;
  const pm = await L.pmDev(browser, S, 'John Burke'); const p = pm.page; await L.hookConfirm(p);
  await L.tapStep(p, 'WO-3', '7. ASSEMBLY COMPLETE'); await L.settle(p);
  await L.reload(o);
  const chg = await o.evaluate(() => { tab = 'x'; render(); const t = document.getElementById('app').innerText; const i = t.indexOf('WO-3'); return i < 0 ? '' : t.slice(i, i + 200); });
  rec('4 Export Changes: WO-3 in Changes This Session (5 → 7)', /WO-3/.test(chg) && /ASSEMBLY COMPLETE/.test(chg), chg.replace(/\s+/g, ' '));
  const wb1 = await o.evaluate(() => { let got = null; const w = XLSX.writeFile; XLSX.writeFile = wb => { got = wb; }; try { document.getElementById('btn-xchg').click(); } finally { XLSX.writeFile = w; }
    if (!got) return null; const r = XLSX.utils.sheet_to_json(got.Sheets.Changes, { header: 1 }); return r.filter(x => x[0] === 'WO-3').map(x => x.join(' | ')); });
  rec('4 the Changes sheet has a WO-3 line with ASSEMBLY COMPLETE', !!wb1 && wb1.length === 1 && /ASSEMBLY COMPLETE/.test(wb1[0]), J(wb1));
  await o.evaluate(() => { window.confirm = () => true; document.getElementById('btn-mark').click(); }); await L.settle(o);
  const ah = await aheadOf(o, 'WO-3');
  const panel = await o.evaluate(() => { tab = 'x'; render(); const t = document.getElementById('app').innerText; const i = t.indexOf('John Burke (PM)'); return i < 0 ? t.slice(0, 400) : t.slice(Math.max(0, i - 300), i + 100); });
  const wb2 = await o.evaluate(() => { let got = null; const w = XLSX.writeFile; XLSX.writeFile = wb => { got = wb; }; try { const b = document.getElementById('btn-xahd'); if (b) b.click(); } finally { XLSX.writeFile = w; }
    if (!got) return null; return XLSX.utils.sheet_to_json(got.Sheets['Ahead of Cienapps'], { header: 1 }).map(x => x.join(' | ')); });
  rec('4 after Mark as applied: on the Ahead panel, Set by "John Burke (PM)"', !!ah && ah.by === 'John Burke (PM)' && /WO-3/.test(panel) && /John Burke \(PM\)/.test(panel), J({ ah, panel: panel.slice(0, 300) }));
  rec('4 Ahead sheet: WO-3 | … | 5 … | 7 … | John Burke (PM)', !!wb2 && wb2.some(x => /^WO-3 \|.*5\. WORK ORDER PROCESSED \| 7\. ASSEMBLY COMPLETE \| John Burke \(PM\)/.test(x)), J(wb2));
  // ---------- 5: the next Cienapps import
  let r = await L.importFile(o, [row('WO-3', '5. WORK ORDER PROCESSED', 6)], HDRH); await L.settle(o);
  let j = L.job(S, 'WO-3');
  rec('5a Cienapps still at 5 (Hours 6): planner keeps 7, hours stay 0, still on Ahead', j.step === '7. ASSEMBLY COMPLETE' && j.hours === 0 && !!(await aheadOf(o, 'WO-3')), J({ step: j.step, hours: j.hours, plan: r.plan }));
  r = await L.importFile(o, [row('WO-3', '7. ASSEMBLY COMPLETE', 0)], HDRH); await L.settle(o);
  rec('5b Cienapps now at 7: drops off Ahead, step 7', L.job(S, 'WO-3').step === '7. ASSEMBLY COMPLETE' && !(await aheadOf(o, 'WO-3')), J(await aheadOf(o, 'WO-3')));
  r = await L.importFile(o, [row('WO-3', '8. PALLETED', 0)], HDRH); await L.settle(o);
  rec('5c Cienapps further on (8): Cienapps wins', L.job(S, 'WO-3').step === '8. PALLETED', L.job(S, 'WO-3').step);
  // office ships WO-4 by hand from the sequence window, then Cienapps says 9
  await o.evaluate(() => { tab = 'b'; render(); seqOpen('P1'); }); await sleep(900); await L.hookConfirm(o);
  await L.tapStep(o, 'WO-4', '9. JOB SHIPPED'); await L.settle(o);
  const h1 = !!L.job(S, 'WO-4').stepHand; await o.evaluate(() => document.querySelectorAll('.pod-ovl').forEach(x => x.remove()));
  r = await L.importFile(o, [row('WO-4', '9. JOB SHIPPED', 0)], HDRH); await L.settle(o);
  j = L.job(S, 'WO-4');
  rec('5d hand 9 from the sequence page, then Cienapps 9: stepHand cleared, still shipped', h1 && !j.stepHand && !!j.shippedAt && j.step === '9. JOB SHIPPED', J({ h1, stepHand: j.stepHand, shippedAt: j.shippedAt }));
  // PM sets WO-7 3 → 6 by hand, then uploads an OLDER Cienapps export (WO-7 still at 3) — PR #34 upload
  await L.reload(p); await L.pmSeq(p); await L.hookConfirm(p);
  await L.tapStep(p, 'WO-7', '6. JOB CUT COMPLETE'); await L.settle(p);
  const delv0 = L.job(S, 'WO-7').delv;
  await PU.upload(p, [PU.HDR, PU.R('WO-7', 'Aderrig Homes', '3. In production', '2026-10-28', { floor: 'T09', unit: '16' })]);
  const v = await PU.view(p); await PU.apply(p); await L.settle(p);
  j = L.job(S, 'WO-7');
  rec('5e PM upload of an older export after his hand step: 6 kept (not moved back to 3), still ticked for 🚚', delv0 === true && j.step === '6. JOB CUT COMPLETE' && j.delv === true, J({ step: j.step, delv: j.delv, preview: v && v.head }));
  await off.close(); await pm.close();
  // ---------- 7: ticked rows
  {
    const S2 = L.setup(r => { seed(r); const g = w => r.orders.find(o => o.wo === w);
      Object.assign(g('WO-3'), { step: '3. READY FOR UPLOAD' }); Object.assign(g('WO-4'), { step: '3. READY FOR UPLOAD' });
      Object.assign(g('WO-7'), { cienHold: true, step: '3. READY FOR UPLOAD' });          // on hold
      Object.assign(g('WO-9'), { step: '9. JOB SHIPPED', shippedAt: '2026-10-20T10:00:00Z' }); // shipped
    });
    const t = await L.pmDev(browser, S2, 'John Burke'); const q = t.page; await L.hookConfirm(q);
    await q.evaluate(() => { SEQV.ship = 'P1'; render(); }); await sleep(300);
    const tick = (ids, k) => q.evaluate(({ ids, k }) => { const tk = seqTicks('P1'); tk.clear(); ids.forEach(i => tk.add(i)); render(); if (k) document.querySelector('[data-seqtk="' + k + '"]').click(); return [...seqTicks('P1')].sort(); }, { ids, k });
    const house = await tick(['QA'], 'house'); const block = await tick(['QA'], 'block'); const down = await tick(['QE'], 'down');
    rec('7 tick helpers: Whole house (T09/13) = QA QB QS; From here down (QE) = QE QG …; Whole block = every T09 row', J(house) === J(['QA', 'QB', 'QS']) && down.includes('QE') && down.includes('QG') && !down.includes('QA') && ['QA', 'QB', 'QS', 'QW', 'QE'].every(x => block.includes(x)), J({ house, block, down }));
    await tick(['QA'], 'block'); await q.evaluate(() => { const tk = seqTicks('P1'); tk.add('QG'); render(); });
    const vis = await q.evaluate(() => seqVisRows('P1').filter(r => seqTicks('P1').has(r.id)).map(r => r.id));
    await q.evaluate(() => { document.querySelector('[data-seqsteptool]').click(); [...document.querySelectorAll('.seq-stdlg [data-seqstpb]')].find(x => x.dataset.seqstpb === '6. JOB CUT COMPLETE').click(); }); await sleep(2500); await L.settle(q);
    for (let i = 0; i < 40 && L.job(S2, 'WO-3').step !== '6. JOB CUT COMPLETE'; i++) await sleep(250);
    const cm = (await L.msgs(q))[0] || '';
    const res = await q.evaluate(() => [...document.querySelectorAll('.seq-stdlg')].map(x => x.innerText).join(' | ') + ' toast: ' + document.getElementById('toast').textContent);
    const st = Object.fromEntries(['WO-3', 'WO-4', 'WO-7', 'WO-8', 'WO-9'].map(w => [w, L.job(S2, w).step]));
    rec('7 batch 6 on the block: WO-3 and WO-4 → 6; WO-8 (at 7), WO-7 (on hold), WO-9 (shipped), waiting row left', st['WO-3'] === '6. JOB CUT COMPLETE' && st['WO-4'] === '6. JOB CUT COMPLETE' && st['WO-8'] === '7. ASSEMBLY COMPLETE' && st['WO-7'] === '3. READY FOR UPLOAD' && st['WO-9'] === '9. JOB SHIPPED', J({ vis, st, res }));
    rec('7 the confirm lists the changes and "Left as they are": WO-8 already at 7, WO-7 on hold, WO-9 shipped, no WO yet', /WO-3: 3 → 6/.test(cm) && /WO-4: 3 → 6/.test(cm) && /Left as they are/.test(cm) && /WO-8 — already at 7/.test(cm) && /WO-7 — on hold/.test(cm) && /WO-9 — shipped/.test(cm) && /no WO yet/.test(cm), cm);
    await L.closeDlg(q); await L.pmSeq(q);
    const un = await q.evaluate(() => SEQ_STEP_UNDO && SEQ_STEP_UNDO.items.map(i => i.wo).sort());
    await L.hookConfirm(q); await q.evaluate(() => document.getElementById('seq-stepundo').click()); await sleep(2000); await L.settle(q);
    rec('7 one Undo for the batch puts both back to 3', J(un) === J(['WO-3', 'WO-4']) && L.job(S2, 'WO-3').step === '3. READY FOR UPLOAD' && L.job(S2, 'WO-4').step === '3. READY FOR UPLOAD' && !L.job(S2, 'WO-3').delv && !L.job(S2, 'WO-4').delv, J({ un, s3: L.job(S2, 'WO-3').step, s4: L.job(S2, 'WO-4').step }));
    // the batch dialog offers 1–8 only
    await tick(['QA']); const offered = await q.evaluate(() => { document.querySelector('[data-seqsteptool]').click(); const r = [...document.querySelectorAll('.seq-stdlg [data-seqstpb]')].map(x => x.dataset.seqstpb.split('.')[0]); document.querySelectorAll('.seq-stdlg').forEach(x => x.remove()); return r; });
    rec('7 ticked-rows dialog offers steps 1–8 only (never 9–12)', J(offered) === J(['1', '2', '3', '4', '5', '6', '7', '8']), J(offered));
    await t.close();
  }
  await browser.close(); L.finish();
})().catch(e => { console.error(e); process.exit(2); });
