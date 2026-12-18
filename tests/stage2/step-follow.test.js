// Step-follow trace (Tester, 10 Dec 2026 — Garry: "check that the cutting list and the delivery pages are updating with the steps
// from the import for cienapps. the job shipped work orders need to fall off these pages … the step link for a work order follows
// the work order throughout the whole system").
// Lists ON (V2), sequence tables present, office role. One project (Aderrig, P1) with work orders that are walked one Cienapps step
// at a time through the REAL import path (doImport → prepImport → analyzeImport → the Apply button, headers with trailing spaces).
// After every import a matrix row records, for each place a work order or its step is shown, whether the WO is there and what step
// it shows. PASS/FAIL checks answer Q1–Q11 of the brief. Fake Supabase only (tests/seq/srvs.js) — never live.
// Run: node tests/stage2/step-follow.test.js          (STEP_MATRIX=1 prints the full matrix as JSON)
const X = require('../seq/fixs.js');
const F3 = require('../stage3/fix3.js');
const { H, D, sleep } = X;
const NOW = '2026-12-10T10:00:00Z';            // Thu 10 Dec 2026, Wk 50
const W0 = '2026-12-07', W1 = '2026-12-14';
const HDR = ['WO # ', 'Title ', 'Customer ', 'Due Date ', 'Step ', 'Sub-Total '];   // Cienapps trailing spaces
const ST = [null, '1. DRAWING', '2. NO SITE MEASURE DONE', '3. READY FOR UPLOAD', '4. READY FOR PRODUCTION', '5. WORK ORDER PROCESSED',
  '6. JOB CUT COMPLETE', '7. ASSEMBLY COMPLETE', '8. PALLETED', '9. JOB SHIPPED', '10. INSTALLED TO BE INVOICE', '11. COMPLETED AND INVOICED'];
const HOLD = '12. ON HOLD';
const XD = iso => (Date.UTC(+iso.slice(0, 4), +iso.slice(5, 7) - 1, +iso.slice(8, 10)) - Date.UTC(1899, 11, 30)) / 86400000;
const res = []; const rec = (n, ok, d) => { res.push({ n, ok: !!ok }); console.log((ok ? 'PASS ' : 'FAIL ') + n + (d ? '  -> ' + String(d).slice(0, 600) : '')); };
const info = (n, d) => console.log('INFO ' + n + (d ? '  -> ' + String(d).slice(0, 900) : ''));

// the work orders
const J = { A: 'WO-7001-1', B: 'WO-7002-1', C: 'WO-7003-1', D: 'WO-7004-1', E: 'WO-7005-1', F: 'WO-7006-1', G: 'WO-7007-1', Hb: 'WO-7008-1', I: 'WO-7009-1', Jr: 'WO-7010-1', K: 'WO-7011-1' };
const due = { A: '2026-12-11', B: '2026-12-11', C: '2027-01-29', D: '2026-12-16', E: '2026-12-11', F: '2026-12-11', G: '2026-12-11', Hb: '2026-12-11', I: '2026-12-11', Jr: '2026-12-11', K: '2026-12-11' };
// the step each WO has in Cienapps file number n (1..11)
function fileStep(k, n) {
  switch (k) {
    case 'A': case 'B': case 'D': return ST[n];
    case 'C': case 'E': case 'F': return ST[Math.min(n, 8)];
    case 'G': return '';                                                        // blank step in Cienapps (like WO-BI-2857-5)
    case 'Hb': return n <= 8 ? ST[n] : ST[6];                                   // Q4: 8 → 6 backwards
    case 'I': return n <= 8 ? ST[n] : n === 9 ? HOLD : ST[8];                   // Q5: on hold, then back
    case 'Jr': return n <= 9 ? ST[n] : ST[7];                                   // Q6: shipped then reversed to 7
    case 'K': return ST[Math.min(n, 9)];                                        // Q6b: ↩ back to board, Cienapps still 9
  }
}
const LN = [['saw', 'Side', '2', 720, 560, 'MFC White', '', ''], ['saw', 'Top', '1', 1200, 560, 'MFC White', '', ''], ['fit', 'Hinge', '8', null, null, 'Blum hinge', '', '']];
const LISTS = { LA: ['A'], LBC: ['B', 'C'], LD: ['D'], LE: ['E'], LF: ['F'], LG: ['G'], LH: ['Hb'], LI: ['I'], LJ: ['Jr'], LK: ['K'] };

