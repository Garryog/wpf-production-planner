// Tester round 2 — PM upload: pmNoop (an office-only row run through the import "as the office would" to see if it changes anything)
// must have NO side effect (jobs, settings, nid, drawSeen, origStep / orig, history, network writes); rows it calls "unchanged" really
// are left alone by the next office import too; 2,500-row speed now that pmNoop runs per skipped row; new jobs from a PM upload land
// on the Capacity Board exactly like office-imported ones (Garry 15 Dec). Fake Supabase only.
// Run: node tests/pm-upload/a8-round2-noop-board.test.js
const L0 = require('./lib');
const { H, B, sleep, A, L, JOHN, HDR, S5, S7, S8, S9, S10, S12, O, R, server, pm, office, upload, view, apply, settle, officeImport, dbo, rec, finish } = L0;
const T = '2026-10-10T10:00:00Z';
const snap = p => p.evaluate(() => JSON.stringify({ db: DB, os: origStep, or: orig, ls: Object.keys(localStorage).sort().map(k => k + '=' + (/^wpf(Me|Pin|OpName)/.test(k) ? localStorage.getItem(k) : '#')) }));
(async () => {
  const browser = await H.chromium.launch();
  try {
    // ---- N1 pmNoop has no side effect; noop rows counted unchanged; the office import afterwards also leaves them alone
    {
      const noop = [
        O('WO-814', { step: S9, cienStep: S9, cienShipped: S9, shippedAt: T, shippedStep: S9, title: 'ALREADY SHIPPED' }),
        O('WO-815', { step: S6x(), cienStep: S12, cienHold: true, holdAt: T, title: 'ALREADY HELD' }),
        O('WO-816', { step: S9, cienStep: S9, cienShipped: S9, shipBack: { at: T, by: 'Ann', cs: S9 }, title: 'BROUGHT BACK' }),
        O('WO-817', { step: S10, cienStep: S10, cienShipped: S10, shippedAt: T, shippedStep: S10, installedAt: T, title: 'INSTALLED' })];
      const S = server(noop.concat([O('WO-818', { step: S8, cienStep: S8, title: 'WILL SHIP' })]));
      S.row.settings.drawSeen = { 'WO-D-1': { at: '2026-10-01', by: 'Ann' } };
      const J = await pm(browser, S, JOHN); const p = J.page;
      const FILE = [HDR, R('WO-814', A, S9, '2026-11-20', { title: 'ALREADY SHIPPED' }), R('WO-815', A, S12, '2026-11-20', { title: 'ALREADY HELD' }), R('WO-816', A, S9, '2026-11-20', { title: 'BROUGHT BACK' }), R('WO-817', A, S10, '2026-11-20', { title: 'INSTALLED' }), R('WO-818', A, S9, '2026-11-20', { title: 'WILL SHIP' })];
      await settle(p, 15000); await sleep(1500); await settle(p, 15000); // (harness) let the first-load saves finish before the snapshot
      const dbBefore = JSON.stringify(S.row), s0 = await snap(p), log0 = S.log.length;
      await upload(p, FILE);
      const v = await view(p), s1 = await snap(p);
      rec('N1 rows the office import would do nothing to are counted unchanged (4), only WO-818 "would ship"', v && /0 new · 0 updated · 4 unchanged · 1 need the office import/.test(v.head) && /would ship 1/.test(v.skip) && !/WO-81[4-7]/.test(v.skip), v && v.head + ' / ' + v.skip.split('\n')[0]);
      rec('N1 working the preview out (pmNoop per row) changed nothing on the page: jobs, settings, nid, drawSeen, origStep / orig, localStorage', s0 === s1, s0.length + ' vs ' + s1.length);
      const direct = await p.evaluate(() => { const b = boardMap(), before = JSON.stringify(DB); const rs = IMPPLAN.input.recs; let n = 0; for (let i = 0; i < 20; i++) rs.forEach(r => { if (pmNoop(r, b)) n++; }); return { same: before === JSON.stringify(DB), n }; });
      rec('N1 pmNoop called 100 times directly: DB unchanged', direct.same && direct.n === 80, JSON.stringify(direct));
      const writes = S.log.slice(log0).filter(x => /^(POST|PATCH|PUT|DELETE)/.test(x));
      rec('N1 no database write while the preview is worked out', !writes.length, JSON.stringify(writes.slice(0, 5)));
      rec('N1 the database copy is untouched by the preview', JSON.stringify(S.row) === dbBefore);
      await p.evaluate(() => document.getElementById('imp-cancel').click()); await sleep(300);
      rec('N1 Cancel: nothing changed', JSON.stringify(S.row) === dbBefore && (await snap(p)) === s0);
      const b = Object.fromEntries(['WO-814', 'WO-815', 'WO-816', 'WO-817'].map(w => [w, dbo(S, w)]));
      const Of = await office(browser, S); await officeImport(Of.page, FILE);
      const ch = Object.keys(b).filter(w => { const x = { ...dbo(S, w) }, y = { ...b[w] }; delete x.procAt; delete y.procAt; /* the office import stamps procAt on every job on the board */ return JSON.stringify(x) !== JSON.stringify(y); });
      rec('N1 the office import of the same file also leaves the 4 "unchanged" rows alone (pmNoop told the truth; procAt aside — the office import stamps every job), and ships WO-818', !ch.length && !!dbo(S, 'WO-818').shippedAt, ch.map(w => w + ' ' + L0.diffKeys(b[w], dbo(S, w)).join('; ')).join(' | '));
      rec('N1 drawSeen as it was', JSON.stringify(S.row.settings.drawSeen) === JSON.stringify({ 'WO-D-1': { at: '2026-10-01', by: 'Ann' } }));
      await Of.close(); await J.close();
    }
    // ---- N2 speed: 2,500 rows of his, most of them office-only rows that go through pmNoop
    {
      const ord = [], rows = [HDR];
      for (let i = 0; i < 2500; i++) { const wo = 'WO-' + (5000 + i);
        if (i % 5 === 0) { ord.push(O(wo, { step: S5 })); rows.push(R(wo, A, S7, '2026-11-27')); }
        else if (i % 5 === 1) { ord.push(O(wo, { step: S8, cienStep: S8 })); rows.push(R(wo, A, S9, '2026-11-20')); }
        else { ord.push(O(wo, { step: S9, cienStep: S9, cienShipped: S9, shippedAt: T, shippedStep: S9 })); rows.push(R(wo, A, S9, '2026-11-20')); } }
      const time = async (who) => {
        const S = server(ord.map(o => JSON.parse(JSON.stringify(o))));
        const t = who === 'pm' ? await pm(browser, S, JOHN) : await office(browser, S); const p = t.page;
        await B.makeFile(p, rows, 'big.xlsx');
        const ms = await p.evaluate(async who => { const t0 = performance.now(); if (who === 'pm') pmImpFile(window.__upFile); else { showTab('i'); doImport(window.__upFile); }
          for (let i = 0; i < 600 && !document.getElementById('imp-apply'); i++) await new Promise(r => setTimeout(r, 50)); return Math.round(performance.now() - t0); }, who);
        let head = ''; if (who === 'pm') head = (await view(p) || {}).head;
        let ams = 0; if (who === 'pm') { const t0 = Date.now(); await apply(p, 60000); ams = Date.now() - t0; }
        await t.close(); return { ms, head, ams };
      };
      const a = await time('pm'), b = await time('office');
      console.log('INFO N2 2,500 rows: PM preview ' + a.ms + ' ms (Apply ' + a.ams + ' ms), office preview ' + b.ms + ' ms — ' + a.head);
      rec('N2 2,500-row PM upload: preview in under 15 s and not more than 3× the office import\'s', a.ms < 15000 && a.ms <= Math.max(3 * b.ms, 3000), JSON.stringify({ pm: a.ms, office: b.ms }));
      rec('N2 …counts right: 500 updated, 1,500 unchanged (already shipped), 500 need the office import', /0 new · 500 updated · 1500 unchanged · 500 need the office import/.test(a.head), a.head);
      rec('N2 …Apply in under 20 s', a.ams < 20000, a.ams + ' ms');
    }
    // ---- D new jobs from a PM upload are on the Capacity Board exactly like office-imported ones
    {
      const FILE = [HDR, R('WO-990', A, S5, '2026-11-25', { title: 'NEW AT 5' }), R('WO-991', A, S7, '2026-12-02', { title: 'NEW AT 7', deliv: '2026-12-05' }), R('WO-992', A, S5, '', { title: 'NO DATE' }), R('WO-993', A, S5, '2027-03-01', { title: 'FAR AWAY' })];
      const S1 = server([]), S2 = server([]);
      const J = await pm(browser, S1, JOHN); await upload(J.page, FILE); await apply(J.page); await J.close();
      const Of = await office(browser, S2); await officeImport(Of.page, FILE); await Of.close();
      const strip = o => { if (!o) return null; const c = { ...o }; delete c.log; delete c.procAt; return JSON.stringify(c).replace(/\d{4}-\d\d-\d\dT[\d:.]+Z/g, '<T>'); };
      const diff = ['WO-990', 'WO-991', 'WO-992', 'WO-993'].filter(w => strip(dbo(S1, w)) !== strip(dbo(S2, w)));
      rec('D new jobs from the PM upload are the same jobs as from the office import (planned week, hours, step, delivery tag, dates) — only history / procAt differ', !diff.length, diff.map(w => w + ': ' + L0.diffKeys(dbo(S1, w), dbo(S2, w)).filter(x => !/^(log|procAt)/.test(x)).join('; ')).join(' | '));
      rec('D WO-990 auto-scheduled to its due week (not unscheduled)', !!(dbo(S1, 'WO-990') || {}).plannedWeek, JSON.stringify((dbo(S1, 'WO-990') || {}).plannedWeek));
      const Ob = await office(browser, S1);
      const onBoard = await Ob.page.evaluate(async () => { showTab('b'); await new Promise(r => setTimeout(r, 800)); const t = document.getElementById('app') ? document.getElementById('app').innerText : document.body.innerText; return { a: t.includes('WO-990'), b: t.includes('WO-991') }; });
      rec('D the office Capacity Board shows the PM\'s new WO-990 and WO-991', onBoard.a && onBoard.b, JSON.stringify(onBoard));
      await Ob.close();
    }
  } catch (e) { rec('test ran without crashing', false, e && e.stack); }
  await browser.close();
  finish();
})();
function S6x() { return '6. JOB CUT COMPLETE'; }
