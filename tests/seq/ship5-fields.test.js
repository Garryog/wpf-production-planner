// Tester (30 Nov) — plan PLAN-seq-steps-shipped.md acceptance checks 10, 11 (+ Name / Build-week / Moved cells):
// 10. ✎ Unit on the sequence → the row and the Whole-house grouping follow at once; Export Changes lists it.
//     Name = the job's title; a different upload-line name small and grey underneath. Escaping of the new cells.
// 11. A date change from the sequence moves the board week, the van and Export Changes exactly as the same change made with the
//     board's date window (two identical fake databases, compared field by field).
// Fake Supabase only. Run: node tests/seq/ship5-fields.test.js
const L = require('./shiplib.js');
const { H, rec, sleep } = L;
(async () => {
  const browser = await H.chromium.launch();
  const P = n => console.log('\n--- ' + n);

  P('10 ✎ Unit / Title follow at once; grouping; Export Changes');
  {
    const S = L.setup(null, { rows: [['QC', { wo: 'WO-1', floor: 'GF', unit: '12' }], ['QB', { wo: 'WO-4', floor: 'T09', unit: '13' }], ['QA', { wo: 'WO-3', floor: 'T09', unit: '13', name: 'HOUSE TYPE C' }],
      ['QG', { wo: 'WO-9', floor: 'T09', unit: '17', product: 'K8', name: 'HOUSE TYPE G' }], ['QW', { floor: 'T09', unit: '15', product: 'K8', name: 'HOUSE TYPE E <b>x</b>' }]] });
    const t = await L.offDev(browser, S); const p = t.page;
    await p.evaluate(() => seqOpen('P1')); await sleep(400);
    const cell = (id, l) => p.evaluate(({ id, l }) => { const c = document.querySelector('.seq-ovl tr[data-seqr="' + id + '"] td[data-l="' + l + '"]'); return c ? c.innerText.replace(/\s+/g, ' ').trim() : null; }, { id, l });
    rec('10a Name of a matched row = the job\'s title (WO-9 "HOUSE TYPE G", no grey line — same as the upload name)', await cell('QG', 'Name') === 'HOUSE TYPE G', await cell('QG', 'Name'));
    rec('10b waiting row keeps its own name, escaped', await cell('QW', 'Name') === 'HOUSE TYPE E <b>x</b>', await cell('QW', 'Name'));
    // ✎ on WO-9: Unit 17 → 13 and Title → a new one
    await p.evaluate(() => document.querySelector('.seq-ovl [data-woiedit="WO-9"]').click()); await sleep(300);
    const ed = await p.evaluate(() => { const d = document.getElementById('woi-dlg'); if (!d) return 'no dialog'; const u = d.querySelector('[data-woe="unit"]'); u.value = '13'; u.onchange(); const t = d.querySelector('[data-woe="title"]'); t.value = "HOUSE TYPE G — O'Grady <i>2</i> 🏠"; t.onchange(); return 'ok'; }); await sleep(300);
    // close the ✎ window the way a person does (its X / outside) — the sequence behind must already show the change
    await p.evaluate(() => { const o = document.getElementById('woi-dlg').closest('.pod-ovl'); const x = o.querySelector('#pod-x, .ls-x, [data-x], button[title*="Close"]'); if (x) x.click(); else o.click(); }); await sleep(300);
    const open = await p.evaluate(() => !!document.querySelector('.seq-ovl tr[data-seqr="QG"]'));
    const u1 = await cell('QG', 'Unit');
    rec('10c ✎ window opened and both boxes changed', ed === 'ok', ed);
    // LOW (office window only): the ✎ window saves, but the office's open sequence WINDOW is not redrawn — the row still shows the
    // old Unit / Name until its next redraw (a tick, a move, closing and reopening). The PM's Sequence tab redraws (part 10p below).
    rec('10d [LOW] office sequence window shows Unit 13 at once after the ✎ window closes', open && u1 === '13', JSON.stringify({ open, u1 }));
    await p.evaluate(() => { const b = document.querySelector('.seq-ovl [data-seqtick="QC"]'); b.checked = true; b.onchange(); b.checked = false; b.onchange(); }); await sleep(200);
    const u1b = await cell('QG', 'Unit'), n1 = await cell('QG', 'Name');
    rec('10d2 … and after the window\'s next redraw it does (Unit 13)', u1b === '13', u1b);
    rec('10e Name = the new title, escaped; the upload-line name "HOUSE TYPE G" small and grey underneath', /HOUSE TYPE G — O'Grady <i>2<\/i> 🏠/.test(n1) && /HOUSE TYPE G$/.test(n1) && await p.evaluate(() => !!document.querySelector('.seq-ovl tr[data-seqr="QG"] td[data-l="Name"] .seq-grey') && !document.querySelector('.seq-ovl tr[data-seqr="QG"] td[data-l="Name"] i')), n1);
    // Whole house tick now groups WO-9 with T09/13
    await p.evaluate(() => { const b = document.querySelector('.seq-ovl [data-seqtick="QG"]'); b.checked = true; b.onchange(); }); await sleep(150);
    await L.click(p, '.seq-ovl [data-seqtk="house"]'); await sleep(150);
    const tk = await p.evaluate(() => [...seqTicks('P1')].sort().join());
    rec('10f Whole house from WO-9 now ticks the T09/13 rows (QA, QB, QG)', tk === 'QA,QB,QG', tk);
    const hs = await p.evaluate(() => [seqHouseOf(LST.sq.get('QG')), seqHouseOf(LST.sq.get('QA'))]);
    rec('10g seqHouseOf follows the job (same house key as WO-3); database row keeps unit 17 / house_key', hs[0] === hs[1] && L.D.find(S.db, 'project_seq', 'QG').unit === '17', JSON.stringify(hs) + ' db unit ' + L.D.find(S.db, 'project_seq', 'QG').unit);
    // Whole-house MOVE uses the same grouping
    await p.evaluate(() => { seqTicks('P1').clear(); SEQV.house = true; render(); }); await sleep(150);
    await L.click(p, '.seq-ovl [data-sequp="QG"]'); await sleep(600); if (await L.reasonOpen(p)) await L.pickWhy(p, 'Customer delay');
    const mv = (S.rpcCalls || []).filter(c => c.fn === 'seq_move').slice(-1)[0];
    rec('10h Whole house ▲ on WO-9 moves the whole new house (QB, QA, QG)', mv && JSON.stringify(mv.args.p_ids.slice().sort()) === '["QA","QB","QG"]', JSON.stringify(mv && mv.args));
    await p.evaluate(() => { SEQV.house = false; });
    await sleep(1500);
    await p.evaluate(() => { document.querySelectorAll('.pod-ovl').forEach(x => x.remove()); showTab('x'); }); await sleep(300);
    const ex = await p.evaluate(() => ({ pov: povList().filter(x => x.o.wo === 'WO-9').map(x => x.k + ':' + x.cien + '→' + x.now), txt: document.body.innerText }));
    rec('10i Export Changes lists WO-9 Unit 17 → 13 and the title', ex.pov.includes('unit:17→13') && ex.pov.some(x => /^title:/.test(x)) && /WO-9/.test(ex.txt), JSON.stringify(ex.pov));
    rec('10j saved to the database (planner record)', (L.job(S, 'WO-9') || {}).unit === '13', JSON.stringify(L.job(S, 'WO-9') && L.job(S, 'WO-9').pov));
    rec('10 no page errors', !(S.errors || []).length, JSON.stringify(S.errors));
    await t.close();
  }

  P('10p PM Sequence tab: ✎ shows at once');
  {
    const S = L.setup();
    const t = await L.pmDev(browser, S, 'John Burke'); const p = t.page;
    const can = await p.evaluate(() => !!document.querySelector('[data-woiedit="WO-9"]'));
    if (can) {
      await p.evaluate(() => document.querySelector('[data-woiedit="WO-9"]').click()); await sleep(300);
      await p.evaluate(() => { const d = document.getElementById('woi-dlg'); const u = d.querySelector('[data-woe="unit"]'); u.value = '13'; u.onchange(); }); await sleep(200);
      await p.evaluate(() => document.getElementById('woi-dlg').closest('.pod-ovl').querySelector('#pod-x').click()); await sleep(300);
    }
    const u = await p.evaluate(() => { const c = document.querySelector('tr[data-seqr="QG"] td[data-l="Unit"]'); return c && c.innerText; });
    rec('10p PM (✎ allowed: ' + can + '): Unit 13 on his Sequence tab as soon as the ✎ window closes', !can || u === '13', u);
    await t.close();
  }

  P('11 a sequence date change = the same change on the board');
  {
    const mut = r => { const o = r.orders.find(x => x.wo === 'WO-3'); Object.assign(o, { plannedWeek: '2026-11-30', delv: true, delVeh: 'VOLVO', delDay: 'Thu', delWk: '2026-11-30', delivDate: '2026-12-03' }); };
    const X1 = L.setup(mut), X2 = L.setup(mut);
    const a = await L.offDev(browser, X1), b = await L.offDev(browser, X2);
    // A: sequence 📅 Set the required date → 15 Dec
    await a.page.evaluate(() => seqOpen('P1')); await sleep(400);
    await L.dtOpen(a.page, '.seq-ovl [data-seqdate="QA"]'); await sleep(200);
    await L.dtFill(a.page, { 'sd-date': '2026-12-15' });
    const wa = await L.dtWhy(a.page, 'Customer delay'); await L.dtSave(a.page); await L.closeDlg(a.page);
    // B: the board's date window — delivery 15 Dec, build = the suggestion
    await b.page.evaluate(() => { showTab('b'); dateDlg(['WO-3']); }); await sleep(300);
    await b.page.evaluate(() => { const d = document.getElementById('dm-deliv'); d.value = '2026-12-15'; d.dispatchEvent(new Event('input')); document.querySelector('[data-dmwhy="Customer delay"]').click(); }); await sleep(150);
    const sug = await b.page.evaluate(() => document.getElementById('dm-date').value);
    await b.page.evaluate(() => document.getElementById('dm-ok').click()); await sleep(1500);
    const snap = p => p.evaluate(() => { const o = DB.orders.find(x => x.wo === 'WO-3'); const h = (o.dueHist || []).slice(-1)[0] || {};
      return { due: o.dueDate, deliv: o.delivDate, wk: o.plannedWeek, veh: o.delVeh || '', day: o.delDay || '', rebook: !!o.delRebook, delv: !!o.delv, hist: (o.dueHist || []).length, why: h.why, from: h.from, to: h.to, chg: changes().map(x => x.wo).sort().join(), exp: (() => { try { return JSON.stringify(exportRows ? exportRows().filter(r => r[0] === 'WO-3') : null); } catch (e) { return 'n/a'; } })() }; });
    const sa = await snap(a.page), sb = await snap(b.page);
    rec('11a sequence preview named WO-3 required → 15 Dec', /WO-3/.test(wa.prev) && /15 Dec/.test(wa.prev), wa.prev.slice(0, 200));
    rec('11b board suggested the same build date the sequence used (' + sug + ')', sug === sa.due, sug + ' vs ' + sa.due);
    const keys = ['due', 'deliv', 'wk', 'veh', 'day', 'rebook', 'delv', 'hist', 'why', 'from', 'to', 'chg'];
    const diff = keys.filter(k => JSON.stringify(sa[k]) !== JSON.stringify(sb[k]));
    rec('11c same job afterwards: build, delivery, board week, van (taken off → rebook), history, Export Changes list', !diff.length && sa.deliv === '2026-12-15' && sa.day === '' && sa.rebook, 'differs: ' + diff.join() + ' | seq ' + JSON.stringify(sa) + ' | board ' + JSON.stringify(sb));
    await a.page.evaluate(() => showTab('x')); await b.page.evaluate(() => showTab('x')); await sleep(300);
    const xa = await a.page.evaluate(() => [...document.querySelectorAll('tr')].filter(tr => /WO-3/.test(tr.innerText)).map(tr => tr.innerText.replace(/\s+/g, ' ')).join(' | '));
    const xb = await b.page.evaluate(() => [...document.querySelectorAll('tr')].filter(tr => /WO-3/.test(tr.innerText)).map(tr => tr.innerText.replace(/\s+/g, ' ')).join(' | '));
    rec('11d Export Changes tab: WO-3 line identical either way', xa && xa === xb, 'seq: ' + xa.slice(0, 250) + ' || board: ' + xb.slice(0, 250));
    // the sequence's Build cell shows the board week; the Moved chip is the board's tappable one
    await a.page.evaluate(() => { showTab('b'); seqOpen('P1'); }); await sleep(400);
    const bc = await a.page.evaluate(() => { const tr = document.querySelector('.seq-ovl tr[data-seqr="QA"]'); return { build: tr.querySelector('td[data-l="Build"]').innerText.replace(/\s+/g, ' '), mv: (tr.querySelector('td[data-l="Moved"] [data-duehist]') || {}).textContent || '', wk: wkNum(new Date(DB.orders.find(o => o.wo === 'WO-3').plannedWeek || '2000-01-03')), pw: DB.orders.find(o => o.wo === 'WO-3').plannedWeek }; });
    rec('11e Build cell = new build date + the board week ("Wk n" or "Unscheduled")', bc.pw ? new RegExp('Wk ' + bc.wk + '\\b').test(bc.build) : /Unscheduled/.test(bc.build), JSON.stringify(bc));
    const mt = await a.page.evaluate(() => { const d = document.createElement('div'); d.innerHTML = movedTag(DB.orders.find(o => o.wo === 'WO-3')); return d.textContent; });
    rec('11f Moved = the board\'s "🔁 moved n×" button (' + mt + ')', bc.mv && bc.mv === mt, JSON.stringify(bc) + ' board: ' + mt);
    await a.page.evaluate(() => document.querySelector('.seq-ovl tr[data-seqr="QA"] [data-duehist]').click()); await sleep(300);
    const hd = await a.page.evaluate(() => [...document.querySelectorAll('.pod-ovl')].map(o => o.innerText).join(' | '));
    rec('11g tapping it opens the date history (Customer delay)', /Customer delay/.test(hd), hd.slice(0, 200));
    rec('11 no page errors', !(X1.errors || []).length && !(X2.errors || []).length, JSON.stringify([X1.errors, X2.errors]));
    await a.close(); await b.close();
  }
  await browser.close();
  L.finish();
})().catch(e => { console.error(e); process.exit(1); });
