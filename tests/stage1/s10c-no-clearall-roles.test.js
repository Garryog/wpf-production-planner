// Tester (health check 14 Dec 2026) — "Clear All Orders" removed. Attack beyond s10 / s10b:
//  - every role (office, admin, prod, floor, dash, pm, saw, stores, driver) x three widths (1400 office PC, 1024 small laptop,
//    380 phone): HEAD vs origin/main. The ONLY allowed difference is the btn-clearall button / its text. Same button ids
//    otherwise, same screen text, page no wider than main (no new sideways scroll), no page errors / console errors on HEAD.
//  - office: every tab, page errors caught properly (pageerror listener on the page itself, not S.errors which srv.open never fills)
//  - admin: ＋ New Work Order + 📸 Offline Snapshot still work (if the admin view shows them on main too)
//  - Close week with a working backup on HEAD: backup row first, then the week is closed; with Clear All gone there is
//    still no path in the page that empties DB.orders wholesale (static check)
// Fake Supabase only (srv.attach); origin/main read with git show. Run: node tests/stage1/s10c-no-clearall-roles.test.js
const fs = require('fs'), path = require('path'), cp = require('child_process');
const { H, makeServer, attach } = require('./srv');
const ROOT = path.join(__dirname, '..', '..');
const res = []; const rec = (n, ok, d) => { res.push(ok); console.log((ok ? 'PASS ' : 'FAIL ') + n + (d ? '  -> ' + String(d).replace(/\s+/g, ' ').slice(0, 500) : '')); };
const HEAD = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
let MAIN = null; try { MAIN = cp.execSync('git -C ' + ROOT + ' show origin/main:index.html', { maxBuffer: 1 << 27 }).toString(); } catch (e) {}
// re-pointed (Tester round 1 on shipped follow-ups, 14 Dec): origin/main now HAS PR #31 (Clear All removed, 2db2b14), so the two
// "static" checks that needed main WITH the button compare against PR #31's own parent / result instead (fixed commits).
let PRE31 = null, PR31 = null; try { PRE31 = cp.execSync('git -C ' + ROOT + ' show 2db2b14^1:index.html', { maxBuffer: 1 << 27 }).toString(); PR31 = cp.execSync('git -C ' + ROOT + ' show 2db2b14:index.html', { maxBuffer: 1 << 27 }).toString(); } catch (e) {}
const NOW = '2026-12-14T09:00:00Z';
const row = () => ({ id: 'main', version: 1, nid: 3, settings: {}, orders: [
  H.order({ wo: 'WO-1-1', title: "O'Grady <script>x</script> kitchen 🍀", customer: 'Cust "A"', plannedWeek: '2026-12-14', dueDate: '2026-12-18', origDueDate: '2026-12-18', delv: true }),
  H.order({ wo: 'WO-1-2', plannedWeek: '2026-12-21', dueDate: '2026-12-24', origDueDate: '2026-12-24' }),
  H.order({ wo: 'WO-1-3', plannedWeek: '', dueDate: '2027-01-08', origDueDate: '2027-01-08' })] });

async function openHtml(browser, html, S, viewport) {
  const ctx = await browser.newContext({ viewport, timezoneId: 'Europe/Dublin' });
  await ctx.addInitScript(`(()=>{const T=${+new Date(NOW)};const R=Date;const off=T-R.now();class D extends R{constructor(...a){if(a.length===0){super(R.now()+off);}else super(...a);}static now(){return R.now()+off;}}window.Date=D;})()`);
  await ctx.addInitScript(() => {
    for (const r of ['admin', 'office', 'floor', 'saw', 'stores', 'driver', 'dash', 'pm', 'prod']) localStorage.setItem('wpfPin_' + r, '2468');
    localStorage.setItem('wpfRole', 'office'); localStorage.setItem('wpfBakDay', new Date().toISOString().slice(0, 10)); sessionStorage.setItem('wpfWho', 'Tester');
    window.alert = () => {}; window.confirm = () => true; window.prompt = () => 'Tester';
    window.open = () => ({ document: { write() {}, close() {}, open() {} }, focus() {}, print() {}, close() {} });
  });
  const page = await ctx.newPage(); const errs = [], cons = [];
  page.on('pageerror', e => errs.push(String(e))); page.on('console', m => { if (m.type() === 'error') cons.push(m.text()); });
  const t = { ctx, page, errs, cons };
  await attach(t, S); // fake Supabase; wpf.test re-routed below to the html under test
  await page.route(u => String(u).startsWith('https://wpf.test/'), route => {
    const m = route.request().method(), url = route.request().url();
    if (m === 'HEAD' || url.includes('?v=')) return route.fulfill({ status: 200, body: '' });
    return route.fulfill({ status: 200, contentType: 'text/html', body: html });
  });
  await page.goto('https://wpf.test/?view=office');
  await page.waitForFunction(() => typeof loadDB === 'function' && typeof XLSX !== 'undefined');
  await page.waitForTimeout(400);
  return t;
}
const grab = (p, role) => p.evaluate(async role => {
  try { localStorage.setItem('wpfPin_' + role, '2468'); setRole(role); } catch (e) { return { err: 'setRole ' + e }; }
  await new Promise(r => setTimeout(r, 250));
  if (role === 'office' || role === 'admin') { try { showTab('b'); } catch (e) {} await new Promise(r => setTimeout(r, 250)); }
  const app = document.getElementById('app') || document.body;
  const ids = [...document.querySelectorAll('button[id]')].filter(b => b.offsetParent !== null).map(b => b.id).sort();
  const txt = app.innerText.replace(/\d{1,2}:\d{2}(:\d{2})?/g, '##:##').replace(/\s+/g, ' ').trim();
  return { ids, txt, sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth, pwo: !!document.getElementById('btn-pwo'), snap: !!document.getElementById('btn-snap') };
}, role);

