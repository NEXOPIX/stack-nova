import { smoothstep } from '../../render/noise.js';
import { PR_P, PR_SEA, PR_V } from './prehistoireData.js';
const BASE = 'decor/prehistoire';
const PER_FORMAT = ['ciel', 'soleil', 'montagnes', 'volcan', 'falaises', 'jungle', 'prairie', 'avant', 'lianes-g', 'lianes-d', 'nuages', 'lave', 'cascades'];
const SHARED = ['canopee', 'pteros', 'mer-nuages'];
/** the far block (mountains, volcano, cliffs and the forest at their feet) moves as one */
const FAR = { v0: 0.28, v1: 0.85, a0: 1.1, a1: 1.9 };
const JUNGLE = { v0: 0.95, v1: 0.95, a0: 9, a1: 10 };
const SKY_V = 0.06, SUN_V = 0.1;
/** the canopy rows of the valley floor: how many, their speeds and sizes (share of the painting's scale) */
const ROWS = 16, ROW_V0 = 0.32, ROW_V1 = 0.92, ROW_S0 = 0.5, ROW_S1 = 1.0, ROW_STEP = 9;
/** sideways, each layer follows the camera by its own share (the meadow and the tower: all of it) */
const HV = { sky: 0.06, sun: 0.1, clouds: 0.18, far: 0.28, jungle: 0.95 };
/** the sea of clouds: its surface rises from below the screen (0.35 screen heights up) to 62 % of the screen (1.6) */
export const SEA = { a0: 0.35, a1: 1.6, y0: 1.12, y1: 0.62 };
export function sink(s, alt, h) {
    const a0 = s.a0 * h, a1 = s.a1 * h;
    if (alt <= a0)
        return s.v0 * alt;
    if (alt <= a1) {
        const t = alt - a0;
        return s.v0 * a0 + s.v0 * t + (s.v1 - s.v0) * t * t / (2 * (a1 - a0));
    }
    return s.v0 * a0 + (s.v0 + s.v1) / 2 * (a1 - a0) + s.v1 * (alt - a1);
}
const css = (c, a = 1) => `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${+a.toFixed(3)})`;
export class PrehistoireScenery {
    constructor() {
        this.img = new Map();
        this.loaded = new Set();
        this.failed = new Set();
        this.started = new Set();
        this.w = 1;
        this.h = 1;
        this.q = 2;
        this.fmt = 'v';
        this.hazed = [];
        /** work done once every image is there, before the decor is shown (decoding, textures): never during play */
        this.prepTasks = [];
        this.prepared = false;
        this.preparing = false;
        /** the sky painted once at the screen's size (plus a margin), moved by whole device pixels */
        this.skyCache = null;
        /** the base width of the tower (world units), as the ground is drawn with it */
        this.bw = 10000;
    }
    static formatOf(w, h) { return w >= h ? 'p' : 'v'; }
    /**
     * whether the game's animated layer (the tower and the ground, drawn at the full frame rate) covers the whole
     * width of the screen (Game.resize: a column around the tower, the whole width in portrait). When it does not,
     * the meadow, the front, the lianas and the pterosaurs are also drawn on the decor layer, across the whole width.
     */
    get fullColumn() {
        const T = PrehistoireScenery.towerPx(this.w, this.h);
        return Math.min(this.w, Math.max(this.h * 0.95, T * 3.2)) >= this.w - 0.5;
    }
    static data(f) { return f === 'v' ? PR_V : PR_P; }
    /** the width of the tower's base on the screen while playing (Game: layoutScale × base width) */
    static towerPx(w, h) { return Math.min(w * 0.5, h * 0.34); }
    resize(w, h, q) {
        this.w = w;
        this.h = h;
        this.q = q;
        this.fmt = PrehistoireScenery.formatOf(w, h);
        this.load(this.fmt);
    }
    load(f) {
        if (typeof Image === 'undefined')
            return;
        const names = [...PER_FORMAT.map((n) => `${f}-${n}`), ...SHARED];
        for (const n of names) {
            if (this.started.has(n))
                continue;
            this.started.add(n);
            const im = new Image();
            im.decoding = 'async';
            im.onload = () => {
                if (im.naturalWidth <= 0) {
                    this.failed.add(n);
                    return;
                }
                // decoded before it is first drawn (no decoding hitch during play)
                const done = () => { this.loaded.add(n); };
                if (typeof im.decode === 'function')
                    im.decode().then(done, done);
                else
                    done();
            };
            im.onerror = () => { this.failed.add(n); };
            im.src = `${BASE}/${n}.webp`;
            this.img.set(n, im);
        }
    }
    get ready() {
        const f = this.fmt;
        for (const n of PER_FORMAT)
            if (!this.loaded.has(`${f}-${n}`))
                return false;
        for (const n of SHARED)
            if (!this.loaded.has(n))
                return false;
        if (!this.prepared)
            this.prepare();
        return this.prepared;
    }
    /** each image drawn once off screen (its pixels made ready before the first frame of the decor) */
    touchImages() {
        if (typeof document === 'undefined')
            return;
        const c = document.createElement('canvas');
        c.width = 2;
        c.height = 2;
        const g = c.getContext('2d');
        if (!g)
            return;
        for (const im of this.img.values())
            if (im.naturalWidth > 0)
                g.drawImage(im, 0, 0, 2, 2);
        g.getImageData(0, 0, 1, 1);
    }
    /** a task to run once the images are there, before the decor is shown (textures made once) */
    onPrepare(task) { this.prepTasks.push(task); }
    /** the hazed canopy and the registered tasks, one per tick (never one long frame), then the decor shows */
    prepare() {
        if (this.preparing)
            return;
        this.preparing = true;
        const tasks = [() => { this.buildHazed(); }, () => { this.touchImages(); }, ...this.prepTasks];
        const next = () => {
            const t = tasks.shift();
            if (!t) {
                this.prepared = true;
                return;
            }
            t();
            setTimeout(next, 0);
        };
        setTimeout(next, 0);
    }
    get(name) {
        return this.img.get(SHARED.includes(name) ? name : `${this.fmt}-${name}`);
    }
    /** the scale of the painting: it covers the screen's width with a margin of 20 % of the tower on both sides */
    scale() {
        const d = PrehistoireScenery.data(this.fmt);
        const T = PrehistoireScenery.towerPx(this.w, this.h);
        return (this.w + 2 * 0.2 * T) / d.w;
    }
    frame(view, t) {
        const p = view.proj;
        const d = PrehistoireScenery.data(this.fmt);
        const altPx = Math.max(0, view.altitude * p.s0);
        return {
            fmt: this.fmt, d, S: this.scale(), w: this.w, h: this.h,
            shift: -p.camX * p.s0, cx: p.cx, ty0: p.sy(0, 0) - altPx, altPx, t,
        };
    }
    /** screen x of the painting's column C for a layer following the camera by hv */
    static X(f, C, hv) {
        const S = f.S, d = f.d;
        const half = (d.w * S - f.w) / 2;
        const sh = Math.max(-half + 1, Math.min(half - 1, f.shift * hv));
        return f.cx + sh + (C - d.tower[0]) * S;
    }
    /** screen y of the painting's row R for a layer that went down by `down` px */
    static Y(f, R, down) {
        return f.ty0 + down + (R - f.d.tower[1]) * f.S;
    }
    /** a layer of the painting: [image, its rect in the painting], its descent, its sideways share */
    layer(ctx, f, name, down, hv) {
        const L = f.d.layers[name];
        const im = this.get(name);
        const x = PrehistoireScenery.X(f, L.x, hv), y = PrehistoireScenery.Y(f, L.y, down);
        const w = L.w * f.S, h = L.h * f.S;
        const bot = Math.min(f.h, this.seaCover(f));
        if (y >= bot || y + h < 0 || x > f.w || x + w < 0)
            return;
        if (y + h <= bot) {
            ctx.drawImage(im, x, y, w, h);
            return;
        }
        // what the sea of clouds' opaque body covers is not drawn
        const sh = ((bot - y) / h) * im.naturalHeight;
        ctx.drawImage(im, 0, 0, im.naturalWidth, sh, x, y, w, bot - y);
    }
    /** from this screen row down, the sea of clouds' body (drawn after the landscape) is opaque */
    seaCover(f) {
        const top = this.seaTop(f);
        if (top >= f.h + 4)
            return Infinity;
        return top + f.h * 0.03 + 2;
    }
    /* ---------------------------------------------------------------- the sky */
    drawSky(ctx, f, dusk) {
        const { w, h } = f;
        const down = f.altPx * SKY_V;
        const x = PrehistoireScenery.X(f, 0, HV.sky), y = PrehistoireScenery.Y(f, 0, down);
        const tr = typeof ctx.getTransform === 'function' ? ctx.getTransform() : null;
        if (!tr || typeof document === 'undefined' || tr.b !== 0 || tr.c !== 0 || Math.abs(tr.a - tr.d) > 1e-9) {
            this.paintSky(ctx, f, x, y, 0);
        }
        else {
            // painted once into a canvas of the screen's size plus a margin; while the sky moves less than the margin,
            // the same picture is moved by whole device pixels (the sky is a smooth gradient: no visible difference)
            const dpr = tr.a, M = 48;
            let k = this.skyCache;
            if (!k || k.w !== w || k.h !== h || k.dpr !== dpr || k.S !== f.S || k.fmt !== f.fmt
                || Math.abs((x - k.x) * dpr) > M - 2 || Math.abs((y - k.y) * dpr) > M - 2) {
                const c = k && k.w === w && k.h === h && k.dpr === dpr ? k.c : document.createElement('canvas');
                c.width = Math.ceil(w * dpr) + 2 * M;
                c.height = Math.ceil(h * dpr) + 2 * M;
                const g = c.getContext('2d');
                g.setTransform(dpr, 0, 0, dpr, M, M);
                this.paintSky(g, f, x, y, M / dpr);
                k = this.skyCache = { c, x, y, w, h, dpr, S: f.S, fmt: f.fmt };
            }
            const dx = Math.round((x - k.x) * dpr), dy = Math.round((y - k.y) * dpr);
            ctx.save();
            ctx.setTransform(1, 0, 0, 1, tr.e, tr.f);
            ctx.drawImage(k.c, dx - M, dy - M);
            ctx.restore();
        }
        if (dusk > 0.001) {
            const g = ctx.createLinearGradient(0, 0, 0, h);
            g.addColorStop(0, css([26, 18, 56], dusk));
            g.addColorStop(0.45, css([88, 50, 110], dusk));
            g.addColorStop(0.85, css([210, 110, 100], dusk));
            g.addColorStop(1, css([250, 170, 110], dusk));
            ctx.fillStyle = g;
            ctx.fillRect(0, 0, w, h);
        }
    }
    /** the painted sky at (x, y), covering the screen and a margin m around it */
    paintSky(ctx, f, x, y, m) {
        const { d, S, w, h } = f;
        const sk = d.sky;
        const im = this.get('ciel');
        const iw = d.w * S, ih = d.h * S;
        // above the painting: its top colour deepening into the zenith
        if (y > -m) {
            const g = ctx.createLinearGradient(0, y - h * 0.9, 0, y);
            g.addColorStop(0, css(sk.zenith));
            g.addColorStop(1, css(sk.top));
            ctx.fillStyle = g;
            ctx.fillRect(-m, -m, w + 2 * m, y + 1 + m);
        }
        if (y < h + m)
            ctx.drawImage(im, x, y, iw, ih);
        if (y + ih < h + m) {
            ctx.fillStyle = css(sk.horizon);
            ctx.fillRect(-m, y + ih - 1, w + 2 * m, h + m - y - ih + 1);
        }
    }
    /** the sun as painted (its glow's opacity measured against the sky), at its own depth */
    drawSun(ctx, f, dusk) {
        const { d, S } = f;
        const [bx, by, bw, bh] = d.sun.box;
        const x = PrehistoireScenery.X(f, bx, HV.sun), y = PrehistoireScenery.Y(f, by, f.altPx * SUN_V);
        if (y > f.h)
            return;
        ctx.globalAlpha = 1 - dusk * 0.6;
        ctx.drawImage(this.get('soleil'), x, y, bw * S, bh * S);
        ctx.globalAlpha = 1;
    }
    /** the free clouds of the painting, each at its own depth, drifting very slowly sideways */
    drawClouds(ctx, f, dusk) {
        const { d, S } = f;
        const at = this.get('nuages');
        const span = d.w + 400;
        ctx.globalAlpha = 1 - dusk * 0.35;
        d.clouds.forEach((c, i) => {
            const v = 0.15 + 0.06 * (((i * 7) % 10) / 10);
            const drift = (i % 2 ? 1 : -1) * (0.35 + 0.25 * (((i * 13) % 7) / 7)) * f.t;
            let C = c.x + drift + 200;
            C = ((C % span) + span) % span - 200;
            const x = PrehistoireScenery.X(f, C, HV.clouds), y = PrehistoireScenery.Y(f, c.y, f.altPx * v);
            const w = c.w * S, h = c.h * S;
            if (y > f.h || y + h < 0 || x > f.w || x + w < 0)
                return;
            ctx.drawImage(at, c.ax, c.ay, c.w, c.h, x, y, w, h);
        });
        ctx.globalAlpha = 1;
    }
    /* ---------------------------------------------------------------- the landscape */
    farDown(f) { return sink(FAR, f.altPx, f.h); }
    cliffsDown(f) { return sink(FAR, f.altPx, f.h); }
    drawMountains(ctx, f) { this.layer(ctx, f, 'montagnes', this.farDown(f), HV.far); }
    drawVolcano(ctx, f) { this.layer(ctx, f, 'volcan', this.farDown(f), HV.far); }
    drawCliffs(ctx, f) { this.layer(ctx, f, 'falaises', this.cliffsDown(f), HV.far); }
    drawJungle(ctx, f) { this.layer(ctx, f, 'jungle', sink(JUNGLE, f.altPx, f.h), HV.jungle); }
    /**
     * the canopy of the valley floor: rows of the painting's own trees between the cliffs and the near jungle,
     * smaller and hazier with distance; at the ground they are hidden behind the near jungle and the meadow, the
     * climb reveals them (the near layers go down faster)
     */
    drawCanopy(ctx, f) {
        const { d, S } = f;
        const cw = d.canopy.w, ch = d.canopy.h;
        // the first row's tree tops just below the lowest top of the near jungle (all hidden at the ground)
        const R0 = d.treeline + 6;
        const n = this.q === 0 ? 6 : this.q === 1 ? 11 : ROWS;
        // rows entirely behind the near jungle (opaque from its tree line down to its fading end) are not drawn
        const jd = sink(JUNGLE, f.altPx, f.h), J = d.layers.jungle;
        const coverTop = PrehistoireScenery.Y(f, d.treeline, jd), coverBot = PrehistoireScenery.Y(f, J.y + J.h - 140, jd);
        for (let j = 0; j < n; j++) {
            const k = j / (n - 1);
            const v = ROW_V0 + (ROW_V1 - ROW_V0) * k;
            const s = S * (ROW_S0 + (ROW_S1 - ROW_S0) * k);
            const down = sink({ v0: v, v1: Math.max(v, 0.88), a0: 1.1, a1: 1.9 }, f.altPx, f.h);
            const top = PrehistoireScenery.Y(f, R0 + j * ROW_STEP, down);
            if (top > f.h || top >= this.seaCover(f))
                continue;
            const tw = cw * s, th = ch * s;
            if (top >= coverTop && top + th <= coverBot)
                continue;
            // each row shifted sideways (never the same trees above each other), veiled by the haze of its distance
            const off = ((j * 0.37 + 0.13) % 1) * tw;
            const x0 = PrehistoireScenery.X(f, d.tower[0], HV.far + (HV.jungle - HV.far) * k) - f.w / 2 - off - tw;
            const im = this.canopy(f, 1 - k);
            for (let x = x0; x < f.w + tw; x += tw - 1) {
                if (x + tw < 0)
                    continue;
                ctx.drawImage(im, x, top, tw, th);
            }
        }
    }
    /** the canopy strip veiled by the valley's haze: four levels, made once */
    canopy(f, far) {
        const im = this.get('canopee');
        this.buildHazed(f.d.fog);
        const lvl = Math.round(far * 3);
        return lvl <= 0 ? im : this.hazed[Math.min(3, lvl) - 1];
    }
    buildHazed(fog = PrehistoireScenery.data(this.fmt).fog) {
        if (typeof document === 'undefined')
            return;
        const im = this.get('canopee');
        if (this.hazed.length === 0) {
            for (let i = 1; i <= 3; i++) {
                const c = document.createElement('canvas');
                c.width = im.naturalWidth;
                c.height = im.naturalHeight;
                const g = c.getContext('2d');
                g.drawImage(im, 0, 0);
                g.globalCompositeOperation = 'source-atop';
                g.fillStyle = css(fog, 0.1 * i);
                g.fillRect(0, 0, c.width, c.height);
                this.hazed.push(c);
            }
        }
    }
    /* ---------------------------------------------------------------- the sea of clouds */
    seaTop(f) {
        // rising at once (eased in over its first tenth), slowing down as it reaches its height
        const u = Math.min(1, Math.max(0, (f.altPx - SEA.a0 * f.h) / ((SEA.a1 - SEA.a0) * f.h)));
        const t = (1 - (1 - u) * (1 - u)) * smoothstep(0, 0.12, u);
        return f.h * (SEA.y0 + (SEA.y1 - SEA.y0) * t);
    }
    /**
     * the sea of clouds: rows of the painting's biggest clouds along its surface (puffs, never a straight line),
     * its body below them lit pale near the top, deepening below; tinted by the dusk higher up
     */
    drawSea(ctx, f, dusk) {
        const top = this.seaTop(f);
        if (top >= f.h + 4)
            return;
        const { S, w, h } = f;
        const at = this.get('mer-nuages');
        const big = PR_SEA;
        const rows = [
            { dy: -0.035, sc: 1.3, haze: 0.35, speed: 2.5 },
            { dy: 0.0, sc: 1.7, haze: 0.15, speed: 4 },
            { dy: 0.05, sc: 2.2, haze: 0, speed: 6 },
        ];
        // the body under the puffs
        const b0 = top + h * 0.03;
        const g = ctx.createLinearGradient(0, b0, 0, h);
        g.addColorStop(0, css([236, 242, 252]));
        g.addColorStop(0.5, css([205, 218, 240]));
        g.addColorStop(1, css([176, 186, 222]));
        ctx.fillStyle = g;
        ctx.fillRect(0, b0, w, h - b0 + 1);
        rows.forEach((r, ri) => {
            const y = top + h * r.dy;
            let x = -((f.t * r.speed + ri * 173) % 600) * S - 300 * S;
            let i = ri * 2;
            while (x < w) {
                const c = big[i % big.length];
                const cw = c.w * S * r.sc, ch = c.h * S * r.sc;
                const jitter = (((i * 37) % 11) / 11 - 0.5) * h * 0.02;
                ctx.drawImage(at, c.ax, c.ay, c.w, c.h, x, y - ch * 0.55 + jitter, cw, ch);
                x += cw * 0.62;
                i++;
            }
            if (r.haze > 0) {
                const hg = ctx.createLinearGradient(0, y - h * 0.08, 0, y + h * 0.06);
                hg.addColorStop(0, css([230, 238, 250], 0));
                hg.addColorStop(0.5, css([230, 238, 250], r.haze));
                hg.addColorStop(1, css([230, 238, 250], 0));
                ctx.fillStyle = hg;
                ctx.fillRect(0, y - h * 0.08, w, h * 0.14);
            }
        });
        if (dusk > 0.001) {
            // the sea takes the colours of the dusk (from a soft start above its puffs: no line)
            const y0 = top - h * 0.12;
            const dg = ctx.createLinearGradient(0, y0, 0, h);
            dg.addColorStop(0, css([250, 170, 120], 0));
            dg.addColorStop(0.15, css([250, 170, 120], dusk * 0.45));
            dg.addColorStop(0.5, css([176, 120, 160], dusk * 0.55));
            dg.addColorStop(1, css([90, 70, 110], dusk * 0.8));
            ctx.fillStyle = dg;
            ctx.fillRect(0, y0, w, h - y0 + 1);
        }
    }
    /** the far layers' haze: the valley turns to mist as the sea of clouds approaches (soft, from the bottom) */
    drawValleyMist(ctx, f) {
        const top = this.seaTop(f);
        const k = smoothstep(0.15 * f.h, 0.9 * f.h, f.altPx);
        if (k <= 0.001)
            return;
        const y0 = top - f.h * 0.45;
        if (y0 >= f.h)
            return;
        const g = ctx.createLinearGradient(0, y0, 0, top + f.h * 0.05);
        g.addColorStop(0, css(f.d.fog, 0));
        g.addColorStop(0.6, css(f.d.fog, 0.35 * k));
        g.addColorStop(1, css([228, 236, 248], 0.85 * k));
        ctx.fillStyle = g;
        // its lowest part is under the sea's opaque body (drawn next): only what is seen is filled
        const y1 = Math.min(top + f.h * 0.05, this.seaCover(f), f.h + 1);
        if (y1 > y0)
            ctx.fillRect(0, y0, f.w, y1 - y0);
    }
}
