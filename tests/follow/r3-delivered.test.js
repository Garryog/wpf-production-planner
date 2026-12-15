// Tester round 3 — Coder 6bb60c4 (shipWkJobs is the one list; closeWeekJobs files its shipped jobs from it), 6ef05e1 / 79cbb67
// (shipDayTxt wording; step-filter hidden words). Live "delivered this week" vs what Close week files, with pool-delivered jobs
// (no van) shipped and not shipped, this week and an EARLIER never-closed week; two weeks closed in a row (nothing filed twice);
// a filed pool job re-tagged by the next import. Fake Supabase only. Run: node tests/follow/r3-delivered.test.js
const L = require('./lib');
const { H, makeServer, open, rec, info, NOW, W0, WP, W1, W30, S5, S6, S7, S8, S9, O, SH, HDR, XD, w, who, closeIt, job } = L;
const row = (wo, st) => [wo, 'Kitchen ' + wo, 'ASPECT', XD('2026-12-16'), st, 1000];
const DV = (d, h) => ({ delDelivAt: d + 'T' + (h || '12') + ':00:00Z', delDone: true, delivBy: 'Dan' });
(async () => {
  const browser = await H.chromium.launch();
  try {
    const orders = [
      O('WO-6101', DV('2026-12-15')),                                                    // pool, delivered Tue this week, not shipped
      O('WO-6102', SH(DV('2026-12-15'))),                                                // pool, delivered Tue this week, shipped
      O('WO-6103', Object.assign(DV('2026-12-08'), { customer: 'BETA' })),               // pool, delivered Tue 8 Dec (week never closed), not shipped
      O('WO-6104', SH(Object.assign(DV('2026-12-01'), { customer: 'BETA', shippedAt: '2026-11-30T09:00:00Z' }))), // pool, delivered 1 Dec (never closed), shipped
      O('WO-6105', { delDone: true, delivBy: 'Dan' }),                                   // pool, ticked done with no time (old data), not shipped
      O('WO-6106', Object.assign({ delVeh: 'VOLVO', delDay: 'Mon', delWk: W0 }, DV('2026-12-14', '11'))), // booked Mon this week, delivered (on Deliveries)
      O('WO-6107', SH({ delVeh: 'VOLVO', delDay: 'Mon', delWk: W0, shippedAt: '2026-12-11T09:00:00Z' })), // shipped Fri 11 Dec, booked Mon this week, not ticked
      O('WO-6108', Object.assign({ delVeh: 'IVECO', delDay: 'Tue', delWk: WP }, DV('2026-12-08'))),     // booked last week (never closed), delivered
      O('WO-6109', { delVeh: 'IVECO', delDay: 'Thu', delWk: W0 }),                       // booked Thu this week, not delivered yet
      O('WO-6110', SH({ delVeh: 'IVECO', delDay: 'Fri', delWk: W0, shippedAt: '2026-12-15T09:00:00Z' })), // shipped Tue this week, booked Fri (F1 driver row)
      O('WO-6111', { step: S7, cienStep: S7, delv: false, title: 'Kitchen in Inchicore' }),            // for the step filter
      O('WO-6112', { step: S8, cienStep: '', cienNoStep: '2026-12-15', delv: false, title: 'Plain job' }), // Cienapps step blank
      O('WO-L5', { step: S5, cienStep: S5, delv: false }),
    ];
    const S = makeServer({ id: 'main', version: 1, nid: 90, settings: {}, orders });
    const A = await open(browser, S, { now: NOW }); const p = A.page;
    const live = wk => p.evaluate(wk => {
      const norm = s => String(s || '').replace(/\s+/g, ' ');
      const da = document.createElement('div'); renderDash(da); const pr = document.createElement('div'); renderProd(pr); const pm = document.createElement('div'); try { renderPM(pm); } catch (e) { }
      const sec = t => { const out = []; norm(t).replace(/✓ DELIVERED THIS WEEK([\s\S]*?)(?=(?: |^)(?:🪚|📅|👤|Live —)|$)/g, (m, b) => { (b.match(/WO-\d{4}/g) || []).forEach(x => out.push(x)); return m; }); return [...new Set(out)].sort(); /* titles repeat the WO number */ };
      const perf = weekPerf(liveWeekJobs(wk), 7);
      return { sw: shipWkJobs(wk).map(o => o.wo).sort(), dl: delivThisWk().map(o => o.wo).sort(), cw: closeWeekJobs(wk).map(o => o.wo).sort(),
        tile: +((norm(da.textContent).match(/(\d+)\s*DELIVERED\s*this week/) || [])[1]), dash: sec(da.textContent), pm: sec(pm.textContent), prodTxt: norm(pr.textContent),
        perf: { planned: perf.planned, due: perf.due, onTime: perf.onTime } };
    }, wk);
    const L0 = await live(W0);
    info('LIVE this week', JSON.stringify(L0).slice(0, 900));
    const earlier = ['WO-6103', 'WO-6104', 'WO-6105'];
    const shownEarlier = earlier.filter(x => L0.dl.includes(x));
    info('FOR GARRY: pool deliveries from EARLIER weeks that were never closed, shown live as "delivered this week" (wk of 14 Dec)', shownEarlier.map(x => x + (x === 'WO-6103' ? ' (delivered Tue 8 Dec, not shipped)' : x === 'WO-6104' ? ' (delivered Tue 1 Dec, shipped)' : ' (ticked done, no time recorded)')).join(' · ') + ' — ' + shownEarlier.length + ' of ' + L0.dl.length + ' "delivered this week" rows');
    rec('live "delivered this week" (delivThisWk) = the dashboard rows = the PM customer rows', JSON.stringify(L0.dl) === JSON.stringify(L0.dash) && JSON.stringify(L0.dl) === JSON.stringify(L0.pm), JSON.stringify({ dl: L0.dl, dash: L0.dash, pm: L0.pm }));
    rec('dashboard DELIVERED tile = the number of rows listed', L0.tile === L0.dl.length, L0.tile + ' vs ' + L0.dl.length);
    rec('this week\'s pool deliveries (no van) are in: 6101 not shipped, 6102 shipped', ['WO-6101', 'WO-6102'].every(x => L0.dl.includes(x)), JSON.stringify(L0.dl));
    info('6108 (booked on a van + delivered in the never-closed week of 7 Dec) shown live as "delivered this week": ' + L0.dl.includes('WO-6108') + ' — Close week of 14 Dec does NOT file it (it waits for its own week). Same delAll() "delivered" rule as round 2 (not new).', '');
    rec('6107 shipped Fri 11 Dec, booked Mon this week → in (Close week files it here); 6110 shipped Tue, booked Fri → in', L0.dl.includes('WO-6107') && L0.dl.includes('WO-6110'), JSON.stringify(L0.dl));
    // what Close week files = the delivered/shipped part of closeWeekJobs
    const prodHas = earlier.filter(x => L0.prodTxt.includes(x));
    info('Production Manager screen mentions of the earlier-week pool jobs', JSON.stringify(prodHas));
    // shipDayTxt wording
    const sd = await p.evaluate(() => ({ a: shipDayTxt(DB.orders.find(o => o.wo === 'WO-6110')), b: shipDayTxt(DB.orders.find(o => o.wo === 'WO-6107')), c: shipDayTxt(DB.orders.find(o => o.wo === 'WO-6107'), '2026-12-07'), d: shipDayTxt({ shippedAt: 'nonsense' }), e: shipDayTxt(DB.orders.find(o => o.wo === 'WO-6109')) }));
    rec('shipDayTxt: shipped in the week shown → " Tue" (no date)', sd.a === ' Tue', JSON.stringify(sd));
    rec('shipDayTxt: shipped before the week shown → " Fri 11 Dec"', sd.b === ' Fri 11 Dec', JSON.stringify(sd));
    rec('shipDayTxt: same job, shown in its own week (7 Dec) → " Fri"; bad date / not shipped → ""', sd.c === ' Fri' && sd.d === '' && sd.e === '', JSON.stringify(sd));
    const dashTxt = await p.evaluate(() => { const d = document.createElement('div'); renderDash(d); return d.textContent.replace(/\s+/g, ' '); });
    rec('Management shows "📦 shipped Fri 11 Dec" for 6107 and "📦 shipped Tue" for 6110', /WO-6107[\s\S]{0,300}?📦 shipped Fri 11 Dec/.test(dashTxt) && /WO-6110[\s\S]{0,300}?📦 shipped Tue(?! \d)/.test(dashTxt), (dashTxt.match(/WO-6107[\s\S]{0,200}/) || [''])[0] + ' ## ' + (dashTxt.match(/WO-6110[\s\S]{0,200}/) || [''])[0]);
    // step filter
    const f = q => p.evaluate(q => { showTab('b'); colF = { step: q }; render(); const ids = [...new Set([...document.querySelectorAll('[data-stepsel]')].map(s => s.dataset.stepsel))].sort(); colF = {}; render(); return ids; }, q);
    const sf = {}; for (const q of ['no step', 'nostep', 'cienapps', 'in', 'IN', 'ste', 'no', 'step']) sf[q] = await f(q);
    info('step-filter board matches', JSON.stringify(sf));
    {
      rec('step filter "no step" / "nostep" / "cienapps" find the blank-Cienapps-step job 6112', ['no step', 'nostep', 'cienapps'].every(q => sf[q].includes('WO-6112')), JSON.stringify(sf));
      rec('step filter "in" does not pick 6112 up by the hidden words; finds nothing on step text but genuine matches', !sf.in.includes('WO-6112') && !sf.IN.includes('WO-6112'), JSON.stringify(sf.in));
      info('step filter "no" / "ste" / "step" also hit the hidden words (expected for "no"…)', JSON.stringify({ no: sf.no, ste: sf.ste, step: sf.step }));
    }
    // ===== close this week
    await closeIt(p, W0); await w(1500);
    const arc = await p.evaluate(() => Object.values(DB.delArchive || {}).filter(a => !a.off).map(a => ({ w: a.w, jobs: a.jobs.map(j => ({ wo: j.wo, sh: j.sh || 0, shp: j.shp || 0, vAt: j.vAt, d: j.d })) })));
    const a0 = arc.filter(a => a.w === W0).flatMap(a => a.jobs);
    const filedDel = a0.filter(j => j.vAt || L0.dl.includes(j.wo)).map(j => j.wo).sort();
    info('Past weeks Wk 51 (14 Dec) rows', JSON.stringify(a0));
    rec('after closing: Past weeks holds every live "delivered this week" row, apart from 6108 (booked in the older unclosed week — filed with that week)', L0.dl.filter(x => x !== 'WO-6108').every(x => a0.some(j => j.wo === x)) && !a0.some(j => j.wo === 'WO-6108'), JSON.stringify({ live: L0.dl, filed: a0.map(j => j.wo) }));
    info('FOR GARRY: earlier-week pool deliveries filed in the 14 Dec week by closing it', JSON.stringify(earlier.filter(x => a0.some(j => j.wo === x))));
    const perfC = await p.evaluate(w0 => { const a = Object.values(DB.delArchive).filter(x => x.w === w0 && !x.off).pop(); const pf = weekPerf(a.jobs.map(j => ({ ...j, mv: j.mv || [], mw: j.mw || null })), 7); return { planned: pf.planned, due: pf.due, onTime: pf.onTime }; }, W0);
    rec('scorecard: closed week = live week (planned / due / on time, whole week)', JSON.stringify(perfC) === JSON.stringify(L0.perf), JSON.stringify({ live: L0.perf, closed: perfC }));
    const L1 = await live(W0);
    rec('after closing: nothing left as "delivered this week" except what was not filed', L1.dl.every(x => !a0.some(j => j.wo === x)), JSON.stringify(L1.dl));
    // ===== close the earlier week next (out of order) — nothing filed twice
    await closeIt(p, WP); await w(1500);
    const arc2 = await p.evaluate(() => Object.values(DB.delArchive || {}).filter(a => !a.off).map(a => ({ w: a.w, wos: a.jobs.map(j => j.wo) })));
    const all = arc2.flatMap(a => a.wos), dup = [...new Set(all.filter((x, i) => all.indexOf(x) !== i))];
    info('archive after closing 14 Dec then 7 Dec', JSON.stringify(arc2));
    rec('two weeks closed in a row: no job filed twice', !dup.length, JSON.stringify(dup));
    rec('6108 (booked 7 Dec week) filed in the 7 Dec week', arc2.some(a => a.w === WP && a.wos.includes('WO-6108')), JSON.stringify(arc2));
    // (the next import re-tagging filed jobs: tests/follow/r3-retag.test.js)
    rec('no page errors', !(S.errors || []).length && !(A.server.errors || []).length, (S.errors || []).concat(A.server.errors || []).join(' | '));
    await A.close();
  } catch (e) { rec('test crashed', false, e.stack); }
  await L.done(browser);
})();
