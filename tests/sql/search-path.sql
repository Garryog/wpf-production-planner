-- Health 30 Nov "fix mutable search path on 31 functions" (SUPABASE_CHANGES.md, 2026-11-30 PENDING block) on a THROWAWAY local
-- Postgres. NEVER run against the live project. Run it with tests/sql/run-search-path.sh, which cuts the three grey boxes
-- (fix, check, undo) out of SUPABASE_CHANGES.md word for word into :dir (fix.sql, check.sql, undo.sql, checkview.sql).
-- Last line when everything passes: ALL SEARCH PATH CHECKS PASSED
\set ON_ERROR_STOP 1
set client_min_messages = notice;
\pset tuples_only on
\pset format unaligned

create function t_ok(n text, c boolean, d text default null) returns void language plpgsql as $$
begin if c is distinct from true then raise exception 'FAIL %  %', n, coalesce(d, ''); end if; raise notice 'PASS %', n; end $$;
-- the settings of one function ('' = none), found by its exact settings
create function t_cfg(sig text) returns text language sql as $$
  select coalesce(array_to_string(proconfig, ';'), '') from pg_proc where oid = sig::regprocedure $$;
create table t_names(name text primary key);
insert into t_names values ('production_planner_bump'),('lists_touch'),('pm_key'),('pm_no_clash'),('lists_switch_on'),
  ('apply_line_changes'),('lists_one_per_wo'),('lists_one_replacement'),('list_attach'),('list_set_done'),('save_list_revision'),
  ('production_planner_keep_switch'),('snags_to_list'),('snag_line_done'),('pspec_rules'),('psi_tbc'),('psi_rules'),('seq_txt'),
  ('seq_key_norm'),('seq_key_odd'),('seq_key_txt'),('seq_key_txtd'),('seq_key_code2'),('seq_key_code'),('seq_floor_key'),
  ('seq_unit_key'),('seq_house_key'),('seq_line_key'),('ps_rules'),('sr_rules'),('sp_rules');
-- how many versions of the 31 (functions only, schema public) carry exactly the setting the block adds
create function t_pinned() returns int language sql as $$
  select count(*)::int from pg_proc f join pg_namespace s on s.oid = f.pronamespace join t_names n on n.name = f.proname
  where s.nspname = 'public' and f.prokind = 'f' and f.proconfig = array['search_path=public, pg_temp'] $$;

