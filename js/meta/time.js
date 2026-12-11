/**
 * Calendar periods in the player's LOCAL time zone.
 * - day   : 'YYYY-MM-DD'
 * - week  : 'W' + dayId of that week's Monday
 * String ids sort chronologically, so "is newer" is a plain comparison.
 * DST and time-zone changes only move the boundary; ids never repeat.
 */
const pad = (n) => String(n).padStart(2, '0');
export function dayId(d) {
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}
export function weekStart(d) {
    const m = new Date(d.getFullYear(), d.getMonth(), d.getDate());
    const dow = (m.getDay() + 6) % 7; // Monday = 0
    m.setDate(m.getDate() - dow);
    return m;
}
export function weekId(d) {
    return `W${dayId(weekStart(d))}`;
}
export function nextDayStart(d) {
    return new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1);
}
export function nextWeekStart(d) {
    const w = weekStart(d);
    return new Date(w.getFullYear(), w.getMonth(), w.getDate() + 7);
}
/** "3 h 12 min" / "2 j 4 h" style countdown, French. */
export function formatCountdown(ms) {
    const m = Math.max(0, Math.floor(ms / 60000));
    const d = Math.floor(m / 1440), h = Math.floor((m % 1440) / 60), mm = m % 60;
    if (d > 0)
        return `${d} j ${h} h`;
    if (h > 0)
        return `${h} h ${pad(mm)}`;
    return `${mm} min`;
}
/**
 * Monotonic clock guard: if the device clock goes backwards, periods never move back.
 * Returns the time to use for period computations.
 */
export function guardedNow(now, lastSeen) {
    return Math.max(now, lastSeen);
}
