# Saw and Stores show only scheduled work (2 Dec 2026)

Branch: `feature/saw-stores-scheduled` (from `main` dcb8089). No Supabase change. Nothing in the database is changed or deleted —
this is a display rule only.

## Garry's words (2 Dec)
"We need to clean out the saw and stores pages. We need to start clean. Any jobs that are at shipped stage should not appear on
these pages." … "Jobs only appear on saw and store page when they are scheduled for delivery. Only other time is when a job is sent
directly to saw." Stores: "same as saw. only jobs that are scheduled for delivery."

Clarified: "scheduled for delivery" = the job is **booked on a van and a day** on 🚚 Deliveries (any week). A job only ticked 🚚 and
still in "To plan" does NOT count. A list **sent** to the saw (the existing Send action on Cutting Lists) shows on BOTH Saw and
Stores straight away, booked or not.

## In plain English — what changes
- **Saw and Stores only show lists for jobs booked on a van and a day.** Lists for shipped jobs, and lists for jobs nobody has booked
  yet, are no longer on those pages. They are not deleted or archived — they are still on the Cutting Lists page as now, and come
  onto the Saw / Stores the moment the job is booked on a van.
- **Sending a list** from the Cutting Lists page (➜ Send to saw & stores) puts it on the Saw AND the Stores straight away, even with
  no booking. It stays until the work is finished (the job ships, or — for a list with no work order — both sides are signed off).
- **Snag lists** with a deliver-by date work exactly as today.
- **Work already started never vanishes.** If a list has lines ticked, lines waiting on material / released, or is signed off on a
  side, it stays on that side's page while the job is live — even if the booking is later taken off the van.
- **Booking taken off a van** (job back in the pool): if nothing was started on the list on that side, it leaves that page again.
  If lines were already cut / got out, or the side was signed off, it stays (signed off = in DONE, as now; part done = in TO DO).
- **A list whose jobs have ALL shipped never shows** on Saw or Stores (TO DO, Work ahead, DONE, WAITING, the sheets panel, the
  printed sheets, the Management tiles) — sent or not.
- **Dates come from the van booking.** For a booked list the "cut by / pick by" date is the working day before the earliest van day
  of its live booked jobs, and the TO DO / Work ahead / overdue split follows that. Old due dates of shipped houses no longer make a
  list "⚠ OVERDUE". The card shows the booking, e.g. "🚚 Volvo Tue 2 Dec".
- **Mixed lists** (some houses shipped, some not): the shipped houses get a grey "SHIPPED" tag on their work-order chip.
- **"Jobs waiting for a cutting list"** on the Saw: only booked jobs (the red "ON DELIVERY – NO CUTTING LIST" box). Photo lists
  follow the same booked rule.
- **Empty page** says: "Nothing scheduled — lists appear here when the job is booked on a van on 🚚 Deliveries, or when a list is
  sent to the saw."
- **Stores "Send fittings to site"**: lines of shipped jobs are hidden behind an "Include shipped jobs" tick (off by default).
- **Cutting Lists page**: each list row gets a small chip saying where it stands — "On saw/stores: 🚚 booked Tue 2 Dec", "On
  saw/stores: sent", "Not on saw/stores yet — not booked", etc. The ➜ Send button is on every live list not yet sent, and its
  question says it "shows on Saw and Stores now".
- **No "Start clean" button** — the rule itself cleans the pages.

## What must NOT change
Lists page contents (apart from the new chip and the Send button), Shipped tab, Items sent report, Dockets list, Capacity Board
(incl. "📦 n waiting"), Deliveries, project sequence, `woFinished`, `listFinished`, on-hold parking, snag lists with deliver-by,
ticking / N/A / Release all / sign-off / Undo on the bench. No list or line is ever deleted or archived by this change.

## Go-live note
Saw / Stores tablets still open on the old version keep showing the old (full) view until they are reloaded. Reload every
Saw / Stores screen after the deploy.

---

## Technical

### One rule — `listOnBench(l, mode)` (mode 'saw' | 'fit')
In order:
1. `l.deliverBy` set (snag list) → **true** — today's behaviour exactly (c).
2. Every tagged WO `woFinished` (or missing) → **false** (all finished never shows).
3. (a) Any tagged WO is live (not `woFinished`) and **booked**: `woBooked(o)` = `o.delv && o.delVeh && o.delDay && !delHidden(o)` —
   the same test the Deliveries page uses for a job on a van and day (`delAll()` = `delv` and not hidden; planned =
   `delVeh && slotIn(...)`, a booking = a day) → **true**.
4. `listFinished(l)` (no WO, both sides signed off) → **false**.
5. (b) `l.sentAt` → **true**.
6. (d) `listStarted(l, mode)`: signed off on that side, or a line ticked on that side, or a waiting / released line on that side →
   **true**.
7. Otherwise **false**.

