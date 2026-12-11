#!/bin/bash
# 11 Dec 2026 — the three steps of docs/SUPABASE-STEPS-2026-12.md, in Garry's order, on a THROWAWAY local Postgres (never live).
# Builds the database the way live is today (Stage 1, Stage 3, Stores dockets, Project details, PM sequence, Merged P-numbers,
# Old-screen guard 3 Nov then v2 — every box cut word for word from SUPABASE_CHANGES.md), then:
#   step 1  the 18 Nov empty-save guard   (read-only check before/after; the box sent as ONE query string, twice)
#   step 2  the 23 Nov nightly backup     (pg_cron stand-in, as tests/sql/run-server-backup.sh; the job's command run once)
#   step 3  the 30 Nov search-path fix    (ONE query string; must pin all 31 and leave the check box empty; run again = no change)
# then: the app's calls as anon with a caller path that leaves out public (5-setting save, empty save refused, p_empty_ok save),
# the nightly job again after the pin, the guard's Undo + the fix again, the backup's Undo (every backup kept).
# Usage: tests/sql/run-steps-2026-12.sh   (needs a running local Postgres; root uses su postgres). Files go to psql on stdin.
set -e
cd "$(dirname "$0")/../.."
DB=wpf_steps_2026_12
OUT=$(mktemp -d)
python3 - SUPABASE_CHANGES.md "$OUT" <<'EOF'
import sys, os
lines = open(sys.argv[1]).read().split('\n'); out = sys.argv[2]
def box(head, n):  # the n-th ```sql box (0 = first) under the heading that contains `head`
    i = next(k for k, l in enumerate(lines) if l.startswith('## ') and head in l)
    k = -1; cur = None
    for l in lines[i + 1:]:
        if l.startswith('## '): break
        if cur is None and l.strip() == '```sql':
            k += 1
            if k == n: cur = []
        elif cur is not None and l.strip() == '```': return '\n'.join(cur) + '\n'
        elif cur is not None: cur.append(l)
    raise SystemExit('box not found: %s #%d' % (head, n))
G = 'Empty-save guard + "restore a list'; B = 'Nightly server backup (pg_cron)'; S = 'fix "mutable search path"'
want = {'stage1': ('Stage 1 "Stop the data loss"', 0), 'stage3': ('Stage 3 cutting lists + snags', 1),
        'dockets': ('Stores dockets + "Items sent"', 0), 'pd': ('Project details (spec sheets)', 0),
        'seq': ('PM sequence & pre-production', 0), 'pmerged': ('Merged P-numbers stay merged', 0),
        'guard1': ('2026-11-03 — Old-screen guard', 0), 'guard2': ('Old-screen guard v2', 0),
        'g_check': (G, 0), 'g_guard': (G, 1), 'g_undo': (G, 3),
        'b_check': (B, 0), 'b_job': (B, 1), 'b_jobcheck': (B, 2), 'b_latest': (B, 3), 'b_undo': (B, 5),
        'fix': (S, 0), 'check': (S, 1)}
for k, (h, n) in want.items():
    open(os.path.join(out, k + '.sql'), 'w').write(box(h, n))
EOF
grep -q "EMPTY-SAVE GUARD" "$OUT/g_guard.sql" && grep -q "UNDO THE EMPTY-SAVE GUARD" "$OUT/g_undo.sql" && grep -q "cron.schedule('planner-nightly-backup'" "$OUT/b_job.sql" \
  && grep -q "UNDO THE NIGHTLY SERVER BACKUP" "$OUT/b_undo.sql" && grep -q "PIN THE SEARCH PATH" "$OUT/fix.sql" && grep -q "PLAN A" "$OUT/stage3.sql" \
  || { echo "FAIL could not cut the boxes out of SUPABASE_CHANGES.md"; exit 1; }
