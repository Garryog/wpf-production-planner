// Tester round 4 (health 10 Dec 2026, F1 — Garry: "the job shipped work orders need to fall off these pages").
// listShipOff / listOpenSide: a list whose tagged jobs are ALL shipped / delivered leaves Saw TO DO / work ahead, Stores TO DO,
// Print today / Next 3 days, the sheets panel, the Management tiles and the hold counts; a side already signed off stays on DONE.
// Lists ON (V2), fake Supabase only (tests/seq/srvs.js) — never live.
// SF2_DUMP=<file>: writes the screen texts of the "no-WO list" scenario as JSON (run the same file on the parent commit to compare).
// Run: node tests/stage2/step-follow2-f1.test.js
const X = require('../seq/fixs.js');
const F3 = require('../stage3/fix3.js');
const { H, D, sleep } = X;
const fs = require('fs');
const NOW = '2026-12-10T10:00:00Z';            // Thu 10 Dec 2026
const res = []; const rec = (n, ok, d) => { res.push(ok); console.log((ok ? 'PASS ' : 'FAIL ') + n + (d ? '  -> ' + String(d).replace(/\s+/g, ' ').slice(0, 500) : '')); };
const info = (n, d) => console.log('INFO ' + n + (d ? '  -> ' + String(d).replace(/\s+/g, ' ').slice(0, 700) : ''));
const LN = [['saw', 'Side', '2', 720, 560, 'MFC White', '', ''], ['saw', 'Top', '1', 1200, 560, 'MFC White', '', ''], ['fit', 'Hinge', '8', null, null, 'Blum hinge', '', '']];
const WO = n => 'WO-81' + String(n).padStart(2, '0') + '-1';
const SH = { shippedAt: '2026-12-09T15:00:00Z', step: '9. JOB SHIPPED', cienStep: '9. JOB SHIPPED' };

// one screen read for a role (saw / stores): TO DO, work ahead, WAITING count, DONE names, prints, sheets panel, tiles
const scr = (p, mode) => p.evaluate(async mode => {
  const role = mode === 'saw' ? 'saw' : 'stores', m = mode === 'saw' ? 'saw' : 'fit';
  if (ROLE !== role) { localStorage.setItem('wpfPin_' + role, '9000'); setRole(role); }
  const clean = () => document.querySelectorAll('.pod-ovl').forEach(x => x.remove());
  const app = document.getElementById('app'), names = () => [...document.querySelectorAll('.wl-card .wn')].map(e => e.textContent);
  wlShowDone = false; wlShowHold = false; wlShowUpcoming = false; render(); clean();
  const todo = names(), tabs = [...document.querySelectorAll('.wl-tabs button')].map(b => b.textContent.trim());
  const todoTxt = app.innerText;
  wlShowUpcoming = true; render(); clean(); const ahead = names().filter(n => !todo.includes(n)); wlShowUpcoming = false;
  wlShowDone = true; render(); clean(); const doneTxt = app.innerText; const undo = [...document.querySelectorAll('[data-wlundo]')].map(b => b.dataset.wlundo); wlShowDone = false;
  wlShowHold = true; render(); clean(); const holdTxt = app.innerText; const relg = document.querySelectorAll('[data-relg],[data-rel1]').length; wlShowHold = false;
  render(); clean();
  window.__opened = []; printWorkList(m, 1); const pr1 = (window.__opened || []).join('\n').replace(/<[^>]+>/g, ' ');
  window.__opened = []; printWorkList(m, 3); const pr3 = (window.__opened || []).join('\n').replace(/<[^>]+>/g, ' ');
  const sheet = mode === 'saw' ? sheetNeedHTML().replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ') : '';
  return { todo, ahead, tabs, todoTxt, doneTxt, holdTxt, relg, undo, pr1, pr3, sheet, holds: allHolds(['saw', 'fit'], 'hold').length };
}, mode);
const dash = p => p.evaluate(async () => { if (ROLE !== 'dash') { localStorage.setItem('wpfPin_dash', '9000'); setRole('dash'); } document.querySelectorAll('.pod-ovl').forEach(x => x.remove()); render(); return document.getElementById('app').innerText; });
const office = p => p.evaluate(() => { if (ROLE !== 'office') setRole('office'); document.querySelectorAll('.pod-ovl').forEach(x => x.remove()); showTab('b'); });
const setO = (p, wo, f) => p.evaluate(({ wo, f }) => { const o = DB.orders.find(x => x.wo === wo); Object.keys(f).forEach(k => { if (f[k] === null) delete o[k]; else o[k] = f[k]; }); render(); }, { wo, f });
const lstate = (S, id) => JSON.stringify({ l: D.find(S.db, 'lists', id), ln: S.db.t.list_lines.filter(r => r.list_id === id) });

