import { Rng } from '../../../gameplay/rng.js';
import { Noise2D, makeCanvas, ramp, smoothstep } from '../../../render/noise.js';
export const THEMES = [
    { name: 'violet', gas: [[0, [16, 8, 38]], [0.35, [50, 24, 108]], [0.6, [100, 62, 186]], [0.82, [166, 138, 236]], [1, [224, 214, 255]]], accent: [120, 205, 222], sky: [[6, 4, 16], [16, 10, 38], [34, 18, 70]] },
    { name: 'indigo', gas: [[0, [6, 9, 30]], [0.35, [20, 34, 96]], [0.6, [44, 76, 164]], [0.82, [106, 146, 222]], [1, [204, 222, 255]]], accent: [96, 206, 196], sky: [[3, 5, 16], [8, 14, 40], [16, 26, 72]] },
    { name: 'rose', gas: [[0, [26, 6, 26]], [0.35, [82, 20, 66]], [0.6, [150, 48, 112]], [0.82, [212, 120, 166]], [1, [255, 214, 228]]], accent: [236, 190, 128], sky: [[10, 3, 12], [26, 8, 30], [48, 14, 50]] },
    { name: 'abysse', gas: [[0, [5, 16, 26]], [0.35, [16, 54, 74]], [0.6, [44, 102, 130]], [0.82, [116, 176, 196]], [1, [212, 240, 246]]], accent: [172, 134, 255], sky: [[2, 7, 12], [6, 18, 30], [12, 34, 52]] },
    { name: 'ambre', gas: [[0, [22, 10, 8]], [0.35, [74, 38, 24]], [0.6, [140, 84, 50]], [0.82, [212, 156, 102]], [1, [255, 232, 196]]], accent: [160, 128, 255], sky: [[9, 5, 6], [22, 12, 18], [40, 22, 30]] },
];
/** scene key light (screen space: x right, y down, z toward the viewer) — same as the tower */
export function light(phase = 0.56) {
    const x = 0.72, y = -0.4, z = phase;
    const l = Math.hypot(x, y, z);
    return [x / l, y / l, z / l];
}
const clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v);
/* ================================================================ nebulae */
/**
 * Nebula cloud. kind 0 = irregular cloud, 1 = curved filament / arc, 2 = two lobes with a dark lane.
 * W×H in texture pixels (drawn upscaled: the gas is soft by nature).
 */
