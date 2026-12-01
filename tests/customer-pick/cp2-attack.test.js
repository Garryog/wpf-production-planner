// Tester attack on the customer pick (Garry 30 Nov / 1 Dec: a job made by hand takes an EXISTING customer — picked, never typed).
// Goes beyond cp1-pick: tampering, the "＋ New project…" gap, two projects for one builder, ✎ on P-numbers / Cienapps jobs,
// empty planner, projects still loading, odd names (apostrophe, &, <b>, emoji), inactive project, Export Changes, P-number
// numbering, a Cienapps import bringing a new customer in, two pickers, form redrawn under the picker. Fake Supabase only.
// A FAIL here is a finding (see the Tester report) unless listed in docs/ACCEPTED-FAILURES.md.
// Run: node tests/customer-pick/cp2-attack.test.js
const C = require('./fixc.js');
const { H, D, rec, sleep, finish, dlg, search, tap, click } = C;
const catchToasts = p => p.evaluate(() => { window.__t = []; const t0 = window.toast; window.toast = (m, s) => { window.__t.push(String(m)); return t0(m, s); }; });
const lastToast = p => p.evaluate(() => (window.__t || []).slice(-1)[0] || '');
const closeAll = p => p.evaluate(() => document.querySelectorAll('.pod-ovl').forEach(x => x.remove()));
const openBoardForm = async p => { await p.evaluate(() => { showTab('b'); }); await sleep(150);
  await p.evaluate(() => { const f = document.getElementById('pwo-form'); if (!f || f.style.display === 'none') document.getElementById('btn-pwo').click(); }); await sleep(80); };
const boardCreate = async (p, title, set) => { await openBoardForm(p);
  await p.evaluate(({ title, set }) => { document.getElementById('pwo-title').value = title; document.getElementById('pwo-due').value = '2026-12-12';
    if (set.floor) document.getElementById('pwo-floor').value = set.floor; if (set.unit) document.getElementById('pwo-unit').value = set.unit;
    const b = document.getElementById('pwo-cust'); if (set.e) custPickSet(b, set.e); if (set.raw) { b.dataset.cust = set.raw.cust; b.dataset.pid = set.raw.pid || ''; } }, { title, set });
  await click(p, '#pwo-add'); return p.evaluate(t => { const o = DB.orders.filter(x => x.title === t && /^P-\d+$/.test(x.wo)).pop(); return o ? { wo: o.wo, customer: o.customer, pid: o.pid || '' } : null; }, title); };
