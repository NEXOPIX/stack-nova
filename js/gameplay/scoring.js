/** Pure scoring rules, separated so they can be tuned and tested in isolation. */
export function comboMultiplier(combo) {
    if (combo < 2)
        return 1;
    return Math.min(5, 1 + (combo - 1) * 0.5);
}
export function scoreDrop(i) {
    const base = 10;
    let precision = 0;
    let perfect = 0;
    let multiplier = 1;
    if (i.outcome === 'perfect') {
        multiplier = comboMultiplier(i.combo);
        perfect = 15;
        precision = 10;
    }
    else {
        // quadratic reward for nearly-perfect drops ("precision bonus")
        precision = Math.round(10 * Math.pow(Math.max(0, i.accuracy), 4));
    }
    const milestone = i.milestone ? 50 : 0;
    const total = Math.round((base + precision + perfect) * multiplier) + milestone;
    return { base, precision, perfect, multiplier, milestone, total };
}
/** Labels for non-perfect but good drops. */
export function precisionGrade(accuracy) {
    if (accuracy >= 0.95)
        return 'great';
    if (accuracy >= 0.85)
        return 'good';
    return null;
}
