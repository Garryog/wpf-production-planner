// Tester round 3 (11 Dec) — "drop the approval for now" (settings.seqAsk, missing = OFF). Gaps not in ask1-direct:
//  A  leftover OPEN request (tick off): Production Manager REFUSES → tab gone, the PM can then change WO-7 directly
//  B  leftover OPEN request: Production Manager APPROVES → applied, tab gone, then direct works
//  C  office and Production Manager move a fixed row inside the window: reason asked, logged "direct" (Late changes)
//  D  reason: "Other" with empty / spaces refused, Cancel changes nothing
//  E  a PM with no rights to the project (Lucan): no move / date buttons, seqCanEdit false
//  F  an old screen (parent #29, 1265cb9 — before seqAsk) saves while the tick is ON → is the tick kept?
// Fake Supabase only. Run: node tests/seq3/r3-a-approval.test.js
const L = require('../seq/shiplib.js');
const { H, D, DS, rec, sleep } = L;
const moves = S => (S.rpcCalls || []).filter(c => c.fn === 'seq_move').map(c => c.args);
const byStatus = (S, st) => L.reqs(S).filter(q => q.status === st);
const strip = p => p.evaluate(() => [...document.querySelectorAll('.tab, .ptab, [data-ptab], button')].map(b => b.textContent).filter(t => /Requests/.test(t)).join(' | '));
const PARENT = (() => { try { return require('child_process').execSync('git show 1265cb9:index.html', { cwd: require('path').resolve(__dirname, '../..'), maxBuffer: 64 << 20 }).toString(); } catch (e) { return null; } })();
(async () => {
  const browser = await H.chromium.launch();
  const P = n => console.log('\n--- ' + n);
  for (const how of ['refuse', 'approve']) {
    P('A/B leftover open move request, Production Manager ' + how + 's');
    const S = L.setup();
    DS.reqInsert(S.db, { id: 'R-OLD', project_id: 'P1', kind: 'move', seq_ids: ['QE'], wos: ['WO-7'], change: { ids: ['QE'], after: null, to: 1 }, preview: { line: 'WO-7 from #7 to #1' }, why: 'Customer delay', asked_by: 'Mary Kelly' });
    const pr = await L.prodDev(browser, S, 'Pat Prod');
    rec(how + ': "✋ Requests (1)" shows with the tick off', /Requests \(1\)/.test(await strip(pr.page)), await strip(pr.page));
    await pr.page.evaluate(() => { prodTab = 'req'; render(); }); await sleep(300);
    const sel = how === 'refuse' ? '[data-srno="R-OLD"]' : '[data-srok="R-OLD"]';
    await pr.page.evaluate(() => { window.prompt = () => 'Not now'; }); // a refusal reason
    const c = await L.click(pr.page, sel); await sleep(2500);
    const ov = await pr.page.evaluate(() => [...document.querySelectorAll('.pod-ovl')].map(o => o.innerText).join(' | '));
    if (ov) { await pr.page.evaluate(() => { const o = [...document.querySelectorAll('.pod-ovl')].pop(); const t = o.querySelector('textarea, input[type=text]'); if (t) { t.value = 'Not now'; t.dispatchEvent(new Event('input')); } const b = [...o.querySelectorAll('button')].find(b => /refuse|send|ok|yes|approve/i.test(b.textContent) && !/cancel/i.test(b.textContent)); if (b) b.click(); }); await sleep(2500); }
    const q = D.find(S.db, 'seq_requests', 'R-OLD');
    rec(how + ': request status ' + q.status, how === 'refuse' ? q.status === 'refused' : q.status === 'approved', c + ' ' + q.status + ' ov=' + ov.slice(0, 200));
    await pr.page.evaluate(() => { prodTab = 'today'; render(); }); await sleep(300);
    rec(how + ': "✋ Requests" tab gone afterwards', !/Requests/.test(await strip(pr.page)), await strip(pr.page));
    if (how === 'approve') rec('approve: WO-7 moved to #1 by the approval', L.dbOrder(S)[0] === 'QE', L.dbOrder(S).join());
    await pr.close();
    const pm = await L.pmDev(browser, S, 'John Burke'); const p = pm.page;
    const n0 = moves(S).length;
    const target = how === 'refuse' ? '[data-sequp="QE"]' : '[data-seqdn="QE"]';
    await L.click(p, target); await sleep(600);
    const t1 = await L.toast(p), why = await L.reasonOpen(p);
    if (why) await L.pickWhy(p, 'Production');
    rec(how + ': afterwards the PM changes WO-7 directly (reason asked, moved, logged direct)', !/withdraw that request first/.test(t1) && /Change the order of fixed jobs/.test(why) && moves(S).length === n0 + 1 && byStatus(S, 'direct').length === 1, t1 + ' | ' + why.slice(0, 80) + ' | ' + JSON.stringify(L.reqs(S).map(x => x.status)));
    rec(how + ': no page errors', !(S.errors || []).length, JSON.stringify(S.errors));
    await pm.close();
  }

  for (const role of ['office', 'prod']) {
    P('C ' + role + ' moves a fixed row inside the window (tick off)');
    const S = L.setup();
    const t = role === 'office' ? await L.offDev(browser, S) : await L.prodDev(browser, S, 'Pat Prod');
    const p = t.page;
    await p.evaluate(() => seqOpen('P1')); await sleep(600);
    await L.click(p, '[data-sequp="QD"]'); await sleep(600);
    const why = await L.reasonOpen(p);
    if (why) await L.pickWhy(p, 'Site not ready');
    const mv = moves(S);
    rec(role + ': ▲ on fixed WO-2: reason asked, no "Ask the Production Manager", moved', /Change the order of fixed jobs|Why/.test(why) && !/Ask the Production Manager/.test(why) && mv.length === 1 && mv[0].p_why === 'Site not ready', why.slice(0, 120) + ' ' + JSON.stringify(mv));
    rec(role + ': logged as ONE direct move (Late changes), nothing open', byStatus(S, 'direct').length === 1 && !byStatus(S, 'open').length, JSON.stringify(L.reqs(S).map(x => [x.status, x.kind, x.asked_by])));
    rec(role + ': no page errors', !(S.errors || []).length, JSON.stringify(S.errors));
    await t.close();
  }

  P('D reason: Other with nothing / spaces');
  {
    const S = L.setup();
    const pm = await L.pmDev(browser, S, 'John Burke'); const p = pm.page;
    for (const ans of ['', '   ', null]) {
      await p.evaluate(a => { window.prompt = () => a; }, ans);
      await L.click(p, '[data-sequp="QD"]'); await sleep(500);
      const why = await L.reasonOpen(p);
      await p.evaluate(() => { const b = [...document.querySelectorAll('.pod-ovl [data-why]')].find(x => x.dataset.why === 'Other'); if (b) b.click(); }); await sleep(600);
      const still = await L.reasonOpen(p);
      rec('Other with ' + JSON.stringify(ans) + ': refused (dialog stays, nothing moved, nothing logged)', !!why && !!still && !moves(S).length && !L.reqs(S).length, JSON.stringify([!!why, !!still, moves(S).length, L.reqs(S).length]));
      await p.evaluate(() => { const b = document.querySelector('.pod-ovl #pod-x'); if (b) b.click(); }); await sleep(300);
    }
    rec('Cancel: nothing moved / logged', !moves(S).length && !L.reqs(S).length, JSON.stringify(moves(S)));
    // date window: Save stays off until a reason is picked
    await L.dtGo(p, '[data-seqdate="QD"]'); await L.dtFill(p, { 'sd-date': '2026-10-30' });
    const ok0 = await p.evaluate(() => !document.querySelector('.seq-dtdlg #sd-ok').disabled);
    rec('📅 fixed WO-2: Save disabled until a reason is picked', !ok0, 'enabled=' + ok0);
    await L.closeDlg(p);
    await pm.close();
  }

  P('E a PM with no rights to the project');
  {
    const S = L.setup();
    D.update(S.db, 'projects', D.find(S.db, 'projects', 'P2'), { pms: ['Mary Kelly'] });
    L.seqRow(S, 'LZ1', 'P2', { wo: 'WO-6', floor: 'A1', unit: '4', state: 'matched', pos: 1 });
    const pm = await L.pmDev(browser, S, 'John Burke'); const p = pm.page;
    await p.evaluate(() => { SEQV.pid = 'P2'; pmTab = 'seq'; render(); }); await sleep(500);
    const r = await p.evaluate(() => ({ can: seqCanEdit('P2'), shows: /Lucan/.test(((document.getElementById('seq-pg') || {}).innerText || '').slice(0, 60)) }));
    rec('John (not a Lucan PM): his Sequence tab does not open Lucan; seqCanEdit(P2) false', !r.can && !r.shows, JSON.stringify(r));
    // the office-style window forced open on his screen (seqOpen) — read-only?
    await p.evaluate(() => { try { seqOpen('P2'); } catch (e) { window.__e = String(e); } }); await sleep(600);
    const r2 = await p.evaluate(() => ({ e: window.__e || '', btn: [...document.querySelectorAll('[data-sequp="LZ1"], [data-seqto="LZ1"], [data-seqdate="LZ1"], [data-seqtick="LZ1"]')].filter(b => !b.disabled).length }));
    rec('John forcing the Lucan window open (seqOpen): no live move / date / tick controls on its row', r2.btn === 0, JSON.stringify(r2));
    await L.click(p, '[data-seqdn="LZ1"]'); await sleep(500); if (await L.reasonOpen(p)) await L.pickWhy(p, 'Production');
    rec('… and nothing is written for Lucan', !moves(S).length, JSON.stringify(moves(S)));
    await pm.close();
  }

  P('F old screen (parent #29, before seqAsk) saves while the tick is ON');
  if (!PARENT) rec('parent index.html (1265cb9) readable', false);
  else {
    const S = L.setup(null, { seqAsk: true });
    const old = await L.offDev(browser, S); await L.swapHtml(old, PARENT, 'office');
    await old.page.evaluate(() => { const o = DB.orders.find(x => x.wo === 'WO-3'); o.notes = 'old screen note'; sched(); }); await sleep(3000);
    const kept = S.row.settings.seqAsk, note = (L.job(S, 'WO-3') || {}).notes;
    rec('[expected per plan: old screen may drop it → falls back to OFF] old screen saved the note; settings.seqAsk after its save = ' + JSON.stringify(kept), note === 'old screen note', JSON.stringify({ kept, note }));
    console.log('OLD-SCREEN seqAsk after save: ' + JSON.stringify(kept));
    const pm = await L.pmDev(browser, S, 'John Burke');
    const on = await pm.page.evaluate(() => seqAskOn());
    rec('PM screen after the old save: requests ' + (on ? 'still ON' : 'OFF (tick lost silently)'), true, String(on));
    rec('old-screen run: no page errors', !(S.errors || []).length, JSON.stringify(S.errors));
    await pm.close(); await old.close();
  }
  await browser.close(); L.finish();
})().catch(e => { console.error(e); process.exit(1); });
