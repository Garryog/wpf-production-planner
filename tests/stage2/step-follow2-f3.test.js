// Tester round 4 (health 10 Dec 2026, F3 + F4 — Garry "3. yes": a shipment reversed in Cienapps stays shipped in the planner and is
// listed on Export Changes as a mismatch). "⬆ Planner is ahead of Cienapps" panel (aheadRows / aheadWho / aheadSheet), the
// "Ahead of Cienapps" sheet appended last to the Changes Excel, the exclusions, never two panels at once; F4 blank-step flag.
// Fake Supabase only (tests/harness.js). Parent compare: SF3_DUMP=<file> writes the Changes Excel + a normal-file preview as JSON
// (run this file on the parent commit 91e63c4 with SF3_DUMP, then here with SF3_PARENT=<file>).
// Run: node tests/stage2/step-follow2-f3.test.js
const H = require('../harness');
const fs = require('fs');
const res = []; const rec = (n, ok, d) => { res.push(ok); console.log((ok ? 'PASS ' : 'FAIL ') + n + (d ? '  -> ' + String(d).replace(/\s+/g, ' ').slice(0, 500) : '')); };
const info = (n, d) => console.log('INFO ' + n + (d ? '  -> ' + String(d).replace(/\s+/g, ' ').slice(0, 700) : ''));
const NOW = '2026-12-10T10:00:00Z';
const S = { 5: '5. WORK ORDER PROCESSED', 6: '6. JOB CUT COMPLETE', 7: '7. ASSEMBLY COMPLETE', 8: '8. PALLETED', 9: '9. JOB SHIPPED' };
const O = (wo, x) => H.order(Object.assign({ wo, customer: 'Cust', title: 'T ' + wo, floor: 'GF', unit: '1', plannedWeek: '2026-12-07', dueDate: '2026-12-11', origDueDate: '2026-12-11', hours: 6, value: 1000 }, x || {}));
const W = { hand: 'WO-7101-1', back: 'WO-7102-1', rev: 'WO-7103-1', gone: 'WO-7104-1', wk: 'WO-7105-1', P: 'P-4001', man: 'WO-7107-1', hold: 'WO-7108-1', noc: 'WO-7109-1', dlv: 'WO-7110-1', proc: 'WO-7111-1', xss: 'WO-7112-1', plain: 'WO-7113-1' };
const ORDERS = () => [
  O(W.hand, { step: S[6], cienStep: S[6] }),
  O(W.back, { step: S[8], cienStep: S[8] }),
  O(W.rev, { step: S[9], cienStep: S[9], shippedAt: '2026-12-08T10:00:00Z', shippedStep: S[9] }),
  O(W.gone, { step: S[8], cienStep: S[6], log: [{ at: '2026-12-01T09:00:00Z', by: 'Ann', what: 'Step 6. JOB CUT COMPLETE → 8. PALLETED' }] }),
  O(W.wk, { step: S[7], cienStep: S[6] }),
  O(W.P, { step: S[8], cienStep: S[5] }),
  O(W.man, { manual: true, step: S[8], cienStep: S[5] }),
  O(W.hold, { step: S[8], cienStep: S[5], cienHold: true, holdAt: '2026-12-01T09:00:00Z' }),
  O(W.noc, { step: S[8] }),
  O(W.dlv, { step: S[9], cienStep: S[7], shippedAt: '2026-12-09T10:00:00Z', delv: true, delVeh: 'VOLVO', delDay: 'Wed', delWk: '2026-12-07', delDelivAt: '2026-12-09T15:00:00Z', delivBy: 'Driver' }),
  O(W.proc, { step: S[6], cienStep: S[5] }),
  O(W.xss, { step: S[8], cienStep: S[6], title: '<img src=x onerror=window.__xss=1>', customer: "O'Grady & <b>Sons</b>", stepHand: { from: S[6], to: S[8], by: '<i>Ann</i>', at: '2026-12-09T09:00:00Z' } }),
  O(W.plain, { step: S[5], cienStep: S[5] }),
];

