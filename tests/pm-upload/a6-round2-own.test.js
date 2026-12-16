// Tester round 2 — PM upload: who owns a row (pmOwn) and the customer picker, after the round-1 CRITICAL fix.
// Variations: blank stored customer; stored customer differing by case / spaces / "Ltd" / "& Sons"; a customer fitting two of HIS
// projects; fitting one of his and one of Mary's; an existing job whose project is Mary's but the file's customer is his; tampered
// picks (select and IMPPLAN); a picked customer linked to HIS OWN other project meanwhile; a pick that stops fitting while the
// preview is open (can he get stuck in a loop?). Fake Supabase only. Run: node tests/pm-upload/a6-round2-own.test.js
const L0 = require('./lib');
const { H, D, sleep, A, L, JOHN, MARY, HDR, S5, S7, O, R, server, pm, upload, view, apply, dbo, rec, finish } = L0;
const proj = (S, id) => JSON.parse(JSON.stringify(D.find(S.db, 'projects', id) || null));
const pick = (p, k, v) => p.evaluate(({ k, v }) => { const s = [...document.querySelectorAll('[data-pmpick]')].find(x => !k || x.dataset.pmpick === k); if (!s) return 'no select';
  if (![...s.options].some(o => o.value === v)) { const o = document.createElement('option'); o.value = v; o.textContent = 'TAMPERED'; s.appendChild(o); } s.value = v; s.dispatchEvent(new Event('change')); return 'ok'; }, { k, v });
