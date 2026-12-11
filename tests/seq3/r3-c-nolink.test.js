// Tester round 3 (11 Dec) — jobs that get NO number because their customer is not linked to (exactly one active) project.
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
    const why = {}; none.forEach(o => { const many = []; const pr = projForCust(o.customer, lsProjects(true), many); const k = !pr && many.length ? 'customer fits 2+ projects' : pr && pr.active === false ? 'project inactive' : !projForCust(o.customer, lsProjects(true)) ? 'customer not linked to any project' : 'other'; why[k] = (why[k] || 0) + 1; });
    const odd = live.filter(o => /^ /.test(o.customer)).every(o => !!seqNoTxt(o) || !keyProj({ customer: o.customer.trim() }));
    return { live: live.length, numbered: live.length - none.length, none: none.length, why, spacesCaseOk: odd };
  });
  console.log('NO-LINK ' + JSON.stringify(r));
  rec('live-like: ' + r.none + ' of ' + r.live + ' live jobs get NO number (' + JSON.stringify(r.why) + ')', r.none === Object.values(r.why).reduce((a, b) => a + b, 0) && r.why['customer not linked to any project'] === 60 + 21 /* 6 new customers + the inactive project's jobs */, JSON.stringify(r));
  rec('customer written with extra spaces / capitals (" CUST 3  ") still finds its project', r.spacesCaseOk);
  rec('[MEDIUM, report] a customer that now has TWO active projects: its jobs with no project of their own get no number at all (' + (r.why['customer fits 2+ projects'] || 0) + ' jobs here)', !(r.why['customer fits 2+ projects'] > 0), JSON.stringify(r.why));
  console.log('LIVE CONSOLE (read-only, paste on the live site, office screen): ' +
    "(()=>{seqMapsDrop();const L=DB.orders.filter(o=>!o.manual&&o.wo&&!woFinished(o)&&!isOnHold(o));const N=L.filter(o=>!seqNoTxt(o));const c={};N.forEach(o=>{const m=[];const p=projForCust(o.customer,lsProjects(true),m);const k=!p&&m.length?'two+ projects':p&&p.active===false?'inactive':!p?'not linked':'other';c[k]=(c[k]||0)+1;});return {live:L.length,noNumber:N.length,why:c,customers:[...new Set(N.map(o=>o.customer))].length};})()");
  await t.close(); await browser.close(); X.finish();
})().catch(e => { console.error(e); process.exit(1); });
