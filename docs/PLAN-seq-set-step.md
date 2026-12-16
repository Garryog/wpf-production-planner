# Plan: set the step on the Project Sequence page (16 Dec 2026)

Branch `feature/seq-set-step` (cut from main 4ce7ca5). No Supabase change, nothing new in settings, no new stored fields (only the
fields the Capacity Board's step box already writes: step, storeAt, delv / delvOverride, hours / hoursSrc / hoursEstimated, the
job's history; for an office ship the board's ship fields).

## Garry's words and answers (16 Dec)
"i would like to be able to update the step in the project sequence page and that step would follow through all the pages".
1. PMs — steps up to 8 PALLETED only, on their own projects; shipping (9 / 10 / 11) stays with office and Production Manager.
2. Backwards — office and Production Manager only (PMs forward only), with a warning.
3. "Set step" for ticked rows — yes.
4. Hours at 7 ASSEMBLY COMPLETE / 8 PALLETED set by hand — come off the week's capacity straight away, on the Capacity Board and the
   sequence page, as an import does (hours typed in by hand are kept).

## The plan (Architect, approved)
1. Refactor: the board's step box 1–8 code into one function `stepSetApply(o,v,by,where,pid)`; the board calls it.
2. Hours at 7 / 8 by hand = the import's rule (`importHours`, hand hours protected by `hSrc`).
3. `seqStepAllowed(o,v,pid)` role rules, checked again inside `stepSetApply`.
4. The control in the Progress cell; dialog with one big button per step; 360 px.
5. Re-read the planner first (`freshForImport`); changed meanwhile / offline → nothing changed.
6. Confirm rules (3+ steps, 🚚 tick, back, ship).
7. History line in the board's format + "(set on the sequence page)"; aheadWho still finds it.
8. "↶ Undo step" for 10 minutes.
9. Ticked rows "🔢 Set step" (forward only, 1–8).
10. Help line in the footer; phone layout; escaping.
11. Docs.

## As built
- `stepSetApply` (board + sequence): history line `Step <old> → <new>` (+ ` (set on the sequence page)`), `o.step`, `storeStamp`,
  `stepHrsApply` (hours), `delvAuto` (🚚 tick at 6 / 7 / 8, logged, never unticks). Board toasts unchanged.
- `stepHrsApply`: new step 7 / 8 (the same test `importHours` uses) and hours not hand-set → `importHours` (0 h, src 'est'); logged
  as its own line "Hours 6 → 0 (at 7. ASSEMBLY COMPLETE — off the week's capacity, as an import does)". Moved back below 7 from
  7 / 8 with 'est' hours → `importHours` for the new step with no Hours column (WO-BI / WO-PF 1 h, no value 1 h, else the estimate
  from value) — the import itself never moves a step back, but this is what it does to such a job's hours at every import; the next
  import with an Hours column gives Cienapps' hours. Hand hours never touched.
- `seqStepAllowed`: office / Production Manager (and no role, as `delShipRole`): every step 1–11 except the current one
  (`back` / `unk` flags for the warning); PM: own project only (`seqCanEdit(pid)` and the job's project or its sequence row's
  project = pid), forward only, ≤ 8; other roles nothing; 12 never (not in MANUAL_STEPS).
- Control: `seqStepBtnHTML` replaces the step badge in Progress (the badge `.stp-b` is inside the button, so the same text shows),
  only when `seqCanEdit(pid)` and `seqStepCan(o)` (planner job, not manual, not on hold / step 12, not finished).
- Dialog `seqStepDlg`: header WO + #, floor / unit / title, "Now: …", 11 buttons (current highlighted "now", not allowed greyed with
  the reason), one line on who does what.
- `seqStepGo`: role check → confirm (`seqStepAsk`) → who (PM: "NAME (PM)") → `freshForImport()` (fail: "No connection — step not
  changed.") → the job's step must still be the one shown (else "WO-x is now at 7 (set by Ann 10:02) — step not changed", from
  `aheadWho`) → role check again → `stepSetApply` / `stepShipApply(…,'(set on the sequence page)')` → save → redraw.
- Undo (`SEQ_STEP_UNDO`, 10 min, memory, this screen): re-reads first; only jobs whose step is still the one set; untick only while
  still in To plan (no van / day / stage); hours only if unchanged since; ship: `SHIP_UNDO_K` snapshot; in-store stamp if it set it.
