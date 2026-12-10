# Plan — Deliveries: shipped jobs off the page (E) + one-line cards on a van (F), 30 Nov / 1 Dec 2026

From the Architect, approved by Garry (answers 30 Nov / 1 Dec 2026). Branch `feature/deliveries-shipped-compact` (cut from
`main` at dcb8089). **No database change** — display rules and card layout only, inside the existing `orders` / `settings`.

## In plain English
- **E.** A job Cienapps (or the office) has already marked shipped / installed / invoiced no longer sits on the 🚚 Deliveries
  page. Today 68 of them clog the To plan / Later pools. The only exception: a shipped job that is on a van THIS week (or an
  earlier week not yet closed) and the driver has not ticked it — it stays on its van with a small "📦 SHIPPED" mark until
  🔒 Close week, which files it in 📚 Past weeks as "shipped — not ticked" (it is NOT sent back to To plan). Loaded,
  on-the-road and delivered cards stay exactly as now until the week is closed. Nothing is deleted or untagged — it is
  only hidden.
- **F.** A card on a van (the grid) shrinks to ONE line: tick · Unit / Floor · Customer · Title · status button · ⋯.
  When every job in a cell is for the same customer, the customer is shown once at the top of the cell instead of on each
  card. ⋯ opens the full card (everything the card shows today) in a window. Pool and Later cards are unchanged.

## Garry's words (30 Nov)
- "completed and shipped jobs cannot appear on the deliveries pages… they are clogging the deliveries page"
- "when the work orders are placed on the vehicle we need to really condense the card: location, customer and title is all
  that is needed. keep to one line if possible."

Live numbers on 30 Nov: 68 Shipped-tab jobs in To plan / Later (52 at step 9, 1 at 10, 15 at 11); 1 shipped job on a van this
week with no driver tick; 4 loaded / on the road; 4 delivered in weeks not yet closed.

## E — finished jobs off Deliveries

### Garry's answers
- Hide them.
- A shipped job on a van THIS week (or an earlier unclosed week) with no driver tick STAYS on the van with a small
  "📦 SHIPPED" mark until 🔒 Close week; then it is filed in 📚 Past weeks as "shipped — not ticked" and NOT sent back to
  To plan.
- Delivered-today cards stay as now until the week is closed.

### Why it happens today
The import and `stepShipHand` set `shippedAt` but leave the delivery tag (`delv`); `delAll()` shows every tagged job unless
`delHidden()`, which only hides on-hold jobs.