[ "$(grep -c -x 'create extension if not exists pg_cron;' "$OUT/b_job.sql")" = 1 ] || { echo "FAIL the job box must have 'create extension if not exists pg_cron;' once"; exit 1; }
awk -v stub=tests/sql/pg-cron-stub.sql '$0=="create extension if not exists pg_cron;"{while((getline l < stub)>0)print l;next}{print}' "$OUT/b_job.sql" > "$OUT/b_job_stub.sql"
if [ "$(id -u)" = 0 ]; then RUN(){ su postgres -c "$*"; }; else RUN(){ bash -c "$*"; }; fi
Q(){ RUN "psql -X -q -At -v ON_ERROR_STOP=1 -d $DB -f -"; }
ONE(){ RUN "psql -X -q -At -v ON_ERROR_STOP=1 -d $DB -c \"\$(cat)\""; } # the whole box as ONE query string, like the SQL Editor
P=0; F=0; ok(){ if [ "$2" = "$3" ]; then echo "PASS $1"; P=$((P+1)); else echo "FAIL $1  -> want [$3] got [$2]"; F=$((F+1)); fi; }
RUN "dropdb --if-exists $DB" >/dev/null 2>&1; RUN "createdb -E UTF8 -T template0 $DB"
Q >/dev/null <<'EOF'
do $$ begin create role anon nologin; exception when duplicate_object then null; end $$;
do $$ begin create role authenticated nologin; exception when duplicate_object then null; end $$;
do $$ begin create role service_role nologin; exception when duplicate_object then null; end $$;
create table production_planner(id text primary key, orders jsonb, settings jsonb, nid int);
insert into production_planner values ('main', '[{"wo":"WO-1"},{"wo":"WO-2"}]', '{"appRel":2}', 3);
grant select, insert, update on production_planner to anon, authenticated;
EOF
# ---- live today
for b in stage1 stage3 dockets pd seq pmerged guard1 guard2; do
  Q < "$OUT/$b.sql" > /dev/null 2>&1 || { echo "FAIL live set-up block $b"; Q < "$OUT/$b.sql" 2>&1 | grep ERROR | head -3; exit 1; }; done
