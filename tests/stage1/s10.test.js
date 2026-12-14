
// re-pointed (Tester, 7 Dec 2026): "Clear All Orders" was removed on purpose (Garry: not needed going forward). The Close week
// backup checks are kept; the Clear-all checks are replaced by "there is no Clear All Orders button" (and the two buttons left in
// that top bar still work); "backup failure: user asked, cancel keeps data" now runs on Close week.
const { H, makeServer, open } = require('./srv');
const res = []; const rec = (n, ok, d) => { res.push(ok); console.log((ok ? 'PASS ' : 'FAIL ') + n + (d ? '  -> ' + d : '')); };
(async () => {
  const browser = await H.chromium.launch();
  const S = makeServer({ id: 'main', version: 1, orders: [H.order({ wo: 'WO-1-1', delv: true, delVeh: 'v1', delDay: 'Mon' }), H.order({ wo: 'WO-1-2' })], nid: 3, settings: {} });
  const A = await open(browser, S, {});
  const msgs = await A.page.evaluate(async () => {
    const seen = []; window.confirm = m => { seen.push(m); return true; }; window.prompt = m => { seen.push(m); return 'DELETE'; };
    showTab('d'); document.getElementById('btn-delreset').click(); await new Promise(r => setTimeout(r, 800));
    return seen;
  });
  rec('confirm text (Close week) mentions backup', msgs.length >= 1 && msgs.every(m => /backup/i.test(m)), msgs.map(m => m.slice(0, 60)).join(' || '));
  // (Tester, 10 Nov — "Close week" replaces "Clear Week — Start Fresh", Garry 9 Nov: the backup reason names the week)
  rec('backup row taken before Close week (reason names the week)', S.backups.length === 1 && S.backups[0].orders_count === 2 && /Close week Wk \d+/.test(S.backups[0].reason), S.backups.map(b => b.reason + ':' + b.orders_count).join());
  // there is no Clear All Orders button — anywhere on the office screens
  const ui = await A.page.evaluate(async () => {
    const out = { tabs: {} };
    for (const t of ['b', 'd', 'h', 'l', 'i', 'x', 's']) { try { showTab(t); } catch (e) { out.tabs[t] = 'ERR ' + e; continue; } await new Promise(r => setTimeout(r, 150));
      out.tabs[t] = !!document.getElementById('btn-clearall') || /Clear All Orders/i.test(document.body.innerText); }
    showTab('b'); await new Promise(r => setTimeout(r, 150));
    const btns = [...document.querySelectorAll('button')].map(b => b.textContent.trim());
    out.pwo = btns.includes('＋ New Work Order'); out.snap = btns.includes('📸 Offline Snapshot');
    return out;
  });
  rec('there is no Clear All Orders button (no #btn-clearall, no "Clear All Orders" text on any office tab)', Object.values(ui.tabs).every(v => v === false), JSON.stringify(ui.tabs));
  rec('the board top bar still has ＋ New Work Order and 📸 Offline Snapshot', ui.pwo && ui.snap, JSON.stringify(ui));
  await A.page.waitForTimeout(1500);
  rec('no orders were deleted (2 jobs on the server)', S.row.orders.length === 2, S.row.orders.length + '');
  // backup failure -> asked, can cancel (Close week)
  S.noBackupTable = true; S.row.orders = [H.order({ wo: 'WO-9', delv: true, delVeh: 'VOLVO', delDay: 'Mon' })]; S.row.version++;
  const r = await A.page.evaluate(async () => { await loadDB(); const seen = []; window.confirm = m => { seen.push(m); return !/FAILED/.test(m); }; window.prompt = () => 'Tester';
    showTab('d'); document.getElementById('btn-delreset').click(); await new Promise(r => setTimeout(r, 800)); const o = DB.orders.find(x => x.wo === 'WO-9');
    return { seen, n: DB.orders.length, veh: o && o.delVeh, day: o && o.delDay, arc: Object.keys(DB.delArchive || {}).length }; });
  rec('backup failure: user asked, cancel keeps data (Close week: job still on its van, nothing archived)', r.n === 1 && r.seen.some(m => /FAILED/.test(m)) && r.veh === 'VOLVO' && r.day === 'Mon', JSON.stringify(r).slice(0, 300));
  rec('no page errors', !(S.errors || []).length && !(A.server && (A.server.errors || []).length), (S.errors || []).join(' | '));
  await browser.close();
  const f = res.filter(x => !x).length;
  console.log(f + ' failed of ' + res.length); process.exit(f ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
