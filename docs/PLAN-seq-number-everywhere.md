# Project sequence number on every page — as built (7 Dec 2026)

Garry's request and answers: docs/ROADMAP.md, "Project sequence number on every page (Garry 7 Dec 2026)".
Branch `feature/seq-number-everywhere` (from main 7c2fbd7). No Supabase change, no new database writes.

## The rule (one place: `seqNoMap()` in index.html)
Worked out once per redraw (dropped at the end of the task, and by `seqMapsDrop()`), never stored.
For each project (project = the job's `pid`, else its customer's project link — `keyProj`):
1. Walk the PM's sequence rows in order (`seqRows` order). Count a row unless its job is shipped / finished (`woFinished`),
   on hold (`isOnHold`) or a hand job. Waiting rows with no WO yet ARE counted. Removed rows are not rows.
2. Then the project's live jobs with no row (not shipped, not on hold, not delivered, not a hand job, not a WO whose row the PM
   removed), in WO-number order (`woCmp`), numbered on from the last counted row. These show "not placed by the PM yet".
`seqNoOf(wo)` → `{n, of, pid, project, placed}` or null. `seqBadge(wo)` → the pill. `seqNoTxt(wo)` → "#7" for prints.
Sequence off (`seqVis()` false: lists off, or the sequence tables not there) → no numbers at all.

## What shows where
- Pill: navy `#7`, white bold, can't be selected/copied. Hover: "Project sequence 7 of 23 · <project> · shipped not counted"
  (+ " · not placed by the PM yet" for a job with no row).
- Capacity Board WO cell; Deliveries To plan / Later / rebook rows (inside the WO cell, which is 116 px instead of 88 px while the
  sequence is on), van rows, ⋯ full card, status menu, readiness window; `woChip` (Saw, Stores, library chips); `woColsHTML`
  (lists to issue, dialogs); list window title bar (follows a WO change); photo-list cards; floor screen (bigger); driver screen;
  PM screen (scheduled / delivered this week / coming up).
- PM sequence table: the # column is the same number. Shipped rows behind "Show shipped (n)" / "Hide shipped" (marked ✓, not
  numbered); on-hold rows stay, marked ⏸, not numbered; jobs with no row as grey "not placed yet" lines at the bottom with their
  number. "# Move to…" takes the number shown; ▲ ▼ and the tick helpers step over hidden shipped rows.
- "▶ Start the sequence" now adds the jobs in WO-number order (was due-date order), so the numbers don't change when it is pressed.
- Deliveries To plan: inside each customer, by project, then number; jobs with no number after, by due date, then WO.
- Prints (sequence on only): run sheet "#" column + "Printed <date time> by <name>"; stores docket "#" column + printed line;
  labels, saw / stores sheet and cutting-list print show "WO-12 #3" and the printed line.

## Not shown (on purpose)
Cienapps exports and any Excel for Cienapps, search / filter text, copy buttons, data-* values, the Pre-production pool, the
upload preview's "row #n" and the History's "#a → #b" (those are positions, not sequence numbers).
