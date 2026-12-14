// Tester, health check 30 Nov 2026: every grey SQL box in SUPABASE_CHANGES.md must be closed inside its own section.
// An unclosed box swallows the next section on GitHub (its heading, steps and SQL all show up inside the box above), and anyone
// copying that box gets prose pasted into the SQL Editor. Text check only. Run: node tests/sql/supabase-changes-boxes.test.js
const fs = require('fs'), path = require('path');
const lines = fs.readFileSync(path.join(__dirname, '../../SUPABASE_CHANGES.md'), 'utf8').split('\n');
const res = []; const rec = (n, ok, d) => { res.push(ok); console.log((ok ? 'PASS ' : 'FAIL ') + n + (ok || !d ? '' : '  -> ' + d)); };
let open = null, sec = '(top)';
const bad = [];
lines.forEach((l, i) => {
  if (open === null && l.startsWith('## ')) sec = l.slice(3, 70);
  const t = l.trim();
  if (open === null && /^```/.test(t)) open = { at: i + 1, sec };
  else if (open !== null && t === '```') open = null;
  else if (open !== null && l.startsWith('## ')) { bad.push('box opened at line ' + open.at + ' (' + open.sec + ') still open at heading line ' + (i + 1) + ': ' + l.slice(3, 60)); }
});
rec('no grey box runs into the next section heading', bad.length === 0, bad.join(' | '));
rec('the file ends with every box closed', open === null, open && ('box opened at line ' + open.at));
const sql = []; open = null;
lines.forEach((l, i) => { if (open === null && l.trim() === '```sql') open = []; else if (open !== null && l.trim() === '```') { sql.push(open); open = null; } else if (open) open.push(l); });
const prose = sql.filter(b => b.some(l => /^## |^\*\*|^### /.test(l)));
rec('no grey SQL box contains Markdown headings or bold prose', prose.length === 0, prose.map(b => b.find(l => /^## |^\*\*|^### /.test(l)).slice(0, 80)).join(' | '));
const f = res.filter(x => !x).length;
console.log(`${res.length - f} passed, ${f} failed`);
process.exit(f ? 1 : 0);