- Undo never leaves the planner BEHIND Cienapps (round 2, tightened in round 3): a job is left as it is and listed when an import
  / PM upload since the change has moved Cienapps' step (`cienStep` differs from what it was when the step was set) to a step
  PAST the one Undo would go back to — `seqStepCienHas`. Same rule for a step and an office ship (5 → 9, import says 7: refused).
  Cienapps unchanged since (office 7 → 5 with Cienapps at 7: Undo → 7 allowed) and imports that didn't touch the job don't block;
  the rest of a batch is still undone. On hold in Cienapps does not count (the on-hold rules handle it).
- Round 3 (coordinator, 16 Dec): the round-2 two-screen "clash fix" (`seqStepMergeFix`, run from `noteMerge`) was REMOVED. It only
  ever fired falsely (it told the office "set to 6 on another screen — your 7 was not kept" when the 6 was its own, hours later),
  never told the real loser, and missed ship-vs-step clashes. The two-screen save merge is exactly main's again ("two people
  within a second: last save wins", as the plan accepted). What that leaves is on docs/ACCEPTED-FAILURES.md (16 Dec table).
- Round 2: badge tooltip (`stepTip`, used by `stepBadge` and Deliveries' mini badge) — the planner's step, plus Cienapps' when the
  last import brought a different one.
- Batch (`seqStepBatchDlg` / `seqStepBatch`): steps 1–8 only, forward only for everyone; confirm lists `WO: old → new`, the 🚚 count,
  hours count and the rows left (already at or past, on hold, shipped, no WO yet, not in the planner, another project).

## Wording as built
- Button: "<n> <step badge> ▾"; footer: "🔢 Tap a job's step (▾) to change it — it follows through every page. …"
- Greyed reasons: "office only — moving back", "office only — shipping", "office only — its step is not a numbered step",
  "not one of your projects", "now", "already at 5" / "already at In production" (unnumbered wording: its own words).
- Badge tooltip: "Step: 7. ASSEMBLY COMPLETE · Cienapps: 5. WORK ORDER PROCESSED" (the Cienapps part only when it differs;
  was "Step in Cienapps: …", which was wrong once a step is set by hand).
- Undo left: dialog line "Cienapps has the step now — left as they are: WO-3: Cienapps now has 6 — not undone".
- Two-screen clash: main's own merge line only ("step on WO-3 was also changed by … — kept 6. JOB CUT COMPLETE").
- Confirms: "Set WO-3 from 3. … to 7. ASSEMBLY COMPLETE?" + "It goes on 🚚 Deliveries — To plan." + "Its 6h come off the week's
  capacity (as an import does)." / "⚠ This moves the step BACK. The next Cienapps import puts Cienapps' step back if Cienapps is
  further on." / shipping: the board's own text.
- Toasts: "WO-3 → ASSEMBLY COMPLETE ✓ · on 🚚 Deliveries — To plan · hours 6 → 0 · ↶ Undo step at the top (10 min)";
  "No connection — step not changed."; "WO-4 is now at 6 (set by Ann Office 09:02) — step not changed".

## Risks / limits (for Garry)
- All PMs share one PIN and pick their name on the phone — the name on the history line is the name picked (accepted 15 Dec).
- Two people changing the SAME job within about a second: both re-read before saving, but the last save wins, field by field (main's
  merge, unchanged). Checked on main 4ce7ca5 with the board's step box and Deliveries 📦 Shipped on two screens: main ALSO leaves
  (a) step 7 with the job still marked shipped (shippedAt / plShip / stepHand to 9) when the ship saves first, and (b) step 6 with
  the in-store stamp and 🚚 tick from the other screen's 7. NEW with this branch: the 0 h from the other screen's 7 / 8 can be left
  on a job whose kept step is 6 (hours come off at 7 / 8 by hand only on this branch) — until the next import / hours edit. The
  person whose step was not kept is not told when his save went in first. All on docs/ACCEPTED-FAILURES.md, pending Garry; fix
  with the general two-screen save merge (later).
- The list "processed" clock (procAt) does not start when 5 is set by hand (the board on main does the same) — pending Garry.
- Other screens see the new step at their next refresh (as every other change).
- Cienapps itself only changes through Export Changes (the office). Until then the next import never moves the planner back, except
  that a step set BACK by the office is moved forward again by an import if Cienapps is further on (the warning says so).
- Moving back below 7 by the office re-works hours from the value (as the import's rule without an Hours column) — the next import
  sets Cienapps' hours.
