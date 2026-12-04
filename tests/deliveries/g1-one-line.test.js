// G (Garry 3 Dec 2026: "the cards in the delivery board are way too big. i want to change everything to one line per work order …
// Customer, Title, floor, unit, WO status, list added or +list. i need to be able to update the status on this board to shipped and it
// fall off the board"). Every card type is one line at 1366 / 1920 / 390 px (row heights measured); fields in order; ⋯ reaches every
// former card action; select + drag + ⤵ Place from rows; 📦 Shipped from the menu on a pool row and on a this-week van row → off
// Deliveries at once, on the Shipped tab, in Export Changes, Undo works, Close week files it; bulk Mark shipped; hand job has no
// Shipped; Loaded / Dispatched / Delivered unchanged. Fake Supabase only.
// Run: node tests/deliveries/g1-one-line.test.js
const H = require('../harness');
const res = []; const rec = (n, ok, d) => { res.push(ok); console.log((ok ? 'PASS ' : 'FAIL ') + n + (d ? '  -> ' + String(d).replace(/\s+/g, ' ').slice(0, 600) : '')); };
const W0 = '2026-11-30', S8 = '8. PALLETED', S9 = '9. JOB SHIPPED';
const O = (wo, x) => H.order(Object.assign({ wo, dueDate: '2026-12-02', origDueDate: '2026-12-02', plannedWeek: W0, step: S8, cienStep: S8, delv: true, customer: 'ASPECT', title: 'Kitchen ' + wo, value: 1000, floor: '1', unit: '2' }, x));
const row = () => ({ id: 'main', nid: 9, settings: { lists: [{ id: 'L1', name: 'List 1', wos: ['WO-G1', 'WO-G4'], rows: [] }],
  delx: [{ wo: 'JOB-H1', title: 'Spare doors', customer: 'Cairn', value: 50, manual: true, delVeh: '', delDay: '', delDone: false }] }, orders: [
  O('WO-G1', { customer: "O'Grady <b>Homes</b>" }), O('WO-G2', { title: '<img src=x onerror="window.__x=1">Wardrobes' }), O('WO-G3', { dueDate: '2027-02-10', plannedWeek: '' }),
  O('WO-G4', { delVeh: 'VOLVO', delDay: 'Tue', delWk: W0 }), O('WO-G5', { delVeh: 'VOLVO', delDay: 'Tue', delWk: W0 }),
  O('WO-G6', { delVeh: 'IVECO', delDay: 'Wed', delWk: W0, delLoadedAt: '2026-11-30T06:00:00Z', ldBy: 'Dan' }),
  O('WO-G7', { delVeh: 'ARTIC', delDay: 'Thu', delWk: W0 }), O('WO-G8', { delVeh: 'ARTIC', delDay: 'Thu', delWk: W0, customer: 'Glenveagh' })] });
