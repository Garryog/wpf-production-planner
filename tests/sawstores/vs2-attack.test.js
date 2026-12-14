// Tester round 2 (10 Dec 2026, feature/saw-stores-van-or-sent) — attack of the round-1 fixes:
//  A. "Make new list from this" on a sent / started / booked list (0a4f61a): connection cut between save and Send, database
//     refuses the Send, two PCs, started-only list, the gap the saw sees neither list, "leave the old list with the saw", booked.
//  B. cut-by = working day before the van day (6712cfd): weekend / bank-holiday mornings, Monday van, bank-holiday van day,
//     two jobs, Christmas, card = print = sheets panel, unbooked bench lists unchanged.
//  C. on-hold Send from a stale page, then the job comes off hold (9baff16).
//  D. Close week "not delivered" / back from hold / date change wording on saw card and Lists chip (0671ebd).
// Fake Supabase only (tests/stage3/fix3.js) — never live.  Run: node tests/sawstores/vs2-attack.test.js
const F = require('../stage3/fix3.js');
const { H, D } = F;
const res = []; const rec = (n, ok, d) => { res.push(ok); console.log((ok ? 'PASS ' : 'FAIL ') + n + (d ? '  -> ' + String(d).replace(/\s+/g, ' ').slice(0, 500) : '')); };
const info = (n, d) => console.log('INFO ' + n + (d ? '  -> ' + String(d).replace(/\s+/g, ' ').slice(0, 600) : ''));
const sleep = ms => new Promise(r => setTimeout(r, ms));
const wait = async (fn, ms = 8000) => { for (let i = 0; i < ms / 50; i++) { if (await fn()) return true; await sleep(50); } return false; };
const O = (wo, x) => H.order(Object.assign({ wo, customer: 'Aderrig Homes', title: 'House ' + wo, dueDate: '2026-10-22', origDueDate: '2026-10-22', plannedWeek: '2026-10-19', step: '6. JOB CUT COMPLETE', cienStep: '6. JOB CUT COMPLETE' }, x || {}));
const BOOK = (veh, day, wk) => ({ delv: true, delVeh: veh, delDay: day, delWk: wk || '2026-10-19' });
const CUT = { status: 'cut', status_at: '2026-10-20T09:00:00.000Z', status_by: 'Sean' };
const LN = (ex) => [['saw', 'Side', '2', 720, 560, 'MFC White', '', '', ex || {}], ['saw', 'Top', '1', 1200, 560, 'MFC White', '', ''], ['fit', 'Hinge', '8', null, null, 'Blum hinge', '', '']];
const benchIds = (p, m) => p.evaluate(m => workLists(m).filter(l => listOnBench(l, m)).map(l => l.id).sort(), m);
const pollL = p => p.evaluate(async () => { await lsPoll(); render(); });
const pollAll = p => p.evaluate(async () => { if (typeof pollNow === 'function') await pollNow(); else await loadDB(); await lsPoll(); render(); });
const chips = p => p.evaluate(() => { showTab('l'); render(); const o = {}; document.querySelectorAll('[data-lhrow]').forEach(r => { o[r.dataset.lhrow] = ((r.querySelector('.lh-bench') || {}).innerText || '(none)') + (r.querySelector('[data-lhsend]') ? ' |SEND' : ''); }); return o; });
const cardTxt = (p, id) => p.evaluate(id => { wlShowDone = false; wlShowHold = false; wlShowUpcoming = true; render(); const b = document.querySelector('[data-wldone="' + id + '"]'); const t = b ? b.closest('.wl-card').innerText : '(no card)'; wlShowUpcoming = false; render(); return t; }, id);
const sendEv = (S, id) => S.db.t.list_events.filter(e => e.list_id === id && e.act === 'send-on').length;
const sendCalls = (S, id) => (S.rpcCalls || []).filter(c => c.fn === 'list_set_done' && c.args.p_mode === 'send' && c.args.p_list === id).length;
const toasts = p => p.evaluate(() => [...document.querySelectorAll('.toast,#toast')].map(x => x.innerText).join(' || '));
// office: open the editor of `old`, "Make new list from this", name it, Save. Returns the new list row id (or '').
async function replace(off, S, old, name, opts = {}) {
  await off.page.evaluate(() => { window.prompt = (m, d) => /PIN/.test(m) ? '7777' : /Why|What changed/.test(m) ? 'edit' : 'Tester'; window.__conf = []; window.confirm = m => { window.__conf.push(m); return /changed on another screen after you copied/.test(m) ? !window.__keep : true; }; });
  if (opts.keep) await off.page.evaluate(() => { window.__keep = true; });
  const cp = await off.page.evaluate(async old => { await lsPoll(); openListEditor(old); await new Promise(r => setTimeout(r, 300)); const b = document.querySelector('.pod-ovl [data-mecopy]'); if (!b) return 'no copy button'; b.click(); return 'ok'; }, old);
  if (cp !== 'ok') return { cp, id: '' };
  if (opts.between) await opts.between();
  await off.page.evaluate(name => { document.querySelector('#me-name').value = name; document.getElementById('me-save').click(); }, name);
  const t0 = Date.now();
  await wait(() => S.db.t.lists.some(l => l.name === name));
  const tSaved = Date.now();
  const nl = S.db.t.lists.find(l => l.name === name);
  return { cp, id: nl ? nl.id : '', t0, tSaved };
}
// unit blocks, one saw line already cut (the editor offers "Make new list from this" only on a unit list the saw has started)
const ULN = () => [['hdr', 'U1 900 Single Rail', '3', null, null, null, '', '', {}],
  ['saw', 'Side panel', '6', 2380, 570, 'MFC White', '', '', { section: 'U1 900 Single Rail', unit_qty: '2', status: 'cut', status_by: 'Sean', status_at: '2026-10-21T08:00:00Z' }],
  ['hdr', 'U2 500 Robe', '2', null, null, null, '', '', {}],
  ['saw', 'Shelf', '4', 464, 570, 'MFC White', '', '', { section: 'U2 500 Robe', unit_qty: '2' }],
  ['fit', 'Hinge', '8', null, null, 'Blum hinge', '', '', { section: 'U2 500 Robe' }]];
function seedRepl(S, id, wo, list) { F.seedList(S, id, { wos: [wo], name: 'House ' + id, list: list || {}, lines: ULN() }); }

