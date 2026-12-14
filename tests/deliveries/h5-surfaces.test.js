// Tester H5 (4 Dec 2026) — hotfix/deliveries-shipped-always-off: "a shipped job NEVER shows on Deliveries".
// Differential attack: the SAME plan is opened twice (fake Supabase only, never the live project):
//   FULL    = the plan with a dozen shipped jobs in every state (booked / loaded / on the road / delivered / pool / Later /
//             next week / over the year end / past unclosed week / step 9 with no shippedAt / shipped from Deliveries)
//   CONTROL = the same plan with those shipped jobs deleted.
// Every Deliveries surface (week tabs, pool, Later, customer groups, van counts, search, badge, driver phone for every van and
// day, floor screen, Production Manager, PM customers, dashboard, run sheets, poster, Excel export, missed list, week counts)
// must come out IDENTICAL — a shipped job that leaks anywhere (even as a count) shows as a difference.
// Also: rendering writes nothing to the database; the must-not-hide jobs (on hold loaded, delivered-not-shipped, loaded-not-
// shipped, brought back, hand job, P-number) are on screen.
// Run: node tests/deliveries/h5-surfaces.test.js
const H = require('../harness');
const info = (n, d) => console.log('INFO ' + n + (d ? '  -> ' + String(d).replace(/\s+/g, ' ').slice(0, 900) : ''));
const res = []; const rec = (n, ok, d) => { res.push(ok); console.log((ok ? 'PASS ' : 'FAIL ') + n + (d ? '  -> ' + String(d).replace(/\s+/g, ' ').slice(0, 900) : '')); };
const S8 = '8. PALLETED', S9 = '9. JOB SHIPPED', S10 = '10. INSTALLED TO BE INVOICE', S11 = '11. COMPLETED AND INVOICED', S12 = '12. ON HOLD / DELETE';
const W0 = '2026-11-30', W1 = '2026-12-07', WM2 = '2026-11-16', WY = '2027-01-04', W53 = '2026-12-28';
const T = (d, h) => d + 'T' + h + ':00:00Z';
const O = (wo, x) => H.order(Object.assign({ wo, dueDate: '2026-12-03', origDueDate: '2026-12-03', plannedWeek: W0, step: S8, cienStep: S8, delv: true, customer: 'ACME HOMES', title: 'House ' + wo, value: 1000, floor: '1', unit: '2' }, x));
const SH = x => Object.assign({ step: S9, cienStep: S9, shippedAt: '2026-11-20T10:00:00Z', shippedStep: S9, customer: 'ACME HOMES', title: 'Hidden ' }, x);
const HIDDEN = [
  O('ZX01', SH({ delVeh: 'VOLVO', delDay: 'Thu', delWk: W0 })),                                              // booked this week, no tick
  O('ZX02', SH({ delVeh: 'IVECO', delDay: 'Fri', delWk: W0, delLoadedAt: T('2026-12-04', '07'), ldBy: 'Joe' })), // loaded today
  O('ZX03', SH({ delVeh: 'IVECO', delDay: 'Fri', delWk: W0, delLoadedAt: T('2026-12-04', '07'), delDispAt: T('2026-12-04', '08') })), // on the road
  O('ZX04', SH({ delVeh: 'VOLVO', delDay: 'Wed', delWk: W0, delLoadedAt: T('2026-12-02', '07'), delDispAt: T('2026-12-02', '08'), delDelivAt: T('2026-12-02', '12'), delDone: true, delivBy: 'Joe' })),
  O('ZX05', { step: S9, cienStep: S9, delVeh: 'VOLVO', delDay: 'Thu', delWk: W0 }),                         // Cienapps 9, NO shippedAt, no shipBack
  O('ZX06', SH({ step: S10, cienStep: S10, shippedStep: S10, installedAt: '2026-11-22T10:00:00Z' })),       // pool
  O('ZX07', SH({ delVeh: 'ARTIC', delDay: 'Mon', delWk: W1 })),                                              // next week
  O('ZX08', SH({ delVeh: 'ARTIC', delDay: 'Tue', delWk: WY, dueDate: '2027-01-05', origDueDate: '2027-01-05' })), // over the year end
  O('ZX09', SH({ delVeh: 'RENAULT', delDay: 'Tue', delWk: WM2, delLoadedAt: T('2026-11-17', '07') })),      // past unclosed week, loaded (missed?)
  O('ZX10', SH({ delVeh: 'CRAFTER', delDay: 'Sat', delWk: W0, delShipD: { at: T('2026-12-03', '10'), by: 'Ann' } })), // shipped from Deliveries
  O('ZX11', SH({ dueDate: '2027-02-10', origDueDate: '2027-02-10' })),                                        // pool, Later
  O('ZX12', { step: S9, cienStep: S9, dueDate: '2026-12-10', origDueDate: '2026-12-10' }),                   // Cienapps 9, no shippedAt, pool — H5 Minor: still on PM "Coming up" and Production Manager "Due in 7 days, not on a van" (isShipped only)
  O('ZX13', SH({ step: S11, cienStep: S11, shippedStep: S11, delVeh: 'SMART', delDay: 'Mon', delWk: W53 })),// week 53
  O('ZX14', SH({ delVeh: 'VOLVO', delDay: 'Thu', delWk: W0, customer: 'ONLY SHIPPED LTD' })),                 // a customer with only a shipped job
];
const VISIBLE = [
  O('WO-V1', { delVeh: 'VOLVO', delDay: 'Thu', delWk: W0 }),
  O('WO-V2', { delVeh: 'VOLVO', delDay: 'Wed', delWk: W0, delLoadedAt: T('2026-12-02', '07'), delDispAt: T('2026-12-02', '08'), delDelivAt: T('2026-12-02', '12'), delDone: true, delivBy: 'Joe' }), // delivered, not shipped
  O('WO-V3', { delVeh: 'IVECO', delDay: 'Fri', delWk: W0, delLoadedAt: T('2026-12-04', '07') }),               // loaded, not shipped
  O('WO-V4', { step: S12, cienStep: S12, cienHold: true, delVeh: 'ARTIC', delDay: 'Fri', delWk: W0, delLoadedAt: T('2026-12-04', '07') }), // on hold, loaded → stays
  O('P-4321', { step: S8, cienStep: S8, customer: 'ACME HOMES' }),                                             // P-number job, pool
  O('WO-V6', { step: S9, cienStep: S9, shipBack: { at: T('2026-12-01', '10'), by: 'Ann', cs: S9 }, delVeh: 'VOLVO', delDay: 'Thu', delWk: W0 }), // brought back
  O('WO-V7', { delDelivAt: T('2026-12-01', '12'), delDone: true, delivBy: 'Joe' }),                              // delivered in the pool, not shipped
  O('WO-V8', { delVeh: 'ARTIC', delDay: 'Mon', delWk: W1 }),
  O('WO-V9', { delVeh: 'ARTIC', delDay: 'Tue', delWk: WY, dueDate: '2027-01-05', origDueDate: '2027-01-05' }),
  O('WO-V10', { dueDate: '2027-02-10', origDueDate: '2027-02-10' }),
];
const DELX = [{ wo: 'JOB-H1', title: 'Spare doors', customer: 'ACME HOMES', value: 50, manual: true, step: S9, shippedAt: '2026-11-20T10:00:00Z', delVeh: 'VOLVO', delDay: 'Thu', delWk: W0, delDone: false }];
const row = orders => ({ id: 'main', nid: 50, settings: { delx: JSON.parse(JSON.stringify(DELX)) }, orders: JSON.parse(JSON.stringify(orders)) });

