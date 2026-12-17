/** the state from which a building's lights are on (state 5: « Éclairage & décoration ») */
export const LIT_FROM = 5;
const TAU = Math.PI * 2;
function loadImage(src) {
    return new Promise((ok, ko) => {
        const im = new Image();
        im.decoding = 'async';
        im.onload = () => ok(im);
        im.onerror = () => ko(new Error(`image ${src}`));
        im.src = src;
    });
}
export class BuildingView {
    constructor(base, meta) {
        this.base = base;
        this.meta = meta;
        this.layers = new Map();
        this.ready = new Map();
        this.cache = new Map();
        this.sizeKey = '';
        this.sizeSince = 0;
        this.parts = [];
        this.nextWeld = new Map();
        this.trans = null;
        /** seed so that several buildings do not blink in sync */
        this.phase = Math.random() * 10;
        /** Aubefort: 0 day … 1 night (only used when the sprite has night art) */
        this.night = 0;
        this.tints = new Map();
    }
    file(n, glow, half, night = false) {
        const F = night && this.meta.filesNight ? this.meta.filesNight : this.meta.files;
        const f = glow ? (half ? F.glowHalf : F.glow) : half ? F.half : F.full;
        return `${this.base}/${f.replace('{n}', String(n))}`;
    }
    /** load a state (base + glow) at a resolution; resolves when both images are decoded */
    load(n, half = false, night = false) {
        const key = `${n}:${half ? 'h' : 'f'}${night ? ':n' : ''}`;
        let p = this.layers.get(key);
        if (!p) {
            p = Promise.all([loadImage(this.file(n, false, half, night)), loadImage(this.file(n, true, half, night))]).then(([base, glow]) => {
                const l = { base, glow };
                this.ready.set(key, l);
                return l;
            });
            this.layers.set(key, p);
        }
        return p;
    }
    isLoaded(n) { return this.ready.has(`${n}:h`) || this.ready.has(`${n}:f`); }
    /** best available images for the size; resampled bitmap once the size is stable */
    source(n, w, h, now, night = false) {
        const wantHalf = w < this.meta.w * 0.55, sfx = night ? ':n' : '';
        const l = this.ready.get(`${n}:${wantHalf ? 'h' : 'f'}${sfx}`) ?? this.ready.get(`${n}:${wantHalf ? 'f' : 'h'}${sfx}`);
        if (!this.ready.has(`${n}:${wantHalf ? 'h' : 'f'}${sfx}`))
            void this.load(n, wantHalf, night).catch(() => undefined);
        if (!l)
            return undefined;
        const key = `${w}x${h}:${l.base.naturalWidth}`;
        if (!night && key !== this.sizeKey) {
            this.sizeKey = key;
            this.sizeSince = now;
        }
        const ck = night ? n + 100 : n;
        const c = this.cache.get(ck);
        if (c && c.key === key)
            return { base: c.base, glow: c.glow, direct: false };
        if (now - this.sizeSince < 0.25)
            return { base: l.base, glow: l.glow, direct: true };
        const mk = (im) => {
            const cv = document.createElement('canvas');
            cv.width = Math.max(1, w);
            cv.height = Math.max(1, h);
            const x = cv.getContext('2d');
            x.imageSmoothingEnabled = true;
            x.imageSmoothingQuality = 'high';
            x.drawImage(im, 0, 0, w, h);
            return cv;
        };
        const out = { key, base: mk(l.base), glow: mk(l.glow) };
        this.cache.set(ck, out);
        return { base: out.base, glow: out.glow, direct: false };
    }
    /** start the construction animation from one state to another */
    build(from, to, now, litFrom = from >= LIT_FROM, litTo = to >= LIT_FROM) {
        this.trans = { from, to, t0: now, dur: to > from ? 1.9 : 0.6, litFrom, litTo };
    }
    get building() { return this.trans !== null; }
    /**
     * draw with the sprite's top-left at (x, y) and size (w, h) device pixels.
     * t: seconds (animation clock), dt: seconds since the previous frame; lit: lights on.
     */
    draw(c, state, x, y, w, h, t, dt, lit = state >= LIT_FROM) {
        const k = w / this.meta.w;
        const put = (s, which) => (s.direct ? c.drawImage(s[which], x, y, w, h) : c.drawImage(s[which], x, y));
        let reveal = 1;
        if (this.trans) {
            const p = (t - this.trans.t0) / this.trans.dur;
            if (p >= 1) {
                this.burst(x, y, k, this.trans.litTo);
                this.trans = null;
            }
            else
                reveal = p;
        }
        if (this.trans) {
            const tr = this.trans;
            const cur = this.source(tr.to, w, h, t), prev = this.source(tr.from, w, h, t);
            const e = reveal < 0.5 ? 2 * reveal * reveal : 1 - Math.pow(-2 * reveal + 2, 2) / 2;
            const cut = y + h - h * e; // the edge sweeps upward
            if (prev) {
                c.save();
                c.beginPath();
                c.rect(x - 2, y - 2, w + 4, cut - y + 2);
                c.clip();
                put(prev, 'base');
                if (tr.litFrom)
                    this.glow(c, prev, put, t, 0.9);
                if (this.night > 0)
                    this.nightOver(c, tr.from, prev, x, y, w, h, t);
                c.restore();
            }
            if (cur) {
                c.save();
                c.beginPath();
                c.rect(x - 2, cut, w + 4, y + h - cut + 2);
                c.clip();
                put(cur, 'base');
                if (tr.litTo)
                    this.glow(c, cur, put, t, 0.9 * e);
                if (this.night > 0)
                    this.nightOver(c, tr.to, cur, x, y, w, h, t);
                c.restore();
            }
            this.scanline(c, x, cut, w, t, k);
            if (Math.random() < 0.9)
                this.sparkle(x + Math.random() * w, cut, k);
        }
        else {
            const cur = this.source(state, w, h, t);
            if (!cur)
                return;
            put(cur, 'base');
            if (lit)
                this.glow(c, cur, put, t, 1);
            if (this.night > 0)
                this.nightOver(c, state, cur, x, y, w, h, t);
            this.effects(c, state, lit, x, y, k, t, dt);
        }
        this.particles(c, dt, k);
    }
    /**
     * Aubefort at night: the night art of the state (lit windows, torchlight) over the day art, or — before the
     * lights (no night art for the state) — the building darkened under the moon. Fades with this.night.
     */
    nightOver(c, n, day, x, y, w, h, t) {
        if (!this.meta.filesNight)
            return;
        const a = Math.min(1, this.night);
        if (this.meta.night?.includes(n)) {
            const s = this.source(n, w, h, t, true);
            if (s) {
                const putN = (which) => (s.direct ? c.drawImage(s[which], x, y, w, h) : c.drawImage(s[which], x, y));
                c.save();
                c.globalAlpha = a;
                putN('base');
                c.restore();
                const wl = Math.max(0, (a - 0.4) / 0.6); // windows light up in the second half of the dusk
                if (wl > 0) {
                    c.save();
                    c.globalCompositeOperation = 'lighter';
                    c.globalAlpha = wl * (0.9 + 0.06 * Math.sin(t * 2.9 + this.phase) + 0.04 * Math.sin(t * 7.7));
                    putN('glow');
                    c.restore();
                }
                return;
            }
        }
        // no night art: the same image, darkened to the moonlit blue (cached per size)
        const key = `${w}x${h}`;
        let tc = this.tints.get(n);
        if (!tc || tc.key !== key) {
            const cv = document.createElement('canvas');
            cv.width = Math.max(1, Math.round(w));
            cv.height = Math.max(1, Math.round(h));
            const x2 = cv.getContext('2d');
            x2.drawImage(day.base, 0, 0, cv.width, cv.height);
            x2.globalCompositeOperation = 'source-atop';
            x2.fillStyle = 'rgb(9,13,34)';
            x2.fillRect(0, 0, cv.width, cv.height);
            tc = { key, cv };
            this.tints.set(n, tc);
        }
        c.save();
        c.globalAlpha = 0.74 * a;
        c.drawImage(tc.cv, x, y, w, h);
        c.restore();
    }
    glow(c, s, put, t, a) {
        c.save();
        c.globalCompositeOperation = 'lighter';
        c.globalAlpha = a * (0.86 + 0.1 * Math.sin(t * 1.4 + this.phase) + 0.04 * Math.sin(t * 7.3));
        put(s, 'glow');
        c.restore();
    }
    /** the blueprint scan edge of the construction animation */
    scanline(c, x, y, w, t, k) {
        const hgt = Math.max(10, 52 * k);
        c.save();
        c.globalCompositeOperation = 'lighter';
        const g = c.createLinearGradient(0, y - hgt, 0, y + 4);
        g.addColorStop(0, 'rgba(70,227,255,0)');
        g.addColorStop(0.8, 'rgba(70,227,255,0.35)');
        g.addColorStop(1, 'rgba(200,250,255,0.9)');
        c.fillStyle = g;
        c.fillRect(x, y - hgt, w, hgt + 6);
        c.globalAlpha = 0.5 + 0.2 * Math.sin(t * 30);
        c.fillStyle = 'rgba(255,255,255,0.9)';
        c.fillRect(x, y - 1, w, 2);
        c.restore();
    }
    sparkle(x, y, k) {
        const s = Math.max(0.5, k * 2);
        this.parts.push({ x, y, vx: (Math.random() - 0.5) * 40 * s, vy: -(20 + Math.random() * 60) * s, life: 0, max: 0.5 + Math.random() * 0.4, kind: 'spark', r: (1 + Math.random() * 2) * Math.max(1, s) });
    }
    /** end of a construction: dust ring + flash at the ground */
    burst(x, y, k, lit) {
        const [gx, gy] = this.meta.ground;
        const cx = x + gx * k, cy = y + gy * k, u = this.meta.unitPx * k;
        for (let i = 0; i < 30; i++) {
            const a = Math.random() * TAU, sp = (1.6 + Math.random() * 3) * u;
            this.parts.push({ x: cx + Math.cos(a) * 2.6 * u, y: cy + Math.sin(a) * 1.2 * u, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp * 0.45, life: 0, max: 0.9 + Math.random() * 0.6, kind: 'dust', r: (0.2 + Math.random() * 0.3) * u });
        }
        this.parts.push({ x: cx, y: cy - 2.6 * u, vx: 0, vy: 0, life: 0, max: 0.7, kind: 'flash', r: 9 * u });
        if (lit)
            for (let i = 0; i < 36; i++)
                this.sparkle(cx + (Math.random() - 0.5) * 12 * u, cy - Math.random() * 7 * u, k);
    }
    effects(c, state, lit, x, y, k, t, dt) {
        const P = (p) => [x + p[0] * k, y + p[1] * k];
        const ux = this.meta.unitPx * k;
        const zpx = Math.hypot(...this.meta.axes.z) * k; // px per unit of height
        const s2 = Math.max(0.35, k * 2);
        c.save();
        c.globalCompositeOperation = 'lighter';
        this.meta.anchors.forEach((a, i) => {
            if (a.from > state || state > a.to || a.hidden)
                return;
            const [px, py] = P(a.at);
            const ph = this.phase + i * 0.37;
            switch (a.kind) {
                case 'beacon': {
                    const ruin = state === 0;
                    const on = ruin ? (Math.sin(t * 9 + i) > 0.2 && Math.sin(t * 2.3 + ph) > -0.4) : ((t + ph) % 1.6) < 0.55;
                    if (!on)
                        break;
                    halo(c, px, py, 30 * s2 * 1.1, a.color ?? '#ff3b30', ruin ? 0.55 : 0.8);
                    halo(c, px, py, 7 * s2 * 1.1, '#ffffff', 0.9);
                    break;
                }
                case 'spot': {
                    if (!lit)
                        break;
                    halo(c, px, py, 26 * s2, a.color ?? '#ffd59a', 0.5);
                    c.save();
                    c.translate(px, py + 1.45 * zpx);
                    c.scale(1, 0.447);
                    halo(c, 0, 0, 0.9 * ux, a.color ?? '#ffcf80', 0.24);
                    c.restore();
                    break;
                }
                case 'pad': {
                    if (!lit)
                        break;
                    for (let r = 0; r < 2; r++) {
                        const f = ((t * 0.45 + r * 0.5) % 1);
                        c.save();
                        c.translate(px, py);
                        c.scale(1, 0.447);
                        c.strokeStyle = `rgba(255,190,90,${(1 - f) * 0.55})`;
                        c.lineWidth = Math.max(1, 3 * s2);
                        c.beginPath();
                        c.arc(0, 0, (0.6 + f * 1.9) * ux, 0, TAU);
                        c.stroke();
                        c.restore();
                    }
                    break;
                }
                case 'weld': {
                    const nx = this.nextWeld.get(i) ?? 0;
                    if (t >= nx) {
                        this.nextWeld.set(i, t + 0.6 + Math.random() * 1.8);
                        this.parts.push({ x: px, y: py, vx: 0, vy: 0, life: 0, max: 0.18, kind: 'flash', r: 40 * s2 });
                        for (let sp = 0; sp < 14; sp++) {
                            const ang = -Math.PI / 2 + (Math.random() - 0.5) * 2.6, v = (90 + Math.random() * 160) * s2;
                            this.parts.push({ x: px, y: py, vx: Math.cos(ang) * v, vy: Math.sin(ang) * v, life: 0, max: 0.35 + Math.random() * 0.45, kind: 'spark', r: (1.2 + Math.random() * 1.6) * s2 });
                        }
                    }
                    break;
                }
                case 'smoke': {
                    if (Math.random() < dt * 2.2)
                        this.parts.push({ x: px + (Math.random() - 0.5) * 0.3 * ux, y: py, vx: (0.12 + Math.random() * 0.14) * ux, vy: -(0.25 + Math.random() * 0.2) * ux, life: 0, max: 3 + Math.random() * 1.5, kind: 'smoke', r: (0.14 + Math.random() * 0.12) * ux });
                    break;
                }
                case 'sign': {
                    if (lit && a.at2)
                        this.signHolo(c, px, py, P(a.at2), k, t);
                    break;
                }
                case 'holo': {
                    if (lit)
                        this.padHolo(c, px, py, a.at2 ? P(a.at2)[1] : py + 2.05 * zpx, ux, t);
                    break;
                }
                case 'stars': {
                    if (lit)
                        this.starMap(c, px, py, a.at2 ? P(a.at2)[1] : py + zpx, ux, t);
                    break;
                }
                case 'laser': {
                    if (!lit || !a.at2)
                        break;
                    const [qx, qy] = P(a.at2);
                    const pulse = 0.55 + 0.25 * Math.sin(t * 3 + ph);
                    c.save();
                    c.lineCap = 'round';
                    for (const [wd, al] of [[10, 0.12], [4, 0.35], [1.6, 0.9]]) {
                        const g = c.createLinearGradient(px, py, qx, qy);
                        g.addColorStop(0, hexA(a.color ?? '#7dffb0', al * pulse));
                        g.addColorStop(1, hexA(a.color ?? '#7dffb0', 0));
                        c.strokeStyle = g;
                        c.lineWidth = Math.max(1, wd * s2);
                        c.beginPath();
                        c.moveTo(px, py);
                        c.lineTo(qx, qy);
                        c.stroke();
                    }
                    c.restore();
                    halo(c, px, py, 16 * s2, a.color ?? '#7dffb0', 0.8);
                    break;
                }
                case 'rings': {
                    if (!lit)
                        break;
                    for (let r = 0; r < 3; r++) {
                        const f = (t * 0.35 + r / 3) % 1;
                        c.save();
                        c.translate(px, py - f * 2.4 * zpx);
                        c.scale(1, 0.447);
                        c.strokeStyle = hexA(a.color ?? '#ffb347', (1 - f) * 0.7);
                        c.lineWidth = Math.max(1, 3 * s2 * (1 - f * 0.5));
                        c.beginPath();
                        c.arc(0, 0, (0.4 + f * 2.2) * ux, 0, TAU);
                        c.stroke();
                        c.restore();
                    }
                    halo(c, px, py, 0.9 * ux, a.color ?? '#ffb347', 0.35 + 0.15 * Math.sin(t * 4));
                    break;
                }
                case 'fireflies': {
                    if (!lit)
                        break;
                    for (let f = 0; f < 16; f++) {
                        const ang = t * (0.25 + (f % 5) * 0.06) + f * 2.4, rad = (0.8 + (f % 4) * 0.45) * ux;
                        const fx = px + Math.cos(ang) * rad, fy = py + Math.sin(ang) * rad * 0.45 + Math.sin(t * 1.7 + f) * 0.35 * zpx;
                        const tw = 0.4 + 0.6 * Math.max(0, Math.sin(t * 2.3 + f * 1.3));
                        halo(c, fx, fy, 9 * s2, a.color ?? '#d7ff8a', 0.7 * tw);
                    }
                    break;
                }
                case 'fountain': {
                    if (!lit && !this.meta.filesNight)
                        break; // Aubefort: the fountains run by day too
                    if (Math.random() < dt * 40) {
                        const ang = Math.random() * TAU, v = (0.35 + Math.random() * 0.25) * ux;
                        this.parts.push({ x: px, y: py, vx: Math.cos(ang) * v * 0.6, vy: -(1.2 + Math.random() * 0.4) * zpx, life: 0, max: 0.9, kind: 'drop', r: Math.max(1, 1.6 * s2), g: 2.6 * zpx });
                    }
                    halo(c, px, py, 0.5 * ux, a.color ?? '#7fd8ff', 0.3);
                    break;
                }
                case 'flag': { // Aubefort: a swallow-tailed flag waving in the wind, darker at night
                    const len = 0.62 * ux, hh = 0.3 * ux, n = 10, dark = 1 - 0.62 * this.night;
                    const col = a.color ?? '#2a4bb0';
                    const r = parseInt(col.slice(1, 3), 16), g = parseInt(col.slice(3, 5), 16), b = parseInt(col.slice(5, 7), 16);
                    const wave = (q) => Math.sin(t * 5.2 + ph * 3 - q * 0.75) * hh * 0.28 * (q / n) + Math.sin(t * 2.1 + ph) * hh * 0.08 * (q / n);
                    c.save();
                    c.globalCompositeOperation = 'source-over';
                    for (let q = 0; q < n; q++) {
                        const x0 = px + (len * q) / n, x1 = px + (len * (q + 1)) / n, w0 = wave(q), w1 = wave(q + 1);
                        const sh = (0.78 + 0.3 * Math.cos(t * 5.2 + ph * 3 - q * 0.75)) * dark;
                        const notch = q >= n - 2 ? (q - (n - 3)) * hh * 0.18 : 0;
                        c.fillStyle = `rgb(${Math.min(255, r * sh) | 0},${Math.min(255, g * sh) | 0},${Math.min(255, b * sh) | 0})`;
                        c.beginPath();
                        c.moveTo(x0, py + w0);
                        c.lineTo(x1 + 0.5, py + w1);
                        c.lineTo(x1 + 0.5, py + hh + w1 - notch);
                        c.lineTo(x0, py + hh + w0 - (q >= n - 2 ? notch - hh * 0.18 : 0));
                        c.fill();
                    }
                    c.strokeStyle = `rgba(232,184,90,${0.85 * dark})`;
                    c.lineWidth = Math.max(1, ux * 0.025);
                    c.beginPath();
                    c.moveTo(px, py + wave(0));
                    for (let q = 1; q <= n; q++)
                        c.lineTo(px + (len * q) / n, py + wave(q));
                    c.stroke();
                    c.restore();
                    break;
                }
                case 'torch':
                case 'lantern': { // Aubefort: lit one after another at dusk, flickering flames and their halo
                    const th = 0.2 + 0.4 * ((i * 0.618) % 1), on = Math.max(0, Math.min(1, (this.night - th) / 0.08));
                    if (on <= 0)
                        break;
                    const fl = 0.82 + 0.12 * Math.sin(t * 13 + i * 3.1) + 0.08 * Math.sin(t * 23.7 + i);
                    halo(c, px, py, ux * 1.05 * fl, '#ff963c', 0.32 * on * Math.min(1, this.night * 1.4));
                    halo(c, px, py, ux * 0.28 * fl, '#ffbe64', 0.75 * on);
                    if (a.kind === 'torch') {
                        const fh = ux * (0.13 + 0.03 * Math.sin(t * 17 + i)) * on, fw = ux * 0.045;
                        c.fillStyle = `rgba(255,${Math.round(170 + 40 * fl)},90,${0.9 * on})`;
                        c.beginPath();
                        c.moveTo(px - fw, py);
                        c.quadraticCurveTo(px - fw * 0.6, py - fh * 0.6, px + Math.sin(t * 9 + i) * fw * 0.5, py - fh);
                        c.quadraticCurveTo(px + fw * 0.6, py - fh * 0.6, px + fw, py);
                        c.fill();
                    }
                    break;
                }
                case 'drone': {
                    if (state < 6)
                        break;
                    for (let d = 0; d < 3; d++) {
                        const ang = t * (0.45 + d * 0.12) + d * 2.1 + ph;
                        const dx = Math.cos(ang) * (2.6 + d * 0.8) * ux * 0.75, dy = Math.sin(ang) * (2.6 + d * 0.8) * ux * 0.33 + Math.sin(t * 2 + d) * 0.1 * zpx;
                        halo(c, px + dx, py + dy, 14 * s2, d === 1 ? '#ffb020' : '#5fe8ff', 0.7);
                        if (((t * 2 + d) % 1) < 0.3)
                            halo(c, px + dx, py + dy, 4 * s2, '#ffffff', 0.9);
                    }
                    break;
                }
            }
        });
        c.restore();
    }
    /** holographic ticker on a wall screen (drawn in the wall's plane) */
    signHolo(c, px, py, corner, k, t) {
        const ax = this.meta.axes.x, az = this.meta.axes.z;
        // solve corner - centre = u·ax + v·az (u: half width, v: half height, in world units)
        const dx = (corner[0] - px) / k, dy = (corner[1] - py) / k;
        const det = ax[0] * az[1] - ax[1] * az[0];
        const hw = Math.abs((dx * az[1] - dy * az[0]) / det), hh = Math.abs((ax[0] * dy - ax[1] * dx) / det);
        c.save();
        c.translate(px, py);
        c.transform(ax[0] * k, ax[1] * k, -az[0] * k, -az[1] * k, 0, 0); // u along the wall, v downward
        c.beginPath();
        c.rect(-hw, -hh, hw * 2, hh * 2);
        c.clip();
        c.fillStyle = 'rgba(40,200,255,0.12)';
        c.fillRect(-hw, -hh, hw * 2, hh * 2);
        c.font = `700 ${hh * 0.95}px system-ui, sans-serif`;
        c.textBaseline = 'middle';
        const msg = 'SPACE CITY  ·  QUAI D’AMARRAGE  ·  LE PORT  ·  ';
        const wMsg = c.measureText(msg).width;
        const off = (t * 0.55) % wMsg;
        c.fillStyle = `rgba(150,240,255,${0.75 + 0.15 * Math.sin(t * 9)})`;
        for (let xx = -hw - off; xx < hw + 0.1; xx += wMsg)
            c.fillText(msg, xx, hh * 0.05);
        c.restore();
    }
    beam(c, px, py, groundY, ux, w0, w1) {
        const g = c.createLinearGradient(0, groundY, 0, py - ux * 0.5);
        g.addColorStop(0, 'rgba(90,230,255,0.28)');
        g.addColorStop(1, 'rgba(90,230,255,0)');
        c.fillStyle = g;
        c.beginPath();
        c.moveTo(px - w0 * ux, groundY);
        c.lineTo(px + w0 * ux, groundY);
        c.lineTo(px + w1 * ux, py - ux * 0.5);
        c.lineTo(px - w1 * ux, py - ux * 0.5);
        c.closePath();
        c.fill();
    }
    /** rotating holographic emblem (landing pad, kiosks) */
    padHolo(c, px, py, groundY, ux, t) {
        this.beam(c, px, py, groundY, ux, 0.9, 0.35);
        for (let r = 0; r < 3; r++) {
            c.save();
            c.translate(px, py + r * 0.18 * ux);
            c.scale(1, 0.38 + 0.08 * Math.sin(t * 1.2 + r));
            c.rotate(t * (0.8 + r * 0.35) * (r % 2 ? -1 : 1));
            c.strokeStyle = `rgba(120,240,255,${0.65 - r * 0.15})`;
            c.lineWidth = Math.max(1, ux * 0.05);
            c.setLineDash([ux * 0.5, ux * 0.18]);
            c.beginPath();
            c.arc(0, 0, ux * (0.62 - r * 0.12), 0, TAU);
            c.stroke();
            c.restore();
        }
        const sx = Math.cos(t * 1.1);
        c.save();
        c.translate(px, py - ux * 0.05);
        c.scale(sx, 1);
        c.fillStyle = 'rgba(150,245,255,0.75)';
        const r = ux * 0.32;
        c.beginPath();
        c.moveTo(-r * 0.7, r * 0.55);
        c.lineTo(0, -r);
        c.lineTo(r * 0.7, r * 0.55);
        c.lineTo(r * 0.35, r * 0.55);
        c.lineTo(0, -r * 0.25);
        c.lineTo(-r * 0.35, r * 0.55);
        c.closePath();
        c.fill();
        c.restore();
    }
    /** planetarium hologram: a turning sphere of stars and constellation lines */
    starMap(c, px, py, groundY, ux, t) {
        this.beam(c, px, py, groundY, ux, 0.7, 0.25);
        const R = ux * 0.75, rot = t * 0.4;
        const pts = [];
        for (let i = 0; i < 26; i++) {
            const lat = Math.asin(((i * 0.6180339) % 1) * 2 - 1), lon = i * 2.39996 + rot;
            const X = Math.cos(lat) * Math.cos(lon), Y = Math.sin(lat), Z = Math.cos(lat) * Math.sin(lon);
            pts.push([px + X * R, py - Y * R * 0.9 + Z * R * 0.15, Z]);
        }
        c.save();
        c.lineWidth = Math.max(1, ux * 0.02);
        for (let i = 0; i + 1 < pts.length; i += 3) {
            const a = pts[i], b = pts[i + 1];
            c.strokeStyle = `rgba(140,230,255,${0.25 + 0.25 * (a[2] + 1) / 2})`;
            c.beginPath();
            c.moveTo(a[0], a[1]);
            c.lineTo(b[0], b[1]);
            c.stroke();
        }
        for (const [x, y, z] of pts)
            halo(c, x, y, ux * (0.06 + 0.05 * (z + 1)), z > 0 ? '#ffffff' : '#7fdcff', 0.5 + 0.4 * (z + 1) / 2);
        c.strokeStyle = 'rgba(120,220,255,0.35)';
        c.beginPath();
        c.ellipse(px, py, R, R * 0.28, 0, 0, TAU);
        c.stroke();
        c.restore();
    }
    particles(c, dt, k) {
        if (!this.parts.length)
            return;
        c.save();
        const keep = [];
        for (const p of this.parts) {
            p.life += dt;
            if (p.life >= p.max)
                continue;
            keep.push(p);
            const f = p.life / p.max;
            p.x += p.vx * dt;
            p.y += p.vy * dt;
            if (p.kind === 'spark') {
                p.vy += 380 * dt * Math.max(0.4, k * 2);
                c.globalCompositeOperation = 'lighter';
                c.fillStyle = `rgba(255,${200 - f * 120 | 0},${120 - f * 100 | 0},${1 - f})`;
                c.fillRect(p.x - p.r / 2, p.y - p.r / 2, p.r, p.r);
            }
            else if (p.kind === 'drop') {
                p.vy += (p.g ?? 100) * dt;
                c.globalCompositeOperation = 'lighter';
                c.fillStyle = `rgba(150,225,255,${0.8 * (1 - f)})`;
                c.fillRect(p.x - p.r / 2, p.y - p.r / 2, p.r, p.r);
            }
            else if (p.kind === 'flash') {
                c.globalCompositeOperation = 'lighter';
                halo(c, p.x, p.y, p.r, '#fff3d6', (1 - f) * 0.8);
            }
            else if (p.kind === 'smoke') {
                p.r *= 1 + dt * 0.35;
                c.globalCompositeOperation = 'source-over';
                c.fillStyle = `rgba(70,66,84,${0.3 * Math.sin(f * Math.PI)})`;
                c.beginPath();
                c.arc(p.x, p.y, p.r, 0, TAU);
                c.fill();
            }
            else {
                p.vx *= 1 - dt * 2.2;
                p.vy *= 1 - dt * 2.2;
                c.globalCompositeOperation = 'source-over';
                c.fillStyle = `rgba(170,175,200,${0.25 * (1 - f)})`;
                c.beginPath();
                c.ellipse(p.x, p.y, p.r * (1 + f), p.r * 0.5 * (1 + f), 0, 0, TAU);
                c.fill();
            }
        }
        this.parts = keep.length > 500 ? keep.slice(-500) : keep;
        c.restore();
    }
}
export function halo(c, x, y, r, color, a) {
    if (r <= 0.5 || a <= 0.004)
        return;
    const g = c.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, hexA(color, a));
    g.addColorStop(0.35, hexA(color, a * 0.45));
    g.addColorStop(1, hexA(color, 0));
    c.fillStyle = g;
    c.fillRect(x - r, y - r, r * 2, r * 2);
}
function hexA(hex, a) {
    const n = parseInt(hex.slice(1), 16);
    return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${Math.max(0, Math.min(1, a)).toFixed(3)})`;
}
