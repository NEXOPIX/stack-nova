import { Pen, TAU, backOut, clamp01, easeIn, easeOut, env, rng } from './FxPen.js';
/** item id -> atlas file and cell count (order of cells: see tools/fx/atlases.py) */
const ATLAS = {
    'fxb.classic': { file: 'classic', cells: 3 },
    'fxb.gold': { file: 'gold', cells: 4 },
    'fxb.holo': { file: 'holo', cells: 4 },
    'fxb.flint': { file: 'flint', cells: 4 },
    'fxb.petals': { file: 'petals', cells: 4 },
    'fxb.prism': { file: 'prism', cells: 5 },
    'fxb.plasma': { file: 'plasma', cells: 5 },
};
/** H: floor height used for vertical sizes */
const H = 1450;
const DEFS = {
    /* Impulsion classique — commun: a luminous circle opens around the roof, sparkles rise */
    'fxb.classic': {
        dur: 0.8,
        draw(pen, i, u) {
            const { x0, w, y, depth: D } = i.s;
            const cx = x0 + w / 2, cz = D / 2, R = Math.max(w, D) * 0.5;
            pen.roofGlow(cx, y, cz, w * 0.55, D * 0.55, 'rgba(160,210,255,0.9)', env(u, 0, 0.06, 0.14, 0.45));
            pen.sprite(0, cx, y + 60, cz, R * 1.2, env(u, 0, 0.05, 0.12, 0.4) * 0.9);
            const e1 = easeOut(u / 0.7);
            pen.ring(cx, y, cz, w * 0.5 + R * 0.55 * e1, D * 0.5 + R * 0.55 * e1, '#a8d6ff', env(u, 0.02, 0.12, 0.3, 0.8), 120);
            const e2 = easeOut((u - 0.12) / 0.6);
            pen.ring(cx, y + 80, cz, w * 0.45 + R * 0.4 * e2, D * 0.45 + R * 0.4 * e2, '#ffffff', env(u, 0.12, 0.22, 0.32, 0.75) * 0.8, 70);
            for (let k = 0; k < i.n; k++) {
                const a = i.r[k] * TAU, rr = 0.55 + 0.35 * i.r[k + 20];
                const [px, , pz] = pen.ringPoint(cx, y, cz, w * 0.5 + R * rr * e1, D * 0.5 + R * rr * e1, a);
                const rise = easeOut((u - 0.1) / 0.8) * H * (0.9 + i.r[k + 40] * 1.4);
                const tw = 0.6 + 0.4 * Math.sin(u * 30 + k);
                pen.sprite(k % 3 === 0 ? 1 : 2, px, y + rise, pz, (k % 3 === 0 ? 1500 : 600) * (0.7 + i.r[k + 60] * 0.6), env(u, 0.08, 0.2, 0.55, 1) * tw);
            }
        },
    },
    /* Boost de construction — commun: golden chevrons shoot up, light streaks, amber burst */
    'fxb.gold': {
        dur: 0.85,
        draw(pen, i, u) {
            const { x0, w, y, depth: D } = i.s;
            const cx = x0 + w / 2, cz = D / 2;
            pen.roofGlow(cx, y, cz, w * 0.6, D * 0.6, 'rgba(255,190,80,0.95)', env(u, 0, 0.05, 0.15, 0.5));
            pen.sprite(1, cx, y + 200, cz, Math.max(w, 3000) * 1.1, env(u, 0, 0.06, 0.16, 0.5));
            for (let k = 0; k < 3; k++) {
                const t0 = 0.04 + k * 0.09;
                const p = clamp01((u - t0) / 0.62);
                const yy = y + H * (0.5 + easeOut(p) * (2.0 + k * 0.9));
                const sz = Math.max(3200, Math.min(w, 6400)) * (0.95 - k * 0.14) * (0.6 + 0.4 * backOut(p * 2.2));
                pen.sprite(0, cx, yy, cz - 1, sz, env(u, t0, t0 + 0.06, t0 + 0.38, t0 + 0.68));
            }
            for (let k = 0; k < i.n; k++) {
                const side = i.r[k];
                const px = x0 + side * w, pz = (k % 2 ? 0.08 : 0.92) * D;
                const t0 = 0.02 + i.r[k + 20] * 0.12;
                const yy = y + easeOut((u - t0) / 0.5) * H * (2.0 + i.r[k + 40] * 1.5);
                pen.sprite(2, px, yy, pz, 2400, env(u, t0, t0 + 0.05, t0 + 0.2, t0 + 0.55), 0, 0.5, 1.6);
            }
            for (let k = 0; k < 6; k++) {
                const a = i.r[k + 60] * TAU, d = easeOut(u / 0.5) * (w * 0.6 + 1200);
                pen.sprite(3, cx + Math.cos(a) * d, y + 300 + easeOut(u / 0.6) * H * 0.8 * i.r[k + 70], cz + Math.sin(a) * d * 0.6, 700, env(u, 0.05, 0.12, 0.3, 0.6));
            }
        },
    },
    /* Grille holographique — rare: a hexagonal lattice materialises around the floor, a scan sweeps up */
    'fxb.holo': {
        dur: 1.0,
        draw(pen, i, u) {
            const { x0, w, y, depth: D } = i.s;
            const cx = x0 + w / 2, cz = D / 2;
            pen.roofGlow(cx, y, cz, w * 0.55, D * 0.55, 'rgba(60,226,255,0.85)', env(u, 0, 0.05, 0.18, 0.5));
            pen.sprite(1, cx, y + 40, cz, Math.min(w, 6000) * 0.9, env(u, 0, 0.06, 0.2, 0.5) * 0.8);
            const rows = 3, cols = 10;
            const scan = easeOut((u - 0.05) / 0.5);
            for (let r = 0; r < rows; r++)
                for (let k = 0; k < cols; k++) {
                    const a = (k / cols) * TAU + (r % 2 ? Math.PI / cols : 0);
                    const hy = y + H * (0.25 + r * 0.95);
                    const [px, , pz] = pen.ringPoint(cx, hy, cz, w * 0.5 + 900, D * 0.5 + 900, a);
                    const t0 = 0.06 + r * 0.1 + i.r[r * cols + k] * 0.06;
                    const pop = backOut((u - t0) / 0.16);
                    const alpha = env(u, t0, t0 + 0.05, 0.55 + r * 0.06, 0.95);
                    pen.sprite(0, px, hy, pz, 1600 * pop, alpha * (0.75 + 0.25 * Math.sin(u * 40 + k)));
                    if ((k + r) % 3 === 0)
                        pen.sprite(1, px, hy, pz, 1450 * pop, alpha * 0.45);
                }
            // scan ring sweeping upward
            const sy = y + scan * H * 3.0;
            pen.ring(cx, sy, cz, w * 0.5 + 1000, D * 0.5 + 1000, '#7ff3ff', env(u, 0.05, 0.12, 0.5, 0.75), 110);
            pen.ring(cx, y, cz, w * 0.5 + 1000 * easeOut(u / 0.4), D * 0.5 + 1000 * easeOut(u / 0.4), '#36e2ff', env(u, 0, 0.08, 0.3, 0.7), 90);
            for (let k = 0; k < i.n; k++) {
                const a = i.r[k + 40] * TAU;
                const [px, , pz] = pen.ringPoint(cx, y, cz, w * 0.5 + 900, D * 0.5 + 900, a);
                pen.sprite(k % 2 ? 3 : 2, px, y + easeOut(u) * H * 2.2 * i.r[k + 60], pz, k % 2 ? 700 : 500, env(u, 0.1, 0.25, 0.6, 1));
            }
        },
    },
    /* Onde orbitale — rare: tilted energy rings orbit the floor with comets riding them */
    'fxb.flint': {
        dur: 1.0,
        draw(pen, i, u) {
            const { x0, w, y, depth: D } = i.s;
            const cx = x0 + w / 2, cz = D / 2, R = Math.max(w, D) * 0.5;
            pen.roofGlow(cx, y, cz, w * 0.55, D * 0.55, 'rgba(138,107,255,0.85)', env(u, 0, 0.06, 0.2, 0.55));
            pen.sprite(0, cx, y + H * 0.5, cz, R * 1.5, env(u, 0, 0.08, 0.3, 0.7) * 0.7);
            const rings = [
                { tilt: 0.5, col: '#8c7bff', rad: 1.2, sp: 1, h: 0.9 },
                { tilt: -0.6, col: '#5fa8ff', rad: 1.35, sp: -1.3, h: 1.4 },
                { tilt: 0.2, col: '#c08bff', rad: 1.55, sp: 0.8, h: 0.4 },
            ];
            rings.forEach((g, k) => {
                const t0 = k * 0.08;
                const grow = easeOut((u - t0) / 0.45);
                const rr = R * (0.55 + 0.6 * grow) * g.rad;
                const spin = g.sp * (u * 4.2 + k);
                const a = env(u, t0, t0 + 0.1, 0.62, 1);
                pen.ring(cx, y + H * g.h, cz, rr, rr * 0.8, g.col, a, 130, { tilt: g.tilt, spin });
                // comets riding the ring
                for (let c = 0; c < 2; c++) {
                    const th = u * 9 * g.sp + c * Math.PI + k;
                    const P = pen.ringPoint(cx, y + H * g.h, cz, rr, rr * 0.8, th, g.tilt, spin);
                    const Q = pen.ringPoint(cx, y + H * g.h, cz, rr, rr * 0.8, th + 0.08 * Math.sign(g.sp), g.tilt, spin);
                    pen.sprite(1, P[0], P[1], P[2], 2400, a, pen.screenAngle(P, Q), 1, 0.7);
                }
            });
            for (let k = 0; k < i.n; k++) {
                const a = i.r[k] * TAU, d = R * (0.8 + i.r[k + 20] * 0.9) * easeOut(u / 0.7);
                pen.sprite(k % 3 === 0 ? 2 : 3, cx + Math.cos(a) * d, y + H * (0.2 + i.r[k + 40] * 1.2), cz + Math.sin(a) * d * 0.7, k % 3 === 0 ? 800 : 420, env(u, 0.12, 0.3, 0.6, 1) * (0.6 + 0.4 * Math.sin(u * 25 + k)));
            }
        },
    },
    /* Pluie de pétales — rare: glowing petals burst from the roof, flutter and drift down */
    'fxb.petals': {
        dur: 1.15,
        draw(pen, i, u) {
            const { x0, w, y, depth: D } = i.s;
            const cx = x0 + w / 2, cz = D / 2;
            pen.roofGlow(cx, y, cz, w * 0.6, D * 0.6, 'rgba(255,110,181,0.8)', env(u, 0, 0.06, 0.25, 0.7));
            pen.sprite(2, cx, y + 300, cz, Math.min(w, 6000) * 1.1, env(u, 0, 0.06, 0.25, 0.65) * 0.75);
            const t = u * this.dur;
            for (let k = 0; k < i.n; k++) {
                const r0 = i.r[k], r1 = i.r[k + 30], r2 = i.r[k + 60], r3 = i.r[k + 90];
                const px0 = x0 + r0 * w, pz0 = r1 * D;
                const vx = (r0 - 0.5) * 7000, vz = (r1 - 0.5) * 3600, vy = 4600 + r2 * 4200;
                const g = 4200;
                const drift = Math.sin(t * (4 + r3 * 3) + k) * 260;
                const px = px0 + vx * t + drift, pz = pz0 + vz * t, py = y + 200 + vy * t - 0.5 * g * t * t * (1 - 0.55 * clamp01(t / 0.6));
                const spin = t * (5 + r3 * 6) * (k % 2 ? 1 : -1) + r2 * 6;
                const flip = 0.35 + 0.65 * Math.abs(Math.cos(t * (6 + r2 * 4) + k));
                const a = env(u, 0.02 + r3 * 0.08, 0.1 + r3 * 0.08, 0.7, 1);
                pen.sprite(k % 3 === 0 ? 1 : 0, px, py, pz, 900 + r2 * 600, a, spin, flip, 1);
            }
            for (let k = 0; k < 7; k++) {
                const a = i.r[k + 120] * TAU, d = easeOut(u) * (w * 0.5 + 1600);
                pen.sprite(3, cx + Math.cos(a) * d, y + H * (0.4 + i.r[k + 130] * 1.4), cz + Math.sin(a) * d * 0.6, 520, env(u, 0.15, 0.3, 0.6, 0.95) * (0.5 + 0.5 * Math.sin(u * 30 + k)));
            }
        },
    },
    /* Prisme cristallin — épique: crystals erupt around the floor, a prismatic wave, then they shatter */
    'fxb.prism': {
        dur: 1.15,
        draw(pen, i, u) {
            const { x0, w, y, depth: D } = i.s;
            const cx = x0 + w / 2, cz = D / 2, R = Math.max(w, D) * 0.5;
            pen.roofGlow(cx, y, cz, w * 0.6, D * 0.6, 'rgba(168,110,255,0.95)', env(u, 0, 0.05, 0.3, 0.7));
            pen.sprite(2, cx, y + H * 0.5, cz, R * 1.6, env(u, 0, 0.08, 0.35, 0.75) * 0.8);
            for (let k = 0; k < i.n; k++) {
                const a = (k / i.n) * TAU + i.r[k] * 0.4;
                const [px, , pz] = pen.ringPoint(cx, y, cz, w * 0.5 + 500 + i.r[k + 20] * 700, D * 0.5 + 400 + i.r[k + 20] * 600, a);
                const t0 = 0.03 + i.r[k + 40] * 0.16;
                const grow = backOut((u - t0) / 0.18);
                const hgt = H * (1.6 + i.r[k + 60] * 1.8) * (k % 3 === 0 ? 1.3 : 0.85);
                const alive = env(u, t0, t0 + 0.04, 0.55, 0.68);
                const cell = k % 3 === 0 ? 0 : 1;
                const tilt = (i.r[k + 80] - 0.5) * 0.35;
                // crystals stand on the roof level: anchor = bottom of the sprite
                pen.sprite(cell, px, y + (hgt * grow) / 2 - 150, pz, hgt * Math.max(0.01, grow), alive * (0.9 + 0.1 * Math.sin(u * 50 + k)), tilt, 0.7, 1);
                // shards when they break
                if (u > 0.55) {
                    const st = clamp01((u - 0.55) / 0.45);
                    for (let s = 0; s < 3; s++) {
                        const ang = i.r[k * 3 + s + 100] * TAU;
                        const sp = 1500 + i.r[k * 3 + s + 160] * 2200;
                        const sx = px + Math.cos(ang) * sp * st, sz = pz + Math.sin(ang) * sp * st * 0.6, syy = y + hgt * 0.55 + (2400 * st - 3600 * st * st);
                        pen.sprite(4, sx, syy, sz, 800, env(u, 0.55, 0.6, 0.75, 1), st * 9 + ang, 1, 1);
                    }
                }
            }
            // prismatic wave
            const wv = easeOut((u - 0.25) / 0.5);
            pen.ring(cx, y, cz, w * 0.5 + R * 1.1 * wv, D * 0.5 + R * 0.9 * wv, '#b28cff', env(u, 0.25, 0.32, 0.5, 0.85), 140);
            pen.ring(cx, y + 60, cz, w * 0.5 + R * 0.9 * wv, D * 0.5 + R * 0.75 * wv, '#7fe9ff', env(u, 0.3, 0.37, 0.52, 0.85), 80);
            for (let k = 0; k < 10; k++) {
                const a = i.r[k + 200] * TAU, d = R * (0.6 + i.r[k + 210]) * easeOut(u);
                pen.sprite(3, cx + Math.cos(a) * d, y + H * (0.3 + i.r[k + 220] * 1.8), cz + Math.sin(a) * d * 0.7, 640, env(u, 0.2, 0.35, 0.65, 1) * (0.5 + 0.5 * Math.sin(u * 35 + k)));
            }
        },
    },
    /* Fusion stellaire — légendaire: charge, golden pillar, stacked rings, shockwave, flare, ember rain */
    'fxb.plasma': {
        dur: 1.3,
        draw(pen, i, u) {
            const { x0, w, y, depth: D } = i.s;
            const cx = x0 + w / 2, cz = D / 2, R = Math.max(w, D) * 0.5;
            // charge: sparks converge onto the roof
            for (let k = 0; k < 10; k++) {
                const a = i.r[k] * TAU, d = R * 1.6 * (1 - easeIn(u / 0.14));
                pen.sprite(3, cx + Math.cos(a) * d, y + H * 0.6 * (1 - u / 0.14), cz + Math.sin(a) * d * 0.6, 520, env(u, 0, 0.04, 0.1, 0.15));
            }
            pen.roofGlow(cx, y, cz, w * 0.7, D * 0.7, 'rgba(255,190,70,1)', env(u, 0.02, 0.12, 0.45, 0.85));
            // light panels around the floor
            const pa = env(u, 0.12, 0.22, 0.5, 0.8) * 0.16;
            const ph = H * (1.2 + 1.6 * easeOut((u - 0.12) / 0.3));
            const m = 500;
            pen.panel(x0 - m, -m, x0 + w + m, -m, y, y + ph, 'rgba(255,200,90,1)', pa);
            pen.panel(x0 + w + m, -m, x0 + w + m, D + m, y, y + ph, 'rgba(255,200,90,1)', pa * 0.8);
            pen.panel(x0 - m, D + m, x0 + w + m, D + m, y, y + ph, 'rgba(255,200,90,1)', pa * 0.7);
            pen.panel(x0 - m, -m, x0 - m, D + m, y, y + ph, 'rgba(255,200,90,1)', pa * 0.8);
            // pillar of light
            const pil = env(u, 0.1, 0.2, 0.45, 0.85);
            const top = H * 7 * easeOut((u - 0.1) / 0.25);
            pen.sprite(2, cx, y + top / 2, cz, Math.max(top, 1), pil, 0, Math.min(0.9, (w * 0.55) / Math.max(top, 1)) * 1.6, 1);
            pen.sprite(2, cx, y + top / 2, cz, Math.max(top, 1), pil * 0.7, 0, Math.min(0.5, (w * 0.25) / Math.max(top, 1)) * 1.6, 1);
            // stacked rings
            for (let k = 0; k < 3; k++) {
                const t0 = 0.14 + k * 0.07;
                const g = easeOut((u - t0) / 0.4);
                const rr = R * (0.7 + 0.45 * g) * (1 - k * 0.12);
                const hy = y + H * (0.25 + k * 0.95);
                const a = env(u, t0, t0 + 0.08, 0.6, 0.95);
                pen.ring(cx, hy, cz, rr, rr * 0.75, '#ffc24a', a, 150);
                pen.ring(cx, hy + 40, cz, rr * 1.06, rr * 0.8, '#fff1c4', a * 0.8, 60, { dash: 6, spin: u * (k % 2 ? -3 : 3) });
                for (let d = 0; d < 5; d++) {
                    const P = pen.ringPoint(cx, hy, cz, rr, rr * 0.75, u * 6 * (k % 2 ? -1 : 1) + (d / 5) * TAU);
                    pen.sprite(4, P[0], P[1], P[2], 420, a);
                }
            }
            // shockwave
            const sw = easeOut((u - 0.18) / 0.35);
            pen.ring(cx, y, cz, w * 0.5 + R * 2.1 * sw, D * 0.5 + R * 1.6 * sw, '#ffd36a', env(u, 0.18, 0.22, 0.32, 0.6), 220);
            // flare at the impact
            pen.sprite(1, cx, y + 260, cz - 1, R * 2.6 * (0.6 + 0.4 * backOut((u - 0.18) / 0.15)), env(u, 0.18, 0.24, 0.34, 0.6), u * 0.8);
            pen.sprite(0, cx, y + 260, cz - 1, R * 2.2, env(u, 0.16, 0.22, 0.4, 0.75));
            // ember rain
            const t = Math.max(0, u - 0.22) * this.dur;
            for (let k = 0; k < i.n; k++) {
                const a = i.r[k + 20] * TAU, sp = 2600 + i.r[k + 60] * 4200;
                const px = cx + Math.cos(a) * sp * t, pz = cz + Math.sin(a) * sp * t * 0.6;
                const py = y + 300 + (3800 + i.r[k + 100] * 3000) * t - 5200 * t * t;
                pen.sprite(k % 4 === 0 ? 3 : 4, px, py, pz, k % 4 === 0 ? 700 : 360, env(u, 0.22, 0.26, 0.7, 1) * (0.7 + 0.3 * Math.sin(u * 40 + k)));
            }
        },
    },
};
/** particle counts per effect (rarity → richness); scaled by the quality preset */
const COUNTS = { 'fxb.classic': 12, 'fxb.gold': 10, 'fxb.holo': 14, 'fxb.flint': 18, 'fxb.petals': 26, 'fxb.prism': 14, 'fxb.plasma': 44 };
export const BUILD_FX_IDS = Object.keys(DEFS);
/** static shop icon of an effect (rendered by tools/fx/thumbs.py from this very animation) */
export const buildFxThumb = (id) => (ATLAS[id] ? `fx/build/thumb-${ATLAS[id].file}.png` : '');
export const buildFxDuration = (id) => DEFS[id]?.dur ?? 0;
export class BuildFx {
    constructor(base = 'fx/build') {
        this.base = base;
        this.live = [];
        this.atlases = new Map();
        this.quality = 2;
        this.seed = 1;
    }
    /** start loading an effect's textures (the equipped one at boot, any other on first use) */
    preload(id) {
        const a = ATLAS[id];
        if (!a || this.atlases.has(id) || typeof Image === 'undefined')
            return;
        const im = new Image();
        im.decoding = 'async';
        im.src = `${this.base}/${a.file}.png`;
        this.atlases.set(id, im);
    }
    /** a perfect placement with this effect equipped */
    spawn(id, s) {
        const def = DEFS[id];
        if (!def)
            return;
        this.preload(id);
        // never more than 3 at once: the oldest jumps to its dissipation
        if (this.live.length >= 4)
            this.live.shift();
        if (this.live.length >= 3) {
            const old = this.live[0];
            old.age = Math.max(old.age, old.dur * 0.88);
        }
        const r = rng(this.seed++ * 7919 + Math.round(s.x0));
        const q = this.quality === 2 ? 1 : this.quality === 1 ? 0.65 : 0.4;
        const n = Math.max(3, Math.round((COUNTS[id] ?? 10) * q * (1 + Math.min(3, s.tier - 1) * 0.12)));
        this.live.push({ id, s, age: 0, dur: def.dur, r: Array.from({ length: 260 }, r), n });
    }
    update(dt) {
        if (!this.live.length)
            return;
        for (const i of this.live)
            i.age += dt;
        this.live = this.live.filter((i) => i.age < i.dur);
    }
    get active() { return this.live.length; }
    clear() { this.live.length = 0; }
    /** layer 'back' before the tower, 'front' after it */
    draw(c, p, layer) {
        if (!this.live.length)
            return;
        c.save();
        c.globalCompositeOperation = 'lighter';
        for (const i of this.live) {
            const img = this.atlases.get(i.id);
            const pen = new Pen(c, p, img && img.complete && img.naturalWidth > 0 ? img : null, layer, i.s.depth / 2);
            DEFS[i.id].draw(pen, i, clamp01(i.age / i.dur));
        }
        c.restore();
    }
}
