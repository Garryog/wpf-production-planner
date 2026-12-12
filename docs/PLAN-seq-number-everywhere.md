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
   These show "not placed by the PM yet". (Round 4: a job with no usable project is numbered in a run per customer — see Round 4.)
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

## Round 4 (11 Dec 2026) — "All jobs need a customer" — as built
Garry 11 Dec (asked: "a job whose customer isn't linked to a project gets no number — number those by customer name instead, or
should the office link the customer?"): **"All jobs need a customer"**. Rule: EVERY live Cienapps / P-number job gets a number.
- **Customer run** (`seqNoMap`, `kp`): a live job with no usable project is numbered in a run per CUSTOMER — 1..n in WO-number order
  (`woCmp`), shipped / finished, on-hold and hand jobs not counted (the same rule as "not placed yet"). No usable project =
  (a) the customer is not linked to any active project and the job has no pid; (b) the customer fits two or more active projects
  equally and the job has no pid; (c) the job's own project (pid) is set inactive, or its customer only fits an inactive project.
  The run's key is the customer as `projForCust` reads it (`sgPh(sgNorm(c))`: spaces, capitals, "&", punctuation, PH2 / Phase 2
  ignored), so " CUST 3  " and "Cust 3" are one run, and spellings that already match a project still match it.
  A blank customer = one run "(no customer)". Nothing stored; one map per redraw as before.
- `seqNoOf` → `{n, of, pid:'cust:<key>', project:<customer name>, placed:false, cust:true, why:'none'|'many'|'inactive'|'blank', pn, ip}`.
  The customer name shown is the first job's (WO order), trimmed.
- **Pill:** the same teal "#n". Hover:
  - not linked: "Customer sequence n of m · <customer> · not linked to a project yet — link the customer to a project to place it
    in the project's sequence"
  - two+ projects: "Customer sequence n of m · <customer> · this customer has 2 projects (A, B) — the Cienapps customer must name
    the site / phase, or set the finished project inactive" (round 5; was "pick the project for this job")
  - inactive: "Customer sequence n of m · <customer> · its project <name> is set inactive — tick Active on 🏗 Projects to place it
    in the project's sequence"
  - blank: "Customer sequence n of m · (no customer) · no customer on this job — add the customer in Cienapps"
- **Numbers change** when the customer is later linked / the project made active: the job joins the project's sequence as "not
  placed yet" (numbered after the project's rows) and the customer run renumbers. Accepted (said on the Lists home panel).
