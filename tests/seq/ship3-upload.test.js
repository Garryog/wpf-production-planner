// Tester (30 Nov) — plan PLAN-seq-steps-shipped.md acceptance check 4: a Cienapps UPLOAD file with a line for a SHIPPED house →
// "⏭ Skipped — already in the sequence" with "= shipped — WO-x", never re-added; the preview's "Will be added (n)" = what the
// database then adds; "Put them under row #" counts only the rows on screen and its anchor is a visible row.
// Rows (P1): QC WO-1 · QD WO-2 · QB WO-4 (T09/13 utility) · QS WO-8 (T09/13 quartz) · QA WO-3 (T09/13 kitchen, SHIPPED) ·
// QW waiting · QE WO-7 · QG WO-9. Fake Supabase only. Run: node tests/seq/ship3-upload.test.js
const L = require('./shiplib.js'), B = require('./b10fix.js');
const { H, rec, sleep } = L;
const ROWS = [['QC', { wo: 'WO-1', floor: 'GF', unit: '12' }], ['QD', { wo: 'WO-2', floor: '1', unit: '14' }], ['QB', { wo: 'WO-4', floor: 'T09', unit: '13', kind: 'utility', descr: 'HOUSE TYPE C UTILITY' }],
  ['QS', { wo: 'WO-8', floor: 'T09', unit: '13', kind: 'quartz', descr: 'HOUSE TYPE C QUARTZ' }], ['QA', { wo: 'WO-3', floor: 'T09', unit: '13', kind: 'kitchen', descr: 'HOUSE TYPE C' }],
  ['QW', { floor: 'T09', unit: '15', product: 'K8', name: 'HOUSE TYPE E', req_date: '2026-11-30' }], ['QE', { wo: 'WO-7', floor: 'T09', unit: '16' }], ['QG', { wo: 'WO-9', floor: 'T09', unit: '17' }]];
const SHIP3 = r => Object.assign(r.orders.find(x => x.wo === 'WO-3'), { step: '9. JOB SHIPPED', cienStep: '9. JOB SHIPPED', shippedAt: '2026-10-20T10:00:00Z', shippedStep: '9. JOB SHIPPED' });
const dlg = p => p.evaluate(() => { const o = document.querySelector('.squ-dlg'); if (!o) return null; const g = c => { const e = o.querySelector('.' + c); return e ? e.innerText.replace(/\s+/g, ' ') : ''; };
  return { add: g('squ-add'), skip: g('squ-skip'), uns: g('squ-uns'), pos: g('squ-pos'), at: (o.querySelector('#squ-at') || {}).max || '', btn: (o.querySelector('#squ-ok') || {}).textContent || '' }; });
