// Tester round 2 — PM upload: the NEW Keep / Take date choice in the PM preview (Garry 15 Dec "PMs can change dates and steps").
// Radios only on his own rows; no "Move to"; Take all / Keep all; the "⚠ N due dates will change · N booked deliveries…" warning follows
// the ticks; ticks survive a customer re-pick and a re-shown preview; Keep really keeps the planner date and leaves the van booking;
// Take moves the date and pulls the booking for rebooking; delivery-date (third date) rows; a skipped row where only the date differs;
// the office preview's own Keep / Take / Move to still behave exactly as main 50bba85. Fake Supabase only.
// Run: node tests/pm-upload/a7-round2-dates.test.js
const L0 = require('./lib');
const { H, D, sleep, A, L, JOHN, MARY, HDR, S5, S7, S8, S9, O, R, server, pm, office, upload, view, apply, settle, dbo, MAIN50, oldScreen, B, rec, finish } = L0;
const T = '2026-10-10T10:00:00Z';
const orders = () => [
  O('WO-801', { step: S8, cienStep: S8, delv: true, delVeh: 'VOLVO', delDay: 'Mon', delWk: '2026-11-16', title: 'BOOKED NO DELIV DATE' }),
  O('WO-802', { title: 'PLAIN' }),
  O('WO-803', { dueKeep: '2026-11-13', title: 'PLANNER MOVED' }),
  O('WO-804', { delivDate: '2026-11-25', delivKeep: '2026-11-24', title: 'DELIV MOVED' }),
  O('WO-805', { customer: L, title: 'MARY DATE' }),
  O('WO-806', { step: S9, cienStep: S9, cienShipped: S9, shippedAt: T, shippedStep: S9, title: 'SHIPPED HERE DATE ONLY' }),
  O('WO-807', { step: S8, cienStep: S8, delv: true, delVeh: 'VOLVO', delDay: 'Tue', delWk: '2026-11-16', delivDate: '2026-11-17', title: 'BOOKED WITH DELIV DATE' })];
const FILE = () => [HDR, R('WO-801', A, S8, '2026-11-27'), R('WO-802', A, S5, '2026-11-27'), R('WO-803', A, S5, '2026-12-04'), R('WO-804', A, S5, '2026-11-20', { deliv: '2026-11-30' }),
  R('WO-805', L, S5, '2026-11-27'), R('WO-806', A, S9, '2026-11-27'), R('WO-807', A, S8, '2026-11-13', { deliv: '2026-11-17' }), R('WO-950', 'Pick Co', S5, '2026-11-25')];
const radios = p => p.evaluate(() => { const o = document.querySelector('.pmimp-dlg'); const g = a => Object.fromEntries([...o.querySelectorAll('[' + a + ']')].filter(r => r.checked).map(r => [r.getAttribute(a), r.value]));
  return { dk: g('data-dk'), dlk: g('data-dlk'), rmv: o.querySelectorAll('[data-rmv]').length, warn: (o.querySelector('#pmimp-warn') || {}).textContent || '', take: !!o.querySelector('#dk-take'), keep: !!o.querySelector('#dk-keep') }; });
