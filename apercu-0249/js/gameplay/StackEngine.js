import { DEFAULT_CONFIG } from './config.js';
import { Rng } from './rng.js';
import { scoreDrop, precisionGrade } from './scoring.js';
export class StackEngine {
    constructor(cfg = {}, seed = 1) {
        this.floors = [];
        this.moving = null;
        this.state = 'idle';
        this.score = 0;
        this.combo = 0;
        this.bestCombo = 0;
        this.perfects = 0;
        this.crystals = 0;
        /** state right before the last drop: enables Undo and Revive (bonuses) */
        this.snap = null;
        /** state right before each of the last drops, by the index of the block dropped: Second Life rewinds through it */
        this.trail = new Map();
        /** floors left to place at reduced speed (Slow bonus) */
        this.slowLeft = 0;
        this.slowFactor = 0.65;
        this.cfg = { ...DEFAULT_CONFIG, ...cfg };
        this.seed = seed;
        this.rng = new Rng(seed);
        this.reset(seed);
    }
    reset(seed = this.seed) {
        this.seed = seed;
        this.rng = new Rng(seed);
        const w = this.cfg.baseWidth;
        this.floors = [{ index: 0, x0: -Math.round(w / 2), w, kind: 'base', perfect: true }];
        this.moving = null;
        this.state = 'idle';
        this.score = 0;
        this.combo = 0;
        this.bestCombo = 0;
        this.perfects = 0;
        this.crystals = 0;
        this.snap = null;
        this.trail.clear();
        this.slowLeft = 0;
    }
    /** Number of floors stacked on the foundation. */
    get height() {
        return this.floors.length - 1;
    }
    get top() {
        return this.floors[this.floors.length - 1];
    }
    start(time) {
        if (this.state === 'playing')
            return;
        this.state = 'playing';
        this.spawn(time);
    }
    speedAt(index) {
        const s = this.cfg.speed;
        const t = 1 - Math.exp(-(Math.max(1, index) - 1) / s.rampFloors);
        return s.start + (s.max - s.start) * t;
    }
    /** Effective tolerance: spatial tolerance, widened if speed makes it shorter than perfectWindowMs. */
    toleranceAt(speed) {
        return Math.max(this.cfg.perfectTolerance, Math.ceil(speed * this.cfg.perfectWindowMs));
    }
    kindFor(index) {
        if (index % this.cfg.milestoneEvery === 0)
            return 'milestone';
        // consume RNG every floor so the sequence never depends on outcomes
        const r = this.rng.next();
        if (index >= this.cfg.crystal.fromHeight && r < this.cfg.crystal.chance)
            return 'crystal';
        return 'normal';
    }
    spawn(time) {
        const top = this.top;
        const index = top.index + 1;
        this.moving = {
            index,
            w: top.w,
            kind: this.kindFor(index),
            originCenter: top.x0 + top.w / 2,
            fromLeft: index % 2 === 1,
            spawnTime: time,
            speed: this.speedAt(index) * (this.slowLeft > 0 ? this.slowFactor : 1),
        };
    }
    /* ------------------------------------------------------------------ bonuses */
    /**
     * Slow bonus: the current and the next floors (n in total) move at `factor` speed.
     * The current block keeps its exact position: its clock is re-timed, so nothing jumps.
     */
    slow(time, n, factor = 0.65) {
        const m = this.moving;
        if (this.state !== 'playing' || !m)
            return false;
        this.slowFactor = factor;
        this.slowLeft = n;
        const d = Math.max(0, time - m.spawnTime) * m.speed;
        const ns = this.speedAt(m.index) * factor;
        m.speed = ns;
        m.spawnTime = time - d / ns;
        return true;
    }
    canUndo() {
        return this.state === 'playing' && this.snap !== null;
    }
    /** Undo bonus: removes the last placed floor and gives the incoming block its width back. */
    undo(time) {
        if (!this.canUndo())
            return false;
        this.restore(time);
        return true;
    }
    canRevive() {
        return this.state === 'over' && this.snap !== null;
    }
    /** Revive / Shield: after a miss, the run continues on the same floor with the same block. */
    revive(time) {
        if (!this.canRevive())
            return false;
        this.restore(time);
        this.state = 'playing';
        return true;
    }
    /**
     * Second Life: after a miss, the tower goes back `n` VALIDATED floors (fewer if it is lower: down to the foundation,
     * never further) and the run continues from there exactly as it was then: the floors, the incoming block (its width,
     * its kind, its speed), the score, the combo, the perfects, the crystals, the random draw. The best combo of the run
     * is kept. The block comes in again after `delay` ms. Returns the floors taken off (top first), or null.
     */
    rewind(n, time, delay = 250) {
        if (this.state !== 'over')
            return null;
        const missed = this.snap ? this.snap.moving.index : this.top.index + 1; // the block that fell
        const target = Math.max(1, missed - Math.max(1, n));
        const keys = [...this.trail.keys()].filter((k) => k >= target && k <= missed).sort((a, b) => a - b);
        if (!keys.length)
            return null;
        const s = this.trail.get(keys[0]);
        const removed = this.floors.slice(s.floors.length).reverse();
        const best = Math.max(this.bestCombo, s.bestCombo);
        this.snap = s;
        this.restore(time);
        this.bestCombo = best;
        this.moving.spawnTime = time + delay;
        for (const k of this.trail.keys())
            if (k > keys[0])
                this.trail.delete(k);
        this.state = 'playing';
        return removed;
    }
    restore(time) {
        const s = this.snap;
        this.floors = s.floors.slice();
        this.score = s.score;
        this.combo = s.combo;
        this.bestCombo = s.bestCombo;
        this.perfects = s.perfects;
        this.crystals = s.crystals;
        this.rng.state = s.rng;
        this.slowLeft = s.slowLeft;
        const m = { ...s.moving };
        // the block comes back in from its starting side after a short pause
        m.spawnTime = time + 250;
        m.speed = this.speedAt(m.index) * (this.slowLeft > 0 ? this.slowFactor : 1);
        this.moving = m;
        this.snap = null;
    }
    /** Signed displacement (-travel..+travel) of the moving block at `time`: triangle wave. */
    displacement(m, time) {
        const A = this.cfg.travel;
        const d = Math.max(0, time - m.spawnTime) * m.speed;
        const period = 4 * A;
        const p = d % period;
        const tri = p <= 2 * A ? p : period - p; // 0..2A..0
        return m.fromLeft ? -A + tri : A - tri;
    }
    /** Integer left edge of the moving block at `time`. */
    movingX0At(time) {
        const m = this.moving;
        if (!m)
            return 0;
        return Math.round(m.originCenter + this.displacement(m, time) - m.w / 2);
    }
    /** Next game-time >= `after` at which the moving block is perfectly aligned (testing / demo). */
    nextPerfectTime(after) {
        const m = this.moving;
        if (!m)
            return after;
        const A = this.cfg.travel;
        const first = m.spawnTime + A / m.speed;
        const period = (2 * A) / m.speed; // passes the centre twice per full cycle
        if (after <= first)
            return first;
        const k = Math.ceil((after - first) / period);
        return first + k * period;
    }
    drop(time) {
        if (this.state !== 'playing' || !this.moving) {
            throw new Error('drop() called while not playing');
        }
        const m = this.moving;
        const prev = this.top;
        const x0 = this.movingX0At(time);
        this.snap = {
            floors: this.floors.slice(), moving: { ...m }, score: this.score, combo: this.combo, bestCombo: this.bestCombo,
            perfects: this.perfects, crystals: this.crystals, rng: this.rng.state, slowLeft: this.slowLeft,
        };
        // keep the state before this drop (and the 8 before it); anything recorded for higher blocks is obsolete
        this.trail.set(m.index, this.snap);
        for (const k of this.trail.keys())
            if (k > m.index || k < m.index - 8)
                this.trail.delete(k);
        if (this.slowLeft > 0)
            this.slowLeft--;
        const w = m.w;
        const offset = x0 - prev.x0;
        const tol = this.toleranceAt(m.speed);
        const milestone = m.kind === 'milestone';
        // --- PERFECT -----------------------------------------------------------
        if (Math.abs(offset) <= tol) {
            this.combo += 1;
            this.perfects += 1;
            this.bestCombo = Math.max(this.bestCombo, this.combo);
            let nx0 = prev.x0;
            let nw = w;
            let grew = 0;
            const gr = this.cfg.growth;
            if (this.combo >= gr.fromCombo && (this.combo - gr.fromCombo) % gr.every === 0 && w < this.cfg.baseWidth) {
                nw = Math.min(this.cfg.baseWidth, w + gr.amount);
                grew = nw - w;
                nx0 = prev.x0 - Math.floor(grew / 2);
            }
            const floor = { index: m.index, x0: nx0, w: nw, kind: m.kind, perfect: true };
            const crystal = m.kind === 'crystal';
            if (crystal)
                this.crystals += 1;
            const score = scoreDrop({ outcome: 'perfect', accuracy: 1, combo: this.combo, milestone });
            this.score += score.total;
            this.floors.push(floor);
            this.spawn(time);
            return {
                outcome: 'perfect', droppedX0: x0, offset, floor, debris: null, combo: this.combo, grew,
                accuracy: 1, grade: null, score, crystal, milestone, height: this.height,
            };
        }
        // --- OVERLAP -----------------------------------------------------------
        const left = Math.max(x0, prev.x0);
        const right = Math.min(x0 + w, prev.x0 + prev.w);
        const kept = right - left;
        if (kept <= 0) {
            this.state = 'over';
            this.moving = null;
            this.combo = 0;
            return {
                outcome: 'miss', droppedX0: x0, offset, floor: null,
                debris: { index: m.index, x0, w, kind: m.kind },
                combo: 0, grew: 0, accuracy: 0, grade: null, score: null, crystal: false, milestone: false,
                height: this.height,
            };
        }
        this.combo = 0;
        const floor = { index: m.index, x0: left, w: kept, kind: m.kind, perfect: false };
        const debris = x0 < prev.x0
            ? { index: m.index, x0, w: left - x0, kind: m.kind }
            : { index: m.index, x0: right, w: x0 + w - right, kind: m.kind };
        const accuracy = kept / w;
        const score = scoreDrop({ outcome: 'cut', accuracy, combo: 0, milestone });
        this.score += score.total;
        this.floors.push(floor);
        this.spawn(time);
        return {
            outcome: 'cut', droppedX0: x0, offset, floor, debris, combo: 0, grew: 0, accuracy,
            grade: precisionGrade(accuracy), score, crystal: false, milestone, height: this.height,
        };
    }
}
