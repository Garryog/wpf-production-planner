// Tester attack (2 Dec 2026, feature/saw-stores-scheduled): screen vs prints / sheets / Management tiles; Send to site never
// sends hidden shipped rows; viewing writes nothing; phone 360 px with long van names; speed with ~400 lists / ~700 jobs.
// Fake Supabase only. Run: node tests/sawstores/tS2-views.test.js
const F = require('../stage3/fix3.js');
const X = require('../stores-docket/fixd.js');
const { H, D } = F;
const res = []; const rec = (n, ok, d) => { res.push(ok); console.log((ok ? 'PASS ' : 'FAIL ') + n + (d ? '  -> ' + String(d).slice(0, 400) : '')); };
const O = (wo, x) => H.order(Object.assign({ wo, customer: 'Aderrig Homes', dueDate: '2026-10-22', origDueDate: '2026-10-22', step: '6. JOB CUT COMPLETE' }, x || {}));
const BOOK = (veh, day, wk) => ({ delv: true, delVeh: veh, delDay: day, delWk: wk || '2026-10-19' });
const writes = S => ({ p: S.patches.length, r: (S.rpcCalls || []).length, w: S.log.filter(x => !/^GET /.test(x)).length });
(async () => {
  const browser = await H.chromium.launch();
  // ---------------- 1. screen = prints = sheets = Management tiles (mixed fixture)
  {
    const row = F.v2Row(); row.orders = [
      O('WO-A', Object.assign({ dueDate: '2026-11-20', origDueDate: '2026-11-20' }, BOOK('VOLVO', 'Thu'))),  // van tomorrow, due far → TO DO
      O('WO-B', { dueDate: '2026-10-22' }),                                                                 // due tomorrow, NOT booked → nowhere
      O('WO-C', Object.assign({ dueDate: '2026-10-01', origDueDate: '2026-10-01' }, BOOK('RENAULT', 'Mon', '2026-10-26'))), // old due date overdue, van next Mon
      O('WO-D', { step: '9. JOB SHIPPED', dueDate: '2026-10-01' }),                                         // shipped
      O('WO-E', { dueDate: '2026-10-21' }),                                                                 // unbooked, saw part-cut → started, overdue by due date
      O('WO-G', Object.assign({ dueDate: '2026-10-22' }, BOOK('VOLVO', 'Sat'))),                            // Sat 24 → cut by Fri
    ];
    const S = F.makeServer(row);
    const L = (id, wos, mat, opt) => F.seedList(S, id, Object.assign({ wos, name: 'House ' + id, lines: [['saw', 'Side', '2', 2400, 600, mat, '', ''].concat(opt && opt.cut ? [{ status: 'cut', status_at: '2026-10-20T09:00:00.000Z', status_by: 'Op' }] : []), ['saw', 'Top', '1', 1200, 600, mat, '', ''], ['fit', 'Hinge', '8', null, null, 'Blum hinge', '', '']] }, opt && opt.list ? { list: opt.list } : {}));
    L('LA', ['WO-A'], 'MFC Oak'); L('LB', ['WO-B'], 'MFC Ash'); L('LC', ['WO-C'], 'MFC Teak'); L('LD', ['WO-D'], 'MFC Pine', { list: { sent_at: '2026-10-01T08:00:00Z', locked: true } });
    L('LE', ['WO-E'], 'MFC Elm', { cut: true }); L('LG', ['WO-G'], 'MFC Grey'); L('LCD', ['WO-C', 'WO-D'], 'MFC Mixed');
    const saw = await F.dev(browser, S, 'saw'), st = await F.dev(browser, S, 'stores'), dash = await F.dev(browser, S, 'dash');
    const scr = async (p, up) => p.evaluate(up => { wlShowDone = false; wlShowHold = false; wlShowUpcoming = up; render(); return [...document.querySelectorAll('[data-wldone]')].map(b => b.dataset.wldone).sort().join(); }, up);
    const sToday = await scr(saw.page, false), sAll = await scr(saw.page, true), fAll = await scr(st.page, true);
    rec('1a saw TO DO today = LA (van Thu) + LE (started, overdue by its due date); not LB (unbooked), not LD (shipped)', sToday === 'LA,LE', sToday);
    rec('1b saw TO DO + Work ahead = LA, LC, LCD, LE, LG', sAll === 'LA,LC,LCD,LE,LG', sAll);
    rec('1c stores = LA, LC, LCD, LG (LE\'s saw tick does not bring it to stores)', fAll === 'LA,LC,LCD,LG', fAll);
    const pr = await saw.page.evaluate(() => { const out = []; for (const [m, d] of [['saw', 1], ['saw', 3], ['fit', 1], ['fit', 3]]) { window.__opened = []; printWorkList(m, d); const h = window.__opened.slice(-1)[0] || ''; out.push((h.match(/House L[A-Z]+/g) || []).filter((v, i, a) => a.indexOf(v) === i).map(x => x.slice(6)).sort().join()); } return out; });
    rec('1d Print today (saw) = the TO DO cards (LA, LE)', pr[0] === sToday, pr[0] + ' vs ' + sToday);
    const ws = await saw.page.evaluate(() => workListFor('saw', 3).map(l => l.id).sort().join());
    rec('1e Next 3 days (saw) ⊆ screen lists and uses the bench dates (LG Sat → cut by Fri 23 in range; LC Mon 26 → cut Sun → not)', pr[1] === ws && pr[1].split(',').every(x => sAll.split(',').includes(x)) && /LG/.test(pr[1]), pr[1] + ' | wlf=' + ws);
    rec('1f Print today (stores) = LA only (LE not on stores)', pr[2] === 'LA', pr[2]);
    const sn = await saw.page.evaluate(() => sheetNeedHTML().replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' '));
    rec('1g sheets panel: Oak (LA) + Elm (LE remaining Top) today; no Ash (LB unbooked), no Pine (shipped)', /MFC Oak/i.test(sn) && /MFC Elm/i.test(sn) && !/MFC Ash/i.test(sn) && !/MFC Pine/i.test(sn), sn.slice(0, 300));
    const dt = await dash.page.evaluate(() => { render(); return document.getElementById('app').innerText; });
    const m1 = dt.match(/(\d+)\s*\n?\s*CUTTING LISTS OPEN/), m2 = dt.match(/(\d+)\s*\n?\s*FITTINGS TO PICK/);
    rec('1h Management tiles: cutting lists open = 5 (saw cards), fittings to pick = 4 (stores cards)', m1 && +m1[1] === 5 && m2 && +m2[1] === 4, (m1 && m1[0]) + ' / ' + (m2 && m2[0]));
    rec('1i Management: no "OVERDUE" coming from a shipped house\'s old date (only LE is overdue on the saw)', /1 OVERDUE/.test((dt.match(/CUTTING LISTS OPEN[^\n]*\n?[^\n]*/) || [''])[0]) || /CUTTING LISTS OPEN\s*\n?\s*1 OVERDUE/.test(dt), (dt.match(/CUTTING LISTS OPEN[^\n]*\n?[^\n]*/) || [''])[0]);
    const lcd = await saw.page.evaluate(() => { const l = lists().find(x => x.id === 'LCD'); return [listDueKey(l, true), listOverdue(l, true)].join('/'); });
    rec('1j mixed LCD (shipped WO-D due 1 Oct + WO-C booked Mon 26) → delivers 26 Oct, not overdue', lcd === '2026-10-26/false', lcd);
    // reprint/phone
    for (const t of [saw, st, dash]) await t.close();
  }
  // ---------------- 2. Send to site: hidden shipped rows never go on a docket
  {
    const S = X.makeServer();
    F.seedList(S, 'L9', { wos: ['WO-2'], name: 'House 9', lines: [['fit', 'Shipped tap', '2', null, null, 'Chrome mixer', '', '']] });
    S.row.orders.find(o => o.wo === 'WO-2').step = '9. JOB SHIPPED';
    const a = await X.dev(browser, S, 'stores'); await X.catchPrint(a.page);
    await a.page.evaluate(() => document.getElementById('dk-send').click()); await X.sleep(200);
    await a.page.evaluate(() => { const s = document.getElementById('dk-proj'); s.value = 'P1'; s.onchange({ target: s }); }); await X.sleep(600);
    // tick include → tick the shipped row by hand → Tick all → untick include → make
    await a.page.evaluate(() => { const c = document.getElementById('dk-shp'); c.checked = true; c.onchange(); });
    await a.page.evaluate(() => { const c = document.querySelector('[data-dksel="L9:1"]'); c.checked = true; c.onchange(); });
    await a.page.evaluate(() => document.getElementById('dk-all').click());
    await a.page.evaluate(() => { const c = document.getElementById('dk-shp'); c.checked = false; c.onchange(); });
    const btn = await a.page.evaluate(() => document.getElementById('dk-make').textContent);
    const shown = await a.page.evaluate(() => [...document.querySelectorAll('[data-dksel]:checked')].length);
    rec('2a after unticking "Include shipped": button count = ticked rows shown', +(btn.match(/(\d+) item/) || [])[1] === shown, btn + ' / shown ticked ' + shown);
    await a.page.evaluate(() => document.getElementById('dk-make').click()); await X.sleep(900);
    const its = (S.db.t.stores_docket_items || []).map(x => x.line_id);
    rec('2b docket made without the shipped line L9:1', its.length > 0 && !its.includes('L9:1'), its.join());
    rec('2c no page errors', !(S.errors || []).length, (S.errors || []).join(' | '));
    await a.close();
  }
  // ---------------- 3. viewing writes nothing (3 quiet seconds first) — mixed fixture, every tab, prints, Lists page
  {
    const row = F.v2Row(); row.orders = [O('WO-1', BOOK('VOLVO', 'Thu')), O('WO-2'), O('WO-3', { step: '9. JOB SHIPPED' })];
    const S = F.makeServer(row);
    F.seedList(S, 'L1', { wos: ['WO-1'] }); F.seedList(S, 'L2', { wos: ['WO-2'] }); F.seedList(S, 'L3', { wos: ['WO-3'], list: { sent_at: '2026-10-01T08:00:00Z', locked: true } });
    const saw = await F.dev(browser, S, 'saw'), st = await F.dev(browser, S, 'stores'), off = await F.dev(browser, S, 'office'), dash = await F.dev(browser, S, 'dash');
    await F.sleep(3000);
    const w0 = writes(S);
    for (const p of [saw.page, st.page]) await p.evaluate(() => { for (const [d, h, u] of [[true, false, false], [false, true, false], [false, false, true], [false, false, false]]) { wlShowDone = d; wlShowHold = h; wlShowUpcoming = u; render(); } window.__opened = []; printWorkList('saw', 1); printWorkList('fit', 3); sheetNeedHTML(); });
    await off.page.evaluate(async () => { showTab('l'); render(); await lsPoll(); render(); });
    await saw.page.evaluate(async () => { await lsPoll(); await loadDB(); render(); });
    await dash.page.evaluate(() => render());
    await F.sleep(3000);
    const w1 = writes(S);
    rec('3 viewing Saw / Stores (all tabs, prints, polls), Lists, Management writes nothing', JSON.stringify(w0) === JSON.stringify(w1), JSON.stringify([w0, w1, S.log.filter(x => !/^GET /.test(x)).slice(-5)]));
    for (const t of [saw, st, off, dash]) await t.close();
  }
  // ---------------- 4. phone 360 px, long van label, long house name, many WOs
  {
    const wos = Array.from({ length: 12 }, (_, i) => 'WO-' + (100 + i));
    const row = F.v2Row(); row.orders = wos.map((w, i) => O(w, i === 0 ? BOOK('SMART', 'Sat') : i < 6 ? { step: '9. JOB SHIPPED' } : {}));
    row.settings.vanDrv = { SMART: 'Bartholomew Featherstonehaugh-Wolstenholme' };
    const S = F.makeServer(row);
    F.seedList(S, 'L1', { wos, name: 'Apartment Block C Second Floor Unit 27A — O\'Grady <b>Penthouse</b> 🏠 with a long name' });
    for (const role of ['saw', 'stores']) {
      const ph = await F.dev(browser, S, role, { viewport: { width: 360, height: 740 } });
      const m = await ph.page.evaluate(() => { wlShowUpcoming = true; render(); const b = document.querySelector('[data-wldone="L1"]'); const c = b && b.closest('.wl-card'); if (!c) return { none: true, t: document.getElementById('app').innerText.slice(0, 200) };
        const over = [...c.querySelectorAll('*')].filter(e => { const r = e.getBoundingClientRect(), cr = c.getBoundingClientRect(); return r.width && (r.right > cr.right + 1); }).map(e => e.className || e.tagName).slice(0, 5);
        return { sw: document.documentElement.scrollWidth, over, bold: !!c.querySelector('b') && /Penthouse/.test([...c.querySelectorAll('b')].map(x => x.innerText).join()), shp: c.querySelectorAll('.wl-shp').length, bk: (c.querySelector('.wl-bk') || {}).innerText }; });
      rec('4 ' + role + ' 360 px: no sideways scroll, nothing sticks out of the card, 5 SHIPPED tags, house name not HTML', m.sw <= 360 && !m.over.length && m.shp === 5 && !m.bold, JSON.stringify(m));
      await ph.close();
    }
  }
  // ---------------- 5. speed: ~400 lists, ~700 jobs
  {
    const row = F.v2Row(); const orders = [];
    for (let i = 0; i < 700; i++) { const d = new Date(Date.UTC(2026, 9, 19 + (i % 30))); const iso = d.toISOString().slice(0, 10); const dw = (d.getUTCDay() + 6) % 7;
      const mon = new Date(d); mon.setUTCDate(d.getUTCDate() - dw);
      orders.push(O('WO-' + i, Object.assign({ dueDate: iso, origDueDate: iso }, i % 3 === 0 ? { step: '9. JOB SHIPPED' } : (i % 3 === 1 && dw < 6) ? BOOK(['VOLVO', 'RENAULT', 'SMART'][i % 3], ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][dw], mon.toISOString().slice(0, 10)) : {}))); }
    row.orders = orders;
    const S = F.makeServer(row);
    for (let i = 0; i < 400; i++) F.seedList(S, 'L' + i, { wos: ['WO-' + i, 'WO-' + (i + 300)], name: 'House ' + i, list: i % 17 === 0 ? { sent_at: '2026-10-20T08:00:00Z', locked: true } : {} });
    for (const role of ['saw', 'stores', 'dash']) {
      const t = await F.dev(browser, S, role);
      await t.page.evaluate(async () => { for (let i = 0; i < 50 && V2() && !LST.loaded; i++) { await lsLoad(); await new Promise(r => setTimeout(r, 100)); } }); // wait for the lists to load (the timing below is of a full page)
      const ms = await t.page.evaluate(() => { wlShowUpcoming = true; render(); const t0 = performance.now(); for (let i = 0; i < 3; i++) render(); return Math.round((performance.now() - t0) / 3); });
      const n = await t.page.evaluate(() => document.querySelectorAll('[data-wldone]').length + ' (bench ' + workLists(ROLE === 'stores' ? 'fit' : 'saw').length + ', loaded ' + LST.loaded + ', role ' + ROLE + ')');
      rec('5 ' + role + ' render with ~400 lists / 700 jobs < 1000 ms (and the cards are really drawn)', ms < 1000 && (role === 'dash' || +String(n).split(' ')[0] > 50), ms + ' ms, cards ' + n);
      await t.close();
    }
    const off = await F.dev(browser, S, 'office');
    const ms = await off.page.evaluate(() => { showTab('l'); const t0 = performance.now(); for (let i = 0; i < 3; i++) render(); return Math.round((performance.now() - t0) / 3); });
    rec('5 Cutting Lists page (chip per row) render < 1000 ms', ms < 1000, ms + ' ms');
    await off.close();
  }
  console.log('\n' + res.filter(Boolean).length + ' passed, ' + res.filter(x => !x).length + ' failed');
  await browser.close();
})().catch(e => { console.error(e); process.exit(1); });
