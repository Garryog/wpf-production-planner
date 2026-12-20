# WPF Production Planner — roadmap and decisions

## Build order (agreed 22 Oct 2026, after the full four-agent audit)
1. Stage 1 saving fix → go live with OFFICE + SAW + STORES only (2–4 named people, ~2 weeks).
2. Saw/Stores N/A + sheets panel (after re-test and re-review).
3. Stage 2 safer imports (incl. "shipped ≠ complete", A/C suffix matching, snag WOs not removed).
4. Safe before Stage 3: Zebra labels, Office "Material to order", Stores "Items sent" report, CNC calendar + forklift in their OWN new table.
5. Stages 3 + 4 designed and built TOGETHER (per-row tables with access rules from day one; private photo bucket; one login per person).
6. Roll out to drivers and PMs; then snags, "Snags & follow-ons" bin, per-item delivery proof.
7. Cutting-list templates, project material lists, locked revisions.
8. Fitters view / fitter management. Cienapps API bridge when available.
Rule: cap each release at one area of the floor. Nothing new is decided until the floor has used the last release.

## Decisions
- Cienapps "shipped" = left the factory only. The work order stays in the planner through delivery AND installation (fitters stage); only the planner marks it complete.
- Logins for the wide rollout: one per person (simple PIN per person), needed for drivers-see-own-runs, office-can't-tick-for-drivers, and the change log.
- Pilot group: office + saw + stores first.
### Saw/Stores release decisions (21 Oct 2026)
- Saw label printer: Zebra ZD420 (direct thermal, 203 dpi, 104 mm max print width; label size, connection and saw device TBC).
- Labels: per-line print AND a group print (print labels for all lines on screen / selected lines in one go).

### Stores report + Driver POD decisions (21 Oct 2026)
- Stores "Items sent" report: per customer/project, by date — date, WO, item/list, who got it out, delivered yes/no; print + Excel.
- Driver: tick + photo PER WORK ORDER (extra photos optional); photo gets a burned-in date/time stamp; driver name recorded. No typed name or signature for now.
- Drivers only see their own deliveries. Two drivers on one run: each picks their own name from the staff list; both recorded on the run; either can tick/photograph.

### Delivery proof decisions (21 Oct 2026, supersedes earlier POD note)
- Snags are the main delivery problem; full kitchens are usually fine unless the site isn't ready.
- Kitchens (full jobs): tick "Delivered to location" is enough; photo optional. "Site not ready" option with photo of where it was left.
- Snags: each snag item is its own line on the driver's run (own section whether on a kitchen run or a separate run). Per snag: tick + stamped photo in place + one-tap "handed to" name. "Couldn't place" = reason list + photo; logged on the run, assigned to nobody, but VISIBLE to PM (own projects), Production Manager (all) and Office (Deliveries tab).
- Driver's snag tick + photo automatically marks the snag "delivered" on the PM's snag table (raised → in production → on van → delivered with photo).
- Weekly summary per driver: snags delivered, placed vs couldn't place, reasons. Records are permanent; drivers can add, not delete. Office must not tick "delivered" on a driver's behalf.
- Proof of delivery visible to Production Manager and PMs.

### Future phase: Fitters view / fitter management (noted 21 Oct 2026 — not yet planned)
- Fitters get their own view. Delivered snags, with photo and site location / "handed to", must appear on the fitter's view for their project.
- Fitter management is a major area for the next phase after saving, saw/stores, cutting lists/snags, deliveries and CNC/forklift. Design the snag and delivery data so a fitter view can read it without rework.
- ZD420 spec confirmed (sheet from Garry): 203 dpi, 104 mm max print width, USB standard (Ethernet/Wi-Fi/Bluetooth optional), ZPL + EPL. It will be the DEFAULT printer on the saw's PC → use label-sized HTML print page + Chrome kiosk-printing (no dialog). ZPL via Browser Print only if barcodes need to scan.
- Label contents (confirmed 21 Oct): WO, project/customer, house or room, part name, L × W, material, edging, quantity. Per-line print + group print. No barcode requested. Label size: see Decisions 3 Nov 2026 (101.6 × 63.5 mm).
- Missing items (N/A → WAITING), confirmed 21 Oct: one tap, no reason asked. Waiting rows surface on the Production Manager view (count per material, he chases) AND on an Office "Material to order" list (purchasing). Anyone on Saw/Stores releases via "Release all" per material. Dispatch with rows waiting: warn but allow (part-load warning); driver's run and delivery note must show what's missing.
- Incomplete deliveries (confirmed 21 Oct): a job ships with WAITING lines → driver's run shows "N items to follow" and the delivery note lists them for site. Job state "delivered, N to follow" (not complete). When the waiting lines are released and ticked done, they drop into the SAME bin as snags ("Snags & follow-ons") on Deliveries and the driver's run, as per-line items (project, apartment, item) with tick + photo + handed-to. Job is COMPLETE (board green) only when every line incl. follow-ons is delivered. Board: amber waiting → blue to-follow → green. Production Manager view gets a "To follow" count.

### Audit follow-up answers (22 Oct 2026)
- Snags: Cienapps's snag system isn't working, so the PLANNER owns snags end to end (raise → cutting list → delivery → closed). No Cienapps WO is required for a snag; if one exists later it can be linked, but the planner must never depend on it.
- Cutting-list revisions: unchanged lines keep their ticks; changed lines reset and are flagged so the saw sees exactly what changed.
- Driver photos: private (logged-in users only) from Stage 4.
- CNC sheet counts: Cienapps already works out sheets from m² (approximate). Use that figure from the Cienapps export as the sheet count for the CNC calendar and forklift view; the planner's own m²/5.75 calc is the fallback/cross-check for lines Cienapps hasn't counted. Johnny's sheet is the source of machine + date + material split.

### Decisions 22 Oct 2026 (before Garry's holiday 23 Oct – 2 Nov)
- Stage 1 go-live waits until Garry is back (3 Nov). Nothing merges to main while he is away; agents plan/build/test on branches.
- Shipped jobs move OFF the main board to a "Shipped" tab (kept until installation is complete; searchable; a job returns to view when it has follow-ons/snags — **replaced 10 Dec 2026 (Garry): a shipped job drops off every other page straight away and never comes back onto the board for a waiting line**).
- Cutting/fittings lists are the MOST CRITICAL part of the move to the planner. Production Manager must see: structured saving, a database of lists, create a new list, template lists per project (per type), pick a project's list and attach it to a work order — seamless.
- Templates are created/maintained by the Production Manager and the design office; everyone else picks and attaches.
- Authority while away: agents may BUILD the cutting-list system on top of the Stage 3 design (new tables, permanent line IDs) following the Architect's plan without further sign-off; Garry reviews plan + build + tests on 3 Nov.
- Holiday-week work order: (1) Architect plans cutting-list system + Stage 3 tables; (2) Stage 2 imports incl. Shipped tab; (3) build + test cutting-list system; (4) Saw/Stores re-test + Manager re-review; (5) labels if label size arrives.

### CNC planning decisions (22 Oct 2026)
- Two stages per job: PROGRAMMED (Johnny nests/programs it — his strike-through) and CUT (CNC operator ticks on the planner, per job per machine; = Cienapps "cut" stage).
- Machine assignment: Johnny decides, but the planner must plan by sheet count per machine per day AND by material colour — group same-colour jobs on a machine/day to minimise colour changes. Dates still matter.
- Cut-by date today = Cienapps due date minus 7 days.
- Capacity: 30 sheets/machine/day when all one colour; each colour change that day reduces it (3 colour changes → 26 sheets). Per-machine numbers adjustable in Settings; per-day overrides.
- Carry-over: unfinished sheets roll to the next day on the same machine, flagged "carried over".
- Johnny's sheet: read AUTOMATICALLY from SharePoint (Microsoft link / Power Automate), not manual upload.
- CNC auto-plan priority: COLOUR FIRST within a 2-day window (a job may move up to 2 days early/late to join its colour on a machine), then cut-by date; never later than cut-by + 2 days.
- Stock levels: not yet; forklift view shows need only.
- CNC floor screens: one PC/tablet per machine; the operator ticks CUT on that machine's screen.
- Stage 2 addition (22 Oct): a Cienapps import that brings a job in at "Assembly complete" or "Palleted" automatically puts it on the delivery board (delv=true; no van/day assigned; never untags; preview shows "N auto-tagged for delivery").
- Auto-tag in the planner too (Garry, 4 Nov): "in planner when step is updated to assembled or palleted it is auto ticked for delivery". The board step dropdown (the only place the planner sets a step) ticks delv=true on a move to 7 or 8 (pool, no van/day; never untags; a job already tagged keeps its van/day; a hand-untag at that step or later is respected, same as the import; shipped jobs left alone), logged "Auto-tagged for delivery — step changed to 8. PALLETED by X". Go-live gap: one-off Deliveries button "Tag assembled/palleted jobs for delivery (N)" (office, asks first) ticks every job already at 7/8 not yet tagged. On hold still hides a tagged job from the board.

### Cienapps status ladder (exact wording, from Garry's screenshot 22 Oct 2026)
1. DRAWING · 2. NO SITE MEASURE DONE · 3. READY FOR UPLOAD · 4. READY FOR PRODUCTION · 5. WORK ORDER PROCESSED · 6. JOB CUT COMPLETE · 7. ASSEMBLY COMPLETE · 8. PALLETED · 9. JOB SHIPPED · 10. INSTALLED TO BE INVOICE · 11. COMPLETED AND INVOICED · 12. ON HOLD / DELETE
Rules: rank by the leading number. "Shipped" = step 9 only (left the factory → Shipped tab). Steps 10 and 11 = installed/invoiced → Shipped tab, marked installed/complete respectively. Step 12 ON HOLD / DELETE → never removed; flagged "on hold" and taken out of week totals until it changes. Auto-tag for delivery = steps 7 and 8. Step 5 WORK ORDER PROCESSED = Johnny has programmed it (CNC "programmed"); step 6 = CNC "cut". Note "2.NO SITE MEASURE DONE" has no space after the dot in Cienapps.
- (22 Oct) Step 12 ON HOLD / DELETE: move OUT OF SIGHT — into an "On hold" section of the Shipped tab (or its own "On hold" tab), out of the board and all totals; never deleted; comes back to the board automatically when the step changes.
- (22 Oct, Stage 2 R2) Going on hold takes a job off Deliveries (tag, van and day cleared, what it was noted on the job) — but a job already LOADED, on the road or delivered stays on Deliveries, the floor screen and the driver's run, with an "ON HOLD" marker. If one PC puts a job on hold while a driver loads it at the same moment, the load wins.
- (22 Oct, Stage 2 R2) Import preview re-shown because another PC changed the plan: rows for jobs changed on the other PC go back to "Keep" with no "Move" ticked — the planner decides again.

