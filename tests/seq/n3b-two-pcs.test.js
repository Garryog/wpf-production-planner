// Tester round 1 (8 Dec) — two PCs: a PM reorder on PC A shows on PC B's board after its poll; shipping on PC A renumbers on PC B.
// Fake Supabase only. Run: node tests/seq/n3b-two-pcs.test.js
const X = require('./nlib.js');
const { H, D, rec, sleep } = X;
(async () => {
  const browser = await H.chromium.launch();
  const S = X.makeServer();
  ['WO-1', 'WO-2', 'WO-3', 'WO-4'].forEach((w, i) => X.seqRow(S, 'R' + i, 'P1', { wo: w, state: 'matched', pos: i + 1 }));
  const A = await X.dev(browser, S, 'office'), B = await X.dev(browser, S, 'office');
  await B.page.evaluate(() => showTab('b')); await sleep(300);
  const pillB = () => B.page.evaluate(() => Object.fromEntries([...document.querySelectorAll('[data-hl]')].map(e => [e.dataset.hl, (e.nextElementSibling && e.nextElementSibling.classList.contains('seq-no')) ? e.nextElementSibling.textContent : ''])));
  let b0 = await pillB();
  rec('PC B board before: WO-1 #1 … WO-4 #4', b0['WO-1'] === '#1' && b0['WO-4'] === '#4', JSON.stringify(b0));
  // PC A: Move WO-4 to 1 in the sequence window
  await A.page.evaluate(() => { seqOpen('P1'); }); await sleep(500);
  await A.page.evaluate(() => { window.__prompt = '1'; document.querySelector('[data-seqto="R3"]').click(); }); await sleep(500);
  await A.page.evaluate(() => { const o = [...document.querySelectorAll('.pod-ovl')].filter(o => o.querySelector('[data-why]')).pop(); if (o) o.querySelector('[data-why="Production"]').click(); }); await sleep(800);
  await B.page.evaluate(async () => { for (let i = 0; i < 10; i++) { await lsPoll(); await new Promise(r => setTimeout(r, 150)); } }); await sleep(300);
  let b1 = await pillB();
  rec('PC A moved WO-4 to 1 → PC B board after its poll: WO-4 #1, WO-1 #2', b1['WO-4'] === '#1' && b1['WO-1'] === '#2', JSON.stringify(b1));
  // PC A ships WO-4 (job record saved) → PC B after its job poll: WO-1 back to #1
  await A.page.evaluate(async () => { const o = DB.orders.find(o => o.wo === 'WO-4'); o.shippedAt = new Date().toISOString(); sched(); render(); await new Promise(r => setTimeout(r, 2500)); });
  await B.page.evaluate(async () => { if (typeof pollNow === 'function') await pollNow(); else if (typeof syncNow === 'function') await syncNow(); else if (typeof loadDB === 'function') await loadDB(); render(); }); await sleep(2500);
  const b2 = await pillB();
  rec('PC A shipped WO-4 → PC B (after reload of the plan) shows WO-1 #1 again, WO-4 no number', b2['WO-1'] === '#1' && !b2['WO-4'], JSON.stringify(b2));
  rec('no page errors', !(S.errors || []).length, JSON.stringify(S.errors));
  await browser.close(); X.finish();
})().catch(e => { console.error(e); process.exit(1); });