const P3 = S => D.insert(S.db, 'projects', { id: 'P3', name: 'Clonee', customer: 'Clonee Homes', cien_names: ['Clonee Homes'], pms: [JOHN] });
const reload = p => p.evaluate(async () => { lsReset(); await lsLoad(); }).then(() => sleep(200));
const toasts = p => p.evaluate(() => { window.__t = []; const tw = window.toast; window.toast = (m, e) => { window.__t.push(String(m)); return tw && tw(m, e); }; });
const planOf = p => p.evaluate(() => IMPPLAN && { skip: IMPPLAN.pmSkip.map(s => s.wo + ':' + s.why), add: IMPPLAN.newOrders.map(o => o.wo), upd: IMPPLAN.updates.map(u => u.wo), unl: IMPPLAN.pmUnl.map(u => u.c + '=' + (u.allow || []).join('/')) });
(async () => {
  const browser = await H.chromium.launch();
  try {
    // ---- A1 / A2 / A5 existing jobs: blank stored customer, spelling variants of Mary's customer, Mary's project by pid
    {
      const S = server([
        O('WO-701', { customer: '', title: 'BLANK CUST → LUCAN FILE' }), O('WO-702', { customer: '', title: 'BLANK CUST → ADERRIG FILE' }),
        O('WO-711', { customer: 'LUCAN HOMES' }), O('WO-712', { customer: '  lucan   homes ' }), O('WO-713', { customer: 'Lucan Homes Ltd' }),
        O('WO-714', { customer: 'Lucan Homes & Sons' }), O('WO-715', { customer: 'Lucan Homes Ltd.' }),
        O('WO-721', { customer: L, title: 'MARY BY CUSTOMER' }), O('WO-722', { customer: A, pid: 'P2', title: 'MARY BY PID' })]);
      const J = await pm(browser, S, JOHN); const p = J.page;
      const kp = await p.evaluate(() => Object.fromEntries(['WO-711', 'WO-712', 'WO-713', 'WO-714', 'WO-715', 'WO-721', 'WO-722'].map(w => [w, keyProj(DB.orders.find(o => o.wo === w)) || '(none)'])));
      console.log('INFO project of each stored customer today (keyProj): ' + JSON.stringify(kp));
      const WOS = ['WO-701', 'WO-702', 'WO-711', 'WO-712', 'WO-713', 'WO-714', 'WO-715', 'WO-721', 'WO-722'];
      const before = Object.fromEntries(WOS.map(w => [w, dbo(S, w)]));
      await upload(p, [HDR, R('WO-701', L, S7, '2026-11-27'), R('WO-702', A, S7, '2026-11-27')].concat(['WO-711', 'WO-712', 'WO-713', 'WO-714', 'WO-715', 'WO-721', 'WO-722'].map(w => R(w, A, S7, '2026-11-27'))));
      const pl = await planOf(p), why = w => (pl.skip.find(s => s.startsWith(w + ':')) || '').split(':')[1] || '';
      rec('A1 blank stored customer + file customer Mary\'s → "another PM\'s project", not updated', why('WO-701') === 'other' && !pl.upd.includes('WO-701'), JSON.stringify(pl));
      rec('A1 blank stored customer + file customer his → updated by him', pl.upd.includes('WO-702'), JSON.stringify(pl));
      const mary = Object.keys(kp).filter(w => kp[w] === 'P2');
      rec('A2/A5 [CRITICAL re-check] every existing job that belongs to Mary\'s project today (by customer spelling or pid) is "another PM\'s project" — his file saying his customer does not take it', mary.length >= 5 && mary.every(w => why(w) === 'other' && !pl.upd.includes(w)), JSON.stringify({ mary, kp, pl }));
      rec('A2 a stored customer that fits NO project ("Lucan Homes & Sons") goes by the file\'s customer (his) — counted as his', kp['WO-714'] !== '(none)' || pl.upd.includes('WO-714'), JSON.stringify({ k: kp['WO-714'], why: why('WO-714') }));
      await apply(p);
      const changed = WOS.filter(w => JSON.stringify(before[w]) !== JSON.stringify(dbo(S, w)));
      rec('A1/A2/A5 after Apply: only WO-702 (and stored-customer-fits-nothing WO-714) changed; every job of Mary\'s byte-identical', changed.every(w => w === 'WO-702' || w === 'WO-714') && changed.includes('WO-702'), changed.join());
      rec('A no customer linked to any project by this upload (no picker used)', JSON.stringify(proj(S, 'P1').cien_names) === JSON.stringify([A]) && JSON.stringify(proj(S, 'P2').cien_names) === JSON.stringify([L]));
      await J.close();
    }
    // ---- A3 a customer fitting two of HIS projects; A4 fitting his and Mary's (his third project must NOT be offered)
    {
      const S = server([]); P3(S);
      D.update(S.db, 'projects', D.find(S.db, 'projects', 'P1'), { cien_names: [A, 'Twin Co'] });
      D.update(S.db, 'projects', D.find(S.db, 'projects', 'P3'), { cien_names: ['Clonee Homes', 'Twin Co'] });
      D.update(S.db, 'projects', D.find(S.db, 'projects', 'P2'), { cien_names: [L, 'Shared Co'] });
      D.update(S.db, 'projects', D.find(S.db, 'projects', 'P1'), { cien_names: [A, 'Twin Co', 'Shared Co'] });
      const J = await pm(browser, S, JOHN); const p = J.page;
      await upload(p, [HDR, R('WO-731', 'Twin Co', S5, '2026-11-25'), R('WO-732', 'Shared Co', S5, '2026-11-25')]);
      let v = await view(p);
      const twin = v.sel.find(s => /twin/.test(s.k)), shared = v.sel.find(s => /shared/.test(s.k));
      rec('A3 customer fitting two of HIS projects: offered with exactly those two (Aderrig, Clonee)', twin && twin.opts.join('|') === '=Leave out|P1=Aderrig|P3=Clonee', JSON.stringify(v.sel));
      rec('A4 customer fitting his Aderrig and Mary\'s Lucan: only Aderrig offered (not Lucan, not his other project Clonee)', shared && shared.opts.join('|') === '=Leave out|P1=Aderrig', JSON.stringify(v.sel));
      await pick(p, twin.k, 'P3'); await sleep(300); v = await view(p);
      await pick(p, v.sel.find(s => /shared/.test(s.k)).k, 'P1'); await sleep(300);
      await toasts(p); await apply(p);
      v = await view(p);
      rec('A3/A4 Apply with both picks: applied (no endless re-show), both jobs added', !!dbo(S, 'WO-731') && !!dbo(S, 'WO-732') && v && /Upload applied/.test(v.res), JSON.stringify({ res: v && (v.res || v.head), t: await p.evaluate(() => window.__t) }));
      rec('A4 Mary\'s project names untouched', JSON.stringify(proj(S, 'P2').cien_names) === JSON.stringify([L, 'Shared Co']));
      await reload(p);
      const kk = await p.evaluate(() => ({ a: keyProj(DB.orders.find(o => o.wo === 'WO-731')), b: keyProj(DB.orders.find(o => o.wo === 'WO-732')) }));
      console.log('INFO A3/A4 after Apply: WO-731 project "' + kk.a + '", WO-732 project "' + kk.b + '" (a still-equal fit numbers by customer until the office sorts it — accepted residual risk)');
      await J.close();
    }
    // ---- A6 tampering: a picked customer that is Mary's (pmUnl and pick edited by hand), a pick outside the allowed projects
    {
      const S = server([O('WO-741', { customer: L, title: 'MARY JOB' })]); P3(S);
      D.update(S.db, 'projects', D.find(S.db, 'projects', 'P2'), { cien_names: [L, 'Duo Co'] });
      D.update(S.db, 'projects', D.find(S.db, 'projects', 'P1'), { cien_names: [A, 'Duo Co'] });
      const J = await pm(browser, S, JOHN); const p = J.page;
      await upload(p, [HDR, R('WO-741', L, S7, '2026-11-27'), R('WO-742', L, S5, '2026-11-25'), R('WO-743', 'Duo Co', S5, '2026-11-25')]);
      let v = await view(p);
      await pick(p, v.sel.find(s => /duo/.test(s.k)).k, 'P3'); await sleep(300); v = await view(p);
      rec('A6 tampered select: his OTHER project (Clonee) for a customer that fits Aderrig + Lucan → treated as left out', /0 new/.test(v.head), v.head);
      const r = await p.evaluate(async () => {
        IMPPLAN.pmUnl.push({ k: 'lucan homes', c: 'Lucan Homes', n: 2 });
        IMPPLAN.opts.pm.pick = { 'lucan homes': 'P1', [IMPPLAN.pmUnl[0].k]: 'P3' };
        window.__t = []; const tw = window.toast; window.toast = (m, e) => { window.__t.push(String(m)); return tw && tw(m, e); };
        await pmImpApply(); await new Promise(r => setTimeout(r, 3000)); return { t: window.__t, txt: (document.getElementById('imp-changed') || {}).innerText || '' };
      });
      await sleep(500);
      rec('A6 tampered IMPPLAN (Mary\'s "Lucan Homes" → Aderrig; "Duo Co" → Clonee): nothing linked, nothing applied', JSON.stringify(proj(S, 'P1').cien_names) === JSON.stringify([A, 'Duo Co']) && JSON.stringify(proj(S, 'P3').cien_names) === JSON.stringify(['Clonee Homes']) && !dbo(S, 'WO-742') && !dbo(S, 'WO-743') && dbo(S, 'WO-741').step === S5, JSON.stringify({ r, p1: proj(S, 'P1').cien_names, p3: proj(S, 'P3').cien_names }));
      await J.close();
    }
    // ---- A7 a picked customer gets linked to HIS OWN other project on another screen while the preview is open
    {
      const S = server([]); P3(S);
      const J = await pm(browser, S, JOHN); const p = J.page;
      await upload(p, [HDR, R('WO-751', 'Moving Co', S5, '2026-11-25')]);
      let v = await view(p); await pick(p, v.sel[0].k, 'P1'); await sleep(300);
      D.update(S.db, 'projects', D.find(S.db, 'projects', 'P3'), { cien_names: ['Clonee Homes', 'Moving Co'] });
      await toasts(p); await apply(p);
      v = await view(p);
      rec('A7 linked to his Clonee meanwhile: nothing linked to Aderrig, nothing applied, preview shown again saying so', !(proj(S, 'P1').cien_names || []).includes('Moving Co') && !dbo(S, 'WO-751') && v && /changed on another screen/.test(v.t) && /Clonee/.test(v.t), JSON.stringify({ t: v && v.t.slice(0, 400), p1: proj(S, 'P1').cien_names }));
      rec('A7 …the re-shown preview now counts WO-751 as his (Clonee) — 1 new, Apply enabled', v && /1 new/.test(v.head) && v.dis === false, v && v.head + ' / ' + v.ap);
      await apply(p); v = await view(p);
      rec('A7 second Apply: WO-751 added; Aderrig still not given "Moving Co"', !!dbo(S, 'WO-751') && !(proj(S, 'P1').cien_names || []).includes('Moving Co') && v && /Upload applied/.test(v.res), v && (v.res || v.head));
      await J.close();
    }
    // ---- A8 a pick that stops being allowed (the office makes the customer fit Aderrig AND Lucan meanwhile; he had picked Clonee):
    //      after the re-show he presses Apply again WITHOUT touching the picker — does he get the same message forever?
    {
      const S = server([]); P3(S);
      const J = await pm(browser, S, JOHN); const p = J.page;
      await upload(p, [HDR, R('WO-761', 'Loop Co', S5, '2026-11-25'), R('WO-806', A, S7, '2026-11-27')]);
      let v = await view(p); await pick(p, v.sel[0].k, 'P3'); await sleep(300);
      D.update(S.db, 'projects', D.find(S.db, 'projects', 'P1'), { cien_names: [A, 'Loop Co'] });
      D.update(S.db, 'projects', D.find(S.db, 'projects', 'P2'), { cien_names: [L, 'Loop Co'] });
      await toasts(p); await apply(p);
      v = await view(p);
      const first = v && /changed on another screen/.test(v.t);
      rec('A8 first Apply: shown again ("now fits other projects"), nothing linked', first && !(proj(S, 'P3').cien_names || []).includes('Loop Co'), v && v.t.slice(0, 300));
      const shown = v && v.sel.map(s => s.k + '=' + s.v + ' [' + s.opts.join('|') + ']').join(' ; ');
      const st = await p.evaluate(() => JSON.stringify(IMPPLAN && IMPPLAN.opts.pm.pick));
      console.log('INFO A8 picker on screen after the re-show: ' + shown + ' — the pick the plan still carries: ' + st);
      await apply(p); v = await view(p);
      const again = v && !v.res && /changed on another screen/.test(v.t);
      rec('A8 [MINOR] second Apply without touching the picker is not refused again with the same "changed on another screen" message (the picker shows "Leave out" but the stale Clonee pick is still in the plan)', !again, JSON.stringify({ res: v && v.res, t: v && v.t.slice(0, 250), toasts: await p.evaluate(() => window.__t) }));
      if (again) { await pick(p, v.sel[0].k, ''); await sleep(300); await apply(p); v = await view(p);
        rec('A8 …way out: set the picker to "Leave out" by hand, Apply → his WO-806 applied, Loop Co left out', dbo(S, 'WO-806').step === S7 && !dbo(S, 'WO-761'), v && (v.res || v.head)); }
      await J.close();
    }
    // ---- A10 HTML / quotes in the customer and project names inside the NEW messages (re-shown preview, toasts)
    {
      const S = server([]);
      D.insert(S.db, 'projects', { id: 'P3', name: 'Clonee <img src=x onerror="window.__xss=1"> O\'Grady', customer: 'Clonee Homes', cien_names: ['Clonee Homes'], pms: [JOHN] });
      const C = 'Evil <img src=x onerror="window.__xss=2"> & "Co" 😀';
      const J = await pm(browser, S, JOHN); const p = J.page;
      await upload(p, [HDR, R('WO-781', C, S5, '2026-11-25')]);
      let v = await view(p); await pick(p, v.sel[0].k, 'P1'); await sleep(300);
      D.update(S.db, 'projects', D.find(S.db, 'projects', 'P3'), { cien_names: ['Clonee Homes', C] });
      await toasts(p); await apply(p);
      v = await view(p);
      const x = await p.evaluate(() => ({ xss: window.__xss || 0, t: window.__t, img: document.querySelectorAll('.pmimp-dlg img').length }));
      rec('A10 names with HTML / quotes / emoji in the re-shown message: shown as text, no script, no <img> made', !x.xss && !x.img && v && v.t.includes('onerror="window.__xss=2"') && v.t.includes("O'Grady"), JSON.stringify({ x, t: v && v.t.slice(0, 500) }));
      await J.close();
    }
    // ---- A9 (record, residual risk for Garry) a customer that fits his project and Mary's by "contains" equally: his pick makes it fit
    //      his EXACTLY — Mary's existing job with that customer (no pid) changes project
    {
      const S = server([O('WO-771', { customer: 'Cairn Homes Ltd', title: 'MARY CAIRN JOB' })]);
      D.update(S.db, 'projects', D.find(S.db, 'projects', 'P1'), { cien_names: [A, 'Cairn Homes'] });
      D.update(S.db, 'projects', D.find(S.db, 'projects', 'P2'), { cien_names: [L, 'Cairn Homes'] });
      const J = await pm(browser, S, JOHN); const p = J.page;
      const k0 = await p.evaluate(() => keyProj(DB.orders.find(o => o.wo === 'WO-771')) || '(none — fits both)');
      await upload(p, [HDR, R('WO-772', 'Cairn Homes Ltd', S5, '2026-11-25')]);
      const v = await view(p);
      if (v.sel.length) { await pick(p, v.sel[0].k, 'P1'); await sleep(300); await apply(p); }
      await reload(p);
      const k1 = await p.evaluate(() => keyProj(DB.orders.find(o => o.wo === 'WO-771')) || '(none)');
      console.log('INFO A9 Mary-side job WO-771 "Cairn Homes Ltd" (fits Aderrig and Lucan equally): project before ' + k0 + ', after John linked the heading to Aderrig: ' + k1 + ' — P1 names ' + JSON.stringify(proj(S, 'P1').cien_names));
      rec('A9 record: the tied job had no project before (so nothing was taken from Mary) — after his link it is his', k0.startsWith('(none') , k0 + ' → ' + k1);
      await J.close();
    }
  } catch (e) { rec('test ran without crashing', false, e && e.stack); }
  await browser.close();
  finish();
})();
