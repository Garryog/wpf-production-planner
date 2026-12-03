// Garry 3 Dec: "the none button for importing of drawing stage WOs not working" — ticks stay after pressing None.
// Real mouse clicks on Tick all / None in the "At drawing stage in Cienapps" box, in a realistic preview (date keep/take,
// shipped section, "left out" rows, WO numbers with quotes) and after everything that can happen while the preview is open:
// a 2-minute poll / another PC's save, the "plan changed while you were reviewing" re-show, result panels appended to
// #iprev, a sticky toast, a second file dropped, a second copy of the drawing box (duplicate ids), switching tabs.
// Stubbed Supabase only (tests/harness.js). Run: node tests/stage2/drawing-none.test.js
const H = require('../harness');
const res = []; const rec = (n, ok, d) => { res.push(ok); console.log((ok ? 'PASS ' : 'FAIL ') + n + (d ? '  -> ' + d : '')); };
const HDR = ['WO #', 'Title', 'Customer', 'Due Date', 'Step', 'Sub-Total', 'Floor', 'Unit'];
const sleep = ms => new Promise(r => setTimeout(r, ms));
const DRAW = ['WO-3001-1', 'WO-3001-2', 'WO-D-3001', 'WO-3003-1', 'WO-3004-1'];
const FILE = [HDR,
  ['WO-3001-1', 'APT 1 KITCHEN', 'Clancy', 46340, '1.DRAWING', 8000, 'GF', '1'], ['WO-3001-2', 'APT 2 KITCHEN', 'Clancy', 46330, '1.DRAWING', 9000, 'GF', '2'],
  ['WO-D-3001', 'Drawings', 'Clancy', 46331, '3. READY FOR UPLOAD', 0, '', ''], ['WO-3003-1', 'Quote "7" <b>', 'Q"<b>', 46335, '1.DRAWING', 500, '', ''],
  ['WO-3004-1', "O'Brien \"x\"", "O'B", 46336, '1.DRAWING', 600, '', ''], ['WO-LEFT-1', 'Left before', 'Ann', 46337, '1.DRAWING', 700, '', ''],
  ['WO-3002-1', 'HOUSE 5', 'Aspect', 46332, '4. READY FOR PRODUCTION', 7000, '', '5'],
  ['WO-DATE-1', 'Date moved', 'X', 46345, '4. READY FOR PRODUCTION', 1000, '', ''], ['WO-5001-1', 'Shipped one', 'X', 46320, '9. JOB SHIPPED', 1000, '', '']];
const ROW = () => ({ id: 'main', nid: 9, settings: { drawSeen: { 'WO-LEFT-1': { at: '2026-10-10', by: 'Ann' } } }, orders: [
  H.order({ wo: 'WO-DATE-1', dueDate: '2026-11-05', origDueDate: '2026-11-05', step: '4. READY FOR PRODUCTION', plannedWeek: '2026-11-02' }),
  H.order({ wo: 'WO-5001-1', dueDate: '2026-10-28', step: '7. ASSEMBLY COMPLETE', plannedWeek: '2026-10-26' })] });
