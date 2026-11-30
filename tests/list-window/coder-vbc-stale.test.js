// Coder check (Tester G, 30 Nov): a list viewed with 👁 View list and changed on another PC afterwards — ✓ Confirm / ✓ Use
// stop and ask (View again / Confirm anyway / Cancel); Confirm all green skips it with a note; a row never viewed confirms as today.
// Fake Supabase only. Run: node tests/list-window/coder-vbc-stale.test.js
const F = require('../stage3/fix3.js');
const { H, D } = F;
let pass = 0, fail = 0; const rec = (n, ok, d) => { ok ? pass++ : fail++; console.log((ok ? 'PASS ' : 'FAIL ') + n + (ok || !d ? '' : '  -> ' + String(d).slice(0, 600))); };
const J = JSON.stringify, CH = 'CAIRN HOMES - CHERRYWOOD PHASE 2';
function server(o) {
  o = o || {};
  const mk = (wo, title, x) => H.order(Object.assign({ wo, title, customer: CH, step: '5. WORK ORDER PROCESSED', procAt: '2026-10-21', dueDate: '2026-12-15', origDueDate: '2026-12-15', plannedWeek: '2026-12-14' }, x || {}));
  const row = F.v2Row(); row.orders = [mk('WO-1', 'HOUSE 14 - TYPE B KITCHEN', { unit: '14' }), mk('WO-2', 'HOUSE 15 TYPE B KITCHEN', { unit: '15' })];
  const S = F.makeServer(row);
  D.insert(S.db, 'projects', { id: 'P1', name: 'Cherrywood Phase 2', customer: 'Cairn Homes' });
  D.insert(S.db, 'project_materials', { id: 'M1', project_id: 'P1', name: 'MFC White', kind: 'sheet' });
  F.seedList(S, 'T1', { name: 'Type B kitchen', wos: [], lines: [['saw', 'Tpl side', '2', 720, 560, 'MFC White', '', ''], ['saw', 'Tpl top', '1', 1200, 560, 'MFC White', '', '']], list: { is_template: true, list_type: 'kitchen', type_name: 'Type B 3-bed', source: 'template' } });
  if (o.xl) F.seedList(S, 'X14', { name: 'House 14 excel', wos: [], lines: [['saw', 'Excel gable', '2', 2380, 570, 'MFC White', '', '']], list: { source: 'excel' } });
  return S;
}
const pinUp = p => p.evaluate(() => { window.prompt = (m, d) => /PIN/.test(m) ? '7777' : 'Tester'; window.confirm = () => true; setWho('Tester'); });
const settle = async p => { await F.sleep(500); await p.evaluate(async () => { for (let i = 0; i < 80 && LTI.busy.size; i++) await new Promise(r => setTimeout(r, 50)); await lqSend(); }); await F.sleep(300); };
const panel = p => p.evaluate(async () => { showTab('l'); try { await lsPoll(); } catch (e) {} render(); await new Promise(r => setTimeout(r, 50)); });
const quiet = async S => { let n = S.log.length, still = 0; for (let i = 0; i < 60 && still < 5; i++) { await F.sleep(600); if (S.log.length === n) still++; else { n = S.log.length; still = 0; } } };
const made = (S, wo) => S.db.t.lists.filter(l => (l.wos || []).includes(wo) && !l.is_template && !l.archived);
const linesOf = (S, id) => S.db.t.list_lines.filter(x => x.list_id === id && x.removed_rev == null).map(x => x.part);
const ask = p => p.evaluate(() => { const e = document.querySelector('.lti-stale'); return e ? e.textContent : null; });
const click = (p, s) => p.evaluate(s => { const b = document.querySelector(s); if (b) b.click(); return !!b; }, s);
const closeAll = p => p.evaluate(() => document.querySelectorAll('.pod-ovl').forEach(o => o.remove()));
const change = (S, id, lid, part) => { D.update(S.db, 'list_lines', D.find(S.db, 'list_lines', lid), { part }); const l = D.find(S.db, 'lists', id); D.update(S.db, 'lists', l, { rev: (+l.rev || 1) + 1 }); };
const view = async (p, sel) => { await click(p, sel); await F.sleep(900); await closeAll(p); };

