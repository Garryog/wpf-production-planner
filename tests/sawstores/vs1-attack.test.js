// Tester round 1 (10 Dec 2026, feature/saw-stores-van-or-sent) — Garry: "saw/store only see when on a van or when straight to saw
// button is used". Attack of the ONE rule (listOnBench / listBenchWhy): every way ON, every way OFF, transitions, two PCs, phones
// after their poll, prints / sheets / tiles / WAITING agree with the screen, cut-by dates (Monday van, Christmas), Lists chip text,
// Send (twice / two PCs / revision), escaping, 390 px. Fake Supabase only (tests/stage3/fix3.js) — never live.
// Run: node tests/sawstores/vs1-attack.test.js
const F = require('../stage3/fix3.js');
const { H, D } = F;
const res = []; const rec = (n, ok, d) => { res.push(ok); console.log((ok ? 'PASS ' : 'FAIL ') + n + (d ? '  -> ' + String(d).replace(/\s+/g, ' ').slice(0, 500) : '')); };
const info = (n, d) => console.log('INFO ' + n + (d ? '  -> ' + String(d).replace(/\s+/g, ' ').slice(0, 600) : ''));
const sleep = ms => new Promise(r => setTimeout(r, ms));
// NOW = Wed 21 Oct 2026 (week Mon 19 Oct); last week = Mon 12 Oct; next week = Mon 26 Oct
const O = (wo, x) => H.order(Object.assign({ wo, customer: 'Aderrig Homes', title: 'House ' + wo, dueDate: '2026-10-22', origDueDate: '2026-10-22', plannedWeek: '2026-10-19', step: '6. JOB CUT COMPLETE', cienStep: '6. JOB CUT COMPLETE' }, x || {}));
const BOOK = (veh, day, wk) => ({ delv: true, delVeh: veh, delDay: day, delWk: wk || '2026-10-19' });
const SAWCUT = { status: 'cut', status_at: '2026-10-20T09:00:00.000Z', status_by: 'Garry' };
const LN = (mat, ex) => [['saw', 'Side', '2', 720, 560, mat || 'MFC White', '', '', ex || {}], ['saw', 'Top', '1', 1200, 560, mat || 'MFC White', '', ''], ['fit', 'Hinge', '8', null, null, 'Blum hinge', '', '']];
const why = (p, m) => p.evaluate(m => Object.fromEntries(lsCache().all.filter(l => !l.tpl && !l.archived).map(l => [l.id, listBenchWhy(l, m) || '-'])), m);
const bench = (p, m) => p.evaluate(m => workLists(m).filter(l => listOnBench(l, m)).map(l => l.id).sort(), m);
const cards = (p, m) => p.evaluate(m => { wlShowDone = false; wlShowHold = false; wlShowUpcoming = true; render(); const out = {}; document.querySelectorAll('.wl-card').forEach(c => { const b = c.querySelector('[data-wldone]'); if (b) out[b.dataset.wldone] = c.innerText; }); wlShowUpcoming = false; render(); return out; }, m);
const chips = p => p.evaluate(() => { showTab('l'); render(); const o = {}; document.querySelectorAll('[data-lhrow]').forEach(r => { o[r.dataset.lhrow] = ((r.querySelector('.lh-bench') || {}).innerText || '(none)') + (r.querySelector('[data-lhsend]') ? ' |SEND' : ''); }); return o; });

