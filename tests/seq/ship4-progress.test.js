// Tester (30 Nov) — plan PLAN-seq-steps-shipped.md acceptance checks 7, 8, 9: the sequence Progress column.
//  7. step badge text on the sequence = the Capacity Board step drop-down = the Deliveries card badge, steps 1–8; ON HOLD = the
//     step badge + a red "⏸ ON HOLD" chip (Deliveries card "⏸ ON HOLD in Cienapps").
//  8. Deliveries status worded as Deliveries: tagged → "🚚 to plan"; booked → "🚚 <van> <day>" (slotLblO, as Deliveries);
//     loaded / dispatched → "LOADED hh:mm" / "DISPATCHED hh:mm" (= the card); built 7/8 not booked → "in store" (= In Store list).
//  9. list chips = the board's for no list (late / not late), 📷 photo list; "📋 list ready", "⊘ no list needed"; the check
//     chips only when "Lists must be checked" is on. The old "processed / cut / on a van / delivered" words never appear.
//  + phone 360 px: the Progress cell wraps, the page does not scroll sideways (Chrome).
// Fake Supabase only. Run: node tests/seq/ship4-progress.test.js
const L = require('./shiplib.js');
const { H, rec, sleep } = L;
// (Tester 4 Dec, after main #25 "Deliveries: one line per work order") the van row shows a SHORT step ("6 CUT") with the full
// Cienapps text in its title; the full card (⋯) keeps the full badge, the LOADED / DISPATCHED line and "⏸ ON HOLD in Cienapps".
// delInfo reads both: the row's step (from its title, shortened the app's way) and the ⋯ card.
const DELINFO = `window.__delInfo = wo => { tab = 'd'; delTab = '0'; render(); const row = document.querySelector('.dchip[data-dw="' + wo + '"]'); if (!row) return null;
  const mini = row.querySelector('.stp-b'), full = mini ? String(mini.title || '').replace(/^Step:\\s*/, '').replace(/\\s·\\sCienapps:.*$/, '') : '';
  const out = { rowStep: full ? stepShort(full) : '', rowMini: mini ? mini.textContent.trim() : '', rowTitle: row.title || '' };
  const b = row.querySelector('[data-dcard]'); if (b) b.click(); const ov = [...document.querySelectorAll('.pod-ovl')].pop(); const c = ov && ov.querySelector('.dchip');
  out.card = c ? ((c.querySelector('.stp-b') || {}).textContent || '').trim() : '(no ⋯ card)'; out.dstg = c ? ((c.querySelector('.dstg') || {}).textContent || '').trim() : ''; out.hold = !!c && /ON HOLD in Cienapps/.test(c.innerText);
  if (ov) ov.remove(); return out; };`;
const OLD = /processed|cut [✓—]|assembled|on a van|delivered [✓—]|list [✓—]/;
const seqCell = (p, id) => p.evaluate(id => { document.querySelectorAll('.seq-ovl').forEach(x => x.remove()); seqOpen('P1'); const c = document.querySelector('.seq-ovl tr[data-seqr="' + id + '"] .seq-prog');
  return c ? { t: c.innerText.replace(/\s+/g, ' ').trim(), h: c.innerHTML, badge: (c.querySelector('.stp-b') || {}).textContent || '', dstg: (c.querySelector('.dstg') || {}).textContent || '', no: c.querySelector('.ls-nochip') ? (c.querySelector('.ls-nochip').classList.contains('late') ? 'late' : 'nolist') : '', ph: !!c.querySelector('.ph-chip'), hold: (c.querySelector('.seq-hold') || {}).textContent || '' } : null; }, id);