// ---- probes (in the page)
// everything about one WO, read straight from the job + every rule the screens use
const facts = (p, wos) => p.evaluate(wos => Object.fromEntries(wos.map(wo => {
  const o = DB.orders.find(x => x.wo === wo); if (!o) return [wo, null];
  return [wo, { step: o.step || '', cien: o.cienStep || '', sh: !!o.shippedAt, shs: o.shippedStep || '', hold: !!o.cienHold, hand: o.stepHand ? o.stepHand.from + '→' + o.stepHand.to : '',
    back: o.shipBack ? (o.shipBack.cs || '?') : '', delv: !!o.delv, veh: o.delVeh || '', day: o.delDay || '', wk: o.delWk || '', storeAt: !!o.storeAt, procAt: o.procAt || '',
    origStep: origStep[wo], fin: woFinished(o), board: boardOrders().includes(o), plan: planOrders().includes(o), onDel: delAll().includes(o),
    need: listsNeeded().includes(o), needSoon: listsNeeded(true).includes(o), chg: changes().includes(o), ahead: aheadRows().some(x => x.wo === wo), shipD: !!o.delShipD }];
})), wos);
// lists: which are live / finished / parked and which queue they are in
const listFacts = p => p.evaluate(() => Object.fromEntries(lists().map(l => [l.name, { wos: (l.wos || []).join(','), fin: listFinished(l), parked: listParked(l), work: workLists().includes(l), sawDone: !!listDone(l.id).saw, fitDone: !!listDone(l.id).fit }])));
// render one place and read it. Returns { txt, badges:{wo:badge text}, ... }
const place = (p, what) => p.evaluate(async what => {
  const app = () => document.getElementById('app');
  const clean = () => document.querySelectorAll('.pod-ovl').forEach(x => x.remove());
  const badges = root => { const m = {}; root.querySelectorAll('.stp-b').forEach(b => { let prev = b.previousElementSibling, t = null; for (let i = 0; prev && i < 3 && !t; i++, prev = prev.previousElementSibling) t = (prev.textContent || '').match(/WO-[\w-]+|P-\d+/); /* seq branch: a seq-number pill sits between the WO and its step */ if (t) (m[t[0]] = m[t[0]] || new Set()).add((b.title || '').replace(/^Step(?: in Cienapps)?: /, '').replace(/ · Cienapps: .*$/, '')) /* 16 Dec: tooltip "Step: <planner step>[ · Cienapps: <its step>]" */; }); return Object.fromEntries(Object.entries(m).map(([k, v]) => [k, [...v].join('|')])); };
  const role = async r => { if (ROLE !== r) { localStorage.setItem('wpfPin_' + r, '9000'); setRole(r); } clean(); render(); clean(); await new Promise(z => setTimeout(z, 60)); };
  const out = {};
  if (what === 'office') {
    await role('office');
    showTab('b'); await new Promise(z => setTimeout(z, 80));
    out.board = Object.fromEntries([...document.querySelectorAll('[data-stepsel]')].map(s => [s.dataset.stepsel, s.value]));
    showTab('d'); await new Promise(z => setTimeout(z, 80));
    out.del = {};
    for (const t of [...document.querySelectorAll('[data-deltab]')].map(b => b.dataset.deltab)) {
      const b = document.querySelector('[data-deltab="' + t + '"]'); if (!b) continue; b.click(); await new Promise(z => setTimeout(z, 60));
      document.querySelectorAll('.dchip').forEach(c => { const wo = c.dataset.dw; if (!wo) return; const inPool = !!c.closest('#dpool'); const cell = c.closest('[data-cell]');
        (out.del[wo] = out.del[wo] || []).push((t === 'later' ? 'Later' : 'tab' + t) + ':' + (inPool ? 'pool' : cell ? 'van ' + cell.dataset.cell : 'other') + (c.querySelector('.stp-b') ? '[' + c.querySelector('.stp-b').textContent + ']' : '') + ((c.querySelector('.dship') || (c.parentElement && c.parentElement.querySelector('.dship'))) ? '{📦}' : '')); });
    }
    const b0 = document.querySelector('[data-deltab="0"]'); if (b0) b0.click();
    out.delBadge = (document.getElementById('delcnt') || {}).textContent || '';
    showTab('h'); await new Promise(z => setTimeout(z, 80));
    const sc = document.getElementById('sh-done'); if (sc && !sc.checked) { sc.checked = true; sc.onchange && sc.onchange(); await new Promise(z => setTimeout(z, 60)); }
    out.shippedTxt = app().innerText;
    out.shipBadges = badges(app());
    showTab('l'); await new Promise(z => setTimeout(z, 120));
    const lti = document.querySelector('.lti-host'); out.lti = lti ? lti.innerText : '(no panel)';
    out.listBadge = (document.getElementById('listcnt') || {}).textContent || '';
    out.libHead = ((app().innerText.match(/Lists library — \d+ live lists?/) || [''])[0]);
    out.libTxt = app().innerText;
    out.listBadges = badges(app());
    showTab('x'); await new Promise(z => setTimeout(z, 80));
    out.exportTxt = app().innerText;
    showTab('b');
  } else if (what === 'saw' || what === 'stores') {
    await role(what);
    wlShowDone = false; wlShowHold = false; wlShowUpcoming = false; render(); clean();
    out.todo = [...document.querySelectorAll('.wl-card .wn')].map(e => e.textContent);
    out.todoTxt = app().innerText;
    out.badges = badges(app());
    wlShowUpcoming = true; render(); clean();
    out.ahead = [...document.querySelectorAll('.wl-card .wn')].map(e => e.textContent).filter(n => !out.todo.includes(n));
    // RE-POINTED saw-stores-van-or-sent round 1: the bench dates a list by its LIVE jobs (a shipped house's old due date is ignored,
    // PLAN-saw-stores-scheduled "Dates"), so LBC (B shipped, C due 29 Jan) is in Work ahead — read the step chips there too.
    Object.entries(badges(app())).forEach(([k, v]) => { if (!out.badges[k]) out.badges[k] = v; });
    wlShowUpcoming = false; render(); clean();
    window.__opened = []; printWorkList(what === 'saw' ? 'saw' : 'fit', 1); printWorkList(what === 'saw' ? 'saw' : 'fit', 3);
    out.print = (window.__opened || []).join('\n').replace(/<[^>]+>/g, ' ');
    out.sheetNeed = what === 'saw' ? (typeof sheetNeedHTML === 'function' ? sheetNeedHTML().replace(/<[^>]+>/g, ' ') : '') : '';
    out.dash = { sawOpen: workLists().filter(l => (l.saw || 0) > 0 && !listDone(l.id).saw).map(l => l.name), fitOpen: workLists().filter(l => (l.fit || 0) > 0 && !listDone(l.id).fit).map(l => l.name) };
  } else {
    await role(what); out.txt = app().innerText; out.badges = badges(app());
  }
  return out;
}, what);
const backOffice = p => p.evaluate(() => { if (ROLE !== 'office') setRole('office'); document.querySelectorAll('.pod-ovl').forEach(x => x.remove()); showTab('b'); });

