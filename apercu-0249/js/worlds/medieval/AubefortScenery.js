/**
 * Médiéval · the painted decor of Aubefort (0.25.0), drawn behind the tower during the climb.
 *
 * Four layers recreated from the reference illustration (art/aubefort, tools/art/aubefort_layers.py), each with its own
 * parallax speed: the sunset sky (with cloud strips going on upward without end), the snowy range, the town itself
 * (castle, cathedral, fortified village: one centrepiece, never repeated) and the foreground meadow.
 * Every layer is scaled by one factor for the screen (never stretched), repeated sideways where it is seamless, and
 * continued below with its own ground colour sinking into the mist. Until the images are loaded (or if one fails),
 * CastleBackdrop keeps drawing its procedural decor.
 */
const BASE = 'decor/aubefort';
const FILES = ['ciel', 'ciel-sans-soleil', 'nuages-a', 'nuages-b', 'montagnes', 'collines', 'aubefort', 'aubefort-fondu', 'premier-a', 'premier-b'];
/** height of the reference scene (the four bands stacked), the unit of every position below */
const SCENE = 1672;
/** parallax: share of the camera climb each layer moves by */
const SPEED = { sky: 0.06, clouds: 0.14, mountains: 0.3, town: 0.62, front: 1 };
/**
 * Everything is placed from the far edge of the tower's courtyard, at 53 % of the screen height at the ground on
 * every screen: the range stands on it, the town sits behind the courtyard (its lower part hidden by it) with the
 * castle and the cathedral rising above, the sky starts just under the peaks, the meadow fills the bottom of the
 * screen in front of the moat.
 */