### Projects hub / Project Manager view (decided 22 Oct 2026 — plan WITH the cutting-list system, shared tables)
- Today the PM view has nothing editable. PMs need: snag tables per project, a project set-up page, delivery sequencing, and live project details (spec).
- Set-up: PM creates the project and its locations at award; design office fills the specification as drawings are signed off; both maintain materials.
- Specification: a FIXED checklist per project type plus extras — Garry will attach WPF's current "drawing details" table as the source for the checklist items. Each item: not specified → proposed → signed off (who/when). A WO whose project has unsigned items shows a RED "spec not signed off: <items>" flag on the board, cutting list and saw view; production is NOT blocked. Spec prints with the cutting list. (Root problem: items not signed off at drawing stage and information not reaching the factory floor.)
- Locations & sequence: list of units (block / floor / apt / room) in delivery order with a target week, from the main contractor's programme; PM reorders (drag) as it changes; full history. Sequences change constantly.
- WO linking: WO numbers arrive too late, so locations exist first. On import the planner SUGGESTS the location by matching the Cienapps title tokens (block, floor, apt no.); PM confirms with one tap or picks; unlinked WOs show "needs location". Once linked, the project sequence drives delivery order.
- Snags per project: PM creates → Production Manager transfers to a cutting list → delivery (photo) → fitter's view. Materials and locations come from the project set-up.
- PM view: own projects only — spec status, sequence, snags, deliveries + proof.
- Spec checklist source (Garry's "Project Details" table, 22 Oct): Carcass Material · Carcass Edgeing · Exposed Material · Plinth on/Built in · Door and Drawer Detail · Door and Drawer Material · Door and Drawer Edging · Wall unit door material · Hinges · Handles · Drawer Construction · Worktop Style · Worktop Colour · Sink Type · Tap Type · Kicker type · Kicker Height · Appliance Details · Oven Details · Cornice · Kitchen Accessories · Other Information (free text). Example values: "18mm MFC EG H1146 Grey Bardolino Oak", "1mm To Match Carcase", "Hettich Dowel Fix 105 (Made Doors)", "Gola Profile", "Hettich Stock", "Hafele Calder", "TBC" (= not signed off), "None", "Built in". A value of "TBC" or blank = not signed off → red flag. Items whose value is a material should be selectable from the project material list.

### Decisions 3 Nov 2026 (Garry back from holiday)
- Board sizes: "2440MM", "2440 mm", "2440.0" and "2,440" are the same as 2440 (Garry, 3 Nov). The combined cutting list now shows them as one row (retest-nov3 G4b passes; removed from ACCEPTED-FAILURES).
- Label size CONFIRMED (photo of the roll from Garry, 3 Nov): 101.6 × 63.5 mm (4 × 2.5 in), Zebra Z-Perform 1000T thermal TRANSFER paper, part 76179, 76 mm core, 2,220 labels per roll. Label print page to be 101.6 mm wide × 63.5 mm tall, one label per page, fitting the contents confirmed 21 Oct (WO, project/customer, house or room, part name, L × W, material, edging, qty).
  - To check before go-live: (1) thermal TRANSFER labels need a ribbon; the ZD420 was recorded as DIRECT thermal (no ribbon), and a direct-thermal ZD420 won't print on this stock. Either the printer is the ribbon model (ZD420t) or the labels need to be direct-thermal stock in the same size. (2) The ZD420 takes rolls up to about 127 mm across (1 in core as standard, 3 in core with an adapter). A 2,220-label roll on a 76 mm core is likely bigger than that, so it may need an outside roll holder or smaller rolls.
- Old-screen guard APPROVED (docs/PROPOSAL-old-tab-guard.md; SQL pending in SUPABASE_CHANGES.md, run on go-live day right after deploy; test once on a Supabase test project first).
- The 6-hourly "holiday work list" scheduled task is turned off. Weekly health check stays on.
- Cutting lists are the most important part of the roll-out and are not user friendly enough yet — Garry will go through them with Claude and decide changes before any more cutting-list build work.
- Cutting-list flow (Garry, 3 Nov): (1) lists are made by the Drawing office AND the Production Manager; snag recording should use a similar template. (2) The cutting list must be processed AT THE SAME TIME as the work order is processed (Cienapps "5.WORK ORDER PROCESSED") — not happening today. (3) In a project the same kitchen/bedroom/room types have a standard cutting list: pick from a standard template list per project/customer and add it to the work order. (4) Saw keeps per-line ticking as now. (5) Each customer = a project; templates are found by customer. (6) On import, the planner SUGGESTS the template for each newly processed WO; Production Manager/office confirms with one tap (or all at once). Nothing reaches the saw unconfirmed.
- Cutting-list flow plan (docs/PLAN-cutting-lists-flow-nov.md) APPROVED by Garry 3 Nov with answers: reissue as Rev 2 keeping unchanged ticks; one customer per project (project title is in the Cienapps customer heading); saw's red warning = WOs dragged onto the delivery schedule (van + day); day one shows all processed WOs with no list.
- List creation (Garry, 3 Nov): today lists are typed in Excel by hand and/or written on paper. Making a list in the planner must feel LIKE EXCEL: a grid you type across with Tab/Enter, paste rows straight from Excel, copy a row down, change quantities quickly. Waiting on a sample of WPF's Excel cutting-list sheet to match columns.
- List creation (Garry, 3 Nov, after the format review docs/CUTTING-LIST-FORMAT-REVIEW.md): create a cutting list, with the option to make that list a TEMPLATE that can be picked again; templates must be editable. Saw lists only — CNC 'Crystal Report' PDFs stay out of the planner.
- List editor plan (docs/PLAN-list-editor-excel.md) APPROVED 3 Nov with Garry's answers: colour = dropdown of project materials + 'Add new material'; changing number of units after the saw started = a NEW list; ignore the 'Blank' sheet on Excel import.
- (7) Revisions: when a list changes, a NEW cutting list needs to be created (Garry, 3 Nov). (8) Main problem today: cutting lists are issued too late. The saw must also be told when a job that is SCHEDULED FOR DELIVERY has no cutting list.

- (4 Nov) Cutting lists must be VERY simple. Standard production = Aspect / O'Malleys (saw list = fillers, exposed panels, worktops; cabinets off CNC). Approved: headings prominent, unit blocks hidden by default, 'Bought in' tick per line, worktops cut on the saw, TBC spec flags in red, 'Checked by' (Drawing office / PM) required before a list reaches the saw, fewer buttons. See docs/PLAN-list-editor-excel.md 'Simplify for standard production'.

- (4 Nov) 'Checked by' before issue: OFF for the initial roll-out (keep simple); import one list per sheet; keep amber for stores specs not on the project list.

- (4 Nov, Garry) Stores: reports per project of what has been sent to site, and print a delivery docket for a project (this is the 21 Oct "Items sent" report + a docket; build-order step 4).
- (4 Nov, Garry) Import: all ASSEMBLED and PALLETED work orders must come through already ticked for delivery (confirms the 22 Oct Stage 2 rule delv=true; to be verified on stage2-imports).
- (4 Nov, Garry) Cutting list page: an option to start a cutting list in a STANDARD FORMAT; TWO edging options per piece; a dropdown of that project's materials. (Details to confirm: what the standard format contains; what the two edging options are.)
- (4 Nov, Garry, answers) Edging = TWO edging columns per piece (Edging 1, Edging 2). "Standard format" new list = the standard headings ready to fill (house heading, Fillers and Kickers, Worktops, Stores items). Stores docket: when items are held back and sent in a batch (e.g. 20 taps for a project in one go), stores must generate a docket for that batch and keep a record of it; reports per project of everything sent to site.
- (4 Nov, Garry) FLOOR and UNIT must be kept SEPARATE on all lists and pages (today many screens join them as "floor · unit").
- (4 Nov, Garry) The work-order field is too long: the WO number and the TITLE must be shown as separate fields/columns (WO | Floor | Unit | Title | Customer), on the editor and everywhere else.

- (4 Nov, Garry) Stores docket plan (docs/PLAN-stores-docket.md) APPROVED: only not-yet-got-out items; project address as the docket default plus delivery instructions and a signature block; part quantities allowed.

- (4 Nov, Garry) When a job's STEP is changed in the planner itself (not only on import) to 7. ASSEMBLY COMPLETE or 8. PALLETED, it is auto-ticked for delivery (delv=true, no van/day), same rule as the import. Never untags.

- (4 Nov, Garry) Be more aware of SIMPLEST use, especially for production and stores. REMOVE the "Paper list issued" option. Maybe allow attaching a PHOTO of a list instead. In the cutting list rename "Colour" to "Material".
- (11 Nov, Garry — Project details, docs/PLAN-project-details.md) Spec sign-off: PMs only. Projects stay red until every spec item is filled and signed off; a project can have several specs (rooms, house types, robes). Materials and spec values: PM, office, Management (+ Drawing office, Production Manager). Changing a job's Customer in the planner: Admin only. A spec is not applied to a cutting list — it only gives the material choices for the list (templates keep their materials).
- (11 Nov, Garry, answers — S1 / S2 / L4b and the date tools, docs/PLAN-project-details.md) (1) Step 11 "Completed and invoiced" set by
  hand does NOT tick "Installation complete" — kept separate (CHANGED from the assumed answer). (2) A shipped job's step can't be set
  backwards by hand; use "Bring back to board" — yes. (3)+(4) PMs get the 📦 Shipped tab: view and tick Installed; "Bring back to board" is
  office-only; the PM filter starts on his own PM — yes. (5) Project / PM filters as built — yes. (6) P-number → WO merge by a tick,
  pre-ticked only when certain — yes. (7) At a merge the planner's due date wins (Cienapps' listed under Dates to change) — yes. (8) Both
  booked → the WO's booking kept and flagged — yes. (9) A "not sure" pair is offered again on every import — yes. Sequence rows: the
  earlier-placed row is kept, the other retired — yes. Mon 3 Jan 2028 is a bank holiday — yes. Bulk "Set date" onto a bank holiday /
  Sunday MOVES to the next delivery day (build date: next working day before it), and the preview says so (CHANGED).

- (4 Nov, Garry, answers) Photo of a list REPLACES the paper option: on a WO with no typed list, attach a photo (phone camera or file); the saw must be able to open it; it is a stop-gap to be removed later once the typed system is in place (keep it simple, easy to switch off). Docket cancel ASKS "Did these items leave stores?" (Yes = stay got out; No = back to 'to pick'). Dockets are for FITTINGS (stores items) only for now — cutting-list (saw) items are not docketed, so no per-WO quantity split is needed.

### Dates & deliveries decisions (9 Nov 2026, Garry) — Job A, plan docs/PLAN-dates-deliveries.md
- Order of work: "Dates & deliveries first"; PM sequence, Cienapps upload and Johnny's pool go WITH project details (Job B); CNC view after both.
- Already built 4 Nov: step 7 ASSEMBLY COMPLETE / 8 PALLETED (planner or import) ticks the job for delivery, logged; one-off catch-up button.
- A1 Deliveries page in WEEKS: tabs This week / Next week / +2 / +3 / Later, each with its own vehicle × Mon–Sat grid and day notes; past weeks keep working. To Plan pool grouped by due week. "In store — ready, no delivery date" section (assembled/palleted, not on a van, days in store, amber after 14 days). A3 poster and Excel export per week.
- A2 Due date editable on the Capacity Board row AND the delivery card/pool: date picker + reason (Customer delay · Site not ready · Production · Materials · Design/drawings · Other + note). One change moves the job on both pages.
- A3 Planned week follows the new due week UNLESS already cut (step 6+ or saw ticks): week stays, flagged "due date moved — check week".
- A4 A job booked on a van/day whose due date changes comes OFF the van, back into the To Plan pool of its new week, flagged "date moved — rebook" (logged). Never silently keep the old booking.
- A5 Every date change stores who/when/old/new/reason; original due date kept (origDueDate); "moved N×" badge on board row and delivery card.
- A6 Every planner date change is listed in Export Changes; a re-import still carrying the old Cienapps date does NOT put it back (planner date wins until Cienapps matches, then the override clears).
- A7 Knock-on: cutting-list due date, saw cut-by and stores pick date move with it; saw and stores show "this job has moved" on the card for a day.
- A8 Delivery date per job (Cienapps column L "Delivery/install date" when present, else set in the planner); build due date works back from it (default 3 working days, Settings). Changing the delivery date moves the build dates; changing the build date alone still allowed (flag if after delivery).
- A9 "Don't build too early": a not-yet-cut job whose due date moves out by more than 14 days is flagged (and suggested to move out of the current planned week).
- A10 Site-ready confirmation by PM or office; jobs on the delivery board within N working days (Settings, default 5) without it show amber "site not confirmed"; who/when logged.
- A11 GROUP moving of due (and delivery) dates with one reason — from board group-select/groups, by project/customer, or ticked cards on the delivery page; same A3–A7 rules; summary of what moved and what was flagged.
- Not wanted: a weekly date-changes report.

### Project details + PM sequence + upload + Johnny's pool decisions (9 Nov 2026, Garry) — Job B, plan docs/PLAN-project-details.md
- Order: Job B branch is cut from feature/dates-deliveries once Job A has a Manager GO; the CNC view comes after both.
- B1 Spec sheet per project (Kitchens list of 22 items; Robes and Schools drafts): blank/"TBC" = not signed off, red; sign-off records who/when; changing a signed-off value drops it to proposed; material items from the project's materials, edging items from the edging codes; one spec per project; red "SPEC NOT SIGNED OFF: …" chip on the cutting-list window and saw/stores list headers; spec block on the printed list. Only the spec part of the Projects hub (project_spec_items) — not locations or snags.
- B2 Floor, Unit, Title, Customer editable in the cutting-list window: planner override on the job, shown everywhere, kept through re-imports, logged, listed in Export Changes; clears itself when an import brings the same value.
- B3 "✎ Project details" and "Materials" beside the Project picker in the list window, and in plain view on the Cutting Lists page.
- B4 Project materials editable/addable from the PM view and office/planning views; saw, stores, drivers read-only.
- B5 Each project has an assigned Project Manager (managed PM list in Settings; until Stage 4 logins a PM picks his name once per phone). PM view shows only his projects by default (toggle "all projects"); Production Manager and office see all; unassigned projects listed for the office to assign.
- B6 PM sequence table per project: ONE ROW PER WORK ORDER (kitchen, utility, quartz, robes separate) in required order, each with its required date (the job's delivery date from Job A). Reorder by drag and move up/down/to position, PC and phone; edit dates there with Job A's reason/history/knock-on rules incl. group moves. New WOs from an import land at the bottom flagged "new — place in sequence". Full reorder history.
- B7 *(changed 18 Dec 2026: ORDER changes (moves) inside the window no longer need a request or a reason — DATE changes only; see "18–19 Dec 2026 — Project sequence moves")* Rolling two-week FIXED window: jobs due in the next 14 days are fixed; a PM sends a CHANGE REQUEST with a reason, the Production Manager approves (applies with all Job A rules) or refuses (PM notified); logged and counted on the delivery scorecard. Outside the window the PM changes freely. Office/Production Manager can change inside it (logged, reason required).
- B8 CNC view (later): START LINKED, PHASE OUT LATER — first read Johnny's sheet (CNC Schedule 2025.xlsm) and use sequence + dates only for priority and "out of step" flags; later the planner builds the CNC plan (colour-first ±2 days, cut-by = due − 7, 30 sheets/machine/day less colour changes, carry-over). Frozen-window jobs must not be re-ordered by the auto-plan.
- B9 (17:42) Johnny's PRE-PRODUCTION POOL: one ordered pool of WOs from all PMs' sequences due within at least the next 3 weeks (Settings, default 3, min 3), ordered by due date then PM sequence; own "Pre-production" role/PIN; columns WO, project, PM, floor/unit, title, due, cut-by, sheets, material, spec status, list status, fixed badge, moved-N×, PROCESSED tick (= Cienapps 5. WORK ORDER PROCESSED; who/when; in Export Changes if Cienapps behind); his own order without changing the PMs'; amber/red/out-of-step flags; filters; "changed since you last looked"; phone and PC; "no WO yet" rows included; designed for the CNC view and automatic sheet reading later.
- B10 (17:45) Cienapps UPLOAD FILE → sequence table: PM uploads the same 27-column file (header may be missing); one row per line "waiting for WO number" (children info only); added in file order at the bottom or a chosen position; DUPLICATES (project+floor+unit+product+name) SKIPPED and listed — never add the same work twice; preview before save; import WOs matched by project + floor + unit + product/name; a confident single match takes the row over, otherwise the PM confirms with one tap (never guessed); waiting rows older than N weeks (Settings, 3) flagged "not in Cienapps yet?".
- B11 Make dates easy for PMs: bulk set (whole house / block / from here down), spread dates at a pace skipping weekends and Irish bank holidays, push/pull from here, line offsets per product type, dates follow the order (optional), paste from the contractor's programme, week timeline with factory hours (red over 350 h) and the fixed window greyed, one-line preview + 10-minute Undo, nudges on the PM's home screen, read-only progress per row — all with the same reason/history/window/knock-on rules. Wireframe to Garry for yes/no before building.
- **Several PMs per project (Garry, 10 Nov 2026):** a project can have two or three PMs. All of them share everything — each sees and can
  change the whole project (work orders, sequence, dates); history shows who did what. Still ONE sequence table per project. A change-request
  answer is shown to the PM who asked (the others see it in the history). Only the office and the Production Manager add or remove PMs.
  "Unassigned" = a project with no PM at all. This replaces "an assigned Project Manager" (one) in B5.
- **Garry's answers, 10 Nov 2026 (live):** (1) Two identical lines in one house in the Cienapps upload are KEPT as two rows (could be two
  wardrobes). Loading the same file again still adds nothing. (2) Johnny (Pre-production) can add/edit project materials without a PIN and
  will be doing some cutting lists — he gets the same list and materials rights as the Drawing office. (3) Old-version screens: Garry is not
  worried about them — the "old screen drops the sequence settings" failure is accepted (close every screen on go-live day). (4) YES to the
  PM date tools (B11 a–j) — "PMs need lots of date tools". (5) The project sequence view, per project, is also wanted for the office and
  despatch (read it from the Deliveries page; ASSUMED look-only for stores and drivers, office can edit as already built).

### Shipped tab + late steps on the board (10 Nov 2026, Garry, go-live day) — add to Job B
Garry's words: "i need a step in the capacity job shipped plus installed and completed. i will need project and PM filters on the shipped tab for the PMs". And: the Shipped tab "might come in useful when we get to installation management" — it STAYS a main tab and is the starting point for installation management later (fitter, install date, site snags, sign-off). Do not build a separate screen for that.
- **S1 — Capacity Board step drop-down:** add JOB SHIPPED, INSTALLED and COMPLETED after 8. PALLETED so the office can move a job on by hand (today the drop-down is Cienapps steps 1–8 only). Architect to confirm with Garry before building: exact wording (Cienapps ladder is 9. JOB SHIPPED / 10. INSTALLED TO BE INVOICE / 11 …; "Completed" = today's "Installation complete" mark?), and what the next Cienapps import does to a hand-set step — default: same rule as the existing overrides (the planner's choice holds until Cienapps moves the job on). A hand-set shipped job leaves the board and week totals exactly like an imported one.
- **S2 — Shipped tab filters:** Project filter and PM filter (PM comes from the project → PM assignment in Job B). Phone-first, same style as the other filters.
- No duplicates rule unchanged: shipped jobs are kept, never deleted.

### Cutting list job boxes + Cienapps WO number always (10 Nov 2026, Garry, go-live day) — add to Job B, do EARLY (staff are entering real lists now)
Garry's words: "cutting list need to break out floor, unit and title into their own boxes. use cienapps work order number at all times. could we look for cienapps number if it not pre-populated. If cienapps wo number cannot be found force new p-number as a last resort".
- **L1 — Separate boxes:** in the cutting list window (new list, Import Excel preview, Find old list / copy, Edit job info) Floor, Unit and Title are each their own box — never one combined text. Excel template + import: keep reading the current template; if the job info block gains Floor / Unit / Title cells, accept both layouts.
- **L2 — Cienapps WO number at all times:** a list is always tied to the Cienapps work order number and shows it everywhere (lists home, saw, stores, dockets, prints). Pre-populate it when the list is started from a job.
- **L3 — Look it up when it is blank:** search the planner's jobs by the matching key from B0 — project (customer name) + floor + unit (trimmed, case-insensitive). Exactly one match → fill it in and show what was matched. Several → the person picks from the short list. Typing a WO number by hand is still allowed but must exist in the planner.
- **L4 — P-number only as a last resort:** no Cienapps job found → say so plainly and make a new P-number only after the person confirms. It is flagged (purple, "not from Cienapps"), and when a later Cienapps import brings a job with the same project + floor + unit the list moves onto the Cienapps WO and the P-number job is merged into it — NEVER two jobs for one unit (Garry: "the most important thing is to avoid duplication's"). One-list-per-WO rule unchanged.
- Architect: confirm with Garry before building — what happens when floor or unit is blank on either side (default: no automatic match, person picks), and whether Title takes part in the match (default: no, it is only shown).

