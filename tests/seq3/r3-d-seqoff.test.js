// Tester round 3 (11 Dec) — sequence OFF (sequence tables not there): every screen must be character-for-character the parent (re-pointed 14 Dec: parent = #29 after main with PR #31 merged in, 40b2a7b)
// PR #29 (40b2a7b). Same fake data loaded into the parent's index.html and this branch's; #app HTML compared per screen.
// Also the Excel exports (Export Changes, board export) cell-for-cell = parent, with the sequence ON on this branch.
// Fake Supabase only. Run: node tests/seq3/r3-d-seqoff.test.js
const L = require('../seq/shiplib.js');
const { H, D, rec, sleep } = L;
const PARENT = (() => { try { return require('child_process').execSync('git show 40b2a7b:index.html', { cwd: require('path').resolve(__dirname, '../..'), maxBuffer: 64 << 20 }).toString(); } catch (e) { return null; } })();
const BRANCH = require('fs').readFileSync(require('path').resolve(__dirname, '../../index.html'), 'utf8');
const VIEWS = [['office', 'b'], ['office', 'd'], ['office', 'l'], ['office', 'h'], ['office', 's'], ['saw'], ['stores'], ['driver'], ['floor'], ['pm'], ['prod', 'today'], ['dash']];
function data(r) {
  const g = w => r.orders.find(x => x.wo === w);
  Object.assign(g('WO-1'), { delv: true, delVeh: 'VOLVO', delDay: 'Wed', delWk: '2026-10-19' });
  Object.assign(g('WO-3'), { delv: true });
  r.orders.push(H.order({ wo: 'WO-BI-2542-17', customer: 'Aderrig Homes', floor: 'T09', unit: '50', title: "HOUSE O'GRADY", step: '5. WORK ORDER PROCESSED', dueDate: '2026-10-29', origDueDate: '2026-10-29', plannedWeek: '2026-10-26', delv: true }));
}
async function grab(browser, html, seqOn) {
  const S = L.setup(data); if (!seqOn) S.noSeqTables = true;
  const out = {};
  for (const [role, sub] of VIEWS) {
    const t = await L.offDev(browser, S);
    await L.swapHtml(t, html, role, role === 'pm' ? { pm: 'John Burke' } : null);
    out[role + (sub ? ':' + sub : '')] = await t.page.evaluate(async ({ role, sub }) => {
      if (role === 'driver') { localStorage.setItem('wpfDrvName', 'Dan'); localStorage.setItem('wpfDrvVeh', 'VOLVO'); }
      if (role === 'office') showTab(sub); else if (role === 'prod') { prodTab = sub; render(); } else render();
      await new Promise(r => setTimeout(r, 200));
      return (document.getElementById('app') || document.body).innerHTML.replace(/\d{1,2}:\d{2}(:\d{2})?/g, 'HH:MM');
    }, { role, sub: sub || '' });
    out._err = (out._err || 0) + (S.errors || []).length;
    await t.close();
  }
  // exports
  const t = await L.offDev(browser, S); await L.swapHtml(t, html, 'office');
  out._x = await t.page.evaluate(async () => {
    const got = []; const ow = XLSX.writeFile; XLSX.writeFile = (wb, fn) => { got.push({ fn: fn.replace(/_\d{4}-\d{2}-\d{2}/, ''), s: wb.SheetNames.map(n => [n, XLSX.utils.sheet_to_json(wb.Sheets[n], { header: 1, raw: false })]) }); };
    try {
      showTab('x'); await new Promise(r => setTimeout(r, 200));
      orig['WO-2'] = ''; origStep['WO-2'] = DB.orders.find(o => o.wo === 'WO-2').step || ''; DB.orders.find(o => o.wo === 'WO-2').plannedWeek = '2026-10-26';
      showTab('x'); await new Promise(r => setTimeout(r, 200));
      ['btn-xchg', 'btn-xfull', 'btn-xdlv', 'btn-xpov', 'btn-xpre', 'btn-xahd'].forEach(id => { const b = document.getElementById(id); if (b) b.click(); });
      if (typeof exportDeliveries === 'function') try { exportDeliveries(thisWk()); } catch (e) { got.push({ err: String(e) }); }
    } finally { XLSX.writeFile = ow; }
    return JSON.stringify(got).replace(/\d{1,2}:\d{2}/g, 'HH:MM');
  });
  await t.close();
  return out;
}
(async () => {
  const browser = await H.chromium.launch();
  if (!PARENT) { rec('parent 40b2a7b readable', false); L.finish(); }
  const a = await grab(browser, BRANCH, false), b = await grab(browser, PARENT, false);
  for (const k of Object.keys(b).filter(k => !k.startsWith('_'))) {
    let i = 0; while (i < a[k].length && a[k][i] === b[k][i]) i++;
    rec('sequence OFF, ' + k + ': identical to parent #29', a[k] === b[k], a[k] === b[k] ? a[k].length + ' chars' : '@' + i + ' BRANCH «' + a[k].slice(Math.max(0, i - 80), i + 160) + '» PARENT «' + b[k].slice(Math.max(0, i - 80), i + 160) + '»');
  }
  rec('sequence OFF: no page errors (branch / parent)', !a._err && !b._err, a._err + ' / ' + b._err);
  rec('sequence OFF: exports identical to parent', a._x === b._x, a._x.length + ' vs ' + b._x.length);
  const c = await grab(browser, BRANCH, true);
  rec('sequence ON: exports cell-for-cell = parent (no "#n" anywhere)', c._x === b._x && !/"#\d+"|#\d+\b/.test(c._x.replace(/WO #/g, '')), c._x.length + ' vs ' + b._x.length + ' ' + (c._x.match(/.{30}#\d+.{10}/) || [''])[0]);
  console.log('EXPORTS ' + b._x.slice(0, 300));
  // prints, sequence OFF: run sheets, labels, saw / stores sheets, cutting list, docket = parent
  const prints = async html => { const S = L.setup(data); S.noSeqTables = true; L.F3.seedList(S, 'L9', { wos: ['WO-BI-2542-17'], name: 'List L9', list: { sent_at: '2026-10-20T10:00:00Z' } });
    const t = await L.offDev(browser, S); await L.swapHtml(t, html, 'office');
    const r = await t.page.evaluate(async () => { const out = {}; window.__printed = []; window.open = () => { const w = { html: '', document: { write(h) { w.html += h; }, close() {} }, focus() {}, print() {}, close() {}, addEventListener() {} }; window.__printed.push(w); return w; };
      const take = k => { out[k] = (window.__printed || []).map(w => w.html).join('\n----\n').replace(/\d{1,2}:\d{2}/g, 'HH:MM'); window.__printed = []; };
      try { printRunSheets(thisWk()); } catch (e) { out.runErr = String(e); } take('run');
      const l = lsList('L1'); try { printLabels([l], 'saw'); } catch (e) { out.labErr = String(e); } take('labels');
      try { printWorkList('saw', 60); } catch (e) { out.sawErr = String(e); } take('saw');
      try { printWorkList('stores', 60); } catch (e) { out.stErr = String(e); } take('stores');
      try { lsPrintList('L9'); } catch (e) { out.lsErr = String(e); } take('list');
      return out; });
    await t.close(); return r; };
  const pa = await prints(BRANCH), pb = await prints(PARENT);
  for (const k of Object.keys(pb)) rec('sequence OFF print ' + k + ': identical to parent (' + (pb[k] || '').length + ' chars)', pa[k] === pb[k] && (pb[k] || '').length > 50, (() => { let i = 0; const x = pa[k] || '', y = pb[k] || ''; while (i < x.length && x[i] === y[i]) i++; return '@' + i + ' B«' + x.slice(i - 40, i + 100) + '» P«' + y.slice(i - 40, i + 100) + '»'; })());
  await browser.close(); L.finish();
})().catch(e => { console.error(e); process.exit(1); });
