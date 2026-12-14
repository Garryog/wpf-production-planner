#!/bin/bash
# Tester attack, health check 30 Nov 2026 — the 30 Nov "pin the search path" block against the REAL function bodies.
# Builds a THROWAWAY local Postgres database (never the live project) from the grey boxes in SUPABASE_CHANGES.md as live has them
# (Stage 1, Stage 3, Stores dockets), runs the 30 Nov fix IN THE MIDDLE of the pending blocks (Project details, PM sequence,
# Merged P-numbers, Old-screen guard v2, 18 Nov empty-save guard), then checks what the section promises:
#   - the fix box pasted as ONE query string (the way the SQL Editor sends it) works;
#   - the later pending blocks still run on top of it, and the check box then lists exactly the functions they re-made;
#   - running the fix again pins them; the sequence key functions give the SAME answers pinned and unpinned;
#   - the planner save trigger(s) and the app's RPCs (seq_insert, save_list_revision, list_attach, list_set_done) still work as anon,
#     even with a caller search path that leaves out public;
#   - the Undo box puts all 31 back; how much slower a 1,000-line sequence upload is when pinned (printed, not a fail).
# Files are fed to psql on stdin, so the repo may live in a folder the postgres user can't read.
# Usage: tests/sql/run-search-path-real.sh   (needs a running local Postgres; root uses su postgres)
set -e
cd "$(dirname "$0")/../.."
DB=wpf_searchpath_real
OUT=$(mktemp -d)
python3 - SUPABASE_CHANGES.md "$OUT" <<'EOF'
import re, sys, os
lines = open(sys.argv[1]).read().split('\n'); out = sys.argv[2]
def box(head, n):  # the n-th ```sql box (0 = first) after the heading that contains `head`
    i = next(k for k, l in enumerate(lines) if l.startswith('## ') and head in l)
    k = -1; cur = None
    for l in lines[i + 1:]:
        if cur is None and l.strip() == '```sql': k += 1; cur = [] if k == n else None; skip = k != n;
        elif cur is not None and l.strip() == '```': return '\n'.join(cur) + '\n'
        elif cur is not None: cur.append(l)
    raise SystemExit('box not found: ' + head)
want = {'stage1': ('Stage 1 "Stop the data loss"', 0), 'stage3': ('Stage 3 cutting lists + snags', 1),
        'dockets': ('Stores dockets + "Items sent"', 0), 'pd': ('Project details (spec sheets)', 0),
        'seq': ('PM sequence & pre-production', 0), 'pmerged': ('Merged P-numbers stay merged', 0),
        'guard2': ('Old-screen guard v2', 0), 'g18': ('Empty-save guard + "restore a list', 1),
        'fix': ('Health 30 Nov', 0), 'check': ('Health 30 Nov', 1), 'undo': ('Health 30 Nov', 2)}
for k, (h, n) in want.items():
    open(os.path.join(out, k + '.sql'), 'w').write(box(h, n))
EOF
grep -q "PIN THE SEARCH PATH ON 31 FUNCTIONS" "$OUT/fix.sql" && grep -q "EMPTY-SAVE GUARD" "$OUT/g18.sql" && grep -q "PLAN A" "$OUT/stage3.sql" \
  || { echo "FAIL could not cut the boxes out of SUPABASE_CHANGES.md"; exit 1; }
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
insert into production_planner values ('main', '[]', '{"appRel":2}', 1);
grant select, insert, update on production_planner to anon, authenticated;
EOF
# live today: Stage 1, Stage 3 (already run). Then one pending block, then the 30 Nov fix, then the other pending blocks.
for b in stage1 stage3 dockets; do Q < "$OUT/$b.sql" > /dev/null 2>&1 || { echo "FAIL set-up block $b"; Q < "$OUT/$b.sql" 2>&1 | grep ERROR | head -3; exit 1; }; done
n1=$(ONE < "$OUT/fix.sql" 2>&1 | grep -o 'pinned on [0-9]*' || true)
ok "S1 the fix box sent as ONE query string (SQL Editor style) runs; pins the 14 functions live has today" "$n1" "pinned on 14"
ok "S2 the check box then gives no rows" "$(Q < "$OUT/check.sql" | wc -l)" "0"
for b in pd seq pmerged guard2 g18; do Q < "$OUT/$b.sql" > /dev/null 2>&1 && r=ran || r="ERROR: $(Q < "$OUT/$b.sql" 2>&1 | grep ERROR | head -1)"
  ok "S3 pending block '$b' still runs after the fix" "$r" "ran"; done
got=$(Q < "$OUT/check.sql" | cut -d'|' -f1 | sort -u | tr '\n' ' ')
ok "S4 after the later blocks the check lists the 19 functions they (re-)made — run the fix again, as the section says" \
  "$got" "production_planner_bump ps_rules psi_rules psi_tbc pspec_rules save_list_revision seq_floor_key seq_house_key seq_key_code seq_key_code2 seq_key_norm seq_key_odd seq_key_txt seq_key_txtd seq_line_key seq_txt seq_unit_key sp_rules sr_rules "
# the sequence keys, unpinned, on every floor / unit in the B0 fixtures (and with trailing spaces / lower case)
python3 - tests/seq/b0-pairs.json tests/seq/attack3-pairs.json > "$OUT/keys.csv" <<'EOF'
import json, sys, csv
w = csv.writer(sys.stdout); seen = set()
for f in sys.argv[1:]:
    d = json.load(open(f)); ps = d.get('pairs', d) if isinstance(d, dict) else d
    for p in ps:
        for s in ('a', 'b'):
            x = p.get(s) if isinstance(p, dict) else None
            if isinstance(x, dict):
                k = (str(x.get('floor', '')), str(x.get('unit', '')), str(x.get('title', '') or ''))
                if k not in seen: seen.add(k); w.writerow(k)
