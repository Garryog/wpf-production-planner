// Tester round 3 (11 Dec) — jobs that get NO number because their customer is not linked to (exactly one active) project.
// Round 4 re-point (Garry 11 Dec "All jobs need a customer"): those jobs are now numbered in a customer run; 0 live jobs without a number.
// Live-LIKE fixture (no live data read): 1,196 jobs; 40 projects made 10 Nov, one per customer; ASSUMED: 300 shipped, 6 newer
// customers (60 live jobs) with no project, one older customer that now has TWO active projects (a second phase, 30 live jobs with
// no pid of their own), one project set inactive (20 live jobs). Prints the count per reason + the read-only line to paste in the
// live browser console to get the real number. Fake Supabase only. Run: node tests/seq3/r3-c-nolink.test.js
const X = require('../seq/nlib.js');
const { H, D, rec, sleep } = X;
(async () => {
  const browser = await H.chromium.launch();
  const S = X.makeServer(X.v2Row());
  for (let i = 0; i < 40; i++) D.insert(S.db, 'projects', { id: 'PL' + i, name: 'Site ' + i, customer: 'Cust ' + i, cien_names: ['Cust ' + i], active: i === 39 ? false : true });
  D.insert(S.db, 'projects', { id: 'PL5b', name: 'Site 5 phase 2', customer: 'Cust 5', cien_names: ['Cust 5'] }); // Cust 5 now has two projects
  X.seqRow(S, 'QX', 'PL0', { wo: 'WO-90000', state: 'matched', pos: 1 }); // sequence tables in use
  const t = await X.dev(browser, S, 'office'); const p = t.page;
  for (let i = 0; i < 30 && !(await p.evaluate(() => seqVis() && LST.p.size > 40)); i++) await sleep(150);
  const r = await p.evaluate(() => {
    const os = [];
    for (let i = 0; i < 1196; i++) {
      let cust = 'Cust ' + (i % 40);
      if (i >= 1136) cust = 'New Cust ' + (i % 6);                 // 60 jobs of 6 customers made after 10 Nov
      const shipped = i < 300;
      os.push({ wo: 'WO-' + (90000 + i), customer: (i % 7 === 0 ? ' ' + cust.toUpperCase() + '  ' : cust), title: 'H ' + i, value: 100, hours: 1, step: shipped ? '9. JOB SHIPPED' : '5. WORK ORDER PROCESSED', shippedAt: shipped ? '2026-11-01T09:00:00Z' : undefined, dueDate: '2027-01-11', origDueDate: '2027-01-11', plannedWeek: '' });
    }
    DB.orders = os; seqMapsDrop();
    const live = DB.orders.filter(o => !o.manual && o.wo && !woFinished(o) && !isOnHold(o));
    const none = live.filter(o => !seqNoTxt(o));
    // round 4: recount the expected customer runs FROM THE FIXTURE ITSELF (not from the app): Cust 5 = two active projects,
    // Cust 39 = its only project inactive, New Cust 0..5 = no project; everybody else = their own project
    const expWhy = o => { const c = o.customer.trim().toLowerCase(); if (/^new cust /.test(c)) return 'none'; if (c === 'cust 5') return 'many'; if (c === 'cust 39') return 'inactive'; return ''; };
    const exp = {}, expRuns = {}; live.forEach(o => { const w = expWhy(o); if (!w) return; exp[w] = (exp[w] || 0) + 1; const k = o.customer.trim().toLowerCase(); expRuns[k] = (expRuns[k] || 0) + 1; });
    const got = {}, gotRuns = {}, tipsBad = []; live.forEach(o => { const x = seqNoOf(o); if (!x || !x.cust) return; got[x.why] = (got[x.why] || 0) + 1; gotRuns[x.project.toLowerCase()] = x.of;
      const t = seqNoTip(x); if (!/^Customer sequence \d+ of \d+ · /.test(t)) tipsBad.push(o.wo + ' ' + t); });
    const wrongGroup = live.filter(o => { const x = seqNoOf(o); return x && (!!x.cust) !== !!expWhy(o); }).map(o => o.wo + ' ' + o.customer);
    const runsOk = Object.keys(expRuns).every(k => gotRuns[k] === expRuns[k]) && Object.keys(gotRuns).length === Object.keys(expRuns).length;
    const odd = live.filter(o => /^ /.test(o.customer)).every(o => !!seqNoTxt(o));
    const pn = seqCustHTML(); const pm = /🔢 (\d+) jobs? numbered by customer only — not in a project sequence \((\d+) customers?\)/.exec(pn.replace(/<[^>]+>/g, ''));
    return { live: live.length, numbered: live.length - none.length, none: none.length, exp, got, expRuns, gotRuns, runsOk, wrongGroup: wrongGroup.slice(0, 5), tipsBad: tipsBad.slice(0, 3), spacesCaseOk: odd, panel: pm ? [+pm[1], +pm[2]] : null };
  });
  console.log('NO-LINK ' + JSON.stringify(r));
  const sum = o => Object.values(o).reduce((a, b) => a + b, 0);
  rec('live-like (round 4): 0 of ' + r.live + ' live jobs get NO number', r.none === 0 && r.numbered === r.live, JSON.stringify({ none: r.none, live: r.live }));
  rec('customer runs match the fixture recount: ' + JSON.stringify(r.exp) + ' (not linked = 6 new customers; two+ projects = Cust 5; inactive = Cust 39)', JSON.stringify(Object.keys(r.exp).sort().map(k => [k, r.exp[k]])) === JSON.stringify(Object.keys(r.got).sort().map(k => [k, r.got[k]])) && !r.wrongGroup.length, JSON.stringify({ exp: r.exp, got: r.got, wrongGroup: r.wrongGroup }));
  rec('each customer run is "of" = its own job count (' + Object.keys(r.expRuns).length + ' customers)', r.runsOk, JSON.stringify({ exp: r.expRuns, got: r.gotRuns }));
  rec('every customer-run hover starts "Customer sequence n of m · "', !r.tipsBad.length, JSON.stringify(r.tipsBad));
  rec('Lists home panel: "🔢 ' + sum(r.exp) + ' jobs numbered by customer only … (' + Object.keys(r.expRuns).length + ' customers)"', r.panel && r.panel[0] === sum(r.exp) && r.panel[1] === Object.keys(r.expRuns).length, JSON.stringify(r.panel));
  rec('customer written with extra spaces / capitals (" CUST 3  ") still gets a number (project or customer run)', r.spacesCaseOk);
  console.log('LIVE CONSOLE (read-only, paste on the live site, office screen): ' +
    "(()=>{seqMapsDrop();const L=DB.orders.filter(o=>!o.manual&&o.wo&&!woFinished(o)&&!isOnHold(o));const N=L.filter(o=>!seqNoTxt(o));const c={};L.forEach(o=>{const x=seqNoOf(o);if(x&&x.cust)c[x.why]=(c[x.why]||0)+1;});return {live:L.length,noNumber:N.length,customerRun:c,customers:seqNoMap().cg.size};})()");
  await t.close(); await browser.close(); X.finish();
})().catch(e => { console.error(e); process.exit(1); });
