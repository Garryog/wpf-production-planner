// Saw and Stores show scheduled work only (Garry, 2 Dec 2026) — docs/PLAN-saw-stores-scheduled.md.
// A list is on the bench when (a) a live job on it is booked on a van + day, (b) it was sent, (c) it is a snag list with a
// deliver-by date (as before), (d) work was started on that side. All jobs shipped = never. Dates from the van booking.
// Fake Supabase only (tests/stage3/fix3.js). Run: node tests/sawstores/sched1-rule.test.js
const F = require('../stage3/fix3.js');
const { H, D } = F;
const res = []; const rec = (n, ok, d) => { res.push(ok); console.log((ok ? 'PASS ' : 'FAIL ') + n + (d ? '  -> ' + String(d).slice(0, 400) : '')); };
// NOW = Wed 21 Oct 2026 (week of Mon 19 Oct)
const O = (wo, x) => H.order(Object.assign({ wo, customer: 'Aderrig Homes', dueDate: '2026-10-22', origDueDate: '2026-10-22', step: '6. JOB CUT COMPLETE' }, x || {}));
const BOOK = (veh, day, wk) => ({ delv: true, delVeh: veh, delDay: day, delWk: wk || '2026-10-19' });
function build() {
  const row = F.v2Row();
  row.orders = [
    O('WO-A', Object.assign({ dueDate: '2026-11-20', origDueDate: '2026-11-20' }, BOOK('VOLVO', 'Thu'))),   // booked Thu 22 Oct, old due a month away
    O('WO-B', { delv: true }),                                                                               // ticked 🚚, still in To plan
    O('WO-C', { step: '9. JOB SHIPPED', dueDate: '2026-10-10', origDueDate: '2026-10-10' }),                 // shipped (sent list)
    O('WO-D', { shippedAt: '2026-10-02T10:00:00Z', dueDate: '2026-10-01', origDueDate: '2026-10-01' }),      // shipped house in a mixed list
    O('WO-E', Object.assign({ dueDate: '2026-12-01', origDueDate: '2026-12-01' }, BOOK('RENAULT', 'Mon', '2026-10-26'))), // booked Mon 26 Oct
    O('WO-F'),                                                                                               // not booked (sent list)
    O('WO-G'),                                                                                               // not booked, a saw line cut
    O('WO-H'),                                                                                               // not booked, a saw line waiting
    O('WO-I', { step: '9. JOB SHIPPED' }),                                                                   // shipped, a saw line waiting
    O('WO-J', Object.assign({ cienHold: true }, BOOK('VOLVO', 'Thu'))),                                      // on hold (parked) though booked
    O('WO-K'),                                                                                               // not booked, saw signed off
    O('WO-N', BOOK('VOLVO', 'Thu')),                                                                         // booked, NO list
    O('WO-O'),                                                                                               // not booked, no list (due soon)
    O('WO-M', Object.assign({ dueDate: '2026-10-15', origDueDate: '2026-10-15' }, BOOK('VOLVO', 'Fri'))),   // booked, NO list, due earlier than WO-N (listed after it)
    O('WO-P', Object.assign({ listPhotos: [{ url: 'https://x.test/p.jpg', at: '2026-10-20T08:00:00Z', by: 'Op' }] }, BOOK('VOLVO', 'Thu'))), // photo list, booked
    O('WO-Q', { listPhotos: [{ url: 'https://x.test/q.jpg', at: '2026-10-20T08:00:00Z', by: 'Op' }] }),     // photo list, not booked
    O('WO-R', { step: '8. PALLETED', delDelivAt: '2026-10-10T10:00:00Z', shipBack: { at: '2026-10-15T10:00:00Z' } }), // brought back from Shipped: live, not booked
  ];
  const S = F.makeServer(row);
  const L = (id, wos, opt) => F.seedList(S, id, Object.assign({ wos, name: 'House ' + id }, opt || {}));
  L('LA', ['WO-A'], { lines: [['saw', 'Side', '2', 2400, 600, 'MFC Oak', '', ''], ['fit', 'Hinge', '8', null, null, 'Blum hinge', '', '']] });
  L('LB', ['WO-B'], { lines: [['saw', 'Side', '2', 2400, 600, 'MFC Ash', '', ''], ['fit', 'Hinge', '8', null, null, 'Blum hinge', '', '']] });
  L('LC', ['WO-C'], { list: { sent_at: '2026-10-05T08:00:00Z', locked: true } });
  L('LM', ['WO-D', 'WO-E']);
  L('LS', ['WO-F'], { list: { sent_at: '2026-10-20T08:00:00Z', locked: true } });
  L('LN1', [], { list: { sent_at: '2026-10-20T08:00:00Z', locked: true } });
  L('LN2', [], { list: { sent_at: '2026-10-20T08:00:00Z', locked: true, saw_done_at: '2026-10-20T10:00:00Z', saw_done_by: 'Op', fit_done_at: '2026-10-20T11:00:00Z', fit_done_by: 'Op' } });
  L('LG', [], { list: { list_type: 'snag', deliver_by: '2026-10-22' } });
  L('LT', ['WO-G'], { lines: [['saw', 'Side', '2', 720, 560, 'MFC White', '', '', { status: 'cut', status_at: '2026-10-20T09:00:00.000Z', status_by: 'Op' }], ['saw', 'Top', '1', 1200, 560, 'MFC White', '', ''], ['fit', 'Hinge', '8', null, null, 'Blum hinge', '', '']] });
  L('LH', ['WO-H'], { lines: [['saw', 'Side', '2', 720, 560, 'MFC White', '', '', { status: 'waiting', status_at: '2026-10-20T09:00:00.000Z', status_by: 'Op' }], ['saw', 'Top', '1', 1200, 560, 'MFC White', '', ''], ['fit', 'Hinge', '8', null, null, 'Blum hinge', '', '']] });
  L('LI', ['WO-I'], { lines: [['saw', 'Side', '2', 720, 560, 'MFC Walnut', '', '', { status: 'waiting', status_at: '2026-10-20T09:00:00.000Z', status_by: 'Op' }], ['fit', 'Hinge', '8', null, null, 'Blum hinge', '', '']] });
  L('LP', ['WO-J']);
  L('LD', ['WO-K'], { list: { saw_done_at: '2026-10-21T08:00:00Z', saw_done_by: 'Op' } });
  L('LR', ['WO-R']);
  return S;
}
const ids = p => p.evaluate(() => {
  const card = b => b.closest('.wl-card');
  return { todo: [...document.querySelectorAll('[data-wldone]')].map(b => b.dataset.wldone) , cards: [...document.querySelectorAll('[data-wldone]')].map(b => ({ id: b.dataset.wldone, t: card(b).innerText, h: card(b).innerHTML })) };
});
const bench = (p, m) => p.evaluate(m => workLists(m).map(l => l.id).sort().join(), m);
(async () => {
  const browser = await H.chromium.launch();
  const S = build();
  const saw = await F.dev(browser, S, 'saw'), st = await F.dev(browser, S, 'stores');
  // ---- the rule, side by side
  const ws = await bench(saw.page, 'saw'), wf = await bench(st.page, 'fit');
  // re-pointed (Tester round 2 on shipped follow-ups — F3 v2, Coder H1 26223b1): the all-shipped LI has a saw line waiting = an
  // "item to follow" (Garry 11 Dec "yes") — v2 now loads it at start-up, so it IS on the saw (items to follow), not on the stores.
  rec('saw bench = booked (LA, LM), sent (LS, LN1), snag (LG), started on the saw (LT cut, LH waiting, LD signed off) + LI (shipped, saw item to follow — F3)', ws === 'LA,LD,LG,LH,LI,LM,LN1,LS,LT', ws);
  rec('stores bench = booked (LA, LM), sent (LS, LN1), snag (LG) — the saw-side work does not bring LT / LH / LD', wf === 'LA,LG,LM,LN1,LS', wf);
  rec('(a) booked on a van + day shows; ticked 🚚 but still in To plan (LB) does not', /LA/.test(ws) && !/LB/.test(ws) && !/LB/.test(wf));
  rec('all jobs shipped never shows — even a sent list (LC); the shipped LI shows on the saw only for its item to follow (not on the stores)', !/LC/.test(ws + '|' + wf) && /LI/.test(ws) && !/LI/.test(wf), ws + ' | ' + wf);
  rec('(b) sent with no work order shows until both sides are signed off (LN1 yes, LN2 no)', /LN1/.test(ws) && /LN1/.test(wf) && !/LN2/.test(ws + wf));
  rec('parked unchanged: a booked job on hold in Cienapps is still left out (LP)', !/LP/.test(ws + wf));
  rec('brought back from Shipped, not booked: not on the bench (LR)', !/LR/.test(ws + wf));
  // ---- TO DO / Work ahead split from the booking
  await saw.page.evaluate(() => { wlShowUpcoming = false; render(); });
  let v = await ids(saw.page);
  rec('TO DO today: LA (van Thu 22 → cut by today, though its due date is 20 Nov) + LS, LG, LT, LH (due / deliver 22 Oct)', ['LA', 'LS', 'LG', 'LT', 'LH'].every(x => v.todo.includes(x)) && !v.todo.includes('LM') && !v.todo.includes('LB'), v.todo.join());
  const la = v.cards.find(c => c.id === 'LA');
  rec('LA card: CUT BY 21 Oct · DELIVERS 22 Oct and the booking "🚚 Volvo Thu 22 Oct"', la && /CUT BY 21\/10\/2026 · DELIVERS 22\/10\/2026|CUT BY .*21.* · DELIVERS .*22/.test(la.t) && /🚚 Volvo Thu 22 Oct/.test(la.t), la && la.t.slice(0, 200));
  const ls = v.cards.find(c => c.id === 'LS');
  rec('LS card (sent, not booked): due logic as today + "sent to the saw — not booked on a van yet"', ls && /DELIVERS/.test(ls.t) && /sent to the saw — not booked/.test(ls.t), ls && ls.t.slice(0, 200));
  await saw.page.evaluate(() => { wlShowUpcoming = true; render(); });
  v = await ids(saw.page);
  const lm = v.cards.find(c => c.id === 'LM');
  rec('mixed list LM in Work ahead: not OVERDUE (shipped house\'s 1 Oct ignored), delivers Mon 26 Oct from its booking', lm && !/OVERDUE/.test(lm.t) && /🚚 Renault Mon 26 Oct/.test(lm.t) && /DELIVERS 26\/10\/2026|DELIVERS .*26/.test(lm.t), lm && lm.t.slice(0, 260));
  rec('mixed list LM: grey SHIPPED tag on WO-D only', lm && /WO-D[\s\S]{0,400}SHIPPED/.test(lm.h) && (lm.h.match(/wl-shp/g) || []).length === 1, lm && (lm.h.match(/wl-shp/g) || []).length);
  const tdo = await saw.page.evaluate(() => document.getElementById('wl-tab-todo').innerText);
  rec('TO DO count has no overdue from shipped houses', !/overdue/.test(tdo), tdo);
  // ---- DONE and WAITING
  await saw.page.evaluate(() => { wlShowDone = true; wlShowHold = false; render(); });
  const done = await saw.page.evaluate(() => document.getElementById('app').innerText);
  rec('saw DONE: LD (signed off, job live) stays; LN2 (finished) does not', /House LD/.test(done) && !/House LN2/.test(done), done.slice(0, 300));
  await saw.page.evaluate(() => { wlShowDone = false; wlShowHold = true; render(); });
  const hold = await saw.page.evaluate(() => ({ t: document.getElementById('app').innerText, tab: document.getElementById('wl-tab-hold').innerText }));
  rec('saw WAITING: LH\'s waiting line AND the shipped job\'s item to follow (LI, MFC Walnut) — WAITING 2 (F3)', /House LH/.test(hold.t) && /House LI/.test(hold.t) && /MFC Walnut/.test(hold.t) && /WAITING — 2\b/.test(hold.tab), hold.tab);
  rec('LI (only a waiting row) has no tickable TO DO card on the saw', !v.todo.includes('LI'), v.todo.join());
  const allH = await saw.page.evaluate(async () => { await lsLines(['LI']); return [allHolds(['saw'], 'hold').length, allHolds(['saw'], 'hold', true).length]; }); // LI is finished: its lines load only when opened
  // RE-POINTED saw-stores-van-or-sent round 1 (10 Dec): PR #28 (now main) leaves a shipped job's waiting rows out of the office
  // view too, so the office sees LH only (1) — LI (shipped) is not deleted: its waiting line is still in the data (checked below).
  // re-pointed (Tester round 1 on shipped follow-ups — F3, Garry 11 Dec "yes"): a shipped job's waiting line is an "item to follow"
  // again — the office view and the bench count LH + LI (2).
  rec('Lists page view of holds: LH + the shipped LI\'s item to follow (2), bench view 2 (F3)', allH[0] === 2 && allH[1] === 2, allH.join());
  const liKept = await saw.page.evaluate(() => Object.values(holdsOf('LI')).filter(v => v.st === 'hold').length);
  rec('…LI\'s waiting line is kept in the data (not deleted, not released)', liKept === 1, liKept);
  await saw.page.evaluate(() => { wlShowHold = false; render(); });
  // ---- sheets panel, prints
  const sn = await saw.page.evaluate(() => sheetNeedHTML());
  rec('sheets panel follows: booked LA (MFC Oak) counted today; LB in To plan (MFC Ash) not', /MFC Oak/.test(sn) && !/MFC Ash/.test(sn), sn.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').slice(0, 300));
  const pr = await saw.page.evaluate(() => { window.__opened = []; printWorkList('saw', 1); const a = window.__opened.slice(-1)[0] || ''; window.__opened = []; printWorkList('fit', 3); return [a, window.__opened.slice(-1)[0] || '']; });
  rec('Print today (saw): LA with its booking, LS; not LB, LC, LM (Mon)', /House LA/.test(pr[0]) && /🚚 Volvo Thu 22 Oct/.test(pr[0]) && /House LS/.test(pr[0]) && !/House LB|House LC|House LM/.test(pr[0]));
  rec('Print next 3 days (stores): no LB / LC / LT / LH (saw-side work only)', /House LA/.test(pr[1]) && !/House LB|House LC|House LT|House LH/.test(pr[1]));
  // ---- the no-list line and photo lists
  const wait = await saw.page.evaluate(() => { wlShowDone = false; wlShowHold = false; render(); return (document.getElementById('wait-list') || {}).innerText || ''; });
  rec('saw "waiting for a cutting list": the booked job with no list (WO-N) in the red box; the unbooked one (WO-O) gone', /WO-N/.test(wait) && !/WO-O/.test(wait) && !/waiting for a cutting list/.test(wait), wait.slice(0, 200));
  const ord = await saw.page.evaluate(() => { const rows = [...document.querySelectorAll('#wait-red [data-waitwo]')].map(r => r.dataset.waitwo); return { rows, due: rows.map(w => lsNeedInfo(DB.orders.find(o => o.wo === w), todayLocal()).due) }; });
  rec('saw red box: two booked jobs with no list, earliest "list due by" first (WO-M before WO-N)', ord.rows.join() === 'WO-M,WO-N' && ord.due[0] < ord.due[1], JSON.stringify(ord));
  const ph = await saw.page.evaluate(() => [...document.querySelectorAll('[data-phcard]')].map(c => c.dataset.phcard).join());
  rec('photo lists: booked WO-P shows, unbooked WO-Q does not', ph === 'WO-P', ph);
  // ---- stores page
  await st.page.evaluate(() => { wlShowUpcoming = true; render(); });
  const sv = await ids(st.page);
  rec('stores TO DO + Work ahead: LA, LS, LN1, LG, LM; not LT, LH, LB, LC', ['LA', 'LS', 'LN1', 'LG', 'LM'].every(x => sv.todo.includes(x)) && !['LT', 'LH', 'LB', 'LC', 'LD'].some(x => sv.todo.includes(x)), sv.todo.join());
  // ---- the Lists page (office)
  const off = await F.dev(browser, S, 'office');
  await off.page.evaluate(() => { window.__c = []; window.confirm = m => { window.__c.push(m); return true; }; showTab('l'); });
  const chip = id => off.page.evaluate(id => { const r = document.querySelector('[data-lhrow="' + id + '"]'); return r ? ((r.querySelector('.lh-bench') || {}).innerText || '(none)') + ' | send=' + !!r.querySelector('[data-lhsend]') : 'no row'; }, id);
  const cs = {}; for (const id of ['LA', 'LB', 'LC', 'LS', 'LG', 'LT', 'LP']) cs[id] = await chip(id);
  rec('Lists chip: LA "On saw/stores: 🚚 booked Thu 22 Oct"', /^On saw\/stores: 🚚 booked Thu 22 Oct/.test(cs.LA), cs.LA);
  rec('Lists chip: LB "Not on saw/stores yet — not booked" + a Send button', /^Not on saw\/stores yet — not booked \| send=true/.test(cs.LB), cs.LB);
  // re-pointed (Garry 15 Dec: "the shipped jobs need to fall off the cutting list window"): the shipped LC is no longer on the
  // Cutting Lists page by default — its row must be ABSENT; with "📦 Shipped lists" on it is there, still with no chip and no Send.
  const csShp = await off.page.evaluate(() => { LH.shp = true; render(); const r = document.querySelector('[data-lhrow="LC"]'); const o = r ? ((r.querySelector('.lh-bench') || {}).innerText || '(none)') + ' | send=' + !!r.querySelector('[data-lhsend]') : 'no row'; LH.shp = false; render(); return o; });
  rec('Lists chip: LS "On saw/stores: sent", no second Send; LC (shipped) row not on the page by default; with 📦 Shipped lists on: no chip, no Send', /^On saw\/stores: sent \| send=false/.test(cs.LS) && cs.LC === 'no row' && /^\(none\) \| send=false/.test(csShp), cs.LS + ' / ' + cs.LC + ' / toggle on: ' + csShp);
  rec('Lists chip: snag LG, started LT, parked LP', /snag list/.test(cs.LG) && /work started/.test(cs.LT) && /job on hold/.test(cs.LP), JSON.stringify([cs.LG, cs.LT, cs.LP]));
  await off.page.evaluate(() => document.querySelector('[data-lhsend="LB"]').click()); await F.send(off.page);
  const cf = await off.page.evaluate(() => window.__c.join(' | '));
  rec('Send asks first and says it "shows on Saw and Stores now"', /shows on Saw and Stores now/.test(cf), cf);
  rec('Send stamps sent_at in the database', !!D.find(S.db, 'lists', 'LB').sent_at);
  await saw.page.evaluate(async () => { await lsPoll(); render(); }); await st.page.evaluate(async () => { await lsPoll(); render(); });
  rec('after Send: LB is on the Saw AND the Stores straight away', (await bench(saw.page, 'saw')).includes('LB') && (await bench(st.page, 'fit')).includes('LB'));
  // ---- Management tiles
  const dash = await F.dev(browser, S, 'dash');
  const tl = await dash.page.evaluate(() => [...document.querySelectorAll('.dsh-tile')].map(t => t.innerText.replace(/\s+/g, ' ')).join(' | '));
  // round 2 (F3 v2): the shipped LI is on the saw bench only for its item to follow — not "open" work until the row is released
  const exp = await dash.page.evaluate(() => [workLists('saw').filter(l => l.saw > 0 && !listDone(l.id).saw && l.id !== 'LI').length, workLists('fit').filter(l => l.fit > 0 && !listDone(l.id).fit).length]);
  // re-pointed round 2 (F3 v2): waiting on material = LH + the shipped LI's item to follow = 2
  rec('Management tiles count bench lists only (cutting open / fittings to pick / waiting on material 2 — LH + LI item to follow)', new RegExp('\\b' + exp[0] + ' CUTTING LISTS OPEN').test(tl) && new RegExp('\\b' + exp[1] + ' FITTINGS TO PICK').test(tl) && /\b2 WAITING ON MATERIAL/.test(tl) && exp[0] < 12, exp.join() + ' :: ' + tl.slice(0, 400) + ' … ' + (tl.match(/\d+ CUTTING LISTS OPEN|\d+ FITTINGS TO PICK/g) || []).join(' / '));
  // ---- booking taken off the van (last: these changes are saved and the other screens would see them)
  await saw.page.evaluate(() => { const o = DB.orders.find(x => x.wo === 'WO-A'); o.delVeh = ''; o.delDay = ''; delete o.delWk; render(); });
  rec('booking removed, nothing started: LA leaves the saw', !(await bench(saw.page, 'saw')).includes('LA'));
  await saw.page.evaluate(() => { const o = DB.orders.find(x => x.wo === 'WO-G'); Object.assign(o, { delv: true, delVeh: 'VOLVO', delDay: 'Fri', delWk: '2026-10-19' }); render(); });
  const bk = await saw.page.evaluate(() => listDueKey(lists().find(l => l.id === 'LT'), true));
  await saw.page.evaluate(() => { const o = DB.orders.find(x => x.wo === 'WO-G'); o.delVeh = ''; o.delDay = ''; delete o.delWk; render(); });
  rec('booking removed after a line was cut: LT stays on the saw (dates back to its due date)', (await bench(saw.page, 'saw')).includes('LT') && bk === '2026-10-23' && (await saw.page.evaluate(() => listDueKey(lists().find(l => l.id === 'LT'), true))) === '2026-10-22', bk);
  await saw.page.evaluate(() => { const o = DB.orders.find(x => x.wo === 'WO-R'); Object.assign(o, { delv: true, delVeh: 'IVECO', delDay: 'Fri', delWk: '2026-10-19' }); render(); });
  rec('brought back from Shipped and then booked: LR shows on both sides', (await bench(saw.page, 'saw')).includes('LR') && (await saw.page.evaluate(() => workLists('fit').some(l => l.id === 'LR'))));
  rec('no page errors', !(S.errors || []).length, (S.errors || []).join(' | '));
  for (const t of [saw, st, off, dash]) await t.close();
  await browser.close();
  console.log(res.filter(x => !x).length + ' failed of ' + res.length);
})().catch(e => { console.error(e); process.exit(1); });
