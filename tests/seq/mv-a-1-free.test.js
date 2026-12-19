// Coder (18 Dec, PR A step 1) — Garry "Move like other jobs": a 🔒 job inside the fixed window moves like any other row, any role,
// with Settings seqAsk OFF or ON: no reason box, no request, no 'direct' row (scorecard "Late changes" counts DATE changes only);
// p_why null; seq_move still logs the move in the History. Wording: 🔒 / ⠿ / footer / Settings say "date changes".
// A row in an OPEN old MOVE request is not moved (any role) until approved / refused / withdrawn; a DATE request does not block a move.
// Today = Wed 21 Oct 2026 (fixed window to Wed 4 Nov). Fake Supabase only. Run: node tests/seq/mv-a-1-free.test.js
const L = require('./shiplib.js');
const { H, D, DS, rec, sleep } = L;
const moves = S => (S.rpcCalls || []).filter(c => c.fn === 'seq_move').map(c => c.args);
const view = p => p.evaluate(() => [...document.querySelectorAll('tr.seq-r')].map(t => t.dataset.seqr).join());
const dlg = p => p.evaluate(() => { const o = [...document.querySelectorAll('.pod-ovl')].pop(); const t = o ? o.innerText : ''; if (o) o.remove(); return t; });
const dropAt = async (p, src, dst, side) => { const b = await p.locator(dst).boundingBox(); await p.dragAndDrop(src, dst, { targetPosition: { x: Math.min(40, b.width / 2), y: side === 'above' ? 3 : b.height - 3 } }); };
const until = async (f, ms) => { for (let i = 0; i < (ms || 6000) / 100; i++) { if (await f()) return true; await sleep(100); } return false; };
const askMove = (S, id, seq, by) => DS.reqInsert(S.db, { id, project_id: 'P1', kind: 'move', seq_ids: seq, wos: [], change: { ids: seq, after: null, to: 1 }, preview: { line: 'old move' }, why: 'Customer delay', asked_by: by || 'Mary Kelly' });
(async () => {
  const browser = await H.chromium.launch();
  for (const ask of [false, true]) {
    const T = ask ? 'ON ' : 'OFF';
    const S = L.setup(null, ask ? { seqAsk: true } : {});
    const pm = await L.pmDev(browser, S, 'John Burke'); const p = pm.page;
    const fx = await p.evaluate(() => ({ fx: [...document.querySelectorAll('.seq-fx')].map(x => x.title), hd: [...document.querySelectorAll('td.seq-hd')].map(x => x.title), ft: (document.querySelector('.seq-ft') || {}).textContent || '' }));
    rec(T + ' wording: 🔒 hover says date changes (moving is free); ⠿ hover "Drag to move" on every row', fx.fx.length >= 3 && fx.fx.every(t => /date changes need/.test(t) && /moving it up or down is free/.test(t)) && fx.hd.length === 8 && fx.hd.every(t => t === 'Drag to move'), JSON.stringify(fx).slice(0, 300));
    rec(T + ' footer: "date changes need a reason and are logged" (tick OFF only, as before)', ask ? !/reason/.test(fx.ft) : /🔒 = inside the next 14 days \(build or delivery date\) — date changes need a reason and are logged/.test(fx.ft), fx.ft);
    // ▲ on QD (WO-2, fixed)
    await L.click(p, '[data-sequp="QD"]'); await sleep(700);
    let t = await dlg(p);
    rec(T + ' PM ▲ on 🔒 WO-2: moved at once, no dialog, p_why null, no request / direct row', !t && moves(S).length === 1 && moves(S)[0].p_why === null && moves(S)[0].p_by === 'John Burke' && (await view(p)).startsWith('QD,QC') && !L.reqs(S).length, t.slice(0, 100) + ' ' + await view(p));
    rec(T + ' … toast "Row moved to #1"', /Row moved to #1/.test(await L.toast(p)), await L.toast(p));
    const ev = S.db.t.project_events.filter(e => e.act === 'move' && e.entity_id === 'QD');
    rec(T + ' … History (project_events) logs the move, by John Burke', ev.length === 1 && ev[0].by === 'John Burke' && ev[0].old.pos === 2 && ev[0].new.pos === 1, JSON.stringify(ev));
    // Move to 1 on WO-7 (fixed)
    await p.evaluate(() => { window.__prompt = '1'; document.querySelector('[data-seqto="QE"]').click(); }); await sleep(700);
    t = await dlg(p);
    rec(T + ' # Move to 1 on 🔒 WO-7: moved, no dialog', !t && (await view(p)).startsWith('QE') && moves(S).length === 2 && !L.reqs(S).length, t.slice(0, 100) + ' ' + await view(p));
    // a free row above fixed rows (old plan rule 6: no longer a fixed change)
    await p.evaluate(() => { window.__prompt = '1'; document.querySelector('[data-seqto="QG"]').click(); }); await sleep(700);
    t = await dlg(p);
    rec(T + ' # Move to 1 on free WO-9 (above three 🔒 rows): moved, no dialog (plan rule 6 dropped)', !t && (await view(p)).startsWith('QG') && moves(S).length === 3 && !L.reqs(S).length, t.slice(0, 100));
    // drag a fixed row
    await dropAt(p, 'tr[data-seqr="QC"] .seq-hd', 'tr[data-seqr="QA"]', 'below'); await sleep(800);
    t = await dlg(p);
    const v = (await view(p)).split(',');
    rec(T + ' drag 🔒 WO-1 below WO-3: moved, no dialog', !t && moves(S).length === 4 && v.indexOf('QC') === v.indexOf('QA') + 1 && !L.reqs(S).length, t.slice(0, 100) + ' ' + v.join());
    rec(T + ' screen = database after every move', v.join() === L.dbOrder(S).join(), v.join() + ' / ' + L.dbOrder(S).join());
    rec(T + ' no page errors', !(S.errors || []).length, JSON.stringify(S.errors));
    await pm.close();
  }

  // ---- office moves a fixed row (tick OFF): no reason, no direct row; a DATE change inside the window still is
  {
    const S = L.setup();
    const of = await L.offDev(browser, S); const p = of.page;
    await p.evaluate(() => seqOpen('P1')); await sleep(600);
    await p.evaluate(() => document.querySelector('.seq-ovl [data-seqdn="QC"]').click()); await sleep(700);
    const w = await p.evaluate(() => [...document.querySelectorAll('[data-why]')].length);
    rec('office ▼ on 🔒 WO-1: no reason box, moved', !w && moves(S).length === 1 && moves(S)[0].p_why === null && L.dbOrder(S).slice(0, 2).join() === 'QD,QC', L.dbOrder(S).join());
    rec('… no \'direct\' move row (Late changes does not count moves)', !L.reqs(S).length, JSON.stringify(L.reqs(S)));
    await p.evaluate(() => document.querySelectorAll('.pod-ovl').forEach(x => x.remove()));
    // PM re-dates the same fixed job: reason + a direct DATE row as before
    const pm = await L.pmDev(browser, S, 'John Burke'); const q = pm.page;
    await L.dtGo(q, '[data-seqdate="QC"]'); await L.dtFill(q, { 'sd-date': '2026-10-30' });
    const dw = await L.dtWhy(q, 'Customer delay');
    rec('PM 📅 on 🔒 WO-1 still asks the reason and says "(logged)"', /\(logged\)/.test(dw.prev) && dw.ok, dw.prev.slice(0, 200));
    await L.dtSave(q); await L.closeDlg(q);
    await until(() => L.reqs(S).some(r => r.status === 'direct'));
    const dr = L.reqs(S).filter(r => r.status === 'direct');
    rec('… one direct DATE row (WO-1), still no move row', dr.length === 1 && dr[0].kind === 'date' && dr[0].wos.includes('WO-1') && !L.reqs(S).some(r => r.kind === 'move'), JSON.stringify(L.reqs(S).map(r => [r.status, r.kind, r.wos])));
    const lc = await q.evaluate(async () => { await seqReqFreshP('P1'); const q = seqReqAll().find(x => x.status === 'direct'); return seqLateChanges(wkOf(isoOf(new Date(q.asked_at)))); });
    rec('scorecard "Late changes" for that week: "1 direct" (the date change only)', lc === '1 direct', lc);
    rec('office / PM: no page errors', !(S.errors || []).length, JSON.stringify(S.errors));
    await of.close(); await pm.close();
  }

  // ---- old OPEN move request blocks moves of its rows (every role); a DATE request does not
  {
    const S = L.setup();
    askMove(S, 'R-MV', ['QB']);
    L.askDate(S, 'R-DT', 'QA', 'WO-3', '2026-12-10', '2026-12-08', 'Mary Kelly');
    const pm = await L.pmDev(browser, S, 'John Burke'); const p = pm.page;
    await L.click(p, '[data-sequp="QB"]'); await sleep(500);
    rec('PM ▲ on WO-4 (open MOVE request): refused "withdraw that request first", no seq_move, no dialog', !moves(S).length && /withdraw that request first/.test(await L.toast(p)) && !(await dlg(p)), await L.toast(p));
    await p.evaluate(() => { window.__prompt = '1'; document.querySelector('[data-seqto="QB"]').click(); }); await sleep(500);
    rec('PM Move to 1 on WO-4: refused too', !moves(S).length, JSON.stringify(moves(S)));
    await L.click(p, '[data-sequp="QA"]'); await sleep(700);
    rec('PM ▲ on WO-3 (only a DATE request open): moved (a date request does not stop a move)', moves(S).length === 1 && moves(S)[0].p_ids[0] === 'QA', JSON.stringify(moves(S)));
    await p.evaluate(() => { window.__prompt = '1'; document.querySelector('[data-seqto="QG"]').click(); }); await sleep(700);
    rec('PM Move WO-9 to 1 (over the requested row): moved — only the requested rows themselves are held', moves(S).length === 2 && L.dbOrder(S)[0] === 'QG', L.dbOrder(S).join());
    const of = await L.offDev(browser, S); const o = of.page;
    await o.evaluate(() => seqOpen('P1')); await sleep(600);
    await o.evaluate(() => document.querySelector('.seq-ovl [data-sequp="QB"]').click()); await sleep(500);
    const to = await L.toast(o);
    rec('office ▲ on WO-4 (open MOVE request): refused "approve or refuse it first, or the PM withdraws it"', moves(S).length === 2 && /approve or refuse it first, or the PM withdraws it/.test(to), to);
    await o.evaluate(() => document.querySelectorAll('.pod-ovl').forEach(x => x.remove()));
    await p.evaluate(() => { window.confirm = () => true; render(); document.querySelector('[data-seqrqw="R-MV"]').click(); }); await sleep(800);
    rec('PM withdraws it', D.find(S.db, 'seq_requests', 'R-MV').status === 'withdrawn', D.find(S.db, 'seq_requests', 'R-MV').status);
    await L.click(p, '[data-sequp="QB"]'); await sleep(700);
    rec('… then ▲ on WO-4 goes through', moves(S).length === 3 && moves(S)[2].p_ids[0] === 'QB', JSON.stringify(moves(S).map(m => m.p_ids)));
    rec('refusal toast is not sticky (closes by itself)', await p.evaluate(() => !document.getElementById('toast').classList.contains('stick')));
    rec('requests: no page errors', !(S.errors || []).length, JSON.stringify(S.errors));
    await pm.close(); await of.close();
  }

  // ---- Settings wording (office, Admin)
  {
    const S = L.setup();
    const of = await L.offDev(browser, S); const p = of.page;
    await p.evaluate(() => { showTab('s'); }); await sleep(400);
    const st = await p.evaluate(() => (document.getElementById('set-seq') || {}).innerText || '');
    rec('Settings: "PMs must ask the Production Manager to change the dates of jobs inside the fixed window"', /PMs must ask the Production Manager to change the dates of jobs inside the fixed window/.test(st), st.slice(0, 400));
    rec('Settings: help says date changes, and that moving never needs a reason or request', /changes the dates of fixed jobs directly/.test(st) && /Moving jobs up or down the sequence never needs a reason or a request/.test(st) && !/order or dates/.test(st), st.slice(0, 600));
    rec('Settings: fixed-window days label says "date changes"', /Fixed window — date changes inside this many calendar days need a reason and are logged/.test(st), st.slice(0, 300));
    await of.close();
  }
  await browser.close();
  L.finish();
})().catch(e => { console.error(e); process.exit(1); });
