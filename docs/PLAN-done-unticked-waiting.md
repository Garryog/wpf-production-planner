# Cut complete with lines not ticked → ⏸ WAITING (Garry, 3 Dec 2026)

Branch `feature/done-unticked-waiting`. No Supabase change.

## In plain English
When the saw presses **✓ CUT COMPLETE** (or stores presses **✓ FITTINGS PICKED**):

| What is ticked on the list | What happens |
|---|---|
| Every line | Signed off straight away — exactly as before. |
| Nothing | A box asks **"No lines are ticked. Is everything cut?"** **Yes** = every line marked cut, signed off (as before). **No** = back to the list, nothing changed. |
| Some lines | A box lists the lines NOT ticked — "3 lines not cut will go to ⏸ WAITING" — with part, size, qty, material. **Go back** = nothing changed. **✓ Confirm** = ticked lines stay cut, the unticked lines go to ⏸ WAITING, the list is signed off. |

- The name is asked once, after the box (same name buttons / prompt as today).
- In ⏸ WAITING those lines show **"not cut at Cut complete"** (stores: "not picked at Fittings picked") beside who and when,
  so they read as a reminder and are told apart from "material not in". They work like any waiting line: **Release** → back
  on TO DO → tick → done.
- The DONE tab shows **"⏸ n lines waiting"** on the list.
- **Undo** on the DONE tab: the list goes back on TO DO, every tick is cleared (as before) and the lines this sign-off parked go
  back to plain unticked lines. Lines parked with "Material not in" / N/A stay waiting (as Undo has always done).
- Lines already waiting are left alone and don't count as unticked.
- Combined view (several houses): the same rule for each house — one question for the houses with nothing ticked, then one
  list of unticked lines grouped by house.
- Photo lists (one tick for the whole job): unchanged.
- Garry's rule: a real "Material not in" / N/A hold is never labelled "not cut at Cut complete" and never un-parked by Undo.
- If another tablet ticks a line while the box is open, Confirm uses the ticks as they are when the name is given. If the
  ticks changed so the box is no longer right (e.g. a line was unticked), the box is shown again instead.
- Only one box at a time (a double tap opens one). Escape or a tap outside = Go back.
- A list already signed off with released lines back on TO DO: only those lines are in play — "None of the 2 released lines
  is ticked. Are they cut?" lists them, and Yes marks only them.
- The Capacity Board "📦 waiting" count and the Lists page waiting counts include these lines (intended).

## How it is built (for the Tester / Manager)
- `wlDoneAsk` (boxes) → `pickName` → `wlSignOff` per list: park the unticked lines with `holdRows` (the same call as N/A and
  "Material not in", so the same line queue in v2 / hold book in v1), then the old tick-the-rest loop, then `markListDone`,
  `clearReleased`. Queue order: the holds, then the sign-off.
- Reason, old lists (v1): the hold gets `why:'unticked'` (old holds have none → plain wait).
- Reason, new lists (v2) — EXACT, no guessing, no Supabase change: the sign-off's reason (`list_set_done` p_why, kept in the
  list's history and list_events) carries the ids of the lines it parked:
  `2 lines not cut — left in ⏸ WAITING ⟨keys:["id1","id2"]⟩` (a text field, no length limit). A waiting line counts as
  "parked at sign-off" (`wlAutoKeys`) only when ALL hold: the side is signed off now; a sign-off since the last Undo / send-back
  names it; its wait started no later than that sign-off (parked again later = an ordinary hold). A record that is missing or
  unreadable → ordinary hold: no label, Undo leaves it waiting. A second sign-off queued on the same device before the first is
  sent keeps the first one's lines (`markListDone` merges them).
- Undo: `wlAutoKeys` before the sign-off is cleared, then `unholdOne` for those lines (after `clearRowTicks`, as before).
- Tests: `tests/sawstores/done-waiting.test.js`.

## When merged with PR #23 (feature/saw-stores-scheduled)
- `tests/sawstores/tS1-vanish.test.js` (on #23's branch) presses Cut complete with nothing ticked: after both are merged it needs
  to answer Yes in the new box (click `.wd-ovl #wd-ok`), like c8-bench-v2 / c4-queue here. Not changed here.
