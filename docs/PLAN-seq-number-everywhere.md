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
- Pill: teal `#7` (Garry 8 Dec), white bold, can't be selected/copied. Hover: "Project sequence 7 of 23 · <project> · shipped not counted"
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
(round 3: the upload dialog's "under row #" box now takes the # shown — see Round 3).
Round 2 (8 Dec): Tester n1–n4 findings H1, H2, M1–M3, L1–L4 fixed as above.

## Round 3 (11 Dec 2026) — as built
Garry 11 Dec: "each customer project need a sequence starting at one this number follows the work order every where until shipped
then it fall off and on to shipped list. bough in jobs treated the same way as every other work order" · History column: "label
enough" · PM approval: "drop the approval for now. will bring back later" · older PRs: "ok close. need the features from them in
new pull request".
- **Sits on PR #29** (main + "Saw/Stores only when on a van or sent"). Merged in: #29's rules win everywhere (shipped jobs never on
  Deliveries, Saw/Stores only when booked or sent, Export Changes panels, hold release). The pill rides on top: Saw/Stores cards
  (`woChip`, photo-list card), the Cutting Lists bench chip row, floor, driver, saw / stores sheet print ("WO-12 #3" + printed line).
  The Shipped tab (incl. "Delivered — not yet shipped" and "On hold") shows NO number.
- **From PR #22 (feature/seq-steps-shipped), merged:**
  - No approval needed: Settings → "PM sequence & pre-production" → tick "PMs must ask the Production Manager to change jobs inside
    the fixed window" (Admin PIN, saved as `settings.seqAsk`, missing = **OFF**). Off: a PM moves / re-dates a 🔒 job himself — a
    reason is asked and the change is logged as "direct" (scorecard "Late changes"). On: the old B7 requests, unchanged.
    A job still in an open (leftover) request is not changed directly — "withdraw that request first"; the Production Manager's
    "✋ Requests" tab shows only while the tick is on or such a request is still open / not applied.
  - Progress column = the planner step badge (as the board), ⏸ ON HOLD, "↩ back from Shipped", the Deliveries status (🚚 to plan ·
    🚚 van + day · LOADED / DISPATCHED + time · in store) and the board's list chips (spec TBC, 📷 photo list, 📋 no list (red when
    late), 📋 list ready, ⊘ no list needed, check chips when "lists must be checked" is on). The old processed / cut words are gone.
  - Floor / Unit / Name from the job itself (a ✎ change shows at once; a different upload-line name small and grey underneath);
    Whole house / Whole block group by the same values. Build also shows the board week ("Wk 49" / "Unscheduled"). Moved = the
    board's "🔁 moved n×" chip (tap for history). The grey "not placed yet" lines get the same Progress / Build week / Moved cells.
  - One finished rule (`woFinished`) for Start, jobs with no row, "taken out", the dates-to-agree box, PM nudges, the pre-production pool.
  - **Dropped as duplicate:** #22's own drop-off (a filtered `seqRows` numbering 1..n by row index). This branch's `seqNoMap` is the
    one numbering rule; `seqRows` stays every live row (shipped rows numbered 0, behind "Show shipped (n)"); `seqRowsAll` is the same
    list, kept as a name for #22's callers. Kept from this branch: Start in WO-number order. A project whose rows have all shipped
    says "All n work orders in this sequence have shipped" (+ Show shipped). The date tools never write a date to a finished row,
    even one shown with "Show shipped".
- **From PR #21 (feature/seq-numbers):** nothing new to bring — its badge is superseded by the teal pill; its checks that still
  apply (a Cienapps upload line for a shipped house is recognised and not added again; moves with shipped rows hidden; an
  un-shipped job comes back in its place) pass on this branch. Its test file is not added (its other checks test the old badge).
- **Bought-in / coded work orders (WO-BI- / WO-PF- / WO-E-):** a coded WO that is its own job (main WO not live) is numbered like
  any other job (its customer's project; WO-number order puts WO-BI-2542-17 beside WO-2542-17). A coded WO FOLDED into its main
  WO (PR #20) is not a job any more — the main WO's number is the number for both (its sequence row is handed to the main WO).
- History column: stays "Row position" (Garry: "label enough").
- Round 3 fixes found by #22's tests on this branch: approving a leftover move request for a row whose job has shipped since
  changes nothing ("no longer in the sequence"; a shipped row is never the anchor); the request card's "now at #n" is the # shown;
  PM nudges skip finished rows entirely; the Cienapps upload preview says "= shipped — WO-x" for a line held by a shipped row and
  "Put them under row #n" counts the numbered rows (hidden when there are none); the board's no-wrap wrapper is only added when
  the job has a number (sequence off = the board row is byte-identical to main).
- Kept from this branch where #22's tests expect otherwise (Tester to re-point): a move's database anchor may be a hidden shipped
  row (the order on screen is the same; n3-pm-moves checks it); `seqRows()` is every live row (use `seqVisRows()` / the numbers
  for "what is on screen").
