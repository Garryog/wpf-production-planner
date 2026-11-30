#!/bin/bash
# Runs tests/sql/search-path.sql on a THROWAWAY local Postgres database (never the live project). The SQL under test is taken
# word for word from SUPABASE_CHANGES.md (the 30 Nov boxes: fix, check, undo), so the test can't drift from what Garry pastes.
# Also checks the NOTICE line each run prints. Usage: tests/sql/run-search-path.sh [db name, default wpf_searchpath_test]
set -e
cd "$(dirname "$0")/../.."
DB=${1:-wpf_searchpath_test}
OUT=$(mktemp -d)
box(){ # $1 = heading text, $2 = which ```sql box under it (1 = first)
  awk -v h="$1" -v n="$2" 'index($0,"## ")==1&&index($0,h){on=1;k=0;next} on&&index($0,"## ")==1{on=0}
    on&&$0=="```sql"{k++;if(k==n){p=1;next}} p&&$0=="```"{exit} p{print}' SUPABASE_CHANGES.md; }
H='2026-11-30 — Health 30 Nov'
box "$H" 1 > "$OUT/fix.sql"
box "$H" 2 > "$OUT/check.sql"
box "$H" 3 > "$OUT/undo.sql"
grep -q "PIN THE SEARCH PATH ON 31 FUNCTIONS" "$OUT/fix.sql" && grep -q "^-- CHECK:" "$OUT/check.sql" && grep -q "UNDO THE 30 NOV SEARCH PATH FIX" "$OUT/undo.sql" \
  || { echo "the 30 Nov boxes are not in the expected order (fix, check, undo)"; exit 1; }
{ echo "create or replace temp view t_check as"; grep -v '^--' "$OUT/check.sql"; } > "$OUT/checkview.sql"
if [ "$(id -u)" = 0 ]; then RUN(){ su postgres -c "$*"; }; else RUN(){ bash -c "$*"; }; fi
RUN "dropdb --if-exists $DB" && RUN "createdb -E UTF8 -T template0 $DB"
chmod -R a+rX "$OUT"
# the test file goes in on stdin, so the repo may live in a folder the postgres user can't read (the boxes are in $OUT)
if ! RUN "psql -X -q -v ON_ERROR_STOP=1 -d $DB -v dir=$OUT" < tests/sql/search-path.sql > "$OUT/log" 2>&1; then
  cat "$OUT/log"; RUN "dropdb $DB"; rm -rf "$OUT"; exit 1
fi
sed 's/^psql:[^ ]* //' "$OUT/log"
RUN "dropdb $DB"
# the NOTICE line printed by each run, in order
want='run1|search path pinned on 30 function(s); 1 already had one; not found: sp_rules
run2|search path pinned on 0 function(s); 31 already had one; not found: sp_rules
run3|search path pinned on 1 function(s); 31 already had one; not found: (none)
run4|search path pinned on 1 function(s); 31 already had one; not found: (none)
undo1|search path reset on 31 function(s)
undo2|search path reset on 0 function(s)
run5|search path pinned on 31 function(s); 1 already had one; not found: (none)'
got=$(awk '/^NOTICE-EXPECT /{t=$2;next} t&&/NOTICE:  search path/{sub(/.*NOTICE:  /,"");print t"|"$0;t=""}' "$OUT/log")
rm -rf "$OUT"
if [ "$got" = "$want" ]; then echo "PASS N1 the NOTICE lines say what each run did"; else
  echo "FAIL N1 the NOTICE lines"; echo "want:"; echo "$want"; echo "got:"; echo "$got"; exit 1; fi
