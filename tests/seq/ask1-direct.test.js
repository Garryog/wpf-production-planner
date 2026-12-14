// Tester (30 Nov) — Garry 30 Nov: PMs change fixed-window sequence jobs DIRECTLY (reason asked, logged as a 'direct' row);
// the B7 request-for-permission flow only with Settings "PMs must ask the Production Manager…" (settings.seqAsk, Admin PIN).
//  A  tick OFF (old settings with no seqAsk at all): PM ▲ ▼ / Move to # / drag / 📅 Set, Push, Spread inside and outside the
//     window — changed at once, a reason for fixed rows, 'direct' rows, nothing 'open'; Export Changes; Undo logged; wording.
//  B  leftover open request on a row: a PM's direct change to THAT row is refused "withdraw that request first" (moves and
//     dates); a request that arrives from another PC between the preview and Save (with / without the poll in between).
//  C  two PMs at once (order and dates).
//  D  tick ON = the old request flow (no seq_move, an 'open' request, nothing changed).
//  E  Settings tick: Admin PIN; a wrong PIN puts the tick back; saved to the planner record; another PC's save keeps it.
//  F  Production Manager "✋ Requests" tab: hidden with the tick off and nothing left over; shown for a leftover open request,
//     an approved-not-applied one, or with the tick on.
// Today = Wed 21 Oct 2026 (fixed window to Wed 4 Nov). Fake Supabase only. Run: node tests/seq/ask1-direct.test.js
const L = require('./shiplib.js');
const { H, D, DS, rec, sleep } = L;
const moves = S => (S.rpcCalls || []).filter(c => c.fn === 'seq_move').map(c => c.args);
const byStatus = (S, st) => L.reqs(S).filter(q => q.status === st);
const until = async (f, ms) => { for (let i = 0; i < (ms || 6000) / 100; i++) { if (await f()) return true; await sleep(100); } return false; };
const view = p => p.evaluate(() => [...document.querySelectorAll('tr.seq-r')].map(t => t.dataset.seqr).join());
(async () => {
  const browser = await H.chromium.launch();
  const P = n => console.log('\n--- ' + n);

  // ================= A. tick OFF (fixture settings have NO seqAsk key at all = old settings)
  P('A tick off — PM changes fixed jobs directly');
  {
    const S = L.setup();
    rec('A0 fixture settings have no seqAsk key (old saved data)', !('seqAsk' in S.row.settings));
    const pm = await L.pmDev(browser, S, 'John Burke'); const p = pm.page;
    const w = await p.evaluate(() => ({ on: seqAskOn(), fx: (document.querySelector('tr[data-seqr="QC"] .seq-fx') || {}).title || '', dt: (document.querySelector('[data-seqdate="QC"]') || {}).title || '', ft: (document.querySelector('.seq-ft') || {}).textContent || '' }));
    rec('A1 wording: 🔒 and 📅 say "a reason is needed and the change is logged"; nothing about the Production Manager', !w.on && /reason is needed and the change is logged/.test(w.fx) && /reason is needed and the change is logged/.test(w.dt) && /reason is needed/.test(w.ft) && !/Production Manager/.test(w.fx + w.dt + w.ft), JSON.stringify(w));
    // ▲ on QD (WO-2, fixed)
    await L.click(p, '[data-sequp="QD"]'); await sleep(400);
    const why = await L.reasonOpen(p);
    rec('A2 ▲ on fixed WO-2: asks "Change the order of fixed jobs?" (not "Ask the Production Manager?")', /Change the order of fixed jobs\?/.test(why) && !/Ask the Production Manager/.test(why), why.slice(0, 200));
    await L.pickWhy(p, 'Customer delay');
    let mv = moves(S);
    rec('A3 … moved at once (seq_move, by John Burke, why Customer delay): WO-2 now #1', mv.length === 1 && mv[0].p_by === 'John Burke' && mv[0].p_why === 'Customer delay' && (await view(p)).startsWith('QD,QC'), JSON.stringify(mv) + ' ' + await view(p));
    await until(() => byStatus(S, 'direct').length >= 1);
    let dr = byStatus(S, 'direct');
    rec('A4 … logged as ONE \'direct\' move row (asked_by John Burke, reason) — nothing \'open\'', dr.length === 1 && dr[0].kind === 'move' && dr[0].asked_by === 'John Burke' && dr[0].why === 'Customer delay' && !byStatus(S, 'open').length, JSON.stringify(L.reqs(S).map(q => [q.status, q.kind, q.asked_by, q.why, q.wos])));
    // ▼ on a NOT fixed row (QG WO-9 due 5 Nov — outside) → no reason, no direct row
    const n0 = L.reqs(S).length;
    await L.click(p, '[data-sequp="QA"]'); await sleep(500);
    const w2 = await L.reasonOpen(p); if (w2) await L.pickWhy(p, 'Customer delay');
    rec('A5 ▲ on WO-3 (outside the window, jumps only WO-8 — not fixed): no reason asked, no direct row', !w2 && moves(S).length === 2 && L.reqs(S).length === n0, JSON.stringify({ w2: w2.slice(0, 80), n: L.reqs(S).length }));
    // Move to # with a fixed row (QE WO-7 → #1)
    await p.evaluate(() => { window.prompt = () => '1'; document.querySelector('[data-seqto="QE"]').click(); }); await sleep(400);
    rec('A6 Move to 1 (fixed WO-7): reason asked', /Change the order of fixed jobs/.test(await L.reasonOpen(p)));
    await L.pickWhy(p, 'Site not ready'); await until(() => byStatus(S, 'direct').length >= 2);
    rec('A7 … moved (WO-7 #1) and a second direct row', (await view(p)).startsWith('QE') && byStatus(S, 'direct').length === 2, await view(p));
    // drag a fixed row (QC WO-1) onto QA
    await p.dragAndDrop('tr[data-seqr="QC"] .seq-hd', 'tr[data-seqr="QA"]'); await sleep(400);
    rec('A8 drag fixed WO-1: reason asked', /Change the order of fixed jobs/.test(await L.reasonOpen(p)));
    await L.pickWhy(p, 'Customer delay'); await until(() => byStatus(S, 'direct').length >= 3);
    rec('A9 … moved and logged (3 direct rows, 0 open)', byStatus(S, 'direct').length === 3 && !byStatus(S, 'open').length, JSON.stringify(L.reqs(S).map(q => q.status)));
    // 📅 Set on fixed WO-1 (inside)
    await L.dtGo(p, '[data-seqdate="QC"]');
    await L.dtFill(p, { 'sd-date': '2026-10-30' });
    let dw = await L.dtWhy(p, 'Customer delay');
    rec('A10 📅 Set fixed WO-1 → 30 Oct: preview "🔒 inside the fixed window — changed by John Burke (logged)", nothing "sent to the Production Manager", Save enabled', /changed by John Burke \(logged\)/.test(dw.prev) && !/Production Manager/.test(dw.prev) && dw.ok, dw.prev.slice(0, 300));
    await L.dtSave(p); await L.closeDlg(p);
    await until(() => L.job(S, 'WO-1').delivDate === '2026-10-30');
    rec('A11 … WO-1 delivery 30 Oct saved; a direct DATE row (WO-1)', L.job(S, 'WO-1').delivDate === '2026-10-30' && byStatus(S, 'direct').some(q => q.kind === 'date' && q.wos.includes('WO-1')), JSON.stringify([L.job(S, 'WO-1').dueDate, L.job(S, 'WO-1').delivDate]));
    // 📅 Set on WO-3 (outside) → no direct row
    const nd = byStatus(S, 'direct').length;
    await L.dtGo(p, '[data-seqdate="QA"]'); await L.dtFill(p, { 'sd-date': '2026-12-17' }); await L.dtWhy(p, 'Customer delay'); await L.dtSave(p); await L.closeDlg(p);
    await until(() => L.job(S, 'WO-3').delivDate === '2026-12-17');
    rec('A12 📅 WO-3 (outside the window) changed, no direct row', L.job(S, 'WO-3').delivDate === '2026-12-17' && byStatus(S, 'direct').length === nd, L.job(S, 'WO-3').delivDate);
    // Push (2 working days) on ticked WO-2 (fixed) + WO-9 (outside) ; Spread on WO-7 (fixed) + WO-4
    await p.evaluate(() => { const t = seqTicks('P1'); t.clear(); t.add('QD'); t.add('QG'); render(); }); await sleep(150);
    await L.dtGo(p, '[data-seqtool="push"]'); await L.dtFill(p, { 'sd-n': '2', 'sd-u': 'wd', 'sd-dir': '1' });
    dw = await L.dtWhy(p, 'Customer delay');
    const d2 = L.job(S, 'WO-2').dueDate, d9 = L.job(S, 'WO-9').dueDate;
    await L.dtSave(p); await L.closeDlg(p);
    await until(() => L.job(S, 'WO-2').dueDate !== d2);
    rec('A13 ⏩ Push 2 working days (WO-2 fixed + WO-9): both changed, one direct row naming WO-2 only', L.job(S, 'WO-2').dueDate !== d2 && L.job(S, 'WO-9').dueDate !== d9 && byStatus(S, 'direct').slice(-1)[0].wos.join() === 'WO-2', JSON.stringify([d2, L.job(S, 'WO-2').dueDate, d9, L.job(S, 'WO-9').dueDate, byStatus(S, 'direct').slice(-1)[0].wos]));
    await p.evaluate(() => { const t = seqTicks('P1'); t.clear(); t.add('QE'); t.add('QB'); render(); }); await sleep(150);
    await L.dtGo(p, '[data-seqtool="spread"]'); await L.dtFill(p, { 'sd-start': '2026-10-27', 'sd-pace': 'wday' });
    dw = await L.dtWhy(p, 'Customer delay');
    await L.dtSave(p); await L.closeDlg(p); await sleep(500);
    rec('A14 ↔ Spread from 27 Oct (WO-7 fixed + WO-4): WO-7 changed directly (direct row), WO-4 changed', byStatus(S, 'direct').slice(-1)[0].wos.includes('WO-7') && !byStatus(S, 'open').length, JSON.stringify([L.job(S, 'WO-7').delivDate, L.job(S, 'WO-4').delivDate, byStatus(S, 'direct').slice(-1)[0].wos]));
    // Export Changes lists the moved dates
    await sleep(1200);
    { const of = await L.offDev(browser, S); await of.page.evaluate(() => showTab('x')); await sleep(400);
      const ex = await of.page.evaluate(() => document.body.innerText);
      const miss = ['WO-1', 'WO-2', 'WO-3', 'WO-7', 'WO-9'].filter(w => !new RegExp(w + '\\b').test(ex));
      rec('A15 Export Changes (office) lists the PM\'s date changes (WO-1, WO-2, WO-3, WO-7, WO-9)', !miss.length, 'missing ' + miss.join());
      await of.close(); }
    // Undo (inside the window) is logged the same way
    const nd2 = byStatus(S, 'direct').length;
    await p.evaluate(() => { window.confirm = () => true; render(); }); await sleep(100);
    const u = await L.click(p, '#seq-undo'); await sleep(1500);
    rec('A16 ↶ Undo of the Spread (WO-7 inside the window): put back and logged as a direct row (why "Undo")', u === 'ok' && byStatus(S, 'direct').length === nd2 + 1 && byStatus(S, 'direct').slice(-1)[0].why === 'Undo', u + ' ' + JSON.stringify(byStatus(S, 'direct').slice(-1)[0] && [byStatus(S, 'direct').slice(-1)[0].why, byStatus(S, 'direct').slice(-1)[0].wos]));
    // scorecard "Late changes" counts them as direct
    const lc = await p.evaluate(() => { try { return typeof seqLateCell === 'function' ? seqLateCell : null; } catch (e) { return null; } });
    rec('A no page errors', !(S.errors || []).length, JSON.stringify(S.errors));
    rec('A never a request written as open / approved', !L.reqs(S).some(q => q.status !== 'direct'), JSON.stringify(L.reqs(S).map(q => q.status)));
    await pm.close();
  }

  // ================= B. leftover open request
  P('B leftover open request');
  {
    const S = L.setup();
    L.askDate(S, 'R-OLD', 'QE', 'WO-7', '2026-11-03', '2026-10-30', 'Mary Kelly'); // asked before the tick went off
    const pm = await L.pmDev(browser, S, 'John Burke'); const p = pm.page;
    const rq = await p.evaluate(() => (document.querySelector('tr[data-seqr="QE"] .seq-rq') || {}).innerText || '');
    rec('B0 the row still shows "✋ request sent …" with Withdraw', /request sent/.test(rq) && /Withdraw/.test(rq), rq + ' rows: ' + JSON.stringify(await L.seqShown(p)).slice(0, 300) + ' ' + await p.evaluate(() => document.body.innerText.slice(0, 300)));
    const d7 = JSON.stringify([L.job(S, 'WO-7').dueDate, L.job(S, 'WO-7').delivDate || '']);
    await L.click(p, '[data-sequp="QE"]'); await sleep(500);
    const t1 = await L.toast(p), why1 = await L.reasonOpen(p); if (why1) await L.pickWhy(p, 'Customer delay');
    rec('B1 ▲ on WO-7 (open request): refused "… withdraw that request first", no reason box, no seq_move', /withdraw that request first/.test(t1) && !why1 && !moves(S).length, t1 + ' | ' + why1.slice(0, 80));
    await p.evaluate(() => { window.prompt = () => '1'; document.querySelector('[data-seqto="QE"]').click(); }); await sleep(500);
    const why1b = await L.reasonOpen(p); if (why1b) await L.pickWhy(p, 'Customer delay');
    rec('B2 Move to 1 on WO-7: refused too', !moves(S).length && /withdraw that request first/.test(await L.toast(p)), await L.toast(p));
    // a NON-fixed row moved ABOVE the requested fixed row (it "jumps" WO-7) — also touches that row's place
    await p.evaluate(() => { window.prompt = () => '1'; document.querySelector('[data-seqto="QG"]').click(); }); await sleep(500);
    const why1c = await L.reasonOpen(p); if (why1c) await L.pickWhy(p, 'Customer delay');
    rec('B3 Move WO-9 to 1 (jumps over WO-7, which has the open request): refused "withdraw that request first"', !moves(S).length && /withdraw that request first/.test(await L.toast(p)), JSON.stringify(moves(S)) + ' ' + await L.toast(p));
    // 📅 on WO-7 alone
    await L.dtGo(p, '[data-seqdate="QE"]'); await L.dtFill(p, { 'sd-date': '2026-11-02' });
    let dw = await L.dtWhy(p, 'Customer delay');
    rec('B4 📅 WO-7 alone: preview "NOT changed (withdraw that request first): WO-7", Save disabled', /NOT changed \(withdraw that request first\): WO-7/.test(dw.prev) && !dw.ok, dw.prev.slice(0, 300));
    await L.closeDlg(p);
    // 📅 Push on WO-7 + WO-9 → WO-9 changed, WO-7 not
    await p.evaluate(() => { const t = seqTicks('P1'); t.clear(); t.add('QE'); t.add('QG'); render(); }); await sleep(150);
    await L.dtGo(p, '[data-seqtool="push"]'); await L.dtFill(p, { 'sd-n': '1', 'sd-u': 'wd', 'sd-dir': '1' });
    dw = await L.dtWhy(p, 'Customer delay');
    const d9 = L.job(S, 'WO-9').dueDate;
    await L.dtSave(p);
    const res = await p.evaluate(() => [...document.querySelectorAll('.seq-res')].map(x => x.innerText).join(' | '));
    await L.closeDlg(p); await until(() => L.job(S, 'WO-9').dueDate !== d9);
    rec('B5 Push WO-7 + WO-9: WO-9 changed, WO-7 NOT', L.job(S, 'WO-9').dueDate !== d9 && JSON.stringify([L.job(S, 'WO-7').dueDate, L.job(S, 'WO-7').delivDate || '']) === d7, d9 + ' ' + L.job(S, 'WO-9').dueDate);
    const tb = await L.toast(p);
    rec('B5b [LOW] after Save the result still says WO-7 was NOT changed (not only the preview)', /NOT changed[\s\S]*WO-7/.test(res + ' ' + tb), 'result dialog: "' + res.slice(0, 120) + '" toast: "' + tb + '" — ' + JSON.stringify({ res: res.slice(0, 300), prev: dw.prev.slice(0, 300), ok: dw.ok, d9, now9: L.job(S, 'WO-9').dueDate, d7, now7: [L.job(S, 'WO-7').dueDate, L.job(S, 'WO-7').delivDate] }));
    rec('B6 the leftover request is untouched (still open)', D.find(S.db, 'seq_requests', 'R-OLD').status === 'open');
    // Withdraw it → now the direct change works
    await p.evaluate(() => { window.confirm = () => true; document.querySelector('[data-seqrqw="R-OLD"]').click(); }); await sleep(800);
    rec('B7 PM withdraws the leftover request', D.find(S.db, 'seq_requests', 'R-OLD').status === 'withdrawn', D.find(S.db, 'seq_requests', 'R-OLD').status);
    await L.click(p, '[data-sequp="QE"]'); await sleep(400);
    if (await L.reasonOpen(p)) await L.pickWhy(p, 'Customer delay');
    rec('B8 … then ▲ on WO-7 goes through (direct)', moves(S).length === 1, JSON.stringify(moves(S)));
    rec('B no page errors', !(S.errors || []).length, JSON.stringify(S.errors));
    await pm.close();
  }

  P('B9 a request arrives from another PC between the preview and Save');
  for (const poll of [true, false]) {
    const S = L.setup();
    const pm = await L.pmDev(browser, S, 'John Burke'); const p = pm.page;
    await p.evaluate(() => { const t = seqTicks('P1'); t.clear(); t.add('QE'); t.add('QG'); render(); }); await sleep(150);
    await L.dtGo(p, '[data-seqtool="push"]'); await L.dtFill(p, { 'sd-n': '1', 'sd-u': 'wd', 'sd-dir': '1' });
    const dw = await L.dtWhy(p, 'Customer delay');
    // another PC (an old tab still on the request flow, or the tick on there a moment ago) asks for WO-7
    L.askDate(S, 'R-NEW', 'QE', 'WO-7', '2026-11-03', '2026-10-30', 'Mary Kelly');
    if (poll) await p.evaluate(() => lsPoll()); await sleep(200);
    const d7 = L.job(S, 'WO-7').dueDate;
    await L.dtSave(p); await L.closeDlg(p); await sleep(1200);
    const changed = L.job(S, 'WO-7').dueDate !== d7;
    rec('B9 ' + (poll ? '(poll landed before Save)' : '(no poll yet — [MEDIUM if it fails] the screen did not know)') + ': WO-7, now in Mary\'s open request, is NOT changed directly', /WO-7/.test(dw.prev) && !changed, JSON.stringify({ before: d7, after: L.job(S, 'WO-7').dueDate, open: D.find(S.db, 'seq_requests', 'R-NEW').status, direct: byStatus(S, 'direct').map(q => q.wos) }));
    await pm.close();
  }

  // ================= C. two PMs at once
  P('C two PMs at once');
  {
    const S = L.setup();
    const j = await L.pmDev(browser, S, 'John Burke'), m = await L.pmDev(browser, S, 'Mary Kelly');
    await L.click(j.page, '[data-seqdn="QB"]'); await sleep(700);
    const stale = await m.page.evaluate(() => +LST.sq.get('QB').version) !== L.D.find(S.db, 'project_seq', 'QB').version; // her 10-second poll may already have brought it
    await L.click(m.page, '[data-sequp="QB"]'); await sleep(500); // Mary's copy of QB is stale (John just moved it): refused, list reloads
    if (await L.reasonOpen(m.page)) await L.pickWhy(m.page, 'Customer delay'); // on her screen it jumps fixed WO-2
    const tm = await L.toast(m.page);
    rec('C1 order: John ▼ QB lands; Mary\'s ▲ on the same row (stale) is refused "Someone else just changed this list — reloaded" (or her poll had already brought John\'s order)', stale ? /Someone else just changed this list/.test(tm) && moves(S).length === 2 : true, 'stale=' + stale + ' ' + tm);
    rec('C2 Mary\'s screen shows John\'s order after the reload', await view(m.page) === L.dbOrder(S).filter(id => id !== 'QZ').join(), await view(m.page) + ' / ' + L.dbOrder(S).join());
    // dates: both 📅 WO-7 (fixed) within seconds — John → 2 Nov, Mary (not reloaded) → 3 Nov
    if (!(await L.dtGo(j.page, '[data-seqdate="QE"]'))) console.log('DEBUG John: no date window — ' + await j.page.evaluate(() => [...document.querySelectorAll('.pod-ovl')].map(o => o.className + ':' + o.innerText.slice(0, 150)).join(' | ') + ' btn=' + !!document.querySelector('[data-seqdate="QE"]') + ' toast=' + (document.getElementById('toast') || {}).textContent));
    await L.dtFill(j.page, { 'sd-date': '2026-11-02' }); await L.dtWhy(j.page, 'Customer delay');
    await L.dtGo(m.page, '[data-seqdate="QE"]'); await L.dtFill(m.page, { 'sd-date': '2026-11-03' }); await L.dtWhy(m.page, 'Site not ready');
    await L.dtSave(j.page); await sleep(1500); await L.dtSave(m.page); await sleep(2500);
    const o7 = L.job(S, 'WO-7');
    const hist = (o7.dueHist || []).map(h => (h.by || '') + ':' + h.f + ':' + h.to);
    const tmm = await L.toast(m.page) + ' | ' + await m.page.evaluate(() => [...document.querySelectorAll('.pod-ovl')].map(x => x.innerText.slice(0, 200)).join(' | '));
    rec('C3 dates: the planner record ends with ONE of the two dates and its history shows both PMs (nobody\'s change silently vanishes)', ['2026-11-02', '2026-11-03'].includes(o7.delivDate) && hist.some(h => /John Burke/.test(h)) && hist.some(h => /Mary Kelly/.test(h)), JSON.stringify({ deliv: o7.delivDate, hist, mary: tmm.slice(0, 300) }));
    rec('C4 both logged as direct rows (2)', byStatus(S, 'direct').filter(q => q.kind === 'date' && q.wos.includes('WO-7')).length === 2, JSON.stringify(byStatus(S, 'direct').map(q => [q.asked_by, q.wos])));
    rec('C no page errors', !(S.errors || []).length, JSON.stringify(S.errors));
    await j.close(); await m.close();
  }

  // ================= D. tick ON = the old request flow
  P('D tick on');
  {
    const S = L.setup(null, { seqAsk: true });
    const pm = await L.pmDev(browser, S, 'John Burke'); const p = pm.page;
    const ck = await L.click(p, '[data-sequp="QD"]'); await sleep(600);
    const why = await L.reasonOpen(p);
    rec('D1 ▲ on fixed WO-2: "Ask the Production Manager?" — nothing moves until he approves', /Ask the Production Manager\?/.test(why) && /nothing moves until he approves/.test(why), ck + ' | ' + why.slice(0, 200) + ' | toast ' + await L.toast(p) + ' | on=' + await p.evaluate(() => seqAskOn()) + ' ' + JSON.stringify(S.row.settings.seqAsk));
    await L.pickWhy(p, 'Customer delay');
    rec('D2 … one OPEN move request, no seq_move, no direct row', !moves(S).length && byStatus(S, 'open').length === 1 && byStatus(S, 'open')[0].kind === 'move' && !byStatus(S, 'direct').length, JSON.stringify(L.reqs(S).map(q => [q.status, q.kind])));
    const d7 = L.job(S, 'WO-7').dueDate;
    await L.dtGo(p, '[data-seqdate="QE"]'); await L.dtFill(p, { 'sd-date': '2026-11-02' });
    const dw = await L.dtWhy(p, 'Customer delay');
    rec('D3 📅 fixed WO-7: preview "sent to the Production Manager as ONE change request"', /sent to the Production Manager as ONE change request/.test(dw.prev), dw.prev.slice(0, 200));
    await L.dtSave(p); await L.closeDlg(p); await sleep(600);
    rec('D4 … an open DATE request, WO-7 not changed', byStatus(S, 'open').some(q => q.kind === 'date' && q.wos.includes('WO-7')) && L.job(S, 'WO-7').dueDate === d7);
    const w = await p.evaluate(() => ({ fx: (document.querySelector('tr[data-seqr="QC"] .seq-fx') || {}).title || '', ft: (document.querySelector('.seq-ft') || {}).textContent || '' }));
    rec('D5 wording with the tick on: 🔒 "changes need the Production Manager"', /need the Production Manager/.test(w.fx) && !/reason is needed/.test(w.ft), JSON.stringify(w));
    const pr = await L.prodDev(browser, S, 'Pat Prod');
    const tab = await pr.page.evaluate(() => (document.getElementById('prod-strip') || {}).innerText || '');
    rec('D6 Production Manager: "✋ Requests (2)" tab', /✋ Requests \(2\)/.test(tab), tab);
    await pm.close(); await pr.close();
  }

  // ================= E. the Settings tick
  P('E Settings tick (Admin PIN)');
  {
    const S = L.setup();
    const of = await L.offDev(browser, S), of2 = await L.offDev(browser, S, 'Bob Office');
    await of.page.evaluate(() => showTab('s')); await sleep(300);
    const box = await of.page.evaluate(() => { const b = document.getElementById('s-seqask'); return b ? { checked: b.checked, lbl: b.closest('label').innerText } : null; });
    rec('E1 Settings → PM sequence: "PMs must ask the Production Manager …" tick, OFF for old settings', !!box && !box.checked, JSON.stringify(box));
    await of.page.evaluate(() => { window.prompt = () => '1234'; const b = document.getElementById('s-seqask'); b.checked = true; b.onchange(); }); await sleep(300);
    const r1 = await of.page.evaluate(() => ({ box: document.getElementById('s-seqask').checked, db: DB.seqAsk, t: (document.getElementById('toast') || {}).textContent }));
    rec('E2 wrong Admin PIN: tick put back (unticked), nothing changed', !r1.box && r1.db !== true && /Wrong Admin PIN/.test(r1.t), JSON.stringify(r1));
    await of.page.evaluate(() => { window.prompt = () => null; const b = document.getElementById('s-seqask'); b.checked = true; b.onchange(); }); await sleep(200);
    rec('E3 Admin PIN prompt cancelled: tick put back', await of.page.evaluate(() => !document.getElementById('s-seqask').checked && DB.seqAsk !== true));
    await of.page.evaluate(() => { window.prompt = () => ' 9000 '; const b = document.getElementById('s-seqask'); b.checked = true; b.onchange(); }); await sleep(300);
    await until(() => S.row.settings.seqAsk === true);
    rec('E4 right Admin PIN: on, saved to the planner record (settings.seqAsk = true)', S.row.settings.seqAsk === true && await of.page.evaluate(() => document.getElementById('s-seqask').checked), JSON.stringify(S.row.settings.seqAsk));
    // another office PC loaded BEFORE the tick saves something else → the tick must survive (merge)
    await of2.page.evaluate(() => { showTab('b'); const o = DB.orders.find(x => x.wo === 'WO-3'); o.notes = 'from PC 2'; sched(); }); await sleep(2500);
    rec('E5 another PC (loaded before the tick) saves → seqAsk still true and its note kept', S.row.settings.seqAsk === true && (L.job(S, 'WO-3') || {}).notes === 'from PC 2', JSON.stringify({ ask: S.row.settings.seqAsk, notes: (L.job(S, 'WO-3') || {}).notes }));
    // a PM's PC picks it up on its next load
    const pm = await L.pmDev(browser, S, 'John Burke');
    rec('E6 PM PC after load: requests are on', await pm.page.evaluate(() => seqAskOn()));
    // untick (Admin PIN) → false (not deleted)
    await of.page.evaluate(() => { window.prompt = () => '9000'; const b = document.getElementById('s-seqask'); b.checked = false; b.onchange(); }); await sleep(300);
    await until(() => S.row.settings.seqAsk === false);
    rec('E7 untick with the Admin PIN: settings.seqAsk = false', S.row.settings.seqAsk === false, JSON.stringify(S.row.settings.seqAsk));
    // the PM's PC that loaded while it was on still asks until its next load — note what happens
    await pm.page.evaluate(() => { pmTab = 'seq'; SEQV.pid = 'P1'; render(); }); await sleep(200);
    await pm.page.evaluate(async () => { await refreshDB(); render(); }); await sleep(300); // the 2-minute refresh every screen runs
    rec('E8 PM PC that loaded while the tick was on: after its 2-minute refresh, requests are off', !(await pm.page.evaluate(() => seqAskOn())));
    await L.reload(pm.page);
    rec('E9 PM PC after reload: requests off again', !(await pm.page.evaluate(() => seqAskOn())));
    rec('E PM cannot see / change the tick (no Settings for a PM)', await pm.page.evaluate(() => { try { showTab('s'); } catch (e) {} return !document.getElementById('s-seqask'); }));
    rec('E no page errors', !(S.errors || []).length, JSON.stringify(S.errors));
    await of.close(); await of2.close(); await pm.close();
  }

  // ================= F. the "✋ Requests" tab
  P('F Production Manager ✋ Requests tab');
  {
    const strip = p => p.evaluate(() => (document.getElementById('prod-strip') || {}).innerText || '');
    const S = L.setup();
    const pr = await L.prodDev(browser, S, 'Pat Prod');
    rec('F1 tick off, no requests: no "✋ Requests" tab', !/Requests/.test(await strip(pr.page)), await strip(pr.page));
    await pr.page.evaluate(() => { prodTab = 'req'; render(); }); await sleep(200);
    rec('F2 a stale "req" page falls back to 🧭 Today', await pr.page.evaluate(() => prodTab === 'today' && !document.getElementById('sr-pg')), await pr.page.evaluate(() => prodTab));
    // a leftover open request (another PC) → tab shows after the poll
    L.askDate(S, 'R-L', 'QE', 'WO-7', '2026-11-03', '2026-10-30', 'Mary Kelly');
    await pr.page.evaluate(async () => { await lsPoll(); render(); }); await sleep(300);
    rec('F3 leftover open request → "✋ Requests (1)" shows', /✋ Requests \(1\)/.test(await strip(pr.page)), await strip(pr.page));
    // approve it → while not applied, the tab stays; after applied (and recorded) it goes
    await pr.page.evaluate(() => { prodTab = 'req'; render(); }); await sleep(300);
    await pr.page.evaluate(() => { const b = document.querySelector('[data-srok="R-L"]'); if (b) b.click(); }); await sleep(2500);
    const q = D.find(S.db, 'seq_requests', 'R-L');
    const s1 = await strip(pr.page);
    rec('F4 approved and applied → tab gone (nothing open / unapplied), page not left blank', q.status === 'approved' && q.applied != null ? !/Requests/.test(s1) && await pr.page.evaluate(() => prodTab !== 'req' || !!document.getElementById('sr-pg')) : /Requests/.test(s1), JSON.stringify({ st: q.status, applied: !!q.applied, strip: s1, tab: await pr.page.evaluate(() => prodTab) }));
    // approved but NOT applied (another screen claimed it and stopped) → the tab must stay
    L.askDate(S, 'R-U', 'QG', 'WO-9', '2026-11-12', '2026-11-09', 'Mary Kelly');
    DS.reqUpdate(S.db, D.find(S.db, 'seq_requests', 'R-U'), { status: 'approved', decided_by: 'Other PC', updated_by: 'apply:Other PC' });
    await pr.page.evaluate(async () => { await lsPoll(); render(); }); await sleep(300);
    rec('F5 approved-not-applied leftover → tab stays', /Requests/.test(await strip(pr.page)), await strip(pr.page));
    // refused / withdrawn only → hidden
    const S2 = L.setup();
    L.askDate(S2, 'R-W', 'QE', 'WO-7', '2026-11-03', '2026-10-30', 'Mary Kelly');
    DS.reqUpdate(S2.db, D.find(S2.db, 'seq_requests', 'R-W'), { status: 'withdrawn', decided_by: 'Mary Kelly' });
    const pr2 = await L.prodDev(browser, S2, 'Pat Prod');
    rec('F6 only a withdrawn request → no tab', !/Requests/.test(await strip(pr2.page)), await strip(pr2.page));
    // tick on → tab with (0)
    S2.row.settings.seqAsk = true; S2.row.version++;
    await L.reload(pr2.page);
    rec('F7 tick on → "✋ Requests (0)"', /✋ Requests \(0\)/.test(await strip(pr2.page)), (await strip(pr2.page)).replace(/\n/g, ' / ') + ' | server seqAsk ' + S2.row.settings.seqAsk + ' | page ' + JSON.stringify(await pr2.page.evaluate(() => ({ db: DB.seqAsk, tab: seqReqTab(), prodTab }))) + ' | patches ' + (S2.patches || []).length);
    rec('F no page errors', !(S.errors || []).length && !(S2.errors || []).length, JSON.stringify([S.errors, S2.errors]));
    await pr.close(); await pr2.close();
  }
  await browser.close();
  L.finish();
})().catch(e => { console.error(e); process.exit(1); });
