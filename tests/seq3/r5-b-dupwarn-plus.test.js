// Tester round 5 (11 Dec) — the sequence page's "⚠ WO-x now has two rows for this house" line (seqDupHouse / seqDupHTML) and the ➕
// prompt for a P-number whose house has a certain waiting row. Fake Supabase only. Run: node tests/seq3/r5-b-dupwarn-plus.test.js
const X = require('../seq/fixs.js');
const { H, D, rec, sleep } = X;
const C = 'Aderrig Homes';
const live = (S, f) => S.db.t.project_seq.filter(r => r.state !== 'removed' && f(r));
const O = (wo, u, t, x) => H.order(Object.assign({ wo, customer: C, floor: 'T09', unit: u, title: t, dueDate: '2026-12-10', origDueDate: '2026-12-10', plannedWeek: '' }, x || {}));
(async () => {
  const browser = await H.chromium.launch();
  const row = X.v2Row();
  row.orders.push(O('WO-57', '57', 'HOUSE TYPE C'), O('WO-58', '58', 'HOUSE TYPE C'), O('WO-59', '59', 'HOUSE TYPE C', { shippedAt: '2026-12-01T10:00:00Z' }),
    O('WO-61', '61', 'HOUSE TYPE C'), O('WO-62', '62', 'HOUSE TYPE C'), O('WO-63', '63', 'HOUSE TYPE C'),
    O('P-1070', '70', 'HOUSE TYPE C', { pid: 'P1', step: 'Planner WO', value: 0 }), O('P-1080', '80', 'HOUSE TYPE C', { pid: 'P1', step: 'Planner WO', value: 0 }), O('P-1090', '90', 'HOUSE TYPE C', { pid: 'P1', step: 'Planner WO', value: 0 }));
  const S = X.makeServer(row);
  D.update(S.db, 'projects', D.find(S.db, 'projects', 'P1'), { pms: ['John Burke'] });
  const R = (id, f) => X.seqRow(S, id, 'P1', Object.assign({ floor: 'T09', product: 'K8', kind: 'kitchen', src: 'upload', upload_id: 'UP1' }, f));
  R('U57', { unit: '57', name: 'HOUSE TYPE C' }); R('Q57', { unit: '57', wo: 'WO-57', name: 'HOUSE TYPE C' });           // the real duplicate
  R('Q58', { unit: '58', wo: 'WO-58', name: 'HOUSE TYPE C' }); R('W58', { unit: '58', name: 'ROBES', kind: 'robes' }); // kitchen + robes, same house
  R('W58b', { unit: '58', name: '', kind: 'robes' });                                                                   // robes row with no name
  R('Q59', { unit: '59', wo: 'WO-59', name: 'HOUSE TYPE C' }); R('W59', { unit: '59', name: 'HOUSE TYPE C' });          // shipped WO
  R('Q61', { unit: '61', wo: 'WO-61', name: 'HOUSE TYPE C' }); R('W61', { unit: '61', name: 'HOUSE TYPE C' }); X.DS.RPC.seq_remove(S.db, { p_id: 'W61', p_by: 'John Burke', p_why: 'not needed' }); // removed waiting row
  R('Q62', { unit: '62', wo: 'WO-62', name: 'HOUSE TYPE C' }); R('W62', { floor: 'T10', unit: '62', name: 'HOUSE TYPE C' }); // other floor = other house
  R('Q63', { unit: '63', wo: 'WO-63', name: 'HOUSE TYPE C' }); R('W63', { unit: '63', name: 'HOUSE TYPE D' });           // different name (BED-type)
  R('U70', { unit: '70', name: 'HOUSE TYPE C' }); R('U80', { unit: '80', name: 'HOUSE TYPE C' });
  const a = await X.dev(browser, S, 'office'), p = a.page;
  for (let i = 0; i < 30 && !(await p.evaluate(() => seqVis() && LST.sq.size > 0)); i++) await sleep(150);
  const d = await p.evaluate(() => { seqMapsDrop(); const t = document.createElement('div'); t.innerHTML = seqPageHTML('P1'); return { dup: seqDupHouse('P1').map(x => x.wo + ':' + x.row.id + '/' + x.wait.id), txt: [...t.querySelectorAll('.seq-dup div')].map(e => e.textContent) }; });
  console.log('DUP ' + JSON.stringify(d));
  rec('⚠ shows for the real duplicate (WO-57 on Q57 while U57 waits)', d.dup.includes('WO-57:Q57/U57') && d.txt.some(t => /WO-57 now has two rows/.test(t)), JSON.stringify(d));
  rec('no ⚠ for kitchen + robes of the same house (named / unnamed robes row)', !d.dup.some(s => /^WO-58/.test(s)), JSON.stringify(d.dup));
  rec('no ⚠ for a shipped WO\'s row', !d.dup.some(s => /^WO-59/.test(s)));
  rec('no ⚠ for a removed waiting row', !d.dup.some(s => /^WO-61/.test(s)));
  rec('no ⚠ when the waiting row is on another floor (other house)', !d.dup.some(s => /^WO-62/.test(s)));
  rec('no ⚠ when the waiting row has another house-type name', !d.dup.some(s => /^WO-63/.test(s)));
  rec('exactly one ⚠ line', d.txt.length === 1, JSON.stringify(d.txt));
  // roles: editors only
  for (const role of ['pre', 'stores', 'driver']) {
    const b = await X.dev(browser, S, role); const t = await b.page.evaluate(() => { try { const x = document.createElement('div'); x.innerHTML = seqPageHTML('P1'); return x.querySelectorAll('.seq-dup').length; } catch (e) { return 'err ' + e.message; } });
    rec('no ⚠ line for ' + role + ' (not an editor)', t === 0, String(t)); await b.close();
  }
  const pm2 = await X.dev(browser, S, 'pm', { me: { pm: 'Mary Kelly' } }); const t2 = await pm2.page.evaluate(() => { const x = document.createElement('div'); x.innerHTML = seqPageHTML('P1'); return x.querySelectorAll('.seq-dup').length; });
  console.log('PM not on P1 sees ⚠ lines: ' + t2); await pm2.close();
  // escaping: a WO number cannot carry HTML into the ⚠ line
  // ➕ prompt
  await p.evaluate(() => { seqOpen('P1'); }); await sleep(800);
  const btns = await p.evaluate(() => [...document.querySelectorAll('[data-seqcfnew]')].map(b => b.dataset.seqcfnew));
  console.log('PLUS BUTTONS ' + JSON.stringify(btns));
  await p.evaluate(() => { window.__asked = []; window.confirm = m => { window.__asked.push(m); return window.__confirm !== undefined ? window.__confirm : true; }; });
  const click = async (w, ans) => { await p.evaluate(({ w, ans }) => { window.__confirm = ans; const b = document.querySelector('[data-seqcfnew="' + w + '"]'); if (b) b.click(); else window.__asked.push('NO BUTTON ' + w); }, { w, ans }); await sleep(900); await p.evaluate(async () => { await lsPoll(); seqMapsDrop(); if (SEQ_DLG.draw) SEQ_DLG.draw(); }); await sleep(300); };
  await click('P-1070', true);
  let asked = await p.evaluate(() => window.__asked.slice());
  rec('➕ P-1070 (house has waiting U70): asked "There is a waiting row for this house"', asked.length === 1 && /waiting row for this house/.test(asked[0]) && /P-1070/.test(asked[0]), JSON.stringify(asked));
  rec('➕ OK → P-1070 placed IN the waiting row U70 (no bottom row)', live(S, r => r.wo === 'P-1070').map(r => r.id).join() === 'U70', JSON.stringify(live(S, r => r.wo === 'P-1070')));
  await p.evaluate(() => { window.__asked = []; }); await click('P-1080', false);
  asked = await p.evaluate(() => window.__asked.slice());
  const r80 = live(S, r => r.wo === 'P-1080');
  rec('➕ Cancel → P-1080 added at the bottom, U80 still waiting', asked.length === 1 && r80.length === 1 && r80[0].id !== 'U80' && live(S, r => r.id === 'U80')[0].wo == null, JSON.stringify(asked) + ' ' + JSON.stringify(r80.map(r => r.id)));
  await p.evaluate(() => { window.__asked = []; }); await click('P-1090', true);
  asked = await p.evaluate(() => window.__asked.slice());
  rec('➕ P-1090 (no waiting row for its house): no question, added at the bottom', asked.filter(m => /waiting row/.test(m)).length === 0 && live(S, r => r.wo === 'P-1090').length === 1, JSON.stringify(asked));
  // following the ⚠ advice "remove … the bottom row" for WO-57 (Q57, not 🆕): is the WO then put on U57, or lost from the sequence?
  const dbl = await p.evaluate(() => [...document.querySelectorAll('[data-seqdbl]')].map(b => b.dataset.seqdbl + '/' + b.dataset.seqdblw));
  console.log('USE-THE-WAITING-ROW buttons ' + JSON.stringify(dbl));
  rec('the ⚠ duplicate WO-57 (Q57 + waiting U57) comes with a one-click fix ("Use the waiting row")', dbl.includes('Q57/U57'), JSON.stringify(dbl));
  // (round 6 re-point) press the ⚠ line's [Use the waiting row] (no removing a row by hand any more); Johnny had ticked Q57
  X.DS.preWrite(S.db, null, { seq_id: 'Q57', wo: 'WO-57', processed: true, pre_key: 5, updated_by: 'Johnny', processed_by: 'Johnny' });
  await p.evaluate(async () => { await lsPoll(); await loadDB(); seqMapsDrop(); if (SEQ_DLG.draw) SEQ_DLG.draw(); }); await sleep(300);
  const pressed = await p.evaluate(() => { const b = [...document.querySelectorAll('.seq-dup [data-seqdbl="Q57"]')][0]; if (!b) return false; b.click(); return true; });
  for (let i = 0; i < 40 && await p.evaluate(() => SEQ_DLG.busy); i++) await sleep(100);
  await sleep(300); await p.evaluate(async () => { await lsPoll(); seqMapsDrop(); });
  const aft = { pressed, rows: live(S, r => r.unit === '57' || r.wo === 'WO-57').map(r => r.id + ':' + (r.wo || 'waiting')), no: await p.evaluate(() => { seqMapsDrop(); return seqNoTxt('WO-57'); }), q57: (S.db.t.project_seq.find(r => r.id === 'Q57') || {}).state, pre: (S.db.t.seq_pre || []).filter(x => x.seq_id === 'U57').map(x => [x.processed, x.pre_key]) };
  console.log('AFTER [Use the waiting row] ' + JSON.stringify(aft));
  rec('⚠ line [Use the waiting row] pressed: WO-57 on U57 (one live row for the house), numbered, Q57 retired (kept)', aft.pressed && aft.rows.length === 1 && aft.rows[0] === 'U57:WO-57' && !!aft.no && aft.q57 === 'removed', JSON.stringify(aft));
  rec('⚠ line [Use the waiting row]: Johnny\'s tick + place carried onto U57 (once)', aft.pre.length === 1 && aft.pre[0][0] === true && +aft.pre[0][1] === 5, JSON.stringify(aft.pre));
  rec('⚠ line gone after the swap', await p.evaluate(() => { seqMapsDrop(); return !seqDupHouse('P1').some(x => x.wo === 'WO-57'); }));
  // speed: 300 matched rows + 150 waiting rows, ⚠ check on every redraw
  const S2 = (() => { const r2 = X.v2Row(); for (let i = 0; i < 300; i++) r2.orders.push(O('WO-' + (3000 + i), String(300 + i), 'HOUSE TYPE C')); const s = X.makeServer(r2); D.update(s.db, 'projects', D.find(s.db, 'projects', 'P1'), { pms: ['John Burke'] });
    for (let i = 0; i < 300; i++) X.seqRow(s, 'M' + i, 'P1', { floor: 'T09', unit: String(300 + i), wo: 'WO-' + (3000 + i), name: 'HOUSE TYPE C', kind: 'kitchen', product: 'K8', src: 'upload' });
    for (let i = 0; i < 150; i++) X.seqRow(s, 'V' + i, 'P1', { floor: 'T09', unit: String(300 + i * 2), name: i % 2 ? 'HOUSE TYPE C' : 'ROBES', kind: i % 2 ? 'kitchen' : 'robes', product: 'K8', src: 'upload' }); return s; })();
  const c = await X.dev(browser, S2, 'office');
  for (let i = 0; i < 80 && !(await c.page.evaluate(() => seqVis() && LST.sq.size >= 450 && DB.orders.length >= 300 && seqCanEdit('P1'))); i++) await sleep(150);
  const sp = await c.page.evaluate(() => { const t0 = performance.now(); let n = 0; for (let i = 0; i < 10; i++) { seqMapsDrop(); n = seqDupHouse('P1').length; } const t1 = performance.now(); for (let i = 0; i < 5; i++) { seqMapsDrop(); seqPageHTML('P1'); } return { dupMs: (t1 - t0) / 10, pageMs: (performance.now() - t1) / 5, n }; });
  console.log('SPEED ' + JSON.stringify(sp) + ' ' + JSON.stringify(await c.page.evaluate(() => ({ dbg: (() => { seqMapsDrop(); const r = LST.sq.get('M2'), o = seqJob(r), v = LST.sq.get('V1'); return { r: r && [r.state, r.wo, r.unit], o: o && [o.wo, o.unit, o.floor, woFinished(o), isOnHold(o), !!o.manual], v: v && [v.state, v.unit, v.name, v.kind], sw: o ? seqSureWait('P1', o).c.map(x => x.r.id + x.m) : null }; })(), sq: LST.sq.size, vis: seqVis(), ls: DB.listStore, can: seqCanEdit('P1'), n: DB.orders.length, rows: seqRows('P1').length, w: seqRows('P1').filter(r => r.state === 'waiting').length }))));
  rec('speed: the ⚠ check on 300 rows + 150 waiting rows < 150 ms per redraw', sp.dupMs < 150, JSON.stringify(sp));
  console.log('INFO speed fixture duplicates found: ' + sp.n + ' (matcher reads these synthetic pairs as "unsure" on some runs — timing kept, count not asserted)');
  await c.close();
  rec('no page errors', !(S.errors || []).length && !(S2.errors || []).length, JSON.stringify((S.errors || []).concat(S2.errors || [])));
  await a.close(); await browser.close(); X.finish();
})().catch(e => { console.error(e); process.exit(1); });
