// Tester — PM upload, attack 4: the screens. Same file twice; who sees the button and who is refused; the Import tab from the PM
// role; phone widths 360 / 390; wrong file both ways; offline / save failure at Apply; closing the window mid-way; no-header file
// (mapping screen inside the window keeps his scope); HTML / script in every text; duplicates; the office Import-tab note; sequence
// matching only on his projects. Fake Supabase only. Run: node tests/pm-upload/a4-ui.test.js
const L0 = require('./lib');
const { X, B, H, D, sleep, A, L, JOHN, MARY, HDR, S5, S6, S7, S8, S9, S12, O, R, server, pm, office, upload, view, apply, settle, dbo, rec, finish } = L0;
const XSS = '<img src=x onerror="window.__xss=1">';
const noXss = p => p.evaluate(() => !window.__xss && !document.querySelector('.pmimp-dlg img, .pmimp-dlg script, #imp-pmnote img, #imp-pmnote b'));
(async () => {
  const browser = await H.chromium.launch();
  try {
    // ---- 8 same file twice → Nothing to change, Apply disabled, no backup, no save
    {
      const S = server([O('WO-806')]);
      const J = await pm(browser, S, JOHN); const p = J.page;
      const F = [HDR, R('WO-806', A, S7, '2026-11-27'), R('WO-900', A, S5, '2026-11-25'), R('WO-801', L, S9, '2026-11-25')];
      await upload(p, F); await apply(p);
      await p.evaluate(() => document.getElementById('pmimp-done').click()); await sleep(400); await settle(p);
      const bk = S.backups.length, pt = S.patches.length;
      await upload(p, F);
      const v = await view(p);
      rec('8 same file twice: "Nothing to change", Apply greyed', v && v.ap === 'Nothing to change' && v.dis === true, v && v.ap);
      await p.evaluate(() => { const b = document.getElementById('imp-apply'); b.disabled = false; b.click(); }); await sleep(1500); // even a forced click
      rec('8 …no backup taken, nothing saved', S.backups.length === bk && S.patches.length === pt, JSON.stringify({ bk: S.backups.length - bk, pt: S.patches.length - pt }));
      // ---- close the window mid-way → no IMPPLAN / PEND, and the live redraw works again
      await p.evaluate(() => document.querySelector('.pmimp-dlg #pod-x').click()); await sleep(300);
      const st = await p.evaluate(() => ({ plan: IMPPLAN, pend: PEND, dlg: !!document.querySelector('.pmimp-dlg') }));
      rec('17 closing the window: IMPPLAN / PEND cleared, window gone', st.plan === null && st.pend === null && !st.dlg, JSON.stringify(st));
      const red = await p.evaluate(() => { let n = 0; const r = window.render; window.render = function () { n++; return r.apply(this, arguments); }; mergedRender(); window.render = r; return n; });
      rec('17 …mergedRender redraws again after closing', red === 1, red);
      await J.close();
    }
    // ---- 11 who sees the button / who is refused
    {
      const S = server([O('WO-806')]);
      const J = await pm(browser, S, JOHN);
      rec('11 PM with a project: "⬆ Upload work orders" on the PM strip', await J.page.evaluate(() => (document.getElementById('pm-imp') || {}).textContent === '⬆ Upload work orders'));
      await J.page.evaluate(() => { pmTab = 'seq'; SEQV.pid = 'P1'; render(); }); await sleep(400);
      rec('11 …and on his sequence page next to "⬆ Upload sheet (before WOs exist)"', await J.page.evaluate(() => !!document.getElementById('seq-pmimp') && (document.getElementById('seq-up') || {}).textContent === '⬆ Upload sheet (before WOs exist)'));
      await J.close();
      // a PM with NO projects (Johnny… a PM-ticked staff with nothing assigned)
      D.update(S.db, 'projects', D.find(S.db, 'projects', 'P1'), { pms: [] });
      const N = await pm(browser, S, JOHN); const q = N.page;
      rec('11 PM with no projects: no button', await q.evaluate(() => !document.getElementById('pm-imp') && !document.getElementById('seq-pmimp')));
      await B.makeFile(q, [HDR, R('WO-806', A, S7, '2026-11-27')], 'x.xlsx');
      const r = await q.evaluate(async () => { window.__t = []; const tw = window.toast; window.toast = (m, e) => { window.__t.push(String(m)); return tw && tw(m, e); };
        await pmImpFile(window.__upFile); await new Promise(r => setTimeout(r, 600));
        const dlg = !!document.querySelector('.pmimp-dlg');
        IMPPLAN = analyzeImport(prepImport([{ wo: 'WO-806', customer: 'Aderrig Homes', step: '7. ASSEMBLY COMPLETE', dueDate: '2026-11-27' }]), 'file', { pm: { name: 'John Burke', pids: new Set(['P1']), pick: {} } });
        await pmImpApply(); await new Promise(r => setTimeout(r, 1500)); const st = DB.orders.find(o => o.wo === 'WO-806').step; IMPPLAN = null;
        return { dlg, t: window.__t, st }; });
      rec('11 PM with no projects: pmImpFile and pmImpApply called directly refuse, nothing applied', !r.dlg && r.st === S5 && r.t.filter(m => /Only a Project Manager with projects assigned/.test(m)).length === 2 && dbo(S, 'WO-806').step === S5, JSON.stringify(r));
      await N.close();
      D.update(S.db, 'projects', D.find(S.db, 'projects', 'P1'), { pms: [JOHN] });
      for (const role of ['office', 'prod', 'design', 'pre', 'saw', 'stores', 'driver', 'floor']) {
        const t = await X.dev(browser, S, role, { me: { pm: JOHN, pre: 'Johnny' } }); const pg = t.page;
        await B.makeFile(pg, [HDR, R('WO-806', A, S7, '2026-11-27')], 'x.xlsx');
        const z = await pg.evaluate(async () => { try { if (typeof pmTab !== 'undefined') pmTab = ''; render(); } catch (e) {}
          const btn = !!document.getElementById('pm-imp') || !!document.getElementById('seq-pmimp');
          await pmImpFile(window.__upFile); await new Promise(r => setTimeout(r, 600)); const dlg = !!document.querySelector('.pmimp-dlg');
          IMPPLAN = analyzeImport(prepImport([{ wo: 'WO-806', customer: 'Aderrig Homes', step: '7. ASSEMBLY COMPLETE', dueDate: '2026-11-27' }]), 'file', { pm: { name: 'John Burke', pids: new Set(['P1']), pick: {} } });
          await pmImpApply(); await new Promise(r => setTimeout(r, 1200)); const st = DB.orders.find(o => o.wo === 'WO-806').step; IMPPLAN = null; return { btn, dlg, st }; });
        rec('11 role ' + role + ': no button; pmImpFile / pmImpApply refuse', !z.btn && !z.dlg && z.st === S5 && dbo(S, 'WO-806').step === S5, JSON.stringify(z));
        await t.close();
      }
    }
    // ---- 12 the office Import tab is not reachable from the PM role
    {
      const S = server([]);
      const J = await pm(browser, S, JOHN);
      const r = await J.page.evaluate(() => { try { showTab('i'); } catch (e) {} return { dz: !!document.getElementById('dz'), note: !!document.getElementById('imp-pmnote'), file: !!document.querySelector('#dz input[type=file], #fi') }; });
      rec('12 PM role: showTab(\'i\') does not show the office Import tab (no drop zone)', !r.dz && !r.file, JSON.stringify(r));
      await J.close();
    }
    // ---- 13 phone widths 360 / 390: no sideways scroll, picker and Apply usable, long skipped list capped at 30 with full counts
    for (const w of [360, 390]) {
      const S = server([O('WO-806')].concat([0, 1, 2, 3, 4].map(i => O('WO-78' + i, { step: S8, cienStep: S8 }))));
      const J = await pm(browser, S, JOHN, { viewport: { width: w, height: 760 } }); const p = J.page;
      const rows = [HDR, R('WO-806', A, S7, '2026-11-27', { title: 'A_VERY_LONG_TITLE_WITHOUT_ANY_SPACES_AT_ALL_FOR_A_PHONE_SCREEN_TEST' })];
      for (let i = 0; i < 45; i++) rows.push(R('WO-77' + String(i).padStart(2, '0'), L, S7, '2026-11-27', { title: 'MARY HOUSE ' + i }));
      for (let i = 0; i < 5; i++) rows.push(R('WO-78' + i, A, S9, '2026-11-27'));
      rows.push(R('WO-790', 'SuperLongCustomerNameWithNoSpacesWhatsoeverLimitedCompanyDevelopmentsIreland', S5, '2026-11-27'));
      await upload(p, rows);
      const v = await view(p);
      const geo = await p.evaluate(() => { const o = document.querySelector('.pmimp-dlg .pod-in'), vw = document.documentElement.clientWidth, b = o.getBoundingClientRect();
        const s = document.querySelector('[data-pmpick]'), a = document.getElementById('imp-apply'), x = document.getElementById('imp-cancel');
        const r = e => e ? e.getBoundingClientRect() : null, ok = e => { const q = r(e); return !!q && q.left >= -1 && q.right <= vw + 1 && q.width > 30 && q.height >= 30; };
        const over = [...o.querySelectorAll('*')].filter(e => e.getBoundingClientRect().right > b.right + 1).map(e => e.tagName + ':' + e.textContent.slice(0, 30));
        return { sw: document.documentElement.scrollWidth, vw, dlgR: Math.round(b.right), dsw: o.scrollWidth, dcw: o.clientWidth, pickOk: ok(s), applyOk: ok(a), cancelOk: ok(x), over: over.slice(0, 5), rows: document.querySelectorAll('#pmimp-skip .preview-row').length }; });
      rec(w + 'px: no sideways scroll of the page or the window', geo.sw <= geo.vw && geo.dsw <= geo.dcw + 1 && !geo.over.length, JSON.stringify(geo));
      rec(w + 'px: the customer picker, Apply and Cancel are on screen and tappable (≥ 30 px high)', geo.pickOk && geo.applyOk && geo.cancelOk, JSON.stringify(geo));
      rec(w + 'px: skipped list capped at 30 rows, "…and 21 more", counts in full (another PM\'s project 45 · would ship 5 · customer left out 1)', geo.rows === 30 && /…and 21 more/.test(v.skip) && /would ship 5/.test(v.skip) && /another PM's project 45/.test(v.skip) && /customer left out 1/.test(v.skip) && /51 need the office import/.test(v.head), v.skip.split('\n')[0] + ' / ' + v.head + ' rows=' + geo.rows);
      await J.close();
    }
    // ---- 14 wrong file both ways
    {
      const S = server([O('WO-806')]);
      const J = await pm(browser, S, JOHN); const p = J.page;
      await B.makeFile(p, [B.HDR].concat(B.houseB('T09', '20', 'LH')), 'upload.xlsx');
      await p.evaluate(() => pmImpFile(window.__upFile)); await sleep(700);
      const w1 = await p.evaluate(() => { const o = document.querySelector('.pmimp-dlg'); return o && { t: o.innerText, opts: [...o.querySelectorAll('#pmimp-sp option')].map(x => x.value) }; });
      rec('14 upload sheet under ⬆ Upload work orders → "This is an upload sheet…" with his projects only', w1 && /This is an upload sheet, not a work-order export/.test(w1.t) && w1.opts.join() === 'P1', JSON.stringify(w1));
      await p.evaluate(() => document.getElementById('pmimp-so').click()); await sleep(600);
      rec('14 …"Open as upload sheet" opens the normal upload-sheet preview, nothing applied as work orders', await p.evaluate(() => !!document.querySelector('.squ-dlg') && /Will be added/.test(document.querySelector('.squ-dlg').innerText) && IMPPLAN === null));
      await p.evaluate(() => { document.querySelectorAll('.pod-ovl').forEach(x => x.remove()); pmTab = 'seq'; SEQV.pid = 'P1'; render(); }); await sleep(500);
      await B.makeFile(p, [HDR, R('WO-806', A, S7, '2026-11-27')], 'wo.xlsx');
      await p.evaluate(() => seqUpFile('P1', window.__upFile, () => render())); await sleep(600);
      const w2 = await p.evaluate(() => (document.querySelector('.squ-dlg') || {}).innerText || '');
      rec('14 WO export under ⬆ Upload sheet → "Upload it as work orders instead?"', /This is a Cienapps work-order export\. Upload it as work orders instead\?/.test(w2), w2);
      await p.evaluate(() => document.getElementById('squ-towo').click()); await sleep(900);
      rec('14 …opens the work-order upload preview with his scope', await p.evaluate(() => !!document.getElementById('pmimp-head') && !!(IMPPLAN && IMPPLAN.opts && IMPPLAN.opts.pm)));
      await p.evaluate(() => document.querySelector('.pmimp-dlg #pod-x').click()); await sleep(200);
      await J.close();
      for (const role of ['office', 'prod']) {
        const t = await X.dev(browser, S, role); const q = t.page;
        await B.makeFile(q, [HDR, R('WO-806', A, S7, '2026-11-27')], 'wo.xlsx');
        await q.evaluate(() => seqUpFile('P1', window.__upFile, () => render())); await sleep(600);
        const w3 = await q.evaluate(() => (document.querySelector('.squ-dlg') || {}).innerText || '');
        rec('14 ' + role + ' (sequence page): the old message, no "Upload as work orders" offer', /This is the Cienapps work-order export, not the upload file — nothing loaded\. \(Work-order exports go in on the Import tab\.\)/.test(w3) && !/Upload it as work orders/.test(w3), w3.slice(0, 200));
        await t.close();
      }
    }
    // ---- 15 offline at Apply / save failure at Apply
    {
      const S = server([O('WO-806')]);
      const J = await pm(browser, S, JOHN); const p = J.page;
      await upload(p, [HDR, R('WO-806', A, S7, '2026-11-27'), R('WO-900', A, S5, '2026-11-25')]);
      await p.evaluate(() => { window.__t = []; const tw = window.toast; window.toast = (m, e) => { window.__t.push(String(m)); return tw && tw(m, e); }; window.__asked = []; window.confirm = m => { window.__asked.push(String(m)); return true; }; });
      S.offline = true; await apply(p, 9000); S.offline = false;
      const r = await p.evaluate(() => ({ t: window.__t, a: window.__asked, here: !!DB.orders.find(o => o.wo === 'WO-900'), plan: !!IMPPLAN, ap: (document.getElementById('imp-apply') || {}).disabled }));
      rec('15 offline at Apply: told (backup question, then "Could not check the database … NOT applied"), nothing applied on screen or in the database', !r.here && !dbo(S, 'WO-900') && r.t.some(m => /upload NOT applied/.test(m)) && r.plan && r.ap === false, JSON.stringify(r).slice(0, 400));
      // save failure: Apply works on screen, the save fails → told, kept on the device, saved once the database answers again
      S.failSaves = true; await p.evaluate(() => { window.__t = []; });
      await p.evaluate(() => document.getElementById('imp-apply').click()); await sleep(4500);
      const r2 = await p.evaluate(() => ({ t: window.__t, here: !!DB.orders.find(o => o.wo === 'WO-900'), failed: DB.saveFailed, pend: Object.keys(localStorage).filter(k => /pend/i.test(k)).map(k => k + ':' + String(localStorage.getItem(k)).includes('WO-900')) }));
      rec('15 save fails at Apply: the PM is told ("Save failed — will retry"), the upload is kept on the device', r2.here && r2.failed && r2.t.some(m => /Save failed|NOT SAVED/i.test(m)) && r2.pend.some(x => /true$/.test(x)), JSON.stringify(r2).slice(0, 400));
      S.failSaves = false; await p.evaluate(() => saveDB()); await sleep(1500); await settle(p);
      rec('15 …and saved once the database answers', !!dbo(S, 'WO-900') && dbo(S, 'WO-806').step === S7);
      await J.close();
    }
    // ---- 17 a file with NO header row → mapping screen inside the window, his scope kept after mapping
    {
      const S = server([O('WO-806'), O('WO-807', { customer: L })]);
      const J = await pm(browser, S, JOHN); const p = J.page;
      await upload(p, [['WO-806', 'JOB A', A, '27/11/2026', S7, 1000], ['WO-807', 'JOB L', L, '27/11/2026', S7, 1000], ['WO-900', 'NEW A', A, '25/11/2026', S5, 2000]]);
      const m = await p.evaluate(() => ({ map: !!document.querySelector('.pmimp-dlg #mapgo'), pend: !!PEND && !!PEND.opts && !!PEND.opts.pm }));
      rec('17 no header row: the mapping screen opens inside the PM window, his scope carried', m.map && m.pend, JSON.stringify(m));
      await p.evaluate(() => { const set = (k, v) => { const s = document.querySelector('[data-mf="' + k + '"]'); s.value = String(v); }; set('customer', 2); set('dueDate', 3); set('value', 5); document.getElementById('mapgo').click(); }); await sleep(600);
      const v = await view(p);
      rec('17 …after mapping: PM preview, Mary\'s WO-807 left out', v && /Your projects only/.test(v.head) && /another PM's project 1/.test(v.skip), v && v.head + ' / ' + v.skip.split('\n')[0]);
      await p.evaluate(() => document.querySelector('.pmimp-dlg #pod-x').click()); await sleep(200);
      // the mapping screen's own Cancel then the window's Close
      await upload(p, [['WO-806', 'JOB A', A, '27/11/2026', S7, 1000], ['WO-900', 'NEW A', A, '25/11/2026', S5, 2000]]);
      await p.evaluate(() => document.getElementById('mapcancel').click()); await sleep(200);
      await p.evaluate(() => document.querySelector('.pmimp-dlg #pod-x').click()); await sleep(200);
      rec('17 mapping Cancel then Close: no PEND / IMPPLAN left, a new upload can start', await p.evaluate(() => PEND === null && IMPPLAN === null && !document.querySelector('.pmimp-dlg')));
      // ✕ Cancel inside the preview, then a new upload straight away
      await upload(p, [HDR, R('WO-806', A, S7, '2026-11-27')]);
      await p.evaluate(() => document.getElementById('imp-cancel').click()); await sleep(200);
      const c1 = await p.evaluate(() => ({ plan: IMPPLAN, txt: (document.getElementById('iprev') || {}).innerText || '' }));
      await p.evaluate(() => document.querySelector('.pmimp-dlg #pod-x').click()); await sleep(200);
      await upload(p, [HDR, R('WO-806', A, S7, '2026-11-27')]);
      rec('17 ✕ Cancel: nothing changed, the next upload opens normally', c1.plan === null && /nothing was changed/.test(c1.txt) && !!(await view(p)) && dbo(S, 'WO-806').step === S5);
      await p.evaluate(() => document.querySelector('.pmimp-dlg #pod-x').click()); await sleep(200);
      // closing while Apply is running is refused
      await upload(p, [HDR, R('WO-806', A, S7, '2026-11-27')]);
      S.holdBackup = true;
      const r = await p.evaluate(async () => { window.__t = []; const tw = window.toast; window.toast = (m, e) => { window.__t.push(String(m)); return tw && tw(m, e); };
        const ob = window.backupNow; let rel; window.backupNow = async x => { await new Promise(r => { rel = r; }); return ob(x); };
        document.getElementById('imp-apply').click(); await new Promise(r => setTimeout(r, 200));
        document.querySelector('.pmimp-dlg #pod-x').click(); const still = !!document.querySelector('.pmimp-dlg'); rel(); window.backupNow = ob; return { still, t: window.__t }; });
      await sleep(3000); await settle(p);
      rec('17 Close pressed while applying: "Applying — wait a moment", window stays, upload completes', r.still && r.t.some(m => /Applying — wait a moment/.test(m)) && dbo(S, 'WO-806').step === S7, JSON.stringify(r));
      await J.close();
    }
    // ---- 17 HTML / script everywhere: customer, project name, PM name, WO, title, file name
    {
      const PMX = 'Pat <b>Bold</b> ' + XSS;
      const S = server([O('WO-806')], { extra: {} });
      S.row.settings.staff = (S.row.settings.staff || []).concat({ id: 'S9', n: PMX, r: ['pm'] });
      D.update(S.db, 'projects', D.find(S.db, 'projects', 'P2'), { pms: [PMX], name: 'Lucan ' + XSS });
      const P = await pm(browser, S, PMX); const p = P.page;
      await B.makeFile(p, [HDR, R('WO-807' + XSS, L, S7, '2026-11-27', { title: 'T ' + XSS }), R('WO-808', 'Cust ' + XSS, S5, '2026-11-27', { title: 'U ' + XSS }), R('WO-806', A, S7, '2026-11-27', { title: 'V ' + XSS })], 'f' + XSS + '.xlsx');
      await p.evaluate(() => pmImpFile(window.__upFile)); await sleep(900);
      const v = await view(p);
      rec('17 HTML in PM name, project name, customer, WO, title and file name: shown as text, nothing runs', !!v && (await noXss(p)) && v.t.includes('Pat <b>Bold</b>') && v.pick.includes("'Cust <img"), v && v.t.slice(0, 300));
      if (v && v.sel[0]) { await p.evaluate(k => { const s = document.querySelector('[data-pmpick]'); s.value = 'P2'; s.dispatchEvent(new Event('change')); }); await sleep(300); await apply(p); }
      rec('17 …Apply: still nothing runs; history names the PM as typed', (await noXss(p)) && (dbo(S, 'WO-808') || { log: [] }).log.some(l => l.what === 'Added by Cienapps import (uploaded by ' + PMX + ', PM)'), JSON.stringify((dbo(S, 'WO-808') || {}).log));
      await P.close();
      const Of = await office(browser, S);
      await Of.page.evaluate(() => showTab('i')); await sleep(300);
      const n = await Of.page.evaluate(() => (document.getElementById('imp-pmnote') || {}).innerText || '');
      rec('17 office note escapes the PM and project names', (await noXss(Of.page)) && n.includes('Pat <b>Bold</b>'), n);
      await Of.close();
    }
    // ---- office Import-tab note: counts, grouping, 7-day cut-off, due-date-only updates, a name with "(import)" / ", PM)"
    {
      const ago = d => new Date(Date.parse(X.NOW) - d * 864e5).toISOString();
      const lg = (who, at, added) => [{ at, by: '(import)', what: (added ? 'Added by ' : '') + 'Cienapps import (uploaded by ' + who + ', PM)' + (added ? '' : ': step: A → B'), why: '' }];
      const S = server([O('WO-841', { log: lg(JOHN, ago(0.01), true) }), O('WO-842', { log: lg(JOHN, ago(0.01)) }), O('WO-843', { customer: L, log: lg(JOHN, ago(0.01)) }),
        O('WO-844', { log: lg(MARY, ago(3)) }), O('WO-845', { log: lg(MARY, ago(8)) }), O('WO-846', { log: lg('Sam (import) O\'Neill', ago(1)) }), O('WO-847', { log: [{ at: ago(0.5), by: 'Ann', what: 'Cienapps import (uploaded by Fake, PM): typed in a note', why: '' }] }),
        O('WO-848')]);
      const J = await pm(browser, S, MARY);
      // a real upload whose only change on WO-848's sibling is a due date (no step / title change)
      D.update(S.db, 'projects', D.find(S.db, 'projects', 'P1'), { pms: [JOHN, MARY] });
      await J.page.evaluate(async () => { lsReset(); await lsLoad(); pmTab = ''; render(); }); await sleep(300);
      await upload(J.page, [HDR, R('WO-848', A, S5, '2026-12-11')]);
      await apply(J.page); await J.close();
      const Of = await office(browser, S);
      await Of.page.evaluate(() => showTab('i')); await sleep(300);
      const n = await Of.page.evaluate(() => (document.getElementById('imp-pmnote') || {}).innerText || '');
      console.log('INFO office note:\n' + n);
      rec('note: John\'s upload grouped as ONE line, 3 work orders over two projects ("Aderrig (2), Lucan (1)")', /John Burke uploaded 3 work orders for Aderrig \(2\), Lucan \(1\) at \d\d:\d\d/.test(n), n);
      rec('note: Mary 3 days ago shown with the day; Mary 8 days ago NOT shown', /Mary Kelly uploaded 1 work order for Aderrig on \w{3},? \d+ \w{3} at/.test(n) && !/13 Oct/.test(n), n);
      rec('note: a name containing "(import)" and an apostrophe is shown whole', /Sam \(import\) O'Neill uploaded 1 work order/.test(n));
      rec('note: a history line typed by a person (by is not "(import)") is not counted', !/Fake uploaded/.test(n));
      rec('[MINOR] note: a PM upload whose only change was a DUE DATE counts (Mary\'s upload of WO-848 today)', /Mary Kelly uploaded 1 work order for Aderrig at/.test(n), n + ' | WO-848 log: ' + JSON.stringify((dbo(S, 'WO-848') || {}).log));
      await Of.close();
    }
    // ---- 17 duplicates in the file (one WO twice: once his, once with Mary's customer) and sequence matching only on his projects
    {
      const S = server([O('WO-806')]);
      X.seqRow(S, 'QA', 'P1', { floor: 'T09', unit: '40', product: 'K8', name: 'HOUSE TYPE B LH', kind: 'kitchen', src: 'upload' });
      X.seqRow(S, 'QL', 'P2', { floor: 'A1', unit: '4', product: 'K8', name: 'TYPE A KITCHEN', kind: 'kitchen', src: 'upload' }); // fits Mary's WO-6 (A1 / 4)
      const J = await pm(browser, S, JOHN); const p = J.page;
      await upload(p, [HDR, R('WO-990', A, S5, '2026-11-25', { title: 'HOUSE TYPE B LH', floor: 'T09', unit: '40' }), R('WO-990', A, S5, '2026-11-25', { title: 'HOUSE TYPE B LH', floor: 'T09', unit: '40' }),
        R('WO-806', A, S7, '2026-11-27'), R('WO-806', L, S8, '2026-11-27'), R('WO-6', L, S7, '2026-12-10', { title: 'TYPE A KITCHEN', floor: 'A1', unit: '4' })]);
      const v = await view(p);
      const pl = await p.evaluate(() => ({ add: IMPPLAN.newOrders.map(o => o.wo), dups: IMPPLAN.dups.length, upd: IMPPLAN.updates.map(u => u.wo + ':' + (u.set.step || '') + ':' + (u.set.customer || '')) }));
      console.log('INFO duplicates: ' + JSON.stringify(pl) + ' skip: ' + v.skip.split('\n')[0]);
      rec('17 a WO twice in the file is ONE new job', pl.add.filter(w => w === 'WO-990').length === 1);
      await p.evaluate(() => { SEQ_REC_RUN = null; }); await apply(p);
      await p.evaluate(async () => { if (SEQ_REC_RUN) await SEQ_REC_RUN; }); await sleep(500);
      const calls = (S.rpcCalls || []).filter(c => /^seq_/.test(c.fn));
      rec('17 sequence matching after his upload: his new WO-990 takes his waiting row', (D.find(S.db, 'project_seq', 'QA') || {}).wo === 'WO-990', JSON.stringify(D.find(S.db, 'project_seq', 'QA')));
      rec('17 …and nothing in Mary\'s sequence is touched (no call for P2 / row QL)', !calls.some(c => JSON.stringify(c.args).includes('P2') || JSON.stringify(c.args).includes('"QL"')) && !(D.find(S.db, 'project_seq', 'QL') || {}).wo, JSON.stringify(calls.map(c => c.fn + ' ' + JSON.stringify(c.args).slice(0, 80))));
      await J.close();
    }
    // ---- the real button: ⬆ Upload work orders → file chooser → preview; Apply double-tapped → one backup, applied once
    {
      const S = server([O('WO-806'), O('WO-807', { title: 'MOVES TO MARY' })]);
      const J = await pm(browser, S, JOHN); const p = J.page;
      await B.upload(p, [HDR, R('WO-806', A, S7, '2026-11-27'), R('WO-900', A, S5, '2026-11-25'), R('WO-807', L, S5, '2026-11-20', { title: 'MOVES TO MARY' })], 'wo-export.xlsx', '#pm-imp'); await sleep(600);
      const v = await view(p);
      rec('real button: ⬆ Upload work orders opens the file chooser and the preview', v && /Your projects only: 1 new · 2 updated/.test(v.head), v && v.head);
      const bk = S.backups.length;
      await p.evaluate(() => { const b = document.getElementById('imp-apply'); b.click(); b.disabled = false; b.click(); pmImpApply(); });
      await sleep(3000); await settle(p);
      rec('Apply double-tapped: one safety backup, WO-900 added once', S.backups.length - bk === 1 && S.row.orders.filter(o => o.wo === 'WO-900').length === 1, JSON.stringify({ bk: S.backups.length - bk }));
      const k = await p.evaluate(() => keyProj(DB.orders.find(o => o.wo === 'WO-807')));
      console.log('INFO residual risk (accepted): his job WO-807 whose Cienapps customer is now Mary\'s "Lucan Homes" is moved to project ' + k + ' by HIS upload (customer ' + dbo(S, 'WO-807').customer + ')');
      await J.close();
    }
  } catch (e) { rec('test ran without crashing', false, e && e.stack); }
  await browser.close();
  finish();
})();
