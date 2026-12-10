// Tester round 4 (health 10 Dec 2026, F2 — Garry "2. To plan"): a job released from ON HOLD by THIS import is ticked for delivery
// into To plan at once (step auto-ticks 6/7/8, or it was on Deliveries when the hold took it off); the old van / day is never
// restored; delRebook {hold:1} → "⏸ back from hold — was … — rebook"; holdDelAt.
// Fake Supabase only (tests/harness.js, tests/stage1/tsrv.js). Run: node tests/stage2/step-follow2-f2.test.js
const H = require('../harness');
const { makeServer, device, sleep } = require('../stage1/tsrv');
const res = []; const rec = (n, ok, d) => { res.push(ok); console.log((ok ? 'PASS ' : 'FAIL ') + n + (d ? '  -> ' + String(d).replace(/\s+/g, ' ').slice(0, 500) : '')); };
const info = (n, d) => console.log('INFO ' + n + (d ? '  -> ' + String(d).replace(/\s+/g, ' ').slice(0, 700) : ''));
const NOW = '2026-12-10T10:00:00Z';
const HOLD = '12. ON HOLD / DELETE';
const S = { 5: '5. WORK ORDER PROCESSED', 6: '6. JOB CUT COMPLETE', 7: '7. ASSEMBLY COMPLETE', 8: '8. PALLETED', 9: '9. JOB SHIPPED' };
const O = (wo, x) => H.order(Object.assign({ wo, customer: 'Cust', title: 'T ' + wo, step: S[5], cienStep: S[5], plannedWeek: '2026-12-07', dueDate: '2026-12-11', origDueDate: '2026-12-11', hours: 6, value: 1000 }, x || {}));