### Delivery page usability — TOP PRIORITY for buy-in (10 Nov 2026, Garry, go-live day)
Garry's words: "for the delivery planner due date of jobs need to be edit able in the pool of jobs down for delivery. i need very clear week navigation between week in the delivery page. make it very easy for job in the delivery pool to be moved to other weeks. the easy usability of this page is very important for buy in of the whole planner system wit hthe production manager".
- Job A (A1 weeks, A2 due date on card/pool, A11 group move) already covers the function. Before it is released, Architect + Tester review the Deliveries page as the Production Manager would use it, and the Coder closes any gap:
  - **D1** due date editable straight on every To Plan pool card (one tap → date → reason), not only inside a dialog.
  - **D2** week navigation impossible to miss: big ◀ Prev / Next ▶ plus the week tabs, the week number and Monday date always visible ("Wk 46 · 9 Nov"), "This week" button, the current week highlighted, job count per week on each tab.
  - **D3** moving a pool job to another week in one or two taps: "→ Next week" / "Move to week…" on each card, tick several + "Move ticked to week…", and drag onto a week tab on a PC. Same A3–A7 rules and reason.
- Test with the Production Manager's real use in mind (PC first, then phone). This page decides whether he adopts the planner.

### Cutting list window — Garry's first real use on the live system (10 Nov 2026, 16:11) — do with L1–L4, EARLY
Garry's words: "i need to be able to click into delivery card and be able to add a cutting list. add new material does not see to work in cutting list. where do i add the project list of materials. you qty in the qty column same as L and W. how do you get out of the cutting list without hitting cancel. need clearer step with list is completed that list is saved and list can be closed. says it cant save". (Screenshot: New cutting list for WO-2617-4, Project = "— pick the project —", red "Pick the project.", amber "This device can't keep a backup copy … (storage full or blocked)".) Live data at the time: no real projects yet, only the two migrated example ones.
- **L5 — Project should never block a first list:** when the WO is known, pick the project automatically from the WO's customer (customer → project link); if there is none, offer "Make project '<customer>'" in one tap right where the red message is. "Pick the project." must say what to do (e.g. "Pick the project — or ＋ New project… at the bottom of the list").
- **L6 — Materials easy to find:** "＋ New material…" in the material drop-down must work the first time (if no project yet, lead the person through L5 then carry on, don't just refuse). The project's material list ("Materials" button) needs a clearer label, e.g. "Project materials (add / edit)". Ties in with B (materials editable from PM and office views).
- **L7 — Qty box like L and W:** show "Qty" inside the empty box, same style as "L" and "W".
- **L8 — Clear finish:** after Save show plainly "Saved ✓ — list is with the Saw & Stores" with a Close button; a ✕ Close at the top right of the window at all times (asks only if there are unsaved changes); "Cancel" renamed so it does not read as the only way out.
- **L9 — From the delivery card:** tapping a job's delivery card offers "＋ Add cutting list" (and "Open list" when it has one), opening the same window with the WO, floor, unit, title pre-filled.
- **L10 — "can't keep a backup copy" bar on Garry's office PC:** find out why (likely this browser's storage for garryog.github.io is full — the quoting tool used to be hosted on the same address and kept large local copies). The planner should say how to fix it, and Settings should show how much device storage the planner is using. Never delete another app's stored copies without asking.

### Decisions 10 Nov 2026, 16:18 (Garry, testing the live list window)
Garry's words: "customer and project will always be the same. where do we pick and set up material. there is no need for number in house / list name this could be used for a name of the list only and also searchable again if the list was saved as a template. i need to test this out".
- **Customer = project, always.** The Cienapps customer name IS the project. Nobody should have to pick or create a project by hand when a work order is known: the project is found or made from the customer automatically (supersedes the "pick the project" step in L5; a picker is only needed for a list with no work order).
- **House / list name:** do NOT pre-fill it with the unit number. It is a free name for the list only, and it must be searchable — in Find old list and in the template list when the list was saved as a template.
- **Materials:** make where to set up a project's materials obvious from the list window (see L6).

### Work order drop-down in the list window (10 Nov 2026, 16:24, Garry)
Garry's words: "we only need to see the work orders that are linked to that project in the drop down not all the work orders in the system".
- **L11** — once a project is picked (customer = project), the Work order drop-down lists ONLY that project's work orders (same customer / linked Cienapps names), in WO order, showing WO · floor · unit · title; shipped and on-hold jobs left out; jobs that already have a live list marked. With no project picked it stays empty with "pick the project first" (or a search box) — never all 650. Picking a WO first still sets the project.
- Live note: on 10 Nov one project per customer (40) was added to the live database for Garry (name = customer, cien_names = [customer], updated_by "Claude (go-live 10 Nov, for Garry)") so every WO has a project.

### Due dates prominent everywhere + WO drop-down in due-date order (10 Nov 2026, 16:27, Garry)
Garry's words: "the work order due date are not prominent in all screens. the work orders should appear in order of due date in the work order drop down".
- **L12** — the Work order drop-down in the list window (L11) is sorted by DUE DATE, earliest first (no date last), and each line shows the due date: "WO-2617-4 · Fl 7 · Unit 231 · due 14 Nov". (Supersedes "in WO order" in L11.)
- **DD1** — audit EVERY screen that shows a work order (Capacity Board, Deliveries pool/cards/weeks, Shipped, Cutting Lists home + lists needed + list window header, Saw, Stores, dockets, PM views, prints) and make the due date prominent and in ONE consistent style everywhere: same badge, same format ("Fri 14 Nov · Wk 46"), red when overdue, amber when due this week, "moved N×" where it applies. Architect lists the screens where it is missing or small today; Tester checks each one at PC and phone width.

### Delivery pool cards are messy (10 Nov 2026, 16:30, Garry — screenshot of the ASPECT ATHENRY group in the To Plan pool)
Garry's words: "this is messy they are all over lapping, you can drop the value and just put a total down the bottom. add the dues date to these cards".
- **D4** — pool cards must never overlap: WO, Floor and Unit badges fit inside the card (wrap or shrink), nothing spills into the next card, at PC and phone width. Drop the € value from each card; show the group total value once at the bottom of the group. Add the due date to every card in the DD1 style (red overdue, amber this week). Same fix on the cards in the week grids if they share the layout. Part of the Deliveries usability pass (D1–D3), before Thursday's release.

### Garry 10–12 Nov (voice call 10 Nov evening + 12 Nov) — decisions not yet recorded
- **PRIORITY (12 Nov):** the cutting list window is the NEXT job, as its own small release (target Wed 18 Nov), after the Deliveries weeks release on Mon 16 Nov. PM page, Drawing page and the rest of Job B wait. Scope = L1–L12 + DD1 (list window part) + the items below.
- **Simplicity is the main focus** (Garry: the production manager is "old school"; buy-in depends on it). List window: ONE obvious path — open from the job, fill rows, one big Save. Templates / Import Excel / Find old list go behind a single "Start from…" choice at the top; "Save as template" only for Drawing office / Admin. Fewest buttons on every screen.
- **Cutting lists are owned by the Drawing office and Johnny**, not PMs. "No cutting list yet" warnings go to them; the PM sees each job's list status read-only.
- **Several PMs per project**: a project can have more than one PM; it shows in each of their views; changes logged under the PM who made them.
- **PM marks Installed on his phone** from his sequence table; updates everywhere, goes on Export Changes.
- **Driver confirms delivery → step JOB SHIPPED** if not already, logged under the driver, on Export Changes, shows on Shipped at once.
- **Shipped report**: pick from/to dates → every job shipped in the period with project, PM, value, invoiced status, total, Excel download.
- ~~**PM sequence**: shipped rows stay but grey out and are hidden by default ("show finished"); later the base for installation management~~ — REPLACED 27 Nov (see "Project sequence — shipped drop off" below): shipped rows drop off completely, no "show finished"; installation management (install date, fitters, site snags, sign-off) will start from the **Shipped tab**, not the sequence — a separate phase, not now.
- **Johnny's CNC Schedule (later, CNC job)**: read from SharePoint on a schedule; strike-through = office processing done (CNC files), NOT cut. Mark jobs taken into the planner with an extra "In planner" tick column — tested on a COPY of his .xlsm first, never write colours into his file.
### Release in small pieces + Job A answers (12 Nov 2026, Garry)
- **Releases go out as small pieces.** Order: (1) the Cutting Lists project filter (PR #2, branch feature/lists-project-filter); (2) **Job A — Dates & deliveries on its own**, branch `release/deliveries-weeks`, for Garry to merge on **Mon 16 Nov**; (3) Job B (project details, PM sequence, pre-production pool) later, in its own pieces. This replaces the Manager's 11 Nov condition "release Job A with Job B" (decision C → Job A on its own first).
- **A1** — the Production Manager gets the FULL Deliveries page as built (🚚 Deliveries button on his screen), Close week included.
- **B1** — Saturday deliveries are allowed and NOT flagged, as built. Sundays and bank holidays are never delivery days.
- **D1** — a loaded / on-the-road job ticked in a group week move still moves, stays on its van and is flagged "date moved after loading — check", as built (plan Q15).
- Bank holidays: **Mon 3 Jan 2028** is the day off for New Year's Day (Sat 1 Jan 2028) — confirmed by Garry. The list also holds Sat 26 Dec 2026 and Sat 25 / Sun 26 Dec 2027, so no delivery lands on Christmas Day or St Stephen's Day.
### Cut complete with lines not ticked (3 Dec 2026, Garry) — branch feature/done-unticked-waiting, plan docs/PLAN-done-unticked-waiting.md
Garry: "if we tick a list off as being cut and don't tick some of the items in the list. if the operator hits cut complete the
items that are not cut should go into waiting bin to remind him that the items still need to be cut."
- **No lines ticked** + Cut complete → "No lines are ticked. Is everything cut?" Yes = every line marked cut (as before);
  No = back to the list, nothing changed.
- **Some ticked, some not** → the unticked lines are shown first ("3 lines not cut will go to ⏸ WAITING"), Confirm / Go back.
  Confirm: ticked lines stay cut, unticked lines go to ⏸ WAITING (reason "not cut at Cut complete"), the list is signed off.
- **Stores "Fittings picked" works the same way** (unticked fittings → WAITING, "not picked at Fittings picked").
- All lines ticked → exactly as before. Lines already waiting don't count. Combined view: same rule per list. Photo lists unchanged.
- Undo of that sign-off puts the list back on TO DO and the lines it parked back to plain unticked ("material not in" lines stay
  waiting, as before). No Supabase change.
### Clear All Orders removed (7 Dec 2026, Garry)
- 7 Dec 2026 — Garry: Clear All Orders removed from the planner (not needed going forward). The health/…clear-all-guard branches are obsolete.

## Progress log
### 2 Nov 2026 (scheduled run)
- Architect confirmed the cutting-list plan against the code; build notes and build order added to docs/PLAN-cutting-lists-stage3.md (fixed garbled characters in both plan files).
- Saw/Stores re-test: Garry's three rules all pass (N/A → Waiting, sheets = m² ÷ 5.75 + 10%, never both got-out and missing). New file tests/sawstores/retest-nov.test.js found 5 smaller bugs (combined list qty "2x2" shown as 0; combined list counts already-cut lines; "MFC White" vs "mfc white " split in the waiting book; stale "Release all" brings back a finished list; per-line Release button off-screen at 360px).
- Assumption: Office "Material to order" list is step 4 of the build order (after this release), not part of Saw/Stores — not built now.
- Later the same day: Coder fixed all 5 (d3a8f00, 7f195fa, c5de45b, 5af0656, 652aa3b), then the Tester's follow-ups (Print today shows cut lines as done 54081f0; odd spacing/accents in board names count as one material 9472be7, a8b2fef; same-named houses keep their own quantities 122c3c0). Saw/Stores tests: all pass except the 2 already on ACCEPTED-FAILURES; 3 Low left in retest-nov3 (see below).
- Test safety: some old soak tests were trying to reach the live Supabase address when pages closed mid-save (all blocked by the sandbox; nothing reached it). tests/harness.js now stops every such attempt (17c715e).
- **Manager re-review, Saw/Stores (this branch = Stage 1 + Stage 2 + Saw/Stores): GO WITH CONDITIONS** — run the Stage 1 SQL first, close every tab and phone on go-live day, Garry signs off ACCEPTED-FAILURES, and decides whether "Material to order" (office list) can wait for build step 4.
- Cutting-list system (Stage 3) is on its own branch `feature/cutting-lists` — see the Progress log there.
- Low items left for Garry to decide: should "2440MM", "2440 mm" and "2,440" merge with "2440" in the combined list? (totals are already right).
- Next: tidy the 3 Low combined-list items; Zebra labels still waiting on the label size.

### 2 Nov 2026, evening (second scheduled run, branch feature/cutting-lists)
- Found the cutting-list system already built (Stage 3 core + screens) by the earlier run on `feature/cutting-lists`; this run continued from Tester round 5. Another run was pushing to the same branch at the same time, so this run's tests were renamed `attack5b-*` to avoid clashes.
- Tester round 5b: all round-4 fixes hold. Found 1 Medium (typing over a cut row as a different part lost the "keep aside" warning) and 3 Low. Manager added 2 Medium (two database functions could lock each other up; add a "check a normal save still works" step after the SQL).
- Coder round 5b fixed all six (commits 37086fc–7dd0756). Re-test: 25 of 25 new checks pass; all attack4/attack5b checks green. Full stage3 + saw/stores run: 4 failed of 962, all known (on ACCEPTED-FAILURES). Two Low wording issues left (Release all message only names the first refused line; a park-then-release made offline shows a confusing note).
- **Manager verdict, cutting lists:** code has no open Critical/High/Medium. Still **NO-GO** to merge or to press "Migrate lists" until (a) Stage 1 → Saw/Stores → Stage 2 have gone live one at a time, and (b) the SQL and migration have been rehearsed on a free Supabase test project with a copy of the real data, a real Android phone and the saw PC. The SQL block in SUPABASE_CHANGES.md changed this run (still pending).
- **Manager verdict, Saw/Stores (on feature/stage2-imports): GO with conditions.** Garry's three rules pass; only accepted failures remain. Open: the 21 Oct "warn at dispatch if lines are waiting" isn't built.
- Zebra labels: skipped — label size still not recorded. Waiting on Garry.
- Waiting on Garry: release order; a Supabase test project for the rehearsal; sign off ACCEPTED-FAILURES; dispatch-warning OK until Deliveries?; accept that anyone with the app key can change lists until Stage 4 logins; should office PCs re-enter the PM/Design PIN each time for templates; label size.
- Next: Tester rewrites R1b; Coder tidies the 2 Low messages; then rehearsal on a Supabase test project once Garry sets one up.

### 2 Nov 2026, evening (first run, continued — branch feature/cutting-lists)
- Two scheduled runs worked on this branch at the same time today; both kept their tests apart (attack5b/attack6-r5b vs attack5/attack6-round5). Garry: please check this scheduled task isn't set to fire twice.
- This run: Tester rounds 1–6 against the new lists; every Critical and High found was fixed by the Coder and re-tested (rounds 1–5: switch wiped by old tabs, 1,000-row cap, ticks lost around Migrate/Switch back, office edits overwriting each other, twins, working-day dates, material name clashes, backups carrying the switch). Runbook written: docs/RUNBOOK-lists-switch.md.
- Round 6 (latest): no Critical/High open. 1 Medium left — after a Switch back, if a tablet's save of its held ticks lands but the reply is lost, and the office then unticks that line, the tablet can bring the tick back (tests/stage3/attack6-round5 Q2; only on the Switch-back path). 2 Low in diffLines for line ids no screen can produce today.
- Full suite: 94 files, 1,665 pass / 8 fail — 4 accepted + P5 informational + the 3 above. Switch-OFF app behaves exactly like feature/stage2-imports (Manager checked).
- Manager (final): GO WITH CONDITIONS — fine to carry this code with the switch off; do NOT press Migrate until stage2-imports is live and settled and the migration has been rehearsed on a copy of the real data (Garry supplies a downloaded JSON / Supabase test project). SQL ran clean on a throwaway Postgres (json and jsonb).
- Next: Coder fixes the Q2 Medium; rehearsal once Garry provides data.

### 3 Nov 2026, early morning (scheduled run, session …gUo5CSL2Xqk47vmJY)
- **Two scheduled runs worked on these branches at the same time again** (this one and session …xiu7cMgHZKcEhisJ2m). One commit (d512da9) had to put back a test file the other run deleted. This run stopped making code changes once it saw that. Garry: please make sure only one copy of this scheduled task is on.
- Coder: Q2 Medium fixed (a lost-reply fold no longer brings back a tick the office removed after a Switch back, 1b7189a); diffLines unknown/duplicate ids become new lines (0078d14); "Release all" names every refused line, up to 6 (6e1aec3); park-then-release offline is now sent in order (f0b272b); combined-list labels: "House 1 (2)", look-alike names, "constructor"/"__proto__" houses and lists with no name (c02ea0d, c071581).
- Tester round 7 found the same "zombie tick" on the LIVE save path (switch off, also on main today): saw's save lands but the reply is lost, office unticks, the saw's retry puts the tick back (tests/stage1/t10). Coder added a save check: after a lost reply the screen re-reads the database for up to ~4 s to tell whether its save landed (c584e01, 4447f05, 076212e); the other run added save tags (7cfaf3b, 55b7ad9, 2e7fbcb) and a "Leave page?" warning while a save is being checked (564661a). Important warnings now stay on screen in an amber box until closed (02d4465, 5406bdb, 91753d3).
- Tester rounds 7–9: soaks clean (t1, t1-trace, t9: 0 of ~6,000 unticks came back). Sequential full suites at round 9: stage2-imports 1,005 pass / 10 fail; cutting-lists 1,844 / 16. All failures are the known ones (ACCEPTED-FAILURES, G4b "2440MM", P5) plus: amber box on phones hides/clips older warnings and they don't return after a "Saved" note (attack9-box B3/B8); t12 D6 (office unticks during the saw's outage) — the other run's save tags aim at this, Manager saw it pass at 2e7fbcb.
- R1b (attack3-switch) rewritten to wait for the save; it now passes — its row can come off ACCEPTED-FAILURES once Garry agrees.
- **Manager (reviewed at 2e7fbcb): stage2-imports GO WITH CONDITIONS — keep the new save code** (the old code fails t10 3/3). Conditions: Coder keeps the save on the "may have landed" list in the `saveCheck` 250 ms case; test the save check once against a Supabase TEST project (never the live row); freeze the branch (one session only); Garry signs off ACCEPTED-FAILURES and answers G4b; Stage 1 SQL first; close every tab; tell staff to press "Stay" if asked "Leave page?". No new SQL. **Cutting lists: NO-GO for go-live for now** (merge 2e7fbcb, fix the amber box B3/B8, then rehearse the migration on a test project).
- Process note (Manager): the core save code changed 7 times this run without the Architect updating the plan — next run, Architect writes up the save-check design in docs before more changes.
- Zebra labels: skipped — label size still not recorded in the repo.
- Waiting on Garry: switch off the duplicate scheduled task; a Supabase test project (for the save check and the migration rehearsal); release order; sign off ACCEPTED-FAILURES (incl. removing R1b); "2440MM" = "2440"?; ZD420 label size; earlier open questions (dispatch warning, app-key access until logins, PIN for templates).
- Next: Architect writes up the save check + tags; Coder: saveCheck 250 ms fix, merge 2e7fbcb into cutting-lists, amber box one-at-a-time ("1 of N", ✕ closes one); Tester re-runs t9–t12, soaks, attack9-box, full suites.