(async () => {
  const browser = await H.chromium.launch();
  { // 1: view, close, changed elsewhere, Confirm → asked; Cancel = nothing made; View again → new rows; then Confirm makes it, no ask
    const S = server(); const a = await F.dev(browser, S, 'office'); const p = a.page; const errs = []; p.on('pageerror', e => errs.push(String(e)));
    await pinUp(p); await panel(p); await quiet(S);
    await view(p, '[data-ltiv][data-ltivwo="WO-1"]');
    change(S, 'T1', 'T1:1', 'Tpl side CHANGED');
    await click(p, '[data-lticonf="WO-1"]'); await F.sleep(900);
    const q = await ask(p);
    rec('1a viewed then changed elsewhere: ✓ Confirm asks "changed since you viewed it (Rev 1 → Rev 2)", nothing made yet', q && /changed since you viewed it \(Rev 1 → Rev 2\)/.test(q) && made(S, 'WO-1').length === 0, J({ q, m: made(S, 'WO-1').length }));
    await click(p, '#lts-x'); await settle(p); await F.sleep(500);
    rec('1b Cancel: nothing made', made(S, 'WO-1').length === 0 && !(await ask(p)));
    await click(p, '[data-lticonf="WO-1"]'); await F.sleep(900); await click(p, '#lts-v'); await F.sleep(900);
    const t = await p.evaluate(() => { const o = [...document.querySelectorAll('.pod-ovl')].pop(); return o ? o.textContent : ''; });
    rec('1c View it again shows the new rows, read only, Rev 2 in the strip', /CHANGED/.test(t) && /Rev 2/.test(t) && made(S, 'WO-1').length === 0, t.slice(0, 300));
    await closeAll(p);
    await click(p, '[data-lticonf="WO-1"]'); await settle(p); await F.sleep(500);
    const m = made(S, 'WO-1');
    rec('1d after viewing the new version, ✓ Confirm makes it without asking, with the rows read', !(await ask(p)) && m.length === 1 && linesOf(S, m[0].id).includes('Tpl side CHANGED'), J({ m: m.length }));
    // 2: never viewed (WO-2) → confirms as today even though T1 changed again
    change(S, 'T1', 'T1:2', 'Tpl top CHANGED');
    await panel(p); await click(p, '[data-lticonf="WO-2"]'); await settle(p); await F.sleep(500);
    rec('2 a row never viewed confirms exactly as today (no question)', !(await ask(p)) && made(S, 'WO-2').length === 1);
    rec('1/2 no page errors', !errs.length, errs.join(' | '));
    await a.close();
  }
  { // 3: Confirm anyway → made with the NEW rows; 4: Confirm all green skips a viewed-and-changed row with a note
    const S = server(); const a = await F.dev(browser, S, 'office'); const p = a.page; await pinUp(p); await panel(p); await quiet(S);
    await view(p, '[data-ltiv][data-ltivwo="WO-1"]');
    change(S, 'T1', 'T1:1', 'Tpl side CHANGED');
    await click(p, '#lti-all'); await settle(p); await F.sleep(800); await settle(p);
    const note = await p.evaluate(() => (document.querySelector('.lti') && [...document.querySelectorAll('.lti-msg')].map(e => e.textContent).join(' | ')) || '');
    const tt = await p.evaluate(() => (document.getElementById('toast') || {}).textContent || '');
    rec('4 Confirm all green: WO-2 made, WO-1 (viewed, then changed) skipped with a note on its row, no question box', made(S, 'WO-2').length === 1 && made(S, 'WO-1').length === 0 && /changed since you viewed it/.test(note) && /skipped/.test(tt) && !(await ask(p)), J({ note, tt }));
    await click(p, '[data-ltiretry="WO-1"]'); await F.sleep(900);
    const q = await ask(p);
    await click(p, '#lts-go'); await settle(p); await F.sleep(500);
    const m = made(S, 'WO-1');
    rec('3 ↻ Retry asks; Confirm anyway makes the list (new rows)', q && m.length === 1 && linesOf(S, m[0].id).includes('Tpl side CHANGED'), J({ q, m: m.length }));
    await a.close();
  }
  { // 5: Excel list viewed then changed → ✓ Use asks; Confirm anyway attaches
    const S = server({ xl: true }); const a = await F.dev(browser, S, 'office'); const p = a.page; await pinUp(p); await panel(p); await quiet(S);
    await view(p, '[data-ltivx="X14"]');
    change(S, 'X14', 'X14:1', 'Excel gable CHANGED');
    await click(p, '[data-ltixl="WO-1|X14"]'); await F.sleep(900);
    const q = await ask(p);
    rec('5a ✓ Use of an Excel list viewed then changed: asks, nothing attached yet', q && /Rev 1 → Rev 2/.test(q) && (D.find(S.db, 'lists', 'X14').wos || []).length === 0, J({ q }));
    await click(p, '#lts-go'); await settle(p); await F.sleep(500);
    rec('5b Confirm anyway attaches it', (D.find(S.db, 'lists', 'X14').wos || []).includes('WO-1'));
    await a.close();
  }
  await browser.close();
  console.log(fail + ' failed of ' + (pass + fail));
  process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
