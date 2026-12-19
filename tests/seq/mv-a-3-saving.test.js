// Coder (18 Dec, PR A step 3) — while a move saves the table is "saving": ▲ ▼ / # Move to… greyed and disabled, rows not
// draggable, a press during the save is ignored (no "someone else" message). After the redraw the moved row flashes pale yellow
// (~2 s) and is scrolled into view only when it is off screen. ▲ ▼ skip rows with no number (on hold, shipped while shown), so the
// number shown changes by exactly 1 and the toast "moved to #N" is true. Fake Supabase only. Run: node tests/seq/mv-a-3-saving.test.js
// Rows (shiplib): QC WO-1, QD WO-2, QB WO-4, QS WO-8, QA WO-3, QW waiting, QE WO-7, QG WO-9.
const L = require('./shiplib.js');
const { H, rec, sleep } = L;
const moves = S => (S.rpcCalls || []).filter(c => c.fn === 'seq_move').map(c => c.args);
const view = p => p.evaluate(() => [...document.querySelectorAll('tr.seq-r')].map(t => t.dataset.seqr).join());
const nums = p => p.evaluate(() => [...document.querySelectorAll('tr.seq-r')].map(t => t.dataset.seqr + '=' + t.querySelector('.seq-n').textContent).join());
(async () => {
  const browser = await H.chromium.launch();
  {
    const S = L.setup();
    const pm = await L.pmDev(browser, S, 'John Burke', { viewport: { width: 1400, height: 1000 } }); const p = pm.page;
    let release; S.holdS = new Promise(r => { release = r; });
    await L.click(p, '[data-sequp="QA"]'); await sleep(250);
    const st = await p.evaluate(() => ({ cls: !!document.querySelector('.seq-tbl.seq-saving'), up: [...document.querySelectorAll('[data-sequp],[data-seqdn],[data-seqto]')].every(b => b.disabled), drag: document.querySelectorAll('tr[data-seqr][draggable]').length, op: getComputedStyle(document.querySelector('[data-sequp="QG"]')).opacity }));
    rec('saving: table class "seq-saving", every ▲ ▼ / Move to disabled, no draggable row, buttons greyed', st.cls && st.up && st.drag === 0 && +st.op < 0.6, JSON.stringify(st));
    // a press during the save (keyboard / a click that got through / a direct call) is ignored
    await p.evaluate(() => { seqMoveReq('P1', 'QA', { up: 1 }, () => render()); seqMoveReq('P1', 'QG', { up: 1 }, () => render()); });
    await p.evaluate(() => { render(); }); await sleep(150);
    rec('a redraw during the save keeps the saving state', await p.evaluate(() => !!document.querySelector('.seq-tbl.seq-saving') && [...document.querySelectorAll('[data-sequp]')].every(b => b.disabled) && !document.querySelector('tr[data-seqr][draggable]')));
    S.holdS = null; release(); await sleep(1000);
    rec('after the save: ONE seq_move only (the presses during the save were ignored)', moves(S).length === 1 && moves(S)[0].p_ids.join() === 'QA', JSON.stringify(moves(S).map(m => m.p_ids)));
    rec('… no "someone else" / stale message; toast "Row moved to #4"', /Row moved to #4/.test(await L.toast(p)) && !/someone/i.test(await L.toast(p)), await L.toast(p));
    const af = await p.evaluate(() => ({ cls: !!document.querySelector('.seq-saving'), drag: document.querySelectorAll('tr[data-seqr][draggable]').length, fl: [...document.querySelectorAll('tr.seq-flash')].map(t => t.dataset.seqr).join(), bg: getComputedStyle(document.querySelector('tr.seq-flash td')).backgroundColor }));
    rec('after the redraw: not saving, rows draggable again, the moved row flashes pale yellow', !af.cls && af.drag === 8 && af.fl === 'QA' && /255, 243, 176/.test(af.bg), JSON.stringify(af));
    await sleep(2300); await p.evaluate(() => render()); await sleep(100);
    rec('the flash is gone after ~2 s (a later redraw does not flash again)', await p.evaluate(() => !document.querySelector('tr.seq-flash')));
    // scroll: in view → kept; off screen → scrolled into view
    await p.setViewportSize({ width: 1400, height: 420 }); await sleep(200);
    await p.evaluate(() => { const t = document.querySelector('tr[data-seqr]').getBoundingClientRect(); window.scrollTo(0, scrollY + t.top - 40); }); await sleep(100); // the first rows in view
    const y0 = await p.evaluate(() => window.scrollY);
    await L.click(p, '[data-seqdn="QC"]'); await sleep(900);
    rec('▼ on the top row (still in view): page not scrolled', await p.evaluate(() => window.scrollY) === y0, String(await p.evaluate(() => window.scrollY)));
    await p.evaluate(() => { window.__prompt = '8'; document.querySelector('[data-seqto="QD"]').click(); }); await sleep(900);
    const sc = await p.evaluate(() => { const r = document.querySelector('tr[data-seqr="QD"]').getBoundingClientRect(); return { top: r.top, bot: r.bottom, h: innerHeight, y: scrollY }; });
    rec('Move to 8 (row now off screen): scrolled so the moved row is in view', sc.y > y0 && sc.top >= 0 && sc.bot <= sc.h + 1, JSON.stringify(sc));
    rec('no page errors', !(S.errors || []).length, JSON.stringify(S.errors));
    await pm.close();
  }
  // ▲ ▼ skip rows with no number
  {
    const S = L.setup(r => { Object.assign(r.orders.find(x => x.wo === 'WO-8'), { step: '9. JOB SHIPPED', cienStep: '9. JOB SHIPPED', shippedAt: '2026-10-20T10:00:00Z', shippedStep: '9. JOB SHIPPED' }); r.orders.find(x => x.wo === 'WO-3').cienHold = true; });
    const pm = await L.pmDev(browser, S, 'John Burke'); const p = pm.page;
    await p.evaluate(() => { SEQV.ship = 'P1'; render(); }); await sleep(200);
    rec('(set-up) shipped WO-8 shown (✓, no number), WO-3 on hold (⏸)', await nums(p) === 'QC=1,QD=2,QB=3,QS=✓,QA=⏸,QW=4,QE=5,QG=6', await nums(p));
    await L.click(p, '[data-seqdn="QB"]'); await sleep(800);
    rec('▼ on #3 WO-4: past the shipped and on-hold rows, now #4 (number changed by exactly 1)', /QW=4,QB=4|QB=4/.test(await nums(p)) && (await view(p)).indexOf('QB') > (await view(p)).indexOf('QW') && await p.evaluate(() => (seqNoMap().row.get('QB') || {}).n) === 4, await nums(p));
    rec('… toast "Row moved to #4" (true)', /Row moved to #4/.test(await L.toast(p)), await L.toast(p));
    await L.click(p, '[data-sequp="QB"]'); await sleep(800);
    rec('▲ back: #3 again (past the on-hold and shipped rows)', await p.evaluate(() => (seqNoMap().row.get('QB') || {}).n) === 3 && /Row moved to #3/.test(await L.toast(p)), await nums(p) + ' ' + await L.toast(p));
    await L.click(p, '[data-sequp="QW"]'); await sleep(800);
    rec('▲ on the waiting row #4 (under the shipped / on-hold rows): to #3', await p.evaluate(() => (seqNoMap().row.get('QW') || {}).n) === 3 && /Row moved to #3/.test(await L.toast(p)), await nums(p) + ' ' + await L.toast(p));
    // hidden shipped (default view): ▲ ▼ still pass the hidden rows (unchanged behaviour)
    await p.evaluate(() => { SEQV.ship = ''; render(); }); await sleep(200);
    await L.click(p, '[data-seqdn="QW"]'); await sleep(800);
    rec('shipped hidden: ▼ on #3 → #4', await p.evaluate(() => (seqNoMap().row.get('QW') || {}).n) === 4, await nums(p));
    rec('screen = database; no page errors', await p.evaluate(() => [...document.querySelectorAll('tr.seq-r')].map(t => t.dataset.seqr).join()) === L.dbOrder(S).filter(x => x !== 'QS').join() && !(S.errors || []).length, JSON.stringify(S.errors) + L.dbOrder(S).join());
    await pm.close();
  }
  await browser.close();
  L.finish();
})().catch(e => { console.error(e); process.exit(1); });
