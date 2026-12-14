// Tester round 3 (11 Dec) — (1) date tools with "Show shipped" ON: a shipped row ticked / 📅 on a shipped row never gets a date;
// (2) PM sequence table with Progress / Build week / Moved at 360 / 390 px: no sideways page scroll, Progress shown;
// (3) the shipped / on-hold / brought-back Progress chips. Fake Supabase only. Run: node tests/seq3/r3-e-phone-tools.test.js
const L = require('../seq/shiplib.js');
const { H, rec, sleep } = L;
const SHIP = r => { const o = r.orders.find(x => x.wo === 'WO-8'); Object.assign(o, { step: '9. JOB SHIPPED', cienStep: '9. JOB SHIPPED', shippedAt: '2026-10-20T10:00:00Z', shippedStep: '9. JOB SHIPPED' });
  Object.assign(r.orders.find(x => x.wo === 'WO-9'), { cienHold: { at: '2026-10-19T09:00:00Z' } });
  Object.assign(r.orders.find(x => x.wo === 'WO-3'), { step: '9. JOB SHIPPED', cienStep: '9. JOB SHIPPED', shipBack: { at: '2026-10-19T09:00:00Z', by: 'Ann', cs: '9. JOB SHIPPED' }, delv: true, delVeh: 'VOLVO', delDay: 'Thu', delWk: '2026-10-19' }); };
(async () => {
  const browser = await H.chromium.launch();
  {
    const S = L.setup(SHIP);
    const t = await L.pmDev(browser, S, 'John Burke'); const p = t.page;
    const o8 = JSON.stringify([L.job(S, 'WO-8').dueDate, L.job(S, 'WO-8').delivDate || '', (L.job(S, 'WO-8').dueHist || []).length]);
    await L.click(p, '#seq-shipt'); await sleep(400);
    const shown = await p.evaluate(() => [...document.querySelectorAll('tr.seq-r')].map(t => t.dataset.seqr).join());
    rec('Show shipped: QS (WO-8) shown', shown.includes('QS'), shown);
    const qsDate = await p.evaluate(() => !!document.querySelector('[data-seqdate="QS"]:not([disabled])'));
    if (qsDate) { // the 📅 is there: does using it write a date to the shipped job?
      const go = await L.dtGo(p, '[data-seqdate="QS"]');
      let w = { prev: '', ok: false };
      if (go) { await L.dtFill(p, { 'sd-date': '2026-12-15' }); w = await L.dtWhy(p, 'Customer delay'); if (w.ok) await L.dtSave(p); await L.closeDlg(p); }
      const o8b = JSON.stringify([L.job(S, 'WO-8').dueDate, L.job(S, 'WO-8').delivDate || '', (L.job(S, 'WO-8').dueHist || []).length]);
      const msg = go ? w.prev.slice(0, 200) : await L.toast(p);
      rec('Show shipped: the 📅 on the shipped row writes nothing to WO-8 (and says why)', o8b === o8, o8 + ' → ' + o8b + ' | save enabled ' + w.ok + ' | ' + msg);
    } else rec('Show shipped: no live 📅 on the shipped row', true);
    const tick = await p.evaluate(() => { const b = document.querySelector('[data-seqtick="QS"]'); return b ? (b.disabled ? 'disabled' : 'live') : 'none'; });
    for (const tool of ['set', 'push', 'spread']) {
      await p.evaluate(t => { const tk = seqTicks('P1'); tk.clear(); ['QB', 'QS', 'QA'].forEach(x => tk.add(x)); seqDateDlg('P1', [...tk], t, () => render()); }, tool); await sleep(300);
      await L.dtFill(p, tool === 'set' ? { 'sd-date': '2026-12-15' } : tool === 'push' ? { 'sd-n': '1', 'sd-u': 'wk' } : { 'sd-start': '2026-12-07', 'sd-pace': 'wday' });
      const w = await L.dtWhy(p, 'Customer delay');
      await L.dtSave(p); await L.closeDlg(p);
      const o8b = JSON.stringify([L.job(S, 'WO-8').dueDate, L.job(S, 'WO-8').delivDate || '', (L.job(S, 'WO-8').dueHist || []).length]);
      rec('Show shipped ON, ' + tool + ' with the shipped row ticked (tick box: ' + tick + '): no date written to WO-8; preview does not name it', o8b === o8 && !/WO-8/.test(w.prev), o8 + ' → ' + o8b + ' | ' + w.prev.slice(0, 200));
    }
    // Progress chips
    await L.click(p, '#seq-shipt'); await sleep(300);
    const prog = await p.evaluate(() => Object.fromEntries([...document.querySelectorAll('tr.seq-r')].map(t => [t.dataset.seqr, (t.querySelector('.seq-prog') || {}).innerText || ''])));
    rec('Progress: on-hold WO-9 says ⏸ ON HOLD; brought-back WO-3 says ↩ back from Shipped and its van (🚚 …Thu)', /ON HOLD/.test(prog.QG || '') && /back from Shipped/.test(prog.QA || '') && /🚚/.test(prog.QA || ''), JSON.stringify(prog));
    for (const w of [390, 360]) {
      await p.setViewportSize({ width: w, height: 800 }); await p.evaluate(() => render()); await sleep(400);
      const r = await p.evaluate(() => ({ sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth, prog: [...document.querySelectorAll('tr.seq-r .seq-prog')].filter(e => e.getBoundingClientRect().width > 0 && e.innerText.trim()).length, rows: [...document.querySelectorAll('tr.seq-r')].filter(t => (t.querySelector('td[data-l="WO"] b') || {}).textContent).length,
        pillCut: [...document.querySelectorAll('tr.seq-r .seq-n')].filter(e => e.getBoundingClientRect().right > innerWidth + 1).length }));
      rec(w + ' px PM sequence page: no sideways page scroll; Progress shown on every row', r.sw <= r.cw + 1 && r.prog === r.rows && !r.pillCut, JSON.stringify(r));
    }
    rec('no page errors', !(S.errors || []).length, JSON.stringify(S.errors));
    await t.close();
  }
  await browser.close(); L.finish();
})().catch(e => { console.error(e); process.exit(1); });