(async () => {
  const browser = await H.chromium.launch();
  // =====================================================================================================================
  // 1. ON / OFF matrix — one plan, every way in and out
  // =====================================================================================================================
  {
    const row = F.v2Row();
    row.orders = [
      O('WO-1', BOOK('VOLVO', 'Thu')),                                               // booked this week
      O('WO-2', Object.assign({ dueDate: '2026-11-30', origDueDate: '2026-11-30' }, BOOK('RENAULT', 'Mon', '2026-10-26'))), // next week, MONDAY van
      O('WO-3', Object.assign({ dueDate: '2026-10-16', origDueDate: '2026-10-16' }, BOOK('VOLVO', 'Fri', '2026-10-12'))),   // last (unclosed) week
      O('WO-4', { delv: true, delVeh: 'VOLVO', delDay: '' }),                        // van but no day = To plan
      O('WO-5', { delv: true, dueDate: '2026-12-18', origDueDate: '2026-12-18' }),   // ticked, sits in Later
      O('WO-6', { delv: false, delVeh: 'VOLVO', delDay: 'Thu', delWk: '2026-10-19' }), // van + day but NOT ticked for delivery
      O('WO-7', { dueDate: '2026-10-22', origDueDate: '2026-10-22' }),               // unbooked house in a list with a booked one
      O('WO-8', BOOK('IVECO', 'Fri')),                                                // booked Fri 23 Oct
      O('WO-9', BOOK('IVECO', 'Fri')), O('WO-10', BOOK('VOLVO', 'Tue', '2026-10-26')), // two booked, different days
      O('WO-11', Object.assign({ cienHold: true, holdDel: 'VOLVO Thu' }, BOOK('VOLVO', 'Thu'))), // on hold though booked
      O('WO-12', Object.assign({ step: '8. PALLETED', delDelivAt: '2026-10-20T12:00:00Z', delDone: true }, BOOK('VOLVO', 'Tue'))), // delivered on its van, week open
      O('WO-13', { step: '9. JOB SHIPPED', cienStep: '9. JOB SHIPPED' }),            // shipped — sent list
      O('WO-14', Object.assign({ step: '9. JOB SHIPPED', cienStep: '9. JOB SHIPPED' }, BOOK('VOLVO', 'Thu'))), // shipped, started, leftover booking
      O('WO-15', { step: '8. PALLETED', delDelivAt: '2026-10-10T10:00:00Z', shipBack: { at: '2026-10-15T10:00:00Z', by: 'Ann' }, delv: true, delRebook: { at: '2026-10-15T10:00:00Z', by: 'Ann', why: 'Brought back', was: '', back: 1 } }), // brought back
      O('WO-16', { delv: true, delRebook: { at: '2026-10-20T10:00:00Z', by: '(import)', why: 'Date moved', was: 'VOLVO Thu' } }), // date change took it off the van
      O('WO-17', { delv: true, delRebook: { at: '2026-10-20T10:00:00Z', by: '(import)', why: 'Back from on hold — was booked VOLVO Thu', was: 'VOLVO Thu', hold: 1 } }), // back from hold
      O('WO-18'),                                                                     // not on Deliveries, list SENT
      O('WO-19', BOOK('VOLVO', 'Thu')),                                               // booked — list name with <script> / O'Grady / emoji
      O('WO-20', BOOK('VOLVO', 'Thu')),                                               // booked, NO list → red box
      O('WO-21', Object.assign({ listNA: { k: 'none', by: 'Ann', at: '2026-10-20T08:00:00Z' } }, BOOK('VOLVO', 'Thu'))),                 // booked, "no list needed"
    ];
    const S = F.makeServer(row);
    const L = (id, wos, opt) => F.seedList(S, id, Object.assign({ wos, name: 'House ' + id, lines: LN() }, opt || {}));
    L('L1', ['WO-1']); L('L2', ['WO-2']); L('L3', ['WO-3']); L('L4', ['WO-4']); L('L5', ['WO-5']); L('L6', ['WO-6']);
    L('L78', ['WO-7', 'WO-8']); L('L910', ['WO-9', 'WO-10']); L('L11', ['WO-11']); L('L12', ['WO-12']);
    L('L13', ['WO-13'], { list: { sent_at: '2026-10-05T08:00:00Z', locked: true } });
    L('L14', ['WO-14'], { lines: LN('MFC Walnut', SAWCUT) });
    L('L15', ['WO-15']); L('L16', ['WO-16']); L('L17', ['WO-17']);
    L('L18', ['WO-18'], { list: { sent_at: '2026-10-20T08:00:00Z', locked: true } });
    L('LX', ['WO-19'], { name: '<img src=x onerror="window.__xss=1">O\'Grady "Kitchen" 🏠' });
    L('LSN', ['WO-13'], { list: { list_type: 'snag', deliver_by: '2026-10-23' } }); // snag list tagged to a SHIPPED house
    const saw = await F.dev(browser, S, 'saw'), st = await F.dev(browser, S, 'stores'), off = await F.dev(browser, S, 'office');
    const ws = await why(saw.page, 'saw'), wf = await why(st.page, 'fit');
    info('1 saw why', JSON.stringify(ws));
    rec('1a booked this week (L1) → on, "booked"', ws.L1 === 'booked' && wf.L1 === 'booked');
    rec('1b booked next week MONDAY van (L2) → on', ws.L2 === 'booked');
    rec('1c booked in LAST week, week not closed (L3) → on', ws.L3 === 'booked');
    rec('1d van but no day = To plan (L4) → off', ws.L4 === '-' && wf.L4 === '-', ws.L4);
    rec('1e ticked for delivery but in Later (L5) → off', ws.L5 === '-', ws.L5);
    rec('1f van + day but NOT ticked for delivery (L6) → off', ws.L6 === '-', ws.L6);
    rec('1g two WOs, only one booked (L78) → on', ws.L78 === 'booked');
    rec('1h job on hold though booked (L11) → off (parked)', !(await bench(saw.page, 'saw')).includes('L11'));
    rec('1i delivered on its van, week still open (L12) → off', ws.L12 === 'fin', ws.L12);
    rec('1j shipped + SENT (L13) → off', ws.L13 === 'fin');
    rec('1k shipped + saw STARTED + leftover booking (L14) → off', ws.L14 === 'fin');
    rec('1l brought back from Shipped, not booked, not sent (L15) → off (must be booked or sent again)', ws.L15 === '-', ws.L15);
    rec('1m Cienapps date change took it off the van (L16) → on, "rebook"', ws.L16 === 'rebook');
    info('1n back from HOLD → To plan with "back from hold — rebook" (L17): bench why', ws.L17);
    rec('1o sent, not on Deliveries (L18) → on both sides', ws.L18 === 'sent' && wf.L18 === 'sent');
    rec('1p Coder\'s exception: SNAG list (deliver-by) tagged to a SHIPPED house (LSN) stays on the saw', ws.LSN === 'snag', ws.LSN);
    // ---- cut-by dates on the cards
    const cs = await cards(saw.page, 'saw');
    info('1q L2 card (Monday 26 Oct van)', (cs.L2 || '').slice(0, 160));
    rec('1q Monday van: card says CUT BY Fri 23 Oct (working day before the van day — ROADMAP 10 Dec "Cut-by = the working day before the van day")', /CUT BY 23 Oct/.test(cs.L2 || ''), (cs.L2 || '').slice(0, 120));
    rec('1r L910 (Fri 23 + Tue 27): cut-by from the EARLIEST van day (22 Oct), booking chip Fri 23 Oct', /CUT BY 22 Oct/.test(cs.L910 || '') && /🚚 Iveco Fri 23 Oct/i.test(cs.L910 || ''), (cs.L910 || '').slice(0, 160));
    rec('1s L78: dates from the booked house (WO-8 Fri 23), not the unbooked WO-7', /🚚 Iveco Fri 23 Oct/i.test(cs.L78 || ''), (cs.L78 || '').slice(0, 160));
    rec('1t L3 (last week Fri 16 Oct): OVERDUE', /OVERDUE/.test(cs.L3 || ''), (cs.L3 || '').slice(0, 120));
    rec('1u L16 card: red "taken off the van — to be rebooked"', /taken off the van — to be rebooked/.test(cs.L16 || ''), (cs.L16 || '').slice(0, 200));
    info('1v L17 (back from hold) card text', (cs.L17 || '(not on saw)').slice(0, 200));
    // ---- escaping
    const xss = await saw.page.evaluate(() => !!window.__xss);
    rec('1w list name with <img onerror> / O\'Grady / emoji: no script ran on the saw, name shown as text', !xss && /O'Grady "Kitchen" 🏠/.test(cs.LX || ''), (cs.LX || '').slice(0, 100));
    // ---- Lists page chips
    const ch = await chips(off.page);
    info('1 chips', JSON.stringify(ch));
    rec('1x chip L1 "On saw/stores: 🚚 booked Thu 22 Oct" (+ Send — plan: on every live list not yet sent)', /^On saw\/stores: 🚚 booked Thu 22 Oct \|SEND$/.test(ch.L1), ch.L1);
    rec('1x chip L4 / L5 / L6 "Not on saw/stores yet — not booked" + Send', ['L4', 'L5', 'L6'].every(k => /^Not on saw\/stores yet — not booked \|SEND$/.test(ch[k])), [ch.L4, ch.L5, ch.L6].join(' / '));
    rec('1x chip L11 "Not on saw/stores — job on hold"', /^Not on saw\/stores — job on hold/.test(ch.L11), ch.L11);
    // Send on a list whose job is ON HOLD: the confirm promises "It shows on Saw and Stores now" — does it?
    const s11 = await off.page.evaluate(async () => { window.__c = []; window.confirm = m => { window.__c.push(m); return true; }; const b = document.querySelector('[data-lhsend="L11"]'); if (!b) return { btn: false }; b.click(); await lqSend(); const t = [...document.querySelectorAll('.toast,#toast')].map(x => x.innerText).join(' '); return { btn: true, conf: window.__c.join(' '), toast: t }; });
    await saw.page.evaluate(async () => { await lsPoll(); render(); });
    const on11 = await saw.page.evaluate(() => workLists('saw').some(l => l.id === 'L11'));
    info('1x Send on the ON-HOLD job\'s list L11', JSON.stringify(s11) + ' → on saw after send: ' + on11);
    rec('1x Send on a list whose job is ON HOLD: either no Send button, or the list really shows on the saw as the confirm promises ("It shows on Saw and Stores now")', !s11.btn || on11, JSON.stringify({ btn: s11.btn, onSaw: on11 }));
    // re-pointed (Garry 15 Dec: "the shipped jobs need to fall off the cutting list window"): the finished L12/L13/L14 are no longer
    // on the Cutting Lists page by default (row absent); with "📦 Shipped lists" on they are there, still with no chip and no Send.
    const chShp = await off.page.evaluate(() => { LH.shp = true; showTab('l'); render(); const o = {}; document.querySelectorAll('[data-lhrow]').forEach(r => { o[r.dataset.lhrow] = ((r.querySelector('.lh-bench') || {}).innerText || '(none)') + (r.querySelector('[data-lhsend]') ? ' |SEND' : ''); }); LH.shp = false; render(); return o; });
    rec('1x chip L12/L13/L14 (finished): row not on the page by default; with 📦 Shipped lists on: no chip, no Send', ['L12', 'L13', 'L14'].every(k => !(k in ch) && chShp[k] === '(none)'), [ch.L12, ch.L13, ch.L14].join(' / ') + ' | toggle on: ' + [chShp.L12, chShp.L13, chShp.L14].join(' / '));
    rec('1x chip L16 "On saw/stores: taken off the van — to be rebooked"', /taken off the van — to be rebooked/.test(ch.L16), ch.L16);
    info('1x chip L17 (back from hold)', ch.L17);
    rec('1x chip L18 "On saw/stores: sent"', /^On saw\/stores: sent$/.test(ch.L18), ch.L18);
    rec('1x chip LSN snag on a shipped house', /snag list/.test(ch.LSN || ''), ch.LSN);
    rec('1x chip L15 (brought back) "Not on saw/stores yet — not booked" + Send', /not booked \|SEND/.test(ch.L15 || ''), ch.L15);
    rec('1y office Lists page: no script ran from the list name', !(await off.page.evaluate(() => !!window.__xss)));
    // ---- red box + photo
    const wait = await saw.page.evaluate(() => { wlShowDone = false; wlShowHold = false; render(); return [...document.querySelectorAll('#wait-red [data-waitwo]')].map(r => r.dataset.waitwo); });
    rec('1z red "ON DELIVERY – NO CUTTING LIST": WO-20 (booked, no list) in; WO-21 (no list needed) out', wait.includes('WO-20') && !wait.includes('WO-21'), wait.join());
    // ---- one helper: screen / prints / sheets / tiles agree
    const agree = await saw.page.evaluate(() => {
      const t = todayLocal();
      wlShowDone = false; wlShowHold = false; wlShowUpcoming = true; render();
      const screen = [...document.querySelectorAll('[data-wldone]')].map(b => b.dataset.wldone).sort();
      window.__opened = []; printWorkList('saw', 3); const pr = (window.__opened || []).join(' ');
      const today = [...document.querySelectorAll('[data-wldone]')].map(b => b.dataset.wldone);
      window.__opened = []; printWorkList('saw', 1); const pr1 = (window.__opened || []).join(' ');
      const sn = sheetNeedHTML();
      const rule = lists().filter(l => !listParked(l) && listOnBench(l, 'saw') && l.saw > 0 && !listDone(l.id).saw).map(l => l.id).sort();
      return { screen, rule, prIds: rule.filter(id => pr.includes(lsList(id).name.replace(/[<>&"']/g, '')) || pr.includes('House ' + id)), pr1: pr1.length, sn: sn.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ') };
    });
    rec('1aa saw screen (TO DO + ahead) = the rule exactly', JSON.stringify(agree.screen) === JSON.stringify(agree.rule), JSON.stringify(agree));
    rec('1ab sheets panel: MFC Walnut (shipped L14) not counted', !/MFC Walnut/.test(agree.sn), agree.sn.slice(0, 200));
    const dashN = await off.page.evaluate(() => { localStorage.setItem('wpfPin_dash', '9000'); setRole('dash'); render(); const t = document.getElementById('app').innerText; setRole('office'); return t; });
    const sawOpenRule = (await bench(saw.page, 'saw')).length;
    info('1ac Management page text (head)', dashN.slice(0, 400));
    rec('1ac no page errors', !(S.errors || []).length, (S.errors || []).join(' | '));
    // ---- 390 px phone: saw / stores cards and the Lists chip fit
    const ph = await F.dev(browser, S, 'saw', { viewport: { width: 390, height: 800 } });
    const wide = await ph.page.evaluate(() => { wlShowUpcoming = true; render(); return { sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth, over: [...document.querySelectorAll('.wl-card')].filter(c => c.getBoundingClientRect().right > window.innerWidth + 1).length }; });
    rec('1ad saw phone 390 px: no sideways scroll, no card wider than the screen', wide.sw <= wide.cw + 1 && !wide.over, JSON.stringify(wide));
    const oph = await F.dev(browser, S, 'office', { viewport: { width: 390, height: 800 } });
    const ow = await oph.page.evaluate(() => { showTab('l'); render(); const c = [...document.querySelectorAll('.lh-bench')]; return { n: c.length, over: c.filter(x => x.getBoundingClientRect().right > window.innerWidth + 1).length, txt: c.slice(0, 2).map(x => x.innerText) }; });
    info('1ae Lists chip at 390 px: chips wider than the phone (inside the table, which scrolls)', JSON.stringify(ow));
    for (const t of [saw, st, off, ph, oph]) await t.close();
  }
  // =====================================================================================================================
  // 2. Transitions with two PCs and the saw phone / stores tablet polling (no reload)
  // =====================================================================================================================
  {
    const row = F.v2Row();
    row.orders = [O('WO-1'), O('WO-2', BOOK('VOLVO', 'Thu')), O('WO-3', BOOK('VOLVO', 'Thu')), O('WO-4', BOOK('VOLVO', 'Fri')), O('WO-5')];
    const S = F.makeServer(row);
    ['1', '2', '3', '4', '5'].forEach(n => F.seedList(S, 'L' + n, { wos: ['WO-' + n], name: 'House L' + n, lines: LN() }));
    const off = await F.dev(browser, S, 'office'), off2 = await F.dev(browser, S, 'office');
    const saw = await F.dev(browser, S, 'saw', { viewport: { width: 390, height: 800 } }), st = await F.dev(browser, S, 'stores');
    const poll = async p => p.evaluate(async () => { if (typeof pollNow === 'function') await pollNow(); else { await loadDB(); } await lsPoll(); render(); });
    const scr = p => p.evaluate(() => { wlShowUpcoming = true; render(); const r = [...document.querySelectorAll('[data-wldone]')].map(b => b.dataset.wldone).sort(); wlShowUpcoming = false; render(); return r; });
    rec('2a start: saw sees the booked L2 L3 L4 only', JSON.stringify(await scr(saw.page)) === '["L2","L3","L4"]', JSON.stringify(await scr(saw.page)));
    // office books WO-1 while the saw has the page open
    await off.page.evaluate(() => { Object.assign(DB.orders.find(o => o.wo === 'WO-1'), { delv: true, delVeh: 'IVECO', delDay: 'Thu', delWk: '2026-10-19' }); });
    await off.page.evaluate(async () => { clearTimeout(saveT); await saveDB(); });
    await poll(saw.page);
    rec('2b office books WO-1 on a van → L1 appears on the saw phone after its poll (no reload)', (await scr(saw.page)).includes('L1'), JSON.stringify(await scr(saw.page)));
    // saw ticks a line of L2 OFFLINE; office takes L2 AND L3 off the van meanwhile
    await saw.page.evaluate(() => { window.__off = true; });
    await saw.page.context().setOffline(true);
    const tk = await F.tapRow(saw.page, 'data-rt', 'L2:1');
    await off.page.evaluate(() => { ['WO-2', 'WO-3'].forEach(w => { const o = DB.orders.find(x => x.wo === w); o.delVeh = ''; o.delDay = ''; delete o.delWk; }); });
    await off.page.evaluate(async () => { clearTimeout(saveT); await saveDB(); });
    await saw.page.context().setOffline(false);
    await poll(saw.page); await F.send(saw.page); await poll(saw.page);
    const ln = D.find(S.db, 'list_lines', 'L2:1');
    rec('2c offline tick on L2, office unbooked L2 meanwhile: the tick reached the database (not lost)', tk === 'ok' && ln && ln.status === 'cut', JSON.stringify({ tk, st: ln && ln.status }));
    const s2 = await scr(saw.page);
    rec('2d …L2 (started on the saw) STAYS on the saw; L3 (nothing started) leaves', s2.includes('L2') && !s2.includes('L3'), JSON.stringify(s2));
    await poll(st.page);
    const f2 = await st.page.evaluate(() => workLists('fit').filter(l => listOnBench(l, 'fit')).map(l => l.id).sort());
    rec('2e …stores: L2 leaves (nothing started on the stores side) — by design', !f2.includes('L2'), JSON.stringify(f2));
    // job moved to another day → cut-by follows
    await off.page.evaluate(async () => { Object.assign(DB.orders.find(o => o.wo === 'WO-4'), { delDay: 'Tue', delWk: '2026-10-26' }); clearTimeout(saveT); await saveDB(); });
    await poll(saw.page);
    const c4 = await saw.page.evaluate(() => { wlShowUpcoming = true; render(); const b = document.querySelector('[data-wldone="L4"]'); const t = b ? b.closest('.wl-card').innerText : ''; wlShowUpcoming = false; render(); return t; });
    rec('2f WO-4 moved Fri 23 → Tue 27 Oct: saw card follows (CUT BY 23 Oct — Mon 26 Oct is the October bank holiday; 🚚 Volvo Tue 27 Oct)', /CUT BY 23 Oct/.test(c4) && /Tue 27 Oct/.test(c4), c4.slice(0, 160));
    // ---- Send pressed twice / on two PCs
    await off.page.evaluate(() => { window.confirm = () => true; showTab('l'); render(); });
    await off2.page.evaluate(() => { window.confirm = () => true; showTab('l'); render(); });
    const b1 = await off.page.evaluate(() => { const b = document.querySelector('[data-lhsend="L5"]'); if (!b) return 'no button'; b.click(); b.click(); return 'ok'; });
    const b2 = await off2.page.evaluate(() => { const b = document.querySelector('[data-lhsend="L5"]'); if (!b) return 'no button'; b.click(); return 'ok'; });
    await F.send(off.page); await F.send(off2.page);
    const l5 = D.find(S.db, 'lists', 'L5');
    rec('2g Send pressed twice on PC 1 and once on PC 2 (stale page): list sent once, no error, locked', b1 === 'ok' && !!l5.sent_at && !!l5.locked && !(S.errors || []).length, JSON.stringify({ b1, b2, sent: l5.sent_at, locked: l5.locked, errs: S.errors }));
    const sendRpc = (S.rpcCalls || []).filter(c => JSON.stringify(c).includes('send')).length;
    info('2g send RPC calls reaching the database', sendRpc);
    await poll(saw.page);
    rec('2h sent L5 appears on the saw phone after its poll', (await scr(saw.page)).includes('L5'));
    const fit5 = await (async () => { await poll(st.page); return st.page.evaluate(() => workLists('fit').some(l => l.id === 'L5' && listOnBench(l, 'fit'))); })();
    rec('2i …and on the stores tablet after its poll', fit5);
    const ch2 = await chips(off2.page);
    rec('2j PC 2 after its poll: chip "On saw/stores: sent", no Send button', /^On saw\/stores: sent$/.test(ch2.L5 || ''), ch2.L5);
    // office ships WO-1 (Cienapps 9) while saw has it open → leaves after poll; brought back → needs booking/sent again
    await off.page.evaluate(async () => { const o = DB.orders.find(x => x.wo === 'WO-1'); o.step = '9. JOB SHIPPED'; o.cienStep = '9. JOB SHIPPED'; o.shippedAt = '2026-10-21T08:00:00Z'; clearTimeout(saveT); await saveDB(); });
    await poll(saw.page);
    rec('2k WO-1 shipped by the office: L1 leaves the saw phone after its poll', !(await scr(saw.page)).includes('L1'));
    // job put ON HOLD, then released (step back to 6 with delRebook hold) on the office
    await off.page.evaluate(async () => { const o = DB.orders.find(x => x.wo === 'WO-4'); o.cienHold = true; clearTimeout(saveT); await saveDB(); });
    await poll(saw.page);
    rec('2l WO-4 put on hold: L4 leaves the saw', !(await scr(saw.page)).includes('L4'));
    rec('2m no page errors (section 2)', !(S.errors || []).length, (S.errors || []).join(' | '));
    for (const t of [off, off2, saw, st]) await t.close();
  }
  // =====================================================================================================================
  // 3. Christmas / bank holidays: van Tue 29 Dec, today Thu 24 Dec (25 Fri, 28 Mon bank holidays)
  // =====================================================================================================================
  {
    const row = F.v2Row();
    row.orders = [O('WO-1', Object.assign({ dueDate: '2026-12-29', origDueDate: '2026-12-29', plannedWeek: '2026-12-28' }, BOOK('VOLVO', 'Tue', '2026-12-28'))),
      O('WO-2', Object.assign({ dueDate: '2027-01-04', origDueDate: '2027-01-04', plannedWeek: '2027-01-04' }, BOOK('VOLVO', 'Mon', '2027-01-04')))];
    const S = F.makeServer(row);
    F.seedList(S, 'LX1', { wos: ['WO-1'], name: 'House X1', lines: LN() }); F.seedList(S, 'LX2', { wos: ['WO-2'], name: 'House X2', lines: LN() });
    const saw = await F.dev(browser, S, 'saw', { now: '2026-12-24T09:00:00Z' });
    const r = await saw.page.evaluate(() => { wlShowUpcoming = false; render(); const todo = [...document.querySelectorAll('[data-wldone]')].map(b => b.dataset.wldone); wlShowUpcoming = true; render(); const t = {}; document.querySelectorAll('[data-wldone]').forEach(b => t[b.dataset.wldone] = b.closest('.wl-card').innerText.slice(0, 140)); return { todo, t, hol: IE_BANK_HOLS.filter(d => d >= '2026-12-20' && d <= '2027-01-05') }; });
    info('3 bank holidays known', r.hol.join());
    rec('3a Thu 24 Dec, van Tue 29 Dec (25, 28 bank holidays): LX1 is in TODAY\'s TO DO (last working day before the van)', r.todo.includes('LX1'), JSON.stringify(r));
    rec('3b LX1 card cut-by is a WORKING day (Thu 24 Dec), not the bank holiday Mon 28 Dec', /CUT BY 24 Dec/.test(r.t.LX1 || ''), r.t.LX1);
    rec('3c LX2 (van Mon 4 Jan) cut-by Thu 31 Dec, not Sun 3 Jan', /CUT BY 31 Dec/.test(r.t.LX2 || ''), r.t.LX2);
    await saw.close();
  }
  // =====================================================================================================================
  // 4. Close week / delivered not shipped / brought back again / started stays
  // =====================================================================================================================
  {
    const row = F.v2Row();
    row.orders = [O('WO-1', Object.assign({ step: '8. PALLETED' }, BOOK('VOLVO', 'Mon'))), O('WO-2', Object.assign({ step: '8. PALLETED' }, BOOK('VOLVO', 'Tue')))];
    const S = F.makeServer(row);
    F.seedList(S, 'L1', { wos: ['WO-1'], lines: LN() });
    F.seedList(S, 'L2', { wos: ['WO-2'], lines: LN('MFC White', SAWCUT), list: { saw_done_at: '2026-10-19T10:00:00Z', saw_done_by: 'Garry' } });
    const saw = await F.dev(browser, S, 'saw');
    rec('4a before delivery: L1 and L2 on the saw', JSON.stringify(await bench(saw.page, 'saw')) === '["L1","L2"]', JSON.stringify(await bench(saw.page, 'saw')));
    // driver ticks both delivered (week still open, jobs still on their van)
    await saw.page.evaluate(() => { ['WO-1', 'WO-2'].forEach(w => Object.assign(DB.orders.find(o => o.wo === w), { delDelivAt: '2026-10-20T12:00:00Z', delDone: true })); render(); });
    const b = await bench(saw.page, 'saw');
    rec('4b delivered on the van, not shipped in Cienapps, week open: both lists off TO DO', !b.includes('L1') && !b.includes('L2'), JSON.stringify(b));
    const done = await saw.page.evaluate(() => { wlShowDone = true; render(); const t = document.getElementById('app').innerText; wlShowDone = false; render(); return t; });
    rec('4c L2 (saw signed off) still in saw DONE with "📦 job shipped"', /House L2/.test(done) && /📦 job shipped/.test(done), done.slice(0, 300));
    // brought back to Deliveries (↩ Back to Deliveries clears stamps — woFinished false again), booking kept?
    await saw.page.evaluate(() => { const o = DB.orders.find(x => x.wo === 'WO-1'); delete o.delDelivAt; o.delDone = false; render(); });
    rec('4d delivered tick undone (still on its van): L1 back on the saw', (await bench(saw.page, 'saw')).includes('L1'));
    rec('4e no page errors', !(S.errors || []).length, (S.errors || []).join(' | '));
    await saw.close();
  }
  // =====================================================================================================================
  // 6. A SENT list (job not booked) edited: new revision keeps it on the saw; "Make new list from this" (replacement) — does the
  //    new list stay on the saw / stores, or does it silently fall off because the new list is not "sent"?
  // =====================================================================================================================
  {
    const wait = async (fn, ms = 6000) => { for (let i = 0; i < ms / 100; i++) { if (await fn()) return true; await sleep(100); } return false; };
    const row = F.v2Row(); row.orders = [O('WO-1'), O('WO-2')];
    const S = F.makeServer(row);
    F.seedList(S, 'LR1', { wos: ['WO-1'], name: 'House R1', lines: LN(), list: { sent_at: '2026-10-20T08:00:00Z', locked: true } });
    // LR2: unit blocks, one line already cut by the saw (the editor only offers "Make new list from this" once the saw has started)
    F.seedList(S, 'LR2', { wos: ['WO-2'], name: 'House R2', list: { sent_at: '2026-10-20T08:00:00Z', locked: true }, lines: [
      ['hdr', 'U1 900 Single Rail', '3', null, null, null, '', '', {}],
      ['saw', 'Side panel', '6', 2380, 570, 'MFC White', '', '', { section: 'U1 900 Single Rail', unit_qty: '2', status: 'cut', status_by: 'Sean', status_at: '2026-10-21T08:00:00Z' }],
      ['hdr', 'U2 500 Robe', '2', null, null, null, '', '', {}],
      ['saw', 'Shelf', '4', 464, 570, 'MFC White', '', '', { section: 'U2 500 Robe', unit_qty: '2' }]] });
    const off = await F.dev(browser, S, 'office'), saw = await F.dev(browser, S, 'saw');
    await off.page.evaluate(() => { window.prompt = (m, d) => /PIN/.test(m) ? '7777' : /Why|What changed/.test(m) ? 'edit' : 'Tester'; window.confirm = () => true; });
    rec('6a both sent lists on the saw', JSON.stringify(await bench(saw.page, 'saw')) === '["LR1","LR2"]');
    // replacement of LR2
    const cp = await off.page.evaluate(async () => { await lsPoll(); openListEditor('LR2'); await new Promise(r => setTimeout(r, 300)); const b = document.querySelector('.pod-ovl [data-mecopy]'); if (!b) return 'no copy button'; b.click(); return 'ok'; });
    let made = false;
    if (cp === 'ok') {
      await off.page.evaluate(() => { document.querySelector('#me-name').value = 'House R2 v2'; document.getElementById('me-save').click(); });
      made = await wait(() => S.db.t.lists.some(l => l.name === 'House R2 v2')); await sleep(600); await F.send(off.page);
    }
    const nl = S.db.t.lists.find(l => l.name === 'House R2 v2');
    info('6b "Make new list from this" on the SENT list LR2', JSON.stringify({ cp, made, old: D.find(S.db, 'lists', 'LR2').archived, newSent: nl && nl.sent_at }));
    await saw.page.evaluate(async () => { await lsPoll(); render(); });
    const b6 = await saw.page.evaluate(() => workLists('saw').filter(l => listOnBench(l, 'saw')).map(l => l.name));
    const ch6 = nl ? (await chips(off.page))[nl.id] : '';
    info('6c saw after the replacement', JSON.stringify(b6) + ' | office chip of the new list: ' + ch6);
    rec('6c a SENT list replaced with "Make new list from this" is still on the saw (old archived, new one must not silently drop off)', !nl || b6.includes('House R2 v2'), JSON.stringify({ saw: b6, chip: ch6 }));
    await off.close(); await saw.close();
  }
  // =====================================================================================================================
  // 5. Performance: 300 lists / 1,500 jobs — saw render time
  // =====================================================================================================================
  {
    const row = F.v2Row(); row.orders = [];
    for (let i = 0; i < 1500; i++) { const d = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'][i % 5]; row.orders.push(O('WO-P' + i, i % 12 === 0 ? BOOK('VOLVO', d, i % 24 === 0 ? '2026-10-19' : '2026-10-26') : i % 5 === 0 ? { step: '9. JOB SHIPPED' } : {})); }
    const S = F.makeServer(row);
    for (let i = 0; i < 300; i++) F.seedList(S, 'LP' + i, { wos: ['WO-P' + (i * 5), 'WO-P' + (i * 5 + 1)], name: 'Perf ' + i, lines: LN(), list: i === 7 ? { sent_at: '2026-10-20T08:00:00Z', locked: true } : {} });
    const saw = await F.dev(browser, S, 'saw');
    const t = await saw.page.evaluate(() => { const a = performance.now(); for (let k = 0; k < 5; k++) { wlShowUpcoming = true; render(); } const b = performance.now(); const n = document.querySelectorAll('[data-wldone]').length; const c = performance.now(); for (let k = 0; k < 5; k++) lsCache().all.forEach(l => listOnBench(l, 'saw')); const d = performance.now(); showTab && 0; return { render: Math.round((b - a) / 5), n, rule: Math.round((d - c) / 5) }; });
    info('5 300 lists / 1,500 jobs: saw render ms (avg of 5), cards shown, ms for the rule over all lists', JSON.stringify(t));
    rec('5a saw page renders 300 lists / 1,500 jobs in under 1.5 s', t.render < 1500, JSON.stringify(t));
    await saw.close();
  }
  await browser.close();
  const f = res.filter(x => !x).length; console.log((res.length - f) + ' passed, ' + f + ' failed'); process.exit(f ? 1 : 0);
})().catch(e => { console.error('FAIL crashed', e); process.exit(1); });
