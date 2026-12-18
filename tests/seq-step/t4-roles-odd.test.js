// Set step on the sequence page — who may do what (plan item 6), phone + escaping (12), odd data (13). Fake Supabase only.
const L = require('./sslib.js'); const { H, sleep, J, rec } = L;
const XSS = '<img src=x onerror="window.__x=1">';
const seed = r => { const g = w => r.orders.find(o => o.wo === w);
  Object.assign(g('WO-3'), { step: '5. WORK ORDER PROCESSED', cienStep: '5. WORK ORDER PROCESSED', hoursSrc: 'cien', hours: 6 });
  Object.assign(g('WO-6'), { step: '3. READY FOR UPLOAD', cienStep: '3. READY FOR UPLOAD' }); };
const btns = p => p.evaluate(() => [...document.querySelectorAll('[data-seqstep]')].map(b => b.dataset.seqstep));
const stepsOf = S => Object.fromEntries(S.row.orders.map(o => [o.wo, o.step]));
(async () => {
  const browser = await H.chromium.launch();
  // ---------- 6: a PM
  {
    const S = L.setup(seed); const s0 = J(stepsOf(S));
    L.D.update(S.db, 'projects', L.D.find(S.db, 'projects', 'P2'), { pms: ['Mary Kelly'] }); L.seqRow(S, 'Q6', 'P2', { wo: 'WO-6', floor: 'A1', unit: '4' });
    const pm = await L.pmDev(browser, S, 'John Burke'); const p = pm.page; await L.hookConfirm(p);
    await p.evaluate(() => { pmTab = 'seq'; PMALL = true; SEQV.pid = 'P2'; render(); }); await sleep(500);
    const ro = await p.evaluate(() => { const g = document.getElementById('seq-pg'); return (g && g.dataset.pid) + ' ' + ((document.querySelector('.seq-ro') || {}).textContent || ''); });
    rec('6 (set-up) PM is looking at P2 (Mary Kelly\'s), read-only', /^P2 .*not one of your projects/.test(ro), ro);
    const b2 = await btns(p);
    rec('6 PM on another PM\'s project (P2): no step buttons', b2.length === 0, J(b2));
    const d = await p.evaluate(async () => { const o6 = DB.orders.find(x => x.wo === 'WO-6');
      const a = stepSetApply(o6, '5. WORK ORDER PROCESSED', 'x', 'seq', 'P2'), b = stepSetApply(o6, '5. WORK ORDER PROCESSED', 'x', 'seq', 'P1'), c = stepSetApply(o6, '5. WORK ORDER PROCESSED', 'x', 'board');
      seqStepGo('P2', 'WO-6', '3. READY FOR UPLOAD', '5. WORK ORDER PROCESSED', () => {}); await new Promise(r => setTimeout(r, 1500)); const t1 = document.getElementById('toast').textContent;
      seqStepGo('P1', 'WO-6', '3. READY FOR UPLOAD', '5. WORK ORDER PROCESSED', () => {}); await new Promise(r => setTimeout(r, 1500)); const t2 = document.getElementById('toast').textContent;
      seqStepDlg('P2', 'WO-6', () => {}); const dl = !!document.querySelector('.seq-stdlg');
      return { a, b, c, t1, t2, dl, step: o6.step }; });
    rec('6 PM direct calls on another project\'s job refused (stepSetApply P2 / P1 / board, seqStepGo, seqStepDlg)', d.a === null && d.b === null && d.c === null && /Not changed/.test(d.t1) && /Not changed/.test(d.t2) && !d.dl && d.step === '3. READY FOR UPLOAD', J(d));
    await p.evaluate(() => { SEQV.pid = 'P1'; render(); }); await sleep(400);
    // tamper with the dialog: un-grey 3 (back), 9 (ship), add a 12 button, click each
    const tam = {};
    for (const s of ['3. READY FOR UPLOAD', '9. JOB SHIPPED', '11. COMPLETED AND INVOICED', '12. ON HOLD / DELETE']) {
      tam[s] = await p.evaluate(s => { [...document.querySelectorAll('[data-seqstep]')].find(x => x.dataset.seqstep === 'WO-3').click();
        let b = [...document.querySelectorAll('.seq-stdlg [data-seqstp]')].find(x => x.dataset.seqstp === s);
        if (!b) { const g = document.querySelector('.seq-stdlg [data-seqstp]'); b = g.cloneNode(true); b.dataset.seqstp = s; g.parentNode.appendChild(b); b.onclick = () => { document.querySelector('.seq-stdlg').remove(); seqStepGo('P1', 'WO-3', DB.orders.find(x => x.wo === 'WO-3').step, s, () => render()); }; }
        b.disabled = false; b.removeAttribute('disabled'); b.click(); return 'clicked'; }, s);
      await sleep(1600); tam[s] += ' → ' + await L.toastAll(p);
    }
    await L.settle(p);
    rec('6 PM tampering with the dialog (back 3, ship 9 / 11, a made-up 12): every one refused, nothing saved', L.job(S, 'WO-3').step === '5. WORK ORDER PROCESSED' && !L.job(S, 'WO-3').shippedAt && Object.values(tam).every(x => /Not changed/.test(x)), J(tam));
    const bt = await p.evaluate(async () => { const ids = seqVisRows('P1').map(r => r.id); seqStepBatch('P1', ids, '9. JOB SHIPPED', () => {}); await new Promise(r => setTimeout(r, 2000)); document.querySelectorAll('.seq-stdlg').forEach(x => x.remove());
      seqStepBatch('P1', ids, '2. NO SITE MEASURE DONE', () => {}); await new Promise(r => setTimeout(r, 2000)); document.querySelectorAll('.seq-stdlg').forEach(x => x.remove()); return 1; });
    await L.settle(p);
    rec('6 PM ticked-rows Set step called directly with 9 (ship) or 2 (back): nothing changes', J(stepsOf(S)) === s0 && !S.row.orders.some(o => o.wo !== 'WO-5' && o.shippedAt), J(stepsOf(S)));
    await pm.close();
  }
  // ---------- 6: office batch never ships / never moves back, even called directly
  {
    const S = L.setup(seed); const s0 = J(stepsOf(S));
    const off = await L.offDev(browser, S, 'Ann Office'); await L.hookConfirm(off.page); await off.page.evaluate(() => seqOpen('P1')); await sleep(900);
    await off.page.evaluate(async () => { const ids = seqVisRows('P1').map(r => r.id); seqStepBatch('P1', ids, '9. JOB SHIPPED', () => {}); await new Promise(r => setTimeout(r, 2000)); document.querySelectorAll('.seq-stdlg').forEach(x => x.remove());
      seqStepBatch('P1', ids, '1. DRAWING', () => {}); await new Promise(r => setTimeout(r, 2000)); document.querySelectorAll('.seq-stdlg').forEach(x => x.remove()); });
    await L.settle(off.page);
    rec('7 office ticked-rows Set step called directly with 9 / 1: never ships, never moves back', J(stepsOf(S)) === s0, J(stepsOf(S)));
    await off.close();
  }
  // ---------- 6: other roles have no control and are refused
  {
    const S = L.setup(seed); const s0 = J(stepsOf(S));
    for (const role of ['saw', 'stores', 'driver', 'floor', 'design', 'pre', 'dash']) {
      const d = await L.SS.open(browser, S, { now: L.NOW, role }); await d.page.evaluate(async () => { window.confirm = () => true; window.alert = () => {}; if (typeof lsReset === 'function') { lsReset(); await lsLoad(); } render(); }); await sleep(600);
      const res = await d.page.evaluate(async () => { try { seqOpen('P1'); } catch (e) {} await new Promise(r => setTimeout(r, 600)); const n = document.querySelectorAll('[data-seqstep]').length;
        const o = DB.orders.find(x => x.wo === 'WO-3'); const a = stepSetApply(o, '7. ASSEMBLY COMPLETE', 'x', 'seq', 'P1'); const al = seqStepAllowed(o, '7. ASSEMBLY COMPLETE', 'P1');
        seqStepGo('P1', 'WO-3', o.step, '7. ASSEMBLY COMPLETE', () => {}); await new Promise(r => setTimeout(r, 1500));
        return { n, a, al: al.ok, step: o.step, t: document.getElementById('toast').textContent }; });
      await sleep(1500);
      rec('6 role ' + role + ': no step button, direct calls refused', res.n === 0 && res.a === null && !res.al && res.step === '5. WORK ORDER PROCESSED', J(res));
      await d.close();
    }
    rec('6 nothing saved by any other role', J(stepsOf(S)) === s0, J(stepsOf(S)));
  }
  // ---------- 6: PM with no name picked; Production Manager may move back and ship
  {
    const S = L.setup(seed); const pm = await L.pmDev(browser, S, ''); const b = await btns(pm.page);
    rec('6 PM screen with no name picked: no step buttons', b.length === 0, J(b)); await pm.close();
    const pr = await L.prodDev(browser, S, 'Pat Prod'); await L.hookConfirm(pr.page); await pr.page.evaluate(() => seqOpen('P1')); await sleep(900);
    const st = await (async () => { await pr.page.evaluate(() => [...document.querySelectorAll('[data-seqstep]')].find(x => x.dataset.seqstep === 'WO-3').click()); return L.dlgState(pr.page); })();
    await L.closeDlg(pr.page); await pr.page.evaluate(() => seqOpen('P1')); await sleep(900);
    rec('6 Production Manager: back (1–4) and ship (9–11) offered, 5 = now', st.filter(x => !x.dis).map(x => x.s.split('.')[0]).join(',') === '1,2,3,4,6,7,8,9,10,11', J(st.map(x => x.t)));
    const r = await L.tapStep(pr.page, 'WO-3', '4. READY FOR PRODUCTION'); await L.settle(pr.page); const cm = await L.msgs(pr.page);
    rec('6 Production Manager moves back 5→4 with the BACK warning', r === 'ok' && L.job(S, 'WO-3').step === '4. READY FOR PRODUCTION' && /moves the step BACK/.test(cm.join()), J({ r, cm }));
    await pr.close();
  }
  // ---------- 12: phone 360 / 390, long names; HTML escaped everywhere
  for (const w of [360, 390]) {
    const S = L.setup(r => { seed(r); Object.assign(r.orders.find(o => o.wo === 'WO-3'), { title: 'HOUSE TYPE C — ' + XSS + ' ' + 'VERY LONG KITCHEN AND UTILITY ROOM DESCRIPTION '.repeat(3), customer: 'Aderrig Homes', floor: 'T09"><b>', step: '5. WORK ORDER PROCESSED — WAITING FOR THE SITE MANAGER TO CONFIRM THE LAYOUT' }); });
    const pm = await L.pmDev(browser, S, 'John Burke', { viewport: { width: w, height: 760 } }); const p = pm.page; await L.hookConfirm(p);
    const m1 = await p.evaluate(() => { const b = [...document.querySelectorAll('[data-seqstep]')].find(x => x.dataset.seqstep === 'WO-3'); const r = b.getBoundingClientRect(); return { sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth, h: Math.round(r.height), right: Math.round(r.right) }; });
    rec('12 ' + w + 'px: step button ≥44px tall, inside the screen, no sideways scroll (long step text)', m1.h >= 44 && m1.right <= w && m1.sw <= m1.cw, J(m1));
    await p.evaluate(() => [...document.querySelectorAll('[data-seqstep]')].find(x => x.dataset.seqstep === 'WO-3').click()); await sleep(300);
    const m2 = await p.evaluate(() => { const d = document.querySelector('.seq-stdlg .pod-in'); const r = d.getBoundingClientRect(); const bs = [...d.querySelectorAll('[data-seqstp]')].map(b => b.getBoundingClientRect());
      return { l: Math.round(r.left), r: Math.round(r.right), sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth, minH: Math.round(Math.min(...bs.map(b => b.height))), maxR: Math.round(Math.max(...bs.map(b => b.right))), img: d.querySelectorAll('img,b:not(.seq-stp b):not(.seq-sth b)').length, x: window.__x || 0, txt: d.innerText.slice(0, 200) }; });
    rec('12 ' + w + 'px: dialog inside the screen, step buttons ≥44px, no sideways scroll', m2.l >= 0 && m2.r <= w && m2.minH >= 44 && m2.maxR <= w && m2.sw <= m2.cw, J(m2));
    rec('12 ' + w + 'px: HTML in title / floor shown as text in the dialog (no <img>, script never ran)', m2.x === 0 && /<img src=x/.test(m2.txt) && !(await p.evaluate(() => document.querySelectorAll('.seq-stdlg img').length)), J(m2));
    await L.closeDlg(p); await pm.close();
  }
  // ---------- 12: a name with HTML in the "now at" message and the ticked-rows result list; apostrophe + emoji PM name in the history
  {
    const S = L.setup(seed); const pm = await L.pmDev(browser, S, 'John Burke'); const p = pm.page; await L.hookConfirm(p);
    { const j = L.job(S, 'WO-3'); j.step = '6. JOB CUT COMPLETE'; (j.log = j.log || []).push({ at: '2026-10-21T09:01:00Z', by: XSS + " O'Grady 🚚", what: 'Step 5. WORK ORDER PROCESSED → 6. JOB CUT COMPLETE', why: '' }); S.row.version++; }
    await p.evaluate(() => { const tk = seqTicks('P1'); ['QA', 'QE'].forEach(i => tk.add(i)); render(); }); await sleep(300);
    await p.evaluate(() => { document.querySelector('[data-seqsteptool]').click(); [...document.querySelectorAll('.seq-stdlg [data-seqstpb]')].find(x => x.dataset.seqstpb === '7. ASSEMBLY COMPLETE').click(); }); await sleep(2500); await L.settle(p);
    const res = await p.evaluate(() => { const d = [...document.querySelectorAll('.seq-stdlg')].pop(); return { txt: d ? d.innerText : '', img: d ? d.querySelectorAll('img').length : -1, x: window.__x || 0 }; });
    rec('12 ticked-rows result lists "WO-3 is now at 6 (set by <img…> O\'Grady 🚚 …)" as text, script never ran', res.img === 0 && res.x === 0 && /now at 6 \(set by <img src=x onerror="window.__x=1"> O'Grady 🚚/.test(res.txt) && L.job(S, 'WO-7').step === '7. ASSEMBLY COMPLETE', J(res));
    await pm.close();
  }
  // ---------- 13: odd data
  {
    const S = L.setup(r => { seed(r); const g = w => r.orders.find(o => o.wo === w);
      Object.assign(g('WO-3'), { step: 'Awaiting info', cienStep: 'Awaiting info' });                      // not on the ladder at all
      Object.assign(g('WO-2'), { step: 'In production', cienStep: 'In production' });                      // unnumbered wording (named ladder = 5)
      Object.assign(g('WO-4'), { step: '', cienStep: '', cienNoStep: '2026-10-20' });                        // blank step (F6 flag)
      Object.assign(g('WO-7'), { step: '12. ON HOLD / DELETE' });                                            // on hold in the planner only
      Object.assign(g('WO-9'), { step: '7. ASSEMBLY COMPLETE', delDelivAt: '2026-10-20T15:00:00Z', delDone: true }); // delivered, not shipped
      Object.assign(g('WO-1'), { step: '7. ASSEMBLY COMPLETE', shipBack: { at: '2026-10-20T10:00:00Z', by: 'Ann', cs: '9. JOB SHIPPED' }, cienStep: '9. JOB SHIPPED' }); // brought back
    }, { rows: [['QC', { wo: 'WO-1', floor: 'GF', unit: '12' }], ['QB', { wo: 'WO-4', floor: 'T09', unit: '13' }], ['QA', { wo: 'WO-3', floor: 'T09', unit: '13' }], ['QE', { wo: 'WO-7', floor: 'T09', unit: '16' }], ['QG', { wo: 'WO-9', floor: 'T09', unit: '17' }], ['QX', { wo: 'WO-99', floor: 'T09', unit: '18' }]] });
    const pm = await L.pmDev(browser, S, 'John Burke'); const p = pm.page; await L.hookConfirm(p);
    const b = await btns(p);
    rec('13 buttons: not-on-ladder, blank step, brought-back = yes; planner-only on hold, delivered, deleted job (WO-99) = no', b.includes('WO-3') && b.includes('WO-4') && b.includes('WO-1') && !b.includes('WO-7') && !b.includes('WO-9') && !b.includes('WO-99'), J(b));
    await p.evaluate(() => [...document.querySelectorAll('[data-seqstep]')].find(x => x.dataset.seqstep === 'WO-3').click()); await sleep(200);
    const st = await L.dlgState(p); await L.closeDlg(p);
    rec('13 PM, step not on the ladder: 1–8 greyed "office only — its step is not a numbered step"', st.slice(0, 8).every(x => x.dis && /not a numbered step/.test(x.t)), J(st.map(x => x.t)));
    await p.evaluate(() => [...document.querySelectorAll('[data-seqstep]')].find(x => x.dataset.seqstep === 'WO-2').click()); await sleep(200);
    const st2 = await L.dlgState(p); await L.closeDlg(p); await L.pmSeq(p);
    rec('13 [MINOR] PM, unnumbered wording "In production": no greyed reason reads "already at null"', !st2.some(x => /null|undefined/.test(x.t)), J(st2.map(x => x.t)));
    let r = await L.tapStep(p, 'WO-4', '5. WORK ORDER PROCESSED'); await L.settle(p);
    const j4 = L.job(S, 'WO-4');
    rec('13 blank step (cienNoStep): PM sets 5, history "Step — → 5 …"', r === 'ok' && j4.step === '5. WORK ORDER PROCESSED' && j4.log.some(l => /^Step — → 5\. WORK ORDER PROCESSED \(set on the sequence page\)/.test(l.what)), J({ r, step: j4.step }));
    r = await L.tapStep(p, 'WO-1', '8. PALLETED'); await L.settle(p);
    rec('13 brought-back job: PM sets 8, shipBack kept (the next import still saying 9 does not ship it)', r === 'ok' && L.job(S, 'WO-1').step === '8. PALLETED' && !!L.job(S, 'WO-1').shipBack && !L.job(S, 'WO-1').shippedAt, J(L.strip(L.job(S, 'WO-1'))));
    // dialog open, the job is deleted on another PC, then tap
    await p.evaluate(() => [...document.querySelectorAll('[data-seqstep]')].find(x => x.dataset.seqstep === 'WO-4').click());
    S.row.orders = S.row.orders.filter(o => o.wo !== 'WO-4'); S.row.version++;
    await p.evaluate(() => [...document.querySelectorAll('.seq-stdlg [data-seqstp]')].find(x => x.dataset.seqstp === '6. JOB CUT COMPLETE').click()); await sleep(1800); await L.settle(p);
    const t = await L.toastAll(p);
    rec('13 job deleted on another PC while the dialog is open: "no longer in the planner — step not changed", not re-added', /WO-4 is no longer in the planner — step not changed/.test(t) && !S.row.orders.some(o => o.wo === 'WO-4'), J({ t, back: S.row.orders.some(o => o.wo === 'WO-4') }));
    await pm.close();
    const off = await L.offDev(browser, S, 'Ann Office'); await L.hookConfirm(off.page); await off.page.evaluate(() => seqOpen('P1')); await sleep(900);
    r = await L.tapStep(off.page, 'WO-3', '6. JOB CUT COMPLETE'); await L.settle(off.page); const cm = await L.msgs(off.page);
    rec('13 office, step not on the ladder: sets 6 after a "can\'t be compared" warning', r === 'ok' && L.job(S, 'WO-3').step === '6. JOB CUT COMPLETE' && /can't be compared/.test(cm.join()), J({ r, cm }));
    await off.close();
  }
  await browser.close(); L.finish();
})().catch(e => { console.error(e); process.exit(2); });
