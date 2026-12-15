// Tester round 5 (final, 10 Dec 2026) — attack on "a SHIPPED job never appears anywhere on Deliveries" (PR #27 merged, Garry 10 Dec)
// and "a shipped job never comes back onto the Capacity Board for a waiting line". Fake Supabase only (tests/stage1/srv.js).
//  A. shipped job on a van in last unclosed week / this week / next week × stage none / loaded / on the road / delivered:
//     off Deliveries (every tab, badge), driver phone, floor, Excel export, print; Close week files each once with the right label;
//     closing twice files nothing twice; a week holding ONLY hidden jobs still has its tab + Close button; Past weeks ↩ Back works
//  B. DRIVER SAFETY: office sets step 9 while the driver is mid-run (loaded job on the phone) — after the poll / before the poll
//  C. shipped + waiting line: single-WO list and shared list — board, Shipped card / badge, where the hold can be released
//  D. hand-untick + hold round trip at 7; released-and-shipped in one import
//  E. Production Manager scorecard / "delivered this week" with shipped jobs hidden until Close week
//  F. old data: step 9, no shippedAt, no shipBack
// Run: node tests/deliveries/h6-shipped-final.test.js
const { H, makeServer, open } = require('../stage1/srv');
const res = []; const rec = (n, ok, d) => { res.push(ok); console.log((ok ? 'PASS ' : 'FAIL ') + n + (d ? '  -> ' + String(d).replace(/\s+/g, ' ').slice(0, 700) : '')); };
const info = (n, d) => console.log('INFO ' + n + (d ? '  -> ' + String(d).replace(/\s+/g, ' ').slice(0, 900) : ''));
const NOW = '2026-12-09T10:00:00Z', WP = '2026-11-30', W0 = '2026-12-07', W1 = '2026-12-14';
const S7 = '7. ASSEMBLY COMPLETE', S8 = '8. PALLETED', S9 = '9. JOB SHIPPED';
const O = (wo, x) => H.order(Object.assign({ wo, dueDate: '2026-12-09', origDueDate: '2026-12-09', plannedWeek: W0, step: S8, cienStep: S8, delv: true, customer: 'ASPECT', title: 'Kitchen ' + wo, value: 1000, hours: 5 }, x));
const SH = x => Object.assign({ step: S9, cienStep: S9, shippedAt: '2026-12-08T09:00:00Z', shippedStep: S9 }, x);
const T = '2026-12-08T08:00:00Z', T2 = '2026-12-08T09:00:00Z', T3 = '2026-12-08T12:00:00Z';
const STG = { none: {}, load: { delLoadedAt: T, ldBy: 'Dan' }, disp: { delLoadedAt: T, delDispAt: T2 }, deliv: { delLoadedAt: T, delDispAt: T2, delDelivAt: T3, delDone: true, delivBy: 'Dan' } };
const HDR = ['WO # ', 'Title ', 'Customer ', 'Due Date ', 'Step ', 'Sub-Total '];
const XD = iso => (Date.UTC(+iso.slice(0, 4), +iso.slice(5, 7) - 1, +iso.slice(8, 10)) - Date.UTC(1899, 11, 30)) / 86400000;
const who = async (p, n) => { if (await p.$('#pick-other')) { await p.fill('#pick-other', n || 'Bob'); await p.click('#pick-ok'); await p.waitForTimeout(150); } };
const w = ms => new Promise(r => setTimeout(r, ms));
const closeIt = async (p, wk) => { const n0 = await p.evaluate(wk => Object.values(DB.delArchive || {}).filter(a => a.w === wk).length, wk);
  await p.evaluate(wk => { window.confirm = () => true; showTab('d'); closeWeek(wk); }, wk); await who(p, 'Ann');
  await p.waitForFunction(([wk, n]) => Object.values(DB.delArchive || {}).filter(a => a.w === wk).length > n && !document.querySelector('.pod-ovl'), [wk, n0], { timeout: 8000 }).catch(() => {}); await p.waitForTimeout(300); };
const scan = p => p.evaluate(async () => {
  showTab('d'); delTab = '0'; render(); await new Promise(r => setTimeout(r, 80));
  const tabs = [...document.querySelectorAll('[data-deltab]')].map(b => b.dataset.deltab); const seen = {}, txt = {};
  for (const t of tabs) { delTab = t; render(); await new Promise(r => setTimeout(r, 40)); seen[t] = [...new Set([...document.querySelectorAll('[data-dw]')].map(c => c.dataset.dw))]; txt[t] = document.getElementById('app').innerText; }
  delTab = '0'; render(); updDelBadge();
  return { tabs, seen, txt, badge: +(document.getElementById('delcnt').textContent || 0), all: delAll().map(o => o.wo) };
});
const drvTxt = (p, veh, day, wk, name) => p.evaluate(([veh, day, wk, name]) => { localStorage.setItem('wpfDrvName', name || 'Dan'); localStorage.setItem('wpfDrvVeh', veh); localStorage.setItem('wpfDrvDay', day + '|' + wk);
  const d = document.createElement('div'); try { renderDriver(d); } catch (e) { return 'ERR ' + e; } return d.innerText; }, [veh, day, wk, name]);

