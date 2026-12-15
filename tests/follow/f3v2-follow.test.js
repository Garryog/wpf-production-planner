// Tester round 1 — F3 with the list store v2 (lists in their own tables — settings.listStore 'v2'). A list whose jobs have all
// shipped is "finished" (listFinished), and v2 does NOT load a finished list's lines at start-up ("finished lists' lines load when
// someone opens them", lsLoad / lsPoll). Its WAITING line is in list_lines — does F3 ("items to follow") still reach the saw,
// stores, Management and the Shipped card on a freshly opened screen? Fake Supabase only (tests/stage3/fix3.js).
// Run: node tests/follow/f3v2-follow.test.js
const F = require('../stage3/fix3.js');
const { H } = F;
const res = []; const rec = (n, ok, d) => { res.push(ok); console.log((ok ? 'PASS ' : 'FAIL ') + n + (d ? '  -> ' + String(d).replace(/\s+/g, ' ').slice(0, 500) : '')); };
const info = (n, d) => console.log('INFO ' + n + (d ? '  -> ' + String(d).replace(/\s+/g, ' ').slice(0, 600) : ''));
const O = (wo, x) => H.order(Object.assign({ wo, customer: 'Aderrig Homes', dueDate: '2026-10-22', origDueDate: '2026-10-22', step: '6. JOB CUT COMPLETE' }, x || {}));
(async () => {
  const browser = await H.chromium.launch();
  try {
    const row = F.v2Row();
    row.orders = [O('WO-I', { step: '9. JOB SHIPPED', cienStep: '9. JOB SHIPPED', shippedAt: '2026-10-20T10:00:00Z' }), O('WO-H', { delv: true, delVeh: 'VOLVO', delDay: 'Thu', delWk: '2026-10-19' })];
    const S = F.makeServer(row);
    F.seedList(S, 'LI', { wos: ['WO-I'], name: 'House LI', lines: [['saw', 'Side', '2', 720, 560, 'MFC Walnut', '', '', { status: 'waiting', status_at: '2026-10-20T09:00:00.000Z', status_by: 'Op' }], ['fit', 'Hinge', '8', null, null, 'Blum hinge', '', '', { status: 'waiting', status_at: '2026-10-20T09:00:00.000Z', status_by: 'Op' }]] });
    F.seedList(S, 'LH', { wos: ['WO-H'], name: 'House LH', lines: [['saw', 'Top', '1', 1200, 560, 'MFC White', '', '']] });
    const saw = await F.dev(browser, S, 'saw'), st = await F.dev(browser, S, 'stores'), off = await F.dev(browser, S, 'office'), dash = await F.dev(browser, S, 'dash');
    const why = await saw.page.evaluate(() => { const l = lists().find(x => x.id === 'LI'); return { fin: listFinished(l), loaded: LST.full.has('LI'), follow: listFollow(l), why: listBenchWhy(l, 'saw') }; });
    info('fresh saw screen: list LI (job shipped, 1 saw + 1 stores line WAITING)', JSON.stringify(why));
    const sw = await saw.page.evaluate(async () => { wlShowHold = true; render(); await new Promise(r => setTimeout(r, 100)); return { tab: document.getElementById('wl-tab-hold').innerText, t: document.getElementById('app').innerText }; });
    rec('v2 fresh saw: the shipped list\'s waiting line is on ⏸ WAITING ("items to follow", F3)', /House LI|MFC Walnut/.test(sw.t), sw.tab + ' · ' + sw.t.slice(0, 300));
    const stw = await st.page.evaluate(async () => { wlShowHold = true; render(); await new Promise(r => setTimeout(r, 100)); return document.getElementById('app').innerText; });
    rec('v2 fresh stores: the shipped list\'s waiting line is on ⏸ WAITING (F3)', /House LI|Blum hinge/.test(stw), stw.slice(0, 300));
    const sh = await off.page.evaluate(async () => { showTab('h'); render(); await new Promise(r => setTimeout(r, 100)); const c = [...document.querySelectorAll('.sh-card')].find(c => c.innerText.includes('WO-I')); return c ? c.innerText : 'no card'; });
    rec('v2 fresh office: Shipped card of WO-I says "⚠ 2 waiting" (F3)', /⚠ 2 waiting/.test(sh), sh.slice(0, 200));
    const dt = await dash.page.evaluate(() => document.getElementById('app').innerText);
    const tile = +((dt.match(/(\d+)\s*WAITING ON MATERIAL/) || [])[1] || -1);
    rec('v2 fresh Management: WAITING ON MATERIAL tile counts the 2 items-to-follow rows', tile >= 2, 'tile ' + tile);
    // after the 2-minute poll — still not loaded?
    await saw.page.evaluate(async () => { await lsPoll(); render(); });
    const after = await saw.page.evaluate(() => ({ loaded: LST.full.has('LI'), why: listBenchWhy(lists().find(x => x.id === 'LI'), 'saw') }));
    info('after a poll on the saw', JSON.stringify(after));
    // somebody opens the list on the office PC → lines load → then?
    await off.page.evaluate(async () => { await lsLines(['LI']); render(); });
    const offW = await off.page.evaluate(() => ({ why: listBenchWhy(lists().find(x => x.id === 'LI'), 'saw'), holds: allHolds(['saw', 'fit'], 'hold', true).length }));
    info('office after the list\'s lines are loaded (opened): bench why / bench holds', JSON.stringify(offW));
    rec('no page errors', !(S.errors || []).length, (S.errors || []).join(' | '));
    for (const t of [saw, st, off, dash]) await t.close();
  } catch (e) { rec('test crashed', false, e.stack); }
  await browser.close();
  const f = res.filter(x => !x).length; console.log(`\n${res.length - f}/${res.length} passed`); process.exit(f ? 1 : 0);
})();
