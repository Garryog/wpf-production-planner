// Shared helpers for the shipped follow-ups attack (F1–F6, Garry 11 Dec 2026). Fake Supabase only (tests/stage1/srv.js).
const { H, makeServer, open, reopen, attach } = require('../stage1/srv');
const res = [];
const rec = (n, ok, d) => { res.push(ok); console.log((ok ? 'PASS ' : 'FAIL ') + n + (d ? '  -> ' + String(d).replace(/\s+/g, ' ').slice(0, 700) : '')); };
const info = (n, d) => console.log('INFO ' + n + (d ? '  -> ' + String(d).replace(/\s+/g, ' ').slice(0, 900) : ''));
// Wed 16 Dec 2026 10:00 (Dublin) — this week = Mon 14 Dec
const NOW = '2026-12-16T10:00:00Z', W0 = '2026-12-14', WP = '2026-12-07', W1 = '2026-12-21', W16 = '2026-11-16', W30 = '2026-11-30';
const S5 = '5. WORK ORDER PROCESSED', S6 = '6. JOB CUT', S7 = '7. ASSEMBLY COMPLETE', S8 = '8. PALLETED', S9 = '9. JOB SHIPPED', S10 = '10. INSTALLED', S11 = '11. COMPLETE', S12 = '12. ON HOLD';
const O = (wo, x) => H.order(Object.assign({ wo, dueDate: '2026-12-16', origDueDate: '2026-12-16', plannedWeek: W0, step: S8, cienStep: S8, delv: true, customer: 'ASPECT', title: 'Kitchen ' + wo, value: 1000, hours: 5 }, x));
const SH = x => Object.assign({ step: S9, cienStep: S9, shippedAt: '2026-12-15T09:00:00Z', shippedStep: S9 }, x);
const T = '2026-12-16T07:00:00Z', T2 = '2026-12-16T08:00:00Z', T3 = '2026-12-16T09:00:00Z';
const STG = { none: {}, load: { delLoadedAt: T, ldBy: 'Dan' }, disp: { delLoadedAt: T, delDispAt: T2 }, deliv: { delLoadedAt: T, delDispAt: T2, delDelivAt: T3, delDone: true, delivBy: 'Dan' } };
const HDR = ['WO # ', 'Title ', 'Customer ', 'Due Date ', 'Step ', 'Sub-Total '];
const XD = iso => (Date.UTC(+iso.slice(0, 4), +iso.slice(5, 7) - 1, +iso.slice(8, 10)) - Date.UTC(1899, 11, 30)) / 86400000;
const w = ms => new Promise(r => setTimeout(r, ms));
const who = async (p, n) => { if (await p.$('#pick-other')) { await p.fill('#pick-other', n || 'Bob'); await p.click('#pick-ok'); await p.waitForTimeout(150); } };
const closeIt = async (p, wk) => { const n0 = await p.evaluate(wk => Object.values(DB.delArchive || {}).filter(a => a.w === wk).length, wk);
  await p.evaluate(wk => { window.confirm = () => true; showTab('d'); closeWeek(wk); }, wk); await who(p, 'Ann');
  await p.waitForFunction(([wk, n]) => Object.values(DB.delArchive || {}).filter(a => a.w === wk).length > n && !document.querySelector('.pod-ovl'), [wk, n0], { timeout: 8000 }).catch(() => {}); await p.waitForTimeout(300); };
// render the driver run into a detached div (office page) — returns its text and html
const drv = (p, veh, day, wk, name) => p.evaluate(([veh, day, wk, name]) => { localStorage.setItem('wpfDrvName', name || 'Dan'); localStorage.setItem('wpfDrvVeh', veh); localStorage.setItem('wpfDrvDay', day + '|' + wk);
  const d = document.createElement('div'); try { renderDriver(d); } catch (e) { return { t: 'ERR ' + e, h: '' }; } return { t: d.innerText || d.textContent, h: d.innerHTML }; }, [veh, day, wk, name]);
// the office Deliveries board: every tab, every card id + text; the badge; delAll
const scanDel = p => p.evaluate(async () => {
  showTab('d'); delTab = '0'; render(); await new Promise(r => setTimeout(r, 60));
  const tabs = [...document.querySelectorAll('[data-deltab]')].map(b => b.dataset.deltab); let txt = '';
  for (const t of tabs) { delTab = t; render(); await new Promise(r => setTimeout(r, 30)); txt += '\n' + document.getElementById('app').innerText; }
  delTab = '0'; render(); updDelBadge();
  return { txt, badge: +(document.getElementById('delcnt').textContent || 0), all: delAll().map(o => o.wo) };
});
const xlsxAoa = async (p, aoa) => H.importAoa(p, aoa);
const applyImp = async p => { await p.evaluate(() => { window.confirm = () => true; document.getElementById('imp-apply').click(); }); await who(p, 'Ann'); await p.waitForTimeout(1500); };
const job = (p, wo) => p.evaluate(wo => { const o = DB.orders.find(x => x.wo === wo); return o ? JSON.parse(JSON.stringify(o)) : null; }, wo);
module.exports = { H, makeServer, open, reopen, attach, res, rec, info, NOW, W0, WP, W1, W16, W30, S5, S6, S7, S8, S9, S10, S11, S12, O, SH, T, T2, T3, STG, HDR, XD, w, who, closeIt, drv, scanDel, xlsxAoa, applyImp, job,
  done: async (browser) => { await browser.close(); const f = res.filter(x => !x).length; console.log(`\n${res.length - f}/${res.length} passed`); process.exit(f ? 1 : 0); } };