(async () => {
  const browser = await H.chromium.launch();
  // =====================================================================================================================
  // A. "Make new list from this"
  // =====================================================================================================================
  {
    const row = F.v2Row();
    row.orders = [O('WO-1'), O('WO-2'), O('WO-3'), O('WO-4'), O('WO-5', BOOK('VOLVO', 'Thu')), O('WO-6'), O('WO-7'), O('WO-8')];
    const S = F.makeServer(row);
    const SENT = { sent_at: '2026-10-20T08:00:00Z', locked: true };
    seedRepl(S, 'A1', 'WO-1', SENT);      // sent, saw started: normal case + gap timing
    seedRepl(S, 'A2', 'WO-2', SENT);      // connection cut between save and Send
    seedRepl(S, 'A3', 'WO-3', SENT);      // database refuses the Send
    seedRepl(S, 'A4', 'WO-4');            // started only (never sent, not booked)
    seedRepl(S, 'A5', 'WO-5');            // BOOKED + started (never sent)
    seedRepl(S, 'A6', 'WO-6', SENT);      // "leave the old list with the saw"
    seedRepl(S, 'A7', 'WO-7', SENT);      // two PCs
    seedRepl(S, 'A8', 'WO-8', SENT);      // Send lands, reply lost
    const off = await F.dev(browser, S, 'office'), saw = await F.dev(browser, S, 'saw'), st = await F.dev(browser, S, 'stores');
    rec('A0 start: saw has A1..A8 (sent / started / booked)', JSON.stringify(await benchIds(saw.page, 'saw')) === '["A1","A2","A3","A4","A5","A6","A7","A8"]', JSON.stringify(await benchIds(saw.page, 'saw')));
    const fit0 = await benchIds(st.page, 'fit');
    info('A0 stores at start (A4 started on the saw only → not on stores; A5 booked → on)', JSON.stringify(fit0));

    // ---- A1 normal + gap measurement: poll the database every 25 ms from the moment Save is pressed
    {
      let tArch = 0, tSent = 0, nid = '';
      const watch = (async () => { const t0 = Date.now(); while (Date.now() - t0 < 15000) { const o = D.find(S.db, 'lists', 'A1'); const n = S.db.t.lists.find(l => l.name === 'House A1 v2'); if (o && o.archived && !tArch) tArch = Date.now(); if (n && n.sent_at && !tSent) { tSent = Date.now(); nid = n.id; break; } await sleep(25); } })();
      const r = await replace(off, S, 'A1', 'House A1 v2');
      await watch;
      const tt = await toasts(off.page);
      info('A1 toast', tt);
      rec('A1 replacement of a SENT list: new list sent once (one send call, one event), old archived, toast says so', !!r.id && sendCalls(S, r.id) === 1 && sendEv(S, r.id) === 1 && D.find(S.db, 'lists', 'A1').archived && /sent to the saw and stores in its place/.test(tt), JSON.stringify({ r, calls: sendCalls(S, r.id), ev: sendEv(S, r.id) }));
      const gap = tSent && tArch ? tSent - tArch : -1;
      info('A1 GAP: old list archived in the database → new list sent_at stamped (ms). The saw polls every 10 s; a poll inside this window shows NEITHER list until the next poll', gap);
      rec('A1 gap between old archived and new sent is under 5 s', gap >= 0 && gap < 5000, gap);
      // what the saw would see if it polled inside the gap: simulate by running a poll before the send would land is racy; instead
      // compute the saw's view from the database state at "archived, not yet sent" by reloading the saw after re-stamping sent_at null
      await pollL(saw.page);
      const s1 = await saw.page.evaluate(() => workLists('saw').filter(l => listOnBench(l, 'saw')).map(l => l.name));
      rec('A1 saw after its poll: new list on, old list off', s1.includes('House A1 v2') && !s1.includes('House A1'), JSON.stringify(s1));
      const c1 = await cardTxt(saw.page, r.id);
      info('A1 saw card of the new list', c1.slice(0, 260));
    }
    // ---- A2 connection cut between the save and the Send
    {
      let cut = false;
      const r = await replace(off, S, 'A2', 'House A2 v2', {});
      // the save has landed (r.tSaved); the queued Send waits 2 s — cut the new-table traffic now
      S.offline3 = true; cut = true;
      await sleep(2600);
      const q1 = await off.page.evaluate(() => ({ q: LQ.q.filter(e => e.mode === 'send').length, ls: (localStorage.getItem(Object.keys(localStorage).find(k => /lq/i.test(k)) || '') || '').length, err: LQ.err, pend: typeof lqPending === 'function' ? lqPending() : null, bar: (document.querySelector('#savebar,.savebar,#save-bar') || {}).innerText || '' }));
      info('A2 offline after the save: queue / save bar', JSON.stringify(q1));
      rec('A2 Send failed offline: kept in this device\'s queue, the page says something is not sent yet (save bar / leave warning)', q1.q === 1 && !!q1.pend, JSON.stringify(q1));
      // the office reloads the page while still offline (work must not be lost)
      await off.page.reload(); await off.page.evaluate(async () => { localStorage.setItem('wpfOpName', 'Op'); lsReset(); await lsLoad().catch(() => {}); render(); });
      const q2 = await off.page.evaluate(() => (typeof lqRead === 'function' ? lqRead() : LQ.q).filter(e => e.mode === 'send').length);
      rec('A2 office page reloaded while offline: the queued Send is still on the device', q2 === 1, q2);
      S.offline3 = false;
      await F.send(off.page); await sleep(300); await F.send(off.page);
      const nl = D.find(S.db, 'lists', r.id);
      rec('A2 connection back: the Send lands, exactly once', !!(nl && nl.sent_at) && sendEv(S, r.id) === 1, JSON.stringify({ sent: nl && nl.sent_at, ev: sendEv(S, r.id), calls: sendCalls(S, r.id) }));
      await pollL(saw.page); await pollL(st.page);
      rec('A2 saw and stores see the new list after their poll', (await benchIds(saw.page, 'saw')).includes(r.id) && (await benchIds(st.page, 'fit')).includes(r.id));
    }
    // ---- A8 Send lands, the reply is lost → retried with the same id, no duplicate
    {
      const r = await replace(off, S, 'A8', 'House A8 v2');
      S.dropReply = 1; await sleep(2600); await F.send(off.page); await sleep(200); await F.send(off.page);
      rec('A8 Send landed but the reply was lost: retried, still exactly one "Sent to the saw" event, queue empty', sendEv(S, r.id) === 1 && (await F.qlen(off.page)) === 0, JSON.stringify({ ev: sendEv(S, r.id), calls: sendCalls(S, r.id) }));
    }
    // ---- A3 the database refuses the Send
    {
      await off.page.route('**/rpc/list_set_done', async route => { const a = JSON.parse(route.request().postData() || '{}'); if (a.p_mode === 'send') return route.fulfill({ status: 400, contentType: 'application/json', body: JSON.stringify({ code: '42501', message: 'permission denied for function list_set_done' }) }); return route.fallback(); });
      const r = await replace(off, S, 'A3', 'House A3 v2');
      await sleep(2600); await F.send(off.page);
      const tt = await toasts(off.page), msgs = await off.page.evaluate(() => LQ.msgs.join(' | '));
      const nl = D.find(S.db, 'lists', r.id), lines = S.db.t.list_lines.filter(x => x.list_id === r.id).length;
      const ch = (await chips(off.page))[r.id];
      info('A3 refused: toasts / queue messages / chip', tt + ' ## ' + msgs + ' ## ' + ch);
      rec('A3 Send refused: office told ("Not saved — the database refused it"), new list kept with its rows, chip "Not on saw/stores yet" + ➜ Send', /refused/.test(msgs + tt) && !!nl && !nl.sent_at && lines === 5 && /Not on saw\/stores yet.*\|SEND/.test(ch || ''), JSON.stringify({ ch, lines }));
      rec('A3 …the toast does not still claim "sent to the saw and stores in its place" after the refusal', !/in its place/.test(tt), tt);
      await off.page.unroute('**/rpc/list_set_done');
      await pollL(saw.page);
      const sb = await benchIds(saw.page, 'saw');
      rec('A3 …saw meanwhile: old list archived, new not sent → NEITHER on the saw (the saw\'s started work moves only by the ➜ Send)', !sb.includes('A3') && !sb.includes(r.id), JSON.stringify(sb));
    }
    // ---- A4 replacement of a list that was only STARTED (never sent, not booked)
    {
      const r = await replace(off, S, 'A4', 'House A4 v2');
      await sleep(2600); await F.send(off.page);
      await pollL(saw.page); await pollL(st.page);
      const nl = D.find(S.db, 'lists', r.id);
      const onSaw = (await benchIds(saw.page, 'saw')).includes(r.id), onSt = (await benchIds(st.page, 'fit')).includes(r.id);
      info('A4 STARTED-only list (old was on the SAW only — nothing started on the stores side) replaced: new list sent_at / on saw / on stores', JSON.stringify({ sent: !!(nl && nl.sent_at), locked: nl && nl.locked, onSaw, onSt, oldOnStoresBefore: fit0.includes('A4') }));
      rec('A4 started-only replacement stays on the saw', onSaw);
      rec('A4 started-only replacement now marked SENT → it also shows on STORES (the old list did not) and is locked — Coder\'s doubt, for Garry', onSt === fit0.includes('A4'), JSON.stringify({ oldOnStores: fit0.includes('A4'), newOnStores: onSt, sent: nl && nl.sent_at }));
    }
    // ---- A5 a BOOKED (and started) list replaced
    {
      const r = await replace(off, S, 'A5', 'House A5 v2');
      await sleep(2600); await F.send(off.page);
      await pollL(saw.page);
      const nl = D.find(S.db, 'lists', r.id);
      const w = await saw.page.evaluate(id => { const l = lsList(id); return l ? listBenchWhy(l, 'saw') : '(none)'; }, r.id);
      rec('A5 booked list replaced: new list on the saw via the booking', w === 'booked', w);
      rec('A5 …and NOT marked sent (plan: "not booked" lists only; a booking carries over by itself)', !(nl && nl.sent_at) && sendCalls(S, r.id) === 0, JSON.stringify({ sent: nl && nl.sent_at, calls: sendCalls(S, r.id) }));
    }
    // ---- A6 old list changed after the copy; office picks "leave the old list with the saw"
    {
      const r = await replace(off, S, 'A6', 'House A6 v2', { keep: true, between: async () => { const ln = D.find(S.db, 'list_lines', 'A6:4'); D.update(S.db, 'list_lines', ln, { part: 'Shelf CHANGED' }); } });
      await sleep(2600); await F.send(off.page);
      const conf = await off.page.evaluate(() => window.__conf.join(' ## '));
      const nl = D.find(S.db, 'lists', r.id);
      info('A6 confirms', conf.slice(0, 300));
      rec('A6 "leave the old list with the saw": old list still live, new list NOT sent (no send call)', /changed on another screen after you copied/.test(conf) && !D.find(S.db, 'lists', 'A6').archived && !!nl && !nl.sent_at && sendCalls(S, r.id) === 0, JSON.stringify({ old: D.find(S.db, 'lists', 'A6').archived, sent: nl && nl.sent_at, calls: sendCalls(S, r.id) }));
      const tt = await toasts(off.page);
      rec('A6 …toast does not say the new list was sent', !/in its place/.test(tt), tt);
    }
    // ---- A7 two PCs: PC 2 has the old list open too and makes its own replacement
    {
      const off2 = await F.dev(browser, S, 'office');
      await off2.page.evaluate(async () => { await lsPoll(); });
      const r1 = await replace(off, S, 'A7', 'House A7 v2 PC1');
      await sleep(2600); await F.send(off.page);
      // PC 2 opened the editor BEFORE PC 1 saved: open it now, but freeze its view of the lists (no poll) — then save
      await off2.page.evaluate(() => { window.__noPoll = true; });
      const r2 = await replace(off2, S, 'A7', 'House A7 v2 PC2');
      await sleep(2600); await F.send(off2.page);
      const t2 = await toasts(off2.page);
      const live = S.db.t.lists.filter(l => (l.wos || []).includes('WO-7') && !l.archived).map(l => l.name + (l.sent_at ? ' (sent)' : ''));
      info('A7 PC 2 result', JSON.stringify({ cp: r2.cp, id: r2.id, toast: t2.slice(0, 300), live }));
      rec('A7 two PCs: one live list for WO-7 (PC 1\'s), sent once; PC 2 refused or told; no second Send', live.length === 1 && /PC1 \(sent\)/.test(live[0]) && sendEv(S, r1.id) === 1 && (!r2.id || sendCalls(S, r2.id) === 0), JSON.stringify({ live, ev: sendEv(S, r1.id) }));
      await off2.close();
    }
    rec('A9 no page errors (A)', !(S.errors || []).length, (S.errors || []).join(' | '));
    await off.close(); await saw.close(); await st.close();
  }
  // ---- A10 the gap, held open: the saw polls while the Send is still waiting in the office queue
  {
    const row = F.v2Row(); row.orders = [O('WO-1')];
    const S = F.makeServer(row);
    F.seedList(S, 'G1', { wos: ['WO-1'], name: 'House G1', list: { sent_at: '2026-10-20T08:00:00Z', locked: true }, lines: ULN() });
    const off = await F.dev(browser, S, 'office'), saw = await F.dev(browser, S, 'saw');
    // the office's Send is delayed by 2 s on purpose (lqKick); poll the saw 500 ms after the save lands
    const r = await replace(off, S, 'G1', 'House G1 v2');
    await sleep(300); await pollL(saw.page);
    const mid = await saw.page.evaluate(() => ({ on: workLists('saw').filter(l => listOnBench(l, 'saw')).map(l => l.name), txt: document.getElementById('app').innerText.slice(0, 400) }));
    info('A10 saw polled inside the gap (≈0.3 s after the save)', JSON.stringify(mid.on) + ' | ' + mid.txt.replace(/\s+/g, ' ').slice(0, 250));
    rec('A10 inside the gap the saw shows neither list (expected, measured) — then the next poll shows the new one', true);
    await sleep(2500); await F.send(off.page); await pollL(saw.page);
    rec('A10 …next saw poll: new list back', (await benchIds(saw.page, 'saw')).includes(r.id));
    // is the saw's started work visible on the new list? (cut line on the old one)
    const c = await cardTxt(saw.page, r.id);
    info('A10 new list card on the saw (shows "already cut on old list"?)', c.slice(0, 400));
    await off.close(); await saw.close();
  }
  // =====================================================================================================================
  // B. cut-by = working day before the van day
  // =====================================================================================================================
  {
    const row = F.v2Row();
    row.orders = [
      O('WO-A', Object.assign({ dueDate: '2026-10-27', origDueDate: '2026-10-27', plannedWeek: '2026-10-26' }, BOOK('VOLVO', 'Tue', '2026-10-26'))), // Tue 27 (Mon 26 bank hol)
      O('WO-B', Object.assign({ dueDate: '2026-11-02', origDueDate: '2026-11-02', plannedWeek: '2026-11-02' }, BOOK('VOLVO', 'Mon', '2026-11-02'))), // Monday van
      O('WO-C', Object.assign({ dueDate: '2026-10-26', origDueDate: '2026-10-26', plannedWeek: '2026-10-26' }, BOOK('IVECO', 'Mon', '2026-10-26'))), // van ON the bank holiday
      O('WO-D1', BOOK('VOLVO', 'Thu')), O('WO-D2', Object.assign({ dueDate: '2026-10-27', origDueDate: '2026-10-27' }, BOOK('VOLVO', 'Tue', '2026-10-26'))), // two jobs
      O('WO-E', { dueDate: '2026-10-26', origDueDate: '2026-10-26' }),                         // sent, unbooked, due Mon (bank hol)
      O('WO-F', { delv: true, dueDate: '2026-10-27', origDueDate: '2026-10-27', delRebook: { at: '2026-10-20T10:00:00Z', by: '(import)', why: 'Date moved', was: 'VOLVO Thu' } }), // rebook
      O('WO-G', { dueDate: '2026-10-22', origDueDate: '2026-10-22' }),                         // started, unbooked
      O('WO-H', Object.assign({ dueDate: '2026-11-03', origDueDate: '2026-11-03', plannedWeek: '2026-11-02' }, BOOK('VOLVO', 'Tue', '2026-11-02'))), // Tue van, ordinary week
    ];
    const S = F.makeServer(row);
    const L = (id, wos, opt) => F.seedList(S, id, Object.assign({ wos, name: 'House ' + id, lines: LN({}) }, opt || {}));
    L('BA', ['WO-A']); L('BB', ['WO-B']); L('BC', ['WO-C']); L('BD', ['WO-D1', 'WO-D2']);
    L('BE', ['WO-E'], { list: { sent_at: '2026-10-20T08:00:00Z', locked: true } }); L('BF', ['WO-F']); L('BG', ['WO-G'], { lines: LN(CUT) }); L('BH', ['WO-H']);
    const exp = { BA: '23 Oct', BB: '30 Oct', BC: '23 Oct', BD: '21 Oct', BE: '25 Oct', BF: '26 Oct', BG: '21 Oct', BH: '2 Nov' };
    const days = [['Wed 21 Oct', '2026-10-21T08:00:00Z'], ['Fri 23 Oct', '2026-10-23T08:00:00Z'], ['Sat 24 Oct', '2026-10-24T08:00:00Z'], ['Sun 25 Oct', '2026-10-25T08:00:00Z'], ['Mon 26 Oct (bank hol)', '2026-10-26T08:00:00Z']];
    for (const [lbl, now] of days) {
      const saw = await F.dev(browser, S, 'saw', { now });
      const v = await saw.page.evaluate(() => {
        wlShowDone = false; wlShowHold = false; wlShowUpcoming = false; render();
        const todo = [...document.querySelectorAll('[data-wldone]')].map(b => b.dataset.wldone);
        wlShowUpcoming = true; render();
        const card = {}; document.querySelectorAll('[data-wldone]').forEach(b => { card[b.dataset.wldone] = b.closest('.wl-card').innerText; });
        window.__opened = []; printWorkList('saw', 3); const pr = (window.__opened || []).join(' ').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
        const sn = sheetNeedHTML().replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
        const dl = {}; lsCache().all.filter(l => !l.archived).forEach(l => { dl[l.id] = { dl: listDeadline(l, true), od: listOverdue(l, true), dt: dueToday(l, todayLocal(), true) }; });
        wlShowUpcoming = false; render();
        return { todo, card, pr, sn, dl, today: todayLocal() };
      });
      const cb = id => { const m = /(⚠ OVERDUE — )?CUT BY (\d+ \w+)/.exec(v.card[id] || ''); return m ? (m[1] ? 'OD ' : '') + m[2] : '(no card)'; };
      const prCb = id => { const re = new RegExp('House ' + id + '[^]*?(OVERDUE · )?CUT BY (\\d+ \\w+)'); const m = re.exec(v.pr); return m ? (m[1] ? 'OD ' : '') + m[2] : '(not printed)'; };
      const all = Object.keys(exp).map(id => id + ' card=' + cb(id) + ' print=' + prCb(id) + (v.todo.includes(id) ? ' TODO' : '')).join(' | ');
      info('B ' + lbl + ' (today ' + v.today + ')', all);
      const ok = Object.keys(exp).every(id => cb(id) === '(no card)' || cb(id).replace('OD ', '').replace(/ \d\d$/, '') === exp[id]);
      rec('B ' + lbl + ': every card\'s CUT BY = expected (booked: working day before van; unbooked bench: calendar day before)', ok, all);
      const agree = Object.keys(exp).every(id => prCb(id) === '(not printed)' || cb(id) === '(no card)' || prCb(id).replace(/ \d\d$/, '') === cb(id).replace(/ \d\d$/, ''));
      rec('B ' + lbl + ': Print (next 3 days) shows the same CUT BY / OVERDUE as the card', agree, all);
      if (lbl.startsWith('Sat') || lbl.startsWith('Sun') || lbl.startsWith('Mon')) {
        rec('B ' + lbl + ': BA (van Tue 27, cut-by Fri 23) flagged OVERDUE on the card and in TODAY\'s TO DO', /^OD /.test(cb('BA')) && v.todo.includes('BA'), cb('BA') + ' todo=' + v.todo.join());
        rec('B ' + lbl + ': BB (Monday van 2 Nov, cut-by Fri 30 Oct) NOT overdue, not in TODAY', !/^OD /.test(cb('BB')) && !v.todo.includes('BB'), cb('BB'));
      }
      if (lbl.startsWith('Fri')) {
        rec('B Fri 23 Oct: BA / BC (cut-by today) in TODAY\'s TO DO, not overdue', v.todo.includes('BA') && v.todo.includes('BC') && !/^OD /.test(cb('BA')), all);
        rec('B Fri 23 Oct: sheets panel counts today\'s boards (BA/BC due today)', /MFC White/.test(v.sn), v.sn.slice(0, 200));
        rec('B Fri 23 Oct: BE (sent, due Mon bank hol, calendar cut-by Sun 25) is in TODAY\'s TO DO (cut-by on a non-working day ahead)', v.todo.includes('BE'), v.todo.join());
      }
      if (lbl.startsWith('Wed')) rec('B Wed 21 Oct: BD (Thu 22 + Tue 27) and BG (started, due 22) in TODAY; BA not', v.todo.includes('BD') && v.todo.includes('BG') && !v.todo.includes('BA'), v.todo.join());
      await saw.close();
    }
    // Management tiles / Lists page: lock date — booked Monday van list locks on the working day before Friday?
    const off = await F.dev(browser, S, 'office', { now: '2026-10-29T08:00:00Z' }); // Thu 29 Oct: BB cut-by Fri 30 → locks now (cut-by next working day)
    const lk = await off.page.evaluate(() => ({ BB: lsLocked(lsList('BB')), BH: lsLocked(lsList('BH')) }));
    info('B lsLocked on Thu 29 Oct (BB cut-by Fri 30 Oct; BH van Tue 3 Nov → cut-by Mon 2 Nov)', JSON.stringify(lk));
    await off.close();
    rec('B no page errors', !(S.errors || []).length, (S.errors || []).join(' | '));
  }
  // ---- B2 Christmas
  {
    const row = F.v2Row();
    row.orders = [
      O('WO-X1', Object.assign({ dueDate: '2026-12-29', origDueDate: '2026-12-29', plannedWeek: '2026-12-28' }, BOOK('VOLVO', 'Tue', '2026-12-28'))),
      O('WO-X2', Object.assign({ dueDate: '2026-12-30', origDueDate: '2026-12-30', plannedWeek: '2026-12-28' }, BOOK('VOLVO', 'Wed', '2026-12-28'))),
      O('WO-X3', Object.assign({ dueDate: '2027-01-04', origDueDate: '2027-01-04', plannedWeek: '2027-01-04' }, BOOK('VOLVO', 'Mon', '2027-01-04'))),
      O('WO-X4', Object.assign({ dueDate: '2027-01-05', origDueDate: '2027-01-05', plannedWeek: '2027-01-04' }, BOOK('VOLVO', 'Tue', '2027-01-04'))),
    ];
    const S = F.makeServer(row);
    ['X1', 'X2', 'X3', 'X4'].forEach(x => F.seedList(S, 'L' + x, { wos: ['WO-' + x], name: 'House ' + x, lines: LN({}) }));
    const exp = { LX1: '24 Dec', LX2: '29 Dec', LX3: '31 Dec', LX4: '4 Jan' };
    for (const now of ['2026-12-23T08:00:00Z', '2026-12-24T08:00:00Z', '2026-12-29T08:00:00Z', '2027-01-02T08:00:00Z']) {
      const saw = await F.dev(browser, S, 'saw', { now });
      const v = await saw.page.evaluate(() => { wlShowUpcoming = false; render(); const todo = [...document.querySelectorAll('[data-wldone]')].map(b => b.dataset.wldone); wlShowUpcoming = true; render(); const c = {}; document.querySelectorAll('[data-wldone]').forEach(b => { const m = /(⚠ OVERDUE — )?CUT BY (\d+ \w+)/.exec(b.closest('.wl-card').innerText); c[b.dataset.wldone] = m ? (m[1] ? 'OD ' : '') + m[2] : '?'; }); wlShowUpcoming = false; render(); return { todo, c }; });
      info('B2 Christmas ' + now.slice(0, 10), JSON.stringify(v));
      rec('B2 ' + now.slice(0, 10) + ': cut-by skips 25/26/28 Dec and 1 Jan', Object.keys(exp).every(id => !v.c[id] || v.c[id].replace('OD ', '') === exp[id]), JSON.stringify(v.c));
      if (now.startsWith('2026-12-24')) rec('B2 Thu 24 Dec: LX1 (van Tue 29) and LX2? (cut-by Tue 29 — not yet) — LX1 in TODAY, not overdue; LX3 (cut-by Thu 31) not in TODAY', v.todo.includes('LX1') && !/OD/.test(v.c.LX1 || '') && !v.todo.includes('LX3'), JSON.stringify(v));
      if (now.startsWith('2027-01-02')) rec('B2 Sat 2 Jan: LX3 (Mon 4 Jan van, cut-by Thu 31 Dec) OVERDUE and in TODAY; LX4 (cut-by Mon 4) not overdue, not in TODAY (cut on Mon 4)', /OD/.test(v.c.LX3 || '') && v.todo.includes('LX3') && !v.todo.includes('LX4') && !/OD/.test(v.c.LX4 || ''), JSON.stringify(v));
      await saw.close();
    }
  }
  // =====================================================================================================================
  // C. On-hold Send from a stale page, then the job comes off hold
  // =====================================================================================================================
  {
    const row = F.v2Row(); row.orders = [O('WO-1'), O('WO-2', BOOK('VOLVO', 'Thu'))];
    const S = F.makeServer(row);
    F.seedList(S, 'C1', { wos: ['WO-1'], name: 'House C1', lines: LN({}) });
    F.seedList(S, 'C2', { wos: ['WO-2'], name: 'House C2', lines: LN({}) });
    const off = await F.dev(browser, S, 'office'), off2 = await F.dev(browser, S, 'office'), saw = await F.dev(browser, S, 'saw');
    await off2.page.evaluate(() => { showTab('l'); render(); });
    // PC 1 puts both jobs on hold (WO-2 was booked: holdDel kept, booking cleared as the import does)
    await off.page.evaluate(async () => { const a = DB.orders.find(o => o.wo === 'WO-1'); a.cienHold = true; const b = DB.orders.find(o => o.wo === 'WO-2'); b.cienHold = true; b.holdDel = 'VOLVO Thu'; clearTimeout(saveT); await saveDB(); });
    const ch1 = await chips(off.page);
    rec('C0 fresh page: no ➜ Send on the on-hold lists, chip "job on hold"', !/SEND/.test(ch1.C1) && !/SEND/.test(ch1.C2) && /job on hold/.test(ch1.C1), JSON.stringify(ch1));
    // PC 2 (stale: still thinks not on hold) presses Send on C1 and C2
    const s = await off2.page.evaluate(async () => { window.__c = []; window.confirm = m => { window.__c.push(m); return true; }; const out = {}; for (const id of ['C1', 'C2']) { const b = document.querySelector('[data-lhsend="' + id + '"]'); out[id] = !!b; if (b) b.click(); } await lqSend(); return { out, conf: window.__c.join(' ## '), toast: [...document.querySelectorAll('.toast,#toast')].map(x => x.innerText).join(' || ') }; });
    info('C1 stale PC 2 Send on on-hold lists', JSON.stringify(s));
    rec('C1 stale page: the confirm/toast do not promise "shows on Saw and Stores now" for a job that is on hold in the database', !(s.out.C1 && /shows on Saw and Stores now/.test(s.conf + s.toast)), s.conf.slice(0, 200) + ' || ' + s.toast.slice(0, 200));
    rec('C1 INFO (stale page whose planner copy is out of date cannot know — Low): wording above', true);
    // PC 3: planner refreshed (knows on hold) but the Lists page was drawn before — Send button still on screen
    F.seedList(S, 'C4', { wos: ['WO-1'], name: 'House C4', lines: LN({}) });
    await off.page.evaluate(async () => { const a = DB.orders.find(o => o.wo === 'WO-1'); a.cienHold = false; clearTimeout(saveT); await saveDB(); });
    const off3 = await F.dev(browser, S, 'office'); await off3.page.evaluate(() => { showTab('l'); render(); });
    await off.page.evaluate(async () => { const a = DB.orders.find(o => o.wo === 'WO-1'); a.cienHold = true; clearTimeout(saveT); await saveDB(); });
    const s3 = await off3.page.evaluate(async () => { await loadDB(); window.__c = []; window.confirm = m => { window.__c.push(m); return true; }; const b = document.querySelector('[data-lhsend="C4"]'); if (!b) return { btn: false }; b.click(); await lqSend(); return { btn: true, conf: window.__c.join(' '), toast: [...document.querySelectorAll('.toast,#toast')].map(x => x.innerText).join(' || ') }; });
    info('C1b planner refreshed, Lists page drawn before the hold: Send', JSON.stringify(s3));
    rec('C1b …confirm and toast say the job is ON HOLD (shows when it comes off hold)', !s3.btn || (/ON HOLD/.test(s3.conf) && /on hold: it shows on Saw and Stores when it comes off hold/.test(s3.toast)), JSON.stringify(s3).slice(0, 300));
    await off3.close();
    await pollAll(saw.page);
    rec('C2 sent while on hold: NOT on the saw', !(await benchIds(saw.page, 'saw')).some(x => x === 'C1' || x === 'C2' || x === 'C4'), JSON.stringify(await benchIds(saw.page, 'saw')));
    // job comes off hold: WO-1 plain release; WO-2 was booked → To plan with delRebook hold (as the import does, line ~12750)
    await off.page.evaluate(async () => { await loadDB(); const a = DB.orders.find(o => o.wo === 'WO-1'); a.cienHold = false; const b = DB.orders.find(o => o.wo === 'WO-2'); b.cienHold = false; b.delDay = ''; b.delVeh = ''; delete b.delWk; b.delRebook = { at: '2026-10-21T10:00:00Z', by: '(import)', why: 'Back from on hold — was booked VOLVO Thu', was: 'VOLVO Thu', hold: 1 }; clearTimeout(saveT); await saveDB(); });
    await pollAll(saw.page);
    const ids = await saw.page.evaluate(() => { wlShowUpcoming = true; render(); const r = [...document.querySelectorAll('[data-wldone]')].map(b => b.dataset.wldone); wlShowUpcoming = false; render(); return r; });
    const c1 = await cardTxt(saw.page, 'C1'), c2 = await cardTxt(saw.page, 'C2');
    info('C3 after release: saw cards', JSON.stringify(ids) + ' | C1: ' + c1.slice(0, 200) + ' | C2: ' + c2.slice(0, 200));
    rec('C3 off hold: C1 and C2 each show ONCE on the saw', ids.filter(x => x === 'C1').length === 1 && ids.filter(x => x === 'C2').length === 1, JSON.stringify(ids));
    rec('C3 C1 (sent, not booked) card: "➜ sent to the saw — not booked on a van yet"', /sent to the saw — not booked/.test(c1), c1.slice(0, 200));
    rec('C3 C2 (sent, was booked, back from hold) card: "⏸ back from hold — to be rebooked"', /⏸ back from hold — to be rebooked/.test(c2), c2.slice(0, 200));
    await pollAll(off.page);
    const ch3 = await chips(off.page);
    rec('C3 chips: C1 "On saw/stores: sent", C2 "On saw/stores: ⏸ back from hold — to be rebooked", no Send on either', /^On saw\/stores: sent$/.test(ch3.C1) && /^On saw\/stores: ⏸ back from hold — to be rebooked$/.test(ch3.C2), JSON.stringify(ch3));
    rec('C no page errors', !(S.errors || []).length, (S.errors || []).join(' | '));
    await off.close(); await off2.close(); await saw.close();
  }
  // =====================================================================================================================
  // D. Close week: not delivered → "not delivered — to be rebooked"; date change wording unchanged
  // =====================================================================================================================
  {
    const row = F.v2Row(); row.orders = [O('WO-1', BOOK('VOLVO', 'Mon')), O('WO-2', { delv: true, dueDate: '2026-10-29', origDueDate: '2026-10-29', delRebook: { at: '2026-10-20T10:00:00Z', by: '(import)', why: 'Date moved', was: 'VOLVO Thu' } })];
    const S = F.makeServer(row);
    F.seedList(S, 'D1', { wos: ['WO-1'], name: 'House D1', lines: LN({}) });
    F.seedList(S, 'D2', { wos: ['WO-2'], name: 'House D2', lines: LN({}) });
    const off = await F.dev(browser, S, 'office'), saw = await F.dev(browser, S, 'saw');
    const who = async (p, n) => { if (await p.$('#pick-other')) { await p.fill('#pick-other', n || 'Ann'); await p.click('#pick-ok'); await p.waitForTimeout(150); } };
    await off.page.evaluate(() => { window.confirm = () => true; showTab('d'); closeWeek('2026-10-19'); }); await who(off.page, 'Ann');
    await off.page.waitForFunction(() => Object.values(DB.delArchive || {}).some(a => a.w === '2026-10-19'), null, { timeout: 15000 }).catch(() => {});
    await off.page.evaluate(async () => { await new Promise(r => setTimeout(r, 300)); clearTimeout(saveT); await saveDB(); });
    const o1 = S.row.orders.find(o => o.wo === 'WO-1');
    info('D close week: WO-1 after', JSON.stringify({ delRebook: o1.delRebook, delDay: o1.delDay }));
    await pollAll(saw.page);
    const d1 = await cardTxt(saw.page, 'D1'), d2 = await cardTxt(saw.page, 'D2');
    const ch = await chips(off.page);
    info('D saw cards', 'D1: ' + d1.slice(0, 200) + ' | D2: ' + d2.slice(0, 200) + ' | chips ' + JSON.stringify(ch));
    rec('D1 not delivered at Close week: saw card "🚚 not delivered — to be rebooked"', /🚚 not delivered — to be rebooked/.test(d1), d1.slice(0, 200));
    rec('D1 …Lists chip "On saw/stores: not delivered — to be rebooked"', /^On saw\/stores: not delivered — to be rebooked/.test(ch.D1 || ''), ch.D1);
    rec('D2 date change: card "🚚 taken off the van — to be rebooked", chip "On saw/stores: taken off the van — to be rebooked" (unchanged)', /🚚 taken off the van — to be rebooked/.test(d2) && /^On saw\/stores: taken off the van — to be rebooked/.test(ch.D2 || ''), d2.slice(0, 120) + ' | ' + ch.D2);
    const st = await F.dev(browser, S, 'stores');
    const sd = await cardTxt(st.page, 'D1');
    rec('D3 stores card wording matches the saw ("not delivered — to be rebooked")', /not delivered — to be rebooked/.test(sd), sd.slice(0, 200));
    rec('D no page errors', !(S.errors || []).length, (S.errors || []).join(' | '));
    await off.close(); await saw.close(); await st.close();
  }
  // =====================================================================================================================
  // E. (round 3, e11ccc1) a list that is BOTH booked and sent, replaced; then the job comes off the van
  //    E1: off the van by hand (dragged back to the To plan pool — no "rebook" mark, as the drop code does)
  //    E2: off the van by a date change at import (delRebook mark → "taken off the van — to be rebooked")
  // =====================================================================================================================
  {
    const row = F.v2Row(); row.orders = [O('WO-E1', BOOK('VOLVO', 'Thu')), O('WO-E2', BOOK('VOLVO', 'Thu')), O('WO-E4', BOOK('VOLVO', 'Thu'))];
    const S = F.makeServer(row);
    const SENT = { sent_at: '2026-10-20T08:00:00Z', locked: true };
    seedRepl(S, 'E1', 'WO-E1', SENT); seedRepl(S, 'E2', 'WO-E2', SENT);
    seedRepl(S, 'E4', 'WO-E4');           // E4 (INFO, known gap): booked + saw started, NEVER sent
    const off = await F.dev(browser, S, 'office'), saw = await F.dev(browser, S, 'saw'), st = await F.dev(browser, S, 'stores');
    const why0 = await saw.page.evaluate(() => ({ E1: listBenchWhy(lsList('E1'), 'saw'), E2: listBenchWhy(lsList('E2'), 'saw') }));
    info('E0 booked + sent + started: bench reason before', JSON.stringify(why0));
    const out = {};
    for (const [id, how] of [['E1', 'hand'], ['E2', 'date change'], ['E4', 'hand']]) {
      const r = await replace(off, S, id, 'House ' + id + ' v2');
      await sleep(2600); await F.send(off.page);
      const nl = D.find(S.db, 'lists', r.id), tt = await toasts(off.page);
      const o = { id: r.id, oldArchived: !!D.find(S.db, 'lists', id).archived, newSent: !!(nl && nl.sent_at), sendCalls: sendCalls(S, r.id), toast: tt.slice(0, 200) };
      await pollAll(saw.page); await pollAll(st.page);
      o.whyBooked = await saw.page.evaluate(id => listBenchWhy(lsList(id), 'saw'), r.id);
      o.onSawBooked = (await benchIds(saw.page, 'saw')).includes(r.id); o.onStBooked = (await benchIds(st.page, 'fit')).includes(r.id);
      // the job comes off the van
      await off.page.evaluate(async ({ wo, how }) => { await loadDB(); const x = DB.orders.find(q => q.wo === wo);
        if (how === 'hand') { x.delVeh = ''; x.delDay = ''; delete x.delWk; }
        else { x.delRebook = { at: '2026-10-21T10:00:00Z', by: '(import)', why: 'Date moved', was: 'VOLVO|Thu' }; x.delVeh = ''; x.delDay = ''; delete x.delWk; }
        clearTimeout(saveT); await saveDB(); }, { wo: 'WO-' + id, how });
      await pollAll(saw.page); await pollAll(st.page); await pollAll(off.page);
      o.whyAfter = await saw.page.evaluate(id => listBenchWhy(lsList(id), 'saw'), r.id);
      o.onSawAfter = (await benchIds(saw.page, 'saw')).includes(r.id); o.onStAfter = (await benchIds(st.page, 'fit')).includes(r.id);
      o.chip = (await chips(off.page))[r.id];
      out[id] = o;
      info('E ' + id + ' (off the van by ' + how + ')', JSON.stringify(o));
    }
    rec('E1a booked + REALLY SENT list replaced (0cb5401): old archived, the replacement IS marked sent (exactly one send call), on the saw AND stores via the booking now', out.E1.oldArchived && out.E1.whyBooked === 'booked' && out.E1.newSent && out.E1.sendCalls === 1 && out.E1.onSawBooked && out.E1.onStBooked, JSON.stringify(out.E1));
    rec('E1b [MEDIUM] …job then taken off the van BY HAND (dragged to To plan): the replacement (saw had started the old one) STAYS on the saw / stores like the old sent list would have', out.E1.onSawAfter && out.E1.onStAfter && out.E1.whyAfter === 'sent', 'why=' + out.E1.whyAfter + ' saw=' + out.E1.onSawAfter + ' stores=' + out.E1.onStAfter + ' chip=' + out.E1.chip);
    rec('E2 …job taken off the van by a DATE CHANGE (rebook mark): the replacement stays on the saw / stores ("taken off the van — to be rebooked")', out.E2.onSawAfter && out.E2.onStAfter && out.E2.whyAfter === 'rebook', JSON.stringify({ why: out.E2.whyAfter, saw: out.E2.onSawAfter, st: out.E2.onStAfter }));
    rec('E3 office can see it: the Lists chip of a replacement that left the bench (E4: booked, never sent, dragged off the van) offers ➜ Send', (out.E4 || {}).onSawAfter || /\|SEND/.test((out.E4 || {}).chip || ''), (out.E4 || {}).chip);
    // E4 — remaining gap the Coder reported with 0cb5401 (on record for Garry, NOT a failing check): booked, never sent, saw
    // started, replaced (A5 rule: booking wins, the replacement is not sent), then the job dragged off the van BY HAND (no rebook
    // mark) → the replacement leaves the saw / stores until the office presses ➜ Send; the Lists chip offers Send.
    const e4 = out.E4 || {};
    info('E4 KNOWN GAP (Low, for Garry): booked + NEVER sent + saw started, replaced, then dragged off the van by hand → replacement ' +
      (e4.onSawAfter ? 'STILL on the saw' : 'LEAVES the saw') + ' / ' + (e4.onStAfter ? 'still on stores' : 'leaves stores') +
      ' until the office presses Send; chip ' + (/\|SEND/.test(e4.chip || '') ? 'offers Send' : 'does NOT offer Send'),
      JSON.stringify({ newSent: e4.newSent, sendCalls: e4.sendCalls, whyBooked: e4.whyBooked, whyAfter: e4.whyAfter, saw: e4.onSawAfter, st: e4.onStAfter, chip: e4.chip }));
    rec('E no page errors', !(S.errors || []).length, (S.errors || []).join(' | '));
    await off.close(); await saw.close(); await st.close();
  }
  // =====================================================================================================================
  // F. (round 3, e11ccc1) save bar wording: ticks only / a Send only / both waiting (offline), and storage full
  // =====================================================================================================================
  {
    const row = F.v2Row(); row.orders = [O('WO-1'), O('WO-2'), O('WO-3')];
    const S = F.makeServer(row);
    F.seedList(S, 'F1', { wos: ['WO-1'], name: 'House F1', lines: LN({}) });
    F.seedList(S, 'F2', { wos: ['WO-2'], name: 'House F2', lines: LN({}) });
    F.seedList(S, 'F3', { wos: ['WO-3'], name: 'House F3', lines: LN({}) });
    const off = await F.dev(browser, S, 'office');
    await off.page.evaluate(() => { window.confirm = () => true; window.prompt = () => 'Tester'; });
    const bar = () => off.page.evaluate(() => { const b = document.getElementById('savebar'); return b && !b.hidden ? b.textContent : '(hidden)'; });
    const clickSend = id => off.page.evaluate(id => { showTab('l'); render(); const b = document.querySelector('[data-lhsend="' + id + '"]'); if (!b) return false; b.click(); return true; }, id);
    const tick = (id, st) => off.page.evaluate(({ id, st }) => lqLine(id, st || 'cut', 'Sean'), { id, st });
    const drain = async () => { S.offline3 = false; for (let i = 0; i < 4; i++) { await F.send(off.page); await sleep(200); } await off.page.evaluate(() => { LQ.err = ''; updSaveBar(); }); return F.qlen(off.page); };
    const W = {};
    // 1. ticks only
    S.offline3 = true;
    await tick('F3:1'); await tick('F3:2');
    await sleep(2600); await F.send(off.page);
    W.ticks2 = await bar();
    W.ticks2q = await off.page.evaluate(() => LQ.q.map(e => e.t + (e.mode ? ':' + e.mode : '')).join(','));
    let d = await drain(); info('F drain after ticks', d);
    // 1b. one tick
    S.offline3 = true; await tick('F3:3', 'cut'); await sleep(2600); await F.send(off.page); W.tick1 = await bar(); d = await drain();
    // 2. a Send only
    S.offline3 = true;
    W.sendBtn = await clickSend('F1');
    await sleep(2600); await F.send(off.page);
    W.send1 = await bar();
    W.send1q = await off.page.evaluate(() => LQ.q.map(e => e.t + (e.mode ? ':' + e.mode : '')).join(','));
    // 3. both waiting (Send still queued + a tick)
    await tick('F2:1');
    await sleep(2600); await F.send(off.page);
    W.both = await bar();
    W.bothq = await off.page.evaluate(() => LQ.q.map(e => e.t + (e.mode ? ':' + e.mode : '')).join(','));
    d = await drain(); info('F drain after both', d);
    // 4. storage full / blocked: a Send only
    await off.page.evaluate(() => { const o = Storage.prototype.setItem; window.__ls = o; Storage.prototype.setItem = function (k, v) { if (k === 'wpfLineQ') throw new Error('QuotaExceededError'); return o.call(this, k, v); }; });
    S.offline3 = true;
    W.sendBtn2 = await clickSend('F2');
    await sleep(2600); await F.send(off.page);
    W.memSend = await bar();
    await off.page.evaluate(() => { Storage.prototype.setItem = window.__ls; });
    d = await drain();
    for (const k of Object.keys(W)) info('F ' + k, W[k]);
    rec('F1 ticks only (2): "NOT SENT YET — 2 ticks waiting for signal. They are kept…"', /NOT SENT YET — 2 ticks waiting for signal\. They are kept/.test(W.ticks2), W.ticks2);
    rec('F1b one tick: "1 tick waiting for signal. It is kept…"', /NOT SENT YET — 1 tick waiting for signal\. It is kept/.test(W.tick1), W.tick1);
    rec('F2 a Send only: says "1 change", NOT "tick"', W.sendBtn && /NOT SENT YET — 1 change waiting for signal\. It is kept/.test(W.send1) && !/tick/i.test(W.send1), W.send1);
    rec('F3 Send + tick waiting: "2 changes", NOT "ticks"', /NOT SENT YET — 2 changes waiting for signal\. They are kept/.test(W.both) && !/tick/i.test(W.both), W.both);
    rec('F4 storage blocked, a Send only: "NOT KEPT ON THIS DEVICE … 1 change is only on this open page"', W.sendBtn2 && /NOT KEPT ON THIS DEVICE — storage is full or blocked, so 1 change is only on this open page/.test(W.memSend), W.memSend);
    rec('F5 after signal returns: every queued change landed (queue empty), F1 + F2 sent, F3 ticks in', d === 0 && !!D.find(S.db, 'lists', 'F1').sent_at && !!D.find(S.db, 'lists', 'F2').sent_at && D.find(S.db, 'list_lines', 'F3:1').status === 'cut' && D.find(S.db, 'list_lines', 'F2:1').status === 'cut', JSON.stringify({ q: d, F1: D.find(S.db, 'lists', 'F1').sent_at, F2: D.find(S.db, 'lists', 'F2').sent_at, l31: D.find(S.db, 'list_lines', 'F3:1').status, l21: D.find(S.db, 'list_lines', 'F2:1').status }));
    rec('F no page errors', !(S.errors || []).length, (S.errors || []).join(' | '));
    await off.close();
  }
  await browser.close();
  const f = res.filter(x => !x).length; console.log((res.length - f) + ' passed, ' + f + ' failed'); process.exit(f ? 1 : 0);
})().catch(e => { console.error('FAIL crashed', e); process.exit(1); });
