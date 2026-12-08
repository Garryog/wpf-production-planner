# Project sequence number on every page — as built (7 Dec 2026)

Garry's request and answers: docs/ROADMAP.md, "Project sequence number on every page (Garry 7 Dec 2026)".
Branch `feature/seq-number-everywhere` (from main 7c2fbd7). No Supabase change, no new database writes.

## The rule (one place: `seqNoMap()` in index.html)
Worked out once per redraw (dropped at the start of every full `render()`, at the end of the task, and by `seqMapsDrop()`), never stored.
For each project (project = the job's `pid`, else its customer's project link — `keyProj`):
1. Walk the PM's sequence rows in order (`seqRows` order). Count a row unless its job is shipped / finished (`woFinished`),
   on hold (`isOnHold`) or a hand job. Waiting rows with no WO yet ARE counted. Removed rows are not rows.
2. Then the project's live jobs with no row (not finished — `woFinished`, so a job brought back to the board is live again —, not on
   hold, not a hand job, not a WO whose row the PM removed), in WO-number order (`woCmp`), numbered on from the last counted row.
   These show "not placed by the PM yet".
3. Two job records whose WO differs only by case / spaces count as one: the live one before a finished / on-hold one, then the
   smaller WO text (`seqJobPick`) — the same on every PC. Stored data is not changed.
`seqNoOf(wo)` → `{n, of, pid, project, placed}` or null. `seqBadge(wo)` → the pill. `seqNoTxt(wo)` → "#7" for prints.
Sequence off (`seqVis()` false: lists off, or the sequence tables not there) → no numbers at all.

## What shows where
- Pill: navy `#7`, white bold, can't be selected/copied. Hover: "Project sequence 7 of 23 · <project> · shipped not counted"
  (+ " · not placed by the PM yet" for a job with no row).
- Capacity Board WO cell (WO + pill never split over two lines); Deliveries To plan / Later / rebook rows (inside the WO cell,
  which is as wide as the WO + pill — at least 112 px so ordinary rows line up — while the sequence is on; the customer / title
  give way, never the WO), van rows (the WO keeps its full width beside the pill; the short step badge gives way), ⋯ full card, status menu, readiness window; `woChip` (Saw, Stores, library chips); `woColsHTML`
  (lists to issue, dialogs); list window title bar (follows a WO change); photo-list cards; floor screen (bigger); driver screen;
  PM screen (scheduled / delivered this week / coming up).
- PM sequence table: the # column is the same number. Shipped rows behind "Show shipped (n)" / "Hide shipped" (marked ✓, not
  numbered); on-hold rows stay, marked ⏸, not numbered; jobs with no row as grey "not placed yet" lines at the bottom with their
  number. "# Move to…" takes the number shown; ▲ ▼ and the tick helpers step over hidden shipped rows.
  A shipped / delivered row (hidden or shown) is never "fixed": moving past it asks no reason and needs no Production Manager
  request (the fixed window for live rows is unchanged). Whole house never drags a hidden shipped house-mate. "Move to" the number of
  a grey not-placed job: "#5 is not placed yet — moved to the bottom of the placed rows (#4)".
- Words use the # shown: the move toast ("Row moved to #2"), the move line in the reason box / PM request ("WO-C from #3 to #1";
  a row with no number: "below WO-x" / "to the top"), the match toast ("WO-9 → row #4 ✓"), the upload preview's "row #4".
  📜 History still shows the database's own record of positions (shipped / on-hold rows counted) — the column is now headed
  "Row position" with a note saying it can differ from the # shown (storing the shown number would need a `seq_move` change in
  Supabase — not done).
- "▶ Start the sequence" now adds the jobs in WO-number order (was due-date order), so the numbers don't change when it is pressed.
  It takes the same jobs the project numbers: project by `keyProj` (the job's own pid first) and not `woFinished` (round 2).
- Deliveries To plan: inside each customer, by project, then number; jobs with no number after, by due date, then WO.
- Prints (sequence on only): run sheet "#" column + "Printed <date time> by <name>"; stores docket "#" column + printed line;
  labels, saw / stores sheet and cutting-list print show "WO-12 #3" and the printed line.

## Not shown (on purpose)
Cienapps exports and any Excel for Cienapps, search / filter text, copy buttons, data-* values, the Pre-production pool, the
the upload dialog's "under row #" box (still a raw row position, shipped / on-hold rows counted).
Round 2 (8 Dec): Tester n1–n4 findings H1, H2, M1–M3, L1–L4 fixed as above.
