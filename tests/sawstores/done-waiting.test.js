// Garry 3 Dec: Cut complete / Fittings picked with lines not ticked → the unticked lines go to ⏸ WAITING as a reminder.
// Real clicks on the Saw / Stores screens. v2 (lists switch on, fake tables) and v1 (old store). Fake Supabase only.
// Run: node tests/sawstores/done-waiting.test.js
const F0 = require('../stage3/fix3.js');
// Jobs booked on a van on their due date (as tests/sawstores/book-due.js on feature/saw-stores-scheduled): harmless today, and
// keeps this test working once Saw / Stores show booked work only. Dates unchanged.
const bookDue = o => { const d = new Date(String(o.dueDate).slice(0, 10) + 'T12:00:00'), i = (d.getDay() + 6) % 7; if (i > 5) return o; const m = new Date(d); m.setDate(d.getDate() - i);
  return Object.assign(o, { delv: true, delVeh: 'VOLVO', delDay: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][i], delWk: m.getFullYear() + '-' + String(m.getMonth() + 1).padStart(2, '0') + '-' + String(m.getDate()).padStart(2, '0') }); };
const F = Object.assign({}, F0, { v2Row: x => { const r = F0.v2Row(x); r.orders.forEach(bookDue); return r; } });
const S1 = require('../stage1/srv');
const { H, D } = F;
const res = []; const rec = (n, ok, d) => { res.push(ok); console.log((ok ? 'PASS ' : 'FAIL ') + n + (d ? '  -> ' + d : '')); };
const L = F.line;
const st = (S, ids) => ids.map(id => L(S, id).status).join();
const done = (p, id) => p.evaluate(id => { const b = document.querySelector('[data-wldone="' + id + '"]'); if (!b) return 'missing'; b.click(); return 'ok'; }, id);
const box = p => p.evaluate(() => { const o = document.querySelector('.wd-ovl'); return o ? { t: o.innerText.replace(/\s+/g, ' '), h: o.innerHTML, ok: !!o.querySelector('#wd-ok'), no: !!o.querySelector('#wd-no') } : null; });
const tap = (p, w) => p.evaluate(w => { const b = document.querySelector('.wd-ovl #wd-' + w); if (!b) return 'missing'; b.click(); return 'ok'; }, w);
const waitTab = p => p.evaluate(() => { wlShowHold = true; wlShowDone = false; render(); const t = document.querySelector('.wl').innerText.replace(/\s+/g, ' '); return t; });
const doneTab = p => p.evaluate(() => { wlShowDone = true; wlShowHold = false; render(); return document.querySelector('.wl').innerText.replace(/\s+/g, ' '); });
const todoTab = p => p.evaluate(() => { wlShowDone = false; wlShowHold = false; render(); return document.querySelector('.wl').innerText.replace(/\s+/g, ' '); });
const poll = p => p.evaluate(async () => { await lsPoll(); render(); });
(async () => {
  const browser = await H.chromium.launch();
  { // ---- v2: all ticked / none ticked Yes-No / some ticked Go back-Confirm / WAITING reason / DONE count / release / Undo
    const S = F.makeServer(F.v2Row()); F.seedList(S, 'L1');
    const saw = await F.dev(browser, S, 'saw');
    // none ticked → question; No = nothing changes
    rec('none ticked: Cut complete clicked', (await done(saw.page, 'L1')) === 'ok');
    let b = await box(saw.page);
    rec('none ticked: "No lines are ticked. Is everything cut?" with Yes / No', b && /No lines are ticked\. Is everything cut\?/.test(b.t) && b.ok && b.no, b && b.t);
    await tap(saw.page, 'no'); await F.send(saw.page);
    rec('No: box gone, nothing changed (no queue, lines todo, list not signed off)', !(await box(saw.page)) && (await F.qlen(saw.page)) === 0 && st(S, ['L1:1', 'L1:2', 'L1:3']) === 'todo,todo,todo' && !D.find(S.db, 'lists', 'L1').saw_done_at);
    // some ticked → preview; Go back = nothing changes
    await F.tapRow(saw.page, 'data-rt', 'L1:1'); await F.send(saw.page);
    await done(saw.page, 'L1'); b = await box(saw.page);
    rec('some ticked: preview "2 lines not cut will go to ⏸ WAITING" listing Side ×2 720 × 560 MFC White and Top ×1', b && /2 lines not cut will go to ⏸ WAITING/.test(b.t) && /Side ×2 · 720 × 560 · MFC White/.test(b.t) && /Top ×1 · 1200 × 560/.test(b.t) && (b.t.match(/Side ×2/g) || []).length === 1, b && b.t);
    await tap(saw.page, 'no'); await F.send(saw.page);
    rec('Go back: nothing changed', !(await box(saw.page)) && st(S, ['L1:1', 'L1:2', 'L1:3']) === 'cut,todo,todo' && !D.find(S.db, 'lists', 'L1').saw_done_at);
    await done(saw.page, 'L1'); await tap(saw.page, 'ok'); await F.sleep(100);
    const q = await saw.page.evaluate(() => LQ.q.map(e => e.t + ':' + (e.status || e.mode)).join());
    rec('Confirm: queue = holds first, then the sign-off', q === 'line:waiting,line:waiting,done:saw', q);
    await F.send(saw.page);
    const l1 = D.find(S.db, 'lists', 'L1');
    rec('Confirm: ticked line stays cut, unticked lines WAITING, list signed off by the name given, history says why', st(S, ['L1:1', 'L1:2', 'L1:3']) === 'cut,waiting,waiting' && l1.saw_done_by === 'Tester' && l1.log.some(x => x.what === 'Cut complete' && /^2 lines not cut/.test(x.why || '')), st(S, ['L1:1', 'L1:2', 'L1:3']) + ' ' + JSON.stringify(l1.log.slice(-1)));
    let w = await waitTab(saw.page);
    rec('WAITING tab: both lines with "not cut at Cut complete"', (w.match(/not cut at Cut complete/g) || []).length === 2 && /WAITING — 2/.test(w), w.slice(0, 400));
    let d = await doneTab(saw.page);
    rec('DONE tab: House L1 with "⏸ 2 lines waiting"', /House L1/.test(d) && /⏸ 2 lines waiting/.test(d), d.slice(0, 300));
    const off = await F.dev(browser, S, 'office');
    const bd = await off.page.evaluate(() => ({ saw: woReady('WO-1').saw, n: allHolds(['saw'], 'hold').length }));
    rec('board / office: saw side "hold", 2 waiting', bd.saw === 'hold' && bd.n === 2, JSON.stringify(bd));
    const ow = await off.page.evaluate(() => holdBookHTML(['saw','fit']));
    rec('another screen (office) also shows the reason', (ow.match(/not cut at Cut complete/g) || []).length === 2);
    // release one → back on TO DO → tick → done; the other keeps its reason
    await saw.page.evaluate(() => { wlShowHold = true; render(); [...document.querySelectorAll('[data-rel1]')].find(b => b.dataset.rel1 === 'L1|L1:3').click(); }); await F.send(saw.page);
    let t = await todoTab(saw.page);
    rec('Release: Top is back on TO DO as released work', /MATERIAL HAS ARRIVED/.test(t) && L(S, 'L1:3').status === 'todo' && !!L(S, 'L1:3').released_at, t.slice(0, 300));
    await F.tapRow(saw.page, 'data-rt', 'L1:3'); await F.send(saw.page);
    w = await waitTab(saw.page);
    rec('tick it → cut, list done again; the other line still waiting with its reason', L(S, 'L1:3').status === 'cut' && !!D.find(S.db, 'lists', 'L1').saw_done_at && (w.match(/not cut at Cut complete/g) || []).length === 1, w.slice(0, 300));
    // Undo: list back on TO DO, auto-parked line plain unticked
    await saw.page.evaluate(() => { wlShowDone = true; wlShowHold = false; render(); document.querySelector('[data-wlundo="L1"]').click(); }); await F.send(saw.page);
    t = await todoTab(saw.page);
    rec('Undo: sign-off cleared, every saw line plain todo (the waiting one too), list on TO DO', !D.find(S.db, 'lists', 'L1').saw_done_at && st(S, ['L1:1', 'L1:2', 'L1:3']) === 'todo,todo,todo' && !!(await saw.page.evaluate(() => document.querySelector('[data-wldone="L1"]'))), st(S, ['L1:1', 'L1:2', 'L1:3']));
    // all ticked → no box, signed off straight away (ticks set without the last-tick auto sign-off)
    await saw.page.evaluate(() => { const l = lists().find(x => x.id === 'L1'); tickableRows(l, 'saw').forEach(r => setRowTick(l, rowKey(r), 'saw', 'Op', true)); render(); });
    await done(saw.page, 'L1');
    rec('all ticked: no box, signed off as before', !(await box(saw.page)));
    await F.send(saw.page);
    rec('all ticked: list signed off, nothing waiting', !!D.find(S.db, 'lists', 'L1').saw_done_at && st(S, ['L1:1', 'L1:2', 'L1:3']) === 'cut,cut,cut');
    // none ticked → Yes = today's behaviour
    await saw.page.evaluate(() => { wlShowDone = true; render(); document.querySelector('[data-wlundo="L1"]').click(); }); await F.send(saw.page); await todoTab(saw.page);
    await done(saw.page, 'L1'); await tap(saw.page, 'ok'); await F.send(saw.page);
    rec('none ticked, Yes: every line cut and signed off (today\'s behaviour)', !!D.find(S.db, 'lists', 'L1').saw_done_at && st(S, ['L1:1', 'L1:2', 'L1:3']) === 'cut,cut,cut' && !(await box(saw.page)));
    rec('no page errors', !(S.errors || []).length, (S.errors || []).join(' | '));
    await saw.close(); await off.close();
  }
  { // ---- v2: a "material not in" line (same name, just before) stays as it is; only the auto-parked one goes back on Undo
    const S = F.makeServer(F.v2Row()); F.seedList(S, 'L1');
    const saw = await F.dev(browser, S, 'saw');
    await saw.page.evaluate(() => { window.prompt = () => 'Op'; });
    await F.tapRow(saw.page, 'data-rna', 'L1:3'); await F.tapRow(saw.page, 'data-rt', 'L1:1'); await F.send(saw.page);
    await done(saw.page, 'L1'); const b = await box(saw.page);
    rec('already-waiting line not counted: preview shows 1 line (Side), not Top', b && /1 line not cut/.test(b.t) && !/Top/.test(b.t), b && b.t);
    await tap(saw.page, 'ok'); await F.send(saw.page);
    const w = await waitTab(saw.page);
    rec('WAITING: Side "not cut at Cut complete"; Top (material not in) without that reason', st(S, ['L1:2', 'L1:3']) === 'waiting,waiting' && (w.match(/not cut at Cut complete/g) || []).length === 1 && /Side ×2[^]*not cut at Cut complete/.test(w.split('Top')[0] + w.split('Top')[1]), w.slice(0, 400));
    const k = await saw.page.evaluate(() => [...wlAutoKeys(lists().find(l => l.id === 'L1'), 'saw')].join());
    rec('only L1:2 counts as parked at sign-off', k === 'L1:2', k);
    await saw.page.evaluate(() => { wlShowDone = true; wlShowHold = false; render(); document.querySelector('[data-wlundo="L1"]').click(); }); await F.send(saw.page);
    rec('Undo: Side back to plain todo; Top still waiting on material (as today)', st(S, ['L1:1', 'L1:2', 'L1:3']) === 'todo,todo,waiting', st(S, ['L1:1', 'L1:2', 'L1:3']));
    rec('no page errors', !(S.errors || []).length, (S.errors || []).join(' | '));
    await saw.close();
  }
  { // ---- v2 (3 Dec, round 2): released lines only — the question counts only them, Yes marks only them
    const S = F.makeServer(F.v2Row()); F.seedList(S, 'L1', { lines: [['saw', 'Back', '1', 2000, 600, 'MFC Oak'], ['saw', 'Side', '2', 720, 560, 'MFC White'], ['saw', 'Top', '1', 1200, 560, 'MFC White'], ['saw', 'Plinth', '1', 2000, 100, 'MFC White']] });
    const saw = await F.dev(browser, S, 'saw');
    await F.tapRow(saw.page, 'data-rt', 'L1:1'); await F.tapRow(saw.page, 'data-rna', 'L1:4'); await F.send(saw.page);
    await done(saw.page, 'L1'); await tap(saw.page, 'ok'); await F.send(saw.page); // Side + Top parked at sign-off, Plinth = material not in
    await saw.page.evaluate(() => { wlShowHold = true; render(); [...document.querySelectorAll('[data-rel1]')].filter(b => /L1:[23]$/.test(b.dataset.rel1)).forEach(b => b.click()); }); await F.send(saw.page);
    await todoTab(saw.page); await done(saw.page, 'L1'); const b = await box(saw.page);
    rec('released only, none ticked: "None of the 2 released lines is ticked. Are they cut?" listing Side and Top only', b && /None of the 2 released lines is ticked\. Are they cut\?/.test(b.t) && /Side ×2/.test(b.t) && /Top ×1/.test(b.t) && !/Plinth|Back/.test(b.t), b && b.t);
    await tap(saw.page, 'ok'); await F.send(saw.page);
    rec('Yes: only Side and Top marked cut; Plinth still waiting on material', st(S, ['L1:1', 'L1:2', 'L1:3', 'L1:4']) === 'cut,cut,cut,waiting', st(S, ['L1:1', 'L1:2', 'L1:3', 'L1:4']));
    rec('released only: no page errors', !(S.errors || []).length, (S.errors || []).join(' | '));
    await saw.close();
  }
  { // ---- v2 (round 2): the exact record — unreadable = ordinary hold; a second queued sign-off keeps the first one's lines
    const S = F.makeServer(F.v2Row()); F.seedList(S, 'L1');
    const saw = await F.dev(browser, S, 'saw');
    const k = await saw.page.evaluate(() => [wlKeysOf('2 lines not cut ⟨keys:["a","b"]⟩'), wlKeysOf('2 lines not cut ⟨keys:[a,b⟩'), wlKeysOf('2 lines not cut'), wlKeysOf(null)].map(x => JSON.stringify(x)).join(' '));
    rec('record read back exactly; broken or missing → nothing', k === '["a","b"] null null null', k);
    S.offline = true;
    await F.tapRow(saw.page, 'data-rt', 'L1:1');
    await done(saw.page, 'L1'); await tap(saw.page, 'ok'); await F.sleep(100);
    await saw.page.evaluate(() => markListDone(['L1'], 'saw', 'Op')); // e.g. a later sign-off on this device before the signal is back
    const q = await saw.page.evaluate(() => LQ.q.filter(e => e.t === 'done').map(e => e.why).join(' | '));
    rec('a second sign-off queued here keeps the lines the first parked', (q.match(/⟨keys:/g) || []).length === 1 && /L1:2/.test(q) && /L1:3/.test(q), q);
    S.offline = false; await F.send(saw.page); await poll(saw.page);
    const a = await saw.page.evaluate(() => [...wlAutoKeys(lists().find(l => l.id === 'L1'), 'saw')].sort().join());
    rec('after sending: both lines read as parked at sign-off', a === 'L1:2,L1:3', a);
    // the history note made unreadable (e.g. edited elsewhere) → ordinary holds: no label, Undo leaves them waiting
    D.find(S.db, 'lists', 'L1').log.forEach(x => { if (x.what === 'Cut complete') x.why = '2 lines not cut ⟨keys:[broken⟩'; });
    await poll(saw.page); await saw.page.evaluate(async () => { lsReset(); await lsLoad(); render(); });
    const w = await waitTab(saw.page);
    rec('unreadable record: no "not cut at Cut complete" label', !/not cut at Cut complete/.test(w), w.slice(0, 200));
    await saw.page.evaluate(() => { wlShowDone = true; wlShowHold = false; render(); document.querySelector('[data-wlundo="L1"]').click(); }); await F.send(saw.page);
    rec('unreadable record: Undo leaves both lines waiting (safe side)', st(S, ['L1:2', 'L1:3']) === 'waiting,waiting', st(S, ['L1:1', 'L1:2', 'L1:3']));
    await saw.close();
  }
  { // ---- v2 stores side: Fittings picked
    const S = F.makeServer(F.v2Row()); F.seedList(S, 'L1', { lines: [['fit', 'Hinge', '8', null, null, 'Blum hinge'], ['fit', 'Handle', '4', null, null, 'Bar 128'], ['fit', 'Leg', '6', null, null, 'Plastic'], ['saw', 'Side', '2', 720, 560, 'MFC White']] });
    const sto = await F.dev(browser, S, 'stores');
    await F.tapRow(sto.page, 'data-rt', 'L1:1'); await F.send(sto.page);
    await done(sto.page, 'L1'); const b = await box(sto.page);
    rec('stores: "2 lines not picked will go to ⏸ WAITING" (Handle, Leg)', b && /2 lines not picked will go to ⏸ WAITING/.test(b.t) && /Handle ×4/.test(b.t) && /Leg ×6/.test(b.t), b && b.t);
    await tap(sto.page, 'ok'); await F.send(sto.page);
    rec('stores: Hinge got out, Handle + Leg waiting, Fittings picked signed off', st(S, ['L1:1', 'L1:2', 'L1:3']) === 'got-out,waiting,waiting' && !!D.find(S.db, 'lists', 'L1').fit_done_at && !D.find(S.db, 'lists', 'L1').saw_done_at);
    const w = await waitTab(sto.page);
    rec('stores WAITING: "not picked at Fittings picked"', (w.match(/not picked at Fittings picked/g) || []).length === 2, w.slice(0, 300));
    await sto.page.evaluate(() => { wlShowDone = false; wlShowHold = false; render(); });
    rec('stores: no page errors', !(S.errors || []).length, (S.errors || []).join(' | '));
    await sto.close();
  }
  { // ---- v2 combined view: L1 part ticked, L2 none ticked → question for L2, then preview for L1
    const S = F.makeServer(F.v2Row()); F.seedList(S, 'L1', { name: 'House 1' }); F.seedList(S, 'L2', { name: 'House 2', wos: ['WO-2'] });
    const saw = await F.dev(browser, S, 'saw');
    await F.tapRow(saw.page, 'data-rt', 'L1:1'); await F.send(saw.page);
    await saw.page.evaluate(() => { document.querySelector('[data-wlsel="L1"]').click(); document.querySelector('[data-wlsel="L2"]').click(); document.getElementById('wl-comb').click(); document.getElementById('cmb-done').click(); });
    let b = await box(saw.page);
    rec('combined: question names House 2 only', b && /No lines are ticked on House 2\. Is everything cut\?/.test(b.t), b && b.t);
    await tap(saw.page, 'ok'); b = await box(saw.page);
    rec('combined: then preview with House 1\'s 2 unticked lines under its name', b && /2 lines not cut/.test(b.t) && /House 1/.test(b.t) && !/House 2/.test(b.t), b && b.t);
    await tap(saw.page, 'ok'); await F.send(saw.page);
    rec('combined Confirm: House 1 two waiting, House 2 all cut, both signed off, combined window closed', st(S, ['L1:1', 'L1:2', 'L1:3', 'L2:1', 'L2:2', 'L2:3']) === 'cut,waiting,waiting,cut,cut,cut' && !!D.find(S.db, 'lists', 'L1').saw_done_at && !!D.find(S.db, 'lists', 'L2').saw_done_at && !(await saw.page.evaluate(() => document.getElementById('cmb-done'))), st(S, ['L1:1', 'L1:2', 'L1:3', 'L2:1', 'L2:2', 'L2:3']));
    // combined, question answered No → nothing
    const S2 = F.makeServer(F.v2Row()); F.seedList(S2, 'L1', { name: 'House 1' }); F.seedList(S2, 'L2', { name: 'House 2', wos: ['WO-2'] });
    const s2 = await F.dev(browser, S2, 'saw');
    await s2.page.evaluate(() => { document.querySelector('[data-wlsel="L1"]').click(); document.querySelector('[data-wlsel="L2"]').click(); document.getElementById('wl-comb').click(); document.getElementById('cmb-done').click(); });
    b = await box(s2.page);
    rec('combined, none ticked anywhere: one question naming both houses', b && /No lines are ticked on House 1, House 2/.test(b.t), b && b.t);
    await tap(s2.page, 'no'); await F.send(s2.page);
    rec('combined No: nothing changed, combined window still open', !D.find(S2.db, 'lists', 'L1').saw_done_at && st(S2, ['L1:1', 'L2:1']) === 'todo,todo' && !!(await s2.page.evaluate(() => document.getElementById('cmb-done'))));
    rec('combined: no page errors', !(S.errors || []).length && !(S2.errors || []).length);
    await saw.close(); await s2.close();
  }
  { // ---- v2 offline then online; names with HTML
    const S = F.makeServer(F.v2Row()); F.seedList(S, 'L1', { name: '<img src=x onerror=window.__x=1>House', lines: [['saw', '<b>Side</b><img src=x onerror=window.__x=2>', '2', 720, 560, 'MFC <i>White</i>'], ['saw', 'Top', '1', 1200, 560, 'MFC White']] });
    const saw = await F.dev(browser, S, 'saw');
    await F.tapRow(saw.page, 'data-rt', 'L1:2'); await F.send(saw.page);
    S.offline = true;
    await saw.page.evaluate(() => { window.prompt = () => '<img src=x onerror=window.__x=3>Pat'; });
    await done(saw.page, 'L1'); const b = await box(saw.page);
    rec('HTML in part / material shown as text in the preview', b && b.t.includes('<b>Side</b><img src=x onerror=window.__x=2>') && b.t.includes('MFC <i>White</i>') && !/<img/.test(b.h.replace(/&lt;img/g, '')), b && b.t);
    await tap(saw.page, 'ok'); await F.sleep(200); await F.send(saw.page);
    const off1 = await saw.page.evaluate(() => ({ q: LQ.q.map(e => e.t + ':' + (e.status || e.mode)).join(), t: (wlShowHold = true, render(), document.querySelector('.wl').innerText) }));
    rec('offline: hold + sign-off wait in the queue in order; WAITING already shows it with the reason', off1.q === 'line:waiting,done:saw' && /not cut at Cut complete/.test(off1.t) && L(S, 'L1:1').status === 'todo' && !D.find(S.db, 'lists', 'L1').saw_done_at, JSON.stringify(off1).slice(0, 300));
    S.offline = false; await F.send(saw.page); await poll(saw.page);
    const w = await waitTab(saw.page);
    rec('online: sent in order — line waiting, list signed off by the HTML name (stored as text), reason still shown', L(S, 'L1:1').status === 'waiting' && D.find(S.db, 'lists', 'L1').saw_done_by === '<img src=x onerror=window.__x=3>Pat' && /not cut at Cut complete/.test(w) && w.includes('<img src=x onerror=window.__x=3>Pat'), w.slice(0, 300));
    await doneTab(saw.page);
    rec('no HTML ran anywhere', !(await saw.page.evaluate(() => window.__x)));
    rec('offline: no page errors', !(S.errors || []).length, (S.errors || []).join(' | '));
    await saw.close();
  }
  { // ---- v2 two tablets: B ticks a line while A's preview is open → A's Confirm uses the latest ticks
    const S = F.makeServer(F.v2Row()); F.seedList(S, 'L1');
    const A = await F.dev(browser, S, 'saw'), B = await F.dev(browser, S, 'saw');
    await F.tapRow(A.page, 'data-rt', 'L1:1'); await F.send(A.page);
    await done(A.page, 'L1'); const b = await box(A.page);
    rec('two tablets: A sees 2 unticked lines', b && /2 lines not cut/.test(b.t));
    await poll(B.page); await F.tapRow(B.page, 'data-rt', 'L1:2'); await F.send(B.page);
    await poll(A.page);
    rec('A\'s box is still open after the refresh', !!(await box(A.page)));
    await tap(A.page, 'ok'); await F.send(A.page);
    rec('A Confirm: only Top goes to WAITING; Side ticked by B stays cut (by Op)', st(S, ['L1:1', 'L1:2', 'L1:3']) === 'cut,cut,waiting' && !!D.find(S.db, 'lists', 'L1').saw_done_at, st(S, ['L1:1', 'L1:2', 'L1:3']));
    const w = await waitTab(A.page);
    rec('A WAITING: 1 line with the reason', (w.match(/not cut at Cut complete/g) || []).length === 1, w.slice(0, 200));
    rec('two tablets: no page errors', !(S.errors || []).length, (S.errors || []).join(' | '));
    await A.close(); await B.close();
  }
  { // ---- v2 phone 360px: box fits, buttons ≥ 40px, long list scrolls
    const S = F.makeServer(F.v2Row()); const many = []; for (let i = 0; i < 30; i++) many.push(['saw', 'Panel ' + i, '1', 700, 400, 'MFC White']);
    F.seedList(S, 'L1', { lines: many });
    const ph = await F.dev(browser, S, 'saw', { viewport: { width: 360, height: 740 } });
    await F.tapRow(ph.page, 'data-rt', 'L1:1');
    await done(ph.page, 'L1');
    const m = await ph.page.evaluate(() => { const o = document.querySelector('.wd-ovl .pod-in'), l = o.querySelector('.wd-list'), bs = [...o.querySelectorAll('button')].map(b => b.getBoundingClientRect()); const r = o.getBoundingClientRect(); return { w: r.width, right: r.right, sc: l.scrollHeight > l.clientHeight, bh: Math.min(...bs.map(x => x.height)), bin: bs.every(x => x.right <= 360 && x.left >= 0 && x.bottom <= 740), docW: document.documentElement.scrollWidth }; });
    rec('phone: box inside 360px, buttons ≥ 40px and on screen, 29 lines scroll inside the box', m.right <= 360 && m.bh >= 40 && m.bin && m.sc && m.docW <= 360, JSON.stringify(m));
    await ph.page.screenshot({ path: (process.env.WPF_SHOT_DIR || '/tmp') + '/done-waiting-360.png' }).catch(() => {});
    await ph.close();
  }
  { // ---- v1 (old store): same flow, hold carries why:'unticked'; Undo clears it
    const NOW = '2026-10-21T09:00:00Z';
    const ROWS = [{ k: 'saw', item: 'Side', qty: 4, L: 2400, W: 600, mat: 'MFC White', note: '' }, { k: 'saw', item: 'Top', qty: 4, L: 2400, W: 600, mat: 'MFC White', note: 'ABS' }, { k: 'saw', item: 'Shelf', qty: 2, L: 800, W: 500, mat: 'Oak', note: '' }, { k: 'fit', item: 'Hinge', qty: 10, mat: 'Blum', note: '' }];
    const row = { id: 'main', version: 1, nid: 5, orders: [bookDue(H.order({ wo: 'WO-1', dueDate: '2026-10-22', origDueDate: '2026-10-22' }))], settings: { lists: [{ id: 'L1', wb: 'W1', sheet: 'H1', name: 'House 1', project: 'Proj', saw: 3, fit: 1, wos: ['WO-1'], up: NOW }], listWBs: { W1: { project: 'Proj', sheets: { H1: ROWS } } } } };
    const S = S1.makeServer(row);
    const A = await S1.open(browser, S, { now: NOW, role: 'saw' });
    await A.page.evaluate(() => localStorage.setItem('wpfOpName', 'Op'));
    const ks = await A.page.evaluate(() => listRows(lists()[0]).filter(r => r.k === 'saw').map(rowKey));
    await A.page.evaluate(k => [...document.querySelectorAll('[data-rt]')].find(b => b.dataset.rt === 'L1|' + k).click(), ks[0]);
    await done(A.page, 'L1'); let b = await box(A.page);
    rec('v1: preview "2 lines not cut" (Top, Shelf)', b && /2 lines not cut/.test(b.t) && /Top ×4/.test(b.t) && /Shelf ×2 · 800 × 500 · Oak/.test(b.t), b && b.t);
    await tap(A.page, 'ok');
    const v = await A.page.evaluate(ks => ({ tick: ks.map(k => rowTicked('L1', k)), hold: ks.map(k => (holdsOf('L1')[k] || {}).why || ''), done: !!listDone('L1').saw }), ks);
    rec('v1 Confirm: Side ticked, Top + Shelf held with why "unticked", signed off', v.tick.join() === 'true,false,false' && v.hold.join() === ',unticked,unticked' && v.done, JSON.stringify(v));
    const w = await waitTab(A.page);
    rec('v1 WAITING: reason on both', (w.match(/not cut at Cut complete/g) || []).length === 2, w.slice(0, 300));
    const d = await doneTab(A.page);
    rec('v1 DONE: "⏸ 2 lines waiting"', /⏸ 2 lines waiting/.test(d));
    await A.page.evaluate(async () => { await saveDB(); });
    rec('v1 saved: the record has both holds with why', Object.values((S.row.settings.listHold || {}).L1 || {}).filter(h => h.why === 'unticked').length === 2);
    await A.page.evaluate(() => document.querySelector('[data-wlundo="L1"]').click());
    const u = await A.page.evaluate(ks => ({ tick: ks.map(k => rowTicked('L1', k)), held: ks.map(k => heldRow(lists()[0], k)), done: !!listDone('L1').saw, log: DB.holdLog.slice(-2).map(x => x.act).join() }), ks);
    rec('v1 Undo: not signed off, nothing ticked, nothing waiting (unhold logged)', !u.done && u.tick.every(x => !x) && u.held.every(x => !x) && u.log === 'unhold,unhold', JSON.stringify(u));
    // none ticked → No / Yes
    await todoTab(A.page); await done(A.page, 'L1'); b = await box(A.page);
    rec('v1 none ticked: the question', b && /No lines are ticked\. Is everything cut\?/.test(b.t));
    await tap(A.page, 'ok');
    const y = await A.page.evaluate(ks => ({ tick: ks.map(k => rowTicked('L1', k)), done: !!listDone('L1').saw, n: allHolds(['saw'], 'hold').length }), ks);
    rec('v1 Yes: all ticked, signed off, nothing waiting', y.tick.every(Boolean) && y.done && y.n === 0, JSON.stringify(y));
    // old saved data (a hold with no why) still loads and reads as a plain wait
    const o = await A.page.evaluate(ks => { const l = lists()[0]; DB.listHold = { L1: { [ks[2]]: { m: 'saw', st: 'hold', at: '2026-10-20T10:00:00Z', by: 'Old', item: 'Shelf', mat: 'Oak', qty: 2, L: 800, W: 500 } } }; return [...wlAutoKeys(l, 'saw')].length; }, ks);
    rec('v1 old hold without a reason: not counted as parked at sign-off', o === 0);
    rec('v1: no page errors', !(S.errors || []).length && !(A.server.errors || []).length, JSON.stringify(A.server.errors || []));
    await A.close();
  }
  await browser.close();
  console.log(res.filter(x => !x).length + ' failed of ' + res.length);
  process.exit(res.every(Boolean) ? 0 : 1);
})().catch(e => { console.error(e); process.exit(1); });
