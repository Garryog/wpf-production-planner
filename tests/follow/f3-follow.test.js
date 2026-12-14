// Tester round 1 — F3 (Garry 11 Dec: "yes"): a list whose jobs have all shipped but still has rows WAITING on material stays on
// Saw / Stores for those rows only ("📦 job shipped — items to follow"); TO DO once released; counts include them; Shipped card
// "⚠ n waiting"; never back on the Capacity Board. Fake Supabase only (list store v1: holds in settings).
// Run: node tests/follow/f3-follow.test.js
const L = require('./lib');
const { H, makeServer, open, rec, info, NOW, W0, S7, S8, S9, O, SH, w } = L;
const ROWS = [{ k: 'saw', item: 'Side panel', qty: 2, L: 2400, W: 600, mat: 'MFC White', note: '' }, { k: 'saw', item: 'Top panel', qty: 1, L: 1200, W: 600, mat: 'MFC White', note: '' },
  { k: 'fit', item: 'Hinge 110', qty: 4, mat: 'Blum', note: '' }, { k: 'fit', item: 'Handle bar', qty: 2, mat: 'Hafele', note: '' }];
const lst = (id, name, wos, x) => Object.assign({ id, wb: 'WB', sheet: id, name, project: 'Ballymore Phase 2', saw: 1, fit: 1, wos, up: NOW }, x);

