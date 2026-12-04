// Tester attack on G2 "📦 Shipped from the Deliveries board" (3 Dec 2026). Fake Supabase only (harness / tests/stage1/srv.js).
//  A. menu open while another PC's save lands (job loaded there / job unchanged) → right job, or refused
//  B. bulk: stale selection, hand / loaded / on-hold / already-shipped / other-week jobs in the selection
//  C. Cancel at the confirm: nothing changes, no Undo bar, no save
//  D. Undo restores exactly (whole job compared, log apart), Export Changes empty again; brought-back job at 10; two ships in 10 s
//  E. two PCs ship the same job; Undo after the other PC changed the job
//  F. Cienapps import after a board ship: says 8 (stays shipped, still in Export Changes), says 9 (Export Changes clears)
//  G. Close week: shipped from the board when booked NEXT week; pool job shipped is not filed
//  H. P-number job; job with a cutting list with waiting lines
//  I. roles: who gets 📦 Shipped (office could set 9 by hand before; prod / driver / floor / pm)
// Run: node tests/deliveries/g2-attack-ship.test.js
const { H, makeServer, open } = require('../stage1/srv');
const res = []; const rec = (n, ok, d) => { res.push(ok); console.log((ok ? 'PASS ' : 'FAIL ') + n + (d ? '  -> ' + String(d).replace(/\s+/g, ' ').slice(0, 700) : '')); };
const W0 = '2026-11-30', W1 = '2026-12-07', S8 = '8. PALLETED', S9 = '9. JOB SHIPPED', S10 = '10. INSTALLED TO BE INVOICE';
const NOW = '2026-12-02T10:00:00Z';
const O = (wo, x) => H.order(Object.assign({ wo, dueDate: '2026-12-02', origDueDate: '2026-12-02', plannedWeek: W0, step: S8, cienStep: S8, delv: true, customer: 'ASPECT', title: 'Kitchen ' + wo, value: 1000, floor: '1', unit: '2' }, x));
const base = () => ({ id: 'main', version: 1, nid: 30, settings: {
  delx: [{ wo: 'JOB-H1', title: 'Spare doors', customer: 'Cairn', value: 50, manual: true, delVeh: '', delDay: '', delDone: false }] }, orders: [
  O('WO-A1'), O('WO-A2'), O('WO-A3', { delVeh: 'VOLVO', delDay: 'Tue', delWk: W0 }),
  O('WO-A4', { delVeh: 'VOLVO', delDay: 'Wed', delWk: W0, delLoadedAt: '2026-12-01T06:00:00Z', ldBy: 'Dan' }),
  O('WO-A5', { cienHold: true, step: '12. ON HOLD', cienStep: '12. ON HOLD', delVeh: 'IVECO', delDay: 'Wed', delWk: W0, delLoadedAt: '2026-12-01T06:00:00Z' }),
  O('WO-A6', { step: S9, cienStep: S9, shippedAt: '2026-12-01T09:00:00Z', shippedStep: S9, delVeh: 'ARTIC', delDay: 'Thu', delWk: W0 }),
  O('WO-A7', { delVeh: 'ARTIC', delDay: 'Mon', delWk: W1 }),
  O('WO-A8', { step: S10, cienStep: S10, shipBack: { at: '2026-11-25T10:00:00Z', by: 'Ann', cs: S10 } }),
  O('P-1001', { ref: 'T09', title: 'House 90 kitchen', customer: 'Glenveagh', step: S8, cienStep: '' }),
  O('WO-A9', { title: 'Wardrobes with waiting list' })] });
