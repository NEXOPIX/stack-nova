import { ModeIds } from '../../core/ids.js';
import { endlessReward } from '../../economy/Rewards.js';
/**
 * Construction mode: the same stacking engine, configured by the level, with a target height.
 * A run ends when the target is reached (success) or on a fatal miss (failure).
 * The run itself pays the usual per-run gains (same formula as the Infinite mode, as validated);
 * stars / buildings / city rewards are paid once by Meta (Construction.record).
 */
export class ConstructionMode {
    constructor(level) {
        this.level = level;
        this.id = ModeIds.CONSTRUCTION;
        this.config = level.config;
    }
    onDrop(engine) {
        return engine.height >= this.level.target;
    }
    summary(e) {
        return { score: e.score, height: e.height, perfects: e.perfects, bestCombo: e.bestCombo, crystals: e.crystals };
    }
    reward(s) {
        return endlessReward(s);
    }
}
