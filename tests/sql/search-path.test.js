// Health 30 Nov: "fix mutable search path on 31 functions" (SUPABASE_CHANGES.md, 2026-11-30 block).
// Part 1 checks the SQL text (always). Part 2 runs tests/sql/run-search-path.sh on a THROWAWAY local Postgres if one is
// running (pg_isready), otherwise says SKIP. Never touches the live project. Run: node tests/sql/search-path.test.js
const fs = require('fs'), path = require('path'), cp = require('child_process');
const res = []; const rec = (n, ok, d) => { res.push(ok); console.log((ok ? 'PASS ' : 'FAIL ') + n + (ok || !d ? '' : '  -> ' + d)); };
const md = fs.readFileSync(path.join(__dirname, '../../SUPABASE_CHANGES.md'), 'utf8');
const NAMES = ['production_planner_bump', 'lists_touch', 'pm_key', 'pm_no_clash', 'lists_switch_on', 'apply_line_changes',
  'lists_one_per_wo', 'lists_one_replacement', 'list_attach', 'list_set_done', 'save_list_revision', 'production_planner_keep_switch',
  'snags_to_list', 'snag_line_done', 'pspec_rules', 'psi_tbc', 'psi_rules', 'seq_txt', 'seq_key_norm', 'seq_key_odd', 'seq_key_txt',
  'seq_key_txtd', 'seq_key_code2', 'seq_key_code', 'seq_floor_key', 'seq_unit_key', 'seq_house_key', 'seq_line_key', 'ps_rules',
  'sr_rules', 'sp_rules'];
const parts = md.split(/^## /m);
const sec = parts.find(s => s.startsWith('2026-11-30 — Health 30 Nov')) || '';
rec('the 30 Nov section exists', !!sec);
rec('it is the last section of the file (added at the end)', parts[parts.length - 1] === sec);
const boxes = [...sec.matchAll(/```sql\n([\s\S]*?)\n```/g)].map(m => m[1]);
rec('three grey SQL boxes: fix, check, undo', boxes.length === 3 && /PIN THE SEARCH PATH ON 31 FUNCTIONS/.test(boxes[0])
  && /^-- CHECK:/.test(boxes[1]) && /UNDO THE 30 NOV SEARCH PATH FIX/.test(boxes[2]), String(boxes.length));
const [fix, check, undo] = boxes.concat(['', '', '']);
const namesIn = b => { const m = b.match(/array\[([^\]]*)\]/); return m ? [...m[1].matchAll(/'([a-z0-9_]+)'/g)].map(x => x[1]) : []; };
const same = (a, b) => a.length === b.length && [...a].sort().join() === [...b].sort().join();
rec('fix names exactly the 31 functions', same(namesIn(fix), NAMES), namesIn(fix).join());
rec('check names exactly the 31 functions', same(namesIn(check), NAMES), namesIn(check).join());
rec('undo names exactly the 31 functions', same(namesIn(undo), NAMES), namesIn(undo).join());
rec('fix is ONE do $$ … $$ block', (fix.match(/do \$\$/g) || []).length === 1 && /end \$\$;\s*$/.test(fix));
rec('fix loops over pg_proc in schema public, functions only (all versions)', /from pg_proc f join pg_namespace s/.test(fix)
  && /s\.nspname = 'public'/.test(fix) && /f\.prokind = 'f'/.test(fix) && /f\.proname = any\(names\)/.test(fix));
rec('fix skips functions that already have a search_path', /c like 'search_path=%'/.test(fix));
rec('fix uses regprocedure (no hard-coded settings)', /execute format\('alter function %s set search_path = public, pg_temp', p\.oid::regprocedure\)/.test(fix)
  && !/alter function public\./.test(sec));
rec('fix raises a NOTICE with the count (and the names not found)', /raise notice 'search path pinned on % function\(s\); % already had one; not found: %'/.test(fix));
rec('check lists functions still without a search_path', /not exists \(select 1 from unnest\(coalesce\(f\.proconfig/.test(check) && /prokind = 'f'/.test(check));
rec('check is read-only (no alter / execute / do)', !/\b(alter|execute|do \$\$|update|delete|insert|drop)\b/i.test(check.replace(/^--.*$/mg, '')));
rec('undo resets search_path via the same loop, only the value the fix adds', /execute format\('alter function %s reset search_path', p\.oid::regprocedure\)/.test(undo)
  && /'search_path=public, pg_temp' = any\(coalesce\(f\.proconfig/.test(undo) && /f\.prokind = 'f'/.test(undo));
rec('no table, column, data or grant change in any box', !/\b(create table|alter table|insert|update|delete|drop|grant|revoke)\b/i.test(boxes.join('\n').replace(/^--.*$/mg, '')));
rec('says it replaces the 16 Nov block / branch need not be merged', /replaces the 16 Nov block/.test(sec) && /health\/2026-11-16-function-search-path/.test(sec) && /does \*\*not\*\* need merging/.test(sec));
rec('says: no table, no data, no app change; no GRANT lines; safe while screens are open; Garry runs it in the SQL Editor',
  /No table, no column, no data is touched, and the app does not change/.test(sec) && /no GRANT lines are needed/.test(sec)
  && /Safe to run while planner screens are open/.test(sec) && /SQL Editor/.test(sec) && /Steps for Garry/.test(sec));
rec('says run it LAST, or again after other blocks (a later create or replace clears it)', /run it LAST/.test(sec) && /or run it again after them/.test(sec)
  && /loses the setting again/.test(sec));
rec('Step 1 says what to do if the SQL Editor shows no NOTICE', /may not show NOTICE lines — if none shows, go straight to step 2/.test(sec));
rec('mentions PM sequence uploads may be a little slower, same results', /PM sequence uploads may run a little slower/.test(sec) && /identical results/.test(sec));

// Part 2: the real thing on a throwaway local Postgres, if one is running
let up = false;
try { cp.execSync('pg_isready -q', { stdio: 'ignore' }); up = true; } catch (e) { up = false; }
if (!up) console.log('SKIP real Postgres run: no local Postgres running (start one and run tests/sql/run-search-path.sh)');
else {
  const r = cp.spawnSync('bash', [path.join(__dirname, 'run-search-path.sh')], { encoding: 'utf8', timeout: 120000 });
  const out = (r.stdout || '') + (r.stderr || '');
  const passes = out.split('\n').filter(l => /NOTICE:\s+PASS /.test(l) || /^PASS N1/.test(l));
  passes.forEach(l => console.log('PASS pg: ' + l.replace(/^.*?PASS /, '')));
  rec('pg: the whole SQL run passed (ALL SEARCH PATH CHECKS PASSED, NOTICE lines right)', r.status === 0 && /ALL SEARCH PATH CHECKS PASSED/.test(out) && /PASS N1/.test(out),
    out.split('\n').filter(l => /FAIL|ERROR/.test(l)).slice(0, 5).join(' | '));
  rec('pg: all 20 checks ran', passes.length === 20, String(passes.length));
}
const f = res.filter(x => !x).length;
console.log(`\n${res.length - f} passed, ${f} failed`);
process.exit(f ? 1 : 0);