- **Deliveries To plan** sorts these by the customer name as the "project" name, then the number. Prints: "WO-12 #3" as any job.
- **Lists home (office):** a closed amber panel at the top, "🔢 n jobs numbered by customer only — not in a project sequence
  (k customers)". Open: per customer the reason, what the office does, and the WO numbers (up to 40, "+n more"):
  not linked → 🏗 Projects (put the name in a project's "Customer (Cienapps)") or Cutting lists → "Link to project ▾" on one of its
  jobs; inactive → tick "Active" on 🏗 Projects; blank → add the customer in Cienapps; two+ projects → there is NO per-job project
  picker in the planner (a job's `pid` is never set by a screen) — the office must make the Cienapps customer name the phase / site,
  or set the finished project inactive. Stays open over redraws.
- **P-numbers in "📌 To place / confirm"** (Tester Low): offered like any other job (Garry: all jobs the same). B10 Q6 is kept: a
  P-number never takes a waiting row ON ITS OWN (the waiting row is for the Cienapps WO; the L4b merge hands a P-number's row to its
  WO) and never stops a Cienapps WO's certain automatic match. A person can place it ("Which row is it?" or ➕ at the bottom); when
  the P-number is later merged into its Cienapps WO, `pMergeSeq` hands that row over (or, if the WO has a row too, keeps the
  earlier-placed one and retires the other — never two rows for one house).
- With approval OFF, the direct-change reason box shows the same move line as the request box ("WO-C from #3 to #1").

### A live job with no number — the only ways left
1. The sequence is off (lists off, or the sequence tables not there) — no numbers anywhere.
2. Hand jobs (typed in the planner, `manual`).
3. On hold (Cienapps 12) — takes its row's place again when released.
4. Finished: shipped (9 / 10 / 11), on the Shipped tab, or delivered.
5. The PM took the WO out of the sequence by hand (its row removed, not as a "double") — not numbered in that project, and NOT
   put in a customer run either (kept as before; question for Garry below).
6. A coded WO (WO-BI- …) folded into its main WO — not a job any more; the main WO's number stands for both.

Open question for Garry: a WO the PM took out of the sequence by hand — should it be numbered again as "not placed yet" (every
job gets a number), or stay without a number (the PM took it out on purpose)? Kept: no number.

## Round 5 (11 Dec 2026) — Tester round 4 fixes — as built
- **P-number at the bottom, then merged, while its house's waiting row was still there** (r4-c B, Medium). After `pMergeSeq` hands
  the P-number's row to the WO, `pMergeWait` looks for the house's WAITING row in the same project, read the matcher's way
  (`seqSureWait`: the WO has a house, exactly one waiting row is a candidate, "same", same name — and no other WO with no row could
  be that row). Certain → the P-number's bottom row is retired (`seq_remove`, version check, not deleted) and the WO matched into
  the PM's waiting row (`seq_match`, version check) — the waiting row's position is kept because the PM placed it; Pre-production
  tick / place carried. Not certain, or a call refused → both rows left and the import result says
  "⚠ WO-57 now has two rows for this house — row #9 (WO-57) and the waiting row #5 — remove the waiting row or the bottom row".
  If the retire worked but the match was then refused, the WO has no row: "… match it to that waiting row under To place / confirm".
  The sequence page (editors) also shows one ⚠ line per Cienapps WO that has a row while its house's waiting row is still there.
  Up front: ➕ for a P-number whose house has a waiting row asks "There is a waiting row for this house (#5 — T09 / 57 / …) —
  place P-1020 there? OK = the waiting row, Cancel = add at the bottom anyway".
  Hand-over wording: if the unmatch worked but the match was refused, "P-1020's row is now an empty waiting row: match WO-57 to it
  under To place / confirm, or remove that empty waiting row".
- **"Two projects" hover** now says what is true: "this customer has 2 projects (A, B) — the Cienapps customer must name the site /
  phase, or set the finished project inactive" (no per-job picker exists).
- **Customer run key** = `seqCustK`: accents folded to the base letter first (NFD, marks stripped), then `sgNorm` / `sgPh` as before:
  "Ó Néill Homes" = "O Neill Homes", "Séan Ltd" ≠ "Sían Ltd". Used for the customer run only — `projForCust` (customer → project
  matching) is unchanged and still uses `sgNorm` directly.
- **Punctuation-only customer** ("-", "???": no letters or digits) = blank → the "(no customer)" run, reason "no customer on this job".
- **Own project inactive** (the job's pid): hover adds "(the job belongs to that project — linking the customer cannot help)"; the
  Lists home panel line names the project: "these jobs belong to <project>, which is set inactive — tick Active on it on 🏗 Projects
  (linking the customer cannot help …)". A customer that only fits an inactive project names it too.
- **A project set inactive** (r4-a report): ALL its live jobs, placed or not, are numbered in their customer runs — placed ones first
  in row order, then the not-placed ones in WO order — so one customer never shows two "#1". Their reason is "inactive" (own).
  Re-activated → exactly the project numbers again. The project's rows keep their internal row numbers (its sequence page is not
  offered while it is inactive).
- **Deliveries To plan groups** (sequence on): one group per customer as the numbering reads it (`seqCustK`: spaces, capitals,
  accents ignored) — " CUST ZED  ", "cust zed", "Cust Zed" are one group, named by the most-used spelling (ties: first in WO order),
  groups in name order. "Click to select all" still selects that group's rows. Sequence off: grouped by the raw customer text as before.
- **To plan order** (Garry 7 Dec, "sort To plan by number: yes"): while the sequence is on, inside every customer To plan follows the
  sequence number (project, then #; customer runs by #), REPLACING the due-date-first rule (d24) everywhere. Sequence off: d24 as before.

## Round 6 (11 Dec 2026) — Tester round 5 fixes — as built
- **One routine for "Use the waiting row"** (`seqUseWait`): used by the To place / confirm "⚠ Possible double" button, the new
  button on the sequence page's ⚠ two-rows line, and the P-number merge (`pMergeWait`, certain matches only — `seqSureWait`
  unchanged). Steps: (1) the WO's own row is retired with a reason starting **"double —"** (so if anything after fails the WO is NOT
  "taken out by a person": it stays numbered "not placed yet" and is offered again / auto-matched); (2) the waiting row is **read
  again after the retire** (retiring renumbers every later row and bumps its version — the round-5 bug when the 🆕 row had been
  moved above the waiting row) and matched with that fresh version; refused as "stale" → read again and tried ONCE more, only if it
  is still the same waiting row (same project / floor / unit / name / kind, still waiting, and for the merge still the certain
  match); (3) any other refusal, or no answer → the retired row is put back (`seq_restore`, at the bottom); (4) Johnny's
  Pre-production tick / pool place is carried onto the waiting row only once the match has landed. No answer to a call = it may
  have landed: the rows are read again before deciding.
- **State after each failure point** (scratch probe, 110 checks, all paths keep exactly one number for WO-57, never two live rows,
  never zero live rows while hidden from To place):

  | Where it fails | End state |
  |---|---|
  | retire refused (own row changed on another PC) | nothing changed, both rows, ⚠ |
  | retire landed, reply lost | carries on → WO on the waiting row, tick carried |
  | match stale once | read again, tried again → WO on the waiting row, tick carried |
  | match stale twice / waiting row re-housed / taken by another WO | own row put back (bottom), ⚠ "back on its own row" |
  | match landed, reply lost | read again → success, tick carried |
  | line drops after the retire (match and put-back both fail) | row stays retired as "double —" → WO numbered "not placed yet", offered under To place; next reconcile matches it to the waiting row and carries the tick from the retired row (`seqDblCarry`) |
  | another PC put the WO on a different row meanwhile | put-back refused ("WO already in a sequence") → WO stays on that row, nothing more done |
  | two PCs press at once | the second one's retire is refused (stale) → WO on the waiting row once |
- **Sequence page ⚠ line** ("WO-57 now has two rows for this house …") now has the one-click **[Use the waiting row]** (same
  routine) and no longer tells the PM to remove a row by hand.
- **Import screen ⚠ lines** from the merge say "check the sequence page" (no instruction that can turn out wrong), and after the
  reconcile of the same import each one is looked at again: if the WO then has one row and no waiting row of the project can be its
  house any more, the line says so ("→ checked again after the matching: … nothing to do").
- **Customer run key**: a customer with no letters or digits BEFORE "&" → "and" is blank ("&" alone = "(no customer)"); Ł ł Ø ø
  Đ đ ß Æ æ Œ œ folded (L, l, O, o, D, d, ss, AE, ae, OE, oe) — `seqCustK` only.
