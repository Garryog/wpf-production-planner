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

Architect defaults (Garry to be told, not changed by him):
1. A NEW work order at drawing stage (WO-D or step 1 / "drawing") is skipped — "office import needed — drawing stage".
2. The PM sees date changes but has no "Keep" choice and cannot move a job to another week — the usual defaults apply (Take the
   Cienapps due date; Keep where the planner had moved the date; a delivery date the planner moved is kept).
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
  - Owner: an existing job → its project (`keyProj`); a new job → the project its customer is linked to, else the PM's pick.
  - Reasons: `other` (not one of his projects) · `unlinked` (customer not linked, left out) · `ship` (file step 9/10/11) ·
    `hold` (file step 12) · `release` (on hold here, file step not 12) · `reversal` (`shipRevOk`) · `shippedHere` (shipped / on
    hold / installed / complete / "Undo complete" / a shipped step here) · `draw` (new job, WO-D or drawing stage).
  - A NEW job Cienapps already has at 9 / 10 / 11 is not a skip: no import ever adds it, it is counted "not added" as in the
    office import (saying "office import needed" would be untrue — the office import would not add it either).
- Kept for his rows exactly as the office import: forward steps up to 8, auto-tag for delivery at 6 / 7 / 8, planner overrides,
  duplicates in the file, blank-step flags, A/C additions, value / title / floor / unit / sheets / delivery date.
- Off in PM mode: P-number merge plan, F5 "filtered file" warning (a PM's file is always filtered — jobs not in it are never
  touched), the drawing-stage box and `DB.drawSeen`.
- **Apply** (`pmImpApply`): (1) link the customers he picked (`ltiLink` — versioned write to `projects`, retried; a failure stops
  everything, nothing applied), (2) safety backup "before PM upload by NAME" — always, (3) load the database copy, (4) the same
  scope worked out again on it (his projects re-read), (5) shown again if it would now do something new or another PC changed a
  job it writes, (6) `applyImport`.
- **History:** "Cienapps import (uploaded by NAME, PM): …" and new jobs "Added by Cienapps import (uploaded by NAME, PM)"; the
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
   listed, counts always in full), then the usual Differs / new / updated / flagged boxes — dates show "Cienapps date taken" or
   "planner's date kept", no Keep / Move choices.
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
- An existing job is "his" by its current project: if Cienapps moves it to another customer, his upload carries that change.
- A customer that matches two projects equally: his pick links it, but the job may still be numbered by customer until the
  office sorts the two projects.
- Due dates: Take is the default (as in the office import) — a booked delivery whose due date moves comes off the van to be
  rebooked, without a per-job choice for the PM.
- A job's history keeps its last 40 lines; the Import-tab note can undercount for a job with a very long history.
