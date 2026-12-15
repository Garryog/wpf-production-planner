// Tester re-test (15 Dec 2026) of PR #26 "Cut complete with lines not ticked -> WAITING" AFTER it was brought up to date with
// main 50bba85 (PRs #28-#33: shipped jobs drop off saw/stores, F3 "items to follow", snag lists, sequence numbers, Brought back,
// replaced lists). Attacks the seams between the feature and what main added since it was written.
// Fake Supabase only (tests/stage3/fix3.js). The "old screen" blocks load main's index.html from git (commit 50bba85).
// Kept out of tests/sawstores on purpose: stage3/c8-sawstores-v2 re-runs every file there. Run: node tests/sawstores-merge/r-pr26-merged.test.js
const F0 = require('../stage3/fix3.js');
// jobs booked on a van on their due date (as attack-done-waiting.test.js) so the list is on the bench as "booked"
const bookDue = o => { const d = new Date(String(o.dueDate).slice(0, 10) + 'T12:00:00'), i = (d.getDay() + 6) % 7; if (i > 5) return o; const m = new Date(d); m.setDate(d.getDate() - i);
  return Object.assign(o, { delv: true, delVeh: 'VOLVO', delDay: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][i], delWk: m.getFullYear() + '-' + String(m.getMonth() + 1).padStart(2, '0') + '-' + String(m.getDate()).padStart(2, '0') }); };
