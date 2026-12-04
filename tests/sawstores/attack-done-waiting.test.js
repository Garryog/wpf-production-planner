// Tester attack (3 Dec): Cut complete / Fittings picked with lines not ticked → ⏸ WAITING.
// Focus: a real "Material not in" hold must never be labelled "not cut at Cut complete" nor un-parked by Undo;
// double taps; Escape; release → second sign-off → Undo; another tablet unticking while the box is open; viewing writes nothing.
// Fake Supabase only. Run: node tests/sawstores/attack-done-waiting.test.js
const F0 = require('../stage3/fix3.js');
// jobs booked on a van on their due date (as done-waiting.test.js) so this also runs once PR #23 (booked work only) is merged
const bookDue = o => { const d = new Date(String(o.dueDate).slice(0, 10) + 'T12:00:00'), i = (d.getDay() + 6) % 7; if (i > 5) return o; const m = new Date(d); m.setDate(d.getDate() - i);
  return Object.assign(o, { delv: true, delVeh: 'VOLVO', delDay: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][i], delWk: m.getFullYear() + '-' + String(m.getMonth() + 1).padStart(2, '0') + '-' + String(m.getDate()).padStart(2, '0') }); };
const F = Object.assign({}, F0, { v2Row: x => { const r = F0.v2Row(x); r.orders.forEach(bookDue); return r; } });
const { H, D } = F;
const res = []; const rec = (n, ok, d) => { res.push(ok); console.log((ok ? 'PASS ' : 'FAIL ') + n + (d ? '  -> ' + d : '')); };
const L = F.line;
const st = (S, ids) => ids.map(id => L(S, id).status).join();
const done = (p, id) => p.evaluate(id => { const b = document.querySelector('[data-wldone="' + id + '"]'); if (!b) return 'missing'; b.click(); return 'ok'; }, id);
const nbox = p => p.evaluate(() => document.querySelectorAll('.wd-ovl').length);
const box = p => p.evaluate(() => { const o = document.querySelector('.wd-ovl'); return o ? o.innerText.replace(/\s+/g, ' ') : null; });
const tap = (p, w) => p.evaluate(w => { const b = document.querySelector('.wd-ovl #wd-' + w); if (!b) return 'missing'; b.click(); return 'ok'; }, w);
const waitTab = p => p.evaluate(() => { wlShowHold = true; wlShowDone = false; render(); return document.querySelector('.wl').innerText.replace(/\s+/g, ' '); });
const todoTab = p => p.evaluate(() => { wlShowDone = false; wlShowHold = false; render(); });
const poll = p => p.evaluate(async () => { await lsPoll(); render(); });
const auto = p => p.evaluate(() => [...wlAutoKeys(lists().find(l => l.id === 'L1'), 'saw')].sort().join());
const undo = p => p.evaluate(() => { window.confirm = () => true; wlShowDone = true; wlShowHold = false; render(); const b = document.querySelector('[data-wlundo="L1"]'); if (!b) return 'missing'; b.click(); return 'ok'; });
// Lines: L1:1 Back (material not in), L1:2 Side, L1:3 Top
const LINES = [['saw', 'Back', '1', 2000, 600, 'MFC Oak', '', ''], ['saw', 'Side', '2', 720, 560, 'MFC White', '', ''], ['saw', 'Top', '1', 1200, 560, 'MFC White', '', '']];
(async () => {
  const browser = await H.chromium.launch();
  { // A. Offline: "Material not in" on Back, later Side ticked + Cut complete parks Top. Everything goes in ONE apply_line_changes
    // call when signal returns → in real Postgres now() is the transaction time, so Back and Top get the SAME status_at.
    const S = F.makeServer(F.v2Row()); F.seedList(S, 'L1', { lines: LINES });
    const saw = await F.dev(browser, S, 'saw');
    await saw.page.evaluate(() => { window.prompt = () => 'Op'; });
    S.offline = true;
    await F.tapRow(saw.page, 'data-rna', 'L1:1'); await F.tapRow(saw.page, 'data-rt', 'L1:2'); await F.send(saw.page);
    await done(saw.page, 'L1');
    rec('A: preview counts only Top (Back already waiting)', /1 line not cut/.test(await box(saw.page) || ''), await box(saw.page));
    await tap(saw.page, 'ok'); await F.sleep(100);
    rec('A offline: before sending, only Top counts as parked at sign-off', (await auto(saw.page)) === 'L1:3', await auto(saw.page));
    S.offline = false; await F.send(saw.page);
    const calls = S.rpcCalls.filter(c => c.fn === 'apply_line_changes').map(c => c.args.p_changes.map(x => x.id + ':' + x.status).join('+'));
    rec('A: the holds went in one apply_line_changes call (one transaction)', calls.some(c => /L1:1:waiting/.test(c) && /L1:3:waiting/.test(c)), calls.join(' | '));
    // what real Postgres does: one now() for the whole call
    const t = L(S, 'L1:3').status_at; L(S, 'L1:1').status_at = t;
    await poll(saw.page);
    const k = await auto(saw.page);
    rec('A same-transaction timestamps: only Top counts as parked at sign-off (not Back, the material hold)', k === 'L1:3', k);
    const w = await waitTab(saw.page);
    const back = w.slice(w.indexOf('Back'), w.indexOf('Back') + 120);
    rec('A: Back (material not in) is not labelled "not cut at Cut complete"', !/not cut at Cut complete/.test(back), back);
    await undo(saw.page); await F.send(saw.page);
    rec('A Undo: Back stays waiting on material; Top back to plain todo', st(S, ['L1:1', 'L1:2', 'L1:3']) === 'waiting,todo,todo', st(S, ['L1:1', 'L1:2', 'L1:3']));
    rec('A: no page errors', !(S.errors || []).length, (S.errors || []).join(' | '));
    await saw.close();
  }
  { // A2. Same but the fake's own timestamps (ms apart) — to show A is about the tie only
    const S = F.makeServer(F.v2Row()); F.seedList(S, 'L1', { lines: LINES });
    const saw = await F.dev(browser, S, 'saw');
    await saw.page.evaluate(() => { window.prompt = () => 'Op'; });
    S.offline = true;
    await F.tapRow(saw.page, 'data-rna', 'L1:1'); await F.tapRow(saw.page, 'data-rt', 'L1:2'); await F.send(saw.page);
    await done(saw.page, 'L1'); await tap(saw.page, 'ok'); await F.sleep(100);
    S.offline = false; await F.send(saw.page); await poll(saw.page);
    rec('A2 (fake timestamps, ms apart): Top only', (await auto(saw.page)) === 'L1:3', await auto(saw.page));
    await saw.close();
  }
  { // B. Cut complete parks Top → "no, that's material not in" → Undo → N/A on Top within 2 minutes → tick rest → Cut complete
    // (all ticked, no box) → later Undo. Top is a REAL material hold now.
    const S = F.makeServer(F.v2Row()); F.seedList(S, 'L1', { lines: LINES });
    const saw = await F.dev(browser, S, 'saw');
    await saw.page.evaluate(() => { window.prompt = () => 'Op'; });
    await F.tapRow(saw.page, 'data-rt', 'L1:1'); await F.tapRow(saw.page, 'data-rt', 'L1:2'); await F.send(saw.page);
    await done(saw.page, 'L1'); await tap(saw.page, 'ok'); await F.send(saw.page);
    rec('B: Top parked at sign-off', st(S, ['L1:3']) === 'waiting' && (await auto(saw.page)) === 'L1:3');
    await undo(saw.page); await F.send(saw.page); await poll(saw.page); await todoTab(saw.page);
    rec('B Undo: all todo', st(S, ['L1:1', 'L1:2', 'L1:3']) === 'todo,todo,todo');
    await F.tapRow(saw.page, 'data-rna', 'L1:3'); await F.send(saw.page); await poll(saw.page);
    rec('B: Top now waiting on material (N/A)', st(S, ['L1:3']) === 'waiting');
    let k = await auto(saw.page);
    rec('B: the Material-not-in hold does NOT count as parked at sign-off (old, undone sign-off note)', k === '', k);
    let w = await waitTab(saw.page);
    rec('B: WAITING does not label Top "not cut at Cut complete"', !/not cut at Cut complete/.test(w), w.slice(0, 300));
    await todoTab(saw.page);
    await F.tapRow(saw.page, 'data-rt', 'L1:1'); await F.tapRow(saw.page, 'data-rt', 'L1:2'); await F.send(saw.page);
    await done(saw.page, 'L1');
    if (await nbox(saw.page)) await tap(saw.page, 'ok');
    await F.send(saw.page); await poll(saw.page);
    rec('B: list signed off, Top still waiting', !!D.find(S.db, 'lists', 'L1').saw_done_at && st(S, ['L1:3']) === 'waiting', st(S, ['L1:1', 'L1:2', 'L1:3']));
    await undo(saw.page); await F.send(saw.page);
    rec('B Undo: Top (real material hold) is NOT un-parked', st(S, ['L1:3']) === 'waiting', st(S, ['L1:1', 'L1:2', 'L1:3']));
    await saw.close();
  }
  { // C. Double tap Cut complete → two boxes?
    const S = F.makeServer(F.v2Row()); F.seedList(S, 'L1', { lines: LINES });
    const saw = await F.dev(browser, S, 'saw');
    await saw.page.evaluate(() => { window.prompt = () => 'Op'; });
    await F.tapRow(saw.page, 'data-rt', 'L1:1'); await F.send(saw.page);
    await saw.page.evaluate(() => { const b = document.querySelector('[data-wldone="L1"]'); b.click(); b.click(); });
    const n = await nbox(saw.page);
    rec('C double tap Cut complete: only one box opens', n === 1, n + ' boxes');
    await tap(saw.page, 'ok'); await F.sleep(50); if (await nbox(saw.page)) await tap(saw.page, 'ok');
    await F.send(saw.page); await poll(saw.page);
    const l1 = D.find(S.db, 'lists', 'L1'), offs = l1.log.filter(x => x.what === 'Cut complete');
    rec('C: Side + Top waiting, list signed off', st(S, ['L1:1', 'L1:2', 'L1:3']) === 'cut,waiting,waiting' && !!l1.saw_done_at);
    rec('C: one sign-off in the history', offs.length === 1, JSON.stringify(offs));
    const k = await auto(saw.page);
    rec('C: both parked lines still read "parked at sign-off" (the note was not lost)', k === 'L1:2,L1:3', k);
    await undo(saw.page); await F.send(saw.page);
    rec('C Undo: parked lines back to plain todo', st(S, ['L1:1', 'L1:2', 'L1:3']) === 'todo,todo,todo', st(S, ['L1:1', 'L1:2', 'L1:3']));
    await saw.close();
  }
  { // D. Escape on the box = Go back
    const S = F.makeServer(F.v2Row()); F.seedList(S, 'L1', { lines: LINES });
    const saw = await F.dev(browser, S, 'saw');
    await F.tapRow(saw.page, 'data-rt', 'L1:1'); await F.send(saw.page);
    const before = S.rpcCalls.length;
    await done(saw.page, 'L1'); await saw.page.keyboard.press('Escape'); await F.sleep(50);
    rec('D: Escape closes the box', (await nbox(saw.page)) === 0);
    await saw.page.evaluate(() => { const o = document.querySelector('.wd-ovl'); if (o) o.remove(); });
    await done(saw.page, 'L1'); await saw.page.evaluate(() => document.querySelector('.wd-ovl').click()); // tap outside
    await F.sleep(50); await F.send(saw.page);
    rec('D: tap outside = Go back, nothing sent', (await nbox(saw.page)) === 0 && S.rpcCalls.length === before && st(S, ['L1:1', 'L1:2', 'L1:3']) === 'cut,todo,todo');
    // viewing: WAITING / DONE tabs, holdBookHTML write nothing
    await waitTab(saw.page); await saw.page.evaluate(() => { wlShowDone = true; wlShowHold = false; render(); holdBookHTML(['saw', 'fit']); }); await F.sleep(2500); await F.send(saw.page);
    rec('D: viewing writes nothing', S.rpcCalls.length === before, S.rpcCalls.slice(before).map(c => c.fn).join());
    await saw.close();
  }
  { // E. Release → tick one → second Cut complete parks the other again → Undo
    const S = F.makeServer(F.v2Row()); F.seedList(S, 'L1', { lines: LINES });
    const saw = await F.dev(browser, S, 'saw');
    await saw.page.evaluate(() => { window.prompt = () => 'Op'; });
    await F.tapRow(saw.page, 'data-rt', 'L1:1'); await F.send(saw.page);
    await done(saw.page, 'L1'); await tap(saw.page, 'ok'); await F.send(saw.page);
    await saw.page.evaluate(() => { wlShowHold = true; render(); [...document.querySelectorAll('[data-rel1]')].filter(b => /L1:[23]$/.test(b.dataset.rel1)).forEach(b => b.click()); }); await F.send(saw.page);
    await todoTab(saw.page);
    rec('E: both released, back on TO DO', st(S, ['L1:2', 'L1:3']) === 'todo,todo' && !!L(S, 'L1:2').released_at);
    await F.tapRow(saw.page, 'data-rt', 'L1:2'); await F.send(saw.page);
    await done(saw.page, 'L1'); const b = await box(saw.page);
    rec('E: second Cut complete (Side ticked since the release, Top not) does not say "No lines are ticked" — Yes there would mark Top cut', b && !/No lines are ticked/.test(b) && /Top/.test(b), b);
    if (/No lines are ticked/.test(b || '')) { await tap(saw.page, 'no'); await F.send(saw.page); rec('E: answering No leaves Top on TO DO (not cut)', st(S, ['L1:3']) === 'todo'); }
    else { await tap(saw.page, 'ok'); await F.send(saw.page); await poll(saw.page);
      rec('E: Top waiting again, counted as parked', st(S, ['L1:1', 'L1:2', 'L1:3']) === 'cut,cut,waiting' && (await auto(saw.page)) === 'L1:3', await auto(saw.page));
      await undo(saw.page); await F.send(saw.page);
      rec('E Undo: everything plain todo', st(S, ['L1:1', 'L1:2', 'L1:3']) === 'todo,todo,todo', st(S, ['L1:1', 'L1:2', 'L1:3'])); }
    rec('E: no page errors', !(S.errors || []).length, (S.errors || []).join(' | '));
    await saw.close();
  }
  { // G. Tablet B UNticks the only ticked line while A's preview is open → A Confirm
    const S = F.makeServer(F.v2Row()); F.seedList(S, 'L1', { lines: LINES });
    const A = await F.dev(browser, S, 'saw'), B = await F.dev(browser, S, 'saw');
    await A.page.evaluate(() => { window.prompt = () => 'Op'; });
    await F.tapRow(A.page, 'data-rt', 'L1:1'); await F.send(A.page);
    await done(A.page, 'L1');
    await poll(B.page); await F.tapRow(B.page, 'data-rt', 'L1:1'); await F.send(B.page);
    rec('G: B unticked Back', st(S, ['L1:1']) === 'todo');
    await poll(A.page); await tap(A.page, 'ok'); await F.send(A.page);
    const s = st(S, ['L1:1', 'L1:2', 'L1:3']);
    rec('G: A Confirm with nothing ticked any more does not sign off a list with nothing cut (asks again or parks all)', !(D.find(S.db, 'lists', 'L1').saw_done_at && s === 'waiting,waiting,waiting'), s);
    await A.close(); await B.close();
  }
  { // H. DONE row on a phone (360px) with a long name (spaces; an unbroken 70-char name overflows on main too — not this feature) + "⏸ n lines waiting"
    const S = F.makeServer(F.v2Row()); F.seedList(S, 'L1', { name: 'House 12 Block C Apartment 4 Aderrig Phase 2 Kitchen and Wardrobes', lines: LINES });
    const ph = await F.dev(browser, S, 'saw', { viewport: { width: 360, height: 740 } });
    await ph.page.evaluate(() => { window.prompt = () => 'Op'; });
    await F.tapRow(ph.page, 'data-rt', 'L1:1'); await F.send(ph.page);
    await done(ph.page, 'L1'); await tap(ph.page, 'ok'); await F.send(ph.page);
    const m = await ph.page.evaluate(() => { wlShowDone = true; render(); const r = document.querySelector('.wl-drow'), u = r.querySelector('[data-wlundo]').getBoundingClientRect(), nw = r.querySelector('.wd-nw'); return { doc: document.documentElement.scrollWidth, undoR: u.right, nw: nw && nw.getBoundingClientRect().right, txt: nw && nw.innerText }; });
    rec('H phone: DONE row fits 360px, Undo and "⏸ 2 lines waiting" on screen', m.doc <= 360 && m.undoR <= 360 && m.nw <= 360 && /2 lines waiting/.test(m.txt), JSON.stringify(m));
    await ph.page.screenshot({ path: (process.env.WPF_SHOT_DIR || '/tmp') + '/atk-done-360.png' }).catch(() => {});
    await ph.close();
  }
  await browser.close();
  console.log(res.filter(x => !x).length + ' failed of ' + res.length);
  process.exit(res.every(Boolean) ? 0 : 1);
})().catch(e => { console.error(e); process.exit(1); });
