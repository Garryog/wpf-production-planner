// Garry 30 Nov: "need to be able to view cutting list before you confirm it in cutting list page".
// "Cutting lists to issue": 👁 View list beside every ✓ Confirm (the template it would use) and beside every ✓ Use <Excel list>,
// and 👁 View on the "✓ just confirmed" lines. Viewing is read only: no Check buttons, nothing written to the database.
// Fake Supabase only. Run: node tests/list-window/view-before-confirm.test.js
const F = require('../stage3/fix3.js');
const { H, D } = F;
let pass = 0, fail = 0; const rec = (n, ok, d) => { ok ? pass++ : fail++; console.log((ok ? 'PASS ' : 'FAIL ') + n + (ok || !d ? '' : '  -> ' + String(d).slice(0, 700))); };
const CH = 'CAIRN HOMES - CHERRYWOOD PHASE 2';
const BAD = 'House 14 <img src=x onerror="window.__xss=1">';
function server(long) {
  const o = (wo, title, x) => H.order(Object.assign({ wo, title, customer: CH, step: '5. WORK ORDER PROCESSED', procAt: '2026-10-21', dueDate: '2026-12-15', origDueDate: '2026-12-15', plannedWeek: '2026-12-14' }, x || {}));
  const row = F.v2Row(); row.orders = [o('WO-1', 'HOUSE 14 - TYPE B KITCHEN', { unit: '14' }), o('WO-2', 'HOUSE 15 TYPE B KITCHEN', { unit: '15' })];
  const S = F.makeServer(row);
  D.insert(S.db, 'projects', { id: 'P1', name: 'Cherrywood Phase 2', customer: 'Cairn Homes' });
  D.insert(S.db, 'project_materials', { id: 'M1', project_id: 'P1', name: 'MFC White', kind: 'sheet' });
  const tl = long ? Array.from({ length: 60 }, (_, i) => ['saw', 'Panel ' + (i + 1), '1', 700 + i, 500, 'MFC White', '', '']) : [['saw', 'Tpl side', '2', 720, 560, 'MFC White', '', ''], ['saw', 'Tpl top', '1', 1200, 560, 'MFC White', '', 'scribe'], ['fit', 'Hinge', '8', null, null, 'MFC White', '', '']];
  F.seedList(S, 'T1', { name: 'Type B kitchen', wos: [], lines: tl, list: { is_template: true, list_type: 'kitchen', type_name: 'Type B 3-bed', source: 'template' } });
  F.seedList(S, 'X14', { name: BAD, wos: [], lines: [['saw', 'Excel gable', '2', 2380, 570, 'MFC White', '', ''], ['saw', 'Excel plinth', '1', 2400, 100, 'MFC White', '', '']], list: { source: 'excel' } });
  return S;
}
const pinUp = p => p.evaluate(() => { window.prompt = (m, d) => /PIN/.test(m) ? '7777' : 'Tester'; window.confirm = () => true; setWho('Tester'); });
const settle = async p => { await F.sleep(500); await p.evaluate(async () => { for (let i = 0; i < 60 && LTI.busy.size; i++) await new Promise(r => setTimeout(r, 50)); await lqSend(); }); await F.sleep(300); };
const panel = p => p.evaluate(async () => { showTab('l'); try { await lsPoll(); } catch (e) {} render(); await new Promise(r => setTimeout(r, 50)); });
// the planner's own first save after loading (it happens with no View pressed) is let through before anything is measured
const quiet = async S => { let n = S.log.length, still = 0; for (let i = 0; i < 60 && still < 5; i++) { await F.sleep(600); if (S.log.length === n) still++; else { n = S.log.length; still = 0; } } }; // 3 s with no traffic
const writes = S => S.log.filter(x => !/^(GET|HEAD|OPTIONS) /.test(x));
const made = (S, wo) => S.db.t.lists.filter(l => (l.wos || []).includes(wo) && !l.is_template && !l.archived);
const dlg = p => p.evaluate(() => { const o = [...document.querySelectorAll('.pod-ovl')].pop(); if (!o) return null;
  return { title: o.querySelector('.pod-in > div').textContent, ro: !!o.querySelector('.lv-ro'), roTxt: (o.querySelector('.lv-ro') || {}).textContent || '', text: o.textContent,
    chk: o.querySelectorAll('[data-vchk],#lv-chkok,#lv-chked').length, inputs: o.querySelectorAll('input,select,textarea').length, close: !!o.querySelector('#pod-x'), wos: [...o.querySelectorAll('.lv-wos')].map(e => e.textContent).join(' ') }; });