const ticks = p => p.evaluate(() => [...document.querySelectorAll('#iprev [data-drq]')].map(c => c.checked));
const allAre = (a, v) => a.length > 0 && a.every(x => x === v);
// tick two by hand (real clicks on the boxes), press None, then Tick all, then None — all with the real mouse
async function cycle(p, tag) {
  const boxes = p.locator('#iprev #imp-draw [data-drq]'); const n = await boxes.count();
  if (n < 2) { rec(tag + ': drawing box shown', false, 'boxes ' + n); return; }
  await p.locator('#iprev #imp-draw button', { hasText: 'None' }).first().click(); // start from nothing ticked
  await boxes.nth(0).check(); await boxes.nth(n - 1).check(); // real mouse clicks on the boxes
  const t0 = await ticks(p);
  await p.locator('#iprev #imp-draw button', { hasText: 'None' }).first().click(); await sleep(50);
  const t1 = await ticks(p);
  await p.locator('#iprev #imp-draw button', { hasText: 'Tick all' }).first().click(); await sleep(50);
  const t2 = await ticks(p);
  await p.locator('#iprev #imp-draw button', { hasText: 'None' }).first().click(); await sleep(50);
  const t3 = await ticks(p);
  rec(tag + ': tick by hand → None unticks all; Tick all ticks all; None again unticks all',
    t0.filter(Boolean).length === 2 && allAre(t1, false) && allAre(t2, true) && allAre(t3, false), JSON.stringify({ t0, t1, t2, t3 }));
}
async function fresh(browser, vp) {
  const t = await H.open({ browser, now: '2026-10-19T10:00:00Z', viewport: vp, row: ROW() });
  await t.page.evaluate(() => { sessionStorage.setItem('wpfWho', 'Garry'); window.confirm = () => true; });
  await H.importAoa(t.page, FILE); await sleep(300);
  return t;
}
(async () => {
  const browser = await H.chromium.launch(); let t;
  try {
    t = await fresh(browser);
    let p = t.page;
    const pv = await p.evaluate(() => ({ drq: [...document.querySelectorAll('[data-drq]')].map(c => c.dataset.drq), dk: document.querySelectorAll('[data-dk]').length, txt: document.getElementById('iprev').innerText }));
    rec('realistic preview: drawing box with quotes + a left-out row, date keep/take, shipped section', DRAW.every(w => pv.drq.includes(w)) && pv.drq.includes('WO-LEFT-1') && pv.dk > 0 && /Moving to the Shipped/.test(pv.txt) && /left out/.test(pv.txt), JSON.stringify(pv).slice(0, 400));
    await cycle(p, 'plain preview');
    // date Take all / Keep all still work
    await p.click('#dk-keep'); const k1 = await p.evaluate(() => [...document.querySelectorAll('[data-dk]:checked')].map(r => r.value));
    await p.click('#dk-take'); const k2 = await p.evaluate(() => [...document.querySelectorAll('[data-dk]:checked')].map(r => r.value));
    rec('date Keep all / Take all work', allAre(k1, 'keep') && allAre(k2, 'take'), JSON.stringify({ k1, k2 }));

    // a 2-minute poll / another PC's save arriving while the preview is open
    t.server.row.orders.push(H.order({ wo: 'WO-OTHER-1' })); t.server.row.updated_at = new Date().toISOString();
    await p.evaluate(async () => { await refreshDB().catch(() => {}); mergedRender(); });
    await cycle(p, 'after a poll / another PC save');

    // result panels appended to #iprev (sequence matching, folds) and a sticky toast
    await p.evaluate(() => { document.getElementById('iprev').insertAdjacentHTML('beforeend', '<div id="imp-cfres">x</div><div id="imp-seqrec">y</div>'); toast('warning that sticks', true); });
    await cycle(p, 'after result panels + sticky toast');

    // a second copy of the drawing box in the page (duplicate ids) — the buttons must act on their own box
    // (present BEFORE the preview is drawn, so getElementById('drq-none') finds the other copy first)
    await p.evaluate(() => { const d = document.createElement('div'); d.id = 'dup-host'; d.innerHTML = drawHTML([{ o: { wo: 'WO-GHOST-1', title: 'g' }, flags: [] }]); document.body.prepend(d); });
    await H.importAoa(p, FILE); await sleep(300);
    await cycle(p, 'with a duplicate drawing box earlier in the page');
    const ghost = await p.evaluate(() => document.querySelector('#dup-host [data-drq]').checked);
    rec('…the other box was not touched', ghost === false);
    await p.locator('#dup-host button', { hasText: 'Tick all' }).click();
    const gh2 = await p.evaluate(() => ({ g: document.querySelector('#dup-host [data-drq]').checked, m: [...document.querySelectorAll('#iprev [data-drq]')].some(c => c.checked) }));
    rec('…its own Tick all ticks only its own box', gh2.g && !gh2.m, JSON.stringify(gh2));
    await p.evaluate(() => document.getElementById('dup-host').remove());

    // second file dropped while a preview is open
    await H.importAoa(p, FILE); await sleep(300);
    await cycle(p, 'second file dropped over an open preview');

    // None then Apply → nothing at drawing stage added; all marked left out
    await p.locator('#iprev #imp-draw [data-drq]').nth(1).click();
    await p.locator('#iprev #imp-draw button', { hasText: 'None' }).click();
    await p.click('#imp-apply'); await sleep(1500);
    const a = await p.evaluate(() => ({ wos: DB.orders.map(o => o.wo), seen: Object.keys(DB.drawSeen || {}) }));
    rec('None + Apply: no drawing-stage WO added', !a.wos.some(w => [...DRAW, 'WO-LEFT-1'].includes(w)) && a.wos.includes('WO-3002-1'), JSON.stringify(a.wos));
    rec('…and all of them are marked left out', [...DRAW, 'WO-LEFT-1'].every(w => a.seen.some(k => k.toUpperCase() === w.toUpperCase())), JSON.stringify(a.seen));
    await t.close();

    // "plan changed while you were reviewing" re-show
    t = await fresh(browser); p = t.page;
    await p.locator('#imp-draw [data-drq]').first().click();
    t.server.row.orders.find(o => o.wo === 'WO-DATE-1').notes = 'edited on another PC'; t.server.row.orders.find(o => o.wo === 'WO-DATE-1').plannedWeek = '2026-11-09';
    t.server.row.orders.push(H.order({ wo: 'WO-3002-1', step: '4. READY FOR PRODUCTION', dueDate: '2026-12-01' }));
    t.server.row.updated_at = new Date().toISOString();
    await p.click('#imp-apply'); await sleep(1500);
    const re = await p.evaluate(() => ({ ch: !!document.getElementById('imp-changed'), t: [...document.querySelectorAll('[data-drq]')].map(c => c.checked), plan: !!IMPPLAN }));
    rec('re-show after another PC changed the plan keeps the tick', re.plan && re.t.filter(Boolean).length === 1, JSON.stringify(re));
    await cycle(p, 'after the "plan changed" re-show');
    await p.click('#dk-keep'); const k3 = await p.evaluate(() => [...document.querySelectorAll('[data-dk]:checked')].map(r => r.value));
    rec('…date Keep all still works after the re-show', k3.length === 0 || allAre(k3, 'keep'), JSON.stringify(k3));
    await p.click('#imp-cancel');
    rec('…Cancel still works after the re-show', await p.evaluate(() => !IMPPLAN && /cancelled/.test(document.getElementById('iprev').innerText)));
    await t.close();

    // switching tabs away from Import and back
    t = await fresh(browser); p = t.page;
    await p.evaluate(() => { showTab('b'); }); await sleep(200); await p.evaluate(() => { showTab('i'); }); await sleep(300);
    const tb = await p.evaluate(() => ({ plan: !!IMPPLAN, box: !!document.getElementById('imp-draw') }));
    console.log('INFO tab away and back: IMPPLAN kept=' + tb.plan + ', preview on screen=' + tb.box);
    if (tb.box) await cycle(p, 'after switching tabs away and back');
    await H.importAoa(p, FILE); await sleep(300);
    await cycle(p, 'file dropped again after switching tabs');
    await t.close();

    // phone width
    t = await fresh(browser, { width: 390, height: 800 }); p = t.page;
    await cycle(p, 'phone width 390');
  } catch (e) { rec('test ran to the end', false, e.stack); }
  if (t && t.close) await t.close().catch(() => {});
  await browser.close();
  const f = res.filter(x => !x).length; console.log(f + ' failed of ' + res.length); process.exit(f ? 1 : 0);
})();
