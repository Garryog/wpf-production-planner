# SQL tests (throwaway local Postgres only)

These check database changes from `SUPABASE_CHANGES.md` on a **throwaway local Postgres** — never on the live Supabase project.

## list-guard.sql — 18 Nov "Empty-save guard" + "restore a list to an old revision"

Run (needs `psql`, `createdb`, `dropdb`; Postgres 13 or newer):

```bash
sudo apt-get install -y postgresql      # once, if Postgres isn't installed
sudo pg_ctlcluster 16 main start        # or: sudo service postgresql start
tests/sql/run-list-guard.sh             # makes a database wpf_listguard_test, runs the checks, drops it again
```

The runner cuts the SQL out of `SUPABASE_CHANGES.md` word for word (the 2 Nov Stage 3 grey box and the four 18 Nov grey boxes in
order: read-only check, guard, restore — minus its "CHANGE THIS LINE" line — and undo), so the test always checks exactly what
Garry will paste.
Run as root it uses the `postgres` user; otherwise your own Postgres login.

What it checks: before the guard an empty save wipes a list (the hole); the guard block run twice leaves ONE function with
6 settings and its grants; old-style 5-setting saves (by name and in order) still work; a save leaving no rows is refused with
`empty save refused: this save would take away all 3 rows of "House 1"` (hint `empty-refused`) and changes nothing; with
`p_empty_ok` it works and the history says so; an already-empty list and a new list are not refused; "stale" still comes first;
the restore makes a new revision equal to Rev N, keeps ticks on unchanged rows, clears ticks on rows whose size changed back,
deletes nothing, and refuses a Rev that was never kept / an unknown list id; the read-only check gives the one expected row
before and after; the Undo box (run twice) puts back the 2 Nov function byte for byte with its grants, empty saves work again, and
the guard can be run again afterwards.

Expected last line: `ALL LIST GUARD CHECKS PASSED`. Three `ERROR:` lines are expected on the way (each announced by an
`-- expected next:` line) — they are the restore refusing on purpose.

## server-backup.sql — 23 Nov "Nightly server backup" (pg_cron)

Run: `tests/sql/run-server-backup.sh` (same needs as above; makes `wpf_serverbackup_test`, runs the checks, drops it again).

The runner cuts the Stage 1 box (which makes `planner_backups`) and the six 23 Nov grey boxes out of `SUPABASE_CHANGES.md` word for
word. Local Postgres has no `pg_cron`, so the one line `create extension if not exists pg_cron;` is swapped for
`pg-cron-stub.sql` (a stand-in with the same `cron.job`, `cron.schedule`, `cron.unschedule` names); the test runs the job's stored
command itself, as one string, the way pg_cron does. The session clock is set to UTC+13 on purpose ("today" must mean the UTC date).

What it checks: the job block run twice gives ONE job at `20 0 * * *` and changes no data; a night's run takes one copy
`nightly · server` whose payload is exactly `{orders, nid, settings}` from the `main` record (settings without `listStore` /
`listStoreAt`, as the app's `bakSettings()`), `orders_count` = jobs in the copy; copies older than 30 days go, newer ones (30 days
minus 1 hour, 29 days, yesterday 23:59:59 UTC) stay; the planner record is not changed; a second run, or an office copy already
taken today, adds nothing; a copy from yesterday 23:59:59 UTC does not count as today; no `main` record / orders missing / not a
list → no copy and **nothing pruned**; json (not jsonb) columns and missing settings work; Garry's look-up boxes run; Undo run twice
leaves no job and keeps every backup; the block can be run again after Undo. Expected last line: `ALL SERVER BACKUP CHECKS PASSED`.

`server-backup-shape.test.js` (in the full suite, no database needed) checks the same shape against `backupNow()`,
`bakSettings()` and `tryDailyBackup()` in index.html, so a change to the app's backup shows up as a failing test.

`run-server-backup-attack.sh` (Tester, 23 Nov) runs `server-backup-attack.sql` on another throwaway database: a broken backup
dated today stops the prune; 00:00:00 UTC today counts as today, 23:59:59.999 yesterday does not; 2,500 jobs with quotes/HTML/€/emoji
copied exactly; orders saved as a text string → no copy, nothing pruned; the job works as a table owner that is not superuser
and has no BYPASSRLS with RLS on (like Supabase's postgres role). Expected last line: `ALL SERVER BACKUP ATTACK CHECKS PASSED`.

## search-path.sql — 30 Nov "fix mutable search path on 31 functions"

Run: `tests/sql/run-search-path.sh` (same needs as above; makes `wpf_searchpath_test`, runs the checks, drops it again).
`node tests/sql/search-path.test.js` (part of `tests/run-all.sh`) checks the SQL text always, and runs the shell runner too when a
local Postgres is running (`pg_isready`), otherwise prints SKIP for that part.

The runner cuts the three 30 Nov grey boxes (fix, check, undo) out of `SUPABASE_CHANGES.md` word for word. What it checks, on
throwaway functions with the 31 names (including two versions of `pm_key`, one that already has its own search path, one name
missing at first, plus a same-named function in another schema and a same-named procedure that must be left alone): the check
lists the right rows before; the fix pins every version, skips the rest, and doesn't fail on the missing name; helper calls work
with a caller path that leaves out `public`; the trigger still runs; run twice changes nothing; a later run picks up a newly
made function; `create or replace` clears the setting and a re-run fixes it; Undo (twice) resets only what the fix added; the fix
works again after Undo even with an empty search path; and each NOTICE line gives the right counts.

Expected last lines: `ALL SEARCH PATH CHECKS PASSED` then `PASS N1 the NOTICE lines say what each run did`.

## run-steps-2026-12.sh — 11 Dec: the three pending steps in Garry's order

Run: `tests/sql/run-steps-2026-12.sh` (same needs as above; makes `wpf_steps_2026_12`, drops it again). Builds a database the way
live is on 11 Dec (Stage 1, Stage 3, Stores dockets, Project details, PM sequence, Merged P-numbers, Old-screen guard 3 Nov then v2 —
boxes cut word for word), then runs `docs/SUPABASE-STEPS-2026-12.md` in order: the 18 Nov guard (check before/after, box sent as ONE
query string, twice), the 23 Nov nightly backup (pg_cron stand-in, job run once), the 30 Nov search-path fix LAST (must say
`pinned on 31 function(s); 0 already had one; not found: (none)`, check box empty, run again changes nothing). Then as anon with a
caller path that leaves out `public`: a new list and a 5-setting edit, an empty save refused, a `p_empty_ok` save with its history
line, a planner save; the nightly job after the pin; the guard's Undo + the fix again pins just that one; the backup Undo keeps
every backup. Expected last line: `ALL 11 DEC STEPS CHECKS PASSED`.
