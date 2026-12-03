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
- If another tablet ticks a line while the box is open, Confirm uses the ticks as they are when the name is given.
- The Capacity Board "📦 waiting" count and the Lists page waiting counts include these lines (intended).

## How it is built (for the Tester / Manager)
- `wlDoneAsk` (boxes) → `pickName` → `wlSignOff` per list: park the unticked lines with `holdRows` (the same call as N/A and
  "Material not in", so the same line queue in v2 / hold book in v1), then the old tick-the-rest loop, then `markListDone`,
  `clearReleased`. Queue order: the holds, then the sign-off.
- Reason, old lists (v1): the hold gets `why:'unticked'` (old holds have none → plain wait).
- Reason, new lists (v2): there is no reason column on `list_lines`, so the sign-off is sent with a history note
  "n lines not cut — left in ⏸ WAITING" (`list_set_done` p_why, already there). A waiting line counts as "parked at sign-off" when
  it was parked by the same name in the 15 minutes before a sign-off with such a note — at most n lines, newest first
  (`wlAutoKeys`). Limit: if the connection drops between the holds and the sign-off for more than ~15 minutes, those lines
  still wait but show without the reason and Undo leaves them waiting. A `reason` column would make this exact — a later
  Supabase change if Garry wants it.
- Undo: `wlAutoKeys` before the sign-off is cleared, then `unholdOne` for those lines (after `clearRowTicks`, as before).
- Tests: `tests/sawstores/done-waiting.test.js`.
