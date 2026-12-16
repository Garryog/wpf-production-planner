// Cutting Lists page — a list whose jobs have all shipped drops off the default table (Garry, 16 Dec: "shipped jobs still in
// cutting list window"; 10 Dec: "when a job is shipped it goes straight onto shipped page and drops from other pages straight away").
// Covers: hidden by default; "Show N shipped / done" count; Show reveals; ✕ Clear hides again; a search that only finds a
// shipped list says so and Show opens it; a part-shipped list stays; a job brought back brings its list back; templates
// unaffected; archived still hidden; the project drop-down count and the "2 lists on WO" flag follow; 390 px no sideways scroll.
// Fake Supabase only. Run: node tests/lists-hide-shipped/t1.test.js
const X = require('../lists-filter/fixl.js');
const { F } = X;
const res = []; const rec = (n, ok, d) => { res.push(!!ok); console.log((ok ? 'PASS ' : 'FAIL ') + n + (d ? '  -> ' + d : '')); };
const j = JSON.stringify;
const wait = ms => new Promise(r => setTimeout(r, ms));
const snap = p => p.evaluate(() => {
  const txt = e => (e ? e.textContent.replace(/\s+/g, ' ').trim() : '');
  const s = document.getElementById('lh-state'), b = document.getElementById('lh-done'), m = document.querySelector('.lh-donemsg');
  return { home: [...document.querySelectorAll('[data-lhrow]')].map(e => e.getAttribute('data-lhrow')).sort(), st: s ? s.value : null,
    opts: s ? [...s.options].map(o => o.textContent) : [], btn: b ? txt(b) : null, msg: m ? txt(m) : null, x: !!document.getElementById('lh-x'),
    head: txt([...document.querySelectorAll('#lh div')].find(d => !d.children.length && /^📋 Lists — /.test(txt(d)))), proj: [...document.getElementById('lh-proj').options].map(o => o.textContent),
    two: [...document.querySelectorAll('[data-lhrow]')].filter(e => e.querySelector('.lh-two')).map(e => e.getAttribute('data-lhrow')),
    side: document.documentElement.scrollWidth - innerWidth };
});
const has = (a, ...ids) => ids.every(i => a.includes(i));
const none = (a, ...ids) => ids.every(i => !a.includes(i));
const ship = (p, wo) => p.evaluate(async wo => { const o = DB.orders.find(x => x.wo === wo); o.shippedAt = '2026-10-21T08:00:00Z'; render(); await new Promise(r => setTimeout(r, 60)); }, wo);
const setQ = (p, v) => p.evaluate(async v => { const q = document.getElementById('lh-q'); q.value = v; q.oninput(); await new Promise(r => setTimeout(r, 60)); }, v);
const click = (p, sel) => p.evaluate(async sel => { const b = document.querySelector(sel); if (!b) return false; b.click(); await new Promise(r => setTimeout(r, 60)); return true; }, sel);
const pickSel = (p, id, v) => p.evaluate(async ({ id, v }) => { const s = document.getElementById(id); s.value = v; s.onchange(); await new Promise(r => setTimeout(r, 60)); }, { id, v });

function server() {
  const S = X.server();
  // LSH: one job (WO-26-3106) that ships; LMX: two jobs, only one ships; LX3: a 2nd list on WO-26-1410 (ships); LAR: archived
  F.seedList(S, 'LSH', { name: 'House 6', wos: ['WO-26-3106'], list: { project_id: 'P3' } });
  F.seedList(S, 'LMX', { name: 'Houses 10 and 11', wos: ['WO-26-1410', 'WO-26-1411'], list: { project_id: 'P1' } });
  F.seedList(S, 'LX3', { name: 'House 10 extras', wos: ['WO-26-1410'], list: { project_id: 'P1' } });
  F.seedList(S, 'LSN', { name: 'Snag list', wos: ['WO-26-1416'], list: { project_id: 'P1', list_type: 'snag', deliver_by: '2026-10-23' } }); // snag list on a house that ships
  F.seedList(S, 'LAR', { name: 'House 16 old', wos: ['WO-26-1416'], list: { project_id: 'P1', archived: true } });
  return S;
}