(async () => {
  const browser = await H.chromium.launch();
  const P = n => console.log('\n--- ' + n);
  const FILE = [B.HDR, ...B.houseC('T09', '13', 'RH'), ...B.houseB('T09', '50', 'LH')]; // T09/13 = the shipped house's kitchen + its other lines; T09/50 = new
  for (const role of ['pm', 'office']) {
    P(role);
    const S = L.setup(SHIP3, { rows: ROWS });
    const t = role === 'pm' ? await L.pmDev(browser, S, 'John Burke') : await L.offDev(browser, S);
    const p = t.page;
    if (role !== 'pm') { await p.evaluate(() => seqOpen('P1')); await sleep(400); }
    const n0 = S.db.t.project_seq.length, mark = S.log.length;
    await B.makeFile(p, FILE, 'aderrig.xlsx');
    await p.evaluate(() => seqUpFile('P1', window.__upFile, () => render())); await sleep(600);
    const d = await dlg(p);
    rec(role + ': preview open', !!d, JSON.stringify(d));
    if (!d) { await t.close(); continue; }
    rec(role + ': the shipped house\'s kitchen line (K8 HOUSE TYPE C RH) is Skipped "= shipped — WO-3"', /K8 HOUSE TYPE C RH[\s\S]*?= shipped — WO-3/.test(d.skip), d.skip.slice(0, 400));
    rec(role + ': its utility line skipped as the VISIBLE row #3 WO-4 (numbering on screen)', /K2 HOUSE TYPE C UTILITY RH[\s\S]*?= row #3 WO-4/.test(d.skip), d.skip.slice(0, 400));
    rec(role + ': the shipped kitchen is not in "Will be added"', !/K8 HOUSE TYPE C RH/.test(d.add), d.add.slice(0, 300));
    const nAdd = +((/Will be added \((\d+)\)/.exec(d.add) || [])[1] || -1);
    rec(role + ': "under row #" max = 7 visible rows', d.at === '7', d.at);
    rec(role + ': the preview wrote nothing', !L.seqWrites(S, mark).length, L.seqWrites(S, mark).join(' | '));
    // put them under row #4 (visible #4 = QW, the waiting row) → anchor QW, never the hidden QA
    await p.evaluate(() => { const o = document.querySelector('.squ-dlg'); o.querySelector('input[name="squ-pos"][value="at"]').checked = true; o.querySelector('#squ-at').value = '3'; o.querySelector('#squ-ok').click(); }); await sleep(900);
    const ins = (S.rpcCalls || []).filter(c => c.fn === 'seq_insert').slice(-1)[0];
    const added = S.db.t.project_seq.length - n0;
    rec(role + ': database adds exactly the preview count (' + nAdd + ')', nAdd > 0 && added === nAdd && ins && ins.args.p_rows.length === nAdd, 'preview ' + nAdd + ' db ' + added);
    rec(role + ': "under row #3" → anchor QB (visible #3), not hidden', ins && ins.args.p_after === 'QB', ins && ins.args.p_after);
    rec(role + ': no second kitchen row for shipped T09/13 (only QA)', S.db.t.project_seq.filter(r => r.floor === 'T09' && r.unit === '13' && r.kind === 'kitchen' && r.state !== 'removed').length === 1, JSON.stringify(S.db.t.project_seq.filter(r => r.floor === 'T09' && r.unit === '13').map(r => [r.id, r.kind, r.product, r.name])));
    // the same file again → nothing added; the shipped line still "= shipped — WO-3"
    await p.evaluate(() => seqUpFile('P1', window.__upFile, () => render())); await sleep(600);
    const d2 = await dlg(p);
    rec(role + ': same file again → "Will be added (0)", shipped line still "= shipped — WO-3"', d2 && /Will be added \(0\)/.test(d2.add) && /= shipped — WO-3/.test(d2.skip), d2 && (d2.add.slice(0, 80) + ' | ' + d2.skip.slice(0, 200)));
    await L.closeDlg(p);
    rec(role + ': no page errors', !(S.errors || []).length, JSON.stringify(S.errors));
    await t.close();
  }
  // PRE-EXISTING (not this branch — same on main): a house whose Start rows hold ONE robes row and a file with TWO robe lines.
  // The preview gives the robes row to the first robe line and says the second "Will be added"; Save sends only the lines to
  // add, so the database gives the robes row to the second line and adds nothing — "Will be added (1)" for ever, never added.
  P('PRE-EXISTING preview ≠ database (two robe lines, one robes row)');
  for (const which of ['branch', 'main']) {
    if (which === 'main' && !L.MAIN_HTML) { rec('main copy of the app found (git show origin/main:index.html)', false); continue; }
    const S = L.setup(null, { rows: [['QB', { wo: 'WO-4', floor: 'T09', unit: '13', kind: 'utility', descr: 'HOUSE TYPE C UTILITY' }], ['QS', { wo: 'WO-8', floor: 'T09', unit: '13', kind: 'robes', descr: 'HOUSE TYPE C ROBES' }]] });
    const t = await L.offDev(browser, S); const p = t.page;
    if (which === 'main') await L.swapHtml(t, L.MAIN_HTML, 'office');
    await p.evaluate(() => seqOpen('P1')); await sleep(400);
    await B.makeFile(p, [B.HDR, ...B.houseC('T09', '13', 'RH').filter(r => r[3] === 'W2')], 'robes.xlsx');
    const n0 = S.db.t.project_seq.length;
    await p.evaluate(() => seqUpFile('P1', window.__upFile, () => render())); await sleep(600);
    const d = await dlg(p);
    const nAdd = +((/Will be added \((\d+)\)/.exec(d ? d.add : '') || [])[1] || -1);
    if (nAdd > 0) { await p.evaluate(() => document.querySelector('.squ-dlg #squ-ok').click()); await sleep(900); }
    const msg = await L.toast(p);
    rec('[PRE-EXISTING, ' + which + '] two robe lines vs one robes row: preview "Will be added" = database adds', nAdd === S.db.t.project_seq.length - n0, 'preview ' + nAdd + ', database ' + (S.db.t.project_seq.length - n0) + ' — toast: ' + msg);
    await t.close();
  }
  // every row shipped → the upload is still checked against them (no Start offered, nothing re-added)
  P('all shipped project + upload');
  {
    const S = L.setup(r => { r.orders.forEach(o => { if (o.customer === 'Lucan Homes') Object.assign(o, { shippedAt: '2026-10-19T10:00:00Z', step: '9. JOB SHIPPED' }); }); });
    L.D.update(S.db, 'projects', L.D.find(S.db, 'projects', 'P2'), { pms: ['John Burke'] });
    L.seqRow(S, 'LA', 'P2', { wo: 'WO-6', floor: 'A1', unit: '4', kind: 'kitchen', descr: 'TYPE A KITCHEN' });
    const t = await L.pmDev(browser, S, 'John Burke'); const p = t.page;
    await p.evaluate(() => { SEQV.pid = 'P2'; render(); }); await sleep(300);
    await B.makeFile(p, [B.HDR, B.pad([1, 'A1', '4', 'K8', 'TYPE A KITCHEN', '', 3000]), B.pad([1, 'A1', '5', 'K8', 'TYPE A KITCHEN', '', 3000])], 'lucan.xlsx');
    await p.evaluate(() => seqUpFile('P2', window.__upFile, () => render())); await sleep(600);
    const d = await dlg(p);
    const st = await p.evaluate(() => !!document.querySelector('.squ-dlg #squ-start'));
    rec('all shipped: no "Start the sequence first" tick; A1/4 skipped "= shipped — WO-6"; A1/5 to add (1)', d && !st && /= shipped — WO-6/.test(d.skip) && /Will be added \(1\)/.test(d.add), JSON.stringify(d) + ' start=' + st);
    rec('all shipped: no "Put them under row #" (nothing on screen to go under)', d && !/under row/.test(d.pos), d && d.pos);
    await p.evaluate(() => document.querySelector('.squ-dlg #squ-ok').click()); await sleep(900);
    rec('all shipped: database adds 1 (A1/5)', S.db.t.project_seq.filter(r => r.project_id === 'P2').length === 2);
    rec('all shipped: no page errors', !(S.errors || []).length, JSON.stringify(S.errors));
    await t.close();
  }
  await browser.close();
  L.finish();
})().catch(e => { console.error(e); process.exit(1); });
