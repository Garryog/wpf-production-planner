// Tester (30 Nov) — the branch moved the Capacity Board's list chips into woListChipHTML and the In Store rule into woInStore
// (shared with the sequence). The board and the In Store list must be EXACTLY as on main: the same data is loaded into main's
// index.html (git show origin/main:index.html) and this branch's, and the rendered HTML compared.
// Also: seqJobsNoRow / "To place / confirm" no longer offers jobs at Cienapps step 9 / 10 / 11 (even without a Shipped mark),
// a brought-back one is offered again, and a NEW WO from an import still lands 🆕.
// Fake Supabase only. Run: node tests/seq/ship7-board-same.test.js
const L = require('./shiplib.js');
const { H, rec, sleep } = L;
const HDR = ['WO #', 'Title', 'Customer', 'Due Date', 'Step', 'Sub-Total', 'Reference', 'Floor', 'Unit'];
function data(r) {
  const g = w => r.orders.find(x => x.wo === w);
  Object.assign(g('WO-9'), { listPhotos: [{ url: 'https://example.invalid/p.jpg', at: '2026-10-20T09:00:00Z', by: 'Op' }] });
  Object.assign(g('WO-4'), { listNA: { at: '2026-10-20T09:00:00Z', by: 'Op', k: 'na' } });
  Object.assign(g('WO-7'), { step: '5. WORK ORDER PROCESSED', procAt: '2026-10-01' });
  Object.assign(g('WO-8'), { step: '8. PALLETED', storeAt: '2026-10-12T09:00:00Z' });                            // in store
  Object.assign(g('WO-3'), { step: '7. ASSEMBLY COMPLETE', delv: true, delVeh: 'VOLVO', delDay: 'Fri', delWk: '2026-10-19' }); // booked → not in store
  Object.assign(g('WO-2'), { step: '7. ASSEMBLY COMPLETE', cienHold: { at: '2026-10-20T09:00:00Z' } });            // on hold → not in store
  r.orders.push(H.order({ wo: 'WO-20', customer: 'Aderrig Homes', floor: 'T09', unit: '30', title: 'HOUSE TYPE Z', step: '8. PALLETED', dueDate: '2026-10-29', origDueDate: '2026-10-29', plannedWeek: '2026-10-26', delDone: true }));  // delivered → not
  r.orders.push(H.order({ wo: 'WO-21', customer: 'Aderrig Homes', floor: 'T09', unit: '31', title: "HOUSE O'GRADY <b>&</b>", step: '7. ASSEMBLY COMPLETE', dueDate: '2026-10-29', origDueDate: '2026-10-29', plannedWeek: '2026-10-26' })); // in store, no date
}
(async () => {
  const browser = await H.chromium.launch();
  const P = n => console.log('\n--- ' + n);
  if (!L.MAIN_HTML) { rec('main copy of index.html available (git show origin/main:index.html)', false); L.finish(); }

  P('Board + In Store: branch HTML = main HTML');
  {
    const out = {};
    for (const which of ['main', 'branch']) {
      const S = L.setup(data);
      const t = await L.offDev(browser, S);
      if (which === 'main') await L.swapHtml(t, L.MAIN_HTML, 'office');
      for (let i = 0; i < 40 && !(await t.page.evaluate(() => lists().some(l => (l.wos || []).includes('WO-1')))); i++) await sleep(150); // lists loaded
      await t.page.evaluate(() => render()); await sleep(200);
      out[which] = await t.page.evaluate(() => {
        showTab('b');
        // RE-POINTED round 3 (11 Dec): the sequence pill (.seq-no) and its no-wrap wrapper (.wo-sq) are the branch's deliberate
        // addition — taken out of the branch's board (only those two; nothing else) before comparing with main
        let pills = 0; document.querySelectorAll('#app .seq-no').forEach(e => { pills++; const t = e.previousSibling; e.remove(); });
        document.querySelectorAll('#app .wo-sq').forEach(w => { w.replaceWith(...w.childNodes); });
        window.__pills = pills;
        const rows = {}; document.querySelectorAll('[data-stepsel]').forEach(sel => { const tr = sel.closest('tr'); if (tr) rows[sel.dataset.stepsel] = { chips: [...tr.querySelectorAll('.ls-nochip,.ph-chip,.ls-tbc,[class*="tbc"]')].map(x => x.outerHTML).join(''), html: tr.outerHTML.replace(/\s+/g, ' ') }; });
        const boardTxt = (document.getElementById('app') || document.body).innerText;
        tab = 'd'; delTab = '0'; render();
        const ins = inStoreJobs().map(x => x.o.wo + ':' + x.n);
        const insHTML = typeof inStoreHTML === 'function' ? inStoreHTML(inStoreJobs()) : '';
        return { rows, boardTxt, ins, insHTML, pills: window.__pills };
      });
      rec(which + ': no page errors', !(S.errors || []).length, JSON.stringify(S.errors));
      await t.close();
    }
    const m = out.main, b = out.branch;
    // re-pointed (Tester round 1 on shipped follow-ups, 14 Dec): origin/main now HAS the sequence number everywhere (PR #30, e43bd38),
    // so main's board has the same pills — "main none" is stale. Both boards must carry the SAME number of pills (taken out of both).
    rec('(re-point) both boards really had pills to take out (sequence on) — the same number on main (#30 merged) and the branch', b.pills > 0 && m.pills === b.pills, b.pills + ' / ' + m.pills);
    const wos = [...new Set(Object.keys(m.rows).concat(Object.keys(b.rows)))].sort();
    rec('board shows the same jobs (' + wos.length + ')', JSON.stringify(Object.keys(m.rows).sort()) === JSON.stringify(Object.keys(b.rows).sort()), Object.keys(m.rows).join() + ' / ' + Object.keys(b.rows).join());
    const chipDiff = wos.filter(w => (m.rows[w] || {}).chips !== (b.rows[w] || {}).chips);
    rec('board list chips (📋 no list / late, 📷 photo list, tbc) identical per job', !chipDiff.length, chipDiff.map(w => w + ' main=' + (m.rows[w] || {}).chips + ' branch=' + (b.rows[w] || {}).chips).join(' | ').slice(0, 600));
    const rowDiff = wos.filter(w => (m.rows[w] || {}).html !== (b.rows[w] || {}).html);
    rec('board rows byte-identical (whole row HTML)', !rowDiff.length, rowDiff.join() + ' ' + (rowDiff[0] ? ('main=' + m.rows[rowDiff[0]].html.slice(0, 250) + ' || branch=' + b.rows[rowDiff[0]].html.slice(0, 250)) : ''));
    rec('board text identical', m.boardTxt === b.boardTxt, m.boardTxt.length + ' vs ' + b.boardTxt.length);
    rec('In Store list = the same jobs, same order (' + m.ins.join(', ') + ')', JSON.stringify(m.ins) === JSON.stringify(b.ins) && m.ins.some(x => /^WO-8:/.test(x)) && !m.ins.some(x => /^WO-(3|2|20):/.test(x)), JSON.stringify([m.ins, b.ins]));
    rec('In Store list HTML identical', m.insHTML === b.insHTML, m.insHTML.length + ' vs ' + b.insHTML.length);
  }

  P('seqJobsNoRow: step 9–11 not offered; brought back offered; a new WO lands 🆕');
  {
    const S = L.setup(r => {
      r.orders.push(H.order({ wo: 'WO-30', customer: 'Aderrig Homes', floor: 'T09', unit: '40', title: 'HOUSE TYPE K', step: '10. INSTALLED TO BE INVOICE', dueDate: '2026-11-20', origDueDate: '2026-11-20', plannedWeek: '' })); // no shippedAt
      r.orders.push(H.order({ wo: 'WO-31', customer: 'Aderrig Homes', floor: 'T09', unit: '41', title: 'HOUSE TYPE K', step: '11. COMPLETED AND INVOICED', dueDate: '2026-11-20', origDueDate: '2026-11-20', plannedWeek: '' }));
      r.orders.push(H.order({ wo: 'WO-32', customer: 'Aderrig Homes', floor: 'T09', unit: '42', title: 'HOUSE TYPE K', step: '9. JOB SHIPPED', cienStep: '9. JOB SHIPPED', dueDate: '2026-11-20', origDueDate: '2026-11-20', plannedWeek: '', shipBack: { at: '2026-10-19T09:00:00Z', by: 'Ann', cs: '9. JOB SHIPPED' } })); // brought back
      r.orders.push(H.order({ wo: 'WO-33', customer: 'Aderrig Homes', floor: 'T09', unit: '43', title: 'HOUSE TYPE K', step: '4. READY FOR PRODUCTION', dueDate: '2026-11-20', origDueDate: '2026-11-20', plannedWeek: '' })); // live, no row
    });
    const pm = await L.pmDev(browser, S, 'John Burke');
    const nr = await pm.page.evaluate(() => seqJobsNoRow('P1').map(o => o.wo).sort());
    rec('WOs with no row offered: WO-32 (brought back) + WO-33 (live) — never WO-30 (10) / WO-31 (11)', JSON.stringify(nr.filter(w => /WO-3[0-3]/.test(w))) === '["WO-32","WO-33"]', JSON.stringify(nr));
    const cf = await pm.page.evaluate(() => (document.getElementById('seq-cf') || {}).innerText || '');
    rec('"To place / confirm" box: no WO-30 / WO-31', !/WO-30|WO-31/.test(cf) && /WO-33/.test(cf), cf.slice(0, 300));
    const of = await L.offDev(browser, S);
    await H.importAoa(of.page, [HDR, ['WO-34', 'HOUSE TYPE M', 'Aderrig Homes', L.xl('2026-12-14'), '4. READY FOR PRODUCTION', 4000, '', 'T09', '44'],
      ['WO-35', 'HOUSE TYPE M', 'Aderrig Homes', L.xl('2026-12-14'), '10. INSTALLED TO BE INVOICE', 4000, '', 'T09', '45']]);
    await of.page.evaluate(() => { SEQ_REC_RUN = null; const b = document.getElementById('imp-apply'); if (b) b.click(); });
    for (let i = 0; i < 60 && !(await of.page.evaluate(() => !!SEQ_REC_RUN)); i++) await sleep(100);
    const rr = await of.page.evaluate(async () => (SEQ_REC_RUN ? await SEQ_REC_RUN : null));
    const n34 = S.db.t.project_seq.filter(r => r.wo === 'WO-34'), n35 = S.db.t.project_seq.filter(r => r.wo === 'WO-35');
    rec('import: new live WO-34 lands 🆕 (is_new, src import); new WO-35 arriving at step 10 does NOT get a row', n34.length === 1 && n34[0].is_new && !n35.length, JSON.stringify(rr) + ' 34=' + n34.length + ' 35=' + n35.length);
    rec('no page errors', !(S.errors || []).length, JSON.stringify(S.errors));
    await pm.close(); await of.close();
  }
  await browser.close();
  L.finish();
})().catch(e => { console.error(e); process.exit(1); });