(async () => {
  const browser = await H.chromium.launch();
  const dump = {};
  try {
    const t = await H.open({ browser, now: NOW, row: { id: 'main', nid: 9, orders: ORDERS(), settings: {} } });
    const p = t.page, ev = (fn, a) => p.evaluate(fn, a);
    const hasAhead = await ev(() => typeof aheadRows === 'function');
    await ev(() => { window.__wb = []; XLSX.writeFile = (wb, name) => window.__wb.push({ name, sheets: wb.SheetNames.map(n => [n, XLSX.utils.sheet_to_json(wb.Sheets[n], { header: 1, raw: false, defval: '' })]) }); });
    const panels = () => ev(() => { const has = typeof aheadRows === 'function'; return { chg: changes().map(o => o.wo), ahead: has ? aheadRows().map(o => o.wo) : [], dlv: delivCienRows().map(o => o.wo), pre: preCienRows().map(x => x.o.wo) }; });
    const imp = rows => ev(rows => { const pl = analyzeImport(prepImport(rows), 'file'); const out = JSON.parse(JSON.stringify({ sd: pl.stepDiffs || [], fl: (pl.flagged || []).map(f => f.wo + ': ' + f.why) })); applyImport(pl); return out; }, rows);
    const both = pn => { const sets = ['chg', 'ahead', 'dlv', 'pre']; const seen = {}; sets.forEach(s => pn[s].forEach(w => (seen[w] = seen[w] || []).push(s))); return Object.entries(seen).filter(([, v]) => v.length > 1).map(([w, v]) => w + ':' + v.join('+')); };

    // ---- start: what is on the panel for the fixed exclusions
    let pn = await panels();
    info('start panels', JSON.stringify(pn));
    if (hasAhead) {
      rec('excluded: P-number, hand job, on hold, no Cienapps step', ![W.P, W.man, W.hold, W.noc].some(w => pn.ahead.includes(w)), JSON.stringify(pn.ahead));
      // re-pointed (Tester round 1 on shipped follow-ups — F1, Garry 11 Dec): W.dlv is SHIPPED in the planner (step 9, shippedAt) and
      // the driver ticked it delivered — never on "✓ Delivered" (it IS shipped); it is on Ahead (set 9 in Cienapps) — on ONE panel only.
      rec('excluded: a shipped job the driver ticked delivered (step 9 vs Cienapps 7) is on Ahead only, never also on Delivered (F1)', !pn.dlv.includes(W.dlv) && pn.ahead.includes(W.dlv), JSON.stringify(pn));
      rec('included at load: a job at 8 with Cienapps 6 (set earlier, applied) is on Ahead', pn.ahead.includes(W.gone) && pn.ahead.includes(W.xss), JSON.stringify(pn.ahead));
      const pr = await ev(wo => { const real = preCienRows; preCienRows = () => [{ o: DB.orders.find(o => o.wo === wo), p: {} }]; const a = aheadRows().map(o => o.wo); preCienRows = real; return a; }, W.proc);
      rec('excluded: a job on the Processed list (preCienRows stubbed to list it) is not on Ahead', !pr.includes(W.proc), JSON.stringify(pr));
    }
    // opening the panel never modifies a job
    const snap0 = await ev(() => JSON.stringify(DB.orders)); const np0 = t.server.patches.length;
    await ev(async () => { showTab('x'); await new Promise(r => setTimeout(r, 300)); showTab('b'); showTab('x'); await new Promise(r => setTimeout(r, 2500)); });
    rec('opening Export Changes twice: no job changed, nothing saved', snap0 === await ev(() => JSON.stringify(DB.orders)) && t.server.patches.length === np0, 'patches ' + np0 + '→' + t.server.patches.length);
    const xss = await ev(() => ({ x: window.__xss || 0, html: /<img src=x onerror/.test(document.getElementById('app').innerHTML), b: /<b>Sons<\/b>/.test(document.getElementById('app').innerHTML), txt: (document.getElementById('app').innerText.match(/[^\n]*O'Grady[^\n]*/) || [''])[0] }));
    rec('escaping: title <img onerror>, customer O\'Grady & <b>, by <i>Ann</i> → shown as text, nothing runs', !xss.x && !xss.html && !xss.b, JSON.stringify(xss));
    const nar = await ev(async () => { document.body.style.width = '390px'; document.documentElement.style.width = '390px'; await new Promise(r => setTimeout(r, 100)); const pnl = document.getElementById('ahd-exp'); const r = { doc: document.documentElement.scrollWidth, pnl: pnl ? pnl.scrollWidth : 0, pnlW: pnl ? pnl.clientWidth : 0, wrap: pnl ? (pnl.querySelector('.wo-table-wrap') || {}).clientWidth : 0 }; document.body.style.width = ''; document.documentElement.style.width = ''; return r; });
    info('390px: Ahead panel widths (table scrolls inside .wo-table-wrap?)', JSON.stringify(nar));

    // ---- set step by hand → Changes This Session only; Mark as applied → Ahead only; import still behind → stays; import catches up → gone
    const setStep = await ev(async wo => { showTab('b'); await new Promise(r => setTimeout(r, 100)); const s = document.querySelector('[data-stepsel="' + wo + '"]'); if (!s) return 'no select'; s.value = '8. PALLETED'; s.onchange(); await new Promise(r => setTimeout(r, 300)); document.querySelectorAll('.pod-ovl').forEach(x => x.remove()); return DB.orders.find(o => o.wo === wo).step; }, W.hand);
    // week-only change on another job
    await ev(wo => { const o = DB.orders.find(x => x.wo === wo); o.plannedWeek = '2026-12-14'; }, W.wk);
    pn = await panels();
    info('after hand step 6→8 on ' + W.hand + ' (' + setStep + ') + week move on ' + W.wk, JSON.stringify(pn));
    if (hasAhead) {
      rec('hand step not applied yet: on Changes This Session, NOT on Ahead', pn.chg.includes(W.hand) && !pn.ahead.includes(W.hand), JSON.stringify(pn));
      info('week-only change on a job that is also ahead: on Changes This Session AND Ahead (two panels)', String(pn.chg.includes(W.wk) && pn.ahead.includes(W.wk)));
    }
    // the Changes Excel (dump for parent compare) — before Mark as applied
    await ev(async () => { showTab('x'); await new Promise(r => setTimeout(r, 150)); window.__wb = []; const b = document.getElementById('btn-xchg') || document.getElementById('btn-xchg2'); b && b.click(); });
    const wb1 = await ev(() => window.__wb[0] || null);
    dump.wb1 = wb1 && wb1.sheets.filter(([n]) => n !== 'Ahead of Cienapps');
    info('Changes Excel sheets', wb1 && wb1.sheets.map(([n, r]) => n + '(' + (r.length - 1) + ')').join(', '));
    if (hasAhead) {
      rec('Changes Excel: "Ahead of Cienapps" is the LAST sheet', wb1 && wb1.sheets[wb1.sheets.length - 1][0] === 'Ahead of Cienapps', wb1 && wb1.sheets.map(x => x[0]).join(','));
      const ah = wb1 && (wb1.sheets.find(([n]) => n === 'Ahead of Cienapps') || [])[1];
      info('Ahead sheet rows', JSON.stringify(ah));
      const xr = ah && ah.find(r => r[0] === W.xss);
      rec('Ahead sheet: row holds the planner step, Cienapps step, who (stepHand)', xr && xr[5] === S[6] && xr[6] === S[8] && xr[7] === '<i>Ann</i>', JSON.stringify(xr));
      const gr = ah && ah.find(r => r[0] === W.gone);
      rec('Ahead sheet: who from the history line when no stepHand ("Ann")', gr && gr[7] === 'Ann', JSON.stringify(gr));
      await ev(async () => { window.__wb = []; const b = document.getElementById('btn-xahd'); b && b.click(); });
      const wa = await ev(() => window.__wb[0] || null);
      rec('Download Ahead Excel: one sheet, same rows as the Changes Excel sheet', wa && wa.sheets.length === 1 && JSON.stringify(wa.sheets[0][1]) === JSON.stringify(ah), wa && wa.name);
    }
    if (process.env.SF3_PARENT) {
      const pj = JSON.parse(fs.readFileSync(process.env.SF3_PARENT, 'utf8'));
      rec('Changes Excel: existing sheets cell-for-cell identical to parent 91e63c4', JSON.stringify(pj.wb1) === JSON.stringify(dump.wb1), JSON.stringify({ parent: pj.wb1 && pj.wb1.map(x => x[0]), now: dump.wb1 && dump.wb1.map(x => x[0]) }));
    }
    // Mark as applied
    await ev(async () => { showTab('x'); await new Promise(r => setTimeout(r, 100)); document.getElementById('btn-mark').click(); await new Promise(r => setTimeout(r, 100)); });
    pn = await panels();
    if (hasAhead) rec('after Mark as applied: hand job moves to Ahead (Cienapps still 6), off Changes', !pn.chg.includes(W.hand) && pn.ahead.includes(W.hand), JSON.stringify(pn));
    // import: still behind for hand; backwards 8→6 for back; reversed shipment 9→7; gone not in the file
    const fileRows = [[W.hand, 6], [W.back, 6], [W.rev, 7], [W.wk, 6], [W.xss, 6], [W.plain, 5], [W.proc, 5], [W.dlv, 7]].map(([wo, n]) => ({ wo, step: S[n] }));
    const r1 = await imp(fileRows);
    info('import (behind / 8→6 / 9→7) preview step lines', r1.sd.map(x => x.wo + ': ' + x.why).join(' | '));
    info('import preview flags', r1.fl.join(' | '));
    pn = await panels();
    info('after import 1', JSON.stringify(pn));
    if (hasAhead) {
      rec('import still behind: hand job stays on Ahead', pn.ahead.includes(W.hand));
      rec('backwards 8→6: on Ahead right after Apply, planner keeps 8', pn.ahead.includes(W.back) && (await ev(w => DB.orders.find(o => o.wo === w).step, W.back)) === S[8]);
      // re-pointed (Tester round 1 — F4, Garry 11 Dec "if reversed on one needs to reverse on the other"; replaces the 10 Dec rule):
      // Cienapps had it at 9 (cienStep 9) and now says 7 → the planner reverses too: not shipped, step 7, not on Ahead.
      const rv = await ev(w => { const o = DB.orders.find(o => o.wo === w); return { sh: !!o.shippedAt, step: o.step }; }, W.rev);
      rec('reversed shipment 9→7 (Cienapps had 9): reversed in the planner right after Apply — step 7, off Shipped, not on Ahead (F4)', !pn.ahead.includes(W.rev) && !rv.sh && rv.step === S[7], JSON.stringify({ rv, ahead: pn.ahead }));
      rec('reversed shipment: preview flags "shipment reversed in Cienapps"', r1.fl.some(x => x.startsWith(W.rev) && /shipment reversed/.test(x)), r1.fl.join(' | '));
      rec('never on two panels at once (Changes / Delivered / Ahead / Processed) after import', !both(pn).filter(x => !x.startsWith(W.wk)).length, both(pn).join(' '));
      rec('job missing from the Cienapps file (old cienStep 6) stays on Ahead', pn.ahead.includes(W.gone));
    }
    await ev(async () => { clearTimeout(saveT); await saveDB(); });
    // second PC loads fresh
    if (hasAhead) {
      const t2 = await H.open({ browser, now: NOW, server: t.server });
      const pn2 = await t2.page.evaluate(() => ({ ahead: aheadRows().map(o => o.wo), chg: changes().map(o => o.wo) }));
      // re-pointed (F4): the reversed shipment is reversed, so it is on neither panel on the second PC; 8→6 still on Ahead
      rec('second PC (fresh load): backwards job on Ahead, reversed shipment on neither Ahead nor Changes (F4), not on Changes', pn2.ahead.includes(W.back) && !pn2.ahead.includes(W.rev) && !pn2.chg.includes(W.back) && !pn2.chg.includes(W.rev), JSON.stringify(pn2));
      await t2.close();
    }
    // import catches up
    await imp([[W.hand, 8], [W.back, 8], [W.rev, 9]].map(([wo, n]) => ({ wo, step: S[n] })));
    pn = await panels();
    if (hasAhead) rec('import catches up (8, 8, 9): hand / back / rev drop off Ahead and are on no panel', ![W.hand, W.back, W.rev].some(w => pn.ahead.includes(w) || pn.chg.includes(w) || pn.dlv.includes(w)), JSON.stringify(pn));
    // later imports that never contain the "gone" job
    for (let i = 0; i < 2; i++) await imp([{ wo: W.plain, step: S[5] }]);
    pn = await panels();
    if (hasAhead) info('job no longer in any Cienapps export (old cienStep): still on Ahead after 3 more imports — stays listed until someone changes it', String(pn.ahead.includes(W.gone)));
    rec('no page errors', !(t.server.errors || []).length, (t.server.errors || []).join(' | '));
    await t.close();

    // ---- F4 + normal-file preview parity
    const t3 = await H.open({ browser, now: NOW, row: { id: 'main', nid: 9, orders: ORDERS(), settings: {} } });
    const HDR = ['WO # ', 'Title ', 'Customer ', 'Due Date ', 'Step ', 'Sub-Total '];
    const normal = [HDR, [W.plain, 'T', 'Cust', '2026-12-11', S[6], 1000], [W.hand, 'T', 'Cust', '2026-12-18', S[7], 1200], ['WO-7200-1', 'New A', 'NewCo', '2026-12-18', S[5], 500], ['WO-7201-1', 'New B', 'NewCo', '2026-12-18', '4. READY FOR PRODUCTION', 500]];
    const rn = await H.importAoa(t3.page, normal);
    const strip = pl => JSON.parse(JSON.stringify(pl || {}, (k, v) => /At$|^at$|^id$/.test(k) ? undefined : v));
    dump.normal = { iprev: rn.iprev.replace(/\d{1,2}:\d{2}/g, 'hh:mm'), plan: strip(rn.plan) };
    if (process.env.SF3_PARENT) {
      const pj = JSON.parse(fs.readFileSync(process.env.SF3_PARENT, 'utf8'));
      rec('F4: a normal file (no blank step): preview text and plan identical to parent 91e63c4', JSON.stringify(pj.normal) === JSON.stringify(dump.normal), pj.normal.iprev === dump.normal.iprev ? 'text same, plan differs' : 'text differs');
    }
    await t3.page.evaluate(() => { IMPPLAN = null; });
    const rb = await H.importAoa(t3.page, [HDR, ['WO-7300-1', 'Blank', 'NewCo', '2026-12-18', '', 500], [W.plain, 'T', 'Cust', '2026-12-11', '', 1000], ['WO-7301-1', 'Ok', 'NewCo', '2026-12-18', S[5], 500]]);
    const fl = (rb.plan && rb.plan.flagged || []).map(f => f.wo + ': ' + f.why);
    info('F4 blank-step file flags', fl.join(' | '));
    // re-pointed (Tester round 1 — F6, Garry 11 Dec "flag"): an EXISTING job with a blank step is flagged too now; a normal new job is not
    rec('F4/F6: NEW job and EXISTING job with a blank step are flagged; a normal new job is not', fl.some(x => x.startsWith('WO-7300-1') && /no Cienapps step/.test(x)) && fl.some(x => x.startsWith(W.plain) && /no Cienapps step/.test(x)) && !fl.some(x => x.startsWith('WO-7301-1') && /no Cienapps step/.test(x)), fl.join(' | '));
    await t3.close();

    // ---- speed: 1,500 jobs, 300 ahead
    const big = []; for (let i = 0; i < 1500; i++) big.push(O('WO-' + (20000 + i) + '-1', i < 300 ? { step: S[8], cienStep: S[6], log: Array.from({ length: 20 }, (_, j) => ({ at: '2026-11-0' + (1 + j % 9) + 'T09:00:00Z', by: 'X', what: 'Note ' + j })) } : { step: S[5], cienStep: S[5] }));
    const t4 = await H.open({ browser, now: NOW, row: { id: 'main', nid: 9, orders: big, settings: {} } });
    const ms = await t4.page.evaluate(async () => { const a = []; for (let i = 0; i < 5; i++) { const t0 = performance.now(); showTab('x'); a.push(performance.now() - t0); showTab('b'); } a.sort((x, y) => x - y); return { median: Math.round(a[2]), n: typeof aheadRows === 'function' ? aheadRows().length : -1 }; });
    dump.speed = ms;
    info('Export Changes render, 1,500 jobs / 300 ahead (median of 5, ms)', JSON.stringify(ms));
    if (process.env.SF3_PARENT) { const pj = JSON.parse(fs.readFileSync(process.env.SF3_PARENT, 'utf8')); info('…parent 91e63c4 (no panel)', JSON.stringify(pj.speed)); rec('Export Changes with 300 ahead renders within 3× parent + 300 ms', ms.median <= pj.speed.median * 3 + 300, ms.median + ' vs ' + pj.speed.median); }
    await t4.close();
  } finally { await browser.close(); }
  if (process.env.SF3_DUMP) fs.writeFileSync(process.env.SF3_DUMP, JSON.stringify(dump));
  const f = res.filter(x => !x).length; console.log('\nstep-follow2-f3: ' + (res.length - f) + ' passed, ' + f + ' failed'); process.exit(f ? 1 : 0);
})().catch(e => { console.error(e); process.exit(2); });
