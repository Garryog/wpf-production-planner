// Tester attack (16 Dec) on "shipped / done lists drop off the Cutting Lists table" (fix/lists-hide-shipped).
// 1. can a list that still needs work be hidden by default?  2. Show-button count vs rows; filters; Clear; re-render
// 3. row actions after Show; nothing stored  5. 360 / 390 px, escaping.  Fake Supabase only.
// Run: node tests/lists-hide-shipped/t2-attack.test.js
const X = require('../lists-filter/fixl.js');
const { F, D } = X;
const res = []; const rec = (n, ok, d) => { res.push(!!ok); console.log((ok ? 'PASS ' : 'FAIL ') + n + (d ? '  -> ' + d : '')); };
const info = (n, d) => console.log('INFO ' + n + (d ? '  -> ' + d : ''));
const j = JSON.stringify;
const ids = p => p.evaluate(() => [...document.querySelectorAll('[data-lhrow]')].map(e => e.getAttribute('data-lhrow')).sort());
const btnN = p => p.evaluate(() => { const b = document.getElementById('lh-done'); return b ? +(b.textContent.match(/Show (\d+)/) || [])[1] : 0; });
const setOrd = (p, wo, f) => p.evaluate(async ({ wo, f }) => { const o = DB.orders.find(x => x.wo === wo); Object.assign(o, f); for (const k in f) if (f[k] === null) delete o[k]; render(); await new Promise(r => setTimeout(r, 40)); }, { wo, f });
const lh = (p, f) => p.evaluate(async f => { Object.assign(LH, { q: '', type: '', kind: 'live', rev: '', state: '' }, f.LH || {}); lpfSet(f.proj || ''); showTab('l'); render(); await new Promise(r => setTimeout(r, 40)); }, f);
const EVIL = '<img src=x onerror="window.__x=1">O\'Grady "Q" 🏠';

function server() {
  const S = X.server({ evil: EVIL });
  const L = (id, wos, x, lines) => F.seedList(S, id, { name: x && x.name || 'List ' + id, wos, list: Object.assign({ project_id: 'P1' }, x || {}), lines });
  L('LHOLD', ['WO-26-1411'], { name: 'Hold list' });                       // job goes on hold
  L('LDELV', ['WO-26-2302'], { project_id: 'P2' });                          // delivered, not shipped
  L('LSTEP', ['WO-26-2303'], { project_id: 'P2' });                          // Cienapps step 9 then reversed
  L('LNO1', [], { saw_done_at: '2026-10-20T10:00:00Z', saw_done_by: 'Tom' }); // no WO, one side signed off
  L('LNO2', [], { saw_done_at: '2026-10-20T10:00:00Z', saw_done_by: 'Tom', fit_done_at: '2026-10-20T11:00:00Z', fit_done_by: 'Sue' });
  L('LCHK', ['WO-26-3105'], { project_id: 'P3', check_req: true, created_by: 'Ann' }); // waiting for check, job ships
  L('LODD', ['wo-26-4007 '], { project_id: 'P4', name: 'Odd spelling' });    // odd case / space, job IS in the planner and LIVE
  L('LGONE', ['WO-99-0001'], { name: 'Not in planner, never sent' });
  L('LGONES', ['WO-99-0002'], { name: 'Not in planner, sent', sent_at: '2026-10-20T08:00:00Z', sent_by: 'Ann' });
  L('LSNG', ['WO-26-5020'], { project_id: 'P5', list_type: 'snag', deliver_by: '2026-10-28' });
  L('LSNG0', ['WO-26-5020'], { project_id: 'P5', list_type: 'snag' });       // snag, no deliver-by, job shipped
  L('LWT', ['WO-26-9001'], { project_id: null, saw_done_at: '2026-10-20T10:00:00Z', saw_done_by: 'Tom', name: 'Waiting at Cut complete' },
    [['saw', 'Side', '2', 720, 560, 'MFC White', '', '', { status: 'waiting', status_at: '2026-10-20T10:00:00Z', status_by: 'Tom' }], ['saw', 'Top', '1', 900, 560, 'MFC White', '', '', { status: 'cut', status_at: '2026-10-20T10:00:00Z', status_by: 'Tom' }]]);
  L('LMX', ['WO-26-1410', 'WO-26-1414'], { name: 'Houses 10 and 14' });   // two jobs, one ships
  L('LEVIL', ['WO-26-3106'], { project_id: 'P6', name: EVIL });
  return S;
}

