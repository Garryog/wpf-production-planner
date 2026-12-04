// d19-1 (Garry 19 Nov): every Deliveries card shows the customer / project as a bold navy band at the TOP — in the pool,
// the van cells and Later (pool cards used to leave it out). The step badge stays. Fake Supabase only.
// Run: node tests/deliveries/d19-1-customer-band.test.js
const H = require('../harness');
const res = []; const rec = (n, ok, d) => { res.push(ok); console.log((ok ? 'PASS ' : 'FAIL ') + n + (d ? '  -> ' + String(d).replace(/\s+/g, ' ').slice(0, 400) : '')); };
const O = (wo, x) => H.order(Object.assign({ wo, dueDate: '2026-11-20', origDueDate: '2026-11-20', plannedWeek: '2026-11-16', step: '8. PALLETED', delv: true, customer: 'ASPECT HOMES', title: 'House ' + wo, value: 1000 }, x));
(async () => {
  const browser = await H.chromium.launch();
  const row = { id: 'main', nid: 9, settings: { delx: [{ wo: 'JOB-M1', title: 'Spare doors', customer: '', value: 50, manual: true, delVeh: '', delDay: '', delDone: false }] }, orders: [
    O('WO-P1', { customer: 'Kildare <b>Homes</b>' }), O('WO-B1', { customer: 'Cairn Homes', delVeh: 'IVECO', delDay: 'Tue', delWk: '2026-11-16' }),
    O('WO-L1', { customer: 'Glenveagh', dueDate: '2027-01-20', origDueDate: '2027-01-20', plannedWeek: '2027-01-18' })] };
  for (const vw of [{ width: 1400, height: 900 }, { width: 360, height: 740 }]) {
    const t = await H.open({ browser, now: '2026-11-17T10:00:00Z', row, viewport: vw }); const p = t.page;
    const R = await p.evaluate(async () => {
      const W = ms => new Promise(r => setTimeout(r, ms)); showTab('d'); await W(200);
      const card = wo => { const c = document.querySelector('.dchip[data-dw="' + wo + '"]'); if (!c) return null; const b = c.firstElementChild, cs = b && getComputedStyle(b);
        return { first: b && b.className, txt: b && (b.querySelector('.dchip-cn') || {}).textContent, tick: !!(b && b.querySelector('.dtick')), fs: cs && cs.fontSize, fw: cs && cs.fontWeight, bg: cs && cs.backgroundColor, step: !!c.querySelector('.stp-b'), inCard: b ? b.getBoundingClientRect().right <= c.getBoundingClientRect().right + 1 : false, html: b && (b.querySelector('.dchip-cn') || {}).innerHTML }; };
      // re-pointed (G, 3 Dec — Garry: one line per work order): pool / Later rows show the customer as their first column (bold navy text)
      const col = wo => { const c = document.querySelector('.dchip.drow[data-dw="' + wo + '"]'); if (!c) return null; const b = c.querySelector('.dr-c'), cs = b && getComputedStyle(b);
        return { first: [...c.children].map(k => k.className)[2], wo: [...c.children].map(k => k.className)[1], /*Garry 4 Dec: the WO number comes first, then the customer*/ txt: b && b.textContent, html: b && b.innerHTML, fw: cs && cs.fontWeight, col: cs && cs.color, step: !!c.querySelector('.stp-b'), inCard: b ? b.getBoundingClientRect().right <= c.getBoundingClientRect().right + 1 : false, h: Math.round(c.getBoundingClientRect().height) }; };
      // …and inside a customer group (To plan) the group heading is the customer, so the row leaves the column out
      const grp = wo => { const c = document.querySelector('.dchip.drow[data-dw="' + wo + '"]'); if (!c) return null; const h = c.closest('.dgrp').querySelector('.dgrp-n'), hs = getComputedStyle(c.closest('.dgrp').querySelector('.dgrp-h'));
        return { txt: h.textContent, html: h.innerHTML, fw: hs.fontWeight, noCol: !c.querySelector('.dr-c'), step: !!c.querySelector('.stp-b'), h: Math.round(c.getBoundingClientRect().height) }; };
      const out = { p1: grp('WO-P1'), b1: card('WO-B1'), m1: grp('JOB-M1') };
      // F (1 Dec): a van card is one line; a one-customer cell shows the customer ONCE at its top (.dcell-cust); the full card
      // (customer band + step badge) is in the ⋯ window (delCardDlg = dchip(o))
      { const c = document.querySelector('.del-grid .dchip[data-dw="WO-B1"]'), h = c && c.closest('td').querySelector('.dcell-cust'), hs = h && getComputedStyle(h);
        out.b1v = { line: !!(c && c.classList.contains('dchip-v')), head: h && h.textContent, hfw: hs && hs.fontWeight, hbg: hs && hs.backgroundColor, headFirst: !!(h && c.closest('td').querySelector('.dcell-cust,.dchip') === h), custOnLine: !!(c && c.querySelector('.dv-c')), stepOnLine: !!(c && c.querySelector('.stp-b')) };
        c.querySelector('.dv-more').click(); await W(120); const d = document.getElementById('dcard-dlg'), fc = d && d.querySelector('.dchip'), b = fc && fc.firstElementChild;
        out.b1full = { first: b && b.className, txt: b && (b.querySelector('.dchip-cn') || {}).textContent, step: !!(fc && fc.querySelector('.stp-b')), inCard: !!(b && b.getBoundingClientRect().right <= fc.getBoundingClientRect().right + 1) }; if (d) d.remove(); }
      delTab = 'later'; render(); await W(100); out.l1 = col('WO-L1'); out.docW = document.documentElement.scrollWidth;
      return out;
    });
    const tag = ' (' + vw.width + ' px)';
    const band = (c, txt) => c && /dr-c/.test(c.first) && /dr-w/.test(c.wo) && c.txt === txt && +c.fw >= 700 && c.col === 'rgb(20, 51, 92)' && c.inCard && c.h <= 36;
    rec('pool row in its customer group: the heading is the customer (bold), the row one line without the column' + tag, R.p1 && R.p1.txt === 'Kildare <b>Homes</b>' && +R.p1.fw >= 700 && R.p1.noCol && R.p1.h <= 36, JSON.stringify(R.p1));
    rec('pool card: a customer name with HTML shows as text (escaped)' + tag, R.p1 && !/<b>/.test(R.p1.html), R.p1 && R.p1.html);
    // re-pointed (F, 1 Dec): the van card is one line — customer once at the top of its one-customer cell, bold on navy; the band is in the ⋯ full card
    rec('van cell: customer once at the top of the cell (bold, navy), not repeated on the one-line card' + tag, R.b1v.line && R.b1v.head === 'Cairn Homes' && +R.b1v.hfw >= 700 && R.b1v.hbg === 'rgb(20, 51, 92)' && R.b1v.headFirst && !R.b1v.custOnLine, JSON.stringify(R.b1v));
    rec('van card ⋯ full card: customer band on top' + tag, R.b1full && /dchip-c/.test(R.b1full.first) && R.b1full.txt === 'Cairn Homes' && R.b1full.inCard, JSON.stringify(R.b1full));
    rec('Later row: WO, then the customer, after the tick' + tag, band(R.l1, 'Glenveagh'), JSON.stringify(R.l1));
    rec('step badge on the pool / Later rows, on the van line (short, G) and on the ⋯ full card' + tag, R.p1 && R.p1.step && R.b1full.step && R.b1v.stepOnLine && R.l1.step, JSON.stringify([R.p1 && R.p1.step, R.b1full && R.b1full.step, R.b1v.stepOnLine]));
    rec('manual job with no customer: in the "(no customer)" group' + tag, R.m1 && R.m1.txt === '(no customer)' && R.m1.noCol, JSON.stringify(R.m1));
    if (vw.width === 360) rec('phone: no sideways scroll', R.docW <= 362, R.docW);
    rec('no page errors' + tag, !(t.server.errors || []).length, (t.server.errors || []).join(' | '));
    await t.close();
  }
  await browser.close();
  console.log(res.every(Boolean) ? 'ALL PASS' : 'SOME FAILED');
})();
