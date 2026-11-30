// Tester attack round 3, weekly health check 30 Nov 2026 — Clear All guard merged with main (coded WO fold, PM sequence,
// safety copy in the browser's large store / IndexedDB, Job Cut auto-tick). Goes beyond clear-all-guard / -attack / -attack2.
// Fake Supabase only (tests/stage1/tsrv.js) — nothing live is touched. Run: node tests/health/clear-all-attack3.test.js
// Expected on d52756b: 39/42. Known FAILs: 4c x2 (MEDIUM — a screen with an unsaved edit to a job when Clear All ran brings that
// one job back: merge rule "deleted on one screen but changed on another — kept"); "Admin PIN stored as a number" (LOW, hand-edited row only).
const { H, makeServer, device, sleep } = require('../stage1/tsrv');
const res = []; const rec = (n, ok, d) => { res.push(ok); console.log((ok ? 'PASS ' : 'FAIL ') + n + (d ? '  -> ' + String(d).replace(/\s+/g, ' ').slice(0, 400) : '')); };
const J = JSON.stringify;
// A board with folded coded jobs: WO-100 holds the folded WO-BI-100 and PF-100 (pFrom, code:true), plus a P-number merged into WO-200.
const board = () => {
  const w100 = H.order({ wo: 'WO-100', title: 'Kitchen Type 2R' });
  w100.pFrom = [{ wo: 'WO-BI-100', at: '2026-11-27T10:00:00Z', by: 'Mary Office', code: true, job: H.order({ wo: 'WO-BI-100' }) },
    { wo: 'PF-100', at: '2026-11-27T10:00:00Z', by: 'Mary Office', code: true, job: H.order({ wo: 'PF-100' }) }];
  const w200 = H.order({ wo: 'WO-200' }); w200.pFrom = [{ wo: 'P-7', at: '2026-11-20T10:00:00Z', by: 'Mary Office', job: H.order({ wo: 'P-7' }) }];
  return { id: 'main', version: 1, nid: 8,
    settings: { staff: [{ n: 'Mary Office', r: ['office'] }, { n: "Garry O'Grady", r: ['admin'] }, { n: 'Pat Prod', r: ['prod'] }],
      pMerged: [{ at: '2026-11-20T10:00:00Z', by: 'Mary Office', wo: 'P-7', into: 'WO-200', why: 'L4b', job: H.order({ wo: 'P-7' }) }],
      lists: [{ id: 'L1', name: 'List one', wos: ['WO-100', 'WO-200'] }] },
    orders: [w100, w200, H.order({ wo: 'WO-300' }), H.order({ wo: 'E-300' })] };
};
// prompt answers in order; picks the named person in the name box; returns once the clear has been tried
async function clearAll(p, { who = 'Mary Office', answers = ['9000', 'DELETE'], pick = null, onPrompt = null } = {}) {
  await p.evaluate(({ who, answers }) => {
    if (who) sessionStorage.setItem('wpfWho', who); else sessionStorage.removeItem('wpfWho');
    window.__asked = []; window.__toasts = []; const a = answers.slice();
    window.prompt = m => { window.__asked.push(String(m)); if (window.__onPrompt) window.__onPrompt(String(m)); return a.length ? a.shift() : null; };
    window.confirm = () => true;
    if (!window.__t0) { window.__t0 = window.toast; window.toast = (m, s) => { window.__toasts.push(String(m)); return window.__t0(m, s); }; }
    showTab('b');
  }, { who, answers });
  if (onPrompt) await p.evaluate(onPrompt);
  await sleep(200);
  await p.evaluate(() => document.getElementById('btn-clearall').click());
  await sleep(150);
  if (pick === 'cancel') await p.evaluate(() => { const x = document.getElementById('pod-x'); if (x) x.click(); });
  else if (pick) await p.evaluate(n => { const b = [...document.querySelectorAll('.pod-ovl [data-pick]')].find(b => b.dataset.pick === n); if (b) b.click(); }, pick);
  await sleep(600);
  return p.evaluate(() => ({ n: DB.orders.length, asked: window.__asked, toasts: window.__toasts }));
}
const pendLocal = p => p.evaluate(() => { const o = {}; for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (/^wpfPending/.test(k)) o[k] = localStorage.getItem(k); } return o; });
const pendBigAll = p => p.evaluate(async () => { const r = await PIDB.all(); delete r._read; return r; });
const woOf = s => (s.row.orders || []).map(o => o.wo).sort().join(',');
const fullSmallStore = () => { // every planner safety-copy write to the small store throws "quota" → copy goes to the large store
  const orig = Storage.prototype.setItem;
  Storage.prototype.setItem = function (k, v) { if (this === localStorage && /^wpfPending/.test(String(k))) { const e = new Error('The quota has been exceeded.'); e.name = 'QuotaExceededError'; throw e; } return orig.call(this, k, v); };
};
(async () => {
  const browser = await H.chromium.launch();
  try {
    // ---------- (1) Clear All on a board with folded coded jobs, then reload: no safety copy brings anything back ----------
    for (const big of [false, true]) {
      const tag = big ? '[large store]' : '[small store]';
      const S = makeServer(board());
      const ctx = await browser.newContext({ viewport: { width: 1300, height: 900 }, timezoneId: 'Europe/Dublin' });
      if (big) await ctx.addInitScript(fullSmallStore);
      const { attach } = require('../stage1/tsrv');
      await ctx.addInitScript(() => { if (!sessionStorage.getItem('__init')) { sessionStorage.setItem('__init', '1'); localStorage.setItem('wpfRole', 'office'); localStorage.setItem('wpfPin_office', '9000'); localStorage.setItem('wpfBakDay', new Date().toISOString().slice(0, 10)); sessionStorage.setItem('wpfWho', 'T'); } window.alert = () => {}; window.confirm = () => true; });
      const dev = { name: 'A', errors: [] };
      let p = await ctx.newPage(); p.on('pageerror', e => dev.errors.push(String(e))); await attach(p, S, dev);
      await p.goto('https://wpf.test/?view=office'); await p.waitForFunction(() => typeof DB !== 'undefined' && DB.loaded, null, { timeout: 15000 });
      // an unsaved change is sitting in the safety copy when the clear starts (network down for a moment)
      dev.offline = true;
      await p.evaluate(() => { const o = DB.orders.find(x => x.wo === 'WO-100'); o.notes = 'edited before the clear'; sched(); });
      await sleep(1800);
      const pre = big ? await pendBigAll(p) : await pendLocal(p);
      rec('1' + tag + ' (set-up) an unsaved edit is held in the safety copy before the clear', Object.keys(pre).length > 0 && /edited before the clear/.test(J(pre)), Object.keys(pre).join(','));
      dev.offline = false; await sleep(1500); // the edit saves
      const st = await clearAll(p);
      await sleep(2500);
      rec('1' + tag + ' Clear All with folded coded jobs: screen 0 jobs, database 0 jobs, backup holds all 4', st.n === 0 && S.row.orders.length === 0 && S.backups.length === 1 && S.backups[0].orders_count === 4,
        J({ n: st.n, db: woOf(S), baks: S.backups.map(b => [b.orders_count, b.reason]) }));
      const after = big ? await pendBigAll(p) : await pendLocal(p);
      rec('1' + tag + ' after the clear has saved, no safety copy still mentions a cleared job', !/WO-100|WO-BI-100|WO-200|WO-300|E-300/.test(J(after)), J(after).slice(0, 300));
      await p.reload(); await p.waitForFunction(() => typeof DB !== 'undefined' && DB.loaded, null, { timeout: 15000 }); await sleep(2000);
      const n1 = await p.evaluate(() => DB.orders.map(o => o.wo));
      rec('1' + tag + ' reload (same tab): still 0 jobs on screen and in the database', n1.length === 0 && S.row.orders.length === 0, J({ screen: n1, db: woOf(S) }));
      // a new tab on the same device (reads every tab's copy from both stores)
      const p2 = await ctx.newPage(); await attach(p2, S, { name: 'A2', errors: [] });
      await p2.goto('https://wpf.test/?view=office'); await p2.waitForFunction(() => typeof DB !== 'undefined' && DB.loaded, null, { timeout: 15000 }); await sleep(2000);
      const n2 = await p2.evaluate(() => DB.orders.map(o => o.wo));
      rec('1' + tag + ' a new tab on the same device: 0 jobs, nothing recovered', n2.length === 0 && S.row.orders.length === 0, J({ screen: n2, db: woOf(S) }));
      rec('1' + tag + ' no page errors', dev.errors.length === 0, J(dev.errors));
      await ctx.close();
    }
    // (1b) The clear's own save does NOT get through (signal lost right after the backup) and the tab is closed. Reopen online:
    //      the safety copy holds the clear — the board must come back EMPTY (the clear finishes), not with the old jobs.
    for (const big of [false, true]) {
      const tag = big ? '[large store]' : '[small store]';
      const S = makeServer(board());
      const ctx = await browser.newContext({ viewport: { width: 1300, height: 900 }, timezoneId: 'Europe/Dublin' });
      if (big) await ctx.addInitScript(fullSmallStore);
      await ctx.addInitScript(() => { if (!sessionStorage.getItem('__init')) { sessionStorage.setItem('__init', '1'); localStorage.setItem('wpfRole', 'office'); localStorage.setItem('wpfPin_office', '9000'); localStorage.setItem('wpfBakDay', new Date().toISOString().slice(0, 10)); sessionStorage.setItem('wpfWho', 'T'); } window.alert = () => {}; window.confirm = () => true; });
      const { attach } = require('../stage1/tsrv');
      const dev = { name: 'A', errors: [] };
      const p = await ctx.newPage(); await attach(p, S, dev);
      await p.goto('https://wpf.test/?view=office'); await p.waitForFunction(() => typeof DB !== 'undefined' && DB.loaded, null, { timeout: 15000 });
      // the backup gets through, then the signal goes before the save
      await p.evaluate(() => { const f0 = window.fetch; window.fetch = async (u, o) => { const r = await f0(u, o); if (/planner_backups/.test(String(u)) && o && o.method === 'POST') window.__goOff = true; return r; }; });
      const poll = setInterval(async () => { try { if (await p.evaluate(() => !!window.__goOff)) dev.offline = true; } catch (e) {} }, 20);
      const st = await clearAll(p);
      clearInterval(poll); dev.offline = true;
      await sleep(2500);
      const kept = big ? await pendBigAll(p) : await pendLocal(p);
      rec('1b' + tag + ' (set-up) clear shown, database still has the 4 jobs, safety copy kept', st.n === 0 && S.row.orders.length === 4 && Object.keys(kept).length > 0, J({ n: st.n, db: woOf(S), keys: Object.keys(kept) }));
      await p.close(); dev.offline = false;
      const p2 = await ctx.newPage(); const d2 = { name: 'A2', errors: [] }; await attach(p2, S, d2);
      await p2.goto('https://wpf.test/?view=office'); await p2.waitForFunction(() => typeof DB !== 'undefined' && DB.loaded, null, { timeout: 15000 }); await sleep(3000);
      const n2 = await p2.evaluate(() => DB.orders.map(o => o.wo));
      rec('1b' + tag + ' reopened online: the recovered clear finishes — 0 jobs on screen and in the database (no old job, no folded WO-BI-/PF- job back)',
        n2.length === 0 && S.row.orders.length === 0, J({ screen: n2, db: woOf(S) }));
      await ctx.close();
    }
    // ---------- (2) another screen empties the board while the name box / PIN box is open ----------
    {
      const S = makeServer(board()); const D = await device(browser, S, { name: 'A' }); const p = D.page;
      // the board is emptied (as a refresh would) at the moment the Admin PIN box is up
      const st = await clearAll(p, { who: 'Mary Office', onPrompt: () => { window.__onPrompt = m => { if (/Admin PIN/.test(m)) { DB.orders = []; } }; } });
      await sleep(800);
      rec('2a board emptied by another screen while the Admin PIN box was open: no DELETE box, no backup, "Nothing to clear"',
        !st.asked.some(m => /Type DELETE/.test(m)) && S.backups.length === 0 && st.toasts.some(t => /Nothing to clear/.test(t)), J({ asked: st.asked, baks: S.backups.length, toasts: st.toasts }));
      await D.close();
    }
    {
      const S = makeServer(board()); const D = await device(browser, S, { name: 'A' }); const p = D.page;
      await p.evaluate(() => { sessionStorage.removeItem('wpfWho'); window.__asked = []; window.__toasts = []; const a = ['9000', 'DELETE'];
        window.prompt = m => { window.__asked.push(String(m)); return a.length ? a.shift() : null; }; const t0 = window.toast; window.toast = (m, s) => { window.__toasts.push(String(m)); return t0(m, s); }; showTab('b'); });
      await sleep(200); await p.evaluate(() => document.getElementById('btn-clearall').click()); await sleep(150);
      S.row.orders = []; S.row.version++; await p.evaluate(async () => { await loadDB(); });
      await p.evaluate(() => { const b = [...document.querySelectorAll('.pod-ovl [data-pick]')].find(b => b.dataset.pick === 'Mary Office'); if (b) b.click(); });
      await sleep(1200);
      const st = await p.evaluate(() => ({ asked: window.__asked, toasts: window.__toasts }));
      rec('2b board emptied (real refresh) while the name box was open: no PIN asked, no backup, "Nothing to clear"',
        st.asked.length === 0 && S.backups.length === 0 && st.toasts.some(t => /Nothing to clear/.test(t)), J({ ...st, baks: S.backups.length }));
      await D.close();
    }
    // ---------- (3) wrong PIN / cancel at each step / non-admin PINs ----------
    const cases = [
      ['cancel the name box', { who: '', pick: 'cancel' }],
      ['cancel the Admin PIN box', { answers: [] }],
      ['empty Admin PIN', { answers: [''] }],
      ['Office PIN 2468', { answers: ['2468', 'DELETE'] }],
      ['Production PIN 7777', { answers: ['7777', 'DELETE'] }],
      ['Design PIN 8888 (default)', { answers: ['8888', 'DELETE'] }],
      ['PM PIN 6666', { answers: ['6666', 'DELETE'] }],
      ['Admin PIN with a typo 900', { answers: ['900', 'DELETE'] }],
      ['right PIN, DELETE box cancelled', { answers: ['9000'] }],
      ['right PIN, typed "delete" (lower case)', { answers: ['9000', 'delete'] }],
      ['right PIN, typed "DELETE " with a trailing space', { answers: ['9000', 'DELETE '] }],
      ['right PIN, typed "Delete"', { answers: ['9000', 'Delete'] }],
    ];
    for (const [name, o] of cases) {
      const S = makeServer(board()); const D = await device(browser, S, { name: 'A' }); const p = D.page;
      await sleep(1500); const ord0 = J(S.row.orders); // (each first open saves once: the Export Changes baseline migration)
      const st = await clearAll(p, { pick: o.who === '' ? o.pick : null, ...o });
      await sleep(1600);
      rec('3 ' + name + ': nothing cleared, no backup, jobs in the database unchanged', st.n === 4 && J(S.row.orders) === ord0 && S.backups.length === 0, J({ n: st.n, db: S.row.orders.length, baks: S.backups.length, asked: st.asked.map(x => x.slice(0, 30)) }));
      await D.close();
    }
    // admin PIN changed in Settings to 4321: the old default 9000 no longer works
    {
      const b = board(); b.settings.pins = { admin: '4321' };
      const S = makeServer(b); const D = await device(browser, S, { name: 'A' }); const p = D.page;
      const st = await clearAll(p, { answers: ['9000', 'DELETE'] }); await sleep(1500);
      rec('3 Admin PIN changed to 4321: the default 9000 is refused', st.n === 4 && S.backups.length === 0, J({ n: st.n, baks: S.backups.length }));
      await D.close();
    }
    // the Admin PIN saved as a NUMBER in the settings row (hand-edited in Supabase): the right PIN must still work
    {
      const b = board(); b.settings.pins = { admin: 4321 };
      const S = makeServer(b); const D = await device(browser, S, { name: 'A' }); const p = D.page;
      const st = await clearAll(p, { answers: ['4321', 'DELETE'] }); await sleep(2000);
      rec('3 Admin PIN stored as a number (4321) in the database: typing 4321 is accepted', st.n === 0 && S.backups.length === 1, J({ n: st.n, baks: S.backups.length, toasts: st.toasts }));
      await D.close();
    }
    // ---------- (4) an out-of-date screen after the clear must not re-save old orders ----------
    for (const old of [false, true]) {
      const tag = old ? '[older version: origin/main]' : '[same version]';
      // 4a: screen B open on the board, makes NO change; A clears. B's next refresh / save must not put anything back.
      {
        const S = makeServer(board());
        const A = await device(browser, S, { name: 'A' }); const B = await device(browser, S, { name: 'B', old });
        await clearAll(A.page); await sleep(2500);
        await B.page.evaluate(async () => { await loadDB(); }); await sleep(2000);
        const nb = await B.page.evaluate(() => DB.orders.length);
        rec('4a' + tag + ' an idle out-of-date screen refreshes after the clear: 0 jobs, database stays empty', nb === 0 && S.row.orders.length === 0, J({ nb, db: woOf(S) }));
        // and it then saves a setting (week capacity) — the save must not carry old jobs
        await B.page.evaluate(() => { DB.weekCaps = DB.weekCaps || {}; DB.weekCaps['2026-W50'] = 77; sched(); }); await sleep(2500);
        rec('4a' + tag + ' ...then saves a setting: database still has 0 jobs', S.row.orders.length === 0, woOf(S));
        await A.close(); await B.close();
      }
      // 4b: screen B saves a setting change BEFORE it has refreshed (it still shows the 4 jobs, no job edited)
      {
        const S = makeServer(board());
        const A = await device(browser, S, { name: 'A' }); const B = await device(browser, S, { name: 'B', old });
        await clearAll(A.page); await sleep(2500);
        await B.page.evaluate(() => { DB.weekCaps = DB.weekCaps || {}; DB.weekCaps['2026-W50'] = 77; sched(); }); await sleep(3500);
        const nb = await B.page.evaluate(() => DB.orders.length);
        rec('4b' + tag + ' stale screen (still showing 4 jobs) saves a setting: no cleared job is re-saved', S.row.orders.length === 0 && nb === 0, J({ nb, db: woOf(S), cap: (S.row.settings.weekCaps || {})['2026-W50'] }));
        await A.close(); await B.close();
      }
      // 4c: screen B had edited one job (a note) and its save had not gone through when A cleared
      {
        const S = makeServer(board());
        const A = await device(browser, S, { name: 'A' }); const dB = { name: 'B', old }; const B = await device(browser, S, dB);
        dB.offline = true;
        await B.page.evaluate(() => { const o = DB.orders.find(x => x.wo === 'WO-300'); o.notes = 'B typed this'; sched(); }); await sleep(1600);
        await clearAll(A.page); await sleep(2500);
        dB.offline = false; await B.page.evaluate(() => window.dispatchEvent(new Event('online')));
        for (let i = 0; i < 80 && !S.row.orders.length; i++) await sleep(500); await sleep(1000);
        const nb = await B.page.evaluate(() => DB.orders.map(o => o.wo));
        rec('4c' + tag + ' stale screen with an unsaved note on WO-300 when the board was cleared: what comes back? (only WO-300 at most, never the other 3)',
          !/WO-100|WO-200|E-300/.test(woOf(S)), J({ screen: nb, db: woOf(S) }));
        rec('4c' + tag + ' MEDIUM (known merge rule "deleted on one screen but changed on another — kept"): no cleared job may re-appear in the database after Clear All',
          S.row.orders.length === 0, J({ db: woOf(S), screen: nb }));
        await A.close(); await B.close();
      }
    }
  } finally { await browser.close(); }
  console.log(res.filter(x => !x).length + ' failed of ' + res.length);
})().catch(e => { console.error(e); process.exit(1); });