(async () => {
  const browser = await H.chromium.launch();
  try {
    const orders = [
      O('WO-9106-1'), O('WO-9107-1'), O('WO-9108-1'),                                                     // untagged, released at 6 / 7 / 8
      O('WO-9151-1'),                                                                     // untagged at 5, released at 5 → not tagged
      O('WO-9152-1', { delv: true }),                                                     // tagged no van at 5 → tagged, no rebook hint
      O('WO-9153-1', { delv: true, delVeh: 'VOLVO', delDay: 'Tue', delWk: '2026-12-07' }), // booked at 5 → tagged + hint
      O('WO-9170-1', { step: S[7], cienStep: S[7], delv: false, delvOverride: S[7] }),     // untagged by hand at 7 → stays untagged at 7
      O('WO-9120-1'),                                                                     // two holds: crafted below
      O('WO-9101-1'),                                                                    // old data: holdDel without holdDelAt
      O('WO-9109-1', { delv: true, delVeh: 'VOLVO', delDay: 'Tue', delWk: '2026-12-07' }), // released + shipped in the same import
      O('WO-9199-1', { delv: true, delVeh: '<img src=x onerror=window.__xss=1>', delDay: 'Wed', delWk: '2026-12-07' }), // van name with <>
    ];
    const t = await H.open({ browser, now: NOW, row: { id: 'main', nid: 9, orders, settings: {} } });
    const ev = (fn, a) => t.page.evaluate(fn, a);
    const imp = rows => ev(rows => { const p = analyzeImport(prepImport(rows), 'file'); const out = JSON.parse(JSON.stringify({ up: (p.updates || []).map(u => u.wo + ': ' + [].concat(u.what || []).join('; ')), fl: (p.flagged || []).map(f => f.wo + ': ' + f.why), sh: (p.shipped || []).map(s => s.wo) })); applyImport(p); return out; }, rows);
    const g = w => ev(w => JSON.parse(JSON.stringify(DB.orders.find(o => o.wo === w) || null)), w);
    const pool = w => ev(w => { const o = DB.orders.find(x => x.wo === w); return { onDel: delAll().includes(o), txt: dRebookTxt(o) }; }, w);
        // hold everything
    const all = orders.map(o => o.wo);
    const h1 = await imp(all.map(wo => ({ wo, step: HOLD })));
    const held = await ev(ws => ws.map(w => { const o = DB.orders.find(x => x.wo === w); return w + ':' + (o.cienHold ? 'H' : '-') + (o.delv ? 'T' : '-') + '|' + (o.holdDel || '') + '|' + (o.holdDelAt ? 'at' : 'noAt'); }), all);
    info('after hold', held.join('  '));
    const ovr = await ev(() => { const o = DB.orders.find(x => x.wo === 'WO-9170-1'); return { delvOverride: o.delvOverride === undefined ? '(cleared by the hold import)' : o.delvOverride, rank12: stepRank('12. ON HOLD / DELETE'), rank7: stepRank('7. ASSEMBLY COMPLETE') }; });
    info('hand-untick at 7 (delvOverride) after the ON HOLD import', JSON.stringify(ovr));
    rec('hold: holdDelAt stamped = holdAt for jobs taken off Deliveries', await ev(() => ['WO-9152-1', 'WO-9153-1', 'WO-9109-1'].every(w => { const o = DB.orders.find(x => x.wo === w); return o.holdDel && o.holdDelAt && o.holdDelAt === o.holdAt; })));
    // crafted states
    await ev(() => {
      const g = w => DB.orders.find(o => o.wo === w);
      // R2x: an OLD hold took it off Volvo Tue (1 Nov); it came back, was untagged, and went on hold AGAIN untagged (holdAt now)
      Object.assign(g('WO-9120-1'), { holdDel: 'Volvo · Tue', holdDelAt: '2026-11-01T09:00:00.000Z' });
      // Rold: saved before 10 Dec: holdDel but no holdDelAt
      Object.assign(g('WO-9101-1'), { holdDel: 'Iveco · Mon' }); delete g('WO-9101-1').holdDelAt;
    });
    const badge0 = await ev(() => { showTab('d'); return +(document.getElementById('delcnt').textContent || 0); });
    // release
    const rr = await imp([['WO-9106-1', 6], ['WO-9107-1', 7], ['WO-9108-1', 8], ['WO-9151-1', 5], ['WO-9152-1', 5], ['WO-9153-1', 5], ['WO-9170-1', 7], ['WO-9120-1', 5], ['WO-9101-1', 5], ['WO-9109-1', 9], ['WO-9199-1', 5]].map(([wo, n]) => ({ wo, step: S[n] })));
    info('release preview updates', rr.up.join(' | '));
    info('release preview flags', rr.fl.join(' | '));
    const st = {}; for (const w of all) st[w] = Object.assign(await g(w), await pool(w));
    const ln = w => JSON.stringify({ hold: st[w].cienHold, delv: st[w].delv, veh: st[w].delVeh, day: st[w].delDay, rb: st[w].delRebook, onDel: st[w].onDel, txt: st[w].txt, sh: !!st[w].shippedAt });
    for (const w of ['WO-9106-1', 'WO-9107-1', 'WO-9108-1']) rec('release at ' + w + ' (was untagged): back on Deliveries in To plan, no van/day, no rebook hint', st[w].delv && st[w].onDel && !st[w].delVeh && !st[w].delDay && !st[w].delRebook, ln(w));
    rec('release at 5, untagged before the hold → NOT tagged', !st['WO-9151-1'].delv && !st['WO-9151-1'].onDel, ln('WO-9151-1'));
    rec('release at 5, tagged (no van) before the hold → To plan, no rebook hint', st['WO-9152-1'].delv && st['WO-9152-1'].onDel && !st['WO-9152-1'].delRebook, ln('WO-9152-1'));
    rec('release at 5, booked Volvo Tue before the hold → To plan, van/day NOT restored, "⏸ back from hold — was Volvo · Tue — rebook"', st['WO-9153-1'].delv && st['WO-9153-1'].onDel && !st['WO-9153-1'].delVeh && !st['WO-9153-1'].delDay && /⏸ back from hold — was Volvo · Tue — rebook/.test(st['WO-9153-1'].txt), ln('WO-9153-1'));
    rec('hand-untick at 7 (delvOverride) respected on release at 7', !st['WO-9170-1'].delv, ln('WO-9170-1'));
    rec('two holds: an old holdDel from an earlier hold is NOT reused (untagged when the 2nd hold came) → not tagged at 5', !st['WO-9120-1'].delv && !st['WO-9120-1'].delRebook, ln('WO-9120-1'));
    rec('old data (holdDel, no holdDelAt) → trusted: To plan + rebook hint "was Iveco · Mon"', st['WO-9101-1'].delv && /was Iveco · Mon/.test(st['WO-9101-1'].txt), ln('WO-9101-1'));
    rec('released + shipped (9) in the same import → Shipped, NOT on Deliveries To plan', st['WO-9109-1'].shippedAt && !st['WO-9109-1'].onDel, ln('WO-9109-1'));
    info('R9 released+shipped: delivery fields left on the job', JSON.stringify({ delv: st['WO-9109-1'].delv, rb: st['WO-9109-1'].delRebook }));
    rec('R9 shipped job: no dangling delv / rebook hint left on it', !st['WO-9109-1'].delv && !st['WO-9109-1'].delRebook, ln('WO-9109-1'));
    // the Deliveries screen
    const scr = await ev(async () => { showTab('d'); await new Promise(r => setTimeout(r, 100)); const app = document.getElementById('app'); return { badge: +(document.getElementById('delcnt').textContent || 0), html: app.innerHTML, txt: app.innerText, xss: window.__xss || 0, rebookBox: [...app.querySelectorAll('.dchip')].filter(c => /back from hold/.test(c.title)).map(c => c.dataset.dw) }; });
    info('Deliveries badge before / after release', badge0 + ' → ' + scr.badge);
    rec('Deliveries badge counts the released jobs (+ R6 R7 R8 R5t R5b Rold Resc)', scr.badge - badge0 >= 7, badge0 + ' → ' + scr.badge);
    rec('rebook text with a van name holding <img onerror>: escaped, no script ran', !scr.xss && !/<img src=x onerror/.test(scr.html), String(scr.xss));
    rec('the hint is on the screen (row hover text) for R5b / Rold / Resc', ['WO-9153-1', 'WO-9101-1', 'WO-9199-1'].every(w => scr.rebookBox.includes(w)), JSON.stringify(scr.rebookBox));
    rec('Resc hint shows the van name as text', /was <img src=x onerror=window.__xss=1> · Wed — rebook/.test(st['WO-9199-1'].txt), st['WO-9199-1'].txt);
    // booking it on a van clears the hint
    const bk = await ev(() => { const o = DB.orders.find(x => x.wo === 'WO-9153-1'); placeJobs([o], 'IVECO', 'Fri', '2026-12-07'); render(); return { rb: o.delRebook || null, txt: dRebookTxt(o), veh: o.delVeh }; });
    info('booking R5b on a van', JSON.stringify(bk));
    rec('booking it on a van clears the "back from hold" hint', !bk.txt, JSON.stringify(bk));
    rec('no page errors', !(t.server.errors || []).length, (t.server.errors || []).join(' | '));
    await t.close();

    // ---- two PCs: A applies the releasing import; stale PC B (still sees the hold) saves its own edit on the same job
    for (const variant of ['notes', 'delivery']) {
      const SV = makeServer({ id: 'main', version: 1, nid: 3, settings: {}, orders: [O('WO-1', { step: S[6], cienStep: S[6], cienHold: true, holdAt: '2026-12-01T09:00:00.000Z', holdDel: 'tagged, no van/day', holdDelAt: '2026-12-01T09:00:00.000Z', delv: false })] });
      const A = await device(browser, SV, { name: 'A', now: NOW }), B = await device(browser, SV, { name: 'B', now: NOW });
      await A.page.evaluate(async () => { const p = analyzeImport(prepImport([{ wo: 'WO-1', step: '6. JOB CUT COMPLETE' }]), 'file'); applyImport(p); clearTimeout(saveT); await saveDB(); });
      await sleep(200);
      await B.page.evaluate(async v => { const o = DB.orders.find(x => x.wo === 'WO-1'); if (v === 'notes') o.notes = 'B note'; else { const n0 = o.delVeh; try { placeJobs([o], 'IVECO', 'Mon', '2026-12-07'); } catch (e) {} if (o.delVeh === n0) { o.delv = true; o.delVeh = 'IVECO'; o.delDay = 'Mon'; window.__forced = 1; } } clearTimeout(saveT); await saveDB(); }, variant);
      const forced = await B.page.evaluate(() => window.__forced || 0);
      await sleep(400);
      const srv = SV.row.orders.find(o => o.wo === 'WO-1');
      const ok = srv.delv === true && !srv.cienHold && (variant !== 'notes' || srv.notes === 'B note');
      (variant === 'notes' ? rec : (n, ok, d) => info(n + ' [B booking a held job: UI path placeJobs ' + (forced ? 'refused it — forced in code' : 'allowed it') + '] ' + (ok ? 'kept' : 'LOST'), d))('two PCs (' + variant + '): stale PC B (still on hold) saves after A released WO-1 → the To plan tick survives in the saved row', ok, JSON.stringify({ delv: srv.delv, veh: srv.delVeh, day: srv.delDay, hold: srv.cienHold, notes: srv.notes, log: (srv.log || []).slice(-2) }));
      await A.close(); await B.close();
    }
  } finally { await browser.close(); }
  const f = res.filter(x => !x).length; console.log('\nstep-follow2-f2: ' + (res.length - f) + ' passed, ' + f + ' failed'); process.exit(f ? 1 : 0);
})().catch(e => { console.error(e); process.exit(2); });
