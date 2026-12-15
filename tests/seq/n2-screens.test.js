// Tester round 1 (8 Dec) — the SAME number for the same WO on every screen (board, Deliveries, lists, saw, stores, driver, floor, PM),
// pills never stale after an action, never in Excel exports / search, escaped hover text, Deliveries To plan sort + selection.
// Fake Supabase only. Run: node tests/seq/n2-screens.test.js   (N2_DUMP=file writes the exports for a cell-for-cell compare)
const fs = require('fs');
const X = require('./nlib.js');
const { H, D, rec, sleep } = X;
const XSS = '<img src=x onerror="window.__xss=(window.__xss||0)+1">';
function data() {
  const r = X.v2Row(); const o = (wo, f) => r.orders.push(H.order(Object.assign({ wo, customer: 'Aderrig Homes', floor: 'T1', unit: wo.slice(3), title: 'HOUSE ' + wo, dueDate: '2026-11-20', origDueDate: '2026-11-20', plannedWeek: '' }, f)));
  const tag = (wo, f) => Object.assign(r.orders.find(x => x.wo === wo), { delv: true }, f || {});
  tag('WO-3', { dueDate: '2026-10-23' }); tag('WO-2', { dueDate: '2026-10-30' });
  o('WO-7', { delv: true, delVeh: 'VOLVO', delDay: 'Wed', delWk: '2026-10-19' });
  o('WO-8', { delv: true, dueDate: '2026-10-22' }); o('WO-10', { delv: true, dueDate: '2026-10-24' });
  o('WO-11', { customer: 'Lucan Homes', delv: true, dueDate: '2026-10-22' }); o('WO-13', { pid: 'P3', delv: true, dueDate: '2026-10-22' }); o('WO-14', { pid: 'P3', delv: true, dueDate: '2026-10-21' });
  o('WO-15', { delv: true, cienHold: true, dueDate: '2026-10-22' }); o('WO-16', { customer: 'Nobody Ltd', delv: true, dueDate: '2026-10-22' });
  o('WO-BI-12345-120', { delv: true, title: 'BOUGHT IN ' + XSS, dueDate: '2026-10-21' });
  return r;
}
function server() {
  const S = X.makeServer(data());
  D.insert(S.db, 'projects', { id: 'P3', name: 'Aderrig Phase 2 ' + XSS, customer: '', cien_names: [] });
  ['WO-4', 'WO-2', null, 'WO-5', 'WO-1'].forEach((w, i) => X.seqRow(S, 'Q' + i, 'P1', w ? { wo: w, state: 'matched', pos: i + 1 } : { state: 'waiting', pos: i + 1, name: 'WAIT', req_date: '2026-12-01' }));
  return S;
}
// every pill on the page with the WO it sits after, checked against a freshly worked-out number
const pills = p => p.evaluate(() => {
  const out = [];
  document.querySelectorAll('.seq-no').forEach(el => {
    let n = el.previousSibling; if (!n && el.parentElement && el.parentElement.id === 'me-hsq') n = el.parentElement.previousSibling;
    const wo = String(n ? n.textContent : '').replace(/^✓\s*/, '').replace(/\s*·\s*not from Cienapps$/, '').trim().split(/\s+/).pop();
    out.push({ wo, txt: el.textContent, tip: el.title });
  });
  seqMapsDrop(); out.forEach(x => { x.want = seqNoTxt(x.wo); }); return out;
});
const bad = a => a.filter(x => x.txt !== x.want);
(async () => {
  const browser = await H.chromium.launch();
  const S = server();
  const seen = {}; const add = (scr, a) => a.forEach(x => { (seen[x.wo] = seen[x.wo] || {})[scr] = x.txt; });
  // ---- office: board, Deliveries, Cutting Lists, Shipped
  const t = await X.dev(browser, S, 'office'); const p = t.page;
  const want = await p.evaluate(() => { seqMapsDrop(); const o = {}; DB.orders.forEach(j => { o[j.wo] = seqNoTxt(j); }); return o; });
  rec('expected numbers (P1 rows 4,2,wait,5shipped,1 → WO-4 #1, WO-2 #2, WO-1 #4; not placed WO-3 #5, WO-7 #6, WO-8 #7, WO-10 #8; P3 WO-13 #1; round 4: not-linked "Nobody Ltd" WO-16 #1 in its customer run)',
    want['WO-4'] === '#1' && want['WO-2'] === '#2' && want['WO-1'] === '#4' && want['WO-3'] === '#5' && want['WO-7'] === '#6' && want['WO-8'] === '#7' && want['WO-10'] === '#8' && want['WO-13'] === '#1' && want['WO-5'] === '' && want['WO-15'] === '' && want['WO-16'] === '#1', JSON.stringify(want));
  for (const tb of ['b', 'd', 'l', 's']) {
    await p.evaluate(tb => showTab(tb), tb); await sleep(400);
    const a = await pills(p); add('office-' + tb, a);
    rec('office tab ' + tb + ': every pill = the number for its WO (' + a.length + ' pills)', a.length > 0 || tb === 's' ? !bad(a).length : false, JSON.stringify(bad(a).slice(0, 4)) + ' n=' + a.length);
  }
  // escaping: the project name with <img onerror> in the hover text
  await p.evaluate(() => showTab('d')); await sleep(300);
  const esc = await p.evaluate(() => ({ x: window.__xss, img: document.querySelectorAll('#app img[src="x"]').length, tip: ([...document.querySelectorAll('.seq-no')].find(e => /Phase 2/.test(e.title)) || {}).title || '' }));
  rec('project name with <img onerror> in the pill hover text: escaped, nothing ran', !esc.x && !esc.img && /<img src=x/.test(esc.tip), JSON.stringify(esc));
  // ---- Deliveries To plan sort (Garry 7 Dec): inside each customer, by project, then number; no number after, by due date
  const pool = await p.evaluate(() => [...document.querySelectorAll('.dchip.drow[data-dw]')].filter(c => !c.closest('[data-dlater]')).map(c => c.dataset.dw));
  const ad = pool.filter(w => ['WO-3', 'WO-8', 'WO-10', 'WO-13', 'WO-14', 'WO-15', 'WO-2', 'WO-BI-12345-120'].includes(w));
  const exp = ['WO-3', 'WO-8', 'WO-10', 'WO-BI-12345-120', 'WO-13', 'WO-14', 'WO-11', 'WO-16'];
  rec('To plan sorted by customer, then project, then # (WO-3 #5, WO-8 #7, WO-10 #8, coded #9 before P3 WO-13 #1, WO-14 #2 — not by due date)', JSON.stringify(pool.filter(w => exp.includes(w))) === JSON.stringify(exp), JSON.stringify(pool));
  // selection after the re-sort: tick WO-8 and WO-13 by their rows, the selection holds exactly those
  const selR = await p.evaluate(() => { const ck = wo => { const c = document.querySelector('.dchip.drow[data-dw="' + wo + '"] input[type=checkbox], .dchip.drow[data-dw="' + wo + '"] .dtick'); if (c) c.click(); return !!c; };
    const a = ck('WO-8'), b = ck('WO-13'); return { a, b, sel: typeof DSEL !== 'undefined' ? [...DSEL] : (typeof delSel !== 'undefined' ? [...delSel] : null), bar: (document.querySelector('.dsel-bar, #dsel-bar, .del-selbar') || {}).innerText || '' }; });
  rec('ticking two rows after the re-sort selects exactly those two WOs', selR.a && selR.b && (selR.sel ? JSON.stringify(selR.sel.slice().sort()) === '["WO-13","WO-8"]' : /\b2\b/.test(selR.bar)), JSON.stringify(selR));
  // ---- search: typing "#2" or "2" on the board never matches by pill
  await p.evaluate(() => showTab('b')); await sleep(200);
  const srch = await p.evaluate(async () => { const s = document.querySelector('#srch, input[type=search], #b-srch, input[placeholder*="Search"]'); if (!s) return 'no box';
    s.value = '#7'; s.dispatchEvent(new Event('input', { bubbles: true })); await new Promise(r => setTimeout(r, 400));
    return [...document.querySelectorAll('[data-hl]')].map(e => e.dataset.hl); });
  rec('board search "#7" matches no job by its pill (WO-8 is #7)', Array.isArray(srch) && !srch.includes('WO-8'), JSON.stringify(srch));
  await p.evaluate(() => { const s = document.querySelector('#srch, input[type=search], #b-srch, input[placeholder*="Search"]'); if (s) { s.value = ''; s.dispatchEvent(new Event('input', { bubbles: true })); } });
  // ---- exports: capture every workbook with the sequence ON and OFF; no "#n", identical
  const dumpX = () => p.evaluate(async () => {
    const got = []; const ow = XLSX.writeFile; XLSX.writeFile = (wb, fn) => { got.push({ fn: fn.replace(/_\d{4}-\d{2}-\d{2}/, ''), s: wb.SheetNames.map(n => [n, XLSX.utils.sheet_to_json(wb.Sheets[n], { header: 1, raw: false })]) }); };
    try {
      showTab('x'); await new Promise(r => setTimeout(r, 200));
      orig['WO-2'] = ''; origStep['WO-2'] = DB.orders.find(o => o.wo === 'WO-2').step || ''; DB.orders.find(o => o.wo === 'WO-2').plannedWeek = '2026-10-26'; // a change so the Changes sheet has rows
      showTab('x'); await new Promise(r => setTimeout(r, 200));
      ['btn-xchg', 'btn-xfull', 'btn-xdlv', 'btn-xpov', 'btn-xpre'].forEach(id => { const b = document.getElementById(id); if (b) b.click(); });
      if (typeof exportDeliveries === 'function') try { exportDeliveries(thisWk()); } catch (e) { got.push({ err: String(e) }); }
    } finally { XLSX.writeFile = ow; }
    return got; });
  const on = await dumpX();
  await p.evaluate(() => { window.__st = SEQP.st; SEQP.st = 'missing'; seqMapsDrop(); });
  const off = await dumpX();
  await p.evaluate(() => { SEQP.st = window.__st; seqMapsDrop(); render(); });
  const hasNo = JSON.stringify(on).match(/"#\d+"|WO-\d+ #\d+/);
  rec('Excel exports (' + on.map(x => x.fn).join(', ') + '): no sequence number in any cell', on.length >= 2 && !hasNo, hasNo ? hasNo[0] : JSON.stringify(on.map(x => x.fn)));
  rec('Excel exports identical with the sequence on and off', JSON.stringify(on) === JSON.stringify(off));
  if (process.env.N2_DUMP) fs.writeFileSync(process.env.N2_DUMP, JSON.stringify(on, null, 1));
  // ---- staleness: mark WO-3 shipped from the Deliveries status menu → its number gone and everyone after moves up at once
  await p.evaluate(() => showTab('d')); await sleep(300);
  const sh = await p.evaluate(async () => { const o = DB.orders.find(o => o.wo === 'WO-3'); o.shippedAt = new Date().toISOString(); o.delShipD = 1; render(); await new Promise(r => setTimeout(r, 300));
    return [...document.querySelectorAll('.dchip[data-dw="WO-8"] .seq-no')].map(e => e.textContent); });
  rec('WO-3 shipped → WO-8 shows #6 (was #7) straight after the redraw', JSON.stringify(sh) === '["#6"]', JSON.stringify(sh));
  // in one task: a redraw, then a change, then a redraw (e.g. a handler that draws twice) — does the second draw use stale numbers?
  const st2 = await p.evaluate(() => { render(); const o = DB.orders.find(o => o.wo === 'WO-8'); o.cienHold = true; render();
    const r = [...document.querySelectorAll('.dchip[data-dw="WO-10"] .seq-no')].map(e => e.textContent).concat([...document.querySelectorAll('[data-hl="WO-10"]')].map(e => (e.nextElementSibling || {}).textContent)); o.cienHold = false; return r; });
  rec('(mechanism only) a change and a redraw inside the same task: numbers not stale (WO-8 on hold → WO-10 #6 at once)', st2.length > 0 && st2.every(x => x === '#6'), JSON.stringify(st2));
  await sleep(100); await p.evaluate(() => { const o = DB.orders.find(o => o.wo === 'WO-3'); delete o.shippedAt; delete o.delShipD; render(); }); await sleep(200);
  // real action: 📦 Shipped from Deliveries (delShipDo) on WO-8 → WO-10 goes from #8 to #7 everywhere straight away; Undo puts it back
  const rs = await p.evaluate(async () => { localStorage.setItem('wpfOpName', 'Op'); delShipDo([DB.orders.find(o => o.wo === 'WO-8')]); await new Promise(r => setTimeout(r, 300));
    const a = { d: [...document.querySelectorAll('.dchip[data-dw="WO-10"] .seq-no')].map(e => e.textContent), gone: !document.querySelector('.dchip[data-dw="WO-8"]') };
    const u = document.getElementById('ship-undo-b'); if (u) u.click(); await new Promise(r => setTimeout(r, 300));
    a.u = [...document.querySelectorAll('.dchip[data-dw="WO-10"] .seq-no')].map(e => e.textContent); return a; });
  rec('📦 Shipped from Deliveries: WO-8 off, WO-10 #7 at once; ↩ Undo → WO-10 #8 again', rs.gone && JSON.stringify(rs.d) === '["#7"]' && JSON.stringify(rs.u) === '["#8"]', JSON.stringify(rs));
  await t.close();
  // ---- other roles
  for (const role of ['pm', 'floor', 'driver', 'saw', 'stores', 'prod']) {
    const r = await X.dev(browser, S, role, role === 'pm' ? { me: { pm: 'John Burke' } } : {}); await sleep(300);
    if (role === 'driver') { await r.page.evaluate(() => { localStorage.setItem('wpfDrvName', 'Dan'); localStorage.setItem('wpfDrvVeh', 'VOLVO'); render(); }); await sleep(300); }
    if (role === 'pm') { await r.page.evaluate(() => { PMALL = true; pmTab = ''; render(); }); await sleep(300); }
    const a = await pills(r.page); add(role, a);
    rec(role + ' screen: every pill = the number for its WO (' + a.length + ' pills)', !bad(a).length && (a.length > 0 || ['saw', 'stores', 'prod'].includes(role)), JSON.stringify(bad(a).slice(0, 4)) + ' n=' + a.length + ' ' + JSON.stringify(a.slice(0, 3)));
    await r.close();
  }
  // across screens: the same WO never shows two different numbers
  const clash = Object.entries(seen).filter(([w, m]) => new Set(Object.values(m)).size > 1);
  rec('same WO, same number on every screen it appears on (' + Object.keys(seen).length + ' WOs)', !clash.length, JSON.stringify(clash.slice(0, 3)));
  console.log('SCREENS ' + JSON.stringify(seen));
  rec('no page errors anywhere', !(S.errors || []).length, JSON.stringify(S.errors));
  await browser.close(); X.finish();
})().catch(e => { console.error(e); process.exit(1); });
