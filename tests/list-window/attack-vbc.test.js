// Tester attack on "👁 View list" before ✓ Confirm / ✓ Use (Garry 30 Nov, commits e4451dc / 56273cc).
// Double-tap, View-then-Confirm race, change template → View → Confirm, offline, archived on another PC while open,
// HTML / very long names at 360 px, View writes nothing (after the planner's own first save), Confirm all green,
// the normal View (Lists table / Waiting for check / Deliveries) keeps its Check buttons, roles.
// Fake Supabase only. Run: node tests/list-window/attack-vbc.test.js
const F = require('../stage3/fix3.js');
const { H, D } = F;
let pass = 0, fail = 0; const rec = (n, ok, d) => { ok ? pass++ : fail++; console.log((ok ? 'PASS ' : 'FAIL ') + n + (ok || !d ? '' : '  -> ' + String(d).slice(0, 700))); };
const J = JSON.stringify;
const CH = 'CAIRN HOMES - CHERRYWOOD PHASE 2';
const LONG = 'Type B kitchen ' + 'X'.repeat(160) + ' <b>bold</b> <img src=x onerror="window.__xss=1"> O\'Grady "quoted" 🙂';
function server(o) {
  o = o || {};
  const mk = (wo, title, x) => H.order(Object.assign({ wo, title, customer: CH, step: '5. WORK ORDER PROCESSED', procAt: '2026-10-21', dueDate: '2026-12-15', origDueDate: '2026-12-15', plannedWeek: '2026-12-14' }, x || {}));
  const row = F.v2Row(o.chk ? { listChk: true } : {}); row.orders = [mk('WO-1', 'HOUSE 14 - TYPE B KITCHEN', { unit: '14' }), mk('WO-2', 'HOUSE 15 TYPE B KITCHEN', { unit: '15' })];
  const S = F.makeServer(row);
  D.insert(S.db, 'projects', { id: 'P1', name: 'Cherrywood Phase 2', customer: 'Cairn Homes' });
  D.insert(S.db, 'project_materials', { id: 'M1', project_id: 'P1', name: 'MFC White', kind: 'sheet' });
  F.seedList(S, 'T1', { name: 'Type B kitchen', wos: [], lines: [['saw', 'Tpl side', '2', 720, 560, 'MFC White', '', ''], ['saw', 'Tpl top', '1', 1200, 560, 'MFC White', '', 'scribe']], list: { is_template: true, list_type: 'kitchen', type_name: o.longTpl ? LONG : 'Type B 3-bed', source: 'template' } });
  F.seedList(S, 'T2', { name: 'Type C kitchen', wos: [], lines: [['saw', 'T2 gable', '4', 900, 600, 'MFC White', '', ''], ['saw', 'T2 shelf', '3', 800, 300, 'MFC White', '', '']], list: { is_template: true, list_type: 'kitchen', type_name: 'Type C 4-bed', source: 'template' } });
  if (!o.noXl) F.seedList(S, 'X14', { name: o.longTpl ? 'House 14 ' + 'Y'.repeat(200) + ' <script>window.__xss=2</script>' : 'House 14 excel', wos: [], lines: [['saw', 'Excel gable', '2', 2380, 570, 'MFC White', '', '']], list: { source: 'excel' } });
  if (o.chk) F.seedList(S, 'LC', { name: 'Needs check list', wos: ['WO-2'], list: { check_req: true } });
  return S;
}
const pinUp = p => p.evaluate(() => { window.prompt = (m, d) => /PIN/.test(m) ? '7777' : 'Tester'; window.confirm = () => true; setWho('Tester'); });
const settle = async p => { await F.sleep(500); await p.evaluate(async () => { for (let i = 0; i < 80 && LTI.busy.size; i++) await new Promise(r => setTimeout(r, 50)); await lqSend(); }); await F.sleep(300); };
const panel = p => p.evaluate(async () => { showTab('l'); try { await lsPoll(); } catch (e) {} render(); await new Promise(r => setTimeout(r, 50)); });
const quiet = async S => { let n = S.log.length, still = 0; for (let i = 0; i < 60 && still < 5; i++) { await F.sleep(600); if (S.log.length === n) still++; else { n = S.log.length; still = 0; } } };
const writes = S => S.log.filter(x => !/^(GET|HEAD|OPTIONS) /.test(x));
const made = (S, wo) => S.db.t.lists.filter(l => (l.wos || []).includes(wo) && !l.is_template && !l.archived);
const linesOf = (S, id) => S.db.t.list_lines.filter(x => x.list_id === id && x.removed_rev == null).map(x => x.part);
const ovs = p => p.evaluate(() => document.querySelectorAll('.pod-ovl').length);
const top = p => p.evaluate(() => { const o = [...document.querySelectorAll('.pod-ovl')].pop(); if (!o) return null; return { ro: !!o.querySelector('.lv-ro'), roTxt: (o.querySelector('.lv-ro') || {}).textContent || '', text: o.textContent, chk: o.querySelectorAll('[data-vchk],#lv-chkok,#lv-chked').length, vchk: o.querySelectorAll('[data-vchk]').length, chkok: !!o.querySelector('#lv-chkok') }; });
const closeAll = p => p.evaluate(() => document.querySelectorAll('.pod-ovl').forEach(o => o.remove()));
const toastT = p => p.evaluate(() => (document.getElementById('toast') || {}).textContent || '');

