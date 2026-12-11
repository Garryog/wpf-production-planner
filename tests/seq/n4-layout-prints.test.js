// Tester round 1 (8 Dec) — sequence number: layout (1366 / 1920 / 390 / 360 px) of Deliveries rows, board WO cell, saw / stores,
// driver + floor (dark), red late rows; prints with the number + printed-at line (sequence ON) and unchanged with it OFF;
// redraw speed with 1,500 jobs / 40 projects / 3,000 sequence rows.
// Fake Supabase only. Run: node tests/seq/n4-layout-prints.test.js
//   N4_DUMP=file  → writes the sequence-OFF prints (times masked) for a byte compare with the parent branch
//   N4_SHOTS=dir  → screenshots;  N4_SPEED=1 → also prints redraw ms
const fs = require('fs');
const X = require('./nlib.js');
const { H, D, rec, sleep } = X;
const XSS = '<img src=x onerror="window.__xss=(window.__xss||0)+1">';
const HAS = !process.env.N4_PARENT;
function data() {
  const r = X.v2Row(); const o = (wo, f) => r.orders.push(H.order(Object.assign({ wo, customer: 'Aderrig Homes', floor: 'T1', unit: '9', title: 'HOUSE ' + wo, dueDate: '2026-10-22', origDueDate: '2026-10-22', plannedWeek: '' }, f)));
  o('WO-BI-12345-120', { delv: true, title: 'A VERY LONG TITLE FOR A BOUGHT IN PART O\'GRADY "QUOTES" ' + XSS, floor: 'GROUND FLOOR', unit: 'UNIT 120B' });
  o('WO-12345-118', { delv: true, dueDate: '2026-10-12', title: 'LATE ONE — RED ROW' }); // overdue → red row
  o('WO-7', { delv: true, delVeh: 'VOLVO', delDay: 'Wed', delWk: '2026-10-19', title: 'ON THE VAN TODAY' });
  o('WO-12345-119', { delv: true, delVeh: 'VOLVO', delDay: 'Wed', delWk: '2026-10-19', title: 'ON THE VAN TOO ' + XSS });
  r.orders.find(x => x.wo === 'WO-1').delv = true;
  return r;
}
const mask = s => String(s).replace(/\b\d{1,2}:\d{2}\b/g, 'HH:MM').replace(/\b\d{1,2}\/\d{1,2}\/\d{4}\b/g, 'D/M/Y');
async function prints(p) {
  await X.F3 && p.evaluate(() => { window.__printed = []; window.open = () => { const w = { html: '', document: { write(h) { w.html += h; }, close() {} }, focus() {}, print() {}, close() {}, addEventListener() {} }; window.__printed.push(w); return w; }; });
  return p.evaluate(async () => {
    const out = {}; const take = k => { out[k] = (window.__printed || []).map(w => w.html).join('\n----\n'); window.__printed = []; };
    try { printRunSheets(thisWk()); } catch (e) { out.runErr = String(e); } take('run');
    const l = lsList('L1'); try { printLabels([l], 'saw'); } catch (e) { out.labErr = String(e); } take('labels');
    try { printLabels([l], 'fit'); } catch (e) { out.lab2Err = String(e); } take('labelsFit');
    try { printWorkList('saw', 60); } catch (e) { out.sawErr = String(e); } take('saw');
    try { printWorkList('stores', 60); } catch (e) { out.stErr = String(e); } take('stores');
    try { lsPrintList('L1'); } catch (e) { out.lsErr = String(e); } take('list');
    try { out.docket = dkDocketHTML({ id: 'D1', no: 7, status: 'sent', made_by: 'Ann', made_at: '2026-10-21T09:00:00Z', items: [{ wo: 'WO-1', floor: 'GF', unit: '12', item: 'HINGES', qty: 4, spec: 'x', title: 'HOUSE' }, { wo: 'WO-BI-12345-120', floor: 'GROUND FLOOR', unit: 'UNIT 120B', item: 'LONG ' + '<b>x</b>', qty: 1 }] }); } catch (e) { out.dkErr = String(e); }
    return out;
  });
}
(async () => {
  const browser = await H.chromium.launch();
  // ---- prints, sequence ON
  const S = X.makeServer(data());
  D.update(S.db, 'projects', D.find(S.db, 'projects', 'P1'), { name: 'Aderrig ' + XSS });
  const t = await X.dev(browser, S, 'office'); const p = t.page;
  if (HAS) {
    // RE-POINTED round 3 (11 Dec, PR #29's rule): Saw / Stores sheets only carry a list whose job is booked on a van or was sent —
    // WO-1 is booked on the VOLVO for the prints only, then put back so the Deliveries layout below is the same as before
    const bk = await p.evaluate(() => { const o = DB.orders.find(x => x.wo === 'WO-1'); const was = { delVeh: o.delVeh, delDay: o.delDay, delWk: o.delWk }; Object.assign(o, { delVeh: 'VOLVO', delDay: 'Thu', delWk: '2026-10-19' }); render(); return was; });
    const pr = await prints(p);
    await p.evaluate(was => { const o = DB.orders.find(x => x.wo === 'WO-1'); Object.keys(was).forEach(k => { if (was[k] === undefined) delete o[k]; else o[k] = was[k]; }); render(); }, bk);
    const want = await p.evaluate(() => { seqMapsDrop(); return { w1: seqNoTxt('WO-1'), w7: seqNoTxt('WO-7'), bi: seqNoTxt('WO-BI-12345-120') }; });
    rec('fixture: WO-1, WO-7 and the coded WO have numbers', !!want.w1 && !!want.w7 && !!want.bi, JSON.stringify(want));
    const errs = Object.keys(pr).filter(k => /Err$/.test(k)); rec('every print ran', !errs.length, JSON.stringify(errs.map(k => pr[k])));
    const chk = (k, re) => rec('print ' + k + ' (sequence ON): has the # and "Printed <date time> by <name>"', re.test(pr[k] || '') && /Printed [A-Z][a-z]{2},? \d{1,2} [A-Z][a-z]{2} 2026 \d{2}:\d{2} by Op|printed [A-Z][a-z]{2},? \d{1,2} [A-Z][a-z]{2} 2026 \d{2}:\d{2} by Op/.test(pr[k] || ''), (pr[k] || '').replace(/<style[\s\S]*?<\/style>/g, '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').slice(0, 300));
    chk('run', new RegExp('WO-7</td><td class="mono"><b>' + want.w7 + '</b>'));
    chk('labels', new RegExp('WO-1 <b>' + want.w1 + '</b>'));
    chk('saw', new RegExp('WO-1 <b>' + want.w1 + '</b>'));
    chk('stores', new RegExp('WO-1 <b>' + want.w1 + '</b>'));
    chk('list', new RegExp('WO-1</b> <b>' + want.w1 + '</b>'));
    chk('docket', new RegExp('<b>' + want.w1 + '</b>'));
    const raw = Object.values(pr).join('\n');
    rec('prints: names with <img onerror> / quotes escaped (no raw <img src=x)', !/<img src=x/.test(raw), (raw.match(/.{40}<img src=x.{20}/) || [''])[0]);
    if (process.env.N4_SHOTS) Object.entries(pr).forEach(([k, v]) => fs.writeFileSync(process.env.N4_SHOTS + '/print-' + k + '.html', v));
  }
  // ---- layout at four widths
  for (const vw of [[1366, 900], [1920, 1000], [390, 844], [360, 760]]) {
    await p.setViewportSize({ width: vw[0], height: vw[1] }); await p.evaluate(() => showTab('d')); await sleep(400);
    const L = await p.evaluate(() => {
      const rows = [...document.querySelectorAll('.dchip.drow[data-dw]')];
      return rows.map(c => { const w = c.querySelector('.dr-w'), wt = c.querySelector('.dr-wt'), pill = c.querySelector('.seq-no'), cr = c.getBoundingClientRect(), pr = pill && pill.getBoundingClientRect();
        const kids = [...c.children].map(k => k.getBoundingClientRect());
        return { wo: c.dataset.dw, h: Math.round(cr.height), oneLine: kids.every(k => Math.abs(k.top - kids[0].top) < 14), cut: wt ? wt.scrollWidth > wt.clientWidth + 1 : (w ? w.scrollWidth > w.clientWidth + 1 : false),
          pillIn: !pill || (pr.right <= w.getBoundingClientRect().right + 1 && pr.width > 10), late: /late|red/.test(c.className) };
      }); });
    const bad = L.filter(r => !r.oneLine || !r.pillIn);
    rec(vw[0] + ' px Deliveries rows: one line, pill inside the WO cell (' + L.length + ' rows)', L.length > 0 && !bad.length, JSON.stringify(bad.slice(0, 3)));
    const cut = L.filter(r => r.cut).map(r => r.wo);
    rec(vw[0] + ' px Deliveries rows: the WO number itself is not cut off by the pill (long "WO-BI-12345-120")', !cut.length, JSON.stringify(cut));
    if (process.env.N4_SHOTS) await p.screenshot({ path: process.env.N4_SHOTS + '/deliv-' + vw[0] + '.png', fullPage: false });
    await p.evaluate(() => showTab('b')); await sleep(400);
    const B = await p.evaluate(() => [...document.querySelectorAll('.wo-num')].map(w => { const td = w.closest('td'), pill = td.querySelector('.seq-no'); return { wo: w.dataset.hl, ov: td.scrollWidth > td.clientWidth + 1, wrap: pill ? Math.abs(pill.getBoundingClientRect().top - w.getBoundingClientRect().top) > 10 : false }; }).filter(x => x.ov || x.wrap));
    rec(vw[0] + ' px board WO cell: nothing spills, pill on the same line as the WO', !B.length, JSON.stringify(B.slice(0, 4)));
    if (process.env.N4_SHOTS) await p.screenshot({ path: process.env.N4_SHOTS + '/board-' + vw[0] + '.png', fullPage: false });
  }
  // an ordinary 10-character Cienapps WO with a two-digit number (a project of 12+ jobs) at 1366 px: is the WO cut?
  if (HAS) {
    await p.setViewportSize({ width: 1366, height: 900 });
    const cut = await p.evaluate(async () => { const out = {}; const keep = new Map(LST.sq);
      for (const [wo, n] of [['WO-2542-17', 12], ['WO-2542-117', 3]]) {
        const j = Object.assign({}, DB.orders.find(o => o.wo === 'WO-1'), { wo, delv: true, dueDate: '2026-10-22' }); DB.orders.push(j);
        LST.sq.clear(); for (let i = 0; i < n; i++) LST.sq.set('z' + i, { id: 'z' + i, project_id: 'P1', wo: i === n - 1 ? wo : null, state: i === n - 1 ? 'matched' : 'waiting', pos: i + 1, version: 1 });
        seqMapsDrop(); showTab('d'); await new Promise(r => setTimeout(r, 80));
        const wt = document.querySelector('.dchip.drow[data-dw="' + wo + '"] .dr-wt'); out[wo + ' #' + n] = wt ? (wt.scrollWidth > wt.clientWidth + 1 ? 'CUT shows ' + wt.clientWidth + ' of ' + wt.scrollWidth + ' px' : 'ok') : 'no row'; DB.orders.pop(); }
      LST.sq.clear(); keep.forEach((v, k) => LST.sq.set(k, v)); seqMapsDrop(); return out; });
    rec('1366 px Deliveries To plan: a normal WO "WO-2542-17" with #12, and "WO-2542-117" with #3, shown in full (not cut to "WO-2542-1…")', Object.values(cut).every(v => v === 'ok'), JSON.stringify(cut));
  }
  const sc = await p.evaluate(() => { showTab('d'); return null; });
  rec('office: no page errors / nothing ran', !(S.errors || []).length && !(await p.evaluate(() => window.__xss)), JSON.stringify(S.errors));
  await t.close();
  // dark screens: driver + floor — the pill is visible (contrast of pill against its background)
  for (const role of ['floor', 'driver']) {
    const r = await X.dev(browser, S, role, { viewport: role === 'driver' ? { width: 360, height: 760 } : { width: 1920, height: 1080 } });
    if (role === 'driver') { await r.page.evaluate(() => { localStorage.setItem('wpfDrvName', 'Dan'); localStorage.setItem('wpfDrvVeh', 'VOLVO'); render(); }); await sleep(300); }
    for (let i = 0; i < 40 && !(await r.page.evaluate(() => document.querySelectorAll('.seq-no').length)); i++) { await r.page.evaluate(() => render()); await sleep(150); } // round 3: wait (lists / sequence load) — flaked under load
    const v = await r.page.evaluate(() => [...document.querySelectorAll('.seq-no')].map(e => { const b = e.getBoundingClientRect(), cs = getComputedStyle(e); return { w: Math.round(b.width), h: Math.round(b.height), bg: cs.backgroundColor, fg: cs.color, vis: cs.visibility, inView: b.right <= innerWidth + 1 && b.left >= 0 }; }));
    rec(role + ': pills shown, teal with white text, on screen', v.length > 0 && v.every(x => x.bg === 'rgb(15, 118, 110)' && x.fg === 'rgb(255, 255, 255)' && x.h >= 16 && x.inView), JSON.stringify(v.slice(0, 3)));
    if (process.env.N4_SHOTS) await r.page.screenshot({ path: process.env.N4_SHOTS + '/' + role + '.png' });
    const ov = await X.noScroll(r.page);
    rec(role + ': no sideways scroll', ov.sw <= ov.cw + 1, JSON.stringify(ov));
    await r.close();
  }
  // ---- sequence OFF (tables missing): prints carry no # and no "by" (compare with the parent: N4_DUMP)
  const S0 = X.makeServer(data(), { noSeq: true });
  D.update(S0.db, 'projects', D.find(S0.db, 'projects', 'P1'), { name: 'Aderrig ' + XSS });
  const t0 = await X.dev(browser, S0, 'office');
  const pr0 = await prints(t0.page);
  const raw0 = Object.values(pr0).join('\n');
  rec('sequence OFF: no "#n" pill / column and no "by <name>" printed line in any print', !/<th>#<\/th>|class="seq-no"|Printed [^<]* by /.test(raw0), (raw0.match(/.{30}(<th>#<\/th>|Printed [^<]* by ).{30}/) || [''])[0]);
  if (process.env.N4_DUMP) fs.writeFileSync(process.env.N4_DUMP, JSON.stringify(Object.fromEntries(Object.entries(pr0).map(([k, v]) => [k, mask(v)])), null, 1));
  await t0.close();
  // ---- speed: 1,500 jobs / 40 projects / 3,000 sequence rows
  const sp = await X.dev(browser, X.makeServer(data()), 'office', { viewport: { width: 1366, height: 900 } });
  const ms = await sp.page.evaluate(async () => {
    const custs = []; for (let i = 0; i < 40; i++) { const id = 'PX' + i; LST.p.set(id, { id, name: 'Proj ' + i, customer: 'Cust ' + i, cien_names: ['Cust ' + i] }); custs.push('Cust ' + i); }
    if (typeof lsProjCache !== 'undefined') try { lsProjCache = null; } catch (e) {}
    const os = []; for (let i = 0; i < 1500; i++) os.push({ wo: 'WO-' + (20000 + i), customer: custs[i % 40], title: 'HOUSE ' + i, floor: 'F' + (i % 5), unit: String(i % 37), value: 1000, hours: 2, step: '3. IN PRODUCTION', dueDate: '2026-1' + (1 + i % 2) + '-' + String(1 + i % 28).padStart(2, '0'), plannedWeek: i % 3 ? '2026-10-26' : '', delv: i % 4 === 0 });
    DB.orders = DB.orders.concat(os);
    if (typeof LST !== 'undefined' && LST.sq) { LST.sq.clear(); for (let i = 0; i < 3000; i++) { const id = 'QQ' + i; LST.sq.set(id, { id, project_id: 'PX' + (i % 40), wo: i < 1200 ? 'WO-' + (20000 + i) : null, state: i < 1200 ? 'matched' : 'waiting', pos: Math.floor(i / 40) + 1, version: 1 }); } }
    const time = async tb => { const a = []; for (let k = 0; k < 4; k++) { if (typeof seqMapsDrop === 'function') seqMapsDrop(); const t0 = performance.now(); showTab(tb); a.push(performance.now() - t0); await new Promise(r => setTimeout(r, 30)); } a.sort((x, y) => x - y); return Math.round(a[1]); };
    const r = {}; for (const tb of ['b', 'd', 'l']) r[tb] = await time(tb);
    r.on = typeof seqVis === 'function' && seqVis(); return r; });
  console.log('SPEED ' + JSON.stringify(ms));
  rec('speed (1,500 jobs / 40 projects / 3,000 rows): board, Deliveries, Cutting Lists redraw under 3 s each', ms.b < 3000 && ms.d < 3000 && ms.l < 3000, JSON.stringify(ms));
  await sp.close();
  await browser.close(); X.finish();
})().catch(e => { console.error(e); process.exit(1); });
