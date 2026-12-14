// Tester round 1 — F5 (one-step / filtered Cienapps file: warning in the preview + confirm at Apply) and F6 (blank Cienapps step:
// preview flag, board marker "⚠ no Cienapps step" until an import brings one, "— no step —", step filter "no step").
// Fake Supabase only. Run: node tests/follow/f5f6-import.test.js
const L = require('./lib');
const { H, makeServer, open, rec, info, NOW, W0, S5, S6, S7, S8, S9, O, HDR, XD, w, who, job } = L;
const row = (wo, st, t) => [wo, t || 'Kitchen ' + wo, 'ASPECT', XD('2026-12-23'), st, 1000];
const prev = async (p, rows) => H.importAoa(p, [HDR, ...rows]);
const warn = p => p.evaluate(() => { const e = document.getElementById('imp-onestep'); return e ? { t: e.innerText, h: e.innerHTML } : null; });

(async () => {
  const browser = await H.chromium.launch();
  try {
    const board = [O('WO-B5', { step: S5, cienStep: S5, delv: false }), O('WO-B6', { step: S6, cienStep: S6, delv: false }), O('WO-B7', { step: S7, cienStep: S7, delv: false }), O('WO-B8', { step: S8, cienStep: S8 }),
      O('WO-B9', { step: S9, cienStep: S9, shippedAt: '2026-12-10T10:00:00Z', delv: false }), O('P-1001', { step: S6, cienStep: undefined, delv: false }), O('WO-NOSTEP', { step: '', cienStep: undefined, delv: false })];
    const S = makeServer({ id: 'main', version: 1, nid: 90, settings: {}, orders: board });
    const A = await open(browser, S, { now: NOW }); const p = A.page;
    // ---- F5: yesterday's real shape: 128 rows, all "5. WORK ORDER PROCESSED" (127 new + WO-B5)
    const big = [row('WO-B5', S5)]; for (let i = 0; i < 127; i++) big.push(row('WO-9' + String(i).padStart(3, '0') + '-1', S5));
    let r = await prev(p, big); let wn = await warn(p);
    rec('F5-1 128 rows all at step 5: red warning in the preview', !!wn && /only contains jobs at step 5\. WORK ORDER PROCESSED/.test(wn.t), wn ? wn.t.slice(0, 300) : 'no warning');
    rec('F5-1 …counts the board jobs at other steps not in the file (B6, B7, B8 = 3; shipped / P-number / no-step left out)', !!wn && /\(3 on the board\)/.test(wn.t), wn ? wn.t.slice(0, 300) : '');
    // cancel at the confirm → nothing changes
    const n0 = await p.evaluate(() => DB.orders.length);
    await p.evaluate(() => { window.__asked = ''; window.confirm = m => { window.__asked = m; return false; }; document.getElementById('imp-apply').click(); }); await w(1200);
    const c = await p.evaluate(() => ({ n: DB.orders.length, asked: window.__asked, still: !!IMPPLAN, btn: !!document.getElementById('imp-apply') }));
    rec('F5-2 Apply asks "…filtered Cienapps export… Apply this file anyway?"', /filtered Cienapps export[\s\S]*Apply this file anyway\?/.test(c.asked), c.asked.slice(0, 200));
    rec('F5-2 Cancel at that question: nothing added, preview still open', c.n === n0 && c.still && c.btn, JSON.stringify(c));
    await p.evaluate(() => { window.confirm = () => true; document.getElementById('imp-apply').click(); }); await who(p, 'Ann'); await w(2000);
    const n1 = await p.evaluate(() => DB.orders.length);
    rec('F5-3 OK at the question: the file applies (127 new)', n1 === n0 + 127, n0 + ' → ' + n1);
    // ---- 2 steps
    r = await prev(p, [row('WO-B5', S5), row('WO-B6', S6)]); wn = await warn(p);
    rec('F5-4 file with 2 steps (5, 6): warning names both', !!wn && /steps 5\. WORK ORDER PROCESSED and 6\. JOB CUT/.test(wn.t), wn ? wn.t.slice(0, 200) : 'none');
    await p.evaluate(() => document.getElementById('imp-cancel').click());
    // ---- 3+ steps
    r = await prev(p, [row('WO-B5', S5), row('WO-B6', S6), row('WO-B7', S7)]); wn = await warn(p);
    rec('F5-5 file with 3 steps: no warning', !wn, wn ? wn.t.slice(0, 200) : '');
    await p.evaluate(() => document.getElementById('imp-cancel').click());
    // ---- file whose 2 steps cover everything live on the board: no warning
    {
      const S2 = makeServer({ id: 'main', version: 1, nid: 90, settings: {}, orders: [O('WO-C5', { step: S5, cienStep: S5, delv: false }), O('WO-C6', { step: S6, cienStep: S6, delv: false }), O('WO-C9', { step: S9, cienStep: S9, shippedAt: '2026-12-10T10:00:00Z', delv: false })] });
      const P = await open(browser, S2, { now: NOW });
      await prev(P.page, [row('WO-C5', S5), row('WO-C6', S6), row('WO-NEW1', S5)]); const w2 = await warn(P.page);
      rec('F5-6 file\'s steps cover every live board job (5, 6): no warning', !w2, w2 ? w2.t : '');
      // same step written differently ("5 WORK ORDER PROCESSED", "5.Work order processed")
      await prev(P.page, [row('WO-C5', '5 WORK ORDER PROCESSED'), row('WO-C6', '6.Job cut '), row('WO-NEW2', '5.Work order processed')]); const w3 = await warn(P.page);
      rec('F5-7 same steps written differently: still no warning (counted as 2 steps, both on the board)', !w3, w3 ? w3.t : '');
      await P.close();
    }
    // ---- escaping in the warning
    {
      const S3 = makeServer({ id: 'main', version: 1, nid: 90, settings: {}, orders: [O('WO-E6', { step: S6, cienStep: S6, delv: false })] });
      const P = await open(browser, S3, { now: NOW });
      await prev(P.page, [row('WO-E1', '5. <img src=x onerror="window.__x=1"> O\'Grady "quoted"')]); const w4 = await warn(P.page);
      const x = await P.page.evaluate(() => ({ x: window.__x || 0, img: !!document.querySelector('#imp-onestep img'), anyImg: document.querySelectorAll('#iprev img').length }));
      rec('F5-8 step text with HTML / quotes: shown as text, nothing runs', !!w4 && !x.x && !x.img && /<img src=x/.test(w4.t), JSON.stringify(x) + ' ' + (w4 ? w4.t.slice(0, 160) : 'no warning'));
      await P.close();
    }

    // ---- F6: blank Cienapps step
    r = await prev(p, [row('WO-B5', ''), row('WO-B6', S6), row('WO-B7', S7), row('WO-B8', S8), row('WO-8888-1', '')]);
    const fl = JSON.stringify(r.plan.flagged || []);
    rec('F6-1 existing job with a blank step: flagged "no Cienapps step — check in Cienapps"', /WO-B5[^}]*no Cienapps step/.test(fl), fl.slice(0, 300));
    rec('F6-1 new job with a blank step: flagged too', /WO-8888-1[^}]*no Cienapps step/.test(fl), fl.slice(0, 300));
    await p.evaluate(() => { window.confirm = () => true; document.getElementById('imp-apply').click(); }); await who(p, 'Ann'); await w(2000);
    const b5 = await job(p, 'WO-B5'), nb = await job(p, 'WO-8888-1');
    rec('F6-2 planner step unchanged by a blank cell (B5 still 5)', b5.step === S5 && b5.cienStep === S5 && !!b5.cienNoStep, JSON.stringify({ s: b5.step, cs: b5.cienStep, ns: b5.cienNoStep }));
    rec('F6-2 new job with a blank step: no step, cienNoStep set', !nb.step && !!nb.cienNoStep, JSON.stringify({ s: nb.step, ns: nb.cienNoStep }));
    const bd = await p.evaluate(() => { showTab('b'); colF = {}; render(); const rowOf = wo => [...document.querySelectorAll('tr')].find(t => t.innerText.includes(wo));
      const g = wo => { const t = rowOf(wo); if (!t) return null; const sel = t.querySelector('.step-sel'); return { mark: !!t.querySelector('.cien-nostep'), opt: sel ? sel.options[sel.selectedIndex].text : '', val: sel ? sel.value : '' }; };
      return { B5: g('WO-B5'), NB: g('WO-8888-1'), NS: g('WO-NOSTEP'), B6: g('WO-B6') }; });
    rec('F6-3 board: "⚠ no Cienapps step" by B5 and the new job; not by B6', bd.B5 && bd.B5.mark && bd.NB && bd.NB.mark && bd.B6 && !bd.B6.mark, JSON.stringify(bd));
    rec('F6-3 job with no planner step shows "— no step —" (new blank job and old WO-NOSTEP)', bd.NB && /no step/.test(bd.NB.opt) && bd.NS && /no step/.test(bd.NS.opt), JSON.stringify(bd));
    const flt = await p.evaluate(() => { showTab('b'); colF = { step: 'no step' }; render(); const ids = [...document.querySelectorAll('[data-stepsel]')].map(s => s.dataset.stepsel); colF = {}; render(); return ids; });
    rec('F6-4 step filter "no step" finds the jobs with no step (WO-NOSTEP, WO-8888-1)', flt.includes('WO-NOSTEP') && flt.includes('WO-8888-1'), JSON.stringify(flt));
    info('F6-4 …does "no step" also find B5 (has step 5, Cienapps sent none)?', String(flt.includes('WO-B5')));
    // changing the step on a "— no step —" job by hand works and the placeholder is not saved as a step
    const hand = await p.evaluate(async () => { showTab('b'); render(); const s = document.querySelector('[data-stepsel="WO-8888-1"]'); const opts = [...s.options].map(o => o.text); const want = [...s.options].find(o => /^6/.test(o.value)) || s.options[1]; s.value = want.value; s.dispatchEvent(new Event('change', { bubbles: true })); await new Promise(r => setTimeout(r, 300)); document.querySelectorAll('.pod-ovl').forEach(x => x.remove()); return { opts: opts.slice(-2), want: want.value, step: DB.orders.find(o => o.wo === 'WO-8888-1').step }; });
    rec('F6-5 setting a step by hand on a "— no step —" job works (placeholder never saved as a step)', !!hand.step && hand.step === hand.want, JSON.stringify(hand));
    // a later import with a step clears the marker
    await prev(p, [row('WO-B5', S5), row('WO-B6', S6), row('WO-B7', S7), row('WO-8888-1', S6)]);
    await p.evaluate(() => { window.confirm = () => true; document.getElementById('imp-apply').click(); }); await who(p, 'Ann'); await w(2000);
    const b5b = await job(p, 'WO-B5'), nb2 = await job(p, 'WO-8888-1');
    rec('F6-6 a later import with a step clears the marker (B5, new job)', !b5b.cienNoStep && !nb2.cienNoStep, JSON.stringify({ b5: b5b.cienNoStep, nb: nb2.cienNoStep }));
    const bd2 = await p.evaluate(() => { showTab('b'); render(); return document.querySelectorAll('.cien-nostep').length; });
    rec('F6-6 no marker left on the board', bd2 === 0, 'markers ' + bd2);
    // a file with NO step column flags nothing
    await p.evaluate(() => { const c = document.getElementById('imp-cancel'); if (c) c.click(); });
    const r7 = await H.importAoa(p, [['WO # ', 'Title ', 'Customer ', 'Due Date ', 'Sub-Total '], ['WO-B5', 'Kitchen WO-B5', 'ASPECT', XD('2026-12-23'), 1000]]);
    rec('F6-7 a file with no Step column flags nothing and shows no one-step warning', !/no Cienapps step/.test(JSON.stringify((r7.plan || {}).flagged || [])) && !(await warn(p)), JSON.stringify((r7.plan || {}).flagged || []).slice(0, 200));
    rec('no page errors', !(S.errors || []).length && !(A.server.errors || []).length, (S.errors || []).concat(A.server.errors || []).join(' | '));
    await A.close();
  } catch (e) { rec('test crashed', false, e.stack); }
  await L.done(browser);
})();