### 3 Nov 2026, daytime (scheduled run, session …xiu7cMgHZKcEhisJ2m)
- Another copy of this scheduled task was again working on the same branches at the same time (it added the old-tab guard proposal and t16). Garry: please turn one copy off.
- Coder: save tags so a screen knows its save landed even after someone saved over it (7cfaf3b, 55b7ad9, 2e7fbcb); "Leave page?" while a save is being checked (564661a); slow save kept on the "may have landed" list (a2ab59c, Manager condition); reopen after a crash mid-save uses the save tag, so an office untick isn't undone (78a5147); each tab keeps its own device backup, so two tabs on one PC can't wipe each other's (0812392), plus a warning if the device can't keep a backup; Export Changes baseline put back if an old tab drops it (bb2427a). Warning box: up to 6 warnings, ▲/▼ to step, 36 px buttons, works on landscape phones (91753d3, aaaa7a1, 4d483c1).
- Architect: docs/DESIGN-save-check.md (how the save check works, plain English + technical, and what to test on a Supabase test project).
- Tester rounds 10–12 (t13 save tags, t14 reopen, t17 Export Changes attacks): full suite 1,924 pass / 12 fail, all on ACCEPTED-FAILURES (now updated and dated 3 Nov, every failing check listed). t9: 0 of 1,260 unticks came back; soaks clean; 2,500-job save ~650 ms. Saw/Stores rules re-confirmed (N/A → Waiting; sheets = m² ÷ 5.75 + 10%; never both got-out and missing).
- Garry's report today: the Export Changes list from the meeting-room PC disappears. Cause: the live app rebuilds that list on every 2-minute refresh/reload and keeps it on that PC only. Fixed on this branch (stored in the database, only "Mark as applied" resets it). Until go-live: download the Changes Excel straight after the meeting.
- Remaining risk is all OLD screens left open on go-live day (they overwrite newer saves, can undo ticks and empty the Export Changes list: t13, t16, t17). Manager recommends the database "old-tab guard" (docs/PROPOSAL-old-tab-guard.md) rather than more code; rollback trap noted there (undo the guard BEFORE rolling the website back).
- Supabase Disk IO email (Garry, today): read-only check shows the QUOTING system's wpf_quotes record (~6 MB, rewritten in full ~6,000 times since 20 Aug) causes ~99% of disk writes; the planner is negligible. Fix belongs in the quoting app (save only on change / per-row tables).
- **Manager final: stage2-imports GO WITH CONDITIONS; cutting-lists GO WITH CONDITIONS as a later, separate go-live (switch off; rehearse migration on a test project first).** Conditions: key planned moves into Cienapps before deploy; Stage 1 SQL → deploy → check one screen saves (incognito) → run the guard within minutes → close and reopen every device; nobody moves weeks or presses "Mark as applied" until the guard is on; try the guard once on a Supabase TEST project; Garry ticks ACCEPTED-FAILURES.
- Zebra labels: skipped — label size still not in the repo.
- Waiting on Garry: approve the old-tab guard; a Supabase test project; go-live date for stage2-imports; sign off ACCEPTED-FAILURES; switch off the duplicate scheduled task; "2440MM" = "2440"?; ZD420 label size; earlier open questions (dispatch warning, app-key access until logins, PIN for templates); what "the capacity board is back" meant.
- Next: Tester runs t17 with the guard on (not yet verified); Architect adds the rollback order to RUNBOOK-lists-switch.md; then nothing more until Garry decides.

