// Tester round 3 on 4485a8a (fixes for H2 findings): who / when from 📚 Past weeks after Close week (delivWW / delivWho),
// hand-set 9 held off the Delivered list until "Mark as applied", Undo refuses when step / van changed, delBackAsk refuses a PM.
// Fake Supabase only (tests/stage1/srv.js). Run: node tests/deliveries/h3-delivered-round3.test.js
//  H. delivered → Close week → ↩ Back (Past weeks) → ticked again → closed again: newest row wins; brought-back row ignored
//  I. seeded old data: delDone only + no Past weeks row; brought-back newest row; key order vs time order; junk archive entries
//  J. hand-set 9: off until Mark as applied; drops off when an import brings 9 (before or after Mark as applied)
//  K. Undo after another PC changed ONLY the step
//  L. delBackAsk called directly as PM (Shipped and Past weeks) does nothing, saves nothing
//  M. opening Export Changes / downloading / Shipped tab never changes the saved job
//  N. hand-set 9 seen from a second PC (the Changes tracker is per session): on one list, never both, never neither
const { H, makeServer, open } = require('../stage1/srv');
const L = require('../dates/attack1-lib');
const res = []; const rec = (n, ok, d) => { res.push(ok); console.log((ok ? 'PASS ' : 'FAIL ') + n + (d ? '  -> ' + String(d).replace(/\s+/g, ' ').slice(0, 900) : '')); };
const NOW = '2026-12-09T10:00:00Z', W0 = '2026-12-07';
const S7 = '7. ASSEMBLY', S8 = '8. PALLETED', S9 = '9. JOB SHIPPED';
const O = (wo, x) => H.order(Object.assign({ wo, dueDate: '2026-12-09', origDueDate: '2026-12-09', plannedWeek: W0, step: S8, cienStep: S8, delv: true, customer: 'ASPECT', title: 'Kitchen ' + wo, floor: 'F1', unit: 'U1', value: 1000, hours: 4 }, x));
const w = ms => new Promise(r => setTimeout(r, ms));
const who = async (p, n) => { if (await p.$('#pick-other')) { await p.fill('#pick-other', n || 'Bob'); await p.click('#pick-ok'); await p.waitForTimeout(150); } };
const save = p => p.evaluate(async () => { clearTimeout(saveT); await saveDB(); });
const reload = p => p.evaluate(async () => { await loadDB(); });
const closeWk = async (p, wk, n0) => { await p.evaluate(wk => { window.confirm = () => true; showTab('d'); closeWeek(wk); }, wk); await who(p, 'Ann');
  await p.waitForFunction(([wk, n0]) => Object.values(DB.delArchive || {}).filter(a => a.w === wk).length > n0 && !document.querySelector('.pod-ovl'), [wk, n0 || 0], { timeout: 15000 }).catch(() => {}); await p.waitForTimeout(300); };
const tick = async (p, wo, by) => {
  await p.evaluate(by => { window.prompt = () => by; sessionStorage.setItem('wpfWho', by); }, by || 'Dan');
  await p.evaluate(async wo => { showTab('d'); delTab = '0'; render(); await new Promise(r => setTimeout(r, 60)); delStatusMenu(DB.orders.find(o => o.wo === wo)); await new Promise(r => setTimeout(r, 60));
    const b = [...document.querySelectorAll('.pod-ovl [data-st="deliv"]')].pop(); b && b.click(); await new Promise(r => setTimeout(r, 60)); }, wo);
  await who(p, by || 'Dan');
  return p.evaluate(() => (document.getElementById('toast') || {}).textContent || '');
};
const rows = p => p.evaluate(() => delivCienRows().map(o => ({ wo: o.wo, by: o.delivBy || '', at: o.delDelivAt || '' })));
const shp = p => p.evaluate(async () => { showTab('h'); render(); await new Promise(r => setTimeout(r, 120)); const el = document.getElementById('sh-dlv');
  return { wos: el ? [...el.querySelectorAll('.sh-card .wo-num')].map(x => x.innerText.trim()).sort() : [], cards: el ? Object.fromEntries([...el.querySelectorAll('.sh-card')].map(c => [c.querySelector('.wo-num').innerText.trim(), c.innerText])) : {} }; });
