/**
 * Player level curve (pure).
 * Tuned with tools/simulate-progression: level 5 in the first session, level 10 after about a
 * week of casual play, level 30 after 2–3 months.
 */
export function xpForLevel(level) {
    return Math.round(50 + 25 * Math.pow(level, 1.3));
}
export function levelFromTotal(total) {
    let l = 1;
    let x = Math.max(0, Math.floor(total));
    while (x >= xpForLevel(l) && l < 999) {
        x -= xpForLevel(l);
        l++;
    }
    const need = xpForLevel(l);
    return { level: l, xp: x, need, progress: x / need };
}
export const RANKS = [
    { from: 1, name: 'Recrue' },
    { from: 3, name: 'Apprenti' },
    { from: 6, name: 'Bâtisseur' },
    { from: 10, name: 'Ingénieur' },
    { from: 15, name: 'Architecte' },
    { from: 20, name: "Maître d'œuvre" },
    { from: 25, name: 'Visionnaire' },
    { from: 30, name: 'Architecte légendaire' },
];
export function rankFor(level) {
    let r = RANKS[0].name;
    for (const k of RANKS)
        if (level >= k.from)
            r = k.name;
    return r;
}
/** XP earned by a finished run (missions, achievements and gifts add more). */
export function runXp(r) {
    return 5 + r.height + Math.floor(r.perfects / 2) + (r.recordBeaten ? 25 : 0);
}
