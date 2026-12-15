// Tester round 2 — M3 / M5 / M4a / M4b (Coder 47a5759 + 08745e6): Management, the Production Manager, the PM customer view and the
// scorecard agree on "delivered / on time this week" for the same data; old unclosed weeks stay out; live % == the % after Close
// week for a mixed fixture (shipped before its week, shipped weeks before, step 9 with no shippedAt ticked early / late, ticked +
// shipped, moved, shipped from Deliveries, live delivered, never loaded); Past weeks view + export of rows with shp; an old archive
// (no shp / sAt) shows and exports cell-for-cell as on main. Fake Supabase only. Run: node tests/follow/r2-m345-agree.test.js
const L = require('./lib');
const { H, makeServer, open, rec, info, NOW, W0, WP, W16, S8, S9, O, SH, closeIt, w } = L;
const R1 = (() => { try { return require('child_process').execSync('git show 0e701a3:index.html', { cwd: require('path').resolve(__dirname, '../..'), maxBuffer: 64 << 20 }).toString(); } catch (e) { return null; } })(); // round-1 tip (before M3 / M4 / M5)
const MAIN = (() => { try { return require('child_process').execSync('git show origin/main:index.html', { cwd: require('path').resolve(__dirname, '../..'), maxBuffer: 64 << 20 }).toString(); } catch (e) { return null; } })();
const MON06 = '2026-12-14T06:00:00Z', SUN = '2026-12-13T12:00:00Z', MONT = '2026-12-14T12:00:00Z', TUET = '2026-12-15T12:00:00Z', NOV20 = '2026-11-20T10:00:00Z';
const B = x => Object.assign({ delVeh: 'VOLVO', delDay: 'Mon', delWk: W0, delLoadedAt: '2026-12-14T07:00:00Z' }, x);
const CASES = [
  ['WO-A', SH(B({ shippedAt: SUN })), true, 'shipped Sun (day before its week), no tick'],
  ['WO-A2', SH(B({ shippedAt: NOV20, delDay: 'Tue', delLoadedAt: '' })), true, 'shipped 20 Nov, leftover Tue booking (M4a)'],
  ['WO-B', SH(B({ shippedAt: TUET })), false, 'shipped Tue, booked Mon, no tick'],
  ['WO-G', B({ step: S9, cienStep: S9, delDelivAt: SUN, delDone: true, delivBy: 'Dan' }), true, 'step 9 no shippedAt, ticked Sun'],
  ['WO-G2', B({ step: S9, cienStep: S9, delDelivAt: TUET, delDone: true, delivBy: 'Dan' }), false, 'step 9 no shippedAt, ticked Tue (late)'],
  ['WO-G3', SH(B({ shippedAt: MON06, delDelivAt: TUET, delDone: true, delivBy: 'Dan' })), true, 'shipped Mon 06, ticked Tue (min)'],
  ['WO-E', SH(B({ shippedAt: MON06, delMoves: [{ at: '2026-12-11T10:00:00Z', by: 'Ann', why: 'Customer not ready', from: 'VOLVO|Fri|' + WP, to: 'VOLVO|Mon|' + W0 }] })), false, 'moved, shipped before'],
  ['WO-D', SH(B({ shippedAt: '2026-12-14T10:00:00Z', delLoadedAt: '', delShipD: { at: '2026-12-14T10:00:00Z', by: 'Ann', was: 'VOLVO|Mon|' + W0 } })), true, 'shipped from Deliveries Mon 10:00'],
  ['WO-L', B({ delDelivAt: MONT, delDone: true, delivBy: 'Dan' }), true, 'live delivered Mon'],
  ['WO-M', B({ delLoadedAt: '' }), false, 'live never loaded'],
];
const OTHER = [
  O('WO-Z1', SH({ delVeh: 'IVECO', delDay: 'Wed', delWk: WP, shippedAt: '2026-12-09T10:00:00Z' })),   // old unclosed week 7 Dec
  O('WO-Z2', SH({ delVeh: 'IVECO', delDay: 'Tue', delWk: W16, shippedAt: '2026-11-17T10:00:00Z' })),  // old unclosed week 16 Nov
  O('WO-P', SH({ delDelivAt: MONT, delDone: true, delivBy: 'Dan', shippedAt: MON06 })),                 // shipped, delivered in the pool (no van)
  O('WO-N', B({ delDay: 'Fri', delLoadedAt: '' })),                                                         // later this week (not due)
];
const views = p => p.evaluate(() => {
  const mk = f => { const d = document.createElement('div'); try { f(d); } catch (e) { return 'ERR ' + e; } return d.innerText; };
  const dash = mk(renderDash), prod = mk(renderProd), pm = mk(renderPM), sc = scorecardHTML(3).replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
  const ot = t => (m => m ? m[1] + '/' + m[2] : null)(t.match(/ON TIME THIS WEEK\s*(\d+) of (\d+) due so far/));
  const secW = t => ((t.match(/DELIVERED THIS WEEK([\s\S]*?)(?=\n[^\n]*(?:CUTTING —|📅|🪚|👤)|$)/g) || []).join(' ').match(/WO-(?:A2|G2|G3|[A-Z])(?![0-9])/g) || []).filter((x, i, a) => a.indexOf(x) === i).sort();
  return { dashOT: ot(dash), prodOT: ot(prod), scRow: (sc.match(/This week \(so far\)\s*(\d+)\s*(\d+)%\s*(\d+)\/(\d+)/) || []).slice(1).join(','),
    dashDel: +((dash.match(/(\d+)\s*DELIVERED\s*this week/) || [])[1] ?? -1), pmDel: (pm.match(/(\d+) delivered this week/g) || []).reduce((s, x) => s + parseInt(x, 10), 0),
    dashRows: secW(dash), pmRows: secW(pm), dtw: delivThisWk().map(o => o.wo).sort(), swj: shipWkJobs(thisWk()).map(o => o.wo).sort(),
    live: (x => ({ due: x.due, onTime: x.onTime, pct: x.pct }))(weekPerf(liveWeekJobs(), todayDayIx())), lj: liveWeekJobs().map(j => ({ wo: j.wo, ot: perfOnTime(j) })) };
});
(async () => {
  const browser = await H.chromium.launch();
  try {
    const orders = CASES.map(([wo, x]) => O(wo, x)).concat(OTHER);
    const S = makeServer({ id: 'main', version: 1, nid: 90, settings: {}, orders });
    const A = await open(browser, S, { now: NOW }); const p = A.page;
    const v = await views(p);
    info('live views', JSON.stringify(v).slice(0, 900));
    for (const [wo, , exp, lbl] of CASES) { const j = v.lj.find(x => x.wo === wo); rec('L ' + wo + ' (' + lbl + ') live on-time = ' + exp, j && j.ot === exp, JSON.stringify(j)); }
    const expOT = CASES.filter(c => c[2]).length + '/' + CASES.length;
    rec('L Management ON TIME = Production Manager ON TIME = scorecard row = weekPerf (' + expOT + ')', v.dashOT === expOT && v.prodOT === expOT && v.scRow.endsWith(expOT.replace('/', ',')) && v.live.onTime + '/' + v.live.due === expOT, JSON.stringify({ d: v.dashOT, p: v.prodOT, sc: v.scRow, live: v.live }));
    rec('L old unclosed weeks (Z1 7 Dec, Z2 16 Nov) in none of the week lists', ![...v.dtw, ...v.swj, ...v.dashRows, ...v.pmRows, ...v.lj.map(j => j.wo)].some(x => /WO-Z/.test(x)), JSON.stringify(v.dtw));
    rec('L Management DELIVERED tile = number of rows it lists = PM customer view total "delivered this week"', v.dashDel === v.dtw.length && v.pmDel === v.dashDel, JSON.stringify({ tile: v.dashDel, dtw: v.dtw.length, pm: v.pmDel }));
    rec('L Management and PM customer view list the same delivered rows', JSON.stringify(v.dashRows) === JSON.stringify(v.pmRows), JSON.stringify({ dash: v.dashRows, pm: v.pmRows }));
    info('L shipped-and-delivered in the pool (WO-P, no van) in the live delivered list?', String(v.dtw.includes('WO-P')));
    // close the week
    await closeIt(p, W0);
    const cl = await p.evaluate(wk => { const a = Object.values(DB.delArchive || {}).find(a => a.w === wk); if (!a) return null; const js = a.jobs.map(j => ({ ...j, mv: j.mv || [], mw: j.mw || null }));
      return { rows: a.jobs.map(j => ({ wo: j.wo, sh: j.sh || 0, shp: j.shp || 0, sAt: j.sAt || '' })), js: js.map(j => ({ wo: j.wo, ot: perfOnTime(j) })), perf: (x => ({ due: x.due, onTime: x.onTime, pct: x.pct }))(weekPerf(js, 7)), dlv: a.jobs.filter(j => j.vAt || j.sh || j.shp).length, n: a.jobs.length }; }, W0);
    if (!cl) rec('C Close week filed the week', false);
    else {
      info('C archive rows', JSON.stringify(cl.rows));
      for (const [wo, , exp, lbl] of CASES) { const j = cl.js.find(x => x.wo === wo); rec('C ' + wo + ' (' + lbl + ') closed on-time = ' + exp + ' (= live)', j && j.ot === exp, JSON.stringify(j)); }
      rec('C the week\'s % is the same live and after Close week (due / on time minus the Fri job not yet due)', cl.perf.onTime === v.live.onTime && cl.perf.due === v.live.due + 1, JSON.stringify({ live: v.live, closed: cl.perf }));
      rec('C ticked + shipped rows carry shp (G, G2, G3)', ['WO-G', 'WO-G2', 'WO-G3'].every(x => (cl.rows.find(r => r.wo === x) || {}).shp === 1), JSON.stringify(cl.rows.filter(r => /WO-G/.test(r.wo))));
      rec('C Z1 / Z2 (older unclosed weeks) not filed in this week', !cl.rows.some(r => /WO-Z/.test(r.wo)), '');
      info('C Past weeks "delivered" for the closed week vs live DELIVERED tile', cl.dlv + ' of ' + cl.n + ' vs live tile ' + v.dashDel + ' (live list ' + v.dtw.join(',') + ')');
      rec('C delivered count after closing = the live DELIVERED tile before closing (WO-P: shipped, delivered in the pool with no van — filed by Close week, not in shipWkJobs)', cl.dlv === v.dashDel, cl.dlv + ' vs ' + v.dashDel + ' — filed: ' + cl.rows.map(r => r.wo).join(','));
      // Past weeks view + export
      const pv = await p.evaluate(wk => { const k = Object.keys(DB.delArchive).find(k => DB.delArchive[k].w === wk); openDelArchive(k); const ov = document.querySelector('.pod-ovl'); const t = ov.innerText; let x = null; const ow = XLSX.writeFile; XLSX.writeFile = wb => { x = XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], { header: 1, raw: false }); };
        try { ov.querySelector('[data-arcx="' + k + '"]').click(); } finally { XLSX.writeFile = ow; } ov.remove(); return { t, x }; }, W0);
      const rowOf = wo => (pv.t.split('\n').find(l => l.includes(wo)) || '');
      rec('C Past weeks view: G3 (shipped + ticked) shows the tick by Dan, not "shipped — not ticked"', /Dan/.test(rowOf('WO-G3')) && !/not ticked/.test(rowOf('WO-G3')), rowOf('WO-G3'));
      const xr = wo => JSON.stringify((pv.x || []).find(r => r.includes(wo)) || []);
      rec('C Past weeks export: G3 row has the delivered stamp + Dan; A (no tick) says "shipped — not ticked"; D "shipped from Deliveries by Ann"', /Dan/.test(xr('WO-G3')) && !/not ticked/.test(xr('WO-G3')) && /shipped — not ticked/.test(xr('WO-A')) && /shipped from Deliveries by Ann/.test(xr('WO-D')), xr('WO-G3') + ' ' + xr('WO-A') + ' ' + xr('WO-D'));
      const v2 = await views(p);
      info('after closing: live views', JSON.stringify({ d: v2.dashOT, p: v2.prodOT, sc: v2.scRow, dtw: v2.dtw }));
      info('after closing: scorecard', (await p.evaluate(() => scorecardHTML(3).replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' '))).slice(0, 300));
    }
    rec('no page errors', !(S.errors || []).length && !(A.server.errors || []).length, (S.errors || []).join(' | '));
    await A.close();

    // ===== old archive (rows from before 11 Dec: sh only, no shp / sAt) → Past weeks view + export identical to main
    if (!MAIN) rec('origin/main index.html readable', false);
    else {
      const jb = (wo, x) => Object.assign({ wo, t: 'Kitchen', c: 'ASPECT', f: '', u: '', v: 'VOLVO', d: 'Tue', dt: '2026-11-24', val: 1000, lAt: '', dAt: '', vAt: '', lBy: '', vBy: '', mv: [], fd: '', mw: null }, x);
      const ar = { '2026-11-29.old1': { at: '2026-11-29T10:00:00Z', w: '2026-11-23', by: 'Ann', notes: {}, pod: {}, jobs: [jb('WO-O1', { sh: 1 }), jb('WO-O2', { sh: 1, sb: 'Ann' }), jb('WO-O3', { vAt: '2026-11-24T12:00:00Z', vBy: 'Dan' }), jb('WO-O4', {}), jb('WO-O5', { vAt: '2026-11-25T12:00:00Z', vBy: 'Dan', mv: [{ at: '2026-11-20T10:00:00Z', by: 'Ann', why: 'Site', from: 'VOLVO|Mon|2026-11-23', to: 'VOLVO|Tue|2026-11-23' }] })] } };
      const grab = async html => { const S2 = makeServer({ id: 'main', version: 1, nid: 90, settings: { delArchive: ar }, orders: [O('WO-X', {})] }); const t = await open(browser, S2, { now: NOW });
        if (html) { await t.page.route(u => /^https:\/\/wpf\.test\/(\?.*)?$/.test(String(u)), r => r.fulfill({ status: 200, contentType: 'text/html', body: html })); await t.page.goto('https://wpf.test/?view=office'); await t.page.waitForFunction(() => typeof analyzeImport === 'function'); await t.page.evaluate(() => loadDB()); await w(400); }
        const r = await t.page.evaluate(() => { const k = Object.keys(DB.delArchive || {})[0]; if (!k) return null; openDelArchive(k); const ov = document.querySelector('.pod-ovl'); const txt = ov.innerText.replace(/\d{1,2}:\d{2}/g, 'HH:MM'); let x = null; const ow = XLSX.writeFile; XLSX.writeFile = wb => { x = wb.SheetNames.map(n => XLSX.utils.sheet_to_json(wb.Sheets[n], { header: 1, raw: false })); };
          try { ov.querySelector('[data-arcx]').click(); } finally { XLSX.writeFile = ow; } ov.remove(); const sc = scorecardHTML(8).replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').replace(/\d{1,2}:\d{2}/g, 'HH:MM'); return { txt, x: JSON.stringify(x), sc }; });
        await t.close(); return r; };
      const TO = (pr, n) => Promise.race([pr, new Promise(r => setTimeout(() => { info('O grab ' + n + ' timed out'); r(null); }, 120000))]);
      const m = await TO(grab(MAIN), 'main'); info('O main grabbed'); const r1 = R1 ? await TO(grab(R1), 'r1') : null; info('O r1 grabbed'); const b = await TO(grab(null), 'branch'); info('O branch grabbed');
      const df = (x, y) => { let i = 0; while (i < Math.max(x.length, y.length) && x[i] === y[i]) i++; return 'A …' + x.slice(Math.max(0, i - 80), i + 120) + ' ‖ B …' + y.slice(Math.max(0, i - 80), i + 120); };
      rec('O old archive: Past weeks view, export and scorecard identical to the round-1 tip (M4b / M3 change nothing for rows without shp / sAt)', r1 && b && r1.txt === b.txt && r1.x === b.x && r1.sc === b.sc, r1 && b ? (r1.txt !== b.txt ? df(r1.txt, b.txt) : r1.x !== b.x ? df(r1.x, b.x) : df(r1.sc, b.sc)) : 'null');
      rec('O old archive vs main: view identical apart from the F2 delivered count (main 2/5, branch 4/5: "shipped — not ticked" counts as delivered)', m && b && m.txt.replace(/(\s)2\/5(\s)/, '$14/5$2') === b.txt, m && b ? df(m.txt, b.txt) : 'null');
      rec('O old archive: Past weeks export identical to main', m && b && m.x === b.x, m && b ? df(m.x, b.x) : '');
      const scw = s => (s.match(/Wk 48[^W]*/) || [''])[0];
      info('O scorecard row Wk 48: main vs branch', scw(m.sc) + ' ‖ ' + scw(b.sc));
    }
  } catch (e) { rec('test crashed', false, e.stack); }
  await L.done(browser);
})();
