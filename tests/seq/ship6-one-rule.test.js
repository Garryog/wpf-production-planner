// Tester (30 Nov) — plan PLAN-seq-steps-shipped.md acceptance checks 6, 12, 13, Q2 and the archived-week edge:
//  6. the PM nudges ("dates passed", "new rows to place" …) and the "dates differ" agree box ignore shipped rows.
// 12. the pre-production pool and the "taken out" list use the same finished rule (woFinished): a job brought back from Shipped
//     is live again (in the pool, offered back); shipped / delivered / on hold are not.
// 13. nothing is written to project_seq / seq_requests / seq_pre by showing, polling, shipping or bringing back.
// Q2. a shipped job the Capacity Board still shows because of held list lines ("📦 n waiting") drops off the sequence.
// EDGE (plan Risks — EXPECTED TO FAIL until Garry accepts it or it is fixed): brought back from Shipped → delivered again → that
//     delivery week closed (archived) → the row comes BACK on the sequence (and the job is live again everywhere woFinished is used).
// Fake Supabase only. Run: node tests/seq/ship6-one-rule.test.js
const L = require('./shiplib.js');
const { H, D, rec, sleep } = L;
const until = async (f, ms) => { for (let i = 0; i < (ms || 6000) / 100; i++) { if (await f()) return true; await sleep(100); } return false; };
(async () => {
  const browser = await H.chromium.launch();
  const P = n => console.log('\n--- ' + n);

  P('6 nudges + "dates differ" ignore shipped rows');
  {
    const S = L.setup(r => {
      const o = r.orders.find(x => x.wo === 'WO-8'); Object.assign(o, { dueDate: '2026-10-05', delivDate: '2026-10-08', step: '9. JOB SHIPPED', shippedAt: '2026-10-09T10:00:00Z', shippedStep: '9. JOB SHIPPED' });
      Object.assign(r.orders.find(x => x.wo === 'WO-9'), { delivDate: '2026-11-10' });
    }, { rows: [['QB', { wo: 'WO-4', floor: 'T09', unit: '13' }], ['QS', { wo: 'WO-8', floor: 'T09', unit: '13', is_new: true, req_date: '2026-10-01' }], ['QG', { wo: 'WO-9', floor: 'T09', unit: '17', req_date: '2026-11-12' }]] });
    const pm = await L.pmDev(browser, S, 'John Burke');
    const n = await pm.page.evaluate(() => { const x = seqNudges(); return { past: x.past, place: x.place, nodate: x.nodate }; });
    rec('6a nudges: shipped WO-8 (date passed, 🆕) not counted — 0 passed, 0 to place', n.past === 0 && n.place === 0, JSON.stringify(n));
    const ag = await pm.page.evaluate(() => ({ rows: seqAgreeRows('P1').map(r => r.wo), h: (document.getElementById('seq-pg') || {}).innerText || '' }));
    rec('6b "dates differ" box: WO-9 (live, row 12 Nov vs job 10 Nov) listed, shipped WO-8 (row 1 Oct vs 8 Oct) not', JSON.stringify(ag.rows) === '["WO-9"]', JSON.stringify(ag.rows));
    // control: the same WO-8 brought back → counted again
    Object.assign(L.job(S, 'WO-8'), { shipBack: { at: '2026-10-20T09:00:00Z', by: 'Ann', cs: '9. JOB SHIPPED' } }); delete L.job(S, 'WO-8').shippedAt; S.row.version++;
    await L.reload(pm.page); await L.pmSeq(pm.page);
    const n2 = await pm.page.evaluate(() => { const x = seqNudges(); return { past: x.past, place: x.place, agree: seqAgreeRows('P1').map(r => r.wo) }; });
    rec('6c brought back: WO-8 counted again (date passed + new row to place + dates differ)', n2.past === 1 && n2.place === 1 && n2.agree.includes('WO-8'), JSON.stringify(n2));
    await pm.close();
  }

  P('12 pre-production pool + taken out — one finished rule');
  {
    const S = L.setup(r => {
      const g = w => r.orders.find(x => x.wo === w);
      Object.assign(g('WO-3'), { dueDate: '2026-11-04', step: '4. READY FOR PRODUCTION' });                                                  // live
      Object.assign(g('WO-4'), { dueDate: '2026-11-04', step: '4. READY FOR PRODUCTION', delDelivAt: '2026-10-10T10:00:00Z', delDone: true, shipBack: { at: '2026-10-15T09:00:00Z', by: 'Ann', cs: '9. JOB SHIPPED' } }); // delivered, then brought back (hand-set 9 undone) → live again
      Object.assign(g('WO-8'), { dueDate: '2026-11-04', step: '4. READY FOR PRODUCTION', delDelivAt: '2026-10-20T10:00:00Z', delDone: true });  // delivered → finished
      Object.assign(g('WO-9'), { dueDate: '2026-11-04', step: '4. READY FOR PRODUCTION', cienHold: { at: '2026-10-19T09:00:00Z' } });          // on hold
      Object.assign(g('WO-7'), { dueDate: '2026-11-04', step: '10. INSTALLED TO BE INVOICE', shippedAt: '2026-10-19T09:00:00Z' });             // shipped
    }, { rows: [['QA', { wo: 'WO-3', floor: 'T09', unit: '13' }], ['QB', { wo: 'WO-4', floor: 'T09', unit: '13' }], ['QS', { wo: 'WO-8', floor: 'T09', unit: '13' }], ['QG', { wo: 'WO-9', floor: 'T09', unit: '17' }], ['QE', { wo: 'WO-7', floor: 'T09', unit: '16' }]] });
    // every one of them also taken out by hand → "taken out" offers back only the live ones
    const pre = await L.offDev(browser, S); const p = pre.page;
    const pool = await p.evaluate(() => { const r = preRows(); return (Array.isArray(r) ? r : (r.rows || r.out || [])).filter(x => x.o).map(x => x.o.wo).sort(); });
    const fin = await p.evaluate(() => ['WO-3', 'WO-4', 'WO-7', 'WO-8', 'WO-9'].map(w => { const o = DB.orders.find(x => x.wo === w); return w + ':' + woFinished(o) + '/' + isOnHold(o); }));
    rec('12a pool: WO-3 (live) and WO-4 (brought back) in; WO-8 (delivered), WO-7 (shipped), WO-9 (on hold) out', JSON.stringify(pool.filter(w => ['WO-3', 'WO-4', 'WO-7', 'WO-8', 'WO-9'].includes(w))) === '["WO-3","WO-4"]', JSON.stringify(pool) + ' ' + fin.join(' '));
    const seqV = await p.evaluate(() => seqVisRows('P1').map(r => r.wo)); // RE-POINTED round 3: seqRows = every live row; seqVisRows = what is on screen
    rec('12b sequence uses the same rule (WO-3, WO-4 brought back, WO-9 on hold stays; WO-8, WO-7 off)', JSON.stringify(seqV) === '["WO-3","WO-4","WO-9"]', JSON.stringify(seqV));
    for (const id of ['QA', 'QB', 'QS', 'QE']) DS_remove(S, id);
    await L.reload(p);
    const out = await p.evaluate(() => seqTakenOut('P1').map(r => r.wo).sort());
    rec('12c "taken out" offers back WO-3 and brought-back WO-4 only (not delivered WO-8, shipped WO-7)', JSON.stringify(out) === '["WO-3","WO-4"]', JSON.stringify(out));
    rec('12 no page errors', !(S.errors || []).length, JSON.stringify(S.errors));
    await pre.close();
  }

  P('13 + Q2: nothing written; held-lines shipped job off the sequence');
  {
    const S = L.setup();
    const pm = await L.pmDev(browser, S, 'John Burke');
    const of = await L.offDev(browser, S);
    const mark = S.log.length;
    // ship WO-1 (it has list L1 with a "waiting" line — the board keeps it as "📦 n waiting")
    await of.page.evaluate(() => { showTab('b'); window.confirm = () => true; const s = document.querySelector('[data-stepsel="WO-1"]'); s.value = '9. JOB SHIPPED'; s.onchange(); }); await sleep(300);
    await until(() => !!(L.job(S, 'WO-1') || {}).shippedAt);
    const brd = await of.page.evaluate(() => ({ board: boardOrders().some(o => o.wo === 'WO-1'), attn: needsAttention(DB.orders.find(o => o.wo === 'WO-1')) }));
    await L.reload(pm.page); await L.pmSeq(pm.page);
    for (let i = 0; i < 3; i++) await pm.page.evaluate(() => lsPoll());
    await pm.page.evaluate(() => { render(); document.getElementById('seq-hist') && document.getElementById('seq-hist').click(); }); await sleep(300); await L.closeDlg(pm.page);
    await pm.page.evaluate(() => { pmTab = ''; render(); pmTab = 'seq'; render(); }); await sleep(200);
    const shown = await L.seqShown(pm.page);
    // re-pointed (Tester round 1 on shipped follow-ups — F3, Garry 11 Dec): a shipped job with a held list line is NEVER back on the
    // Capacity Board; "needs attention" stays TRUE for it — decided: it feeds only the 📦 Shipped badge / "⚠ n waiting" (items to
    // follow), nothing on the board; and it is OFF the sequence.
    rec('Q2 WO-1 shipped with a held list line: OFF the board, "needs attention" (Shipped badge only), OFF the sequence (F3)', !shown.some(r => r.wo === 'WO-1') && !brd.board && brd.attn, JSON.stringify(brd) + ' ' + shown.map(r => r.wo || '⏳').join());
    const w = S.log.slice(mark).filter(x => /^(POST|PATCH|DELETE) \/(project_seq|seq_requests|seq_pre|rpc\/seq_)/.test(x));
    rec('13 no write to project_seq / seq_requests / seq_pre / seq_* functions while shipping, polling, redrawing, History', !w.length, w.join(' | '));
    rec('13 no page errors', !(S.errors || []).length, JSON.stringify(S.errors));
    await pm.close(); await of.close();
  }

  P('EDGE brought back → delivered again → week archived');
  {
    const S = L.setup(r => Object.assign(r.orders.find(x => x.wo === 'WO-8'), { step: '9. JOB SHIPPED', cienStep: '9. JOB SHIPPED', shippedStep: '9. JOB SHIPPED', shipBack: { at: '2026-10-19T09:00:00Z', by: 'Ann', cs: '9. JOB SHIPPED' },
      delv: true, delVeh: 'VOLVO', delDay: 'Tue', delWk: '2026-10-19', delLoadedAt: '2026-10-20T07:00:00Z', delDispAt: '2026-10-20T07:30:00Z', delDelivAt: '2026-10-20T10:00:00Z', delDone: true, delivBy: 'Dan' }));
    const of = await L.offDev(browser, S);
    const pm = await L.pmDev(browser, S, 'John Burke');
    let rs = await L.seqShown(pm.page);
    rec('EDGE-1 brought back then delivered again (after the bring-back): off the sequence', !rs.some(x => x.wo === 'WO-8'), rs.map(x => x.wo || '⏳').join());
    await of.page.evaluate(() => { window.confirm = () => true; closeWeek('2026-10-19'); });
    await until(() => { const o = L.job(S, 'WO-8'); return o && o.delDone && !o.delDelivAt; }, 8000);
    await L.reload(pm.page); await L.pmSeq(pm.page);
    rs = await L.seqShown(pm.page);
    const st = await pm.page.evaluate(() => { const o = DB.orders.find(x => x.wo === 'WO-8'); return { fin: woFinished(o), board: boardOrders().includes(o), plan: planOrders().includes(o), pool: (() => { try { const r = preRows(); return (Array.isArray(r) ? r : []).some(x => x.o === o); } catch (e) { return 'n/a'; } })() }; });
    const w8 = rs.find(x => x.wo === 'WO-8');
    rec('EDGE-2 [KNOWN — plan Risks; Garry to accept or fix] after the week is archived WO-8 stays off the sequence', !w8, JSON.stringify(st) + ' row: ' + (w8 ? w8.n + ' ' + w8.t : '-'));
    await pm.close(); await of.close();
  }
  await browser.close();
  L.finish();
})().catch(e => { console.error(e); process.exit(1); });
// take a row out by hand, as the "Remove this row…" button does (seq_remove, reason)
function DS_remove(S, id) { L.DS.RPC.seq_remove(S.db, { p_id: id, p_why: 'not needed', p_by: 'John Burke' }); }