const closeDlg = p => p.evaluate(() => { const o = [...document.querySelectorAll('.pod-ovl')].pop(); if (o) o.querySelector('#pod-x').click(); });
const click = (p, sel) => p.evaluate(sel => { const b = document.querySelector(sel); if (!b) return 'missing'; b.click(); return 'ok'; }, sel);
const viewAndWatch = async (S, p, sel) => { await closeDlg(p); const w0 = writes(S).length, r0 = S.rpcCalls.length, v0 = S.row.version;
  const st0 = await p.evaluate(() => JSON.stringify({ done: LTI.done.length, pick: LTI.pick, dirty: typeof dirty !== 'undefined' ? dirty : null }));
  const c = await click(p, sel); await F.sleep(900); const d = await dlg(p); await closeDlg(p); await F.sleep(1500);
  const st1 = await p.evaluate(() => JSON.stringify({ done: LTI.done.length, pick: LTI.pick, dirty: typeof dirty !== 'undefined' ? dirty : null }));
  return { c, d, nw: writes(S).slice(w0), nr: S.rpcCalls.length - r0, ver: S.row.version === v0, same: st0 === st1, st0, st1 }; };

(async () => {
  const browser = await H.chromium.launch();
  // ===================== desktop =====================
  {
    const S = server(); const a = await F.dev(browser, S, 'office'); const p = a.page; await pinUp(p); await panel(p); await quiet(S);
    const pairs = await p.evaluate(() => [...document.querySelectorAll('[data-lticonf]')].map(b => { const v = b.parentNode.querySelector('[data-ltiv]'); return { wo: b.dataset.lticonf, v: v ? v.dataset.ltiv : null, vwo: v ? v.dataset.ltivwo : null, txt: v ? v.textContent : '', next: b.nextElementSibling === v }; }));
    rec('V1 every ✓ Confirm has a "👁 View list" right beside it (WO-1 and WO-2), pointing at the template it would use', pairs.length === 2 && pairs.every(x => x.v === 'T1' && x.vwo === x.wo && x.next && /View list/.test(x.txt)), JSON.stringify(pairs));
    const xp = await p.evaluate(() => [...document.querySelectorAll('[data-ltixl]')].map(b => { const v = b.nextElementSibling; return { xl: b.dataset.ltixl, v: v && v.dataset.ltivx, wo: v && v.dataset.ltivwo }; }));
    rec('V2 every "✓ Use <Excel list>" has a "👁 View list" right beside it, pointing at that Excel list', xp.length >= 1 && xp.every(x => x.v === x.xl.split('|')[1] && x.wo === x.xl.split('|')[0]), JSON.stringify(xp));

    const t = await viewAndWatch(S, p, '[data-ltiv][data-ltivwo="WO-1"]');
    rec('V3 View beside WO-1\'s ✓ Confirm opens the template "Type B kitchen" with its rows, marked viewing only', t.c === 'ok' && t.d && /Type B kitchen/.test(t.d.title) && t.d.ro && /Tpl side/.test(t.d.text) && /Tpl top/.test(t.d.text) && /scribe/.test(t.d.text) && /Hinge/.test(t.d.text) && /WO-1/.test(t.d.roTxt) && t.d.close, JSON.stringify(t.d));
    rec('V3 the View window has no Check / Confirm checked / Edit buttons and no inputs', t.d && t.d.chk === 0 && t.d.inputs === 0, JSON.stringify(t.d && { chk: t.d.chk, inputs: t.d.inputs }));
    rec('V3 viewing changed nothing: no database writes, no list functions called, planner record not saved, no list made, panel state the same', !t.nw.length && !t.nr && t.ver && t.same && !made(S, 'WO-1').length, JSON.stringify({ nw: t.nw, nr: t.nr, ver: t.ver, st0: t.st0, st1: t.st1 }));

    const x = await viewAndWatch(S, p, '[data-ltivx="X14"]');
    rec('V4 View beside "✓ Use" opens THAT Excel list with its rows (not the template)', x.d && x.d.ro && /Excel gable/.test(x.d.text) && /Excel plinth/.test(x.d.text) && !/Tpl side/.test(x.d.text), JSON.stringify(x.d));
    rec('V4 the Excel list name with HTML in it is shown as text, never run', await p.evaluate(() => !window.__xss) && x.d && x.d.title.includes('<img'), JSON.stringify(x.d && x.d.title));
    rec('V4 viewing the Excel list changed nothing (no writes, not attached)', !x.nw.length && !x.nr && x.ver && x.same && !(D.find(S.db, 'lists', 'X14').wos || []).length, JSON.stringify({ nw: x.nw, nr: x.nr }));

    // Esc / grey area close also change nothing
    const w0 = writes(S).length; await click(p, '[data-ltiv][data-ltivwo="WO-2"]'); await F.sleep(800); await p.keyboard.press('Escape'); await F.sleep(800);
    rec('V5 Esc closes the View window and writes nothing', !(await p.evaluate(() => document.querySelectorAll('.pod-ovl').length)) && writes(S).length === w0, JSON.stringify(writes(S).slice(w0)));

    // Confirm WO-2 → the done line has a View for the list just made
    await click(p, '[data-lticonf="WO-2"]'); await settle(p); await panel(p);
    const m2 = made(S, 'WO-2'); const dv = await p.evaluate(() => [...document.querySelectorAll('.lti-done [data-ltidv]')].map(b => b.dataset.ltidv));
    rec('V6 after ✓ Confirm WO-2, the "✓ just confirmed" line has 👁 View for the list made', m2.length === 1 && dv.includes(m2[0].id), JSON.stringify({ m2: m2.map(l => l.id), dv }));
    const d6 = await viewAndWatch(S, p, '.lti-done [data-ltidv="' + (m2[0] || {}).id + '"]');
    rec('V6 that View opens WO-2\'s new list (WO-2 chip, rows from the template), read only, nothing written', d6.d && d6.d.ro && /WO-2/.test(d6.d.wos) && /Tpl side/.test(d6.d.text) && d6.d.chk === 0 && !d6.nw.length && !d6.nr && d6.ver, JSON.stringify({ d: d6.d, nw: d6.nw }));
    rec('V6 the confirmed list is still NOT checked after viewing it from the done line', !D.find(S.db, 'lists', m2[0].id).checked_at, JSON.stringify(D.find(S.db, 'lists', m2[0].id)));

    // Use X14 for WO-1 → done line View points at X14
    await click(p, '[data-ltixl="WO-1|X14"]'); await settle(p); await panel(p);
    const dv2 = await p.evaluate(() => [...document.querySelectorAll('.lti-done [data-ltidv]')].map(b => b.dataset.ltidv));
    rec('V7 after ✓ Use the Excel list for WO-1, the done line has 👁 View for that Excel list', dv2.includes('X14'), JSON.stringify(dv2));
    const d7 = await viewAndWatch(S, p, '.lti-done [data-ltidv="X14"]');
    rec('V7 it opens the Excel list (now with WO-1), nothing written', d7.d && /Excel gable/.test(d7.d.text) && /WO-1/.test(d7.d.wos) && !d7.nw.length && !d7.nr, JSON.stringify({ d: d7.d && d7.d.title, nw: d7.nw }));

    // an old done entry (no id) still draws, just without a View
    const old = await p.evaluate(() => { LTI.done.push({ wo: 'WO-9', name: 'Old entry' }); ltiAfter(); return { n: document.querySelectorAll('.lti-done > div').length, v: [...document.querySelectorAll('.lti-done > div')].filter(d => /WO-9/.test(d.textContent) && d.querySelector('[data-ltidv]')).length }; });
    rec('V8 a done line with no list id still shows, with no View button (no crash)', old.n >= 3 && old.v === 0, JSON.stringify(old));
    // a list that has gone: a message, no blank window
    const gone = await p.evaluate(async () => { LTI.done.unshift({ wo: 'WO-8', name: 'Gone', id: 'NOPE' }); ltiAfter(); document.querySelector('[data-ltidv="NOPE"]').click(); await new Promise(r => setTimeout(r, 300)); return { ov: document.querySelectorAll('.pod-ovl').length, t: document.getElementById('toast').textContent }; });
    rec('V8 View on a list no longer there says so (no empty window)', gone.ov === 0 && /no longer/.test(gone.t), JSON.stringify(gone));
    rec('no page errors (desktop)', !(S.errors || []).length, (S.errors || []).join(' | '));
    await a.close();
  }
  // ===================== phone, 360 px =====================
  {
    const S = server(true); const a = await F.dev(browser, S, 'office', { viewport: { width: 360, height: 740 } }); const p = a.page; await pinUp(p); await panel(p); await quiet(S);
    const sz = await p.evaluate(() => [...document.querySelectorAll('.lti .lti-view')].map(b => { const r = b.getBoundingClientRect(); return { h: Math.round(r.height), l: Math.round(r.left), r: Math.round(r.right), vw: innerWidth, vis: r.width > 0 }; }));
    rec('P1 phone 360 px: every 👁 View list button is at least 40 px tall and fits across the screen', sz.length >= 3 && sz.every(x => x.vis && x.h >= 40 && x.l >= 0 && x.r <= x.vw + 0.5), JSON.stringify(sz));
    const w0 = writes(S).length;
    await click(p, '[data-ltiv][data-ltivwo="WO-1"]'); await F.sleep(900);
    const sc = await p.evaluate(async () => { const i = [...document.querySelectorAll('.pod-ovl')].pop().querySelector('.pod-in'); const a = { sh: i.scrollHeight, ch: i.clientHeight, ov: getComputedStyle(i).overflowY }; i.scrollTop = 99999; await new Promise(r => setTimeout(r, 100)); a.top = i.scrollTop; a.last = /Panel 60/.test(i.textContent); const x = i.querySelector('#pod-x').getBoundingClientRect(); a.closeVis = x.bottom <= innerHeight && x.top >= 0; a.side = document.documentElement.scrollWidth - document.documentElement.clientWidth; return a; });
    rec('P2 phone: the View window of a 60-row list scrolls down to the last row and its Close button', sc.sh > sc.ch && /auto|scroll/.test(sc.ov) && sc.top > 0 && sc.last && sc.closeVis, JSON.stringify(sc));
    await closeDlg(p); await F.sleep(1200);
    rec('P2 phone: viewing and closing wrote nothing', writes(S).length === w0 && !made(S, 'WO-1').length, JSON.stringify(writes(S).slice(w0)));
    rec('no page errors (phone)', !(S.errors || []).length, (S.errors || []).join(' | '));
    await a.close();
  }
  await browser.close();
  console.log(fail + ' failed of ' + (pass + fail));
  process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
