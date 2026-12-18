// "that step would follow through all the pages" (Garry 16 Dec) — checked on the RENDERED pages, not just o.step.
// Plan items 2 and 3 (office ship from the sequence page). Fake Supabase only.
const L = require('./sslib.js'); const { H, sleep, J, rec } = L;
const seed = r => { const g = w => r.orders.find(o => o.wo === w);
  Object.assign(g('WO-3'), { step: '5. WORK ORDER PROCESSED', cienStep: '5. WORK ORDER PROCESSED', hoursSrc: 'cien', hours: 6, plannedWeek: '2026-10-19', dueDate: '2026-10-23', origDueDate: '2026-10-23' });
  Object.assign(g('WO-6'), { step: '3. READY FOR UPLOAD', cienStep: '3. READY FOR UPLOAD', dueDate: '2026-12-10' }); };
const roleView = async (browser, S, role, fn) => { const d = await L.SS.open(browser, S, { now: L.NOW, role }); await d.page.evaluate(async () => { window.confirm = () => true; window.alert = () => {}; if (typeof lsReset === 'function') { lsReset(); await lsLoad(); } render(); }); await sleep(700); const r = await fn(d.page); await d.close(); return r; };
const chip = (p, wo) => p.evaluate(wo => { tab = 'd'; render(); const c = [...document.querySelectorAll('[data-dw]')].find(x => x.dataset.dw === wo); if (!c) return null; let s = c, sec = ''; const all = document.getElementById('app').innerText; const i = all.indexOf(wo); const j = all.lastIndexOf('TO PLAN', i); return { title: c.getAttribute('title') || '', text: c.innerText.replace(/\s+/g, ' '), inToPlan: j >= 0 && all.slice(j, i).indexOf('VEHICLE') < 0 }; }, wo);
(async () => {
  const browser = await H.chromium.launch();
  const S = L.setup(seed);
  L.F3.seedList(S, 'L3', { wos: ['WO-3'], name: 'House T09-13', list: { sent_at: '2026-10-20T10:00:00Z', project_id: 'P1' } });
  const off = await L.offDev(browser, S, 'Ann Office'); const o = off.page;
  const pm = await L.pmDev(browser, S, 'John Burke'); const p = pm.page; await L.hookConfirm(p);
  const dash0 = await roleView(browser, S, 'dash', pg => pg.evaluate(() => { const t = [...document.querySelectorAll('.dsh-tile')].find(x => /LISTS TO ISSUE/.test(x.innerText)); return t ? +t.querySelector('.dsh-n').textContent : null; }));
  // ---- PM sets WO-3 5 → 7 on his sequence page
  const r = await L.tapStep(p, 'WO-3', '7. ASSEMBLY COMPLETE'); await L.settle(p);
  rec('2 PM 5→7 on the sequence page saved', r === 'ok' && L.job(S, 'WO-3').step === '7. ASSEMBLY COMPLETE', r);
  const btn = await p.evaluate(() => { const b = [...document.querySelectorAll('[data-seqstep]')].find(x => x.dataset.seqstep === 'WO-3'); return b ? b.innerText.replace(/\s+/g, ' ') : ''; });
  rec('2 sequence page: the row\'s step button now reads "7 ASSEMBLY COMPLETE ▾" (no refresh)', /^7 ASSEMBLY COMPLETE ▾$/.test(btn), btn);
  await L.reload(o);
  const sel = await o.evaluate(() => { tab = 'b'; render(); const s = [...document.querySelectorAll('[data-stepsel]')].find(x => x.dataset.stepsel === 'WO-3'); return s ? s.value + ' | shown: ' + s.options[s.selectedIndex].text : 'none'; });
  rec('2 Capacity Board: the step box shows 7 ASSEMBLY COMPLETE', /^7\. ASSEMBLY COMPLETE \| shown: ASSEMBLY COMPLETE/.test(sel), sel);
  const c = await chip(o, 'WO-3');
  rec('2 🚚 Deliveries: WO-3 card is in TO PLAN and its card reads ASSEMBLY COMPLETE', !!c && c.inToPlan && /7\. ASSEMBLY COMPLETE/.test(c.title) && /ASSEMBLY COMPLETE/.test(c.text), J(c));
  const lb = await o.evaluate(() => { tab = 'l'; render(); return 1; }).then(() => L.badgesFor(o, 'WO-3'));
  rec('2 Cutting Lists: WO-3\'s step badge reads 7. ASSEMBLY COMPLETE', lb.length > 0 && lb.every(x => /7\. ASSEMBLY COMPLETE/.test(x)), J(lb));
  const pmL = await p.evaluate(() => { pmTab = 'lists'; render(); return 1; }).then(() => L.badgesFor(p, 'WO-3'));
  rec('2 PM page (Lists tab): WO-3 badge reads 7', pmL.length > 0 && pmL.every(x => /7\. ASSEMBLY COMPLETE/.test(x)), J(pmL));
  const des = await roleView(browser, S, 'design', pg => L.badgesFor(pg, 'WO-3'));
  rec('2 Drawing office page: WO-3 badge reads 7', des.length > 0 && des.every(x => /7\. ASSEMBLY COMPLETE/.test(x)), J(des));
  // the badge's tooltip says "Step in Cienapps" — but Cienapps is still at 5 (the step was set in the planner)
  rec('2 [MINOR] the step badge tooltip does not claim "Step in Cienapps: 7" while Cienapps still has 5', !lb.concat(pmL).some(x => /^Step in Cienapps: 7/.test(x)), J(lb[0]));
  // ---- dashboard tile: a job set to 5 by hand with no list counts in LISTS TO ISSUE (office sets WO-6, P2 "not placed yet")
  await L.hookConfirm(o); await o.evaluate(() => seqOpen('P2')); await sleep(900);
  const npb = await o.evaluate(() => !![...document.querySelectorAll('tr.seq-npr [data-seqstep]')].find(x => x.dataset.seqstep === 'WO-6'));
  const r6 = await L.tapStep(o, 'WO-6', '5. WORK ORDER PROCESSED'); await L.settle(o);
  rec('13 "not placed yet" row (WO-6, P2): has the step button and the office sets 5', npb && r6 === 'ok' && L.job(S, 'WO-6').step === '5. WORK ORDER PROCESSED', J({ npb, r6 }));
  const dash1 = await roleView(browser, S, 'dash', pg => pg.evaluate(() => { const t = [...document.querySelectorAll('.dsh-tile')].find(x => /LISTS TO ISSUE/.test(x.innerText)); return t ? +t.querySelector('.dsh-n').textContent : null; }));
  rec('2 Dashboard: LISTS TO ISSUE goes up by 1 (WO-6 now processed, no list)', dash1 === dash0 + 1, J({ dash0, dash1 }));
  rec('2 [MINOR] the list due clock starts when 5 is set by hand (procAt stamped today, as an import would)', !!L.job(S, 'WO-6').procAt, J({ procAt: L.job(S, 'WO-6').procAt || null }));
  await o.evaluate(() => document.querySelectorAll('.pod-ovl,.seq-ovl').forEach(x => x.remove()));
  // ---- book WO-3 on a van, then the office ships it from the sequence window (open over the Deliveries page)
  { const j = L.job(S, 'WO-3'); Object.assign(j, { delVeh: 'VOLVO', delDay: 'Thu', delWk: '2026-10-19' }); S.row.version++; }
  await L.reload(o); await L.reload(p); await L.pmSeq(p);
  const nums0 = (await L.seqShown(p)).map(x => x.wo + '#' + x.n);
  const pre = { lists: await o.evaluate(() => { tab = 'l'; render(); return document.getElementById('app').innerText.includes('House T09-13'); }),
    saw: await roleView(browser, S, 'saw', pg => pg.evaluate(() => { wlShowUpcoming = true; render(); return document.getElementById('app').innerText.includes('House T09-13'); })),
    stores: await roleView(browser, S, 'stores', pg => pg.evaluate(() => { wlShowUpcoming = true; render(); return document.getElementById('app').innerText.includes('House T09-13'); })) };
  rec('3 (set-up) before the ship its list is on Cutting Lists, Saw and Stores', pre.lists && pre.saw && pre.stores, J(pre));
  await o.evaluate(() => { tab = 'd'; render(); seqOpen('P1'); }); await sleep(900); await L.hookConfirm(o);
  const rs = await L.tapStep(o, 'WO-3', '9. JOB SHIPPED'); await L.settle(o);
  const j = L.job(S, 'WO-3');
  rec('3 office ships WO-3 (9) from the sequence window: shippedAt, stepHand.from 7, plShip, history "(set on the sequence page)"', rs === 'ok' && !!j.shippedAt && j.stepHand && j.stepHand.from === '7. ASSEMBLY COMPLETE' && !!j.plShip && j.log.some(l => /→ 9\. JOB SHIPPED \(set on the sequence page\)/.test(l.what)), J({ rs, stepHand: j.stepHand, plShip: j.plShip }));
  const under = await o.evaluate(() => ({ tab, dl: !![...document.querySelectorAll('#app [data-dw]')].find(x => x.dataset.dw === 'WO-3'), ovl: !!document.querySelector('.seq-ovl') }));
  rec('13 the page under the sequence window (Deliveries) is redrawn at once — WO-3 gone; the window stays open', under.tab === 'd' && !under.dl && under.ovl, J(under));
  await L.reload(o);
  const board = await o.evaluate(() => { tab = 'b'; render(); return !![...document.querySelectorAll('[data-stepsel]')].find(x => x.dataset.stepsel === 'WO-3'); });
  const ship = await o.evaluate(() => { tab = 'h'; render(); return document.getElementById('app').innerText.includes('WO-3'); });
  const dl2 = await chip(o, 'WO-3');
  const lists = await o.evaluate(() => { tab = 'l'; render(); return document.getElementById('app').innerText.includes('House T09-13'); });
  rec('3 after the ship: off the Capacity Board, off 🚚 Deliveries, on the 📦 Shipped tab', !board && !dl2 && ship, J({ board, dl: !!dl2, ship }));
  rec('3 after the ship: its cutting list leaves the live Cutting Lists page (📦 Shipped lists)', !lists, J({ lists }));
  const saw = await roleView(browser, S, 'saw', pg => pg.evaluate(() => { wlShowUpcoming = true; render(); return document.getElementById('app').innerText.includes('House T09-13'); }));
  const stores = await roleView(browser, S, 'stores', pg => pg.evaluate(() => { wlShowUpcoming = true; render(); return document.getElementById('app').innerText.includes('House T09-13'); }));
  rec('3 after the ship: off Saw and Stores', !saw && !stores, J({ saw, stores }));
  const drv = await roleView(browser, S, 'driver', pg => pg.evaluate(async () => { ls.set('wpfDrvName', 'Dan'); ls.set('wpfDrvVeh', 'VOLVO'); ls.set('wpfDrvDay', 'Thu|2026-10-19'); render(); await new Promise(r => setTimeout(r, 100)); return document.getElementById('app').innerText.includes('WO-3'); }));
  rec('3 F1: booked on VOLVO Thu — still on the driver\'s phone after the office ships it', drv, J({ drv }));
  await L.reload(p); await L.pmSeq(p);
  const sh = await L.seqShown(p), nums = sh.filter(x => x.n).map(x => +x.n);
  rec('3 sequence renumbers 1..n with WO-3 out', !sh.some(x => x.wo === 'WO-3') && J(nums) === J(nums.map((_, i) => i + 1)), J({ before: nums0, after: sh.map(x => x.wo + '#' + x.n) }));
  const pmShip = await p.evaluate(async () => { pmTab = 'ship'; render(); await new Promise(r => setTimeout(r, 300)); const t = document.getElementById('app').innerText; pmTab = 'seq'; render(); return t.includes('WO-3'); });
  rec('3 PM page 📦 Shipped tab lists WO-3 after the office ship', pmShip, J({ pmShip }));
  // ---- ↩ Bring back to board (Shipped tab): old step and number back
  await o.evaluate(() => { officeWho = (cb) => cb('Ann Office'); tab = 'h'; render(); const b = [...document.querySelectorAll('[data-shb]')].find(x => x.dataset.shb === 'WO-3'); if (b) b.click(); }); await sleep(600); await L.settle(o);
  const jb = L.job(S, 'WO-3');
  await L.reload(p); await L.pmSeq(p);
  const sh2 = (await L.seqShown(p)).map(x => x.wo + '#' + x.n);
  rec('3 ↩ Bring back: step 7 back, not shipped, its old number back', jb.step === '7. ASSEMBLY COMPLETE' && !jb.shippedAt && J(sh2) === J(nums0), J({ step: jb.step, shippedAt: jb.shippedAt, nums0, sh2 }));
  await off.close(); await pm.close(); await browser.close(); L.finish();
})().catch(e => { console.error(e); process.exit(2); });