const entry = (p, name) => p.evaluate(n => custPickList().find(e => e.name === n) || null, name);
(async () => {
  const browser = await H.chromium.launch();
  try {
    // ================= A. the list window "＋ New project…" then "＋ New P-number" (the gap the Coder flagged)
    {
      const S = C.makeServer(); const t = await C.dev(browser, S, 'office'), p = t.page; await catchToasts(p);
      await p.evaluate(() => openListEditor(null, '', '')); await sleep(250);
      await p.evaluate(() => { window.prompt = () => 'Brand New Typed Customer Ltd'; const s = document.querySelector('.me-ed #me-pid'); s.value = '__new'; s.dispatchEvent(new Event('change')); }); await sleep(700);
      const pid = await p.evaluate(() => { const s = document.querySelector('.me-ed #me-pid'); return s && s.value; });
      await p.evaluate(() => { const s = (id, v) => { const e = document.getElementById(id); if (e) { e.value = v; e.dispatchEvent(new Event('input')); } }; s('me-jf', 'Z9'); s('me-ju', '99'); s('me-jt', 'GAP KITCHEN'); }); await click(p, '#me-new'); await sleep(150);
      const ro = await p.evaluate(() => (document.getElementById('me-pcustro') || {}).innerText);
      await p.evaluate(() => { const ov = document.querySelector('.me-ed'), s = (sel, v) => { const e = ov.querySelector(sel); if (e) { e.value = v; e.dispatchEvent(new Event('input')); } };
        s('[data-mr="0|item"]', 'Tap'); s('[data-mr="0|qty"]', '2'); s('#me-pdue', '2026-12-10'); ov.querySelector('#me-save').click(); }); await sleep(1200);
      const made = await p.evaluate(() => DB.orders.filter(o => /^P-\d+$/.test(o.wo) && o.title === 'GAP KITCHEN').map(o => o.wo + ':' + o.customer + ':' + (o.pid || '')));
      rec('GAP: list window "＋ New project…" (typed "Brand New Typed Customer Ltd") then "＋ New P-number" must NOT make a P-number for a brand-new typed customer',
        !made.length, 'project picked=' + pid + ' read-only customer=' + ro + ' made=' + JSON.stringify(made));
      await t.close();
    }
    // ================= B. two projects for ONE builder (Lucan P2 + "Lucan Ph 2" P4, both customer "Lucan Homes")
    {
      const S = C.makeServer(); D.insert(S.db, 'projects', { id: 'P4', name: 'Lucan Ph 2', customer: 'Lucan Homes', cien_names: [] });
      const t = await C.dev(browser, S, 'office'), p = t.page; await catchToasts(p);
      const L = await p.evaluate(() => custPickList().filter(e => /lucan/i.test([e.name, e.cust, ...e.vars].join(' '))).map(e => e.name + '|' + e.pid + '|' + e.cust));
      rec('two projects, one builder: both projects offered', L.some(x => x.startsWith('Lucan|P2')) && L.some(x => x.startsWith('Lucan Ph 2|P4')), JSON.stringify(L));
      const hasJobOnly = L.some(x => /\|\|/.test(x));
      // the Cienapps job WO-6 "Lucan Homes" fits both projects equally (projForCust: never guessed) — if it shows as its own entry, picking it must not guess a project
      if (hasJobOnly) {
        const j = await boardCreate(p, 'AMBIG PICK', { e: await p.evaluate(() => custPickList().find(e => e.name === 'Lucan Homes' && !e.pid)) });
        rec('two projects, one builder: picking the plain "Lucan Homes" entry (no project) must NOT silently link the job to project Lucan (never guessed)', j && !j.pid, JSON.stringify(j));
      } else rec('two projects, one builder: (no plain "Lucan Homes" entry — skipped)', true);
      const j4 = await boardCreate(p, 'PH2 PICK', { e: await entry(p, 'Lucan Ph 2') });
      rec('two projects, one builder: picking "Lucan Ph 2" on the board → pid P4', j4 && j4.pid === 'P4' && j4.customer === 'Lucan Homes', JSON.stringify(j4));
      // tamper: real customer, pid of the OTHER project with the same customer → that is a legitimate pick of the other project
      const j5 = await boardCreate(p, 'TAMPER SAMECUST', { raw: { cust: 'Lucan Homes', pid: 'P4' } });
      rec('tamper: "Lucan Homes" + pid P4 → P4 (a real project of that customer)', j5 && j5.pid === 'P4', JSON.stringify(j5));
      const j6 = await boardCreate(p, 'TAMPER WRONGPID', { raw: { cust: 'Aderrig Homes', pid: 'P4' } });
      rec('tamper: "Aderrig Homes" + pid P4 (Lucan Ph 2) → saved under Aderrig P1, not P4', j6 && j6.pid === 'P1' && j6.customer === 'Aderrig Homes', JSON.stringify(j6));
      const j7 = await boardCreate(p, 'TAMPER GHOSTPID', { raw: { cust: 'Aderrig Homes', pid: 'P999' } });
      rec('tamper: "Aderrig Homes" + a project id that does not exist → P1', j7 && j7.pid === 'P1', JSON.stringify(j7));
      // ✎ on a CIENAPPS job: pick "Lucan Ph 2" → the job must end up in project Lucan Ph 2 (or the pick refused) — not in NO project
      await closeAll(p);
      await p.evaluate(() => { window.prompt = () => '9000'; window.confirm = () => true; woInfoDlg('WO-3'); }); await sleep(150);
      await click(p, '#woi-dlg [data-woe="customer"]'); await tap(p, 'Lucan Ph 2'); await sleep(150);
      const w3 = await p.evaluate(() => { const o = DB.orders.find(x => x.wo === 'WO-3'); return { c: o.customer, pid: o.pid || '', kp: keyProj(o) }; });
      rec('✎ Cienapps job WO-3 → picked project "Lucan Ph 2": the job must belong to Lucan Ph 2 afterwards (not lose its project)', w3.kp === 'P4', JSON.stringify(w3));
      await closeAll(p); await t.close();
    }
    // ================= C. ✎ on a P-number: pick a customer with NO project; pid change → same-house / twin checks
    {
      const S = C.makeServer(); const t = await C.dev(browser, S, 'office'), p = t.page; await catchToasts(p);
      const pn = await boardCreate(p, 'TYPE A KITCHEN', { e: await entry(p, 'Aderrig'), floor: 'A1', unit: '4' });
      rec('set-up: P-number for Aderrig (Floor A1 Unit 4 TYPE A KITCHEN)', pn && pn.pid === 'P1', JSON.stringify(pn));
      await p.evaluate(() => { window.prompt = () => '9000'; window.confirm = () => true; });
      await p.evaluate(w => woInfoDlg(w), pn.wo); await sleep(150);
      await click(p, '#woi-dlg [data-woe="customer"]'); await tap(p, 'Zed Builders'); await sleep(150);
      const z = await p.evaluate(w => { const o = DB.orders.find(x => x.wo === w); return { c: o.customer, pid: o.pid || '', kp: keyProj(o), pname: lsProjName(keyProj(o)) }; }, pn.wo);
      rec('✎ P-number → "Zed Builders" (a customer with NO project): it must not stay linked to project Aderrig', z.c === 'Zed Builders' ? z.kp !== 'P1' : true, JSON.stringify(z));
      await closeAll(p);
      // move it to Lucan: it is now the same house as Cienapps WO-6 (Lucan A1 / 4 TYPE A KITCHEN)
      await p.evaluate(w => { const o = DB.orders.find(x => x.wo === w); o.customer = 'Aderrig Homes'; o.pid = 'P1'; window.__t = []; window.__cf = []; window.confirm = m => { window.__cf.push(String(m)); return true; }; woInfoDlg(w); }, pn.wo); await sleep(150);
      await click(p, '#woi-dlg [data-woe="customer"]'); await tap(p, 'Lucan'); await sleep(150);
      const mv = await p.evaluate(w => { const o = DB.orders.find(x => x.wo === w); return { pid: o.pid, dup: (pSameHouse(o) || {}).wo || '', cien: pCienFor().map(x => x.p.wo + '>' + x.w.map(y => y.wo).join(',')), said: (window.__t || []).concat(window.__cf || []).join(' | ') }; }, pn.wo);
      rec('✎ P-number moved to Lucan: the planner\'s own same-house flag finds WO-6 (P-number + Cienapps job, one house)', mv.pid === 'P2' && mv.dup === 'WO-6' && mv.cien.some(x => x.includes('WO-6')), JSON.stringify(mv));
      rec('✎ P-number moved to Lucan onto a house that already has a Cienapps job: the Admin is warned at the moment of the move', /WO-6|same house|already/i.test(mv.said), mv.said);
      await closeAll(p);
      // ✎ correction of a P-number to its own customer but a different project of nothing: unchanged → no PIN asked
      await p.evaluate(w => { window.__pr = 0; window.prompt = () => { window.__pr++; return '9000'; }; woInfoDlg(w); }, pn.wo); await sleep(120);
      await click(p, '#woi-dlg [data-woe="customer"]'); await tap(p, 'Lucan'); await sleep(120);
      rec('✎ picking the same customer + project again → nothing changed, no PIN asked', await p.evaluate(() => window.__pr) === 0);
      await closeAll(p);
      // P-number numbering unchanged: a merged P-number is never reused
      await p.evaluate(() => { DB.pMerged = (DB.pMerged || []).concat([{ wo: 'P-1003' }]); });
      const nx = await boardCreate(p, 'NUMBERING CHECK', { e: await entry(p, 'Lucan') });
      rec('P-number numbering: after P-1002 with P-1003 merged away → P-1004', nx && nx.wo === 'P-1004', JSON.stringify(nx));
      rec('no page errors (C)', !(t.server.errors || []).length, (t.server.errors || []).join(' | '));
      await t.close();
    }
    // ================= D. tampering + old cached form + redraw under the picker + two pickers
    {
      const S = C.makeServer(); const t = await C.dev(browser, S, 'office'), p = t.page; await catchToasts(p);
      const XSS = '<img src=x onerror="window.__xss=(window.__xss||0)+1">';
      const n0 = await p.evaluate(() => DB.orders.length);
      await boardCreate(p, 'XSS TAMPER', { raw: { cust: XSS } }); await sleep(100);
      rec('tamper: an HTML customer on the button → refused, nothing ran', await p.evaluate(() => DB.orders.length) === n0 && !(await p.evaluate(() => window.__xss)) && /not a customer the planner knows/.test(await lastToast(p)), await lastToast(p));
      // old cached form: a plain text box with the same id (as the old page had)
      await openBoardForm(p);
      await p.evaluate(() => { const b = document.getElementById('pwo-cust'), i = document.createElement('input'); i.id = 'pwo-cust'; i.value = 'Old Form Typed Ltd'; b.replaceWith(i);
        document.getElementById('pwo-title').value = 'OLD FORM'; document.getElementById('pwo-due').value = '2026-12-12'; });
      await click(p, '#pwo-add');
      rec('old cached form (a typed box instead of the pick button) → refused, no job', !(await p.evaluate(() => DB.orders.some(o => o.title === 'OLD FORM'))), await lastToast(p));
      await p.evaluate(() => { render(); }); await sleep(150);
      // board redrawn while the picker is open (another PC saved meanwhile)
      await openBoardForm(p);
      await p.evaluate(() => { document.getElementById('pwo-title').value = 'REDRAWN'; document.getElementById('pwo-cust').click(); }); await sleep(100);
      await p.evaluate(() => render()); await sleep(150);
      const tp = await tap(p, 'Lucan'); await sleep(100);
      const rd = await p.evaluate(() => { const b = document.getElementById('pwo-cust'), f = document.getElementById('pwo-form'); return { cust: b && b.dataset.cust, shown: f && f.style.display !== 'none', title: (document.getElementById('pwo-title') || {}).value }; });
      rec('board redrawn while the picker is open, then a pick → the pick reaches the form on screen (not lost)', rd.cust === 'Lucan Homes' || !rd.shown, tp + ' ' + JSON.stringify(rd));
      await closeAll(p);
      // two pickers open (double tap on a slow phone)
      await openBoardForm(p);
      await p.evaluate(() => { const b = document.getElementById('pwo-cust'); b.click(); b.click(); }); await sleep(100);
      const n2 = await p.evaluate(() => document.querySelectorAll('.cp-dlg').length);
      await p.keyboard.press('Escape'); await sleep(80);
      const n3 = await p.evaluate(() => document.querySelectorAll('.cp-dlg').length);
      await p.keyboard.press('Escape'); await sleep(80);
      rec('two pickers: a double tap opens at most one picker (or Esc closes them one by one)', n2 <= 1 || n3 === n2 - 1, 'open=' + n2 + ' afterEsc=' + n3);
      await closeAll(p);
      // Deliveries tamper with a wrong pid
      await p.evaluate(() => { showTab('d'); }); await sleep(200);
      await p.evaluate(() => { document.getElementById('ajform').classList.add('open'); document.getElementById('aj-title').value = 'Tamper pid'; document.getElementById('aj-wo').value = 'TP-1'; const b = document.getElementById('aj-cust'); b.dataset.cust = 'Aderrig Homes'; b.dataset.pid = 'P2'; });
      await click(p, '#aj-add');
      const tj = await p.evaluate(() => (DB.delx || []).find(x => x.wo === 'TP-1'));
      rec('Deliveries tamper: "Aderrig Homes" + Lucan\'s pid → saved under Aderrig P1', tj && tj.pid === 'P1' && tj.customer === 'Aderrig Homes', JSON.stringify(tj));
      rec('no page errors (D)', !(t.server.errors || []).length, (t.server.errors || []).join(' | '));
      await t.close();
    }
    // ================= E. odd names: apostrophe, &, <b>, emoji; inactive project; Export Changes
    {
      const r = C.row();
      r.orders.push(H.order({ wo: 'WO-30', customer: "O'Grady & Sons", floor: '1', unit: '1', title: 'KITCHEN', dueDate: '2026-12-18', origDueDate: '2026-12-18' }),
        H.order({ wo: 'WO-31', customer: '<b>Bold</b> Builders', floor: '1', unit: '2', title: 'KITCHEN', dueDate: '2026-12-18', origDueDate: '2026-12-18' }),
        H.order({ wo: 'WO-32', customer: 'Café 🏠 Homes', floor: '1', unit: '3', title: 'KITCHEN', dueDate: '2026-12-18', origDueDate: '2026-12-18' }),
        H.order({ wo: 'WO-33', customer: '🏠🏠', floor: '1', unit: '4', title: 'KITCHEN', dueDate: '2026-12-18', origDueDate: '2026-12-18' }),
        H.order({ wo: 'WO-34', customer: 'Old Site Builders', floor: '1', unit: '5', title: 'KITCHEN', dueDate: '2026-12-18', origDueDate: '2026-12-18' }));
      const S = C.makeServer(r); D.insert(S.db, 'projects', { id: 'P6', name: 'Old Site', customer: 'Old Site Builders', cien_names: ['Old Site Builders'], active: false });
      const t = await C.dev(browser, S, 'office'), p = t.page; await catchToasts(p);
      await openBoardForm(p); await click(p, '#pwo-cust');
      const rows = await p.evaluate(() => [...document.querySelectorAll('.cp-dlg [data-cp]')].map(b => ({ name: b.querySelector('b').textContent, extraB: b.querySelectorAll('b').length })));
      rec('names: "<b>Bold</b> Builders" shown as text (no extra bold element made)', rows.some(x => x.name === '<b>Bold</b> Builders' && x.extraB === 1), JSON.stringify(rows.map(x => x.name)));
      await search(p, "o'grady"); let d = await dlg(p);
      const s1 = d.rows.length; await search(p, 'ogrady'); const s2 = (await dlg(p)).rows.length; await search(p, 'o grady and sons'); const s3 = (await dlg(p)).rows.length;
      rec('names: search "o\'grady" and "o grady and sons" find O\'Grady & Sons', s1 === 1 && s3 === 1, [s1, s2, s3].join());
      await search(p, 'café'); const s4 = (await dlg(p)).rows.length; await search(p, 'cafe'); const s5 = (await dlg(p)).rows.length;
      rec('names: "café" finds "Café 🏠 Homes"', s4 === 1, 'café=' + s4 + ' cafe=' + s5);
      await search(p, ''); d = await dlg(p);
      rec('names: a Cienapps customer written only in emoji ("🏠🏠") can still be picked', d.rows.some(x => x.includes('🏠🏠')), JSON.stringify(d.rows));
      rec('inactive project: its name "Old Site" is not offered; its builder (a Cienapps job customer) is, without a project',
        !d.rows.some(x => /^Old Site( |$)(?!Builders)/.test(x)) && (await entry(p, 'Old Site Builders') || {}).pid === '', JSON.stringify(d.rows.filter(x => /Old Site/.test(x))));
      await search(p, ''); await tap(p, "O'Grady & Sons"); await sleep(80);
      const bt = await p.evaluate(() => { const b = document.getElementById('pwo-cust'); return { t: b.textContent, c: b.dataset.cust }; });
      rec('names: picked O\'Grady & Sons shows on the button exactly', bt.t === "O'Grady & Sons ▾" && bt.c === "O'Grady & Sons", JSON.stringify(bt));
      await closeAll(p);
      const ob = await boardCreate(p, 'BOLD JOB', { e: await entry(p, '<b>Bold</b> Builders') });
      rec('names: "<b>Bold</b> Builders" saved literally on a P-number', ob && ob.customer === '<b>Bold</b> Builders', JSON.stringify(ob));
      // ✎ title attribute + Export Changes for Cienapps
      await p.evaluate(() => { window.prompt = () => '9000'; window.confirm = () => true; woInfoDlg('WO-30'); }); await sleep(150);
      const ti = await p.evaluate(() => { const b = document.querySelector('#woi-dlg [data-woe="customer"]'); return { c: b.dataset.cust, t: b.textContent }; });
      rec('✎ O\'Grady & Sons button reads correctly (apostrophe/& not broken)', ti.c === "O'Grady & Sons" && ti.t.startsWith("O'Grady & Sons"), JSON.stringify(ti));
      await click(p, '#woi-dlg [data-woe="customer"]'); await tap(p, 'Café 🏠 Homes'); await sleep(150);
      const pv = await p.evaluate(() => povList().map(x => x.o.wo + '|' + x.k + '|' + x.cien + '→' + x.now));
      rec('Export Changes "job details": WO-30 customer O\'Grady & Sons → Café 🏠 Homes listed; no P-number listed', pv.includes("WO-30|customer|O'Grady & Sons→Café 🏠 Homes") && !pv.some(x => /^P-/.test(x)), JSON.stringify(pv));
      await click(p, '#woi-dlg [data-woundo="customer"]'); await sleep(100);
      rec('↺ after a pick: back to O\'Grady & Sons, off Export Changes', await p.evaluate(() => DB.orders.find(x => x.wo === 'WO-30').customer === "O'Grady & Sons" && !povList().some(x => x.o.wo === 'WO-30')));
      await closeAll(p);
      // Esc inside the ✎ window with the picker open: closes only the picker
      await p.evaluate(() => woInfoDlg('WO-30')); await sleep(120); await click(p, '#woi-dlg [data-woe="customer"]');
      await p.keyboard.press('Escape'); await sleep(80);
      const e1 = await p.evaluate(() => ({ pick: !!document.querySelector('.cp-dlg'), woi: !!document.getElementById('woi-dlg') }));
      rec('Esc in the ✎ window with the picker open: closes the picker only, the ✎ window stays', !e1.pick && e1.woi, JSON.stringify(e1));
      // (not a finding of this branch: the ✎ window itself has never closed on Esc — lsDlg has no Esc; noted in the report)
      await closeAll(p);
      rec('no page errors (E)', !(t.server.errors || []).length, (t.server.errors || []).join(' | '));
      await t.close();
    }
    // ================= F. empty planner; projects still loading
    {
      const r = C.row(); r.orders = []; r.settings.delx = [];
      const S = C.makeServer(r); D.update(S.db, 'projects', D.find(S.db, 'projects', 'P1'), { active: false }); D.update(S.db, 'projects', D.find(S.db, 'projects', 'P2'), { active: false }); D.update(S.db, 'projects', D.find(S.db, 'projects', 'P3'), { active: false });
      const t = await C.dev(browser, S, 'office'), p = t.page; await catchToasts(p);
      await openBoardForm(p); await click(p, '#pwo-cust');
      const d = await dlg(p);
      rec('empty planner: the picker opens with "No customers yet." and the "New customer?" line', d && d.rows.length === 0 && /No customers yet/.test(d.txt) && /Cienapps import or be set up on the Projects page/.test(d.txt), d && d.txt);
      await closeAll(p);
      await p.evaluate(() => { document.getElementById('pwo-title').value = 'EMPTY'; document.getElementById('pwo-due').value = '2026-12-12'; }); await click(p, '#pwo-add');
      rec('empty planner: Create → refused with "Pick the customer"', !(await p.evaluate(() => DB.orders.length)) && /Pick the customer/.test(await lastToast(p)), await lastToast(p));
      await p.evaluate(() => showTab('d')); await sleep(200); await click(p, '#aj-cust');
      rec('empty planner: Deliveries picker opens, nothing crashes', !!(await dlg(p)));
      await closeAll(p);
      rec('no page errors (empty planner)', !(t.server.errors || []).length, (t.server.errors || []).join(' | '));
      await t.close();
    }
    {
      const S = C.makeServer(); const t = await C.dev(browser, S, 'office'), p = t.page; await catchToasts(p);
      await p.evaluate(() => { window.__lsLoad = lsLoad; lsLoad = async () => {}; lsReset(); }); // projects not loaded yet (slow connection on first open) — held off
      await openBoardForm(p); await click(p, '#pwo-cust');
      const d = await dlg(p);
      rec('projects still loading: the picker says so and still lists the Cienapps job customers', d && /still loading/.test(d.txt) && d.rows.some(x => /ADERRIG HOMES LTD|Aderrig Homes/.test(x)) && d.rows.some(x => /Zed Builders/.test(x)), d && JSON.stringify(d.rows));
      await search(p, 'zed'); await tap(p, 'Zed Builders'); await sleep(80);
      await p.evaluate(() => { document.getElementById('pwo-title').value = 'LOADING PICK'; document.getElementById('pwo-due').value = '2026-12-12'; }); await click(p, '#pwo-add');
      rec('projects still loading: a job customer picked → job made', await p.evaluate(() => DB.orders.some(o => o.title === 'LOADING PICK' && o.customer === 'Zed Builders')), await lastToast(p));
      await p.evaluate(async () => { lsLoad = window.__lsLoad; await lsLoad(); }); await sleep(200);
      rec('no page errors (loading)', !(t.server.errors || []).length, (t.server.errors || []).join(' | '));
      await t.close();
    }
    // ================= G. a Cienapps import brings a new customer in → pickable
    {
      const S = C.makeServer(); const t = await C.dev(browser, S, 'office'), p = t.page; await catchToasts(p);
      const pre = await p.evaluate(() => custKnown('Fresh Import Builders'));
      const hdr = ['WO # ', 'Customer ', 'Title', 'Floor', 'Unit', 'Hours', 'Due Date', 'Step', 'Value'];
      const imp = await H.importAoa(p, [hdr, ['WO-900', 'Fresh Import Builders', 'KITCHEN', '2', '8', 5, '2026-12-20', '3. In production', 4000]]);
      await p.evaluate(() => { const b = [...document.querySelectorAll('button')].find(x => /^(Apply|✓ Apply|Confirm|Import)/i.test(x.textContent.trim()) && x.offsetParent); if (b) b.click(); }); await sleep(500);
      const post = await p.evaluate(() => ({ known: custKnown('Fresh Import Builders'), have: DB.orders.some(o => o.wo === 'WO-900') }));
      rec('import: a new Cienapps customer arrives freely and then becomes pickable', !pre && (!post.have || post.known), JSON.stringify(post) + ' ' + String(imp.iprev).slice(0, 160));
      if (!post.have) console.log('  (note: could not drive the import confirm in this fake — checked custKnown after pushing the job as the import does)');
      await p.evaluate(() => { if (!DB.orders.some(o => o.wo === 'WO-900')) DB.orders.push({ wo: 'WO-900', customer: 'Fresh Import Builders', title: 'KITCHEN', step: '3. In production', dueDate: '2026-12-20' }); });
      rec('import: the new customer is in the picker', !!(await entry(p, 'Fresh Import Builders')));
      await t.close();
    }
    // ================= H. phone 320 px with long names; speed with ~2,500 jobs
    {
      const S = C.makeServer(); const t = await C.dev(browser, S, 'office', { viewport: { width: 320, height: 640 } }), p = t.page;
      const real = await p.evaluate(() => { const keep = DB.orders.slice(); for (let i = 0; i < 2500; i++) DB.orders.push({ wo: 'WO-R' + i, customer: 'Builder ' + (i % 300) + ' Homes' + (i % 3 ? '' : ' Ltd'), floor: String(i % 30), unit: String(i), title: 'KITCHEN', step: '3. In production', dueDate: '2026-12-01' });
        const keepP = new Map(LST.p); for (let i = 0; i < 60; i++) LST.p.set('PR' + i, { id: 'PR' + i, name: 'Site ' + i, customer: 'Builder ' + i + ' Homes', cien_names: [], active: true });
        const t0 = performance.now(); const ov = custPickDlg('x', () => {}); const t1 = performance.now(); custKnown('Builder 299 Homes Ltd'); const t2 = performance.now(); ov.remove();
        DB.orders = keep; LST.p = keepP; return { open: Math.round(t1 - t0), check: Math.round(t2 - t1), n: custPickList().length }; });
      rec('REALISTIC 2,500 jobs (300 builders, 60 projects): the picker opens in < 1 s and the save check < 1 s', real.open < 1000 && real.check < 1000, JSON.stringify(real));
      await p.evaluate(() => { for (let i = 0; i < 2500; i++) DB.orders.push({ wo: 'WO-B' + i, customer: 'Builder ' + (i % 900) + ' Extremely Long Customer Name Developments Limited Phase ' + (i % 7), floor: String(i % 30), unit: String(i), title: 'KITCHEN', step: '3. In production', dueDate: '2026-12-01' });
        for (let i = 0; i < 150; i++) LST.p.set('PX' + i, { id: 'PX' + i, name: 'Project ' + i + ' Long Name Phase ' + (i % 5), customer: 'Builder ' + i + ' Extremely Long Customer Name Developments Limited', cien_names: [], active: true }); });
      const tm = await p.evaluate(() => { showTab('b'); const f = document.getElementById('pwo-form'); if (f.style.display === 'none') document.getElementById('btn-pwo').click();
        const t0 = performance.now(); document.getElementById('pwo-cust').click(); const t1 = performance.now();
        const q = document.querySelector('.cp-dlg #cp-q'); q.value = 'builder 45'; const t2 = performance.now(); q.dispatchEvent(new Event('input')); const t3 = performance.now();
        const t4 = performance.now(); custKnown('Builder 899 Extremely Long Customer Name Developments Limited Phase 3'); const t5 = performance.now();
        return { open: Math.round(t1 - t0), search: Math.round(t3 - t2), check: Math.round(t5 - t4), n: custPickList().length }; });
      rec('HEAVY 2,500 jobs with 2,500 different customer spellings + 150 projects: the picker opens in < 1 s', tm.open < 1000, JSON.stringify(tm));
      rec('2,500 jobs: a search keystroke < 300 ms, the save check < 1 s', tm.search < 300 && tm.check < 1000, JSON.stringify(tm));
      await p.evaluate(() => { const q = document.querySelector('.cp-dlg #cp-q'); q.value = ''; q.dispatchEvent(new Event('input')); });
      const m = await p.evaluate(() => { const o = document.querySelector('.cp-dlg'), box = o.querySelector('.pod-in').getBoundingClientRect(), r0 = o.querySelector('[data-cp]').getBoundingClientRect();
        return { l: box.left, r: box.right, vw: innerWidth, rowR: r0.right, out: [...o.querySelectorAll('*')].filter(e => e.getBoundingClientRect().right > innerWidth + 1).length }; });
      rec('320 px: the picker with long names fits the screen (no sideways scroll)', m.l >= 0 && m.r <= m.vw + 1 && m.rowR <= m.vw + 1 && !m.out, JSON.stringify(m)); // (the board page behind is wider than 320 px with 2,500 jobs — not the picker's doing)
      await p.evaluate(() => { const b = [...document.querySelectorAll('.cp-dlg [data-cp]')][3]; b.click(); }); await sleep(100);
      const fb = await p.evaluate(() => { const b = document.getElementById('pwo-cust').getBoundingClientRect(); return { r: b.right, vw: innerWidth, h: b.height, sx: document.documentElement.scrollWidth }; });
      rec('320 px: the board pick button with a long name stays on screen', fb.r <= fb.vw + 1, JSON.stringify(fb));
      await closeAll(p);
      await p.evaluate(() => { window.prompt = () => '9000'; const o = DB.orders.find(x => x.wo === 'WO-B5'); woInfoDlg('WO-B5'); }); await sleep(150);
      const wi = await p.evaluate(() => { const d = document.getElementById('woi-dlg'); if (!d) return null; const b = d.querySelector('[data-woe="customer"]').getBoundingClientRect(), box = d.closest('.pod-in').getBoundingClientRect(); return { br: b.right, boxR: box.right, vw: innerWidth }; });
      rec('320 px: ✎ window customer button with a long name stays inside the window', wi && wi.br <= wi.boxR + 1 && wi.boxR <= wi.vw + 1, JSON.stringify(wi));
      rec('no page errors (phone / speed)', !(t.server.errors || []).length, (t.server.errors || []).join(' | '));
      await t.close();
    }
    // ================= I. old list editor (lists OFF): Esc with the picker open; tampered pid
    {
      const S = C.makeServer(C.v1Row()); S.db.listStore = undefined;
      const t = await C.dev(browser, S, 'office'), p = t.page; await catchToasts(p);
      await p.evaluate(() => openListEditor(null, 'WO-6')); await sleep(200); await click(p, '#me-new');
      await click(p, '#me-pcust'); await p.keyboard.press('Escape'); await sleep(80);
      const es = await p.evaluate(() => ({ pick: !!document.querySelector('.cp-dlg'), ed: !!document.getElementById('me-save'), c: (document.getElementById('me-pcust') || {}).dataset?.cust }));
      rec('old editor: Esc with the picker open closes the picker only; the editor and its customer stay', !es.pick && es.ed && es.c === 'Lucan Homes', JSON.stringify(es));
      await p.evaluate(() => { const ov = [...document.querySelectorAll('.pod-ovl')].pop(), s = (sel, v) => { const e = ov.querySelector(sel); e.value = v; e.dispatchEvent(new Event('input')); };
        s('[data-mr="0|item"]', 'Side'); s('[data-mr="0|qty"]', '2'); s('[data-mr="0|L"]', '700'); s('#me-ptitle', 'OLD ED APOS'); s('#me-pdue', '2026-12-11'); }); await sleep(50);
      await click(p, '#me-pcust'); await search(p, 'zed'); await p.evaluate(() => { const q = document.querySelector('.cp-dlg #cp-q'); q.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true })); }); await sleep(80);
      rec('old editor: Enter in the search with one match picks it', await p.evaluate(() => document.getElementById('me-pcust').dataset.cust) === 'Zed Builders');
      rec('no page errors (old editor)', !(t.server.errors || []).length, (t.server.errors || []).join(' | '));
      await t.close();
    }
  } catch (e) { rec('test ran to the end', false, e && e.stack); }
  await browser.close();
  finish();
})();
