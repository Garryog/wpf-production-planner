// Tester (30 Nov) — plan PLAN-seq-steps-shipped.md acceptance checks 1, 2, 5:
//  1. a job leaves the project sequence on the next redraw and the rest renumber 1..n with no gap, whichever way it finishes:
//     step 9 by hand on the board · a Cienapps import saying 10 / 11 · the driver ticks delivered (his phone's save) ·
//     a delivery week closed (archived) with the job delivered. Nothing in project_seq is written (screen filter only).
//  2. "↩ Bring back to board" on the Shipped tab → the row comes back in its OLD place with "↩ back from Shipped".
//  5. every row of a project shipped → "All n work orders in this sequence have shipped", no Start; a new WO from the next
//     import still lands 🆕.
// Fake Supabase only. Run: node tests/seq/ship1-drop.test.js
const L = require('./shiplib.js');
const { H, D, rec, sleep } = L;
const HDR = ['WO #', 'Title', 'Customer', 'Due Date', 'Step', 'Sub-Total', 'Reference', 'Floor', 'Unit'];
const until = async (f, ms) => { for (let i = 0; i < (ms || 6000) / 100; i++) { if (await f()) return true; await sleep(100); } return false; };
const nums = rs => rs.map(r => r.n).join(',');
const gapFree = rs => rs.every((r, i) => +r.n === i + 1);
async function applyImport(p) {
  await p.evaluate(() => { SEQ_REC_RUN = null; const b = document.getElementById('imp-apply'); if (b) b.click(); else applyImport(IMPPLAN); });
  for (let i = 0; i < 60 && !(await p.evaluate(() => !!SEQ_REC_RUN)); i++) await sleep(100);
  return p.evaluate(async () => (SEQ_REC_RUN ? await SEQ_REC_RUN : null));
}
(async () => {
  const browser = await H.chromium.launch();
  const P = n => console.log('\n--- ' + n);

  // ===== A. step 9 by hand on the Capacity Board (office) → off the PM's sequence (other PC) and the office's own window
  P('A step 9 by hand');
  {
    const S = L.setup();
    const pm = await L.pmDev(browser, S, 'John Burke');
    const of = await L.offDev(browser, S);
    const before = await L.seqShown(pm.page);
    rec('A0 PM sees 8 rows 1..8 (WO-8 is #4)', before.length === 8 && gapFree(before) && before[3].wo === 'WO-8', nums(before) + ' ' + before.map(r => r.wo).join());
    const posBefore = JSON.stringify(S.db.t.project_seq.map(r => [r.id, r.pos, r.version, r.state]));
    const mark = S.log.length;
    await of.page.evaluate(() => { showTab('b'); }); await sleep(200);
    const r = await of.page.evaluate(() => { window.confirm = () => true; const s = document.querySelector('[data-stepsel="WO-8"]'); if (!s) return 'no select'; s.value = '9. JOB SHIPPED'; s.onchange(); return 'ok'; });
    const saved = await until(() => !!(L.job(S, 'WO-8') || {}).shippedAt);
    rec('A1 office sets WO-8 to 9. JOB SHIPPED from the board drop-down — saved', r === 'ok' && saved, r);
    await of.page.evaluate(() => seqOpen('P1')); await sleep(500);
    const ofRows = await L.seqShown(of.page);
    rec('A2 office sequence window (same PC): WO-8 gone, 7 rows numbered 1..7 with no gap', ofRows.length === 7 && gapFree(ofRows) && !ofRows.some(x => x.wo === 'WO-8'), nums(ofRows) + ' ' + ofRows.map(x => x.wo).join());
    await L.reload(pm.page); await L.pmSeq(pm.page);
    const after = await L.seqShown(pm.page);
    rec('A3 PM (other PC) after reload: WO-8 gone, WO-3 is now #4, 1..7 no gap', after.length === 7 && gapFree(after) && after[3].wo === 'WO-3' && !after.some(x => x.wo === 'WO-8'), nums(after) + ' ' + after.map(x => x.wo).join());
    rec('A4 nothing written to project_seq (screen filter only): positions, versions, states unchanged; no seq write calls', JSON.stringify(S.db.t.project_seq.map(r => [r.id, r.pos, r.version, r.state])) === posBefore && !L.seqWrites(S, mark).length, L.seqWrites(S, mark).join(' | '));
    rec('A5 the shipped row is still in the database (QS, WO-8, matched)', !!S.db.t.project_seq.find(x => x.id === 'QS' && x.state === 'matched' && x.wo === 'WO-8'));
    // ▼ on the last visible row says bottom; Move-to prompt counts the visible rows only
    const mv = await pm.page.evaluate(() => { let asked = ''; window.prompt = m => { asked = m; return null; }; document.querySelector('[data-seqto="QA"]').click(); return asked; });
    rec('A6 "Move to…" asks 1 … 7 (visible rows only)', /1 = top, 7 = bottom/.test(mv), mv);
    rec('A no page errors', !(S.errors || []).length, JSON.stringify(S.errors));
    await pm.close(); await of.close();
  }

  // ===== B. a Cienapps import saying 10 / 11 (and 9) → off
  P('B import 9 / 10 / 11');
  {
    const S = L.setup();
    const of = await L.offDev(browser, S);
    const mark = S.log.length;
    const posBefore = JSON.stringify(S.db.t.project_seq.map(r => [r.id, r.pos, r.version, r.state]));
    await H.importAoa(of.page, [HDR,
      ['WO-4', 'HOUSE TYPE C UTILITY', 'Aderrig Homes', L.xl('2026-11-20'), '10. INSTALLED TO BE INVOICE', 4000, '', 'T09', '13'],
      ['WO-9', 'HOUSE TYPE G', 'Aderrig Homes', L.xl('2026-11-05'), '11. COMPLETED AND INVOICED', 4000, '', 'T09', '17'],
      ['WO-2', 'HOUSE WO-2 TYPE B', 'Aderrig Homes', L.xl('2026-10-22'), '9. JOB SHIPPED', 4000, '', '1', '14']]);
    await applyImport(of.page);
    await until(() => ['WO-4', 'WO-9', 'WO-2'].every(w => !!(L.job(S, w) || {}).shippedAt), 8000);
    const st = ['WO-4', 'WO-9', 'WO-2'].map(w => (L.job(S, w) || {}).step + '|' + !!(L.job(S, w) || {}).shippedAt);
    rec('B1 import applied: WO-4 10, WO-9 11, WO-2 9, all shipped', st.every(x => /\|true$/.test(x)), st.join(' ; '));
    const pm = await L.pmDev(browser, S, 'John Burke');
    const rs = await L.seqShown(pm.page);
    rec('B2 PM: WO-2, WO-4, WO-9 gone; 5 rows 1..5 no gap (WO-1, WO-8, WO-3, waiting, WO-7)', rs.length === 5 && gapFree(rs) && rs.map(x => x.wo || '⏳').join() === 'WO-1,WO-8,WO-3,⏳,WO-7', nums(rs) + ' ' + rs.map(x => x.wo || '⏳').join());
    const seqW = L.seqWrites(S, mark).filter(x => !/rpc\/seq_(match|insert)/.test(x));
    rec('B3 no project_seq row changed by the import (positions / versions / states same)', JSON.stringify(S.db.t.project_seq.map(r => [r.id, r.pos, r.version, r.state])) === posBefore && !seqW.length, seqW.join(' | ') + ' ' + L.seqWrites(S, mark).join(' | '));
    rec('B no page errors', !(S.errors || []).length, JSON.stringify(S.errors));
    await pm.close(); await of.close();
  }

  // ===== C. the driver ticks delivered (his phone saves delDelivAt / delDone) → off on the PM's next load
  P('C driver delivered');
  {
    const S = L.setup(r => { const o = r.orders.find(x => x.wo === 'WO-7'); Object.assign(o, { delv: true, delVeh: 'VOLVO', delDay: 'Tue', delWk: '2026-10-19', delLoadedAt: '2026-10-20T07:00:00Z', delDispAt: '2026-10-20T07:30:00Z' }); });
    const pm = await L.pmDev(browser, S, 'John Burke');
    const r0 = await L.seqShown(pm.page);
    const p7 = (r0.find(x => x.wo === 'WO-7') || {}).t || '';
    rec('C0 before: WO-7 shows DISPATCHED (as Deliveries) and is #7', /DISPATCHED/.test(p7) && (r0.find(x => x.wo === 'WO-7') || {}).n === '7', p7);
    // the driver's phone: same field changes the per-drop "DELIVERED" button makes, saved to the planner record
    Object.assign(L.job(S, 'WO-7'), { delDelivAt: '2026-10-21T08:30:00Z', delDone: true, delivBy: 'Driver Dan' });
    S.row.version = (+S.row.version || 1) + 1;
    await L.reload(pm.page); await L.pmSeq(pm.page);
    const r1 = await L.seqShown(pm.page);
    rec('C1 PM after reload: WO-7 gone, 7 rows 1..7 no gap', r1.length === 7 && gapFree(r1) && !r1.some(x => x.wo === 'WO-7'), nums(r1) + ' ' + r1.map(x => x.wo || '⏳').join());
    await pm.close();
  }

  // ===== D. a delivery week closed (archived) with the job delivered → stays off. E. Bring back → old place. F. edge.
  P('D/E archive, bring back');
  {
    const S = L.setup(r => {
      const o1 = r.orders.find(x => x.wo === 'WO-1'); Object.assign(o1, { delv: true, delVeh: 'VOLVO', delDay: 'Tue', delWk: '2026-10-12', delLoadedAt: '2026-10-13T07:00:00Z', delDispAt: '2026-10-13T07:30:00Z', delDelivAt: '2026-10-13T10:00:00Z', delDone: true, delivBy: 'Dan' });
    });
    const of = await L.offDev(browser, S);
    const pm = await L.pmDev(browser, S, 'John Burke');
    let rs = await L.seqShown(pm.page);
    rec('D0 delivered WO-1 is not on the sequence (7 rows, WO-2 is #1)', rs.length === 7 && rs[0].wo === 'WO-2' && gapFree(rs), rs.map(x => x.wo || '⏳').join());
    const cl = await of.page.evaluate(async () => { window.confirm = () => true; try { closeWeek('2026-10-12'); } catch (e) { return 'err ' + e.message; } return 'ok'; });
    await until(() => { const o = L.job(S, 'WO-1'); return o && o.delDone && !o.delDelivAt; }, 8000);
    const o1 = L.job(S, 'WO-1');
    rec('D1 office closes Wk 42 (archived): WO-1 delDone, delDelivAt cleared, archived', cl === 'ok' && o1.delDone === true && !o1.delDelivAt && Object.keys(S.row.settings.delArchive || {}).length >= 1, cl + ' ' + JSON.stringify({ dd: o1.delDone, da: o1.delDelivAt, arc: Object.keys(S.row.settings.delArchive || {}) }));
    await L.reload(pm.page); await L.pmSeq(pm.page);
    rs = await L.seqShown(pm.page);
    rec('D2 after the week is archived WO-1 stays off the sequence', rs.length === 7 && !rs.some(x => x.wo === 'WO-1') && gapFree(rs), rs.map(x => x.wo || '⏳').join());

    // E. WO-8 shipped (step 9 by Cienapps), then "↩ Bring back to board" from the Shipped tab
    Object.assign(L.job(S, 'WO-8'), { step: '9. JOB SHIPPED', cienStep: '9. JOB SHIPPED', shippedAt: '2026-10-20T10:00:00Z', shippedStep: '9. JOB SHIPPED' });
    S.row.version = (+S.row.version || 1) + 1;
    await L.reload(of.page); await L.reload(pm.page); await L.pmSeq(pm.page);
    rs = await L.seqShown(pm.page);
    rec('E0 WO-8 shipped → off (6 rows)', rs.length === 6 && !rs.some(x => x.wo === 'WO-8'), rs.map(x => x.wo || '⏳').join());
    await of.page.evaluate(() => { showTab('h'); }); await sleep(300);
    const sb = await of.page.evaluate(() => { window.confirm = () => true; const b = document.querySelector('[data-shb="WO-8"]'); if (!b) return 'no button'; b.click(); return 'ok'; });
    await until(() => !!((L.job(S, 'WO-8') || {}).shipBack || {}).at);
    rec('E1 office: "↩ Bring back to board" on the Shipped tab for WO-8 — saved', sb === 'ok' && !!L.job(S, 'WO-8').shipBack && !L.job(S, 'WO-8').shippedAt, sb);
    const mark = S.log.length;
    await L.reload(pm.page); await L.pmSeq(pm.page);
    rs = await L.seqShown(pm.page);
    const w8 = rs.find(x => x.wo === 'WO-8');
    rec('E2 PM: WO-8 back in its OLD place (after WO-4, before WO-3), numbers 1..7 no gap', rs.length === 7 && gapFree(rs) && rs.map(x => x.wo || '⏳').join() === 'WO-2,WO-4,WO-8,WO-3,⏳,WO-7,WO-9', rs.map(x => x.n + ':' + (x.wo || '⏳')).join(' '));
    rec('E3 its Progress says "↩ back from Shipped"', !!w8 && /↩ back from Shipped/.test(w8.t), w8 && w8.t);
    rec('E4 nothing written to project_seq by the bring-back', !L.seqWrites(S, mark).length, L.seqWrites(S, mark).join(' | '));

    // (the archived-week edge — brought back, delivered again, week closed — is in ship6-one-rule.test.js)
    rec('D/E no page errors', !(S.errors || []).length, JSON.stringify(S.errors));
    await pm.close(); await of.close();
  }

  // ===== G. a project where every row shipped (Lucan: WO-6), then a new WO from the next import lands 🆕. + Q2 "📦 n waiting"
  P('G all shipped');
  {
    const S = L.setup(r => { r.orders.find(x => x.wo === 'WO-6').shippedAt = '2026-10-19T10:00:00Z'; r.orders.find(x => x.wo === 'WO-6').step = '9. JOB SHIPPED'; });
    D.update(S.db, 'projects', D.find(S.db, 'projects', 'P2'), { pms: ['John Burke'] });
    L.seqRow(S, 'LA', 'P2', { wo: 'WO-6', floor: 'A1', unit: '4' });
    const pm = await L.pmDev(browser, S, 'John Burke');
    await pm.page.evaluate(() => { SEQV.pid = 'P2'; render(); }); await sleep(300);
    const g = await pm.page.evaluate(() => ({ t: (document.getElementById('seq-pg') || {}).innerText || '', start: !!document.getElementById('seq-start'), rows: document.querySelectorAll('tr.seq-r').length }));
    rec('G1 "All 1 work order in this sequence has shipped." — no rows, no Start', /All 1 work order in this sequence has shipped\./.test(g.t) && !g.start && g.rows === 0, g.t.slice(0, 300));
    // a second job for Lucan exists but shipped too: still the "all shipped" text with the right count
    const of = await L.offDev(browser, S);
    const n0 = S.db.t.project_seq.filter(x => x.project_id === 'P2').length;
    await H.importAoa(of.page, [HDR, ['WO-10', 'TYPE B KITCHEN', 'Lucan Homes', L.xl('2026-12-14'), '4. READY FOR PRODUCTION', 4000, '', 'A1', '5']]);
    const rr = await applyImport(of.page);
    await until(() => !!L.job(S, 'WO-10'), 8000);
    const nw = S.db.t.project_seq.filter(x => x.project_id === 'P2' && x.wo === 'WO-10');
    rec('G2 a new WO (WO-10) from the next import lands 🆕 at the bottom of the all-shipped Lucan sequence', nw.length === 1 && nw[0].is_new && nw[0].src === 'import' && S.db.t.project_seq.filter(x => x.project_id === 'P2').length === n0 + 1, JSON.stringify(rr) + ' ' + JSON.stringify(nw));
    await L.reload(pm.page); await pm.page.evaluate(() => { pmTab = 'seq'; SEQV.pid = 'P2'; render(); }); await sleep(300);
    const g2 = await L.seqShown(pm.page);
    rec('G3 PM: Lucan now shows only WO-10 as #1 with "🆕 new — place in sequence"', g2.length === 1 && g2[0].wo === 'WO-10' && g2[0].n === '1' && /🆕 new/.test(g2[0].t), JSON.stringify(g2));
    rec('G no page errors', !(S.errors || []).length, JSON.stringify(S.errors));
    await pm.close(); await of.close();
  }
  await browser.close();
  L.finish();
})().catch(e => { console.error(e); process.exit(1); });
