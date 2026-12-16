// Tester — PM upload, attack 1: scope. Other PMs' rows never touched; ship / hold / release / reversal rows leave the job
// byte-for-byte as it was (cienStep, cienShipped, cienNoStep, procAt, dates, log) and the NEXT office import of the same file still
// ships / holds / releases / reverses them; filtered file (no F5 warning, jobs not in the file untouched); step 7 auto-tags like the
// office import; shipped-here variants (installed, complete, Undo complete, brought back, step 12 set in the planner).
// Fake Supabase only. Run: node tests/pm-upload/a1-scope.test.js
const L0 = require('./lib');
const { H, sleep, A, L, JOHN, HDR, S5, S6, S7, S8, S9, S10, S11, S12, O, R, server, pm, office, upload, view, apply, officeImport, dbo, pageo, diffKeys, rec, finish } = L0;
const T = '2026-10-10T10:00:00Z';
(async () => {
  const browser = await H.chromium.launch();
  try {
    const orders = [
      O('WO-801', { step: S8, cienStep: S8, title: 'SHIP ME' }),                                         // file 9 → office ships
      O('WO-802', { step: S6, cienStep: S6, delv: true, title: 'HOLD ME' }),                             // file 12 → office holds
      O('WO-803', { step: S6, cienStep: S12, cienHold: true, holdAt: T, title: 'RELEASE ME' }),          // held, file 7 → office releases
      O('WO-804', { step: S9, cienStep: S9, cienShipped: S9, shippedAt: T, shippedStep: S9, title: 'REVERSE ME' }), // file 7 → office reverses
      O('WO-805', { customer: L, title: 'LUCAN JOB' }),                                                   // Mary's project, file 7
      O('WO-806', { title: 'MINE FWD' }),                                                                 // John's, file 7 → moves, auto-tag
      O('WO-807', { pid: 'P2', customer: A, title: 'PID P2' }),                                           // pid says Mary's project although the customer is John's
      O('WO-808', { step: S9, cienStep: S7, shippedAt: T, shippedStep: S9, plShip: { at: T, by: 'Op' }, title: 'HAND SHIPPED' }), // file 8
      O('WO-809', { step: S7, cienStep: S7, delv: true, installedAt: T, title: 'INSTALLED MARK' }),     // installed mark (no ship) file 8
      O('WO-810', { step: S8, cienStep: S8, completeOverride: S11, title: 'UNDO COMPLETE' }),            // "Undo complete" kept, file 8
      O('WO-811', { step: S9, cienStep: S9, cienShipped: S9, shipBack: { at: T, by: 'Ann', cs: S9 }, title: 'BROUGHT BACK' }), // brought back, Cienapps still 9 → file 9
      O('WO-812', { step: S12, cienStep: S6, title: 'HELD IN PLANNER' }),                                // step 12 set in the planner only; file 8
      O('WO-813', { step: S6, cienStep: S6, cienNoStep: '2026-10-01', title: 'BLANK STEP MARK', delv: true }), // file 10 (ship) — blank-step mark must stay
      O('WO-814', { step: S9, cienStep: S9, cienShipped: S9, shippedAt: T, shippedStep: S9, title: 'ALREADY SHIPPED' }), // file 9 = nothing for anyone to do
      O('WO-815', { step: S8, cienStep: S8, delv: true, title: 'MINE UNCHANGED' }),                                  // file the same
    ];
    const FILE = [HDR,
      R('WO-801', A, S9, '2026-11-27', { title: 'SHIP ME' }), R('WO-802', A, S12, '2026-11-27', { title: 'HOLD ME' }), R('WO-803', A, S7, '2026-11-27', { title: 'RELEASE ME' }),
      R('WO-804', A, S7, '2026-11-27', { title: 'REVERSE ME' }), R('WO-805', L, S7, '2026-11-27', { title: 'LUCAN JOB' }), R('WO-806', A, S7, '2026-11-27', { title: 'MINE FWD' }),
      R('WO-807', A, S7, '2026-11-27', { title: 'PID P2' }), R('WO-808', A, S8, '2026-11-27', { title: 'HAND SHIPPED' }), R('WO-809', A, S8, '2026-11-27', { title: 'INSTALLED MARK' }),
      R('WO-810', A, S8, '2026-11-27', { title: 'UNDO COMPLETE' }), R('WO-811', A, S9, '2026-11-20', { title: 'BROUGHT BACK' }) /* round 2 re-point: same due date as the job, so the office import has nothing to do to it (the date-differs variant is in a6-round2) */, R('WO-812', A, S8, '2026-11-27', { title: 'HELD IN PLANNER' }),
      R('WO-813', A, S10, '2026-11-27', { title: 'BLANK STEP MARK' }), R('WO-814', A, S9, '2026-11-20', { title: 'ALREADY SHIPPED' }), R('WO-815', A, S8, '2026-11-20', { title: 'MINE UNCHANGED' }),
      R('WO-900', A, S7, '2026-11-25', { title: 'NEW MINE AT 7' }), R('WO-901', L, S5, '2026-11-25', { title: 'NEW LUCAN' }), R('WO-902', A, S9, '2026-11-25', { title: 'NEW ALREADY SHIPPED' }),
      R('WO-903', A, S12, '2026-11-25', { title: 'NEW ON HOLD' }), R('WO-D-904', A, '1. DRAWING', '2026-11-25', { title: 'NEW DRAWING' }),
      R('WO-905', A, S5, '2026-11-25', { title: 'NEW MINE AT 5' })];
    const LEFT = ['WO-801', 'WO-802', 'WO-803', 'WO-804', 'WO-805', 'WO-807', 'WO-808', 'WO-809', 'WO-810', 'WO-811', 'WO-812', 'WO-813', 'WO-814'];
    const S = server(orders);
    const J = await pm(browser, S, JOHN); const p = J.page;
    const before = Object.fromEntries(LEFT.concat('WO-3', 'WO-4', 'WO-5', 'WO-6', 'WO-815').map(w => [w, dbo(S, w)]));
    await upload(p, FILE);
    const v = await view(p);
    rec('preview opens in the PM window with the scope header', v && /^Your projects only: 2 new · \d+ updated · \d+ unchanged · \d+ need the office import/.test(v.head), v && v.head);
    const plan = await p.evaluate(() => IMPPLAN && { skip: IMPPLAN.pmSkip.map(s => s.wo + ':' + s.why), add: IMPPLAN.newOrders.map(o => o.wo), upd: IMPPLAN.updates.map(u => u.wo), ex: IMPPLAN.counts.excluded });
    const why = w => ((plan && plan.skip) || []).find(s => s.startsWith(w + ':'));
    rec('1 other PM: existing job of Mary\'s project skipped as "another PM\'s project"', why('WO-805') === 'WO-805:other', JSON.stringify(plan));
    rec('1 other PM: new job of Mary\'s project skipped as "another PM\'s project"', why('WO-901') === 'WO-901:other');
    rec('1 other PM: a job whose pid is Mary\'s project (customer John\'s) is skipped', why('WO-807') === 'WO-807:other', why('WO-807'));
    rec('2 ship / hold / release / reversal reasons', why('WO-801') === 'WO-801:ship' && why('WO-802') === 'WO-802:hold' && why('WO-803') === 'WO-803:release' && why('WO-804') === 'WO-804:reversal' && why('WO-813') === 'WO-813:ship');
    rec('shipped-here variants skipped: hand shipped, installed mark, Undo complete', why('WO-808') === 'WO-808:shippedHere' && why('WO-809') === 'WO-809:shippedHere' && why('WO-810') === 'WO-810:shippedHere', [why('WO-808'), why('WO-809'), why('WO-810')].join());
    rec('brought-back job with Cienapps still 9: not shipped again and not changed by the PM upload', !plan.upd.includes('WO-811') && !plan.add.includes('WO-811'), why('WO-811') + ' upd=' + plan.upd.join());
    rec('new: drawing-stage and on-hold new jobs skipped; new job Cienapps already has shipped is "not added" (not an office-import row)', why('WO-D-904') === 'WO-D-904:draw' && why('WO-903') === 'WO-903:hold' && !why('WO-902') && !plan.add.includes('WO-902'));
    rec('his new jobs at 5 and 7 are added; his job WO-806 updated', plan.add.join() === 'WO-900,WO-905' && plan.upd.includes('WO-806') && !plan.upd.some(w => w !== 'WO-806' && w !== 'WO-812'), JSON.stringify(plan));
    // [Garry: "a row that would ... release a hold" is office only] a job set to 12 ON HOLD in the planner (Cienapps 6) must not be released by the PM's file
    rec('[MINOR] a job at 12 ON HOLD in the planner only (old data: step 12 with no cienHold marker) is NOT taken off hold by the PM upload (release is office only)', !!why('WO-812') && !plan.upd.includes('WO-812'), why('WO-812') + ' upd=' + plan.upd.join());
    // [MINOR] an already-shipped job whose file row says the same shipped step: neither import has anything to do — not "office import needed"
    rec('[MINOR] a job already shipped here with the same Cienapps step 9 (or brought back while Cienapps is still 9) is not counted "would ship / office import needed" — the office import does nothing to it either', !why('WO-814') && !why('WO-811'), why('WO-814') + ' ' + why('WO-811') + ' — ' + (v && v.skip.split('\n')[0]));
    rec('no F5 "filtered file" warning in a PM upload', v && !v.onestep);
    await apply(p);
    const v2 = await view(p);
    rec('applied: result line', v2 && /✓ Upload applied — your projects only: 2 added · \d+ updated/.test(v2.res), v2 && v2.res);
    const after = Object.fromEntries(Object.keys(before).map(w => [w, dbo(S, w)]));
    const changed = Object.keys(before).filter(w => JSON.stringify(before[w]) !== JSON.stringify(after[w]));
    rec('2 every left-out job is byte-identical in the DATABASE after the PM upload (cienStep, cienShipped, cienNoStep, procAt, dates, log …)', changed.filter(w => w !== 'WO-812').length === 0, changed.map(w => w + ' {' + diffKeys(before[w], after[w]).join('; ') + '}').join(' | '));
    rec('9 jobs not in the file (WO-3 / WO-4 / WO-5 / WO-6) untouched', ['WO-3', 'WO-4', 'WO-5', 'WO-6'].every(w => !changed.includes(w)));
    rec('his unchanged job untouched (no procAt stamp on a row with nothing to change)', !changed.includes('WO-815'), diffKeys(before['WO-815'], after['WO-815']).join('; '));
    const o806 = dbo(S, 'WO-806'), o900 = dbo(S, 'WO-900'), o905 = dbo(S, 'WO-905');
    rec('10 his job 5 → 7 auto-tagged for delivery, due date taken, history names him, by (import)', o806 && o806.step === S7 && o806.delv === true && o806.dueDate === '2026-11-27' && (o806.log || []).some(l => l.by === '(import)' && /^Cienapps import \(uploaded by John Burke, PM\): /.test(l.what)), JSON.stringify(o806 && { step: o806.step, delv: o806.delv, due: o806.dueDate, log: o806.log }));
    rec('10 his NEW job at 7 auto-tagged for delivery, added with his name', o900 && o900.delv === true && o900.step === S7 && (o900.log || []).some(l => l.what === 'Added by Cienapps import (uploaded by John Burke, PM)' && l.by === '(import)'), JSON.stringify(o900 && { delv: o900.delv, log: o900.log }));
    rec('procAt stamped on his updated / added jobs only', !!(o806 && o806.procAt) && !!(o900 && o900.procAt) && !!(o905 && o905.procAt));
    rec('Mary\'s new job and the drawing / on-hold / already-shipped new jobs NOT added', ['WO-901', 'WO-902', 'WO-903', 'WO-D-904'].every(w => !dbo(S, w)));
    rec('drawSeen not written by the PM upload', !(S.row.settings || {}).drawSeen, JSON.stringify((S.row.settings || {}).drawSeen));

    // ---- the NEXT office import of the same file still does all of it
    const Of = await office(browser, S); const q = Of.page;
    await officeImport(q, FILE);
    const g = w => dbo(S, w);
    rec('2 office import afterwards: WO-801 shipped', !!g('WO-801').shippedAt && g('WO-801').cienShipped === S9, JSON.stringify({ s: g('WO-801').shippedAt, c: g('WO-801').cienShipped }));
    rec('2 office import afterwards: WO-802 on hold', g('WO-802').cienHold === true);
    rec('2 office import afterwards: WO-803 released (step 7)', !g('WO-803').cienHold && g('WO-803').step === S7, JSON.stringify({ h: g('WO-803').cienHold, s: g('WO-803').step }));
    rec('2 office import afterwards: WO-804 shipment reversed (back at 7, not shipped)', !g('WO-804').shippedAt && g('WO-804').step === S7);
    rec('2 office import afterwards: WO-811 (brought back, Cienapps still 9) is NOT shipped again — the office import does nothing to it either', !g('WO-811').shippedAt && g('WO-811').step === S9, JSON.stringify({ s: g('WO-811').shippedAt, st: g('WO-811').step }));
    rec('2 office import afterwards: WO-813 shipped, blank-step mark cleared', !!g('WO-813').shippedAt && !g('WO-813').cienNoStep);
    rec('1 office import afterwards updates Mary\'s job and adds her new one', g('WO-805').step === S7 && !!g('WO-901'));
    rec('no page errors', !(S.errors || []).length, JSON.stringify(S.errors || []));
    await J.close(); await Of.close();

    // ---- 9 a ONE-step file for one project only (all 7): no F5 warning, nothing outside the file touched
    const S2 = server([O('WO-701', { step: S5 }), O('WO-702', { step: S6, cienStep: S6 }), O('WO-703', { customer: L })]);
    const J2 = await pm(browser, S2, JOHN);
    const b2 = Object.fromEntries(['WO-702', 'WO-703', 'WO-3', 'WO-4'].map(w => [w, dbo(S2, w)]));
    await upload(J2.page, [HDR, R('WO-701', A, S7, '2026-11-20')]);
    const v3 = await view(J2.page);
    rec('9 one-step one-project file: no F5 warning, Apply enabled', v3 && !v3.onestep && !v3.dis && /1 change/.test(v3.ap), JSON.stringify(v3 && { ap: v3.ap, os: v3.onestep }));
    const conf = await J2.page.evaluate(() => { window.__asked = []; window.confirm = m => { window.__asked.push(String(m)); return true; }; return 1; });
    await apply(J2.page);
    rec('9 … no "filtered file" confirm at Apply', !(await J2.page.evaluate(() => window.__asked.filter(m => /filtered|only contains jobs at step/i.test(m)).length)));
    rec('9 … WO-701 moved to 7; WO-702 / WO-703 / WO-3 / WO-4 untouched', dbo(S2, 'WO-701').step === S7 && Object.keys(b2).every(w => JSON.stringify(b2[w]) === JSON.stringify(dbo(S2, w))), Object.keys(b2).filter(w => JSON.stringify(b2[w]) !== JSON.stringify(dbo(S2, w))).join());
    await J2.close();

    // ---- 10 office import of the same step-7 rows tags the same way (parity)
    const S3 = server([O('WO-806', { title: 'MINE FWD' })]);
    const Of3 = await office(browser, S3);
    await officeImport(Of3.page, [HDR, R('WO-806', A, S7, '2026-11-27', { title: 'MINE FWD' }), R('WO-900', A, S7, '2026-11-25', { title: 'NEW MINE AT 7' })]);
    rec('10 parity: the office import tags the same two jobs (delv) as the PM upload did', dbo(S3, 'WO-806').delv === true && dbo(S3, 'WO-900').delv === true);
    await Of3.close();
  } catch (e) { rec('test ran without crashing', false, e && e.stack); }
  await browser.close();
  finish();
})();
