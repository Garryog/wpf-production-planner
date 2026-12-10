// (2 Dec 2026, feature/saw-stores-scheduled) Saw / Stores show only lists of jobs booked on a van + day, or sent.
// Tests written when every list showed book their jobs with this: on a van ON THE JOB'S DUE DATE, so every cut-by / pick-by
// date they check is unchanged (the bench date is the van day = the due date). A Sunday due date can't be booked (no
// Sunday deliveries) — the job is left as it is.
const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const iso = d => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
function bookDue(o, veh) {
  if (!o || !o.dueDate || o.delDay) return o;
  const d = new Date(String(o.dueDate).slice(0, 10) + 'T12:00:00'), i = (d.getDay() + 6) % 7;
  if (i > 5) return o;
  const mon = new Date(d); mon.setDate(d.getDate() - i);
  return Object.assign(o, { delv: true, delVeh: veh || 'VOLVO', delDay: DAYS[i], delWk: iso(mon) });
}
function bookRow(row, veh) { (row.orders || []).forEach(o => bookDue(o, veh)); return row; }
module.exports = { bookDue, bookRow };