-- ---------- throwaway stand-ins with the 31 names (the bodies don't matter, the names and kinds do) ----------
create table production_planner(id text primary key, version bigint not null default 1, updated_at timestamptz);
insert into production_planner values ('main', 1, null);
create function production_planner_bump() returns trigger language plpgsql as $$
begin new.version := old.version + 1; new.updated_at := now(); return new; end $$;
create trigger production_planner_bump before update on production_planner for each row execute function production_planner_bump();
create function lists_touch() returns trigger language plpgsql as $$ begin return new; end $$;
create function pm_key(t text) returns text language sql immutable as $$ select lower(btrim(t)) $$;
create function pm_key(t text, n int) returns text language sql immutable as $$ select lower(btrim(t)) || n $$;  -- a 2nd version
create function pm_no_clash() returns trigger language plpgsql as $$ begin return new; end $$;
create function lists_switch_on() returns void language plpgsql as $$ begin end $$;
create function apply_line_changes(p_changes jsonb, p_by text) returns jsonb language plpgsql as $$ begin return '[]'; end $$;
create function lists_one_per_wo(p_wos text[], p_skip text[]) returns void language plpgsql as $$ begin end $$;
create function lists_one_replacement(p_old text, p_wo text) returns void language plpgsql as $$ begin end $$;
create function list_attach(p_list text, p_wo text, p_on boolean, p_by text, p_cid text default null, p_one boolean default false)
  returns jsonb language plpgsql as $$ begin return '{}'; end $$;
create function list_set_done(p_list text, p_mode text, p_on boolean, p_by text, p_why text default null, p_cid text default null)
  returns jsonb language plpgsql as $$ begin return '{}'; end $$;
-- the 18 Nov 6-setting version (the 16 Nov block named the 5-setting one, which would then not exist)
create function save_list_revision(p_list jsonb, p_lines jsonb, p_expect int, p_by text, p_reason text, p_empty_ok boolean default false)
  returns jsonb language plpgsql as $$ begin return '{}'; end $$;
create function production_planner_keep_switch() returns trigger language plpgsql as $$ begin return new; end $$;
create function snags_to_list(p_ids text[], p_deliver_by date, p_by text) returns jsonb language plpgsql as $$ begin return '[]'; end $$;
create function snag_line_done() returns trigger language plpgsql as $$ begin return new; end $$;
create function pspec_rules() returns trigger language plpgsql as $$ begin return new; end $$;
create function psi_tbc(v text) returns boolean language sql immutable as $$ select upper(btrim(v)) = 'TBC' $$;
create function psi_rules() returns trigger language plpgsql as $$ begin return new; end $$;
-- seq_txt already has its OWN search path: the block must leave it alone, and so must the Undo
create function seq_txt(v text) returns text language sql immutable set search_path = public as $$ select nullif(btrim(v), '') $$;
create function seq_key_norm(s text) returns text language sql immutable as $$ select coalesce(s, '') $$;
create function seq_key_odd(s text) returns boolean language sql immutable as $$ select seq_key_norm(s) ~ '[^\x01-\x7F]' $$;
create function seq_key_txt(s text) returns text language sql immutable as $$ select upper(btrim(seq_key_norm(s))) $$;
create function seq_key_txtd(s text) returns text language sql immutable as $$ select upper(seq_key_norm(s)) $$;
create function seq_key_code2(x text) returns text language sql immutable as $$ select replace(x, ' ', '-') $$;
-- calls other functions of ours by their bare names: proves the pinned path is what they use
create function seq_key_code(t text) returns text language sql immutable as $$ select seq_key_code2(seq_key_txt(t)) $$;
create function seq_floor_key(s text) returns text language plpgsql immutable as $$ begin return seq_key_txt(s); end $$;
create function seq_unit_key(s text) returns text language plpgsql immutable as $$ begin return seq_key_txtd(s); end $$;
create function seq_house_key(f text, u text) returns text language sql immutable as $$ select seq_floor_key(f) || '|' || seq_unit_key(u) $$;
create function seq_line_key(f text, u text, p text, n text) returns text language sql immutable as $$ select seq_house_key(f, u) || p || n $$;
create function ps_rules() returns trigger language plpgsql as $$ begin return new; end $$;
create function sr_rules() returns trigger language plpgsql as $$ begin return new; end $$;
-- sp_rules is NOT made yet: the block must not fail on a missing name
-- things with the same names that must NOT be touched: another schema, and a procedure (not a function)
create schema other;
create function other.pm_key(t text) returns text language sql immutable as $$ select t $$;
create procedure psi_tbc(a int, b int) language plpgsql as $$ begin end $$;

-- BEFORE: with a search path that leaves out public, seq_key_code can't find seq_key_code2 (the loophole the advisor means)
do $$ declare ok boolean := false; begin
  set local search_path = other;
  begin perform public.seq_key_code('a b'); exception when undefined_function then ok := true; end;
  perform public.t_ok('0 before the fix: a function looks its helpers up wherever the caller says (no pinned path)', ok);
end $$;

-- ---------- the check box word for word, and as a view to count its rows ----------
\set f :dir '/check.sql'
\i :f
\set f :dir '/checkview.sql'
\i :f
select t_ok('C1 check before the fix: 30 rows (29 names + the 2nd pm_key; seq_txt already has a path; sp_rules missing)',
  (select count(*) = 30 from t_check), (select count(*)::text from t_check));

-- ---------- the fix box, run 1 ----------
\echo NOTICE-EXPECT run1
\set f :dir '/fix.sql'
\i :f
select t_ok('F1 all 30 versions now have search_path = public, pg_temp (both pm_key versions, the 6-setting save_list_revision)',
  t_pinned() = 30 and t_cfg('public.pm_key(text)') = 'search_path=public, pg_temp' and t_cfg('public.pm_key(text,int)') = 'search_path=public, pg_temp'
  and t_cfg('public.save_list_revision(jsonb,jsonb,int,text,text,boolean)') = 'search_path=public, pg_temp', t_pinned()::text);
select t_ok('F2 seq_txt (already had its own path) is left alone', t_cfg('public.seq_txt(text)') = 'search_path=public');
select t_ok('F3 the same name in another schema is not touched', t_cfg('other.pm_key(text)') = '');
select t_ok('F4 a procedure with the same name is not touched',
  (select proconfig is null from pg_proc where proname = 'psi_tbc' and prokind = 'p'));
select t_ok('F5 the check box now gives no rows', (select count(*) = 0 from t_check));
select t_ok('F6 nothing else in public got a search path', (select count(*) = 0 from pg_proc f join pg_namespace s on s.oid = f.pronamespace
  where s.nspname = 'public' and f.proconfig is not null and f.proname not in (select name from t_names)));
do $$ begin
  set local search_path = other;
  perform public.t_ok('F7 after the fix: seq_key_code finds its helpers even when the caller''s path leaves out public',
    public.seq_key_code('a b') = 'A-B' and public.seq_line_key('1', 'u', 'p', 'n') = '1|Upn');
end $$;
update production_planner set id = id where id = 'main';
select t_ok('F8 the pinned trigger still runs (version bumped)', (select version = 2 and updated_at is not null from production_planner));

-- ---------- run 2: nothing to do ----------
create table t_before as select oid, proconfig from pg_proc;
\echo NOTICE-EXPECT run2
\set f :dir '/fix.sql'
\i :f
select t_ok('R1 run twice: nothing changes', not exists (select 1 from pg_proc p join t_before b using (oid) where p.proconfig is distinct from b.proconfig)
  and (select count(*) from pg_proc) = (select count(*) from t_before));

-- ---------- sp_rules is made later (a pending block run afterwards): running again picks it up ----------
create function sp_rules() returns trigger language plpgsql as $$ begin return new; end $$;
\echo NOTICE-EXPECT run3
\set f :dir '/fix.sql'
\i :f
select t_ok('R2 a function made after the first run is pinned on the next run', t_cfg('public.sp_rules()') = 'search_path=public, pg_temp' and t_pinned() = 31);

-- ---------- a later "create or replace" drops the setting (why the section says: run it again afterwards) ----------
create or replace function pm_key(t text) returns text language sql immutable as $$ select lower(btrim(t)) $$;
select t_ok('R3 create or replace without a SET clause clears the search path (as the section warns)',
  t_cfg('public.pm_key(text)') = '' and (select count(*) = 1 from t_check));
\echo NOTICE-EXPECT run4
\set f :dir '/fix.sql'
\i :f
select t_ok('R4 running the block again fixes just that one', t_pinned() = 31 and (select count(*) = 0 from t_check));

-- ---------- the Undo box, twice ----------
\echo NOTICE-EXPECT undo1
\set f :dir '/undo.sql'
\i :f
select t_ok('U1 undo: none of the 31 has the pinned path any more', t_pinned() = 0);
select t_ok('U2 undo leaves seq_txt''s own path, the other schema and the procedure alone',
  t_cfg('public.seq_txt(text)') = 'search_path=public' and t_cfg('other.pm_key(text)') = ''
  and (select proconfig is null from pg_proc where proname = 'psi_tbc' and prokind = 'p'));
select t_ok('U3 after undo the check lists 31 rows again (32 versions minus seq_txt)', (select count(*) = 31 from t_check), (select count(*)::text from t_check));
\echo NOTICE-EXPECT undo2
\set f :dir '/undo.sql'
\i :f
select t_ok('U4 undo run twice: no error, same state', t_pinned() = 0 and (select count(*) = 31 from t_check));

-- ---------- the fix can be run again after the undo, even with an empty search path ----------
set search_path = '';
\echo NOTICE-EXPECT run5
\set f :dir '/fix.sql'
\i :f
reset search_path;
select t_ok('A1 fix after undo, run with an empty search path (names come out schema-qualified): all 31 pinned again',
  t_pinned() = 31 and (select count(*) = 0 from t_check));

\echo ALL SEARCH PATH CHECKS PASSED