(async () => {
  rec('origin/main readable with git show', !!MAIN); if (!MAIN) process.exit(1);
  // static
  rec('static: HEAD (and origin/main) have no btn-clearall / "Clear All Orders" anywhere; main before PR #31 (2db2b14^1) did', !!PRE31 && !/btn-clearall|Clear All Orders/.test(HEAD) && !/btn-clearall|Clear All Orders/.test(MAIN) && /btn-clearall/.test(PRE31));
  const wipes = s => (s.match(/DB\.orders\s*=\s*\[\]/g) || []).length;
  rec('static: no code path left that sets DB.orders = [] (main had ' + wipes(MAIN) + ')', wipes(HEAD) === 0, 'HEAD ' + wipes(HEAD));
  rec('static: backupFirst still defined and still used by Close week', /async function backupFirst\(/.test(HEAD) && /backupFirst\('Close week Wk '/.test(HEAD));
  // was "HEAD = main minus exactly the 11 clear-all lines" — true only while HEAD was PR #31 itself. Now: PR #31 removed exactly 11
  // lines (nothing added), and not one of those removed lines is back in HEAD.
  rec('static: PR #31 = its parent minus exactly the 11 clear-all lines, and none of those lines is back in HEAD', !!PRE31 && !!PR31 && (() => { const h = new Set(HEAD.split('\n')), m = PRE31.split('\n'), q = PR31.split('\n'), qs = new Set(q); const extra = q.filter(x => !m.includes(x)), gone = m.filter(x => !qs.has(x)); return extra.length === 0 && m.length - q.length === 11 && gone.length && !gone.some(x => x.trim() && h.has(x)); })());

  const browser = await H.chromium.launch();
  const roles = ['office', 'admin', 'prod', 'floor', 'dash', 'pm', 'saw', 'stores', 'driver'];
  const widths = [{ width: 1400, height: 900 }, { width: 1024, height: 768 }, { width: 380, height: 800 }];
  for (const vp of widths) {
    const SH = makeServer(row()), SM = makeServer(row());
    const h = await openHtml(browser, HEAD, SH, vp), m = await openHtml(browser, MAIN, SM, vp);
    for (const role of roles) {
      const a = await grab(h.page, role), b = await grab(m.page, role);
      const tag = role + ' @' + vp.width + 'px';
      if (a.err || b.err) { rec(tag + ' renders', false, (a.err || '') + ' | ' + (b.err || '')); continue; }
      const mIds = b.ids.filter(x => x !== 'btn-clearall');
      rec(tag + ': same visible buttons as origin/main apart from btn-clearall', JSON.stringify(a.ids) === JSON.stringify(mIds), 'HEAD-only ' + a.ids.filter(x => !mIds.includes(x)) + ' / main-only ' + mIds.filter(x => !a.ids.includes(x)));
      const bt = b.txt.replace(' Clear All Orders', '');
      let i = 0; while (i < a.txt.length && a.txt[i] === bt[i]) i++;
      rec(tag + ': screen text identical to origin/main once "Clear All Orders" is taken out', a.txt === bt, a.txt === bt ? '' : '@' + i + ' HEAD «' + a.txt.slice(Math.max(0, i - 80), i + 120) + '» MAIN «' + bt.slice(Math.max(0, i - 80), i + 120) + '»');
      rec(tag + ': page no wider than main (no new sideways scroll)', a.sw <= b.sw, 'HEAD ' + a.sw + '/' + a.cw + ' main ' + b.sw + '/' + b.cw);
      if (b.pwo || b.snap) rec(tag + ': ＋ New Work Order / 📸 Offline Snapshot shown where main shows them', a.pwo === b.pwo && a.snap === b.snap, JSON.stringify({ head: [a.pwo, a.snap], main: [b.pwo, b.snap] }));
    }
    // office: every tab on HEAD
    const tabs = await h.page.evaluate(async () => { setRole('office'); const out = {}; for (const t of ['b', 'd', 'h', 'l', 'i', 'x', 's']) { try { showTab(t); await new Promise(r => setTimeout(r, 250)); out[t] = 'ok'; } catch (e) { out[t] = 'ERR ' + e; } } showTab('b'); return out; });
    rec('office @' + vp.width + 'px: every tab renders', Object.values(tabs).every(v => v === 'ok'), JSON.stringify(tabs));
    const mErr = m.errs.length, mCons = m.cons.length;
    rec('@' + vp.width + 'px: no page errors on HEAD across all roles/tabs (main had ' + mErr + ')', h.errs.length === 0, h.errs.join(' | '));
    rec('@' + vp.width + 'px: no more console errors on HEAD than main', h.cons.length <= mCons, 'HEAD ' + h.cons.length + ' main ' + mCons + ' ' + h.cons.join(' | ').slice(0, 300));
    await h.ctx.close(); await m.ctx.close();
  }

  // admin: the two buttons work (if admin sees them)
  {
    const S = makeServer(row()); const h = await openHtml(browser, HEAD, S, { width: 1400, height: 900 }); const p = h.page;
    const r = await p.evaluate(async () => { setRole('admin'); try { showTab('b'); } catch (e) {} await new Promise(r => setTimeout(r, 200));
      const b = document.getElementById('btn-pwo'); if (!b) return { shown: false };
      b.click(); document.getElementById('pwo-title').value = 'Admin snag'; document.getElementById('pwo-due').value = '2026-12-18'; document.getElementById('pwo-val').value = '100';
      document.getElementById('pwo-add').click(); await new Promise(r => setTimeout(r, 250)); clearTimeout(saveT); await saveDB(); await new Promise(r => setTimeout(r, 300));
      const blobs = []; const cu = URL.createObjectURL; URL.createObjectURL = x => { blobs.push(x); return 'blob:x'; };
      const ac = HTMLAnchorElement.prototype.click; let dl = ''; HTMLAnchorElement.prototype.click = function () { dl = this.download || ''; };
      document.getElementById('btn-snap').click(); await new Promise(r => setTimeout(r, 300)); URL.createObjectURL = cu; HTMLAnchorElement.prototype.click = ac;
      let txt = ''; for (const x of blobs) txt += await x.text();
      return { shown: true, p: (DB.orders.find(o => /^P-/.test(o.wo)) || {}).wo, dl, snapJobs: /WO-1-1/.test(txt) && /WO-1-3/.test(txt) && /P-\d+/.test(txt) }; });
    if (r.shown) {
      rec('admin: ＋ New Work Order creates a P-number job and it reaches the (fake) database', !!r.p && S.row.orders.some(o => o.wo === r.p), JSON.stringify(r));
      rec('admin: 📸 Offline Snapshot downloads a file holding every job incl. the new P-number', /Snapshot/.test(r.dl) && r.snapJobs, JSON.stringify(r));
    } else rec('INFO admin view has no board top bar (same as main checked above)', true);
    rec('admin: no page errors', h.errs.length === 0, h.errs.join(' | '));
    await h.ctx.close();
  }

  // Close week on HEAD with a working backup: backup first, nothing lost
  {
    const S = makeServer(row()); S.row.orders[0].delVeh = 'VOLVO'; S.row.orders[0].delDay = 'Mon';
    const h = await openHtml(browser, HEAD, S, { width: 1400, height: 900 }); const p = h.page;
    const order = []; p.on('request', q => { if (/planner_backups/.test(q.url()) && q.method() === 'POST') order.push('backup'); if (/production_planner/.test(q.url()) && q.method() === 'PATCH') order.push('save'); });
    await p.evaluate(async () => { setRole('office'); showTab('d'); await new Promise(r => setTimeout(r, 200)); document.getElementById('btn-delreset').click(); await new Promise(r => setTimeout(r, 900)); try { clearTimeout(saveT); await saveDB(); } catch (e) {} await new Promise(r => setTimeout(r, 300)); });
    rec('Close week: a backup row is written, holding all 3 jobs, before the plan is saved', S.backups.length === 1 && S.backups[0].orders_count === 3 && order[0] === 'backup', JSON.stringify({ n: S.backups.length, c: S.backups[0] && S.backups[0].orders_count, order }));
    rec('Close week: no job deleted from the plan (3 on the fake server)', S.row.orders.length === 3, S.row.orders.length);
    rec('Close week: no page errors', h.errs.length === 0, h.errs.join(' | '));
    await h.ctx.close();
  }
  await browser.close();
  const f = res.filter(x => !x).length; console.log(f + ' failed of ' + res.length); process.exit(f ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