const tick = (p, wo, v, attr) => p.evaluate(({ wo, v, attr }) => { const r = [...document.querySelectorAll('[' + (attr || 'data-dk') + ']')].find(x => x.getAttribute(attr || 'data-dk') === wo && x.value === v); if (!r) return 'none'; r.click(); return 'ok'; }, { wo, v, attr });
const btn = (p, id) => p.evaluate(id => { const b = document.getElementById(id); if (!b) return 'none'; b.click(); return 'ok'; }, id);
const pick = (p, v) => p.evaluate(v => { const s = document.querySelector('[data-pmpick]'); s.value = v; s.dispatchEvent(new Event('change')); }, v);
const W = (n, b) => '⚠ ' + n + ' due date' + (n !== 1 ? 's' : '') + ' will change' + (b ? ' · ' + b + ' booked deliver' + (b !== 1 ? 'ies' : 'y') + ' will come off the van to be rebooked' : '') + ' — check this file is your latest export';
const WD = '⚠ 2 due dates · 1 delivery date will change — check this file is your latest export'; // round 3: a delivery date ticked Take is counted too
(async () => {
  const browser = await H.chromium.launch();
  try {
    // ---- B1–B4 radios, warning, Take all / Keep all, re-pick, Apply with Keep
    {
      const S = server(orders());
      const J = await pm(browser, S, JOHN); const p = J.page;
      const before = { 805: dbo(S, 'WO-805'), 806: dbo(S, 'WO-806') };
      await upload(p, FILE());
      let r = await radios(p);
      rec('B1 due-date radios only on his own changed rows (801, 802, 803, 807) — none for Mary\'s WO-805 or the skipped WO-806', Object.keys(r.dk).sort().join() === 'WO-801,WO-802,WO-803,WO-807', JSON.stringify(r));
      rec('B1 defaults as the office: Take, Keep where the planner moved it (803); delivery-date row 804 on Keep', r.dk['WO-801'] === 'take' && r.dk['WO-802'] === 'take' && r.dk['WO-803'] === 'keep' && r.dk['WO-807'] === 'take' && r.dlk['WO-804'] === 'keep' && Object.keys(r.dlk).join() === 'WO-804', JSON.stringify(r));
      rec('B1 no "Move to" week control in the PM preview; Take all / Keep all present', r.rmv === 0 && r.take && r.keep, JSON.stringify(r));
      rec('B1 warning: 3 due dates · 1 booked delivery (WO-801; WO-807 has its own delivery date so it stays booked)', r.warn === W(3, 1), r.warn);
      await btn(p, 'dk-keep'); r = await radios(p);
      rec('B2 Keep all → every due radio Keep, warning gone', Object.values(r.dk).every(x => x === 'keep') && r.warn === '', JSON.stringify(r));
      await btn(p, 'dk-take'); r = await radios(p);
      rec('B2 Take all → every due radio Take (803 too), warning 4 due dates · 1 booked', Object.values(r.dk).every(x => x === 'take') && r.warn === W(4, 1), JSON.stringify(r));
      await tick(p, 'WO-801', 'keep'); await tick(p, 'WO-807', 'keep'); await tick(p, 'WO-804', 'take', 'data-dlk'); r = await radios(p);
      rec('B2 ticking single radios updates the warning (801 + 807 Keep → 2 due dates + the WO-804 delivery date, no booked delivery)', r.warn === WD, r.warn);
      await pick(p, 'P1'); await sleep(400); r = await radios(p);
      const v = await view(p);
      rec('B3 ticks survive a customer re-pick (801 keep, 802 take, 803 take, 807 keep, 804 delivery Take); warning unchanged', r.dk['WO-801'] === 'keep' && r.dk['WO-802'] === 'take' && r.dk['WO-803'] === 'take' && r.dk['WO-807'] === 'keep' && r.dlk['WO-804'] === 'take' && r.warn === WD && /1 new/.test(v.head), JSON.stringify(r) + ' ' + v.head);
      const skipLine = (v.skip.split('\n').find(l => /WO-806/.test(l)) || '');
      rec('B8 [MINOR] a skipped row whose job is ALREADY shipped here (same step 9, only the due date differs) is not labelled "would ship"', !/would ship/.test(skipLine) && !/would ship/.test(v.skip.split('\n')[0]), v.skip.split('\n')[0] + ' | ' + skipLine);
      await apply(p);
      const o = w => dbo(S, w);
      rec('B4 Keep (801): planner due 20 Nov kept, Cienapps 27 Nov remembered (dueKeep), van booking Mon VOLVO intact', o('WO-801').dueDate === '2026-11-20' && o('WO-801').dueKeep === '2026-11-27' && o('WO-801').delDay === 'Mon' && o('WO-801').delVeh === 'VOLVO' && !o('WO-801').delRebook, JSON.stringify({ d: o('WO-801').dueDate, k: o('WO-801').dueKeep, day: o('WO-801').delDay, rb: o('WO-801').delRebook }));
      rec('B4 Take (802): due 27 Nov', o('WO-802').dueDate === '2026-11-27');
      rec('B4 Take on a planner-moved row (803): due 4 Dec, dueKeep cleared', o('WO-803').dueDate === '2026-12-04' && !o('WO-803').dueKeep, JSON.stringify({ d: o('WO-803').dueDate, k: o('WO-803').dueKeep }));
      rec('B4 Keep on a booked job with a delivery date (807): due kept, booking intact', o('WO-807').dueDate === '2026-11-20' && o('WO-807').delDay === 'Tue');
      rec('B4 delivery-date Take (804): delivery date 30 Nov, delivKeep cleared', o('WO-804').delivDate === '2026-11-30' && !o('WO-804').delivKeep, JSON.stringify({ dd: o('WO-804').delivDate, k: o('WO-804').delivKeep }));
      rec('B4 Mary\'s WO-805 and the skipped WO-806 byte-identical', JSON.stringify(before[805]) === JSON.stringify(o('WO-805')) && JSON.stringify(before[806]) === JSON.stringify(o('WO-806')));
      rec('B4 history says "due kept" / "due →" with his name', (o('WO-801').log || []).some(l => /uploaded by John Burke, PM\): .*due kept 2026-11-20/.test(l.what)) && (o('WO-802').log || []).some(l => /uploaded by John Burke, PM\): .*due → 2026-11-27/.test(l.what)), JSON.stringify((o('WO-801').log || []).slice(-1)));
      const Of = await office(browser, S);
      const dts = await Of.page.evaluate(() => datesToCienRows().map(r => r.o.wo + ':' + r.f + ':' + r.has + '→' + r.to));
      console.log('INFO B4 office "Dates to change in Cienapps" after the PM\'s Keep ticks: ' + JSON.stringify(dts) + ' — a PM Keep puts the PLANNER date on the office list to send back to Cienapps');
      rec('B4 the PM\'s Keep rows appear on the office list "Dates to change in Cienapps" (as an office Keep would)', dts.some(x => /^WO-801:due:2026-11-27→2026-11-20/.test(x)), JSON.stringify(dts));
      // the office then imports the SAME Cienapps file (Cienapps really has 27 Nov): is it asked about WO-801 at all?
      await L0.officeImport(Of.page, FILE(), { apply: false });
      const oq = await Of.page.evaluate(() => ({ radio: !!document.querySelector('[data-dk="WO-801"]'), old: (document.getElementById('imp-olddates') || {}).textContent || '', inOld: (IMPPLAN.oldDates || []).includes('WO-801') }));
      console.log('INFO B4b office import of the same file after the PM\'s Keep: ' + JSON.stringify(oq));
      rec('B4b [GARRY] after a PM ticks Keep, the office import of the same Cienapps file still offers the office its own Keep / Take for WO-801 (not silently "Cienapps still has the old due date — the planner\'s date is kept")', oq.radio && !oq.inOld, JSON.stringify(oq));
      await Of.close(); await J.close();
    }
    // ---- B5 Take pulls a booked delivery off the van (shows for rebooking); delivery-date row left on Keep stays
    {
      const S = server(orders());
      const J = await pm(browser, S, JOHN); const p = J.page;
      await upload(p, FILE());
      await apply(p);
      const o = w => dbo(S, w);
      rec('B5 Take (default) on booked WO-801: due 27 Nov, off the van (no day), marked to rebook', o('WO-801').dueDate === '2026-11-27' && !o('WO-801').delDay && !!o('WO-801').delRebook, JSON.stringify({ d: o('WO-801').dueDate, day: o('WO-801').delDay, rb: o('WO-801').delRebook }));
      rec('B5 Keep (default) on the delivery-date row WO-804: planner delivery 25 Nov kept, Cienapps 30 Nov remembered', o('WO-804').delivDate === '2026-11-25' && o('WO-804').delivKeep === '2026-11-30', JSON.stringify({ dd: o('WO-804').delivDate, k: o('WO-804').delivKeep }));
      rec('B5 planner-moved WO-803 left on Keep (default): due stays 20 Nov', o('WO-803').dueDate === '2026-11-20' && o('WO-803').dueKeep === '2026-12-04');
      // the same file through the office import on a twin database: WO-801 must end up the same (off the van, to rebook)
      const S2 = server(orders()); const Of = await office(browser, S2);
      await L0.officeImport(Of.page, FILE());
      const pick801 = o => JSON.stringify({ due: o.dueDate, day: o.delDay || '', veh: o.delVeh || '', wk: o.delWk || '', delv: !!o.delv, rb: o.delRebook ? o.delRebook.was : '' });
      rec('B5 the pulled booking is the same as the office import makes it (off the van, "to rebook" with the old slot) — so it shows for rebooking on 🚚 Deliveries as an office-pulled one does', pick801(o('WO-801')) === pick801(dbo(S2, 'WO-801')), pick801(o('WO-801')) + ' vs office ' + pick801(dbo(S2, 'WO-801')));
      await Of.close(); await J.close();
    }
    // ---- B6 re-shown preview (another PC changed a job he writes): ticks carried, that row restarts on Keep, second Apply works
    {
      const S = server(orders());
      const J = await pm(browser, S, JOHN); const p = J.page;
      await upload(p, FILE());
      await tick(p, 'WO-802', 'keep'); await tick(p, 'WO-807', 'keep');
      const o801 = S.row.orders.find(x => x.wo === 'WO-801'); o801.notes = 'changed on PC2'; o801.dueDate = '2026-11-19'; o801.dueHist = [{ at: T, by: 'Ann', from: '2026-11-20', to: '2026-11-19', why: 'x' }]; // another PC moved WO-801's date
      await apply(p);
      let v = await view(p), r = await radios(p);
      rec('B6 preview shown again (another PC changed WO-801), nothing applied', v && !v.res && /changed/i.test(v.t) && dbo(S, 'WO-802').dueDate === '2026-11-20', v && v.t.slice(0, 300));
      rec('B6 …his ticks carried over (802 Keep, 807 Keep); WO-801 (changed on the other PC) restarts on Keep; warning follows', r.dk['WO-802'] === 'keep' && r.dk['WO-807'] === 'keep' && r.dk['WO-801'] === 'keep' && r.dk['WO-803'] === 'keep' && r.warn === '', JSON.stringify(r));
      const st = await p.evaluate(() => ({ busy: PMIMP_BUSY, plan: !!IMPPLAN, dis: document.getElementById('imp-apply').disabled }));
      rec('B6 …Apply enabled again, not busy', !st.busy && st.plan && !st.dis, JSON.stringify(st));
      await apply(p); v = await view(p);
      rec('B6 second Apply applies with his ticks: 802 kept, 801 kept at the other PC\'s 19 Nov, 801 note from PC2 kept', v && /Upload applied/.test(v.res) && dbo(S, 'WO-802').dueDate === '2026-11-20' && dbo(S, 'WO-801').dueDate === '2026-11-19' && dbo(S, 'WO-801').notes === 'changed on PC2', JSON.stringify({ res: v && v.res, d802: dbo(S, 'WO-802').dueDate, d801: dbo(S, 'WO-801').dueDate, n: dbo(S, 'WO-801').notes }));
      // Close → state clean; a second upload opens
      await p.evaluate(() => document.getElementById('pmimp-done').click()); await sleep(300);
      const st2 = await p.evaluate(() => ({ busy: PMIMP_BUSY, plan: IMPPLAN, pend: PEND, dlg: !!document.querySelector('.pmimp-dlg'), iprev: !!document.getElementById('iprev') }));
      rec('B6 after Close: IMPPLAN / PEND null, not busy, window gone', !st2.busy && st2.plan === null && !st2.pend && !st2.dlg && !st2.iprev, JSON.stringify(st2));
      await upload(p, FILE()); v = await view(p);
      rec('B6 …a second upload opens normally', v && /Your projects only/.test(v.head), v && v.head);
      await J.close();
    }
    // ---- B7 his project taken off him while the preview is open (he still has Clonee): re-shown, then a second Apply only touches Clonee
    {
      const S = server(orders().concat([O('WO-821', { customer: 'Clonee Homes', title: 'CLONEE JOB' })]));
      D.insert(S.db, 'projects', { id: 'P3', name: 'Clonee', customer: 'Clonee Homes', cien_names: ['Clonee Homes'], pms: [JOHN] });
      const J = await pm(browser, S, JOHN); const p = J.page;
      await upload(p, FILE().concat([R('WO-821', 'Clonee Homes', S7, '2026-11-27')]));
      await tick(p, 'WO-821', 'keep');
      D.update(S.db, 'projects', D.find(S.db, 'projects', 'P1'), { pms: [MARY] });
      await apply(p);
      let v = await view(p), r = await radios(p);
      rec('B7 project taken off him: shown again "\'Aderrig\' is no longer one of your projects", nothing applied', v && !v.res && /'?"?Aderrig"? is no longer one of your projects/.test(v.t) && dbo(S, 'WO-802').dueDate === '2026-11-20' && dbo(S, 'WO-821').step === S5, v && v.t.slice(0, 400));
      rec('B7 …Aderrig rows now "another PM\'s project", no Aderrig radios left; his Clonee tick (Keep) carried', !Object.keys(r.dk).some(w => /WO-80/.test(w)) && r.dk['WO-821'] === 'keep', JSON.stringify(r));
      await apply(p); v = await view(p);
      rec('B7 second Apply: only Clonee applied (821 → 7, due kept); Aderrig jobs untouched', v && /Upload applied/.test(v.res) && dbo(S, 'WO-821').step === S7 && dbo(S, 'WO-821').dueDate === '2026-11-20' && dbo(S, 'WO-802').dueDate === '2026-11-20' && dbo(S, 'WO-802').step === S5, JSON.stringify({ res: v && v.res }));
      await J.close();
    }
    // ---- B11 a file that only changes DELIVERY dates (an older export) on a booked job: is he warned like for due dates?
    {
      const S = server([O('WO-831', { step: S8, cienStep: S8, delv: true, delVeh: 'VOLVO', delDay: 'Tue', delWk: '2026-11-16', delivDate: '2026-11-17', title: 'BOOKED' })]);
      const J = await pm(browser, S, JOHN); const p = J.page;
      await upload(p, [HDR, R('WO-831', A, S8, '2026-11-20', { deliv: '2026-11-10', title: 'BOOKED' })]);
      const r = await radios(p), v = await view(p);
      rec('B11 [MINOR] a file that changes only a booked job\'s DELIVERY date gets the "check this file is your latest export" warning too', /latest export/.test(r.warn), JSON.stringify({ warn: r.warn, head: v.head }));
      await apply(p);
      console.log('INFO B11 after Apply: delivery ' + dbo(S, 'WO-831').delivDate + ', booking ' + dbo(S, 'WO-831').delDay + ' (kept, flagged "booked … delivery date now … — check": ' + !!dbo(S, 'WO-831').delivMv + ')');
      await J.close();
    }
    // ---- B9 the fresh projects read fails at Apply (projects table unreachable, planner record answers) / fully offline → nothing applied
    for (const mode of ['offline3', 'offline']) {
      const S = server(orders());
      const J = await pm(browser, S, JOHN); const p = J.page;
      await upload(p, FILE());
      const before = JSON.stringify(S.row.orders), bp = JSON.stringify(S.db.t.projects);
      await p.evaluate(() => { window.__t = []; const tw = window.toast; window.toast = (m, e) => { window.__t.push(String(m)); return tw && tw(m, e); }; window.confirm = () => true; });
      S[mode] = true; await apply(p, 9000); S[mode] = false; await sleep(500);
      const t = await p.evaluate(() => window.__t), v = await view(p);
      rec('B9 ' + mode + ' at Apply: nothing applied (jobs and projects as before), he is told, preview open with Apply enabled', JSON.stringify(S.row.orders) === before && JSON.stringify(S.db.t.projects) === bp && t.some(m => /NOT applied|not applied/.test(m)) && v && !v.res && v.dis === false, JSON.stringify({ t, ap: v && v.ap }));
      await apply(p); const v2 = await view(p);
      rec('B9 ' + mode + ' …back online, Apply works', v2 && /Upload applied/.test(v2.res) && dbo(S, 'WO-802').dueDate === '2026-11-27', v2 && (v2.res || v2.head));
      await J.close();
    }
    // ---- B10 phone 360 / 390 with the radios, warning, picker and HTML in names
    for (const w of [360, 390]) {
      const S = server(orders());
      const J = await pm(browser, S, JOHN, { viewport: { width: w, height: 760 } }); const p = J.page;
      await upload(p, FILE().concat([R('WO-960', '<img src=x onerror="window.__xss=1">O\'Grady & Sons', S5, '2026-11-25', { title: '<b>BOLD</b> 😀 A_VERY_LONG_TITLE_WITHOUT_ANY_SPACES_AT_ALL' })]));
      const geo = await p.evaluate(() => { const o = document.querySelector('.pmimp-dlg .pod-in'), vw = document.documentElement.clientWidth, b = o.getBoundingClientRect();
        const over = [...o.querySelectorAll('*')].filter(e => e.getBoundingClientRect().right > b.right + 1).map(e => e.tagName + ':' + e.textContent.slice(0, 30));
        const rs = [...o.querySelectorAll('[data-dk],[data-dlk],#dk-take,#dk-keep')].map(e => e.getBoundingClientRect()).filter(q => q.right > vw + 1 || q.left < -1);
        return { sw: document.documentElement.scrollWidth, vw, dsw: o.scrollWidth, dcw: o.clientWidth, over: over.slice(0, 5), offRadios: rs.length, warnH: (document.getElementById('pmimp-warn') || {}).offsetHeight, xss: !!window.__xss }; });
      rec(w + 'px: radios, Take all / Keep all and the warning on screen, no sideways scroll', geo.sw <= geo.vw && geo.dsw <= geo.dcw + 1 && !geo.over.length && !geo.offRadios && geo.warnH > 0, JSON.stringify(geo));
      rec(w + 'px: HTML in a customer / title name is shown as text (no script ran)', !geo.xss && await p.evaluate(() => /<img src=x/.test(document.querySelector('.pmimp-dlg').innerText)));
      await J.close();
    }
    // ---- C office preview: Keep / Take / Move to choices → the same jobs as main 50bba85
    if (MAIN50) {
      const out = [];
      for (const old of [false, true]) {
        const S = server(orders());
        const t = old ? await oldScreen(browser, S, 'office') : await office(browser, S); const p = t.page;
        await sleep(1500);
        await B.makeFile(p, FILE(), 'o.xlsx');
        await p.evaluate(async () => { showTab('i'); doImport(window.__upFile); for (let i = 0; i < 50 && !document.getElementById('imp-apply'); i++) await new Promise(r => setTimeout(r, 200)); if (IMPPLAN && !document.getElementById('imp-apply')) { showTab('i'); renderImportPreview(IMPPLAN); } });
        await p.evaluate(() => { const c = (a, wo, v) => { const r = [...document.querySelectorAll('[' + a + ']')].find(x => x.getAttribute(a) === wo && x.value === v); if (r) r.click(); };
          document.getElementById('dk-take').click(); c('data-dk', 'WO-801', 'keep'); c('data-dlk', 'WO-804', 'take');
          const s = document.querySelector('[data-rmv="WO-802"]'); if (s && s.options.length > 1) { s.value = s.options[1].value; } window.confirm = () => true; document.getElementById('imp-apply').click(); });
        await sleep(3000); await settle(p);
        out.push(JSON.stringify(S.row.orders.filter(o => /^WO-8/.test(o.wo)).map(o => { const c = { ...o }; delete c.log; delete c.dueHist; delete c.procAt; return c; })).replace(/\d{4}-\d\d-\d\dT[\d:.]+Z/g, '<T>'));
        await t.close();
      }
      rec('C office preview Keep / Take all / delivery Take / Move to: the jobs after Apply are identical to main 50bba85', out[0] === out[1], out[0].length + ' vs ' + out[1].length);
    }
  } catch (e) { rec('test ran without crashing', false, e && e.stack); }
  await browser.close();
  finish();
})();
