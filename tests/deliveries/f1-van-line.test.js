// F (Garry 30 Nov 2026: "when the work orders are placed on the vehicle we need to really condense the card: location, customer and
// title is all that is needed. keep to one line if possible"). A card in a van cell is a compact line: tick · Unit / Floor ·
// Customer · Title · one ⚠ (reasons in its hover text) · status button · ⋯ (the full card in a window). Customer once at the top
// of a cell when every job in it is for that customer. WO number only in the hover text and the ⋯ window. Pool cards unchanged.
// Select, drag, ⤵ Place, the status menu, Dispatch van keep working. Fake Supabase only.
// Run: node tests/deliveries/f1-van-line.test.js
const H = require('../harness');
const res = []; const rec = (n, ok, d) => { res.push(ok); console.log((ok ? 'PASS ' : 'FAIL ') + n + (d ? '  -> ' + String(d).replace(/\s+/g, ' ').slice(0, 600) : '')); };
const W0 = '2026-11-30';
const O = (wo, x) => H.order(Object.assign({ wo, dueDate: '2026-12-02', origDueDate: '2026-12-02', plannedWeek: W0, step: '8. PALLETED', delv: true, customer: 'ASPECT', title: 'Kitchen ' + wo, value: 1000, floor: '1', unit: '12' }, x));
(async () => {
  const browser = await H.chromium.launch();
  const row = { id: 'main', nid: 9, settings: { delx: [{ wo: 'JOB-M1', title: 'Spare doors', customer: 'Cairn', value: 50, manual: true, delVeh: 'IVECO', delDay: 'Wed', delWk: W0, delDone: false }] }, orders: [
    O('WO-4001-1', { delVeh: 'VOLVO', delDay: 'Tue', delWk: W0 }),
    O('WO-4002-1', { delVeh: 'VOLVO', delDay: 'Tue', delWk: W0, unit: '14', floor: 'GF', title: 'Wardrobes' }),
    O('WO-4003-1', { delVeh: 'ARTIC', delDay: 'Thu', delWk: W0, customer: 'Cairn <b>Homes</b>', title: '<img src=x onerror="window.__x=1">Doors' }),
    O('WO-4004-1', { delVeh: 'ARTIC', delDay: 'Thu', delWk: W0, customer: 'Glenveagh' }), // (Garry 4 Dec: a shipped job never shows — this one is not shipped, so the cell has two customers)
    O('WO-4006-1', { delVeh: 'ARTIC', delDay: 'Thu', delWk: W0, customer: 'Glenveagh', step: '9. JOB SHIPPED', shippedAt: '2026-12-01T10:00:00Z' }), // shipped, booked this week → not shown
    O('WO-4005-1', {}),
  ] };
  const t = await H.open({ browser, now: '2026-12-02T10:00:00Z', row }); const p = t.page;
  const r1 = await p.evaluate(async () => {
    showTab('d'); delTab = '0'; render(); await new Promise(r => setTimeout(r, 150));
    const cell = k => document.querySelector('.del-grid [data-cell="' + k + '"]');
    const card = w => document.querySelector('.del-grid .dchip[data-dw="' + w + '"]');
    const c1 = card('WO-4001-1'), c3 = card('WO-4003-1'), c4 = card('WO-4004-1'), m1 = card('JOB-M1');
    const out = {
      v1: c1 && { cls: c1.className, drag: c1.getAttribute('draggable'), txt: c1.innerText.replace(/\s+/g, ' '), title: c1.title, un: (c1.querySelector('.fu-un') || {}).title, fl: (c1.querySelector('.fu-fl') || {}).title, unT: (c1.querySelector('.fu-un') || {}).textContent, flT: (c1.querySelector('.fu-fl') || {}).textContent, cust: !!c1.querySelector('.dv-c'), warn: (c1.querySelector('.dv-more.warn') || {}).title || '', tip: c1.title, dd: !!c1.querySelector('[data-dd="WO-4001-1"]'), more: !!c1.querySelector('[data-dcard="WO-4001-1"]'), dx: !!c1.querySelector('[data-dx]') },
      head1: (cell('VOLVO|Tue|' + '2026-11-30').querySelector('.dcell-cust') || {}).textContent || '',
      head3: !!cell('ARTIC|Thu|2026-11-30').querySelector('.dcell-cust'),
      c3cust: c3 && c3.querySelector('.dv-c') && c3.querySelector('.dv-c').innerHTML, c3t: c3 && c3.querySelector('.dv-t').innerHTML, x: window.__x || 0,
      c6: !!document.querySelector('.dchip[data-dw="WO-4006-1"]'), c4cust: c4 && (c4.querySelector('.dv-c') || {}).textContent,
      m1: m1 && { ref: (m1.querySelector('.dv-ref') || {}).textContent, fu: m1.querySelectorAll('.dvfu').length, t: m1.querySelector('.dv-t').textContent, cls: m1.className },
      pool: (c => c && { row: c.classList.contains('drow'), cust: (c.querySelector('.dr-c') || {}).textContent, grp: (c.closest('.dgrp').querySelector('.dgrp-n') || {}).textContent, v: c.classList.contains('dchip-v'), wo: /WO-4005-1/.test(c.innerText.replace('Kitchen WO-4005-1', '')), tip: /^WO-4005-1 · /.test(c.title) })(document.querySelector('#dpool .dchip[data-dw="WO-4005-1"]')),
    };
    return out;
  });
  rec('van card: one-line class, still a draggable .dchip with data-dw', r1.v1 && /\bdchip\b/.test(r1.v1.cls) && /dchip-v/.test(r1.v1.cls) && r1.v1.drag === 'true', JSON.stringify(r1.v1));
  // re-pointed (G, 3 Dec): van line badges are short "U 12" / "F 1" (full words in their hover text); the ⚠ dot became a red ⋯ (no-list is
  // on the line's list mark, so it no longer turns ⋯ red); 📦 shows on the status button; pool cards are one-line rows too
  rec('van card: Unit and Floor as separate labelled badges, title shown', r1.v1.un === 'Unit 12' && r1.v1.fl === 'Floor 1' && r1.v1.unT === 'U 12' && r1.v1.flT === 'F 1' && /Kitchen WO-4001-1/.test(r1.v1.txt), r1.v1.txt);
  rec('van card: WO number not on the line (title text aside), but in the hover text', !/WO-4001-1\b(?! )/.test(r1.v1.txt.replace('Kitchen WO-4001-1', '')) && /^WO-4001-1 · /.test(r1.v1.title), r1.v1.title);
  rec('van card: status button, ⋯, no × on the line', r1.v1.dd && r1.v1.more && !r1.v1.dx);
  rec('red ⋯ with the reason in its hover text (site not confirmed); no list is in the row hover text and the list mark', /Site not confirmed/.test(r1.v1.warn) && /No cutting list yet/.test(r1.v1.tip) && /✕/.test(r1.v1.txt), r1.v1.warn);
  rec('cell with one customer: heading at the top, not on the cards', r1.head1 === 'ASPECT' && r1.v1.cust === false, r1.head1);
  rec('cell with two customers: no heading, customer on each card', r1.head3 === false && r1.c4cust === 'Glenveagh', r1.c4cust);
  rec('customer and title are escaped', r1.c3cust === 'Cairn &lt;b&gt;Homes&lt;/b&gt;' && /&lt;img/.test(r1.c3t) && !/<img/.test(r1.c3t) && r1.x === 0, r1.c3cust + ' | ' + r1.c3t);
  rec('shipped job booked on a van this week: not shown at all (Garry 4 Dec — shipped jobs never show on Deliveries)', r1.c6 === false);
  rec('hand job: its reference + title, no floor / unit badges', r1.m1 && r1.m1.ref === 'JOB-M1' && r1.m1.fu === 0 && r1.m1.t === 'Spare doors' && /manual/.test(r1.m1.cls), JSON.stringify(r1.m1));
  rec('pool card: a one-line row (G) in its customer group (heading = customer, no column), WO on the line (Garry 4 Dec) and in the hover text', r1.pool && r1.pool.row && r1.pool.cust === undefined && r1.pool.grp === 'ASPECT' && !r1.pool.v && r1.pool.wo && r1.pool.tip, JSON.stringify(r1.pool));

  // select by clicking the line; ⤵ Place still offered; drag picks it up
  const r2 = await p.evaluate(async () => {
    const card = w => document.querySelector('.del-grid .dchip[data-dw="' + w + '"]');
    card('WO-4001-1').querySelector('.dv-t').click(); await new Promise(r => setTimeout(r, 60));
    const out = { sel: delSel.has('WO-4001-1'), selCls: card('WO-4001-1').classList.contains('sel'), tick: card('WO-4001-1').querySelector('.dtick').textContent, place: document.querySelectorAll('[data-place]').length };
    const c = card('WO-4001-1'); c.dispatchEvent(new DragEvent('dragstart', { dataTransfer: new DataTransfer(), bubbles: true }));
    out.drag = JSON.stringify(delDragList); c.dispatchEvent(new DragEvent('dragend', { bubbles: true }));
    card('WO-4001-1').querySelector('.dtick').click(); await new Promise(r => setTimeout(r, 60)); out.unsel = !delSel.has('WO-4001-1');
    return out;
  });
  rec('tap the line → selected (☑, sel class); ⤵ Place shown in the cells', r2.sel && r2.selCls && r2.tick === '☑' && r2.place > 0, JSON.stringify(r2));
  rec('drag picks up the ticked job', r2.drag === '["WO-4001-1"]', r2.drag);
  rec('tap the tick again → unselected', r2.unsel);

  // status button → the same menu; LOADED stamps and shows L
  const r3 = await p.evaluate(async () => {
    document.querySelector('.del-grid .dchip[data-dw="WO-4002-1"] [data-dd]').click(); await new Promise(r => setTimeout(r, 60));
    const ov = [...document.querySelectorAll('.pod-ovl')].pop(); const txt = ov.innerText;
    ov.querySelector('[data-st="load"]').click(); await new Promise(r => setTimeout(r, 100));
    const o = DB.orders.find(x => x.wo === 'WO-4002-1');
    return { txt: txt.replace(/\s+/g, ' ').slice(0, 200), ld: !!o.delLoadedAt, btn: document.querySelector('.del-grid .dchip[data-dw="WO-4002-1"] [data-dd]').textContent, cls: document.querySelector('.del-grid .dchip[data-dw="WO-4002-1"]').className };
  });
  rec('status button opens the status menu (Mark LOADED …)', /WO-4002-1/.test(r3.txt) && /Mark LOADED/.test(r3.txt), r3.txt);
  rec('Mark LOADED → stamped, the button shows L, card coloured loaded', r3.ld && r3.btn === 'L' && /loadd/.test(r3.cls), JSON.stringify(r3));

  // ⋯ → the full card window; × there = Return to pool (placeJobs); a change on the page redraws it
  const r4 = await p.evaluate(async () => {
    document.querySelector('.del-grid .dchip[data-dw="WO-4001-1"] [data-dcard]').click(); await new Promise(r => setTimeout(r, 60));
    const dl = document.getElementById('dcard-dlg'); const out = { open: !!dl };
    if (!dl) return out;
    out.txt = dl.innerText.replace(/\s+/g, ' ');
    out.parts = { wo: /WO-4001-1/.test(out.txt), step: !!dl.querySelector('.stp-b'), info: !!dl.querySelector('[data-dinfo]'), list: /NO LIST YET/.test(out.txt), due: !!dl.querySelector('.dchip-dates'), dx: (dl.querySelector('[data-dx]') || {}).title, dw: dl.querySelector('.dchip').hasAttribute('data-dw') };
    out.selBefore = delSel.has('WO-4001-1');
    const pj = window.placeJobs; window.placeJobs = (...a) => { window.__pj = a.map(x => Array.isArray(x) ? x.map(o => o.wo) : x); };
    dl.querySelector('[data-dx]').click(); window.placeJobs = pj; out.pj = window.__pj;
    // status from the window → the window redraws with the stage line
    dl.querySelector('[data-dd]').click(); await new Promise(r => setTimeout(r, 60));
    [...document.querySelectorAll('.pod-ovl')].pop().querySelector('[data-st="load"]').click(); await new Promise(r => setTimeout(r, 120));
    const dl2 = document.getElementById('dcard-dlg'); out.after = dl2 ? dl2.innerText.replace(/\s+/g, ' ') : '';
    dl2 && dl2.querySelector('#dcard-x').click(); out.closed = !document.getElementById('dcard-dlg');
    return out;
  });
  rec('⋯ opens the full card: WO + step, ⓘ, list badge, due date, × Return to pool', r4.open && r4.parts.wo && r4.parts.step && r4.parts.info && r4.parts.list && r4.parts.due && r4.parts.dx === 'Return to pool' && !r4.parts.dw, JSON.stringify(r4.parts));
  rec('× in the window = Return to pool (placeJobs with no van / day)', JSON.stringify(r4.pj) === JSON.stringify([['WO-4001-1'], '', '']), JSON.stringify(r4.pj));
  rec('status changed from the window → the window redraws (LOADED); Close closes it', /LOADED/.test(r4.after) && r4.closed, r4.after.slice(0, 200));

  // Dispatch van still on the cell; driver run / run sheet still use the full job details
  const r5 = await p.evaluate(async () => ({ disp: !!document.querySelector('[data-cdisp^="VOLVO|Tue"]'), drv: !!document.querySelector('[data-ddrv^="VOLVO|"]') }));
  rec('🚚→ Dispatch van and the driver picker are still on the cell', r5.disp && r5.drv, JSON.stringify(r5));
  const errs = t.server.errors || [];
  rec('no page errors', errs.length === 0, errs.join(' | '));
  await t.close(); await browser.close();
  const f = res.filter(x => !x).length; console.log((f ? 'FAILED ' : 'ALL PASS ') + (res.length - f) + '/' + res.length); process.exit(f ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
