# Supabase: the three changes still to run (December 2026)

Garry asked on 11 Dec for one step-by-step for the SQL he still has to run ("22. yes" to the nightly backup, "23. yes" to this guide).
You run all of this yourself in Supabase. Nobody else runs it, and no Claude agent touches live Supabase.

**The SQL itself is in `SUPABASE_CHANGES.md`. This guide says which grey box to paste and when.** Count the grey boxes from
the top of the section named. Copy only what is inside a box. (On GitHub every grey box has a copy button at its top right.)

| Order | Change | How long | When |
|---|---|---|---|
| 1 | Empty-save guard for cutting lists | 5 minutes | any time; a quiet moment is best |
| 2 | Nightly server backup | 5 minutes, plus 2 minutes next morning | any time |
| 3 | Function "search path" tidy-up | 5 minutes | **last**: after 1 and 2 |

**Why this order.** Step 3 sets a safety setting on 31 database functions. Whenever a function is made again, it loses that
setting. Step 1 makes one of them again (`save_list_revision`, the cutting-list save), so step 3 has to come after step 1. Step 2
makes no function, so it can go anywhere. It goes second so the two list-related steps are not split up, and so the clean-up is the
very last thing you do. All three were run in this order on a throwaway copy of the database built from `SUPABASE_CHANGES.md`
(`tests/sql/run-steps-2026-12.sh`, 23 checks, all passed).

**If something looks wrong at any point:** stop, take a screenshot and send it. Do not go on to the next step.

How to get to the SQL editor (every step): https://supabase.com/dashboard → open the WPF project → left menu **SQL Editor** →
**New query**. Before each new box, clear the editor (Ctrl+A, Delete).

---

## Step 1 — Empty-save guard (cutting lists)

**What it does:** the database refuses any save that would take away **every** row of a cutting list, unless the person was asked
"This save TAKES AWAY …" and pressed OK. A list that opened looking empty on any screen can then never wipe the real list.
Nothing is deleted either way, and no table or data is touched.

**When:** any time. A quiet moment is best (not while someone is saving a big list). Screens that are open keep working, and
nobody needs to refresh.

**Section in SUPABASE_CHANGES.md:** `2026-11-18 — Empty-save guard + "restore a list to an old revision"`

1. **Box 1 (read-only check, changes nothing).** Paste it → **Run**.
   Good answer: **exactly one row** reading `p_list jsonb, p_lines jsonb, p_expect integer, p_by text, p_reason text`.
   - If it ends in `…, p_empty_ok boolean`, the guard is already on. Skip to Step 2.
   - No row, two rows, or anything else: **stop** and send a screenshot.
2. **Box 2 (the guard).** Clear the editor, paste all of box 2 → **Run**.
   - Supabase will probably warn **"Potential issue detected … destructive operation"**. That is because of the line
     `drop function …`. That line removes the old version of the save function, and the next lines put the new version in its
     place. It all happens in one step (`begin … commit`), so no screen ever finds the function missing. No table or data is
     dropped. Press **Run this query** / confirm.
   - Good answer: **"Success. No rows returned"**. If you get a red error, nothing has changed (it is all one step). Stop and
     send a screenshot.
3. **CHECK:** run **box 1** again. Good answer: exactly one row, now ending `…, p_reason text, p_empty_ok boolean`.
4. **CHECK on the planner:** open a cutting list, change one row, Save, close it, open it again. The change is there.

**UNDO (only if you decide to take the guard away):** same section, **box 4** ("UNDO THE EMPTY-SAVE GUARD") → Run. You will see
the same destructive-operation warning, for the same reason. Then run box 1 again: one row, 5 settings. **If you undo it after
Step 3, run Step 3's box 1 again afterwards.**
Box 3 ("restore a list to an old revision") is **not** part of this step. Use it only if a list ever needs to go back to an
older Rev (the instructions are above that box).

**Never re-run the 2 Nov "Stage 3 cutting lists" block after this.** It would put a second save function next to the new one, and
every list save would fail.

**Tell the office:** "If a list ever says *Not saved — the database refused it: this save would take away ALL n rows…*, nothing
was lost. Close the list and open it again. If you really meant to clear the whole list, the app asks you first. Press OK and it
goes through."

---

## Step 2 — Nightly server backup

**What it does:** every night at **00:20 UTC** (00:20 Irish time in winter, 01:20 in summer) the database copies the planner
(every job, delivery plan and setting) into the backups table by itself. It no longer depends on an office screen being open (at the
weekend of 21–22 Nov there was no copy for two days). It takes one copy a day only, and it clears copies older than 30 days, the
same rules the app uses.

**When:** any time. Nothing changes for anyone using the planner.

**What it adds to Supabase's own backups:** on the Pro plan Supabase already copies the **whole database** every day (check
Dashboard → **Database** → **Backups** for how many days are kept). Restoring one of those puts **everything** back to that night,
including cutting lists, saw/stores ticks and dockets, and the planner is offline while it restores. Our nightly copy is **only the planner
record**, kept **30 days**, in our own `planner_backups` table. One day's board can be looked at or put back on its own, without
rolling back anyone's list ticks. Our copy does **not** include the cutting-list tables. Supabase's copy covers those.

