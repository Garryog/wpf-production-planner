// Tester round 4 (11 Dec) — "All jobs need a customer": customer runs (a live job with no usable project numbered per customer).
// 1. property test over random fixtures: blank customer, a customer that fits 2 / 3 projects, inactive project, own pid on an
//    inactive project, spelling variants (" CUST 3  " / "Cust 3"), similar names ("Smith Ltd" / "Smith Ltd (Galway)"), accents.
// 2. link / unlink the customer, project inactive / active while screens are open: this PC at once, a second PC after its poll.
// 3. Lists home "numbered by customer only" panel: counts = hovers, reason wording, escaping, >40 WOs, stays open, hidden at 0,
//    390 px, roles. 4. Same number on board / Deliveries / lists / saw / stores / floor / PM / run sheet print; Shipped no number.
// Fake Supabase only. Run: node tests/seq3/r4-a-custrun.test.js
const X = require('../seq/nlib.js');
const { H, D, rec, sleep } = X;
const XSS = '<img src=x onerror="window.__xss=(window.__xss||0)+1">';
const WK = '2026-10-19';
(async () => {
  const browser = await H.chromium.launch();

  // ================= 1. property test (in the page, random fixtures)
  {
    const S = X.makeServer(X.v2Row()); X.seqRow(S, 'QX', 'P1', { wo: 'WO-3', state: 'matched', pos: 1 });
    const t = await X.dev(browser, S, 'office'); const p = t.page;
    for (let i = 0; i < 30 && !(await p.evaluate(() => seqVis() && LST.sq.size > 0)); i++) await sleep(150);
    const prop = await p.evaluate(() => {
      const keepP = new Map(LST.p);
      const PJ = [
        { id: 'PA', name: 'Alpha Site', customer: 'Alpha Homes', cien_names: ['Alpha Homes'] },
        { id: 'PB1', name: 'Beta North', customer: 'Beta Homes', cien_names: ['Beta Homes'] }, { id: 'PB2', name: 'Beta South', customer: 'Beta Homes', cien_names: ['Beta Homes'] },
        { id: 'PC1', name: 'Gamma 1', customer: 'Gamma Homes', cien_names: ['Gamma Homes'] }, { id: 'PC2', name: 'Gamma 2', customer: 'Gamma Homes', cien_names: ['Gamma Homes'] }, { id: 'PC3', name: 'Gamma 3', customer: 'Gamma Homes', cien_names: ['Gamma Homes'] },
        { id: 'PI', name: 'Iota Old', customer: 'Iota Homes', cien_names: ['Iota Homes'], active: false }];
      PJ.forEach(x => LST.p.set(x.id, x));
      const CUS = ['Alpha Homes', ' ALPHA HOMES  ', 'Beta Homes', 'Gamma Homes', 'Iota Homes', 'Aderrig Homes', '', '   ', 'Nobody', ' NOBODY ', 'Smith Ltd', 'Smith Ltd (Galway)',
        "O'Grady & Sons", "O'Grady and Sons", 'Cust 3', ' CUST 3  ', 'Cust 3 Ltd'];
      const bad = []; let seed = 4242; const rnd = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648; const pick = a => a[Math.floor(rnd() * a.length)];
      let jobsSeen = 0, custSeen = 0;
      for (let it = 0; it < 150; it++) {
        const orders = [], rows = [];
        for (let i = 0; i < 5 + Math.floor(rnd() * 40); i++) {
          const o = { wo: (rnd() < .1 ? 'P-' : 'WO-') + (100 + Math.floor(rnd() * 900)) + '-' + i, customer: pick(CUS), value: 1, hours: 1, step: '3. IN PRODUCTION', dueDate: '2026-11-20' };
          const r = rnd(); if (r < .08) o.shippedAt = '2026-10-01T00:00:00Z'; else if (r < .13) o.cienHold = true; else if (r < .16) o.manual = true; else if (r < .26) o.pid = pick(['PA', 'PI', 'PB1', 'P1', 'PZ-gone']);
          orders.push(o);
          if (rnd() < .3) rows.push({ id: 'r' + it + '-' + i, project_id: pick(['PA', 'PB1', 'P1', 'PI']), wo: o.wo, state: rnd() < .1 ? 'removed' : 'matched', pos: Math.floor(rnd() * 50), version: 1 });
        }
        DB.orders = orders; LST.sq.clear(); rows.forEach(r => LST.sq.set(r.id, r)); seqMapsDrop();
        const m = seqNoMap(), gone = seqWoGone();
        // (a) every live non-hand non-hold job has exactly one number (exception kept: PM took it out of its project)
        orders.forEach(o => { if (o.manual || isOnHold(o) || woFinished(o)) { if (seqNoOf(o)) bad.push(it + ' numbered but hand/hold/shipped ' + o.wo); return; }
          jobsSeen++; const x = seqNoOf(o); if (x) { if (x.cust) custSeen++; return; }
          const k = seqWoK(o.wo); const inGone = [...gone.values()].some(s => s.has(k)); if (!inGone) bad.push(it + ' NO number ' + o.wo + ' ' + JSON.stringify(o.customer) + ' pid ' + o.pid); });
        // (b) every group 1..of, no gaps / duplicates; project ids and customer keys never the same group
        const byG = new Map(); m.wo.forEach((v, k) => { if (!byG.has(v.pid)) byG.set(v.pid, []); byG.get(v.pid).push(v.n); });
        m.row.forEach((v, id) => { if (!v.n) return; const r = LST.sq.get(id); const g = r.project_id; if (!r.wo) { if (!byG.has(g)) byG.set(g, []); byG.get(g).push(v.n); } });
        byG.forEach((ns, g) => { const s = ns.slice().sort((a, b) => a - b); if (!s.every((x, i) => x === i + 1) || s.length !== (m.of.get(g) || 0)) bad.push(it + ' group ' + g + ' numbers ' + JSON.stringify(s) + ' of ' + m.of.get(g)); });
        [...m.cg.keys()].forEach(k => { if (!k.startsWith('cust:') || LST.p.has(k)) bad.push(it + ' bad customer key ' + k); });
        // (c) a customer-run job really has no usable project; a project job is never in a customer run
        orders.forEach(o => { const x = seqNoOf(o); if (!x) return; const P = o.pid ? LST.p.get(o.pid) : null;
          if (x.cust) { if (o.pid && P && P.active !== false && !seqWoRow(o.wo)) bad.push(it + ' own active pid but customer run ' + o.wo);
            if (!o.pid && o.customer.trim()) { const mn = []; const pr = projForCust(o.customer, lsProjects(), mn); if (pr && !seqWoRow(o.wo)) bad.push(it + ' linked customer in customer run ' + o.wo + ' ' + o.customer); }
            if (x.why === 'many' && !(x.pn >= 2)) bad.push(it + ' many without pn ' + o.wo); }
          else if (o.pid && P && P.active === false && !seqWoRow(o.wo)) bad.push(it + ' inactive pid but project number ' + o.wo); });
        // (d) one customer run = one customer as projForCust reads it; similar names stay apart
        m.cg.forEach((g, k) => { const ks = new Set(g.jobs.map(o => sgPh(sgNorm(o.customer)))); if (ks.size !== 1) bad.push(it + ' run ' + k + ' mixes ' + [...ks].join(' / ')); });
        const smith = orders.filter(o => /^Smith Ltd/.test(o.customer) && seqNoOf(o) && seqNoOf(o).cust).map(o => [o.customer, seqNoOf(o).pid]);
        if (smith.some(([c, k]) => smith.some(([c2, k2]) => c !== c2 && k === k2))) bad.push(it + ' Smith Ltd and Smith Ltd (Galway) merged');
      }
      // determinism: same fixture reversed (another PC's load order) → identical numbers
      const before = {}; DB.orders.forEach(o => { const x = seqNoOf(o); before[o.wo + '|' + o.customer] = x ? x.pid + '#' + x.n : ''; });
      DB.orders = DB.orders.slice().reverse(); seqMapsDrop(); const diff = DB.orders.filter(o => { const x = seqNoOf(o); return (x ? x.pid + '#' + x.n : '') !== before[o.wo + '|' + o.customer]; }).map(o => o.wo);
      // accents / punctuation-only names (deterministic)
      DB.orders = [['WO-1', 'Séan Ltd'], ['WO-2', 'Sían Ltd'], ['WO-3', 'Ó Néill Homes'], ['WO-4', 'O Neill Homes'], ['WO-5', '-'], ['WO-6', ''], ['WO-7', '???'], ['WO-8', 'Cust 3'], ['WO-9', 'Cust 3 Ltd'], ['WO-10', 'Smith Ltd'], ['WO-11', 'Smith Ltd (Galway)']]
        .map(([wo, c]) => ({ wo, customer: c, value: 1, hours: 1, step: '3. IN PRODUCTION', dueDate: '2026-11-20' }));
      LST.sq.clear(); seqMapsDrop();
      const acc = {}; DB.orders.forEach(o => { const x = seqNoOf(o); acc[o.wo + ' ' + JSON.stringify(o.customer)] = x ? x.pid + ' #' + x.n + '/' + x.of + ' "' + x.project + '"' : null; });
      LST.p.clear(); keepP.forEach((v, k) => LST.p.set(k, v)); seqMapsDrop();
      return { bad, jobsSeen, custSeen, diff, acc };
    });
    console.log('PROPERTY jobs ' + prop.jobsSeen + ' customer-run ' + prop.custSeen);
    rec('property (150 random fixtures, ' + prop.jobsSeen + ' live jobs, ' + prop.custSeen + ' in customer runs): every live job one number, groups 1..n, project / customer runs never mixed, "Smith Ltd" ≠ "Smith Ltd (Galway)"', !prop.bad.length, prop.bad.slice(0, 6).join(' | '));
    rec('two PCs (jobs loaded in reverse order) → identical customer-run numbers', !prop.diff.length, prop.diff.slice(0, 5).join());
    console.log('ACCENTS ' + JSON.stringify(prop.acc, null, 1));
    const a = prop.acc, k = s => (a[s] || '').split(' #')[0];
    rec('[LOW] two DIFFERENT customers that differ only in accented letters ("Séan Ltd" / "Sían Ltd") are NOT one customer run', k('WO-1 "Séan Ltd"') !== k('WO-2 "Sían Ltd"'), a['WO-1 "Séan Ltd"'] + ' vs ' + a['WO-2 "Sían Ltd"']);
    rec('[LOW] a customer written with / without the fada ("Ó Néill Homes" / "O Neill Homes") is one customer run', k('WO-3 "Ó Néill Homes"') === k('WO-4 "O Neill Homes"'), a['WO-3 "Ó Néill Homes"'] + ' vs ' + a['WO-4 "O Neill Homes"']);
    rec('[LOW] punctuation-only customer ("-", "???") is not lumped into the "(no customer)" run with a different reason', k('WO-5 "-"') !== k('WO-6 ""') || /no customer/.test(a['WO-5 "-"'] || ''), JSON.stringify([a['WO-5 "-"'], a['WO-6 ""'], a['WO-7 "???"']]));
    rec('[REPORT] "Cust 3" and "Cust 3 Ltd" (same builder, "Ltd" added) — one run or two?', true, a['WO-8 "Cust 3"'] + ' vs ' + a['WO-9 "Cust 3 Ltd"']);
    rec('"Smith Ltd" and "Smith Ltd (Galway)" (not linked): two separate runs', k('WO-10 "Smith Ltd"') !== k('WO-11 "Smith Ltd (Galway)"'), a['WO-10 "Smith Ltd"'] + ' vs ' + a['WO-11 "Smith Ltd (Galway)"']);
    await t.close();
  }

  // ================= 2. link / unlink / inactive while screens are open; second PC after its poll
  {
    const r = X.v2Row(); const o = (wo, f) => r.orders.push(H.order(Object.assign({ wo, customer: 'Newco Homes', floor: 'T1', unit: wo.replace(/\D/g, ''), title: 'HOUSE ' + wo, dueDate: '2026-11-20', origDueDate: '2026-11-20', plannedWeek: '2026-10-26' }, f)));
    o('WO-31'); o('WO-32'); o('WO-33', { customer: ' NEWCO HOMES ' }); o('WO-34');
    const S = X.makeServer(r);
    [['Q1', 'WO-1'], ['Q2', null], ['Q3', 'WO-4']].forEach(([id, w], i) => X.seqRow(S, id, 'P1', w ? { wo: w, state: 'matched', pos: i + 1 } : { state: 'waiting', name: 'W', pos: i + 1 }));
    const A = await X.dev(browser, S, 'office'), B = await X.dev(browser, S, 'office');
    for (const q of [A, B]) for (let i = 0; i < 30 && !(await q.page.evaluate(() => seqVis() && LST.sq.size > 0)); i++) await sleep(150);
    const snap = q => (q.page || q).evaluate(() => { seqMapsDrop(); const o = {}; DB.orders.forEach(j => { const x = seqNoOf(j); o[j.wo] = x ? (x.cust ? 'C' : 'P') + x.n + '/' + x.of : ''; }); return o; });
    const s0 = await snap(A);
    rec('before: Newco Homes (+ " NEWCO HOMES ") jobs are customer run 1..4 in WO order', s0['WO-31'] === 'C1/4' && s0['WO-32'] === 'C2/4' && s0['WO-33'] === 'C3/4' && s0['WO-34'] === 'C4/4', JSON.stringify(s0));
    const p1of0 = await A.page.evaluate(() => { seqMapsDrop(); return seqNoMap().of.get('P1'); });
    // link: put "Newco Homes" in P1's Cienapps names (the real write path)
    await A.page.evaluate(async () => { const p = LST.p.get('P1'); await lsWrite('projects', p, { cien_names: [...(p.cien_names || []), 'Newco Homes'] }); render(); }); await sleep(500);
    const s1 = await snap(A);
    const p1 = await A.page.evaluate(() => { seqMapsDrop(); const m = seqNoMap(); const n = []; m.wo.forEach((v, k) => { if (v.pid === 'P1') n.push(v.n); }); m.row.forEach((v, id) => { const r = LST.sq.get(id); if (r && r.project_id === 'P1' && !r.wo && v.n) n.push(v.n); }); return { n: n.sort((a, b) => a - b), of: m.of.get('P1'), cg: [...m.cg.keys()], tip: seqNoTip(seqNoOf('WO-31')) }; });
    rec('linked on this PC: the 4 Newco jobs join P1 as "not placed yet" after its rows (no customer run left), P1 1..n no gaps', ['WO-31', 'WO-32', 'WO-33', 'WO-34'].every(w => /^P\d+/.test(s1[w])) && p1.of === p1of0 + 4 && p1.n.every((x, i) => x === i + 1) && p1.n.length === p1.of && !p1.cg.some(k => /newco/.test(k)), JSON.stringify({ s1, p1 }));
    rec('…hover now says "Project sequence … not placed by the PM yet"', /^Project sequence \d+ of \d+ · .* · not placed by the PM yet$/.test(p1.tip), p1.tip);
    const sb0 = await snap(B);
    rec('second PC before its poll still shows the customer run (expected; no ghost / duplicate)', sb0['WO-31'] === 'C1/4', JSON.stringify(sb0));
    await B.page.evaluate(async () => { await lsPoll(); render(); }); await sleep(400);
    const sb1 = await snap(B);
    rec('second PC after its poll: identical numbers to this PC', JSON.stringify(sb1) === JSON.stringify(s1), JSON.stringify({ A: s1, B: sb1 }));
    // unlink again
    await A.page.evaluate(async () => { const p = LST.p.get('P1'); await lsWrite('projects', p, { cien_names: (p.cien_names || []).filter(n => n !== 'Newco Homes') }); render(); }); await sleep(500);
    const s2 = await snap(A); await B.page.evaluate(async () => { await lsPoll(); render(); }); await sleep(400); const sb2 = await snap(B);
    rec('unlinked: back to customer run 1..4 on both PCs, P1 back to its old count', JSON.stringify(s2) === JSON.stringify(s0) && JSON.stringify(sb2) === JSON.stringify(s0), JSON.stringify({ s0, s2, sb2 }));
    // P1 set inactive (it still has live rows): placed jobs keep the P1 numbers, not-placed Aderrig jobs → customer run "Aderrig Homes"
    await A.page.evaluate(async () => { const p = LST.p.get('P1'); await lsWrite('projects', p, { active: false }); render(); }); await sleep(500);
    const s3 = await snap(A);
    const ad = await A.page.evaluate(() => { seqMapsDrop(); const out = {}; DB.orders.filter(o => /aderrig/i.test(o.customer || '')).forEach(o => { const x = seqNoOf(o); out[o.wo] = x ? (x.cust ? 'C' : 'P') + x.n + ' ' + (x.why || '') : ''; }); return out; });
    console.log('P1 INACTIVE ' + JSON.stringify(ad));
    const ones = Object.values(ad).filter(v => /^[CP]1 /.test(v + ' ')).length;
    rec('[REPORT] P1 set inactive while it has live rows: placed jobs keep P1 numbers, its not-placed jobs restart a customer run — the same customer shows #1 twice? (' + ones + ' × #1)', true, JSON.stringify(ad));
    rec('P1 inactive: every live Aderrig job still has a number', Object.entries(ad).every(([w, v]) => v || ['WO-5'].includes(w)), JSON.stringify(ad));
    await A.page.evaluate(async () => { const p = LST.p.get('P1'); await lsWrite('projects', p, { active: true }); render(); }); await sleep(500);
    const s4 = await snap(A); await B.page.evaluate(async () => { await lsPoll(); render(); }); await sleep(400); const sb4 = await snap(B);
    rec('P1 active again: numbers exactly as at the start, on both PCs', JSON.stringify(s4) === JSON.stringify(s0) && JSON.stringify(sb4) === JSON.stringify(s0), JSON.stringify({ s0, s4, sb4 }));
    rec('no page errors (link / unlink)', !(S.errors || []).length, JSON.stringify(S.errors));
    await A.close(); await B.close();
  }

  // ================= 3. Lists home panel + 4. same number on every screen / print
  {
    const r = X.v2Row(); const o = (wo, f) => r.orders.push(H.order(Object.assign({ wo, floor: 'T1', unit: wo.replace(/\D/g, '').slice(-3), title: 'HOUSE ' + wo, dueDate: '2026-11-20', origDueDate: '2026-11-20', plannedWeek: '2026-10-19' }, f)));
    const EV = 'Evil ' + XSS + ' "Q" O\'Grady';
    for (let i = 0; i < 45; i++) o('WO-' + (700 + i), { customer: 'Bulk Builders' });                 // > 40 WOs → "+5 more"
    o('WO-801', { customer: EV, delv: true, delVeh: 'VOLVO', delDay: 'Wed', delWk: WK }); o('WO-802', { customer: EV, delv: true, dueDate: '2026-10-23' }); o('WO-803', { customer: EV, delv: true, dueDate: '2026-10-20' });
    o('WO-811', { customer: 'Twin Homes' }); o('WO-812', { customer: 'Twin Homes' });                  // fits 2 projects
    o('WO-821', { customer: 'Sleepy Homes' });                                                         // only an inactive project
    o('WO-822', { customer: 'Aderrig Homes', pid: 'PSL' });                                            // own pid on the inactive project
    o('WO-831', { customer: '' }); o('WO-832', { customer: '   ' });                                    // blank
    o('WO-841', { customer: EV, step: '9. JOB SHIPPED', cienStep: '9. JOB SHIPPED', shippedAt: '2026-10-20T09:00:00Z' }); // shipped: no number
    const S = X.makeServer(r);
    D.insert(S.db, 'projects', { id: 'PT1', name: 'Twin ' + XSS + ' North', customer: 'Twin Homes', cien_names: ['Twin Homes'] });
    D.insert(S.db, 'projects', { id: 'PT2', name: 'Twin "South"', customer: 'Twin Homes', cien_names: ['Twin Homes'] });
    D.insert(S.db, 'projects', { id: 'PSL', name: 'Sleepy Old', customer: 'Sleepy Homes', cien_names: ['Sleepy Homes'], active: false });
    X.seqRow(S, 'Q1', 'P1', { wo: 'WO-1', state: 'matched', pos: 1 });
    X.F3.seedList(S, 'L801', { wos: ['WO-801'], name: 'List 801', list: { sent_at: '2026-10-20T10:00:00Z' } });
    const t = await X.dev(browser, S, 'office'); const p = t.page;
    for (let i = 0; i < 30 && !(await p.evaluate(() => seqVis() && LST.sq.size > 0)); i++) await sleep(150);
    await p.evaluate(() => showTab('l')); await sleep(500);
    const pn = await p.evaluate(() => { const d = document.getElementById('lh-seqcu'); if (!d) return null;
      seqMapsDrop(); const hov = DB.orders.filter(o => { const x = seqNoOf(o); return x && /^Customer sequence/.test(seqNoTip(x)); });
      const cust = new Set(hov.map(o => seqNoOf(o).pid));
      return { open: d.open, sum: d.querySelector('summary').innerText, txt: d.textContent, html: d.innerHTML, hov: hov.length, cust: cust.size, xss: window.__xss || 0, img: d.querySelectorAll('img').length,
        tips: Object.fromEntries(['WO-700', 'WO-801', 'WO-811', 'WO-821', 'WO-822', 'WO-831', 'WO-832'].map(w => [w, seqNoOf(w) ? seqNoTip(seqNoOf(w)) : ''])) }; });
    console.log('PANEL ' + JSON.stringify(pn && { sum: pn.sum, hov: pn.hov, cust: pn.cust, tips: pn.tips }));
    console.log('PANEL TEXT ' + (pn ? pn.txt.replace(/\s+/g, ' ').slice(0, 1800) : ''));
    rec('panel there and CLOSED by default', pn && !pn.open, JSON.stringify(pn && pn.sum));
    const m = pn && /🔢 (\d+) jobs? numbered by customer only — not in a project sequence \((\d+) customers?\)/.exec(pn.sum);
    rec('panel count = the jobs whose hover says "Customer sequence…" (' + (pn && pn.hov) + ' jobs, ' + (pn && pn.cust) + ' customers)', m && +m[1] === pn.hov && +m[2] === pn.cust, pn && pn.sum);
    rec('panel: customer / project names with <img onerror>, quotes, apostrophe escaped — nothing ran, no <img>', pn && !pn.xss && !pn.img && pn.txt.includes(XSS) && pn.txt.includes("O'Grady"), JSON.stringify(pn && { xss: pn.xss, img: pn.img }));
    rec('panel: 45-job customer lists 40 WOs then "+5 more"', pn && /\+5 more/.test(pn.txt) && pn.txt.includes('WO-739') && !pn.txt.includes('WO-740'), pn && (pn.txt.match(/WO-73\d[^\n]{0,40}/) || [''])[0]);
    rec('panel reasons: not linked / two projects (names the projects) / inactive / blank', pn && /Bulk Builders[\s\S]{0,40}not linked to a project/.test(pn.txt) && /Twin Homes[\s\S]{0,60}fits 2 projects/.test(pn.txt) && /set inactive/.test(pn.txt) && /no customer on these jobs/.test(pn.txt), pn && pn.txt.replace(/\s+/g, ' ').slice(0, 600));
    rec('hovers per reason: not linked / 2 projects / inactive (names Sleepy Old) / own pid inactive / blank', pn && /not linked to a project yet/.test(pn.tips['WO-700']) && /has 2 projects/.test(pn.tips['WO-811']) && /its project Sleepy Old is set inactive/.test(pn.tips['WO-821']) && /set inactive/.test(pn.tips['WO-822']) && /\(no customer\) · no customer on this job/.test(pn.tips['WO-831']), JSON.stringify(pn && pn.tips));
    rec('[LOW] the "two projects" hover tells the user to "pick the project for this job" — but there is no per-job project picker (the panel says the planner cannot pick)', pn && !/pick the project for this job/.test(pn.tips['WO-811']), pn && pn.tips['WO-811']);
    rec('blank "" and "   " are one "(no customer)" run (#1, #2)', pn && /Customer sequence 1 of 2 · \(no customer\)/.test(pn.tips['WO-831']) && /Customer sequence 2 of 2 · \(no customer\)/.test(pn.tips['WO-832']), JSON.stringify([pn && pn.tips['WO-831'], pn && pn.tips['WO-832']]));
    // stays open across redraws (render + a lists poll)
    await p.evaluate(() => { const d = document.getElementById('lh-seqcu'); d.open = true; d.dispatchEvent(new Event('toggle')); }); await sleep(200);
    await p.evaluate(async () => { render(); await lsPoll(); render(); }); await sleep(300);
    rec('panel stays open over a redraw + poll', await p.evaluate(() => { const d = document.getElementById('lh-seqcu'); return !!(d && d.open); }));
    // 390 px
    await p.setViewportSize({ width: 390, height: 800 }); await p.evaluate(() => render()); await sleep(300);
    const ph = await p.evaluate(() => { const d = document.getElementById('lh-seqcu'); const r = d.getBoundingClientRect(); return { sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth, right: Math.round(r.right), open: d.open }; });
    rec('390 px: panel open, no sideways page scroll, panel inside the screen', ph.open && ph.sw <= ph.cw + 1 && ph.right <= ph.cw + 1, JSON.stringify(ph));
    await p.setViewportSize({ width: 1366, height: 900 });
    // same number on every screen + run sheet print
    const want = await p.evaluate(() => { seqMapsDrop(); const o = {}; DB.orders.forEach(j => { o[j.wo] = seqNoTxt(j); }); return o; });
    rec('EV customer run: WO-801 #1, WO-802 #2, WO-803 #3; shipped WO-841 none', want['WO-801'] === '#1' && want['WO-802'] === '#2' && want['WO-803'] === '#3' && want['WO-841'] === '', JSON.stringify([want['WO-801'], want['WO-802'], want['WO-803'], want['WO-841']]));
    const pills = q => q.evaluate(() => { const out = []; document.querySelectorAll('.seq-no').forEach(el => { let n = el.previousSibling; if (!n && el.parentElement && el.parentElement.id === 'me-hsq') n = el.parentElement.previousSibling;
      const wo = String(n ? n.textContent : '').replace(/^✓\s*/, '').trim().split(/\s+/).pop(); out.push({ wo, txt: el.textContent }); }); return out; });
    const seen = {}; const add = (scr, a) => a.forEach(x => { if (/^WO-8\d\d$/.test(x.wo)) (seen[x.wo] = seen[x.wo] || {})[scr] = x.txt; });
    for (const tb of ['b', 'd', 'l']) { await p.evaluate(tb => showTab(tb), tb); await sleep(400); add('office-' + tb, await pills(p)); }
    // Deliveries To plan order inside the EV customer: by customer number (WO order) — WO-803 (earliest due) is NOT first
    await p.evaluate(() => showTab('d')); await sleep(300);
    const tp = await p.evaluate(() => [...document.querySelectorAll('#dpool .dchip[data-dw]')].map(c => c.dataset.dw).filter(w => /^WO-80[23]$/.test(w)));
    rec('[REPORT] Deliveries To plan inside an unlinked customer: customer number (WO-802 #2, WO-803 #3) before due date (WO-803 due 20 Oct first on the parent)', JSON.stringify(tp) === '["WO-802","WO-803"]', JSON.stringify(tp));
    await p.evaluate(() => showTab('h')); await sleep(400);
    const sh = await p.evaluate(() => ({ pills: document.querySelectorAll('#app .seq-no').length, has: /WO-841/.test(document.getElementById('app').innerText) }));
    rec('📦 Shipped tab: the shipped customer-run job WO-841 is listed with no number', sh.has && !sh.pills, JSON.stringify(sh));
    // run sheet print (this week): customer-run job shows its #
    const pr = await p.evaluate(() => { let html = ''; const w0 = window.open; window.open = () => ({ document: { open() {}, write(h) { html += h; }, close() {} }, focus() {}, print() {}, addEventListener() {}, close() {} }); try { printRunSheets('2026-10-19'); } catch (e) { html = 'ERR ' + e.message; } window.open = w0; return html; });
    const prM = /WO-801<\/td>\s*<td class="mono"><b>(#\d+)<\/b>/.exec(pr);
    rec('run sheet print: WO-801 shows "#1"', prM ? prM[1] === '#1' : !/WO-801/.test(pr), prM ? prM[1] : (/WO-801/.test(pr) ? 'WO-801 printed without # cell' : 'WO-801 not on the run sheet (' + pr.slice(0, 80) + ')'));
    await t.close();
    for (const role of ['saw', 'stores', 'floor', 'driver', 'pm', 'prod', 'design']) {
      const q = await X.dev(browser, S, role, role === 'pm' ? { me: { pm: 'John Burke' } } : {});
      for (let i = 0; i < 30 && !(await q.page.evaluate(() => seqVis() && LST.sq.size > 0)); i++) await sleep(150);
      for (let i = 0; i < 40 && !(await q.page.evaluate(() => lists().length > 0)); i++) await sleep(150);
      if (role === 'driver') await q.page.evaluate(() => { localStorage.setItem('wpfDrvName', 'Dan'); localStorage.setItem('wpfDrvVeh', 'VOLVO'); });
      if (role === 'pm') await q.page.evaluate(() => { PMALL = true; pmTab = ''; });
      await q.page.evaluate(() => render()); await sleep(400);
      add(role, await pills(q.page));
      // who sees the panel? (role's own home + its lists screen if it has one)
      const vis = await q.page.evaluate(() => { const a = !!document.getElementById('lh-seqcu'); let b = a;
        try { if (ROLE === 'prod' && typeof prodTab !== 'undefined') { prodTab = 'lists'; render(); b = !!document.getElementById('lh-seqcu'); } if (ROLE === 'pre' && typeof preTab !== 'undefined') { preTab = 'lists'; render(); b = !!document.getElementById('lh-seqcu'); } } catch (e) {}
        return a || b; });
      console.log('PANEL VISIBLE for ' + role + ': ' + vis);
      await q.close();
    }
    const clash = Object.entries(seen).filter(([w, mm]) => new Set(Object.values(mm)).size > 1 || Object.values(mm).some(v => v !== want[w]));
    console.log('SCREENS ' + JSON.stringify(seen));
    rec('customer-run WOs: same number on every screen that shows them (' + Object.keys(seen).length + ' WOs, ' + new Set(Object.values(seen).flatMap(Object.keys)).size + ' screens)', !clash.length && Object.keys(seen).length >= 3, JSON.stringify(clash.slice(0, 3)));
    rec('no page errors (panel / screens)', !(S.errors || []).length, JSON.stringify(S.errors));
    // hidden when 0: everything linked / placed
    const S0 = X.makeServer(X.v2Row()); X.seqRow(S0, 'Q1', 'P1', { wo: 'WO-1', state: 'matched', pos: 1 });
    const t0 = await X.dev(browser, S0, 'office');
    for (let i = 0; i < 30 && !(await t0.page.evaluate(() => seqVis() && LST.sq.size > 0)); i++) await sleep(150);
    const z = await t0.page.evaluate(() => { showTab('l'); seqMapsDrop(); return { el: !!document.getElementById('lh-seqcu'), cg: seqNoMap().cg.size }; });
    rec('panel hidden when no job is in a customer run', !z.el && z.cg === 0, JSON.stringify(z));
    await t0.close();
  }
  await browser.close(); X.finish();
})().catch(e => { console.error(e); process.exit(1); });
