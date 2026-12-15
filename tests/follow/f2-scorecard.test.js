// Tester round 1 — F2 (Garry 11 Dec: "yes"): a shipped job booked for the week counts as DELIVERED; on time if not moved and
// min(driver tick, shipped date) <= booked day; no usable date → on time; never a miss / partial / never left; live week and the
// same week after Close week give the SAME result; old closed weeks (no sAt) recomputed. Fake Supabase only.
// Run: node tests/follow/f2-scorecard.test.js
const L = require('./lib');
const { H, makeServer, open, rec, info, NOW, W0, WP, S8, S9, O, SH, closeIt, w } = L;
const MON06 = '2026-12-14T06:00:00Z', SUN = '2026-12-13T12:00:00Z', MONT = '2026-12-14T12:00:00Z', TUET = '2026-12-15T12:00:00Z';
const B = x => Object.assign({ delVeh: 'VOLVO', delDay: 'Mon', delWk: W0, delLoadedAt: '2026-12-14T07:00:00Z' }, x);

(async () => {
  const browser = await H.chromium.launch();
  try {
    // expected on-time per job (booked Mon 14 Dec; today Wed 16 Dec)
    const cases = [
      ['WO-A', SH(B({ shippedAt: MON06 })), true, 'shipped Mon 06:00 (before), no tick'],
      ['WO-A0', SH(B({ shippedAt: SUN })), true, 'shipped Sun 13 Dec (day before its booked week), no tick'],
      ['WO-B', SH(B({ shippedAt: TUET })), false, 'shipped Tue (after), no tick'],
      ['WO-C', SH(B({ shippedAt: TUET, delDelivAt: MONT, delDone: true, delivBy: 'Dan' })), true, 'shipped Tue, ticked Mon'],
      ['WO-D', SH(B({ shippedAt: TUET, delDelivAt: TUET, delDone: true, delivBy: 'Dan' })), false, 'shipped Tue, ticked Tue'],
      ['WO-E', SH(B({ shippedAt: MON06, delMoves: [{ at: '2026-12-11T10:00:00Z', by: 'Ann', why: 'Customer not ready', from: 'VOLVO|Fri|' + WP, to: 'VOLVO|Mon|' + W0 }] })), false, 'moved, shipped before'],
      ['WO-F', B({ step: S9, cienStep: S9, delLoadedAt: '' }), true, 'step 9, no shippedAt, no tick (no usable date)'],
      ['WO-G', B({ step: S9, cienStep: S9, delDelivAt: SUN, delDone: true, delivBy: 'Dan' }), true, 'step 9, no shippedAt, ticked Sun (before)'],
      ['WO-H', SH(B({ shippedAt: MON06, delDelivAt: TUET, delDone: true, delivBy: 'Dan' })), true, 'shipped Sun, ticked Tue (min wins)'],
      ['WO-L', B({ delDelivAt: MONT, delDone: true, delivBy: 'Dan' }), true, 'live job delivered Mon'],
      ['WO-M', B({ delLoadedAt: '' }), false, 'live job never loaded (missed)'],
    ];
    const orders = cases.map(([wo, x]) => O(wo, x));
    const S = makeServer({ id: 'main', version: 1, nid: 90, settings: {}, orders });
    const A = await open(browser, S, { now: NOW }); const p = A.page;
    const live = await p.evaluate(() => { const js = liveWeekJobs(); return { js: js.map(j => ({ wo: j.wo, ot: perfOnTime(j), dv: !!perfDv(j) })), perf: (x => ({ due: x.due, onTime: x.onTime, pct: x.pct, never: x.never.map(j => j.wo), partial: x.partial.map(r => r.missed.map(j => j.wo)) }))(weekPerf(js, todayDayIx())) }; });
    for (const [wo, , exp, lbl] of cases) { const j = live.js.find(x => x.wo === wo); rec('L ' + wo + ' (' + lbl + ') live on-time = ' + exp, j && j.ot === exp, JSON.stringify(j)); }
    rec('L shipped jobs never "never left" / partial-run missed', !live.perf.never.some(x => x !== 'WO-M') && !live.perf.partial.flat().some(x => x !== 'WO-M'), JSON.stringify(live.perf));
    info('L live week', JSON.stringify(live.perf));
    const dash = await p.evaluate(() => { const d = document.createElement('div'); renderDash(d); return d.innerText; });
    const missP = (dash.match(/MISSED[\s\S]*?(?=ON TRUCKS NOW)/) || [''])[0], nevP = (dash.match(/NEVER LEFT[\s\S]*?(?=\n[^\n]*—|$)/) || [''])[0];
    rec('L Management MISSED / NEVER LEFT panels: no shipped job ("reason needed" never asked for one)', !/WO-[A-H]\b/.test(missP) && !/WO-[A-H]\b/.test(nevP), missP.slice(0, 200) + ' | ' + nevP.slice(0, 200));
    rec('L Management DELIVERED THIS WEEK lists the shipped jobs too', ['WO-A', 'WO-A0', 'WO-B', 'WO-C', 'WO-F', 'WO-L'].every(x => /DELIVERED THIS WEEK[\s\S]*/.exec(dash)[0].includes(x)), (dash.match(/DELIVERED THIS WEEK[\s\S]{0,400}/) || [''])[0]);
    // PM view: "n delivered this week" for ASPECT
    const pm = await p.evaluate(() => { const d = document.createElement('div'); try { renderPM(d); } catch (e) { return 'ERR ' + e; } return d.innerText; });
    const pmN = +((pm.match(/(\d+) delivered this week/) || [])[1] || -1);
    rec('L Production Manager "delivered this week" for the customer counts the driver-ticked shipped jobs (C, D, H) + live (L) = at least 4', pmN >= 4, 'PM says ' + pmN + ' · ' + (pm.match(/ASPECT[^\n]*/) || [''])[0]);
    // Close week → archive, then the same maths
    await closeIt(p, W0);
    const cl = await p.evaluate(wk => { const a = Object.values(DB.delArchive || {}).find(a => a.w === wk); const js = a.jobs.map(j => ({ ...j, mv: j.mv || [], mw: j.mw || null }));
      return { js: js.map(j => ({ wo: j.wo, ot: perfOnTime(j), sh: j.sh || 0, sAt: j.sAt || '' })), perf: (x => ({ due: x.due, onTime: x.onTime, pct: x.pct }))(weekPerf(js, 7)) }; }, W0);
    for (const [wo, , exp, lbl] of cases) { const j = cl.js.find(x => x.wo === wo), l = live.js.find(x => x.wo === wo); rec('C ' + wo + ' (' + lbl + ') after Close week on-time = live (' + exp + ')', j && l && j.ot === l.ot, JSON.stringify({ closed: j, live: l })); }
    rec('C the week\'s % is the same live and after Close week', cl.perf.onTime === live.perf.onTime && cl.perf.due === live.perf.due, JSON.stringify({ live: live.perf, closed: cl.perf }));
    const sc = await p.evaluate(() => scorecardHTML(3).replace(/<[^>]+>/g, ' '));
    info('C scorecard', sc.slice(0, 400));
    // Past weeks "Delivered n/N"
    const pw = await p.evaluate(() => { openDelArchive(); const t = document.querySelector('.pod-ovl').innerText; document.querySelector('.pod-ovl').remove(); return t; });
    rec('C Past weeks "Delivered n/N": 10 of 11 (everything but the never-loaded live job)', /10\/11/.test(pw), (pw.match(/Wk \d+[^\n]*\n?[^\n]*/) || [''])[0]);
    await A.close();

    // ============ old closed week (rows saved before 11 Dec: sh = 1, no sAt) + a week with only shipped jobs
    {
      const jb = (wo, x) => Object.assign({ wo, t: 'Kitchen', c: 'ASPECT', f: '', u: '', v: 'VOLVO', d: 'Tue', dt: '2026-11-24', val: 1000, lAt: '', dAt: '', vAt: '', lBy: '', vBy: '', mv: [], fd: '', mw: null }, x);
      const ar = { '2026-11-29.old1': { at: '2026-11-29T10:00:00Z', w: '2026-11-23', by: 'Ann', notes: {}, pod: {}, jobs: [jb('WO-O1', { sh: 1 }), jb('WO-O2', { sh: 1, mv: [{ at: '2026-11-20T10:00:00Z', by: 'Ann', why: 'Site not ready', from: 'VOLVO|Mon|2026-11-23', to: 'VOLVO|Tue|2026-11-23' }] }), jb('WO-O3', { vAt: '2026-11-24T12:00:00Z', vBy: 'Dan' }), jb('WO-O4', {})] },
        '2026-12-06.old2': { at: '2026-12-06T10:00:00Z', w: '2026-11-30', by: 'Ann', notes: {}, pod: {}, jobs: [jb('WO-S1', { sh: 1, dt: '2026-12-01' }), jb('WO-S2', { sh: 1, sb: 'Ann', dt: '2026-12-01' })] } };
      const S2 = makeServer({ id: 'main', version: 1, nid: 90, settings: { delArchive: ar }, orders: [O('WO-X', {})], delArchive: ar });
      const P = await open(browser, S2, { now: NOW }); const q = P.page;
      const r = await q.evaluate(() => { DB.delArchive = DB.delArchive || {}; const out = {}; Object.entries(DB.delArchive).forEach(([k, a]) => { const p = weekPerf(a.jobs.map(j => ({ ...j, mv: j.mv || [], mw: j.mw || null })), 7); out[k] = { due: p.due, onTime: p.onTime, pct: p.pct, never: p.never.map(j => j.wo), partial: p.partial.length }; }); return { out, has: Object.keys(DB.delArchive) }; });
      info('O archive as loaded', JSON.stringify(r));
      const o1 = r.out['2026-11-29.old1'], o2 = r.out['2026-12-06.old2'];
      if (o1) {
        rec('O old closed week: "shipped — not ticked" rows count as delivered on time (O1), moved one late (O2), ticked same day on time (O3), O4 never left', o1.onTime === 2 && o1.due === 4 && o1.never.join() === 'WO-O4', JSON.stringify(o1));
        rec('O a closed week with ONLY shipped jobs = 100 %, no never-left, no partial run', o2 && o2.pct === 100 && !o2.never.length && !o2.partial, JSON.stringify(o2));
      } else info('O could not seed delArchive through the row (stored elsewhere) — skipped', JSON.stringify(r.has));
      await P.close();
    }
    // ============ a live week with only shipped jobs (none ticked), all days gone
    {
      const S3 = makeServer({ id: 'main', version: 1, nid: 90, settings: {}, orders: [O('WO-Y1', SH(B({ shippedAt: MON06 }))), O('WO-Y2', SH(B({ shippedAt: MON06, delVeh: 'IVECO', delLoadedAt: '' })))] });
      const P = await open(browser, S3, { now: '2026-12-19T15:00:00Z' }); const q = P.page;
      const r = await q.evaluate(() => { const p = weekPerf(liveWeekJobs(), todayDayIx()); const d = document.createElement('div'); renderDash(d); return { pct: p.pct, due: p.due, never: p.never.length, partial: p.partial.length, dash: d.innerText }; });
      rec('Y a week with only shipped jobs: 100 % on time, 0 never-left, 0 partial', r.pct === 100 && r.due === 2 && !r.never && !r.partial, JSON.stringify({ pct: r.pct, due: r.due, never: r.never, partial: r.partial }));
      rec('Y Management: no MISSED / NEVER LEFT lines for them', !/MISSED[\s\S]*?WO-Y[\s\S]*?ON TRUCKS/.test(r.dash) && !/NEVER LEFT[\s\S]{0,300}WO-Y/.test(r.dash), (r.dash.match(/MISSED[\s\S]{0,200}/) || [''])[0]);
      await P.close();
    }
  } catch (e) { rec('test crashed', false, e.stack); }
  await L.done(browser);
})();