const F = Object.assign({}, F0, { v2Row: x => { const r = F0.v2Row(x); r.orders.forEach(bookDue); return r; } });
const { H, D } = F;
const OLD = (() => { try { return require('child_process').execSync('git show 50bba85:index.html', { cwd: require('path').resolve(__dirname, '../..'), maxBuffer: 64 << 20 }).toString(); } catch (e) { return null; } })();
const res = []; const rec = (n, ok, d) => { res.push(ok); console.log((ok ? 'PASS ' : 'FAIL ') + n + (d ? '  -> ' + String(d).slice(0, 400) : '')); };
const info = (n, d) => console.log('INFO ' + n + (d ? '  -> ' + String(d).slice(0, 400) : ''));
const L = F.line;
const st = (S, ids) => ids.map(id => L(S, id).status).join();
const done = (p, id) => p.evaluate(id => { const b = document.querySelector('[data-wldone="' + id + '"]'); if (!b) return 'missing'; b.click(); return 'ok'; }, id);
const box = p => p.evaluate(() => { const o = document.querySelector('.wd-ovl'); return o ? o.innerText.replace(/\s+/g, ' ') : null; });
const tap = (p, w) => p.evaluate(w => { const b = document.querySelector('.wd-ovl #wd-' + w); if (!b) return 'missing'; b.click(); return 'ok'; }, w);
const tab = (p, t) => p.evaluate(t => { wlShowHold = t === 'wait'; wlShowDone = t === 'done'; render(); const w = document.querySelector('.wl'); return w ? w.innerText.replace(/\s+/g, ' ') : ''; }, t);
const poll = p => p.evaluate(async () => { await lsPoll(); render(); });
const why = (p, id, m) => p.evaluate(({ id, m }) => { const l = lists().find(x => x.id === id); return l ? listBenchWhy(l, m) : 'gone'; }, { id, m });
const autoK = (p, id, m) => p.evaluate(({ id, m }) => { const l = lists().find(x => x.id === id); return l ? [...wlAutoKeys(l, m)].sort().join() : 'gone'; }, { id, m });
const undo = (p, id) => p.evaluate(id => { window.confirm = () => true; wlShowDone = true; wlShowHold = false; render(); const b = document.querySelector('[data-wlundo="' + id + '"]'); if (!b) return 'missing'; b.click(); return 'ok'; }, id);
const tick = (p, id, k, m) => p.evaluate(({ id, k, m }) => { const l = lists().find(x => x.id === id); setRowTick(l, k, m || 'saw', 'Op', true); render(); }, { id, k, m });
const ship = (ps, wo) => Promise.all(ps.map(p => p.evaluate(wo => { DB.orders.find(o => o.wo === wo).shippedAt = '2026-10-21T10:00:00Z'; render(); }, wo)));
// Cut complete with L:1 ticked -> preview -> Confirm  => L:2, L:3 parked
async function partial(p, S, id) {
  await tick(p, id, id + ':1'); await F.send(p);
  const r = await done(p, id); const b = await box(p); const t = await tap(p, 'ok'); await F.sleep(150); await F.send(p);
  return { r, b, t };
}
const KEYS_RE = /⟨keys:|\["[A-Za-z0-9]+:\d/;

(async () => {
  const browser = await H.chromium.launch();
  try {
    { // ---- A: ALL lines unticked: No = nothing changes; Yes = all cut, no WAITING; NONE unticked: no box at all
      const S = F.makeServer(F.v2Row()); F.seedList(S, 'L1'); F.seedList(S, 'L2', { name: 'House 2' });
      const saw = await F.dev(browser, S, 'saw');
      rec('A1 Cut complete, nothing ticked → asks "Is everything cut?"', (await done(saw.page, 'L1')) === 'ok' && /No lines are ticked\. Is everything cut\?/.test(await box(saw.page) || ''), await box(saw.page));
      await tap(saw.page, 'no'); await F.sleep(100); await F.send(saw.page);
      rec('A2 No → nothing changed (not signed off, every line todo, no box left)', !D.find(S.db, 'lists', 'L1').saw_done_at && st(S, ['L1:1', 'L1:2', 'L1:3']) === 'todo,todo,todo' && (await box(saw.page)) === null, st(S, ['L1:1', 'L1:2', 'L1:3']));
      await done(saw.page, 'L1'); await tap(saw.page, 'ok'); await F.sleep(150); await F.send(saw.page);
      rec('A3 Yes → every line cut, signed off, nothing on WAITING', !!D.find(S.db, 'lists', 'L1').saw_done_at && st(S, ['L1:1', 'L1:2', 'L1:3']) === 'cut,cut,cut', st(S, ['L1:1', 'L1:2', 'L1:3']));
      // none unticked
      for (const k of ['L2:1', 'L2:2', 'L2:3']) await tick(saw.page, 'L2', k); await F.send(saw.page);
      await done(saw.page, 'L2'); const b = await box(saw.page); await F.sleep(150); await F.send(saw.page);
      rec('A4 every line ticked → no box, signed off straight away (as before)', b === null && !!D.find(S.db, 'lists', 'L2').saw_done_at, b);
      rec('A5 no page errors', !(S.errors || []).length, (S.errors || []).join(' | '));
      await saw.close();
    }
    { // ---- B: partial → WAITING; what the saw sees; no raw "⟨keys:…⟩" text anywhere on screen; Undo
      const S = F.makeServer(F.v2Row()); F.seedList(S, 'L1');
      const saw = await F.dev(browser, S, 'saw');
      // a real "Material not in" first on a 4th line? Use N/A on L1:3 via holdRows → it must stay waiting after Undo
      const r = await partial(saw.page, S, 'L1');
      rec('B1 preview says 2 lines not cut', /2 lines not cut will go to ⏸ WAITING/.test(r.b || ''), r.b);
      rec('B2 Confirm → L1:1 cut, L1:2 + L1:3 waiting, saw signed off', st(S, ['L1:1', 'L1:2', 'L1:3']) === 'cut,waiting,waiting' && !!D.find(S.db, 'lists', 'L1').saw_done_at, st(S, ['L1:1', 'L1:2', 'L1:3']));
      const wt = await tab(saw.page, 'wait'), dn = await tab(saw.page, 'done'), td = await tab(saw.page, 'todo');
      rec('B3 WAITING tab: both lines labelled "not cut at Cut complete"', (wt.match(/not cut at Cut complete/g) || []).length === 2, wt.slice(0, 400));
      rec('B4 DONE tab: "⏸ 2 lines waiting" + Undo', /⏸ 2 lines waiting/.test(dn) && /Undo/.test(dn), dn.slice(0, 300));
      rec('B5 the internal line-id record never shows on the saw (TO DO / WAITING / DONE)', !KEYS_RE.test(wt + dn + td), (wt + dn + td).match(KEYS_RE));
      // the whole body on the office's Lists page (list history etc.)
      const off = await F.dev(browser, S, 'office');
      const offTxt = await off.page.evaluate(() => { tab = 'l'; render(); return document.body.innerText; });
      rec('B6 …nor on the office screen', !KEYS_RE.test(offTxt), (offTxt.match(KEYS_RE) || [''])[0]);
      await off.close();
      rec('B7 Undo button there and works', (await undo(saw.page, 'L1')) === 'ok'); await F.sleep(150); await F.send(saw.page);
      rec('B8 Undo → not signed off, all three lines back to todo (parked ones un-parked)', !D.find(S.db, 'lists', 'L1').saw_done_at && st(S, ['L1:1', 'L1:2', 'L1:3']) === 'todo,todo,todo', st(S, ['L1:1', 'L1:2', 'L1:3']));
      rec('B9 no page errors', !(S.errors || []).length, (S.errors || []).join(' | '));
      await saw.close();
    }
    { // ---- C: F3 — WAITING lines, then the job SHIPS: what the saw sees; release; Cut complete on released lines; last one cut
      const S = F.makeServer(F.v2Row()); F.seedList(S, 'L1');
      const saw = await F.dev(browser, S, 'saw'), sto = await F.dev(browser, S, 'stores');
      await partial(saw.page, S, 'L1');
      await poll(sto.page);
      await ship([saw.page, sto.page], 'WO-1');
      rec('C1 shipped with 2 WAITING lines → saw: "follow" (items to follow)', (await why(saw.page, 'L1', 'saw')) === 'follow', await why(saw.page, 'L1', 'saw'));
      const td = await tab(saw.page, 'todo'), wt = await tab(saw.page, 'wait'), dn = await tab(saw.page, 'done');
      rec('C2 not on TO DO', !/House L1/.test(td), td.slice(0, 200));
      rec('C3 still on WAITING, both lines, still labelled "not cut at Cut complete"', /House L1/.test(wt) && (wt.match(/not cut at Cut complete/g) || []).length === 2, wt.slice(0, 400));
      rec('C4 DONE: "⏸ 2 lines waiting" and "📦 job shipped", no Undo', /⏸ 2 lines waiting/.test(dn) && /job shipped/.test(dn) && !/Undo/.test(dn), dn.slice(0, 300));
      rec('C5 stores: nothing waiting for stores → off the Stores bench (fin)', (await why(sto.page, 'L1', 'fit')) === 'fin', await why(sto.page, 'L1', 'fit'));
      const board = await saw.page.evaluate(() => typeof boardOrders === 'function' ? boardOrders().some(o => o.wo === 'WO-1') : 'n/a');
      rec('C6 the shipped job does not come back to the Capacity Board', board === false || board === 'n/a', String(board));
      // release L1:2 → on TO DO as released work
      await saw.page.evaluate(() => { const it = allHolds(['saw'], 'hold').filter(x => x.l.id === 'L1' && x.k === 'L1:2'); releaseHolds(it, 'Op'); render(); }); await F.send(saw.page);
      const td2 = await tab(saw.page, 'todo');
      rec('C7 released line → list back on TO DO (released line only)', /House L1/.test(td2), td2.slice(0, 300));
      // press Cut complete with the released line NOT ticked
      const r = await done(saw.page, 'L1'); const b = await box(saw.page);
      rec('C8 Cut complete on the released line (unticked) → "None of the 1 released line is ticked. Is it cut?"', r === 'ok' && /None of the 1 released line is ticked\. Is it cut\?/.test(b || ''), r + ' ' + b);
      await tap(saw.page, 'ok'); await F.sleep(150); await F.send(saw.page);
      rec('C9 Yes → L1:2 cut, L1:3 still waiting (not swallowed by the Yes)', st(S, ['L1:2', 'L1:3']) === 'cut,waiting', st(S, ['L1:1', 'L1:2', 'L1:3']));
      rec('C10 still "follow" while L1:3 waits', (await why(saw.page, 'L1', 'saw')) === 'follow', await why(saw.page, 'L1', 'saw'));
      const wt3 = await tab(saw.page, 'wait');
      rec('C11 L1:3 still labelled "not cut at Cut complete" after the second sign-off', /not cut at Cut complete/.test(wt3), wt3.slice(0, 300));
      // last: release + tick → drops off
      await saw.page.evaluate(() => { const it = allHolds(['saw'], 'hold').filter(x => x.l.id === 'L1' && x.k === 'L1:3'); releaseHolds(it, 'Op'); render(); }); await F.send(saw.page);
      await tick(saw.page, 'L1', 'L1:3'); await F.send(saw.page);
      rec('C12 last waiting line cut → list leaves the saw (fin)', st(S, ['L1:3']) === 'cut' && (await why(saw.page, 'L1', 'saw')) === 'fin', st(S, ['L1:3']) + ' ' + await why(saw.page, 'L1', 'saw'));
      rec('C13 no page errors', !(S.errors || []).length, (S.errors || []).join(' | '));
      await saw.close(); await sto.close();
    }
    { // ---- C-b: shipped follow list, released line PARTLY handled: two released, one ticked, Cut complete → the other parked again
      const S = F.makeServer(F.v2Row()); F.seedList(S, 'L1');
      const saw = await F.dev(browser, S, 'saw');
      await partial(saw.page, S, 'L1'); await ship([saw.page], 'WO-1');
      await saw.page.evaluate(() => { const it = allHolds(['saw'], 'hold').filter(x => x.l.id === 'L1'); releaseHolds(it, 'Op'); render(); }); await F.send(saw.page);
      await tick(saw.page, 'L1', 'L1:2'); await F.send(saw.page); await tab(saw.page, 'todo');
      const r = await done(saw.page, 'L1'); const b = await box(saw.page);
      rec('Cb1 shipped list, 2 released, 1 ticked → preview "1 line not cut"', r === 'ok' && /1 line not cut will go to ⏸ WAITING/.test(b || ''), r + ' ' + b);
      await tap(saw.page, 'ok'); await F.sleep(150); await F.send(saw.page);
      rec('Cb2 Confirm → L1:3 waiting again, list still "follow" (stays on WAITING, not lost)', st(S, ['L1:2', 'L1:3']) === 'cut,waiting' && (await why(saw.page, 'L1', 'saw')) === 'follow', st(S, ['L1:2', 'L1:3']) + ' ' + await why(saw.page, 'L1', 'saw'));
      rec('Cb3 …and labelled as a sign-off reminder', (await autoK(saw.page, 'L1', 'saw')) === 'L1:3', await autoK(saw.page, 'L1', 'saw'));
      await saw.close();
    }
    { // ---- D: Brought back after shipping → DONE shows Undo again; Undo un-parks only the sign-off's lines
      const S = F.makeServer(F.v2Row()); F.seedList(S, 'L1');
      const saw = await F.dev(browser, S, 'saw');
      await saw.page.evaluate(() => { const l = lists().find(x => x.id === 'L1'); holdRows(l, ['L1:3'], 'saw', 'Op'); render(); }); await F.send(saw.page); // Material not in on Top
      await tick(saw.page, 'L1', 'L1:1'); await F.send(saw.page);
      await done(saw.page, 'L1'); const b = await box(saw.page); await tap(saw.page, 'ok'); await F.sleep(150); await F.send(saw.page);
      rec('D1 preview counts only Side (Top already waiting on material)', /1 line not cut/.test(b || ''), b);
      await ship([saw.page], 'WO-1');
      await saw.page.evaluate(() => { shipBackApply(DB.orders.find(o => o.wo === 'WO-1'), 'Ann'); render(); });
      const w = await why(saw.page, 'L1', 'saw'), dn = await tab(saw.page, 'done');
      rec('D2 brought back → list back on the bench (not follow / fin)', !['fin', 'follow', ''].includes(w), w);
      rec('D3 DONE: "⏸ 2 lines waiting" + Undo is back', /⏸ 2 lines waiting/.test(dn) && /Undo/.test(dn), dn.slice(0, 300));
      const wt = await tab(saw.page, 'wait');
      rec('D4 WAITING: only Side labelled "not cut at Cut complete" (Top is material-not-in)', (wt.match(/not cut at Cut complete/g) || []).length === 1, wt.slice(0, 400));
      await undo(saw.page, 'L1'); await F.sleep(150); await F.send(saw.page);
      rec('D5 Undo → Side back to todo, Top STAYS waiting (Garry rule)', st(S, ['L1:1', 'L1:2', 'L1:3']) === 'todo,todo,waiting', st(S, ['L1:1', 'L1:2', 'L1:3']));
      await saw.close();
    }
    { // ---- E: Replaced list — old list with WAITING lines → "Make new list from this" → old archived
      const S = F.makeServer(F.v2Row()); F.seedList(S, 'L1', { name: 'House 1' });
      const saw = await F.dev(browser, S, 'saw');
      await partial(saw.page, S, 'L1');
      const off = await F.dev(browser, S, 'office');
      const nid = await off.page.evaluate(async () => { window.confirm = () => true; window.prompt = () => 'Ann'; const l = lsList('L1'); const rows = lsEditRows('L1');
        try { const n = await lsSaveManual({ wo: 'WO-1', name: 'House 1 (new)', pid: l.pid, rows, replaces: { id: 'L1', name: 'House 1' } }, 'Ann'); return n && n.id; } catch (e) { return 'ERR ' + e.message; } });
      await F.send(off.page); await F.sleep(300); await poll(saw.page);
      rec('E1 replacement saved, old list archived', !/^ERR/.test(String(nid)) && D.find(S.db, 'lists', 'L1').archived === true, String(nid) + ' archived=' + D.find(S.db, 'lists', 'L1').archived);
      const wt = await tab(saw.page, 'wait'), td = await tab(saw.page, 'todo');
      rec('E2 the old list\'s parked lines leave WAITING (old list archived)', !/House 1\b(?! \(new\))/.test(wt.replace(/House 1 \(new\)/g, '')), wt.slice(0, 300));
      rec('E3 the new list is on TO DO with every line to cut', /House 1 \(new\)/.test(td) && S.db.t.list_lines.filter(x => x.list_id === nid && x.kind === 'saw').every(x => x.status === 'todo'), td.slice(0, 300));
      const cnt = await saw.page.evaluate(() => allHolds(['saw'], 'hold').length);
      rec('E4 no stale waiting count from the archived list', cnt === 0, String(cnt));
      rec('E5 no page errors', !(S.errors || []).length, (S.errors || []).join(' | '));
      await off.close(); await saw.close();
    }
    { // ---- F: Snag list (deliver-by date, no job) — the feature applies; the snag flow is unchanged
      const S = F.makeServer(F.v2Row()); F.seedList(S, 'SN', { wos: [], name: 'Snag 1', list: { list_type: 'snag', deliver_by: '2026-10-22', sent_at: '2026-10-20T08:00:00Z' } });
      const saw = await F.dev(browser, S, 'saw');
      const w0 = await why(saw.page, 'SN', 'saw'); const td0 = await tab(saw.page, 'todo');
      rec('F0 snag list on the saw TO DO (snag)', w0 === 'snag' && /Snag 1/.test(td0), w0 + ' ' + td0.slice(0, 200));
      const r = await partial(saw.page, S, 'SN');
      rec('F1 snag: Cut complete with 2 unticked → preview + WAITING', /2 lines not cut/.test(r.b || '') && st(S, ['SN:1', 'SN:2', 'SN:3']) === 'cut,waiting,waiting', r.b + ' ' + st(S, ['SN:1', 'SN:2', 'SN:3']));
      const w1 = await why(saw.page, 'SN', 'saw'), wt = await tab(saw.page, 'wait'), dn = await tab(saw.page, 'done');
      rec('F2 snag stays a snag list (own flow), on WAITING + DONE with the count', w1 === 'snag' && /Snag 1/.test(wt) && /⏸ 2 lines waiting/.test(dn), w1 + ' | ' + dn.slice(0, 200));
      await undo(saw.page, 'SN'); await F.sleep(150); await F.send(saw.page);
      rec('F3 snag: Undo → all back to todo', st(S, ['SN:1', 'SN:2', 'SN:3']) === 'todo,todo,todo', st(S, ['SN:1', 'SN:2', 'SN:3']));
      rec('F4 no page errors', !(S.errors || []).length, (S.errors || []).join(' | '));
      await saw.close();
    }
    { // ---- G: saw + stores at once on the same list (both partial, both sent together)
      const S = F.makeServer(F.v2Row()); F.seedList(S, 'L1', { lines: [['saw', 'Side', '2', 720, 560, 'MFC White', '', ''], ['saw', 'Top', '1', 1200, 560, 'MFC White', '', ''], ['fit', 'Hinge', '8', null, null, 'Blum hinge', '', ''], ['fit', 'Handle', '4', null, null, 'Bar handle', '', '']] });
      const saw = await F.dev(browser, S, 'saw'), sto = await F.dev(browser, S, 'stores');
      await tick(saw.page, 'L1', 'L1:1', 'saw'); await tick(sto.page, 'L1', 'L1:3', 'fit');
      await done(saw.page, 'L1'); await done(sto.page, 'L1');
      const bs = await box(saw.page), bt = await box(sto.page);
      rec('G1 both boxes say 1 line (saw: not cut, stores: not picked)', /1 line not cut/.test(bs || '') && /1 line not picked/.test(bt || ''), bs + ' | ' + bt);
      await tap(saw.page, 'ok'); await tap(sto.page, 'ok'); await F.sleep(150);
      await Promise.all([F.send(saw.page), F.send(sto.page)]);
      await poll(saw.page); await poll(sto.page);
      const d = D.find(S.db, 'lists', 'L1');
      rec('G2 database: both sides signed off; Top + Handle waiting; Side cut; Hinge got-out', !!d.saw_done_at && !!d.fit_done_at && st(S, ['L1:1', 'L1:2', 'L1:3', 'L1:4']) === 'cut,waiting,got-out,waiting', st(S, ['L1:1', 'L1:2', 'L1:3', 'L1:4']));
      const a = [await autoK(saw.page, 'L1', 'saw'), await autoK(saw.page, 'L1', 'fit'), await autoK(sto.page, 'L1', 'saw'), await autoK(sto.page, 'L1', 'fit')].join(' / ');
      rec('G3 each side labels only its own line, on both screens', a === 'L1:2 / L1:4 / L1:2 / L1:4', a);
      await undo(sto.page, 'L1'); await F.sleep(150); await F.send(sto.page); await poll(saw.page);
      rec('G4 Stores Undo un-parks Handle only; the saw side is untouched', st(S, ['L1:1', 'L1:2', 'L1:3', 'L1:4']) === 'cut,waiting,todo,todo' && !!D.find(S.db, 'lists', 'L1').saw_done_at, st(S, ['L1:1', 'L1:2', 'L1:3', 'L1:4']));
      await saw.close(); await sto.close();
    }
    { // ---- H: an OLD screen (main 50bba85, before this PR) opening lists with sign-off WAITING lines
      if (!OLD) rec('H0 main 50bba85 index.html readable from git', false);
      else {
        const S = F.makeServer(F.v2Row()); F.seedList(S, 'L1'); F.seedList(S, 'LH', { wos: [], name: 'Hand list', list: { sent_at: '2026-10-20T08:00:00Z', locked: true } });
        const saw = await F.dev(browser, S, 'saw');
        await partial(saw.page, S, 'L1');
        // hand list (no job): sign off saw + stores, saw parks 2
        await saw.page.evaluate(() => { const l = lists().find(x => x.id === 'LH'); setRowTick(l, 'LH:1', 'saw', 'Op', true); wlSignOff(l, 'saw', 'Op', true); setRowTick(l, 'LH:4', 'fit', 'Op', true); wlSignOff(l, 'fit', 'Op', true); render(); }); await F.send(saw.page);
        const t = await F.open(browser, S, { now: F.NOW });
        await t.page.route(u => /^https:\/\/wpf\.test\/(\?.*)?$/.test(String(u)), r => r.fulfill({ status: 200, contentType: 'text/html', body: OLD }));
        await t.page.goto('https://wpf.test/?view=office'); await t.page.waitForFunction(() => typeof lsLoad === 'function');
        await t.page.evaluate(async () => { window.confirm = () => true; window.prompt = () => 'Old'; await loadDB(); localStorage.setItem('wpfPin_saw', '9000'); setRole('saw'); localStorage.setItem('wpfOpName', 'Old'); lsReset(); await lsLoad(); render(); });
        await t.page.waitForFunction(() => lists().some(l => l.id === 'L1') && lists().some(l => l.id === 'LH'), null, { timeout: 30000 }).catch(() => {}); await t.page.evaluate(() => render());
        const isOld = await t.page.evaluate(() => typeof wlDoneAsk === 'undefined');
        rec('H1 the old screen really runs main (no wlDoneAsk)', isOld);
        const wt = await tab(t.page, 'wait'), dn = await tab(t.page, 'done');
        rec('H2 old screen: booked list L1 — its 2 waiting lines show on WAITING (no label — expected)', /House L1/.test(wt), wt.slice(0, 300));
        rec('H3 old screen: no internal "⟨keys:" text shown', !KEYS_RE.test(wt + dn), (wt + dn).match(KEYS_RE));
        const oh = await why(t.page, 'LH', 'saw');
        info('H4 old screen: hand list (no job), both sides signed off, 2 saw lines waiting → old listBenchWhy', oh + ' (new screen: ' + await why(saw.page, 'LH', 'saw') + ')');
        rec('H4 [MINOR, old screen only — gone once every screen is reloaded] old screen still shows the hand list\'s waiting lines somewhere on the saw', /Hand list/.test(wt), 'old why=' + oh + ' | waiting tab: ' + wt.slice(0, 300));
        // old screen Undo of L1: old code clears ticks but leaves the parked lines waiting
        await undo(t.page, 'L1'); await F.sleep(150); await F.send(t.page);
        info('H5 old-screen Undo of a sign-off that parked lines', st(S, ['L1:1', 'L1:2', 'L1:3']) + ' (new-screen Undo would give todo,todo,todo)');
        await poll(saw.page);
        const a = await autoK(saw.page, 'L1', 'saw'), td = await tab(saw.page, 'todo'), wt2 = await tab(saw.page, 'wait');
        rec('H6 after old-screen Undo, the new screen still shows the list on TO DO and the 2 lines on WAITING as ordinary waits (nothing lost)', /House L1/.test(td) && /House L1/.test(wt2) && a === '', 'auto=' + a + ' | ' + st(S, ['L1:1', 'L1:2', 'L1:3']));
        await t.close(); await saw.close();
      }
    }
    { // ---- I: phone 390 px — the boxes and the DONE row fit, buttons reachable
      const S = F.makeServer(F.v2Row()); F.seedList(S, 'L1', { name: 'House O\'Grady <b>x</b> 🏠 with a very very long name that goes on and on', lines: [['saw', 'Side panel with a very long name indeed '.repeat(3), '2', 720, 560, 'MFC White '.repeat(4), '', ''], ['saw', 'Top', '1', 1200, 560, 'MFC White', '', ''], ['saw', 'Back', '1', 2000, 600, 'MFC Oak', '', ''], ['fit', 'Hinge', '8', null, null, 'Blum hinge', '', '']] });
      const saw = await F.dev(browser, S, 'saw', { viewport: { width: 390, height: 780 } });
      await tick(saw.page, 'L1', 'L1:3'); await done(saw.page, 'L1');
      const g = await saw.page.evaluate(() => { const o = document.querySelector('.wd-ovl .pod-in'); const ok = document.querySelector('#wd-ok'), no = document.querySelector('#wd-no'); const r = o.getBoundingClientRect(), a = ok.getBoundingClientRect(), b = no.getBoundingClientRect();
        return { w: Math.round(r.width), l: Math.round(r.left), rt: Math.round(r.right), ok: [Math.round(a.left), Math.round(a.right), Math.round(a.bottom)], no: [Math.round(b.left), Math.round(b.right)], sw: document.documentElement.scrollWidth, ih: innerHeight }; });
      rec('I1 390 px: preview box inside the screen, Confirm / Go back fully visible', g.l >= 0 && g.rt <= 390 && g.ok[1] <= 390 && g.no[0] >= 0 && g.ok[2] <= g.ih, JSON.stringify(g));
      const html = await saw.page.evaluate(() => document.querySelector('.wd-ovl').innerHTML);
      rec('I2 names are escaped in the box (no <b> injected from a part name)', !/<b>x<\/b>/.test(html));
      await tap(saw.page, 'ok'); await F.sleep(150); await F.send(saw.page);
      await tab(saw.page, 'done');
      const g2 = await saw.page.evaluate(() => { const b = document.querySelector('.wd-nw'), u = document.querySelector('[data-wlundo]'); const r = b && b.getBoundingClientRect(), q = u && u.getBoundingClientRect(); return { b: r ? [Math.round(r.left), Math.round(r.right)] : null, u: q ? [Math.round(q.left), Math.round(q.right)] : null, sw: document.documentElement.scrollWidth }; });
      rec('I3 390 px DONE row: "lines waiting" badge and Undo inside the screen, no sideways scroll', g2.b && g2.u && g2.b[1] <= 390 && g2.u[1] <= 390 && g2.sw <= 392, JSON.stringify(g2));
      await saw.close();
    }
    { // ---- I4: phone 390 x 700, 40 lines not ticked — the list scrolls inside the box, Confirm / Go back stay on screen
      const S = F.makeServer(F.v2Row()); const many = []; for (let i = 0; i < 41; i++) many.push(['saw', 'Part ' + i + ' long name to wrap a bit', '1', 700 + i, 500, 'MFC White', '', '']);
      F.seedList(S, 'L1', { lines: many });
      const saw = await F.dev(browser, S, 'saw', { viewport: { width: 390, height: 700 } });
      await tick(saw.page, 'L1', 'L1:1'); await done(saw.page, 'L1');
      const g = await saw.page.evaluate(() => { const ok = document.querySelector('#wd-ok'), no = document.querySelector('#wd-no'); if (!ok) return null; const a = ok.getBoundingClientRect(), b = no.getBoundingClientRect(); return { ok: [Math.round(a.top), Math.round(a.bottom), Math.round(a.right)], no: [Math.round(b.top), Math.round(b.left)], ih: innerHeight, txt: document.querySelector('.wd-ovl').innerText.slice(0, 60) }; });
      rec('I4 390x700, 40 unticked lines: Confirm and Go back visible without scrolling the page', g && g.ok[0] >= 0 && g.ok[1] <= g.ih && g.ok[2] <= 390 && g.no[1] >= 0, JSON.stringify(g));
      await saw.close();
    }
    { // ---- J: sequence number badge still on the saw / stores sheets of a list with WAITING lines (same as main).
      // Sequence fixture (tests/seq/fixs.js): project P1 linked to the customer, WO-1 matched at #1, WO-1 booked on a van.
      const X = require('../seq/fixs.js');
      const row = X.v2Row(); row.orders.forEach(bookDue);
      const S = X.makeServer(row, { lines: [['saw', 'Side', '2', 720, 560, 'MFC White', '', ''], ['saw', 'Side', '2', 720, 560, 'MFC White', '', ''], ['saw', 'Top', '1', 1200, 560, 'MFC White', '', ''], ['fit', 'Hinge', '8', null, null, 'Blum hinge', '', '']] }); X.seqRow(S, 'Q1', 'P1', { wo: 'WO-1', state: 'matched', pos: 1 }); X.seqRow(S, 'Q2', 'P1', { wo: 'WO-2', state: 'matched', pos: 2 });
      const pills = p => p.evaluate(() => { const r = { n: seqNoOf('WO-1') ? seqNoOf('WO-1').n : null }; for (const t of ['todo', 'wait', 'done']) { wlShowHold = t === 'wait'; wlShowDone = t === 'done'; render(); r[t] = [...document.querySelectorAll('.wl .seq-no')].map(e => e.textContent).join() || '-'; } wlShowHold = false; wlShowDone = false; render(); return r; });
      const saw = await X.dev(browser, S, 'saw');
      const p0 = await pills(saw.page);
      rec('J1 before sign-off: WO-1 is #1 and the TO DO card shows the pill', p0.n === 1 && /#1/.test(p0.todo) && (await why(saw.page, 'L1', 'saw')) === 'booked', JSON.stringify(p0));
      await saw.page.evaluate(() => { const l = lists().find(x => x.id === 'L1'), t = tickableRows(l, 'saw'); setRowTick(l, rowKey(t[0]), 'saw', 'Op', true); render(); }); await X.F3.send(saw.page);
      await done(saw.page, 'L1'); const bx = await box(saw.page); await tap(saw.page, 'ok'); await F.sleep(200); await X.F3.send(saw.page);
      const p1 = await pills(saw.page);
      info('J2 after Cut complete with WAITING lines — pills per tab (PR)', JSON.stringify(p1) + ' | box: ' + String(bx).slice(0, 80));
      rec('J2 the sign-off parked 2 lines and the WAITING tab shows the list', /2 lines not cut/.test(String(bx)) && (await tab(saw.page, 'wait')).includes('House 1'), String(bx).slice(0, 120));
      if (OLD) { // same data on main
        const t = await X.dev(browser, S, 'saw');
        await t.page.route(u => /^https:\/\/wpf\.test\/(\?.*)?$/.test(String(u)), r => r.fulfill({ status: 200, contentType: 'text/html', body: OLD }));
        await t.page.goto('https://wpf.test/?view=office'); await t.page.waitForFunction(() => typeof lsLoad === 'function');
        await t.page.evaluate(async () => { window.confirm = () => true; window.prompt = () => 'Old'; await loadDB(); localStorage.setItem('wpfPin_saw', '9000'); setRole('saw'); localStorage.setItem('wpfOpName', 'Old'); lsReset(); await lsLoad(); render(); });
        await F.sleep(500);
        const p2 = await pills(t.page);
        rec('J3 sequence pills on TO DO / WAITING / DONE are the same as main shows for the same list', JSON.stringify(p2) === JSON.stringify(p1), 'main ' + JSON.stringify(p2) + ' | PR ' + JSON.stringify(p1));
        await t.close();
      }
      await saw.close();
    }
    { // ---- K: double tap Cut complete + a second sign-off queued offline before the first is sent (labels kept)
      const S = F.makeServer(F.v2Row()); F.seedList(S, 'L1');
      const saw = await F.dev(browser, S, 'saw');
      S.offline = true;
      await tick(saw.page, 'L1', 'L1:1');
      await done(saw.page, 'L1'); await done(saw.page, 'L1');
      const n = await saw.page.evaluate(() => document.querySelectorAll('.wd-ovl').length);
      rec('K1 double tap → one box', n === 1, String(n));
      await tap(saw.page, 'ok'); await F.sleep(150);
      const tdOff = await tab(saw.page, 'done');
      rec('K2 offline: DONE shows the count at once', /⏸ 2 lines waiting/.test(tdOff), tdOff.slice(0, 200));
      S.offline = false; await F.send(saw.page);
      rec('K3 back online: saved as expected', st(S, ['L1:1', 'L1:2', 'L1:3']) === 'cut,waiting,waiting' && !!D.find(S.db, 'lists', 'L1').saw_done_at, st(S, ['L1:1', 'L1:2', 'L1:3']));
      await saw.close();
    }
  } catch (e) { rec('crashed: ' + (e && e.stack || e), false); }
  await browser.close();
  const f = res.filter(x => !x).length;
  console.log(`\n${res.length - f} passed, ${f} failed`);
  process.exit(f ? 1 : 0);
})().catch(e => { console.error(e); process.exit(2); });
