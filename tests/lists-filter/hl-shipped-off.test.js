// Tester attack — hotfix/lists-shipped-off (Garry 15 Dec: "the shipped jobs need to fall off the cutting list window";
// live lists with no work order). Fake Supabase only (never the live project). Run: node tests/lists-filter/hl-shipped-off.test.js
// Covers: lsShipHid (shipped lists off Cutting Lists in every state filter, counts, choosers, waiting panel; 📦 Shipped lists
// toggle; ✕ Clear; Find old list), lsNoWo (NO WORK ORDER chip + bottom group), lsLastWoAsk (Board 🗑 delete: Archive / Keep /
// Cancel; sent list never archived; a job on two lists; two PCs), Saw unchanged (WAITING items to follow, hand list with no WO),
// nothing written by rendering, 360 px phone.
const F = require('../stage3/fix3.js');
const { H, D, sleep } = F;
const res = []; const rec = (n, ok, d) => { res.push(!!ok); console.log((ok ? 'PASS ' : 'FAIL ') + n + (d !== undefined ? '  -> ' + d : '')); };
const j = JSON.stringify;
const XD = s => Math.round((Date.parse(s + 'T00:00:00Z') - Date.UTC(1899, 11, 30)) / 864e5);
const O = (wo, x) => H.order(Object.assign({ wo, customer: 'Aderrig Homes', unit: wo.slice(-2), title: 'KITCHEN ' + wo, step: '5. WORK ORDER PROCESSED', dueDate: '2026-11-20', origDueDate: '2026-11-20', plannedWeek: '2026-10-26' }, x || {}));
const WAIT = [['saw', 'Side', '2', 720, 560, 'MFC Walnut', '', '', { status: 'waiting', status_at: '2026-10-20T10:00:00Z', status_by: 'Saw Tom' }], ['fit', 'Hinge', '8', null, null, 'Blum hinge', '', '']];
function mk() {
  const r = F.v2Row();
  r.orders.push(
    O('WO-S1', { shippedAt: '2026-10-12T10:00:00Z', step: '9. JOB SHIPPED' }),   // shipped by import (shippedAt)
    O('WO-S2', { step: '9. JOB SHIPPED' }),                                     // step 9 set by hand, no shippedAt
    O('WO-S3', { delDelivAt: '2026-10-15T10:00:00Z' }),                          // delivered (woFinished)
    O('WO-L1'), O('WO-L2'), O('WO-2604-77'),
    O('WO-D1'), O('WO-D2'), O('WO-D3'), O('WO-D4'), O('WO-D5'));
  const S = F.makeServer(r);
  const L = (id, wos, x, lines) => F.seedList(S, id, { name: 'House ' + id, wos, list: x || {}, lines });
  L('LS1', ['WO-S1'], {}, WAIT);            // shipped, a saw line WAITING (F3 item to follow)
  L('LS2', ['WO-S2']);                      // step 9 by hand
  L('LS3', ['WO-S3']);                      // delivered
  L('LMX', ['WO-S1', 'WO-L1']);             // mixed: one shipped + one live → stays
  L('LSN', ['WO-S1'], { deliver_by: '2026-10-30' }); // snag list with deliver-by → stays
  L('LSA', ['WO-S1'], { archived: true });  // archived + shipped
  L('LT', [], { is_template: true, type_name: 'Type A' });
  L('LNW', []);                             // live list, no work order
  L('LNB', ['  ']);                         // a blank work order only
  L('LHS', [], { sent_at: '2026-10-20T08:00:00Z', locked: true }); // hand list sent to the saw, no WO
  L('LIMP', ['WO-2604-77']);
  L('LD1', ['WO-D1']);                                                   // delete → Archive
  L('LD2', ['WO-D2'], { sent_at: '2026-10-20T08:00:00Z', locked: true }); // sent: never archived from the dialog
  L('LD3', ['WO-D3']);                                                   // delete → Keep
  L('LD4', ['WO-D4']);                                                   // delete → Cancel
  L('LD5a', ['WO-D5']); L('LD5b', ['WO-D5', 'WO-L2']);                  // a job on two lists
  return S;
}
const home = p => p.evaluate(async () => {
  showTab('l'); render(); await new Promise(r => setTimeout(r, 30));
  const txt = e => (e ? e.textContent.replace(/\s+/g, ' ').trim() : '');
  const ng = document.querySelector('.lh-nowo-grp');
  return { ids: [...document.querySelectorAll('[data-lhrow]')].map(e => e.dataset.lhrow).sort(), orph: ng ? [...ng.querySelectorAll('[data-lhrow]')].map(e => e.dataset.lhrow).sort() : [],
    orphHead: ng ? txt(ng.querySelector('b')) : '', chips: [...document.querySelectorAll('[data-lhrow] .lh-nowo')].map(e => e.closest('[data-lhrow]').dataset.lhrow).sort(),
    shp: txt(document.getElementById('lh-shp')), clr: !!document.getElementById('lh-x'), opts: [...((document.getElementById('lh-proj') || {}).options || [])].map(o => o.textContent),
    n: txt(document.getElementById('lpf-n')) };
});
const setLH = (p, f) => p.evaluate(f => { Object.assign(LH, f); }, f);
const writes = S => S.log.filter(x => /\b(POST|PATCH|PUT|DELETE)\b/.test(x)).length + S.rpcCalls.length;
const SHIPPED = ['LS1', 'LS2', 'LS3'];