`workLists(mode)` = `lists()` minus `listParked` (unchanged) and, when a mode is given, `listOnBench(l, mode)`.
Callers: `renderWorkList` (mode), `sheetNeedHTML` ('saw'), `workListFor(mode)` (prints), `renderDash` ('saw' / 'fit').
`allHolds(modes, st, bench)` — with `bench` true each hold row is kept only when `listOnBench(l, row's mode)`; used by the
Saw / Stores WAITING tab and count, and the Management "waiting on material" tile. The Cutting Lists page / Production view of
holds pass no flag and are unchanged (parking is not applied to holds, as today).

### Dates on the bench — `listDueKey(l, bench)`
New optional flag (all other callers unchanged → Lists page, locking, "lists to issue" unchanged). With `bench` and no `deliverBy`:
- earliest `slotDate(o)` among live booked WOs, if any (`listBookDay`);
- else the earliest `dueDate` among live WOs (finished WOs ignored when a live one exists), else today's rule.
`listDeadline(l, bench)`, `listOverdue(l, bench)`, `dueToday(l, t, bench)` and `sheetNeed(..., {bench:true})` pass it on. Cut-by
stays "the calendar day before"; `cutTodayEnd` keeps the weekend / bank-holiday rule as today.

### Cards
- Booking chip `🚚 <van> <day> <date>` (`slotLblO` of the earliest booked live WO) next to the CUT BY / DELIVERS chip.
- Grey `SHIPPED` chip on the WO chip of a finished house in a list that still shows.
- Empty state (nothing now, nothing later, no photo jobs): the text above.

### Photo lists
`phBench(mode)` = `phJobs()` that are booked, or done on that side (stays in DONE). Used by `phOpen`, `phDoneRows`, `phPrintFor`.
Dates via `phL(o)` with the bench flag (booked day).

### Saw "waiting for a cutting list" line
`waitListHTML` keeps only `woBooked` jobs (= the red box). The Management / Production tiles keep the old `listsNeeded(true)` rule.

### Stores Send to site
`dkSendDlg`: rows of lists whose tagged WOs are all finished are hidden unless the new "Include shipped jobs (n)" tick is on (off
each time the dialog opens). Unticking it drops any hidden rows from the selection; Tick all ticks only the rows shown.

### Cutting Lists page
- Chip per live list row (`lsBenchChip`): booked / sent / snag / started / on hold / shipped / not booked.
- ➜ Send shown on every live (not archived, not template) list not yet sent and not finished (was: drafts only). Confirm:
  "Send … to the saw and stores? It shows on Saw and Stores now, even if the job is not booked on a van. …". The database's
  `list_set_done` 'send' already accepts a locked list (it only sets `sent_at` and `locked`).

### Tests
`tests/sawstores/sched1-*.test.js`: (a)–(d), all-finished never shows, mixed list tag + dates from the booking, booking removed,
sent list on both sides, snag unchanged, parked unchanged, WAITING tab, prints / sheets / tiles, booked-with-no-list line, phone
360 px, nothing written to the database by merely viewing. Existing tests that assume every list shows get the minimal fixture
change (book the job on a van, or mark the list sent) — listed in the report.

---

## As built (Coder, 2 Dec)
- **Booking removed — decided behaviour:** "started" is per side. If nothing was started on that side (no line ticked, no line
  waiting / released, not signed off) the list leaves that page. If anything was started, it stays on that side while the job is
  live: part done → TO DO (dates back to the old due-date rule), signed off → DONE as now. So a list cut on the saw but not
  touched by stores stays on the Saw only. Undo of a sign-off never makes a started list vanish.
- **Send:** shown on every live list that is not sent and not finished (was: drafts only), labelled "➜ Send to saw & stores",
  asks first. The database already accepted Send on a locked list (it only stamps `sent_at`).
- **Snag lists** keep today's rule exactly, even when tagged to a shipped house (their old due date still counts).
- **Saw "waiting for a cutting list":** only the red "ON DELIVERY – NO CUTTING LIST" box is left (booked jobs); the amber line no
  longer appears on the saw. A job with a van and day but not ticked for delivery (`delv` off — not on the Deliveries page) is not
  "booked" (the old red box counted it).
- **Lists page chip** also says "(the saw sees it once it is checked)" when the check switch is on and the list is unchecked.
- **Test support:** `tests/sawstores/book-due.js` books a fixture's jobs on a van ON THEIR DUE DATE, so every date older tests
  check is unchanged. `WPF_BENCH_PROBE=1` (harness) prints every list the rule keeps off the bench — used to find checks that went
  quiet. Screen-for-screen "same as main" checks set aside this ONE rule (named ALLOWED DIFFERENCE), everything else still compared.

