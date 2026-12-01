# Plan — pick the customer, never type it (branch feature/customer-pick)

## In plain English
Garry (30 Nov): "when creating a new Planner work order, you must only be able to select existing customers."

Wherever someone makes a job by hand in the planner, the Customer box becomes a **"Pick customer ▾" button**. It opens a
short searchable list of the customers the planner already knows; you tap one. You can't type a new name. If the customer
isn't in the list, the window says: **"New customer? It must come in on a Cienapps import or be set up on the Projects
page first."**

"Customers the planner already knows" means: every active project (its name, customer and Cienapps spellings), plus every
customer on a Cienapps job in the planner (shipped ones too — not P-numbers, not hand jobs). Spellings of one project
("Aderrig Homes", "ADERRIG HOMES LTD", "Aderrig Ph 2") are shown as ONE entry, with the other spellings small and grey
underneath so the search still finds them. Picking a project saves the project's customer name and links the job to the
project, so the job appears under it on Cutting Lists and in the Sequence.

Garry's answers (1 Dec): this applies to ALL of —
1. Capacity Board → ＋ New Work Order
2. Cutting-list window → ＋ New P-number (and the old list editor used when the new lists are switched off)
3. Deliveries → ＋ Add Job (hand jobs)
4. The Admin-PIN ✎ Job details customer correction

A brand-new customer must come in on a Cienapps import or be set up on the Projects page first.

Nothing changes for: Cienapps imports (they still bring new customers in freely), making a project from a Cienapps work
order's customer, setting up projects on the Projects page, P-number numbering and the same-house / twin / merge checks,
and every P-number and hand job already in the planner (left exactly as they are).

## Where a customer is typed today (free text)
| Screen | Box | Saved at |
|---|---|---|
| Capacity Board ＋ New Work Order | `#pwo-cust` | board `pwo-add` (no pid saved) |
| List window ＋ New P-number | `#me-pcust` | list window save (pid = picked project) — the project drop-down also offers "＋ New project…" |
| Old list editor (lists OFF) ＋ New P-number | `#me-pcust` | old editor save |
| Deliveries ＋ Add Job | `#aj-cust` | `aj-add` (hand job in DB.delx) |
| ✎ Job details (Admin PIN) | `[data-woe="customer"]` | `woInfoBind` → `jobInfoSet` |
| Projects page new project | `#pj-new-c` | **left free text** — this is where new customers are set up |

## Build steps
1. `custPickList()` — the list described above; `custKnown(c)` — true when c is one of those customers (case, spaces,
   punctuation and "Ph 2" / "Phase 2" don't matter) or `projForCust` matches it to an active project. Tests for spelling
   variants and "Ph 2" vs "Phase 2".
2. `custPickDlg(title, cb)` — search box + tappable rows (like the "which project?" window), NOT a browser drop-down
   (`<datalist>`); at most 100 rows shown, search first; the "New customer?" line. `custPickField(id, cust, pid)` — a button
   showing the chosen customer ("Pick customer ▾"), the value held in `data-cust` / `data-pid`.
3. Board form: the pick is required; saves the customer + pid when a project matched.
4. List window ＋ New P-number: the customer is the picked project's, shown read-only; "＋ New project…" is NOT offered while
   making a new P-number (it stays for making a project from a Cienapps WO's customer). Old editor: the picker.
5. Deliveries ＋ Add Job: the picker, required.
6. ✎ Job details: the same picker for the customer (Admin PIN unchanged); ↺ back to the Cienapps value still works.
7. Save check: every create is refused with a message if `custKnown` fails (catches tampering or an old cached form).

## Must not change
P-number numbering and the merge / twin / same-house checks (`pFreshDup`, `nextPNumber`); Cienapps imports still bring in new
customers freely; making a project from a WO's customer; Projects page set-up; existing P-numbers and hand jobs.

## Risks handled
- Lists switched off (no projects loaded): the list still has every Cienapps job customer.
- Phones: long list scrolls inside the window, search first, 100 rows at most.
- A customer that exists only in Cienapps with no job in the planner yet can't be picked — intended.

## Tests
New tests in `tests/customer-pick/` for each screen: can't type, Create without a pick refused, search finds spelling
variants, saved customer + pid, the job appears under the project on Cutting Lists and Sequence, Android-width layout,
existing P-numbers untouched. Existing tests that typed a customer are changed minimally (pick instead of type).
