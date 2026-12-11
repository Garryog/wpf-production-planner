// Tester round 5 (11 Dec) — customer runs (seqCustK: accents folded, punctuation-only = "(no customer)", inactive project = ALL its
// live jobs in their customer runs, placed first in row order) + Deliveries To plan groups by the normalised customer key
// (most-used spelling, numbers in order, click-to-select-all with a filter, Book N). Fake Supabase only.
// Run: node tests/seq3/r5-c-custkey-deliv.test.js
const X = require('../seq/fixs.js');
const { H, D, rec, sleep } = X;
const WK = '2026-10-19';
const O = (wo, c, x) => H.order(Object.assign({ wo, customer: c, dueDate: '2026-10-22', origDueDate: '2026-10-22', plannedWeek: WK, step: '8. PALLETED', delv: true, title: 'House ' + wo, value: 1000 }, x || {}));
(async () => {
  const browser = await H.chromium.launch();
  // ============ 1. run keys + inactive project, in the page
  const S = X.makeServer(X.v2Row()); X.seqRow(S, 'QX', 'P1', { wo: 'WO-3', state: 'matched', pos: 1 });
  const pcs = [await X.dev(browser, S, 'office'), await X.dev(browser, S, 'office')];
  for (const t of pcs) for (let i = 0; i < 30 && !(await t.page.evaluate(() => seqVis() && LST.sq.size > 0)); i++) await sleep(150);
  const FIX = () => {
    const P = [{ id: 'PA', name: 'Alpha Site', customer: 'Alpha Homes', cien_names: ['Alpha Homes'] }, { id: 'PI', name: 'Iota Old', customer: 'Iota Homes', cien_names: ['Iota Homes'] }];
    P.forEach(x => LST.p.set(x.id, Object.assign({}, x)));
    const o = (wo, customer, x) => Object.assign({ wo, customer, value: 1, hours: 1, step: '3. IN PRODUCTION', dueDate: '2026-11-20' }, x || {});
    DB.orders = [o('WO-101', 'Ó Néill Homes'), o('WO-102', 'O Neill Homes'), o('WO-103', ' o néill HOMES '), o('WO-104', 'Séan Ltd'), o('WO-105', 'Sían Ltd'),
      o('WO-106', '-'), o('WO-107', '???'), o('WO-108', ''), o('WO-109', '   '), o('WO-110', '…'), o('WO-111', '&'), o('WO-112', '–'),
      // inactive project PI: placed rows of mixed customers + not placed
      o('WO-201', 'Iota Homes', { pid: 'PI' }), o('WO-202', 'Zeta Ltd', { pid: 'PI' }), o('WO-203', 'Iota Homes', { pid: 'PI' }), o('WO-200', 'Iota Homes', { pid: 'PI' }), o('WO-209', 'Iota Homes'), o('WO-208', 'Zeta Ltd'),
      o('WO-204', 'Iota Homes', { pid: 'PI', shippedAt: '2026-10-01T00:00:00Z' }),
      // a WO with rows in BOTH an active and an inactive project (cannot happen in the real database; screen must still give one number)
      o('WO-301', 'Alpha Homes', { pid: 'PA' }), o('WO-302', 'Alpha Homes')];
    LST.sq.clear();
    [['i1', 'PI', 'WO-203', 1], ['i2', 'PI', null, 2], ['i3', 'PI', 'WO-202', 3], ['i4', 'PI', 'WO-201', 4], ['i5', 'PI', 'WO-204', 5], ['a1', 'PA', 'WO-301', 1], ['i6', 'PI', 'WO-301', 6]]
      .forEach(([id, project_id, wo, pos]) => LST.sq.set(id, { id, project_id, wo, state: wo ? 'matched' : 'waiting', pos, version: 1, created_at: '2026-10-0' + pos }));
    seqMapsDrop();
  };
  const snap = () => { seqMapsDrop(); const out = {}; DB.orders.forEach(o => { const x = seqNoOf(o.wo); out[o.wo] = x ? x.pid + '#' + x.n + (x.why ? ':' + x.why : '') : ''; }); return out; };
  const R = await pcs[0].page.evaluate(({ FIX, snap }) => { const fx = eval('(' + FIX + ')'), sn = eval('(' + snap + ')'); fx();
    const act = sn(); LST.p.get('PI').active = false; const ina = sn(); LST.p.get('PI').active = true; const back = sn(); LST.p.get('PI').active = false; seqMapsDrop(); const tip = {}; ['WO-101', 'WO-106', 'WO-111', 'WO-201', 'WO-202'].forEach(w => { const x = seqNoOf(w); tip[w] = x ? seqNoTip(x) : ''; });
    return { act, ina, back, tip, keys: ['Ó Néill Homes', 'O Neill Homes', 'Séan Ltd', 'Sían Ltd', '-', '…', '&', '–', 'Łukasz Builders'].map(c => c + '→' + JSON.stringify(seqCustK(c))) }; }, { FIX: FIX.toString(), snap: snap.toString() });
  const R2 = await pcs[1].page.evaluate(({ FIX, snap }) => { const fx = eval('(' + FIX + ')'), sn = eval('(' + snap + ')'); fx(); LST.p.get('PI').active = false; return sn(); }, { FIX: FIX.toString(), snap: snap.toString() });
  console.log('KEYS ' + JSON.stringify(R.keys)); console.log('ACTIVE ' + JSON.stringify(R.act)); console.log('INACTIVE ' + JSON.stringify(R.ina)); console.log('TIPS ' + JSON.stringify(R.tip));
  const I = R.ina;
  rec('accents: Ó Néill Homes / O Neill Homes / " o néill HOMES " = one run #1 #2 #3 in WO order', I['WO-101'] === 'cust:o neill homes#1:none' && I['WO-102'] === 'cust:o neill homes#2:none' && I['WO-103'] === 'cust:o neill homes#3:none', [I['WO-101'], I['WO-102'], I['WO-103']].join(' '));
  rec('Séan Ltd ≠ Sían Ltd (two runs, each #1)', /^cust:sean ltd#1/.test(I['WO-104']) && /^cust:sian ltd#1/.test(I['WO-105']), I['WO-104'] + ' ' + I['WO-105']);
  const blank = ['WO-106', 'WO-107', 'WO-108', 'WO-109'].map(w => I[w]);
  rec('"-", "???", "", "   " = the one "(no customer)" run 1..4, reason blank', JSON.stringify(blank) === JSON.stringify(['cust:#1:blank', 'cust:#2:blank', 'cust:#3:blank', 'cust:#4:blank']), JSON.stringify(blank));
  rec('other punctuation-only customers ("…", "–") also count as no customer', /^cust:#\d+:blank$/.test(I['WO-110']) && /^cust:#\d+:blank$/.test(I['WO-112']), I['WO-110'] + ' ' + I['WO-112']);
  rec('"&" alone (no letters / digits) counts as no customer', /^cust:#\d+:blank$/.test(I['WO-111']), I['WO-111'] + ' (seqCustK("&") = "and")');
  rec('inactive PI, customer Iota: placed first in row order (WO-203 row 1, WO-201 row 4), then not placed in WO order (WO-200, WO-209)',
    I['WO-203'] === 'cust:iota homes#1:inactive' && I['WO-201'] === 'cust:iota homes#2:inactive' && I['WO-200'] === 'cust:iota homes#3:inactive' && I['WO-209'] === 'cust:iota homes#4:inactive', ['WO-203', 'WO-201', 'WO-200', 'WO-209'].map(w => w + '=' + I[w]).join(' '));
  rec('inactive PI, its Zeta Ltd row → Zeta run #1 (placed), then Zeta\'s other job #2', /^cust:zeta ltd#1/.test(I['WO-202']) && /^cust:zeta ltd#2/.test(I['WO-208']), I['WO-202'] + ' ' + I['WO-208']);
  rec('shipped WO-204 (row in PI): no number either way', I['WO-204'] === '' && R.act['WO-204'] === '');
  rec('WO with rows in an active AND an inactive project: one number, the active project\'s', /^PA#1$/.test(I['WO-301']), I['WO-301']);
  rec('re-activated: every number exactly as before', JSON.stringify(R.back) === JSON.stringify(R.act), JSON.stringify(Object.keys(R.act).filter(k => R.act[k] !== R.back[k])));
  rec('active PI: its jobs back on project numbers (WO-203 PI#1, WO-201 PI#4, WO-200 PI#6)', R.act['WO-203'] === 'PI#1' && R.act['WO-201'] === 'PI#4' && /^PI#/.test(R.act['WO-200']), JSON.stringify(R.act));
  rec('two PCs, same data: identical numbers', JSON.stringify(R2) === JSON.stringify(R.ina), JSON.stringify(Object.keys(R2).filter(k => R2[k] !== R.ina[k])));
  rec('inactive hover names the project and says linking cannot help', /Iota Old/.test(R.tip['WO-201']) && /cannot help/.test(R.tip['WO-201']), R.tip['WO-201']);

  // property test: random fixtures with accents / punctuation / inactive projects with placed rows of mixed customers
  const prop = await pcs[0].page.evaluate(() => {
    const PJ = [{ id: 'PA', name: 'Alpha Site', customer: 'Alpha Homes', cien_names: ['Alpha Homes'] }, { id: 'PB1', name: 'Beta N', customer: 'Beta Homes', cien_names: ['Beta Homes'] }, { id: 'PB2', name: 'Beta S', customer: 'Beta Homes', cien_names: ['Beta Homes'] }, { id: 'PI', name: 'Iota Old', customer: 'Iota Homes', cien_names: ['Iota Homes'] }, { id: 'PJ', name: 'Jota', customer: 'Jota', cien_names: ['Jota'] }];
    const CUS = ['Alpha Homes', 'Beta Homes', 'Iota Homes', 'Ó Néill Homes', 'O Neill Homes', 'Séan Ltd', 'Sían Ltd', '-', '', '???', ' ALPHA HOMES ', 'Jota', 'Zeta', 'zéta '];
    let seed = 99; const rnd = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648, pick = a => a[Math.floor(rnd() * a.length)];
    const bad = []; let seen = 0;
    for (let it = 0; it < 200; it++) {
      PJ.forEach(x => LST.p.set(x.id, Object.assign({}, x, { active: rnd() < .35 ? false : true })));
      const orders = [], rows = []; let pos = {};
      for (let i = 0; i < 5 + Math.floor(rnd() * 40); i++) {
        const o = { wo: 'WO-' + (100 + Math.floor(rnd() * 900)) + '-' + i, customer: pick(CUS), value: 1, step: '3. IN PRODUCTION', dueDate: '2026-11-20' };
        const r = rnd(); if (r < .08) o.shippedAt = '2026-10-01T00:00:00Z'; else if (r < .12) o.cienHold = true; else if (r < .15) o.manual = true; else if (r < .4) o.pid = pick(['PA', 'PI', 'PJ', 'PB1']);
        orders.push(o);
        if (rnd() < .4) { const pj = pick(['PA', 'PI', 'PJ', 'PB1']); pos[pj] = (pos[pj] || 0) + 1; rows.push({ id: 'r' + it + '-' + i, project_id: pj, wo: o.wo, state: rnd() < .08 ? 'removed' : 'matched', pos: pos[pj], version: 1 }); }
        if (rnd() < .1) { const pj = pick(['PA', 'PI']); pos[pj] = (pos[pj] || 0) + 1; rows.push({ id: 'w' + it + '-' + i, project_id: pj, wo: null, state: 'waiting', pos: pos[pj], version: 1 }); }
      }
      DB.orders = orders; LST.sq.clear(); rows.forEach(r => LST.sq.set(r.id, r)); seqMapsDrop();
      const grp = new Map(), gone = seqWoGone(), inGone = o => [...gone.values()].some(s => s.has(seqWoK(o.wo)));
      orders.forEach(o => { const x = seqNoOf(o.wo), liveJ = !o.manual && !o.cienHold && !o.shippedAt; seen++;
        if (liveJ && !x && !inGone(o)) bad.push(it + ' ' + o.wo + ' live, no number'); if (!liveJ && x && !o.cienHold) bad.push(it + ' ' + o.wo + ' not live but #' + x.n);
        if (x) { const g = x.pid; if (!grp.has(g)) grp.set(g, []); grp.get(g).push(x.n); } });
      grp.forEach((ns, g) => { const s = new Set(ns); if (s.size !== ns.length) bad.push(it + ' ' + g + ' duplicate numbers ' + ns.join(','));
        if (g.startsWith('cust:')) { const so = ns.slice().sort((a, b) => a - b); if (so.some((n, i) => n !== i + 1)) bad.push(it + ' ' + g + ' gap ' + so.join(',')); } });
    }
    return { bad: bad.slice(0, 8), n: bad.length, seen };
  });
  rec('property (200 random fixtures, accents / punctuation / inactive projects with placed rows): every live job exactly one number, customer runs 1..n, no duplicates, shipped / manual none', prop.n === 0, JSON.stringify(prop));
  for (const t of pcs) await t.close();

  // ============ 2. Deliveries To plan groups with mixed spellings (sequence on)
  const row = X.v2Row();
  row.orders = row.orders.filter(o => !/^WO-[1-6]$/.test(o.wo));
  row.orders.push(O('WO-Z4', 'Cust Zed'), O('WO-Z1', ' CUST ZED  '), O('WO-Z3', 'cust zed'), O('WO-Z2', 'Cust Zed', { dueDate: '2026-10-20', origDueDate: '2026-10-20' }), O('WO-Z5', 'Cust  Zed'),
    O('WO-N1', 'Ó Néill Homes'), O('WO-N2', 'O Neill Homes'), O('WO-N3', 'O Neill Homes'), O('WO-B1', '-'), O('WO-B2', ''), O('WO-A1', 'Aderrig Homes', { floor: 'T09', unit: '13' }));
  for (const seqOn of [true, false]) {
    const S2 = X.makeServer(row, { noSeq: !seqOn });
    const t = await X.dev(browser, S2, 'office'), p = t.page;
    if (seqOn) for (let i = 0; i < 30 && !(await p.evaluate(() => seqVis())); i++) await sleep(150);
    const G = await p.evaluate(async () => { showTab('d'); delTab = '0'; delSel.clear(); delFilter = ''; render(); await new Promise(r => setTimeout(r, 300));
      return [...document.querySelectorAll('.dgrp')].map(g => ({ k: (g.querySelector('.dgrp-h') || {}).dataset ? g.querySelector('.dgrp-h').dataset.grp : '', name: (g.querySelector('.dgrp-n') || {}).textContent, wos: [...g.querySelectorAll('.dchip')].map(c => c.dataset.dw), nos: [...g.querySelectorAll('.dchip')].map(c => ((c.querySelector('.seq-no') || {}).textContent || '')) })); });
    console.log((seqOn ? 'SEQ ON ' : 'SEQ OFF ') + JSON.stringify(G));
    const zg = G.filter(g => g.wos.some(w => /^WO-Z/.test(w)));
    if (seqOn) {
      rec('seq on: all five Cust Zed spellings in ONE group, named "Cust Zed" (most used)', zg.length === 1 && zg[0].wos.length === 5 && zg[0].name === 'Cust Zed', JSON.stringify(zg));
      rec('seq on: inside the group in number order #1..#5 (= WO order Z1..Z5, not due date)', zg.length === 1 && JSON.stringify(zg[0].nos) === JSON.stringify(['#1', '#2', '#3', '#4', '#5']) && JSON.stringify(zg[0].wos) === JSON.stringify(['WO-Z1', 'WO-Z2', 'WO-Z3', 'WO-Z4', 'WO-Z5']), JSON.stringify(zg));
      const ng = G.filter(g => g.wos.some(w => /^WO-N/.test(w)));
      rec('seq on: Ó Néill Homes + O Neill Homes one group named "O Neill Homes"', ng.length === 1 && ng[0].wos.length === 3 && ng[0].name === 'O Neill Homes', JSON.stringify(ng));
      const bg = G.filter(g => g.wos.some(w => /^WO-B/.test(w)));
      rec('seq on: "-" and blank customer one "(no customer)" group', bg.length === 1 && bg[0].wos.length === 2 && bg[0].name === '(no customer)', JSON.stringify(bg));
      const names = G.map(g => g.name).filter(n => n);
      rec('seq on: groups in name order', JSON.stringify(names) === JSON.stringify(names.slice().sort((a, b) => a.localeCompare(b))), JSON.stringify(names));
      // click to select all: whole group, then with a filter typed in
      const sel = await p.evaluate(async () => { const W = ms => new Promise(r => setTimeout(r, ms)); const h = () => [...document.querySelectorAll('.dgrp-h')].find(x => x.closest('.dgrp').querySelector('.dchip[data-dw="WO-Z1"]'));
        h().click(); await W(150); const all = [...delSel].sort(); delSel.clear(); render(); await W(100);
        const f = document.getElementById('dsrch'); f.value = 'WO-Z3'; f.dispatchEvent(new Event('input')); await W(200); h().click(); await W(150); const filt = [...delSel].sort();
        delSel.clear(); delFilter = ''; render(); await W(100); h().click(); await W(150); return { all, filt, now: [...delSel].sort() }; });
      rec('seq on: "click to select all" selects exactly the group\'s five rows', JSON.stringify(sel.all) === JSON.stringify(['WO-Z1', 'WO-Z2', 'WO-Z3', 'WO-Z4', 'WO-Z5']), JSON.stringify(sel));
      rec('seq on: with "WO-Z3" typed in the filter, the click selects only WO-Z3', JSON.stringify(sel.filt) === JSON.stringify(['WO-Z3']), JSON.stringify(sel));
      // Book N on a van / day
      const bk = await p.evaluate(async () => { const W = ms => new Promise(r => setTimeout(r, ms)); const v = document.getElementById('selveh'), d = document.getElementById('selday'); if (!v || !d) return 'no bar';
        v.value = v.options[1].value; v.dispatchEvent(new Event('change')); d.value = 'Thu'; d.dispatchEvent(new Event('change')); await W(100);
        const b = document.getElementById('selbook'); if (!b) return 'no book'; const txt = b.textContent; b.click(); await W(1200);
        return { txt, booked: DB.orders.filter(o => o.delDay).map(o => o.wo + ':' + o.delDay).sort() }; });
      console.log('BOOK ' + JSON.stringify(bk));
      rec('seq on: Book N books exactly the group\'s five jobs on Thu, nothing else', bk && JSON.stringify(bk.booked) === JSON.stringify(['WO-Z1:Thu', 'WO-Z2:Thu', 'WO-Z3:Thu', 'WO-Z4:Thu', 'WO-Z5:Thu']) && /5/.test(bk.txt), JSON.stringify(bk));
    } else {
      rec('seq off: grouped by the raw customer text as before (several Cust Zed groups, no numbers)', zg.length >= 3 && G.every(g => g.nos.every(n => !n)), JSON.stringify(zg.map(g => g.name)));
      rec('seq off: inside a group due date first (d24): WO-Z2 (due 20 Oct) before WO-Z4 in "Cust Zed"', (() => { const g = G.find(x => x.name === 'Cust Zed'); return g && g.wos[0] === 'WO-Z2'; })(), JSON.stringify(G.find(x => x.name === 'Cust Zed')));
    }
    rec((seqOn ? 'seq on' : 'seq off') + ': no page errors', !(S2.errors || []).length, JSON.stringify(S2.errors));
    await t.close();
  }
  await browser.close(); X.finish();
})().catch(e => { console.error(e); process.exit(1); });
