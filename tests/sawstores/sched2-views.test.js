// Saw and Stores scheduled-only (Garry, 2 Dec 2026), part 2: the empty page, snag lists unchanged, phone 360 px, nothing is
// written to the database by merely looking, and Stores "Send to site" hides shipped jobs behind "Include shipped jobs".
// Fake Supabase only. Run: node tests/sawstores/sched2-views.test.js
const F = require('../stage3/fix3.js');
const X = require('../stores-docket/fixd.js');
const { H, D } = F;
const res = []; const rec = (n, ok, d) => { res.push(ok); console.log((ok ? 'PASS ' : 'FAIL ') + n + (d ? '  -> ' + String(d).slice(0, 300) : '')); };
const O = (wo, x) => H.order(Object.assign({ wo, customer: 'Aderrig Homes', dueDate: '2026-10-22', origDueDate: '2026-10-22', step: '7. ASSEMBLY COMPLETE' }, x || {}));
const writes = S => ({ p: S.patches.length, r: (S.rpcCalls || []).length, w: S.log.filter(x => !/^GET /.test(x)).length });
(async () => {
  const browser = await H.chromium.launch();
  { // ---- nothing booked or sent: the empty page; no writes by looking
    const row = F.v2Row(); row.orders = [O('WO-1'), O('WO-2', { delv: true })];
    const S = F.makeServer(row);
    F.seedList(S, 'L1', { wos: ['WO-1'] }); F.seedList(S, 'L2', { wos: ['WO-2'] });
    const saw = await F.dev(browser, S, 'saw'), st = await F.dev(browser, S, 'stores');
    const off = await F.dev(browser, S, 'office'), dash = await F.dev(browser, S, 'dash'); // opening a device may save (start-up tidy-ups) — measured after
    await F.sleep(1500);
    for (const p of [saw.page, st.page, off.page, dash.page]) await p.evaluate(() => render());
    const w0 = writes(S);
    const txt = async p => p.evaluate(() => document.getElementById('app').innerText);
    const e1 = await txt(saw.page), e2 = await txt(st.page);
    const msg = 'Nothing scheduled — lists appear here when the job is booked on a van on 🚚 Deliveries, or when a list is sent to the saw.';
    rec('saw: nothing booked or sent → "Nothing scheduled — …"', e1.includes(msg), e1.slice(0, 300));
    rec('stores: same empty text', e2.includes(msg));
    rec('saw TO DO 0, no Work ahead button (the unbooked lists are not "later")', /TO DO — 0 today/.test(e1) && !(await saw.page.evaluate(() => !!document.getElementById('wl-upc'))));
    for (const p of [saw.page, st.page]) await p.evaluate(() => { for (const [d, h, u] of [[true, false, false], [false, true, false], [false, false, true], [false, false, false]]) { wlShowDone = d; wlShowHold = h; wlShowUpcoming = u; render(); } });
    await off.page.evaluate(() => { showTab('l'); render(); }); await dash.page.evaluate(() => render());
    await F.sleep(1500);
    const w1 = writes(S);
    rec('merely viewing Saw / Stores (every tab), Cutting Lists and Management writes nothing', w1.p === w0.p && w1.r === w0.r && w1.w === w0.w, JSON.stringify([w0, w1, S.log.filter(x => !/^GET /.test(x)).slice(-5)]));
    rec('no list row changed (no sent_at, no archive) by the new rule', ['L1', 'L2'].every(id => { const l = D.find(S.db, 'lists', id); return !l.sent_at && !l.archived; }));
    // a job booked later appears without anything being written
    await saw.page.evaluate(() => { Object.assign(DB.orders.find(o => o.wo === 'WO-2'), { delVeh: 'VOLVO', delDay: 'Thu', delWk: '2026-10-19' }); render(); });
    rec('booking WO-2 on Volvo Thu puts L2 on the saw (TO DO)', await saw.page.evaluate(() => !!document.querySelector('[data-wldone="L2"]')));
    for (const t of [saw, st, off, dash]) await t.close();
  }
  { // ---- snag lists exactly as before; phone 360 px
    const row = F.v2Row(); row.orders = [O('WO-1', { delv: true, delVeh: 'SMART', delDay: 'Thu', delWk: '2026-10-19' }), O('WO-9', { step: '9. JOB SHIPPED', dueDate: '2026-10-01', origDueDate: '2026-10-01' })];
    const S = F.makeServer(row);
    F.seedList(S, 'L1', { wos: ['WO-1', 'WO-9'], name: 'House with a really long name that wraps on a phone 12A' });
    F.seedList(S, 'G1', { wos: [], list: { list_type: 'snag', deliver_by: '2026-10-23' } });
    F.seedList(S, 'G2', { wos: ['WO-9'], list: { list_type: 'snag', deliver_by: '2026-10-23' } }); // a snag list on a shipped house (snags come after delivery)
    const ph = await F.dev(browser, S, 'saw', { viewport: { width: 360, height: 740 } });
    const sg = await ph.page.evaluate(() => ['G1', 'G2'].map(id => { const l = lists().find(x => x.id === id); return [listOnBench(l, 'saw'), listOnBench(l, 'fit'), listDueKey(l, true) === listDueKey(l), listDeadline(l, true)].join('/'); }));
    rec('snag lists with a deliver-by date: on both sides, same dates as before — even one tagged to a shipped house keeps today\'s rule (its old due date)', sg.join() === 'true/true/true/2026-10-22,true/true/true/2026-09-30', sg.join());
    await ph.page.evaluate(() => { wlShowUpcoming = true; render(); });
    const m = await ph.page.evaluate(() => { const c = document.querySelector('[data-wldone="L1"]').closest('.wl-card'), bk = c.querySelector('.wl-bk'), r = bk.getBoundingClientRect(), cr = c.getBoundingClientRect();
      return { sw: document.documentElement.scrollWidth, bk: bk.innerText, inCard: r.left >= cr.left - 1 && r.right <= cr.right + 1, shp: !!c.querySelector('.wl-shp') }; });
    rec('phone 360 px: no sideways scroll; the booking chip "🚚 Smart Movers Thu 22 Oct" sits inside the card; SHIPPED tag shown', m.sw <= 360 && m.inCard && /🚚 Smart Movers Thu 22 Oct/.test(m.bk) && m.shp, JSON.stringify(m));
    const of = await F.dev(browser, S, 'office', { viewport: { width: 360, height: 740 } });
    await of.page.evaluate(() => showTab('l'));
    const lc = await of.page.evaluate(() => { const r = document.querySelector('[data-lhrow="L1"] .lh-bench'); return r ? r.innerText : ''; });
    rec('phone: Lists chip for L1 says booked Thu 22 Oct', /On saw\/stores: 🚚 booked Thu 22 Oct/.test(lc), lc);
    rec('no page errors', !(S.errors || []).length, (S.errors || []).join(' | '));
    await ph.close(); await of.close();
  }
  { // ---- Stores "Send to site": shipped jobs hidden behind a tick
    const S = X.makeServer();
    F.seedList(S, 'L9', { wos: ['WO-2'], name: 'House 9', lines: [['fit', 'Shipped tap', '2', null, null, 'Chrome mixer', '', '']] });
    S.row.orders.find(o => o.wo === 'WO-2').step = '9. JOB SHIPPED';
    const a = await X.dev(browser, S, 'stores');
    await a.page.evaluate(() => document.getElementById('dk-send').click()); await X.sleep(200);
    await a.page.evaluate(() => { const s = document.getElementById('dk-proj'); s.value = 'P1'; s.onchange({ target: s }); }); await X.sleep(600);
    const rows = () => a.page.evaluate(() => [...document.querySelectorAll('[data-dkrow]')].map(tr => tr.dataset.dkrow).join());
    const r0 = await rows(), lbl = await a.page.evaluate(() => { const l = document.querySelector('.dk-shp'); return l ? l.innerText : ''; });
    rec('Send to site: the shipped job\'s line is hidden by default; live job\'s lines offered', !/L9:1/.test(r0) && /L1:2/.test(r0), r0);
    rec('"Include shipped jobs (1 line)" tick, off by default', /Include shipped jobs \(1 line\)/.test(lbl) && !(await a.page.evaluate(() => document.getElementById('dk-shp').checked)), lbl);
    await a.page.evaluate(() => { const c = document.getElementById('dk-shp'); c.checked = true; c.onchange(); });
    rec('ticking it shows the shipped line', /L9:1/.test(await rows()));
    await a.page.evaluate(() => { document.getElementById('dk-all').click(); });
    const n1 = await a.page.evaluate(() => (document.getElementById('dk-make').textContent));
    await a.page.evaluate(() => { const c = document.getElementById('dk-shp'); c.checked = false; c.onchange(); });
    const n2 = await a.page.evaluate(() => (document.getElementById('dk-make').textContent));
    rec('unticking it drops the hidden shipped line from the selection (Make docket count goes down by 1)', (+(n1.match(/(\d+) item/) || [])[1]) - (+(n2.match(/(\d+) item/) || [])[1]) === 1, n1 + ' → ' + n2);
    rec('no page errors', !(S.errors || []).length, (S.errors || []).join(' | '));
    await a.close();
  }
  await browser.close();
  console.log(res.filter(x => !x).length + ' failed of ' + res.length);
})().catch(e => { console.error(e); process.exit(1); });
