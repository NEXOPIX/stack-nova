import { Rng, hash01 } from '../../../gameplay/rng.js';
import { smoothstep } from '../../../render/noise.js';
import { THEMES, asteroid, galaxy, nebula, planet, planetSpec, starTile } from './textures.js';
/** parallax rates (share of the camera movement) and cell heights (in screen heights) */
const LAYERS = [
    { kind: 'star', f: 0.03, cell: 0.8, seed: 101 },
    { kind: 'gal', f: 0.045, cell: 0.75, seed: 202 },
    { kind: 'neb', f: 0.075, cell: 1.05, seed: 303 },
    { kind: 'farP', f: 0.13, cell: 1.4, seed: 404 },
    { kind: 'nearP', f: 0.27, cell: 1.9, seed: 505 },
    { kind: 'rock', f: 0.45, cell: 1.2, seed: 606 },
];
const sm = smoothstep;
/** Regions of space: boundaries every 80-130 floors, each with its palette and density. */
const REGION_THEME = [0];
/** palettes come in shuffled rounds of all THEMES (every palette is visited, never twice in a row) */
function regionTheme(j) {
    while (REGION_THEME.length <= j) {
        const round = Math.floor((REGION_THEME.length - 1) / THEMES.length);
        const order = THEMES.map((_, t) => t).sort((x, y) => hash01(round * 31 + x, 91) - hash01(round * 31 + y, 91));
        if (order[0] === REGION_THEME[REGION_THEME.length - 1])
            order.push(order.shift());
        REGION_THEME.push(...order);
    }
    return REGION_THEME[j];
}
export function regionAt(floor) {
    let start = 0, i = 0;
    let len = 95; // the first region (violet: the current look of Space City)
    while (floor >= start + len && i < 100000) {
        start += len;
        i++;
        len = 80 + Math.floor(hash01(i, 77) * 50);
    }
    const blend = 26; // floors of transition at the end of a region
    const k = sm(start + len - blend, start + len, floor);
    const inten = (j) => (j === 0 ? 1 : 0.78 + 0.44 * hash01(j, 55));
    return { a: regionTheme(i), b: regionTheme(i + 1), k, intensity: inten(i) + (inten(i + 1) - inten(i)) * k, index: i };
}
/** zone weights (0..1) of the ascent, by floor: smooth, never a hard switch */
export function zones(F) {
    const spect = sm(70, 150, F);
    return {
        nebula: 0.12 + 0.88 * sm(8, 35, F),
        galaxy: sm(18, 60, F) * (1 + 0.7 * spect),
        farPlanet: sm(16, 50, F),
        nearPlanet: sm(35, 85, F),
        rock: sm(45, 95, F),
        stars: 0.25 + 0.75 * sm(5, 60, F),
        spect,
    };
}
/**
 * Share of a layer shown at a given floor (0..1+): an object is visible when this weight passes its own
 * random threshold. Ground: the current look of Space City (a few bright stars, nothing else).
 */
