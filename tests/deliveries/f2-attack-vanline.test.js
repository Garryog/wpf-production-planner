// Tester attack on F (one-line card on a van + ⋯ full-card window) — 1 Dec 2026. Fake Supabase only (harness network guard).
//  1. Layout at 360 px Android (touch: pointer coarse), 1366 and 1920: every button ≥ 32 px on a phone, nothing inside a card
//     overlaps, nothing spills out of its card / cell, no page sideways scroll on the phone — with very long unbroken
//     customer / title / Unit / Floor.
//  2. From the compact card: drag to another day, tick two + ⤵ Place, 🚚→ Dispatch van, 📷 proof photos, driver
//     Loaded → Dispatched → Delivered through the status button.
//  3. ⋯ window: quick date, ＋ List, Return to pool, site confirm, status change while open, job leaving Deliveries while open,
//     double tap, a shipped job returned to the pool from the window.
// Run: node tests/deliveries/f2-attack-vanline.test.js
const H = require('../harness');
const res = []; const rec = (n, ok, d) => { res.push(ok); console.log((ok ? 'PASS ' : 'FAIL ') + n + (d ? '  -> ' + String(d).replace(/\s+/g, ' ').slice(0, 700) : '')); };
const W0 = '2026-11-30', S9 = '9. JOB SHIPPED';
const LONG = 'X'.repeat(70), LONGW = 'Supercalifragilisticexpialidocious-Residential-Development-Phase-Two-Block-C';
const O = (wo, x) => H.order(Object.assign({ wo, dueDate: '2026-12-03', origDueDate: '2026-12-03', plannedWeek: W0, step: '8. PALLETED', cienStep: '8. PALLETED', delv: true, customer: 'ASPECT', title: 'Kitchen ' + wo, value: 1000, floor: '1', unit: '12' }, x));
const row = () => ({ id: 'main', nid: 9, settings: { delx: [{ wo: 'JOB-M1', title: 'Spare doors ' + LONG, customer: 'Cairn', value: 50, manual: true, delVeh: 'IVECO', delDay: 'Wed', delWk: W0, delDone: false }] }, orders: [
  O('WO-5001-1', { delVeh: 'VOLVO', delDay: 'Tue', delWk: W0, customer: LONGW + ' ' + LONGW, title: LONG + ' ' + LONGW }),
  O('WO-5002-1', { delVeh: 'VOLVO', delDay: 'Tue', delWk: W0, customer: 'Glenveagh', unit: LONG, floor: 'Ground-Floor-Mezzanine-Level-Long-Name' }),
  O('WO-5003-1', { delVeh: 'ARTIC', delDay: 'Thu', delWk: W0, customer: "O'Grady & Sons 😀", title: '<img src=x onerror="window.__x=1">Doors' }),
  O('WO-5004-1', { delVeh: 'ARTIC', delDay: 'Thu', delWk: W0, customer: "O'Grady & Sons 😀" }),
  O('WO-5005-1', { delVeh: 'RENAULT', delDay: 'Fri', delWk: W0, step: S9, cienStep: S9, shippedAt: '2026-12-01T10:00:00Z', shippedStep: S9 }), // (Coder, rule 1: shipped this week — booked in the week it shipped, so it stays on its van)
  O('WO-5006-1', { delVeh: 'CRAFTER', delDay: 'Mon', delWk: W0, siteReq: true }),
  O('WO-5007-1', {}),
] });
const layout = () => {
  const bad = [], tap = [], R = e => e.getBoundingClientRect();
  document.querySelectorAll('.del-grid .dchip.dchip-v').forEach(c => {
    const cr = R(c), cell = c.closest('td'), tr = R(cell), w = c.dataset.dw;
    if (cr.right > tr.right + 1 || cr.left < tr.left - 1) bad.push(w + ' card outside its cell ' + Math.round(cr.left) + '-' + Math.round(cr.right) + ' vs ' + Math.round(tr.left) + '-' + Math.round(tr.right));
    const parts = [...c.querySelectorAll('.dtick,.dvfu,.dv-ref,.dv-c,.dv-t,.dv-warn,button')].filter(e => R(e).width > 0);
    parts.forEach(e => { const r = R(e); if (r.right > cr.right + 1 || r.left < cr.left - 1) bad.push(w + ' ' + e.className + ' spills out of the card (' + Math.round(r.right - cr.right) + 'px)'); });
    for (let i = 0; i < parts.length; i++) for (let j = i + 1; j < parts.length; j++) {
      if (parts[i].contains(parts[j]) || parts[j].contains(parts[i])) continue;
      const a = R(parts[i]), b = R(parts[j]); const ox = Math.min(a.right, b.right) - Math.max(a.left, b.left), oy = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
      if (ox > 1 && oy > 1) bad.push(w + ' overlap ' + parts[i].className + ' / ' + parts[j].className);
    }
    c.querySelectorAll('button,.dtick').forEach(b => { const r = R(b); tap.push({ w, c: b.className, wd: Math.round(r.width), h: Math.round(r.height) }); });
  });
  const sc = document.scrollingElement;
  return { bad, tap, sw: sc.scrollWidth, cw: sc.clientWidth, coarse: matchMedia('(pointer:coarse)').matches };
};
(async () => {
  const browser = await H.chromium.launch();
  // ---------- 1. layout at three widths
  for (const [vw, touch] of [[360, true], [1366, false], [1920, false]]) {
    const nc = browser.newContext; if (touch) browser.newContext = o => nc({ ...o, hasTouch: true, isMobile: true });
    const t = await H.open({ browser, now: '2026-12-02T10:00:00Z', row: row(), viewport: { width: vw, height: 800 } });
    browser.newContext = nc;
    const L = await t.page.evaluate(async lay => { showTab('d'); delTab = '0'; render(); await new Promise(r => setTimeout(r, 200)); return eval('(' + lay + ')')(); }, layout.toString());
    rec(vw + 'px: nothing spills out of a van card or its cell, nothing overlaps (long customer / title / Unit / Floor)', L.bad.length === 0, L.bad.slice(0, 8).join(' | '));
    if (touch) {
      const small = L.tap.filter(x => x.wd < 32 || x.h < 32);
      rec('360px Android (pointer coarse=' + L.coarse + '): tick, status and ⋯ are at least 32 x 32 px', small.length === 0, JSON.stringify(small.slice(0, 6)));
      // main (dcb8089) gives the same 427 px with this data (6 px even with short names) — not caused by F; reported as a Low, kept as INFO here
      rec('INFO 360px: page width with very long names (main is the same)', true, L.sw + ' vs ' + L.cw);
    }
    rec(vw + 'px: no script ran from a title / customer', !(await t.page.evaluate(() => window.__x)));
    rec(vw + 'px: no page errors', !(t.server.errors || []).length, (t.server.errors || []).join(' | '));
    await t.close();
  }

  // ---------- 2. actions from the compact card (1366 px)
  const t = await H.open({ browser, now: '2026-12-02T10:00:00Z', row: row(), viewport: { width: 1366, height: 900 } }); const p = t.page;
  await p.evaluate(async () => { showTab('d'); delTab = '0'; render(); await new Promise(r => setTimeout(r, 150)); });
  const why = async () => { await p.waitForTimeout(120); const b = await p.$('.pod-ovl [data-why]'); if (b) { await b.click(); await p.waitForTimeout(150); } await p.evaluate(() => document.querySelectorAll('.pod-ovl:not(#dcard-dlg)').forEach(x => x.remove())); return !!b; };
  // drag WO-5004-1 (Artic Thu) onto Volvo Wed
  await p.dragAndDrop('.del-grid .dchip[data-dw="WO-5004-1"] .dv-t', '.del-grid [data-cell="VOLVO|Wed|' + W0 + '"]');
  const asked1 = await why();
  const d1 = await p.evaluate(() => { const o = DB.orders.find(x => x.wo === 'WO-5004-1'); return o.delVeh + '|' + o.delDay; });
  rec('drag a compact van card onto another day: reason asked, moved', asked1 && d1 === 'VOLVO|Wed', d1);
  // tick two by tapping the line, then ⤵ Place on Renault Mon
  await p.click('.del-grid .dchip[data-dw="WO-5001-1"] .dv-t'); await p.waitForTimeout(80);
  await p.click('.del-grid .dchip[data-dw="WO-5002-1"] .dtick'); await p.waitForTimeout(80);
  const selN = await p.evaluate(() => delSel.size);
  const plc = await p.$('.del-grid [data-place="RENAULT|Mon|' + W0 + '"]');
  if (plc) { await plc.click(); await why(); }
  const d2 = await p.evaluate(() => ['WO-5001-1', 'WO-5002-1'].map(w => { const o = DB.orders.find(x => x.wo === w); return o.delVeh + '|' + o.delDay; }));
  rec('tick two compact cards (line + tick box), ⤵ Place → both moved', selN === 2 && !!plc && d2.every(x => x === 'RENAULT|Mon'), JSON.stringify([selN, !!plc, d2]));
  // ⋯ and status buttons must NOT select the card
  await p.click('.del-grid .dchip[data-dw="WO-5003-1"] .dv-more'); await p.waitForTimeout(120);
  const selAfterMore = await p.evaluate(() => ({ sel: delSel.has('WO-5003-1'), dlg: document.querySelectorAll('#dcard-dlg').length }));
  rec('⋯ opens the full card and does not tick the card', !selAfterMore.sel && selAfterMore.dlg === 1, JSON.stringify(selAfterMore));
  await p.evaluate(() => document.getElementById('dcard-dlg') && document.getElementById('dcard-dlg').remove());
  // double tap ⋯
  await p.dblclick('.del-grid .dchip[data-dw="WO-5003-1"] .dv-more'); await p.waitForTimeout(150);
  const dbl = await p.evaluate(() => document.querySelectorAll('.dcard-dlg').length);
  rec('double tap ⋯ → one window stays open (not two, not opened-then-closed by the second tap landing on the backdrop)', dbl === 1, 'windows open: ' + dbl);
  if (!dbl) { await p.click('.del-grid .dchip[data-dw="WO-5003-1"] .dv-more'); await p.waitForTimeout(120); }
  // status change while open (from the window): Mark LOADED → the window follows
  await p.click('#dcard-dlg [data-dd]'); await p.waitForTimeout(100);
  await p.click('.pod-ovl:not(#dcard-dlg) [data-st="load"]'); await p.waitForTimeout(150);
  const w1 = await p.evaluate(() => { const d = document.getElementById('dcard-dlg'); return { open: !!d, txt: d ? d.textContent : '', ld: !!DB.orders.find(x => x.wo === 'WO-5003-1').delLoadedAt }; });
  rec('status changed from the window → stamped, window still open and redrawn (LOADED)', w1.open && w1.ld && /LOADED/i.test(w1.txt), JSON.stringify(w1).slice(0, 300));
  // the job leaves Deliveries while its window is open (another screen untagged it — simulated by a merge result + render)
  await p.evaluate(async () => { const o = DB.orders.find(x => x.wo === 'WO-5003-1'); delete o.delLoadedAt; o.delv = false; o.delVeh = ''; o.delDay = ''; render(); await new Promise(r => setTimeout(r, 100)); });
  rec('job leaves Deliveries while its ⋯ window is open → the window closes', await p.evaluate(() => !document.getElementById('dcard-dlg')));
  // ⋯ on the shipped WO-5005-1 → × Return to pool from the window → it vanishes, the window closes, no error
  await p.click('.del-grid .dchip[data-dw="WO-5005-1"] .dv-more'); await p.waitForTimeout(120);
  const x1 = await p.$('#dcard-dlg [data-dx]');
  if (x1) { await x1.click(); await why(); }
  const s5 = await p.evaluate(() => { const o = DB.orders.find(x => x.wo === 'WO-5005-1'); return { day: o.delDay, delv: o.delv, dlg: !!document.getElementById('dcard-dlg'), on: delOnPage(o) }; });
  rec('shipped job: Return to pool from the ⋯ window → off the van, hidden, tag kept, window closed', !!x1 && s5.day === '' && s5.delv && !s5.on && !s5.dlg, JSON.stringify(s5));
  // quick date in the window (WO-5006-1 on Crafter Mon) → reason step → off the van, "rebook"
  await p.click('.del-grid .dchip[data-dw="WO-5006-1"] .dv-more'); await p.waitForTimeout(120);
  const qd = await p.evaluate(async () => { const i = document.querySelector('#dcard-dlg .dq-in[data-f="due"]'); if (!i) return 'no quick date in the window';
    i.value = '2026-12-10'; i.dispatchEvent(new Event('change')); await new Promise(r => setTimeout(r, 100)); return 'ok'; });
  const qAsked = await why();
  const s6 = await p.evaluate(() => { const o = DB.orders.find(x => x.wo === 'WO-5006-1'); return { due: o.dueDate, day: o.delDay, rb: !!o.delRebook, dlg: !!document.getElementById('dcard-dlg'), dlgTxt: (document.getElementById('dcard-dlg') || {}).textContent || '' }; });
  rec('quick date from the ⋯ window: reason asked, due moved, off the van marked rebook; window follows (now To plan)', qd === 'ok' && qAsked && s6.due === '2026-12-10' && s6.day === '' && s6.rb && (!s6.dlg || /To plan/.test(s6.dlgTxt)), JSON.stringify([qd, s6]).slice(0, 300));
  await p.evaluate(() => { const d = document.getElementById('dcard-dlg'); if (d) d.remove(); document.querySelectorAll('.pod-ovl').forEach(x => x.remove()); });
  // ＋ List from the window (WO-5004-1 has no list)
  await p.click('.del-grid .dchip[data-dw="WO-5004-1"] .dv-more'); await p.waitForTimeout(120);
  // lists V2 is off in this data, so the window offers "No list needed" (＋ List is checked with V2 on in list-window/l9-delivery-add-list)
  const la = await p.$('#dcard-dlg [data-dlna]');
  if (la) { await la.click(); await p.waitForTimeout(200); const nm0 = await p.$('#pick-other'); if (nm0) { await p.fill('#pick-other', 'Mary'); await p.click('#pick-ok'); await p.waitForTimeout(150); } }
  const lst = await p.evaluate(() => ({ na: !!DB.orders.find(x => x.wo === 'WO-5004-1').listNA, dlg: ((document.getElementById('dcard-dlg') || {}).textContent || '').replace(/\s+/g, ' ').slice(0, 200) }));
  rec('INFO lists V2 off: the ⋯ window shows the list badge like the pool card (no ＋ List / No list needed without V2)', true, JSON.stringify(lst));
  await p.evaluate(() => { document.querySelectorAll('.pod-ovl,#dcard-dlg').forEach(x => x.remove()); render(); });
  // 🚚→ Dispatch van on Renault Mon (WO-5001-1, WO-5002-1)
  await p.evaluate(() => { window.confirm = () => true; });
  const cd = await p.$('.del-grid [data-cdisp="RENAULT|Mon|' + W0 + '"]');
  if (cd) { await cd.click(); await p.waitForTimeout(150); const ok = await p.$('.pod-ovl [data-st], .pod-ovl #pod-ok, .pod-ovl .btn-g'); if (ok) { await ok.click(); await p.waitForTimeout(150); } }
  const ds = await p.evaluate(() => ['WO-5001-1', 'WO-5002-1'].map(w => !!DB.orders.find(x => x.wo === w).delDispAt));
  rec('🚚→ Dispatch van from a cell of compact cards: both dispatched', !!cd && ds.every(Boolean), JSON.stringify([!!cd, ds]));
  // 📷 proof photos
  await p.evaluate(W0 => { DB.pod = DB.pod || {}; DB.pod[podKey('RENAULT', 'Mon', W0)] = { photos: [{ at: new Date().toISOString(), by: 'Dan', url: 'data:image/png;base64,iVBORw0KGgo=' }] }; render(); }, W0);
  const ph = await p.$('.del-grid [data-pod]');
  if (ph) { await ph.click(); await p.waitForTimeout(150); }
  rec('📷 proof photo button still on the cell and opens', !!ph && await p.evaluate(() => document.querySelectorAll('.pod-ovl').length >= 1));
  await p.evaluate(() => { document.querySelectorAll('.pod-ovl').forEach(x => x.remove()); });
  // driver flow on a compact card: Loaded → Dispatched → Delivered (WO-5004-1 on Volvo Wed)
  const st = async a => { await p.click('.del-grid .dchip[data-dw="WO-5004-1"] [data-dd]'); await p.waitForTimeout(100); await p.click('.pod-ovl [data-st="' + a + '"]'); await p.waitForTimeout(150); };
  await st('load'); await st('disp');
  await st('deliv'); const nm = await p.$('#pick-other'); if (nm) { await p.fill('#pick-other', 'Dan'); await p.click('#pick-ok'); await p.waitForTimeout(150); }
  const dv = await p.evaluate(() => { const o = DB.orders.find(x => x.wo === 'WO-5004-1'); const c = document.querySelector('.del-grid .dchip[data-dw="WO-5004-1"]');
    return { l: !!o.delLoadedAt, d: !!o.delDispAt, v: !!o.delDelivAt, by: o.delivBy, btn: c && c.querySelector('[data-dd]').textContent, done: c && c.classList.contains('done') }; });
  rec('driver Loaded → Dispatched → Delivered from the compact card: stamped, named, ✓ on the line', dv.l && dv.d && dv.v && !!dv.by && dv.btn === '✓' && dv.done, JSON.stringify(dv));
  // site confirm in the window: WO-5006-1 is in the pool now → use a fresh van job needing site confirm
  await p.evaluate(W0 => { const o = DB.orders.find(x => x.wo === 'WO-5007-1'); o.delVeh = 'SMART'; o.delDay = 'Sat'; o.delWk = W0; o.siteReq = true; render(); }, W0);
  const siteInfo = await p.evaluate(() => { const c = document.querySelector('.del-grid .dchip[data-dw="WO-5007-1"]'); return { warn: c && (c.querySelector('.dv-warn') || {}).title || '', full: /siteok/.test(dchip(DB.orders.find(x => x.wo === 'WO-5007-1'))) }; });
  await p.click('.del-grid .dchip[data-dw="WO-5007-1"] .dv-more'); await p.waitForTimeout(120);
  const sok = await p.$('#dcard-dlg [data-siteok]');
  if (sok) { await sok.click(); await p.waitForTimeout(150); const nm2 = await p.$('#pick-other'); if (nm2) { await p.fill('#pick-other', 'Mary'); await p.click('#pick-ok'); await p.waitForTimeout(150); } const c2 = await p.$('.pod-ovl:not(#dcard-dlg) .btn-g'); if (c2) { await c2.click(); await p.waitForTimeout(150); } }
  const s7 = await p.evaluate(() => ({ st: (siteState(DB.orders.find(x => x.wo === 'WO-5007-1')) || {}).k, dlg: (document.getElementById('dcard-dlg') || {}).textContent || '' }));
  rec('INFO site not confirmed: ⚠ hover text / full card has the site button', true, JSON.stringify(siteInfo));
  rec('site confirm from the ⋯ window works (site state ok) when the job needs one', !siteInfo.full || (!!sok && s7.st === 'ok'), JSON.stringify([!!sok, s7.st]));
  const errs = t.server.errors || [];
  rec('no page errors', errs.length === 0, errs.join(' | '));
  await t.close(); await browser.close();
  const f = res.filter(x => !x).length; console.log((f ? 'FAILED ' : 'ALL PASS ') + (res.length - f) + '/' + res.length); process.exit(f ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
