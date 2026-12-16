# Plan: PM uploads real Cienapps work orders for his own projects (15 Dec 2026)

Branch `feature/pm-upload-work-orders` (cut from main 50bba85). No Supabase change, nothing new stored in settings.

## Garry's decisions (15 Dec)
- "i want an option the PM page that they can upload work orders for their own projects" · "the PM uploads will be from real
  work order only. i think this is the best and simplest way" → the file is the normal Cienapps **work-order export** (the same
  file the office loads on the Import tab).
- **Add and update** — same rules as the office import, but only for his own projects: new work orders added; steps, due dates,
  delivery dates and the other import-owned fields on his existing jobs updated; rows for other projects ignored.
- **Office only** for ship / hold / release / reversal: his upload moves steps up to 8 PALLETED; any row that would ship (9 / 10 /
  11), put ON HOLD (12), release a hold, or reverse a shipment is NOT applied — shown as "office import needed", job left exactly
  as it is.
- Unlinked customer: **"Let him pick"** — he chooses one of HIS projects for that customer in the preview (or leaves it out);
  picking links the customer to that project for everyone.

- (15 Dec, after the Tester's round 1) "PMs can change dates and steps" — see default 2 below. "if PM imports work orders they need
  to go on to capacity board" — confirmed as built: new jobs from his upload go through the same import code as the office's
  (same fields, auto-scheduled to the due-date week by the same rule; on hold / unreadable date left unscheduled), so they are on
  the Capacity Board with nothing extra to do. PM shared PIN: "ok for now". "JOHN add to PM page when he creates work order not
  before" — recorded in the ROADMAP as his preference (work orders come in from this upload); no code change.

Architect defaults (Garry to be told, not changed by him):
1. A NEW work order at drawing stage (WO-D or step 1 / "drawing") is skipped — "office import needed — drawing stage".
2. ~~The PM sees date changes but has no "Keep" choice~~ — **replaced 15 Dec** (Garry: "PMs can change dates and steps"): the PM
   preview has the office's own per-row Keep / Take choice for due dates and delivery dates (same defaults: Take; Keep where the
   planner moved the date; a delivery date the planner moved starts on Keep). He still cannot move a job to another week.
3. P-number merge and the board-wide coded-WO fold (WO-BI- / WO-PF- / WO-E-) stay office-only.

## How it works (as built)
- **One import engine.** `analyzeImport(input, source, opts)`; the PM passes `opts.pm = {name, pids (his project ids), pick
  ({customer key: project id})}`. `reanalyzeImport` passes the same opts, so the re-check at Apply never applies the whole file.
  With no opts the office import is byte-for-byte as before (checked: plan, preview HTML, result HTML and the jobs after Apply
  are identical to main 50bba85 on a file with new / updated / shipped / held / released / reversed / drawing / duplicate /
  P-number / delivery-date rows).
- **`pmScope(row, job, pm)`** runs first for every row — before anything else looks at it. A row that fails is listed in
  `plan.pmSkip` (counts in `plan.pmCounts`) and changes NOTHING on the job (no step, no Cienapps step marker, no "said shipped"
  marker, no blank-step mark, no dates, no history). That is what lets the next office import still see the change and ship /
  hold / release / reverse it.
  - Owner (`pmOwn`, round 2): an existing job → its project today (`keyProj`); otherwise (a new job, or a job whose stored
    customer fits no project) → the project the FILE's customer fits. Only a customer that fits NO project goes to the picker —
    or one that fits two or more projects equally where one of them is his (then only those of his are offered). A customer that
    fits anyone's project is never offered and never linked.
  - Reasons: `other` (not one of his projects) · `unlinked` (customer not linked, left out) · `ship` (file step 9/10/11 on a job
    not yet shipped / on hold here; round 3: one already shipped / on hold here is `shippedHere`, not "would ship") ·
    `hold` (file step 12) · `release` (on hold here, file step not 12) · `reversal` (`shipRevOk`) · `shippedHere` (shipped / on
    hold / installed / complete / "Undo complete" / a shipped step here) · `draw` (new job, WO-D or drawing stage).
  - Release also covers old data: a job at 12 ON HOLD in the planner with no on-hold marker is on hold (round 2).
  - An office-only row the office import would do NOTHING to (already shipped here at the same step, already on hold …) is
    counted unchanged, not "office import needed" — `pmNoop` runs that one row through the import engine as the office would.
  - A NEW job Cienapps already has at 9 / 10 / 11 is not a skip: no import ever adds it, it is counted "not added" as in the
    office import (saying "office import needed" would be untrue — the office import would not add it either).
- Kept for his rows exactly as the office import: forward steps up to 8, auto-tag for delivery at 6 / 7 / 8, planner overrides,
  duplicates in the file, blank-step flags, A/C additions, value / title / floor / unit / sheets / delivery date.
- Off in PM mode: P-number merge plan, F5 "filtered file" warning (a PM's file is always filtered — jobs not in it are never
  touched), the drawing-stage box and `DB.drawSeen`.
- **Apply** (`pmImpApply`, round 2): (1) if he picked customers: the projects read fresh from the database; every picked customer
  must still fit no project (or, fitting two or more equally, still fit the one he picked) — if another screen linked it
  meanwhile, nothing is linked or applied and the preview is shown again with a plain message; (2) link them (`ltiLink` — a failure
  stops everything; he is told which customers were already linked, never "Nothing was changed" when one was); (3) safety backup
  "before PM upload by NAME" — always; (4) the database copy and the projects read again — a project no longer his makes its rows
  "another PM's project"; (5) the same scope worked out again; (6) shown again if it would now do something new, another PC changed
  a job it writes (that row starts on Keep, as in the office import), a row it was going to change is now left for the office
  import, or his projects changed; (7) `applyImport` with his Keep / Take choices.