const HORIZON = 0.53;
const TOWN_HIDDEN = 0.45; // share of the town below the courtyard's far edge
const SKY_UNDER = 0.3; // share of the range's height the sky goes down behind it
/** the meadow: its grass starts just under the moat (about 14 % below the horizon) */
const FRONT_TOP = 0.14, FRONT_OPAQUE = 0.72, FRONT_MAX = 2.2;
const SKY_SCALE = 2.05; // the sky band is short: drawn larger (soft clouds, the enlargement does not show)
const MOUNT_SCALE = 1.55; // the far range, hazy
/** the town's focus (source px): between the castle and the cathedral, kept in view on narrow screens */
const TOWN_FOCUS = 600;
const SKY_TOP = [57, 66, 157];
const SKY_HIGH = [16, 16, 52];
const HAZE = [128, 104, 186];
const HAZE_DEEP = [58, 46, 112];
const GROUND = { sky: [248, 131, 110], mountains: [56, 68, 127], town: [89, 77, 94] };
/** the grass the town and the courtyard stand in (from the meadow's far rows), sinking into the valley mist */
const GRASS = [120, 132, 48];
const rgb = (c) => `rgb(${c[0]},${c[1]},${c[2]})`;
export class AubefortScenery {
    constructor() {
        this.img = new Map();
        this.loaded = 0;
        this.failed = false;
        this.started = false;
        this.w = 1;
        this.h = 1;
        this.q = 2;
    }
    /** starts loading the layers (once) */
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
    /** all the layers are there: the painted decor replaces the procedural one */
    get ready() { return !this.failed && this.loaded === FILES.length; }
    resize(w, h, q) {
        this.w = w;
        this.h = h;
        this.q = q;
        this.load();
    }
    /** scale of the scene on this screen: the whole height on a phone, larger (cut at the top) on wide screens */
    scale() {
        const { w, h } = this;
        return Math.max(h / SCENE, Math.min(w / 1700, (h / SCENE) * 1.7));
    }
    /**
     * Draws the sky, its clouds and the landscape for a camera `altPx` px above the ground.
     * Returns nothing to draw over: the stars, the birds and the cloud deck stay CastleBackdrop's.
     */
    draw(ctx, altPx) {
        const { w, h } = this;
        const s = this.scale();
        const Y0 = h * HORIZON;
        const I = (n) => this.img.get(n);
        // ---- sky: the sunset panorama, the sky going on above it (darker and darker), cloud strips higher and higher
        const km = s * MOUNT_SCALE;
        const mt = I('montagnes');
        const mw = mt.naturalWidth * km, mh = mt.naturalHeight * km;
        const ks = s * SKY_SCALE;
        const sky = I('ciel');
        const sw = sky.naturalWidth * ks, sh = sky.naturalHeight * ks;
        const skyBottom = Y0 - mh * SKY_UNDER + altPx * SPEED.sky;
        const skyTop = skyBottom - sh;
        if (skyTop + sh * 0.25 > 0) {
            const g = ctx.createLinearGradient(0, skyTop - h * 3, 0, skyTop + 1);
            g.addColorStop(0, rgb(SKY_HIGH));
            g.addColorStop(1, rgb(SKY_TOP));
            ctx.fillStyle = g;
            ctx.fillRect(0, 0, w, Math.min(h, skyTop + sh * 0.25)); // also under the panorama's faded top
            if (skyTop > h * 3) {
                ctx.fillStyle = rgb(SKY_HIGH);
                ctx.fillRect(0, 0, w, Math.min(h, skyTop - h * 3));
            }
        }
        if (skyTop < h && skyBottom > 0) {
            // the sun once, in the middle; the copies beside it without
            const x0 = (w - sw) / 2;
            for (let k = -Math.ceil(x0 / sw) - 1; x0 + k * sw < w; k++) {
                if (x0 + (k + 1) * sw <= 0)
                    continue;
                ctx.drawImage(k === 0 ? sky : I('ciel-sans-soleil'), x0 + k * sw, skyTop, sw + 0.5, sh);
            }
        }
        const strip = I('nuages-a');
        const nw = strip.naturalWidth * ks, nh = strip.naturalHeight * ks;
        const step = nh * 1.35;
        const base = skyTop - nh * 0.55 + altPx * (SPEED.clouds - SPEED.sky);
        const first = Math.max(0, Math.floor((base - h) / step));
        const most = this.q === 0 ? 8 : 15;
        for (let i = first; i < most; i++) {
            const y = base - i * step;
            if (y + nh < 0)
                break;
            if (y > h)
                continue;
            const fade = 1 - i * 0.07; // thinner and thinner, towards night
            ctx.globalAlpha = fade;
            const im = i % 2 === 0 ? strip : I('nuages-b');
            const shift = ((i * 0.37) % 1) * nw;
            for (let x = shift - nw * Math.ceil(shift / nw); x < w; x += nw)
                ctx.drawImage(im, x, y, nw + 0.5, nh);
            ctx.globalAlpha = 1;
        }
        this.mist(ctx, skyBottom, GROUND.sky);
        // ---- the snowy range, its wooded hills going on downward (wide screens, high climbs)
        const mBottom = Y0 + altPx * SPEED.mountains;
        let under = mBottom;
        if (mBottom - mh < h) {
            this.row(ctx, mt, (w - mw) / 2, mBottom - mh, mw, mh);
            const hills = I('collines');
            const hh = hills.naturalHeight * km;
            for (let i = 1; i <= 3 && under < h; i++) {
                this.row(ctx, hills, (w - mw) / 2 + mw * 0.37 * i, under - hh * 0.3, mw, hh);
                under += hh * 0.7;
            }
        }
        this.mist(ctx, under, GROUND.mountains);
        // ---- Aubefort itself
        const town = I('aubefort');
        const tw = town.naturalWidth * s, th = town.naturalHeight * s;
        const tBottom = Y0 + th * TOWN_HIDDEN + altPx * SPEED.town;
        if (tBottom - th < h) {
            if (tw > w) {
                const x = Math.min(0, Math.max(w - tw, w / 2 - TOWN_FOCUS * s));
                ctx.drawImage(town, x, tBottom - th, tw, th);
            }
            else {
                ctx.drawImage(I('aubefort-fondu'), (w - tw) / 2, tBottom - th, tw, th);
            }
        }
        this.fill(ctx, tBottom - 2, GROUND.town, GRASS, HAZE, HAZE_DEEP);
        // ---- the meadow in front (two variants, alternating)
        const fa = I('premier-a');
        const kf = Math.min(s * FRONT_MAX, Math.max(s, (h - Y0 - h * FRONT_TOP) / (fa.naturalHeight * FRONT_OPAQUE)));
        const fw = fa.naturalWidth * kf, fh = fa.naturalHeight * kf;
        const fBottom = h + altPx * SPEED.front;
        if (fBottom - fh < h) {
            const x0 = (w - fw) / 2;
            for (let k = -Math.ceil(x0 / fw) - 1; x0 + k * fw < w; k++) {
                if (x0 + (k + 1) * fw <= 0)
                    continue;
                ctx.drawImage(((k % 2) + 2) % 2 === 0 ? fa : I('premier-b'), x0 + k * fw, fBottom - fh, fw + 0.5, fh);
            }
        }
    }
    /** a seamless image repeated across the screen, one copy starting at x0 */
    row(ctx, im, x0, y, iw, ih) {
        if (y > this.h || y + ih < 0)
            return;
        let x = x0 - iw * Math.ceil(x0 / iw);
        for (; x < this.w; x += iw)
            ctx.drawImage(im, x, y, iw + 0.5, ih);
    }
    /** under a layer: its ground colour sinking into the mist, then deeper (no flat band, no straight cut) */
    mist(ctx, y, ground) {
        this.fill(ctx, y, ground, HAZE, HAZE, HAZE_DEEP);
    }
    /** ground colour → `a` (over 5 % of the screen) → `b` (10 %) → stays → `deep` */
    fill(ctx, y, ground, a, b, deep) {
        const { w, h } = this;
        if (y >= h)
            return;
        const y0 = Math.max(0, y - 1);
        const span = h * 1.55;
        const g = ctx.createLinearGradient(0, y - 1, 0, y - 1 + span);
        g.addColorStop(0, rgb(ground));
        g.addColorStop(0.05 / 1.55, rgb(a));
        g.addColorStop(0.1 / 1.55, rgb(b));
        g.addColorStop(0.35 / 1.55, rgb(b));
        g.addColorStop(1, rgb(deep));
        ctx.fillStyle = g;
        ctx.fillRect(0, y0, w, h - y0);
    }
}