const grab = (p, btn) => p.evaluate(async btn => { showTab('x'); render(); await new Promise(r => setTimeout(r, 100)); let out = null; const wf = XLSX.writeFile;
  XLSX.writeFile = (wb, name) => { out = { name, names: wb.SheetNames.slice(), aoa: Object.fromEntries(wb.SheetNames.map(n => [n, XLSX.utils.sheet_to_json(wb.Sheets[n], { header: 1, defval: '' })])) }; };
  const b = document.getElementById(btn); if (b) b.click(); XLSX.writeFile = wf; return out; }, btn);
const imp = async (p, rws) => { const HDR = ['WO # ', 'Title ', 'Customer ', 'Due Date ', 'Step ', 'Sub-Total '];
  const r = await H.importAoa(p, [HDR, ...rws.map(([wo, st]) => [wo, 'Kitchen ' + wo, 'ASPECT', L.XD('2026-12-09'), st, 1000])]);
  await p.evaluate(async () => { const b = document.getElementById('imp-apply'); if (b) await b.onclick(); }); await w(300); await who(p, 'Ann'); await w(200); return r; };
const st = (p, wo) => p.evaluate(wo => { const o = DB.orders.find(x => x.wo === wo); return o ? JSON.parse(JSON.stringify(o)) : null; }, wo);
const errs = S => (S.errors || []).filter(e => !/^OLD: /.test(e));
const pastBack = async (p, wo, n) => { // ↩ from 📚 Past weeks (the newest row for wo)
  await p.evaluate(wo => { const ks = Object.keys(DB.delArchive || {}).sort(); let hit = null;
    ks.forEach(k => (DB.delArchive[k].jobs || []).forEach((j, i) => { if (j.wo === wo && !j.back) hit = { k, i }; }));
    window.__hit = hit; const o = DB.orders.find(x => x.wo === wo) || { wo }; delBackAsk(o, hit); }, wo);
  await who(p, n || 'Ann'); await p.evaluate(() => { const b = document.querySelector('.pod-ovl [data-why]'); b && b.click(); }); await w(200); };