async function importFile(p, rows) {
  await H.importAoa(p, [HDR, ...rows]);
  const plan = await p.evaluate(() => IMPPLAN ? { sd: (IMPPLAN.stepDiffs || []).map(x => x.wo + ':' + x.why), ship: (IMPPLAN.shipped || []).map(s => s.wo + (s.keep ? '(keep)' : '')), up: (IMPPLAN.updates || []).map(u => u.wo + ':' + u.what), flags: (IMPPLAN.flagged || []).map(f => f.wo + ':' + (f.flags || []).join(';')) } : null);
  const ap = await p.evaluate(async () => {
    for (let i = 0; i < 3; i++) { const b = document.getElementById('imp-apply'); if (!b) return i ? 'applied after re-show' : 'no apply button'; b.click(); await new Promise(r => setTimeout(r, 1500)); if (!IMPPLAN) return 'applied'; }
    return 'still open';
  });
  await p.evaluate(async () => { clearTimeout(saveT); await saveDB(); });
  await sleep(200);
  return { plan, ap };
}
const row = (k, n) => [J[k], 'House ' + k, 'Aderrig Homes', XD(due[k]), fileStep(k, n), 1000];

(async () => {
  const browser = await H.chromium.launch();
  const matrix = {};
  try {
    const r0 = X.v2Row();
    Object.entries(J).forEach(([k, wo]) => r0.orders.push(H.order({ wo, customer: 'Aderrig Homes', title: 'House ' + k, floor: 'GF', unit: k, dueDate: due[k], origDueDate: due[k], plannedWeek: W0, step: ST[1], cienStep: ST[1], hours: 5, value: 1000 })));
    const S = X.makeServer(r0);
    // RE-POINTED saw-stores-van-or-sent round 1 (10 Dec, Garry: "saw/store only see when on a van or when straight to saw button is
    // used"): LA and LBC are SENT ("➜ Send to saw & stores") so they are on the saw before import 9 — A stays in the pool (Q1 A is a
    // pool job), and Q1 / Q10 now also prove that a SENT list still leaves the saw the moment its only job ships.
    const SENT = { LA: 1, LBC: 1 };
    Object.entries(LISTS).forEach(([id, ks]) => F3.seedList(S, id, Object.assign({ wos: ks.map(k => J[k]), name: 'List ' + id, lines: LN }, SENT[id] ? { list: { sent_at: '2026-12-01T08:00:00Z', locked: true } } : {})));
    // sequence rows for some WOs (matched)
    ['A', 'B', 'I'].forEach((k, i) => X.seqRow(S, 'SQ' + k, 'P1', { wo: J[k], floor: 'GF', unit: k, product: 'K', name: 'House ' + k }));
    const t = await X.dev(browser, S, 'office', { now: NOW }), p = t.page;
    const has = await p.evaluate(() => ({ v2: V2(), seq: typeof seqVis === 'function' && seqVis(), lists: lists().length }));
    info('set-up', JSON.stringify(has));
    const ALL = Object.keys(J);
    const snapshot = async label => {
      const f = await facts(p, Object.values(J)), lf = await listFacts(p);
      const of = await place(p, 'office'), saw = await place(p, 'saw'), sto = await place(p, 'stores'), drv = await place(p, 'driver'), flr = await place(p, 'floor'),
        pm = await place(p, 'pm'), pre = await place(p, 'pre'), dash = await place(p, 'dash');
      await backOffice(p);
      const m = {};
      for (const k of ALL) {
        const wo = J[k], o = f[wo], L = Object.entries(LISTS).filter(([, ks]) => ks.includes(k)).map(([id]) => 'List ' + id);
        const inTxt = s => (s || '').includes(wo);
        m[k] = { step: o.step, cien: o.cien, sh: o.sh, fin: o.fin, hold: o.hold, hand: o.hand, origStep: o.origStep,
          board: of.board[wo] || '—', boardF: o.board, plan: o.plan,
          del: (of.del[wo] || []).join(' '), onDel: o.onDel, delv: o.delv, van: o.day ? o.veh + ' ' + o.day + ' ' + (o.wk || '') : '',
          shippedTab: inTxt(of.shippedTxt), shipBadge: of.shipBadges[wo] || '',
          lti: inTxt(of.lti), need: o.need, needSoon: o.needSoon,
          libLive: L.map(n => n + (lf[n].fin ? '(fin)' : '(live)') + (lf[n].work ? '' : '(off queue)')).join(' '), listBadge: of.listBadges[wo] || '',
          sawTodo: L.filter(n => saw.todo.includes(n)).join(','), sawAhead: L.filter(n => saw.ahead.includes(n)).join(','), sawPrint: L.filter(n => saw.print.includes(n)).join(','),
          sawBadge: saw.badges[wo] || '', stoTodo: L.filter(n => sto.todo.includes(n)).join(','), stoPrint: L.filter(n => sto.print.includes(n)).join(','), dashSaw: L.filter(n => saw.dash.sawOpen.includes(n)).join(','), dashFit: L.filter(n => saw.dash.fitOpen.includes(n)).join(','),
          driver: inTxt(drv.txt), floor: inTxt(flr.txt), pm: inTxt(pm.txt), pre: inTxt(pre.txt), preBadge: pre.badges[wo] || '', dash: inTxt(dash.txt),
          exportList: o.chg, ahead: o.ahead };
      }
      matrix[label] = { m, badges: { del: of.delBadge, list: of.listBadge }, libHead: of.libHead, lists: lf, exportTxt: of.exportTxt };
      return matrix[label];
    };
    const steps = [];
    for (let n = 2; n <= 8; n++) {
      const r = await importFile(p, ALL.map(k => row(k, n)));
      steps.push(n + ':' + r.ap);
      const sn = await snapshot('import ' + n);
      // the step follows on the board for every WO that moved
      const bad = ['A', 'B', 'D'].filter(k => sn.m[k].step !== ST[n] || sn.m[k].board !== ST[n]);
      rec('import ' + n + ': step ' + ST[n] + ' reaches the job and its Capacity Board step box (A, B, D)', !bad.length, JSON.stringify(bad.map(k => [k, sn.m[k].step, sn.m[k].board])));
      if (n === 6) rec('Q11 step 6 JOB CUT COMPLETE auto-ticks for delivery (A, B, D)', ['A', 'B', 'D'].every(k => sn.m[k].delv), JSON.stringify(['A', 'B', 'D'].map(k => sn.m[k].delv)));
      if (n === 8) {
        rec('Q11 at step 8 every list WO is ticked for delivery and on 🚚 Deliveries (pool)', ['A', 'B', 'C', 'D', 'E', 'F'].every(k => sn.m[k].delv && sn.m[k].onDel), JSON.stringify(['A', 'B', 'C', 'D', 'E', 'F'].map(k => k + ':' + sn.m[k].del)));
        rec('step badge on the Lists page follows the job at 8 (A)', sn.m.A.listBadge === ST[8], sn.m.A.listBadge);
        rec('step badge on the saw card follows the job at 8 (A)', sn.m.A.sawBadge === ST[8], sn.m.A.sawBadge);
      }
    }
    info('imports applied', steps.join(' '));
    // ---- between 8 and 9: book vans, hand-ship E, ship F from Deliveries
    await p.evaluate(({ J, W0, W1 }) => {
      const g = w => DB.orders.find(o => o.wo === w);
      Object.assign(g(J.B), { delv: true, delVeh: 'VOLVO', delDay: 'Fri', delWk: W0 });
      Object.assign(g(J.I), { delv: true, delVeh: 'VOLVO', delDay: 'Fri', delWk: W0 });
      Object.assign(g(J.D), { delv: true, delVeh: 'IVECO', delDay: 'Wed', delWk: W1 });
      sched(); render();
    }, { J, W0, W1 });
    // E: 9 by hand on the Capacity Board (Cienapps still 8)
    const pickE = await p.evaluate(async wo => { showTab('b'); await new Promise(r => setTimeout(r, 100)); window.confirm = () => true; const s = document.querySelector('[data-stepsel="' + wo + '"]'); if (!s) return 'no select'; s.value = '9. JOB SHIPPED'; s.onchange(); await new Promise(r => setTimeout(r, 300)); return 'ok'; }, J.E);
    // F: 📦 Shipped from Deliveries (status menu → delShipDo)
    const shipF = await p.evaluate(async wo => { window.confirm = () => true; window.prompt = () => 'Op'; sessionStorage.setItem('wpfWho', 'Op'); delShipDo([DB.orders.find(o => o.wo === wo)]); await new Promise(r => setTimeout(r, 300)); document.querySelectorAll('.pod-ovl').forEach(x => x.remove()); return DB.orders.find(o => o.wo === wo).shippedAt ? 'shipped' : 'not shipped'; }, J.F);
    await p.evaluate(async () => { clearTimeout(saveT); await saveDB(); });
    info('hand ship E / Deliveries ship F', pickE + ' / ' + shipF);
    const h = await snapshot('8 + hand');
    // ---- PC B (office on Cutting Lists), saw, stores, driver phones open BEFORE the shipped import
    const pb = await X.dev(browser, S, 'office', { now: NOW }); await pb.page.evaluate(() => showTab('l'));
    const psaw = await X.dev(browser, S, 'saw', { now: NOW }), psto = await X.dev(browser, S, 'stores', { now: NOW }), pdrv = await X.dev(browser, S, 'driver', { now: NOW, viewport: { width: 380, height: 800 } });
    const before9 = { saw: await psaw.page.evaluate(() => [...document.querySelectorAll('.wl-card .wn')].map(e => e.textContent)) };
    rec('set-up (re-point): the sent List LA is on the saw phone before import 9 (so Q10 "gone" means something)', before9.saw.some(x => /List LA\b/.test(x)), JSON.stringify(before9.saw));
    // Q2 checks (hand 9 and Deliveries ship)
    for (const [k, how] of [['E', 'set to 9 by hand on the board'], ['F', 'shipped from 🚚 Deliveries']]) {
      const x = h.m[k];
      rec('Q2 ' + k + ' ' + how + ': step 9, shipped, off the Capacity Board', x.step === ST[9] && x.sh && x.board === '—' && !x.boardF, JSON.stringify(x));
      rec('Q2 ' + k + ' ' + how + ': off 🚚 Deliveries (pool, no van)', !x.del && !x.onDel, x.del);
      rec('Q2 ' + k + ' ' + how + ': its list is "finished" in the Lists library', /\(fin\)/.test(x.libLive), x.libLive);
      rec('Q2 ' + k + ' ' + how + ': its list leaves the SAW queue (TO DO + work ahead)', !x.sawTodo && !x.sawAhead, JSON.stringify({ todo: x.sawTodo, ahead: x.sawAhead }));
      rec('Q2 ' + k + ' ' + how + ': its list leaves the STORES queue', !x.stoTodo, x.stoTodo);
      rec('Q2 ' + k + ' ' + how + ': its list leaves the saw / stores PRINTS', !x.sawPrint && !x.stoPrint, JSON.stringify({ saw: x.sawPrint, sto: x.stoPrint }));
      rec('Q2 ' + k + ' ' + how + ': out of the dashboard saw/stores open counts', !x.dashSaw && !x.dashFit, JSON.stringify({ s: x.dashSaw, f: x.dashFit }));
      rec('Q2 ' + k + ' ' + how + ': listed on Export Changes (Cienapps still 8)', x.exportList, String(x.origStep));
    }

    // ---- import 9
    const r9 = await importFile(p, ALL.map(k => row(k, 9)));
    info('import 9 preview', JSON.stringify(r9.plan));
    const s9 = await snapshot('import 9');
    const a = s9.m.A, b = s9.m.B, c = s9.m.C, d = s9.m.D;
    rec('Q1 A (9, pool): off the Capacity Board', a.board === '—' && !a.boardF, a.board);
    rec('Q1 A (9, pool): off 🚚 Deliveries pool', !a.del, a.del);
    // RE-POINTED round 5 (Garry 10 Dec, PR #27): shipped is never on Deliveries — it leaves the van display and the floor at import 9; the booking is kept for Close week
    rec('Q1 B (re-pointed 10 Dec) (9, van THIS week): leaves the van on 🚚 Deliveries and the Floor screen at import 9 (booking kept for Close week)', !b.del && !b.floor && /VOLVO Fri/.test(b.van), JSON.stringify({ del: b.del, floor: b.floor, van: b.van }));
    rec('Q1 D (9, van NEXT week): hidden from 🚚 Deliveries (booking kept)', !d.del && d.van, JSON.stringify({ del: d.del, van: d.van }));
    rec('Q1 A/B/D on the 📦 Shipped tab', a.shippedTab && b.shippedTab && d.shippedTab);
    rec('Q1 A/D: not in "lists to issue" / needs a list', !a.lti && !a.need && !d.need);
    rec('Q1 A: list LA finished in the Lists library (hidden from the live view)', /List LA\(fin\)/.test(a.libLive) && !/List LA/.test((s9.libHead || '')), a.libLive);
    rec('Q1 A: list LA (ONLY WO shipped, lines still todo) leaves the SAW TO DO', !a.sawTodo && !a.sawAhead, JSON.stringify({ todo: a.sawTodo, ahead: a.sawAhead }));
    rec('Q1 A: list LA leaves the STORES TO DO', !a.stoTodo, a.stoTodo);
    rec('Q1 A: list LA leaves the saw "Print today / Next 3 days" and the stores print', !a.sawPrint && !a.stoPrint, JSON.stringify({ saw: a.sawPrint, sto: a.stoPrint }));
    rec('Q1 A: list LA out of the dashboard sawOpen / fitOpen tiles', !a.dashSaw && !a.dashFit, JSON.stringify({ s: a.dashSaw, f: a.dashFit }));
    rec('Q1 D (van next week): list LD leaves the SAW / STORES queues', !d.sawTodo && !d.sawAhead && !d.stoTodo, JSON.stringify({ todo: d.sawTodo, ahead: d.sawAhead, sto: d.stoTodo }));
    rec('Q3 LBC (B shipped, C still 8): still on the saw (C needs it)', /List LBC/.test(c.sawTodo + c.sawAhead), JSON.stringify({ todo: c.sawTodo, ahead: c.sawAhead }));
    rec('Q3 LBC: B\'s chip on the saw card shows JOB SHIPPED', b.sawBadge === ST[9], b.sawBadge);
    rec('Q1 A: off the driver / floor screens', !a.driver && !a.floor, JSON.stringify({ d: a.driver, f: a.floor }));
    info('Q1 A on PM / Pre-production / Management screens', JSON.stringify({ pm: a.pm, pre: a.pre, preBadge: a.preBadge, dash: a.dash }));
    rec('Q1 step badge on the Shipped tab follows (A = JOB SHIPPED)', a.shipBadge === '' || a.shipBadge === ST[9], a.shipBadge);
    // Q4 backwards
    const hb = s9.m.Hb, s9ExportTxt = s9.exportTxt || '';
    rec('Q4 H file 8 → 6: planner keeps 8 (nothing moves back)', hb.step === ST[8] && hb.board === ST[8], JSON.stringify(hb));
    rec('Q4 H: preview flags "planner is ahead"', (r9.plan.sd || []).some(x => x.startsWith(J.Hb)), JSON.stringify(r9.plan.sd));
    // round 4 (Garry 10 Dec, F3): the job is on the "Planner is ahead of Cienapps" panel (aheadRows), not a Changes This Session line
    rec('Q4 H: the preview says "listed on Export Changes" — it is on the "Planner is ahead of Cienapps" panel (aheadRows)', hb.ahead, 'origStep=' + hb.origStep + ' step=' + hb.step + ' cien=' + hb.cien);
    rec('Q4 H: …and NOT also a Changes This Session line (never on two panels)', !hb.exportList, 'chg=' + hb.exportList);
    rec('Q4 H: the Export Changes screen shows it under "Planner is ahead of Cienapps"', /Planner is ahead of Cienapps[\s\S]*WO-7008-1/.test(s9ExportTxt), (s9ExportTxt.match(/Planner is ahead[^\n]*/) || ['(no panel)'])[0]);
    // Q5 on hold
    const i9 = s9.m.I;
    rec('Q5 I on hold (12): off board, off Deliveries, its list parked off the saw', i9.hold && i9.board === '—' && !i9.del && !i9.sawTodo, JSON.stringify(i9));
    info('Q5 I on hold: van booking after hold', i9.van + ' delv=' + i9.delv);
    // Q6 J 9
    rec('Q6 J shipped (9)', s9.m.Jr.sh, '');
    // Q7 blank
    info('Q7 G blank step after 9 imports', JSON.stringify(s9.m.G));
    // Q6b: ↩ back to board for K, then next import still 9
    const kb = await p.evaluate(async wo => { showTab('h'); await new Promise(r => setTimeout(r, 80)); const c = document.getElementById('sh-done'); if (c && !c.checked) { c.checked = true; c.onchange && c.onchange(); await new Promise(r => setTimeout(r, 60)); } window.confirm = () => true; const b = document.querySelector('[data-shb="' + wo + '"]'); if (!b) return 'no button'; b.click(); await new Promise(r => setTimeout(r, 200)); document.querySelectorAll('.pod-ovl').forEach(x => x.remove()); const o = DB.orders.find(x => x.wo === wo); return { sh: !!o.shippedAt, step: o.step, back: o.shipBack }; }, J.K);
    info('K after ↩ Back to board', JSON.stringify(kb));
    await p.evaluate(async () => { clearTimeout(saveT); await saveDB(); });

    // ---- Q9/Q10: the other PC and the phones after their normal refresh (no reload)
    const poll = async q => q.page.evaluate(async () => { await refreshDB(); lsStart(); if (typeof lsPoll === 'function') await lsPoll(); document.querySelectorAll('.pod-ovl').forEach(x => x.remove()); render(); });
    const cardsNow = q => q.page.evaluate(() => [...document.querySelectorAll('.wl-card .wn')].map(e => e.textContent));
    const sawStale = await cardsNow(psaw);
    await poll(pb); await poll(psaw); await poll(psto); await poll(pdrv);
    const pbF = await facts(pb.page, [J.A, J.D]);
    rec('Q9 PC B (no reload) after its 2-minute refresh: A shipped, off board/Deliveries', pbF[J.A].sh && !pbF[J.A].board && !pbF[J.A].onDel, JSON.stringify(pbF[J.A]));
    const pbLti = await pb.page.evaluate(() => { showTab('l'); const l = document.querySelector('.lti-host'); return l ? l.innerText : ''; });
    rec('Q9 PC B Cutting Lists: A not in lists to issue', !pbLti.includes(J.A));
    const sawAfter = await cardsNow(psaw), stoAfter = await cardsNow(psto);
    rec('Q10 saw phone after its refresh: List LA gone', !sawAfter.includes('List LA'), JSON.stringify({ before: before9.saw, beforePoll: sawStale, after: sawAfter }));
    rec('Q10 stores phone after its refresh: List LA gone', !stoAfter.includes('List LA'), JSON.stringify(stoAfter));
    const drvTxt = await pdrv.page.evaluate(() => document.getElementById('app').innerText);
    rec('Q10 driver phone after its refresh: A (pool) not shown', !drvTxt.includes(J.A));
    info('Q10 driver phone: B (van this week, shipped) shown?', String(drvTxt.includes(J.B)));

    // ---- imports 10 and 11
    for (const n of [10, 11]) {
      const r = await importFile(p, ALL.map(k => row(k, n)));
      info('import ' + n + ' preview', JSON.stringify(r.plan));
      const sn = await snapshot('import ' + n);
      rec('import ' + n + ': A step ' + ST[n] + ', still off board / Deliveries / saw / stores', sn.m.A.step === ST[n] && sn.m.A.board === '—' && !sn.m.A.del && !sn.m.A.sawTodo && !sn.m.A.stoTodo, JSON.stringify(sn.m.A));
      if (n === 10) {
        const i = sn.m.I;
        rec('Q5 I back from hold (8): on the board at 8, on Deliveries, list back on the saw', !i.hold && i.board === ST[8] && !!i.del && /List LI/.test(i.sawTodo + i.sawAhead), JSON.stringify(i));
        info('Q5 I van booking after coming back', i.van + ' | del: ' + i.del);
        const jj = sn.m.Jr;
        rec('Q6 J Cienapps 9 → 7 (shipment reversed): what the planner does', true, JSON.stringify({ step: jj.step, sh: jj.sh, board: jj.board, del: jj.del, exp: jj.exportList, sd: (r.plan.sd || []).filter(x => x.startsWith(J.Jr)) }));
        rec('Q6 J reversed to 7 in Cienapps: planner flags it somewhere the office will see (Export Changes or a flag)', jj.exportList || (r.plan.flags || []).some(x => x.startsWith(J.Jr)), JSON.stringify({ exp: jj.exportList, origStep: jj.origStep }));
        const kk = sn.m.K;
        info('Q6b K brought back then Cienapps still 9', JSON.stringify({ step: kk.step, sh: kk.sh, board: kk.board, del: kk.del, saw: kk.sawTodo + kk.sawAhead }));
      }
    }
    const s11 = matrix['import 11'];
    const g = s11.m.G;
    // round 4: Garry has not decided (ROADMAP open question) — documented, not judged: a blank Cienapps step never moves the job
    info('Q7 G (blank Cienapps step, 11 imports): stays on the board at its last step — by design, pending Garry', JSON.stringify({ step: g.step, cien: g.cien, board: g.board, sawTodo: g.sawTodo, ahead: g.ahead }));
    info('Q7 G everywhere', JSON.stringify(g));
    rec('Q1 E (hand 9, Cienapps 8 all along): still on Export Changes after the last import', s11.m.E.exportList, String(s11.m.E.origStep));
    // RE-POINTED round 5: not on Deliveries at 11 either; 🔒 Close week of its week files it exactly once (as shipped — not ticked)
    {
      await p.evaluate(async W0 => { window.confirm = () => true; sessionStorage.setItem('wpfWho', 'Op'); showTab('d'); closeWeek(W0); }, W0);
      const pk = await p.$('#pick-other'); if (pk) { await p.fill('#pick-other', 'Op'); await p.click('#pick-ok'); }
      await p.waitForFunction(W0 => Object.values(DB.delArchive || {}).some(a => a.w === W0) && !document.querySelector('.pod-ovl'), W0, { timeout: 15000 }).catch(() => {});
      await sleep(300);
      const cw = await p.evaluate(wo => { const js = Object.values(DB.delArchive || {}).flatMap(a => a.jobs.filter(j => j.wo === wo)); return { n: js.length, j: js[0] || null }; }, J.B);
      rec('Q1 B (re-pointed 10 Dec) (shipped on van this week): not on 🚚 Deliveries at import 11, and 🔒 Close week files it exactly once', !s11.m.B.del && cw.n === 1, JSON.stringify({ del: s11.m.B.del, filed: cw }));
    }
    // ---- Q8: coded work orders (BI) on the same file as the main WO
    const q8 = [];
    for (const [m, bi] of [['8. PALLETED', '9. JOB SHIPPED'], ['9. JOB SHIPPED', ''], ['9. JOB SHIPPED', '7. ASSEMBLY COMPLETE']]) {
      await importFile(p, [['WO-7020-1', 'House Q8', 'Aderrig Homes', XD('2026-12-11'), m, 1000], ['WO-BI-7020-1', 'House Q8 BI', 'Aderrig Homes', XD('2026-12-11'), bi, 200]]);
      await sleep(800);
      q8.push(await p.evaluate(() => DB.orders.filter(o => /7020/.test(o.wo)).map(o => o.wo + '=' + (o.step || '(blank)') + (o.shippedAt ? '[shipped]' : '') + (boardOrders().includes(o) ? '[board]' : '')).join(' ')));
    }
    info('Q8 coded WO-BI rows next to the main WO (main 8/BI 9 → main 9/BI blank → main 9/BI 7)', JSON.stringify(q8));
    rec('Q8 the main WO follows ITS OWN Cienapps step (8 then 9 → shipped), the BI line never holds it back', /WO-7020-1=9\. JOB SHIPPED\[shipped\]/.test(q8[1]), JSON.stringify(q8));
    rec('no page errors', !(S.errors || []).length, (S.errors || []).slice(0, 5).join(' | '));
    if (process.env.STEP_MATRIX) console.log(JSON.stringify(matrix, null, 1));
    // compact matrix for the report: one line per import per WO
    const cols = ['step', 'board', 'del', 'shippedTab', 'lti', 'libLive', 'sawTodo', 'sawAhead', 'stoTodo', 'sawPrint', 'dashSaw', 'driver', 'floor', 'pm', 'pre', 'exportList'];
    for (const [lbl, sn] of Object.entries(matrix)) {
      if (!/^(import [5-9]|import 1[01]|8 \+ hand)$/.test(lbl)) continue;
      console.log('\n== ' + lbl + ' (del badge ' + sn.badges.del + ', list badge ' + sn.badges.list + ', ' + sn.libHead + ')');
      for (const k of ALL) console.log('  ' + k.padEnd(3) + cols.map(c => c + '=' + (typeof sn.m[k][c] === 'boolean' ? (sn.m[k][c] ? 'Y' : 'n') : String(sn.m[k][c] || '-').replace(/\. .*/, '').replace(/^(\d+)$/, '$1'))).join(' '));
    }
    for (const q of [pb, psaw, psto, pdrv]) await q.close();
    await t.close();
  } finally { await browser.close(); }
  const f = res.filter(x => !x.ok).length; console.log('\nstep-follow: ' + (res.length - f) + ' passed, ' + f + ' failed'); process.exit(f ? 1 : 0);
})().catch(e => { console.error(e); process.exit(2); });
