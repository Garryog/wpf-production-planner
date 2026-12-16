// Tester — PM upload, attack 5: (16) the office import with NO opts is identical to main 50bba85 on a rich file — the plan, the
// preview HTML, the result HTML and the saved jobs; (parity) a PM upload of rows that are all his gives the same jobs as the office
// import (only the history wording and the "uploaded by" note differ); (17) a 2,500-row file. Fake Supabase only.
// Run: node tests/pm-upload/a5-same.test.js
const L0 = require('./lib');
const { X, B, H, D, sleep, A, L, JOHN, HDR, S5, S6, S7, S8, S9, S11, S12, O, R, server, pm, office, upload, view, apply, settle, MAIN50, oldScreen, rec, finish } = L0;
const norm = s => String(s).replace(/\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(\.\d+)?Z/g, '<T>').replace(/\b[QUP][0-9a-z]{10,}\b/g, '<ID>')
  .replace(/title=\\?"Step(?: in Cienapps)?: ([^"\\·]*?)(?: · Cienapps: [^"\\]*)?\\?"/g, 'title="Step: $1"'); // 16 Dec (feature/seq-set-step): main's badge tooltip "Step in Cienapps: X" is now "Step: X[ · Cienapps: Y]" — the one wording change
const HD = ['WO # ', 'Title ', 'Customer ', 'Due Date ', 'Step ', 'Sub-Total ', 'Floor ', 'Unit ', 'Delivery Date ', 'Hours '];
const richOrders = () => [
  O('WO-801', { step: S8, cienStep: S8, delv: true, delVeh: 'V1', delDay: 'Mon' }), O('WO-802', { step: S6, cienStep: S6, delv: true }),
  O('WO-803', { step: S6, cienStep: S12, cienHold: true }), O('WO-804', { step: S9, cienStep: S9, cienShipped: S9, shippedAt: '2026-10-10T10:00:00Z', shippedStep: S9 }),
  O('WO-805', { customer: L, step: S8, cienStep: S8, dueKeep: '2026-11-13' }), O('WO-806', { delivDate: '2026-11-26', delivKeep: '2026-11-24' }),
  O('P-12', { floor: 'T09', unit: '30', step: '3. READY FOR UPLOAD', cienStep: undefined }), O('WO-807', { hours: 7, hoursSrc: 'hand' }), O('WO-808', { title: 'OLD TITLE', floor: 'T1', unit: '1' })];
const richFile = () => [HD, R('WO-801', A, S9, '2026-11-20'), R('WO-802', A, S12, '2026-11-27'), R('WO-803', A, S7, '2026-11-20'), R('WO-804', A, S7, '2026-11-20'),
  R('WO-805', L, S6, '2026-12-04'), R('WO-806', A, S5, '2026-11-20', { deliv: '2026-11-30' }), R('WO-807', A, S6, '2026-11-20').concat(12), R('WO-808', A, S7, '2026-11-20', { title: 'NEW TITLE', floor: 'T09', unit: '30', value: 2500 }),
  R('WO-900', A, S5, '2026-11-25', { floor: 'T09', unit: '30' }), R('WO-900', A, S5, '2026-11-25', { floor: 'T09', unit: '30' }), R('WO-D-1', A, '1. DRAWING', '2026-11-25', { floor: 'T09', unit: '31' }),
  R('WO-901', A, '', ''), R('WO-902', A, S11, '2026-11-25'), R('WO-903-A', A, '', '', { value: 300 }), R('WO-904', 'Brand New Customer', S7, '2026-11-26'), ['Total', '', '', '', '', 99]];
async function grab(browser, html) { // the preview can be wiped by a first-load redraw on either code (timing) — try again on a fresh pair, up to 3 times
  for (let k = 0; k < 3; k++) { const g = await grab1(browser, html); if (!/^NO PREVIEW/.test(g.pl) || k === 2) return g; console.log('INFO grab: no preview on try ' + (k + 1) + ' (' + (html ? 'main' : 'branch') + ') — again'); }
}
async function grab1(browser, html) {
  const S = server(richOrders());
  const t = html ? await oldScreen(browser, S, 'office') : await office(browser, S); const p = t.page;
  await sleep(1500); // pMineFix (after the lists load) redraws the page once — let it pass before the import, on both codes
  await B.makeFile(p, richFile(), 'x.xlsx');
  const r = await p.evaluate(async () => { showTab('i'); doImport(window.__upFile);
    for (let i = 0; i < 60 && !document.getElementById('imp-apply'); i++) { await new Promise(r => setTimeout(r, 200)); if (IMPPLAN && i > 10 && !document.getElementById('imp-apply')) { showTab('i'); renderImportPreview(IMPPLAN); } } // a page redraw (pMineFix) can wipe the preview on either code
    await new Promise(r => setTimeout(r, 300));
    const pv = document.getElementById('iprev').innerHTML, pl = JSON.stringify(IMPPLAN, (k, v) => v instanceof Set ? [...v] : v);
    document.querySelectorAll('[data-drq]').forEach(c => c.checked = true);
    window.confirm = () => true; const ab = document.getElementById('imp-apply'); if (!ab) return { pv, pl: 'NO PREVIEW: plan=' + !!IMPPLAN + ' pend=' + !!PEND + ' tab=' + tab + ' role=' + ROLE + ' pods=' + document.querySelectorAll('.pod-ovl').length + ' ' + document.getElementById('iprev').innerText.slice(0, 200) + ' BODY ' + document.body.innerText.slice(0, 600), res: '', orders: '', seen: '' }; ab.click(); await new Promise(r => setTimeout(r, 3500));
    return { pv, pl, res: document.getElementById('iprev').innerHTML, orders: JSON.stringify(DB.orders), seen: JSON.stringify(DB.drawSeen || null), imp: (document.getElementById('t-i') ? 1 : 0) }; });
  await settle(p);
  r.saved = JSON.stringify(S.row.orders); r.projects = JSON.stringify(S.db.t.projects.map(x => [x.id, x.cien_names]));
  await t.close();
  return Object.fromEntries(Object.entries(r).map(([k, v]) => [k, norm(v)]));
}
const first = (a, b) => { let i = 0; while (i < a.length && a[i] === b[i]) i++; return i >= a.length && i >= b.length ? '' : 'at ' + i + ': MAIN "…' + a.slice(Math.max(0, i - 60), i + 80) + '" BRANCH "…' + b.slice(Math.max(0, i - 60), i + 80) + '"'; };
(async () => {
  const browser = await H.chromium.launch();
  try {
    // ---- 16 office import (no opts) = main 50bba85
    if (!MAIN50) rec('git show 50bba85:index.html readable', false);
    else {
      const m = await grab(browser, MAIN50), b = await grab(browser, null);
      for (const k of ['pl', 'pv', 'res', 'orders', 'saved', 'seen', 'projects']) rec('16 office import with no opts = main 50bba85: ' + k, m[k] === b[k], first(m[k], b[k]));
    }
    // ---- parity: his rows only — PM upload vs office import give the same jobs (bar the history wording)
    {
      const ords = () => [O('WO-806', { delivDate: '2026-11-26', delivKeep: '2026-11-24', dueKeep: '2026-11-13' }), O('WO-807', { hours: 7, hoursSrc: 'hand' }), O('WO-808', { title: 'OLD TITLE', floor: 'T1', unit: '1', delv: true, delVeh: 'V1', delDay: 'Wed', delWk: '2026-11-16' }),
        O('WO-809', { step: S7, cienStep: S8, stepHand: { at: '2026-10-10T10:00:00Z', by: 'Ann', from: S7, to: S8 }, delvOverride: S7 }), O('WO-810', { cienNoStep: '2026-10-01' })];
      const F = [HD, R('WO-806', A, S6, '2026-12-01', { deliv: '2026-11-30' }), R('WO-807', A, S6, '2026-11-20').concat(12), R('WO-808', A, S7, '2026-12-02', { title: 'NEW TITLE', floor: 'T09', unit: '30', value: 2500 }),
        R('WO-809', A, S8, '2026-11-20'), R('WO-810', A, S6, '2026-11-20'), R('WO-920', A, S6, '2026-11-25', { floor: 'T09', unit: '31' }), R('WO-921', A, '', '2026-11-26'), R('WO-920-A', A, '', '', { value: 400 })];
      const S1 = server(ords()), S2 = server(ords());
      const Of = await office(browser, S1);
      await B.makeFile(Of.page, F, 'o.xlsx');
      await Of.page.evaluate(async () => { showTab('i'); doImport(window.__upFile); for (let i = 0; i < 60 && !document.getElementById('imp-apply'); i++) await new Promise(r => setTimeout(r, 200)); window.confirm = () => true; document.getElementById('imp-apply').click(); await new Promise(r => setTimeout(r, 3000)); });
      await settle(Of.page); await Of.close();
      const J = await pm(browser, S2, JOHN); await upload(J.page, F); await apply(J.page); await J.close();
      const strip = o => { const x = JSON.parse(JSON.stringify(o)); x.log = (x.log || []).filter(l => !/^Added by Cienapps import \(uploaded by John Burke, PM\)$/.test(l.what)); (x.log || []).forEach(l => { l.at = '<T>'; }); (x.dueHist || []).forEach(h => { h.at = '<T>'; });
        const so = v => Array.isArray(v) ? v.map(so) : v && typeof v === 'object' ? Object.keys(v).sort().reduce((a, k) => (a[k] = so(v[k]), a), {}) : v;
        return norm(JSON.stringify(so(x))).replace(/ \(uploaded by John Burke, PM\)/g, ''); };
      const wos = [...new Set(S1.row.orders.map(o => o.wo).concat(S2.row.orders.map(o => o.wo)))].filter(w => !/^WO-[1-6]$/.test(w));
      const diff = wos.filter(w => { const a = S1.row.orders.find(o => o.wo === w), b = S2.row.orders.find(o => o.wo === w); return !a || !b || strip(a) !== strip(b); });
      rec('parity: his rows only — the jobs after the PM upload = after the office import (history wording aside)', !diff.length, diff.map(w => w + ' ' + first(strip(S1.row.orders.find(o => o.wo === w) || {}), strip(S2.row.orders.find(o => o.wo === w) || {}))).join(' || ').slice(0, 900));
    }
    // ---- 17 a 2,500-row file (1,250 his new + 1,250 Mary's) on a board of 1,000 jobs
    {
      const ords = []; for (let i = 0; i < 1000; i++) ords.push(O('WO-5' + String(i).padStart(4, '0'), { customer: i % 2 ? L : A }));
      const S = server(ords);
      const J = await pm(browser, S, JOHN); const p = J.page;
      await p.evaluate(async () => { if (!LST.loaded) await lsLoad(); render(); }); await sleep(300); // (harness) a 1,000-job record loads after the test's first lists load
      const F = [HDR]; for (let i = 0; i < 1250; i++) { F.push(R('WO-7' + String(i).padStart(4, '0'), A, S5, '2026-11-27')); F.push(R('WO-8' + String(i).padStart(4, '0'), L, S5, '2026-11-27')); }
      const t0 = Date.now(); await upload(p, F);
      for (let i = 0; i < 120 && !(await p.evaluate(() => !!document.getElementById('pmimp-head'))); i++) await sleep(250);
      const tPrev = Date.now() - t0; const v = await view(p);
      rec('17 2,500 rows: preview ready (' + tPrev + ' ms, under 30 s), 1,250 new · 1,250 another PM\'s project · list capped', tPrev < 30000 && /1250 new/.test(v.head) && /another PM's project 1250/.test(v.skip) && /…and 1220 more/.test(v.skip), v.head + ' / ' + v.skip.split('\n')[0]);
      const t1 = Date.now(); await apply(p, 60000); const tApp = Date.now() - t1;
      const n = S.row.orders.filter(o => /^WO-7\d{4}$/.test(o.wo)).length, nm = S.row.orders.filter(o => /^WO-8\d{4}$/.test(o.wo)).length;
      rec('17 2,500 rows: applied and saved (' + tApp + ' ms, under 45 s): 1,250 added, none of Mary\'s', n === 1250 && nm === 0 && tApp < 45000, JSON.stringify({ n, nm, tApp }));
      await J.close();
    }
  } catch (e) { rec('test ran without crashing', false, e && e.stack); }
  await browser.close();
  finish();
})();