(async () => {
  const browser = await H.chromium.launch();
  try {
    const r0 = X.v2Row();
    for (let i = 1; i <= 12; i++) r0.orders.push(H.order({ wo: WO(i), customer: 'Aderrig Homes', title: 'House ' + i, floor: 'GF', unit: String(i), dueDate: '2026-12-11', origDueDate: '2026-12-11', plannedWeek: '2026-12-07', step: '6. JOB CUT COMPLETE', cienStep: '6. JOB CUT COMPLETE' }));
    // RE-POINTED saw-stores-van-or-sent round 1 (10 Dec, Garry: "saw/store only see when on a van or when straight to saw button is
    // used"): WO-8101…8108 are booked on a van ON THEIR DUE DATE (Fri 11 Dec — tests/sawstores/book-due.js, so every cut-by date is
    // unchanged) and List GH (its WO is not in the planner — nothing to book) is SENT. Everything this file checks about SHIPPED is unchanged.
    const { bookDue } = require('../sawstores/book-due.js');
    r0.orders.filter(o => +o.wo.slice(5, 7) <= 8).forEach(o => bookDue(o));
    const S = X.makeServer(r0);
    const L = { A: [1], B: [2, 3], C: [4], E: [5], F: [6], G: [7], H: [8], NW: [], GH: ['WO-9999-9'] };
    Object.entries(L).forEach(([id, ns]) => F3.seedList(S, 'L' + id, Object.assign({ wos: ns.map(n => typeof n === 'number' ? WO(n) : n), name: 'List ' + id, lines: LN }, id === 'GH' ? { list: { sent_at: '2026-12-01T08:00:00Z', locked: true } } : {})));
    const t = await X.dev(browser, S, 'office', { now: NOW }), p = t.page;
    const sawPh = await X.dev(browser, S, 'saw', { now: NOW, viewport: { width: 390, height: 800 } });
    const stoPh = await X.dev(browser, S, 'stores', { now: NOW, viewport: { width: 390, height: 800 } });
    const s0 = await scr(p, 'saw'), f0 = await scr(p, 'fit');
    info('start: saw TO DO', JSON.stringify(s0.todo) + ' ahead ' + JSON.stringify(s0.ahead));
    rec('set-up: every list with lines is on the saw queue (TO DO or ahead)', ['List A', 'List B', 'List C', 'List E'].every(n => s0.todo.concat(s0.ahead).includes(n)), JSON.stringify(s0.todo.concat(s0.ahead)));

    // ---- 1. saw DONE + stores not done + all shipped
    await p.evaluate(() => { markListDone(['LA'], 'saw', 'Op'); lsSched(); });
    await setO(p, WO(1), SH);
    let s = await scr(p, 'saw'), f = await scr(p, 'fit');
    // RE-POINTED round 5 (3fb3002): a list whose jobs have all shipped shows "📦 job shipped" in saw DONE instead of Undo (Undo made it vanish and cleared its ticks)
    rec('1 (re-pointed 10 Dec) saw done, stores open, job shipped: saw DONE still shows List A with "📦 job shipped" and NO Undo', /List A/.test(s.doneTxt) && /📦 job shipped/.test(s.doneTxt) && !s.undo.includes('LA'), JSON.stringify({ undo: s.undo }) + ' ' + s.doneTxt.slice(0, 200));
    rec('1 …List A not on the saw TO DO / ahead / prints', !s.todo.includes('List A') && !s.ahead.includes('List A') && !/List A/.test(s.pr1 + s.pr3), JSON.stringify([s.todo, s.ahead]));
    rec('1 …List A not on the Stores TO DO / ahead / prints', !f.todo.includes('List A') && !f.ahead.includes('List A') && !/List A/.test(f.pr1 + f.pr3), JSON.stringify([f.todo, f.ahead]));
    rec('1 …and not on the Stores DONE (stores never signed it off)', !/List A/.test(f.doneTxt), f.doneTxt.slice(0, 200));
    rec('1 sheets panel: List A (saw done) not counted', !/List A/.test(s.sheet), s.sheet.slice(0, 300));
    // Undo on the saw DONE for a shipped list
    const beforeUndo = lstate(S, 'LA');
    await p.evaluate(async () => { if (ROLE !== 'saw') setRole('saw'); wlShowDone = true; render(); const b = document.querySelector('[data-wlundo="LA"]'); window.confirm = () => true; b && b.click(); wlShowDone = false; await new Promise(r => setTimeout(r, 200)); render(); });
    s = await scr(p, 'saw');
    info('1 UNDO on saw DONE of a shipped list: it is now on', JSON.stringify({ todo: s.todo.includes('List A'), ahead: s.ahead.includes('List A'), done: /List A/.test(s.doneTxt) }) + ' — it vanishes from every saw tab; row ticks cleared');
    info('1 Undo on a shipped list: the saw sees it nowhere (vanishes) — as designed by the Coder; plain-English note in the report', String(!s.todo.includes('List A') && !s.ahead.includes('List A') && !/List A\b/.test(s.doneTxt)));
    await sleep(1500); await p.evaluate(async () => { if (typeof lqSend === 'function') await lqSend(); });
    info('1 Undo wrote to the list data (ticks / done cleared)?', String(beforeUndo !== lstate(S, 'LA')));

    // ---- 2. list with no WOs: unchanged (dumped for parent compare)
    await p.evaluate(() => { markListDone(['LNW'], 'saw', 'Op'); lsSched(); });
    s = await scr(p, 'saw'); f = await scr(p, 'fit');
    const nw = { sawTodo: s.todo.includes('List NW'), sawAhead: s.ahead.includes('List NW'), sawDone: /List NW/.test(s.doneTxt), stoTodo: f.todo.includes('List NW'), stoAhead: f.ahead.includes('List NW'), stoDone: /List NW/.test(f.doneTxt), pr: /List NW/.test(s.pr3 + f.pr3), sheet: /List NW/.test(s.sheet), ghTodo: s.todo.concat(s.ahead).includes('List GH'), ghSto: f.todo.concat(f.ahead).includes('List GH') };
    info('2 list with no WOs (saw done): screens', JSON.stringify(nw));
    if (process.env.SF2_DUMP) fs.writeFileSync(process.env.SF2_DUMP, JSON.stringify(nw));
    if (process.env.SF2_PARENT) { const pj = JSON.parse(fs.readFileSync(process.env.SF2_PARENT, 'utf8')); rec('2 no-WO list + list whose WO is not in the planner: same screens as parent 91e63c4', JSON.stringify(pj) === JSON.stringify(nw), JSON.stringify({ parent: pj, now: nw })); }
    rec('2 list whose only WO is not in the planner (WO-9999-9): still on the saw and stores queues (not "shipped")', nw.ghTodo && nw.ghSto);

    // ---- 3. two WOs: one shipped → stays; both → goes; one brought back → returns
    await setO(p, WO(2), SH); s = await scr(p, 'saw');
    rec('3 List B: one of two WOs shipped → stays on the saw', s.todo.concat(s.ahead).includes('List B'), JSON.stringify(s.todo));
    await setO(p, WO(3), SH); s = await scr(p, 'saw'); f = await scr(p, 'fit');
    rec('3 List B: both shipped → off saw + stores TO DO / ahead / prints', !s.todo.concat(s.ahead).includes('List B') && !f.todo.concat(f.ahead).includes('List B') && !/List B/.test(s.pr3 + f.pr3), JSON.stringify([s.todo, f.todo]));
    await p.evaluate(wo => { const o = DB.orders.find(x => x.wo === wo); delete o.shippedAt; o.shipBack = { at: new Date().toISOString(), by: 'Op', cs: o.step }; render(); }, WO(3));
    s = await scr(p, 'saw'); f = await scr(p, 'fit');
    rec('3 List B: one brought back (↩) → back on saw + stores', s.todo.concat(s.ahead).includes('List B') && f.todo.concat(f.ahead).includes('List B'), JSON.stringify([s.todo, f.todo]));

    // ---- 4. delivered but not shipped (delDone at step 8)
    await setO(p, WO(4), { step: '8. PALLETED', cienStep: '8. PALLETED', delv: true, delDone: true, delDelivAt: '2026-12-10T09:00:00Z' });
    s = await scr(p, 'saw');
    info('4 job delivered (step 8, not shipped): woFinished / List C on the saw', JSON.stringify({ fin: await p.evaluate(w => woFinished(DB.orders.find(o => o.wo === w)), WO(4)), onSaw: s.todo.concat(s.ahead).includes('List C') }));

    // ---- 5. a list with material HOLD rows, then shipped
    const holdKeys = await p.evaluate(() => { const l = lists().find(x => x.id === 'LE'); const ks = tickableRows(l, 'saw').map(r => rowKey(r)); holdRows(l, [ks[0]], 'saw', 'Op'); const kf = tickableRows(l, 'fit').map(r => rowKey(r)); holdRows(l, [kf[0]], 'fit', 'Op'); lsSched(); return ks.concat(kf); });
    await sleep(1500); await p.evaluate(async () => { await lqSend(); await lsLoad(); render(); });
    const h0 = await scr(p, 'saw'), hf0 = await scr(p, 'fit');
    info('5 holds placed on List E', JSON.stringify({ sawWaitTab: h0.tabs[1], stoWaitTab: hf0.tabs[1], all: h0.holds }));
    const linesBefore = lstate(S, 'LE');
    await setO(p, WO(5), SH);
    const h1 = await scr(p, 'saw'), hf1 = await scr(p, 'fit');
    // re-pointed (Tester round 1 on shipped follow-ups — F3, Garry 11 Dec "yes"): a shipped list's waiting rows are "items to follow" —
    // they STAY on the saw / stores WAITING (same count), with their Release button, and on the Cutting Lists "Waiting on material" panel.
    rec('5 shipped list with waiting rows: saw WAITING count unchanged (items to follow, F3)', +(h1.tabs[1].match(/\d+/) || [0])[0] === +(h0.tabs[1].match(/\d+/) || [0])[0] && +(h1.tabs[1].match(/\d+/) || [0])[0] > 0, h0.tabs[1] + ' → ' + h1.tabs[1]);
    rec('5 …stores WAITING unchanged; List E rows still listed to release (F3)', +(hf1.tabs[1].match(/\d+/) || [0])[0] === +(hf0.tabs[1].match(/\d+/) || [0])[0] && /List E/.test(h1.holdTxt + hf1.holdTxt), hf0.tabs[1] + ' → ' + hf1.tabs[1]);
    const cl = await p.evaluate(async () => { setRole('office'); showTab('l'); await new Promise(r => setTimeout(r, 150)); return document.getElementById('app').innerText; });
    rec('5 Cutting Lists page "Waiting on material" panel still lists List E (items to follow, F3)', /Waiting on material[\s\S]{0,400}List E/.test(cl), (cl.match(/Waiting on material[^\n]*/) || ['(no panel)'])[0]);
    // the Capacity Board: attnMap still counts held rows → a shipped job with held rows stays on the board?
    const bd = await p.evaluate(w => { const o = DB.orders.find(x => x.wo === w); return { board: boardOrders().includes(o), attn: needsAttention(o) }; }, WO(5));
    rec('5 the shipped job with parked rows: Capacity Board and Waiting tab agree (both hide or both show it)', bd.board === false || /List E/.test(h1.holdTxt), JSON.stringify(bd) + ' — board keeps it "needs attention" but no Waiting tab / Release button anywhere');
    const dsh = await dash(p);
    info('5 Management screen waiting text', (dsh.match(/[^\n]*[Ww]aiting[^\n]*/g) || []).slice(0, 4).join(' | '));
    rec('5 no list data written by the ship', lstate(S, 'LE') === linesBefore);
    await p.evaluate(wo => { const o = DB.orders.find(x => x.wo === wo); delete o.shippedAt; o.shipBack = { at: new Date().toISOString(), by: 'Op', cs: o.step }; render(); }, WO(5));
    const h2 = await scr(p, 'saw'), hf2 = await scr(p, 'fit');
    rec('5 ↩ Back to board: holds return intact (same WAITING counts, List E rows listed)', h2.tabs[1] === h0.tabs[1] && hf2.tabs[1] === hf0.tabs[1] && /List E|MFC White/.test(h2.holdTxt), JSON.stringify([h0.tabs[1], h2.tabs[1], hf0.tabs[1], hf2.tabs[1]]));

    // ---- 6. saw phone offline: tick made offline on List F, job ships meanwhile (office), phone comes back
    await office(p);
    await sawPh.page.evaluate(async () => { await refreshDB(); await lsLoad(); render(); });
    S.offline3 = true;
    const tk = await F3.tapRow(sawPh.page, 'data-tick', 'LF:1');
    const tick2 = tk === 'ok' ? 'ok' : await sawPh.page.evaluate(() => { const b = [...document.querySelectorAll('button')].find(x => [...x.attributes].some(a => /LF:1$/.test(a.value) && /tick|rt/.test(a.name))); if (!b) return 'no row button'; b.click(); return 'ok:' + [...b.attributes].map(a => a.name).join(','); });
    await sleep(500);
    const q1 = await sawPh.page.evaluate(() => LQ.q.length);
    await setO(p, WO(6), SH); await p.evaluate(async () => { clearTimeout(saveT); await saveDB(); });
    S.offline3 = false;
    await sawPh.page.evaluate(async () => { await refreshDB(); await lqSend(); await lsLoad(); render(); });
    await sleep(500);
    const q2 = await sawPh.page.evaluate(() => ({ q: LQ.q.length, cards: [...document.querySelectorAll('.wl-card .wn')].map(e => e.textContent) }));
    const ln1 = D.find(S.db, 'list_lines', 'LF:1');
    info('6 offline tick', JSON.stringify({ tap: tick2, queuedOffline: q1, after: q2, line: ln1 && Object.fromEntries(Object.entries(ln1).filter(([k]) => /cut|tick|done|by|at|state|st/.test(k))) }));
    rec('6 tick made offline on a list that shipped meanwhile: queue empties, no error, list gone from the phone', q2.q === 0 && !q2.cards.includes('List F') && !(sawPh.server && (sawPh.server.errors || []).length), JSON.stringify(q2));
    rec('6 …the tick reached the database (not lost)', q1 > 0 && JSON.stringify(ln1).match(/Op/) !== null, JSON.stringify(ln1));

    // ---- 7. saw / stores phone after its poll (no reload)
    await setO(p, WO(7), SH); await p.evaluate(async () => { clearTimeout(saveT); await saveDB(); });
    const before = await sawPh.page.evaluate(() => [...document.querySelectorAll('.wl-card .wn')].map(e => e.textContent));
    for (const q of [sawPh, stoPh]) await q.page.evaluate(async () => { await refreshDB(); if (typeof lsPoll === 'function') await lsPoll(); document.querySelectorAll('.pod-ovl').forEach(x => x.remove()); wlShowUpcoming = true; render(); });
    const after = await sawPh.page.evaluate(() => [...document.querySelectorAll('.wl-card .wn')].map(e => e.textContent)), afterS = await stoPh.page.evaluate(() => [...document.querySelectorAll('.wl-card .wn')].map(e => e.textContent));
    rec('7 saw + stores phones after their refresh: List G gone (no reload)', !after.includes('List G') && !afterS.includes('List G'), JSON.stringify({ before, after, afterS }));
    const pw = await sawPh.page.evaluate(() => ({ sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth }));
    rec('7 saw phone 390px: no sideways scroll', pw.sw <= pw.cw + 1, JSON.stringify(pw));

    // ---- 8. Print today matches the screen
    s = await scr(p, 'saw');
    const onPrint = s.todo.filter(n => s.pr1.includes(n)), offPrint = ['List A', 'List B', 'List F', 'List G', 'List E'].filter(n => !s.todo.includes(n) && s.pr1.includes(n));
    rec('8 saw "Print today": every TO DO list printed, no shipped list printed', onPrint.length === s.todo.length && !offPrint.length, JSON.stringify({ todo: s.todo, offPrint }));

    // ---- 9. Lists library "show finished" opens a shipped list; list window works; badge
    const lib = await p.evaluate(async () => {
      setRole('office'); showTab('l'); await new Promise(r => setTimeout(r, 150));
      const badge = (document.getElementById('listcnt') || {}).textContent || '';
      const live = document.getElementById('app').innerText;
      lstShowFin = true; render(); await new Promise(r => setTimeout(r, 150));
      const fin = document.getElementById('app').innerText;
      let opened = 'no open';
      try { const l = lists().find(x => x.id === 'LG'); openListEditor2(l.id); opened = 'openListEditor2'; } catch (e) { opened = 'ERR ' + e.message; }
      await new Promise(r => setTimeout(r, 300));
      const win = [...document.querySelectorAll('.pod-ovl,.lw-ovl,.modal,.le2-ovl,[class*=ovl]')].map(x => x.innerText).join(' ').slice(0, 4000);
      document.querySelectorAll('.pod-ovl').forEach(x => x.remove()); lstShowFin = false; render();
      const ctxG = (live.match(/[^\n]*\n?[^\n]*List G\b[^\n]*/g) || []).join(' || ').slice(0, 400); const libLive = (live.split(/Lists library/)[1] || ''), libFin = (fin.split(/Lists library/)[1] || ''); return { badge, liveG: /List G\b/.test(libLive), finG: /List G\b/.test(libFin), ctxG, opened, win };
    });
    info('9 Lists library', JSON.stringify(lib));
    const allTxt = await p.evaluate(async () => { setRole('office'); showTab('l'); await new Promise(r => setTimeout(r, 150)); const a = document.getElementById('app').innerText; lstShowFin = true; render(); await new Promise(r => setTimeout(r, 150)); const b = document.getElementById('app').innerText; lstShowFin = false; render(); return { a: (a.match(/List G\b/g) || []).length, b: (b.match(/List G\b/g) || []).length, head: (a.match(/[^\n]*librar[^\n]*/i) || [''])[0] }; });
    info('9 Lists library: "List G" occurrences live / with show finished (unchanged code — listFinished)', JSON.stringify(allTxt));
    rec('9 the list window (editor) opens for the shipped list without an error', lib.opened === 'openListEditor2' && /Edit cutting list/.test(lib.win), lib.opened + ' ' + lib.win.slice(0, 200));
    rec('no page errors (office / saw / stores)', ![S.errors, sawPh.server && sawPh.server.errors, stoPh.server && stoPh.server.errors].some(e => e && e.length), JSON.stringify((S.errors || []).slice(0, 3)));
    await sawPh.close(); await stoPh.close(); await t.close();
  } finally { await browser.close(); }
  const f = res.filter(x => !x).length; console.log('\nstep-follow2-f1: ' + (res.length - f) + ' passed, ' + f + ' failed'); process.exit(f ? 1 : 0);
})().catch(e => { console.error(e); process.exit(2); });
