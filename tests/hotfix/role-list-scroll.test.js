// "Who's using this screen?" on a phone (Garry, 21 Dec 2026: "won't let me scroll to top to get into office screen").
// The list is taller than a phone screen; it must scroll so every role AND the PIN box can be reached, and stay centred when it fits.
// Real mouse wheel, click and keyboard input (not finger drags); fake Supabase.
const { open } = require('../harness.js');
let pass = 0, fail = 0;
const ok = (c, m, x) => { if (c) { pass++; console.log('PASS ' + m); } else { fail++; console.log('FAIL ' + m + (x !== undefined ? ' — ' + JSON.stringify(x) : '')); } };
const row = () => ({ id: 'main', orders: [], nid: 1, settings: { listStore: 'v2' } });
const box = (p, sel) => p.evaluate(s => { const r = document.querySelector(s).getBoundingClientRect(); return { t: r.top, b: r.bottom, l: r.left, r: r.right, vh: innerHeight, vw: innerWidth }; }, sel);
const inView = b => b.t >= 0 && b.b <= b.vh && b.l >= 0 && b.r <= b.vw;
(async () => {
  for (const [w, h] of [[360, 560], [360, 640], [390, 664], [412, 915], [740, 360]]) {
    const T = w + 'x' + h + ': ';
    const x = await open({ viewport: { width: w, height: h }, row: row() }), p = x.page;
    await p.waitForTimeout(1000);
    await p.evaluate(() => { localStorage.removeItem('wpfPin_office'); localStorage.removeItem('wpfPinOffice'); rolePicker(); });
    await p.mouse.move(w / 2, h / 2);
    await p.mouse.wheel(0, 5000); await p.waitForTimeout(250);
    ok(inView(await box(p, '#rovl [data-role=driver]')), T + 'scrolled down: the last role (Driver) is fully on screen', await box(p, '#rovl [data-role=driver]'));
    await p.mouse.wheel(0, -5000); await p.waitForTimeout(250);
    ok(inView(await box(p, '#rovl h2')), T + 'scrolled back up: the heading is on screen', await box(p, '#rovl h2'));
    const b = await box(p, '#rovl [data-role=office]');
    ok(inView(b), T + 'scrolled back up: Office is fully on screen', b);
    if (inView(b)) {
      await p.mouse.click((b.l + b.r) / 2, (b.t + b.b) / 2); await p.waitForTimeout(250);
      const pin = await box(p, '#rpin-in');
      ok(inView(pin), T + 'tap Office: the PIN box is on screen', pin);
      await p.keyboard.type('2468'); await p.waitForTimeout(400);
      ok(await p.evaluate(() => ROLE === 'office' && document.getElementById('rovl').classList.contains('hide')), T + 'right PIN opens the Office view');
    } else { ok(false, T + 'tap Office: the PIN box is on screen'); ok(false, T + 'right PIN opens the Office view'); }
    await x.close();
  }
  for (const [w, h] of [[1400, 1200], [980, 1668]]) { // a PC, and a phone with "Desktop site" ticked
    const x = await open({ viewport: { width: w, height: h }, row: row() }), p = x.page;
    await p.waitForTimeout(1000); await p.evaluate(() => rolePicker());
    const c = await box(p, '#rovl .rcard');
    ok(Math.abs(c.t - (h - c.b)) <= 2 && Math.abs((c.l + c.r) / 2 - p.viewportSize().width / 2) <= 9, w + 'x' + h + ': fits — still in the middle of the screen', c);
    ok(await p.evaluate(() => { const o = document.getElementById('rovl'); return o.scrollHeight <= o.clientHeight; }), w + 'x' + h + ': fits — no scroll bar');
    await x.close();
  }
  console.log(`${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
})().catch(e => { console.error('FAIL crashed', e); process.exit(1); });