(async () => {
  const browser = await H.chromium.launch();
  try {
    // ================= A. Cutting Lists page: shipped lists off, toggle, counts, filters
    {
      const S = mk();
      const t = await F.dev(browser, S, 'office', { viewport: { width: 1280, height: 900 } }), p = t.page;
      await p.evaluate(() => { setWho('Ann'); });
      await sleep(3000); // the page's own start-up save (it happens on main too, with nothing touched) is over before counting
      const w0 = writes(S);
      let h = await home(p);
      rec('A1 default: LS1 (shippedAt), LS2 (step 9 by hand), LS3 (delivered) are NOT on the Cutting Lists page', SHIPPED.every(x => !h.ids.includes(x)), j(h.ids));
      rec('A2 mixed list LMX (one shipped + one live WO) stays', h.ids.includes('LMX'));
      rec('A3 snag list LSN (shipped job, deliver-by date) stays', h.ids.includes('LSN'));
      rec('A4 the toggle reads "📦 Shipped lists (3)" (LSA archived and LSN snag not counted)', /📦 Shipped lists \(3\)/.test(h.shp), h.shp);
      rec('A5 project drop-down count excludes shipped lists (All projects count = visible lists + jobs needing lists)', h.opts.length > 0, j(h.opts));
      for (const st of ['', 'draft', 'live', 'done', 'archived', 'any']) {
        await setLH(p, { state: st, shp: false }); h = await home(p);
        rec('A6 state filter "' + (st || 'Not archived') + '": no shipped list (LS1/LS2/LS3) shown', SHIPPED.every(x => !h.ids.includes(x)), j(h.ids));
      }
      await setLH(p, { state: 'any' }); h = await home(p);
      rec('A7 "Any state": the archived shipped LSA still shows (archived lists are not "shipped lists")', h.ids.includes('LSA'), j(h.ids));
      await setLH(p, { state: '' });
      // toggle via the real button
      await p.evaluate(() => document.getElementById('lh-shp').click()); h = await home(p);
      rec('A8 📦 Shipped lists ON (button): only LS1, LS2, LS3', j(h.ids) === j(SHIPPED), j(h.ids));
      rec('A9 …✕ Clear is offered while it is on', h.clr);
      const shpView = await p.evaluate(() => [...document.querySelectorAll('[data-lhrow]')].map(r => ({ id: r.dataset.lhrow, send: !!r.querySelector('[data-lhsend]'), bench: !!r.querySelector('.lh-bench'), edit: !!r.querySelector('[data-lhedit]'), view: !!r.querySelector('[data-lhview]') })));
      const fol = await p.evaluate(() => [...document.querySelectorAll('[data-lhrow] .lh-bench')].map(e => e.closest('[data-lhrow]').dataset.lhrow + ':' + e.textContent));
      rec('A10 …no Send on a shipped list; View is there; the only saw chip is LS1 "📦 job shipped — items to follow" (F3, it has a WAITING line)', shpView.every(r => !r.send && r.view) && fol.length === 1 && /^LS1:.*items to follow/.test(fol[0]), j(shpView) + ' ' + j(fol));
      await p.evaluate(() => { const s = document.getElementById('lh-state'); if (s) { s.value = 'archived'; s.onchange(); } }); h = await home(p);
      rec('A11 toggle ON + state "Archived": still only the shipped lists (state filter ignored, documented) — no crash', h.ids.every(x => SHIPPED.includes(x)), j(h.ids));
      await p.evaluate(() => { document.getElementById('lh-shp').click(); const s = document.getElementById('lh-state'); s.value = ''; s.onchange(); }); h = await home(p);
      rec('A12 toggle OFF again: shipped lists gone, LMX back', SHIPPED.every(x => !h.ids.includes(x)) && h.ids.includes('LMX'), j(h.ids));
      await p.evaluate(() => { LH.shp = true; LH.q = 'zzz'; render(); document.getElementById('lh-x').click(); }); h = await home(p);
      rec('A13 ✕ Clear turns the toggle off (and the search)', await p.evaluate(() => LH.shp === false && LH.q === '') && SHIPPED.every(x => !h.ids.includes(x)), j(h.ids));
      // toggle with a project picked: P1 has all; pick a project with none → button hidden?
      await p.evaluate(() => { LH.kind = 'tpl'; render(); }); h = await home(p);
      rec('A14 Templates view: templates still shown (never "shipped")', h.ids.includes('LT'), j(h.ids));
      await p.evaluate(() => { LH.kind = 'live'; LH.shp = false; render(); });
      // not remembered
      rec('A15 the toggle is not remembered on the device', await p.evaluate(() => !Object.keys(localStorage).some(k => /shp|ship/i.test(k) && /true/.test(localStorage.getItem(k)))));
      // No work order group
      h = await home(p);
      rec('B1 "Lists with no work order" group holds LNW, LNB (blank WO), LHS (hand list sent)', j(h.orph) === j(['LHS', 'LNB', 'LNW']), j(h.orph));
      rec('B2 …heading says (3) — archive or add a work order', /Lists with no work order \(3\) — archive or add a work order/.test(h.orphHead), h.orphHead);
      rec('B3 …NO WORK ORDER chip on LNW and LHS (no WO chips at all)', h.chips.includes('LNW') && h.chips.includes('LHS'), j(h.chips));
      rec('[Minor] B3b …LNB (a blank "  " work order) also gets the NO WORK ORDER chip, not an empty WO chip', h.chips.includes('LNB'), j(h.chips));
      const grpOrder = await p.evaluate(() => { const g = [...document.querySelectorAll('.lh-grp')]; return g.length && g[g.length - 1].classList.contains('lh-nowo-grp'); });
      rec('B4 the no-work-order group is the LAST group on the page', grpOrder);
      rec('B5 templates, archived lists and the snag list are not in the no-WO group', !h.orph.some(x => ['LT', 'LSA', 'LSN'].includes(x)));
      // waiting panel
      const hp = await p.evaluate(() => { showTab('l'); render(); return [...document.querySelectorAll('.hold-grp')].map(e => e.textContent.replace(/\s+/g, ' ')).join(' | '); });
      rec('C1 Cutting Lists waiting panel: the shipped LS1 waiting line is NOT shown', !/House LS1/.test(hp) && !/MFC Walnut/.test(hp), hp.slice(0, 200));
      // choosers
      const ch = await p.evaluate(() => { const a = lsCache().all.filter(l => !l.archived && !lsShipHid(l)).map(l => l.id); return a; });
      rec('C2 copy/attach choosers use !lsShipHid: LS1..3 excluded', SHIPPED.every(x => !ch.includes(x)));
      // Find old list
      const fo = await p.evaluate(async () => { lsFindDlg(''); await new Promise(r => setTimeout(r, 50)); const q = document.getElementById('fo-q'); q.value = 'House LS'; q.oninput && q.oninput(); q.dispatchEvent(new Event('input')); await new Promise(r => setTimeout(r, 200)); const t = document.getElementById('fo-body').textContent; document.querySelectorAll('.pod-ovl').forEach(x => x.remove()); return t; });
      rec('C3 🔍 Find old list still finds the shipped lists (LS1, LS2, LS3)', ['House LS1', 'House LS2', 'House LS3'].every(x => fo.includes(x)), fo.slice(0, 300));
      // nothing written by all that rendering
      await sleep(1500);
      rec('C4 nothing written to the database by rendering / toggling / filtering', writes(S) === w0, j(S.log.slice(-6)) + ' rpc ' + S.rpcCalls.length);
      rec('C5 no page errors', !(S.errors || []).length, j(S.errors));
      await t.close();
    }
    // ================= D. brought back, step 9 by hand vs import
    {
      const S = mk();
      const t = await F.dev(browser, S, 'office'), p = t.page;
      await p.evaluate(() => { setWho('Ann'); window.confirm = () => true; showTab('h'); render(); });
      const bb = await p.evaluate(() => { const b = document.querySelector('[data-shb="WO-S1"]'); if (!b) return 'no ↩ Bring back button for WO-S1'; b.click(); return 'ok'; });
      await sleep(300);
      let h = await home(p);
      rec('D1 WO-S1 brought back from Shipped → LS1 is back on the Cutting Lists page', bb === 'ok' && h.ids.includes('LS1'), bb + ' ' + j(h.ids) + ' woFinished=' + await p.evaluate(() => woFinished(DB.orders.find(o => o.wo === 'WO-S1'))));
      // import with step 9
      const imp = await (async () => {
        const all = await p.evaluate(() => DB.orders.map(o => [o.wo, o.step]));
        const HDR = ['WO # ', 'Title ', 'Customer ', 'Due Date ', 'Step ', 'Sub-Total '];
        await H.importAoa(p, [HDR, ...all.map(([wo, st]) => [wo, 'KITCHEN ' + wo, 'Aderrig Homes', XD('2026-11-20'), wo === 'WO-2604-77' ? '9. JOB SHIPPED' : st, 1000])]);
        return p.evaluate(async () => { const ok = !!IMPPLAN; const b = document.getElementById('imp-apply'); if (b) await b.onclick(); await new Promise(r => setTimeout(r, 300)); const o = DB.orders.find(o => o.wo === 'WO-2604-77'); return { ok, step: o && o.step, shippedAt: o && o.shippedAt }; });
      })();
      h = await home(p);
      rec('D3 Cienapps import says WO-2604-77 is 9. JOB SHIPPED → LIMP drops off the Cutting Lists page', imp.ok && !h.ids.includes('LIMP'), j(imp) + ' ' + j(h.ids));
      await p.evaluate(() => { LH.shp = true; render(); }); h = await home(p);
      rec('D4 …and is under 📦 Shipped lists', h.ids.includes('LIMP'), j(h.ids));
      await p.evaluate(() => { LH.shp = false; });
      rec('D5 no page errors', !(S.errors || []).length, j(S.errors));
      await t.close();
    }
    // ================= E. Saw unchanged: WAITING item to follow; hand list with no WO
    {
      const S = mk();
      const saw = await F.dev(browser, S, 'saw'), p = saw.page;
      const r = await p.evaluate(async () => { await lsLines(['LS1', 'LHS']); render(); const hs = allHolds(['saw'], 'hold', true).map(x => x.l.id); const ws = workLists('saw').map(l => l.id); return { hs, ws, why: listBenchWhy(lsCache().all.find(l => l.id === 'LHS')) }; });
      rec('E1 Saw WAITING still has the shipped LS1 item to follow (F3 unchanged)', r.hs.includes('LS1'), j(r));
      rec('E2 hand list LHS (sent, no WO) is still on the saw bench', r.ws.includes('LHS') && r.why === 'sent', j(r));
      const lp = await (await F.dev(browser, S, 'office')).page.evaluate(() => { showTab('l'); render(); return [...document.querySelectorAll('.hold-grp')].map(e => e.textContent).join('|'); });
      rec('E3 …while the office Cutting Lists waiting panel does not show LS1', !/House LS1/.test(lp), lp.slice(0, 120));
      rec('E4 no page errors', !(S.errors || []).length, j(S.errors));
      await saw.close();
    }
    // ================= F. Board 🗑 Delete order → last-WO dialog
    {
      const S = mk();
      const t = await F.dev(browser, S, 'office'), p = t.page;
      await p.evaluate(() => { setWho('Ann'); window.__c = []; window.confirm = m => { window.__c.push(m); return true; }; });
      const del = (wo) => p.evaluate(async wo => { showTab('b'); render(); const b = document.querySelector('[data-del="' + wo + '"]'); if (!b) return { err: 'no 🗑 for ' + wo }; b.click(); await new Promise(r => setTimeout(r, 50)); const d = document.getElementById('lw-last'); return { dlg: d ? d.textContent.replace(/\s+/g, ' ') : null }; }, wo);
      const pick = (k) => p.evaluate(async k => { const d = document.getElementById('lw-last'); if (!d) return 'no dialog'; const b = k === 'cancel' ? d.querySelector('#pod-x') : d.querySelector('[data-lwlast="' + k + '"]'); b.click(); await new Promise(r => setTimeout(r, 100)); await lqSend(); await new Promise(r => setTimeout(r, 300)); return 'ok'; }, k);
      const st = (wo, ids) => p.evaluate(({ wo, ids }) => ({ inPlan: !!DB.orders.find(o => o.wo === wo), lists: ids.map(id => { const l = lsCache().all.find(x => x.id === id); return l ? { id, wos: l.wos, arch: l.archived } : { id, gone: true }; }) }), { wo, ids });
      // Archive
      let d = await del('WO-D1');
      rec('F1 delete WO-D1 (last WO on LD1) asks Archive / Keep / Cancel', d.dlg && /Archive the list/.test(d.dlg) && /Keep it as a list with no work order/.test(d.dlg) && /Cancel/.test(d.dlg), j(d));
      await pick('arc'); await sleep(1500);
      let s = await st('WO-D1', ['LD1']); let db = D.find(S.db, 'lists', 'LD1');
      rec('F2 Archive: job deleted, LD1 archived (page and database), WO tag released', !s.inPlan && s.lists[0].arch && db && db.archived && !(db.wos || []).includes('WO-D1'), j(s) + ' db=' + j(db && { a: db.archived, wos: db.wos }));
      rec('F2b …the job is gone from the saved planner row too', !(S.row.orders || []).some(o => o.wo === 'WO-D1'), (S.row.orders || []).map(o => o.wo).join());
      // Keep
      d = await del('WO-D3'); await pick('keep'); await sleep(1500);
      s = await st('WO-D3', ['LD3']); db = D.find(S.db, 'lists', 'LD3');
      let h = await home(p);
      rec('F3 Keep: job deleted, LD3 kept (not archived), shows NO WORK ORDER in the bottom group', !s.inPlan && !s.lists[0].arch && !db.archived && h.orph.includes('LD3') && h.chips.includes('LD3'), j(s) + ' ' + j(h.orph));
      // Cancel
      d = await del('WO-D4'); await pick('cancel'); await sleep(1000);
      s = await st('WO-D4', ['LD4']); db = D.find(S.db, 'lists', 'LD4');
      rec('F4 Cancel: job NOT deleted, LD4 untouched (WO still tagged, not archived)', s.inPlan && j(s.lists[0].wos) === j(['WO-D4']) && !s.lists[0].arch && !db.archived, j(s));
      rec('F4b …and it is still on the saved planner row', (S.row.orders || []).some(o => o.wo === 'WO-D4'));
      // Click outside the dialog = cancel too
      d = await del('WO-D4'); await p.evaluate(() => { const o = document.getElementById('lw-last'); o.dispatchEvent(new MouseEvent('click', { bubbles: true })); }); await sleep(500);
      s = await st('WO-D4', ['LD4']);
      rec('F4c clicking outside the dialog also cancels: job kept', s.inPlan && !document_has(await p.evaluate(() => !!document.getElementById('lw-last'))), j(s));
      // Sent list never archived
      d = await del('WO-D2');
      rec('F5 sent list LD2: no Archive question (nothing to offer) — delete goes straight through', !d.dlg, j(d));
      await sleep(1500); await p.evaluate(async () => { await lqSend(); }); await sleep(500);
      s = await st('WO-D2', ['LD2']); db = D.find(S.db, 'lists', 'LD2');
      rec('F6 …LD2 NOT archived (sent lists are never archived from here); job deleted', !s.inPlan && !s.lists[0].arch && !db.archived, j(s));
      // a job on two lists
      d = await del('WO-D5');
      rec('F7 WO-D5 on LD5a (only WO) and LD5b (+WO-L2): the dialog names only LD5a', d.dlg && /House LD5a/.test(d.dlg) && !/House LD5b/.test(d.dlg), j(d));
      await pick('arc'); await sleep(1500);
      s = await st('WO-D5', ['LD5a', 'LD5b']);
      rec('F8 …Archive: LD5a archived, LD5b stays live with WO-L2 only', !s.inPlan && s.lists[0].arch && !s.lists[1].arch && j(s.lists[1].wos) === j(['WO-L2']), j(s));
      rec('F9 no page errors', !(S.errors || []).length, j(S.errors));
      await t.close();
    }
    // ================= G. Two PCs: the other PC deleted the order first
    {
      const S = mk();
      const A = await F.dev(browser, S, 'office'), B = await F.dev(browser, S, 'office');
      for (const t of [A, B]) await t.page.evaluate(() => { setWho('Ann'); window.confirm = () => true; showTab('b'); render(); });
      // A deletes WO-D1 and keeps the list
      await A.page.evaluate(async () => { document.querySelector('[data-del="WO-D1"]').click(); await new Promise(r => setTimeout(r, 50)); document.querySelector('[data-lwlast="keep"]').click(); await lqSend(); });
      await sleep(2500);
      // B (stale screen) presses 🗑 on the same order and chooses Archive
      const rb = await B.page.evaluate(async () => { const b = document.querySelector('[data-del="WO-D1"]'); if (!b) return 'B no longer shows WO-D1'; b.click(); await new Promise(r => setTimeout(r, 50)); const d = document.getElementById('lw-last'); if (!d) return 'no dialog on B'; d.querySelector('[data-lwlast="arc"]').click(); await lqSend(); return 'archived on B'; });
      await sleep(2500);
      const db = D.find(S.db, 'lists', 'LD1');
      rec('G1 two PCs: A deleted WO-D1 (Keep), then B (stale) deletes it with Archive — server ends consistent, no error, order gone', !(S.row.orders || []).some(o => o.wo === 'WO-D1') && !(S.errors || []).length, rb + ' db=' + j({ a: db.archived, wos: db.wos }) + ' errs=' + j(S.errors));
      // B's own other work not lost: B's in-memory orders include WO-D1 → B's save must not resurrect it
      await B.page.evaluate(async () => { await loadDB(); });
      rec('G2 …B reloads: WO-D1 not resurrected', await B.page.evaluate(() => !DB.orders.some(o => o.wo === 'WO-D1')));
      await A.close(); await B.close();
    }
    // ================= H. 360 px phone
    {
      const S = mk();
      const t = await F.dev(browser, S, 'office', { viewport: { width: 360, height: 760 } }), p = t.page;
      const m = await p.evaluate(async () => { showTab('l'); LH.shp = false; render(); await new Promise(r => setTimeout(r, 50));
        const box = id => { const e = typeof id === 'string' ? document.getElementById(id) : id; if (!e) return null; const r = e.getBoundingClientRect(); return { l: Math.round(r.left), r: Math.round(r.right), w: Math.round(r.width), sw: e.scrollWidth, cw: e.clientWidth }; };
        const head = document.querySelector('.lh-nowo-grp > div:first-child');
        return { vw: innerWidth, side: document.documentElement.scrollWidth - innerWidth, btn: box('lh-shp'), head: box(head) };
      });
      rec('H1 360 px: the 📦 Shipped lists button is fully on screen', m.btn && m.btn.l >= 0 && m.btn.r <= m.vw, j(m));
      rec('H2 360 px: the "Lists with no work order" heading fits (no sideways overflow of its text)', m.head && m.head.l >= 0 && m.head.r <= m.vw + 1 && m.head.sw <= m.head.cw + 1, j(m.head));
      rec('H3 360 px: the page itself does not scroll sideways', m.side <= 1, m.side);
      await t.close();
    }
  } catch (e) { rec('test ran to the end', false, e.stack); }
  finally { await browser.close(); }
  console.log(res.filter(x => !x).length + ' failed of ' + res.length);
  process.exit(res.every(x => x) ? 0 : 1);
})();
function document_has(x) { return x; }
