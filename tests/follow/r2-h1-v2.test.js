// Tester round 2 — H1 (Coder 26223b1): list store v2 loads a FINISHED list (every job shipped) at start-up when it still has a line
// WAITING (or released, not done) — F3 "items to follow" end to end on FRESH screens: saw / stores / office / Management; release →
// TO DO (released rows only); print "ITEMS TO FOLLOW, these rows only"; tick → saw done while stores still following; drop-off;
// a hold made on the office PC on a finished list the saw never loaded arrives through the saw's poll; an ARCHIVED or TEMPLATE list
// with a stale waiting line is neither loaded nor counted; a list that stops being finished (Back to board / F4 reversal) loads on
// the next poll; loading writes nothing. Oracle: the same screen after loading EVERY list's lines must show the same.
// Fake Supabase only (tests/stage3/fix3.js). Run: node tests/follow/r2-h1-v2.test.js
const F = require('../stage3/fix3.js');
const { H, D } = F;
const res = []; const rec = (n, ok, d) => { res.push(ok); console.log((ok ? 'PASS ' : 'FAIL ') + n + (d ? '  -> ' + String(d).replace(/\s+/g, ' ').slice(0, 600) : '')); };
const info = (n, d) => console.log('INFO ' + n + (d ? '  -> ' + String(d).replace(/\s+/g, ' ').slice(0, 700) : ''));
const S9 = '9. JOB SHIPPED';
const O = (wo, x) => H.order(Object.assign({ wo, customer: 'Aderrig Homes', dueDate: '2026-10-22', origDueDate: '2026-10-22', step: '6. JOB CUT COMPLETE' }, x || {}));
const SHP = x => Object.assign({ step: S9, cienStep: S9, shippedAt: '2026-10-20T10:00:00Z', shippedStep: S9 }, x || {});
const WAIT = { status: 'waiting', status_at: '2026-10-20T09:00:00.000Z', status_by: 'Op' };
const writes = S => S.log.filter(x => /^(POST|PATCH|DELETE) \/(lists|list_lines|list_events|list_revisions|projects|project_materials|snags)\b/.test(x)).length + S.rpcCalls.length;
(async () => {
  const browser = await H.chromium.launch();
  try {
    const row = F.v2Row();
    row.orders = [O('WO-I', SHP()), O('WO-H', { delv: true, delVeh: 'VOLVO', delDay: 'Thu', delWk: '2026-10-19' }), O('WO-Z', SHP()), O('WO-F', SHP()), O('WO-A', SHP()), O('WO-T', SHP()),
      O('WO-B', SHP()), O('WO-R901', SHP()), O('WO-L5', { step: '5. WORK ORDER PROCESSED', cienStep: '5. WORK ORDER PROCESSED' }), O('WO-L7', { step: '7. ASSEMBLY COMPLETE', cienStep: '7. ASSEMBLY COMPLETE' })];
    const S = F.makeServer(row);
    const std = [['saw', 'Side', '2', 720, 560, 'MFC White', '', ''], ['saw', 'Top', '1', 1200, 560, 'MFC White', '', ''], ['fit', 'Hinge', '8', null, null, 'Blum hinge', '', ''], ['fit', 'Handle', '4', null, null, 'Blum hinge', '', '']];
    F.seedList(S, 'LI', { wos: ['WO-I'], name: 'House LI', lines: [['saw', 'Side', '2', 720, 560, 'MFC Walnut', '', '', WAIT], ['saw', 'Top', '1', 1200, 560, 'MFC Walnut', '', ''], ['fit', 'Hinge', '8', null, null, 'Blum hinge', '', '', WAIT], ['fit', 'Handle', '4', null, null, 'Blum hinge', '', '']] });
    F.seedList(S, 'LH', { wos: ['WO-H'], name: 'House LH', lines: std });
    F.seedList(S, 'LZ', { wos: ['WO-Z'], name: 'House LZ', lines: std });
    F.seedList(S, 'LF', { wos: ['WO-F'], name: 'House LF', lines: std });
    F.seedList(S, 'LA', { wos: ['WO-A'], name: 'House LA archived', lines: [['saw', 'Side', '2', 720, 560, 'MFC Archived', '', '', WAIT]], list: { archived: true } });
    F.seedList(S, 'LT', { wos: ['WO-T'], name: 'House LT template', lines: [['saw', 'Side', '2', 720, 560, 'MFC Template', '', '', WAIT]], list: { is_template: true } });
    F.seedList(S, 'LB', { wos: ['WO-B'], name: 'House LB', lines: std });
    F.seedList(S, 'LR', { wos: ['WO-R901'], name: 'House LR', lines: std });
    const w0 = writes(S);
    const saw = await F.dev(browser, S, 'saw'), st = await F.dev(browser, S, 'stores'), off = await F.dev(browser, S, 'office'), dash = await F.dev(browser, S, 'dash');
    const loaded = p => p.evaluate(() => [...LST.full].sort().join());
    info('fresh saw: lists whose lines are loaded', await loaded(saw.page));
    const ls = await loaded(saw.page);
    rec('fresh start-up loads LI (finished + waiting lines) and the live LH; not LZ / LF / LB / LR (finished, nothing waiting)', /\bLI\b/.test(ls) && /\bLH\b/.test(ls) && !/\bL[ZFBR]\b/.test(ls), ls);
    rec('fresh start-up never loads the ARCHIVED (LA) or TEMPLATE (LT) list with a stale waiting line', !/\bLA\b|\bLT\b/.test(ls), ls);
    const scr = (p, mode) => p.evaluate(async mode => { const d = document.getElementById('app'); const pg = async tab => { wlShowDone = tab === 'done'; wlShowHold = tab === 'hold'; wlShowUpcoming = true; renderWorkList(d, mode); await new Promise(r => setTimeout(r, 20)); const t = d.innerText; return t; };
      const o = { hold: await pg('hold'), holdTab: (document.getElementById('wl-tab-hold') || {}).innerText || '', todo: await pg('todo'), done: await pg('done') }; wlShowDone = wlShowHold = false; render(); return o; }, mode);
    const s1 = await scr(saw.page, 'saw'), f1 = await scr(st.page, 'fit');
    rec('fresh saw ⏸ WAITING shows LI (MFC Walnut Side) — items to follow', /House LI/.test(s1.hold) && /MFC Walnut/.test(s1.hold), s1.holdTab + ' · ' + s1.hold.slice(0, 300));
    rec('fresh saw: LI not on TO DO while only waiting', !/House LI/.test(s1.todo), s1.todo.slice(0, 300));
    rec('fresh stores ⏸ WAITING shows LI (Hinge)', /House LI/.test(f1.hold) && /Hinge/.test(f1.hold), f1.hold.slice(0, 300));
    rec('no screen shows the archived / template list (LA / LT) or their materials', ![s1.hold, s1.todo, f1.hold, f1.todo].some(t => /House LA|House LT|MFC Archived|MFC Template/.test(t)), '');
    const card = await off.page.evaluate(async () => { showTab('h'); render(); await new Promise(r => setTimeout(r, 80)); const c = wo => { const x = [...document.querySelectorAll('.sh-card')].find(c => c.innerText.includes(wo)); return x ? (x.innerText.match(/⚠ \d+ waiting/) || ['none'])[0] : 'no card'; }; return { I: c('WO-I'), A: c('WO-A'), T: c('WO-T'), Z: c('WO-Z') }; });
    rec('fresh office Shipped card: WO-I "⚠ 2 waiting"; WO-A / WO-T (archived / template lists) and WO-Z no warning', card.I === '⚠ 2 waiting' && !/⚠/.test(card.A + card.T + card.Z), JSON.stringify(card));
    const tile = async p => p.evaluate(() => { const d = document.createElement('div'); renderDash(d); const t = d.innerText; const g = re => +((t.match(re) || [])[1] ?? -1); return { wait: g(/(\d+)\s*WAITING ON MATERIAL/), cut: g(/(\d+)\s*CUTTING LISTS OPEN/), fit: g(/(\d+)\s*FITTINGS TO PICK/) }; });
    const t1 = await tile(dash.page);
    rec('fresh Management WAITING ON MATERIAL = 2 (LI saw + stores) — archived / template not counted', t1.wait === 2, JSON.stringify(t1));
    // oracle: load every list's lines on the office page → the same counts
    const orc = await off.page.evaluate(async () => { const a = [allHolds(['saw', 'fit'], 'hold', true).length, allHolds(['saw', 'fit'], 'hold').length]; await lsLines([...LST.l.keys()]); const b = [allHolds(['saw', 'fit'], 'hold', true).length, allHolds(['saw', 'fit'], 'hold').length]; return { a, b, wl: workLists('saw').map(l => l.id).sort().join() }; });
    rec('oracle: after loading EVERY list, the bench / office hold counts are unchanged (start-up missed nothing)', JSON.stringify(orc.a) === JSON.stringify(orc.b), JSON.stringify(orc));
    const t1b = await off.page.evaluate(() => { const d = document.createElement('div'); renderDash(d); return +((d.innerText.match(/(\d+)\s*WAITING ON MATERIAL/) || [])[1] ?? -1); });
    rec('oracle: archived / template lists still not counted once their lines ARE loaded (tile 2)', t1b === 2, 'tile ' + t1b);
    rec('loading on four fresh screens wrote nothing to the list tables (no POST / PATCH / rpc)', writes(S) === w0, (writes(S) - w0) + ' writes: ' + S.log.filter(x => !/^GET /.test(x)).slice(0, 5).join(' | '));
    info('planner-record saves while opening four screens (not list writes)', S.patches.length + ' · keys ' + JSON.stringify(S.patches.map(b => Object.keys(b).join('+'))).slice(0, 300));

    // ---- release on the saw (real click on Release all for MFC Walnut)
    await saw.page.evaluate(() => { wlShowHold = true; wlShowDone = false; render(); });
    const relg = await saw.page.evaluate(() => [...document.querySelectorAll('[data-relg]')].map(b => b.dataset.relg));
    await saw.page.evaluate(() => { const b = [...document.querySelectorAll('[data-relg]')].find(b => /Walnut/i.test(b.dataset.relg)); if (b) b.click(); });
    if (await saw.page.$('#pick-other')) { await saw.page.fill('#pick-other', 'Op'); await saw.page.click('#pick-ok'); }
    await saw.page.waitForTimeout(300); await F.send(saw.page); await saw.page.waitForTimeout(300);
    const s2 = await scr(saw.page, 'saw');
    const tk = await saw.page.evaluate(() => { const l = lists().find(x => x.id === 'LI'); return { todo: listOnTodo(l, 'saw'), tick: tickableRows(l, 'saw').map(r => r.item || r.part) }; });
    rec('release (Walnut) → LI on saw TO DO with "📦 job shipped — items to follow"', tk.todo && /House LI/.test(s2.todo) && /items to follow/.test(s2.todo), JSON.stringify(relg) + ' ' + JSON.stringify(tk) + ' ' + s2.todo.slice(0, 300));
    rec('only the released row is tickable (Side — not Top)', JSON.stringify(tk.tick) === '["Side"]', JSON.stringify(tk.tick));
    const pr = await saw.page.evaluate(() => { window.__opened = []; printWorkList('saw', 7); return window.__opened.slice(-1)[0] || ''; });
    const prLI = (pr.match(/House LI[\s\S]*?(?=House L[A-Z]|$)/) || [''])[0];
    rec('saw print: LI with "ITEMS TO FOLLOW, these rows only", Side only', /ITEMS TO FOLLOW, these rows only/.test(pr) && /Side/.test(prLI) && !/>Top</.test(prLI), prLI.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').slice(0, 300));
    await dash.page.evaluate(async () => { await lsPoll(); }); const t2 = await tile(dash.page);
    info('Management after release (dash polled)', JSON.stringify(t2));
    rec('Management after release: waiting 1 (stores Hinge), cutting lists open counts the released LI (>= 1)', t2.wait === 1 && t2.cut >= 1, JSON.stringify(t2));
    // ---- tick the released row on the saw
    const tap = await F.tapRow(saw.page, 'data-tick', 'LI:1');
    if (tap !== 'ok') await saw.page.evaluate(() => { const l = lists().find(x => x.id === 'LI'); const k = rowKey(listRows(l)[0]); setRowTick(l, k, 'saw', 'Op', true); render(); });
    await F.send(saw.page); await saw.page.waitForTimeout(300);
    await saw.page.evaluate(async () => { await lsPoll(); render(); });
    const s3 = await scr(saw.page, 'saw');
    await st.page.evaluate(async () => { await lsPoll(); render(); }); const f3 = await scr(st.page, 'fit');
    const why3 = await saw.page.evaluate(() => { const l = lists().find(x => x.id === 'LI'); return { saw: listBenchWhy(l, 'saw'), fit: listBenchWhy(l, 'fit') }; });
    rec('tick the released Side → LI leaves the saw (TO DO + WAITING); stores still WAITING on Hinge', !/House LI/.test(s3.todo) && !/House LI/.test(s3.hold) && /House LI/.test(f3.hold) && why3.saw !== 'follow' && why3.fit === 'follow', 'tap ' + tap + ' ' + JSON.stringify(why3) + ' line ' + JSON.stringify(D.find(S.db, 'list_lines', 'LI:1')));
    // ---- release + pick the stores row → drop off everywhere
    await st.page.evaluate(() => { wlShowHold = true; render(); const b = [...document.querySelectorAll('[data-relg]')][0]; if (b) b.click(); });
    if (await st.page.$('#pick-other')) { await st.page.fill('#pick-other', 'Op'); await st.page.click('#pick-ok'); }
    await st.page.waitForTimeout(300); await F.send(st.page);
    await st.page.evaluate(() => { const l = lists().find(x => x.id === 'LI'); const r = listRows(l).find(r => (r.item || r.part) === 'Hinge'); setRowTick(l, rowKey(r), 'fit', 'Op', true); render(); });
    await F.send(st.page); await st.page.waitForTimeout(300);
    for (const t of [saw, st, off, dash]) await t.page.evaluate(async () => { await lsPoll(); render(); });
    const f4 = await scr(st.page, 'fit'), s4 = await scr(saw.page, 'saw'), t4 = await tile(dash.page);
    const card4 = await off.page.evaluate(async () => { showTab('h'); render(); const x = [...document.querySelectorAll('.sh-card')].find(c => c.innerText.includes('WO-I')); return x ? (x.innerText.match(/⚠ \d+ waiting/) || ['none'])[0] : 'no card'; });
    rec('everything done → LI off saw and stores (all tabs except DONE), card "none", tile 0', ![f4.todo, f4.hold, s4.todo, s4.hold].some(t => /House LI/.test(t)) && card4 === 'none' && t4.wait === 0, JSON.stringify({ card4, t4, l3: D.find(S.db, 'list_lines', 'LI:3') && D.find(S.db, 'list_lines', 'LI:3').status }));

    // ---- a hold made on the office PC on a finished list (LF) the saw never loaded → arrives through the saw's poll
    await off.page.evaluate(async () => { await lsLines(['LF']); const l = lists().find(x => x.id === 'LF'); holdRows(l, [rowKey(listRows(l)[0])], 'saw', 'Ann'); render(); });
    await F.send(off.page); await off.page.waitForTimeout(300);
    info('LF line 1 in the database after the office hold', JSON.stringify((({ status, updated_at }) => ({ status, updated_at }))(D.find(S.db, 'list_lines', 'LF:1'))));
    const before = await saw.page.evaluate(() => LST.full.has('LF'));
    const nGet0 = S.log.length;
    await saw.page.evaluate(async () => { await lsPoll(); render(); });
    const pollReq = S.log.slice(nGet0);
    const s5 = await scr(saw.page, 'saw');
    rec('office hold on a finished, never-loaded list → saw poll loads LF and shows it on ⏸ WAITING', !before && (await saw.page.evaluate(() => LST.full.has('LF'))) && /House LF/.test(s5.hold), JSON.stringify(pollReq).slice(0, 400));
    await dash.page.evaluate(async () => { await lsPoll(); }); const t5 = await tile(dash.page);
    rec('…and Management (after its poll) counts it (1)', t5.wait === 1, JSON.stringify(t5));
    // ---- a stale waiting line put on an ARCHIVED list by "someone" (database touched directly) → poll must not load / count it
    D.update(S.db, 'list_lines', D.find(S.db, 'list_lines', 'LA:1'), { note: 'touched' });
    await saw.page.evaluate(async () => { await lsPoll(); render(); });
    rec('a changed waiting line of an ARCHIVED list arriving in the poll is not loaded / not counted', !(await saw.page.evaluate(() => LST.full.has('LA'))) && !/MFC Archived/.test((await scr(saw.page, 'saw')).hold), '');
    // ---- list stops being finished: Back to board (LB) and an F4 reversal import (LR) on the office → saw loads them on the next poll
    await off.page.evaluate(() => { shipBackApply(DB.orders.find(o => o.wo === 'WO-B'), 'Ann'); sched(); render(); }); await off.page.waitForTimeout(2500);
    await saw.page.evaluate(async () => { await loadDB(); await lsPoll(); render(); });
    const lb = await saw.page.evaluate(() => ({ full: LST.full.has('LB'), why: listBenchWhy(lists().find(x => x.id === 'LB'), 'saw'), shipped: !!DB.orders.find(o => o.wo === 'WO-B').shippedAt }));
    rec('Back to board on the office → saw (reload + poll) loads LB\'s lines (no longer finished)', lb.full && !lb.shipped, JSON.stringify(lb));
    const XD = iso => (Date.UTC(+iso.slice(0, 4), +iso.slice(5, 7) - 1, +iso.slice(8, 10)) - Date.UTC(1899, 11, 30)) / 86400000;
    const rw = (wo, stp) => [wo, 'Kitchen ' + wo, 'Aderrig Homes', XD('2026-10-22'), stp, 1000];
    const r = await H.importAoa(off.page, [['WO # ', 'Title ', 'Customer ', 'Due Date ', 'Step ', 'Sub-Total '], rw('WO-R901', '7. ASSEMBLY COMPLETE'), rw('WO-L5', '5. WORK ORDER PROCESSED'), rw('WO-L7', '7. ASSEMBLY COMPLETE'), rw('WO-N903', '6. JOB CUT COMPLETE')]);
    info('F4 import preview reversed', JSON.stringify((r.plan.reversed || []).map(x => x.wo)) + ' ' + String(r.iprev || '').slice(0, 500));
    await off.page.evaluate(() => { window.confirm = () => true; document.getElementById('imp-apply').click(); });
    if (await off.page.$('#pick-other')) { await off.page.fill('#pick-other', 'Ann'); await off.page.click('#pick-ok'); }
    await off.page.waitForTimeout(2500);
    await saw.page.evaluate(async () => { await loadDB(); await lsPoll(); render(); });
    const lr = await saw.page.evaluate(() => ({ full: LST.full.has('LR'), shipped: !!DB.orders.find(o => o.wo === 'WO-R901').shippedAt }));
    rec('F4 reversal import on the office → saw (reload + poll) loads LR\'s lines', lr.full && !lr.shipped, JSON.stringify(lr));
    rec('no list row / line was written by any of the loads (only the hold / release / tick rpcs)', !S.log.some(x => /^(POST|PATCH) \/(lists|list_lines)\b/.test(x)), S.log.filter(x => /^(POST|PATCH)/.test(x)).slice(0, 5).join(' | '));
    rec('no page errors', !(S.errors || []).length, (S.errors || []).join(' | ').slice(0, 400));
    for (const t of [saw, st, off, dash]) await t.close();
  } catch (e) { rec('test crashed', false, e.stack); }
  await browser.close();
  const f = res.filter(x => !x).length; console.log(`\n${res.length - f}/${res.length} passed`); process.exit(f ? 1 : 0);
})();
