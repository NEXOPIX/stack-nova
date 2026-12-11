/**
 * NEXOPIX intro: geometry of the logo and the particles. Pure (no DOM): used by the renderer AND by the audio
 * composition (tools/compose_audio.py reads the time and place of each particle to give it its own sound).
 */
import { TIMELINE as T } from './timeline.js';
/** seeded random numbers: the intro is the same at every launch */
export function rng(seed) {
    let s = seed >>> 0;
    return () => {
        s = (s + 0x6d2b79f5) >>> 0;
        let x = s;
        x = Math.imul(x ^ (x >>> 15), x | 1);
        x ^= x + Math.imul(x ^ (x >>> 7), x | 61);
        return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
    };
}
/** the drawing of the logo: x 75..1181, y 160..1069 in the 1254 x 1254 logo */
export const CONTENT = { x: 75, y: 160, w: 1106, h: 909 };
export const CENTER = { x: CONTENT.x + CONTENT.w / 2, y: CONTENT.y + CONTENT.h / 2 };
/** ring ellipse (fitted on the official ring) */
export const RING = { cx: 618.8, cy: 460.5, a: 366.3, b: 84.9, rot: (166.5 * Math.PI) / 180 };
/** emblem centre, where the particles gather and the burst starts */
export const EMBLEM = { x: 630, y: 430 };
export const PALETTE = ['#b347ff', '#c25cff', '#8f6bff', '#a99cff', '#36e3ff', '#22c8ff', '#e9e6ff'];
/** point of the ring ellipse, on its front arc (towards the viewer), u in [0, 1] from its left end to its right end */
export function ringPoint(u) {
    // local axes of the fitted ellipse: +a is the left end, -b the front (lower) side
    const ex = RING.a * Math.cos(Math.PI * u), ey = -RING.b * Math.sin(Math.PI * u);
    const c = Math.cos(RING.rot), s = Math.sin(RING.rot);
    return [RING.cx + ex * c - ey * s, RING.cy + ex * s + ey * c];
}
/** the particles of frames 02-06: where and when each appears, where it goes (into the N or onto the ring) */
export function makeParticles(n) {
    const r = rng(0x4e58);
    const P = [];
    // 02: the first two (violet on the left, cyan on the right, as on the sheet), then more and more
    const fixed = [[505, 520, '#b347ff'], [815, 610, '#36e3ff'], [745, 690, '#22c8ff']];
    for (let i = 0; i < 18; i++) {
        const f = fixed[i];
        const ang = r() * Math.PI * 2, rad = 0.45 + r() * 0.55;
        const x0 = f ? f[0] : EMBLEM.x + Math.cos(ang) * 520 * rad;
        const y0 = f ? f[1] : EMBLEM.y + 60 + Math.sin(ang) * 300 * rad;
        let tx, ty;
        if (r() < 0.55) {
            tx = n.x + 30 + r() * (n.w - 60);
            ty = n.y + 30 + r() * (n.h - 90);
        }
        else {
            [tx, ty] = ringPoint(r());
        }
        const tIn = f ? T.particlesIn + i * 0.03 : T.particlesIn + 0.06 + r() * 0.24;
        const tGo = Math.max(tIn + 0.06, T.gather - 0.02 + r() * 0.08);
        P.push({ x0, y0, tx, ty, size: f ? 40 : 24 + r() * 30, color: f ? f[2] : PALETTE[Math.floor(r() * PALETTE.length)],
            tIn, tGo, tEnd: T.nForm + 0.02 + r() * 0.1, ph: r() * 6.28 });
    }
    return P;
}