### Build
1. New `delShipOff(o)` = a Cienapps or P-number job (not a hand job) AND `woFinished(o)` AND not loaded / on the road /
   delivered (`dStage(o)===''`) AND NOT (booked on a day AND that booking's week ≤ this week).
   `delHidden(o)` = the on-hold rule OR `delShipOff(o)`. Everything built on `delAll` / `delOnPage` follows: the pool, the
   van grid, `delSelPrune`, the 🚚 badge, week-tab counts, run sheets, poster, export, driver run, floor screen — each checked.
   The import's "on hold → take off Deliveries" step keeps using the on-hold rule only (the display rule never untags).
2. Card: a small "📦 SHIPPED" tag on a shipped job still showing on a van.
3. 🔒 Close week: a job with `woFinished(o)` and no driver tick is archived with `sh:1` in its Past-weeks row, its van and
   day cleared, its tag kept, no "rebook" mark, logged "Week closed — shipped in Cienapps, no driver tick". The confirm text
   has its own count line. 📚 Past weeks shows "shipped — not ticked" for that row.
4. Wording: the comment by `isShipped`; the "set step by hand" confirm → "it leaves Deliveries unless it is on a van this
   week"; the Shipped tab note; the Shipped card pill uses `delOnPage(o)`.
5. Known bug (also on main): a job brought back from Shipped (`shipBack`), delivered again, then its week closed, comes back
   as live (sequence, Capacity Board, capacity totals) — `woFinished` ignores `delDone` once `shipBack` is set and Close week
   clears `delDelivAt`. Fix at Close week only: when it archives a DELIVERED job that has `shipBack`, clear `shipBack` and
   put it back on the 📦 Shipped tab (logged "delivered again — back to Shipped"). Test added.

### Must not change
Loaded / on-the-road / delivered jobs stay on their van until the week is closed; on-hold behaviour; brought-back jobs stay
until delivered again; ↩ Back to Deliveries from Shipped and Past weeks; hand jobs (`settings.delx`); nothing deleted;
`delv` / `delVeh` / `delDay` not wiped by the display rule; Export Changes unaffected.

## F — one-line card on a van

### Garry's answers
- Line = tick · Unit / Floor badges · Customer · Title + status button.
- When every job in a cell is for the same customer, show the customer ONCE at the top of the cell and leave it off the
  cards (otherwise on each card, cut short with "…").
- WO number off the line (kept in the hover title and the detail window).
- Pool and Later cards unchanged.

### Build
1. The status-menu click body (`[data-dd]`) becomes its own function `delStatusMenu(o)`.
2. `dchipVan(o)` is used when `dchip(o,true)` is called (the van cells already pass `true`; ignored today). The outer div
   keeps class `dchip` (+ `dchip-v`), `data-dw`, draggable, and the colour / stage / selected / green-strip classes, so
   select, drag, ⤵ Place, `[data-dd]` and colours work unchanged. One flex row, no wrap, "…" when too long, full text in
   the hover title. Contents: tick; small Unit and Floor badges (separate, never run together); customer (bold; left off
   when the cell heading shows it); title; ONE ⚠ dot only if something needs attention (on hold, date moved after loading,
   site not confirmed, no list, 📦 shipped) with the reasons in its hover title; status button (· / L / D / ✓, at least
   32 px); a ⋯ button.
3. ⋯ opens `delCardDlg(wo)`: the full card as today — WO + step badge, ⓘ readiness, status, list badge / ＋ List, due date
   + date options, ↩ Return to pool (the × action), stage line with who / when.
4. Hand jobs (no floor / unit): reference + title.
5. CSS for the one-line card; on Android Chrome the grid still scrolls sideways and tap targets are ≥ 32 px.
6. Cell customer heading.

### Must not change
Drag and tick-to-select; ⤵ Place; 🚚→ Dispatch van; proof photos; driver per van; "✓ COMPLETE DELIVERY"; the driver's own
run screen; run sheets, poster, export; Mark Loaded / Dispatched / Delivered names and stamps.

## Tests
Existing Deliveries tests whose expectations change because of E (shipped jobs used to stay on Deliveries) or F (new card
markup on a van) are listed in the Coder's report — none are changed silently. Full suite run and compared with `main`.

## Round 1 (Tester, 1 Dec) — rule changed
A shipped job stays on its van only when the booking's week is not later than the week it shipped (shippedAt; Cienapps 9–11 with
no shippedAt = this week). A booking in a later week never shows (now or when that week comes); Close week of that week files it
"shipped — not ticked". Booking a shipped job onto a later van is refused ("use ↩ Back to Deliveries on the Shipped tab first").

## G — one line per work order everywhere, and 📦 Shipped on the board (Garry, 3 Dec 2026)
Garry: "the cards in the delivery board are way too big. i want to change everything to one line per work order. what i want is the
Customer, Title, floor, unit, WO status, list added or +list. i need to be able to update the status on this board to shipped and it
fall off the board. the page is way too long at the moment."

**What each card shows (as built):**
- **To plan / Later (row):** tick · Customer · Title · Floor · Unit · step (Cienapps status badge) · list ("📋 list" opens it /
  "＋ List" when the person can add one / "⊘ none" / "✕ no list") · status button (· L D ✓) · ⋯. Aligned columns, about 32 px high.
  To plan is grouped by customer, so inside a customer group the heading is the customer and the row leaves the column out (Later
  and the "rebook" group keep it). On a wide screen the rows flow into two columns (top to bottom). On a phone a row stays one
  line and the pool scrolls sideways inside its box.
- **⋯ turns red** when something needs a look (on hold, shipped not ticked, date moved after loading, delivery date moved, site not
  confirmed) — the reasons are its hover text. Rebook wording ("📅 date moved — rebook" etc.) is in the row's hover text.
- **Van cell (one line, never wraps):** customer heading once when the cell has one customer · then per job: tick · U (unit) ·
  F (floor) · Title… (with "Customer —" in front when the cell has several customers) · short step ("8 PALL", full text on hover) ·
  list (📋 / ＋ / ⊘ / ✕) · status (· L D ✓, 📦 when shipped and not ticked) · ⋯. The title is shortened first.
