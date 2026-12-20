# Plan: Project Sequence — moving work orders (18–19 Dec 2026)

Two pull requests. **PR A** (branch `feature/seq-moves-a`, cut from main 44d4a01) = steps 1–4. **PR B** (later, its own branch
from main once PR A is merged) = steps 5–8. No Supabase change in either (the `seq_move` SQL stays exactly as it is: version
checks, renumbering 1..n, `project_events` history).

## Garry's words and answers
- 18 Dec, on the audit: "you need to look at the moving around of work order on the project sequence board it is not work well.
  jobs not being repositioned easily or going into where i want them." · Plan the move fixes: **yes**.
- Numbering rule (unchanged): "i want the positions always set starting at 1 at the top and work down … this position number
  follows the work orders through each page."
- Jobs inside the 14-day fixed window (🔒): **"Move like other jobs"** — no reason box for a MOVE, any role (PM, office,
  Production Manager).
- Q1 (19 Dec) "Can I have a prompt pop up to tick work orders with the same location": the **Whole house** tick box goes (PR B);
  instead, when a job is ticked and other jobs share its location (same floor + unit), a pop-up asks to tick them too; then drag /
  "Move ticked to #…" moves the ticked rows together.
- Q1 follow-up (Garry 20 Dec) "Yes that's correct. But if there is 3 orders I might only need to move 2. I need that option":
  the pop-up LISTS the other jobs at that location, each with its own tick box (all ticked to start), so he can untick any he
  does not want before pressing OK. "None" / Cancel leaves only the job he ticked.
- Q2 **yes**: dragging a ticked job moves all ticked jobs, showing "Moving n ticked rows" (PR B).
- Q3 **"stop counting"**: moves of 🔒 jobs no longer count in the scorecard "Late changes"; DATE changes inside the window still
  count (PR A, follows from step 1).
- Q4 **yes**: dropping on the table header = go to #1; dropping on a grey "not placed yet" row or the space below the table =
  bottom of the placed rows; each with a message (PR B).

## Rules reversed by these answers (also marked in docs/ROADMAP.md)
- B7 (9 Nov) "change request with a reason for changes inside the fixed window": now **dates only** — an ORDER change (move) never
  needs a request or a reason.
- 30 Nov and 11 Dec "a PM moves / re-dates a 🔒 job himself — a reason is needed, logged as 'direct'": now **re-dates only**.
- Plan rule 6 (docs/PLAN-project-details.md: "putting a row above a 🔒 row counts as a fixed change") — **dropped**.
- NOT reversed: B8 (a future CNC auto-plan must not re-order frozen jobs).

## What must NOT change
The numbering rule (`seqNoMap`); `seq_move` version checks and logging; date tools and the fixed window for DATES (reason,
'direct' log, B7 date requests with Settings `seqAsk` on); ▲ ▼ past hidden shipped rows; "# Move to N" for single rows; speed
(< 1 s at 213 rows); read-only PMs can't move; Set step (PR #37); ✎ job details; Upload; the 📌 To place / confirm panel; Undo;
the Production Manager's ✋ Requests tab and approving / refusing OLD move requests.

## PR A — steps 1–4

### Step 1 — 🔒 jobs move freely
- `seqMoveReq`: no fixed / "jumped" check, no reason boxes ("Change the order of fixed jobs?", "Ask the Production Manager?"), no
  `seqReqMake('move')` request, no `seqReqDirect('move')` log. Every move goes straight to `seq_move` with `p_why` null; History
  (project_events) still logs every move.
- Settings `seqAsk` ON: moves still go straight through; the tick only covers DATE changes inside the window. Label "PMs must ask
  the Production Manager to change the dates of jobs inside the fixed window"; help text and the fixed-window days label say dates.
- 🔒 stays (= a date inside the next N days); its hover, the ⠿ handle hover ("Drag to move" on every row) and the footer say
  "date changes need a reason and are logged".
- Kept: date tools and 📅 inside the window, Undo, ✋ Requests, approving / refusing old move requests.
- Kept and widened: a row in an OPEN order-change (move) request cannot be moved until it is approved / refused / withdrawn —
  "withdraw that request first" — checked on every move, every role (approving an old move request later would undo a newer move).
- Scorecard "Late changes": no new 'direct' move rows, so moves stop counting.

### Step 2 — the drop lands where the line shows
- While dragging: top half of a row = "above it", bottom half = "below it"; the blue line is drawn on that edge (`.seq-ovt` top,
  `.seq-ovb` bottom, replacing `.seq-over`). Only the row under the pointer is tracked (`SEQV.over`), so crossing cells inside a
  row does not clear the line.