EOF
Q >/dev/null <<'EOF'
create table t_in(f text, u text, p text);
EOF
RUN "psql -X -q -v ON_ERROR_STOP=1 -d $DB -c \"\\copy t_in from stdin csv\"" < "$OUT/keys.csv"
K="select f,u,p,seq_floor_key(f) fk,seq_unit_key(u) uk,seq_house_key(f,u) hk,seq_line_key(f,u,p,'Kitchen') lk,seq_txt(p) tx,seq_key_odd(f) od from t_in"
Q >/dev/null <<EOF
insert into t_in select f||' ', ' '||lower(u), p from t_in;
create table t_k0 as $K;
EOF
n2=$(ONE < "$OUT/fix.sql" 2>&1 | grep -o 'pinned on [0-9]* function(s); [0-9]* already' || true)
ok "S5 the fix run again pins those 19 (12 still pinned)" "$n2" "pinned on 19 function(s); 12 already"
ok "S6 check: no rows" "$(Q < "$OUT/check.sql" | wc -l)" "0"
Q >/dev/null <<EOF
create table t_k1 as $K;
EOF
ok "S7 the sequence key functions give the SAME answers pinned as unpinned ($(Q <<< 'select count(*) from t_in' ) floor/unit/title cases)" \
  "$(Q <<< "select count(*) from t_k0 a join t_k1 b using(f,u,p) where (a.fk,a.uk,a.hk,a.lk,a.tx,a.od) is distinct from (b.fk,b.uk,b.hk,b.lk,b.tx,b.od)")" "0"
r=$(Q 2>&1 <<'EOF'
update production_planner set settings = settings || '{"listStore":"migrating","appRel":3}'::jsonb, version = version + 1 where id = 'main';
update production_planner set settings = settings || '{"listStore":"v2"}'::jsonb, version = version + 1 where id = 'main';
insert into projects(id, name) values ('PRJ1', 'Test project');
set role anon;
set search_path = pg_catalog;
update public.production_planner set orders = '[{"wo":"WO-1"}]', version = version + 1 where id = 'main';
select 'save ' || version from public.production_planner;
select 'key ' || public.seq_line_key('Block T09', 'Apt 07', 'Kitchen', 'K1');
do $$ begin update public.production_planner set orders = '[]', version = 1 where id = 'main'; raise notice 'stale save NOT refused';
  exception when others then raise notice 'stale %', sqlerrm; end $$;
reset search_path;
select 'seq ' || (seq_insert('PRJ1', '[{"id":"Q1","floor":"GF","unit":"7","product":"Kitchen","name":"K","line_no":1}]'::jsonb, null, 'Tester')->>'ok');
select 'house ' || house_key || ' line ' || line_key from project_seq where id = 'Q1';
select 'list ' || (save_list_revision('{"id":"L1","name":"T list","project_id":"PRJ1","list_type":"house"}'::jsonb,
  '[{"id":"x1","kind":"saw","seq":1,"part":"Side","qty":2,"l":700,"w":560}]'::jsonb, null, 'Tester', 'new')->'list'->>'rev');
select 'attach ' || (list_attach('L1', 'WO-1', true, 'Tester')->>'wos');
select 'done ' || coalesce(list_set_done('L1', 'saw', true, 'Tester')->>'id', 'x');
EOF
)
ok "S8 planner save as anon (caller path pg_catalog only) goes through the pinned triggers" "$(grep -o 'save [0-9]*' <<< "$r")" "save 4"
ok "S9 a pinned key function called with a hostile caller path" "$(grep -o 'key .*' <<< "$r")" "key T-9|7|KITCHEN|K1"
ok "S10 the pinned old-screen guard still refuses a stale save" "$(grep -o 'stale This planner screen is out of date' <<< "$r")" "stale This planner screen is out of date"
ok "S11 seq_insert (security definer) → pinned ps_rules trigger → keys" "$(grep -o 'seq true' <<< "$r") $(grep -o 'house .*' <<< "$r")" "seq true house #0|7 line #0|7|KITCHEN|K"
ok "S12 pinned list RPCs as anon: save_list_revision / list_attach / list_set_done" "$(grep -o 'list [0-9]*' <<< "$r") $(grep -o 'attach .*' <<< "$r") $(grep -o 'done L1' <<< "$r")" 'list 1 attach ["WO-1"] done L1'
[ $F -eq 0 ] || grep ERROR <<< "$r" | head -3
bench(){ Q 2>&1 <<EOF | grep -o 'Time: [0-9.]*' | grep -o '[0-9.]*$'
insert into projects(id, name) values ('$1', '$1');
set role anon;
\timing on
select seq_insert('$1', (select jsonb_agg(jsonb_build_object('id','$1-'||i,'floor',(i%6)::text||'st floor','unit','Apt '||i,'product','Kitchen','name','Type '||(i%4)||'R','line_no',i)) from generate_series(1,1000) i), null, 'T') is not null;
EOF
}
tp=$(bench B1)
nu=$(Q < "$OUT/undo.sql" 2>&1 | grep -o 'reset on [0-9]*' || true)
ok "S13 the Undo box resets all 31" "$nu" "reset on 31"
ok "S14 after Undo the check lists every version again (31 rows: one version of each name)" "$(Q < "$OUT/check.sql" | wc -l)" "31"
tu=$(bench B2)
echo "INFO a 1,000-line PM sequence upload (seq_insert): ${tu} ms unpinned, ${tp} ms pinned (SQL key functions with a SET clause are not inlined)"
RUN "dropdb $DB"; rm -rf "$OUT"
echo "$P passed, $F failed"; [ $F -eq 0 ]
