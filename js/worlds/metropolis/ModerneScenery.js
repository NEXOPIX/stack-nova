/**
 * Ville moderne · the painted decor (0.24.6), drawn behind the tower during the climb.
 *
 * Six layers cut from the reference art (art/moderne, tools/art/moderne_layers.py): the sunset sky with its sun,
 * volumetric clouds and thin clouds (repeated upward without end), the far skyline with its mountains, the near
 * skyline and the rooftop terraces in front. The city is seen from above, as before: the far skyline at the
 * horizon behind the plaza, rows of buildings receding in the haze, the near skyline below the street, the
 * terraces at the bottom of the screen. Climbing (0.24.7) leaves the city: it is finite and stays below, a layer of
 * clouds forms under the horizon, then the horizon itself sinks under the clouds: high up, only the sky, its
 * clouds (endless), the birds, the planes and the stars. Night: the painted sunset fades away, the stars come.
 * Every layer is drawn at one scale (1 px of the art = 1/1400 of the screen height: never enlarged on a phone or a
 * computer, ×1.1 at most on an iPad), never stretched, repeated sideways with its two tiles A and B in an irregular
 * order (A A B A B B …: both start and end on the same joint, so any order joins without a seam), and continued
 * below with its own colour sinking into the haze. The sun is painted once (the copies beside it have none).
 * Until every image is loaded (or if one fails), MetroBackdrop keeps drawing its procedural decor.
 */
const BASE = 'decor/moderne';
const FILES = [
    'ciel-a', 'ciel-sans-soleil-a', 'ciel-sans-soleil-b', 'nuages-volume-a', 'nuages-volume-b', 'nuages-fins-a', 'nuages-fins-b',
    'skyline-lointaine-a', 'skyline-lointaine-b', 'skyline-milieu-a', 'skyline-milieu-b', 'skyline-proche-a', 'skyline-proche-b', 'premier-plan-a', 'premier-plan-b',
];
/** screen height in art pixels: the scale of every layer */
const SCENE = 1400;
/**
 * parallax: share of the camera climb each layer moves by. The city is finite and stays below: its rows of
 * buildings (the far ones slower), the near skyline and the terraces all leave the screen as we climb, never
 * repeated. The horizon (painted sunset and far skyline) first stays near eye level, then sinks under the clouds:
 * see sink(). The clouds above repeat without end.
 */
const SPEED = { cloudsBig: 0.14, cloudsThin: 0.1, near: 0.62, front: 1 };
/**
 * the horizon's speed: 6 % at first, then from 0.7 to 1.6 screen heights up it speeds up to 70 % and sinks under
 * the clouds: below the screen before 2 screen heights up
 */
const HZ = { v0: 0.06, v1: 0.7, a0: 0.7, a1: 1.6 };
/** the rows of buildings in the haze: how many, and their speeds (the farthest, at the top, the slowest) */
const CITY_ROWS = 6, ROW_SPEED0 = 0.4, ROW_SPEED_STEP = 0.04;
/** the cloud layer that forms under the horizon while we climb (fully there from 1.1 screen heights up) */
const LOW_CLOUDS = { from: 0.25, to: 1.1, speed: 0.2 };
/**
 * at the ground, as a share of the screen height: bottom of the sky, of the far skyline; top of the middle row
 * (the near buildings veiled by the haze, between the horizon and the street) and of the near skyline (below the
 * street, its foot behind the terraces' railing)
 */
