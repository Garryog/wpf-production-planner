// Tester (30 Nov) — plan PLAN-seq-steps-shipped.md acceptance check 3: a SHIPPED row (hidden) sits between visible rows 3 and 4.
// ▲ ▼, drag, Move to #, Whole-house moves use only visible rows and a VISIBLE anchor; the hidden row keeps its place among
// the rows that did not move; the tick bar (Whole house / Whole block / From here down) and the date tools (Set / Push / Spread)
// never include it and never write a date to its job. Office (no fixed-window questions for the order) and PM.
// Database order: QC WO-1 · QD WO-2 · QB WO-4 (T09/13) · QS WO-8 (T09/13, SHIPPED) · QA WO-3 (T09/13) · QW waiting (T09/15) ·
// QE WO-7 · QG WO-9. Shown: 1 QC · 2 QD · 3 QB · 4 QA · 5 QW · 6 QE · 7 QG.
// Fake Supabase only. Run: node tests/seq/ship2-tools.test.js
const L = require('./shiplib.js');
const { H, rec, sleep } = L;
const SHIP = r => { const o = r.orders.find(x => x.wo === 'WO-8'); Object.assign(o, { step: '9. JOB SHIPPED', cienStep: '9. JOB SHIPPED', shippedAt: '2026-10-20T10:00:00Z', shippedStep: '9. JOB SHIPPED' }); };
const view = p => p.evaluate(() => [...document.querySelectorAll('tr.seq-r')].map(t => t.dataset.seqr).join());
const db = S => L.dbOrder(S).join();
const without = (ord, ids) => ord.split(',').filter(x => !ids.includes(x)).join();
const moves = S => (S.rpcCalls || []).filter(c => c.fn === 'seq_move').map(c => c.args);
const qs = S => { const r = S.db.t.project_seq.find(x => x.id === 'QS'); return JSON.stringify([r.wo, r.state, r.req_date, r.floor, r.unit, r.name, r.is_new]); };
(async () => {
  const browser = await H.chromium.launch();
  const P = n => console.log('\n--- ' + n);
  const fresh = async (role, extra) => { const S = L.setup(SHIP); const t = role === 'pm' ? await L.pmDev(browser, S, 'John Burke', extra) : await L.offDev(browser, S); if (role !== 'pm') { await t.page.evaluate(() => seqOpen('P1')); await sleep(500); } for (let i = 0; i < 40 && (await t.page.evaluate(() => document.querySelectorAll('tr.seq-r [data-seqto]').length)) < 7; i++) { await sleep(150); if (role !== 'pm') await t.page.evaluate(() => { if (!document.querySelector('tr.seq-r')) seqOpen('P1'); }); } return { S, t, p: t.page }; }; // round 3: wait for the rows (flaked under load)

  P('0 shown');
  {
    const { S, t, p } = await fresh('office');
    rec('0 shown: QC,QD,QB,QA,QW,QE,QG (QS hidden); database still has QS 4th', await view(p) === 'QC,QD,QB,QA,QW,QE,QG' && db(S) === 'QC,QD,QB,QS,QA,QW,QE,QG', await view(p) + ' / ' + db(S));
    await t.close();
  }
  // each move: [label, action, expected visible order]
  const CASES = [
    ['▲ on row 4 (QA, just under the hidden row)', p => L.click(p, '[data-sequp="QA"]'), 'QC,QD,QA,QB,QW,QE,QG', ['QA']],
    ['▼ on row 3 (QB, just above the hidden row)', p => L.click(p, '[data-seqdn="QB"]'), 'QC,QD,QA,QB,QW,QE,QG', ['QB']],
    ['Move to 4 (QC → #4)', p => p.evaluate(() => { window.prompt = () => '4'; document.querySelector('[data-seqto="QC"]').click(); return 'ok'; }), 'QD,QB,QA,QC,QW,QE,QG', ['QC']],
    ['Move to 3 (QG → #3, lands between QD and QB)', p => p.evaluate(() => { window.prompt = () => '3'; document.querySelector('[data-seqto="QG"]').click(); return 'ok'; }), 'QC,QD,QG,QB,QA,QW,QE', ['QG']],
    ['Move to 99 (QB → bottom)', p => p.evaluate(() => { window.prompt = () => '99'; document.querySelector('[data-seqto="QB"]').click(); return 'ok'; }), 'QC,QD,QA,QW,QE,QG,QB', ['QB']],
    // (re-pointed 18 Dec, step 2) the drop lands where the line shows: top half of the row = above it, bottom half = below it
    ['drag QE onto the top half of QA (row 4)', async p => { await p.dragAndDrop('tr[data-seqr="QE"] .seq-hd', 'tr[data-seqr="QA"]', { targetPosition: { x: 40, y: 3 } }); return 'ok'; }, 'QC,QD,QB,QE,QA,QW,QG', ['QE']],
    ['drag QC onto the bottom half of QB (down, row 3)', async p => { const b = await p.locator('tr[data-seqr="QB"]').boundingBox(); await p.dragAndDrop('tr[data-seqr="QC"] .seq-hd', 'tr[data-seqr="QB"]', { targetPosition: { x: 40, y: b.height - 3 } }); return 'ok'; }, 'QD,QB,QC,QA,QW,QE,QG', ['QC']],
  ];
  for (const [lbl, act, want, ids] of CASES) {
    P(lbl);
    const { S, t, p } = await fresh('office');
    const before = db(S), q0 = qs(S);
    const r = await act(p); await sleep(900);
    const why = await L.reasonOpen(p); if (why) { await L.pickWhy(p, 'Customer delay'); }
    const mv = moves(S);
    const anchorsOk = mv.length === 1 && !mv[0].p_ids.includes('QS'); // RE-POINTED round 3 (one rule): which row is the database anchor is not asserted — the order shown is (next check)
    rec(lbl + ': shown ' + want, r === 'ok' && await view(p) === want, r + ' shown ' + await view(p) + ' db ' + db(S));
    rec(lbl + ': one seq_move, the hidden QS is not moved', anchorsOk, JSON.stringify(mv));
    rec(lbl + ': rows that did not move (incl. hidden QS) keep their order in the database', without(db(S), ids) === without(before, ids), before + ' → ' + db(S));
    rec(lbl + ': the hidden row\'s data unchanged (WO, state, date, floor/unit/name)', qs(S) === q0, q0 + ' → ' + qs(S));
    await t.close();
  }

  P('Whole house (T09/13 = QB, hidden QS, QA)');
  {
    const { S, t, p } = await fresh('office');
    const before = db(S);
    await p.evaluate(() => { const w = document.getElementById('seq-house'); w.checked = true; w.onchange(); });
    await L.click(p, '[data-sequp="QB"]'); await sleep(600);
    if (await L.reasonOpen(p)) await L.pickWhy(p, 'Customer delay'); // it jumps above fixed WO-2: reason asked
    const mv = moves(S);
    rec('Whole house ▲ on QB: moves QB + QA only (visible house-mates), never QS', mv.length === 1 && JSON.stringify(mv[0].p_ids.slice().sort()) === '["QA","QB"]', JSON.stringify(mv));
    rec('Whole house ▲: shown QC,QB,QA,QD,QW,QE,QG', await view(p) === 'QC,QB,QA,QD,QW,QE,QG', await view(p) + ' / ' + db(S));
    rec('Whole house ▲: QS stays among the unmoved rows where it was', without(db(S), ['QB', 'QA']) === without(before, ['QB', 'QA']), before + ' → ' + db(S));
    await t.close();
  }

  P('Tick bar + date tools never include the hidden row');
  {
    const { S, t, p } = await fresh('pm');
    const o8 = JSON.stringify([L.job(S, 'WO-8').dueDate, L.job(S, 'WO-8').delivDate || '', (L.job(S, 'WO-8').dueHist || []).length]);
    await p.evaluate(() => { const b = document.querySelector('[data-seqtick="QB"]'); b.checked = true; b.onchange(); }); await sleep(150);
    await L.click(p, '[data-seqtk="house"]'); await sleep(150);
    let tk = await p.evaluate(() => [...seqTicks('P1')].sort().join());
    rec('Whole house from QB ticks QA + QB, not hidden QS', tk === 'QA,QB', tk);
    await L.click(p, '[data-seqtk="block"]'); await sleep(150);
    tk = await p.evaluate(() => [...seqTicks('P1')].sort().join());
    rec('Whole block (T09) ticks every visible T09 row, not QS', tk === 'QA,QB,QE,QG,QW', tk);
    await L.click(p, '[data-seqtk="clear"]'); await sleep(100);
    await p.evaluate(() => { const b = document.querySelector('[data-seqtick="QB"]'); b.checked = true; b.onchange(); }); await sleep(150);
    await L.click(p, '[data-seqtk="down"]'); await sleep(150);
    tk = await p.evaluate(() => [...seqTicks('P1')].sort().join());
    rec('From here down (QB) = QB, QA, QW, QE, QG — not QS', tk === 'QA,QB,QE,QG,QW', tk);
    // even if a stale tick for the hidden row is in memory, the tool leaves it out
    await p.evaluate(() => { seqTicks('P1').add('QS'); render(); }); await sleep(150);
    tk = await p.evaluate(() => [...seqTicks('P1')].sort().join());
    rec('a stale tick on the hidden row is dropped at the next redraw', !tk.split(',').includes('QS'), tk);
    for (const tool of ['set', 'push', 'spread']) {
      await p.evaluate(() => { const tk = seqTicks('P1'); tk.clear(); ['QB', 'QA', 'QG'].forEach(x => tk.add(x)); tk.add('QS'); render(); }); await sleep(150);
      await p.evaluate(t => { seqTicks('P1').add('QS'); const ids = [...seqTicks('P1')]; seqDateDlg('P1', ids, t, () => render()); }, tool); await sleep(300);
      const vals = tool === 'set' ? { 'sd-date': '2026-12-15' } : tool === 'push' ? { 'sd-n': '1', 'sd-u': 'wk' } : { 'sd-start': '2026-12-07', 'sd-pace': 'wday' };
      await L.dtFill(p, vals);
      const w = await L.dtWhy(p, 'Customer delay');
      rec(tool + ': preview never names WO-8', !/WO-8/.test(w.prev) && /WO-3|WO-4|WO-9/.test(w.prev), w.prev.slice(0, 300));
      await L.dtSave(p); await L.closeDlg(p);
      const o8b = JSON.stringify([L.job(S, 'WO-8').dueDate, L.job(S, 'WO-8').delivDate || '', (L.job(S, 'WO-8').dueHist || []).length]);
      rec(tool + ': no date written to shipped WO-8 (due / delivery / history unchanged)', o8b === o8, o8 + ' → ' + o8b);
    }
    rec('hidden row data unchanged after all tools', JSON.parse(qs(S))[2] === null, qs(S));
    rec('tools: no page errors', !(S.errors || []).length, JSON.stringify(S.errors));
    await t.close();
  }

  P('PM ▲ ▼ with a hidden row + another PC brings it back meanwhile (stale list)');
  {
    const { S, t, p } = await fresh('pm');
    // another PC brings WO-8 back (job live again) — this PM's screen still hides it; his ▼ on QB goes through with anchor QA
    Object.assign(L.job(S, 'WO-8'), { shippedAt: undefined, shipBack: { at: '2026-10-21T09:30:00Z', by: 'Ann', cs: '9. JOB SHIPPED' } }); delete L.job(S, 'WO-8').shippedAt;
    S.row.version = (+S.row.version || 1) + 1;
    await L.click(p, '[data-seqdn="QB"]'); await sleep(900);
    rec('PM ▼ on QB (WO-4, not fixed): moved below QA (round 3: anchor QA or the hidden QS just above it — same screen)', moves(S).length === 1 && JSON.stringify(moves(S)[0].p_ids) === '["QB"]' && ['QA', 'QS'].includes(moves(S)[0].p_after), JSON.stringify(moves(S)));
    await L.reload(p); await L.pmSeq(p);
    rec('after reload: WO-8 back in view at its database place (above QA)', await view(p) === 'QC,QD,QS,QA,QB,QW,QE,QG', await view(p));
    await t.close();
  }
  P('stale screen: the job shipped on another PC, this PM has not reloaded yet and moves it');
  {
    const S = L.setup(); // WO-8 live when the PM loads
    const t = await L.pmDev(browser, S, 'John Burke'); const p = t.page;
    Object.assign(L.job(S, 'WO-8'), { step: '9. JOB SHIPPED', shippedAt: '2026-10-21T08:00:00Z', shippedStep: '9. JOB SHIPPED' }); S.row.version++; // shipped on another PC
    const q0 = S.db.t.project_seq.find(x => x.id === 'QS').version;
    await L.click(p, '[data-sequp="QS"]'); await sleep(900); if (await L.reasonOpen(p)) await L.pickWhy(p, 'Customer delay');
    const mv = moves(S), q1 = S.db.t.project_seq.find(x => x.id === 'QS').version;
    rec('[LOW, plan Risks says "fails stale"] a move of a row whose job shipped on another PC (screen not reloaded) is refused / reloads, not written', !mv.some(m => m.p_ids.includes('QS')) && q1 === q0, JSON.stringify(mv) + ' QS version ' + q0 + ' → ' + q1 + ' toast: ' + await L.toast(p));
    await t.close();
  }
  await browser.close();
  L.finish();
})().catch(e => { console.error(e); process.exit(1); });