### 3 Nov 2026, midday (second scheduled run at the same time, session …xff9/D2QE)
- **Two copies of this scheduled task ran side by side again** (this one and …xiu7cMgHZKcEhisJ2m). This run stopped changing things as soon as it saw the other one; the daytime entry above is the main record.
- This run's own work: checked the live `main` code and found that it saves without a version check. Added test t16 (an old tab left open wipes newer saves) and the old-tab guard proposal (docs/PROPOSAL-old-tab-guard.md, commit 234717e).
- Full suite on stage2-imports (at 7556b83, run one file at a time): 1,073 pass / 14 fail. All 14 failures are on ACCEPTED-FAILURES (t13 old-tab ×5, t14 ×3, t3, G4b, the two saw/stores rows, weeks summer-time), plus the 2,500-job timing check, which passes when run alone. t9: no unticks came back.
- An independent Manager review (separate from the other run's) reached the same verdicts: stage2-imports GO WITH CONDITIONS (old-tab guard should be a go-live condition; save check must be tried on a Supabase test project); cutting lists not yet (migration rehearsal first). Amber box B3/B8 now passes (attack9-box 41/41, coder-r9-box 10/10). One Low for the Tester: Chrome "Duplicate tab" copies the per-tab backup slot, which isn't tested yet.
- Waiting on Garry: same list as the daytime entry. **Most urgent: turn off one of the two scheduled tasks.**

### 3 Nov 2026, afternoon–evening (live session with Garry, branch feature/cutting-lists-flow)
- Garry back: approved the old-screen guard; turned off the 6-hourly build scheduled task; Export Changes cause explained (live app keeps the list in one browser and wipes it on refresh — fixed on stage2-imports); Supabase Disk IO warning traced to the QUOTING system's wpf_quotes record, not the planner.
- Cutting lists reworked with Garry (most important part of roll-out). Decisions in docs/PLAN-cutting-lists-flow-nov.md and docs/PLAN-list-editor-excel.md (Garry's answers at the bottom of each); format review of WPF's real Excel lists in docs/CUTTING-LIST-FORMAT-REVIEW.md.
- Built on feature/cutting-lists-flow (from feature/cutting-lists): "Cutting lists to issue" after each Cienapps import (suggested template per WO, green only when certain via an allow-list, one-tap confirm / Confirm all green, Excel matches are suggestions only); list due dates; saw red warning for jobs on the delivery schedule with no list, amber count otherwise; PM tiles; board chip; office links customers to projects without a PIN; Excel-like list editor (Description | Qty | Length | Width | Colour | Edging | Note, unit blocks × units, headings, colour dropdown + add new material, keyboard, paste from Excel, Save as template / Update / History, Make new list from this → old list archived in the database); Excel import rewritten for WPF's real workbooks (Blank/Index/Stock sheets ignored, preview); saw "NEW LIST ISSUED – Rev N" banner and "Superseded"; one live list per WO on the quick buttons (database rule).
- Tester rounds 1–4 found ~40 problems (incl. 1 Critical, several High: duplicate lists, wrong green suggestions, quantities changed by merges); all fixed. Final full suite: 2,621 pass / 27 fail, all on ACCEPTED-FAILURES. Pending Stage 3 SQL now safe to run twice (tested on throwaway Postgres).
- **Manager: carry with lists switch OFF = GO. Switch lists ON = GO WITH CONDITIONS:** real WO titles (50–100, with customer heading) and 3–4 real workbooks tested; hands-on session for Garry + one office person on a Supabase TEST project; migration rehearsal on a copy of real data; real Android phone + saw PC; stage2-imports live and settled first; old-tab guard in place (t17); brief staff on new messages ("May have saved…", "You were saving…", "Superseded", saw's "Old list STILL with the saw").
- Not built yet: snag grid (flow step 8); Zebra labels (label size now recorded on stage2-imports — 101.6 × 63.5 mm; ribbon vs direct-thermal to check).
- Waiting on Garry: real WO titles export + 3–4 real cutting-list workbooks; a Supabase test project; go-live date for stage2-imports.
### 4 Nov 2026 (Coder, Garry's 4 Nov requests)
- **Floor and Unit kept apart everywhere** (made on feature/stage2-imports first, then merged → cutting-lists → cutting-lists-flow): two labelled badges ("Floor 1", "Unit 22") on the saw/stores cards, shipped tab, PM / management / floor screen / driver / delivery board, combined list, lists-to-issue and waiting rows; their own Floor and Unit columns in the lists-needed table, past delivery weeks, the printed plan and Lists home; "FLOOR / UNIT" beside the WOs on the saw/stores print and the labels. Search still matches both. A new list is now named after the unit (floor shown beside it from the job).
- **Two edging columns** (Edging 1, Edging 2): editor, saw, prints, labels ("L1LE 1mm / L4S 2mm"); Excel column G that reads like an edging code (or is headed "Edging 2") imports as Edging 2. `edging2` added to the PENDING Stage 3 SQL (re-runnable, tested twice on throwaway Postgres).
- **"New list – standard layout"** on Lists home and on lists-to-issue rows with no template.
- **Checked, not rebuilt:** assembled (7) / palleted (8) jobs come through a Cienapps import ticked for delivery (tests/stage2/autotag-delivery.test.js). Gap for Garry: a job ALREADY at 7/8 in the planner before go-live is not ticked by the next import (the rule fires only when the step moves).

### 4 Nov 2026, evening (Coder, feature/stores-dockets — "simplest use for production and stores")
- **Colour → Material** in every cutting-list screen (editor column and phone cards, Carcass / Door material, preview, help, import message, "Pick the material…" error). Saved field names unchanged; Excel files with a Colour column still import (90f5067).
- **"Paper list issued" removed** — "No list needed" is the only way to clear a WO without a list. An old paper mark counts as "needs a list" again; the office's next load clears it with one history line (ea9a04d).
- **Photo of a list** (stop-gap): "📷 Attach photo of list" on lists-to-issue rows and in the job's photo window (board chip "📷 photo list", "📷 Photo lists" in the panel). Camera or file, several photos; PDFs are kept as PDFs (no PDF-to-image in the browser without an extra library) and open in the phone's PDF viewer. Stored in the new Storage bucket `list-photos` (PENDING SQL); the job keeps `listPhotos` / `photoDone`. Counts as "has a list". Saw / Stores: a "Photo list" card, tap for full screen, ONE tick for the job. Settings "Photo lists allowed" (default on, Admin PIN) hides the attach buttons (52f733f).
- **Docket cancel asks "Did these items leave stores?"** Yes = only the docket is voided (items stay got out, still count as sent, still on Items sent); No = back to "to pick". `docket_cancel(…, p_left)` + `cancel_left` in the PENDING Stores dockets SQL. "Send fittings to site" wording; the docket buttons are hidden quietly until one probe finds the docket tables (acd8a22).
- **One "＋ New list"** on Lists home = the standard layout; "Blank list" under More ▾ (15f65fd).

### 4 Nov 2026, afternoon (live session with Garry — branches feature/cutting-lists-flow and feature/stores-dockets)
- Garry's requests built and tested (Tester rounds 5–6, all findings fixed): simplified editor for standard production (Aspect / O'Malleys style: headings first, unit blocks hidden, Bought in tick, TBC spec flags, "Checked by" built but OFF by default); "Colour" renamed "Material"; two edging columns; one "+ New list" opening the standard layout; floor and unit separate on every screen; WO number and title separate on list screens; auto-tick for delivery when a step is changed in the planner + one-off catch-up button (on stage2-imports); "Paper list issued" removed and replaced by PHOTO OF A LIST (saw opens it full screen, one CUT COMPLETE tick, counted and printed like typed lists; stop-gap, switchable off); stores DOCKETS for fittings with part quantities, project address, delivery instructions, signature block, cancel asks "did the items leave?", "Items sent" report per project (print + Excel).
- Pending SQL for Garry (all in SUPABASE_CHANGES.md, re-run safe): Stage 3 block (now incl. unit_qty, edging2, Bought in kind, Checked by columns), Stores dockets block, Photo of a list bucket.
- Last full suite (feature/stores-dockets, 176 files): 3,163 pass / 27 fail — 23 on ACCEPTED-FAILURES, 4 timing-only (pass alone).
- **Manager (4 Nov): stage2-imports go-live GO WITH CONDITIONS (same conditions as 3 Nov + press the catch-up delivery button once + tell drivers/office that step 7/8 jobs land in the delivery pool). Carry cutting-lists-flow + stores-dockets with the lists switch OFF: GO WITH CONDITIONS (run Stage 3 + dockets SQL before merging, or the docket buttons stay hidden). Switch lists ON: NO-GO until rehearsed on a Supabase test project with real data, real WO titles and real workbooks tested, real Android phone + saw PC.**
- Waiting on Garry: sign off ACCEPTED-FAILURES; go-live date for stage2-imports; a Supabase test project; 50–100 real WO titles + 3–4 real workbooks; answer: can a delivered docket be cancelled / address editable after making (currently no).

### Delivery page usability — TOP PRIORITY for buy-in (10 Nov 2026, Garry, go-live day)
Garry's words: "for the delivery planner due date of jobs need to be edit able in the pool of jobs down for delivery. i need very clear week navigation between week in the delivery page. make it very easy for job in the delivery pool to be moved to other weeks. the easy usability of this page is very important for buy in of the whole planner system wit hthe production manager".
- Job A (A1 weeks, A2 due date on card/pool, A11 group move) already covers the function. Before it is released, Architect + Tester review the Deliveries page as the Production Manager would use it, and the Coder closes any gap:
  - **D1** due date editable straight on every To Plan pool card (one tap → date → reason), not only inside a dialog.
  - **D2** week navigation impossible to miss: big ◀ Prev / Next ▶ plus the week tabs, the week number and Monday date always visible ("Wk 46 · 9 Nov"), "This week" button, the current week highlighted, job count per week on each tab.
  - **D3** moving a pool job to another week in one or two taps: "→ Next week" / "Move to week…" on each card, tick several + "Move ticked to week…", and drag onto a week tab on a PC. Same A3–A7 rules and reason.
- Test with the Production Manager's real use in mind (PC first, then phone). This page decides whether he adopts the planner.

### Due dates prominent everywhere + WO drop-down in due-date order (10 Nov 2026, 16:27, Garry)
Garry's words: "the work order due date are not prominent in all screens. the work orders should appear in order of due date in the work order drop down".
- **L12** — the Work order drop-down in the list window (L11) is sorted by DUE DATE, earliest first (no date last), and each line shows the due date: "WO-2617-4 · Fl 7 · Unit 231 · due 14 Nov". (Supersedes "in WO order" in L11.)
- **DD1** — audit EVERY screen that shows a work order (Capacity Board, Deliveries pool/cards/weeks, Shipped, Cutting Lists home + lists needed + list window header, Saw, Stores, dockets, PM views, prints) and make the due date prominent and in ONE consistent style everywhere: same badge, same format ("Fri 14 Nov · Wk 46"), red when overdue, amber when due this week, "moved N×" where it applies. Architect lists the screens where it is missing or small today; Tester checks each one at PC and phone width.

### Delivery pool cards are messy (10 Nov 2026, 16:30, Garry — screenshot of the ASPECT ATHENRY group in the To Plan pool)
Garry's words: "this is messy they are all over lapping, you can drop the value and just put a total down the bottom. add the dues date to these cards".
- **D4** — pool cards must never overlap: WO, Floor and Unit badges fit inside the card (wrap or shrink), nothing spills into the next card, at PC and phone width. Drop the € value from each card; show the group total value once at the bottom of the group. Add the due date to every card in the DD1 style (red overdue, amber this week). Same fix on the cards in the week grids if they share the layout. Part of the Deliveries usability pass (D1–D3), before Thursday's release.



### Aderrig templates + list grouping (11 Nov 2026, Garry, live)
Garry sent the Aderrig cutting-list workbook ("a current high volume job … a number of apartment kitchens are on the one page").
- **Done on the LIVE planner at Garry's request (11 Nov):** 17 cutting-list templates under project ELLIOTTS ADERRIG 4 — Kitchen Type
  1L, 1R, 1AL, 2L, 2R, 4L, 4R, 6L, 6R and the PV versions 1L/1R/2L/2R/4L/4R/6L/6R PV — plus project material "Lorenzo 38mm". Added
  only; nothing existing changed. Made by running the live app code on the fake database, replaying the same `save_list_revision`
  calls on live and checking every line matched (by "Claude (for Garry, 11 Nov)").
- **Garry's rules for them:** tap left OFF (the one in the file is wrong); NO extractors — WPF does not supply them on this project;
  no robe templates (robes come off the CNC); worktop sizes are the standard ones (type 6 = 3300 + 900); a run over 3600 uses the
  4100 long worktop (a small quantity was ordered for kitchens over 3900) — noted on the 4L / 4R lines.
- **L and R matter:** "Kitchen Type 2R" and "Kitchen Type 1L" — the L / R is the hand (left / right) and must never be dropped,
  merged or guessed when lists are generated or matched (the workbook also writes "6_L_", "1L V" — treat as a person-to-confirm).
- **GR1 — grouping (wanted):** a way to group several apartments' lists on one page (as the workbook does per block / floor:
  "B2 1st Fl 056–067"), for making, viewing and printing. Architect to plan.
- **GR2 — add an item to more than one template at once (wanted):** e.g. add the right tap to all 17 templates in one go. Architect to plan.
- **Start-up (Garry, 11 Nov):** build the database of cutting lists for CURRENT jobs early — "if production can see the ease of use
  of the system we will have more success. having jobs ready to go from the start will help".
- (11 Nov, Garry, later) Start the real lists with CURRENT work orders, not old / delivered ones: Garry clears the orders and does a
  fresh Cienapps import on 12 Nov; lists for apartments are made after that. "Clear All Orders" only removes orders and untags lists —
  templates, projects and materials stay (checked in the code); safety copy of the 17 templates: docs/restore/aderrig-templates-2026-11-11.sql.
- (11 Nov, Garry) **Cutting Lists page: project filter, and the customer / project always visible** on the page. Released as a SMALL
  release of its own on top of the live version (branch feature/lists-project-filter), not waiting for the big release.
- (11 Nov, Garry) **"Speed up the new system" = get features live faster**: small tested releases as each piece is ready.
- (12 Nov, Garry, answers — Job A Deliveries) **A1** the Production Manager gets the FULL Deliveries page as built, Close week
  included. **B1** Saturday deliveries are allowed and not flagged. **D1** a loaded / on-the-road job ticked in a group week move
  still moves, stays on its van and is flagged. **C** superseded: releases now go out as small pieces on top of live, in this order
  (Garry: "yes all important"): 1 Cutting Lists project filter (PR #2) · 2 Deliveries week tabs + due-date editing (Job A) ·
  3 Shipped steps 9/10/11 + Project filter on Shipped · 4 P-number → WO merge.

### Agreed weekly capacity per project (Garry, 17 Nov 2026) — plan: docs/PLAN-project-week-capacity.md
- Office / Production Manager set, per project, an agreed amount per week: **apartments** or **€ value**.
- Over the amount → **warn in red** (nothing blocked or moved). One apartment = one apartment number (kitchen + utility + robes = 1).
- Counts in the work order's **delivery week**. **One figure + exceptions** for single weeks.
- Lives in the PM sequence (Job B); no database change (planner settings).

### Garry's answers — 17 Nov 2026, evening (live)
- Two P-numbers for one house → **flag only** (as built). Cienapps customer matching an INACTIVE project → **reactivate it and use it**
  (change to build). A date moved inside the 14-day window from Deliveries / the board → **counts as a Late change** (change to build).
- "HOUSE TYPE B KITCHEN ISLAND" → **part of the kitchen** (as built).
- Johnny's pool (B9) and the Cienapps upload (B10): Garry wants the points **one by one** — sent 17 Nov evening; awaiting answers.
- Mon 3 Jan 2028 = the New Year bank holiday → **yes** (as built).
- Garry will send one real Cienapps upload file + 5 real work orders for a dry run; and will run the 3 SQL blocks on go-live day, talked through.
### 11 Nov 2026 (branch feature/lists-project-filter — small release on top of the live version)
- Garry's request (11 Nov): "the cutting list page need project filters and make sure customer/project is always visible on the cutting list page."
- Built (lists switch ON only; no database changes): one **Project** drop-down at the top of the Cutting Lists page (Office, Drawing office, Production Manager → Lists). It narrows every section — lists to issue, waiting for check, lists needed, waiting on material, the lists and the templates. Projects A–Z with counts, "No project" for anything not linked, a type-to-find box once there are 40+ projects, "✕ All projects" to reset, "N of M shown". The pick is remembered on that device; a project that no longer exists falls back to All projects. Jobs are matched to a project through its Cienapps customer names (customer = project, Garry 10 Nov).
- The project name is now on every row and card of the page (templates too), and wraps on a phone instead of being cut off. The "lists needed" table stacks on a phone (it used to scroll sideways).
- The filter only applies on the Cutting Lists page: the Import page's "lists to issue" panel, the tab badge, the Saw and Stores always show every project. Lists switch OFF: the page is byte-for-byte the same as before (checked against main).
- Tests: tests/lists-filter/f1-project-filter.test.js — 75 checks, all pass. Full suite (181 files): 3,293 pass / 23 fail, every failure already on ACCEPTED-FAILURES; main gives the same failures file by file (main fails 2 more in stage1 t17). Two timing checks (editor e7 redraw, stage3 attack4-states) fail only when two suites run at once and pass alone, on main too.
- Assumed: the project sits under the list name (not a new column) so the lists table keeps its width; the old "All projects" drop-down inside the Lists panel moved to the top bar rather than having two.
- Next: Tester to attack; Manager review; only Garry merges.

### Capacity Board: Shipped / Installed / Completed steps as a small release now (12 Nov 2026, Garry)
Garry: "Shipped step is gone from capacity board. It is still needed" — "Need to be able to update on capacity board to shipped or
installed or completed. The job drops off capacity board after shipping". S1 (built on Job B) is lifted onto the live version as its
own small release, branch feature/board-shipped-steps. Plan: docs/PLAN-board-shipped-steps.md.

### List window — Garry's answers, 13 Nov 2026 (full table: docs/PLAN-list-window.md, "Garry's answers — 13 Nov")
- P-number → Cienapps WO merge, and "＋ Add cutting list" on the delivery card + due badge on Lists home: each its own small release after the list window.
- Accepted for this release: two PCs saving a list for one job in the same second; an old screen wiping the P-number safety copies (go-live: close every screen and phone).
- Templates: the **Production Manager too** (with Drawing office and Admin) — replaces the 12 Nov "Drawing office and Admin only".
- "Cutting lists to issue": office and Production Manager see them as well as the Drawing office. Default list owner told to the saw stays "Production Manager".
- An old list with no work order must be given one (Cienapps WO or P-number) before it saves. Import Excel only under "Start from…".
- Settings "Storage on this device": hidden while lists are OFF (shown if the device could not keep its backup copy).
- Buttons in the list window (9): not decided — Garry to look at screenshots.
- Deliveries weeks: Garry wants it live as soon as possible (was Mon 16 Nov).

### Template buttons back (19 Nov 2026, Garry, live)
Garry's words: "the edit button for the cutting lists templates is gone. i need that button." / "i need the last features i had for creating templates."
- The Office screen (and PM / Management, as before 18 Nov) shows ✎ Edit and Archive on templates, 📐 Save as template (Lists rows and the
  list window, which also gives "Update template" for the same name), ＋ New template and ⧉ Copy from another project again.
- Who may make or change a template is unchanged: Drawing office / Production Manager screens straight away; any other screen asks for the
  Drawing office, Production Manager or Admin PIN at the click; a remembered PIN never opens templates (plan question 12).
- Open question: should the Office screen opened with the Admin PIN count as Admin (no PIN question at each click)?


### Green strip, step badge, Check opens the list (19 Nov 2026, Garry, live)
- **Green strip:** a job's left edge is green when its cutting list is sorted — a live list (not archived, not a template), a photo of the
  list, or "No list needed". Capacity Board rows, Lists page rows, Deliveries cards. A 4 px strip drawn *inside* any colour bar already there
  (the Deliveries cards keep their red/amber/green readiness bar). One rule: `woListOk`. Built on feature/green-step-check.
- **Step badge:** the job's Cienapps step (short name) as a small grey badge beside the WO number on every page (`stepBadge`). The board
  keeps its step drop-down instead.
- **✓ Check** on a new list opens the whole list read-only first; "✓ Confirm checked" at the bottom checks it (same PIN / who rules),
  "Not right — edit" opens the list window, Close changes nothing.
- Open question: a list still "Waiting for check" already counts as "has a list" (green). Say if it should stay un-green until checked.

### Deliveries fixes (19 Nov 2026, Garry) — plan docs/PLAN-deliveries-19nov.md, branch feature/deliveries-19nov
- Customer / project band at the top of every Deliveries card (pool, van cells, Later); the tick sits in it.
- Booking onto a van + day that already has ANY job asks first (names the jobs and customers). Cancel changes nothing.
- Tick cards, then book from the blue bar: Put on [van] [day] → 🚚 Book N.
- × = "Take off board": two steps, type the WO (DELETE for a job added by hand) + a name. Loaded / dispatched / delivered refused.
  Jobs added by hand are archived in 📚 Past weeks, never erased.
- Un-ship = BOTH: "↩ Back to Deliveries" on the 📦 Shipped card and on every job row in 📚 Past weeks (name + reason; the old
  stamps go into the job's history; Cienapps 9 → shipBack so the next import does not ship it again). ↩ Clear status asks + a name.
- (20 Nov, Garry) ↩ Back to Deliveries is **never** offered for step 10 (installed) or 11 (completed / invoiced) — only for a delivered
  job (on the board or since) or a Cienapps step-9 job.
- (20 Nov) A "taken off the board" record is only cleared when the SAME hand job (its hidden id) is back on the board — never by its
  reference alone (references like "Remedial" get reused). Go-live: close every old screen (old × erases hand jobs).
- ＋ List / ＋ Add cutting list: choose the template first ("Start this list from: Type A / Type B / Blank standard layout").
  A template going into a list takes out untouched blank rows and empty standard sub-headings (a colour alone is not "typed").
- Open question: should Cutting Lists → ＋ New list (and the "lists needed" rows) also ask "Start this list from:" first? Built for
  the Deliveries ＋ List and the ⓘ window's ＋ Add cutting list only.


### Simpler import (25 Nov 2026, Garry) — NEXT release after the PM sequence goes live
Garry: "we need to look more at the import and merge. there is too many questions and things to check over when importing".
Inventory (25 Nov): 5 kinds of tick / choice before Apply (each per job), 13 information boxes, and after Apply the "Cutting lists to
issue" panel and customer → project links. Target: one screen — headline counts, ONE "Needs you" box, everything else under a closed
"details" line, one Apply button; non-urgent checks on a "To check" list that stays until cleared.
Garry's decisions (25 Nov):
- **1. Drawing-stage work orders:** "Some drawing jobs are just drawing tasks that will never become a factory work order. If a work
  order is drawing stage and has a floor and unit you can proceed and import it. If the work order does not have a floor and unit ignore
  it." → no "bring in" ticks: drawing stage WITH floor and unit = imported; WITHOUT = left out quietly. (Replaces the 17 Nov rule.)
- **2 → A:** a due date changed in Cienapps where the job still fits its planned week is taken automatically and listed under details;
  only changes that make a job LATE, and dates the planner had moved, are asked.
- **3 → A:** a P-number and a Cienapps WO that are certainly the same house (same project, floor, unit, one-to-one) merge automatically
  and are reported — an "undo merge" is built FIRST (there is none today). (Replaces the 11 Nov merge-by-tick rule for certain pairs.)
- **4 → A:** "not sure" merges and "shipped but no dispatch record" move to a "To check" list outside the import.
- **5 → A:** "Cutting lists to issue" leaves the import; it lives on the Cutting Lists page with a count badge; the import says "N lists to issue →".
Open point for the Architect: a drawing-stage job brought in is not checked against P-numbers in the same import (two jobs for one
house until the next import) — to be closed in this release.

### 26 Nov 2026 (Garry, live) — decisions
- **Storage full bar:** cause was another tool's items (32 × `ph:…`, ~10 MB) on the same web address. Garry saved them to `ph-backup.json`
  and removed them. Planner change: the safety copy goes to the browser's large store when the small one is full (PR #19).
- **Deliveries cards:** unit (house) number and title more prominent (PR #19).
- **Job Cut:** a job at 6 JOB CUT COMPLETE is auto-ticked for delivery — all of them, incl. the 109 already there, at the next import
  (due from 1 Nov 2026; a hand-untick is respected). "In store" stays 7 / 8. (PR #19)
- **No list:** every live job without a list shows the "no list" note on the Capacity Board and is in "lists to issue" — any step.
  On 26 Nov that is about 234 jobs (177 of them before step 5). The saw / stores waiting line and the dashboard tiles keep the old rule. (PR #19)
- **WO-BI- / WO-PF- / WO-E- duplicates (BUILT 26 Nov, branch feature/fold-code-wos — see the note below):** when the main work order (same number without the letters) is on the board, the
  coded line is FOLDED into it — gone from the board, Deliveries and capacity, a small note on the main WO, value counted once, nothing
  deleted; the 6 pairs on the board today are folded at the next import. A coded line whose main WO is not on the board stays its own
  job (76 WO-BI- today) and is folded when the main WO arrives. WO-D- keeps the drawing-stage rule. Plan: reuse the P-number merge
  (lists, bookings, sequence rows and history move across; a full copy is kept on the main WO).
- **Saw and Stores (NOT BUILT YET):** ◀ Previous day / Next day ▶, up to 3 weeks ahead; a future day's list can be viewed AND ticked.
  A cut / fittings list not finished on its day shows at the top of the next working day marked "MISSED — was due <day>" until it is
  done; the job's dates are not changed.

- **Coded work orders — as built (26 Nov):** fold in the import's reading step + coded jobs already on the board folded after every
  import (lists on). Extra rules from the review: a coded job that cannot be folded yet (loaded / on the road, or both it and the
  main job have a live cutting list) stays and keeps getting its Cienapps updates; once folded, a coded line never comes back as a
  new job, even after the main job ships; its site-ready mark, cut tick, notes, list and delivery booking move to the main job,
  its "no list needed" mark does not; the first full copy is always kept on the main job. Known gap: an out-of-date screen can bring
  a folded coded job back until the next import folds it again (close old screens on go-live).
- **Coded work orders — independent review, 27 Nov (Garry: "import can wait"):** two High findings fixed. (1) An out-of-date screen
  can no longer bring a folded coded job back: it is taken out again at once; the driver's loaded / on-the-road / delivered ticks,
  site-ready and note from that screen go to the main job, one copy of what the screen had is kept, the history says so. (This
  closes the known gap above.) (2) The fold names what the coded job had that was NOT taken (week, due, delivery date, hand-typed
  hours, step, value) on the import screen and in the job history. Also: a coded line further on no longer tags the main job for
  delivery. Tests `cf26b-fold-review` 21/21, `cf26-code-fold` 24/24. **Full suite (414 files, fake database): 10,673 pass / 223
  fail; every failing file re-run on live `main` — no check fails here that passes on live** (one two-PC timing check differed in
  the big run and fails on live too when run alone). Re-review: GO WITH CONDITIONS. Still open, for Garry: with the new lists
  switched OFF, pairs already on the board are not folded (live has lists on); a week / step change on a WO-BI- job not yet
  exported drops off Export Changes when it is folded (the WO-BI- order in Cienapps keeps its old step); the import preview does
  not show a coded line's value when it differs from the main job's (the fold result does).
- **Project sequence (Garry 26 Nov, NOT BUILT YET):** numbering always 1 upwards; a job's number ("#7") shown beside the work order
  everywhere the WO shows; a shipped job drops off the table and the rest renumber. (The "Show shipped (n)" link is dropped — 27 Nov below.)
- **Build order (Garry 26 Nov):** 1) coded work orders, 2) sequence numbers, 3) Saw and Stores day buttons + missed lists.

### 27 Nov 2026 (Garry) — Project sequence: shipped jobs drop off, real steps, one source (BUILT, branch feature/seq-steps-shipped)
Plan: docs/PLAN-seq-steps-shipped.md (approved 27 Nov, all three key questions = the recommended default). Replaces the 12 Nov
"show finished" line and the 26 Nov "Show shipped (n)" link.
- A work order that has **shipped or been delivered** leaves the sequence completely and the rest renumber 1, 2, 3… — no "show
  finished" link. "Finished" is the app's one rule (`woFinished`: on the Shipped tab, Cienapps step 9 / 10 / 11, or delivered;
  a job brought back from Shipped is live again until delivered again). Screen only: nothing in the database sequence is changed.
- Finished rows count nowhere on the sequence: numbering, tick bar / Whole house / Whole block / From here down / Spread, moves
  and Move to #, "put them under row #" on a Cienapps file, PM nudges, the "dates differ" box, "taken out", the pre-production pool.
- A project whose rows have all shipped says "All n work orders in this sequence have shipped" — Start is not offered again; new
  WOs from the next import still land 🆕. A Cienapps-file line for a shipped house is still skipped (= "shipped — WO-x").
- On-hold jobs stay (⏸ ON HOLD beside the step badge). Brought back from Shipped → back in its old place with "↩ back from Shipped".
- Progress column = the job's planner step badge (same as board / Deliveries) + Deliveries status (🚚 to plan · 🚚 van + day ·
  LOADED / DISPATCHED + time · in store) + the board's list chips (📋 no list, red when late · 📷 photo list · 📋 list ready ·
  ⊘ no list needed; check chips only with "lists must be checked" on). The old "processed / cut" words are gone (Q3 — the
  processed tick stays in Johnny's pool).
- Floor / Unit / Name show the job's own values (a ✎ correction shows at once); a different upload-line name is small and grey
  underneath. Build also shows the board week. Moved = the board's "🔁 moved n×" button (tap for history).
- Installation management, when it comes, starts from the **Shipped tab** (not the sequence).
- No Supabase change.

### 30 Nov 2026 (Garry) — Project sequence: PMs change fixed jobs directly, no request (BUILT, branch feature/seq-steps-shipped)
Garry: "remove the request for permission to change the sequence. we can look at introducing it again after a while when roll
out is further on."
- **Change requests are switched off by a Settings tick**, default **OFF**: Settings → "PM sequence & pre-production" → "PMs must
  ask the Production Manager to change jobs inside the fixed window" (Admin PIN; saved as `settings.seqAsk`; missing = off).
  Tick it later to bring the B7 requests back exactly as built.
- *(changed 18 Dec 2026: re-dates only — moves of 🔒 jobs need no reason and are not logged as "direct"; see "18–19 Dec 2026 — Project sequence moves")* Off: a PM moves / re-dates a 🔒 fixed job himself, like the office — a reason is needed and the change is logged as a
  "direct" row (counted in the scorecard "Late changes"). Undo inside the window is logged the same way.
- Leftover requests: a job still in an open request is not changed directly — "Waiting for the Production Manager — withdraw that
  request first". The Production Manager's "✋ Requests" tab stays only while requests are on or a leftover is still open / not
  applied / not recorded. All request code and the `seq_requests` table stay; no Supabase change.
- The **✎ job-details edit on the sequence stays** (needed for P-number jobs).
- Tests about the request flow run with `seqAsk: true` in their fake settings.

### 2 Dec 2026 (Garry) — Saw and Stores: scheduled jobs only (branch feature/saw-stores-scheduled, plan docs/PLAN-saw-stores-scheduled.md)
Garry: "we need to clean out the saw and stores pages. we need to start clean. any jobs that are at shipped stage should not appear
on these pages." … "Jobs only appear on saw and store page when they are scheduled for delivery. Only other time is when a job is
sent directly to saw." Stores: "same as saw. only jobs that are scheduled for delivery."
- **Scheduled = booked on a van AND a day** on 🚚 Deliveries (any week). Ticked 🚚 but still in "To plan" does NOT count.
- **Sent directly** (Cutting Lists → ➜ Send) = on BOTH Saw and Stores straight away, booked or not, until finished.
- **Shipped jobs never show** on Saw / Stores (TO DO, Work ahead, DONE, WAITING, sheets, prints, Management tiles).
- Snag lists with a deliver-by date: unchanged. Work already started on a side (ticked / waiting / released / signed off) stays
  while the job is live, so nothing started vanishes. A booking taken off a van with nothing started: the list leaves again.
- Bench dates come from the van booking (cut by = the day before the earliest van day); old due dates of shipped houses ignored.
- No "Start clean" button; no data changed or deleted. Live numbers on 2 Dec: 174 lists on Saw/Stores today → about 15 booked + 1 sent.
- Go-live: reload every Saw / Stores screen (old tabs keep the old view until reloaded).
- Built 2 Dec (Coder): a booking taken off a van with nothing started on that side → the list leaves that page; anything started
  (ticked / waiting / released / signed off) → it stays on that side while the job is live. ➜ Send is on every unsent live list
  (was drafts only). The saw's amber "n jobs waiting for a cutting list" line is gone (booked jobs only, the red box). Full suite:
  10,731 pass / 236 fail (main 10,678 / 236), nothing newly failing. Open for Garry: snag lists keep the old rule even on a
  shipped house; a list signed off long ago on a job that never ships in the planner stays in DONE.

### Deliveries: shipped jobs off, one-line van cards (Garry 30 Nov / 1 Dec 2026) — plan docs/PLAN-deliveries-shipped-compact.md
Garry (30 Nov): "completed and shipped jobs cannot appear on the deliveries pages… they are clogging the deliveries page" and
"when the work orders are placed on the vehicle we need to really condense the card: location, customer and title is all that
is needed. keep to one line if possible." (30 Nov: 68 shipped jobs sitting in To plan / Later.)
- **E — shipped / installed / invoiced jobs are hidden from 🚚 Deliveries** (display only — nothing untagged or deleted).
  Exception: a shipped job on a van THIS week (or an earlier week not closed) with no driver tick stays on its van with a small
  "📦 SHIPPED" mark until 🔒 Close week; Close week files it in 📚 Past weeks as "shipped — not ticked" and does NOT send it back
  to To plan. Loaded / on-the-road / delivered cards stay as now until the week is closed. A shipped job booked on a LATER week
  is hidden.
- **Brought back from Shipped, delivered again, week closed** (bug also on main): it now goes back to the 📦 Shipped tab instead of
  coming back to the Capacity Board / sequence / totals.
- **F — a card on a van is one line:** tick · Unit / Floor · Customer · Title · status button · ⋯ (⋯ = the full card in a window).
  When every job in a van-day cell is for one customer, the customer shows once at the top of the cell. WO number off the line
  (in the hover text and the ⋯ window). Pool and Later cards unchanged.
- **(Tester round 1, 1 Dec)** a shipped job stays on its van only if it was booked in (or before) the week it shipped; a later booking
  never shows and is filed at Close week; booking a shipped job onto a later van is refused.
- **(Garry 3 Dec) One line per work order everywhere** — "the cards in the delivery board are way too big … one line per work order …
  Customer, Title, floor, unit, WO status, list added or +list … update the status on this board to shipped and it fall off the board.
  the page is way too long". Pool / Later rows: tick · Customer · Title · Floor · Unit · step · list · status · ⋯; van rows: tick · U · F ·
  Title… · short step · list · status · ⋯ (customer heading once per cell). Everything else in ⋯. 📦 Shipped in the status menu and
  "📦 Mark shipped (n)" in the blue bar = 9 JOB SHIPPED by hand, off Deliveries at once (even off a van this week), Undo for 10 s,
  Close week files it "shipped from Deliveries by <name>". To confirm: "U 12 / F 1" short labels on van lines; van grid scrolls sideways
  at 1366 px; loaded / on-the-road jobs cannot be marked shipped from the board.
- **(Garry 4 Dec)** "work order number needs to be with all jobs on delivery page" → the WO number is first after the tick on every
  Deliveries row (van rows too; van day columns about 320 px, grid scrolls sideways inside its panel). Confirmed: office and the
  Production Manager can ship from the board; any step can be shipped, with the cutting-list warning.
- **(Garry 4 Dec, after go-live) "job shipped is still appearing on delivery page" → shipped jobs NEVER show on Deliveries, no
  exceptions** (any week, booked / loaded / on the road / delivered). Close week still files them for their week. Delivered but not
  yet shipped (Cienapps 7 / 8) stays until the week is closed. Branch hotfix/deliveries-shipped-always-off.
- **(Garry 7 Dec)** "all these jobs shipped should not appear on the deliveries page" → a shipped / delivered job that is NOT on a van
  (no day booked) never shows on 🚚 Deliveries, whatever its loaded / on-the-road / delivered ticks (display only — nothing wiped).
  Jobs on a van are unchanged: they stay on that van until 🔒 Close week (**since 10 Dec this applies only to a job delivered but NOT shipped; a shipped job is never on a van — see 10 Dec**). (Before: a job ticked delivered in To plan stayed there for ever.)
- **(Garry 7 Dec, follow-up)** "if it is ticked on planner as delivered we need to see it on the export changes so we can update
  cienapps. we should be able to place a job back on the delivery board if a mistake is made" → Export Changes has a new list
  "✓ Delivered in the planner — set 9. JOB SHIPPED in Cienapps" (every Cienapps job ticked delivered — driver or office — while
  Cienapps is below 9; drops off by itself when an import brings 9+, or when the job is brought back; own sheet "Delivered" in the
  Changes Excel). Ticking DELIVERED on a job not on a van: the toast says it is off Deliveries and on the 📦 Shipped tab, with a 10 s
  ↩ Undo. The 📦 Shipped tab lists it under "✓ Delivered — not yet shipped in Cienapps" with ↩ Back to Deliveries (back in To plan,
  marked "brought back — rebook"). Before (and on main): a delivered tick never showed on Export Changes.
- **(Garry 10 Dec)** "can you check that the cutting list and the delivery pages are updating with the steps from the import for
  cienapps. the job shipped work orders need to fall off these pages." Tester traced it (tests/stage2/step-follow.test.js). Garry's
  answers: "1. yes [saw/stores fix into the Deliveries branch]. 2. To plan. 3. yes [keep shipped, list on Export Changes as a mismatch]".
  - **1.** A cutting list whose tagged jobs are ALL shipped / delivered leaves Saw and Stores TO DO / work ahead, "Print today" /
    "Next 3 days", the sheets-needed panel, the Management tiles and the "waiting on material" counts. A side already signed off
    stays on DONE. Part-shipped lists stay (shipped chips say JOB SHIPPED); ↩ Back to board makes the list live again at once.
    List data is never changed; still in the Lists library under "show finished". Lists with no WO behave as before.
  - **2.** A job released from ON HOLD goes back on 🚚 Deliveries in **To plan** on the import that releases it (step 6/7/8, or it
    was on Deliveries when it went on hold). The old van / day is not restored; if it had one the row says
    "⏸ back from hold — was <van · day> — rebook".
  - **3.** A step going backwards in Cienapps (8 → 6, shipment reversed 9 → 7): the planner keeps its step (a shipped job stays
    shipped). **REPLACED 11 Dec (F4) for shipments:** a shipment Cienapps reverses is now reversed in the planner too; 8 → 6 unchanged. Export Changes lists it under "⬆ Planner is ahead of Cienapps — set these steps in Cienapps" (also a sheet
    "Ahead of Cienapps" in the Changes Excel) until an import brings the same step or later. Never listed twice (Changes This
    Session step line / Delivered list win). The import preview flags "shipment reversed in Cienapps".
  - Also merged (7 Dec fix): an import flags a NEW job with a blank Cienapps step "no Cienapps step — check in Cienapps".
- **(Garry 10 Dec)** "when a job is shipped it goes straight onto shipped page and drops from other pages straight away" → PR #27
  (hotfix/deliveries-shipped-always-off) merged into this branch: a SHIPPED job (📦 Shipped tab, or Cienapps 9 / 10 / 11 not brought
  back) never shows on 🚚 Deliveries — no "stays on this week's van with 📦 until Close week" any more; Close week still files it once.
  DELIVERED but not shipped (Cienapps 7 / 8): not on a van → off Deliveries (Shipped tab "✓ Delivered — not yet shipped", Export
  Changes, ↩ Back to Deliveries, 10 s Undo); on a van → stays green until Close week. A shipped job with a "waiting on material"
  line does not come back onto the Capacity Board.
- **(Garry 10 Dec) Pull request 2 of 3 — built on branch feature/saw-stores-van-or-sent (PR #23 merged onto this branch):**
  "saw/store only see when on a van or when straight to saw button is used". Saw and Stores show a list only when a LIVE job on
  it is booked on a van and a day on 🚚 Deliveries, or the list was sent with "➜ Send to saw & stores" on Cutting Lists (Garry's
  "straight to saw button"); also kept: work already started on that side, a job a Cienapps date change took off its van ("to be
  rebooked", red), snag lists with a deliver-by date. A list whose jobs have ALL shipped / delivered never shows (sent, started or
  with a leftover van booking — shipped wins); a side already signed off stays on DONE with "📦 job shipped". Cut-by = the
  working day before the van day. One rule (listOnBench) for both pages, Print today / Next 3 days, sheets needed, WAITING,
  Management tiles, phone and the chip on Cutting Lists. Display only — no Supabase change, nothing deleted. Day one: the pages
  go from ~174 lists to roughly the booked + sent ones (about 16 on 2 Dec). Plan: docs/PLAN-saw-stores-scheduled.md.
- **(Garry 10 Dec)** "i can do pulls one by one" — pull requests go to Garry one at a time.
- **Open questions for Garry (Manager, 10 Dec, PR #28 — not blockers, fix in the next pull request): ANSWERED 11 Dec — see below (F1, F2, F3).**
  1. *(answered 11 Dec — F1: yes, stays on the driver's phone)* Driver mid-run: a loaded job set to step 9 (by hand or by an import) vanishes from the driver's phone within 2 minutes, he cannot tick it and the delivery gets no who / when (Close week files it "shipped — not ticked"). Should a shipped job that is already loaded or on the road stay on the driver's phone only, marked 📦, until he ticks it or the week is closed? (Manager recommends yes.) Until then: don't set step 9 or run a Cienapps import while vans are out.
  2. *(answered 11 Dec — F2: yes)* Scorecard: shipped jobs drop out of "on time this week" while the week is open, and a shipped-not-ticked job counts as late after Close week. Should a job Cienapps says is shipped count as delivered on time? (Manager recommends yes.)
  3. *(answered 11 Dec — F3: yes)* Items to follow: a shipped job's "waiting on material" rows on a list with no other live job now show nowhere (data kept). Should such a list stay on Saw / Stores for its waiting rows only? (Manager recommends yes.) Live check 10 Dec (read-only): no live job is in this state — the only waiting rows are the two October example lists L201 / L203.

### Shipped follow-ups (Garry 11 Dec 2026) — branch feature/shipped-follow-ups (on top of PR #29)
Display / logic only — no Supabase change, nothing deleted, role rules unchanged, Cienapps upload sheets unchanged (one new sheet
"Brought back" appended last on the Changes Excel).
- **F1 Driver** — Garry: "stay on drivers phone. the drivers will be bad at ticking at the start we cannot lose the office update to
  shipped". A shipped job booked on a van + day (any stage, week not closed, booked in or before the week it shipped — a later booking is a leftover, as on 1 Dec) stays on the DRIVER screen for that van / day, marked
  "📦 SHIPPED", until he ticks DELIVERED / ALL DELIVERED or 🔒 Close week. His tick records who / when and never changes the shipped
  status (step 9, shippedAt, 📦 Shipped tab stay; still off the office Deliveries board, pool, floor screen and counts). Close week
  files it as delivered by him. Not listed on "✓ Delivered in the planner" (it IS shipped). Shipped tab card: "✓ Delivered <when>
  by <driver>" / "🚚 On the driver's run — <van · day>".
- **F2 Scorecard** — Garry: "yes". A shipped job booked for the week counts as DELIVERED (never a miss, partial run or never left;
  no reason asked). On time if not moved and the driver's tick or the shipped date (whichever is earlier) is on or before its
  booked day; no usable date → on time. Old closed weeks: their "shipped — not ticked" rows count as delivered on time (they hold
  no shipped date). Close week now stores the shipped time on the row. Management DELIVERED tile / panel and Past weeks
  "Delivered n/N" include shipped jobs.
- **F3 Waiting lines** — Garry: "yes". A list whose jobs have all shipped but still has rows waiting on material stays on Saw /
  Stores for those rows only: ⏸ WAITING, then TO DO once released ("📦 job shipped — items to follow"), in the waiting counts and
  the Management tile; Shipped tab "⚠ n waiting". The job does NOT come back onto the Capacity Board. One more reason ('follow')
  in the one rule (listBenchWhy). When the last row is cut / picked or un-parked, the list drops off as before.
- **F4 Reversed shipment** — Garry: "if reversed on one needs to reverse on the other". Replaces the 10 Dec "keep it shipped".
  An import bringing a step below 9 for a job the planner has shipped, when Cienapps itself had it at 9+ (last Cienapps step ≥ 9):
  the planner reverses too — back on the board at the Cienapps step, off 📦 Shipped, on Deliveries in To plan if tagged or at
  6 / 7 / 8 (old van not restored; "↩ shipment reversed in Cienapps — was <van · day> — rebook"), logged, flagged and counted in
  the preview, safety backup at Apply. A job shipped by hand while Cienapps never reached 9 stays shipped (Ahead panel). 8 → 6:
  unchanged (planner keeps 8). Planner side: "↩ Brought back in the planner — reverse the shipment in Cienapps" panel + sheet on
  Export Changes (until Cienapps goes below 9 or the job ships again).
- **F5 One-step file** — Garry: "yes. new work orders need to match steps from cienapps". A file with rows at fewer than 3
  Cienapps steps while live board jobs at other steps are missing from it: red warning in the preview ("This file only contains
  jobs at step … — it looks like a filtered Cienapps export. Jobs at other steps (n on the board) will not be updated.") and a
  confirm at Apply. New work orders still take the step Cienapps gives them.
- **F6 Blank step** — Garry: "flag". An existing job with a blank Cienapps step in the file is flagged in the preview ("no
  Cienapps step — check in Cienapps") and shows "⚠ no Cienapps step" by its step on the Capacity Board until an import brings one;
  a job with no step shows "— no step —" and the step filter finds it with "no step". Not on Export Changes (no natural panel).
- **Round 2 fixes (Coder, 14 Dec, after the Tester's round 1):** F3 with the live list store (v2) — a fully shipped list's waiting /
  released lines now load on a fresh screen (two small extra reads at start-up; no extra poll requests). F4 — a shipment Cienapps
  made and then reversed across a hold (9 → 12 ON HOLD → 7), and old jobs shipped by an import before the planner kept the Cienapps
  step, are reversed too; a job shipped by hand / from Deliveries while Cienapps never had 9 still is not. F2 — "delivered this week"
  on Management, the Production Manager customer view and the scorecard all use the same jobs Close week files for this week (old
  never-closed weeks no longer counted as this week); a shipped job the driver ticked is judged on time the same way live and after
  Close week. The step filter "no step" also finds a job whose Cienapps step came blank.
- **Round 3 fixes (Coder, 14 Dec, after the Tester's round 2):** a job shipped BY HAND that Cienapps then puts ON HOLD (12) and
  releases (7 / 8) is no longer reversed — 12 ON HOLD never counts as "Cienapps has caught up" (same for "Undo complete"); this also
  keeps "↩ Bring back to board" able to put the old step back after a hold import. One explicit marker on the job, **cienShipped**
  (the 9 / 10 / 11 step Cienapps itself last said), decides reversals: a job shipped from Deliveries or by hand that Cienapps later
  confirmed at 9+ is reversed when Cienapps goes below 9 (also across a hold), the same way; a job Cienapps never had at 9+ never is.
  No Supabase change (a new field inside a job). "DELIVERED this week" now also counts a shipped job the driver ticked delivered
  with no van booking (same list Close week files); "📦 shipped … — not ticked" shows the date when it shipped outside the week.
- **Round 4 fixes (Coder, 15 Dec, after the Tester's round 3):** a job already delivered and filed by Close week (Cienapps still
  6 / 7 / 8) is never tagged for Deliveries again by an import (it was filed again every week); a job brought back on purpose still
  is. The rule for reversals: **reversed only if Cienapps itself has said shipped (marker or last step 9+); the old-data guess never
  applies to a job the planner shipped** (every hand ship now leaves a mark old screens never delete). A hand ship made while
  Cienapps is not at 9 / 10 / 11 drops an old "Cienapps said shipped" mark (it was for an earlier shipment).
  **Known old-screen limit (go-live: reload every device):** a screen still on the old version that applies the import reversing a
  shipment cannot reverse it — the job stays shipped (listed on Export Changes "Ahead") until reversed by hand.
- **Open questions for Garry (shipped follow-ups, round 2 — not blockers):**
  1. **(M1) Reversal after the driver ticked DELIVERED.** When Cienapps reverses a shipment (9 → below 9) for a job the driver had
     already ticked DELIVERED, the planner currently clears his tick, puts the job back on Deliveries in "To plan — rebook" and
     writes the old stamps (who / when) into the job's history. The goods are at the customer, so should a driver-ticked job instead
     stay delivered (only the step goes back on the board)? Left as built until you decide.
  2. **(M4a) A job shipped BEFORE its booked week** (e.g. shipped Sunday, booked Monday next week) is a leftover booking: it is not
     on the driver's phone. As built now it counts as delivered ON TIME in that week's numbers — live and after Close week (Close
     week files it "shipped — not ticked"). The other choice is to count it in neither. Which do you want?

### Cutting Lists: shipped lists off, lists with no work order (Garry 15 Dec 2026) — hotfix branch hotfix/lists-shipped-off
Garry: "the shipped jobs need to fall off the cutting list window. this change is needed asap"; and, on draft lists with no work
order showing as live lists: "how can these be in live lists there is no work order or locations" / "how can we stop this happening".
Display only — no Supabase change, nothing archived or deleted by itself.
- **Shipped lists fall off.** A list (not a template, not archived, not a snag list with a deliver-by date — that is live work after shipping) whose work orders are ALL in the planner and shipped (the one
  rule, listShipOff / woFinished — same as Saw / Stores / Deliveries; a job brought back from Shipped is live again) no longer shows
  on 📋 Cutting Lists: Lists home (every state filter), its counts, the Project picker counts, the "⏸ Waiting on material" panel on
  that page, the "n lists on WO" warning, the attach choosers ("More ways to attach a list") and "⧉ Copy into … as a template".
  A mixed list (one job shipped, one live) stays. Still reachable: **"📦 Shipped lists (n)"** at the end of the Lists home filter
  row (off by default, not remembered) shows only those lists — View, ⧉ Copy, 📐 Save as template, Edit as before. 🔍 Find old list
  still finds them (it searches done and archived lists too). Saw / Stores unchanged: F3 "items to follow" still shows a shipped
  list's ⏸ WAITING lines there, and the 📦 Shipped tab still says "⚠ n waiting".
  (Before: on main such a list stayed on Lists home as "Done" under the default "Not archived" filter.)
- **Stop orphans.** Taking the LAST work order off a list asks first: "This list will have no work order. Archive it?" —
  [Archive the list] [Keep it as a list with no work order] [Cancel]. With the lists switch on the only place this happens is the
  Capacity Board's 🗑 Delete order (the job's lists lose their tag); Cancel leaves the job too. Archive = the normal archive (nothing
  deleted). A list already sent, started or signed off on the saw / stores is never archived from here (its tag comes off, as today).
- **Mark orphans.** A live list with no work order (not a template, not archived, not a snag list with a deliver-by date) shows a red
  "NO WORK ORDER" chip in the Work orders column, and these lists sit together at the bottom of Lists home under "Lists with no work
  order (n) — archive or add a work order". Hand lists sent to the saw with no work order still work on Saw / Stores exactly as
  before. Lists imported from Excel and not yet attached to a job also land in this group.

### Project sequence number on every page (Garry 7 Dec 2026) — plan docs/PLAN-seq-number-everywhere.md, branch feature/seq-number-everywhere
Garry (7 Dec): "i need the project sequence number prominent on all pages - capacity, deliveries and cutting list". His answers:
- All screens including driver and floor: **"yes"**.
- **"shipped jobs drop off and reset renumber"**.
- **"the project is imported so it must have a sequence. have the sequence in the sequence it is imported and then PM changes it if needs be"**.
- Sort Deliveries To plan by number within each customer: **"yes"**.
- Number on prints with a printed-at time: **"yes"**.
Defaults told to Garry (not changed by him):
- "Import order" = **WO number order** (the file's row order is not stored, and the job list's order can differ between two PCs after a merge).
- A job whose customer is not linked to a project gets **no number**. (Replaced 11 Dec: "All jobs need a customer" — numbered per customer.)
Decisions as built:
- The number is worked out on screen each time (nothing new saved, no Supabase change). Per project: the PM's sequence rows in order,
  then the project's live jobs that have no row yet, in WO-number order, numbered on after the last row ("not placed yet").
- Not counted (no number): shipped / finished jobs, on-hold jobs (they take their row's place again when released), hand jobs, removed rows.
  Counted: waiting rows with no WO yet, so #7 on the board = #7 in the PM's table. P-numbers count like WOs.
- **Replaces the 24 Nov due-date-first rule in To plan** (d24): inside each customer, by project, then the number; jobs with no number
  after them by due date, then WO number. Later and the rebook group unchanged. With the sequence off (lists off / tables missing) it is d24 as before.
- Never in Cienapps exports, search text, copy buttons or saved values. Sequence off = no number anywhere, prints exactly as before.
- **(Garry 8 Dec) Pill colour** — "yes" to a different colour so it stands out from the navy Unit badge. Chosen: **teal #0f766e**
  with white bold text (5.5 : 1, passes WCAG AA) and a thin white ring so it still shows on red late rows and the dark navy bars.
  Not used for any other meaning (navy = Unit, blue = Floor / filters, purple = P-numbers, red = late, green = done, amber / gold =
  guess / due, grey = none; the 🏬 In store tab is a brighter cyan #0e7490). The PM table # column is teal too; "not placed yet" stays grey.
  Printed from the browser: black outline, black "#7". The print sheets (run sheets, dockets, labels, lists) print "#7" in bold black as before.
- **(Garry 8 Dec) Go-live order:** **"Deliveries 1st, sequence second and clear all last"** — this branch sits on top of the
  Deliveries branch (health/2026-12-07-delivered-off-deliveries) and goes live after it; the Clear All removal goes last.
- **(Garry 8 Dec) Cutting Lists count:** **"need to count every work order that needs a list. as the jobs are shipped the requirement
  for list drops off also"** — the count stays as it is: every live job without a list; shipped jobs already drop off. No change.
- **(Garry 11 Dec)** "each customer project need a sequence starting at one this number follows the work order every where until
  shipped then it fall off and on to shipped list. bough in jobs treated the same way as every other work order" · History column:
  **"label enough"** · PM approval: **"drop the approval for now. will bring back later"** · older pull requests: **"ok close. need
  the features from them in new pull request"**. Built (round 3, docs/PLAN-seq-number-everywhere.md "Round 3"):
  - This branch now sits on PR #29 (main + Saw/Stores only when on a van or sent); the number shows on #29's cards and prints.
  - *(changed 18 Dec 2026: the reason / log is now for DATE changes only — moves need none; see "18–19 Dec 2026 — Project sequence moves")* PR #22 merged in: PMs change the sequence and dates directly, also inside the 🔒 window — a reason is asked and the change is
    logged; Settings tick "PMs must ask the Production Manager to change jobs inside the fixed window" (Admin PIN, **OFF**) brings
    the requests back later. Progress = real planner step + Deliveries status + list status; floor / unit / title from the job;
    Build shows the board week. #22's own renumbering dropped (one rule: the number on every page). PR #21: nothing missing.
  - Bought-in / coded WOs: numbered like any other job when they are a job of their own; folded into the main WO = the main WO's number.
  - History column stays "Row position".
  - Go-live: the 1 open sequence request from 27 Nov is NOT cleared by the code — with the tick off it stays on the Production
    Manager's "✋ Requests" tab until he approves / refuses it or the PM withdraws it; until then its jobs can't be changed directly.
  - **(Garry 11 Dec) "All jobs need a customer"** — answer to (1) below: EVERY live Cienapps / P-number job gets a number. A job
    with no usable project (customer not linked, customer fits two+ projects, project inactive, blank customer) is numbered in a
    run per CUSTOMER (1..n in WO order, same not-counted rule), hover "Customer sequence n of m · <customer> · …why…". The number
    changes when the customer is later linked (accepted). Lists home shows "n jobs numbered by customer only — not in a project
    sequence" with the customers, why and what the office does. P-numbers are offered in "📌 To place / confirm" like any job
    (a person places them; never matched automatically). Built round 4, docs/PLAN-seq-number-everywhere.md "Round 4".
    Still open: a WO the PM took out of the sequence by hand — number it again as "not placed yet", or leave it without (kept: without)?
    Two projects for one customer: no per-job project picker exists — the Cienapps customer must name the phase / site.
  - **Open for Garry (answered 11 Dec for (1), see above):** (1) a job whose customer is not linked to a project still has no number (also: on-hold jobs, hand jobs,
    a WO the PM took out of the sequence, and while the sequence is off) — numbering such a job by its customer name is possible
    (screen only) but needs his yes; (2) the PM table keeps "Show shipped (n)" (this branch, 7 Dec) although 27 Nov said "no show
    finished link" — shipped rows are hidden by default, never numbered.


### Supabase SQL still to run (Garry 11 Dec 2026)
- **(Garry 11 Dec) "22. yes"** — the nightly server backup (pg_cron job `planner-nightly-backup`, 00:20 UTC, SUPABASE_CHANGES.md
  23 Nov section) is approved. **"23. yes"** — one step-by-step for the SQL still to run: `docs/SUPABASE-STEPS-2026-12.md`
  (branch health/2026-12-11-supabase-steps). Order: 1. 18 Nov empty-save guard, 2. nightly backup (switch on pg_cron first),
  3. 30 Nov search-path tidy-up LAST (the guard re-makes `save_list_revision`). Garry runs it himself; nothing run on live by Claude.
- Five SUPABASE_CHANGES.md sections confirmed run on live 7–11 Dec and relabelled ALREADY RUN (Merged P-numbers, PM sequence,
  Project details, Photo bucket, Stores dockets). Which old-screen guard (3 Nov or v2) is live is not known from the files — the
  guide gives a read-only check.

### PM uploads work orders for his own projects (Garry 15 Dec 2026) — plan docs/PLAN-pm-upload-work-orders.md, branch feature/pm-upload-work-orders
Garry: "i want an option the PM page that they can upload work orders for their own projects" · "the PM uploads will be from real
work order only. i think this is the best and simplest way".
- **File:** the normal Cienapps work-order export (same as the office Import tab).
- **"Add and update"** — the office import's rules, his projects only: new work orders added; steps, due / delivery dates and the
  other import-owned fields on his jobs updated; rows for other projects ignored.
- **"Office only"** for ship / hold / release / reversal: his upload moves steps up to 8 PALLETED; a row that would ship (9 / 10 /
  11), put ON HOLD (12), release a hold or reverse a shipment is not applied — "office import needed", job left exactly as it is,
  so the next office import still does it.
- **Unlinked customer: "Let him pick"** — one of HIS projects (or leave it out); picking links the customer to that project for everyone.
- Defaults told to Garry (not changed by him): (1) a NEW work order at drawing stage is skipped — "office import needed —
  drawing stage"; (2) the PM sees date changes but has no Keep choice and cannot move a job to another week (usual defaults:
  Take, Keep where the planner moved the date); (3) P-number merge and the coded-WO fold stay office-only.
- As built: "⬆ Upload work orders" on the PM strip and his sequence page; the old sequence button renamed "⬆ Upload sheet (before
  WOs exist)"; a wrong file is offered the right way in, both ways; history "Cienapps import (uploaded by NAME, PM)"; safety backup
  before every PM upload; office Import tab shows "NAME uploaded N work orders for PROJECT at HH:MM" (last 7 days, read from job
  history). No Supabase change; nothing new in settings. Residual risk: all PMs share one PIN and pick their name on the phone.
- **Garry 15 Dec (after the Tester's round 1):**
  - "PMs can change dates and steps" → default (2) above is replaced: the PM preview now has the office's own per-row due-date
    and delivery-date **Keep / Take** choice (Take all / Keep all too; no week-move), and a warning at the top when his file
    changes dates: "⚠ N due dates will change · N booked deliveries will come off the van to be rebooked — check this file is
    your latest export". Ship / hold / release / reversal stay office-only, as he chose earlier.
  - "if PM imports work orders they need to go on to capacity board" → confirmed, no change needed: a PM upload adds new jobs
    through the same import code as the office (same fields, auto-scheduled to their due-date week by the same rule, on hold /
    unreadable date left unscheduled the same way). Nothing extra for the office to do.
  - PM shared PIN: "ok for now".
  - "JOHN add to PM page when he creates work order not before. this is less margin for error this way with merging locatiopns
    with work orders" → his preference: projects / work orders come into the PM page from REAL work orders (this upload), not
    before. Recorded only — no code change for it now.
- **Round 2 fixes (Coder, 15 Dec):** a customer that already fits any project is never offered in the "not linked" picker and
  never linked (a customer fitting two or more projects equally is offered only when one of them is his, and only those of his);
  every picked customer is re-checked against the projects read fresh at Apply (linked elsewhere meanwhile → nothing linked or
  applied, preview shown again); his projects re-read at Apply (a project taken off him → its rows "another PM's project", shown
  again); a job at 12 ON HOLD in the planner with no on-hold marker counts as on hold (release stays office-only); a row the office
  import would do nothing to is counted unchanged, not "office import needed"; no false "deleted on another PC"; a due-date-only
  upload gets its history line (the Import-tab note counts it); a second failed customer link says which customer was linked.
  Accepted-risk candidate for Garry: two PMs on the SAME project applying within about a second — the last save wins the step
  (see the plan doc).

### Set the step on the Project Sequence page (Garry 16 Dec 2026) — plan docs/PLAN-seq-set-step.md, branch feature/seq-set-step
Garry: "i would like to be able to update the step in the project sequence page and that step would follow through all the pages".
His answers (16 Dec):
- **PMs** — steps up to **8 PALLETED only, on their own projects**; shipping (9 / 10 / 11) stays with the office and the Production Manager.
- **Backwards** — office and Production Manager only (PMs forward only), **with a warning**.
- **"Set step" for ticked rows** — yes.
- **Hours at 7 ASSEMBLY COMPLETE / 8 PALLETED set by hand** — come off the week's capacity straight away, on the Capacity Board and
  the sequence page, as an import does (hours typed in by hand are kept).
As built (no Supabase change, nothing new in settings, no new stored fields):
- The step badge in the sequence row's Progress cell is a button ("5 WORK ORDER PROCESSED ▾", 44 px) for a live planner job, only for
  someone who may change that project (the project's PM, the office, the Production Manager). Not on waiting rows, "not in the
  planner", on-hold or shipped rows; shown on "not placed yet" rows. Tap → one big button per step; the ones not allowed are greyed
  with the reason ("office only — moving back", "office only — shipping"). 12 ON HOLD is never offered.
- One code path with the Capacity Board's step box (stepSetApply; 9 / 10 / 11 by the office through the board's ship code), so the
  step follows through every page. History: "Step 5. WORK ORDER PROCESSED → 7. ASSEMBLY COMPLETE (set on the sequence page)" by
  "NAME (PM)" or the office name; Export Changes lists it (Changes This Session, then "Ahead" with Set by).
- The planner is read again before the change: changed meanwhile → nothing changed, "WO-x is now at 7 (set by Ann 10:02)"; no
  connection → "No connection — step not changed."
- Confirm for a jump of 3+ steps, a change that puts it on 🚚 Deliveries To plan, moving back (office, warning "The next Cienapps
  import puts Cienapps' step back if Cienapps is further on") and shipping (the board's wording).
- Hours: at 7 / 8 the import's own rule (0 h, hand-typed hours kept) — on the board's step box too. Moved back below 7 from 7 / 8
  (office): the import's rule for that step without an Hours column (estimate from value / 1 h); the next import brings Cienapps' hours.
- "↶ Undo step" at the top for 10 minutes (this screen, memory only). Ticked rows: "🔢 Set step" — forward only, 1–8, confirm
  listing each WO old → new; skipped rows listed.

### 18–19 Dec 2026 — Project sequence moves (Garry) — plan docs/PLAN-seq-moves.md, PR A branch feature/seq-moves-a
Garry (18 Dec): "you need to look at the moving around of work order on the project sequence board it is not work well. jobs not
being repositioned easily or going into where i want them." Numbering stays: 1 at the top, working down, the number follows the
work order through every page. His answers:
- Plan the move fixes: **yes**.
- Jobs inside the 14-day fixed window (🔒): **"Move like other jobs"** — no reason box for a MOVE, any role.
- Q1 (19 Dec) **"Can I have a prompt pop up to tick work orders with the same location"** — the "Whole house" tick box goes; when a
  job is ticked and other jobs share its location (same floor + unit) a pop-up asks to tick them too; drag / "Move ticked to #…"
  then moves them together (PR B).
- Q1 follow-up (Garry 20 Dec) **"Yes that's correct. But if there is 3 orders I might only need to move 2. I need that option"** —
  the pop-up lists the other jobs at the location, each with its own tick box, so he picks which ones move with it (PR B).
- Q2 **yes** — dragging a ticked job moves all ticked jobs, "Moving n ticked rows" (PR B).
- Q3 **"stop counting"** — moves of 🔒 jobs no longer count in the scorecard "Late changes"; date changes inside the window still
  count (PR A). Old 'direct' move rows already recorded stay in their weeks (history is not changed).
- Q4 **yes** — drop on the header = #1; on a grey "not placed yet" row or the space below the table = bottom of the placed rows,
  each with a message (PR B).
- **Reversed:** B7 (9 Nov) request / reason for ORDER changes inside the window → now dates only; 30 Nov and 11 Dec "a PM moves /
  re-dates a 🔒 job himself — reason needed, logged as direct" → now re-dates only; plan rule 6 (docs/PLAN-project-details.md,
  "a row put above a fixed row" counts as a fixed change) → dropped. Settings tick renamed "PMs must ask the Production Manager to
  change the dates of jobs inside the fixed window" (same `settings.seqAsk`, still OFF).
- **Not reversed:** B8 — a future CNC auto-plan must not re-order frozen jobs.
- **Kept:** a row in an OPEN old move request can't be moved until it is approved / refused / withdrawn (now checked on every move,
  every role); the ✋ Requests tab and approving / refusing old move requests; date tools, 📅, Undo.
- **PR A (steps 1–4):** 🔒 jobs move freely; the drop lands where the blue line shows (top half = above, bottom half = below; no
  redraw under a drag); "saving" state with a yellow flash on the moved rows and ▲ ▼ skipping un-numbered rows; a move is retried
  once when only another field changed, refused with "someone changed the order at the same time" when the order changed.
- **PR B (steps 5–8):** same-location pop-up, drag ticked rows together, header / bottom drop targets. Not built yet.
- **As built (PR A, Coder 19 Dec):** no Supabase change, nothing new saved. One choice made where the plan said "order-change
  (move) request": only an open MOVE request holds a row; a leftover DATE request no longer stops it being moved (approving a date
  request never changes the order). Office / Production Manager are told "approve or refuse it first, or the PM withdraws it".
  Tests re-pointed to the new rules: seq/ask1-direct, s11-requests, n3-pm-moves, attack1-move, s4-seq-move, ship2-tools,
  seq3/r3-a-approval (approving / refusing old move requests and the date reason checks kept). New: tests/seq/mv-a-1..4.
  Full suite (one file at a time, 19–20 Dec): 521 files, 13,755 pass / 258 fail; main's code on the 103 files that fail: 4,077 /
  260 vs branch 4,079 / 258 — no check fails on the branch that passes on main.
- **Tester round 1 fixes (Coder 20 Dec, same branch):** a drop after another PC changed the order (redraw held under the drag) is
  refused with a message; a save with no answer shows "Saving the move…" and gives up waiting after 12 s (checked, never re-sent);
  "bad anchor" in plain words; ▲ ▼ greyed when they can do nothing. Left: approving an old move request follows its anchor (same on
  main), Whole house line on a house-mate (PR B). Go-live: reload every screen (an old tab still asks for a reason / writes
  'direct' move rows). See docs/PLAN-seq-moves.md "Tester round 1 fixes".
  Re-run after these fixes (not the whole suite): tests/seq, seq3, seq-step, pm-upload + the 103 files that failed before — 199
  files, 6,790 pass / 263 fail; no check newly failing except t17-exportbase A'1/A'2 (on ACCEPTED-FAILURES, varies run to run).