// Everything a Deliveries user can see, as text. Times (hh:mm) and "Last update" lines are blanked (the clock moves between pages).
const SNAP = async (W) => {
  const norm = s => String(s || '').replace(/\d{1,2}:\d{2}(:\d{2})?/g, '##:##').replace(/\s+/g, ' ').trim();
  const out = {};
  const wait = ms => new Promise(r => setTimeout(r, ms));
  const capt = [];
  XLSX.writeFile = (wb, name) => capt.push(name + ' ' + JSON.stringify(wb.SheetNames.map(n => XLSX.utils.sheet_to_json(wb.Sheets[n], { header: 1 }))));
  const appTxt = () => { const a = document.getElementById('app').cloneNode(true); a.querySelectorAll('[data-deltab]').forEach(e => e.remove()); return norm(a.textContent); };
  showTab('d');
  for (const t of ['0', '1', '2', '3', '4', '5', 'later']) { delTab = t; render(); await wait(60); out['del:' + t] = appTxt(); }
  delTab = '0'; render(); await wait(60);
  out.tabs = [...document.querySelectorAll('[data-deltab]')].filter(b => b.dataset.deltab !== '-2').map(b => b.dataset.deltab + '=' + norm(b.textContent)).join(' | ');
  out.badge = norm((document.getElementById('delcnt') || {}).textContent);
  for (const q of ['ACME', 'Hidden', 'ZX', 'ONLY SHIPPED']) { delFilter = q; render(); await wait(40); out['search:' + q] = appTxt(); }
  delFilter = ''; render();
  // driver phone: every van, every day this week and next
  const app2 = document.createElement('div');
  localStorage.setItem('wpfDrvName', 'Joe');
  for (const v of DEL_VEH) for (const wk of [W.W0, W.W1]) for (const d of DEL_DAYS) {
    if (wk === W.W0 && DEL_DAYS.indexOf(d) < 4) {/* days already gone fall back to today — still render them */ }
    localStorage.setItem('wpfDrvVeh', v.k); localStorage.setItem('wpfDrvDay', d + '|' + wk); localStorage.removeItem('wpfDrvPick');
    renderDriver(app2); out['drv:' + v.k + ':' + d + ':' + wk] = norm(app2.textContent);
  }
  const f = document.createElement('div'); renderFloor(f); out.floor = norm(f.textContent);
  const pr = document.createElement('div'); renderProd(pr); out.prod = norm(pr.textContent);
  const pm = document.createElement('div'); try { renderPM(pm); pm.querySelectorAll('select').forEach(e => e.remove()); out.pm = norm(pm.textContent); /* the customer picker lists every customer on the planner by design */ } catch (e) { out.pm = 'ERR ' + e.message; }
  const da = document.createElement('div'); try { renderDash(da); out.dash = norm(da.textContent); } catch (e) { out.dash = 'ERR ' + e.message; }
  showTab('d'); delTab = '0'; render();
  for (const wk of [W.WM2, W.W0, W.W1, W.W53, W.WY]) {
    window.__opened = []; printRunSheets(wk); out['run:' + wk] = norm(window.__opened.join(' ').replace(/<[^>]*>/g, ' '));
    window.__opened = []; printPoster(wk); out['poster:' + wk] = norm(window.__opened.join(' ').replace(/<[^>]*>/g, ' '));
    capt.length = 0; exportDeliveries(wk); out['xlsx:' + wk] = norm(capt.join(' '));
    out['cnt:' + wk] = wkCountIn(wk) + ' / ' + DEL_DAYS.map(d => dayVal(d, wk)).join(',');
  }
  out.missed = missedJobs().map(o => o.wo).sort().join(',');
  out.onvan = closeWeekOnVan(W.W0).map(o => o.wo).sort().join(',') + ' | ' + closeWeekOnVan(W.WM2).map(o => o.wo).sort().join(',');
  return out;
};
(async () => {
  const browser = await H.chromium.launch();
  const W = { W0, W1, WM2, WY, W53 };
  const NOW = '2026-12-04T09:00:00Z';
  const full = await H.open({ browser, now: NOW, row: row([...HIDDEN, ...VISIBLE]) });
  const ctrl = await H.open({ browser, now: NOW, row: row(VISIBLE) });
  await full.page.waitForTimeout(1600); await ctrl.page.waitForTimeout(300);
  const p0 = full.server.patches.length;
  const before = await full.page.evaluate(() => JSON.stringify(DB.orders));
  const A = await full.page.evaluate(SNAP, W);
  const B = await ctrl.page.evaluate(SNAP, W);
  await full.page.waitForTimeout(1600);
  const after = await full.page.evaluate(() => JSON.stringify(DB.orders));

  const keys = [...new Set([...Object.keys(A), ...Object.keys(B)])];
  const diff = keys.filter(k => A[k] !== B[k]);
  const show = k => { const a = A[k] || '', b = B[k] || ''; let i = 0; while (i < a.length && a[i] === b[i]) i++; return k + ' :: FULL…' + a.slice(Math.max(0, i - 80), i + 160) + ' ‖ CONTROL…' + b.slice(Math.max(0, i - 80), i + 160); };
  const groups = { 'Deliveries week tabs / Later': k => /^del:/.test(k), 'tab counts': k => k === 'tabs', '🚚 badge': k => k === 'badge', 'search box': k => /^search:/.test(k), 'driver phone': k => /^drv:/.test(k),
    'floor screen': k => k === 'floor', 'Production Manager': k => k === 'prod', 'PM customer view': k => k === 'pm', 'dashboard': k => k === 'dash', 'run sheets': k => /^run:/.test(k), 'poster': k => /^poster:/.test(k),
    'Excel export': k => /^xlsx:/.test(k), 'week counts / day values': k => /^cnt:/.test(k), 'missed list': k => k === 'missed', 'on-van list for Close week': k => k === 'onvan' };
  /* re-pointed (Tester round 1, 14 Dec — shipped follow-ups F1 / F2, Garry 11 Dec): a shipped job booked on a van + day in (or before)
     the week it shipped (delShipBooked) now stays on the DRIVER's run marked 📦 SHIPPED (F1).
     re-pointed again (Tester round 2, 14 Dec — Coder M3 / M5 / M4a 47a5759): the office "delivered this week" surfaces (dashboard,
     Production Manager, PM customer view, scorecard) count exactly shipWkJobs(W0) = the shipped jobs Close week would file for this
     week (booked this week, incl. ones shipped BEFORE their booked week — those are still NOT on the driver's phone). Those rows — and
     only those — are allowed differences there; ZX09 (booked in the never-closed week of 16 Nov) must NOT appear anywhere.
     Every office Deliveries surface must still be identical. */
  const SB = await full.page.evaluate(w0 => DB.orders.filter(o => delShipBooked(o)).map(o => ({ wo: o.wo, k: 'drv:' + o.delVeh + ':' + o.delDay + ':' + slotWk(o), wk: slotWk(o) })), W0);
  const SBW = SB.filter(x => x.wk === W0);
  const AL = await full.page.evaluate(w0 => shipWkJobs(w0).map(o => ({ wo: o.wo, due: !!o.delDay && DEL_DAYS.indexOf(o.delDay) < todayDayIx() })), W0);
  const ALall = AL.map(x => x.wo);
  /* re-pointed (Tester round 3, 14 Dec — Coder 6bb60c4: shipWkJobs is the ONE list Close week files): it now also holds WO-V7, the
     job the driver ticked delivered in the pool on 1 Dec (no van). WO-V7 is in BOTH pages (it is not a shipped job), so it is not a
     FULL-vs-CONTROL difference: the allowed differences are the 7 shipped ZX rows. On-time only counts jobs booked on a day
     (weekPerf: planned = has a day), so V7 adds nothing there — only the 4 ZX rows booked on a day already gone. */
  const CL = await ctrl.page.evaluate(w0 => ({ sw: shipWkJobs(w0).map(o => o.wo), cw: closeWeekJobs(w0).map(o => o.wo) }), W0);
  const CLF = await full.page.evaluate(w0 => closeWeekJobs(w0).map(o => o.wo), W0);
  const ALw = ALall.filter(x => !CL.sw.includes(x)), SBn = AL.filter(x => x.due && ALw.includes(x.wo)).length;
  info('shipWkJobs(W0) (allowed on the office "delivered this week" surfaces)', JSON.stringify(AL) + ' · control page shipWkJobs: ' + JSON.stringify(CL.sw) + ' · on the driver phone (delShipBooked this week): ' + SBW.map(j => j.wo).join(','));
  rec('(re-pointed r3) shipWkJobs(W0) = the 7 shipped jobs booked on a van this week (ZX01 02 03 04 05 10 14) + WO-V7 (pool-delivered 1 Dec, no van) — not ZX09 (old unclosed week), not ZX07 / 08 / 13 (later weeks)', JSON.stringify(ALall.slice().sort()) === JSON.stringify(['WO-V7', 'ZX01', 'ZX02', 'ZX03', 'ZX04', 'ZX05', 'ZX10', 'ZX14']), JSON.stringify(ALall));
  rec('(r3) the control page (no shipped jobs) has WO-V7 in shipWkJobs too, so the FULL-vs-CONTROL difference is exactly the 7 ZX rows', JSON.stringify(CL.sw) === JSON.stringify(['WO-V7']) && ALw.length === 7, JSON.stringify(CL.sw));
  rec('(r3) live = what Close week would file: every shipWkJobs(W0) row is in closeWeekJobs(W0), each once (FULL and CONTROL)', ALall.every(x => CLF.filter(y => y === x).length === 1) && CL.sw.every(x => CL.cw.filter(y => y === x).length === 1) && new Set(CLF).size === CLF.length, JSON.stringify({ full: CLF, ctrl: CL.cw }));
  const sbRow = wo => new RegExp(wo + '(?:(?!ON VAN|ZX\\d\\d|WO-|JOB-)[\\s\\S])*?📦 SHIPPED(?:(?!ON VAN)[\\s\\S])*ON VAN', 'gu');
  const drvNorm = t => SBW.reduce((x, j) => x.replace(sbRow(j.wo), ''), t).replace(/· \d+ jobs?\s*\d+\/\d+ on van/g, '· N jobsN/N on van').replace(/\s+/g, ' ');
  const DSEC = /(✓ DELIVERED THIS WEEK)([\s\S]*?)(?=(?: |^)(?:🪚|📅|👤|Live —)|$)/g;
  const rowRe = wo => new RegExp(wo + '(?:(?!ZX\\d\\d|WO-|JOB-|P-\\d)[\\s\\S])*', 'g');
  const secWos = t => { const out = new Set(); String(t || '').replace(DSEC, (m, h, body) => { (body.match(/ZX\d\d|WO-V\d+|JOB-H\d+|P-\d+/g) || []).forEach(x => out.add(x)); return m; }); return [...out].sort(); };
  const offNorm = t => String(t || '').replace(DSEC, (m, h, body) => h + ALw.reduce((x, wo) => x.replace(rowRe(wo), ''), body).replace(/\s+$/, ''))
    .replace(/\d+%ON TIME THIS WEEK\d+ of \d+ due so far/g, '#ONTIME#').replace(/This week \(so far\)\d+% \d+\/\d+/g, '#SCROW#').replace(/\d+DELIVEREDthis week · €[\d,]+/g, '#DLV#')
    .replace(/\d+ delivered this week/g, '# delivered this week').replace(/ ?👤 [^—👤]+— 0 scheduled · # delivered this week · no earlier deliveries · 0 coming up ✓ DELIVERED THIS WEEK(?= Live|$)/g, '').replace(/\s+/g, ' ').trim();
  const allowed = { 'driver phone': k => drvNorm(A[k] || '') === drvNorm(B[k] || '') && SBW.some(j => j.k === k), 'Production Manager': k => offNorm(A[k] || '') === offNorm(B[k] || ''), 'PM customer view': k => offNorm(A[k] || '') === offNorm(B[k] || ''), 'dashboard': k => offNorm(A[k] || '') === offNorm(B[k] || '') };
  for (const [g, f] of Object.entries(groups)) { const d = diff.filter(f).filter(k => !(allowed[g] && allowed[g](k))); rec('no shipped job shown or counted on: ' + g + (allowed[g] ? ' (apart from the F1 driver rows ' + SBW.map(j => j.wo).join(',') + ' / the shipWkJobs(W0) delivered rows ' + ALw.join(',') + ')' : ''), !d.length, d.slice(0, 3).map(k => show(k) + (allowed[g] ? ' ## NORM FULL ' + offNorm(A[k]).slice(0, 900) + ' ## NORM CTRL ' + offNorm(B[k]).slice(0, 900) : '')).join('  ##  ')); }
  const want = [...secWos(B.dash), ...ALw].sort();
  rec('dashboard ✓ DELIVERED THIS WEEK rows = control rows + exactly shipWkJobs(W0)', JSON.stringify(secWos(A.dash)) === JSON.stringify(want), JSON.stringify({ full: secWos(A.dash), want }));
  rec('PM customer view ✓ DELIVERED THIS WEEK rows (all customers) = control rows + the same shipWkJobs(W0)', JSON.stringify(secWos(A.pm)) === JSON.stringify([...secWos(B.pm), ...ALw].sort()), JSON.stringify({ full: secWos(A.pm), ctrl: secWos(B.pm) }));
  const dlv = t => +((String(t).match(/(\d+)DELIVEREDthis week/) || [])[1]);
  rec('dashboard DELIVERED tile = control + ' + ALw.length, dlv(A.dash) === dlv(B.dash) + ALw.length, dlv(A.dash) + ' vs ' + dlv(B.dash));
  const onT = t => (m => m ? [+m[1], +m[2]] : null)((t || '').match(/ON TIME THIS WEEK(\d+) of (\d+) due so far/));
  rec('F2: on-time this week = control + the ' + SBn + ' shipWkJobs(W0) job(s) already due (on time)', JSON.stringify(onT(A.dash)) === JSON.stringify((onT(B.dash) || [0, 0]).map(n => n + SBn)) && SBn === 4 && JSON.stringify(onT(A.prod)) === JSON.stringify(onT(A.dash)), JSON.stringify({ full: onT(A.dash), prod: onT(A.prod), ctrl: onT(B.dash), SBn }));
  rec('(r3) WO-V7 (pool-delivered 1 Dec, no van) is in ✓ DELIVERED THIS WEEK on dashboard + PM customer view, on BOTH pages, once each', [A.dash, A.pm, B.dash, B.pm].every(t => secWos(t).includes('WO-V7')), JSON.stringify({ fd: secWos(A.dash), fp: secWos(A.pm), cd: secWos(B.dash) }));
  rec('ZX09 (shipped, booked in the old never-closed week of 16 Nov) on none of dashboard / Production Manager / PM customer view', !/ZX09/.test(A.dash + A.prod + A.pm), '');
  const leak = keys.filter(k => { const t = /^drv:/.test(k) ? drvNorm(A[k] || '') : /^(prod|dash|pm)$/.test(k) ? offNorm(A[k] || '') : A[k] || ''; return /ZX\d\d|Hidden ZX/.test(t); });
  rec('no shipped WO number (ZX..) anywhere in any surface text (apart from the F1 / F2 rows above)', !leak.length, leak.slice(0, 6).map(k => k + ': …' + A[k].slice(Math.max(0, A[k].search(/ZX\d\d/) - 120), A[k].search(/ZX\d\d/) + 120)).join(' ## '));
  rec('rendering every surface wrote nothing to the database (no save)', full.server.patches.length === p0, (full.server.patches.length - p0) + ' saves');
  rec('rendering changed no job data in memory', before === after);
  const must = ['WO-V1', 'WO-V2', 'WO-V3', 'WO-V4', 'WO-V6', 'JOB-H1'];
  rec('must-show jobs on this week\'s Deliveries: not shipped, delivered-not-shipped, loaded-not-shipped, on hold + loaded, brought back (shipBack, step 9), hand job with step 9 text', must.every(w => A['del:0'].includes(w)), must.filter(w => !A['del:0'].includes(w)).join(','));
  // RE-POINTED round 5 (H1 rule, Garry 7/10 Dec): delivered-not-shipped with no van is OFF Deliveries (Shipped tab "Delivered — not yet shipped")
  rec('(re-pointed 10 Dec) P-number job P-4321 (step 8) on Deliveries; pool-delivered WO-V7 (no van) NOT on any Deliveries tab', A['del:0'].includes('P-4321') && !Object.keys(A).filter(k => /^del:/.test(k)).some(k => (A[k] || '').includes('WO-V7')), Object.keys(A).filter(k => /^del:/.test(k) && (A[k] || '').includes('WO-V7')).join(','));
  rec('must-show on the driver phone: Volvo Thu shows V1 / V6 / JOB-H1; Iveco Fri shows V3', ['WO-V1', 'WO-V6', 'JOB-H1'].every(w => A['drv:VOLVO:Thu:' + W0].includes(w)) && A['drv:IVECO:Fri:' + W0].includes('WO-V3'), A['drv:VOLVO:Thu:' + W0].slice(0, 400));
  rec('no page errors', !(full.server.errors || []).length && !(ctrl.server.errors || []).length, [...(full.server.errors || []), ...(ctrl.server.errors || [])].join(' | '));
  await full.close(); await ctrl.close(); await browser.close();
  const f = res.filter(x => !x).length; console.log(f ? 'FAILED ' + f + '/' + res.length : 'ALL PASS ' + res.length + '/' + res.length); process.exit(f ? 1 : 0);
})().catch(e => { console.error('FAIL crashed', e); process.exit(1); });