(async () => {
  const browser = await H.chromium.launch();
  try {
    // ================= H. real flow, twice round
    {
      const S = makeServer({ id: 'main', version: 1, nid: 50, settings: {}, orders: [O('WO-H1'), O('WO-H2')] });
      const A = await open(browser, S, { now: NOW }); const p = A.page;
      await tick(p, 'WO-H1', 'Dan'); await tick(p, 'WO-H2', 'Dan');
      const t1 = (await st(p, 'WO-H1')).delDelivAt;
      await save(p); await closeWk(p, W0, 0);
      const r1 = (await rows(p)).find(x => x.wo === 'WO-H1');
      rec('H: after 1st Close week → Dan + first tick time read back from Past weeks', r1 && r1.by === 'Dan' && r1.at === t1, JSON.stringify({ r1, t1 }));
      await pastBack(p, 'WO-H1', 'Ann');
      const b = await p.evaluate(() => { const a = DB.delArchive[window.__hit.k].jobs[window.__hit.i]; const o = DB.orders.find(x => x.wo === 'WO-H1'); return { back: !!a.back, stage: dStage(o), onPage: delOnPage(o), inList: delivCienRows().some(x => x.wo === 'WO-H1') }; });
      rec('H: ↩ from Past weeks → row marked back, job live on Deliveries, off the Delivered list', b.back && b.stage === '' && b.onPage && !b.inList, JSON.stringify(b));
      await w(50);
      await tick(p, 'WO-H1', 'Eoin');
      const t2 = (await st(p, 'WO-H1')).delDelivAt;
      const r2 = (await rows(p)).find(x => x.wo === 'WO-H1');
      rec('H: ticked again (before close) → own stamps: Eoin, new time', r2 && r2.by === 'Eoin' && r2.at === t2 && t2 > t1, JSON.stringify({ r2, t1, t2 }));
      await save(p); await closeWk(p, W0, 1);
      const r3 = (await rows(p)).find(x => x.wo === 'WO-H1');
      const nRows = await p.evaluate(() => Object.values(DB.delArchive).reduce((n, a) => n + a.jobs.filter(j => j.wo === 'WO-H1').length, 0));
      rec('H: closed again → newest Past weeks row wins (Eoin, 2nd time), not the brought-back Dan row', r3 && r3.by === 'Eoin' && r3.at === t2 && nRows === 2, JSON.stringify({ r3, t2, nRows }));
      const s = await shp(p); const x = await grab(p, 'btn-xdlv');
      const xr = x && x.aoa.Delivered.find(r => r[0] === 'WO-H1');
      rec('H: 📦 Shipped card and Delivered Excel say Eoin too', /by Eoin/.test(s.cards['WO-H1'] || '') && !/Dan/.test(s.cards['WO-H1'] || '') && xr && xr[7] === 'Eoin' && xr[8], JSON.stringify({ card: s.cards['WO-H1'], xr }));
      // ↩ from the Shipped tab this time (no Past weeks row is marked) → ticked a 3rd time → closed: still newest
      await p.evaluate(() => { showTab('h'); render(); }); await w(100);
      await p.click('#sh-dlv [data-shd="WO-H2"]'); await who(p, 'Ann'); await p.evaluate(() => { const b = document.querySelector('.pod-ovl [data-why]'); b && b.click(); }); await w(200);
      const h2b = await p.evaluate(() => Object.values(DB.delArchive).flatMap(a => a.jobs).filter(j => j.wo === 'WO-H2').map(j => !!j.back));
      rec('INFO H: ↩ from the 📦 Shipped tab does not mark the old Past weeks row as brought back', true, JSON.stringify(h2b));
      await w(50); await tick(p, 'WO-H2', 'Finn'); const t3 = (await st(p, 'WO-H2')).delDelivAt;
      await save(p); await closeWk(p, W0, 2);
      const r4 = (await rows(p)).find(x => x.wo === 'WO-H2');
      rec('H: ↩ from Shipped tab → ticked again (Finn) → closed → Finn wins over the un-marked older Dan row', r4 && r4.by === 'Finn' && r4.at === t3, JSON.stringify({ r4, t3 }));
      rec('H: no page errors', !errs(S).length, errs(S).join(' | '));
      await A.close();
    }
    // ================= I. seeded old / odd data
    {
      const arc = {
        '2026-11-21.a': { at: '2026-11-21T09:00:00Z', w: '2026-11-16', by: 'Ann', notes: {}, jobs: [
          { wo: 'WO-I1', vAt: '2026-11-20T10:00:00Z', vBy: 'Old' },
          { wo: 'WO-I3', vAt: '2026-11-27T10:00:00Z', vBy: 'NewerInOlderKey' }, null, { wo: '' }, { vAt: '2026-11-20T10:00:00Z' }] },
        '2026-11-28.b': { at: '2026-11-28T09:00:00Z', w: '2026-11-23', by: 'Ann', notes: {}, jobs: [
          { wo: 'WO-I1', vAt: '2026-11-27T10:00:00Z', vBy: 'BroughtBack', back: { at: '2026-11-29T09:00:00Z', by: 'Ann', why: 'Mistake' } },
          { wo: 'WO-I3', vAt: '2026-11-25T10:00:00Z', vBy: 'OlderInNewerKey' },
          { wo: 'WO-I4', vAt: '', vBy: 'NoTime', sh: 1 }] },
        'junk1': null, 'junk2': { jobs: null }, 'junk3': { off: 1, at: '2026-11-29T00:00:00Z', jobs: [] } };
      const S = makeServer({ id: 'main', version: 1, nid: 50, settings: { delArchive: arc }, orders: [
        O('WO-I1', { delv: false, delDone: true }),   // newest row was brought back → older row
        O('WO-I2', { delv: false, delDone: true }),   // delDone only, no Past weeks row at all
        O('WO-I3', { delv: false, delDone: true }),   // newest by TIME, not by archive key
        O('WO-I4', { delv: false, delDone: true }),   // only a row with no vAt (shipped — not ticked)
        O('WO-I5', { delv: false, delDone: true, delivBy: 'Own', delDelivAt: '2026-11-01T10:00:00Z' })] }); // own stamps
      // the harness may not map settings.delArchive → DB.delArchive; set it on the page too
      const A = await open(browser, S, { now: NOW }); const p = A.page;
      const has = await p.evaluate(() => !!(DB.delArchive && DB.delArchive['2026-11-21.a']));
      if (!has) await p.evaluate(arc => { DB.delArchive = arc; }, arc);
      let r, e = null;
      try { r = Object.fromEntries((await rows(p)).map(x => [x.wo, x])); } catch (x) { e = String(x); }
      rec('I: delivCienRows with junk archive entries (null, jobs:null, null job, no wo) does not crash', !e && r, e || '');
      r = r || {};
      rec('I: newest Past weeks row was brought back → it is ignored, the older row (Old, 20 Nov) is used', r['WO-I1'] && r['WO-I1'].by === 'Old' && r['WO-I1'].at === '2026-11-20T10:00:00Z', JSON.stringify(r['WO-I1']));
      rec('I: old data — delDone only, no Past weeks row → listed with blank who / when', r['WO-I2'] && r['WO-I2'].by === '' && r['WO-I2'].at === '', JSON.stringify(r['WO-I2']));
      rec('I: newest by delivered TIME wins even when it sits in the older archive entry', r['WO-I3'] && r['WO-I3'].by === 'NewerInOlderKey', JSON.stringify(r['WO-I3']));
      rec('I: a Past weeks row with no delivered time (shipped — not ticked) is not used → blank', r['WO-I4'] && r['WO-I4'].by === '' && r['WO-I4'].at === '', JSON.stringify(r['WO-I4']));
      rec('I: job with its own stamps keeps them', r['WO-I5'] && r['WO-I5'].by === 'Own', JSON.stringify(r['WO-I5']));
      await p.evaluate(() => { DB.orders.find(o => o.wo === 'WO-I5').plannedWeek = '2026-12-14'; }); // one week change so "Download Changes" is there
      const x = await grab(p, 'btn-xdlv'); const xc = await grab(p, 'btn-xchg');
      const xi2 = x && x.aoa.Delivered.find(z => z[0] === 'WO-I2');
      rec('I: Delivered Excel + Changes Excel build with blank who / when cells (no "Invalid Date")', xi2 && xi2[7] === '' && xi2[8] === '' && xc && xc.names.includes('Delivered') && !JSON.stringify(x.aoa).includes('Invalid'), JSON.stringify({ xi2, names: xc && xc.names }));
      const s = await shp(p);
      rec('I: 📦 Shipped section draws all 5; blank-time card shows "—", no "Invalid Date"', ['WO-I1', 'WO-I2', 'WO-I3', 'WO-I4', 'WO-I5'].every(k => s.wos.includes(k)) && !/Invalid/.test(JSON.stringify(s.cards)) && /Delivered —/.test(s.cards['WO-I2'] || ''), JSON.stringify(s.cards['WO-I2']));
      const ord = s.wos.length && await p.evaluate(() => [...document.querySelectorAll('#sh-dlv .sh-card .wo-num')].map(x => x.innerText.trim()));
      rec('INFO I: Shipped section order (newest delivered first)', true, JSON.stringify(ord));
      const e2 = await p.evaluate(async () => { showTab('x'); render(); await new Promise(r => setTimeout(r, 100)); return (document.getElementById('dlv-exp') || {}).innerText || ''; });
      rec('I: Export Changes panel draws, no "Invalid Date" / "undefined"', /WO-I2/.test(e2) && !/Invalid|undefined/.test(e2), e2.slice(0, 300));
      rec('I: no page errors', !errs(S).length, errs(S).join(' | '));
      await A.close();
    }
    // ================= J. hand-set 9 vs imports
    {
      const S = makeServer({ id: 'main', version: 1, nid: 50, settings: {}, orders: [O('WO-J1'), O('WO-J2'), O('WO-J3')] });
      const A = await open(browser, S, { now: NOW }); const p = A.page;
      for (const j of ['WO-J1', 'WO-J2', 'WO-J3']) await tick(p, j, 'Dan');
      await p.evaluate(() => { ['WO-J1', 'WO-J2', 'WO-J3'].forEach(w => stepShipApply(DB.orders.find(o => o.wo === w), '9. JOB SHIPPED', 'Ann', nowISO())); sched(); });
      const r0 = (await rows(p)).map(x => x.wo);
      rec('J: three delivered jobs hand-set to 9 → none on the Delivered list (on Changes)', !r0.length, JSON.stringify(r0));
      // import BEFORE Mark as applied: J1 → 9 (Cienapps caught up); J2 still 8; J3 not in file
      await save(p); await imp(p, [['WO-J1', S9], ['WO-J2', S8]]);
      const r1 = (await rows(p)).map(x => x.wo); const j2 = await st(p, 'WO-J2');
      const ch1 = await p.evaluate(() => changes().map(o => o.wo));
      rec('J: import brings 9 for J1 before Mark as applied → J1 never shows on Delivered', !r1.includes('WO-J1'), JSON.stringify({ r1, changes: ch1 }));
      rec('INFO J: import still says 8 for hand-set-9 J2 (not applied yet) → step / Changes / Delivered', true, JSON.stringify({ step: j2.step, cs: j2.cienStep, onChanges: ch1.includes('WO-J2'), onDelivered: r1.includes('WO-J2') }));
      rec('J: J2 / J3 are not on BOTH lists at once', !['WO-J2', 'WO-J3'].some(x => ch1.includes(x) && r1.includes(x)), JSON.stringify({ r1, ch1 }));
      // Mark as applied
      await p.evaluate(() => { showTab('x'); render(); const b = document.getElementById('btn-mark'); b && b.click(); }); await w(150);
      const r2 = (await rows(p)).map(x => x.wo);
      // re-pointed (Tester round 1, 14 Dec — F1, Garry 11 Dec): hand-set 9 = shipped, so never on Delivered; after Mark as applied
      // J2 / J3 are on "⬆ Planner is ahead of Cienapps" (Cienapps still 8 / not in file), J1 (Cienapps caught up) on neither.
      const ah2 = await p.evaluate(() => aheadRows().map(o => o.wo));
      rec('J: after Mark as applied → J2, J3 on Ahead (Cienapps still 8 / not in file), none on Delivered, J1 on neither (F1)', !r2.length && ah2.includes('WO-J3') && !ah2.includes('WO-J1') && (ah2.includes('WO-J2') || (await st(p, 'WO-J2')).cienStep === S9), JSON.stringify({ delivered: r2, ahead: ah2 }));
      // import then brings 9 for J2 and J3
      await save(p); await imp(p, [['WO-J2', S9], ['WO-J3', S9]]);
      const r3 = (await rows(p)).map(x => x.wo); const s3 = await shp(p);
      rec('J: import brings 9 → hand-set 9 jobs drop off the Delivered list (and the Shipped "not yet" section)', !r3.length && !s3.wos.some(x => /WO-J/.test(x)), JSON.stringify({ r3, s3: s3.wos }));
      rec('J: no page errors', !errs(S).length, errs(S).join(' | '));
      await A.close();
    }
    // ================= K. Undo after another PC changed ONLY the step
    {
      const S = makeServer({ id: 'main', version: 1, nid: 50, settings: {}, orders: [O('WO-K1'), O('WO-K2')] });
      const A = await open(browser, S, { now: NOW }); const p = A.page;
      const B = await open(browser, S, { now: NOW }); const q = B.page;
      await tick(p, 'WO-K1', 'Dan'); await tick(p, 'WO-K2', 'Dan'); await save(p); await w(200);
      await reload(q); await q.evaluate(S7 => { const o = DB.orders.find(x => x.wo === 'WO-K1'); o.step = S7; sched(); }, S7); await save(q); await w(200);
      await reload(p); await w(100);
      const pre = await st(p, 'WO-K1');
      await p.evaluate(() => { const l = [...document.querySelectorAll('#ship-undo .ship-undo-l')].find(l => l.innerText.includes('WO-K1')); l && l.querySelector('button').click(); }); await w(150);
      const t = await p.evaluate(() => (document.getElementById('toast') || {}).textContent || ''); const k1 = await st(p, 'WO-K1');
      rec('K: other PC changed only the step → Undo says "changed since — left as it is"; tick + new step kept', /WO-K1 changed since — left as it is/.test(t) && k1.delDone === true && k1.delDelivAt === pre.delDelivAt && k1.step === S7, JSON.stringify({ t, pre: { step: pre.step, done: pre.delDone }, after: { step: k1.step, done: k1.delDone, at: k1.delDelivAt } }));
      // control: K2 untouched elsewhere → Undo still works after a reload
      await p.evaluate(() => { const l = [...document.querySelectorAll('#ship-undo .ship-undo-l')].find(l => l.innerText.includes('WO-K2')); l && l.querySelector('button').click(); }); await w(150);
      const k2 = await st(p, 'WO-K2');
      rec('K: control — K2 not changed elsewhere → Undo still puts it back', !k2.delDone && !k2.delDelivAt, JSON.stringify({ done: k2.delDone, at: k2.delDelivAt }));
      await save(p); await w(200);
      const sv = S.row.orders.find(o => o.wo === 'WO-K1');
      rec('K: server keeps K1 delivered with step 7', sv.delDone === true && sv.step === S7, JSON.stringify({ done: sv.delDone, step: sv.step }));
      rec('K: no page errors', !errs(S).length, errs(S).join(' | '));
      await A.close(); await B.close();
    }
    // ================= L. PM calls delBackAsk directly
    {
      const arc = { '2026-12-05.a': { at: '2026-12-05T09:00:00Z', w: '2026-11-30', by: 'Ann', notes: {}, jobs: [
        { wo: 'WO-L1', vAt: '2026-12-03T10:00:00Z', vBy: 'Dan' }, { wo: 'JOB-L9', t: 'Spare doors', m: 1, x: { wo: 'JOB-L9', title: 'Spare doors', manual: true }, vAt: '2026-12-03T11:00:00Z', vBy: 'Dan' }] } };
      const S = makeServer({ id: 'main', version: 1, nid: 50, settings: { delArchive: arc }, orders: [O('WO-L1', { delv: false, delDone: true }), O('WO-L2', { delDelivAt: '2026-12-08T10:00:00Z', delDone: true, delivBy: 'Dan' })] });
      const P = await open(browser, S, { now: NOW, role: 'pm' }); const p = P.page;
      if (!(await p.evaluate(() => !!(DB.delArchive && DB.delArchive['2026-12-05.a'])))) await p.evaluate(arc => { DB.delArchive = arc; }, arc);
      const before = await p.evaluate(() => JSON.stringify({ o: DB.orders, a: DB.delArchive, x: DB.delx || [] }));
      const out = await p.evaluate(async () => { const r = {}; const ov = () => !!document.querySelector('.pod-ovl, #pick-other');
        try { delBackAsk(DB.orders.find(o => o.wo === 'WO-L2')); } catch (e) { r.e1 = String(e); } await new Promise(r => setTimeout(r, 80)); r.shipped = ov(); r.t1 = document.getElementById('toast').textContent;
        try { delBackAsk(DB.orders.find(o => o.wo === 'WO-L1'), { k: '2026-12-05.a', i: 0 }); } catch (e) { r.e2 = String(e); } await new Promise(r => setTimeout(r, 80)); r.past = ov();
        try { delBackAsk({ wo: 'JOB-L9' }, { k: '2026-12-05.a', i: 1 }); } catch (e) { r.e3 = String(e); } await new Promise(r => setTimeout(r, 80)); r.pastHand = ov(); r.t3 = document.getElementById('toast').textContent; return r; });
      await w(200);
      const after = await p.evaluate(() => JSON.stringify({ o: DB.orders, a: DB.delArchive, x: DB.delx || [] }));
      rec('L: PM delBackAsk from Shipped / Past weeks (order) / Past weeks (hand job) → no picker, no error, PM toast', !out.shipped && !out.past && !out.pastHand && !out.e1 && !out.e2 && !out.e3 && /PM cannot/.test(out.t1), JSON.stringify(out));
      rec('L: nothing changed in memory (orders, Past weeks, hand jobs)', before === after, '');
      const srv0 = JSON.stringify(S.row.orders); await save(p).catch(() => {}); await w(200);
      rec('L: nothing changed on the server', JSON.stringify(S.row.orders) === srv0, '');
      rec('L: no page errors', !errs(S).length, errs(S).join(' | '));
      await P.close();
    }
    // ================= M. Export Changes never changes the job
    {
      const S = makeServer({ id: 'main', version: 1, nid: 50, settings: {}, orders: [O('WO-M1'), O('WO-M2'), O('WO-M3', { step: '', cienStep: '' })] });
      const A = await open(browser, S, { now: NOW }); const p = A.page;
      for (const j of ['WO-M1', 'WO-M2', 'WO-M3']) await tick(p, j, 'Dan');
      await save(p); await closeWk(p, W0, 0); await save(p); await w(300);
      const srv0 = JSON.stringify(S.row.orders.filter(o => /WO-M/.test(o.wo)));
      const mem0 = await p.evaluate(() => JSON.stringify(DB.orders.filter(o => /WO-M/.test(o.wo))));
      const okRows = await rows(p);
      rec('M: (setup) after Close week the rows read who / when from Past weeks', okRows.length === 3 && okRows.every(r => r.by === 'Dan' && r.at), JSON.stringify(okRows));
      rec('M: (setup) the saved job itself has no delivBy / delDelivAt (Close week cleared them)', S.row.orders.filter(o => /WO-M/.test(o.wo)).every(o => !o.delivBy && !o.delDelivAt && o.delDone), '');
      await p.evaluate(async () => { showTab('x'); render(); await new Promise(r => setTimeout(r, 100)); });
      await grab(p, 'btn-xchg'); await grab(p, 'btn-xdlv'); await shp(p);
      await p.evaluate(async () => { showTab('x'); render(); await new Promise(r => setTimeout(r, 100)); const b = document.getElementById('btn-mark'); b && b.click(); await new Promise(r => setTimeout(r, 100)); });
      const mem1 = await p.evaluate(() => JSON.stringify(DB.orders.filter(o => /WO-M/.test(o.wo))));
      await p.evaluate(() => sched()); await save(p); await w(300);
      const srv1 = JSON.stringify(S.row.orders.filter(o => /WO-M/.test(o.wo)));
      rec('M: opening Export Changes, both downloads, Shipped tab, Mark as applied → jobs in memory unchanged', mem0 === mem1, mem0 === mem1 ? '' : JSON.stringify({ mem0: JSON.parse(mem0)[0], mem1: JSON.parse(mem1)[0] }));
      rec('M: … and the saved rows on the server unchanged (no who / when written back onto the job)', srv0 === srv1, srv0 === srv1 ? '' : JSON.stringify({ srv0: JSON.parse(srv0)[0], srv1: JSON.parse(srv1)[0] }));
      rec('M: no page errors', !errs(S).length, errs(S).join(' | '));
      await A.close();
    }
    // ================= N. hand-set 9 on PC A, seen from PC B / after a reload (Changes tracker is per session)
    {
      const S = makeServer({ id: 'main', version: 1, nid: 50, settings: {}, orders: [O('WO-N1')] });
      const A = await open(browser, S, { now: NOW }); const p = A.page;
      await tick(p, 'WO-N1', 'Dan');
      await p.evaluate(() => { stepShipApply(DB.orders.find(o => o.wo === 'WO-N1'), '9. JOB SHIPPED', 'Ann', nowISO()); sched(); }); await save(p); await w(200);
      const a = { del: (await rows(p)).map(x => x.wo), chg: await p.evaluate(() => changes().map(o => o.wo)) };
      const B = await open(browser, S, { now: NOW }); const q = B.page;
      const b = { del: (await rows(q)).map(x => x.wo), chg: await q.evaluate(() => changes().map(o => o.wo)) };
      rec('INFO N: hand-set 9 + delivered — PC A (Changes / Delivered) vs PC B opened later (Changes / Delivered). Told once per screen; PC B sees it on Delivered (Cienapps still 8)', true, JSON.stringify({ A: a, B: b }));
      rec('N: never on BOTH lists on the same screen', !(a.del.includes('WO-N1') && a.chg.includes('WO-N1')) && !(b.del.includes('WO-N1') && b.chg.includes('WO-N1')), JSON.stringify({ A: a, B: b }));
      rec('N: never on NEITHER list on the same screen (Cienapps must be told somewhere)', (a.del.includes('WO-N1') || a.chg.includes('WO-N1')) && (b.del.includes('WO-N1') || b.chg.includes('WO-N1')), JSON.stringify({ A: a, B: b }));
      rec('N: no page errors', !errs(S).length, errs(S).join(' | '));
      await A.close(); await B.close();
    }
  } catch (e) { console.error(e); res.push(false); }
  await browser.close();
  const f = res.filter(x => !x).length; console.log((f ? 'FAILED ' : 'ALL PASS ') + (res.length - f) + '/' + res.length); process.exit(f ? 1 : 0);
})();