(async () => {
  const browser = await X.H.chromium.launch();
  try {
    {
      const S = server();
      const t = await F.dev(browser, S, 'office', { viewport: { width: 1280, height: 900 } }), p = t.page;
      await p.evaluate(() => { setWho('Ann'); showTab('l'); render(); });
      let s0 = await snap(p);
      rec('A0 before anything ships: every open list shown, archived hidden, no "Show shipped" button', has(s0.home, 'LSH', 'LMX', 'LX3', 'L12') && none(s0.home, 'LAR') && s0.btn === null, j(s0));
      rec('A0b two live lists on WO-26-1410 are flagged on both', has(s0.two, 'LMX', 'LX3'), j(s0.two));
      await ship(p, 'WO-26-3106'); await ship(p, 'WO-26-1410'); await ship(p, 'WO-26-1416'); await ship(p, 'WO-26-2301');
      let s = await snap(p);
      const ch = await p.evaluate(() => Object.fromEntries([...document.querySelectorAll('[data-lhrow]')].map(r => [r.dataset.lhrow, (r.querySelector('.lh-bench') || {}).textContent || ''])));
      rec('A10 a SNAG list on a shipped house (still on the saw — independent flow) stays in the default view', s.home.includes('LSN') && /snag list/.test(ch.LSN || ''), j(ch.LSN));
      rec('A11 a shipped job\'s list with a row still WAITING (items to follow, F3) stays, with its chip', s.home.includes('LC1') && /items to follow/.test(ch.LC1 || ''), j(ch.LC1));
      rec('A1 default view: the shipped-job lists (House 6, House 10 extras) are hidden', none(s.home, 'LSH', 'LX3'), j(s.home));
      rec('A2 a part-shipped list (one job still live) stays', has(s.home, 'LMX', 'L12', 'L14', 'LC1', 'LG5', 'LD7', 'LNP'), j(s.home));
      rec('A3 archived still hidden', none(s.home, 'LAR'));
      rec('A4 state filter reads "Open (not shipped, not archived)" and keeps Done / shipped, Archived, Any state', s.st === '' && s.opts[0] === 'Open (not shipped, not archived)' && s.opts.includes('Done / shipped') && s.opts.includes('Archived') && s.opts.includes('Any state (incl. archived)'), j(s.opts));
      rec('A5 button "Show 2 shipped / done"', s.btn === 'Show 2 shipped / done', s.btn);
      rec('A6 the heading counts what is shown', s.head === '📋 Lists — ' + s.home.length, s.head);
      rec('A7 the "2 lists on WO-26-1410" flag is gone (the other list is done)', s.two.length === 0, j(s.two));
      const gc = a => +((a.find(x => x.startsWith('GLENVEAGH CITYWEST')) || '').match(/\((\d+)\)/) || [])[1];
      rec('A8 project drop-down count no longer counts the shipped list (GLENVEAGH one less)', gc(s.proj) === gc(s0.proj) - 1, j([s0.proj, s.proj]));

      // Show / Clear
      await click(p, '#lh-done'); s = await snap(p);
      rec('B1 Show: state filter set to Done / shipped — the two hidden lists, plus the done ones still on the bench (snag, items to follow)', s.st === 'done' && j(s.home) === j(['LC1', 'LSH', 'LSN', 'LX3']), j(s));
      rec('B2 … ✕ Clear is there, the Show button is gone', s.x && s.btn === null, j(s));
      await click(p, '#lh-x'); s = await snap(p);
      rec('B3 ✕ Clear: back to the default — shipped lists hidden again, button back', s.st === '' && none(s.home, 'LSH', 'LX3') && s.btn === 'Show 2 shipped / done', j(s));

      // search
      await setQ(p, 'house 6'); s = await snap(p);
      rec('C1 search "house 6" finds no open list → "No open list matches — 1 shipped / done list does. Show"', s.home.length === 0 && /^No open list matches — 1 shipped \/ done list does\. Show$/.test(s.msg || ''), j(s));
      rec('C2 … and the filter button counts the same 1', s.btn === 'Show 1 shipped / done', s.btn);
      await click(p, '.lh-donemsg [data-lhdone]'); s = await snap(p);
      rec('C3 tapping Show in the message shows House 6 (search kept)', j(s.home) === j(['LSH']) && s.st === 'done', j(s));
      await click(p, '#lh-x');
      await setQ(p, 'house 1'); s = await snap(p);
      rec('C4 a search that finds open lists too: they show, the button counts the hidden match', has(s.home, 'LMX', 'L12', 'L14') && none(s.home, 'LX3') && s.btn === 'Show 1 shipped / done' && s.msg === null, j(s));
      await setQ(p, 'zzz-nothing'); s = await snap(p);
      rec('C5 a search that matches nothing at all: plain "No lists match", no button', s.msg === null && s.btn === null && s.home.length === 0, j(s));
      await setQ(p, '');

      // with a project picked
      await pickSel(p, 'lh-proj', 'P3'); s = await snap(p);
      rec('D1 project GLENVEAGH picked: its shipped list hidden, button "Show 1"', none(s.home, 'LSH') && has(s.home, 'LG5') && s.btn === 'Show 1 shipped / done', j(s));
      await pickSel(p, 'lh-proj', '');

      // brought back
      await p.evaluate(async () => { shipBackApply(DB.orders.find(o => o.wo === 'WO-26-3106'), 'Ann'); render(); await new Promise(r => setTimeout(r, 60)); }); s = await snap(p);
      rec('E1 job brought back (↩ Back to Deliveries): its list reappears, the count drops to 1', has(s.home, 'LSH') && s.btn === 'Show 1 shipped / done', j(s));

      // templates
      await pickSel(p, 'lh-kind', 'tpl'); s = await snap(p);
      rec('F1 Templates: all 7 shown, no shipped button', s.home.length === 7 && s.btn === null, j(s));
      await pickSel(p, 'lh-kind', 'all'); s = await snap(p);
      rec('F2 Lists + templates: templates all there, the shipped list still hidden, button counts lists only', s.home.filter(i => i.startsWith('T')).length === 7 && none(s.home, 'LX3') && s.btn === 'Show 1 shipped / done', j(s));
      await pickSel(p, 'lh-kind', 'live');

      // archived
      await pickSel(p, 'lh-state', 'archived'); s = await snap(p);
      rec('G1 Archived: the archived list is there', j(s.home) === j(['LAR']), j(s.home));
      await pickSel(p, 'lh-state', 'any'); s = await snap(p);
      rec('G2 Any state: archived and done lists both there', has(s.home, 'LAR', 'LX3', 'LSH', 'LMX'), j(s.home));
      rec('G3 no page errors', !(S.errors || []).length, j(S.errors));
      await t.page.context().close();
    }
    // phone
    {
      const S = server();
      const t = await F.dev(browser, S, 'office', { viewport: { width: 390, height: 800 } }), p = t.page;
      await p.evaluate(() => { setWho('Ann'); showTab('l'); render(); });
      await ship(p, 'WO-26-3106');
      let s = await snap(p);
      rec('H1 390 px: button shown, no sideways scroll', s.btn === 'Show 1 shipped / done' && s.side <= 0, j({ btn: s.btn, side: s.side }));
      await setQ(p, 'house 6'); s = await snap(p);
      rec('H2 390 px: the search message fits, no sideways scroll', !!s.msg && s.side <= 0, j({ msg: s.msg, side: s.side }));
      await t.page.context().close();
    }
  } catch (e) { rec('test run crashed', false, e.stack || String(e)); }
  await browser.close();
  const bad = res.filter(x => !x).length;
  console.log(`\n${res.length - bad} passed, ${bad} failed`);
  process.exit(bad ? 1 : 0);
})();