- **Picks always match the screen** (round 3, `pmImpPrune`, run every time the preview is drawn): a pick that is no longer offered
  (the customer now fits a project, or fits several without the one he picked, or the project is not his any more) is dropped
  from the plan, so the picker shows "Leave out" and the plan holds no pick. Before this, a re-shown preview kept the old pick
  and every further Apply was refused with "A customer you picked has changed on another screen".
- **History:** "Cienapps import (uploaded by NAME, PM): …" (also for a due-date-only change, round 2) and new jobs "Added by Cienapps import (uploaded by NAME, PM)"; the
  line's "by" stays `(import)` (Export Changes "Ahead" reads it). One time for the whole upload. The date history "why" says the
  same. No P-number merge, no coded-WO fold, no lists-to-issue block; "procAt" stamped only on the jobs his upload added /
  updated. Sequence matching runs as after an office import — only his projects (`seqCanEdit`).
- **Office Import tab:** "⬆ Uploaded by PMs (last 7 days)" — e.g. "John Cheevers uploaded 34 work orders for Elliotts Emmet Road
  at 10:52" (added + updated jobs; earlier days "on Mon 14 Dec at …"), read from the jobs' history. Nothing stored.

## What the PM sees (phone, Chrome)
1. 🏗 PM page, top strip: green **⬆ Upload work orders** (also on his 🔢 Sequence page). Only for a PM with at least one project.
2. Picks the Cienapps export. A window opens: "⬆ Upload work orders — file.xlsx · NAME · your projects: …".
3. Preview: **"Your projects only: N new · N updated · N unchanged · N need the office import"**, then (if any)
   **"Customer not linked to a project: 'X' (N rows) → [Leave out / Your projects ▾]"** (the preview is worked out again on each
   pick), then **"Office import needed: would ship N · on hold N · back from hold N · shipment reversed N · drawing stage N ·
   already shipped/on hold here N · another PM's project N · customer left out N"** (only the non-zero parts; up to 30 rows
   listed, counts always in full), then the usual Differs / new / updated / flagged boxes with the office's Keep / Take choice
   for each due-date and delivery-date change (no "Move to" week). When his file / choices change any due or delivery date, a
   red line under the header: **"⚠ N due dates · N delivery dates will change · N booked deliveries will come off the van to be
   rebooked — check this file is your latest export"** (only the non-zero parts; follows his Keep / Take ticks). Delivery dates
   counted (round 3): every plain delivery-date change, plus a "third date" delivery row (planner had moved it) only when ticked Take.
4. **✓ Apply upload — N changes** (or **Nothing to change**, greyed, when the same file comes twice). ✕ Cancel changes nothing.
5. Result: "✓ Upload applied — your projects only: N added · N updated · N unchanged · N left for the office import · nothing
   removed" and one **Close**.
- Wrong file, both ways: an upload sheet picked under ⬆ Upload work orders → "This is an upload sheet, not a work-order export.
  Open it as an upload sheet for: [his projects ▾]" → the normal upload-sheet preview. A work-order export picked under
  **⬆ Upload sheet (before WOs exist)** (the renamed "⬆ Cienapps file") → "This is a Cienapps work-order export. Upload it as
  work orders instead?" → the work-order preview. (Office / Production Manager on the sequence page keep the old message.)
- 360–390 px: no sideways scroll (long words wrap; long lists capped with counts).

## Role
Button only when `seqVis()` and the PM has at least one project (`pmMineAny`); `pmImpFile` and `pmImpApply` check again and
refuse otherwise. Office / Production Manager use the Import tab; the Import tab stays unreachable from the PM role.

## Old screens
Nothing new in the saved data shape (history lines, the normal job fields, `procAt`, the project's Cienapps names). An old
screen has no PM button and nothing to break. An old screen that saves while a PM upload is being applied is handled by the
normal two-PC save merge, the same as an office import applied on one PC while another saves; an old (or new) office screen with
an import preview open sees the PM's changes at its own Apply ("the plan changed while you were reviewing").

## Residual risks (accepted v1)
- All PMs share one PIN and pick their name on the phone — the history line says the name picked, not a login.
- The skipped box shows WO numbers / titles of other projects that are in his own file.
- A customer link made at Apply stays even if the upload then stops (backup refused, connection lost) — it is the link he picked.
- An existing job is "his" by its current project: if Cienapps moves it to another customer, his upload carries that change
  (the Tester's a4 "real button" check records this as accepted).
- A customer that matches two projects equally: his pick links it, but the job may still be numbered by customer until the
  office sorts the two projects.
- Due dates: Take is the default (as in the office import, Garry 15 Dec "PMs can change dates and steps"). A PM file exported
  BEFORE the office's newer import still puts the older dates back if he leaves Take ticked — he is warned at the top ("check this
  file is your latest export"). If the office changed that job while his preview was open, the row starts on Keep.
- **Two PMs on the SAME project applying within about a second** (accepted-risk candidate, Garry to decide): each Apply reads the
  database fresh and keeps the higher step, but if both read before either save lands, the last save wins field by field through
  the general two-PC save merge (logged "Edited on two screens at once") — e.g. Mary's 8 replaced by John's 6. Fixing it needs a
  change to the general save merge (step = higher of the two), not done here. Tester check a3 "5b" fails on this.
- A customer that fits two projects equally, one of them his: his pick lets his rows in; the customer may still fit both until
  the office sorts the two projects (if the other project fitted only by "contains", his exact link makes it fit his).
- A job's history keeps its last 40 lines; the Import-tab note can undercount for a job with a very long history.
