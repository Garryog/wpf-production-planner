# Full audit — every page, every type of user (21 Dec 2026)

Asked for by Garry, 20 Dec: "Test everything from every page and from all types of user. Make sure planner is seamless. Make sure no bugs."

**What was audited:** the live version (main, 44d4a01) — before PR #38 (sequence moves). Five passes: A office core (board, import, export, shipped, close week, settings), B deliveries / driver / floor / dashboard / PIN screen, C cutting lists / saw / stores / drawing office, D project managers / Production Manager / pre-production, E every failing check in the test suite. All in a test copy with made-up data shaped like live (about 1,200 jobs, 300 lists, 213-row sequences). Live data was only read, never changed.

**Headline:** no fault found that loses or corrupts data on its own. No screen threw an error for any role. Speed is fine everywhere on a PC. But there are **5 High** (H1 downgraded, see its row) and about **20 Medium** faults, listed below. "No bugs" cannot be promised by testing; this is what one thorough pass found.

## High — fix first

| # | Where | Who | What happens |
|---|---|---|---|
| H1 | Cutting list window | Office / drawing office, two PCs | A list window opened earlier can bring back a row someone else deleted, and puts it under the wrong heading. It needs a part stored with a blank section under a heading. **Correction 21 Dec (Architect + read-only count on live): 0 of the 2,358 live parts are stored that way, so no live list is exposed today.** (The first version of this report said all 298 lists — that count wrongly included headings and parts with no heading above them.) Downgraded to Low; still a cheap safety-net fix. The related, real item is the accepted one: a "no cutting / no fittings / Type" tick put back by an older window. |
| H2 | Deliveries | Office vs driver | A job already ticked DELIVERED (or loaded) can still be moved to another van or day. The driver's tick then sits on the wrong booking, the job vanishes from his run, and the scorecard counts it as moved and late. Nobody is told. |
| H3 | Sequence date tools | PM / office / Production Manager | A wrong year is accepted (e.g. 2025 or Dec 2027) and the preview shows no year. The dates go on Export Changes as "Dates to change in Cienapps". Highest risk now, across the Wk 53 → Wk 1 change. On live: 3 open jobs have a delivery date before June 2026 — worth a look. |
| H4 | PINs | Everyone | Every PIN, including Admin, is sent to every device and can be read there (Settings boxes for the office; browser tools on a driver's phone). No lock-out after wrong tries. Same root as the known "no logins yet" item, but not written down as accepted. |
| H5 | Capacity Board (and Export Changes) | Office | The Hours box accepts a negative number or blank. It is saved as hand-set, so an import never corrects it, and the week's total is wrong. On live: 1 job has hand-set hours of 0 or less. |
| H6 | Sequence moves | PM / office | The faults from the 14 Dec audit. **Fixed in PR #38**, waiting for Garry to merge. |

## Medium

**Office core**
- M1 Step box on the board moves a job backwards (e.g. PALLETED → DRAWING) with no question. The sequence page does ask.
- M2 Dragging a job onto another job swaps their weeks — the job you did not touch moves too. No question.
- M3 "Mark as applied" on Export Changes clears the whole changes list in one click, no question, no undo.
- M4 A week's capacity cannot be set to 0 (Christmas shutdown): it goes back to 350 h.
- M5 Save PINs accepts the same PIN for two roles (e.g. saw = Admin).
- M6 At 1024 px wide the board's Step, Planned week and delete columns are off screen.
- M7 A job deleted on one PC comes back if another PC edits it before refreshing. Nobody is told.

**Deliveries, driver, floor, dashboard**
- M8 Dashboard tiles disagree with the scorecard: "Delivered this week" includes last week's unclosed jobs; "Moved" shows 2 where the scorecard says 1; "Never left" and "Planned this week" count differently.
- M9 The floor screen does not fit a phone (scrolls sideways about a full screen; status cut off).
- M10 A driver who reopens Chrome with no signal sees an empty screen, not his run. (His ticks are safe.)
- M11 The office's day note ("Gate code 1234…") is on the printed run sheet but never shows on the driver's phone.
- M12 After signal returns, the driver's red "NOT SAVED YET" banner stays up to 2 minutes although it has saved.

**Cutting lists, saw, stores**
- M13 Excel import / paste reads columns by position, not by heading. A sheet with columns in another order comes in wrong (qty 720, length 560, width 2) with no warning.
- M14 Excel import also lets through: qty 0, qty as text, a 99,999 mm length, a "TOTAL" row as a heading.
- M15 Saw / stores tablets: the tick box is 28 px and the "N/A" button sits beside it — a near miss parks the line in WAITING.
- M16 Saw "ON DELIVERY – NO CUTTING LIST" panel: grey text on red, close to unreadable, and it can push the real work off the first screen.
- M17 Undo on the DONE tab clears every tick on the list and does not say so.

**PMs, Production Manager, pre-production**
- M18 Spread "1 house every Friday": a bank-holiday Friday is pushed into the next week, so two houses land in one week.
- M19 The "#n" in the "To place / confirm" panel and in History is not the number the table shows (it counts shipped rows).
- M20 Another PM's project is "read-only" but ✎ Job details still lets him change its floor / unit / title.
- M21 PM on a phone: the sequence page is very long (first row 2,000+ px down behind the confirm panel), each tick redraws in about half a second, tick boxes are 26 px.

## Low (short list)
Export Changes shows "WkNaN" for a job with no due date; its Excel week labels have no year · board "33 shipped" link counts on-hold jobs · New Work Order accepts a negative value · "Re-estimate all" runs without asking · import file picker hides CSV · default PINs open a role while the database is unreachable (nothing shown, real PIN asked once data loads) · DONE tab says 75 but shows 60 · project picker count includes templates · Cutting Lists tab bar scrolls sideways at 800 px · printed list repeats material / edging in the Item cell · floor "TOMORROW" can be a bank holiday · "ALL DELIVERED" also marks drops never ticked on van · two-PC booking warning in code words · a job deleted from the board keeps its sequence number · on-hold jobs offered in "To place" · a few small buttons on phones.

## The test suite (pass E)
About 260 checks fail on main. Read one by one:
- 231 are on docs/ACCEPTED-FAILURES.md — but **only 17 were ever signed off by Garry**. 97 are out-of-date tests (Tester to re-point), 117 are real behaviour still "pending Garry", 10 of those marked "not acceptable as-is" (old pre-Stage-1 screens only).
- 21 more are out-of-date tests not on the list; 1 is a calendar-dependent test.
- 6 are small real faults nobody had listed (all Low: small buttons / 4 px overflow on phones, blank-WO chip, an open screen after a database restore, an old-screen saw view).
- Pending items that matter most: two PCs can make two P-numbers for one house; a "no cutting / no fittings" tick put back by an older window; a list name retyped during "Saving…" is dropped; "Use the waiting row" after a dropped connection (fix was promised "next pull request", not in); an old screen can wipe the van drivers.
- Side finding: since 18 Nov the reminders "📅 due moved — check week", "programmed — take it out of the nest" and the tappable "⏳ moved out — don't cut early" no longer show anywhere (the code that draws them is never called). To ask Garry whether that was meant.

## What works well
No errors on any screen for any role · import is solid (odd headers, dates, duplicates, re-import, held dates, hand-set hours, steps never moved back) · two PCs editing different fields both kept · offline edits and driver ticks saved once when signal returns · ticks on saw / stores stick and survive two tablets at once · Close week backs up first · Christmas weeks and Wk 53 handled · odd characters shown safely everywhere · sequence numbers agree across pages · read-only PMs cannot move, date or upload · prints do not cut rows.

## Not tested
Real phones and tablets (touch, gloves, on-screen keyboard) · the live Supabase functions (a copy was used) · dockets, list photos, templates, materials, project specs, the Cienapps upload-sheet path, Start the sequence (earlier rounds cover some) · prints beyond a run sheet, a cutting list and the saw sheets · restore from a backup (there is no restore button in the app).

## Suggested order
1. Merge PR #38 (H6).
2. One pull request: H1 (safety net + the "tick put back" item), H2 (moving a delivered job), H3 (year check on dates), H5 (hours box).
3. One pull request of "ask before you do it": M1, M2, M3, M17, plus M4, M5.
4. Driver / floor phone: M9–M12. Saw tablet: M15, M16.
5. Excel import heading check: M13, M14.
6. Numbers that disagree: M8, M19.
7. Tester re-points the 118 out-of-date tests; Garry goes through the 117 pending items once.
8. PINs (H4): decide — accept until logins (Stage 4), or bring logins forward.
