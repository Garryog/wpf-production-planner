# Planner health log

Weekly read-only check of the live planner (main branch + Supabase project WPF-Tracker). Newest entry at the top.

## Mon 21 Dec 2026 — AMBER

(From this week: no customer names, values or PIN details in this log, because the repo is public. See Security.)

**Live?** Yes. Live record version 663 (613 last week), **1,204 jobs** (1,196). Last save Thu 17 Dec 11:42 UTC, by Johnny Glynn. Merged to main this week: #26, #29–#35, #37 and #38 (Saw/Stores van-or-sent, sequence number everywhere, Clear All removed, Supabase guide, shipped follow-ups, PM upload, shipped lists off, set step on the sequence page, sequence moves). #38 was merged Sun 20 Dec and nobody has made a change since, so it has had no real use yet. The published page itself could not be opened from here (blocked); this check read main and the database.

**1. Data safety: OK**
- Compared every backup 11 → 14 → 15 → 16 → 17 → 18 Dec, and the last against live: no jobs gone, no due dates blanked, no notes lost, no hours changed, no step went backwards, no duplicate WO numbers.
- Delivery bookings and ticks did come off 32 jobs on 15–16 Dec. All of it lines up with Garry's three Close weeks (Wk 47, 49, 50); each took a backup first and filed the week under Past weeks. Not a fault.
- 62 jobs were set to shipped / installed by hand: 57 by Garry, 5 by Johnny Glynn. 32 marked "installation complete" by Garry.
- 16 Dec PM upload (first use of #34, by Garry): 8 new jobs, WO-2779-27 to -34, backup taken first. **WO-2779-27 and -28 have a delivery date (7 Jan) before their due dates (12 and 14 Jan).**
- Server logs 14–21 Dec: no failed or refused saves; only the daily bare 401 probe. Postgres logs searched for errors on 14–18 and 20–21 Dec: none.

**2. Backups: AMBER**
- Backups on 14, 15 (three), 16 (three), 17 and 18 Dec. **None on Sat 19, Sun 20 or Mon 21 Dec (so far).**
- The newest (18 Dec 00:00, 1,204 jobs) reads back and matches the live jobs and settings exactly, so nothing is unprotected today.
- **New finding:** a planner screen WAS open all weekend (it checked in about every 2 minutes) but never tried to take a backup. Only a screen in the Office view takes the daily copy, so the open one was most likely in another view or at the PIN screen. "Leave a PC on" is therefore not enough.
- Nightly server backup: approved 11 Dec, guide merged 14 Dec, **still not run** (pg_cron is off, the empty-save guard is not in). With the Christmas break there may be no copy for two weeks.

**3. Supabase health: OK**
- Healthy, database 57 MB (51 MB last week).
- Security advisor unchanged: 31 functions with a mutable search path (step 3 of the guide), 16 SECURITY DEFINER functions anyone can call. Performance: info notices only.
- Slowest app query in the statistics is the quotes/tender app's save (up to 9 s), not the planner.

**4. Usage: AMBER**
- Very quiet on lists: 0 new lists, 1 line cut and 1 list marked saw-done (both Garry). Saw and stores recorded nothing (stores had started last week).
- Lists: 298 live. Of 290 jobs at steps 4–6: 67 have a list, 135 "no list needed", **88 have neither, 79 of them planned for this week or earlier** (94 / 82 last week).
- **Not built and past their due date: 294** (229 last week). Assembled or palleted but not shipped: 267 (296 last week), 212 of them past their delivery date. Either real lateness or steps not kept up to date.
- Christmas: weeks of 21 and 28 Dec are capped at 1 hour, but 9 jobs (57 h) are still planned in this week. Week of 4 Jan has 421 h planned against 350.
- John Cheevers' 27 Nov date request (WO-2794-1/-2/-3) still open, 4th week. Holds: 1 Cienapps hold; the two old October examples.

**5. Security: AMBER**
- PINs: unchanged from last week; details sent to Garry directly.
- No secret keys, emails or phone numbers in this week's changes.
- **The repo is public.** Customer names appear in some docs and tests on main, and this log's older entries hold customer names, some job values and PIN remarks. Earlier checks only looked for keys, emails and phones and missed this. Editing the files would not remove them from the history.

**Last week's items**
- Done: Clear All removed (#31), Supabase guide merged (#32).
- Not done: running the guide; due dates for WO-2884-1/-2/-3; WO-BI-2857-5 still has no step; WO-E-2737-9/-10 possible double entry; John's request. TRAINING jobs: all 6 still in the data, 5 now shipped or finished, WO-2862-1 still on the board.

**Fixes this week:** none built. No new code fault showed up in live data. The full audit (branch `audit/2026-12-21-full`) lists 5 open or part-open High items and about 20 Medium; those need Garry's order of work, so they were not started here. The test suite was not run (no code changed).

**For Garry**
1. Before the break: run the three steps in `docs/SUPABASE-STEPS-2026-12.md` (step 2 is the backup).
2. Dates: WO-2884-1/-2/-3 (no due date), WO-2779-27/-28 (delivery before due).
3. Move the 9 jobs out of Christmas week.
4. Decide on the audit's suggested order, and on the public repo.
5. Still open: WO-BI-2857-5, WO-E-2737-9/-10, WO-2862-1, John's request.

## Mon 14 Dec 2026 — AMBER

**Live?** Yes. Live record version 613 (490 last week), **1,196 jobs** (1,011). Last save Thu 10 Dec 17:06 UTC, by Garry. Nobody saved Fri–Sun. Releases this week: #27 and #28 (shipped jobs never on Deliveries / never back on the board, delivered tick on Export Changes, import flags a job with no Cienapps step, step-follow fixes), all on 10 Dec.

**1. Data safety: OK**
- Compared every backup 4 → 7 → 8 → 9 → 10 → 11 Dec, each against the next: no jobs gone, no due dates or planned weeks blanked, no notes shortened, no hand-set hours changed, no step went backwards, no delivery / "no list needed" / site-ready / delivered / due-hold ticks lost. Settings (PINs, holds, staff, week caps) unchanged.
- No duplicate WO numbers. Server logs 7–14 Dec: no failed or refused saves, no Postgres errors; only the daily bare 401 probe (plus 2 storage 400s on 7 Dec from the tender app's file bucket, not the planner).
- 10 Dec Cienapps import (10:33–10:53): **185 new jobs** (Conack St Colmans CNU 86, Clancy Beacon Hospital 39, Elliotts Aderrig 4 57, Quadrant Wallbury 3), 61 import changes, no step moved back. The 10 Dec daily backup was taken 20 min before it, so it is covered.
- **New: WO-2884-1, -2, -3** (Quadrant Wallbury NUIG, bedrooms, €9,175) came in with **no due date** (delivery date 25 Jan). They won't sit in the right week on the board until a date is set.
- Still open from last week: WO-BI-2857-5 still has no step; WO-E-2737-9 / -10 (possible double entry) both still there, now at step 5; 6 TRAINING CIENAPPS jobs still on the board.
- Editors this week: only Garry (171 changes, 119 jobs) and the import (61). John Cheevers and Johnny Glynn made no planner edits.

**2. Backups: AMBER (unchanged)**
- Daily backups for 7, 8, 9, 10 and 11 Dec. **None for Sat 12, Sun 13 or Mon 14 Dec (so far)**. Four of the five were taken by screens with no name ("? [office]") or by Garry.
- The newest (11 Dec 10:05, 1,196 jobs) reads back fine and matches live exactly (orders and settings). Nothing has changed since, so nothing is unprotected right now.
- Nightly server backup: **approved by Garry on 11 Dec but not run yet** — pg_cron is not switched on and the 18 Nov empty-save guard is not in the database either. Step-by-step is on `health/2026-12-11-supabase-steps` (merges cleanly).

**3. Supabase health: OK**
- Pro plan, healthy, database 51 MB (52 MB last week).
- Security advisor: unchanged — 31 functions with a mutable search path (fix is step 3 of the 11 Dec step-by-step), 16 SECURITY DEFINER functions anyone can call (by design until sign-in).
- Performance advisor: info notices only.

**4. Usage: AMBER (slightly better)**
- **First floor use of Saw/Stores:** "Stores" marked 3 lines got out and put 3 lists on the fit queue on Wed 9 Dec (11:45). Everything else was Garry: 146 lines cut, 21 lists sent to saw, 20 lists saw-done, 18 lines got out. The saw itself still recorded nothing (4th week).
- Lists: 298 live (252), 46 made this week + 11 templates, all by Garry.
- Of the 322 jobs at steps 4–6: 75 have a list, 153 "no list needed", **94 have neither — 82 of them planned for this week or earlier** (97 / 91 last week).
- **John Cheevers' 27 Nov date request for WO-2794-1/-2/-3 is still open** (3rd week). Jobs are at step 7.
- Holds: only the two old October examples. 1 job on a Cienapps hold. PM sequence: Garry 116 events, nobody else.
- Stores dockets: still only the 1 test.

**5. Security: AMBER (unchanged)**
- Drawing office and Pre-production PINs still never set (defaults). Other PINs changed.
- Repo: no secret keys, emails or phone numbers in main or this week's changes.

**Last week's items**
- Nightly backup approved (11 Dec) — SQL not yet run. Clear All: Garry decided 7 Dec to remove it, but that branch was never merged and had gone into conflict.
- WO-BI-2857-5, WO-E-2737-9/-10, TRAINING jobs, John's request: all unchanged.

**Fix ready this week**
- `health/2026-12-14-remove-clear-all-refresh` — Garry's 7 Dec "remove Clear All Orders", refreshed onto today's main. App change = 11 lines taken out (the button and its handler), nothing else. Full suite: 11,315 pass / 237 fail, all also failing on main (one stale main test re-pointed). Tester: no Blocker/Critical, new role/width check 103/103. Manager: **GO**. Replaces `health/2026-12-07-remove-clear-all` and all `…clear-all-guard…` branches (delete after merging). No Supabase SQL needed.

**Test-suite housekeeping (Manager, not blocking)**
- About 4 test files fail on main since PR #28 because their "allowed differences" went stale (h5-knockon 3 checks, attack2-basics 1, attack1-filter check 11, attack6-release E2) and are not on ACCEPTED-FAILURES. To re-point next week. s10b's page-error check reads the wrong list (s10c covers it).

**For Garry**
1. Run the 11 Dec Supabase step-by-step (guard, then switch on pg_cron + nightly backup, then search path). Until then, open the planner each morning.
2. Merge `health/2026-12-14-remove-clear-all-refresh`, check the live board in incognito, delete the old clear-all branches.
3. Set due dates for WO-2884-1/-2/-3 (Quadrant) in Cienapps.
4. Still open: WO-BI-2857-5 step, WO-E-2737-9/-10 double entry, 6 TRAINING jobs, close John's WO-2794 request.
5. Saw: 4 weeks and still not recording its own cuts; stores has started.

## Mon 7 Dec 2026 — AMBER

**Live?** Yes. Live record version 490 (333 last week), **1,011 jobs** (912 last week). Last save Fri 4 Dec 16:23 UTC, by Garry. Nobody saved over the weekend. Releases this week: #24 import drawing-stage "None" fix and #25 Deliveries one-line rows + 📦 Shipped from Deliveries (3–4 Dec).

**1. Data safety: OK**
- I compared every backup from 27 Nov to 4 Dec, each against the next, and the last against live. Nothing went backwards: no due dates or planned weeks blanked, no notes shortened, no hand-set hours changed, no delivery / delivered / site-ready / "no list needed" ticks lost, no jobs gone.
- Only step back: WO-2661-41 (Cienapps took it off hold, already noted last week).
- No duplicate WO numbers. Server logs 30 Nov – 7 Dec: no failed or refused saves, no Postgres errors; only the usual daily 18:00 bare 401 probe.
- 3 Dec Cienapps import: 95 new jobs (916 → 1,011), 119 import changes. A daily backup was taken 2 minutes before it (10:56), so it is covered.
- **New this week, to check in Cienapps:**
  - **WO-BI-2857-5** (Elliotts Emmet Road, robes BA1.0101, €1,170, due 4 Dec) came in with **no step at all** — Cienapps sent it blank. Its 10 sister jobs are at step 7. It may not show where expected on the board.
  - **WO-E-2737-9 and WO-E-2737-10** (JJ Rhatigan Crown Square, "CROWN EXTRA OVERS", units 86-109, €3,024 each) are identical apart from the number. Possible double entry — if so, the hours are counted twice.
  - **TRAINING CIENAPPS test jobs: now 6 on the live board** (2 last week): WO-2862-1, WO-2853-1, WO-2853-2, WO-2812-3, WO-2806-1, WO-2806-2.
- Editors this week: Garry 129 changes (86 jobs), the import 119, John Cheevers 26 (made P-1001…P-1004 for Fitzgibbon St Caimins on 30 Nov), Johnny Glynn 26.

**2. Backups: AMBER (same as last week)**
- Backups exist for 30 Nov, 1, 2, 3 and 4 Dec. **None for Sat 5, Sun 6 or Mon 7 Dec (so far)** — the daily copy only runs when someone opens the planner.
- The newest (4 Dec 00:00, 1,011 jobs) reads back fine and matches live, except **17 jobs Garry changed on 4 Dec, which are in no backup yet**.
- 3 Dec's backup was taken by an unnamed "? [office]" screen.
- The fix (nightly server backup, `health/2026-11-23-server-backup`) is still waiting — 2 weeks now. It still merges cleanly with main.

**3. Supabase health: OK**
- Pro plan, healthy, database 52 MB (50 MB last week).
- Security advisor: unchanged — 31 functions with a mutable search path (fix ready on `health/2026-11-30-function-search-path`), 16 SECURITY DEFINER functions anyone can call (by design until sign-in).
- Performance advisor: info notices only. Storage: list-photos bucket public but empty; tender-files private.

**4. Usage: AMBER**
- **Saw / stores: still only Garry.** 20 lines marked cut and 2 lists marked saw-done this week, all by Garry. No saw or stores user recorded anything. 0 releases to stores; stores dockets still unused (1 test). Third week in a row.
- Lists: 252 live (163 last week), 89 made this week (Garry 78, John Cheevers 11).
- Of the 298 jobs at steps 4–6: 61 have a list, 140 "no list needed", **97 have neither — 91 of them are planned for this week or earlier** (103 last week).
- **John Cheevers' date request for WO-2794-1/-2/-3 (asked 27 Nov) is still open and has never been opened.** The jobs are now at step 7 (due 2 Dec), so it is out of date — it just needs closing. Note: their delivery date still shows 30 Oct, before their due date.
- PM sequence: quiet — Garry added 14 lines; John asked and withdrew 2 moves.
- Holds: only the two old October examples.

**5. Security: AMBER (unchanged)**
- Drawing office PIN and Pre-production PIN are still the defaults (never set). Production PIN still an easy number.
- Repo: no secret keys, emails or phone numbers on main.

**Last week's items**
- None of the three fix branches merged. Server backup and search-path still merge cleanly.
- `health/2026-11-30-clear-all-guard-refresh` now has a **merge conflict** (only in docs/ACCEPTED-FAILURES.md; the app code still merges). Not refreshed a fourth time — per the Manager's note, Garry should decide: merge (conflict takes minutes) or drop.
- TRAINING jobs grew from 2 to 6. John's date request still open. PINs unchanged (Drawing PIN is Garry's choice).

**Fixes this week:** none new. Today's problems are data checks in Cienapps and decisions, not code bugs.

**Idea for later (not built):** the import could flag a new job that arrives with no Cienapps step, so it's spotted in the preview instead of slipping onto the board.

**For Garry**
1. Approve the nightly server backup (top fix, 2 weeks waiting). Until then, open the planner each morning.
2. Check in Cienapps: WO-BI-2857-5 (blank step) and WO-E-2737-9 / -10 (look like a double entry).
3. Remove the 6 TRAINING CIENAPPS jobs, or tell the office to stop using live Cienapps for training.
4. Close John's stale request for WO-2794 and fix their 30 Oct delivery date.
5. Clear All guard: merge or drop.
6. Saw/stores: 3 weeks with nobody on the floor using it — talk to the saw and stores.

## Mon 30 Nov 2026 — AMBER

**Live?** Yes. Live record version 333 (237 last week), **912 jobs** (661 last week). Last save Fri 27 Nov 16:13 UTC, by John Cheevers. Three releases went live this week: #18 Project details / PM sequence (Job B), #19 safety copy in the big store, Job Cut auto-tick and "every job without a list", and #20 coded work order fold (WO-BI- / PF- / E-), on 27 Nov.

**1. Data safety: OK**
- I compared every backup from 19 Nov, each against the next, and the last against live:
  - No due dates were blanked and no notes were lost or shortened.
  - No hand-set hours were overwritten, and no delivery, delivered or site-ready ticks were removed.
  - There are no duplicate WO numbers, and no coded job sits beside its main job.
- 6 jobs "disappeared" between 26 and 27 Nov. They were Garry's renames on 26 Nov: WO-2542-18…22 became WO-BI-2542-18…22, and WO-BI-2542-17 became WO-2542-17. Nothing was lost.
- 1 "no list needed" was undone, by Garry, on WO-BI-2542-19.
- 1 step went back: Cienapps took WO-2661-41 off hold (step 12 to step 3), with its due date moved to 28 Dec. This is correct by design.
- **27 Nov Cienapps import (John Cheevers):**
  - It added 256 jobs and moved 67 to Shipped.
  - **The 12 Elliotts Aderrig 4 jobs (WO-2762-7…12, WO-2764-7…12) flagged missing on 16 Nov are back.**
  - 99 new jobs arrived already at step 7 (Elliotts Emmet Road, OCC Ballyburke).
  - **2 "TRAINING CIENAPPS" test jobs are now on the live board:** WO-2862-1 and WO-2853-1.
- Server logs for all 7 days: no failed or refused saves, no "out of date" refusals, no Postgres errors. The only error is the usual 18:00 bare 401 probe once a day.
- Editors this week: the import (578 changes), Garry (48), John Cheevers (34), Johnny Glynn (17). On the PM sequence screens: Linas 250, John Cheevers 214, Garry 82, Alan O Grady 78.

**2. Backups: AMBER (worse than last week)**
- There are backups for 24, 25, 26 and 27 Nov (one daily, plus "before import" at 15:56).
- **There are none for Mon 23, Sat 28, Sun 29 or Mon 30 Nov (so far).**
- **The 27 Nov import (256 new jobs, 67 shipped) and John's edits up to 16:13 are in no backup.** The newest backup holds 656 jobs; live has 912.
- The newest backup reads back fine and matches live for every job it holds.
- The fix (nightly server backup, `health/2026-11-23-server-backup`) is still waiting. It still merges cleanly.

**3. Supabase health: OK**
- Pro plan, healthy. The database is 50 MB (49 MB last week).
- The security advisor shows more than last week, because the PM sequence release added functions:
  - 31 functions with a mutable search path (14 last week).
  - 16 SECURITY DEFINER functions anyone can call (4 last week): the docket, list and sequence functions. These are by design until the sign-in stage.
- Performance advisor: info notices only (7 unindexed foreign keys, 7 unused indexes). The data is small, so no action is needed.

**4. Usage: AMBER**
- **Saw soft release:** 65 lines were marked cut this week, but **all 65 by Garry**, plus 5 "send to saw", all by Garry. There were no events from a saw or stores user. 0 lines were released to stores, and stores dockets are still unused (1 test).
- PMs are now using the project sequence screens (Linas, John Cheevers, Alan O Grady).
- Lists: 163 live (138 last week), 25 new this week, 53 templates.
- Of the 263 jobs at steps 4–6:
  - 39 have a list.
  - 121 are marked "no list needed".
  - **103 have neither** (about 73 last week; the import added more).
- **1 open date-change request:** John Cheevers asked on 27 Nov to bring WO-2794-1/-2/-3 forward to due **30 Nov (today)** and deliver on 3 Dec. Nobody has seen or decided it.
- Holds: still only the two old October examples (L201, L203). 1 job is on a Cienapps hold.

**5. Security: AMBER**
- **The Drawing office PIN is still the default**, which is Garry's choice for now.
- **New this week:** the **Pre-production PIN has never been set either**, so it is still the default. It has existed since 12 Nov; last week's check missed it.
- The Production PIN has been changed, but to an easy-to-guess number.
- The repo has no secret keys, emails or phone numbers. It holds only the publishable key and GRANT lines.

**Last week's items**
- None of the server-backup, Clear All guard or search-path branches has been merged yet.
- The 4 Kilmurry/Elliotts step 7 vs 8 jobs were not re-checked.

**Fixes ready (not on main)**
- `health/2026-11-23-server-backup`: unchanged and still the top fix. It merges cleanly. Manager: GO WITH CONDITIONS.
- `health/2026-11-30-clear-all-guard-refresh` (replaces the 16 and 23 Nov ones):
  - It merges today's main with no conflicts and no code changes.
  - Full suite: the same 235 failures as main.
  - Tester added round 3 (39/42), and the 3 known failures are listed in ACCEPTED-FAILURES as pending Garry:
    - Medium, already on live: one job edited on another screen can come back after Clear All.
    - Low: an Admin PIN hand-stored as a number never matches.
  - Manager: GO WITH CONDITIONS (Garry accepts the 3 failures). Before any Clear All, close or refresh the other screens.
- `health/2026-11-30-function-search-path` (replaces the 16 Nov one):
  - It is one re-runnable SQL block covering all 31 functions, with check and undo boxes. **Run it LAST**, after the other pending SQL.
  - It also closes a grey box left open since 18 Nov, which was hiding the "Merged P-numbers" section of SUPABASE_CHANGES.md on GitHub.
  - Tests: real-Postgres runs 18/18 and 20/20, all text checks pass.
  - Side effect: PM sequence uploads take about 2× as long (1,000 lines in about 2 s). Results are the same.
  - Manager: GO.

**Process notes (Manager)**
- This is the third week the Clear All guard has been refreshed without being merged. Merge it or drop it.
- Once Garry agrees, delete the replaced branches: health/2026-11-16-clear-all-guard, health/2026-11-23-clear-all-guard-refresh and health/2026-11-16-function-search-path.

**For Garry**
1. **Today:** take a backup by hand (Settings → Backup, plus download a copy), and check it shows about 912 jobs. Then approve the nightly server backup.
2. Decide on John's request for WO-2794-1/-2/-3 (due today).
3. Remove or ignore the 2 TRAINING CIENAPPS jobs.
4. Set the Pre-production PIN and change the Production PIN to something less obvious.
5. Merge the Clear All refresh (accepting the 3 listed failures), then tell the office.
6. Merge the search-path doc, and run its SQL last.
7. Saw/Stores: the saw isn't recording its own cuts yet; Garry is doing it. Find out why.

## Mon 23 Nov 2026 — AMBER

**Live?** Yes. Live record version 237, 661 jobs (616 last week). Last save Fri 20 Nov 09:13 UTC, by Garry. Five releases went live this week (#11–#15: board width, list fixes, quicker sync, green strip / step badge, Deliveries). The old-screen guard is on in the database.

**1. Data safety: OK**
- I compared every backup from 16 Nov to the live record, each one against the next:
  - No due dates were blanked and no notes were lost or shortened.
  - No hand-set hours changed, no board steps went backwards, and no delivery ticks were removed.
  - No duplicate WO numbers.
  - 45 jobs were added and none went missing.
- The server logs show no failed saves (no 4xx/5xx on the planner, apart from the usual one bare 401 probe a day) and no Postgres errors. No screen was refused as "out of date".
- 18 Nov Cienapps import (before it, a backup "moving 27 work orders to Shipped"): 204 due dates were updated from Cienapps. None of them were jobs whose date had been held or set by hand.
- **4 jobs where Cienapps is behind the board.** Cienapps says 7 (Assembly complete) and the board says 8 (Palleted). The board kept 8, which is correct by design. The jobs are WO-2765-12, -13 and -15 (Kilmurry Lodge Hotel) and WO-2726-4 (Elliotts Aderrig 4). Their Cienapps delivery dates (30 Oct / 6 Nov) are already past.
- Editors this week: Garry (313 changes), Johnny Glynn (20, on 19 Nov), plus the import. The 19 and 20 Nov daily backups were taken by an office screen with no name picked ("? [office]").

**2. Backups: AMBER**
- Backups exist for 16, 17, 18 (two), 19 and 20 Nov. **There were none on Sat 21 or Sun 22 Nov**, because no office screen was open; last week Garry's PC stayed on over the weekend. Nothing was lost, because nothing changed after Fri 09:13. But the three saves between 08:50 and 09:13 on Friday are not in any backup yet.
- The newest backup (20 Nov, 661 jobs) reads back fine and matches the live jobs.
- Backup size roughly doubled on 19 Nov (350 KB to 640–670 KB). The 18 Nov import added about 800 history lines. Still tiny.

**3. Supabase health: OK**
- Pro plan, healthy. The database is 49 MB (40 MB last week); 27 MB of that is still the empty cp_tracker table.
- Security advisor: the same as last week (14 functions with a mutable search path, and 4 docket/list functions anyone can call). The fix for the first is still pending on health/2026-11-16-function-search-path.
- Performance advisor: info notices only.

**4. Usage: AMBER (same picture as last week)**
- Garry made 160 cutting lists this week, so there are 138 live lists across 8 projects, plus 53 templates.
- The Saw and Stores screens still aren't used:
  - 0 lines cut and 0 lists marked saw-done this week.
  - 1 line got out (17 Nov).
  - Only 1 list has ever been sent.
  - All 9 list events were made by Garry.
- Most lists are on jobs at steps 7–9, which are already assembled or later.
- Of the 250 jobs at steps 4–6 (ready for or in production):
  - 32 have a list.
  - 145 are marked "no list needed".
  - About 73 have neither.
- Holds: only the two old October example holds (L201, L203) are still open. There are 0 stores dockets in use (1 test).

**5. Security: AMBER**
- **The Drawing office PIN is still the default 8888.** It was flagged last week. All other PINs have been changed.
- The repo has no secret keys, emails or phone numbers. The publishable key is in the repo, as expected.
- Anyone with the public key can still read the plan data and PINs. This stays until the sign-in stage.

**Last week's items**
- clear-all-guard and function-search-path are still not merged.
- The 21 missing jobs and the Drawing office PIN: there is no sign either was done.

**Fixes ready (not on main)**
- `health/2026-11-23-server-backup` (docs and tests only) adds a pending "Nightly server backup (pg_cron)" step to SUPABASE_CHANGES.md:
  - The database copies the planner itself at 00:20 UTC each night, so no screen needs to be open.
  - It only prunes copies older than 30 days, and only when today's copy is good.
  - It comes with an undo step.
  - Tests: SQL checks on a throwaway database, including 12 deliberate breakages, all caught after the Tester added a check. The full suite shows nothing new.
  - Manager: GO WITH CONDITIONS. The condition (a line explaining Supabase's "destructive" warning) is done.
  - Real pg_cron could not be tested here. The real proof is a "nightly · server" row the morning after Garry runs it.
- `health/2026-11-23-clear-all-guard-refresh` is last week's Clear All guard brought up to date with main:
  - It was 107 commits behind. The merge had no conflicts.
  - The Tester's Low is fixed: the board is checked again after the name and after the PIN.
  - Tests: 56/56 targeted. The full suite shows nothing new.
  - Manager: GO. It replaces health/2026-11-16-clear-all-guard.

**Test-suite housekeeping**
- stage1 t4 (2,500 jobs in under 10 s) now fails every time on the test machine, on main too. It's only timing; no data is lost.
- The ACCEPTED-FAILURES wording ("occasional") needs updating, and Garry needs to re-accept it.

**Later idea (Architect)**
- Don't prune old backups when today's copy has 0 jobs and the previous one had jobs.
- This protects against a wrongly emptied board being copied for 30 days.

**For Garry**
1. Approve the nightly backup: merge A, run boxes 1–4, then check box 4 the next morning.
2. Merge the Clear All refresh and tell the office it needs the Admin PIN.
3. Set the Drawing office PIN.
4. Check the 4 Kilmurry/Elliotts jobs in Cienapps (step 7 vs 8).
5. Decide on Saw/Stores use.

**Garry's reply (23 Nov):** Drawing office PIN left as it is for now (his decision). Soft release of the Saw screen planned for this week, so next check should look at how the saw is using it.

## Mon 16 Nov 2026 — AMBER (first check; no earlier week to compare)

**Live?** Yes. The new saving system (version / updated_by / updated_at, backups table, cutting-list tables) has been live since 10 Nov. Live record: version 54, 616 jobs, last save Fri 13 Nov 15:41 by Garry.

**1. Data safety**
- No job's data went backwards since Fri 13 Nov (compared with the 13 Nov backup): no due dates blanked, no notes lost, no hours changed, no steps undone, no delivery ticks removed. No duplicate WO numbers.
- 12 Nov "Clear all orders" (fresh start, then a new Cienapps import): 243 jobs went, 209 came in. The backup recorded the person as "? [office]", so nobody was named, and any Office-PIN user could do it.
- **21 jobs were on the board before the clear and did not come back with the new import.** Check these in Cienapps (cancelled, or missing from the export?):
  - 4 that were ticked for delivery: WO-2435-5 (Aspect Herbert St, step 7), WO-2648-38/-40/-42 (Aspect Athenry, step 6)
  - WO-2661-42 (Boyle, Carrick-on-Shannon, due 16 Nov, step 5)
  - WO-2800-3/-6 and WO-2801-5/-8 (Quadrant, Wallbury NUIG, due 25 Nov – 2 Dec, step 3)
  - WO-2762-7…12 and WO-2764-7…12 (Elliotts Aderrig 4, due 11 Dec, step 3)
- The change log shows only 2 people editing this week (Johnny Glynn, Garry), both on 12 Nov. No merge or save failures showed up in the server logs.

**2. Backups** — OK. There is a daily backup for every day from 10 to 16 Nov. The newest (16 Nov 00:01, 616 jobs) reads back fine and matches the live data exactly. Two weak points: the daily backup only runs while a planner screen is open somewhere (Garry's office PC), and anyone with the public key can delete backups (the app's 30-day clean-up needs that).

**3. Supabase health** — OK. Pro plan, database about 40 MB (cp_tracker from the other app takes 27 MB with 0 rows). No Postgres errors. Only one 401 a day (a bare probe). Security advisor: 14 functions with a "mutable search path" (low; SQL prepared) and 4 docket/list functions anyone can call (by design until sign-in). Performance advisor: info notices only.

**4. Usage**
- The Saw and Stores screens are barely used. All week: 2 lines cut, 6 got out, 3 list events. 114 jobs are ticked for delivery (steps 7–9), but only 1 work order (WO-2648-54) has a cutting list. The other 32 lists are templates or examples.
- No items are waiting or on hold. The old holds in settings are only on the October example lists.
- 0 stores dockets made. No list photos uploaded.

**5. Security**
- The **Drawing office PIN has never been set**, so it is still the default 8888. All other PINs have been changed.
- The repo is public. It holds only the publishable key, with no secret keys. Real customer/project names (e.g. "ELLIOTTS ADERRIG 4") appear in some tests and the 10 Nov go-live doc. There are no phone numbers or emails. Note: anyone with the public key can read the plan data (and the PINs), and has been able to since before go-live. The sign-in plan (plan/access-signin-2026-11-11) deals with this.

**Fixes ready (not on main)**
- `health/2026-11-16-clear-all-guard`: Clear All Orders needs a name, then the Admin PIN, then DELETE. The backup carries the name, and an empty board makes no 0-job backup. Tests: 12/12 and 33/33. Full suite: nothing new caused by this branch. Manager: GO WITH CONDITIONS (condition done). After merge, reopen every screen and tell the office it now needs the Admin PIN.
- `health/2026-11-16-function-search-path`: docs only. A pending SQL block in SUPABASE_CHANGES.md. Low priority. Manager: GO.

**Test-suite housekeeping:** attack6-release E1/E2b/E3 and attack1-filter 12c fail on main too. They compare against "live" and are now stale. Manager recommends listing them on ACCEPTED-FAILURES as stale and repointing them.

**For Garry:** set the Drawing office PIN. Check the 21 jobs in Cienapps. Decide whether to push Saw/Stores use or find out why it isn't happening. Approve the two branches.