const SKY_BOTTOM = 0.44, FAR_BOTTOM = 0.5, MID_TOP = 0.52, NEAR_TOP = 0.75;
/** where the painted sun sits in ciel-a (art px) and where it goes on the screen (share of the width) */
const SUN = [324, 324], SUN_AT = 0.72;
/** antenna and roof tips (art px) of each skyline tile, for the blinking aviation lights */
const TIPS = {
    'skyline-lointaine-a': [[549, 66], [609, 18], [695, 77], [782, 69]],
    'skyline-lointaine-b': [[124, 66], [184, 18], [270, 77], [357, 69]],
    'skyline-proche-a': [[288, 90], [348, 11], [523, 85], [682, 44], [742, 58]],
    'skyline-proche-b': [[158, 44], [218, 60], [411, 104], [654, 90], [714, 11]],
};
const SKY_EDGE = [112, 76, 160]; // just above the painted band
const SKY_HIGH = [34, 36, 104]; // higher up
const SKY_NIGHT = [6, 9, 28];
const GROUND = { sky: [234, 119, 123], far: [179, 159, 217] };
const HAZE = [150, 126, 200], HAZE_DEEP = [62, 52, 104];
/** high up, the haze under the horizon takes the colours of the sea of clouds */
const SEA = [178, 162, 214], SEA_DEEP = [104, 96, 160];
const smooth = (a, b, x) => { const k = Math.min(1, Math.max(0, (x - a) / (b - a))); return k * k * (3 - 2 * k); };
const rgb = (c) => `rgb(${c[0]},${c[1]},${c[2]})`;
const mix = (a, b, k) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k].map(Math.round);
/** irregular but fixed A/B order of the tiles of one layer (k: tile index, any integer) */
const pick = (k, seed) => {
    const x = Math.sin((k + seed * 31.7) * 12.9898) * 43758.5453;
    return (x - Math.floor(x) < 0.5 ? 0 : 1);
};
export class ModerneScenery {
    constructor() {
        this.img = new Map();
        this.loaded = 0;
        this.failed = false;
        this.started = false;
        this.w = 1;
        this.h = 1;
        this.q = 2;
    }
    load() {
        if (this.started || typeof Image === 'undefined')
            return;
        this.started = true;
        for (const n of FILES) {
            const im = new Image();
            im.decoding = 'async';
            im.onload = () => { this.loaded++; };
            im.onerror = () => { this.failed = true; };
            im.src = `${BASE}/${n}.webp`;
            this.img.set(n, im);
        }
    }
    get ready() { return !this.failed && this.loaded === FILES.length; }
    resize(w, h, q) {
        this.w = w;
        this.h = h;
        this.q = q;
        this.load();
    }
    /**
     * The whole painted decor for a camera altPx px above the ground; night: 0 at golden hour, 1 above the clouds.
     * The hooks draw the animated parts at their depth.
     */
    draw(ctx, altPx, night, t, hooks) {
        const { w, h } = this;
        const s = h / SCENE;
        const I = (n) => this.img.get(n);
        // ---- the sky: gradient going on upward (darker and darker, then night), the painted band, clouds above it
        const sink = this.sink(altPx);
        const up = smooth(h * 0.5, h * 1.6, altPx); // 0 in the city .. 1 among the clouds
        const haze = mix(HAZE, SEA, up), hazeDeep = mix(HAZE_DEEP, SEA_DEEP, up);
        const sky = I('ciel-a');
        const sw = sky.naturalWidth * s, sh = sky.naturalHeight * s;
        const skyBottom = h * SKY_BOTTOM + sink;
        const skyTop = skyBottom - sh;
        const g = ctx.createLinearGradient(0, skyTop - h * 2.2, 0, skyTop + sh * 0.5);
        g.addColorStop(0, rgb(mix(mix(SKY_HIGH, SKY_NIGHT, 0.6), SKY_NIGHT, night)));
        g.addColorStop(0.55, rgb(mix(SKY_HIGH, SKY_NIGHT, night)));
        g.addColorStop(1, rgb(mix(SKY_EDGE, SKY_NIGHT, night * 0.85)));
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, w, h); // the whole screen: the sky goes on wherever nothing is painted
        if (skyTop < h && skyBottom > 0 && night < 0.99) {
            ctx.globalAlpha = 1 - night * 0.92; // the sunset goes away with the day
            const x0 = w * SUN_AT - SUN[0] * s;
            for (let k = -Math.ceil(x0 / sw) - 1; x0 + k * sw < w; k++) {
                if (x0 + (k + 1) * sw <= 0)
                    continue;
                const im = k === 0 ? sky : I(pick(k, 1) ? 'ciel-sans-soleil-b' : 'ciel-sans-soleil-a');
                ctx.drawImage(im, x0 + k * sw, skyTop, sw + 0.5, sh);
            }
            ctx.globalAlpha = 1;
        }
        // the sun's glow (alive: it breathes a little), only at golden hour
        if (night < 0.98 && this.q > 0) {
            const sx = w * SUN_AT, sy = skyTop + SUN[1] * s;
            if (sy > -h * 0.2 && sy < h * 1.2) {
                const R = 120 * s * (1 + 0.04 * Math.sin(t * 0.7));
                const sg = ctx.createRadialGradient(sx, sy, 0, sx, sy, R);
                sg.addColorStop(0, `rgba(255,236,190,${(0.35 * (1 - night)).toFixed(3)})`);
                sg.addColorStop(1, 'rgba(255,180,120,0)');
                ctx.fillStyle = sg;
                ctx.fillRect(sx - R, sy - R, R * 2, R * 2);
            }
        }
        // cloud strips higher and higher up, without end: volumetric and thin ones, each series at its own speed and
        // spacing, every strip shifted sideways and drifting slowly; thinner towards night
        this.strips(ctx, 'nuages-volume', SPEED.cloudsBig, 1.9, h * 0.06, s, altPx, night, t, 0);
        this.strips(ctx, 'nuages-fins', SPEED.cloudsThin, 2.6, h * 0.02, s, altPx, night, t, 1);
        // night falls on the sky and its clouds (the stars are drawn over it, by the hook)
        if (night > 0.01) {
            ctx.fillStyle = `rgba(6,9,28,${(night * 0.62).toFixed(3)})`;
            ctx.fillRect(0, 0, w, h);
        }
        this.fill(ctx, skyBottom - 14 * s, GROUND.sky, haze, hazeDeep, night);
        hooks.afterSky();
        // ---- the far skyline (mountains, the city on the horizon), behind the plaza
        const far = I('skyline-lointaine-a');
        const fh = far.naturalHeight * s;
        const farBottom = h * FAR_BOTTOM + sink;
        this.row(ctx, 'skyline-lointaine', farBottom - fh, s, w * 0.13, 5, t);
        this.fill(ctx, farBottom - 18 * s, GROUND.far, haze, hazeDeep, night);
        hooks.afterFar();
        // ---- the city between the horizon and the street, in the haze: a fixed number of rows of buildings receding
        // (each shifted sideways, its foot dissolved into the haze), the farthest moving the slowest. They are placed
        // once, at the ground, and leave the screen as we climb: never generated again
        const midTop = h * MID_TOP;
        const mh = I('skyline-milieu-a').naturalHeight * s;
        const step = mh * 0.5;
        for (let j = 0; j < CITY_ROWS; j++) {
            const y = midTop + j * step + altPx * (ROW_SPEED0 + j * ROW_SPEED_STEP);
            if (y > h || y + mh < 0)
                continue;
            this.row(ctx, 'skyline-milieu', y, s, w * 0.37 + ((j * 0.37) % 1 + 1) * 0.5 * mh * 3.2, 13 - j * 5, t);
        }
        // ---- a layer of clouds forms under the horizon while we climb, over the city receding below
        this.lowClouds(ctx, farBottom, s, altPx, night, t);
        // ---- the near skyline, below the street
        const nearTop = h * NEAR_TOP + altPx * SPEED.near;
        this.row(ctx, 'skyline-proche', nearTop, s, -w * 0.21, 7, t);
        // ---- the rooftop terraces in front, at the bottom of the screen
        const fr = I('premier-plan-a');
        const frh = fr.naturalHeight * s;
        this.row(ctx, 'premier-plan', h + altPx * SPEED.front - frh, s, w * 0.5 - 482 * s * 0.5, 11, t);
        // night falls on the city too (from the horizon down: the stars above stay bright)
        if (night > 0.01) {
            const top = farBottom - fh;
            if (top < h) {
                // it comes in progressively over the skyline's height (no edge across the sky)
                const a = (night * 0.55).toFixed(3);
                const tg = ctx.createLinearGradient(0, top, 0, top + fh * 0.7);
                tg.addColorStop(0, 'rgba(10,10,34,0)');
                tg.addColorStop(1, `rgba(10,10,34,${a})`);
                ctx.fillStyle = tg;
                ctx.fillRect(0, Math.max(0, top), w, h - Math.max(0, top));
            }
        }
    }
    /** how far the horizon (painted sunset, far skyline) has gone down for a camera altPx px up */
    sink(altPx) {
        const { h } = this;
        const a0 = HZ.a0 * h, a1 = HZ.a1 * h, dv = HZ.v1 - HZ.v0;
        let d = HZ.v0 * altPx;
        if (altPx > a0)
            d += altPx < a1 ? dv * (altPx - a0) ** 2 / (2 * (a1 - a0)) : dv * ((a1 - a0) / 2 + (altPx - a1));
        return d;
    }
    /**
     * one series of cloud strips above the horizon, without end upward: strip n (1, 2, 3 …) sits n spacings above
     * the painted sky's top at the ground and moves at its own speed
     */
    strips(ctx, pre, sp, gap, lift, s, altPx, night, t, seed) {
        const { w, h } = this;
        const a = this.img.get(`${pre}-a`);
        const iw = a.naturalWidth * s, ih = a.naturalHeight * s;
        const spacing = ih * gap;
        const base = h * SKY_BOTTOM - this.img.get('ciel-a').naturalHeight * s - lift + altPx * sp; // strip 0
        const nLo = Math.max(1, Math.ceil((base - h) / spacing));
        const nHi = Math.floor((base + ih) / spacing);
        const fade = (1 - night * 0.55) * (this.q === 0 ? 0.85 : 1);
        if (fade <= 0.01)
            return;
        ctx.globalAlpha = fade;
        for (let n = nLo; n <= nHi; n++) {
            const y = base - n * spacing;
            const dir = (n + seed) % 3 === 1 ? -1 : 1;
            const drift = (((t * (seed ? 3.4 : 2.2) * dir + ((n * 0.37 + seed * 0.21) % 1) * iw) % iw) + iw) % iw;
            for (let k = -1, x = drift - iw; x < w; k++, x += iw) {
                if (x + iw <= 0)
                    continue;
                ctx.drawImage(this.img.get(`${pre}-${pick(k + n * 7, n + seed * 11) ? 'b' : 'a'}`), x, y, iw + 0.5, ih);
            }
        }
        ctx.globalAlpha = 1;
    }
    /**
     * the cloud layer under the horizon: rows of clouds, hanging from the horizon down, drifting down as we rise; they
     * appear as we climb (none at the ground) and thin out near the horizon (no row pops in)
     */
    lowClouds(ctx, horizon, s, altPx, night, t) {
        const { w, h } = this;
        const k = smooth(LOW_CLOUDS.from * h, LOW_CLOUDS.to * h, altPx) * (1 - night * 0.45);
        if (k <= 0.01 || horizon > h)
            return;
        const ih = this.img.get('nuages-volume-a').naturalHeight * s;
        const spacing = ih * 0.55;
        const off = (altPx * LOW_CLOUDS.speed) % spacing;
        for (let i = 0;; i++) {
            const y = horizon - ih * 0.6 + off + (i - 1) * spacing;
            if (y > h)
                break;
            const near = smooth(horizon - ih * 0.4, horizon + spacing * 1.5, y + ih * 0.5); // thin near the horizon
            const a = k * near;
            if (a <= 0.01 || y + ih < 0)
                continue;
            ctx.globalAlpha = a;
            const row = i - Math.floor((altPx * LOW_CLOUDS.speed) / spacing);
            const pre = row % 2 ? 'nuages-fins' : 'nuages-volume';
            const im = this.img.get(`${pre}-a`);
            const rw = im.naturalWidth * s, rh = im.naturalHeight * s;
            const drift = ((((row * 0.41) % 1) * rw + t * 1.6 * (row % 3 === 1 ? -1 : 1)) % rw + rw) % rw;
            for (let kk = -1, x = drift - rw; x < w; kk++, x += rw) {
                if (x + rw <= 0)
                    continue;
                ctx.drawImage(this.img.get(`${pre}-${pick(kk + row * 5, row + 17) ? 'b' : 'a'}`), x, y, rw + 0.5, rh);
            }
        }
        ctx.globalAlpha = 1;
    }
    /** a skyline / terrace layer: its A and B tiles in irregular order across the screen, the aviation lights */
    row(ctx, pre, y, s, x0, seed, t) {
        const a = this.img.get(`${pre}-a`);
        const iw = a.naturalWidth * s, ih = a.naturalHeight * s;
        if (y > this.h || y + ih < 0)
            return;
        const first = -Math.ceil(x0 / iw) - 1;
        for (let k = first, x = x0 + first * iw; x < this.w; k++, x += iw) {
            if (x + iw <= 0)
                continue;
            const name = `${pre}-${pick(k, seed) ? 'b' : 'a'}`;
            ctx.drawImage(this.img.get(name), x, y, iw + 0.5, ih);
            const tips = TIPS[name];
            if (tips && this.q > 0) {
                for (let i = 0; i < tips.length; i++) {
                    const [tx, ty] = tips[i];
                    if (Math.sin(t * 2 + i * 1.7 + k * 0.9) < 0.55)
                        continue;
                    const px = x + tx * s, py = y + ty * s - 1.2;
                    ctx.fillStyle = pre === 'skyline-proche' ? '#ff3a3a' : 'rgba(255,90,90,0.75)';
                    ctx.fillRect(px - 0.9, py - 0.9, 1.8, 1.8);
                }
            }
        }
    }
    /** under a layer: its last colour sinking into the haze, then deeper (no flat band, no straight cut) */
    fill(ctx, y, ground, near, deep, dark) {
        const { w, h } = this;
        if (y >= h)
            return;
        const y0 = Math.max(0, y);
        const span = h * 1.4;
        const g = ctx.createLinearGradient(0, y, 0, y + span);
        const n = (c) => rgb(mix(c, SKY_NIGHT, dark * 0.6));
        g.addColorStop(0, n(ground));
        g.addColorStop(0.06, n(near));
        g.addColorStop(0.25, n(near));
        g.addColorStop(1, n(deep));
        ctx.fillStyle = g;
        ctx.fillRect(0, y0, w, h - y0);
    }
}
