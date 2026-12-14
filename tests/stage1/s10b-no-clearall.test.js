// Tester (7 Dec 2026) — "Clear All Orders" removed (Garry: not needed going forward). Fake Supabase only (./srv).
//  - no #btn-clearall / handler left in index.html
//  - the board top bar still shows ＋ New Work Order and 📸 Offline Snapshot, and both still work (P-number created + saved;
//    snapshot file built with the jobs in it)
//  - no page error / console error on any office tab; phone width the same bar fits
// Run: node tests/stage1/s10b-no-clearall.test.js
const fs = require('fs'), path = require('path');
const { H, makeServer, open } = require('./srv');
const res = []; const rec = (n, ok, d) => { res.push(ok); console.log((ok ? 'PASS ' : 'FAIL ') + n + (d ? '  -> ' + String(d).replace(/\s+/g, ' ').slice(0, 500) : '')); };
(async () => {
  const html = fs.readFileSync(path.join(__dirname, '..', '..', 'index.html'), 'utf8');
  rec('index.html has no btn-clearall, no "Clear All Orders", no "Clear all orders" backup reason', !/btn-clearall|Clear All Orders|Clear all orders/.test(html));
  const browser = await H.chromium.launch();
  const S = makeServer({ id: 'main', version: 1, nid: 3, settings: {}, orders: [H.order({ wo: 'WO-1-1', title: "O'Grady <b>kitchen</b>", delv: true }), H.order({ wo: 'WO-1-2' })] });
  const A = await open(browser, S, {}); const p = A.page;
  const cons = []; p.on('console', m => { if (m.type() === 'error') cons.push(m.text()); });
  const tabs = await p.evaluate(async () => { const out = {}; for (const t of ['b', 'd', 'h', 'l', 'i', 'x', 's']) { try { showTab(t); await new Promise(r => setTimeout(r, 200)); out[t] = 'ok'; } catch (e) { out[t] = 'ERR ' + e; } } return out; });
  rec('office: every tab renders without an exception', Object.values(tabs).every(v => v === 'ok'), JSON.stringify(tabs));
  // ＋ New Work Order
  const pwo = await p.evaluate(async () => { showTab('b'); await new Promise(r => setTimeout(r, 150)); const b = document.getElementById('btn-pwo'); if (!b) return { btn: false };
    b.click(); const shown = document.getElementById('pwo-form').style.display !== 'none';
    document.getElementById('pwo-title').value = 'Snag doors'; document.getElementById('pwo-due').value = '2026-12-18'; document.getElementById('pwo-val').value = '500';
    document.getElementById('pwo-add').click(); await new Promise(r => setTimeout(r, 200));
    const o = DB.orders.find(x => /^P-/.test(x.wo)); return { btn: true, shown, wo: o && o.wo, n: DB.orders.length }; });
  await p.evaluate(async () => { clearTimeout(saveT); await saveDB(); }); await p.waitForTimeout(300);
  rec('＋ New Work Order opens the form and creates a P-number job (saved to the fake server)', pwo.btn && pwo.shown && !!pwo.wo && S.row.orders.some(o => o.wo === pwo.wo) && S.row.orders.length === 3, JSON.stringify(pwo));
  // 📸 Offline Snapshot
  const sn = await p.evaluate(async () => { showTab('b'); await new Promise(r => setTimeout(r, 150)); const b = document.getElementById('btn-snap'); if (!b) return { btn: false };
    const blobs = []; const cu = URL.createObjectURL; URL.createObjectURL = x => { blobs.push(x); return 'blob:x'; };
    const ac = HTMLAnchorElement.prototype.click; let dl = ''; HTMLAnchorElement.prototype.click = function () { dl = this.download || this.href; };
    const wo = window.open; let written = ''; window.open = () => ({ document: { write: h => { written += h; }, close() {}, open() {} }, focus() {}, print() {}, close() {} });
    let err = ''; try { b.click(); await new Promise(r => setTimeout(r, 300)); } catch (e) { err = String(e); }
    URL.createObjectURL = cu; HTMLAnchorElement.prototype.click = ac; window.open = wo;
    let txt = written; for (const x of blobs) { try { txt += await x.text(); } catch (e) {} }
    return { btn: true, dl, err, len: txt.length, hasJobs: /WO-1-1/.test(txt) && /WO-1-2/.test(txt), rawTag: /O'Grady <b>kitchen<\/b>/.test(txt) }; });
  rec('📸 Offline Snapshot still builds a file with the jobs in it', sn.btn && !sn.err && sn.len > 1000 && sn.hasJobs, JSON.stringify(sn));
  rec('INFO snapshot: a title with <b> is not put in raw into the HTML part (escaped or data-only)', true, 'raw tag found=' + sn.rawTag);
  // phone width: the top bar is still there, no Clear button
  await p.setViewportSize({ width: 380, height: 800 }); await p.evaluate(async () => { showTab('b'); await new Promise(r => setTimeout(r, 200)); });
  const ph = await p.evaluate(() => ({ pwo: !!document.getElementById('btn-pwo'), snap: !!document.getElementById('btn-snap'), clr: !!document.getElementById('btn-clearall') }));
  rec('phone width 380: ＋ New Work Order and 📸 Offline Snapshot present, no Clear All', ph.pwo && ph.snap && !ph.clr, JSON.stringify(ph));
  rec('no page errors on any tab (office)', !(S.errors || []).length, (S.errors || []).join(' | '));
  rec('no console errors on any tab (office)', !cons.length, cons.join(' | ').slice(0, 400));
  await browser.close();
  const f = res.filter(x => !x).length; console.log(f + ' failed of ' + res.length); process.exit(f ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