**Section in SUPABASE_CHANGES.md:** `2026-11-23 — Nightly server backup (pg_cron)`

0. **Switch on the timer first.** Dashboard → **Database** → **Extensions** → search `pg_cron` → switch it **on**. If it asks
   for a schema, leave what it suggests. (It was off on 11 Dec. The SQL also tries to switch it on, but the Extensions page is
   Supabase's own way of doing it.)
1. **Box 1 (read-only check).** SQL Editor → paste → **Run**. Good answer: one row, `pg_cron_available = 1`,
   `backups_table = true`, `main_record = 1`. Anything else: stop and send a screenshot.
2. **Box 2 (the nightly job).** Clear, paste all of box 2 → **Run**.
   - Supabase will probably warn **"destructive operation"**. That warning is about the `delete` line **inside the nightly job**.
     That line removes only backup copies older than 30 days, and only on a night when a good copy for today exists. It never
     touches the planner itself. Nothing is deleted when you press Run: the job only runs at night. Confirm.
   - Good answer: one row with a number under `schedule` (the job's number). A red error: stop and send a screenshot.
3. **CHECK — box 3.** Good answer: one row, `planner-nightly-backup | 20 0 * * * | true | true`.

**The morning after:**
- **Box 4** → Run. The top row is from about 00:20 UTC today, with reason **`nightly · server`**, and `orders_count` equals
  `jobs_in_copy` (about the number of jobs on the board). You can also see it in **Table Editor → planner_backups**.
- On the planner: **Settings → Backup** shows "Last good backup: (today, about 00:20 / 01:20) (n jobs)" in green. That line shows the
  time and job count but not who took the copy. The `nightly · server` name is only shown in box 4 / the table.
- If an office screen happened to take that day's copy before 00:20 UTC, the job rightly does nothing that night (one copy a day).
- No new copy and no office copy either: run **box 5** and send a screenshot. It shows each night's run and any error.

**UNDO:** same section, **box 6** → Run. That stops the nightly job and keeps every backup already taken. Leave `pg_cron`
switched on: it does nothing without a job.

**Tell the office:** nothing changes for them. (The Settings page still says "the first office screen each day saves a copy". Since
this step the database usually gets there first, and the screen then sees today's copy and skips its own.)

---

## Step 3 — Function "search path" tidy-up (run LAST)

**What it does:** the Supabase security advisor flags 31 of our database functions with "Function Search Path Mutable". This step
ties each of them to our own tables, which closes a small loophole and clears the 31 warnings. No table or data is touched, and the
app does not change.

**When:** after Steps 1 and 2. Screens can stay open. One side effect: a PM sequence upload may take a couple of seconds longer
(about twice as long on the test machine, with identical results).

**Section in SUPABASE_CHANGES.md:** `2026-11-30 — Health 30 Nov — fix "mutable search path" on 31 functions` (the **last** section
in the file).

1. **Box 1 (the fix).** Paste → **Run**. There is no `drop` or `delete` in it. If Supabase still shows a warning, it is because of the
   word `alter`, and it is safe to confirm. Good answer: "Success". If the editor shows a NOTICE line, it reads
   `search path pinned on 31 function(s); 0 already had one; not found: (none)`. The editor often hides NOTICE lines. That is fine:
   the check below is what counts.
2. **CHECK — box 2 (read-only).** Good answer: **"No rows returned"**. If it lists any functions, run box 1 once more and then box 2
   again. If rows are still listed, send a screenshot.
3. **CHECK:** **Advisors → Security** → refresh. The 31 "Function Search Path Mutable" warnings are gone.
4. **CHECK on the planner:** make one change on the Capacity Board and see it say Saved. Tick one line on a cutting list (saw or
   stores) and see the tick stay after a refresh.

**UNDO:** same section, **box 3** → Run (puts the 31 functions back as they were).
**Later:** whenever a future SQL block re-makes one of these functions, its warning comes back. Run box 1 again. It only touches
the ones that need it.

**Tell the office:** nothing changes. If anything fails to save after this step, they should tell you straight away.

---

## Also in SUPABASE_CHANGES.md (no action needed)

- Five sections that said "PENDING, NOT YET RUN" have been relabelled **"ALREADY RUN on live (confirmed 7–11 Dec 2026)"**. Live has
  their tables, functions, the `list-photos` bucket and the `pp_pmerged_guard` trigger. They are: Merged P-numbers, PM sequence &
  pre-production, Project details, Photo of a list, Stores dockets. Don't run them again: re-running would also undo Step 3 for
  their functions.
- **The two "Old-screen guard" sections (3 Nov and v2) are left as they were.** Both replace the same function under the same name,
  so the list of live triggers can't tell which one is on. If you want to know, this read-only check tells you:
  `select prosrc like '%out of date%' as guard_3nov_or_later, prosrc like '%appRel%' as guard_v2 from pg_proc where proname = 'production_planner_bump';`
  `false | false` = neither, `true | false` = 3 Nov guard, `true | true` = guard v2. Either way, Step 3 covers it.