(async () => {
  const browser = await H.chromium.launch();
  const P = n => console.log('\n--- ' + n);
  const S = L.setup(r => { const o = r.orders.find(x => x.wo === 'WO-3'); Object.assign(o, { delv: true, delVeh: 'VOLVO', delDay: 'Fri', delWk: '2026-10-19' }); });
  const t = await L.offDev(browser, S); const p = t.page;
  await p.evaluate(DELINFO);
  await p.evaluate(() => { const o = DB.orders.find(x => x.wo === 'WO-3'); o.plannedWeek = '2026-10-19'; });

  P('7 step badge = board drop-down = Deliveries card, steps 1–8');
  for (let i = 0; i < 8; i++) {
    const r = await p.evaluate(i => {
      const step = MANUAL_STEPS[i], o = DB.orders.find(x => x.wo === 'WO-3'); o.step = step;
      showTab('b'); const sel = document.querySelector('[data-stepsel="WO-3"]'); const board = sel ? sel.options[sel.selectedIndex].textContent.trim() : '(not on board)';
      return { step, board, del: window.__delInfo('WO-3') };
    }, i);
    const c = await seqCell(p, 'QA'), d = r.del || {};
    rec('7 ' + r.step + ': sequence "' + c.badge + '" = board "' + r.board + '" = Deliveries ⋯ card "' + d.card + '" = van row step (title) "' + d.rowStep + '" (shown short "' + d.rowMini + '")', c.badge && c.badge === r.board && c.badge === d.card && c.badge === d.rowStep && !OLD.test(c.t), JSON.stringify([r, c.t]));
  }
  P('7 ON HOLD');
  {
    const r = await p.evaluate(() => { const o = DB.orders.find(x => x.wo === 'WO-3'); o.step = '8. PALLETED'; o.cienHold = { at: '2026-10-20T09:00:00Z', step: '12. ON HOLD / DELETE' }; o.delLoadedAt = '2026-10-21T07:15:00Z';
      return window.__delInfo('WO-3'); });
    const c = await seqCell(p, 'QA');
    rec('7 ON HOLD: the row stays; step badge PALLETED (= Deliveries ⋯ card and van-row step) + red "⏸ ON HOLD" (card: "⏸ ON HOLD in Cienapps")', !!c && c.badge === 'PALLETED' && r && r.card === 'PALLETED' && r.rowStep === 'PALLETED' && r.hold && /On hold in Cienapps/.test(r.rowTitle) && /⏸ ON HOLD/.test(c.hold), JSON.stringify([r, c && c.t]));
    await p.evaluate(() => { const o = DB.orders.find(x => x.wo === 'WO-3'); delete o.cienHold; delete o.delLoadedAt; });
  }

  P('8 Deliveries status');
  {
    const cases = [
      ['tagged, not booked', o => { o.step = '5. WORK ORDER PROCESSED'; o.delv = true; o.delVeh = ''; o.delDay = ''; delete o.delWk; }, c => /🚚 to plan/.test(c.t) && !/in store/.test(c.t)],
      ['booked', o => { o.delv = true; o.delVeh = 'VOLVO'; o.delDay = 'Fri'; o.delWk = '2026-10-19'; }, (c, x) => c.t.includes('🚚 ' + x.slot) && !/to plan/.test(c.t)],
      ['loaded', o => { o.delLoadedAt = '2026-10-21T07:15:00Z'; o.ldBy = 'Dan'; }, (c, x) => c.dstg && x.card.startsWith(c.dstg.trim()) && /^LOADED \d\d:\d\d$/.test(c.dstg.trim())],
      ['dispatched', o => { o.delDispAt = '2026-10-21T07:40:00Z'; }, (c, x) => c.dstg && x.card.startsWith(c.dstg.trim()) && /^DISPATCHED \d\d:\d\d$/.test(c.dstg.trim())],
      ['built (7), not tagged → in store (on the In store list)', o => { delete o.delLoadedAt; delete o.delDispAt; delete o.ldBy; o.delv = false; o.delVeh = ''; o.delDay = ''; delete o.delWk; o.step = '7. ASSEMBLY COMPLETE'; }, (c, x) => /in store/.test(c.t) && x.inStore],
      ['built (8), on hold → not in store', o => { o.step = '8. PALLETED'; o.cienHold = { at: '2026-10-20T09:00:00Z' }; }, (c, x) => !/in store/.test(c.t) && !x.inStore],
    ];
    for (const [lbl, mut, ok] of cases) {
      await p.evaluate(src => { const o = DB.orders.find(x => x.wo === 'WO-3'); (0, eval)('(' + src + ')')(o); }, mut.toString());
      const x = await p.evaluate(() => { const o = DB.orders.find(x => x.wo === 'WO-3'); const d = window.__delInfo('WO-3') || {}; return { slot: slotLblO(o), card: d.dstg || '', inStore: inStoreJobs().some(j => j.o === o) }; });
      const c = await seqCell(p, 'QA');
      rec('8 ' + lbl + ': ' + (c && c.t), !!c && ok(c, x) && !OLD.test(c.t), JSON.stringify([x, c && c.t]));
    }
    await p.evaluate(() => { const o = DB.orders.find(x => x.wo === 'WO-3'); delete o.cienHold; o.step = '3. In production'; });
  }

  P('9 list chips = board');
  {
    // WO-1 has list L1 → ready; WO-3: no list, due 3 Dec (not late); WO-7 due 28 Oct (late?); WO-9: photo list; WO-4: no list needed
    await p.evaluate(() => {
      const g = w => DB.orders.find(x => x.wo === w);
      g('WO-9').listPhotos = [{ url: 'https://example.invalid/p.jpg', at: '2026-10-20T09:00:00Z', by: 'Op' }];
      g('WO-4').listNA = { at: '2026-10-20T09:00:00Z', by: 'Op', k: 'na' };
      g('WO-7').step = '5. WORK ORDER PROCESSED'; g('WO-7').procAt = '2026-10-01';
      if (typeof lsCacheDrop === 'function') lsCacheDrop();
    });
    const board = await p.evaluate(() => { showTab('b'); const out = {}; ['WO-1', 'WO-2', 'WO-3', 'WO-4', 'WO-7', 'WO-9'].forEach(w => { const sel = document.querySelector('[data-stepsel="' + w + '"]'); const tr = sel && sel.closest('tr, .job-row, [data-wo]'); const n = tr && tr.querySelector('.ls-nochip'); out[w] = tr ? { no: n ? (n.classList.contains('late') ? 'late' : 'nolist') : '', ph: !!tr.querySelector('.ph-chip') } : null; }); return out; });
    for (const [w, id] of [['WO-1', 'QC'], ['WO-2', 'QD'], ['WO-3', 'QA'], ['WO-4', 'QB'], ['WO-7', 'QE'], ['WO-9', 'QG']]) {
      const c = await seqCell(p, id);
      rec('9 ' + w + ': "no list" (late?) and 📷 chips the same as the board (' + JSON.stringify(board[w]) + ')', !!c && !!board[w] && c.no === board[w].no && c.ph === board[w].ph, JSON.stringify([board[w], c && c.t]));
    }
    const c1 = await seqCell(p, 'QC'), c4 = await seqCell(p, 'QB'), c9 = await seqCell(p, 'QG'), c7 = await seqCell(p, 'QE');
    rec('9 WO-1 (list L1): "📋 list ready"', /📋 list ready/.test(c1.t) && !c1.no, c1.t);
    rec('9 WO-4 (marked no list needed): "⊘ no list needed", no "no list" chip', /⊘ no list needed/.test(c4.t) && !c4.no, c4.t);
    rec('9 WO-9 (photo): "📷 photo list", not "⊘ no list needed"', c9.ph && !/no list needed/.test(c9.t), c9.t);
    rec('9 at least one late "no list" chip seen (red) — WO-7 due 28 Oct, processed 1 Oct', c7.no === 'late', c7.t);
    rec('9 lists-must-be-checked OFF: no check chips', !/Waiting for check|✓ Checked/.test(c1.t), c1.t);
    await p.evaluate(() => { DB.listChk = true; const l = lists().find(l => (l.wos || []).includes('WO-1')); if (l) l.checkReq = true; render(); });
    const c1b = await seqCell(p, 'QC');
    const want = await p.evaluate(() => lsCheckChip(lists().find(l => (l.wos || []).includes('WO-1'))));
    rec('9 lists-must-be-checked ON: WO-1 shows the board\'s check chip', !!want && c1b.h.includes(want) && /Waiting for check|Checked/.test(c1b.t), want + ' | ' + c1b.t);
    await p.evaluate(() => { const l = lists().find(l => (l.wos || []).includes('WO-1')); l.checkedAt = '2026-10-20T10:00:00Z'; l.checkedBy = "Seán O'Grady"; render(); });
    const c1c = await seqCell(p, 'QC');
    rec('9 checked list: "✓ Checked · Seán O\'Grady" (as the board chip)', /✓ Checked · Seán O'Grady/.test(c1c.t), c1c.t);
    await p.evaluate(() => { DB.listChk = false; render(); });
    const c1d = await seqCell(p, 'QC');
    rec('9 switch back OFF: check chip gone', !/Checked|Waiting for check/.test(c1d.t), c1d.t);
  }
  rec('no page errors (PC)', !(S.errors || []).length, JSON.stringify(S.errors));
  await t.close();

  P('phone 360 px: long Progress wraps, no sideways scroll');
  {
    const S2 = L.setup(r => { const o = r.orders.find(x => x.wo === 'WO-3'); Object.assign(o, { step: '8. PALLETED', delv: true, delVeh: 'VOLVO', delDay: 'Fri', delWk: '2026-10-19', delLoadedAt: '2026-10-21T07:15:00Z', delDispAt: '2026-10-21T07:40:00Z', cienHold: { at: '2026-10-20T09:00:00Z' }, shipBack: { at: '2026-10-19T09:00:00Z', by: "Pat O'Grady-Fitzwilliam the Third 🏗" }, listPhotos: [{ url: 'https://example.invalid/p.jpg' }], title: 'HOUSE TYPE C WITH A VERY LONG TITLE THAT GOES ON AND ON AND ON — KITCHEN & UTILITY & ROBES' }); });
    for (const role of ['pm', 'office']) {
      const ph = role === 'pm' ? await L.pmDev(browser, S2, 'John Burke', { viewport: { width: 360, height: 740 } }) : await L.offDev(browser, S2, null, { viewport: { width: 360, height: 740 } });
      if (role === 'office') { await ph.page.evaluate(() => seqOpen('P1')); await sleep(400); }
      const m = await ph.page.evaluate(() => { const c = document.querySelector('tr[data-seqr="QA"] .seq-prog'); const r = c.getBoundingClientRect(); const kids = [...c.children].map(k => k.getBoundingClientRect()); return { sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth, right: Math.round(r.right), lines: new Set(kids.map(k => Math.round(k.top))).size, kidsRight: Math.round(Math.max(...kids.map(k => k.right))), t: c.innerText.replace(/\s+/g, ' ') }; });
      rec('phone 360 (' + role + '): Progress (step + ON HOLD + ↩ + DISPATCHED + 📷 …) wraps onto several lines inside the card, no sideways scroll', m.sw <= m.cw + 1 && m.right <= 361 && m.kidsRight <= 361 && m.lines >= 2, JSON.stringify(m));
      await ph.close();
    }
    rec('no page errors (phone)', !(S2.errors || []).length, JSON.stringify(S2.errors));
  }
  await browser.close();
  L.finish();
})().catch(e => { console.error(e); process.exit(1); });