(async () => {
  const browser = await X.H.chromium.launch();
  try {
    const S = server();
    const t = await F.dev(browser, S, 'office', { viewport: { width: 1280, height: 900 } }), p = t.page;
    await p.evaluate(() => { setWho('Ann'); showTab('l'); render(); });
    const writes0 = S.log.filter(x => !/^GET/.test(x)).length;
    let s = await ids(p);
    rec('1.0 before anything ships every attack list is shown (incl. LODD, a list on a LIVE job typed "wo-26-4007 ")', ['LMX', 'LHOLD', 'LDELV', 'LSTEP', 'LNO1', 'LCHK', 'LODD', 'LSNG', 'LSNG0', 'LWT', 'LEVIL', 'LGONES'].every(i => s.includes(i)), j(s));
    info('1.0 shown from the start (never shipped): LGONE (WO not in planner, never sent) / LNO2 (no WO, both signed)', j({ LGONE: s.includes('LGONE'), LNO2: s.includes('LNO2') }));

    // ship / finish things
    for (const w of ['WO-26-3105', 'WO-26-5020', 'WO-26-9001', 'WO-26-3106']) await setOrd(p, w, { shippedAt: '2026-10-21T08:00:00Z' });
    await setOrd(p, 'WO-26-1411', { cienHold: true });
    await setOrd(p, 'WO-26-2302', { delDelivAt: '2026-10-21T08:00:00Z' });
    await setOrd(p, 'WO-26-2303', { step: '9. SHIPPED' });
    s = await ids(p);
    rec('1.1 job ON HOLD: its list stays', s.includes('LHOLD'), j(s));
    rec('1.2 no WO, only ONE side signed off: stays', s.includes('LNO1'), j(s));
    rec('1.3 snag list WITH deliver-by on a shipped job: stays', s.includes('LSNG'));
    rec('1.4 rows WAITING left at Cut complete on a shipped job (PR #26 / F3 items to follow): stays', s.includes('LWT'), j(s));
    rec('1.5 sent list whose WO is not in the planner: stays', s.includes('LGONES'));
    rec('1.6 list tagged "wo-26-4007 " (odd case/space) — that job IS in the planner and LIVE: must stay', s.includes('LODD'), j(s));
    rec('1.7 two-job list, one shipped one live (LMX with WO-26-1410 shipped): stays', await (async () => { await setOrd(p, 'WO-26-1410', { shippedAt: '2026-10-21T08:00:00Z' }); const a = await ids(p); return a.includes('LMX'); })());
    info('1.8 by design hidden: delivered-not-shipped LDELV / Cienapps step 9 LSTEP / waiting-for-check on shipped LCHK / snag no deliver-by LSNG0 / no WO both signed LNO2 (LGONE, WO not in planner, now stays — see 1.9)',
      j(['LDELV', 'LSTEP', 'LCHK', 'LSNG0', 'LNO2'].map(i => i + ':' + (s.includes(i) ? 'SHOWN' : 'hidden'))));
    // (Coder 16 Dec round 2) re-pointed: the hide rule now needs every WO tag FOUND in the planner and finished — a tag the planner
    // does not have keeps the list on the default view (was: hidden). Still listed under State "Done / shipped" too.
    rec('1.9 a list tagged to a WO NOT in the planner and never sent STAYS on the default view — and is also under State "Done / shipped"',
      s.includes('LGONE') && await (async () => { await lh(p, { LH: { state: 'done' } }); const a = await ids(p); await lh(p, {}); return a.includes('LGONE'); })());
    // brought back
    await setOrd(p, 'WO-26-2303', { step: '7. IN PRODUCTION' });
    rec('1.10 Cienapps shipment reversed (step 9 → 7): list reappears', (await ids(p)).includes('LSTEP'));
    await p.evaluate(async () => { shipBackApply(DB.orders.find(o => o.wo === 'WO-26-2302'), 'Ann'); render(); });
    rec('1.11 delivered job brought back (shipBack): list reappears', (await ids(p)).includes('LDELV'));
    await setOrd(p, 'WO-26-1410', { shippedAt: null });
    await setOrd(p, 'WO-26-1414', { shippedAt: '2026-10-21T08:00:00Z' });
    await setOrd(p, 'WO-26-1410', { shippedAt: '2026-10-21T08:00:00Z' }); // (the shipBackApply save above merged the server copy back over the test's unsaved edit)
    rec('1.12a both jobs of LMX shipped: hidden', !(await ids(p)).includes('LMX'));
    await setOrd(p, 'WO-26-1410', { shippedAt: null });
    rec('1.12b one job un-shipped again (shippedAt cleared): LMX comes back', (await ids(p)).includes('LMX'));

    // 2. counts
    await new Promise(r => setTimeout(r, 4000)); // let the shipBackApply save land first
    const writes2 = S.log.filter(x => !/^GET/.test(x)).length;
    const combos = [{}, { proj: 'P1' }, { proj: 'P5' }, { LH: { type: 'snag' } }, { LH: { type: 'house' } }, { LH: { rev: 'revised' } }, { LH: { q: 'list' } }, { LH: { q: 'house' } }, { LH: { kind: 'all' } }, { proj: 'P3', LH: { q: 'house' } }];
    for (const c of combos) {
      await lh(p, c); const N = await btnN(p), before = await ids(p);
      await lh(p, Object.assign({}, c, { LH: Object.assign({}, c.LH, { state: 'done' }) }));
      // (Coder 16 Dec round 2) re-pointed with 1.9: a Done list stays on the default view when it is still on the saw OR one of its WO tags
      // is not found in the planner / is a live job (compared trimmed, any case). Written out here, not via the app's lsOffDone.
      const r = await p.evaluate(() => { const st = l => listOnBench(l) || (l.wos || []).some(w => { const k = String(w).trim().toUpperCase(), o = DB.orders.find(o => String(o.wo || '').trim().toUpperCase() === k); return !o || !woFinished(o); }); const a = [...document.querySelectorAll('[data-lhrow]')].map(e => lsList(e.getAttribute('data-lhrow'))); return { all: a.length, bench: a.filter(l => !l.tpl && st(l)).length, overlap: a.map(l => l.id) }; });
      const dup = r.overlap.filter(i => before.includes(i) && !(i.startsWith('T')));
      rec('2.' + j(c) + ' button N (' + N + ') = rows after Show (' + r.all + ') − still on saw / WO not found or live (' + r.bench + ')', N === r.all - r.bench, j(r.overlap));
      rec('2.' + j(c) + ' every Done row also in the default view is still on the saw or has a WO not found / live (no list both hidden and counted twice)', await p.evaluate(d => d.every(i => { const l = lsList(i); return listOnBench(l) || (l.wos || []).some(w => { const k = String(w).trim().toUpperCase(), o = DB.orders.find(o => String(o.wo || '').trim().toUpperCase() === k); return !o || !woFinished(o); }); }), dup), j(dup));
    }
    await lh(p, { LH: { state: 'done', q: 'x' }, proj: 'P1' });
    await p.evaluate(() => document.getElementById('lh-x').click());
    rec('2.c ✕ Clear returns to the default (state, search, project all cleared)', await p.evaluate(() => LH.state === '' && LH.q === '' && !lpfCur() && !!document.getElementById('lh-done')));
    await lh(p, {}); await p.evaluate(() => document.getElementById('lh-done').click());
    await p.evaluate(async () => { lsRedraw(); render(); showTab('d'); render(); showTab('l'); render(); await new Promise(r => setTimeout(r, 50)); });
    rec('2.d after Show, a re-render / another screen / back: still on "Done / shipped" (no flicker back)', await p.evaluate(() => LH.state === 'done' && document.getElementById('lh-state').value === 'done'));
    // another device saves (a list changes on the server, poll reloads)
    D.find(S.db, 'lists', 'LG5').name = 'House 5 renamed elsewhere';
    await p.evaluate(async () => { try { await lsPoll(); } catch (e) { } try { lsReset(); await lsLoad(); } catch (e) { } render(); await new Promise(r => setTimeout(r, 50)); });
    rec('2.e another device saving / lists reload: the Show choice is kept', await p.evaluate(() => LH.state === 'done'), await p.evaluate(() => LH.state));

    const w2 = S.log.filter(x => !/^GET/.test(x)).slice(writes2);
    rec('4.2 Show / Clear / filters / re-renders / reload (section 2) wrote nothing at all', !w2.length, j(w2));
    // 3. actions on a hidden list
    await lh(p, { LH: { state: 'done' } });
    const acts = await p.evaluate(() => { const r = document.querySelector('[data-lhrow="LCHK"]'); return r ? ['lhview', 'lhedit', 'lharc', 'lhcopy'].filter(a => r.querySelector('[data-' + a + ']')) : null; });
    rec('3.1 after Show, hidden list LCHK has View / Edit / Archive / Copy', acts && acts.length === 4, j(acts));
    const v = await p.evaluate(async () => { document.querySelector('[data-lhview="LCHK"]').click(); await new Promise(r => setTimeout(r, 150)); const d = document.querySelector('dialog[open], .modal, .ov, [role=dialog]'); return !!d || document.body.textContent.includes('List LCHK'); });
    rec('3.2 View opens the hidden list', v);
    await p.evaluate(() => { document.querySelectorAll('dialog[open]').forEach(d => d.close && d.close()); if (typeof closeDlg === 'function') try { closeDlg(); } catch (e) { } });
    const need = await p.evaluate(() => listsNeeded().map(o => o.wo));
    info('3.3 Lists to issue (listsNeeded) — WO-26-4007 (live job, only list tagged with odd spelling LODD and exact LD7)', j(need.filter(w => /4007|1411|1410/.test(w))));
    rec('3.4 a hidden done list on WO-26-3105 does not make the job "need a list" (shipped job never needs one)', !need.includes('WO-26-3105'));
    // a NEW list made for a shipped job (e.g. a remedial) — where does it show?
    await p.evaluate(async () => { await lsSaveList({ id: 'LNEW', name: 'Remedial for House 5', project_id: 'P3', list_type: 'house', source: 'manual', wos: ['WO-26-3105'] }, [{ kind: 'saw', part: 'Door', qty: '1', length_mm: 700, width_mm: 400, material: 'MFC White' }], 'Ann', 'new'); });
    await lh(p, {});
    const nw = await ids(p);
    info('3.5 a NEW list just saved against an already-shipped job is hidden at once from the default table', nw.includes('LNEW') ? 'shown' : 'HIDDEN (only via Show) — user may think it was not saved');

    // 4. nothing stored by the fix
    const w1 = S.log.filter(x => !/^GET/.test(x));
    info('4.1 writes during the whole session (shipBackApply + the test\'s own save of LNEW — expected)', j(w1.slice(writes0)));

    // 5. escaping on desktop
    await lh(p, { LH: { q: 'grady' } });
    const m = await p.evaluate(() => ({ msg: (document.querySelector('.lh-donemsg') || {}).innerHTML || null, x: window.__x || 0, img: !!document.querySelector('#lh img[src="x"]') }));
    rec('5.0 search hits only the hidden "<img…> O\'Grady" list: message shown, no HTML injected', !!m.msg && !m.x && !m.img, j(m));
    await lh(p, { proj: 'P6' });
    const m2 = await p.evaluate(() => ({ x: window.__x || 0, img: !!document.querySelector('img[src="x"]'), opt: [...document.getElementById('lh-proj').options].some(o => o.textContent.includes('<img')) }));
    rec('5.0b evil project name picked with only a hidden list: no injection, drop-down shows it as text', !m2.x && !m2.img && m2.opt, j(m2));
    rec('5.0c no page errors', !(S.errors || []).length, j(S.errors));
    await p.context().close();

    for (const w of [360, 390]) {
      const S2 = server();
      const t2 = await F.dev(browser, S2, 'office', { viewport: { width: w, height: 800 } }), q = t2.page;
      await q.evaluate(() => { setWho('Ann'); showTab('l'); render(); });
      for (const wo of ['WO-26-3106', 'WO-26-3105', 'WO-26-5020']) await setOrd(q, wo, { shippedAt: '2026-10-21T08:00:00Z' });
      const fit = () => q.evaluate(() => { const b = document.getElementById('lh-done'), m = document.querySelector('.lh-donemsg'), r = e => e ? e.getBoundingClientRect() : null;
        const ok = e => !e || (r(e).left >= 0 && r(e).right <= innerWidth + 0.5); return { side: document.documentElement.scrollWidth - innerWidth, btn: ok(b), msg: ok(m), mb: m ? m.querySelector('[data-lhdone]') && ok(m.querySelector('[data-lhdone]')) : null, hasB: !!b, hasM: !!m }; });
      let f = await fit();
      rec('5.' + w + 'a button fits, no sideways scroll', f.hasB && f.btn && f.side <= 0, j(f));
      await lh(q, { LH: { q: 'grady' } }); f = await fit();
      rec('5.' + w + 'b long-name search message + its Show button fit, no sideways scroll', f.hasM && f.msg && f.mb && f.side <= 0, j(f));
      await lh(q, { proj: 'P6' }); f = await fit();
      rec('5.' + w + 'c evil-name project picked, message in the group table fits', f.side <= 0 && f.msg, j(f));
      await q.context().close();
    }
  } catch (e) { rec('test run crashed', false, e.stack || String(e)); }
  await browser.close();
  const bad = res.filter(x => !x).length;
  console.log(`\n${res.length - bad} passed, ${bad} failed`);
  process.exit(bad ? 1 : 0);
})();
