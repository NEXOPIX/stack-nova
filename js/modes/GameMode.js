import { ModeIds } from '../core/ids.js';
import { endlessReward } from '../economy/Rewards.js';
export class EndlessMode {
    constructor() {
        this.id = ModeIds.ENDLESS;
        this.config = {};
    }
    onDrop() {
        return false; // endless: only a miss ends the run
    }
    summary(e) {
        return { score: e.score, height: e.height, perfects: e.perfects, bestCombo: e.bestCombo, crystals: e.crystals };
    }
    reward(s) {
        return endlessReward(s);
    }
}
