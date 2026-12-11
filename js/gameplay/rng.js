/** Small deterministic PRNG (mulberry32). Same seed -> same sequence. */
export class Rng {
    constructor(seed) {
        this.s = seed >>> 0;
    }
    next() {
        let t = (this.s = (this.s + 0x6d2b79f5) >>> 0);
        t = Math.imul(t ^ (t >>> 15), t | 1);
        t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    }
    get state() {
        return this.s;
    }
    set state(v) {
        this.s = v >>> 0;
    }
    range(a, b) {
        return a + (b - a) * this.next();
    }
}
/** Stateless hash -> [0,1). Used for stable per-floor visual details. */
export function hash01(a, b = 0) {
    let h = Math.imul(a ^ 0x9e3779b9, 0x85ebca6b) ^ Math.imul(b + 0x7f4a7c15, 0xc2b2ae35);
    h ^= h >>> 15;
    h = Math.imul(h, 0x27d4eb2d);
    h ^= h >>> 13;
    return (h >>> 0) / 4294967296;
}
