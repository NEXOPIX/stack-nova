/**
 * Tunable goals. A VICTORY is a run that reaches at least VICTORY_MIN_HEIGHT floors.
 * It is independent from personal records (a run can beat a record without being a victory,
 * and the other way round). Change the value here to raise or lower the bar.
 */
export const VICTORY_MIN_HEIGHT = 25;
export function isVictory(height) {
    return height >= VICTORY_MIN_HEIGHT;
}
