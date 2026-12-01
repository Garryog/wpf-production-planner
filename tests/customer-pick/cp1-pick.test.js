// Customer pick (Garry 30 Nov, answers 1 Dec): "when creating a new Planner work order, you must only be able to select existing
// customers" — board ＋ New Work Order, list window ＋ New P-number (both editors), Deliveries ＋ Add Job, Admin ✎ customer correction.
// Checks: the list (projects + Cienapps job customers, variants folded in), cannot type, Create without a pick refused, search finds
// variants, saved customer + pid, the job is under its project on Cutting Lists, a tampered pick refused, Android width,
// existing P-numbers and hand jobs untouched, lists switched OFF. Fake Supabase only. Run: node tests/customer-pick/cp1-pick.test.js
const C = require('./fixc.js');
const { H, rec, sleep, finish, dlg, search, tap, click } = C;
const catchToasts = p => p.evaluate(() => { window.__t = []; const t0 = window.toast; window.toast = (m, s) => { window.__t.push(String(m)); return t0(m, s); }; });
const lastToast = p => p.evaluate(() => (window.__t || []).slice(-1)[0] || '');
const pjobs = p => p.evaluate(() => DB.orders.filter(o => /^P-\d+$/.test(o.wo)).map(o => ({ wo: o.wo, customer: o.customer, pid: o.pid || '', title: o.title })));
const closeAll = p => p.evaluate(() => document.querySelectorAll('.pod-ovl').forEach(x => x.remove()));
(async () => {
  const browser = await H.chromium.launch();
  try {
    const S = C.makeServer();
    const t = await C.dev(browser, S, 'office'), p = t.page;
    await catchToasts(p);
    // ---------- 1. the list and custKnown
    const L = await p.evaluate(() => custPickList());
    const by = n => L.find(e => e.name === n) || {};
    rec('list: Aderrig (pid P1, customer Aderrig Homes) with the Cienapps spelling "ADERRIG HOMES LTD" folded in', by('Aderrig').pid === 'P1' && by('Aderrig').cust === 'Aderrig Homes' && by('Aderrig').vars.includes('ADERRIG HOMES LTD') && !L.some(e => e.name === 'ADERRIG HOMES LTD'), JSON.stringify(L));
    rec('list: "Parkside Ph 2" is folded into project "Parkside Phase 2" (Ph 2 = Phase 2)', by('Parkside Phase 2').pid === 'P3' && by('Parkside Phase 2').vars.includes('Parkside Ph 2') && !L.some(e => e.name === 'Parkside Ph 2'));
    rec('list: a Cienapps customer with no project is its own entry (no pid)', by('Zed Builders').cust === 'Zed Builders' && by('Zed Builders').pid === '');
    rec('list: a SHIPPED job\'s customer is still offered', !!by('Old Shipped Co').cust);
    rec('list: a P-number\'s typed customer and a hand job\'s customer are NOT offered', !L.some(e => [e.name, e.cust, ...e.vars].some(n => /Typed Junk|Hand Typed/.test(n))));
    rec('list: Lucan (project with no jobs of its own) offered', by('Lucan').pid === 'P2');
    const K = await p.evaluate(() => ['Parkside Phase 2', 'PARKSIDE PH2', 'parkside ph 2', 'Aderrig homes ltd', '  zed   BUILDERS ', 'Aderrig Homes', 'Lucan', 'Typed Junk', 'Hand Typed', '', 'Brand New Ltd', 'Parkside Phase 3'].map(c => custKnown(c)));
    rec('custKnown: Phase 2 / PH2 / Ph 2, LTD variant, spaces and case → known', K.slice(0, 7).every(Boolean), JSON.stringify(K));
    rec('custKnown: P-number / hand-job customers, blank, a brand-new name, another phase → NOT known', K.slice(7).every(x => !x), JSON.stringify(K));

    // ---------- 2. Capacity Board ＋ New Work Order
    await p.evaluate(() => { showTab('b'); }); await sleep(200);
    await click(p, '#btn-pwo');
    const f0 = await p.evaluate(() => { const b = document.getElementById('pwo-cust'); return { tag: b.tagName, inp: !!document.querySelector('#pwo-form input#pwo-cust, #pwo-form [list]'), txt: b.textContent }; });
    rec('board: the Customer is a BUTTON "Pick customer ▾" — nothing to type into', f0.tag === 'BUTTON' && !f0.inp && /Pick customer/.test(f0.txt), JSON.stringify(f0));
    await p.evaluate(() => { document.getElementById('pwo-title').value = 'REPLACEMENT DOORS HSE 12'; document.getElementById('pwo-due').value = '2026-12-12'; });
    const n0 = (await pjobs(p)).length;
    await click(p, '#pwo-add');
    rec('board: Create without a customer → refused, told to pick (no job made)', (await pjobs(p)).length === n0 && /Pick the customer/.test(await lastToast(p)), await lastToast(p));
    await click(p, '#pwo-cust');
    let d = await dlg(p);
    rec('board: the picker opens — search box + rows, no datalist, the "New customer?" line', d && d.inputs.join() === 'cp-q' && !d.datalist && d.rows.length === 5 && /New customer\? It must come in on a Cienapps import or be set up on the Projects page first\./.test(d.txt), JSON.stringify(d));
    await search(p, 'ph 2'); d = await dlg(p);
    rec('board: search "ph 2" finds Parkside Phase 2 (its Cienapps spelling shown grey under it)', d.rows.length === 1 && /^Parkside Phase 2/.test(d.rows[0]) && /Parkside Ph 2/.test(d.rows[0]), JSON.stringify(d.rows));
    await search(p, 'homes ltd'); d = await dlg(p);
    rec('board: search "homes ltd" finds Aderrig through its variant', d.rows.length === 1 && /^Aderrig/.test(d.rows[0]), JSON.stringify(d.rows));
    await search(p, 'brand new'); d = await dlg(p);
    rec('board: a name nobody has → no rows, "No customer matches"; still nothing to make a new one with', d.rows.length === 0 && /No customer matches/.test(d.txt) && /New customer\?/.test(d.txt), d.txt);
    await search(p, ''); await tap(p, 'Aderrig'); await sleep(100);
    const f1 = await p.evaluate(() => { const b = document.getElementById('pwo-cust'); return { txt: b.textContent, c: b.dataset.cust, pid: b.dataset.pid, form: document.getElementById('pwo-form').style.display, title: document.getElementById('pwo-title').value, dlg: !!document.querySelector('.cp-dlg') }; });
    rec('board: picking closes the window, the button shows "Aderrig Homes", the form keeps what was typed', f1.txt === 'Aderrig Homes ▾' && f1.c === 'Aderrig Homes' && f1.pid === 'P1' && f1.form !== 'none' && f1.title === 'REPLACEMENT DOORS HSE 12' && !f1.dlg, JSON.stringify(f1));
    await click(p, '#pwo-add');
    let pj = await pjobs(p); const made = pj.find(x => x.title === 'REPLACEMENT DOORS HSE 12');
    rec('board: Create → P-number with customer "Aderrig Homes" and pid P1', made && made.customer === 'Aderrig Homes' && made.pid === 'P1' && made.wo === 'P-1002', JSON.stringify(pj));
    rec('board: the new job belongs to Aderrig (keyProj) and the Cutting Lists project filter puts it under Aderrig', await p.evaluate(w => { const o = DB.orders.find(x => x.wo === w); return keyProj(o) === 'P1' && lpfJobPid()(o) === 'P1'; }, made && made.wo));
    const onLists = async pf => { await p.evaluate(async pf => { lpfSet(pf); showTab('l'); render(); }, pf); await sleep(300);
      return p.evaluate(() => { const e = document.getElementById('lti'); return [...document.querySelectorAll('[data-ltirow]')].map(r => r.innerText).join(' ¦ ') || (e ? e.innerText : document.getElementById('app').innerText); }); };
    const lA = await onLists('P1'), lB = await onLists('P2');
    rec('Cutting Lists page, project filter Aderrig: the new P-number is under "Cutting lists to issue"; filter Lucan: it is not', lA.includes(made.wo) && !lB.includes(made.wo), lA.slice(0, 300) + ' || ' + lB.slice(0, 200));
    await p.evaluate(() => { lpfSet(''); showTab('b'); }); await sleep(200);
    // tampered button / old cached form
    await click(p, '#btn-pwo'); await sleep(50);
    if (await p.evaluate(() => document.getElementById('pwo-form').style.display === 'none')) await click(p, '#btn-pwo');
    await p.evaluate(() => { document.getElementById('pwo-title').value = 'SNEAKY'; document.getElementById('pwo-due').value = '2026-12-12'; const b = document.getElementById('pwo-cust'); b.dataset.cust = 'Brand New Ltd'; b.dataset.pid = ''; });
    await click(p, '#pwo-add');
    rec('board: a customer put on the button by hand ("Brand New Ltd") → refused with a message, no job', !(await pjobs(p)).some(x => x.title === 'SNEAKY') && /"Brand New Ltd" is not a customer the planner knows/.test(await lastToast(p)), await lastToast(p));
    await p.evaluate(() => { const b = document.getElementById('pwo-cust'); b.dataset.cust = 'Zed Builders'; b.dataset.pid = 'P2'; });
    await click(p, '#pwo-add');
    pj = await pjobs(p); const zed = pj.find(x => x.title === 'SNEAKY');
    rec('board: a job-only customer with a wrong project id put on the button → saved as "Zed Builders" with NO project', zed && zed.customer === 'Zed Builders' && zed.pid === '', JSON.stringify(zed));

    // ---------- 3. list window ＋ New P-number
    await closeAll(p);
    await p.evaluate(() => openListEditor(null, '', 'P1')); await sleep(200);
    const fillJ = (f, u, tt) => p.evaluate(({ f, u, tt }) => { const s = (id, v) => { const e = document.getElementById(id); e.value = v; e.dispatchEvent(new Event('input')); }; s('me-jf', f); s('me-ju', u); s('me-jt', tt); }, { f, u, tt });
    const optNew = () => p.evaluate(() => [...document.querySelectorAll('.me-ed #me-pid option')].some(o => o.value === '__new'));
    // (Tester cp2, 1 Dec) "＋ New project…" only with a Cienapps WO picked — without one, a hint says where new projects come from
    rec('list window: no Cienapps WO picked → "＋ New project…" NOT offered, the hint says Projects page / Cienapps import', !(await optNew()) && /Projects page/.test(await p.evaluate(() => (document.getElementById('me-newphint') || {}).innerText || '')));
    await fillJ('T50', '1', 'HOUSE TYPE Z'); await click(p, '#me-new');
    const w1 = await p.evaluate(() => ({ pw: !!document.getElementById('me-ptitle'), inp: !!document.querySelector('.me-ed input#me-pcust'), ro: (document.getElementById('me-pcustro') || {}).innerText }));
    rec('list window: P-number panel — customer shown read-only "Aderrig Homes" (the project\'s), no customer box', w1.pw && !w1.inp && w1.ro === 'Aderrig Homes', JSON.stringify(w1));
    rec('list window: "＋ New project…" NOT offered while making a new P-number', !(await optNew()));
    await p.evaluate(() => { const ov = document.querySelector('.me-ed'), s = (sel, v) => { const e = ov.querySelector(sel); e.value = v; e.dispatchEvent(new Event('input')); };
      s('[data-mr="0|item"]', 'Tap'); s('[data-mr="0|qty"]', '2'); s('#me-pdue', '2026-12-10'); ov.querySelector('#me-save').click(); }); await sleep(800);
    pj = await pjobs(p); const lw = pj.find(x => x.title === 'HOUSE TYPE Z');
    rec('list window: saved P-number has customer "Aderrig Homes" and pid P1', lw && lw.customer === 'Aderrig Homes' && lw.pid === 'P1', JSON.stringify(pj));
    await closeAll(p);
    await p.evaluate(() => openListEditor(null, '', 'P2')); await sleep(200);
    await fillJ('Q1', '1', 'KITCHEN'); await click(p, '#me-new');
    rec('list window: project Lucan → the read-only customer follows ("Lucan Homes")', await p.evaluate(() => (document.getElementById('me-pcustro') || {}).innerText) === 'Lucan Homes');
    await click(p, '#me-pick');
    await p.evaluate(() => { const w = document.querySelector('.me-ed #me-wo'); if (w) { w.value = 'WO-6'; w.dispatchEvent(new Event('change')); } }); await sleep(200);
    rec('list window: back to "use an existing WO", Cienapps WO-6 picked → "＋ New project…" offered (making a project from a WO\'s customer unchanged)', await optNew());
    await closeAll(p);

    // ---------- 4. Deliveries ＋ Add Job
    await p.evaluate(() => { showTab('d'); }); await sleep(250);
    const a0 = await p.evaluate(() => { const b = document.getElementById('aj-cust'); return { tag: b && b.tagName, txt: b && b.textContent }; });
    rec('Deliveries: the Customer is a "Pick customer ▾" button', a0.tag === 'BUTTON' && /Pick customer/.test(a0.txt), JSON.stringify(a0));
    const dx0 = await p.evaluate(() => (DB.delx || []).length);
    await p.evaluate(() => { document.getElementById('ajform').classList.add('open'); document.getElementById('aj-title').value = 'Remedial doors'; document.getElementById('aj-wo').value = 'REM-1'; });
    await click(p, '#aj-add');
    rec('Deliveries: Add to pool without a customer → refused, nothing added', await p.evaluate(() => (DB.delx || []).length) === dx0 && /Pick the customer/.test(await lastToast(p)), await lastToast(p));
    await click(p, '#aj-cust'); await search(p, 'lucan'); await tap(p, 'Lucan'); await sleep(80);
    await click(p, '#aj-add');
    const hj = await p.evaluate(() => (DB.delx || []).find(x => x.wo === 'REM-1'));
    rec('Deliveries: picked Lucan → hand job saved with customer "Lucan Homes" and pid P2', hj && hj.customer === 'Lucan Homes' && hj.pid === 'P2' && hj.manual, JSON.stringify(hj));
    await sleep(100);
    await p.evaluate(() => { document.getElementById('ajform').classList.add('open'); document.getElementById('aj-title').value = 'Sneaky'; document.getElementById('aj-wo').value = 'REM-2'; const b = document.getElementById('aj-cust'); b.dataset.cust = 'Hand Typed'; });
    await click(p, '#aj-add');
    rec('Deliveries: a hand job\'s old typed customer put on the button → refused', !(await p.evaluate(() => (DB.delx || []).some(x => x.wo === 'REM-2'))) && /"Hand Typed" is not a customer the planner knows/.test(await lastToast(p)), await lastToast(p));

    // ---------- 5. ✎ Job details — the Admin customer correction
    await closeAll(p);
    await p.evaluate(() => { window.__pr = []; window.prompt = m => { window.__pr.push(m); return window.__pin; }; window.__pin = '9000'; woInfoDlg('WO-3'); }); await sleep(150);
    const e0 = await p.evaluate(() => { const b = document.querySelector('#woi-dlg [data-woe="customer"]'); return { tag: b.tagName, txt: b.textContent, inputs: [...document.querySelectorAll('#woi-dlg input')].map(i => i.dataset.woe) }; });
    rec('✎ Job details: the Customer is a pick button (Floor / Unit / Title stay boxes)', e0.tag === 'BUTTON' && /Aderrig Homes/.test(e0.txt) && e0.inputs.join() === 'floor,unit,title', JSON.stringify(e0));
    await click(p, '#woi-dlg [data-woe="customer"]');
    rec('✎ Job details: the picker opens over the window', !!(await dlg(p)) && await p.evaluate(() => !!document.getElementById('woi-dlg')));
    await p.evaluate(() => { window.__pin = '1234'; }); await tap(p, 'Lucan'); await sleep(100);
    rec('✎ wrong Admin PIN → customer not changed', await p.evaluate(() => DB.orders.find(x => x.wo === 'WO-3').customer) === 'Aderrig Homes' && /Wrong PIN/.test(await lastToast(p)));
    await p.evaluate(() => { window.__pin = '9000'; }); await click(p, '#woi-dlg [data-woe="customer"]'); await tap(p, 'Lucan'); await sleep(100);
    let o3 = await p.evaluate(() => { const o = DB.orders.find(x => x.wo === 'WO-3'); return { c: o.customer, pov: o.pov && o.pov.customer && o.pov.customer.cien, pid: o.pid || '', asked: window.__pr.filter(m => /Admin PIN/.test(m)).length }; });
    rec('✎ Admin PIN → customer "Lucan Homes", Cienapps value kept for Export Changes, a Cienapps job gets no pid', o3.c === 'Lucan Homes' && o3.pov === 'Aderrig Homes' && !o3.pid && o3.asked === 2, JSON.stringify(o3));
    await click(p, '#woi-dlg [data-woundo="customer"]');
    o3 = await p.evaluate(() => { const o = DB.orders.find(x => x.wo === 'WO-3'); return { c: o.customer, pov: !!(o.pov && o.pov.customer) }; });
    rec('✎ ↺ back to the Cienapps value still works (Admin PIN)', o3.c === 'Aderrig Homes' && !o3.pov, JSON.stringify(o3));
    await closeAll(p);
    await p.evaluate(w => woInfoDlg(w), made.wo); await sleep(150);
    await click(p, '#woi-dlg [data-woe="customer"]'); await tap(p, 'Lucan'); await sleep(100);
    const op = await p.evaluate(w => { const o = DB.orders.find(x => x.wo === w); return { c: o.customer, pid: o.pid, log: (o.log || []).map(l => l.what).join(' | ') }; }, made.wo);
    rec('✎ on a P-number: customer "Lucan Homes" AND its project moves to Lucan (pid P2), logged', op.c === 'Lucan Homes' && op.pid === 'P2' && /Project changed in the planner: Aderrig → Lucan/.test(op.log), JSON.stringify(op));
    await closeAll(p);
    // tampered correction
    await p.evaluate(() => woInfoDlg('WO-3')); await sleep(150);
    await p.evaluate(() => { const b = document.querySelector('#woi-dlg [data-woe="customer"]'); custPickSet(b, { cust: 'Brand New Ltd' }); b.dispatchEvent(new Event('change')); }); await sleep(80);
    rec('✎ a customer put on the button by hand → refused, unchanged', await p.evaluate(() => DB.orders.find(x => x.wo === 'WO-3').customer) === 'Aderrig Homes' && /not a customer the planner knows/.test(await lastToast(p)));
    await closeAll(p);

    // ---------- 6. existing P-numbers and hand jobs untouched; saved to the database
    await p.evaluate(() => saveDB()); await sleep(600);
    const ord = await p.evaluate(() => { const o = DB.orders.find(x => x.wo === 'P-1001'), h = (DB.delx || []).find(x => x.wo === 'JOB-OLD'); return { o: o && [o.customer, o.pid || ''].join('|'), h: h && [h.customer, h.pid || ''].join('|') }; });
    rec('existing P-1001 ("Typed Junk") and hand job JOB-OLD ("Hand Typed") are left exactly as they were', ord.o === 'Typed Junk|' && ord.h === 'Hand Typed|', JSON.stringify(ord));
    const so = ((S.row || {}).orders || []).filter(x => /^P-\d+$/.test(x.wo)).map(x => x.wo + ':' + x.customer + ':' + (x.pid || ''));
    rec('saved to the (fake) database: the new P-numbers with customer + pid, P-1001 unchanged', ['P-1001:Typed Junk:', 'P-1002:Lucan Homes:P2', 'P-1003:Zed Builders:', 'P-1004:Aderrig Homes:P1'].every(x => so.includes(x)), JSON.stringify(so));
    const sx = (((S.row || {}).settings || {}).delx || []).map(x => x.wo + ':' + x.customer + ':' + (x.pid || ''));
    rec('saved to the (fake) database: the new hand job with customer + pid, JOB-OLD unchanged', sx.includes('REM-1:Lucan Homes:P2') && sx.includes('JOB-OLD:Hand Typed:'), JSON.stringify(sx));
    rec('no page errors', !(t.server.errors || []).length, (t.server.errors || []).join(' | '));
    await t.close();

    // ---------- 7. Android width (360 × 740)
    const S2 = C.makeServer();
    const a = await C.dev(browser, S2, 'office', { viewport: { width: 360, height: 740 } }), q = a.page;
    await q.evaluate(() => { for (let i = 0; i < 150; i++) DB.orders.push({ wo: 'WO-X' + i, customer: 'Bulk Customer ' + String(i).padStart(3, '0') + ' Very Long Name Developments Limited Ireland', title: 'K', step: '3. In production', dueDate: '2026-12-01' }); showTab('d'); });
    await sleep(250);
    await q.evaluate(() => { document.getElementById('ajform').classList.add('open'); document.getElementById('aj-cust').click(); }); await sleep(150);
    const m = await q.evaluate(() => { const o = document.querySelector('.cp-dlg'), box = o.querySelector('.pod-in').getBoundingClientRect(), rows = [...o.querySelectorAll('[data-cp]')], r0 = rows[0].getBoundingClientRect(), l = o.querySelector('#cp-l');
      return { n: rows.length, more: /…\d+ more — type more of the name/.test(o.innerText), left: box.left, right: box.right, vw: innerWidth, rowH: r0.height, rowW: r0.width, scrollX: document.documentElement.scrollWidth <= innerWidth + 1, list: l.scrollHeight > l.clientHeight, fs: getComputedStyle(o.querySelector('#cp-q')).fontSize }; });
    rec('360 px: at most 100 rows shown + "…N more — type more of the name"', m.n === 100 && m.more, JSON.stringify(m));
    rec('360 px: the window fits the screen (no sideways scroll), rows tall enough to tap (≥ 40 px), list scrolls inside', m.left >= 0 && m.right <= m.vw + 1 && m.scrollX && m.rowH >= 40 && m.list, JSON.stringify(m));
    rec('360 px: the search box is 16 px (no zoom-in on focus)', m.fs === '16px', m.fs);
    await search(q, 'bulk customer 149'); d = await dlg(q);
    rec('360 px: search narrows 155 customers to the one', d.rows.length === 1 && /Bulk Customer 149/.test(d.rows[0]), JSON.stringify(d.rows));
    await q.keyboard.press('Escape'); await sleep(80);
    rec('Esc closes the picker without picking', !(await dlg(q)) && await q.evaluate(() => document.getElementById('aj-cust').dataset.cust === ''));
    const bw = await q.evaluate(() => { const b = document.getElementById('aj-cust').getBoundingClientRect(); return { r: b.right, vw: innerWidth, h: b.height }; });
    rec('360 px: the Deliveries pick button fits on screen', bw.r <= bw.vw && bw.h > 20, JSON.stringify(bw));
    await a.close();

    // ---------- 8. lists switched OFF: job customers only; the old list editor
    const S3 = C.makeServer(C.v1Row());
    S3.db.listStore = undefined;
    const o = await C.dev(browser, S3, 'office'), r = o.page;
    await catchToasts(r);
    const L3 = await r.evaluate(() => [V2(), custPickList().map(e => e.name)]);
    rec('lists OFF: the list still has the Cienapps job customers (no projects)', L3[0] === false && L3[1].includes('Aderrig Homes') && L3[1].includes('Zed Builders') && !L3[1].includes('Typed Junk'), JSON.stringify(L3));
    await r.evaluate(() => openListEditor(null, 'WO-6')); await sleep(200);
    await click(r, '#me-new');
    const ol = await r.evaluate(() => { const b = document.getElementById('me-pcust'); return { tag: b && b.tagName, c: b && b.dataset.cust }; });
    rec('old editor (lists OFF): the new P-number\'s customer is a pick button, starting at the WO\'s customer "Lucan Homes"', ol.tag === 'BUTTON' && ol.c === 'Lucan Homes', JSON.stringify(ol));
    await r.evaluate(() => { const ov = [...document.querySelectorAll('.pod-ovl')].pop(), s = (sel, v) => { const e = ov.querySelector(sel); e.value = v; e.dispatchEvent(new Event('input')); };
      s('[data-mr="0|item"]', 'Side'); s('[data-mr="0|qty"]', '2'); s('[data-mr="0|L"]', '700'); s('#me-ptitle', 'OLD EDITOR JOB'); s('#me-pdue', '2026-12-11');
      const b = document.getElementById('me-pcust'); b.dataset.cust = 'Brand New Ltd'; ov.querySelector('#me-save').click(); }); await sleep(200);
    rec('old editor: a customer put on the button by hand → not saved, said why', !(await r.evaluate(() => DB.orders.some(x => x.title === 'OLD EDITOR JOB'))) && /not a customer the planner knows/.test(await r.evaluate(() => document.getElementById('me-err').textContent)));
    await click(r, '#me-pcust'); await tap(r, 'Zed Builders'); await sleep(80);
    await r.evaluate(() => { const ov = [...document.querySelectorAll('.pod-ovl')].find(x => x.querySelector('#me-save')); ov.querySelector('#me-save').click(); }); await sleep(300);
    const oj = await r.evaluate(() => DB.orders.find(x => x.title === 'OLD EDITOR JOB'));
    rec('old editor: picked "Zed Builders" → P-number saved with that customer', oj && oj.customer === 'Zed Builders' && /^P-\d+$/.test(oj.wo), JSON.stringify(oj && { wo: oj.wo, c: oj.customer }));
    rec('no page errors (lists OFF)', !(o.server.errors || []).length, (o.server.errors || []).join(' | '));
    await o.close();
  } catch (e) { rec('test ran to the end', false, e && e.stack); }
  await browser.close();
  finish();
})();
