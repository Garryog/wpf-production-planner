// Tester round 1 (8 Dec) — PM sequence table with the number: shipped rows hidden, on-hold ⏸, grey "not placed yet";
// "# Move to…" by the number shown, ▲ ▼ over hidden rows, Whole house with a hidden shipped house-mate, seq_move versions,
// the toast / request / history wording vs the # shown (Coder doubt 2), PM (fixed-window) request path.
// Fake Supabase only. Run: node tests/seq/n3-pm-moves.test.js
const X = require('./nlib.js');
const { H, D, rec, sleep } = X;
const WOS = { A: ['T1', '1'], S1: ['T1', '5'], B: ['T1', '5'], H: ['T1', '6'], C: ['T1', '7'], S2: ['T1', '8'], D: ['T1', '9'] };
function server(opt) {
  const r = X.v2Row();
  if (opt && opt.seqAsk !== undefined) r.settings.seqAsk = opt.seqAsk; // RE-POINTED round 3: the request path is behind Settings → seqAsk (off by default)
  r.orders = r.orders.filter(o => o.customer !== 'Aderrig Homes'); // only this test's jobs in P1
  Object.entries(WOS).forEach(([k, [f, u]]) => r.orders.push(H.order({ wo: 'WO-' + k, customer: 'Aderrig Homes', floor: f, unit: u, title: 'HOUSE ' + k + (k === 'B' ? " O'Grady \"<b>x</b>\"" : ''), dueDate: /^S/.test(k) ? '2026-10-10' : '2026-12-10', origDueDate: /^S/.test(k) ? '2026-10-10' : '2026-12-10', plannedWeek: '',
    shippedAt: /^S/.test(k) ? '2026-10-12T10:00:00Z' : undefined, cienHold: k === 'H' })));
  r.orders.push(H.order({ wo: 'WO-E', customer: 'Aderrig Homes', floor: 'T2', unit: '1', title: 'HOUSE E', dueDate: '2026-12-20', origDueDate: '2026-12-20', plannedWeek: '' }));
  const S = X.makeServer(r);
  D.update(S.db, 'projects', D.find(S.db, 'projects', 'P1'), { pms: ['John Burke'] });
  Object.keys(WOS).forEach((k, i) => X.seqRow(S, 'R' + k, 'P1', { wo: 'WO-' + k, state: 'matched', pos: i + 1, floor: WOS[k][0], unit: WOS[k][1] }));
  return S;
}
const look = p => p.evaluate(() => [...document.querySelectorAll('#seq-pg tbody tr')].map(tr => { const n = tr.querySelector('.seq-n'); const wo = (tr.querySelector('td[data-l="WO"] b') || {}).textContent || ''; return wo + '=' + (n ? n.textContent.trim() : ''); }));
const whyTxt = p => p.evaluate(() => { const o = [...document.querySelectorAll('.pod-ovl')].filter(o => o.querySelector('[data-why]')).pop(); return o ? o.innerText.replace(/\s+/g, ' ').slice(0, 200) : ''; });
const answer = p => p.evaluate(() => { const o = [...document.querySelectorAll('.pod-ovl')].filter(o => o.querySelector('[data-why]')).pop(); if (o) o.querySelector('[data-why="Production"]').click(); return !!o; });
const toastTxt = p => p.evaluate(() => (document.getElementById('toast') || {}).textContent || '');
const dbOrder = S => X.order(S, 'P1').map(id => D.find(S.db, 'project_seq', id).wo.slice(3));
async function open(browser, S, role) {
  const t = await X.dev(browser, S, role, role === 'pm' ? { me: { pm: 'John Burke' } } : {});
  await t.page.evaluate(() => { if (ROLE === 'pm') { pmTab = 'seq'; SEQV.pid = 'P1'; render(); } else seqOpen('P1'); }); await sleep(500);
  return t;
}
(async () => {
  const browser = await H.chromium.launch();
  let S = server();
  let t = await open(browser, S, 'office'); let p = t.page;
  let L = await look(p);
  rec('table: shipped rows hidden, # = 1 A, 2 B, ⏸ H, 3 C, 4 D, grey WO-E 5', JSON.stringify(L) === JSON.stringify(['WO-A=1', 'WO-B=2', 'WO-H=⏸', 'WO-C=3', 'WO-D=4', 'WO-E=5']), JSON.stringify(L));
  rec('"Show shipped (2)" button', await p.evaluate(() => (document.getElementById('seq-shipt') || {}).textContent) === 'Show shipped (2)');
  const pill = await p.evaluate(() => { seqMapsDrop(); return ['WO-A', 'WO-B', 'WO-C', 'WO-D', 'WO-E'].map(w => seqNoTxt(w)).join(); });
  rec('pills elsewhere agree with the table', pill === '#1,#2,#3,#4,#5', pill);
  // # Move to… 2 on WO-D (raw position 7)
  await p.evaluate(() => { window.__prompt = '2'; document.querySelector('[data-seqto="RD"]').click(); }); await sleep(500);
  const why0 = await whyTxt(p);
  rec('office Move to 2 on D: no "fixed jobs" reason asked because of a HIDDEN shipped row (shipped = past dates = "fixed")', !/WO-S[12]/.test(why0), why0);
  await answer(p); await sleep(800);
  L = await look(p); const tm = await toastTxt(p);
  const mv = (S.rpcCalls || []).filter(c => c.fn === 'seq_move').pop();
  rec('Move to 2: WO-D shows 2, B 3, C 4 (database: A S1 D B H C S2)', JSON.stringify(L.slice(0, 5)) === JSON.stringify(['WO-A=1', 'WO-D=2', 'WO-B=3', 'WO-H=⏸', 'WO-C=4']) && dbOrder(S).join() === 'A,S1,D,B,H,C,S2', JSON.stringify([L, dbOrder(S)]));
  // RE-POINTED round 3 (one expectation everywhere): the contract is the number ON SCREEN — the moved row lands at the # asked among
  // the numbered rows, with the anchor's version as read. Which database row is the anchor (a hidden shipped row or a visible one) is
  // NOT asserted (n3 used to want the hidden S1, ship2 / ship8 a visible row; both give the same screen).
  const anc = mv && S.db.t.project_seq.find(r => r.id === mv.args.p_after);
  rec('seq_move args: lands #2 on screen; anchor\'s version sent as read; anchor is a row of this project', mv && L[1] === 'WO-D=2' && anc && anc.project_id === 'P1' && JSON.stringify(mv.args.p_expect) === '[1]' && mv.args.p_after_ver === 1, JSON.stringify(mv && mv.args));
  rec('doubt 2: the toast after "Move to 2" says #2 (the number shown), not the raw position', /#2\b/.test(tm) && !/#3\b/.test(tm), tm);
  // History: "#a → #b" in raw positions
  const hist = S.db.t.project_events.filter(e => e.entity === 'seq' && e.act === 'move').pop();
  console.log('history row: ' + JSON.stringify(hist));
  // ▲ on WO-D (#2): the row above is hidden S1 → it goes above A
  await p.evaluate(() => document.querySelector('[data-sequp="RD"]').click()); await sleep(500); await answer(p); await sleep(800);
  L = await look(p);
  rec('▲ on #2 steps over the hidden shipped row → D is #1', L[0] === 'WO-D=1' && L[1] === 'WO-A=2', JSON.stringify([L, dbOrder(S)]));
  rec('▲ disabled on the top visible row', await p.evaluate(() => document.querySelector('[data-sequp="RD"]').disabled));
  // ▼ on the last visible row (C, a hidden S2 below it) → "Already at the bottom", nothing sent
  const n0 = (S.rpcCalls || []).filter(c => c.fn === 'seq_move').length;
  const dnDis = await p.evaluate(() => document.querySelector('[data-seqdn="RC"]').disabled);
  await p.evaluate(() => document.querySelector('[data-seqdn="RC"]').click()); await sleep(500);
  rec('▼ on the last visible row: disabled / nothing moved (hidden shipped row below)', dnDis || (S.rpcCalls || []).filter(c => c.fn === 'seq_move').length === n0, (await toastTxt(p)) + ' dis=' + dnDis);
  // Move to a number held by a grey "not placed yet" job (5): goes to the bottom of the rows, toast says so?
  await p.evaluate(() => { window.__prompt = '5'; document.querySelector('[data-seqto="RA"]').click(); }); await sleep(500); await answer(p); await sleep(800);
  L = await look(p);
  rec('Move to 5 (= grey WO-E\'s number) → A to the bottom of the placed rows (#4), WO-E stays 5', L[4] === 'WO-A=4' && L[5] === 'WO-E=5', JSON.stringify(L) + ' ' + await toastTxt(p));
  // garbage input
  await p.evaluate(() => { window.__prompt = '0'; document.querySelector('[data-seqto="RA"]').click(); }); await sleep(300);
  rec('Move to 0 → refused with a toast', /from 1 to 4/.test(await toastTxt(p)), await toastTxt(p));
  rec('office: no page errors', !(S.errors || []).length, JSON.stringify(S.errors));
  await t.close();

  // ---- Whole house: B's house-mate S1 is shipped and hidden; moving B (house mode) moves the hidden row too?
  S = server(); t = await open(browser, S, 'office'); p = t.page;
  await p.evaluate(() => { SEQV.house = true; window.__prompt = '4'; document.querySelector('[data-seqto="RB"]').click(); }); await sleep(800);
  const why = await p.evaluate(() => { const o = [...document.querySelectorAll('.pod-ovl')].pop(); return o ? o.innerText.slice(0, 300) : ''; });
  rec('Whole house move of B (house-mate S1 hidden + shipped): no "fixed job" reason asked because of a hidden shipped row', !/WO-S1/.test(why), why);
  await p.evaluate(() => document.querySelectorAll('.pod-ovl:not(.seq-ovl)').forEach(x => x.remove()));
  await t.close();
  // ---- PM (fixed-window rule): ▲ over a hidden SHIPPED row (past dates = "fixed") → asks the Production Manager about a row he cannot see
  S = server({ seqAsk: true }); t = await open(browser, S, 'pm'); p = t.page; // RE-POINTED round 3: tick ON = the old B7 request path
  L = await look(p);
  await p.evaluate(() => document.querySelector('[data-sequp="RB"]').click()); await sleep(600);
  const ask = await p.evaluate(() => { const o = [...document.querySelectorAll('.pod-ovl')].pop(); return o ? o.innerText.slice(0, 300) : ''; });
  rec('PM ▲ on B (#2, above it only A + hidden shipped S1): plain move, no Production Manager request about hidden shipped WO-S1', !/S1/.test(ask) && dbOrder(S).join() === 'B,A,S1,H,C,S2,D', JSON.stringify([ask, dbOrder(S)]));
  rec('doubt 2: PM request wording uses the number shown (B is #2 → #1), not raw positions (#3 → #1)', !/from #3 to #1/.test(ask), ask.slice(0, 200));
  await p.evaluate(() => document.querySelectorAll('.pod-ovl').forEach(x => x.remove()));
  // PM moving a real fixed row → a request is made (non-editor path still works) — make C fixed (due in 3 days)
  await p.evaluate(() => { const o = DB.orders.find(o => o.wo === 'WO-C'); o.dueDate = '2026-10-24'; render(); }); await sleep(300);
  await p.evaluate(() => { window.__prompt = '1'; document.querySelector('[data-seqto="RC"]').click(); }); await sleep(500);
  const req = await p.evaluate(async () => { const o = [...document.querySelectorAll('.pod-ovl')].pop(); const t = o ? o.innerText : ''; const b = o && o.querySelector('[data-why], .why-b, button[data-r]'); return { t: t.slice(0, 400), btns: o ? [...o.querySelectorAll('button')].map(b => b.textContent).slice(0, 8) : [] }; });
  rec('PM Move to 1 on fixed C (#3) → "Ask the Production Manager?" says "from #3 to #1" (the number shown, not raw #5)', /Ask the Production Manager/.test(req.t) && /from #3 to #1\b/.test(req.t), JSON.stringify(req));
  rec('pm: no page errors', !(S.errors || []).length, JSON.stringify(S.errors));
  await t.close();
  // ---- round 3: tick OFF (default) — the same move is made by the PM himself: a reason is asked, wording uses the # shown
  S = server(); t = await open(browser, S, 'pm'); p = t.page;
  await p.evaluate(() => { const o = DB.orders.find(o => o.wo === 'WO-C'); o.dueDate = '2026-10-24'; render(); }); await sleep(300);
  await p.evaluate(() => { window.__prompt = '1'; document.querySelector('[data-seqto="RC"]').click(); }); await sleep(500);
  const dir = await whyTxt(p);
  rec('[seqAsk off] PM Move to 1 on fixed C: a reason is asked, no "Ask the Production Manager"', /Why/.test(dir) && !/Ask the Production Manager/.test(dir), dir);
  rec('[seqAsk off, round 4 9ec3e15] the direct-change reason box shows the move line "WO-C from #3 to #1"', /WO-C from #3 to #1\b/.test(dir), dir.slice(0, 300));
  await answer(p); await sleep(900);
  L = await look(p);
  const rq = S.db.t.seq_requests || [];
  rec('[seqAsk off] … made at once: WO-C shows #1; logged as ONE "direct" record (not open), its line "WO-C from #3 to #1", reason kept', L[0] === 'WO-C=1' && rq.length === 1 && rq[0].status === 'direct' && rq[0].preview.line === 'WO-C from #3 to #1' && rq[0].why === 'Production', JSON.stringify([L, rq]).slice(0, 600));
  rec('pm (off): no page errors', !(S.errors || []).length, JSON.stringify(S.errors));
  await t.close();
  await browser.close(); X.finish();
})().catch(e => { console.error(e); process.exit(1); });
