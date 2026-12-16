// Tester — PM upload, attack 2: the "Customer not linked to a project" picker. Picked → the customer is linked on `projects` and
// the rows applied; left out → nothing changed, counted. A customer that belongs to ANOTHER PM's project must never be picked or
// linked to his project (also by tampering with the select or IMPPLAN.opts.pm.pick). Customer matching two projects; another PC
// links the same customer to another PM's project while his preview is open. Fake Supabase only.
// Run: node tests/pm-upload/a2-picker.test.js
const L0 = require('./lib');
const { H, D, sleep, A, L, JOHN, MARY, HDR, S5, S7, O, R, server, pm, upload, view, apply, dbo, rec, finish } = L0;
const proj = (S, id) => JSON.parse(JSON.stringify(D.find(S.db, 'projects', id) || null));
const pick = (p, k, v) => p.evaluate(({ k, v }) => { const s = [...document.querySelectorAll('[data-pmpick]')].find(x => !k || x.dataset.pmpick === k); if (!s) return 'no select';
  if (![...s.options].some(o => o.value === v)) { const o = document.createElement('option'); o.value = v; o.textContent = 'TAMPERED'; s.appendChild(o); } s.value = v; s.dispatchEvent(new Event('change')); return 'ok'; }, { k, v });
(async () => {
  const browser = await H.chromium.launch();
  try {
    // ---- 3 picked → linked + applied ; left out → nothing, counted
    {
      const S = server([O('WO-808', { customer: 'Newco Builders', title: 'UNLINKED OLD' })]);
      const J = await pm(browser, S, JOHN); const p = J.page;
      const FILE = [HDR, R('WO-808', 'Newco Builders', S7, '2026-11-27'), R('WO-901', 'Newco Builders', S5, '2026-11-25'), R('WO-902', 'Zed Unlinked Co', S5, '2026-11-25')];
      await upload(p, FILE);
      let v = await view(p);
      rec('3 picker lists both unlinked customers with row counts; options = Leave out + his projects only', v && /Customer not linked to a project: 'Newco Builders' \(2 rows\)/.test(v.pick) && /'Zed Unlinked Co' \(1 row\)/.test(v.pick) && v.sel.every(s => s.opts.join('|') === '=Leave out|P1=Aderrig'), JSON.stringify(v && v.sel));
      rec('3 nothing picked: header 0 new 0 updated, Nothing to change', v && /0 new · 0 updated/.test(v.head) && v.dis === true && /customer left out 3/.test(v.skip), v && v.head + ' / ' + v.skip.split('\n')[0]);
      await pick(p, v.sel.find(s => /newco/.test(s.k)).k, 'P1'); await sleep(300);
      v = await view(p);
      rec('3 picked Newco → Aderrig: 1 new · 1 updated, Zed still left out (1)', /1 new · 1 updated/.test(v.head) && /customer left out 1/.test(v.skip) && v.sel.find(s => /newco/.test(s.k)).v === 'P1', v.head + ' / ' + v.skip.split('\n')[0]);
      rec('3 nothing linked yet (only at Apply)', !(proj(S, 'P1').cien_names || []).includes('Newco Builders'));
      await apply(p);
      const p1 = proj(S, 'P1');
      rec('3 Apply: Newco Builders linked to P1 on `projects` (database)', (p1.cien_names || []).includes('Newco Builders'), JSON.stringify(p1.cien_names));
      rec('3 Apply: WO-808 moved to 7, WO-901 added; Zed row not added', dbo(S, 'WO-808').step === S7 && !!dbo(S, 'WO-901') && !dbo(S, 'WO-902'));
      rec('3 Zed Unlinked Co NOT linked anywhere', !JSON.stringify(S.db.t.projects).includes('Zed Unlinked'));
      await J.close();
    }
    // ---- 4 a customer that belongs to Mary's project is never offered / linked to John's
    {
      // WO-820 is in the planner with a customer no project knows (old spelling); Cienapps now says "Lucan Homes" (Mary's P2)
      const S = server([O('WO-820', { customer: 'Old Spelling Ltd', title: 'RENAMED CUSTOMER' }), O('WO-6b', { customer: L, title: 'MARY JOB' })]);
      const J = await pm(browser, S, JOHN); const p = J.page;
      await upload(p, [HDR, R('WO-820', L, S7, '2026-11-27', { title: 'RENAMED CUSTOMER' })]);
      const v = await view(p);
      rec('4 [CRITICAL] a customer already linked to ANOTHER PM\'s project ("Lucan Homes" → Mary\'s Lucan) is NOT offered in his "not linked" picker', !/Lucan Homes/.test(v.pick), v.pick);
      if (/Lucan Homes/.test(v.pick)) {
        await pick(p, null, 'P1'); await sleep(300); await apply(p);
        const p1 = proj(S, 'P1'), p2 = proj(S, 'P2');
        const k = await p.evaluate(() => { lsPut('projects', LST.p.size ? [...LST.p.values()] : []); const o = DB.orders.find(x => x.wo === 'WO-6'); return { wo6: keyProj(o), lucan: (lsProjForCust('Lucan Homes') || {}).id || '(none)' }; });
        rec('4 [CRITICAL] …and his Apply never adds Mary\'s customer to his project (else "Lucan Homes" matches two projects and Mary\'s jobs lose their project for everyone)', !(p1.cien_names || []).includes(L), JSON.stringify({ p1: p1.cien_names, p2: p2.cien_names, now: k }));
        rec('4 [CRITICAL] …Mary\'s job WO-6 (Lucan Homes) still belongs to her project after his upload', k.wo6 === 'P2', JSON.stringify(k));
      }
      await J.close();
    }
    // ---- 4 tampering: the select given Mary's project id, IMPPLAN.opts.pm.pick set to P2 by hand
    {
      const S = server([]);
      const J = await pm(browser, S, JOHN); const p = J.page;
      await upload(p, [HDR, R('WO-930', 'Tamper Co', S5, '2026-11-25')]);
      let v = await view(p);
      await pick(p, v.sel[0].k, 'P2'); await sleep(300);
      v = await view(p);
      rec('4 tampered select value = Mary\'s P2: treated as "Leave out" (0 new, Nothing to change)', /0 new/.test(v.head) && v.dis === true, v.head + ' ' + v.ap);
      // now tamper IMPPLAN directly and press Apply
      const r = await p.evaluate(async () => { const k = Object.keys(IMPPLAN.pmUnl.reduce((a, u) => (a[u.k] = 1, a), {}))[0];
        IMPPLAN.opts.pm.pick = { [k]: 'P2' }; IMPPLAN.opts.pm.pids = new Set(['P1', 'P2']);
        // the button is disabled ("Nothing to change"): call the Apply function the button would call
        window.__t = []; const tw = window.toast; window.toast = (m, e) => { window.__t.push(String(m)); return tw && tw(m, e); };
        await pmImpApply(); await new Promise(r => setTimeout(r, 2500)); return { t: window.__t, has: !!DB.orders.find(o => o.wo === 'WO-930') }; });
      rec('4 tampered IMPPLAN pick → P2: refused, nothing applied, P2 not given the customer', !r.has && !(proj(S, 'P2').cien_names || []).includes('Tamper Co') && !dbo(S, 'WO-930') && r.t.some(m => /not one of your projects/.test(m)), JSON.stringify(r));
      await J.close();
    }
    // ---- 17 a customer matching two projects equally (his Aderrig and Mary's Lucan both list "Aderrig Homes"): offered as not linked;
    //      picking his project lets his rows in (record: the customer still fits both — accepted residual risk, the office sorts it)
    {
      const S = server([O('WO-940', { title: 'TWO FIT' })]);
      D.update(S.db, 'projects', D.find(S.db, 'projects', 'P2'), { cien_names: [L, A] });
      const J = await pm(browser, S, JOHN); const p = J.page;
      const k0 = await p.evaluate(() => { const m = []; projForCust('Aderrig Homes', lsProjects(), m); return m.map(x => x.id); });
      await upload(p, [HDR, R('WO-940', A, S7, '2026-11-27'), R('WO-941', A, S5, '2026-11-27')]);
      let v = await view(p);
      rec('17 a heading that fits two projects (' + k0.join('/') + ') is offered as "not linked", nothing applied until picked', k0.length === 2 && /'Aderrig Homes' \(2 rows\)/.test(v.pick) && /0 new · 0 updated/.test(v.head), v.pick + ' / ' + v.head);
      await pick(p, v.sel[0].k, 'P1'); await sleep(300); await apply(p);
      const after = await p.evaluate(() => ({ k: keyProj(DB.orders.find(o => o.wo === 'WO-940')), p1: (LST.p.get('P1').cien_names || []).join('|') }));
      rec('17 …picked his project: WO-940 → 7 and WO-941 added', dbo(S, 'WO-940').step === S7 && !!dbo(S, 'WO-941'));
      console.log('INFO 17 after the pick the job still fits two projects (keyProj = "' + after.k + '", P1 names ' + after.p1 + ') — accepted residual risk');
      await J.close();
    }
    // ---- 17 another PC links the customer to MARY's project while John's preview (with his pick) is open → his Apply must not link it to his too
    {
      const S = server([]);
      const J = await pm(browser, S, JOHN); const p = J.page;
      await upload(p, [HDR, R('WO-950', 'Race Homes', S5, '2026-11-25')]);
      let v = await view(p); await pick(p, v.sel[0].k, 'P1'); await sleep(300);
      D.update(S.db, 'projects', D.find(S.db, 'projects', 'P2'), { cien_names: [L, 'Race Homes'] }); // the office links it to Lucan (Mary) meanwhile
      await apply(p);
      const p1 = proj(S, 'P1');
      v = await view(p);
      rec('17 [MAJOR] customer linked to Mary\'s project on another PC while his preview was open: his Apply does NOT also link it to his project', !(p1.cien_names || []).includes('Race Homes'), JSON.stringify({ p1: p1.cien_names, p2: proj(S, 'P2').cien_names, res: v && (v.res || v.head) }));
      rec('17 …and WO-950 (now Mary\'s customer) is not added by John', !dbo(S, 'WO-950'), JSON.stringify(dbo(S, 'WO-950') && dbo(S, 'WO-950').customer));
      await J.close();
    }
    // ---- 15 the link fails → nothing applied
    {
      const S = server([O('WO-960', { customer: 'Failco' })]);
      const J = await pm(browser, S, JOHN); const p = J.page;
      await upload(p, [HDR, R('WO-960', 'Failco', S7, '2026-11-27'), R('WO-806', A, S7, '2026-11-27')]);
      let v = await view(p); await pick(p, v.sel[0].k, 'P1'); await sleep(300);
      const bk0 = S.backups.length; S.offline3 = true; // projects / lists tables unreachable (the planner record still answers)
      await p.evaluate(() => { window.__t = []; const tw = window.toast; window.toast = (m, e) => { window.__t.push(String(m)); return tw && tw(m, e); }; });
      await apply(p, 8000); S.offline3 = false;
      const t = await p.evaluate(() => window.__t);
      rec('15 link fails → "Not applied — could not link…", nothing applied, no backup taken', !dbo(S, 'WO-806') || dbo(S, 'WO-806').step !== S7 ? (dbo(S, 'WO-960').step === S5 && S.backups.length === bk0 && t.some(m => /Not applied — could not link/.test(m))) : false, JSON.stringify({ t, s960: dbo(S, 'WO-960').step, bk: S.backups.length - bk0 }));
      v = await view(p);
      rec('15 …the preview stays open with Apply enabled to try again', v && v.dis === false && /Apply upload/.test(v.ap), v && v.ap);
      await J.close();
    }
    // ---- 15 two customers picked: the first link lands, the second fails → stopped; what is the PM told?
    {
      const S = server([]);
      const J = await pm(browser, S, JOHN); const p = J.page;
      await upload(p, [HDR, R('WO-961', 'Alpha Co', S5, '2026-11-25'), R('WO-962', 'Beta Co', S5, '2026-11-25')]);
      const v = await view(p); for (const s of v.sel) { await pick(p, s.k, 'P1'); await sleep(300); }
      await p.evaluate(() => { window.__t = []; const tw = window.toast; window.toast = (m, e) => { window.__t.push(String(m)); return tw && tw(m, e); };
        const ol = window.ltiLink; window.ltiLink = async (o, pid, n) => { if (/Beta/.test(o.customer)) throw new Error('no answer'); return ol(o, pid, n); }; });
      await apply(p, 8000);
      const t = await p.evaluate(() => window.__t), p1 = proj(S, 'P1');
      rec('15 second link fails: nothing applied (no jobs added)', !dbo(S, 'WO-961') && !dbo(S, 'WO-962'));
      rec('15 [MINOR] …the message does not say "Nothing was changed" when the first customer WAS linked', !((p1.cien_names || []).includes('Alpha Co') && t.some(m => /Nothing was changed/.test(m))), JSON.stringify({ t, p1: p1.cien_names }));
      await J.close();
    }
    // ---- 15 link OK then the backup fails and the PM answers Cancel to "go ahead without a backup?"
    {
      const S = server([O('WO-970', { customer: 'Bakco' })]);
      const J = await pm(browser, S, JOHN); const p = J.page;
      await upload(p, [HDR, R('WO-970', 'Bakco', S7, '2026-11-27')]);
      let v = await view(p); await pick(p, v.sel[0].k, 'P1'); await sleep(300);
      S.noBackupTable = true; await p.evaluate(() => { window.__asked = []; window.confirm = m => { window.__asked.push(String(m)); return false; }; });
      await apply(p, 8000); S.noBackupTable = false;
      const asked = await p.evaluate(() => window.__asked);
      rec('15 backup fails → asked "Go ahead WITHOUT a backup?"; Cancel → nothing applied', asked.some(m => /safety backup before PM upload by John Burke FAILED/.test(m)) && dbo(S, 'WO-970').step === S5, JSON.stringify(asked).slice(0, 200));
      rec('15 record: after Cancel the customer link made before the backup STAYS (accepted residual risk)', (proj(S, 'P1').cien_names || []).includes('Bakco'), JSON.stringify(proj(S, 'P1').cien_names));
      v = await view(p);
      rec('15 …preview still open, Apply can be pressed again', v && v.dis === false, v && v.ap);
      await p.evaluate(() => { window.confirm = () => true; }); await apply(p);
      rec('15 …second Apply (backup OK now) applies WO-970', dbo(S, 'WO-970').step === S7);
      await J.close();
    }
  } catch (e) { rec('test ran without crashing', false, e && e.stack); }
  await browser.close();
  finish();
})();
