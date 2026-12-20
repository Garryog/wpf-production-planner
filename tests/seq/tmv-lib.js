// Tester (20 Dec, PR A feature/seq-moves-a) — shared helpers for tests/seq/tmv-*.test.js. Built on shiplib.js (fake Supabase only,
// never the live project). Today = Wed 21 Oct 2026 (fixed window to Wed 4 Nov).
// big(n): project P1 with n sequence rows R0..R(n-1): houses of 3 (same floor + unit), every 17th a waiting row (no WO),
// every 9th inside the fixed window (🔒), every 11th (i%11==5) shipped, every 13th (i%13==7) on hold (cienHold), R2 a hand job
// is not possible on a seq row so none; WO-1..WO-9 of the base fixture stay "not placed yet" grey rows.
const L = require('./shiplib.js');
const { H, D, DS, sleep } = L;
const WO = i => 'WO-' + (1000 + i);
function big(n, mut) {
  const rows = [];
  const S = L.setup(r => {
    for (let i = 0; i < n; i++) {
      if (i % 17 === 16) continue; // waiting row: no job
      const o = H.order({ wo: WO(i), customer: 'Aderrig Homes', floor: 'T' + Math.floor(i / 30), unit: String(100 + Math.floor(i / 3)), title: 'HOUSE ' + i + (i === 4 ? " O'Grady <script>alert(1)</script> 🏠" : ''),
        dueDate: i % 9 === 0 ? '2026-10-27' : '2026-12-' + String(1 + (i % 27)).padStart(2, '0'), origDueDate: '2026-12-01', plannedWeek: '' });
      if (i % 11 === 5) Object.assign(o, { step: '9. JOB SHIPPED', cienStep: '9. JOB SHIPPED', shippedAt: '2026-10-20T10:00:00Z', shippedStep: '9. JOB SHIPPED' });
      if (i % 13 === 7) o.cienHold = true;
      r.orders.push(o);
    }
    if (mut) mut(r);
  }, {
    rows: Array.from({ length: n }, (_, i) => ['R' + i, i % 17 === 16 ? { floor: 'T' + Math.floor(i / 30), unit: String(100 + Math.floor(i / 3)), product: 'K8', name: 'WAIT ' + i, req_date: '2026-12-15' }
      : { wo: WO(i), floor: 'T' + Math.floor(i / 30), unit: String(100 + Math.floor(i / 3)) }])
  });
  return S;
}
const moves = S => (S.rpcCalls || []).filter(c => c.fn === 'seq_move').map(c => c.args);
const view = p => p.evaluate(() => [...document.querySelectorAll('tr.seq-r')].map(t => t.dataset.seqr).join());
const lines = p => p.evaluate(() => [...document.querySelectorAll('.seq-ovt,.seq-ovb')].map(t => t.dataset.seqr + ':' + (t.classList.contains('seq-ovt') ? 'top' : 'bottom')).join());
const sel = id => 'tr[data-seqr="' + id + '"]';
async function see(p, id) { await p.evaluate(s => { const e = document.querySelector(s); if (e) e.scrollIntoView({ block: 'center' }); }, sel(id)); await sleep(80); }
async function startDrag(p, id) { const b = await p.locator(sel(id) + ' td.seq-hd').boundingBox(); await p.mouse.move(b.x + 5, b.y + b.height / 2); await p.mouse.down(); await p.mouse.move(b.x + 30, b.y + b.height / 2 + 12, { steps: 6 }); await sleep(120); }
// (headless Chromium sends dragover only on a mouse move; a real browser repeats it every ~50 ms) → a 1-px nudge after arriving
async function overY(p, id, frac) { const b = await p.locator(sel(id)).boundingBox(); const y = b.y + b.height * frac; await p.mouse.move(b.x + 200, y, { steps: 5 }); await p.mouse.move(b.x + 201, y); await p.mouse.move(b.x + 202, y); await sleep(120); return b; }
const until = async (f, ms) => { for (let i = 0; i < (ms || 6000) / 100; i++) { if (await f()) return true; await sleep(100); } return false; };
// the database order with this row taken out and put straight above / below the target
function expect(order, id, onto, side) { const o = order.filter(x => x !== id); const i = o.indexOf(onto); o.splice(side === 'top' ? i : i + 1, 0, id); return o; }
const evMoves = S => S.db.t.project_events.filter(e => e.act === 'move');
// wait until the sequence table is drawn (a big fake project can take a few seconds to load); office: open the window
async function ready(p, office) {
  for (let i = 0; i < 80; i++) {
    const n = await p.evaluate(o => { if (o) { if (!document.querySelector('.seq-ovl tr.seq-r') && typeof seqOpen === 'function' && LST.sq.size) { document.querySelectorAll('.pod-ovl').forEach(x => x.remove()); seqOpen('P1'); } }
      else if (!document.querySelector('tr.seq-r') && LST.sq.size) { pmTab = 'seq'; SEQV.pid = 'P1'; render(); }
      return document.querySelectorAll('tr.seq-r').length; }, !!office);
    if (n) { await sleep(200); return n; }
    if (i === 30) await p.evaluate(async () => { lsReset(); await lsLoad(); render(); });
    await sleep(200);
  }
  return 0;
}
module.exports = Object.assign({}, L, { ready, big, WO, moves, view, lines, sel, see, startDrag, overY, until, expect, evMoves });
