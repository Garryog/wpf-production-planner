// Tester round 3 (11 Dec) — the sequence number on PR #29 (Saw / Stores only when booked / sent / started / to be rebooked) +
// PR #22 merged. Same number for the same WO on every screen; NO number on the 📦 Shipped tab; delivered-not-shipped on a van,
// on hold, brought back from Shipped, coded WOs (WO-BI-) beside their main WO, P-numbers, hand jobs, customer not linked.
// A second PC: shipping a job on PC A renumbers on PC B after its poll.
// Fake Supabase only. Run: node tests/seq3/r3-b-numbers.test.js
const X = require('../seq/nlib.js');
const { H, D, rec, sleep } = X;
const WK = '2026-10-19';
function data() {
  const r = X.v2Row(); const o = (wo, f) => r.orders.push(H.order(Object.assign({ wo, customer: 'Aderrig Homes', floor: 'T1', unit: wo.replace(/\D/g, '').slice(-3), title: 'HOUSE ' + wo, dueDate: '2026-11-20', origDueDate: '2026-11-20', plannedWeek: '2026-10-26' }, f)));
  const g = w => r.orders.find(x => x.wo === w);
  Object.assign(g('WO-1'), { delv: true, delVeh: 'VOLVO', delDay: 'Thu', delWk: WK });               // booked → saw/stores (L1)
  Object.assign(g('WO-2'), { delv: true });                                                           // L2 sent
  o('WO-20', { delv: true, delRebook: { at: '2026-10-20T10:00:00Z', by: '(import)', why: 'Date moved', was: 'VOLVO Thu' } }); // to be rebooked (L20)
  o('WO-21', {});                                                                                     // L21 started (log)
  o('WO-2542-16', {}); o('WO-BI-2542-17', { delv: true, delVeh: 'VOLVO', delDay: 'Thu', delWk: WK }); o('WO-2542-18', {}); // coded WO, main not live
  o('WO-22', { delv: true, delVeh: 'VOLVO', delDay: 'Wed', delWk: WK, delDone: true, delDelivAt: '2026-10-21T08:00:00Z', step: '8. PALLETED' }); // delivered, not shipped, on its van
  o('WO-23', { cienHold: { at: '2026-10-19T09:00:00Z' }, delv: true });                               // on hold
  o('WO-24', { step: '9. JOB SHIPPED', cienStep: '9. JOB SHIPPED', shipBack: { at: '2026-10-19T09:00:00Z', by: 'Ann', cs: '9. JOB SHIPPED' }, delv: true }); // brought back
  o('WO-25', { step: '9. JOB SHIPPED', cienStep: '9. JOB SHIPPED', shippedAt: '2026-10-20T09:00:00Z', shippedStep: '9. JOB SHIPPED' }); // shipped
  o('P-1001', { title: 'HOUSE P-NUMBER KITCHEN', floor: 'T1', unit: '900' });                           // planner P-number
  o('HAND-1', { manual: true, title: 'HAND JOB' });                                                    // hand job
  o('WO-26', { customer: 'Nobody Homes', delv: true, delVeh: 'VOLVO', delDay: 'Thu', delWk: WK });  // customer not linked
  return r;
}
function server() {
  const S = X.makeServer(data());
  const lst = (id, wos, extra) => X.F3.seedList(S, id, { wos, name: 'List ' + id, list: extra || {} });
  lst('L2', ['WO-2'], { sent_at: '2026-10-20T10:00:00Z' });
  lst('L20', ['WO-20']); lst('L21', ['WO-21'], { log: [{ at: '2026-10-20T10:00:00Z', by: 'Saw', what: 'Sent back for re-cutting' }] });
  lst('LBI', ['WO-BI-2542-17']); lst('L22', ['WO-22']); lst('L26', ['WO-26']); lst('L25', ['WO-25']);
  // PM rows: WO-21, a waiting row, WO-25 (shipped), WO-1
  [['Q1', { wo: 'WO-21' }], ['Q2', { name: 'WAIT', req_date: '2026-12-01' }], ['Q3', { wo: 'WO-25' }], ['Q4', { wo: 'WO-1' }], ['Q5', { wo: 'WO-22' }]]
    .forEach(([id, f], i) => X.seqRow(S, id, 'P1', Object.assign({ state: f.wo ? 'matched' : 'waiting', pos: i + 1 }, f)));
  return S;
}
const pills = p => p.evaluate(() => {
  const out = [];
  document.querySelectorAll('.seq-no').forEach(el => {
    let n = el.previousSibling; if (!n && el.parentElement && el.parentElement.id === 'me-hsq') n = el.parentElement.previousSibling;
    const wo = String(n ? n.textContent : '').replace(/^✓\s*/, '').replace(/\s*·\s*not from Cienapps$/, '').trim().split(/\s+/).pop();
    out.push({ wo, txt: el.textContent });
  });
  seqMapsDrop(); out.forEach(x => { x.want = seqNoTxt(x.wo); }); return out;
});
const bad = a => a.filter(x => x.txt !== x.want);
(async () => {
  const browser = await H.chromium.launch();
  const S = server();
  const t = await X.dev(browser, S, 'office'); const p = t.page;
  for (let i = 0; i < 30 && !(await p.evaluate(() => seqVis() && LST.sq.size > 0)); i++) await sleep(150);
  const want = await p.evaluate(() => { seqMapsDrop(); const o = {}; DB.orders.forEach(j => { o[j.wo] = seqNoTxt(j); }); return o; });
  console.log('NUMBERS ' + JSON.stringify(want));
  // rows: WO-21 #1, wait #2, (WO-25 shipped), WO-1 #3, (WO-22 delivered); then not placed in WO order:
  rec('rows: WO-21 #1, waiting #2, WO-1 #3 (shipped WO-25 and delivered WO-22 not counted)', want['WO-21'] === '#1' && want['WO-1'] === '#3' && want['WO-25'] === '' && want['WO-22'] === '', JSON.stringify(want));
  const np = await p.evaluate(() => { seqMapsDrop(); return (seqNoMap().np.get('P1') || []).map(o => o.wo + seqNoTxt(o)); });
  console.log('NOT PLACED ' + JSON.stringify(np));
  rec('coded WO-BI-2542-17 numbered between WO-2542-16 and WO-2542-18 (WO-number order)', (() => { const i = np.findIndex(x => /^WO-2542-16#/.test(x)), j = np.findIndex(x => /^WO-BI-2542-17#/.test(x)), k = np.findIndex(x => /^WO-2542-18#/.test(x)); return i >= 0 && j === i + 1 && k === j + 1; })(), JSON.stringify(np));
  rec('on hold WO-23: no number; brought back WO-24: a number', want['WO-23'] === '' && /^#\d+$/.test(want['WO-24']), JSON.stringify([want['WO-23'], want['WO-24']]));
  // Round 4 (Garry 11 Dec "All jobs need a customer"): a customer not linked to a project is numbered in its own customer run
  const h26 = await p.evaluate(() => { seqMapsDrop(); const i = seqNoOf('WO-26'); return i ? { n: i.n, of: i.of, cust: !!i.cust, why: i.why } : null; });
  rec('hand job: no number; customer not linked (WO-26): #1 of 1 in the "Nobody Homes" customer run (round 4)', want['HAND-1'] === '' && want['WO-26'] === '#1' && h26 && h26.cust && h26.of === 1 && h26.why === 'none', JSON.stringify([want['HAND-1'], want['WO-26'], h26]));
  const pInfo = await p.evaluate(() => ({ n: seqNoTxt('P-1001'), offered: seqJobsNoRow('P1').some(o => o.wo === 'P-1001'), start: seqJobsToStart('P1').some(o => o.wo === 'P-1001') }));
  rec('P-number P-1001: has a number (' + pInfo.n + ') and is offered in "To place" (' + pInfo.offered + ') and Start (' + pInfo.start + ') (round 4)', !!pInfo.n && pInfo.offered && pInfo.start, JSON.stringify(pInfo));
  const seen = {}; const add = (scr, a) => a.forEach(x => { (seen[x.wo] = seen[x.wo] || {})[scr] = x.txt; });
  for (const tb of ['b', 'd', 'l']) {
    await p.evaluate(tb => showTab(tb), tb); await sleep(400);
    const a = await pills(p); add('office-' + tb, a);
    rec('office ' + tb + ': every pill = its number (' + a.length + ')', a.length > 0 && !bad(a).length, JSON.stringify(bad(a).slice(0, 4)));
  }
  // Deliveries: the delivered-not-shipped WO-22 on its van — shown? with no number
  await p.evaluate(() => showTab('d')); await sleep(300);
  const d22 = await p.evaluate(() => { const e = [...document.querySelectorAll('[data-dw="WO-22"]')]; return { n: e.length, pill: e.some(x => x.querySelector('.seq-no')), txt: e.map(x => x.innerText.replace(/\s+/g, ' ').slice(0, 120)) }; });
  console.log('WO-22 (delivered, not shipped) on Deliveries: ' + JSON.stringify(d22));
  rec('[REPORT] delivered-not-shipped WO-22 on Deliveries: no pill', !d22.pill, JSON.stringify(d22));
  // 📦 Shipped tab: no number anywhere (incl. "Delivered — not yet shipped" and "On hold")
  await p.evaluate(() => showTab('h')); await sleep(400);
  const sh = await p.evaluate(() => ({ pills: document.querySelectorAll('#app .seq-no').length, txt: document.getElementById('app').innerText, hasNo: /#\d+\b/.test(document.getElementById('app').innerText) }));
  rec('📦 Shipped tab: no pill, no "#n" (shows shipped WO-25 and on-hold WO-23)', !sh.pills && /WO-25/.test(sh.txt) && /WO-23/.test(sh.txt), JSON.stringify({ pills: sh.pills, hasNo: sh.hasNo, has25: /WO-25/.test(sh.txt), has22: /WO-22/.test(sh.txt), has23: /WO-23/.test(sh.txt) }));
  rec('📦 Shipped tab: no "#n" text', !sh.hasNo, (sh.txt.match(/.{40}#\d+\b.{20}/) || [''])[0]);
  await t.close();
  // other roles — saw / stores under #29's rule
  for (const role of ['saw', 'stores', 'driver', 'floor', 'pm', 'prod']) {
    const r = await X.dev(browser, S, role, role === 'pm' ? { me: { pm: 'John Burke' } } : {});
    for (let i = 0; i < 30 && !(await r.page.evaluate(() => seqVis() && LST.sq.size > 0)); i++) await sleep(150);
    for (let i = 0; i < 40 && !(await r.page.evaluate(() => lists().filter(l => !l.tpl).length >= 8)); i++) await sleep(150); // lists loaded (flaky under load otherwise)
    if (role === 'driver') { await r.page.evaluate(() => { localStorage.setItem('wpfDrvName', 'Dan'); localStorage.setItem('wpfDrvVeh', 'VOLVO'); render(); }); await sleep(300); }
    if (role === 'pm') { await r.page.evaluate(() => { PMALL = true; pmTab = ''; render(); }); await sleep(300); }
    await r.page.evaluate(() => render()); await sleep(300);
    if (role === 'saw' || role === 'stores') { await r.page.evaluate(() => { const b = document.getElementById('wl-upc'); if (b && /show/.test(b.textContent)) b.click(); }); await sleep(300); } // Work ahead (later days) open
    const a = await pills(r.page); add(role, a);
    const txt = await r.page.evaluate(() => document.getElementById('app').innerText);
    rec(role + ': every pill = its number (' + a.length + ' pills: ' + [...new Set(a.map(x => x.wo + x.txt))].join(' ') + ')', !bad(a).length && (a.length > 0 || role === 'prod' || role === 'driver'), JSON.stringify(bad(a).slice(0, 4)));
    if (role === 'saw' || role === 'stores') {
      if (process.env.DBG) console.log('TXT ' + role + ' ' + txt.replace(/\n+/g, ' | ').slice(0, 2500));
      if (process.env.DBG) console.log('BENCH ' + role + ' ' + await r.page.evaluate(() => JSON.stringify(lists().filter(l => !l.tpl).map(l => l.id + ':' + listBenchWhy(l, ROLE === 'saw' ? 'saw' : 'fit') + ':' + JSON.stringify({ sent: l.sentAt, log: l.log, wos: l.wos, reb: (DB.orders.find(o => o.wo === (l.wos || [])[0]) || {}).delRebook })))));
      const on = ['WO-1', 'WO-2', 'WO-20', 'WO-21', 'WO-BI-2542-17'].filter(w => txt.includes(w));
      const pw = new Set(a.map(x => x.wo));
      rec(role + ': booked WO-1, sent WO-2, to-be-rebooked WO-20, started WO-21 (saw only), coded booked WO-BI-2542-17 shown with their pill', on.every(w => pw.has(w)) && ['WO-1', 'WO-2', 'WO-20', 'WO-BI-2542-17'].concat(role === 'saw' ? ['WO-21'] : []).every(w => on.includes(w)), 'shown ' + on.join() + ' pills ' + [...pw].join());
      rec(role + ': not-linked WO-26 (booked) shown WITH its customer-run pill #1 (round 4); delivered WO-22 / shipped WO-25 lists not on the bench', pw.has('WO-26') && a.filter(x => x.wo === 'WO-26').every(x => x.txt === '#1') && !txt.includes('WO-25'), 'WO-26 shown ' + txt.includes('WO-26') + ' · WO-22 ' + txt.includes('WO-22') + ' · WO-25 ' + txt.includes('WO-25'));
    }
    await r.close();
  }
  const clash = Object.entries(seen).filter(([w, m]) => new Set(Object.values(m)).size > 1);
  rec('same WO, same number on every screen (' + Object.keys(seen).length + ' WOs)', !clash.length, JSON.stringify(clash.slice(0, 3)));
  console.log('SCREENS ' + JSON.stringify(seen));
  // second PC: PC A ships WO-21 (#1) from the Shipped step; PC B (open on the board) renumbers after its poll
  {
    const A = await X.dev(browser, S, 'office'), B = await X.dev(browser, S, 'office');
    for (const q of [A, B]) for (let i = 0; i < 30 && !(await q.page.evaluate(() => seqVis() && LST.sq.size > 0)); i++) await sleep(150);
    await B.page.evaluate(() => showTab('b')); await sleep(300);
    const b0 = await B.page.evaluate(() => { seqMapsDrop(); return seqNoTxt('WO-1'); });
    await A.page.evaluate(async () => { const o = DB.orders.find(x => x.wo === 'WO-21'); stepShipApply(o, '9. JOB SHIPPED', 'Ann', nowISO()); sched(); render(); for (let i = 0; i < 40 && typeof SAVING !== 'undefined' && SAVING; i++) await new Promise(r => setTimeout(r, 100)); });
    await sleep(1500);
    const a1 = await A.page.evaluate(() => { showTab('b'); const e = document.querySelector('[data-hl="WO-1"]'); const pl = e && e.parentElement.querySelector('.seq-no'); return pl ? pl.textContent : ''; });
    rec('PC A ships WO-21 (#1): WO-1 goes #3 → #2 at once on PC A', b0 === '#3' && a1 === '#2', b0 + ' → ' + a1);
    const shipped = (S.row.orders.find(o => o.wo === 'WO-21') || {}).shippedAt;
    await B.page.evaluate(async () => { if (typeof poll === 'function') await poll(); else await loadDB(); render(); }); await sleep(600);
    const b1 = await B.page.evaluate(() => { const e = document.querySelector('[data-hl="WO-1"]'); const pl = e && e.parentElement.querySelector('.seq-no'); return pl ? pl.textContent : ''; });
    rec('PC B after its poll: WO-1 shows #2 (saved shippedAt ' + !!shipped + ')', b1 === '#2', b1);
    await A.close(); await B.close();
  }
  rec('no page errors', !(S.errors || []).length, JSON.stringify(S.errors));
  await browser.close(); X.finish();
})().catch(e => { console.error(e); process.exit(1); });