## Results (2 Dec)
- New: `tests/sawstores/sched1-rule.test.js` 34/34, `tests/sawstores/sched2-views.test.js` 15/15.
- Full suite (416 files, fake database, one file at a time): 10,675 pass / 253 fail; after re-running the 15 files changed or
  fixed after that run, one at a time: **10,731 pass / 236 fail — main (dcb8089) 10,678 / 236.** No check fails here that passes
  on main, except `stores-docket/attack2-cancel` "Items sent report still lists the 10 Taps…", which fails on main too when run
  today (date rot: the report range ends 30 Nov, the fake database stamps today's real date). `stage1/t4-fleet-offline` passes
  here and failed on main (timing).

## Tester round 1 fixes (2 Dec)
- Undo of a sign-off: a side that was ever signed off / sent back (the list's own history, or this tablet's unsent sign-off / Undo)
  counts as started, so Undo puts the list back in TO DO instead of making it vanish (old mode: an Undo now writes a history line).
- A job a Cienapps date change (or "not delivered") took off the van and still waiting to be rebooked (`delRebook`, ticked, no day)
  counts as on the bench: the card says "🚚 taken off the van — to be rebooked" (red), cut-by from its new due date, until it is
  rebooked (the booking clears `delRebook`) or untagged from delivery. A rebook job left in the pool by hand keeps this until then.
- `lsLocked` uses the bench date (van day), the same as the queue.
- Lists chip names the side for "work started" (saw / stores / saw and stores); a rebook job shows "taken off the van — to be rebooked".
- A SENT list on a WO not in the planner (hand job, typo) shows — a missing job is not a shipped one; unsent stays hidden.
- Attach toast says "on the saw and stores queues now" only when it is.
- **Known limit:** with the lists switch OFF (old mode) there is no Send action, so an unbooked list can only reach the bench by booking.

## Merged onto the shipped-off branch (10 Dec, branch feature/saw-stores-van-or-sent)
Garry, 10 Dec: "saw/store only see when on a van or when straight to saw button is used" — this plan, unchanged, on top of
PR #28 (shipped jobs off Saw / Stores). How the two rules meet:
- `listBenchWhy` order: snag list → **all jobs shipped (`listShipOff`) = never** → booked (live job on a van + day) → taken off
  the van, to be rebooked → no-WO finished → sent → started. So shipped wins over sent, started and a leftover van booking.
- `listShipOff` (PR #28) is the one "all shipped" test: at least one tagged job found, every found one `woFinished`. A sent list
  whose only WO is not in the planner still shows (nothing found = not shipped). `listAllFin` folded into it (Send to site tick).
- `workLists(mode)` = lists on that bench + (DONE only) a side signed off on a shipped list, shown with "📦 job shipped" instead
  of Undo (PR #28). TO DO / work ahead / prints / tiles open counts need `listOnBench`. `workLists()` with no mode keeps PR #28's
  meaning.
- WAITING: the bench view (`allHolds(..., true)`) keeps rows of lists on that bench only; the Cutting Lists page / office view
  keeps PR #28's rule (a shipped list's waiting rows don't count). PR #23's "office holds view unchanged" check is re-pointed.
- Snag lists keep their old rule even when tagged to a shipped house (PR #23's decision, still open for Garry) — PR #28 alone
  took them off; the Capacity Board / Lists page still ignore their waiting rows (PR #28).

## As merged — Tester round 1 on the merged branch, fixes (10 Dec)
- **Cut-by = the WORKING day before the van day** (ROADMAP 10 Dec). `listDeadline(l, true)` for a booked list (no deliver-by) =
  `prevWorkDay(listBookDay(l))`: Monday van → Friday; weekends, bank holidays and Christmas (`IE_BANK_HOLS`) skipped. Replaces
  "cut-by stays the calendar day before" above, for booked lists only. One function for the card, Print today / Next 3 days,
  the sheets panel, the queue split (`dueToday`), `lsLocked` and the Management tiles. What the saw cuts on which day does not
  move (`lsSawDay` / `cutTodayEnd` already did this for the queue); only the printed / shown date and "⚠ OVERDUE" on a weekend /
  bank-holiday morning follow it. Unbooked lists on the bench (sent, rebook, started) and every non-bench screen (Lists page,
  "lists to issue", photo-list dates without a booking) keep the calendar day before.
- **"Make new list from this"** on a list that was on Saw / Stores because it was SENT or work had started (not booked, not a
  snag list, not all shipped — `lsReplCarry`): the database's save (`save_list_revision`) cannot stamp `sent_at`, so right after
  the save archives the old list, the new list is sent with the same queued call as ➜ Send (`list_set_done` 'send'). Toast adds
  "The new list is sent to the saw and stores in its place." The saw shows the existing "🆕 NEW LIST ISSUED – … replaces …" line.
  The save itself needs a connection (nothing saved offline, as before); if the Send call fails after the save it stays in the
  device's queue and is retried (save bar shows it); a refusal says "Not saved — the database refused it" and the list shows
  "Not on saw/stores yet — not booked" with its ➜ Send button. Until the Send lands (normally seconds) the saw does not show it.
  Only when the old list was archived by this save (not "left with the saw").
- **On-hold job:** no ➜ Send button on a list whose job(s) are all on hold (chip "Not on saw/stores — job on hold" only). A stale
  page that still sends it is told "the job is on hold: it shows on Saw and Stores when it comes off hold."
- **Rebook wording** (saw card and Lists chip): back from hold → "⏸ back from hold — to be rebooked"; not delivered at Close week →
  "🚚 not delivered — to be rebooked"; Cienapps date change → "🚚 taken off the van — to be rebooked" (unchanged).
- Left as is for Garry: a snag list on a shipped house stays on the saw; lists with trial ticks stay as "work started".