(async () => {
  const browser = await H.chromium.launch();
  try {
    // ================= A. matrix
    {
      const orders = [O('WO-LIVE', { delVeh: 'VOLVO', delDay: 'Wed', delWk: W0 })], M = [];
      const slots = [['P', WP, 'Fri'], ['T', W0, 'Wed'], ['N', W1, 'Mon']];
      for (const [k, wk, d] of slots) for (const st of Object.keys(STG)) { const wo = 'WO-' + k + '-' + st; M.push({ wo, wk, d, st });
        orders.push(O(wo, SH(Object.assign({ delVeh: 'VOLVO', delDay: d, delWk: wk }, STG[st])))); }
      // shipped by hand to 9 (Cienapps still 8) on this week's van
      orders.push(O('WO-HAND', { step: S9, cienStep: S8, shippedAt: T, shippedStep: S9, stepHand: { at: T, by: 'Ann', from: S8, to: S9 }, delVeh: 'IVECO', delDay: 'Wed', delWk: W0, delLoadedAt: T }));
      const S = makeServer({ id: 'main', version: 1, nid: 90, settings: {}, orders });
      const A = await open(browser, S, { now: NOW }); const p = A.page;
      const r = await scan(p);
      const ids = M.map(m => m.wo).concat('WO-HAND');
      const leak = ids.filter(x => Object.values(r.seen).some(s => s.includes(x)) || Object.values(r.txt).some(t => t.includes(x)) || r.all.includes(x));
      rec('A1 shipped on a van (last unclosed / this / next week × none / loaded / on the road / delivered, + shipped by hand) → on no Deliveries tab', !leak.length, JSON.stringify(leak));
      rec('A1 badge counts only the live job (1)', r.badge === 1, JSON.stringify({ badge: r.badge, tabs: r.tabs }));
      const pastTab = r.tabs.find(t => +t < 0);
      rec('A2 last week (only hidden shipped jobs) still has its own tab so it can be closed', !!pastTab, JSON.stringify(r.tabs));
      const btn = await p.evaluate(async t => { delTab = t; render(); await new Promise(r => setTimeout(r, 60)); const b = !!document.getElementById('btn-delreset'); const tx = document.getElementById('app').innerText; delTab = '0'; render(); return { b, empty: !/WO-/.test(tx.replace(/WO-LIVE/g, '')) }; }, pastTab || '-1');
      rec('A2 …and the 🔒 Close week button is on that tab', btn.b, JSON.stringify(btn));
      // driver for every slot, floor
      // re-pointed (Tester round 1, 14 Dec — F1, Garry 11 Dec "stay on drivers phone"): this week's shipped bookings (shipped this
      // week, any stage) + the hand-shipped one now STAY on the driver's run, each marked 📦 SHIPPED; next week's booking (made
      // after it shipped) is a leftover and never shows; last week's day cannot be picked on the phone (falls back to today).
      const drvLeak = [], drvMiss = [];
      for (const [k, wk, d] of slots) { const tx = await drvTxt(p, 'VOLVO', d, wk); M.filter(m => m.wk === wk).forEach(m => { const on = tx.includes(m.wo); if (k === 'T' && !new RegExp(m.wo + '[\\s\\S]{0,40}📦 SHIPPED').test(tx)) drvMiss.push(m.wo); if (k !== 'T' && on) drvLeak.push(m.wo); }); if (/^ERR/.test(tx)) drvLeak.push(tx); }
      const ivT = await drvTxt(p, 'IVECO', 'Wed', W0); if (!/WO-HAND[\s\S]{0,40}📦 SHIPPED/.test(ivT)) drvMiss.push('WO-HAND');
      rec('A3 driver phone: this week\'s shipped bookings (none / loaded / on the road / delivered, + by hand) on the run marked 📦 SHIPPED (F1); last / next week\'s never', !drvLeak.length && !drvMiss.length, JSON.stringify({ leak: drvLeak, missing: drvMiss }));
      const vw = await drvTxt(p, 'VOLVO', 'Wed', W0);
      rec('A3 driver Volvo Wed this week: the live job + the 4 shipped ones, "5 jobs" (F1)', vw.includes('WO-LIVE') && /· 5 jobs/.test(vw), vw.replace(/^[\s\S]*?\(next week\)\s*(?=[^(]*$)/, '').slice(0, 400));
      const flo = await p.evaluate(() => { const d = document.createElement('div'); renderFloor(d); return d.innerText; });
      rec('A4 floor screen lists no shipped job', !ids.some(x => flo.includes(x)), ids.filter(x => flo.includes(x)).join(','));
      const xl = await p.evaluate(wks => { const out = []; const wf = XLSX.writeFile; XLSX.writeFile = wb => out.push(wb.SheetNames.map(s => XLSX.utils.sheet_to_csv(wb.Sheets[s])).join('\n')); wks.forEach(k => { try { exportDeliveries(k); } catch (e) { out.push('ERR ' + e); } }); XLSX.writeFile = wf; return out.join('\n'); }, [WP, W0, W1]);
      rec('A5 Excel export of last / this / next week has no shipped job', !ids.some(x => xl.includes(x)) && !/ERR/.test(xl) && xl.includes('WO-LIVE'), ids.filter(x => xl.includes(x)).join(',') + ' ' + xl.slice(0, 150));
      const pr = await p.evaluate(async wks => { const ow = window.open; let html = ''; window.open = () => ({ document: { write: h => { html += h; }, close() {}, open() {} }, focus() {}, print() {}, close() {} });
        const fns = Object.keys(window).filter(k => /^print[A-Z]|Print$/.test(k) && typeof window[k] === 'function' && /del|run|van|drv|Week/i.test(k));
        for (const f of fns) for (const k of wks) { try { await window[f](k); } catch (e) {} }
        window.open = ow; return { fns, html }; }, [WP, W0, W1]);
      rec('A6 every Deliveries print function tried (' + pr.fns.join(' ') + '): no shipped job', !ids.some(x => pr.html.includes(x)), ids.filter(x => pr.html.includes(x)).join(','));
      // Close last week, then this week, then this week again
      await closeIt(p, WP);
      const a1 = await p.evaluate(() => Object.values(DB.delArchive || {}).map(a => ({ w: a.w, jobs: a.jobs.map(j => ({ wo: j.wo, sh: j.sh || 0, vAt: !!j.vAt })) })));
      const pj = (a1.find(a => a.w === WP) || { jobs: [] }).jobs;
      rec('A7 Close last week files its 4 shipped bookings once each', M.filter(m => m.wk === WP).every(m => pj.filter(j => j.wo === m.wo).length === 1) && pj.length === 4, JSON.stringify(a1));
      rec('A7 labels: delivered → delivered (vAt), none / loaded / on the road → "shipped — not ticked" (sh=1)', pj.every(j => j.wo.endsWith('deliv') ? (j.vAt && !j.sh) : (j.sh === 1 && !j.vAt)), JSON.stringify(pj));
      await closeIt(p, W0); await closeIt(p, W0); await closeIt(p, WP);
      const cnt = await p.evaluate(() => { const c = {}; Object.values(DB.delArchive || {}).forEach(a => a.jobs.forEach(j => { c[j.wo] = (c[j.wo] || 0) + 1; })); return c; });
      rec('A8 after Close last week, this week, this week again, last week again: every shipped this/last week booking filed EXACTLY once', M.filter(m => m.wk !== W1).every(m => cnt[m.wo] === 1) && cnt['WO-HAND'] === 1 && cnt['WO-LIVE'] === 1, JSON.stringify(cnt));
      rec('A8 next week\'s shipped bookings are not filed yet (still booked, hidden)', M.filter(m => m.wk === W1).every(m => !cnt[m.wo]), JSON.stringify(cnt));
      const n1 = await p.evaluate(W1 => DB.orders.filter(o => o.delWk === W1 && o.delDay).map(o => o.wo), W1);
      info('A8 next-week shipped bookings still sitting on a hidden van (filed only when Wk 51 is closed next week)', JSON.stringify(n1));
      const tj = await p.evaluate(() => { const a = Object.values(DB.delArchive || {}).find(a => a.w === '2026-12-07'); return a ? a.jobs.map(j => j.wo + ':' + (j.vAt ? 'deliv' : j.sh ? 'shipped-not-ticked' : 'other')) : []; });
      rec('A8 this week labels right (HAND loaded → shipped — not ticked)', tj.includes('WO-HAND:shipped-not-ticked') && tj.includes('WO-T-deliv:deliv') && tj.includes('WO-T-load:shipped-not-ticked'), JSON.stringify(tj));
      const r2 = await scan(p);
      rec('A9 after closing, nothing shipped re-appears on Deliveries; badge 1 = only WO-LIVE (not delivered → back to To plan to rebook)', !ids.some(x => r2.all.includes(x) || Object.values(r2.txt).some(t => t.includes(x))) && r2.badge === 1 && r2.all.join() === 'WO-LIVE', JSON.stringify({ badge: r2.badge, all: r2.all }));
      // Past weeks ↩ Back to Deliveries for a shipped one (step 9) and the hand-shipped one
      const bk = await p.evaluate(async () => { const out = {}; const ar = DB.delArchive; const k = Object.keys(ar).find(k => ar[k].w === '2026-12-07');
        openDelArchive(k); await new Promise(r => setTimeout(r, 100));
        for (const wo of ['WO-T-none', 'WO-T-deliv', 'WO-HAND']) { const i = ar[k].jobs.findIndex(j => j.wo === wo); out[wo] = !!document.querySelector('[data-arcb="' + k + '|' + i + '"]'); }
        const i = ar[k].jobs.findIndex(j => j.wo === 'WO-T-deliv'); const b = document.querySelector('[data-arcb="' + k + '|' + i + '"]'); if (b) b.click(); await new Promise(r => setTimeout(r, 150));
        return { out, k, i }; });
      await who(p, 'Ann');
      await p.evaluate(async () => { await new Promise(r => setTimeout(r, 100)); const b = [...document.querySelectorAll('.pod-ovl button')].find(x => /Not delivered after all/.test(x.textContent)); if (b) b.click(); await new Promise(r => setTimeout(r, 100));
        const ok = [...document.querySelectorAll('.pod-ovl button')].find(x => /^(OK|Save|Bring back|Confirm|↩)/i.test(x.textContent.trim())); if (ok) ok.click(); await new Promise(r => setTimeout(r, 150)); });
      const after = await p.evaluate(() => { document.querySelectorAll('.pod-ovl').forEach(x => x.remove()); const o = DB.orders.find(x => x.wo === 'WO-T-deliv'); return { onDel: delOnPage(o), shipped: isShipped(o), shipBack: !!o.shipBack, board: boardOrders().includes(o), rebook: !!o.delRebook }; });
      rec('A10 Past weeks offers ↩ Back to Deliveries on the shipped (9) rows', bk.out['WO-T-none'] && bk.out['WO-T-deliv'], JSON.stringify(bk.out));
      info('A10 hand-shipped (Cienapps 8) row: ↩ offered?', JSON.stringify(bk.out['WO-HAND']));
      rec('A10 ↩ Back on a shipped delivered row → back on Deliveries To plan, off Shipped (shipBack), on the board', after.onDel && !after.shipped && after.shipBack && after.board && after.rebook, JSON.stringify(after));
      rec('A no page errors', !(S.errors || []).length, (S.errors || []).join(' | '));
      await A.close();
    }
    // ================= B. DRIVER SAFETY
    {
      const mk = () => makeServer({ id: 'main', version: 1, nid: 9, settings: {}, orders: [
        O('WO-D1', { delVeh: 'VOLVO', delDay: 'Wed', delWk: W0, delLoadedAt: T, ldBy: 'Dan' }),
        O('WO-D2', { delVeh: 'VOLVO', delDay: 'Wed', delWk: W0, delLoadedAt: T, ldBy: 'Dan' })] });
      // B1: poll arrives after the office set 9 by hand on D1
      let S = mk();
      const off = await open(browser, S, { now: NOW, role: 'office' }), drv = await open(browser, S, { now: NOW, role: 'driver' });
      await drv.page.evaluate(() => { localStorage.setItem('wpfDrvName', 'Dan'); localStorage.setItem('wpfDrvVeh', 'VOLVO'); localStorage.setItem('wpfDrvDay', 'Wed|2026-12-07'); render(); });
      const d0 = await drv.page.evaluate(() => document.getElementById('app').innerText);
      rec('B0 driver sees both loaded jobs before', d0.includes('WO-D1') && d0.includes('WO-D2'), d0.slice(0, 200));
      const hand = await off.page.evaluate(async () => { showTab('b'); render(); await new Promise(r => setTimeout(r, 100)); window.confirm = () => true; const s = document.querySelector('[data-stepsel="WO-D1"]'); if (!s) return 'no select'; s.value = '9. JOB SHIPPED'; s.onchange(); await new Promise(r => setTimeout(r, 300)); document.querySelectorAll('.pod-ovl').forEach(x => x.remove()); clearTimeout(saveT); await saveDB(); const o = DB.orders.find(x => x.wo === 'WO-D1'); return { sh: isShipped(o), step: o.step }; });
      await who(off.page, 'Ann');
      info('B1 office set WO-D1 to 9 by hand (driver has it LOADED)', JSON.stringify(hand));
      // the 2-minute poll
      await drv.page.evaluate(async () => { await refreshDB(); render(); });
      const d1 = await drv.page.evaluate(() => document.getElementById('app').innerText);
      // re-pointed (Tester round 1, F1 — Garry 11 Dec): this was the FACT that made Garry decide; now the job must STAY, marked 📦
      rec('B1 after the poll the loaded job WO-D1 (set to 9 by the office) is STILL on the driver\'s run, marked 📦 SHIPPED (F1)', /WO-D1[\s\S]{0,40}📦 SHIPPED/.test(d1) && d1.includes('WO-D2'), d1.slice(0, 400));
      info('B1 driver page text after poll', d1.slice(0, 500));
      // driver presses Run complete
      await drv.page.evaluate(() => { window.confirm = () => true; const b = document.getElementById('drv-alldeliv'); if (b) b.click(); });
      await drv.page.evaluate(async () => { clearTimeout(saveT); await saveDB(); });
      await w(300);
      const sv = S.row.orders.filter(o => /WO-D/.test(o.wo)).map(o => ({ wo: o.wo, sh: !!o.shippedAt, deliv: o.delDelivAt || '', by: o.delivBy || '' }));
      rec('B2 Run complete still works for the rest of the run (WO-D2 delivered by Dan)', sv.find(x => x.wo === 'WO-D2').deliv && sv.find(x => x.wo === 'WO-D2').by === 'Dan', JSON.stringify(sv));
      rec('B2 Run complete gives the shipped WO-D1 its delivered stamp too (who / when kept, still shipped) (F1)', !!sv.find(x => x.wo === 'WO-D1').deliv && sv.find(x => x.wo === 'WO-D1').by === 'Dan' && sv.find(x => x.wo === 'WO-D1').sh, JSON.stringify(sv));
      await off.close(); await drv.close();
      // B3: driver ticks DELIVERED on a stale phone (before the poll) while the office had set 9 and saved
      S = mk();
      const off2 = await open(browser, S, { now: NOW, role: 'office' }), drv2 = await open(browser, S, { now: NOW, role: 'driver' });
      await drv2.page.evaluate(() => { localStorage.setItem('wpfDrvName', 'Dan'); localStorage.setItem('wpfDrvVeh', 'VOLVO'); localStorage.setItem('wpfDrvDay', 'Wed|2026-12-07'); render(); });
      await off2.page.evaluate(async () => { showTab('b'); render(); await new Promise(r => setTimeout(r, 100)); window.confirm = () => true; const s = document.querySelector('[data-stepsel="WO-D1"]'); s.value = '9. JOB SHIPPED'; s.onchange(); await new Promise(r => setTimeout(r, 300)); });
      await who(off2.page, 'Ann'); await off2.page.evaluate(async () => { document.querySelectorAll('.pod-ovl').forEach(x => x.remove()); clearTimeout(saveT); await saveDB(); });
      const tick = await drv2.page.evaluate(async () => { window.confirm = () => true; const b = document.querySelector('[data-ddv="WO-D1"]'); if (!b) return 'no button'; b.click(); await new Promise(r => setTimeout(r, 100)); clearTimeout(saveT); await saveDB(); await new Promise(r => setTimeout(r, 300)); return (document.getElementById('toast') || {}).textContent || ''; });
      await w(500);
      const s3 = S.row.orders.find(o => o.wo === 'WO-D1');
      rec('B3 stale driver phone ticks DELIVERED on WO-D1 after the office set 9: BOTH kept on the server (shipped + delivered by Dan)', !!s3.shippedAt && !!s3.delDelivAt && s3.delivBy === 'Dan', JSON.stringify({ tick, sh: s3.shippedAt, step: s3.step, dl: s3.delDelivAt, by: s3.delivBy }));
      const d3 = await drv2.page.evaluate(async () => { await refreshDB(); render(); return document.getElementById('app').innerText; });
      info('B3 driver phone after the tick + poll', d3.slice(0, 300));
      await closeIt(off2.page, W0);
      const a3 = await off2.page.evaluate(() => Object.values(DB.delArchive || {}).flatMap(a => a.jobs.filter(j => j.wo === 'WO-D1').map(j => ({ vAt: !!j.vAt, vBy: j.vBy, sh: j.sh || 0 }))));
      rec('B3 Close week files WO-D1 once as DELIVERED by Dan (the driver\'s tick counts)', a3.length === 1 && a3[0].vAt && a3[0].vBy === 'Dan', JSON.stringify(a3));
      rec('B no page errors', !(S.errors || []).length, (S.errors || []).join(' | '));
      await off2.close(); await drv2.close();
      // B4: the ONLY job on his run is shipped by import while he is loaded
      S = makeServer({ id: 'main', version: 1, nid: 9, settings: {}, orders: [O('WO-D9', { delVeh: 'IVECO', delDay: 'Wed', delWk: W0, delLoadedAt: T, delDispAt: T2, ldBy: 'Dan' })] });
      const off4 = await open(browser, S, { now: NOW, role: 'office' }), drv4 = await open(browser, S, { now: NOW, role: 'driver' });
      await drv4.page.evaluate(() => { localStorage.setItem('wpfDrvName', 'Dan'); localStorage.setItem('wpfDrvVeh', 'IVECO'); localStorage.setItem('wpfDrvDay', 'Wed|2026-12-07'); render(); });
      const ir = await H.importAoa(off4.page, [HDR, ['WO-D9', 'Kitchen WO-D9', 'ASPECT', XD('2026-12-09'), S9, 1000]]);
      await off4.page.evaluate(async () => { applyImport(IMPPLAN); await new Promise(r => setTimeout(r, 200)); document.querySelectorAll('.pod-ovl').forEach(x => x.remove()); clearTimeout(saveT); await saveDB(); });
      const d4 = await drv4.page.evaluate(async () => { await refreshDB(); render(); return document.getElementById('app').innerText; });
      rec('B4 on-the-road job shipped by import → still on the driver\'s run, marked 📦 SHIPPED, not "No jobs planned" (F1)', /WO-D9[\s\S]{0,40}📦 SHIPPED/.test(d4) && !/No jobs planned/.test(d4), d4.slice(0, 300));
      info('B4 import preview line', String(ir.iprev || '').slice(0, 300));
      await off4.close(); await drv4.close();
    }
    // ================= C. shipped + waiting line
    {
      const ROWS = [{ k: 'saw', item: 'Side', qty: 2, L: 2400, W: 600, mat: 'MFC', note: '' }, { k: 'fit', item: 'Hinge', qty: 4, mat: 'Blum', note: '' }];
      const S = makeServer({ id: 'main', version: 1, nid: 9, orders: [O('WO-W1', SH({ delv: false })), O('WO-W2', SH({ delv: false })), O('WO-W3', { delv: false, step: S7, cienStep: S7 })],
        settings: { lists: [{ id: 'LS1', wb: 'W1', sheet: 'H1', name: 'Single W1', project: 'P', saw: 1, fit: 1, wos: ['WO-W1'], up: NOW }, { id: 'LS2', wb: 'W1', sheet: 'H2', name: 'Shared W2 W3', project: 'P', saw: 1, fit: 1, wos: ['WO-W2', 'WO-W3'], up: NOW }],
          listWBs: { W1: { project: 'P', sheets: { H1: ROWS, H2: ROWS } } } } });
      const A = await open(browser, S, { now: NOW }); const p = A.page;
      const c = await p.evaluate(async () => { const L = lists(); L.forEach(l => holdRows(l, [rowKey(listRows(l)[0])], 'saw', 'T')); render(); updDelBadge();
        const board = boardOrders().map(o => o.wo); showTab('b'); render(); await new Promise(r => setTimeout(r, 80)); const bt = document.getElementById('app').innerText;
        showTab('h'); render(); await new Promise(r => setTimeout(r, 80)); const card = wo => { const c = [...document.querySelectorAll('.sh-card')].find(c => c.innerText.includes(wo)); return c ? (c.innerText.match(/⚠ \d+ waiting/) || ['none'])[0] : 'no card'; };
        const a = document.createElement('div'); renderWorkList(a, 'saw'); const saw = a.innerText;
        return { board, onBoardTxt: { W1: bt.includes('WO-W1'), W2: bt.includes('WO-W2'), W3: bt.includes('WO-W3') }, cardW1: card('WO-W1'), cardW2: card('WO-W2'), badge: document.getElementById('shipcnt').textContent, attn: [...attnMap()].map(x => x.join('=')),
          sawWaitingHdr: (saw.match(/WAITING — \d+/) || [''])[0], sawHasSingle: saw.includes('Single W1'), sawHasShared: saw.includes('Shared W2 W3') }; });
      rec('C1 shipped WO-W1 (single list) and WO-W2 (shared with live W3), each with a waiting line: neither on the Capacity Board', !c.board.includes('WO-W1') && !c.board.includes('WO-W2') && !c.onBoardTxt.W1 && !c.onBoardTxt.W2, JSON.stringify(c));
      rec('C1 live WO-W3 on the shared list is on the board', c.board.includes('WO-W3'), JSON.stringify(c.board));
      rec('C2 shared list: Shipped tab card of WO-W2 shows "⚠ 1 waiting"', c.cardW2 === '⚠ 1 waiting', JSON.stringify(c));
      // re-pointed (Tester round 1, F3 — Garry 11 Dec: a shipped job's waiting rows are "items to follow" and count again): both
      // shipped jobs with a waiting line count — WO-W1 (single list) and WO-W2 (shared list) — still never back on the board (C1).
      rec('C2 Shipped tab badge counts the shipped jobs with a waiting line (2: single-list WO-W1 is items to follow again, F3)', c.badge === '2', JSON.stringify({ badge: c.badge, attn: c.attn }));
      info('C3 single-WO shipped list with a waiting line: Shipped card / badge / saw queue', JSON.stringify({ cardW1: c.cardW1, sawHasSingle: c.sawHasSingle, sawHasShared: c.sawHasShared, waitingHdr: c.sawWaitingHdr }));
      // where can the single list's hold be released? Cutting Lists tab → list window
      const rel = await p.evaluate(async () => { showTab('l'); render(); await new Promise(r => setTimeout(r, 150)); const t = document.getElementById('app').innerText;
        return { listsTabShowsSingle: t.includes('Single W1'), listsTabWaiting: /waiting|⏸/i.test(t), holdsLeft: Object.keys(holdsOf('LS1')).length }; });
      info('C4 Cutting Lists tab — is the single shipped list (and its waiting line) reachable to release the hold?', JSON.stringify(rel));
      rec('C no page errors', !(S.errors || []).length, (S.errors || []).join(' | '));
      await A.close();
    }
    // ================= D. hand-untick + hold round trip at 7; released-and-shipped
    {
      const S = makeServer({ id: 'main', version: 1, nid: 9, settings: {}, orders: [O('WO-H7', { step: S7, cienStep: S7, delv: true }), O('WO-H8', { step: S7, cienStep: S7, delv: true }), O('WO-H9', { step: S7, cienStep: S7, delv: true, delVeh: 'VOLVO', delDay: 'Thu', delWk: W0 })] });
      const A = await open(browser, S, { now: NOW }); const p = A.page;
      await p.evaluate(() => { ['WO-H7', 'WO-H8'].forEach(w => { const o = DB.orders.find(x => x.wo === w); o.delv = false; delvMark(o); }); sched(); });
      const imp = async rowsIn => { const r = await H.importAoa(p, [HDR, ...rowsIn.map(([wo, st]) => [wo, 'Kitchen ' + wo, 'ASPECT', XD('2026-12-09'), st, 1000])]); await p.evaluate(async () => { applyImport(IMPPLAN); await new Promise(r => setTimeout(r, 200)); document.querySelectorAll('.pod-ovl').forEach(x => x.remove()); }); return r; };
      await imp([['WO-H7', '12. ON HOLD'], ['WO-H8', '12. ON HOLD'], ['WO-H9', '12. ON HOLD']]);
      const mid = await p.evaluate(() => DB.orders.map(o => o.wo + ':' + (o.cienHold ? 'hold' : '-') + ':' + (o.delv ? 'tag' : 'untag') + ':' + (o.delvOverride || '')));
      info('D hold applied', JSON.stringify(mid));
      await imp([['WO-H7', S7], ['WO-H8', S8], ['WO-H9', S9]]);
      const st = await p.evaluate(() => Object.fromEntries(DB.orders.map(o => [o.wo, { delv: !!o.delv, onDel: delOnPage(o), sh: isShipped(o), rebook: o.delRebook ? o.delRebook.why : '', hist: (o.hist || o.edits || []).slice(-3).map(h => h.what || h.t || JSON.stringify(h)).join(' | ') }])));
      rec('D1 hand-untick at 7 → hold → released at 7: stays unticked, off Deliveries', !st['WO-H7'].delv && !st['WO-H7'].onDel, JSON.stringify(st['WO-H7']));
      rec('D2 hand-untick at 7 → hold → released at 8 (higher): auto-ticked, on Deliveries', st['WO-H8'].delv && st['WO-H8'].onDel, JSON.stringify(st['WO-H8']));
      rec('D3 booked at 7 → hold → released straight to 9: shipped, NOT on Deliveries, no To plan tick, no "back from hold — rebook" note', st['WO-H9'].sh && !st['WO-H9'].onDel && !st['WO-H9'].rebook, JSON.stringify(st['WO-H9']));
      rec('D no page errors', !(S.errors || []).length, (S.errors || []).join(' | '));
      await A.close();
    }
    // ================= E. Production Manager / dashboard counts with shipped jobs hidden until Close week
    {
      const S = makeServer({ id: 'main', version: 1, nid: 9, settings: {}, orders: [
        O('WO-E1', SH(Object.assign({ delVeh: 'VOLVO', delDay: 'Tue', delWk: W0 }, STG.deliv))),     // shipped + delivered on a van this week
        O('WO-E2', Object.assign({ delVeh: 'VOLVO', delDay: 'Tue', delWk: W0 }, STG.deliv)),          // delivered, not shipped, on a van
        O('WO-E3', SH({ delVeh: 'VOLVO', delDay: 'Mon', delWk: W0 })),                                // shipped, booked, not ticked (missed?)
        O('WO-E4', { delVeh: 'VOLVO', delDay: 'Mon', delWk: W0 })] });                                  // not shipped, booked Mon, not delivered → missed
      const pm = await open(browser, S, { now: NOW, role: 'prod' });
      const pt = await pm.page.evaluate(() => document.getElementById('app').innerText);
      const dash = await open(browser, S, { now: NOW, role: 'dash' });
      const dt = await dash.page.evaluate(() => document.getElementById('app').innerText);
      info('E Production Manager screen (2 delivered this week: E1 shipped+delivered hidden, E2 delivered on van)', pt.replace(/\s+/g, ' ').slice(0, 1500));
      info('E Dashboard screen', dt.replace(/\s+/g, ' ').slice(0, 1200));
      rec('E Production Manager: shipped WO-E1 / WO-E3 not listed anywhere (hidden rule)', !/WO-E1|WO-E3/.test(pt), (pt.match(/.{0,80}WO-E[13].{0,80}/) || [''])[0]);
      rec('E Production Manager: WO-E3 (shipped, booked Mon, not ticked) NOT reported as a missed delivery', !/WO-E3/.test(pt), '');
      await pm.close(); await dash.close();
    }
    // ================= F. old data: step 9, no shippedAt, no shipBack
    {
      const S = makeServer({ id: 'main', version: 1, nid: 9, settings: {}, orders: [O('WO-OLD9', { step: S9, cienStep: S9, hours: 7, delVeh: 'VOLVO', delDay: 'Thu', delWk: W0 }), O('WO-OLD9b', { step: S9, cienStep: S9, hours: 3, delv: false })] });
      const A = await open(browser, S, { now: NOW }); const p = A.page;
      const f = await p.evaluate(async () => { showTab('b'); render(); await new Promise(r => setTimeout(r, 80)); const bt = document.getElementById('app').innerText; const o = DB.orders.find(x => x.wo === 'WO-OLD9');
        showTab('h'); render(); await new Promise(r => setTimeout(r, 80)); const sh = document.getElementById('app').innerText;
        return { board: boardOrders().map(x => x.wo), boardTxt: bt.includes('WO-OLD9'), wkHrs: wkHrs('2026-12-07'), onDel: delOnPage(o), shippedTab: sh.includes('WO-OLD9'), isShipped: isShipped(o), finished: woFinished(o) }; });
      info('F old data step 9, no shippedAt: where it shows', JSON.stringify(f));
      rec('F FACT (Coder\'s note): step 9 with no shippedAt stays on the Capacity Board and in the week hours, off Deliveries, not on the 📦 Shipped tab', f.board.includes('WO-OLD9') && f.wkHrs === 10 && !f.onDel && !f.shippedTab, JSON.stringify(f));
      // does the next import (still 9) ship it?
      await H.importAoa(p, [HDR, ['WO-OLD9', 'Kitchen WO-OLD9', 'ASPECT', XD('2026-12-09'), S9, 1000], ['WO-OLD9b', 'Kitchen WO-OLD9b', 'ASPECT', XD('2026-12-09'), S9, 1000]]);
      const g = await p.evaluate(async () => { applyImport(IMPPLAN); await new Promise(r => setTimeout(r, 200)); document.querySelectorAll('.pod-ovl').forEach(x => x.remove()); return DB.orders.map(o => o.wo + ':' + (isShipped(o) ? 'shipped' : 'not') + ':' + (boardOrders().includes(o) ? 'board' : '-')); });
      rec('F the next import still saying 9 moves it to Shipped (self-heals)', g.every(x => /:shipped:-$/.test(x)), JSON.stringify(g));
      rec('F no page errors', !(S.errors || []).length, (S.errors || []).join(' | '));
      await A.close();
    }
  } catch (e) { console.error(e); res.push(false); }
  await browser.close();
  const f = res.filter(x => !x).length; console.log((f ? 'FAILED ' : 'ALL PASS ') + (res.length - f) + '/' + res.length); process.exit(f ? 1 : 0);
})();
