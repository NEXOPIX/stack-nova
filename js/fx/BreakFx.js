import { Pen, TAU, backOut, boltPath, clamp01, easeOut, env, rng } from './FxPen.js';
const ATLAS = {
    'fxx.classic': 'dust', 'fxx.shatter': 'crystal', 'fxx.dissolve': 'leaf', 'fxx.embers': 'fire', 'fxx.storm': 'storm', 'fxx.cosmic': 'cosmic',
};
/** position of fragment k after t seconds: radial burst + inherited fall + gravity, with air drag */
function frag(i, k, t, speed, up, grav, drag = 2.2) {
    const a = i.r[k] * TAU;
    const sp = speed * (0.45 + 0.55 * i.r[k + 40]);
    const d = (1 - Math.exp(-drag * t)) / drag;
    const vx = Math.cos(a) * sp + i.vx * 0.5 + i.s.dir * speed * 0.15;
    const vz = Math.sin(a) * sp * 0.55;
    const vy = up * (0.35 + 0.65 * i.r[k + 80]) + Math.abs(Math.sin(a)) * sp * 0.4 + i.vy * 0.5;
    return [i.s.x + vx * d, i.s.y + vy * d - 0.5 * grav * t * t, i.s.z + vz * d];
}
const DEFS = {
    /* Explosion de poussière — commun. Atlas dust: 0 puff, 1 light puff, 2 chunk, 3 small chunk, 4 speck.
       The piece crumbles: a small grey cloud billows (with a slight tremor), a few concrete chips scatter. */
    'fxx.classic': {
        burst: 0.55, count: 11,
        draw(pen, i, t, u) {
            if (t < 0)
                return;
            const { x, y, z } = i.s, R = i.R;
            pen.normal();
            const puffs = Math.max(4, Math.round(i.n * 0.8));
            for (let k = 0; k < puffs; k++) {
                const a = i.r[k + 120] * TAU;
                const grow = easeOut(u / 0.7);
                const d = R * (0.15 + 0.65 * grow) * (0.6 + 0.4 * i.r[k + 140]);
                const shake = Math.sin(t * 75 + k * 2.1) * R * 0.025 * (1 - u);
                const px = x + Math.cos(a) * d + shake, pz = z + Math.sin(a) * d * 0.6;
                const py = y - R * 0.15 + Math.abs(Math.sin(a)) * d * 0.25 - R * 0.25 * u;
                pen.sprite(k % 2, px, py, pz, R * (0.8 + 1.0 * grow) * (0.7 + 0.4 * i.r[k + 160]), env(u, 0, 0.06, 0.35, 1) * 0.9, i.r[k + 180] * TAU);
            }
            for (let k = 0; k < i.n; k++) {
                const [px, py, pz] = frag(i, k, t, R * 2.4, R * 1.6, 9000);
                pen.sprite(k % 3 === 0 ? 2 : 3, px, py, pz, R * (0.16 + 0.12 * i.r[k + 60]), env(u, 0, 0.03, 0.6, 1), i.r[k + 100] * TAU + t * (6 + 8 * i.r[k + 20]) * (k % 2 ? 1 : -1));
            }
            pen.add();
            for (let k = 0; k < 5; k++) {
                const [px, py, pz] = frag(i, k + 30, t, R * 3, R * 1.2, 7000);
                pen.sprite(4, px, py, pz, R * 0.12, env(u, 0, 0.05, 0.3, 0.6) * 0.8);
            }
        },
    },
    /* Éclatement cristallin bleu — rare. Atlas crystal: 0 crystal, 1 shard, 2 glow, 3 spark, 4 streak.
       The piece glows blue, then breaks into luminous geometric fragments with fine trails; small blue pulse. */
    'fxx.shatter': {
        burst: 0.6, count: 14,
        draw(pen, i, t, u, pre) {
            const { x, y, z } = i.s, R = i.R;
            if (t < 0) {
                pen.sprite(2, x, y, z, R * (0.6 + 0.8 * pre), pre * 0.55);
                return;
            }
            pen.sprite(2, x, y, z, R * (1.4 + 1.2 * easeOut(u / 0.3)), env(u, 0, 0.03, 0.1, 0.4));
            pen.sprite(3, x, y, z, R * 1.6, env(u, 0, 0.02, 0.06, 0.22));
            const e = easeOut(u / 0.55);
            pen.ring(x, y, z, R * (0.25 + 0.9 * e), R * (0.25 + 0.9 * e), '#5fc4ff', env(u, 0, 0.04, 0.15, 0.55), 70);
            for (let k = 0; k < i.n; k++) {
                const [px, py, pz] = frag(i, k, t, R * 3.4, R * 1.8, 7000);
                const [qx, qy] = frag(i, k, Math.max(0, t - 0.05), R * 3.4, R * 1.8, 7000);
                const a = env(u, 0, 0.03, 0.55, 1);
                const ang = pen.dirAngle(qx, qy, px, py, pz);
                if (k % 2 === 0)
                    pen.sprite(4, (px + qx) / 2, (py + qy) / 2, pz, R * 0.9, a * 0.7, ang + Math.PI / 2, 0.6, 1);
                pen.sprite(k % 3 === 0 ? 0 : 1, px, py, pz, R * (k % 3 === 0 ? 0.42 : 0.3) * (0.7 + 0.5 * i.r[k + 60]), a, i.r[k + 100] * TAU + t * (5 + 7 * i.r[k + 20]));
            }
            for (let k = 0; k < 6; k++) {
                const [px, py, pz] = frag(i, k + 30, t, R * 2, R * 1.4, 3000);
                pen.sprite(3, px, py, pz, R * 0.35, env(u, 0.02, 0.08, 0.35, 0.7) * (0.6 + 0.4 * Math.sin(t * 40 + k)));
            }
        },
    },
    /* Explosion d'énergie végétale — épique. Atlas leaf: 0 leaf, 1 light leaf, 2 green shard, 3 glow, 4 spark.
       Fluorescent green energy wraps the piece, then leaves and green fragments burst out, a circular energy
       ring forms around the blast, and green motes drift slowly away. */
    'fxx.dissolve': {
        burst: 0.7, count: 14,
        draw(pen, i, t, u, pre) {
            const { x, y, z } = i.s, R = i.R;
            if (t < 0) {
                pen.sprite(3, x, y, z, R * (0.9 + 0.7 * pre), pre * (0.6 + 0.2 * Math.sin(i.age * 40)));
                for (let k = 0; k < 4; k++) {
                    const a = i.r[k + 200] * TAU + i.age * 6;
                    pen.sprite(4, x + Math.cos(a) * R * 0.45, y + R * (0.1 + pre * 0.5) * (0.5 + i.r[k + 210]), z + Math.sin(a) * R * 0.3, R * 0.35, pre);
                }
                return;
            }
            pen.sprite(3, x, y, z, R * (1.6 + 1.4 * easeOut(u / 0.3)), env(u, 0, 0.03, 0.12, 0.45));
            // energy ring (two strokes)
            const e = easeOut(u / 0.6);
            const rr = R * (0.4 + 1.3 * e);
            pen.ring(x, y - R * 0.05, z, rr, rr * 0.85, '#3dff6a', env(u, 0, 0.05, 0.3, 0.8), 130);
            pen.ring(x, y - R * 0.05, z, rr * 0.92, rr * 0.78, '#e2ffd2', env(u, 0.02, 0.07, 0.22, 0.6) * 0.8, 50, { dash: 5, spin: u * 3 });
            // leaves: tumble and float (light gravity, sway)
            for (let k = 0; k < i.n; k++) {
                const [px, py, pz] = frag(i, k, t, R * 2.6, R * 2.2, 2600, 3);
                const flip = Math.cos(t * (6 + 6 * i.r[k + 20]) + k);
                const sway = Math.sin(t * 7 + k) * R * 0.12 * u;
                pen.sprite(k % 2, px + sway, py, pz, R * (0.4 + 0.2 * i.r[k + 60]), env(u, 0, 0.04, 0.6, 1), i.r[k + 100] * TAU + t * 3 * (k % 2 ? 1 : -1), Math.max(0.2, Math.abs(flip)), 1);
            }
            for (let k = 0; k < Math.ceil(i.n / 2); k++) {
                const [px, py, pz] = frag(i, k + 30, t, R * 3.4, R * 1.6, 7000);
                pen.sprite(2, px, py, pz, R * 0.28, env(u, 0, 0.03, 0.5, 0.85), i.r[k + 110] * TAU + t * 8);
            }
            // motes drifting away
            for (let k = 0; k < 8; k++) {
                const [px, py, pz] = frag(i, k + 50, t, R * 1.2, R * 0.9, -600, 1.2);
                pen.sprite(4, px, py, pz, R * 0.3, env(u, 0.05, 0.2, 0.7, 1) * (0.6 + 0.4 * Math.sin(t * 30 + k)));
            }
        },
    },
    /* Explosion volcanique — légendaire. Atlas fire: 0 flame, 1 hot rock, 2 glow, 3 spark, 4 streak, 5 hot rock 2.
       The piece heats up, then a powerful orange-gold detonation: incandescent fragments with fire trails,
       flames rising from the impact, a ring of fire spreading out, embers fading last. */
    'fxx.embers': {
        burst: 0.75, count: 12,
        draw(pen, i, t, u, pre) {
            const { x, y, z } = i.s, R = i.R;
            if (t < 0) {
                pen.sprite(2, x, y, z, R * (0.7 + 0.9 * pre), pre * 0.7);
                for (let k = 0; k < 3; k++)
                    pen.sprite(3, x + (i.r[k + 200] - 0.5) * R, y + R * (0.2 + pre * 0.6 * i.r[k + 210]), z, R * 0.3, pre * 0.8);
                return;
            }
            // detonation
            pen.sprite(2, x, y, z, R * (2 + 1.6 * easeOut(u / 0.25)), env(u, 0, 0.02, 0.12, 0.45));
            pen.sprite(3, x, y, z, R * 2.6, env(u, 0, 0.02, 0.07, 0.25), 0.3);
            // ring of fire: glowing ellipse with flames standing on it
            const e = easeOut(u / 0.6);
            const rr = R * (0.35 + 1.5 * e);
            const ra = env(u, 0.02, 0.08, 0.35, 0.85);
            pen.ring(x, y - R * 0.2, z, rr, rr * 0.8, '#ff7a1a', ra, 150);
            pen.ring(x, y - R * 0.2, z, rr * 0.97, rr * 0.77, '#ffe08a', ra * 0.7, 50);
            const flames = 10;
            for (let k = 0; k < flames; k++) {
                const [fx, fy, fz] = pen.ringPoint(x, y - R * 0.2, z, rr, rr * 0.8, (k / flames) * TAU + i.r[k + 220]);
                const fl = 0.75 + 0.25 * Math.sin(t * 30 + k * 1.7);
                pen.sprite(0, fx, fy + R * 0.22 * fl, fz, R * 0.55 * fl * (1 - u * 0.5), ra * 0.9, 0, 0.7, 1.2);
            }
            // flames and fire trails rising from the impact
            for (let k = 0; k < 6; k++) {
                const p = clamp01((u - 0.02 - k * 0.03) / 0.65);
                const g = easeOut(p / 0.5);
                const sx = (i.r[k + 230] - 0.5) * R * 1.2;
                const tall = (0.8 + 0.7 * i.r[k + 250]) * (0.5 + 1.1 * g) * (1 - 0.5 * clamp01((p - 0.5) / 0.5));
                const fl = 0.85 + 0.15 * Math.sin(t * 34 + k * 2.3);
                pen.sprite(0, x + sx, y - R * 0.25 + R * 0.45 * tall, z + (i.r[k + 240] - 0.5) * R * 0.4, R * 0.95, env(p, 0, 0.1, 0.55, 1), Math.sin(t * 9 + k) * 0.08, 0.7 * fl, tall * fl);
            }
            // incandescent fragments with fire trails
            for (let k = 0; k < i.n; k++) {
                const [px, py, pz] = frag(i, k, t, R * 3.2, R * 2.4, 8000);
                const [qx, qy] = frag(i, k, Math.max(0, t - 0.06), R * 3.2, R * 2.4, 8000);
                const a = env(u, 0, 0.03, 0.6, 1);
                pen.sprite(4, (px + qx) / 2, (py + qy) / 2, pz, R * 1.0, a * 0.8, pen.dirAngle(qx, qy, px, py, pz) + Math.PI / 2, 0.8, 1);
                pen.sprite(2, px, py, pz, R * 0.55, a * 0.6);
                pen.normal();
                pen.sprite(k % 2 ? 1 : 5, px, py, pz, R * (0.26 + 0.14 * i.r[k + 60]), a, i.r[k + 100] * TAU + t * 7);
                pen.add();
            }
            // embers: rise slowly, fade last
            for (let k = 0; k < 12; k++) {
                const [px, py, pz] = frag(i, k + 40, t, R * 1.6, R * 1.4, -1800, 1.5);
                pen.sprite(3, px, py, pz, R * 0.22, env(u, 0.06, 0.15, 0.7, 1) * (0.5 + 0.5 * Math.sin(t * 35 + k * 2)));
            }
        },
    },
    /* Explosion électrique dimensionnelle — mythique. Atlas storm: 0 violet crystal, 1 blue shard, 2 violet glow,
       3 spark, 4 dot, 5 blue glow. A violet-blue discharge crackles around the piece; at the break a strong light
       impulse, lightning arcs, violet/blue crystal fragments, and a circular energy portal opens briefly below. */
    'fxx.storm': {
        burst: 0.8, count: 14,
        draw(pen, i, t, u, pre) {
            const { x, y, z } = i.s, R = i.R;
            const flick = Math.floor(i.age * 22);
            if (t < 0) {
                pen.sprite(2, x, y, z, R * (0.8 + 0.8 * pre), pre * 0.65);
                for (let k = 0; k < 3; k++) {
                    const a = i.r[(flick + k * 7) % 200] * TAU;
                    const L = R * (0.6 + 0.6 * pre);
                    pen.bolt(boltPath(x, y, x + Math.cos(a) * L, y + Math.sin(a) * L * 0.8, z, flick * 31 + k, R * 0.18, 7), '#8f7bff', pre * (0.6 + 0.4 * ((flick + k) % 2)), 40, '#eef0ff');
                }
                return;
            }
            // impulse
            pen.sprite(5, x, y, z, R * (1.8 + 1.4 * easeOut(u / 0.2)), env(u, 0, 0.02, 0.1, 0.35) * 0.85);
            pen.sprite(2, x, y, z, R * 2.6, env(u, 0, 0.02, 0.14, 0.5));
            pen.sprite(3, x, y, z, R * 2.8, env(u, 0, 0.02, 0.06, 0.2));
            // portal below the break: concentric rings spinning, glowing disc
            const py0 = y - R * 0.9;
            const op = easeOut(u / 0.25);
            const pa = env(u, 0.02, 0.1, 0.55, 0.95);
            const pr = R * 1.5 * (0.3 + 0.7 * op);
            pen.roofGlow(x, py0, z, pr * 1.1, pr * 0.9, 'rgba(110,90,255,0.9)', pa * 0.8);
            for (let k = 0; k < 3; k++) {
                const f = 1 - k * 0.27;
                pen.ring(x, py0, z, pr * f, pr * f * 0.82, k === 1 ? '#5f8bff' : '#a77bff', pa * (1 - k * 0.15), 90 - k * 20, { dash: k ? 7 : 0, spin: u * (k % 2 ? -5 : 5) });
            }
            pen.ring(x, py0, z, pr * 0.2, pr * 0.16, '#ffffff', pa, 60);
            // lightning arcs: from the break to the portal rim and outwards, flickering
            const arcs = 5;
            for (let k = 0; k < arcs; k++) {
                const ang = i.r[k + 220] * TAU + (flick % 3) * 0.3;
                const [bx, by] = pen.ringPoint(x, py0, z, pr, pr * 0.82, ang);
                const al = env(u, 0, 0.02, 0.4, 0.7) * ((flick + k) % 3 ? 1 : 0.35);
                pen.bolt(boltPath(x, y, bx, by, z, flick * 13 + k * 101, R * 0.22, 9), k % 2 ? '#6f8bff' : '#a070ff', al, 55, '#f4f2ff');
            }
            for (let k = 0; k < 3; k++) {
                const ang = i.r[k + 240] * TAU;
                const L = R * (1.4 + 0.6 * i.r[k + 250]);
                pen.bolt(boltPath(x, y, x + Math.cos(ang) * L, y + Math.abs(Math.sin(ang)) * L * 0.7, z, flick * 7 + k * 53, R * 0.25, 8), '#8f7bff', env(u, 0, 0.02, 0.25, 0.45) * ((flick + k) % 2 ? 1 : 0.4), 45, '#ffffff');
            }
            // crystal fragments
            for (let k = 0; k < i.n; k++) {
                const [px, py, pz] = frag(i, k, t, R * 3.2, R * 2, 7000);
                pen.sprite(k % 2, px, py, pz, R * (k % 2 ? 0.3 : 0.4) * (0.7 + 0.5 * i.r[k + 60]), env(u, 0, 0.03, 0.6, 1), i.r[k + 100] * TAU + t * 6);
            }
            for (let k = 0; k < 8; k++) {
                const [px, py, pz] = frag(i, k + 30, t, R * 2.6, R * 1.2, 2000);
                pen.sprite(k % 2 ? 3 : 4, px, py, pz, R * (k % 2 ? 0.4 : 0.18), env(u, 0.02, 0.06, 0.5, 0.9) * (0.5 + 0.5 * Math.sin(t * 50 + k)));
            }
        },
    },
    /* Explosion cosmique dorée — mythique (the « ultime » effect). Atlas cosmic: 0 star, 1 flare, 2 gold glow,
       3 pink glow, 4 gold nugget, 5 spark, 6 pink spark. Light gathers onto the piece, then a powerful central
       flash, a golden cosmic ring turning around the impact, big twinkling stars, gold fragments, and a slow
       pink/gold stardust dispersion. */
    'fxx.cosmic': {
        burst: 0.85, count: 16,
        draw(pen, i, t, u, pre) {
            const { x, y, z } = i.s, R = i.R;
            if (t < 0) {
                pen.sprite(2, x, y, z, R * (0.6 + 1.1 * pre), pre * 0.7);
                for (let k = 0; k < 6; k++) {
                    const a = i.r[k + 200] * TAU, d = R * 1.6 * (1 - pre);
                    pen.sprite(k % 2 ? 5 : 6, x + Math.cos(a) * d, y + Math.sin(a) * d * 0.7, z, R * 0.4, pre);
                }
                return;
            }
            // flash
            pen.sprite(1, x, y, z, R * (1.9 + 1.0 * easeOut(u / 0.2)), env(u, 0, 0.02, 0.08, 0.3), u * 1.2);
            pen.sprite(2, x, y, z, R * 2.4, env(u, 0, 0.02, 0.1, 0.45) * 0.8);
            pen.sprite(3, x, y, z, R * 2.8, env(u, 0.02, 0.06, 0.25, 0.7) * 0.55);
            // golden cosmic ring (tilted, turning) + pink companion ring, with travelling lights
            const e = backOut(clamp01(u / 0.3));
            const rr = R * 1.7 * Math.max(0.2, e);
            const ra = env(u, 0.02, 0.08, 0.6, 0.98);
            const spin = 0.4 + u * 2.2;
            pen.ring(x, y, z, rr, rr * 0.75, '#ffc24a', ra, 130, { tilt: 0.32, spin });
            pen.ring(x, y, z, rr * 1.08, rr * 0.82, '#fff0b8', ra * 0.7, 45, { tilt: 0.32, spin, dash: 6 });
            pen.ring(x, y, z, rr * 0.8, rr * 0.6, '#ff7ad8', ra * 0.6, 60, { tilt: -0.22, spin: -spin * 0.8 });
            for (let d = 0; d < 4; d++) {
                const P = pen.ringPoint(x, y, z, rr, rr * 0.75, u * 9 + (d / 4) * TAU, 0.32, spin);
                pen.sprite(5, P[0], P[1], P[2], R * 0.5, ra);
            }
            // shock halo
            const sw = easeOut(u / 0.45);
            pen.ring(x, y, z, R * (0.4 + 2.4 * sw), R * (0.4 + 2.4 * sw) * 0.8, '#ffb0ec', env(u, 0.02, 0.05, 0.12, 0.45), 120);
            // big twinkling stars around the blast
            const stars = Math.max(4, Math.round(i.n / 3));
            for (let k = 0; k < stars; k++) {
                const a = (k / stars) * TAU + i.r[k + 220] * 0.6;
                const d = R * (1.3 + 0.9 * i.r[k + 230]);
                const t0 = 0.05 + i.r[k + 240] * 0.25;
                const p = clamp01((u - t0) / 0.18);
                const tw = 0.75 + 0.25 * Math.sin(t * 25 + k * 2);
                pen.sprite(0, x + Math.cos(a) * d, y + Math.sin(a) * d * 0.75 + R * 0.2, z + Math.sin(a) * R * 0.2, R * 0.55 * backOut(p) * tw, env(u, t0, t0 + 0.05, 0.7, 1), Math.sin(t * 3 + k) * 0.3);
            }
            // gold fragments
            for (let k = 0; k < i.n; k++) {
                const [px, py, pz] = frag(i, k, t, R * 3, R * 2, 6500);
                pen.sprite(4, px, py, pz, R * 0.3 * (0.7 + 0.5 * i.r[k + 60]), env(u, 0, 0.03, 0.55, 0.95), i.r[k + 100] * TAU + t * 6);
            }
            // stardust dispersion
            for (let k = 0; k < 14; k++) {
                const [px, py, pz] = frag(i, k + 40, t, R * 2.6, R * 1, 1200, 2.6);
                pen.sprite(k % 2 ? 5 : 6, px, py, pz, R * (k % 3 ? 0.22 : 0.4), env(u, 0.04, 0.12, 0.7, 1) * (0.55 + 0.45 * Math.sin(t * 40 + k * 1.3)));
            }
        },
    },
};
export const BREAK_FX_IDS = Object.keys(DEFS);
export const breakFxThumb = (id) => (ATLAS[id] ? `fx/break/thumb-${ATLAS[id]}.png` : '');
/** burst duration (without the charge before it) */
export const breakFxBurst = (id) => DEFS[id]?.burst ?? 0;
/** charge before the burst: cut overhang / whole missed piece */
export const BREAK_POP = { cut: 0.16, big: 0.26 };
export class BreakFx {
    constructor(base = 'fx/break') {
        this.base = base;
        this.live = [];
        this.atlases = new Map();
        this.quality = 2;
        this.seed = 1;
    }
    preload(id) {
        const f = ATLAS[id];
        if (!f || this.atlases.has(id) || typeof Image === 'undefined')
            return;
        const im = new Image();
        im.decoding = 'async';
        im.src = `${this.base}/${f}.png`;
        this.atlases.set(id, im);
    }
    /** a piece starts falling into the void with this effect equipped; returns the instance to track (null: unknown id) */
    spawn(id, s, pop = s.big ? BREAK_POP.big : BREAK_POP.cut) {
        const def = DEFS[id];
        if (!def)
            return null;
        this.preload(id);
        // never more than 4 at once: the oldest jumps to its dissipation, a 5th one drops it
        if (this.live.length >= 5)
            this.live.shift();
        if (this.live.length >= 4) {
            const old = this.live[0];
            old.age = Math.max(old.age, old.pop + old.burst * 0.85);
        }
        const r = rng(this.seed++ * 7919 + Math.round(s.x));
        const q = this.quality === 2 ? 1 : this.quality === 1 ? 0.65 : 0.4;
        const n = Math.max(3, Math.round(def.count * q * (s.big ? 1.3 : 1) * (s.w < 1500 ? 0.7 : 1)));
        const R = Math.min(5200, Math.max(2600, 2200 + 0.4 * s.w)) * (s.big ? 1.3 : 1);
        const inst = { id, s: { ...s }, age: 0, pop, burst: def.burst, vx: 0, vy: 0, R, r: Array.from({ length: 260 }, r), n, lx: s.x, ly: s.y };
        this.live.push(inst);
        return inst;
    }
    /** follow the falling piece until the burst */
    track(i, x, y) {
        if (i.age >= i.pop)
            return;
        i.s.x = x;
        i.s.y = y;
    }
    /** an undo removed the floor whose piece was falling */
    drop(tag) {
        this.live = this.live.filter((i) => i.s.tag !== tag);
    }
    update(dt) {
        if (!this.live.length)
            return;
        for (const i of this.live) {
            if (i.age < i.pop && dt > 0) {
                // anchor velocity from the tracked positions (inherited by the fragments at the burst)
                i.vx = (i.s.x - i.lx) / dt;
                i.vy = (i.s.y - i.ly) / dt;
                i.lx = i.s.x;
                i.ly = i.s.y;
            }
            i.age += dt;
        }
        this.live = this.live.filter((i) => i.age < i.pop + i.burst);
    }
    get active() { return this.live.length; }
    clear() { this.live.length = 0; }
    draw(c, p, layer) {
        if (!this.live.length)
            return;
        c.save();
        for (const i of this.live) {
            const img = this.atlases.get(i.id);
            const pen = new Pen(c, p, img && img.complete && img.naturalWidth > 0 ? img : null, layer, i.s.depth / 2);
            if (i.s.solid)
                pen.solid = { ...i.s.solid, d: i.s.depth };
            pen.add();
            const t = i.age - i.pop;
            DEFS[i.id].draw(pen, i, t, clamp01(t / i.burst), clamp01(i.age / Math.max(0.01, i.pop)));
        }
        c.restore();
    }
}