(async () => {
  const browser = await H.chromium.launch();
  try {
    const orders = [O('WO-F1', SH({ delv: false, dueDate: '2026-12-17' })), O('WO-F2', SH({ delv: false })), O('WO-F3', { delv: false, step: S7, cienStep: S7 }),
      O('WO-D1', SH({ delv: false, dueDate: '2026-12-17' })), O('WO-B1', SH({ delv: false, dueDate: '2026-12-17' }))];
    const settings = { lists: [lst('LF', 'Follow single F1', ['WO-F1']), lst('LS', 'Shared F2 F3', ['WO-F2', 'WO-F3']), lst('LD', 'Signed off D1', ['WO-D1']), lst('LB', 'Back to board B1', ['WO-B1'])],
      listWBs: { WB: { project: 'Ballymore Phase 2', sheets: { LF: ROWS, LS: ROWS, LD: ROWS, LB: ROWS } } } };
    const S = makeServer({ id: 'main', version: 1, nid: 90, settings, orders });
    const A = await open(browser, S, { now: NOW }); const p = A.page;
    // hold 1 saw + 1 fit row on each list; LD: saw signed off BEFORE the hold of its second saw row
    await p.evaluate(() => { const L = lists(); const k = (l, i) => rowKey(listRows(l)[i]);
      L.forEach(l => { holdRows(l, [k(l, 0)], 'saw', 'T'); holdRows(l, [k(l, 2)], 'fit', 'T'); });
      const d = L.find(l => l.id === 'LD'); DB.listDone = DB.listDone || {}; DB.listDone.LD = { saw: { at: '2026-12-15T10:00:00Z', by: 'Sean' } }; render(); });
    const st = () => p.evaluate(async () => {
      const L = Object.fromEntries(lists().map(l => [l.id, l]));
      const why = Object.fromEntries(Object.entries(L).map(([id, l]) => [id, { saw: listBenchWhy(l, 'saw'), fit: listBenchWhy(l, 'fit'), todoS: listOnTodo(l, 'saw'), todoF: listOnTodo(l, 'fit'), tick: tickableRows(l, 'saw').map(r => r.item).concat(tickableRows(l, 'fit').map(r => r.item)) }]));
      const page = async (mode, tab) => { wlShowDone = tab === 'done'; wlShowHold = tab === 'hold'; wlShowUpcoming = true; const d = document.getElementById('app'); renderWorkList(d, mode); await new Promise(r => setTimeout(r, 20)); const t = d.innerText; const h = d.innerHTML; wlShowDone = wlShowHold = false; return { t, h }; };
      const sT = await page('saw', 'todo'), sH = await page('saw', 'hold'), sD = await page('saw', 'done'), fT = await page('fit', 'todo'), fH = await page('fit', 'hold');
      const dash = (() => { const d = document.createElement('div'); renderDash(d); return d.innerText; })();
      showTab('h'); render(); const card = wo => { const c = [...document.querySelectorAll('.sh-card')].find(c => c.innerText.includes(wo)); return c ? (c.innerText.match(/⚠ \d+ waiting/) || ['none'])[0] : 'no card'; };
      const cards = { F1: card('WO-F1'), F2: card('WO-F2'), D1: card('WO-D1') }, badge = (document.getElementById('shipcnt') || {}).textContent;
      showTab('b'); render(); const bt = document.getElementById('app').innerText;
      const chips = Object.fromEntries(Object.values(L).map(l => [l.id, (lsBenchChip(l) || '').replace(/<[^>]+>/g, '')]));
      let pr = ''; const ow = window.open; window.open = () => ({ document: { write: h => { pr += h; }, close() {}, open() {} }, focus() {}, print() {}, close() {} }); try { printWorkList('saw', 7); } catch (e) { pr = 'ERR ' + e; } window.open = ow;
      const sn = sheetNeed(workLists('saw'), '', '2027-01-31', { bench: true });
      return { why, sT, sH, sD, fT, fH, dash, cards, badge, board: boardOrders().map(o => o.wo), bt, chips, pr, sn: JSON.parse(JSON.stringify(sn, (k, v) => v instanceof Map ? [...v] : v)), attn: [...attnMap()].map(x => x.join('=')) };
    });
    let r = await st();
    info('state 1', JSON.stringify(r.why));
    rec('1 single-WO shipped list with 1 saw + 1 fit row waiting: why = follow on both sides', r.why.LF.saw === 'follow' && r.why.LF.fit === 'follow', JSON.stringify(r.why.LF));
    rec('1 …not on TO DO while only waiting (saw / stores)', !r.why.LF.todoS && !r.why.LF.todoF && !r.sT.t.includes('Follow single F1') && !r.fT.t.includes('Follow single F1'), JSON.stringify(r.why.LF));
    rec('1 …on saw ⏸ WAITING (Side panel) and stores ⏸ WAITING (Hinge)', r.sH.t.includes('Follow single F1') && /Side panel/.test(r.sH.t) && r.fH.t.includes('Follow single F1') && /Hinge 110/.test(r.fH.t), r.sH.t.slice(0, 300));
    rec('1 shared list (one live WO): never "follow" — the live-job rule applies (a held row counts as work started, as on main)', r.why.LS.saw !== 'follow' && r.why.LS.fit !== 'follow', JSON.stringify(r.why.LS));
    rec('1 shipped WO-F1 never on the Capacity Board', !r.board.includes('WO-F1') && !r.bt.includes('WO-F1'), JSON.stringify(r.board));
    rec('1 Shipped card: "⚠ 2 waiting" on WO-F1', r.cards.F1 === '⚠ 2 waiting', JSON.stringify(r.cards) + ' attn ' + JSON.stringify(r.attn));
    info('1 Shipped badge / cards (Q2 rule: "needs attention" for an off-board shipped job with held rows feeds only the badge)', JSON.stringify({ badge: r.badge, cards: r.cards }));
    info('1 Cutting Lists chip (list store v1: no chip — the chip is v2 only)', JSON.stringify(r.chips));
    const tileW = +((r.dash.match(/(\d+)\s*WAITING ON MATERIAL/) || [])[1] || -1);
    info('1 Management WAITING ON MATERIAL tile', tileW);
    rec('1 Management tile counts the waiting rows of the follow lists (LF 2 + LD 2 + LB 2 = 6)', tileW >= 6, 'tile ' + tileW);
    rec('1 nothing to print for the saw yet (all waiting)', !/Follow single F1/.test(r.pr), r.pr.slice(0, 200));
    // ---- Release all (saw WAITING, material group) by real click
    await p.evaluate(async () => { wlShowHold = true; wlShowDone = false; ROLE = 'saw'; const d = document.getElementById('app'); renderWorkList(d, 'saw'); });
    const relBtns = await p.evaluate(() => [...document.querySelectorAll('[data-relg]')].map(b => b.dataset.relg));
    await p.evaluate(() => { const b = [...document.querySelectorAll('[data-relg]')].find(b => /MFC White/i.test(b.dataset.relg)); if (b) b.click(); });
    await L.who(p, 'Sean'); await p.waitForTimeout(300);
    await p.evaluate(() => { ROLE = 'office'; });
    r = await st();
    info('2 after Release all (MFC White) — buttons ' + JSON.stringify(relBtns), JSON.stringify(r.why));
    rec('2 after release: LF on saw TO DO with "📦 job shipped — items to follow"', r.why.LF.todoS && /Follow single F1/.test(r.sT.t) && /job shipped — items to follow/.test(r.sT.t), r.sT.t.slice(0, 400));
    rec('2 only the released row is tickable (Side panel — not Top panel)', JSON.stringify(r.why.LF.tick.filter(x => /panel/.test(x))) === '["Side panel"]', JSON.stringify(r.why.LF.tick));
    const card = (r.sT.h.match(/Follow single F1[\s\S]*?(?=<div class="wl-card|$)/) || [''])[0];
    rec('2 the card shows the Side panel row and not Top panel', /Side panel/.test(card) && !/Top panel/.test(card), card.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').slice(0, 400));
    rec('2 print (next 7 days): Side panel only, with "ITEMS TO FOLLOW"', /Follow single F1/.test(r.pr) ? /ITEMS TO FOLLOW/.test(r.pr) && /Side panel/.test(r.pr) && !/Follow single F1[\s\S]*?Top panel[\s\S]*?<\/table>/.test(r.pr.split('Signed off D1')[0]) : false, (r.pr.match(/Follow single F1[\s\S]{0,600}/) || ['(LF not printed)'])[0].replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').slice(0, 300));
    info('2 sheets needed (bench, to end Jan)', JSON.stringify(r.sn).slice(0, 500));
    const sawTile = +((r.dash.match(/(\d+)\s*CUTTING LISTS OPEN/) || [])[1] || -1);
    rec('2 Management CUTTING LISTS OPEN counts the released follow list', sawTile >= 1 && /CUTTING — next up[\s\S]*Follow single F1/.test(r.dash), 'tile ' + sawTile);
    rec('2 still never on the Capacity Board', !r.board.includes('WO-F1') && !r.board.includes('WO-D1'), JSON.stringify(r.board));
    // signed-off side (LD): released row back as TO DO, DONE keeps its stamp without Undo
    rec('2 signed-off saw side (LD) with a released row: on TO DO with the items-to-follow note', r.why.LD.todoS && /Signed off D1/.test(r.sT.t), JSON.stringify(r.why.LD));
    const ldDone = (r.sD.h.match(/Signed off D1[\s\S]*?(?=wl-drow|$)/) || [''])[0];
    info('2 LD on DONE tab', ldDone.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').slice(0, 200));
    rec('2 DONE row of a shipped list never offers Undo', !/data-wlundo="LD"/.test(r.sD.h) && !/data-wlundo="LF"/.test(r.sD.h), '');
    // ---- tick the released row: saw side drops off, stores still waiting
    await p.evaluate(() => { const l = lists().find(x => x.id === 'LF'); const k = rowKey(listRows(l)[0]); setRowTick(l, k, 'saw', 'Sean', true); clearReleased([l], 'saw', 'Sean'); render(); });
    r = await st();
    rec('3 released row cut → LF leaves the saw (TO DO and WAITING), stays on stores WAITING', !r.sT.t.includes('Follow single F1') && !r.sH.t.includes('Follow single F1') && r.fH.t.includes('Follow single F1') && r.why.LF.saw === 'fin' && r.why.LF.fit === 'follow', JSON.stringify(r.why.LF));
    rec('3 Shipped card now "⚠ 1 waiting"', r.cards.F1 === '⚠ 1 waiting', JSON.stringify(r.cards));
    // ---- un-park the stores row: list drops off completely
    await p.evaluate(() => { const l = lists().find(x => x.id === 'LF'); unholdOne(l, rowKey(listRows(l)[2]), 'fit', 'Tom'); render(); });
    r = await st();
    rec('4 last waiting row un-parked → LF off both benches, card no waiting pill', r.why.LF.saw === 'fin' && r.why.LF.fit === 'fin' && !r.fH.t.includes('Follow single F1') && r.cards.F1 === 'none', JSON.stringify({ w: r.why.LF, c: r.cards.F1 }));
    // ---- ↩ Back to board on WO-B1 (list LB has held rows): live again → #29 rule (not booked / not sent → off the bench)
    await p.evaluate(() => { shipBackApply(DB.orders.find(o => o.wo === 'WO-B1'), 'Ann'); render(); });
    r = await st();
    info('5 ↩ Back to board (not booked, not sent): LB why saw/fit, on board?', JSON.stringify({ why: r.why.LB, board: r.board.includes('WO-B1'), onSawWaiting: r.sH.t.includes('Back to board B1') }));
    rec('5 after ↩ Back to board the job is on the Capacity Board again', r.board.includes('WO-B1'), JSON.stringify(r.board));
    rec('no page errors', !(S.errors || []).length && !(A.server.errors || []).length, (S.errors || []).concat(A.server.errors || []).join(' | '));
    await A.close();

    // ---- saw phone (390) + poll: a held row released on the office PC appears on the saw phone after the 2-min poll
    {
      const S2 = makeServer({ id: 'main', version: 1, nid: 90, settings: { lists: [lst('LF', 'Follow single F1 ' + 'Ballymaguire Road Residential Phase Two Block C', ['WO-F1'])], listWBs: { WB: { project: 'Ballymore Phase 2', sheets: { LF: ROWS } } } }, orders: [O('WO-F1', SH({ delv: false, dueDate: '2026-12-16' }))] });
      const off = await open(browser, S2, { now: NOW }); await off.page.evaluate(() => { const l = lists()[0]; holdRows(l, [rowKey(listRows(l)[0])], 'saw', 'T'); sched(); }); await w(2000);
      const saw = await open(browser, S2, { now: NOW, role: 'saw', viewport: { width: 390, height: 800 } });
      const t0 = await saw.page.evaluate(() => document.getElementById('app').innerText);
      await off.page.evaluate(() => { const l = lists()[0]; releaseHolds([{ l, k: rowKey(listRows(l)[0]) }], 'Ann'); sched(); }); await w(2000);
      info('6 server holds after release', JSON.stringify((S2.row.settings || {}).listHold));
      await saw.page.evaluate(async () => { await loadDB(); render(); }); await w(600);
      info('6 saw holds after loadDB', JSON.stringify(await saw.page.evaluate(() => DB.listHold)));
      const t1 = await saw.page.evaluate(() => ({ t: document.getElementById('app').innerText, sw: document.documentElement.scrollWidth, iw: innerWidth }));
      rec('6 saw phone: before release not on TO DO; after the office releases (next poll) it is, with the note', !/Follow single F1/.test(t0.split('WAITING')[0]) && /Follow single F1/.test(t1.t) && /items to follow/.test(t1.t), t1.t.slice(0, 400));
      rec('6 saw phone 390 px: no sideways overflow', t1.sw <= t1.iw + 1, JSON.stringify({ sw: t1.sw, iw: t1.iw }));
      rec('6 no page errors', !(S2.errors || []).length && !(off.server.errors || []).length && !(saw.server.errors || []).length, (S2.errors || []).join(' | '));
      await off.close(); await saw.close();
    }
  } catch (e) { rec('test crashed', false, e.stack); }
  await L.done(browser);
})();