ok "L1 live-like start: the check box lists all 31 functions (none pinned yet)" "$(Q < "$OUT/check.sql" | wc -l)" "31"
FIVE='p_list jsonb, p_lines jsonb, p_expect integer, p_by text, p_reason text'
# ---- step 1: empty-save guard
ok "1a read-only check before: exactly one row, the 5-setting version" "$(Q < "$OUT/g_check.sql")" "$FIVE"
for i in 1 2; do r=$(ONE < "$OUT/g_guard.sql" 2>&1) && r=ran || r="ERROR $(grep ERROR <<< "$r" | head -1)"; ok "1b guard box as one query string, run $i" "$r" "ran"; done
ok "1c read-only check after: exactly one row, 6 settings" "$(Q < "$OUT/g_check.sql")" "$FIVE, p_empty_ok boolean"
# ---- step 2: nightly backup
ok "2a backup read-only check (pg_cron_available is 0 here: local Postgres has no pg_cron, Supabase has)" "$(Q < "$OUT/b_check.sql" | cut -d'|' -f2-)" "t|1"
for i in 1 2; do r=$(Q < "$OUT/b_job_stub.sql" 2>&1) && r=ran || r="ERROR $(grep ERROR <<< "$r" | head -1)"; ok "2b job box run $i" "$r" "ran"; done
ok "2c job check box: one job, 00:20 UTC, active, right copy" "$(Q < "$OUT/b_jobcheck.sql")" "planner-nightly-backup|20 0 * * *|t|t"
CMD=$(Q <<< "select command from cron.job where jobname = 'planner-nightly-backup'")
ONE <<< "$CMD" >/dev/null
ok "2d the night's run: one 'nightly · server' copy with every job" "$(Q < "$OUT/b_latest.sql" | cut -d'|' -f3-)" "nightly · server|2|2"
# ---- step 3: search path, LAST
n=$(ONE < "$OUT/fix.sql" 2>&1 | grep -o 'pinned on .*' || true)
ok "3a the fix after steps 1 and 2 pins all 31 (save_list_revision = the guard's 6-setting one)" "$n" "pinned on 31 function(s); 0 already had one; not found: (none)"
ok "3b check box: no rows" "$(Q < "$OUT/check.sql" | wc -l)" "0"
n=$(ONE < "$OUT/fix.sql" 2>&1 | grep -o 'pinned on .*' || true)
ok "3c run again: changes nothing" "$n" "pinned on 0 function(s); 31 already had one; not found: (none)"
ok "3d save_list_revision (6 settings) is pinned" "$(Q <<< "select pg_get_function_identity_arguments(oid)||' '||array_to_string(proconfig,',') from pg_proc where proname='save_list_revision'")" "$FIVE, p_empty_ok boolean search_path=public, pg_temp"
# ---- the app after all three steps (as anon, with a caller path that leaves out public)
r=$(Q 2>&1 <<'EOF'
update production_planner set settings = settings || '{"listStore":"migrating"}'::jsonb, version = version + 1 where id = 'main';
update production_planner set settings = settings || '{"listStore":"v2"}'::jsonb, version = version + 1 where id = 'main';
insert into projects(id, name) values ('PRJ1', 'Test project');
set role anon;
set search_path = pg_catalog;
select 'new ' || (public.save_list_revision(p_list => '{"id":"L1","name":"T list","project_id":"PRJ1","list_type":"house"}'::jsonb,
  p_lines => '[{"id":"x1","kind":"saw","seq":1,"part":"Side","qty":"2","length_mm":700,"width_mm":560},{"id":"x2","kind":"saw","seq":2,"part":"Top","qty":"1","length_mm":600,"width_mm":560}]'::jsonb,
  p_expect => null, p_by => 'Tester', p_reason => 'new')->'list'->>'rev');
select 'edit ' || jsonb_array_length(public.save_list_revision(p_list => '{"id":"L1"}'::jsonb,
  p_lines => '[{"id":"x1","kind":"saw","seq":1,"part":"Side","qty":"3","length_mm":700,"width_mm":560},{"id":"x2","kind":"saw","seq":2,"part":"Top","qty":"1","length_mm":600,"width_mm":560}]'::jsonb,
  p_expect => (select version from public.lists where id = 'L1'), p_by => 'Tester', p_reason => 'edit')->'lines');
do $$ begin perform public.save_list_revision(p_list => '{"id":"L1"}'::jsonb, p_lines => '[]'::jsonb,
  p_expect => (select version from public.lists where id = 'L1'), p_by => 'Tester', p_reason => 'empty');
  raise notice 'EMPTY NOT REFUSED';
  exception when others then raise notice 'refused: %', sqlerrm; end $$;
select 'ok ' || (public.save_list_revision(p_list => '{"id":"L1"}'::jsonb, p_lines => '[]'::jsonb,
  p_expect => (select version from public.lists where id = 'L1'), p_by => 'Tester', p_reason => 'empty', p_empty_ok => true)->'list'->>'n_saw');
select 'why ' || (log->-1->>'why') from public.lists where id = 'L1';
update public.production_planner set orders = '[{"wo":"WO-1"}]', version = version + 1 where id = 'main';
select 'plan ' || version from public.production_planner;
EOF
)
ok "4a new list + 5-setting edit by name, as anon, caller path without public" "$(grep -o 'new [0-9]*' <<< "$r") $(grep -o 'edit [0-9]*' <<< "$r")" "new 1 edit 2"
ok "4b an empty save of a list with rows is refused" "$(grep -o 'refused: empty save refused: this save would take away all 2 rows of "T list"' <<< "$r")" 'refused: empty save refused: this save would take away all 2 rows of "T list"'
ok "4c with p_empty_ok it goes through and the history says so" "$(grep -o 'ok 0' <<< "$r") $(grep -o 'why .*' <<< "$r")" "ok 0 why empty · all 2 rows taken away (the person confirmed)"
ok "4d a planner save as anon still goes through the pinned triggers (version 1 → 4)" "$(grep -o 'plan [0-9]*' <<< "$r")" "plan 4"
[ $F -eq 0 ] || grep -i 'error' <<< "$r" | head -3
Q >/dev/null <<< "delete from planner_backups"   # (throwaway database) so the next night's run takes a fresh copy
ONE <<< "$CMD" >/dev/null
ok "4e the nightly job still takes its copy after the pin" "$(Q < "$OUT/b_latest.sql" | cut -d'|' -f3-)" "nightly · server|1|1"
# ---- undo paths
r=$(ONE < "$OUT/g_undo.sql" 2>&1) && r=ran || r="ERROR $(grep ERROR <<< "$r" | head -1)"; ok "5a guard Undo after the fix runs" "$r" "ran"
ok "5b ...the check box then lists save_list_revision (re-made, unpinned)" "$(Q < "$OUT/check.sql")" "save_list_revision|$FIVE"
n=$(ONE < "$OUT/fix.sql" 2>&1 | grep -o 'pinned on .*' || true)
ok "5c ...and the fix run again pins just that one" "$n" "pinned on 1 function(s); 30 already had one; not found: (none)"
Q < "$OUT/b_undo.sql" >/dev/null; Q < "$OUT/b_undo.sql" >/dev/null
ok "5d backup Undo (twice): no job, every backup kept" "$(Q <<< "select (select count(*) from cron.job)||'|'||(select count(*) from planner_backups)")" "0|1"
RUN "dropdb $DB"; rm -rf "$OUT"
echo "$P passed, $F failed"; [ $F -eq 0 ] && echo "ALL 11 DEC STEPS CHECKS PASSED"
