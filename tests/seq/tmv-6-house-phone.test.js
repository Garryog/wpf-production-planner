// Tester (20 Dec, PR A) — Whole house (still in PR A) with real drags in both directions on a 60-row project, "# Move to N" with
// Whole house on (known PR B issue: confirm no worse than main — the {no} rule is unchanged), read-only PM, phone width 380 px
// (▲ ▼ / Move to work, flash visible, nothing scrolls sideways). Fake Supabase only. Run: node tests/seq/tmv-6-house-phone.test.js
const T = require('./tmv-lib.js');
const { H, rec, sleep, moves, view, lines, sel, see, startDrag, overY } = T;
const house = (p, id) => p.evaluate(id => { const me = seqRows('P1').find(r => r.id === id); const h = seqHouseOf(me); return seqRows('P1').filter(r => seqHouseOf(r) === h && (r === me || !seqShipHid('P1', r))).map(r => r.id); }, id);
(async () => {
  const browser = await H.chromium.launch();
  // 1. Whole house: real drags, both directions, on a scrambled list (house-mates apart)
  {
    const S = T.big(60);
    const pm = await T.pmDev(browser, S, 'John Burke', { viewport: { width: 1400, height: 1000 } }); const p = pm.page; await T.ready(p);
    // scramble: move every 3rd row to the top so the houses are split
    for (const id of ['R30', 'R13', 'R44', 'R2', 'R22']) await p.evaluate(id => seqMoveReq('P1', id, { to: 1 }, () => render()), id).then(() => sleep(500));
    await p.evaluate(() => { SEQV.house = true; render(); }); await sleep(200);
    let bad = 0; const log = []; let seed = 3; const rnd = n => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed % n; };
    for (let k = 0; k < 16; k++) {
      const ids = (await view(p)).split(','); const a = rnd(ids.length); let b = Math.max(0, Math.min(ids.length - 1, a + rnd(13) - 6));
      const src = ids[a], dst = ids[b], frac = rnd(2) ? 0.2 : 0.8, hs = await house(p, src);
      await see(p, ids[Math.floor((a + b) / 2)]); await startDrag(p, src); await overY(p, dst, frac); const ln = await lines(p);
      const db0 = T.dbOrder(S), m0 = moves(S).length; await p.mouse.up(); await sleep(700);
      const db1 = T.dbOrder(S);
      if (!ln) continue;
      const [on, side] = ln.split(':');
      let ex;
      if (hs.includes(on)) ex = db0; // dropped on a house-mate: nothing
      else { ex = db0.filter(x => !hs.includes(x)); const i = ex.indexOf(on); ex.splice(side === 'top' ? i : i + 1, 0, ...db0.filter(x => hs.includes(x))); }
      if (db1.join() !== ex.join()) { bad++; log.push(`${src}(${hs}) → ${ln}: got ${db1.slice(Math.max(0, db1.indexOf(src) - 3), db1.indexOf(src) + 4)}`); }
      if (hs.includes(on) && !/./.test(await T.toast(p))) log.push('[info] dropped on a house-mate ' + on + ': nothing happens, no message');
    }
    rec('Whole house ON: 16 real drags (up and down) — the whole house goes in at the line, in its own order, nothing else moves', !bad, log.join(' | '));
    // dropping on a house-mate: line drawn, drop does nothing, no message
    {
      const hs = await house(p, 'R40'); const mate = hs.find(x => x !== 'R40');
      await see(p, mate); const m0 = moves(S).length; await p.evaluate(() => { const t = document.getElementById('toast'); t.textContent = ''; t.classList.remove('show'); }); await startDrag(p, 'R40'); await overY(p, mate, 0.8); const ln = await lines(p); await p.mouse.up(); await sleep(500);
      rec('[UX, Low] Whole house: the line is drawn on a house-mate, but dropping there does nothing and says nothing', !(ln && moves(S).length === m0 && !(await T.toast(p))), 'line ' + ln + ' · sent ' + (moves(S).length - m0) + ' · toast "' + await T.toast(p) + '"');
    }
    // # Move to N with Whole house: where does the block start?
    const res = [];
    for (const [id, N] of [['R50', 3], ['R4', 20], ['R33', 1], ['R12', 40]]) {
      await p.evaluate(({ id, N }) => { window.__prompt = String(N); document.querySelector('[data-seqto="' + id + '"]').click(); }, { id, N }); await sleep(800);
      const hs = await house(p, id); const ns = await p.evaluate(hs => hs.map(x => (seqNoMap().row.get(x) || {}).n || 0), hs);
      res.push({ id, N, me: await p.evaluate(id => (seqNoMap().row.get(id) || {}).n, id), block: ns.join('/') , toast: await T.toast(p) });
    }
    rec('[known, PR B] # Move to N with Whole house: the tapped row (or the block\'s first row) is at #N', res.every(r => r.me === r.N || +r.block.split('/')[0] === r.N), JSON.stringify(res));
    rec('Whole house: no page errors', !(S.errors || []).length, JSON.stringify(S.errors));
    await pm.close();
  }
  // 2. read-only PM (not a PM of the project)
  {
    const S = T.setup();
    const pm = await T.pmDev(browser, S, 'Pat Other'); const p = pm.page;
    const st = await p.evaluate(() => ({ ro: !!document.querySelector('.seq-ro'), hd: document.querySelectorAll('td.seq-hd').length, drag: document.querySelectorAll('tr[draggable]').length, btn: document.querySelectorAll('[data-sequp],[data-seqdn],[data-seqto]').length, rows: document.querySelectorAll('tr.seq-r').length }));
    rec('read-only PM: "Read-only" note, no ⠿ handle, no draggable row, no ▲ ▼ / Move to', st.ro && !st.hd && !st.drag && !st.btn && st.rows > 0, JSON.stringify(st));
    const m0 = moves(S).length; await p.evaluate(() => seqMoveReq('P1', 'QG', { onto: 'QC', side: 'above' }, () => render())); await sleep(400);
    rec('read-only PM: a forced move call is refused (Read-only), nothing sent', moves(S).length === m0 && /Read-only/.test(await T.toast(p)), await T.toast(p));
    await pm.close();
  }
  // 3. phone 380 px (Chrome on Android size), PM tab and the 60-row list
  {
    const S = T.big(40);
    const pm = await T.pmDev(browser, S, 'John Burke', { viewport: { width: 380, height: 760 } }); const p = pm.page; await T.ready(p);
    const sw0 = await T.noScroll(p);
    rec('phone 380: nothing scrolls sideways (page width = screen width)', sw0.sw <= sw0.cw + 1, JSON.stringify(sw0));
    const b = p.locator('[data-sequp="R10"]'); await b.scrollIntoViewIfNeeded(); await b.tap().catch(() => b.click());
    await T.until(() => p.evaluate(() => !!document.querySelector('tr.seq-flash')), 3000); await sleep(150);
    const fl = await p.evaluate(() => { const t = document.querySelector('tr.seq-flash'); if (!t) return null; const r = t.getBoundingClientRect(); const td = t.querySelector('td.seq-n') || t.querySelector('td'); return { id: t.dataset.seqr, top: r.top, bot: r.bottom, h: innerHeight, bg: getComputedStyle(td).backgroundColor, anim: td.getAnimations().map(a => a.animationName + '@' + Math.round(a.currentTime)).join() }; });
    rec('phone 380: ▲ works, the moved row flashes and is on screen', moves(S).length === 1 && fl && fl.id === 'R10' && fl.top < fl.h && fl.bot > 0 && (/255, 243, 176/.test(fl.bg) || /seqfl/.test(fl.anim)), JSON.stringify(fl) + ' ' + await T.toast(p));
    await p.evaluate(() => { window.__prompt = '35'; document.querySelector('[data-seqto="R3"]').click(); }); await sleep(900);
    const f2 = await p.evaluate(() => { const t = document.querySelector('tr[data-seqr="R3"]'); const r = t.getBoundingClientRect(); return { top: r.top, bot: r.bottom, h: innerHeight, fl: t.classList.contains('seq-flash'), n: seqNoMap().row.get('R3').n }; });
    rec('phone 380: # Move to 35 → #35, scrolled into view, flashing', f2.n === 35 && f2.fl && f2.top >= -1 && f2.top < f2.h, JSON.stringify(f2));
    const sw1 = await T.noScroll(p);
    rec('phone 380: still nothing sideways after the moves', sw1.sw <= sw1.cw + 1, JSON.stringify(sw1));
    const sz = await p.evaluate(() => { const b = document.querySelector('[data-sequp]').getBoundingClientRect(); return { w: b.width, h: b.height }; });
    rec('phone 380: ▲ ▼ big enough to tap (≥ 28 px high)', sz.h >= 28, JSON.stringify(sz));
    rec('phone: no page errors', !(S.errors || []).length, JSON.stringify(S.errors));
    await pm.close();
  }
  await browser.close();
  T.finish();
})().catch(e => { console.error(e); process.exit(1); });