export function layerWeight(kind, floor) {
    const z = zones(floor), reg = regionAt(floor);
    // calmer and richer regions, but never an empty sky once the spectacular zone is reached
    const I = 0.85 + 0.3 * ((reg.intensity - 0.78) / 0.44) - 0.15 + 0.15 * z.spect;
    switch (kind) {
        case 'star': return 0.2 + 0.75 * z.stars;
        case 'gal': return z.galaxy * 0.7 * I;
        case 'neb': return z.nebula >= 0.13 ? Math.min(1, (z.nebula - 0.12) * (0.6 + 0.55 * z.spect) * I * 1.2) : 0;
        case 'farP': return z.farPlanet * 0.8 * I;
        case 'nearP': return z.nearPlanet * 0.85 * I;
        case 'rock': return z.rock * 0.7 * I;
    }
}
export class GalaxyField {
    constructor() {
        this.w = 1;
        this.h = 1;
        this.d = 1;
        this.q = 2;
        this.t = 0;
        /** px per floor at the play scale (zones are computed in floors) */
        this.ppf = 36;
        this.cells = new Map();
        this.tex = new Map();
        this.queue = [];
        this.job = null;
        /** ms spent generating textures (tests / tuning) */
        this.genMs = 0;
        this.queued = new Set();
        this.frame = 0;
    }
    resize(w, h, dpr, q, pxPerFloor) {
        this.w = w;
        this.h = h;
        this.q = q;
        this.d = Math.min(dpr, 2) * (q === 0 ? 0.75 : 1);
        this.ppf = Math.max(8, pxPerFloor);
        this.cells.clear();
        this.tex.clear();
        this.queue = [];
        this.queued.clear();
        this.job = null;
        // a second, very far star field (fainter, denser in high regions)
        this.deep = starTile(5151, w, h, Math.min(dpr, 2), q === 0 ? 2600 : 1500);
        this.glare = glareSprite(28 * Math.min(dpr, 2));
    }
    update(dt) {
        this.t += dt;
        // build pending textures a few rows at a time, within a small budget per frame (no hitch while playing)
        const t0 = performance.now();
        const budget = this.q === 0 ? 3 : 5;
        while (performance.now() - t0 < budget) {
            if (!this.job) {
                const o = this.queue.shift();
                if (!o)
                    break;
                this.queued.delete(o.key);
                if (this.tex.has(o.key))
                    continue;
                const m = o.make();
                if (m instanceof HTMLCanvasElement) {
                    this.tex.set(o.key, { c: m, used: this.frame, born: this.t });
                    continue;
                }
                this.job = { key: o.key, it: m };
            }
            const r = this.job.it.next();
            if (r.done) {
                this.tex.set(this.job.key, { c: r.value, used: this.frame, born: this.t });
                this.job = null;
            }
        }
        this.genMs += performance.now() - t0;
    }
    /** build every texture of the current view at once (loading / resize, not during play) */
    warm(altPx, maxMs = 1500) {
        for (const L of LAYERS) {
            const S = altPx * L.f, ch = L.cell * this.h;
            for (let k = Math.floor((S - this.h) / ch); k <= Math.floor((S + this.h) / ch); k++)
                this.cell(L, k);
        }
        const t0 = performance.now();
        while ((this.queue.length || this.job) && performance.now() - t0 < maxMs)
            this.update(0);
    }
    /** current floor of the camera -> sky tint for the base gradient */
    skyTint(floor) {
        const r = regionAt(Math.max(0, floor));
        const A = THEMES[r.a].sky, B = THEMES[r.b].sky;
        const m = (x, y) => [x[0] + (y[0] - x[0]) * r.k, x[1] + (y[1] - x[1]) * r.k, x[2] + (y[2] - x[2]) * r.k];
        return [m(A[0], B[0]), m(A[1], B[1]), m(A[2], B[2])];
    }
    /** soft layer (nebulae): drawn into the low-resolution sky cache, refreshed when it moved */
    drawSoft(ctx, altPx, floor) {
        this.frame++;
        for (const L of LAYERS)
            if (L.kind === 'neb')
                this.drawLayer(ctx, L, altPx, floor);
        this.evict();
    }
    /** sharp far layers, live: very far star field, bright stars, galaxies */
    drawBack(ctx, altPx, floor) {
        const z = zones(Math.max(0, floor));
        const so = mod(altPx * 0.012, this.h);
        ctx.globalAlpha = 0.25 + 0.55 * z.stars;
        ctx.drawImage(this.deep, 0, so, this.w, this.h);
        ctx.drawImage(this.deep, 0, so - this.h, this.w, this.h);
        ctx.globalAlpha = 1;
        for (const L of LAYERS)
            if (L.kind === 'star' || L.kind === 'gal')
                this.drawLayer(ctx, L, altPx, floor);
    }
    /** far planets (sharp, drawn live every frame) */
    drawMid(ctx, altPx, floor) {
        for (const L of LAYERS)
            if (L.kind === 'farP')
                this.drawLayer(ctx, L, altPx, floor);
    }
    /** near layers: big planets and their moons, asteroids */
    drawFront(ctx, altPx, floor) {
        for (const L of LAYERS)
            if (L.kind === 'nearP' || L.kind === 'rock')
                this.drawLayer(ctx, L, altPx, floor);
    }
    /* ---------------------------------------------------------------- cells */
    drawLayer(ctx, L, altPx, floor) {
        const S = altPx * L.f;
        // how full this layer is at the CURRENT altitude: objects fade in / out around their own threshold,
        // so the sky fills progressively while climbing and empties the same way coming down
        const wz = layerWeight(L.kind, Math.max(0, floor));
        const ch = L.cell * this.h;
        // asteroids move at their own depth (up to ×1.35): look a bit further
        const ext = L.kind === 'rock' ? 0.35 * S + this.h : this.h * 0.9;
        const k0 = Math.floor((S - this.h / 2 - ext) / ch), k1 = Math.floor((S + this.h / 2 + ext) / ch);
        for (let k = k0; k <= k1; k++) {
            for (const o of this.cell(L, k)) {
                const y = this.h * 0.5 - (o.u - S * o.depth);
                const half = o.size * 0.75;
                const vis = Math.min(1, (wz - o.th) / 0.12);
                if (vis < -0.3 || y < -half - this.h * 0.8 || y > this.h + half + this.h * 0.8)
                    continue;
                const ent = this.tex.get(o.key);
                // textures are prepared ahead: before the object scrolls in and before its zone shows it
                if (!ent) {
                    this.want(o);
                    continue;
                }
                if (vis <= 0 || y < -half || y > this.h + half)
                    continue;
                ent.used = this.frame;
                const x = o.x + o.drift * this.t;
                const wx = L.kind === 'rock' ? mod(x + 80, this.w + 160) - 80 : x;
                // a texture finished while its object is on screen: fade it in, never pop
                let a = o.alpha * vis * Math.min(1, (this.t - ent.born) / 0.8 + (ent.born === 0 ? 1 : 0));
                if (o.breathe)
                    a *= 1 - o.breathe + o.breathe * (0.5 + 0.5 * Math.sin(this.t * 0.11 + o.ph));
                if (L.kind === 'star')
                    a *= 0.55 + 0.45 * Math.sin(this.t * (0.6 + o.ph * 0.2) + o.ph * 7);
                if (a <= 0.004)
                    continue;
                const c = ent.c;
                const dw = o.size, dh = (o.size * c.height) / c.width;
                ctx.globalAlpha = Math.min(1, a);
                ctx.globalCompositeOperation = o.add ? 'lighter' : 'source-over';
                const rot = o.rot + o.spin * this.t;
                if (rot || o.flip) {
                    ctx.save();
                    ctx.translate(wx, y);
                    if (rot)
                        ctx.rotate(rot);
                    if (o.flip)
                        ctx.scale(-1, 1);
                    ctx.drawImage(c, -dw / 2, -dh / 2, dw, dh);
                    ctx.restore();
                }
                else {
                    ctx.drawImage(c, wx - dw / 2, y - dh / 2, dw, dh);
                }
            }
        }
        ctx.globalAlpha = 1;
        ctx.globalCompositeOperation = 'source-over';
    }
    want(o) {
        if (this.queued.has(o.key) || this.job?.key === o.key)
            return;
        this.queued.add(o.key);
        this.queue.push(o);
    }
    /** objects of a cell (deterministic) */
    cell(L, k) {
        const id = `${L.kind}:${k}`;
        let c = this.cells.get(id);
        if (c)
            return c;
        c = this.generate(L, k);
        this.cells.set(id, c);
        return c;
    }
    generate(L, k) {
        const { w, h, d } = this;
        const ch = L.cell * h;
        const r = new Rng((Math.imul(L.seed, 73856093) ^ Math.imul(k + 100000, 19349663)) >>> 0);
        const out = [];
        const u0 = k * ch;
        /** floor at which a point of this layer comes into view (top of the screen): objects visible on
         *  the ground get the weights of the ground, so the start keeps the current look of Space City */
        const base = (o) => ({ rot: 0, spin: 0, alpha: 1, add: false, depth: 1, drift: 0, ph: r.next() * 6.28, breathe: 0, flip: false, th: 0, ...o });
        /** n objects; each gets a visibility threshold (see layerWeight) and the zone of the altitude
         *  where it is in the middle of the screen (size / palette) */
        const tries = (n, _w, fn) => {
            for (let i = 0; i < n; i++) {
                const u = u0 + r.next() * ch;
                const F = Math.max(0, u / (L.f * this.ppf));
                const z = zones(F), reg = regionAt(F);
                const pick = r.next();
                const th = r.next();
                const before = out.length;
                fn(u, z, { ...reg, k: pick < reg.k ? 1 : 0 });
                for (let j = before; j < out.length; j++)
                    out[j].th = th;
            }
        };
        const themeOf = (reg) => THEMES[reg.k ? reg.b : reg.a];
        const low = this.q === 0 ? 0.6 : 1;
        switch (L.kind) {
            case 'star': {
                tries(Math.round(5 * low), 0, (u, z) => {
                    const warm = r.next();
                    const key = `star:${warm < 0.2 ? 'w' : warm < 0.5 ? 'b' : 'n'}`;
                    const tintc = warm < 0.2 ? [255, 214, 180] : warm < 0.5 ? [196, 214, 255] : [236, 228, 255];
                    out.push(base({ key, make: () => tintSprite(this.glare, tintc), x: r.next() * w, u, size: (6 + 16 * Math.pow(r.next(), 2)) * (0.8 + 0.5 * z.spect), alpha: 0.5 + 0.5 * r.next(), add: true }));
                });
                break;
            }
            case 'gal': {
                tries(Math.round(3 * low), 0, (u, z, reg) => {
                    const kind = r.next() < 0.42 ? 0 : r.next() < 0.45 ? 1 : r.next() < 0.6 ? 3 : 2;
                    const variant = Math.floor(r.next() * 4);
                    const th = themeOf(reg);
                    const tint = [th.gas[3][1][0], th.gas[3][1][1], th.gas[3][1][2]];
                    const big = r.next() < 0.1 + 0.3 * z.spect;
                    const size = (big ? 130 + 170 * r.next() : 30 + 80 * r.next()) * Math.min(1.25, w / 400 + 0.2);
                    const S = Math.round((big ? 220 : 120) * d);
                    const key = `gal:${kind}:${variant}:${th.name}:${big ? 1 : 0}`;
                    out.push(base({ key, make: () => galaxy(1000 + variant * 17 + kind * 5, kind, S, tint), x: r.range(-0.05, 1.05) * w, u, size, rot: r.range(-Math.PI, Math.PI), alpha: (0.45 + 0.4 * r.next()) * (0.8 + 0.5 * z.spect), add: true, flip: r.next() < 0.5 }));
                });
                break;
            }
            case 'neb': {
                tries(3, 0, (u, z, reg) => {
                    const th = themeOf(reg);
                    const band = r.next() < 0.12 + 0.25 * z.spect;
                    const kind = band ? 3 : Math.floor(r.next() * 3);
                    const variant = Math.floor(r.next() * 3);
                    const W = Math.ceil(w * (this.q === 0 ? 0.3 : 0.42)), H = Math.ceil(W * (band ? 0.7 : 0.85));
                    const key = `neb:${th.name}:${kind}:${variant}`;
                    out.push(base({ key, make: () => nebula(500 + kind * 31 + variant * 7 + th.name.length, th, kind, W, H), x: r.range(0.1, 0.9) * w, u, size: w * (band ? r.range(1.6, 2.2) : r.range(1, 1.75)), rot: band ? r.range(-0.9, 0.9) : r.range(-0.5, 0.5), alpha: (0.4 + 0.35 * r.next()) * (0.75 + 0.7 * z.spect), breathe: 0.22, add: true, flip: r.next() < 0.5, drift: r.range(-1.2, 1.2) }));
                });
                break;
            }
            case 'farP': {
                tries(2, 0, (u, z) => {
                    const seed = 70 + Math.floor(r.next() * 24);
                    const spec = planetSpec(seed);
                    const Rcss = r.range(9, 26) * (1 + 0.5 * z.spect);
                    const x = r.next() * w;
                    out.push(base({ key: `pl:${seed}:f`, make: () => planet(spec, 40 * d), x, u, size: Rcss * 2 * (spec.ring ? 2.2 : 1.27), alpha: 0.92 }));
                    if (r.next() < 0.4) {
                        const ms = 300 + Math.floor(r.next() * 8);
                        const mspec = planetSpec(ms, r.next() < 0.7 ? 'rocky' : 'ice');
                        out.push(base({ key: `moon:${ms}`, make: () => planet(mspec, 16 * d), x: x + r.range(-1, 1) * Rcss * 3, u: u + r.range(-1, 1) * Rcss * 2, size: Rcss * r.range(0.4, 0.7), alpha: 0.9 }));
                    }
                });
                break;
            }
            case 'nearP': {
                tries(1, 0, (u, z) => {
                    const seed = 10 + Math.floor(r.next() * 30);
                    const spec = planetSpec(seed);
                    const Rcss = r.range(52, 110) * (1 + 0.35 * z.spect) * Math.min(1.3, w / 400 + 0.15);
                    // big bodies stay on the sides (the tower is in the middle), often half off-screen
                    const side = r.next() < 0.5 ? r.range(-0.18, 0.22) : r.range(0.78, 1.18);
                    const x = side * w;
                    out.push(base({ key: `pl:${seed}:n`, make: () => planet(spec, 110 * d), x, u, size: Rcss * 2 * (spec.ring ? 2.15 : 1.25), alpha: 1 }));
                    const moons = Math.floor(r.next() * 3);
                    for (let m = 0; m < moons; m++) {
                        const ms = 300 + Math.floor(r.next() * 8);
                        const mspec = planetSpec(ms, r.next() < 0.6 ? 'rocky' : 'ice');
                        out.push(base({ key: `moon:${ms}:n`, make: () => planet(mspec, 26 * d), x: x + (side < 0.5 ? 1 : -1) * Rcss * r.range(1.6, 2.6), u: u + r.range(-1, 1) * Rcss * 1.2, size: Rcss * r.range(0.22, 0.4), alpha: 1 }));
                    }
                });
                break;
            }
            case 'rock': {
                // belts (a slanted band of rocks) and a few strays, each rock at its own depth
                tries(1, 0, (u) => {
                    const n = Math.round((8 + r.next() * 14) * low), slope = r.range(-0.35, 0.35);
                    for (let i = 0; i < n; i++)
                        this.rock(out, r, base, r.next() * w, 0, u, slope);
                });
                tries(3, 0, (u) => this.rock(out, r, base, r.next() * w, u, 0, 0, true));
                break;
            }
        }
        return out;
    }
    rock(out, r, base, x, u, beltU, slope, stray = false) {
        void this.h;
        const seed = 900 + Math.floor(r.next() * 12);
        const depth = r.range(0.8, 1.35);
        const S = Math.round(56 * this.d);
        out.push(base({
            key: `rock:${seed}`, make: () => asteroid(seed, S),
            x, u: stray ? u : beltU + (x - this.w / 2) * slope + r.range(-0.08, 0.08) * this.h,
            size: r.range(5, stray ? 34 : 22) * depth, rot: r.range(0, 6.28), spin: r.range(-0.25, 0.25),
            alpha: 0.65 + (0.35 * (depth - 0.8)) / 0.55, depth, drift: r.range(-7, 7) * depth,
        }));
    }
    /** forget cells far from the view and the least recently used textures (bounded memory) */
    evict() {
        if (this.frame % 60)
            return;
        if (this.cells.size > 220)
            this.cells.clear();
        const max = this.q === 0 ? 40 : 70;
        if (this.tex.size <= max)
            return;
        const list = [...this.tex.entries()].sort((a, b) => a[1].used - b[1].used);
        for (let i = 0; i < list.length - max; i++)
            this.tex.delete(list[i][0]);
    }
    /** for the tests / previews: textures in memory */
    stats() {
        return { textures: this.tex.size, cells: this.cells.size, pending: this.queue.length + (this.job ? 1 : 0) };
    }
}
function mod(a, m) {
    return ((a % m) + m) % m;
}
function glareSprite(s) {
    const c = document.createElement('canvas');
    c.width = c.height = Math.ceil(s);
    const g = c.getContext('2d');
    const m = s / 2;
    const rg = g.createRadialGradient(m, m, 0, m, m, m);
    rg.addColorStop(0, 'rgba(255,255,255,1)');
    rg.addColorStop(0.08, 'rgba(255,255,255,0.75)');
    rg.addColorStop(0.3, 'rgba(255,255,255,0.1)');
    rg.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = rg;
    g.fillRect(0, 0, s, s);
    g.globalCompositeOperation = 'lighter';
    for (const hz of [true, false]) {
        const lg = hz ? g.createLinearGradient(0, m, s, m) : g.createLinearGradient(m, 0, m, s);
        lg.addColorStop(0, 'rgba(255,255,255,0)');
        lg.addColorStop(0.5, 'rgba(255,255,255,0.5)');
        lg.addColorStop(1, 'rgba(255,255,255,0)');
        g.fillStyle = lg;
        if (hz)
            g.fillRect(0, m - 0.5, s, 1);
        else
            g.fillRect(m - 0.5, 0, 1, s);
    }
    return c;
}
function tintSprite(src, rgb) {
    const c = document.createElement('canvas');
    c.width = src.width;
    c.height = src.height;
    const g = c.getContext('2d');
    g.drawImage(src, 0, 0);
    g.globalCompositeOperation = 'source-atop';
    g.fillStyle = `rgba(${rgb[0]},${rgb[1]},${rgb[2]},0.55)`;
    g.fillRect(0, 0, c.width, c.height);
    return c;
}