- Drop sends `{onto:id, side:'above'|'below'}`; `seqMoveReq` places before / after the target; the old `ti>i0?1:0` rule is gone.
  With Whole house on, the block goes in at the line.
- Drag guard `seqDragOn()` (like `preDragOn()`): true while `SEQV.drag` is set, lapses after 30 s; it holds off the SEQ_DLG poll
  redraw, `mergedRender` and the 2-minute refresh, which then run once the drag ends.

### Step 3 — saving state, flash, on-hold rows
- While `seqMoveDo` saves, the table has a "saving" class: ▲ ▼ and "# Move to…" greyed / disabled, rows not draggable; a press
  during the save is ignored (no "someone else" message).
- After the redraw the moved row(s) flash pale yellow ~2 s; scrolled into view only if off screen.
- ▲ ▼ skip rows with no number (on hold, or shipped while shown), so each press changes the shown number by exactly 1.

### Step 4 — don't lose a move when only another field changed
- `seqMoveDo` notes the order (row ids in position order) at the start. On "stale": `seqFresh`; order unchanged and the moved rows
  and anchor still there → retry ONCE with the fresh versions; order changed → "Not moved — someone changed the order at the same
  time. The list is updated — move again."
- Refusal messages: one at a time (a new one replaces the old), close by themselves after ~6 s, not sticky (`toast(m,false,6000)`).

### Tester round 1 fixes (20 Dec, same branch)
1. A drop is worked out only on the order the user SAW: if a poll brought another PC's change while the redraw was held under the
   drag (order of the drawn rows changed, or the dragged / target row removed), nothing moves, the held redraw runs and the user is
   told ("Not moved — someone changed the order at the same time. The list is updated — move again." / "… that row was removed on
   another screen").
2. A save that never answers: "⏳ Saving the move…" sign beside the project name while saving, a toast after 1.5 s; the move call
   stops waiting after 12 s (each re-read after it at most 3 s) and takes the "no answer" path — the list is re-read and checked
   ("Moved (#n)" or "Not sure it saved — check the list"), never re-sent. If the answer comes later, the list is re-read and redrawn
   ("The move was saved after all"). SEQ_DLG.busy and the saving state are always cleared. A move on another project while one
   saves: "Still saving a move on another project — try again in a moment".
3. "bad anchor" / a moved row gone (database words) → the same plain "someone changed the order" message after the re-read.
4. ▲ / ▼ greyed when only un-numbered rows (on hold, shipped) are above / below.

### Known items (not changed in PR A)
- **Approving an OLD move request follows its anchor** (Tester round 1, finding 5): if the row the request said "below" has moved
  since, the approved row goes below it wherever it now is (e.g. to the bottom), not to the number the request showed. Same on
  main (seqReqApplyMove unchanged). Only leftover requests from before 18 Dec can hit this. Look at it with PR B.
- **Whole house: the line can show on a house-mate** of the dragged row, and dropping there does nothing (finding 6). Whole house
  goes in PR B.

### Go-live notes
- **Every screen must be reloaded on deploy** (finding 9): a tab still on the old version asks for a reason when a 🔒 job is moved
  and writes a 'direct' move row (counted in "Late changes"), and with the Settings tick on it still sends move requests.

## PR B — steps 5–8 (NOT built yet; build from main after PR A)
5. **Same-location pop-up instead of Whole house** (Q1): remove the "Whole house" box (`#seq-house`, `SEQV.house`). Ticking a row
   whose floor + unit (`seqHouseOf`) is shared by other shown, unticked rows opens a small pop-up: "n other jobs share this
   location (Floor F · Unit U): WO-…, WO-… — tick them too?" [Tick them too] [Just this one] (wording settled when PR B is built). The tick bar's "Whole house" button
   stays as it is.
6. **Drag a ticked row = move every ticked row** (Q2): dragstart on a ticked row arms all ticked (shown) rows in sequence order; a
   small label "Moving n ticked rows" follows the drag; drop at the line (step 2 rules) moves them as one block, in their current
   order. Dragging an unticked row moves that row only. "Move ticked to #…" button in the tick bar does the same by number.
7. **Header / not-placed / space below** (Q4): drop on the table header → #1 ("Moved to the top (#1)"); on a grey "not placed yet"
   row or the empty space under the table → bottom of the placed rows ("Moved to the bottom of the placed rows (#n)").
8. Tests and docs for 5–7 (re-point the Whole-house checks).

## Tests
New: `tests/seq/mv-a-*.test.js` (one file per step). Re-pointed only where this change alters what is checked (listed in the
PR A report and docs/ROADMAP.md).
