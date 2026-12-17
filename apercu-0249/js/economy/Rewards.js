import { CurrencyIds, RewardIds } from '../core/ids.js';
/** Endless mode reward table (pure, tunable). */
export function endlessReward(r) {
    const coins = Math.floor(r.height * 2 + r.perfects * 1 + r.score / 100);
    return {
        id: RewardIds.ENDLESS_RUN,
        currencies: { [CurrencyIds.COIN]: coins, [CurrencyIds.CRYSTAL]: r.crystals },
        xp: r.height + r.perfects * 2 + r.bestCombo * 3,
    };
}