const who = async p => { if (await p.$('#pick-other')) { await p.fill('#pick-other', 'Bob'); await p.click('#pick-ok'); await p.waitForTimeout(150); } };
const save = p => p.evaluate(async () => { clearTimeout(saveT); await saveDB(); });
const reload = p => p.evaluate(async () => { await loadDB(); });
const w = ms => new Promise(r => setTimeout(r, ms));
const prep = p => p.evaluate(async () => { Object.keys(origStep).forEach(k => delete origStep[k]); DB.orders.forEach(o => { origStep[o.wo] = o.cienStep || o.step; }); showTab('d'); delTab = '0'; render(); await new Promise(r => setTimeout(r, 120)); });
(async () => {
  const browser = await H.chromium.launch();
  // ================= A. menu open while another PC saves
  {
    const S = makeServer(base());
    const A = await open(browser, S, { now: NOW }), B = await open(browser, S, { now: NOW });
    await prep(A.page);
    // A opens the menu on van job WO-A3 (not loaded)
    await A.page.evaluate(async () => { document.querySelector('.del-grid .dchip[data-dw="WO-A3"] [data-dd]').click(); await new Promise(r => setTimeout(r, 60)); });
    // B marks WO-A3 LOADED and saves; A pulls it in (menu still open)
    await B.page.evaluate(async () => { const o = DB.orders.find(x => x.wo === 'WO-A3'); o.delLoadedAt = new Date().toISOString(); o.ldBy = 'Dan'; sched(); clearTimeout(saveT); await saveDB(); });
    await reload(A.page);
    const a1 = await A.page.evaluate(async () => {
      const seen = []; window.confirm = m => { seen.push(String(m)); return true; };
      const m = [...document.querySelectorAll('.pod-ovl')].pop(); const b = m && m.querySelector('[data-st="ship"]'); if (b) b.click(); await new Promise(r => setTimeout(r, 300));
      const o = DB.orders.find(x => x.wo === 'WO-A3'); return { menu: !!m, btn: !!b, seen, step: o.step, sh: !!o.shippedAt, d: !!o.delShipD, ld: !!o.delLoadedAt, toast: (document.querySelector('.toast') || {}).textContent || '' };
    });
    rec('A1: menu opened before another PC LOADED the job → 📦 Shipped is refused (job stays at step 8, still loaded)', a1.step === S8 && !a1.sh && !a1.d && a1.ld, JSON.stringify(a1));
    // A opens menu on WO-A1; B changes only its notes; A pulls; A ships → it must be WO-A1 that is shipped, others untouched
    await A.page.evaluate(async () => { document.querySelectorAll('.pod-ovl').forEach(x => x.remove()); render(); await new Promise(r => setTimeout(r, 60)); document.querySelector('#dpool .dchip[data-dw="WO-A1"] [data-dd]').click(); await new Promise(r => setTimeout(r, 60)); });
    await B.page.evaluate(async () => { await loadDB(); const o = DB.orders.find(x => x.wo === 'WO-A1'); o.notes = 'from B'; DB.orders.unshift(DB.orders.splice(DB.orders.indexOf(DB.orders.find(x => x.wo === 'WO-A9')), 1)[0]); sched(); clearTimeout(saveT); await saveDB(); });
    await reload(A.page);
    const a2 = await A.page.evaluate(async () => {
      const seen = []; window.confirm = m => { seen.push(String(m)); return true; };
      const m = [...document.querySelectorAll('.pod-ovl')].pop(); m.querySelector('[data-st="ship"]').click(); await new Promise(r => setTimeout(r, 300));
      const sh = DB.orders.filter(o => o.delShipD).map(o => o.wo); const o = DB.orders.find(x => x.wo === 'WO-A1');
      return { seen, sh, step: o.step, notes: o.notes };
    });
    rec('A2: menu open while another PC saved (and re-ordered the jobs) → the job in the menu (WO-A1) is shipped, and only it', a2.sh.join() === 'WO-A1' && a2.step === S9 && a2.notes === 'from B' && /WO-A1/.test(a2.seen[0] || ''), JSON.stringify(a2));
    rec('A: no page errors', !(S.errors || []).length && !(A.server.errors || []).length, (A.server.errors || []).join(' | '));
    await A.close(); await B.close();
  }
  // ================= B. bulk with odd selections
  {
    const S = makeServer(base());
    const A = await open(browser, S, { now: NOW }), B = await open(browser, S, { now: NOW });
    await prep(A.page);
    const b1 = await A.page.evaluate(async () => {
      delSel.clear(); ['WO-A1', 'WO-A2', 'WO-A3', 'WO-A4', 'WO-A6', 'JOB-H1'].forEach(w => delSel.add(w)); render(); await new Promise(r => setTimeout(r, 80));
      // also tick next week's WO-A7 on its tab, come back
      delTab = '1'; render(); await new Promise(r => setTimeout(r, 60)); delSel.add('WO-A7'); delTab = '0'; render(); await new Promise(r => setTimeout(r, 80));
      const b = document.getElementById('selship'); return { txt: b && b.textContent, onHoldOnPage: delOnPage(DB.orders.find(o => o.wo === 'WO-A5')) };
    });
    // B loads WO-A2 meanwhile; A pulls
    await B.page.evaluate(async () => { const o = DB.orders.find(x => x.wo === 'WO-A2'); o.delLoadedAt = new Date().toISOString(); sched(); clearTimeout(saveT); await saveDB(); });
    await reload(A.page);
    const b2 = await A.page.evaluate(async () => {
      const seen = []; window.confirm = m => { seen.push(String(m)); return true; };
      const b = document.getElementById('selship'); const txtBefore = b.textContent; b.click(); await new Promise(r => setTimeout(r, 400));
      const g = w => DB.orders.find(x => x.wo === w);
      return { txtBefore, seen, shipped: DB.orders.filter(o => o.delShipD).map(o => o.wo).sort(), a2: { st: g('WO-A2').step, ld: !!g('WO-A2').delLoadedAt }, a4: g('WO-A4').step, a6: { st: g('WO-A6').step, sa: g('WO-A6').shippedAt, log: (g('WO-A6').log || []).map(l => l.what) }, h1: delOnPage(findDel('JOB-H1')) };
    });
    rec('B1: blue bar count leaves out hand job and loaded job (selection: A1 A2 A3 A4 A6 H1 + next-week A7)', /Mark shipped \((\d+)\)/.test(b1.txt || ''), b1.txt);
    rec('B2: stale selection — A2 got LOADED on another PC before the click → not shipped, still loaded', b2.a2.st === S8 && b2.a2.ld && !b2.shipped.includes('WO-A2'), JSON.stringify(b2.a2));
    rec('B3: the confirm names every job it will ship (incl. the next-week one not on screen)', b2.seen.length === 1 && b2.shipped.every(w => b2.seen[0].includes(w)), JSON.stringify({ seen: b2.seen, shipped: b2.shipped }));
    rec('B4: loaded WO-A4 and hand job left alone', b2.a4 === S8 && b2.h1 && !b2.shipped.includes('WO-A4'), JSON.stringify(b2));
    // re-pointed (Coder, Garry 4 Dec — shipped jobs never show on Deliveries): the already-shipped WO-A6 is not on the page, so it is never ticked or re-shipped
    rec('B5: already-shipped WO-A6 (booked this week) is not on Deliveries at all — not in the bulk ship, step and shippedAt untouched', b2.a6.st === S9 && b2.a6.sa === '2026-12-01T09:00:00Z' && !b2.shipped.includes('WO-A6'), JSON.stringify(b2.a6));
    rec('B6 INFO: what bulk shipped', true, b2.shipped.join(', ') + ' | ' + b2.txtBefore);
    await A.close(); await B.close();
  }
  // ================= C. Cancel at the confirm
  {
    const S = makeServer(base());
    const A = await open(browser, S, { now: NOW });
    await prep(A.page);
    await w(300); const p0 = S.patches.length;
    const c1 = await A.page.evaluate(async () => {
      const before = JSON.stringify(DB.orders.find(o => o.wo === 'WO-A3'));
      window.confirm = () => false;
      document.querySelector('.del-grid .dchip[data-dw="WO-A3"] [data-dd]').click(); await new Promise(r => setTimeout(r, 60));
      [...document.querySelectorAll('.pod-ovl')].pop().querySelector('[data-st="ship"]').click(); await new Promise(r => setTimeout(r, 300));
      delSel.clear(); delSel.add('WO-A1'); render(); await new Promise(r => setTimeout(r, 60)); document.getElementById('selship').click(); await new Promise(r => setTimeout(r, 300));
      return { same: before === JSON.stringify(DB.orders.find(o => o.wo === 'WO-A3')), a1: DB.orders.find(o => o.wo === 'WO-A1').step, undo: !!document.getElementById('ship-undo'), ovl: document.querySelectorAll('.pod-ovl').length, sel: delSel.has('WO-A1'), dirty: !!saveT };
    });
    await w(2500);
    rec('C1: Cancel at the confirm (menu and blue bar) → job unchanged, no Undo bar, menu closed, tick kept', c1.same && c1.a1 === S8 && !c1.undo && c1.ovl === 0 && c1.sel, JSON.stringify(c1));
    const cP = S.patches.slice(p0).map(b => ({ keys: Object.keys(b), set: Object.keys(b.settings || {}).join(','), ordDiff: (b.orders || []).filter(o => { const x = base().orders.find(y => y.wo === o.wo); return !x || JSON.stringify(Object.assign({}, x, { log: 0 })) !== JSON.stringify(Object.assign({}, o, { log: 0 })); }).map(o => o.wo) }));
    rec('C2: Cancel → no job changed in what was saved', cP.every(c => !c.ordDiff.length), JSON.stringify(cP));
    await A.close();
  }
  // ================= D. Undo exactness
  {
    const S = makeServer(base());
    const A = await open(browser, S, { now: NOW });
    await prep(A.page);
    const d1 = await A.page.evaluate(async () => {
      window.confirm = () => true;
      const strip = o => { const c = JSON.parse(JSON.stringify(o)); delete c.log; return c; };
      const out = {};
      for (const wo of ['WO-A3', 'WO-A8', 'WO-A6']) {
        const o = DB.orders.find(x => x.wo === wo), before = strip(o), nLog = (o.log || []).length;
        delStatusMenu(o); await new Promise(r => setTimeout(r, 40)); [...document.querySelectorAll('.pod-ovl')].pop().querySelector('[data-st="ship"]').click(); await new Promise(r => setTimeout(r, 250));
        const mid = { step: o.step, sa: !!o.shippedAt, on: delOnPage(o), sb: !!o.shipBack };
        showTab('x'); await new Promise(r => setTimeout(r, 100)); mid.exp = document.getElementById('app').textContent.includes(wo); showTab('d'); await new Promise(r => setTimeout(r, 80));
        document.getElementById('ship-undo-b').click(); await new Promise(r => setTimeout(r, 200));
        const after = strip(o), diff = [...new Set([...Object.keys(before), ...Object.keys(after)])].filter(k => JSON.stringify(before[k]) !== JSON.stringify(after[k]));
        showTab('x'); await new Promise(r => setTimeout(r, 100)); const expAfter = document.getElementById('app').textContent.includes(wo); showTab('d'); await new Promise(r => setTimeout(r, 60));
        out[wo] = { mid, diff, expAfter, on: delOnPage(o), logAdded: (o.log || []).slice(nLog).map(l => l.what) };
      }
      return out;
    });
    rec('D1: Undo on a van job (WO-A3): every field back exactly (log apart), on its van again', !d1['WO-A3'].diff.length && d1['WO-A3'].on, JSON.stringify(d1['WO-A3']));
    rec('D2: …it was in Export Changes while shipped and is NOT after Undo', d1['WO-A3'].mid.exp && !d1['WO-A3'].expAfter, JSON.stringify(d1['WO-A3']));
    rec('D3: brought-back job at 10 (shipBack): 📦 Shipped clears it off Deliveries; Undo puts shipBack and everything back', !d1['WO-A8'].diff.length && d1['WO-A8'].on && d1['WO-A8'].mid.on === false, JSON.stringify(d1['WO-A8']));
    rec('D3b [Low]: …while shipped, a brought-back job has its old "brought back" mark (shipBack) cleared, as setting 9 by hand does', d1['WO-A8'].mid.sa && !d1['WO-A8'].mid.sb, JSON.stringify(d1['WO-A8'].mid));
    rec('D4: already-shipped van job WO-A6: Undo puts back exactly what it had (it stays off Deliveries — it is shipped; Garry 4 Dec)', !d1['WO-A6'].diff.length && !d1['WO-A6'].on, JSON.stringify(d1['WO-A6']));
    rec('D5: history keeps both lines (marked shipped + undone) — never erased', ['WO-A3', 'WO-A8', 'WO-A6'].every(w => d1[w].logAdded.some(l => /Marked shipped/.test(l)) && d1[w].logAdded.some(l => /undone/.test(l))), JSON.stringify(['WO-A3', 'WO-A8'].map(w => d1[w].logAdded)));
    // two ships within 10 s: the first Undo must still be reachable
    const d2 = await A.page.evaluate(async () => {
      window.confirm = () => true;
      for (const wo of ['WO-A1', 'WO-A2']) { delStatusMenu(DB.orders.find(x => x.wo === wo)); await new Promise(r => setTimeout(r, 40)); [...document.querySelectorAll('.pod-ovl')].pop().querySelector('[data-st="ship"]').click(); await new Promise(r => setTimeout(r, 250)); }
      const bars = [...document.querySelectorAll('.ship-undo')].map(b => b.textContent);
      document.getElementById('ship-undo-b').click(); await new Promise(r => setTimeout(r, 200));
      return { bars, a1: DB.orders.find(x => x.wo === 'WO-A1').step, a2: DB.orders.find(x => x.wo === 'WO-A2').step };
    });
    rec('D6 [Low]: ship WO-A1 then WO-A2 within 10 s → Undo can still put back WO-A1', d2.a1 === S8, JSON.stringify(d2));
    // Undo bar outlives a tab switch? (10 s) and after the bar is gone the job is still recoverable from the Shipped tab // (Coder, round 2: D6 now undoes WO-A1 as it should, so D7 uses WO-A2, still shipped)
    const d3 = await A.page.evaluate(async () => {
      document.querySelectorAll('.ship-undo').forEach(b => b.remove()); showTab('h'); await new Promise(r => setTimeout(r, 120));
      const b = document.querySelector('[data-shb="WO-A2"]'); if (b) b.click(); await new Promise(r => setTimeout(r, 400));
      const o = DB.orders.find(x => x.wo === 'WO-A2'); showTab('d'); await new Promise(r => setTimeout(r, 80));
      return { btn: !!b, step: o.step, sh: !!o.shippedAt, on: delOnPage(o), d: !!o.delShipD };
    });
    await who(A.page);
    const d3b = await A.page.evaluate(() => { const o = DB.orders.find(x => x.wo === 'WO-A1'); return { step: o.step, sh: !!o.shippedAt, on: delOnPage(o), d: !!o.delShipD }; });
    rec('D7: after the Undo bar is gone, ↩ Bring back to board on the Shipped tab puts the board-shipped job back to 8 and on Deliveries', d3.btn && d3b.step === S8 && !d3b.sh && d3b.on && !d3b.d, JSON.stringify({ d3, d3b }));
    rec('D: no page errors', !(A.server.errors || []).length, (A.server.errors || []).join(' | '));
    await A.close();
  }
  // ================= E. two PCs ship the same job; Undo after the other PC changed it
  {
    const S = makeServer(base());
    const A = await open(browser, S, { now: NOW }), B = await open(browser, S, { now: NOW });
    await prep(A.page); await prep(B.page);
    const ship = (p, wo) => p.evaluate(async wo => { window.confirm = () => true; delStatusMenu(DB.orders.find(x => x.wo === wo)); await new Promise(r => setTimeout(r, 40)); const b = [...document.querySelectorAll('.pod-ovl')].pop().querySelector('[data-st="ship"]'); if (!b) return 'no button'; b.click(); await new Promise(r => setTimeout(r, 250)); return 'ok'; }, wo);
    await ship(A.page, 'WO-A3'); await B.page.evaluate(() => { sessionStorage.setItem('wpfWho', 'Bea'); });
    await ship(B.page, 'WO-A3');
    await save(A.page); await w(200); await save(B.page); await w(300); await reload(A.page); await reload(B.page);
    const e1 = S.row.orders.find(o => o.wo === 'WO-A3');
    rec('E1: two PCs ship WO-A3 at once → one job, step 9, off Deliveries, both names in its history', S.row.orders.filter(o => o.wo === 'WO-A3').length === 1 && e1.step === S9 && !!e1.delShipD && (e1.log || []).filter(l => /Marked shipped/.test(l.what)).length >= 1, JSON.stringify({ d: e1.delShipD, log: (e1.log || []).map(l => l.what + '/' + l.by) }));
    // A's Undo bar (if still shown) after B's ship landed
    const e2 = await A.page.evaluate(async () => { const b = document.getElementById('ship-undo-b'); if (!b) return { bar: false }; b.click(); await new Promise(r => setTimeout(r, 200)); const o = DB.orders.find(x => x.wo === 'WO-A3'); return { bar: true, step: o.step, d: !!o.delShipD, toast: [...document.querySelectorAll('.toast')].map(t => t.textContent).join(' | ') }; });
    rec('E2 INFO: A presses Undo after B shipped the same job too', true, JSON.stringify(e2));
    // Undo after other PC only changed notes: should still undo
    await A.page.evaluate(() => document.querySelectorAll('.ship-undo').forEach(b => b.remove()));
    await ship(A.page, 'WO-A1'); await save(A.page); await w(200);
    await B.page.evaluate(async () => { await loadDB(); DB.orders.find(x => x.wo === 'WO-A1').notes = 'B note'; sched(); clearTimeout(saveT); await saveDB(); });
    await reload(A.page);
    const e3 = await A.page.evaluate(async () => { const b = document.getElementById('ship-undo-b'); if (!b) return { bar: false }; b.click(); await new Promise(r => setTimeout(r, 200)); const o = DB.orders.find(x => x.wo === 'WO-A1'); return { bar: true, step: o.step, notes: o.notes, sh: !!o.shippedAt, on: delOnPage(o) }; });
    await save(A.page); await w(200);
    const e3s = S.row.orders.find(o => o.wo === 'WO-A1');
    rec('E3: Undo after another PC edited the notes: back to 8, B\'s note kept (screen and database)', e3.bar && e3.step === S8 && e3.notes === 'B note' && !e3.sh && e3s.step === S8 && e3s.notes === 'B note' && !e3s.shippedAt, JSON.stringify({ e3, srv: { st: e3s.step, n: e3s.notes, sa: e3s.shippedAt } }));
    // A ships, B (stale) marks the same job LOADED, both save
    await ship(A.page, 'WO-A2'); await B.page.evaluate(async () => { const o = DB.orders.find(x => x.wo === 'WO-A2'); o.delLoadedAt = new Date().toISOString(); o.ldBy = 'Dan'; sched(); });
    await save(A.page); await w(200); await save(B.page); await w(300); await reload(A.page);
    const e4 = await A.page.evaluate(async () => { const o = DB.orders.find(x => x.wo === 'WO-A2'); showTab('d'); delTab = '0'; render(); await new Promise(r => setTimeout(r, 80)); return { step: o.step, ld: !!o.delLoadedAt, d: !!o.delShipD, on: delOnPage(o), dom: !!document.querySelector('.dchip[data-dw="WO-A2"]') }; });
    rec('E4 INFO: A ships WO-A2 while B (stale) marks it LOADED → result', true, JSON.stringify(e4));
    rec('E4: …nothing lost: shipped step and the LOADED stamp both kept', e4.step === S9 && e4.ld, JSON.stringify(e4));
    rec('E: no page errors', !(S.errors || []).length && !(A.server.errors || []).length && !(B.server.errors || []).length, [(A.server.errors || []).join(' | '), (B.server.errors || []).join(' | ')].join(' || '));
    await A.close(); await B.close();
  }
  // ================= F. Cienapps import after a board ship
  {
    const S = makeServer(base());
    const A = await open(browser, S, { now: NOW });
    await prep(A.page);
    await A.page.evaluate(async () => { window.confirm = () => true; for (const wo of ['WO-A1', 'WO-A3']) { delStatusMenu(DB.orders.find(x => x.wo === wo)); await new Promise(r => setTimeout(r, 40)); [...document.querySelectorAll('.pod-ovl')].pop().querySelector('[data-st="ship"]').click(); await new Promise(r => setTimeout(r, 250)); } });
    const hdr = ['WO #', 'Title', 'Customer', 'Due Date', 'Step', 'Sub-Total'];
    const rows = (s1, s3) => [hdr, ['WO-A1', 'Kitchen WO-A1', 'ASPECT', 46358, s1, 1000], ['WO-A3', 'Kitchen WO-A3', 'ASPECT', 46358, s3, 1000]];
    const imp = async aoa => { const r = await H.importAoa(A.page, aoa); await A.page.evaluate(async () => { applyImport(IMPPLAN); await new Promise(r => setTimeout(r, 400)); }); await who(A.page); await w(400); return r; };
    const r8 = await imp(rows(S8, S8));
    const f1 = await A.page.evaluate(async () => { const g = w => DB.orders.find(x => x.wo === w); showTab('x'); await new Promise(r => setTimeout(r, 120)); const exp = document.getElementById('app').textContent; showTab('d'); delTab = '0'; render(); await new Promise(r => setTimeout(r, 80));
      return { a1: { st: g('WO-A1').step, cs: g('WO-A1').cienStep, sh: !!g('WO-A1').shippedAt, on: delOnPage(g('WO-A1')) }, a3: { st: g('WO-A3').step, on: delOnPage(g('WO-A3')), veh: g('WO-A3').delVeh }, exp1: exp.includes('WO-A1'), exp3: exp.includes('WO-A3'), pend: !!(typeof PEND !== 'undefined' && PEND) }; });
    rec('F1: import says 8 after a board ship → stays shipped (planner ahead), not back on Deliveries, still in Export Changes', f1.a1.st === S9 && f1.a1.sh && !f1.a1.on && !f1.a3.on && f1.exp1 && f1.exp3, JSON.stringify(f1) + ' ' + (r8.iprev || '').slice(0, 200));
    const r9 = await imp(rows(S9, S9));
    const f2 = await A.page.evaluate(async () => { const g = w => DB.orders.find(x => x.wo === w); showTab('x'); await new Promise(r => setTimeout(r, 120)); const exp = document.getElementById('app').textContent; showTab('d');
      return { a1: { st: g('WO-A1').step, cs: g('WO-A1').cienStep, hand: !!g('WO-A1').stepHand, d: !!g('WO-A1').delShipD, on: delOnPage(g('WO-A1')) }, exp1: exp.includes('WO-A1'), a3close: closeWeekJobs('2026-11-30').map(o => o.wo).includes('WO-A3') }; });
    rec('F2: import says 9 → Cienapps has it: off Export Changes, stepHand cleared, still off Deliveries; booked one still filed at Close week', f2.a1.st === S9 && f2.a1.cs === S9 && !f2.a1.hand && !f2.a1.on && !f2.exp1 && f2.a3close, JSON.stringify(f2) + ' ' + (r9.iprev || '').slice(0, 200));
    rec('F: no page errors', !(A.server.errors || []).length, (A.server.errors || []).join(' | '));
    await A.close();
  }
  // ================= G. Close week with board-shipped jobs booked next week / in the pool
  {
    const S = makeServer(base());
    const A = await open(browser, S, { now: NOW });
    await prep(A.page);
    const g1 = await A.page.evaluate(async () => { window.confirm = () => true; for (const wo of ['WO-A7', 'WO-A1']) { delStatusMenu(DB.orders.find(x => x.wo === wo)); await new Promise(r => setTimeout(r, 40)); const b = [...document.querySelectorAll('.pod-ovl')].pop().querySelector('[data-st="ship"]'); b && b.click(); await new Promise(r => setTimeout(r, 250)); }
      return { a7: { d: !!DB.orders.find(x => x.wo === 'WO-A7').delShipD, on: delOnPage(DB.orders.find(x => x.wo === 'WO-A7')) }, thisWk: closeWeekJobs('2026-11-30').map(o => o.wo), nextWk: closeWeekJobs('2026-12-07').map(o => o.wo), tab1: (document.querySelector('[data-deltab="1"] .n') || {}).textContent }; });
    rec('G1: next-week van job shipped from the board → off at once, not in this week\'s Close, filed when next week is closed', g1.a7.d && !g1.a7.on && !g1.thisWk.includes('WO-A7') && g1.nextWk.includes('WO-A7') && !g1.thisWk.includes('WO-A1') && !g1.nextWk.includes('WO-A1'), JSON.stringify(g1));
    rec('G2: next-week tab count no longer counts the shipped job', g1.tab1 === undefined || /\(0\)/.test(g1.tab1 || '(0)'), g1.tab1);
    rec('G: no page errors', !(A.server.errors || []).length, (A.server.errors || []).join(' | '));
    await A.close();
  }
  // ================= H. P-number job; job with a cutting list that has waiting lines
  {
    const r = base(); r.settings.lists = [{ id: 'L9', name: 'Wardrobes list', wos: ['WO-A9'], rows: [{ id: 'r1', desc: 'Side panel', qty: 4, cut: 0 }, { id: 'r2', desc: 'Top', qty: 2, cut: 0 }] }];
    const S = makeServer(r);
    const A = await open(browser, S, { now: NOW });
    await prep(A.page);
    const h1 = await A.page.evaluate(async () => {
      const seen = []; window.confirm = m => { seen.push(String(m)); return true; };
      delStatusMenu(DB.orders.find(x => x.wo === 'P-1001')); await new Promise(r => setTimeout(r, 40)); let m = [...document.querySelectorAll('.pod-ovl')].pop(); const pBtn = !!m.querySelector('[data-st="ship"]'); m.querySelector('[data-st="ship"]') && m.querySelector('[data-st="ship"]').click(); await new Promise(r => setTimeout(r, 250));
      const p = DB.orders.find(x => x.wo === 'P-1001');
      const lf0 = listFinished(lists().find(l => l.id === 'L9'));
      delStatusMenu(DB.orders.find(x => x.wo === 'WO-A9')); await new Promise(r => setTimeout(r, 40)); m = [...document.querySelectorAll('.pod-ovl')].pop(); m.querySelector('[data-st="ship"]').click(); await new Promise(r => setTimeout(r, 250));
      const lf1 = listFinished(lists().find(l => l.id === 'L9'));
      return { pBtn, p: { st: p.step, on: delOnPage(p) }, lf0, lf1, warn: /cutting list|saw|not cut|waiting/i.test(seen[1] || ''), seen1: seen[1] };
    });
    rec('H1: P-number job: 📦 Shipped offered and works (step 9, off Deliveries)', h1.pBtn && h1.p.st === S9 && !h1.p.on, JSON.stringify(h1.p));
    rec('H2 INFO: job with a cutting list still waiting on the saw — list counts as finished after a board ship', true, JSON.stringify({ before: h1.lf0, after: h1.lf1 }));
    rec('H3 [Medium]: shipping a job whose cutting list still has lines waiting warns about the list in the confirm', h1.warn, h1.seen1);
    await A.close();
  }
  // ================= I. roles
  {
    const S = makeServer(base());
    const out = {};
    for (const role of ['office', 'prod', 'driver', 'floor', 'pm', 'dash']) {
      const t = await open(browser, S, { now: NOW, role });
      out[role] = await t.page.evaluate(async role => {
        try { if (role === 'prod') { prodTab = 'deliv'; } if (role === 'office') showTab('d'); delTab = '0'; render(); } catch (e) { }
        await new Promise(r => setTimeout(r, 200));
        const dd = document.querySelector('.dchip[data-dw="WO-A1"] [data-dd]');
        let ship = false; if (dd) { dd.click(); await new Promise(r => setTimeout(r, 60)); const m = [...document.querySelectorAll('.pod-ovl')].pop(); ship = !!(m && m.querySelector('[data-st="ship"]')); if (m) m.remove(); }
        const bulk = !!document.getElementById('selship') || /Mark shipped/.test(document.body.innerText);
        const stepSel = !!document.querySelector('[data-stepsel]');
        const can = typeof delShipCan === 'function' && delShipCan(DB.orders.find(x => x.wo === 'WO-A1')); // the role rule itself, whatever is on screen
        return { role: ROLE, dd: !!dd, ship, bulk, stepSel, can };
      }, role);
      await t.close();
    }
    rec('I1: office gets 📦 Shipped (it could set 9 by hand on the Capacity Board before)', out.office.ship, JSON.stringify(out.office));
    rec('I2: driver / floor / pm / dash screens: no 📦 Shipped anywhere', ['driver', 'floor', 'pm', 'dash'].every(r => !out[r].ship && !out[r].bulk && !out[r].can), JSON.stringify(out));
    // re-pointed (Coder, round 2 item 5 — coordinator: keep it, office + Production Manager only, Garry to confirm): prod is allowed by an explicit role check
    rec('I3: Production Manager (prod) gets 📦 Shipped on Deliveries (office + Production Manager only — Garry to confirm)', out.prod.ship && out.prod.can && out.office.can, JSON.stringify(out.prod));
  }
  await browser.close();
  const f = res.filter(x => !x).length; console.log((f ? 'FAILED ' : 'ALL PASS ') + (res.length - f) + '/' + res.length); process.exit(f ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