export function* nebula(seed, theme, kind, W, H) {
    const [c, g] = makeCanvas(W, H);
    const img = g.createImageData(W, H);
    const n = new Noise2D(seed);
    const r = new Rng(seed * 7 + 3);
    const col = [0, 0, 0];
    const aspect = W / H;
    const arcBend = r.range(-0.5, 0.5), arcTilt = r.range(-0.6, 0.6), arcW = r.range(0.05, 0.09);
    const lobeA = [r.range(0.3, 0.45), r.range(0.35, 0.55)], lobeB = [r.range(0.55, 0.7), r.range(0.45, 0.65)];
    const scale = r.range(2.4, 3.6);
    for (let y = 0; y < H; y++) {
        yield;
        for (let x = 0; x < W; x++) {
            const u = x / W, v = y / H;
            const px = u * scale * aspect, py = v * scale;
            const qx = n.fbm(px + 1.7, py + 9.2, 4), qy = n.fbm(px + 8.3, py + 2.8, 4);
            const d = n.fbm(px + 2.4 * qx, py + 2.4 * qy, 5);
            // shape mask, warped so no geometric edge is ever visible
            const wu = u + 0.12 * (qx - 0.5), wv = v + 0.12 * (qy - 0.5);
            let mask;
            if (kind === 1 || kind === 3) {
                const cy = 0.5 + arcTilt * (wu - 0.5) + arcBend * (wu - 0.5) * (wu - 0.5) * 2;
                mask = Math.exp(-Math.pow(wv - cy, 2) / (kind === 3 ? arcW * 0.6 : arcW)) * smoothstep(0, 0.25, wu) * smoothstep(0, 0.25, 1 - wu);
            }
            else if (kind === 2) {
                const a = Math.exp(-(Math.pow(wu - lobeA[0], 2) + Math.pow(wv - lobeA[1], 2)) / 0.035);
                const b = Math.exp(-(Math.pow(wu - lobeB[0], 2) + Math.pow(wv - lobeB[1], 2)) / 0.03);
                mask = Math.min(1, a + b);
            }
            else {
                const rr = Math.hypot(wu - 0.5, (wv - 0.5) * 1.1);
                mask = 1 - smoothstep(0.18, 0.5, rr);
            }
            // ridged noise draws thin luminous filaments over the soft body of the cloud
            const rid = 1 - Math.abs(2 * n.fbm(px * 1.6 + 2 * qx + 11, py * 1.6 + 2 * qy, 5) - 1);
            const fil = Math.pow(rid, 6);
            let dens = (smoothstep(0.36, 0.8, d) * 0.85 + fil * 0.55) * mask;
            if (kind === 3)
                dens = (smoothstep(0.3, 0.75, d) * 0.6 + fil * 0.35) * mask;
            // dark dust lanes in front of the glowing gas
            const dust = smoothstep(0.52, 0.76, n.fbm(px * 2.4 + 30, py * 2.4, 4));
            dens *= 1 - 0.75 * dust * Math.min(1, mask * 1.6);
            dens = clamp(dens);
            ramp(theme.gas, Math.min(1, dens * 1.15), col);
            const hot = smoothstep(0.6, 0.82, qy) * dens * 0.4;
            const i = (y * W + x) * 4;
            img.data[i] = col[0] * (1 - hot) + theme.accent[0] * hot;
            img.data[i + 1] = col[1] * (1 - hot) + theme.accent[1] * hot;
            img.data[i + 2] = col[2] * (1 - hot) + theme.accent[2] * hot;
            img.data[i + 3] = 255 * clamp(Math.pow(dens, 0.9) * 0.95);
        }
    }
    g.putImageData(img, 0, 0);
    if (kind === 3) {
        // galactic band: thousands of faint stars packed along the gas
        for (let k = 0; k < W * H * 0.012; k++) {
            const u = r.next(), cyb = 0.5 + arcTilt * (u - 0.5) + arcBend * (u - 0.5) * (u - 0.5) * 2;
            const v = cyb + (r.next() + r.next() + r.next() - 1.5) * Math.sqrt(arcW) * 0.9;
            const m = Math.pow(r.next(), 3);
            g.fillStyle = `rgba(${235 + 20 * r.next() | 0},${228 + 20 * r.next() | 0},255,${(0.15 + 0.45 * m).toFixed(2)})`;
            g.fillRect(u * W, v * H, 0.5 + m, 0.5 + m);
        }
    }
    return c;
}
/* ================================================================ galaxies */
/** kind 0 = spiral, 1 = barred spiral, 2 = elliptical, 3 = edge-on disk. S = texture size (px). */
export function* galaxy(seed, kind, S, tint) {
    const [c, g] = makeCanvas(S, S);
    const img = g.createImageData(S, S);
    const n = new Noise2D(seed);
    const r = new Rng(seed * 13 + 1);
    const m = r.next() < 0.6 ? 2 : 3;
    const b = r.range(0.22, 0.34); // log-spiral pitch
    const incl = kind === 3 ? r.range(0.1, 0.16) : kind === 2 ? r.range(0.55, 0.85) : r.range(0.45, 1);
    const core = [255, 236, 210];
    const knot = [255, 150, 210];
    const h = S / 2;
    for (let y = 0; y < S; y++) {
        yield;
        for (let x = 0; x < S; x++) {
            const u = (x - h) / (h * 0.95), v = (y - h) / (h * 0.95 * incl);
            const rr = Math.hypot(u, v);
            const i = (y * S + x) * 4;
            if (rr > 1.25 && kind !== 3)
                continue;
            let L = 0, mixCore = 0, knots = 0;
            if (kind === 2) {
                const e = Math.hypot(u, (y - h) / (h * 0.95 * incl));
                L = Math.exp(-7.6 * (Math.pow(e + 0.002, 0.25) - 0.55)) * 0.025;
                mixCore = 0.75;
            }
            else {
                const th = Math.atan2(v, u);
                const warp = n.fbm(u * 3 + 5, v * 3 + 2, 4);
                const bar = kind === 1 ? Math.exp(-Math.pow(v * Math.cos(0.4) - u * Math.sin(0.4), 2) / 0.004) * Math.exp(-Math.pow(rr / 0.32, 2)) : 0;
                const phase = m * th - (m / b) * Math.log(rr + 0.04) + warp * 2.4;
                // arms broken into clumps and lopsided (real spirals are never regular)
                const lopsided = 1 + 0.35 * Math.sin(th + seed);
                const clumps = smoothstep(0.32, 0.72, n.fbm(u * 4 + 7, v * 4 + 1, 4));
                const arm = Math.pow((Math.cos(phase) + 1) / 2, kind === 3 ? 1 : 2.2) * (0.35 + 0.65 * clumps) * lopsided;
                const lane = Math.pow((Math.cos(phase - 0.75) + 1) / 2, 6);
                const disk = Math.exp(-rr / 0.3);
                const bulge = Math.exp(-Math.pow(rr / (kind === 3 ? 0.16 : 0.11), 2)) * 1.4;
                const grain = 0.35 + 0.65 * n.fbm(u * 9, v * 9, 4);
                let dens = disk * (0.28 + 0.72 * arm * grain);
                dens *= 1 - 0.55 * lane * smoothstep(0.05, 0.28, rr);
                if (kind === 3)
                    dens *= 1 - 0.85 * Math.exp(-Math.pow((y - h) / (h * 0.95) / 0.018, 2)) * smoothstep(0.02, 0.2, Math.abs(u) + 0.1);
                L = dens + bulge + bar * 0.8;
                mixCore = clamp((bulge + bar) / (L + 1e-4));
                knots = arm * smoothstep(0.82, 0.92, n.value(u * 40 + 3, v * 40)) * smoothstep(0.12, 0.4, rr) * (1 - smoothstep(0.7, 1, rr));
            }
            const a = clamp(Math.pow(L, 0.85) * 0.95);
            if (a < 0.003 && knots < 0.01)
                continue;
            const R = tint[0] * (1 - mixCore) + core[0] * mixCore, G = tint[1] * (1 - mixCore) + core[1] * mixCore, B = tint[2] * (1 - mixCore) + core[2] * mixCore;
            img.data[i] = R * (1 - knots) + knot[0] * knots;
            img.data[i + 1] = G * (1 - knots) + knot[1] * knots;
            img.data[i + 2] = B * (1 - knots) + knot[2] * knots;
            img.data[i + 3] = 255 * clamp(a + knots * 0.6);
        }
    }
    g.putImageData(img, 0, 0);
    return c;
}
const PLANET_KITS = {
    gas: [
        [[0, [36, 22, 74]], [0.4, [70, 46, 130]], [0.62, [112, 86, 176]], [0.82, [160, 140, 212]], [1, [206, 194, 238]]],
        [[0, [40, 26, 22]], [0.4, [110, 70, 48]], [0.62, [168, 118, 80]], [0.82, [210, 172, 128]], [1, [236, 214, 182]]],
        [[0, [16, 30, 58]], [0.4, [36, 70, 120]], [0.62, [70, 118, 170]], [0.82, [130, 170, 208]], [1, [200, 224, 240]]],
    ],
    rocky: [
        [[0, [30, 26, 34]], [0.5, [92, 84, 98]], [1, [170, 162, 176]]],
        [[0, [36, 24, 20]], [0.5, [104, 70, 54]], [1, [182, 140, 112]]],
    ],
    ice: [
        [[0, [60, 84, 110]], [0.5, [140, 176, 204]], [1, [226, 240, 250]]],
    ],
    ocean: [
        [[0, [6, 16, 46]], [0.55, [14, 44, 96]], [1, [36, 90, 150]]],
    ],
    desert: [
        [[0, [60, 26, 16]], [0.5, [146, 78, 44]], [1, [212, 150, 98]]],
    ],
    storm: [
        [[0, [22, 10, 40]], [0.5, [66, 30, 110]], [1, [150, 96, 210]]],
    ],
};
const ATMO = { gas: [176, 150, 255], rocky: [150, 140, 180], ice: [160, 220, 245], ocean: [110, 170, 255], desert: [240, 170, 120], storm: [200, 140, 255] };
export function planetSpec(seed, typeHint) {
    const r = new Rng(seed * 31 + 7);
    const types = ['gas', 'gas', 'rocky', 'ice', 'ocean', 'desert', 'storm'];
    const type = typeHint ?? types[Math.floor(r.next() * types.length)];
    const kit = PLANET_KITS[type];
    return {
        type, seed,
        stops: kit[Math.floor(r.next() * kit.length)],
        atmo: ATMO[type],
        atmoStrength: type === 'rocky' ? 0.15 : type === 'desert' ? 0.3 : 0.55,
        phase: r.range(0.15, 0.75),
        ring: (type === 'gas' && r.next() < 0.45) || (type === 'ice' && r.next() < 0.25),
        ringTilt: r.range(-0.5, 0.3),
        bandFreq: r.range(9, 18),
    };
}
/** A lit planet (optional ring). Rp = radius in texture pixels. Returns [canvas, radius scale in canvas]. */
export function* planet(spec, Rp) {
    const ringOuter = spec.ring ? 2.15 : 1.25;
    const S = Math.ceil(Rp * ringOuter * 2 + 6);
    const [c, g] = makeCanvas(S, S);
    const cx = S / 2, cy = S / 2;
    const n = new Noise2D(spec.seed);
    const L = light(spec.phase);
    const flat = 0.22;
    if (spec.ring)
        drawRing(g, cx, cy, Rp, spec, n, false);
    const B = Math.ceil(Rp * 2.5);
    const [bc, bg] = makeCanvas(B, B);
    const img = bg.createImageData(B, B);
    const bcx = B / 2, bcy = B / 2;
    const col = [0, 0, 0];
    const ct = Math.cos(spec.ringTilt), st = Math.sin(spec.ringTilt);
    for (let y = 0; y < B; y++) {
        yield;
        for (let x = 0; x < B; x++) {
            const dx = (x - bcx) / Rp, dy = (y - bcy) / Rp;
            const r2 = dx * dx + dy * dy;
            const i = (y * B + x) * 4;
            if (r2 > 1) {
                const rr = Math.sqrt(r2);
                if (rr < 1.2) {
                    const lit = Math.max(0, (dx * L[0] + dy * L[1]) / rr) * 0.85 + 0.15;
                    const a = Math.pow(1 - (rr - 1) / 0.2, 2.6) * spec.atmoStrength * lit;
                    img.data[i] = spec.atmo[0];
                    img.data[i + 1] = spec.atmo[1];
                    img.data[i + 2] = spec.atmo[2];
                    img.data[i + 3] = 255 * a;
                }
                continue;
            }
            const nz = Math.sqrt(1 - r2);
            const rx = dx * ct + dy * st, ry = -dx * st + dy * ct;
            const lat = Math.asin(clamp(ry, -1, 1));
            const lon = Math.atan2(rx, nz);
            let tv;
            let cloud = 0;
            switch (spec.type) {
                case 'gas':
                case 'storm': {
                    const warp = n.fbm(lon * 1.8 + 4, lat * 7, 4);
                    const bands = Math.sin(lat * spec.bandFreq + warp * 3.4) * 0.5 + 0.5;
                    const fine = n.fbm(lon * 2.6 + warp * 1.5, lat * 24, 4);
                    tv = 0.4 * bands + 0.6 * fine;
                    const sd = Math.pow((lon - 0.5) / (spec.type === 'storm' ? 0.35 : 0.2), 2) + Math.pow((lat + 0.3) / (spec.type === 'storm' ? 0.16 : 0.07), 2);
                    const storm = Math.exp(-sd * 1.4);
                    tv = tv * (1 - storm) + (0.95 - 0.3 * n.value(lon * 30, lat * 30)) * storm;
                    break;
                }
                case 'rocky':
                case 'desert': {
                    const tex = n.fbm(dx * 2.6 + 5, dy * 2.6 + nz, 6);
                    const crater = spec.type === 'rocky' ? smoothstep(0.6, 0.7, n.fbm(dx * 5 + 1, dy * 5, 3)) : 0;
                    const dunes = spec.type === 'desert' ? 0.15 * Math.sin((lon * 6 + n.fbm(lon * 3, lat * 3, 3) * 6)) : 0;
                    tv = clamp(0.2 + 0.8 * tex - 0.3 * crater + dunes);
                    break;
                }
                case 'ice': {
                    tv = 0.55 + 0.35 * n.fbm(lon * 2, lat * 10, 4) - 0.25 * smoothstep(0.55, 0.7, n.fbm(lon * 7, lat * 7, 3));
                    break;
                }
                default: { // ocean with clouds
                    tv = 0.3 + 0.5 * n.fbm(lon * 2.2, lat * 2.2, 4);
                    cloud = 0.8 * smoothstep(0.56, 0.8, n.fbm(lon * 3 + n.fbm(lon, lat * 4, 3) * 2, lat * 7, 6));
                }
            }
            ramp(spec.stops, tv, col);
            if (cloud > 0) {
                col[0] += (230 - col[0]) * cloud;
                col[1] += (236 - col[1]) * cloud;
                col[2] += (248 - col[2]) * cloud;
            }
            const diff = Math.max(0, dx * L[0] + dy * L[1] + nz * L[2]);
            const wrap = Math.max(0, (diff + 0.08) / 1.08);
            let shade = 0.03 + 0.97 * Math.pow(wrap, 1.2);
            if (spec.ring)
                shade *= Math.abs(ry - 0.16 - 0.06 * dx) < 0.035 + 0.02 * Math.abs(dx) ? 0.45 : 1;
            const fres = Math.pow(1 - nz, 3) * (0.2 + 0.8 * diff) * spec.atmoStrength;
            img.data[i] = Math.min(255, col[0] * shade + spec.atmo[0] * fres);
            img.data[i + 1] = Math.min(255, col[1] * shade + spec.atmo[1] * fres);
            img.data[i + 2] = Math.min(255, col[2] * shade + spec.atmo[2] * fres);
            img.data[i + 3] = 255 * Math.min(1, (1 - Math.sqrt(r2)) * Rp * 1.5);
        }
    }
    bg.putImageData(img, 0, 0);
    g.drawImage(bc, cx - B / 2, cy - B / 2);
    if (spec.ring)
        drawRing(g, cx, cy, Rp, spec, n, true);
    void flat;
    return c;
}
function drawRing(g, cx, cy, Rp, spec, n, front) {
    const ringOuter = 2.1, inner = 1.32;
    const prof = (r) => {
        if (r < inner || r > ringOuter)
            return 0;
        let a = 0.5 + 0.5 * n.value(r * 22, 3.3);
        if (r > 1.64 && r < 1.7)
            a *= 0.08;
        if (r > 1.94 && r < 1.97)
            a *= 0.25;
        return a * smoothstep(inner, inner + 0.08, r) * (1 - smoothstep(2.0, ringOuter, r));
    };
    const tone = spec.stops[spec.stops.length - 1][1];
    g.save();
    g.translate(cx, cy);
    g.rotate(spec.ringTilt);
    g.scale(1, 0.2);
    g.beginPath();
    g.rect(-Rp * 3, front ? 0 : -Rp * 3, Rp * 6, Rp * 3);
    g.clip();
    const steps = Math.max(30, Math.min(90, Math.round(Rp)));
    for (let k = 0; k < steps; k++) {
        const r = inner + ((ringOuter - inner) * (k + 0.5)) / steps;
        const a = prof(r);
        if (a <= 0.01)
            continue;
        const gr = g.createLinearGradient(-r * Rp, 0, r * Rp, 0);
        gr.addColorStop(0, `rgba(${tone[0] * 0.5 | 0},${tone[1] * 0.5 | 0},${tone[2] * 0.6 | 0},${(a * 0.14).toFixed(3)})`);
        gr.addColorStop(1, `rgba(${tone[0]},${tone[1]},${tone[2]},${(a * 0.4).toFixed(3)})`);
        g.strokeStyle = gr;
        g.lineWidth = ((ringOuter - inner) * Rp) / steps + 0.6;
        g.beginPath();
        g.arc(0, 0, r * Rp, 0, Math.PI * 2);
        g.stroke();
    }
    if (!front) {
        g.fillStyle = 'rgba(4,2,12,0.82)';
        g.globalCompositeOperation = 'source-atop';
        g.fillRect(-ringOuter * Rp - 2, -Rp, ringOuter * Rp + 2, 2 * Rp);
    }
    g.restore();
}
/* ================================================================ asteroids */
/** irregular lit rock; S = texture size */
export function* asteroid(seed, S) {
    const [c, g] = makeCanvas(S, S);
    const img = g.createImageData(S, S);
    const n = new Noise2D(seed);
    const r = new Rng(seed * 5 + 11);
    const L = light(r.range(0.3, 0.7));
    const elong = r.range(0.6, 1);
    const tint = r.next() < 0.5 ? [150, 140, 160] : [160, 132, 116];
    const h = S / 2, R = S * 0.42;
    for (let y = 0; y < S; y++) {
        yield;
        for (let x = 0; x < S; x++) {
            const dx = (x - h) / R, dy = (y - h) / (R * elong);
            const th = Math.atan2(dy, dx);
            const edge = 0.78 + 0.22 * n.fbm(Math.cos(th) * 1.6 + 3, Math.sin(th) * 1.6 + 3, 4);
            const rr = Math.hypot(dx, dy) / edge;
            if (rr > 1)
                continue;
            const nz = Math.sqrt(1 - rr * rr);
            const bump = n.fbm(dx * 4 + 9, dy * 4, 4) - 0.5;
            const nx = dx + bump * 0.6, ny = dy + bump * 0.6;
            const len = Math.hypot(nx, ny, nz);
            const diff = Math.max(0, (nx * L[0] + ny * L[1] + nz * L[2]) / len);
            const crater = smoothstep(0.62, 0.72, n.fbm(dx * 6 + 2, dy * 6, 3));
            const base = (0.5 + 0.5 * n.fbm(dx * 3, dy * 3, 4)) * (1 - 0.35 * crater);
            const sh = 0.04 + 0.96 * Math.pow(diff, 1.2);
            const i = (y * S + x) * 4;
            img.data[i] = tint[0] * base * sh + 6;
            img.data[i + 1] = tint[1] * base * sh + 5;
            img.data[i + 2] = tint[2] * base * sh + 12;
            img.data[i + 3] = 255 * Math.min(1, (1 - rr) * R * 1.4);
        }
    }
    g.putImageData(img, 0, 0);
    return c;
}
/* ================================================================ stars */
/** star field tile (w×h CSS px at scale d): power-law magnitudes, realistic colours */
export function starTile(seed, w, h, d, density) {
    const [c, g] = makeCanvas(w * d, h * d);
    g.scale(d, d);
    const r = new Rng(seed);
    const n = Math.round((w * h) / density);
    for (let i = 0; i < n; i++) {
        const x = r.next() * w, y = r.next() * h;
        const m = Math.pow(r.next(), 3.4);
        const rad = 0.3 + m * 1.0;
        const k = r.next();
        const [cr, cg, cb] = k < 0.12 ? [255, 206, 170] : k < 0.3 ? [196, 212, 255] : k < 0.5 ? [228, 216, 255] : [255, 255, 255];
        g.fillStyle = `rgba(${cr},${cg},${cb},${(0.14 + 0.72 * m).toFixed(3)})`;
        g.beginPath();
        g.arc(x, y, rad, 0, Math.PI * 2);
        g.fill();
    }
    return c;
}