- **⋯ window (unchanged full card):** WO + step, ⓘ readiness, status, list badge / ＋ List, due date + date options, → Wk / Move to
  week…, × take off board / return to pool, site-ready chip, history, and "Tick to book / move". The WO number is only here and in
  the hover text.
- Readiness / loaded / on the road / delivered colours stay on the row.

**📦 Shipped:** in the status menu for Cienapps and P-number jobs not loaded / on the road / delivered (not hand jobs, not on hold),
and "📦 Mark shipped (n)" in the blue bar. Same as setting 9 JOB SHIPPED by hand (step, shippedAt, logged, Export Changes); the job
leaves Deliveries at once, even off a van this week. Close week files a booked one "shipped from Deliveries by <name>". A 10-second
"↩ Undo" bar puts back exactly what it had.

**Page length (fixture: 61 jobs to plan + 60 booked across 6 vans Mon–Fri):** PC 1366 px 5,199 → 3,019 px; 1920 px 5,199 → 2,973 px;
phone 390 px 18,130 → 4,544 px.

**Deviations to confirm with Garry:** two columns of rows on a wide screen; on a van line Unit and Floor are "U 12" / "F 1" (full words on hover) — with the words there is
no room for the title; the van grid is wider (about 265 px a day), so at 1366 px it scrolls sideways inside its panel; the Deliveries
page uses up to 1900 px on a wide screen. A loaded / on-the-road job cannot be marked shipped here (the driver's tick decides).

## Round 2 (Tester, 3 Dec) — fixes
- **Who can use 📦 Shipped on Deliveries:** office and Production Manager only (explicit role check). **Garry to confirm** the
  Production Manager — he has no step drop-down to set 9 by hand elsewhere.
- Phone (≤ 480 px): a To plan / Later row puts tick · status · ⋯ first, so the status and ⋯ are on screen without scrolling the row.
- The ship confirm warns when a cutting list is not finished ("WO-x still has not cut yet · fittings waiting on stock · 2 lines
  waiting — they come off the Saw and Stores lists when it ships"). A warning, not a block.
- Each ship has its own ↩ Undo line for 10 s (a second ship does not lose the first).
- Shipping a brought-back job from the board clears its "brought back" mark, like every other ship path.

## Garry, 4 Dec 2026
- "work order number needs to be with all jobs on delivery page" — built: the WO number is the first thing after the tick on every
  row. To plan / Later / rebook rows: tick · WO · (Customer) · Title · Floor · Unit · step · list · status · ⋯ (a hand job shows its
  reference there). Van rows: tick · WO · U · F · Title… · short step · list · status · ⋯ — the title shortens first. To make it fit,
  the van day columns are wider (about 320 px), so the van grid scrolls sideways inside its panel at 1366 and 1920 px. Phone rows:
  tick · status · ⋯ · WO · rest. Later / rebook rows (with the customer column) stay in one column.
- **Confirmed:** office and the Production Manager can ship from the board; any step can be shipped, with the cutting-list warning.

## Hotfix, Garry 4 Dec 2026 (after go-live): shipped jobs NEVER show on Deliveries
Garry: "job shipped is still appearing on delivery page." Live: (a) 8 Aspect Athenry jobs at step 9 on vans in the week of 16 Nov
(loaded / dispatched / delivered) — that week was never closed; (b) 6 jobs set to 9 by hand while booked this week, no driver tick
(shown with 📦 by the old exception); (c) ~14 jobs at 9 / 11, no van, delivered in the pool, never closed.
New rule (replaces the round-1 / E exceptions): a job on the 📦 Shipped tab, or at Cienapps 9 / 10 / 11 and not brought back, never
shows on Deliveries — booked, loaded, on the road or delivered, in any week; driver run, floor screen, prints, export and counts
follow. Display only — nothing wiped. Delivered by the driver but NOT shipped (Cienapps still 7 / 8) stays green on its van until the
week is closed, as before. 🔒 Close week still files the hidden ones for their week (delivered → "delivered", otherwise "shipped —
not ticked" / "shipped from Deliveries by …"), clears van / day, no rebook; a past week holding only hidden bookings keeps its tab so
it can be closed. Delivered-in-the-pool jobs with no delivered time are filed by the first week closed, as before.