(async () => {
  const browser = await H.chromium.launch();
  // ---------- 1. one line per card at three widths
  for (const [nm, vp] of [['1366', { width: 1366, height: 900 }], ['1920', { width: 1920, height: 1000 }], ['390', { width: 390, height: 844 }]]) {
    const t = await H.open({ browser, now: '2026-11-30T07:00:00Z', row: row(), viewport: vp }); const p = t.page;
    const m = await p.evaluate(async () => {
      const meas = () => [...document.querySelectorAll('#dpool .dchip, .del-grid .dchip')].map(c => { const r = c.getBoundingClientRect(); const kids = [...c.children].filter(k => k.offsetParent !== null && k.getBoundingClientRect().height > 0);
        const multi = kids.some(k => { const q = k.getBoundingClientRect(); return q.height && (q.top < r.top - 1 || q.bottom > r.bottom + 1); });
        return { wo: c.dataset.dw, h: Math.round(r.height), multi, wrap: kids.some(a => kids.some(b => a !== b && a.getBoundingClientRect().bottom <= b.getBoundingClientRect().top + 1)) }; /*two items one above the other = a second line*/ });
      showTab('d'); delTab = '0'; render(); await new Promise(r => setTimeout(r, 150)); const a = meas();
      delTab = 'later'; render(); await new Promise(r => setTimeout(r, 100)); const b = meas(); delTab = '0'; render();
      return a.concat(b);
    });
    const bad = m.filter(x => x.h > 36 || x.multi || x.wrap);
    rec(nm + ' px: every card (To plan, Later, van cells, hand job) is one line ≤ 36 px tall', m.length >= 9 && !bad.length, JSON.stringify(bad.length ? bad : m.map(x => x.wo + ':' + x.h)));
    if (nm === '1366') {
      const f = await p.evaluate(() => {
        const vr = document.querySelector('.del-grid .dchip[data-dw="WO-G4"]'), mx = document.querySelector('.del-grid .dchip[data-dw="WO-G8"]'), hj = document.querySelector('#dpool .dchip[data-dw="JOB-H1"]');
        const cls = c => [...c.children].map(k => (k.className.match(/\b(dtick|dr-w|dv-wo|dr-c|dr-t|dr-f|dr-u|dr-s|dr-l|dchk|dv-more|fu-un|fu-fl|dv-t|stp-mini|dv-ls|dv-ref)\b/) || [k.className])[0]);
        const lt = (delTab = 'later', render(), document.querySelector('#dpool .dchip[data-dw="WO-G3"]')), later = lt ? cls(lt) : null; delTab = '0'; render();
        return { later, grpHead: (document.querySelector('#dpool .dchip[data-dw="WO-G1"]').closest('.dgrp').querySelector('.dgrp-n') || {}).textContent, pool: cls(document.querySelector('#dpool .dchip[data-dw="WO-G1"]')), poolTxt: document.querySelector('#dpool .dchip[data-dw="WO-G1"]').innerText.replace(/\s+/g, ' '), poolTitle: document.querySelector('#dpool .dchip[data-dw="WO-G1"]').title, van: cls(vr), vanTxt: vr.innerText.replace(/\s+/g, ' '), vanTitle: vr.title,
          head: (vr.closest('.dcell').querySelector('.dcell-cust') || {}).textContent, mixed: mx.querySelector('.dv-t').textContent, hand: hj.innerText.replace(/\s+/g, ' '),
          g2: document.querySelector('#dpool .dchip[data-dw="WO-G2"] .dr-t').innerHTML, g1c: (document.querySelector('#dpool .dchip[data-dw="WO-G1"]').closest('.dgrp').querySelector('.dgrp-n') || {}).innerHTML, x: window.__x || 0,
          ls1: (document.querySelector('#dpool .dchip[data-dw="WO-G1"]').querySelector('.dv-ls') || {}).textContent, ls2: (document.querySelector('#dpool .dchip[data-dw="WO-G2"] .dv-ls') || {}).textContent };
      });
      rec('Later row fields in order: tick · WO · Customer · Title · Floor · Unit · step · list · status · ⋯ (Garry 4 Dec: WO on every row)', JSON.stringify(f.later) === JSON.stringify(['dtick', 'dr-w', 'dr-c', 'dr-t', 'dr-f', 'dr-u', 'dr-s', 'dr-l', 'dchk', 'dv-more']), JSON.stringify(f.later));
      rec('To plan row inside a customer group: the group heading is the customer, the row is tick · WO · Title · Floor · Unit · step · list · status · ⋯', f.grpHead === "O'Grady <b>Homes</b>" && JSON.stringify(f.pool) === JSON.stringify(['dtick', 'dr-w', 'dr-t', 'dr-f', 'dr-u', 'dr-s', 'dr-l', 'dchk', 'dv-more']), f.grpHead + ' ' + JSON.stringify(f.pool));
      rec('pool row text: WO-G1 first, title, Floor 1, Unit 2, PALLETED, 📋 list; WO + customer in the hover text', /^☐ WO-G1 Kitchen WO-G1/.test(f.poolTxt) && /O'Grady <b>Homes<\/b>/.test(f.poolTitle) && /Kitchen WO-G1/.test(f.poolTxt) && /Floor 1/.test(f.poolTxt) && /Unit 2/.test(f.poolTxt) && /PALLETED/.test(f.poolTxt) && f.ls1 === '📋 list' && /^WO-G1 · /.test(f.poolTitle), f.poolTxt + ' | ' + f.poolTitle);
      rec('a job with no list says so on its row', /no list|＋ List/.test(f.ls2), f.ls2);
      rec('van row fields in order: tick · WO · Unit · Floor · Title · short step · list · status · ⋯', JSON.stringify(f.van) === JSON.stringify(['dtick', 'dv-wo', 'fu-un', 'fu-fl', 'dv-t', 'stp-mini', 'dv-ls', 'dchk', 'dv-more']) && /8 PALL/.test(f.vanTxt) && /^WO-G4 · /.test(f.vanTitle), JSON.stringify(f.van) + ' ' + f.vanTxt);
      rec('van cell with one customer: heading once; mixed cell: customer before the title on the line', f.head === 'ASPECT' && /^Glenveagh — Kitchen WO-G8/.test(f.mixed), f.head + ' | ' + f.mixed);
      rec('hand job row: its reference in the step column, no list', /JOB-H1/.test(f.hand) && /Spare doors/.test(f.hand), f.hand);
      rec('customer / title escaped on rows', /^&lt;img/.test(f.g2) && /&lt;b&gt;/.test(f.g1c) && f.x === 0, f.g2 + ' | ' + f.g1c);
    }
    rec(nm + ' px: no page errors', !(t.server.errors || []).length, (t.server.errors || []).join(' | '));
    await t.close();
  }
  // ---------- 2. ⋯ reaches every former card action; select / drag / Place from rows
  const t = await H.open({ browser, now: '2026-11-30T07:00:00Z', row: row() }); const p = t.page;
  const d1 = await p.evaluate(async () => {
    showTab('d'); delTab = '0'; render(); await new Promise(r => setTimeout(r, 120));
    document.querySelector('#dpool .dchip[data-dw="WO-G2"] [data-dcard]').click(); await new Promise(r => setTimeout(r, 80));
    const dl = document.getElementById('dcard-dlg'); const has = s => !!dl.querySelector(s);
    const pool = { wo: /WO-G2/.test(dl.innerText), step: has('.stp-b'), info: has('[data-dinfo]'), status: has('[data-dd]'), take: has('[data-dx]'), wkNext: has('[data-wknext]'), wkPick: has('[data-wkpick]'), dates: has('[data-duedlg]') || has('[data-dqb]'), list: /NO LIST YET/.test(dl.innerText), tick: has('[data-dsel]') };
    dl.querySelector('[data-dsel]').click(); await new Promise(r => setTimeout(r, 60)); const ticked = delSel.has('WO-G2'); delSel.clear(); render();
    document.getElementById('dcard-dlg').remove();
    document.querySelector('.del-grid .dchip[data-dw="WO-G4"] [data-dcard]').click(); await new Promise(r => setTimeout(r, 80));
    const dv = document.getElementById('dcard-dlg'); const van = { site: !!dv.querySelector('[data-siteok]'), ret: (dv.querySelector('[data-dx]') || {}).title, listOpen: !!dv.querySelector('[data-dlopen]') }; dv.remove();
    return { pool, ticked, van };
  });
  rec('⋯ on a pool row: WO + step, ⓘ, status, × take off board, → Wk / Move to week…, date options, list badge, tick', Object.values(d1.pool).every(Boolean), JSON.stringify(d1.pool));
  rec('⋯ "Tick to book / move" ticks it', d1.ticked);
  rec('⋯ on a van row: site ready chip, × Return to pool, list opens', d1.van.site && d1.van.ret === 'Return to pool' && d1.van.listOpen, JSON.stringify(d1.van));
  const d2 = await p.evaluate(async () => {
    document.querySelector('#dpool .dchip[data-dw="WO-G1"] .dr-t').click(); await new Promise(r => setTimeout(r, 60));
    const sel = delSel.has('WO-G1'), place = document.querySelectorAll('[data-place]').length;
    const c = document.querySelector('#dpool .dchip[data-dw="WO-G1"]'); c.dispatchEvent(new DragEvent('dragstart', { dataTransfer: new DataTransfer(), bubbles: true }));
    const drag = JSON.stringify(delDragList); c.dispatchEvent(new DragEvent('dragend', { bubbles: true }));
    document.querySelector('[data-place="CRAFTER|Fri|2026-11-30"]').click(); await new Promise(r => setTimeout(r, 300));
    const o = DB.orders.find(x => x.wo === 'WO-G1'); return { sel, place, drag, booked: o.delVeh + '|' + o.delDay };
  });
  rec('tap a pool row → ticked; ⤵ Place shown; drag picks it up; ⤵ Place books it', d2.sel && d2.place > 0 && d2.drag === '["WO-G1"]' && d2.booked === 'CRAFTER|Fri', JSON.stringify(d2));
  const fl = await p.evaluate(async () => { const i = document.getElementById('dsrch'); i.value = 'WO-G2'; i.oninput.call(i); await new Promise(r => setTimeout(r, 40));
    const vis = [...document.querySelectorAll('#dpool .dchip')].filter(c => c.style.display !== 'none').map(c => c.dataset.dw); i.value = ''; i.oninput.call(i); return vis; });
  rec('the filter box finds a row by its WO number (Garry 4 Dec)', JSON.stringify(fl) === '["WO-G2"]', JSON.stringify(fl));
  // ---------- 3. 📦 Shipped from the menu — pool row
  const s1 = await p.evaluate(async () => {
    origStep['WO-G2'] = '8. PALLETED'; origStep['WO-G4'] = '8. PALLETED';
    const seen = []; window.confirm = m => { seen.push(String(m)); return true; };
    showTab('d'); delTab = '0'; render(); await new Promise(r => setTimeout(r, 80));
    document.querySelector('#dpool .dchip[data-dw="WO-G2"] [data-dd]').click(); await new Promise(r => setTimeout(r, 60));
    const menu = [...document.querySelectorAll('.pod-ovl')].pop(); const btns = [...menu.querySelectorAll('[data-st]')].map(b => b.dataset.st);
    menu.querySelector('[data-st="ship"]').click(); await new Promise(r => setTimeout(r, 300));
    const o = DB.orders.find(x => x.wo === 'WO-G2');
    const out = { btns, seen, step: o.step, sh: !!o.shippedAt, hand: !!o.stepHand, d: o.delShipD && o.delShipD.by, on: delOnPage(o), dom: !!document.querySelector('.dchip[data-dw="WO-G2"]'), undo: !!document.getElementById('ship-undo'), delv: o.delv, log: (o.log || []).map(l => l.what) };
    showTab('x'); await new Promise(r => setTimeout(r, 120)); out.exp = /WO-G2/.test(document.getElementById('app').textContent);
    showTab('h'); await new Promise(r => setTimeout(r, 120)); out.shTab = !!document.querySelector('[data-shc="WO-G2"]');
    showTab('b'); await new Promise(r => setTimeout(r, 120)); out.board = [...document.querySelectorAll('tr[data-wo]')].some(r => r.dataset.wo === 'WO-G2');
    showTab('d'); await new Promise(r => setTimeout(r, 80));
    document.getElementById('ship-undo-b').click(); await new Promise(r => setTimeout(r, 200));
    const u = DB.orders.find(x => x.wo === 'WO-G2'); out.undone = { step: u.step, sh: !!u.shippedAt, hand: !!u.stepHand, d: !!u.delShipD, on: delOnPage(u), log: (u.log || []).slice(-1)[0].what };
    return out;
  });
  rec('menu on a pool row: Loaded / Dispatched / Delivered + 📦 Shipped', ['load', 'disp', 'deliv', 'ship'].every(s => s1.btns.includes(s)), JSON.stringify(s1.btns));
  rec('📦 Shipped asks once, sets 9 JOB SHIPPED by hand (shippedAt, stepHand), records who; tag kept', s1.seen.length === 1 && /Mark WO-G2 shipped\?/.test(s1.seen[0]) && s1.step === S9 && s1.sh && s1.hand && s1.d === 'Tester' && s1.delv === true, JSON.stringify(s1));
  rec('…off Deliveries at once (not on the page), Undo bar shown', !s1.on && !s1.dom && s1.undo);
  rec('…on the 📦 Shipped tab, off the Capacity Board, in Export Changes, logged', s1.shTab && !s1.board && s1.exp && s1.log.some(l => /Marked shipped on 🚚 Deliveries/.test(l)), JSON.stringify({ sh: s1.shTab, board: s1.board, exp: s1.exp }));
  rec('↩ Undo puts it back exactly (step 8, not shipped, back on Deliveries), logged', s1.undone.step === S8 && !s1.undone.sh && !s1.undone.hand && !s1.undone.d && s1.undone.on && /Mark shipped undone/.test(s1.undone.log), JSON.stringify(s1.undone));
  // ---------- 4. van row this week → off at once; Close week files it "shipped from Deliveries by"
  const s2 = await p.evaluate(async () => {
    document.querySelector('.del-grid .dchip[data-dw="WO-G4"] [data-dd]').click(); await new Promise(r => setTimeout(r, 60));
    [...document.querySelectorAll('.pod-ovl')].pop().querySelector('[data-st="ship"]').click(); await new Promise(r => setTimeout(r, 300));
    const o = DB.orders.find(x => x.wo === 'WO-G4'); return { on: delOnPage(o), dom: !!document.querySelector('.dchip[data-dw="WO-G4"]'), veh: o.delVeh, day: o.delDay, inClose: closeWeekJobs('2026-11-30').map(x => x.wo) };
  });
  rec('van row this week: 📦 Shipped → off the van at once (booking kept until Close week)', !s2.on && !s2.dom && s2.veh === 'VOLVO' && s2.day === 'Tue' && s2.inClose.includes('WO-G4'), JSON.stringify(s2));
  // menu for a hand job / loaded job
  const s3 = await p.evaluate(async () => {
    const menuOf = async w => { delStatusMenu(findDel(w)); await new Promise(r => setTimeout(r, 40)); const m = [...document.querySelectorAll('.pod-ovl')].pop(); const b = m.querySelector('[data-st="ship"]'); const r = { has: !!b, dis: b ? b.disabled || b.hasAttribute('disabled') : null, all: [...m.querySelectorAll('[data-st]')].map(x => x.dataset.st) }; m.remove(); return r; };
    return { hand: await menuOf('JOB-H1'), loaded: await menuOf('WO-G6'), g5: await menuOf('WO-G5') };
  });
  rec('hand job: no 📦 Shipped in its menu', s3.hand.has === false && s3.hand.all.includes('load'), JSON.stringify(s3.hand));
  rec('loaded job: 📦 Shipped not usable (the driver\'s tick decides)', s3.loaded.has === true && s3.loaded.dis === true, JSON.stringify(s3.loaded));
  // Loaded unchanged
  const s4 = await p.evaluate(async () => {
    document.querySelector('.del-grid .dchip[data-dw="WO-G5"] [data-dd]').click(); await new Promise(r => setTimeout(r, 60));
    [...document.querySelectorAll('.pod-ovl')].pop().querySelector('[data-st="load"]').click(); await new Promise(r => setTimeout(r, 120));
    const o = DB.orders.find(x => x.wo === 'WO-G5'); return { ld: !!o.delLoadedAt, btn: document.querySelector('.del-grid .dchip[data-dw="WO-G5"] [data-dd]').textContent };
  });
  rec('Mark LOADED from a van row works as before (stamp, L)', s4.ld && s4.btn === 'L', JSON.stringify(s4));
  // ---------- 5. bulk Mark shipped
  const s5 = await p.evaluate(async () => {
    const seen = []; window.confirm = m => { seen.push(String(m)); return true; };
    delSel.clear(); delSel.add('WO-G7'); delSel.add('WO-G8'); delSel.add('JOB-H1'); render(); await new Promise(r => setTimeout(r, 80));
    const b = document.getElementById('selship'); const txt = b && b.textContent; b.click(); await new Promise(r => setTimeout(r, 300));
    const g = w => DB.orders.find(x => x.wo === w);
    return { txt, seen, g7: !!g('WO-G7').delShipD && !delOnPage(g('WO-G7')), g8: !!g('WO-G8').delShipD && !delOnPage(g('WO-G8')), h1: delOnPage(findDel('JOB-H1')), names: [g('WO-G7').delShipD.by, g('WO-G8').delShipD.by] };
  });
  rec('blue bar: "📦 Mark shipped (2)" (hand job not counted) → one confirm, one name, both off Deliveries; hand job stays', /Mark shipped \(2\)/.test(s5.txt) && s5.seen.length === 1 && /Mark 2 jobs shipped\?/.test(s5.seen[0]) && s5.g7 && s5.g8 && s5.h1 && s5.names.join() === 'Tester,Tester', JSON.stringify(s5));
  // ---------- 6. Close week files WO-G4 "shipped from Deliveries by"
  await p.evaluate(async () => { window.confirm = () => true; closeWeek('2026-11-30'); await new Promise(r => setTimeout(r, 150)); });
  if (await p.$('#pick-other')) { await p.fill('#pick-other', 'Bob'); await p.click('#pick-ok'); }
  await p.waitForTimeout(1200);
  const s6 = await p.evaluate(async () => {
    const ks = Object.keys(DB.delArchive || {}).sort(), a = DB.delArchive[ks[ks.length - 1]], j = a.jobs.find(x => x.wo === 'WO-G4'); const o = DB.orders.find(x => x.wo === 'WO-G4');
    openDelArchive(ks[ks.length - 1]); await new Promise(r => setTimeout(r, 100));
    const tr = [...document.querySelectorAll('.pod-ovl tr')].find(r => r.children[2] && r.children[2].textContent === 'WO-G4'); const txt = tr ? tr.innerText : '';
    document.querySelector('.pod-ovl').remove();
    return { j: j && { sh: j.sh, sb: j.sb }, veh: o.delVeh, day: o.delDay, rb: o.delRebook || null, txt };
  });
  rec('Close week: WO-G4 filed sh + "shipped from Deliveries by Tester", van / day cleared, no rebook', s6.j && s6.j.sh === 1 && s6.j.sb === 'Tester' && s6.veh === '' && s6.day === '' && !s6.rb && /shipped from Deliveries by Tester/.test(s6.txt), JSON.stringify(s6));
  rec('no page errors', !(t.server.errors || []).length, (t.server.errors || []).join(' | '));
  await t.close(); await browser.close();
  const f = res.filter(x => !x).length; console.log((f ? 'FAILED ' : 'ALL PASS ') + (res.length - f) + '/' + res.length); process.exit(f ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