(async () => {
  const browser = await H.chromium.launch();
  // ============ A: double tap, race, change template, offline, archived, writes ============
  {
    const S = server(); const a = await F.dev(browser, S, 'office'); const p = a.page; const errs = []; p.on('pageerror', e => errs.push(String(e)));
    await pinUp(p); await panel(p); await quiet(S);
    const tplLoaded = await p.evaluate(() => LST.full.has('T1'));
    // A1 double tap on View (template rows not loaded yet → it fetches)
    const g0 = S.log.filter(x => /list_lines.*T1/.test(x)).length;
    await p.evaluate(() => { const b = document.querySelector('[data-ltiv][data-ltivwo="WO-1"]'); b.click(); b.click(); });
    await F.sleep(1200);
    const n1 = await ovs(p), g1 = S.log.filter(x => /list_lines.*T1/.test(x)).length - g0;
    rec('A1 double tap on 👁 View list (rows not loaded) opens ONE window and fetches the rows once', n1 === 1 && g1 <= 1, J({ n1, g1, tplLoaded }));
    await closeAll(p);
    // A1b double tap when rows already loaded
    await p.click('[data-ltiv][data-ltivwo="WO-1"]', { clickCount: 2 }); await F.sleep(600); // a real double tap: the 2nd lands where the 1st did
    const n1b = await ovs(p);
    rec('A1b double tap on View (rows loaded) — one window, not two stacked', n1b === 1, J({ n1b }));
    await closeAll(p);
    // same thing on the normal Lists-table View for comparison (what main does)
    rec('A1c no page errors after double taps', !errs.length, errs.join(' | '));

    // A5 Excel list archived on another PC while the viewer is open
    await p.evaluate(() => document.querySelector('[data-ltivx="X14"]').click()); await F.sleep(800);
    const x = D.find(S.db, 'lists', 'X14'); x.archived = true; x.version = (+x.version || 1) + 1; x.updated_at = new Date(Date.parse(x.updated_at || '2026-10-21T09:00:00Z') + 60000).toISOString();
    await p.evaluate(async () => { try { await lsPoll(); } catch (e) {} if (typeof ltiAfter === 'function') ltiAfter(); }); await F.sleep(400);
    const d5 = await top(p);
    rec('A5 the open viewer survives the list being archived elsewhere (still there, no crash)', d5 && d5.ro && !errs.length, J({ d5: !!d5, errs }));
    await p.evaluate(() => { const o = [...document.querySelectorAll('.pod-ovl')].pop(); o && o.querySelector('#pod-x').click(); }); await F.sleep(300);
    const after5 = await p.evaluate(() => ({ use: !!document.querySelector('[data-ltixl$="|X14"]'), v: !!document.querySelector('[data-ltivx="X14"]') }));
    rec('A5 after close, the archived Excel list\'s ✓ Use and 👁 View are gone from the panel', !after5.use && !after5.v, J(after5));
    rec('A5 nothing attached the archived list to a WO', (D.find(S.db, 'lists', 'X14').wos || []).length === 0);

    // A3 change template → View shows the new one → Confirm uses it
    await p.evaluate(() => document.querySelector('[data-ltichg="WO-1"]').click()); await F.sleep(200);
    const sel = await p.evaluate(() => { const s = document.querySelector('[data-ltisel="WO-1"]'); if (!s) return 'nosel'; s.value = 'T2'; s.dispatchEvent(new Event('change')); return 'ok'; }); await F.sleep(400);
    const vb = await p.evaluate(() => { const b = document.querySelector('[data-ltiv][data-ltivwo="WO-1"]'); return b && b.dataset.ltiv; });
    rec('A3 after Change template → T2, the 👁 View list beside WO-1\'s Confirm points at T2', sel === 'ok' && vb === 'T2', J({ sel, vb }));
    const w0 = writes(S).length;
    await p.evaluate(() => document.querySelector('[data-ltiv][data-ltivwo="WO-1"]').click()); await F.sleep(1200);
    const d3 = await top(p);
    rec('A3 View now shows T2\'s rows (T2 gable / T2 shelf), not T1\'s, read only, name in strip', d3 && d3.ro && /T2 gable/.test(d3.text) && !/Tpl side/.test(d3.text) && /Type C 4-bed/.test(d3.roTxt) && d3.chk === 0, J(d3));
    await closeAll(p); await F.sleep(300);
    // A2 View-then-Confirm straight after on the same row: hold the fetch so the View is still loading when Confirm is pressed
    let rel; S.hold3 = new Promise(r => rel = r);
    await p.evaluate(() => { LST.full.delete('T2'); }); // the rows "not loaded yet" again
    await p.evaluate(() => { document.querySelector('[data-ltiv][data-ltivwo="WO-1"]').click(); document.querySelector('[data-lticonf="WO-1"]').click(); });
    await F.sleep(300); S.hold3 = null; rel(); await settle(p); await F.sleep(800); await settle(p);
    const m1 = made(S, 'WO-1');
    rec('A2 View then ✓ Confirm at once: exactly ONE list for WO-1, made from the chosen template T2 with T2\'s rows', m1.length === 1 && m1[0].template_id === 'T2' && linesOf(S, m1[0].id).join() === 'T2 gable,T2 shelf', J({ m1: m1.map(l => [l.id, l.template_id]), lines: m1[0] && linesOf(S, m1[0].id) }));
    const d2 = await top(p);
    rec('A2 the View window that finished loading after Confirm shows T2 read-only (not an empty or broken window)', !d2 || (d2.ro && /T2 gable/.test(d2.text)), J(d2));
    await closeAll(p); await panel(p);
    rec('A2 template T2 itself untouched by View+Confirm (no WO on it, still a template)', (D.find(S.db, 'lists', 'T2').wos || []).length === 0 && D.find(S.db, 'lists', 'T2').is_template, J(D.find(S.db, 'lists', 'T2')));

    // A4 template rows not loaded, offline
    await p.evaluate(() => { LST.full.delete('T1'); }); await quiet(S);
    S.offline = true; const w4 = writes(S).length;
    await p.evaluate(() => document.querySelector('[data-ltiv][data-ltivwo="WO-2"]').click()); await F.sleep(1200);
    const n4 = await ovs(p), t4 = await toastT(p);
    rec('A4 offline + rows not loaded: no window, a "Could not load" message', n4 === 0 && /Could not load/.test(t4), J({ n4, t4 }));
    S.offline = false;
    await p.evaluate(() => document.querySelector('[data-ltiv][data-ltivwo="WO-2"]').click()); await F.sleep(1200);
    const d4 = await top(p);
    rec('A4 back online: the same button opens it (not stuck "busy")', d4 && d4.ro && /Tpl side/.test(d4.text), J(d4));
    await closeAll(p);

    // A6 View writes nothing (every kind, Esc, grey area, Print)
    await quiet(S);
    const v0 = S.row.version, wq = writes(S).length, rq = S.rpcCalls.length;
    await p.evaluate(() => { window.open = () => ({ document: { write() {}, close() {} }, focus() {}, print() {}, close() {} }); });
    await p.evaluate(() => document.querySelector('[data-ltiv][data-ltivwo="WO-2"]').click()); await F.sleep(500);
    await p.evaluate(() => { const b = document.querySelector('#lv-print'); if (b) b.click(); }); await F.sleep(300);
    await p.keyboard.press('Escape'); await F.sleep(300);
    await p.evaluate(() => document.querySelector('[data-ltiv][data-ltivwo="WO-2"]').click()); await F.sleep(600);
    await p.evaluate(() => { const o = [...document.querySelectorAll('.pod-ovl')].pop(); o && o.click(); }); await F.sleep(300); // grey area
    const dvs = await p.evaluate(() => [...document.querySelectorAll('[data-ltidv]')].map(b => b.dataset.ltidv));
    for (const id of dvs) { await p.evaluate(id => document.querySelector('[data-ltidv="' + id + '"]').click(), id); await F.sleep(500); await closeAll(p); }
    await F.sleep(3500);
    rec('A6 views of template / done lines + Print + Esc + grey-area close: no DB writes, no list functions, record version unchanged', writes(S).length === wq && S.rpcCalls.length === rq && S.row.version === v0, J({ w: writes(S).slice(wq), r: S.rpcCalls.slice(rq).map(x => x.fn), v0, v: S.row.version }));
    rec('A no page errors', !errs.length, errs.join(' | '));
    await a.close();
  }
  // ============ B: Confirm all green unaffected (no Excel list → both strong) ============
  {
    const S = server({ noXl: true }); const a = await F.dev(browser, S, 'office'); const p = a.page; await pinUp(p); await panel(p); await quiet(S);
    const vn = await p.evaluate(() => document.querySelectorAll('[data-ltiv]').length);
    const all = await p.evaluate(() => { const b = document.getElementById('lti-all'); return b ? b.textContent : null; });
    await p.evaluate(() => document.querySelector('[data-ltiv][data-ltivwo="WO-1"]').click()); await F.sleep(900); await closeAll(p);
    await p.evaluate(() => document.getElementById('lti-all') && document.getElementById('lti-all').click()); await settle(p); await F.sleep(600); await settle(p);
    const m = ['WO-1', 'WO-2'].map(w => made(S, w).length);
    rec('B Confirm all green (after a View) makes one list for each green job', !!all && m.join() === '1,1' && vn === 2, J({ all, m, vn }));
    await a.close();
  }
  // ============ G: template changed on another PC while the viewer is open, then ✓ Confirm ============
  {
    const S = server({ noXl: true }); const a = await F.dev(browser, S, 'office'); const p = a.page; await pinUp(p); await panel(p); await quiet(S);
    await p.evaluate(() => document.querySelector('[data-ltiv][data-ltivwo="WO-1"]').click()); await F.sleep(900);
    const seen = (await top(p)).text;
    D.update(S.db, 'list_lines', D.find(S.db, 'list_lines', 'T1:1'), { part: 'Tpl side CHANGED', qty: '9' }); D.update(S.db, 'lists', D.find(S.db, 'lists', 'T1'), { rev: 2 });
    await p.evaluate(async () => { try { await lsPoll(); } catch (e) {} }); await F.sleep(500);
    const still = (await top(p)) || {};
    await p.evaluate(() => { const o = [...document.querySelectorAll('.pod-ovl')].pop(); o && o.querySelector('#pod-x').click(); }); await F.sleep(300);
    await p.evaluate(() => document.querySelector('[data-lticonf="WO-1"]').click()); await settle(p); await F.sleep(500);
    const m = made(S, 'WO-1'), ln = m[0] ? linesOf(S, m[0].id) : [];
    const sawOld = /Tpl side/.test(seen) && !/CHANGED/.test(seen), madeNew = ln.includes('Tpl side CHANGED');
    // what the person read must be what is made — or the window must say it changed (as the h19 ✓ Check window does)
    rec('G template edited on another PC while the viewer is open: the open viewer updates or warns, so what was read is what Confirm makes', !(sawOld && madeNew) || /CHANGED|changed on another screen/.test(still.text || ''), J({ sawOld, madeNew, viewerAfterPoll: (still.text || '').slice(0, 200), lines: ln }));
    await a.close();
  }
  // ============ C: normal View elsewhere still has its Check buttons ============
  {
    const S = server({ chk: true }); const a = await F.dev(browser, S, 'office'); const p = a.page; await pinUp(p); await panel(p); await quiet(S);
    const c1 = await p.evaluate(async () => { await lsViewDlg('LC'); await new Promise(r => setTimeout(r, 200)); const o = [...document.querySelectorAll('.pod-ovl')].pop(); const r = { ro: !!o.querySelector('.lv-ro'), vchk: o.querySelectorAll('[data-vchk="1"]').length }; o.remove(); return r; });
    rec('C1 normal View (Lists table / Deliveries card call) still shows ✓ Check and no viewing-only strip', !c1.ro && c1.vchk === 1, J(c1));
    const c2 = await p.evaluate(async () => { await lsViewDlg('LC', { check: true }); await new Promise(r => setTimeout(r, 200)); const o = [...document.querySelectorAll('.pod-ovl')].pop(); const r = { ro: !!o.querySelector('.lv-ro'), ok: !!o.querySelector('#lv-chkok') }; o.remove(); return r; });
    rec('C2 Waiting-for-check View still has ✓ Confirm checked', !c2.ro && c2.ok, J(c2));
    const lh = await p.evaluate(async () => { showTab('l'); render(); await new Promise(r => setTimeout(r, 100)); const b = document.querySelector('[data-lhview="LC"]') || document.querySelector('[data-lhchk="LC"]'); if (!b) return 'missing'; const k = b.hasAttribute('data-lhchk') ? 'chk' : 'view'; b.click(); await new Promise(r => setTimeout(r, 400)); const o = [...document.querySelectorAll('.pod-ovl')].pop(); if (!o) return k + ':noov'; const r = { k, ro: !!o.querySelector('.lv-ro'), btn: o.querySelectorAll('[data-vchk],#lv-chkok').length }; o.remove(); return r; });
    rec('C3 Lists page button for a list needing check opens a View that still has its Check button', lh === 'missing' || (typeof lh === 'object' && !lh.ro && lh.btn >= 1), J(lh));
    // done-line View of a list that needs a check: no Check button, not checked
    await p.evaluate(() => document.querySelector('[data-lticonf="WO-1"]').click()); await settle(p); await panel(p);
    const id = (made(S, 'WO-1')[0] || {}).id;
    const c4 = await p.evaluate(async id => { const b = document.querySelector('[data-ltidv="' + id + '"]'); if (!b) return 'missing'; b.click(); await new Promise(r => setTimeout(r, 500)); const o = [...document.querySelectorAll('.pod-ovl')].pop(); const r = { ro: !!o.querySelector('.lv-ro'), btn: o.querySelectorAll('[data-vchk]').length, nc: /Not checked|Waiting for check/.test(o.textContent) }; o.remove(); return r; }, id);
    rec('C4 done-line View of a list needing check: viewing-only, "Waiting for check" shown, no ✓ Check button', typeof c4 === 'object' && c4.ro && c4.btn === 0 && c4.nc, J(c4));
    rec('C4 still not checked in the database', id && !D.find(S.db, 'lists', id).checked_at);
    await a.close();
  }
  // ============ D: phone 360 px, very long + HTML names ============
  {
    const S = server({ longTpl: true }); const a = await F.dev(browser, S, 'office', { viewport: { width: 360, height: 740 } }); const p = a.page; await pinUp(p); await panel(p); await quiet(S);
    const pg = await p.evaluate(() => ({ side: Math.max(0, ...[...document.querySelectorAll('.lti-host *')].map(e => Math.round(e.getBoundingClientRect().right) - innerWidth)), page: document.documentElement.scrollWidth - document.documentElement.clientWidth, btns: [...document.querySelectorAll('.lti .lti-view')].map(b => { const r = b.getBoundingClientRect(); return [Math.round(r.left), Math.round(r.right), Math.round(r.height)]; }) }));
    rec('D1 360 px with a 200-char HTML Excel name and long template name: nothing in Cutting lists to issue sticks out, View buttons on screen and ≥40 px', pg.side <= 1 && pg.btns.length >= 3 && pg.btns.every(([l, r, h]) => l >= 0 && r <= 361 && h >= 40), J(pg));
    await p.evaluate(() => document.querySelector('[data-ltiv][data-ltivwo="WO-1"]').click()); await F.sleep(900);
    const dv = await p.evaluate(() => { const o = [...document.querySelectorAll('.pod-ovl')].pop(); if (!o) return null; const i = o.querySelector('.pod-in'), s = o.querySelector('.lv-ro'), r = s.getBoundingClientRect(), x = o.querySelector('#pod-x').getBoundingClientRect(); return { stripOver: s.scrollWidth - s.clientWidth, inW: i.scrollWidth - i.clientWidth, sR: Math.round(r.right), sL: Math.round(r.left), vw: innerWidth, txt: s.textContent, close: x.right <= innerWidth && x.left >= 0 }; });
    rec('D2 viewer strip with the long HTML template name: text not run, fits 360 px, Close reachable', dv && dv.sR <= dv.vw + 1 && dv.sL >= 0 && dv.stripOver <= 1 && dv.inW <= 1 && dv.close && /<img/.test(dv.txt) && !(await p.evaluate(() => window.__xss)), J(dv));
    await closeAll(p);
    await p.evaluate(() => document.querySelector('[data-ltivx="X14"]').click()); await F.sleep(900);
    const dx = await p.evaluate(() => { const o = [...document.querySelectorAll('.pod-ovl')].pop(); if (!o) return null; const i = o.querySelector('.pod-in'), s = o.querySelector('.lv-ro'), t = i.firstElementChild; return { strip: s.scrollWidth - s.clientWidth, title: t.scrollWidth - t.clientWidth, inW: i.scrollWidth - i.clientWidth }; });
    rec('D3 viewer of the 200-char HTML Excel list at 360 px: the viewing-only strip fits, no script run', dx && dx.strip <= 1 && !(await p.evaluate(() => window.__xss)), J(dx));
    if (dx && dx.inW > 1) console.log('NOTE (older than this change, same on main): the View window title line with a 200-char unbroken name scrolls sideways: ' + J(dx));
    if (pg.page > 1) console.log('NOTE (older than this change, same on main): the Lists page scrolls sideways at 360 px with a 200-char unbroken Excel list name in the library table: ' + pg.page + ' px');
    await a.close();
  }
  // ============ E: roles ============
  for (const role of ['office', 'prod', 'design', 'pre']) {
    const S = server(); const a = await F.dev(browser, S, role); const p = a.page; const errs = []; p.on('pageerror', e => errs.push(String(e)));
    await pinUp(p); await panel(p); await quiet(S);
    const r = await p.evaluate(() => ({ conf: document.querySelectorAll('[data-lticonf]').length, v: document.querySelectorAll('[data-ltiv]').length, use: document.querySelectorAll('[data-ltixl]').length, vx: document.querySelectorAll('[data-ltivx]').length }));
    let d = null; const w0 = writes(S).length;
    if (r.v) { await p.evaluate(() => document.querySelector('[data-ltiv]').click()); await F.sleep(900); d = await top(p); await closeAll(p); await F.sleep(1500); }
    rec('E ' + role + ': a View beside every Confirm / Use, read-only window, nothing written, no errors', r.v === r.conf && r.vx === r.use && (!r.v || (d && d.ro && d.chk === 0)) && writes(S).length === w0 && !errs.length, J({ r, d: d && { ro: d.ro, chk: d.chk }, w: writes(S).slice(w0), errs }));
    await a.close();
  }
  // ============ F: switch OFF ============
  {
    const row = F.v2Row(); row.settings.listStore = 'v1'; const S = F.makeServer(row);
    const t = await F.open(browser, S, { now: F.NOW, role: 'office' }); const p = t.page; const errs = []; p.on('pageerror', e => errs.push(String(e)));
    await p.evaluate(() => { showTab('l'); render(); }); await F.sleep(500);
    const r = await p.evaluate(() => ({ v2: V2(), lti: !!document.querySelector('.lti-host'), v: document.querySelectorAll('.lti-view,.lv-ro').length }));
    rec('F lists switch OFF: no "Cutting lists to issue" panel and no View-list buttons', !r.v2 && !r.lti && r.v === 0 && !errs.length, J({ r, errs }));
    await t.close();
  }
  await browser.close();
  console.log(fail + ' failed of ' + (pass + fail));
  process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
