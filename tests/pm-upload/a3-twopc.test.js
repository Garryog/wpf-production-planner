// Tester — PM upload, attack 3: two screens on one fake database. Two PMs uploading at the same time; a PM upload and an office
// import at the same time (both orders, with a preview open on the other screen); an OLD screen (main 50bba85) saving during /
// after a PM upload; the PM taken off his project while his preview is open; a stale PM file after a newer office import.
// Fake Supabase only. Run: node tests/pm-upload/a3-twopc.test.js
const L0 = require('./lib');
const { H, D, sleep, A, L, JOHN, MARY, HDR, S5, S6, S7, S8, S9, O, R, server, pm, office, upload, view, apply, settle, officeImport, dbo, pageo, MAIN50, oldScreen, rec, finish } = L0;
(async () => {
  const browser = await H.chromium.launch();
  try {
    // ---- 5 two PMs (different projects) apply at the same moment
    {
      const S = server([O('WO-806'), O('WO-807', { customer: L })]);
      const J = await pm(browser, S, JOHN), M = await pm(browser, S, MARY);
      await upload(J.page, [HDR, R('WO-806', A, S7, '2026-11-27'), R('WO-900', A, S5, '2026-11-25'), R('WO-807', L, S8, '2026-12-01')]);
      await upload(M.page, [HDR, R('WO-807', L, S7, '2026-11-27'), R('WO-901', L, S5, '2026-11-25'), R('WO-806', A, S8, '2026-12-01')]);
      await Promise.all([apply(J.page), apply(M.page)]);
      await sleep(1500); await settle(J.page); await settle(M.page);
      const s = w => (dbo(S, w) || {}).step;
      rec('5 two PMs at once: John\'s update (WO-806 → 7) and new WO-900 both in the database', s('WO-806') === S7 && !!dbo(S, 'WO-900'), JSON.stringify({ 806: s('WO-806'), 900: !!dbo(S, 'WO-900') }));
      rec('5 two PMs at once: Mary\'s update (WO-807 → 7) and new WO-901 both in the database', s('WO-807') === S7 && !!dbo(S, 'WO-901'), JSON.stringify({ 807: s('WO-807'), 901: !!dbo(S, 'WO-901') }));
      rec('5 …neither applied the other\'s rows (806 not 8, 807 not 8)', s('WO-806') !== S8 && s('WO-807') !== S8);
      await sleep(1500); await J.page.evaluate(() => loadDB()); await M.page.evaluate(() => loadDB()); await sleep(500);
      const both = await Promise.all([J.page, M.page].map(p => p.evaluate(() => ['WO-900', 'WO-901'].map(w => !!DB.orders.find(o => o.wo === w)).join())));
      rec('5 …both screens see both new jobs after a refresh', both.every(x => x === 'true,true'), both.join(' / '));
      rec('5 no page errors', !(S.errors || []).length, JSON.stringify(S.errors || []));
      await J.close(); await M.close();
    }
    // ---- 5b two PMs on the SAME project, different files touching the same job
    {
      const S = server([O('WO-806')]);
      D.update(S.db, 'projects', D.find(S.db, 'projects', 'P1'), { pms: [JOHN, MARY] });
      const J = await pm(browser, S, JOHN), M = await pm(browser, S, MARY);
      await upload(J.page, [HDR, R('WO-806', A, S6, '2026-11-27'), R('WO-910', A, S5, '2026-11-25')]);
      await upload(M.page, [HDR, R('WO-806', A, S8, '2026-11-20'), R('WO-911', A, S5, '2026-11-25')]);
      // Mary presses Apply first, John a moment later: both read the database before either save lands; John's save lands last
      await Promise.all([apply(M.page), sleep(250).then(() => apply(J.page))]);
      await sleep(1500); await settle(J.page); await settle(M.page);
      const o = dbo(S, 'WO-806'), mv = await view(M.page), jv = await view(J.page);
      rec('5b same project, both at once: both new jobs kept', !!dbo(S, 'WO-910') && !!dbo(S, 'WO-911'));
      rec('5b [MINOR] same project, both at once: the step only moves forward (Mary\'s 8 is not replaced by John\'s 6)', o.step === S8, JSON.stringify({ step: o.step, due: o.dueDate, j: jv && (jv.res || jv.head), m: mv && (mv.res || mv.head), log: (o.log || []).map(l => l.what).filter(w => /two screens|uploaded/.test(w)) }));
      await J.close(); await M.close();
    }
    // ---- 6a office preview OPEN, then the PM applies; then the office applies
    {
      const S = server([O('WO-801', { step: S8, cienStep: S8 }), O('WO-806')]);
      const Of = await office(browser, S), J = await pm(browser, S, JOHN);
      const OFILE = [HDR, R('WO-801', A, S9, '2026-11-20'), R('WO-806', A, S6, '2026-12-04')];
      await officeImport(Of.page, OFILE, { apply: false });
      await upload(J.page, [HDR, R('WO-806', A, S7, '2026-11-27'), R('WO-900', A, S5, '2026-11-25')]);
      await apply(J.page); await settle(J.page);
      rec('6a PM applied while the office preview was open', (dbo(S, 'WO-806') || {}).step === S7 && !!dbo(S, 'WO-900'));
      await Of.page.evaluate(() => { window.confirm = () => true; document.getElementById('imp-apply').click(); }); await sleep(3000);
      const t = await Of.page.evaluate(() => (document.getElementById('iprev') || {}).innerText || '');
      const reshow = /plan changed while you were reviewing|changed on another PC/i.test(t);
      if (reshow) { await Of.page.evaluate(() => document.getElementById('imp-apply').click()); await sleep(3000); }
      await settle(Of.page);
      const o = dbo(S, 'WO-806');
      rec('6a office Apply after the PM\'s: shown again OR merged — the PM\'s step 7 is not lost (Cienapps 6 never moves it back), WO-900 kept', o.step === S7 && !!dbo(S, 'WO-900'), JSON.stringify({ reshow, step: o.step, due: o.dueDate }));
      rec('6a …the office import still ships WO-801', !!dbo(S, 'WO-801').shippedAt);
      console.log('INFO 6a office preview after the PM upload: ' + (reshow ? 'shown again' : 'applied straight away') + ' — WO-806 due ' + o.dueDate);
      await Of.close(); await J.close();
    }
    // ---- 6b PM preview OPEN, then the office applies (ships one of his, re-dates another); then the PM applies
    {
      const S = server([O('WO-801', { step: S8, cienStep: S8 }), O('WO-806'), O('WO-808', { step: S6, cienStep: S6 })]);
      const Of = await office(browser, S), J = await pm(browser, S, JOHN);
      await upload(J.page, [HDR, R('WO-801', A, S8, '2026-11-27'), R('WO-806', A, S7, '2026-11-27'), R('WO-808', A, S7, '2026-11-20'), R('WO-900', A, S5, '2026-11-25')]);
      await officeImport(Of.page, [HDR, R('WO-801', A, S9, '2026-11-20'), R('WO-806', A, S6, '2026-12-04'), R('WO-808', A, S8, '2026-11-20')]);
      rec('6b office applied while the PM preview was open (801 shipped, 806 due 4 Dec, 808 at 8)', !!dbo(S, 'WO-801').shippedAt && dbo(S, 'WO-806').dueDate === '2026-12-04' && dbo(S, 'WO-808').step === S8);
      await J.page.evaluate(() => { document.getElementById('imp-apply').click(); }); await sleep(3500);
      const v = await view(J.page);
      const reshow = !!(v && /changed on another PC|plan changed/i.test(v.t)) && !v.res;
      rec('6b PM Apply: the preview is shown again (another PC changed WO-806 which his upload writes to)', reshow, v && v.t.slice(0, 300));
      rec('6b [MINOR] …the re-shown preview does not say a job was "deleted on another PC" (none was — the office shipped WO-801)', v && !/deleted on another PC/.test(v.t), v && (v.t.match(/[^\n]*deleted on another PC[^\n]*/) || [''])[0]);
      rec('6b …nothing of his applied yet; the office\'s shipment and dates intact', !dbo(S, 'WO-900') && !!dbo(S, 'WO-801').shippedAt && dbo(S, 'WO-806').dueDate === '2026-12-04' && dbo(S, 'WO-808').step === S8);
      rec('6b …WO-801 (now shipped by the office) is listed "office import needed", not applied', v && /WO-801/.test(v.skip));
      if (reshow) { await apply(J.page); }
      rec('6b after a second Apply: his new job + WO-806 step 7 in; 801 still shipped; 808 not moved back', !!dbo(S, 'WO-900') && dbo(S, 'WO-806').step === S7 && !!dbo(S, 'WO-801').shippedAt && dbo(S, 'WO-808').step === S8, JSON.stringify({ 806: dbo(S, 'WO-806').step, 808: dbo(S, 'WO-808').step }));
      // [MAJOR — Garry to decide] the PM's file was exported BEFORE the office's: his older due date replaces the newer Cienapps date
      rec('6b [MAJOR] a PM file older than the office import does not put back the OLD Cienapps due date (27 Nov) over the newer one (4 Dec)', dbo(S, 'WO-806').dueDate === '2026-12-04', 'due now ' + dbo(S, 'WO-806').dueDate + ' — history: ' + JSON.stringify((dbo(S, 'WO-806').log || []).slice(-2).map(l => l.what)));
      await Of.close(); await J.close();
    }
    // ---- 7 an OLD screen (main 50bba85) saving during and after a PM upload
    if (!MAIN50) rec('git show 50bba85:index.html readable', false);
    else {
      const S = server([O('WO-806'), O('WO-830', { notes: '' })]);
      const OLD = await oldScreen(browser, S, 'office'), J = await pm(browser, S, JOHN);
      await upload(J.page, [HDR, R('WO-806', A, S7, '2026-11-27'), R('WO-900', A, S5, '2026-11-25')]);
      // old screen edits a note, its save is held until the PM's Apply has saved
      await OLD.page.evaluate(() => { const o = DB.orders.find(x => x.wo === 'WO-830'); o.notes = 'old screen note 1'; sched(); });
      await apply(J.page); await settle(J.page);
      await sleep(1500); await settle(OLD.page);
      await OLD.page.evaluate(() => { const o = DB.orders.find(x => x.wo === 'WO-3'); o.notes = 'old screen note 2'; sched(); }); await sleep(1800); await settle(OLD.page);
      const o806 = dbo(S, 'WO-806'), o900 = dbo(S, 'WO-900');
      rec('7 old screen saving during / after the PM upload: the PM\'s step, due date, delivery tag, history and new job survive', o806.step === S7 && o806.dueDate === '2026-11-27' && o806.delv === true && (o806.log || []).some(l => /uploaded by John Burke/.test(l.what)) && !!o900 && (o900.log || []).some(l => /uploaded by John Burke/.test(l.what)), JSON.stringify({ step: o806.step, due: o806.dueDate, delv: o806.delv, n900: !!o900 }));
      rec('7 …procAt of the PM\'s jobs survives the old screen\'s save', !!o806.procAt && !!(o900 && o900.procAt));
      rec('7 …and both old-screen notes are saved', dbo(S, 'WO-830').notes === 'old screen note 1' && dbo(S, 'WO-3').notes === 'old screen note 2', JSON.stringify([dbo(S, 'WO-830').notes, dbo(S, 'WO-3').notes]));
      // the old screen then imports the SAME Cienapps file (office) — the PM's history lines stay, nothing double-added
      await officeImport(OLD.page, [HDR, R('WO-806', A, S8, '2026-11-27'), R('WO-900', A, S6, '2026-11-25')]);
      rec('7 old screen\'s office import afterwards works on the PM\'s jobs (806 → 8, 900 → 6), one WO-900 only', dbo(S, 'WO-806').step === S8 && dbo(S, 'WO-900').step === S6 && S.row.orders.filter(o => o.wo === 'WO-900').length === 1);
      rec('7 no page errors (old or new)', !(S.errors || []).length, JSON.stringify(S.errors || []));
      await OLD.close(); await J.close();
    }
    // ---- 17 PM taken off his project (office) while his preview is open → Apply must refuse
    {
      const S = server([O('WO-806')]);
      const J = await pm(browser, S, JOHN);
      await upload(J.page, [HDR, R('WO-806', A, S7, '2026-11-27'), R('WO-900', A, S5, '2026-11-25')]);
      D.update(S.db, 'projects', D.find(S.db, 'projects', 'P1'), { pms: [MARY] }); // the office gives Aderrig to Mary
      await apply(J.page, 8000);
      const v = await view(J.page);
      rec('17 [MINOR] PM taken off the project while his preview was open: Apply does not change the project\'s jobs', dbo(S, 'WO-806').step === S5 && !dbo(S, 'WO-900'), JSON.stringify({ step: dbo(S, 'WO-806').step, n900: !!dbo(S, 'WO-900'), res: v && (v.res || v.head) }));
      await J.close();
    }
    // ---- Export Changes on the office screens after a PM upload: nothing he took FROM Cienapps is listed to send back to Cienapps
    {
      const panels = p => p.evaluate(() => ({ changes: DB.orders.filter(o => origStep[o.wo] !== undefined && origStep[o.wo] !== (o.step || '')).map(o => o.wo),
        wk: DB.orders.filter(o => orig[o.wo] !== undefined && orig[o.wo] !== (o.plannedWeek || '')).map(o => o.wo), ahead: aheadRows().map(o => o.wo), dates: datesToCienRows().map(r => r.wo || (r.o && r.o.wo) || '?') }));
      const S = server([O('WO-806')]);
      const Of = await office(browser, S), J = await pm(browser, S, JOHN);
      await upload(J.page, [HDR, R('WO-806', A, S8, '2026-11-27'), R('WO-900', A, S5, '2026-11-25')]);
      await apply(J.page); await settle(J.page);
      await Of.page.evaluate(() => loadDB()); await sleep(1500);
      const O2 = await office(browser, S);
      const a = await panels(Of.page), b = await panels(O2.page), mine = x => ['WO-806', 'WO-900'].some(w => x.changes.includes(w) || x.wk.includes(w) || x.ahead.includes(w) || x.dates.includes(w));
      rec('Export Changes (office screen open during the upload, and one opened after): the PM\'s Cienapps step / date / new job are not listed to send back', !mine(a) && !mine(b), JSON.stringify({ open: a, fresh: b }));
      await Of.close(); await O2.close(); await J.close();
    }
  } catch (e) { rec('test ran without crashing', false, e && e.stack); }
  await browser.close();
  finish();
})();
