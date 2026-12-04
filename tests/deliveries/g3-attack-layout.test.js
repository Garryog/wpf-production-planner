// Tester attack on G one-line rows (3 Dec 2026): layout at 1366 / 1920 / 390 / 360 with long text, page never scrolls sideways,
// van grid scrolls inside its own panel, two-column pool reads top to bottom, cut-off text has its full text on hover, phone
// reachability of the row buttons, and every former card action reachable AND working from ⋯ (pool, Later, rebook, van rows).
// Fake Supabase only. Run: node tests/deliveries/g3-attack-layout.test.js
const H = require('../harness');
const res = []; const rec = (n, ok, d) => { res.push(ok); console.log((ok ? 'PASS ' : 'FAIL ') + n + (d ? '  -> ' + String(d).replace(/\s+/g, ' ').slice(0, 700) : '')); };
const W0 = '2026-11-30', S8 = '8. PALLETED';
const LONGC = 'Glenveagh Homes Construction Partnership (Dublin North-East Region) Ltd', LONGT = 'Kitchen + utility + 2 wardrobes + vanity units — HOUSE TYPE B2 (handed) with extra island and larder 😀 O\'Grady spec "rev 4"';
const O = (wo, x) => H.order(Object.assign({ wo, dueDate: '2026-12-02', origDueDate: '2026-12-02', plannedWeek: W0, step: S8, cienStep: S8, delv: true, customer: 'ASPECT', title: 'Kitchen ' + wo, value: 1000, floor: '1', unit: '2' }, x));
const row = () => {
  const orders = [];
  for (let i = 1; i <= 12; i++) orders.push(O('WO-P' + String(i).padStart(2, '0'), { customer: 'CAIRN', title: 'House ' + String(i).padStart(2, '0') }));
  orders.push(O('WO-L1', { customer: LONGC, title: LONGT, floor: 'Ground / Mezzanine level', unit: 'Block C Apt 1204-1206 rear' }));
  orders.push(O('WO-L2', { customer: LONGC, title: LONGT, floor: 'Ground / Mezzanine level', unit: 'Block C Apt 1204-1206 rear', delVeh: 'VOLVO', delDay: 'Tue', delWk: W0 }));
  orders.push(O('WO-L3', { customer: 'Other Co', title: LONGT, delVeh: 'VOLVO', delDay: 'Tue', delWk: W0 }));
  orders.push(O('WO-R1', { delRebook: { at: '2026-11-28T10:00:00Z', by: 'Ann', why: 'Not delivered Wk 48', was: 'VOLVO|Mon|2026-11-23', nd: 48 } }));
  orders.push(O('WO-LT', { dueDate: '2027-03-10', plannedWeek: '' }));
  for (let d = 0; d < 5; d++) for (let v = 0; v < 3; v++) orders.push(O('WO-V' + d + v, { customer: v ? 'ASPECT' : LONGC, title: 'Van job ' + d + v + ' ' + LONGT.slice(0, 40), delVeh: ['VOLVO', 'IVECO', 'ARTIC'][v], delDay: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'][d], delWk: W0 }));
  return { id: 'main', nid: 9, settings: {}, orders };
};
(async () => {
  const browser = await H.chromium.launch();
  for (const [nm, vp, touch] of [['1366', { width: 1366, height: 900 }], ['1920', { width: 1920, height: 1000 }], ['390', { width: 390, height: 844 }, true], ['360', { width: 360, height: 760 }, true]]) {
    const t = await H.open({ browser, now: '2026-12-02T07:00:00Z', row: row(), viewport: vp }); const p = t.page;
    const m = await p.evaluate(async () => {
      const meas = () => [...document.querySelectorAll('#dpool .dchip, .del-grid .dchip')].map(c => { const r = c.getBoundingClientRect(); return { wo: c.dataset.dw, h: Math.round(r.height), w: Math.round(r.width) }; });
      showTab('d'); delTab = '0'; render(); await new Promise(r => setTimeout(r, 200));
      const se = document.scrollingElement; window.scrollTo(0, 0);
      const pageSide = se.scrollWidth - se.clientWidth, vw0 = se.clientWidth;
      const offs = pageSide > 0 ? [...document.querySelectorAll('body *')].filter(e => { const r = e.getBoundingClientRect(); if (r.right <= vw0 + 0.5 || !r.width) return false; let q = e.parentElement; while (q && q !== document.body) { if (/(auto|scroll|hidden|clip)/.test(getComputedStyle(q).overflowX)) return false; q = q.parentElement; } return true; }).map(e => e.tagName + '.' + e.className + ' r=' + Math.round(e.getBoundingClientRect().right) + ' "' + (e.textContent || '').trim().slice(0, 50) + '"').slice(0, 5) : [];
      const a = meas();
      // every text cell cut short must carry its full text on hover
      const cut = [...document.querySelectorAll('#dpool .dchip span, .del-grid .dchip span, .del-grid .dchip b, .dcell-cust')].filter(s => s.scrollWidth > s.clientWidth + 1 && s.clientWidth > 0).map(s => ({ cls: s.className, txt: s.textContent.trim(), tip: (s.title || (s.closest('[title]') || {}).title || '') }));
      const badCut = cut.filter(c => !c.tip.includes(c.txt.replace(/…$/, '').replace(/^(U|F) /, '')));
      // van grid scrolls inside its own box?
      const g = document.querySelector('.del-grid'); let box = g.parentElement; while (box && box !== document.body && !/(auto|scroll)/.test(getComputedStyle(box).overflowX)) box = box.parentElement;
      const gridBox = box && box !== document.body ? { sw: box.scrollWidth, cw: box.clientWidth, cls: box.className } : null;
      // pool box on a phone
      const pool = document.getElementById('dpool'), pr = pool.getBoundingClientRect();
      // the status and ⋯ buttons of the first pool row: on screen without scrolling the pool sideways?
      const r1 = document.querySelector('#dpool .dchip.drow'), dd = r1.querySelector('[data-dd]').getBoundingClientRect(), more = r1.querySelector('[data-dcard]').getBoundingClientRect();
      // two columns: DOM order vs reading order inside the CAIRN group
      const cg = [...document.querySelectorAll('#dpool .dchip')].filter(c => /^WO-P/.test(c.dataset.dw));
      const pos = cg.map(c => { const r = c.getBoundingClientRect(); return { wo: c.dataset.dw, x: Math.round(r.left), y: Math.round(r.top) }; });
      const cols = [...new Set(pos.map(q => q.x))].sort((a, b) => a - b);
      const colMajor = pos.slice().sort((a, b) => a.x - b.x || a.y - b.y).map(q => q.wo).join() === cg.map(c => c.dataset.dw).join();
      delTab = 'later'; render(); await new Promise(r => setTimeout(r, 120)); const b = meas(); const pageSideLater = se.scrollWidth - se.clientWidth; delTab = '0'; render();
      return { offs, pageSide, pageSideLater, rows: a.concat(b), badCut, nCut: cut.length, gridBox, pool: { l: Math.round(pr.left), r: Math.round(pr.right) }, dd: Math.round(dd.right), more: Math.round(more.right), vw: innerWidth, cols: cols.length, colMajor, pos: pos.slice(0, 4) };
    });
    const tall = m.rows.filter(x => x.h > 36);
    rec(nm + ': every row one line (≤ 36 px) with long customer / title / floor / unit', m.rows.length >= 20 && !tall.length, JSON.stringify(tall.length ? tall : m.rows.length));
    rec(nm + ': the page itself never scrolls sideways (To plan + Later) [Low, same on main: the MISSED panel "Give reason" row]', m.pageSide <= 0 && m.pageSideLater <= 0, m.pageSide + ' / ' + m.pageSideLater + ' ' + JSON.stringify(m.offs));
    rec(nm + ': van grid wider than its panel scrolls inside the panel', !!m.gridBox && m.gridBox.sw >= m.gridBox.cw, JSON.stringify(m.gridBox));
    rec(nm + ': every text cut short on a row has the full text in its hover', !m.badCut.length, JSON.stringify(m.badCut.slice(0, 4)) + ' of ' + m.nCut);
    if (nm === '1920') rec('1920: two-column pool reads top to bottom (column 1 first, then column 2)', m.cols >= 2 && m.colMajor, JSON.stringify({ cols: m.cols, pos: m.pos }));
    if (touch) rec(nm + ' [Medium, decide — by design in the plan]: status button and ⋯ of a pool row are on a phone screen without scrolling the pool sideways', m.dd <= m.vw && m.more <= m.vw, JSON.stringify({ statusRight: m.dd, moreRight: m.more, vw: m.vw }));
    rec(nm + ': no page errors', !(t.server.errors || []).length, (t.server.errors || []).join(' | '));
    await t.close();
  }
  // ---------- ⋯ reaches every former action AND each one works
  const t = await H.open({ browser, now: '2026-12-02T07:00:00Z', row: row() }); const p = t.page;
  const a = await p.evaluate(async () => {
    window.confirm = () => true; const sl = ms => new Promise(r => setTimeout(r, ms));
    showTab('d'); delTab = '0'; render(); await sl(120);
    const open = async (wo, tab) => { if (tab) { delTab = tab; render(); await sl(80); } const b = document.querySelector('.dchip[data-dw="' + wo + '"] [data-dcard]'); if (!b) return null; b.click(); await sl(80); return document.getElementById('dcard-dlg'); };
    const out = {};
    // rebook row: ⋯ window shows the rebook mark
    let dl = await open('WO-R1'); out.rebook = dl ? { mark: /not delivered Wk 48.*rebook/.test(dl.innerText), x: !!dl.querySelector('[data-dx]') } : null; dl && dl.remove();
    out.rebookTip = (document.querySelector('.dchip[data-dw="WO-R1"]') || {}).title || '';
    // Later row: → Wk works
    dl = await open('WO-LT', 'later'); out.later = dl ? { wk: !!dl.querySelector('[data-wknext]'), pick: !!dl.querySelector('[data-wkpick]') } : null;
    if (dl) { const b = dl.querySelector('[data-duedlg]'); if (b) { b.click(); await sl(150); } out.laterDue = { btn: !!b, opened: document.querySelectorAll('.pod-ovl').length > 1 || !!document.querySelector('.dm-dlg, #dm-dlg, .due-dlg') }; }
    document.querySelectorAll('.pod-ovl').forEach(x => x.remove()); delTab = '0'; render(); await sl(60);
    // pool row: ⓘ opens readiness; → Wk moves the week (asks why)
    dl = await open('WO-P01'); const i = dl.querySelector('[data-dinfo]'); if (i) { i.click(); await sl(120); } out.info = { btn: !!i, opened: document.querySelectorAll('.pod-ovl').length > 1 };
    document.querySelectorAll('.pod-ovl').forEach(x => x.remove());
    // × take off board from the ⋯ window
    dl = await open('WO-P02'); const x = dl.querySelector('[data-dx]'); x.click(); await sl(200);
    if (document.querySelector('#pick-other')) { document.querySelector('#pick-other').value = 'Bob'; document.querySelector('#pick-ok').click(); await sl(100); }
    out.takeAsk = !!document.getElementById('tob-ov');
    document.querySelectorAll('.pod-ovl').forEach(x => x.remove()); render(); await sl(60);
    // van row: return to pool from ⋯
    dl = await open('WO-V00'); const rx = dl.querySelector('[data-dx]'); rx.click(); await sl(250);
    if (document.querySelector('#pick-other')) { document.querySelector('#pick-other').value = 'Bob'; document.querySelector('#pick-ok').click(); await sl(100); }
    const v = DB.orders.find(o => o.wo === 'WO-V00'); out.ret = { veh: v.delVeh, day: v.delDay, asks: [...document.querySelectorAll('.pod-ovl')].map(o => o.id || o.className).filter(x => x !== 'pod-ovl dcard-dlg' && x !== 'dcard-dlg') };
    document.querySelectorAll('.pod-ovl').forEach(x => x.remove()); render(); await sl(60);
    // site chip on a van row ⋯
    dl = await open('WO-V11'); out.site = dl ? !!dl.querySelector('[data-siteok]') : null; dl && dl.remove();
    // proof photo button still on the cell (not the card)
    out.pod = !!document.querySelector('.dcell [data-cdisp]');
    // group "click to select all"
    const gh = [...document.querySelectorAll('#dpool .dgrp-h')].find(h => /CAIRN/.test(h.textContent)); gh.click(); await sl(80); out.grpSel = delSel.size; delSel.clear(); render(); await sl(60);
    // filter box
    const f = document.querySelector('#dsrch, .del-pool input[type=search], input[placeholder*="ilter"], input[placeholder*="earch"]');
    if (f) { f.value = 'House 03'; f.dispatchEvent(new Event('input', { bubbles: true })); await sl(250); out.filt = [...document.querySelectorAll('#dpool .dchip')].filter(c => c.offsetParent !== null).map(c => c.dataset.dw); f.value = ''; f.dispatchEvent(new Event('input', { bubbles: true })); await sl(150); } else out.filt = null;
    // drag a row onto a van cell
    const c = document.querySelector('#dpool .dchip[data-dw="WO-P05"]'), cell = document.querySelector('[data-cell="IVECO|Fri|2026-11-30"]');
    const dt = new DataTransfer(); c.dispatchEvent(new DragEvent('dragstart', { dataTransfer: dt, bubbles: true })); cell.dispatchEvent(new DragEvent('dragover', { dataTransfer: dt, bubbles: true, cancelable: true })); cell.dispatchEvent(new DragEvent('drop', { dataTransfer: dt, bubbles: true, cancelable: true })); c.dispatchEvent(new DragEvent('dragend', { bubbles: true })); await sl(300);
    const p5 = DB.orders.find(o => o.wo === 'WO-P05'); out.drag = p5.delVeh + '|' + p5.delDay;
    // tick several + ⤵ Place
    delSel.clear(); document.querySelector('#dpool .dchip[data-dw="WO-P06"] .dtick').click(); await sl(40); document.querySelector('#dpool .dchip[data-dw="WO-P07"] .dtick').click(); await sl(60);
    const pl = document.querySelector('[data-place="CRAFTER|Thu|2026-11-30"]'); pl && pl.click(); await sl(300);
    out.place = ['WO-P06', 'WO-P07'].map(w => { const o = DB.orders.find(x => x.wo === w); return o.delVeh + '|' + o.delDay; });
    return out;
  });
  rec('⋯ rebook row: rebook mark in the window and the row hover', a.rebook && a.rebook.mark && /rebook/.test(a.rebookTip), JSON.stringify(a.rebook) + ' ' + a.rebookTip.slice(0, 120));
  rec('⋯ Later row: → Wk / Move to week… present', a.later && a.later.wk && a.later.pick, JSON.stringify(a.later));
  rec('⋯ Later row: the date-options ⋯ button opens its window', a.laterDue && a.laterDue.btn && a.laterDue.opened, JSON.stringify(a.laterDue));
  rec('⋯ pool row: ⓘ opens readiness', a.info.btn && a.info.opened, JSON.stringify(a.info));
  rec('⋯ pool row: × Take off board asks why', a.takeAsk);
  rec('⋯ van row: × Return to pool starts the return (books it off, or asks who / why first)', (a.ret.veh === '' && a.ret.day === '') || a.ret.asks.length > 0, JSON.stringify(a.ret));
  rec('⋯ van row: site chip present', a.site === true, String(a.site));
  rec('cell buttons (Dispatch van) still on the cell', a.pod);
  rec('group heading "click to select all" ticks the group', a.grpSel >= 12, String(a.grpSel));
  rec('filter box narrows the rows', Array.isArray(a.filt) && a.filt.length >= 1 && a.filt.every(w => w === 'WO-P03'), JSON.stringify(a.filt));
  rec('drag a row onto a van day books it', a.drag === 'IVECO|Fri', a.drag);
  rec('tick two rows + ⤵ Place books both', a.place.every(x => x === 'CRAFTER|Thu'), JSON.stringify(a.place));
  rec('no page errors', !(t.server.errors || []).length, (t.server.errors || []).join(' | '));
  await t.close(); await browser.close();
  const f = res.filter(x => !x).length; console.log((f ? 'FAILED ' : 'ALL PASS ') + (res.length - f) + '/' + res.length); process.exit(f ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
