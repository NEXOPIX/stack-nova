/**
 * NEXOPIX intro: draws the intro at any time t (seconds), deterministically.
 *
 * Every element of the logo comes from the official logo, cut into layers by tools/extract_layers.py; nothing of
 * the logo is redrawn. Only light effects are generated here: background glow, particles (pixel squares in the
 * logo's colours), the comet head of the ring, the line of light, the final burst. From the end of the burst the
 * official logo file itself is shown, so the final picture is identical to it.
 */
import { TIMELINE as T } from './timeline.js';
import { CENTER, CONTENT, makeParticles, rng, ringPoint } from './particles.js';
const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
const ramp = (t, a, b) => clamp01((t - a) / (b - a));
const smooth = (v) => v * v * (3 - 2 * v);
const easeOut = (v) => 1 - (1 - v) ** 3;
const easeInOut = (v) => (v < 0.5 ? 4 * v * v * v : 1 - (-2 * v + 2) ** 3 / 2);
const lerp = (a, b, k) => a + (b - a) * k;
export class IntroRenderer {
    constructor(m, img, finalImg) {
        this.m = m;
        this.img = img;
        this.finalImg = finalImg;
        this.derived = {};
        this.scratch = {};
        this.glow = {};
        this.particles = [];
        this.blocks = [];
        this.bgGlow = null;
        this.bgKey = '';
        // darker versions for the "appearing" states (derived from the layers themselves, never redrawn)
        this.derived.nDim = this.tint(img.n, (r, g, b, a) => [r * 0.22 + 22, g * 0.22 + 22, b * 0.36 + 84, a * 0.9]);
        this.derived.wordDim = this.tint(img.wordmark, (r, g, b, a) => [r * 0.36 + 18, g * 0.38 + 20, b * 0.48 + 60, a * 0.85]);
        this.derived.padDim = this.tint(img.pad, (r, g, b, a) => {
            const l = 0.3 * r + 0.59 * g + 0.11 * b;
            return [l * 0.32 + 20, l * 0.34 + 22, l * 0.55 + 60, a * 0.9];
        });
        for (const [k, c] of [['violet', '#b347ff'], ['cyan', '#2fd8ff'], ['white', '#dcd8ff'], ['blue', '#4a6bff']])
            this.glow[k] = this.glowSprite(c);
        this.makeParticles();
        this.makeBlocks();
    }
    /* ------------------------------------------------------------------ preparation */
    canvas(w, h) {
        const c = document.createElement('canvas');
        c.width = Math.max(1, Math.ceil(w));
        c.height = Math.max(1, Math.ceil(h));
        return c;
    }
    tint(src, f) {
        const c = this.canvas(src.naturalWidth, src.naturalHeight);
        const x = c.getContext('2d');
        x.drawImage(src, 0, 0);
        const d = x.getImageData(0, 0, c.width, c.height);
        const p = d.data;
        for (let i = 0; i < p.length; i += 4) {
            if (!p[i + 3])
                continue;
            const v = f(p[i], p[i + 1], p[i + 2], p[i + 3]);
            p[i] = v[0];
            p[i + 1] = v[1];
            p[i + 2] = v[2];
            p[i + 3] = v[3];
        }
        x.putImageData(d, 0, 0);
        return c;
    }
    glowSprite(color) {
        const c = this.canvas(128, 128);
        const x = c.getContext('2d');
        const g = x.createRadialGradient(64, 64, 0, 64, 64, 64);
        g.addColorStop(0, color);
        g.addColorStop(0.25, color + 'aa');
        g.addColorStop(0.6, color + '22');
        g.addColorStop(1, color + '00');
        x.fillStyle = g;
        x.fillRect(0, 0, 128, 128);
        return c;
    }
    makeParticles() {
        this.particles = makeParticles(this.m.layers.n);
    }
    /** the N forms block by block (pixel-art blocks of the logo, about 31 px), from the bottom-left to the top-right */
    makeBlocks() {
        const r = rng(0x9a1);
        const n = this.m.layers.n, B = 31;
        for (let y = 0; y < n.h; y += B)
            for (let x = 0; x < n.w; x += B) {
                const order = 0.55 * (x / n.w) + 0.45 * (1 - y / n.h);
                this.blocks.push({ x, y, k: clamp01(order * 0.7 + r() * 0.3) });
            }
    }
    /* ------------------------------------------------------------------ drawing */
    /** scale of the logo on a screen of w x h CSS pixels: the drawing takes at most 84 % of the width, 66 % of the height */
    static fit(w, h) {
        if (IntroRenderer.forceScale)
            return IntroRenderer.forceScale;
        return Math.min((w * 0.84) / CONTENT.w, (h * 0.66) / CONTENT.h);
    }
    /** night blue + soft central glow; the glow is drawn once per screen size (a radial gradient over the whole
     *  screen on every frame is costly on weak phones) */
    background(ctx, w, h, glow) {
        ctx.fillStyle = this.m.background;
        ctx.fillRect(0, 0, w, h);
        if (glow <= 0.001)
            return;
        // the glow is smooth: a quarter of the resolution is enough
        const cw = Math.max(1, Math.round(w / 2)), ch = Math.max(1, Math.round(h / 2));
        const key = cw + 'x' + ch;
        if (key !== this.bgKey) {
            const c = (this.bgGlow ?? (this.bgGlow = this.canvas(cw, ch)));
            c.width = cw;
            c.height = ch;
            const x = c.getContext('2d');
            const g = x.createRadialGradient(cw / 2, ch * 0.47, 0, cw / 2, ch * 0.47, Math.max(cw, ch) * 0.62);
            g.addColorStop(0, 'rgba(38, 44, 140, 0.2)');
            g.addColorStop(0.55, 'rgba(20, 22, 90, 0.08)');
            g.addColorStop(1, 'rgba(1, 1, 27, 0)');
            x.clearRect(0, 0, cw, ch);
            x.fillStyle = g;
            x.fillRect(0, 0, cw, ch);
            this.bgKey = key;
        }
        ctx.globalAlpha = glow;
        ctx.drawImage(this.bgGlow, 0, 0, w, h);
        ctx.globalAlpha = 1;
    }
    layer(ctx, name, alpha = 1, src) {
        if (alpha <= 0.001)
            return;
        const d = this.m.layers[name];
        ctx.globalAlpha = Math.min(1, alpha);
        ctx.drawImage(src ?? this.img[name], d.x, d.y, d.w, d.h);
        ctx.globalAlpha = 1;
    }
    /** a layer revealed from the left up to `edge` (logo x), with a soft edge of `soft` px */
    swept(ctx, name, src, edge, soft, alpha = 1, key = name) {
        var _a;
        const d = this.m.layers[name];
        if (edge <= d.x || alpha <= 0.001)
            return;
        if (edge - soft >= d.x + d.w) {
            this.layer(ctx, name, alpha, src);
            return;
        }
        const c = ((_a = this.scratch)[key] ?? (_a[key] = this.canvas(d.w, d.h)));
        const x = c.getContext('2d');
        x.globalCompositeOperation = 'copy';
        x.drawImage(src, 0, 0, d.w, d.h);
        x.globalCompositeOperation = 'destination-in';
        const e = edge - d.x;
        const g = x.createLinearGradient(e - soft, 0, e, 0);
        g.addColorStop(0, 'rgba(0,0,0,1)');
        g.addColorStop(1, 'rgba(0,0,0,0)');
        x.fillStyle = g;
        x.fillRect(0, 0, d.w, d.h);
        x.globalCompositeOperation = 'source-over';
        ctx.globalAlpha = alpha;
        ctx.drawImage(c, d.x, d.y);
        ctx.globalAlpha = 1;
    }
    /** a layer revealed from its centre outwards (the tagline and its two lines) */
    fromCentre(ctx, name, k, alpha) {
        const d = this.m.layers[name];
        if (k <= 0 || alpha <= 0.001)
            return;
        const half = (d.w / 2) * k;
        ctx.save();
        ctx.beginPath();
        ctx.rect(d.x + d.w / 2 - half, d.y - 10, half * 2, d.h + 20);
        ctx.clip();
        this.layer(ctx, name, alpha);
        ctx.restore();
    }
    sprite(ctx, kind, x, y, size, alpha) {
        if (alpha <= 0.002)
            return;
        ctx.globalAlpha = Math.min(1, alpha);
        ctx.drawImage(this.glow[kind], x - size / 2, y - size / 2, size, size);
        ctx.globalAlpha = 1;
    }
    drawParticles(ctx, t) {
        for (const p of this.particles) {
            if (t < p.tIn || t > p.tEnd + 0.08)
                continue;
            const appear = easeOut(ramp(t, p.tIn, p.tIn + 0.07));
            const go = easeInOut(ramp(t, p.tGo, p.tEnd));
            const drift = 6 * Math.sin(p.ph + t * 5);
            const x = lerp(p.x0 + drift, p.tx, go), y = lerp(p.y0 - drift * 0.6, p.ty, go);
            const vanish = ramp(t, p.tEnd, p.tEnd + 0.08);
            const size = p.size * appear * (1 - 0.7 * go * go) * (1 - vanish);
            const a = appear * (1 - vanish);
            const kind = /^#(2|3)/.test(p.color) ? 'cyan' : 'violet';
            ctx.globalCompositeOperation = 'lighter';
            this.sprite(ctx, kind, x, y, size * 4.5, 0.6 * a);
            if (vanish > 0)
                this.sprite(ctx, 'white', p.tx, p.ty, 60 * (1 - vanish), 0.5 * (1 - vanish));
            ctx.globalCompositeOperation = 'source-over';
            ctx.globalAlpha = a;
            ctx.fillStyle = p.color;
            ctx.fillRect(Math.round(x - size / 2), Math.round(y - size / 2), size, size);
            ctx.globalAlpha = 1;
        }
    }
    drawN(ctx, t) {
        var _a;
        if (t < T.nForm)
            return;
        const n = this.m.layers.n;
        const form = ramp(t, T.nForm, T.nForm + 0.08);
        const bright = smooth(ramp(t, T.nBright, T.nFull));
        if (form < 1) {
            // formation: the dark N appears block by block
            const c = ((_a = this.scratch).nForm ?? (_a.nForm = this.canvas(n.w, n.h)));
            const x = c.getContext('2d');
            x.globalCompositeOperation = 'copy';
            x.drawImage(this.derived.nDim, 0, 0);
            x.globalCompositeOperation = 'destination-in';
            x.fillStyle = '#000';
            x.beginPath();
            for (const b of this.blocks)
                if (b.k <= form)
                    x.rect(b.x, b.y, 31, 31);
            x.fill();
            x.globalCompositeOperation = 'source-over';
            ctx.drawImage(c, n.x, n.y);
            return;
        }
        this.layer(ctx, 'n', 1 - bright, this.derived.nDim);
        this.layer(ctx, 'n', bright);
    }
    drawRing(ctx, t) {
        if (t < T.ringStart)
            return;
        const ring = this.m.layers.ring;
        const k = easeInOut(ramp(t, T.ringStart, T.ringEnd));
        const edge = lerp(ring.x - 10, ring.x + ring.w + 130, k);
        this.swept(ctx, 'ring', this.img.ring, edge, 130);
        // comet head travelling along the front of the ring
        const head = ramp(t, T.ringStart, T.ringEnd + 0.12);
        if (head > 0 && head < 1) {
            const [hx, hy] = ringPoint(Math.min(1, k * 1.02));
            const a = Math.sin(Math.PI * head);
            ctx.globalCompositeOperation = 'lighter';
            this.sprite(ctx, k < 0.5 ? 'violet' : 'cyan', hx, hy, 220, 0.75 * a);
            this.sprite(ctx, 'white', hx, hy, 70, 0.6 * a);
            ctx.globalCompositeOperation = 'source-over';
        }
    }
    drawLogoParticles(ctx, t) {
        const p = this.m.layers.particles;
        const a = easeOut(ramp(t, T.nForm + 0.03, T.nForm + 0.16));
        if (a <= 0)
            return;
        ctx.save();
        const s = 0.6 + 0.4 * a;
        ctx.translate(p.x + p.w / 2, p.y + p.h / 2);
        ctx.scale(s, s);
        ctx.translate(-(p.x + p.w / 2), -(p.y + p.h / 2));
        this.layer(ctx, 'particles', a);
        ctx.restore();
    }
    drawLightLine(ctx, t) {
        const a = smooth(ramp(t, T.lightLineIn, T.lightLineIn + 0.15)) * (1 - smooth(ramp(t, T.lightLineOut - 0.05, T.lightLineOut + 0.12)));
        if (a <= 0.001)
            return;
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.translate(CENTER.x, 842);
        ctx.scale(1, 0.06);
        const g = ctx.createRadialGradient(0, 0, 0, 0, 0, 420);
        g.addColorStop(0, `rgba(235, 240, 255, ${0.95 * a})`);
        g.addColorStop(0.18, `rgba(90, 120, 255, ${0.7 * a})`);
        g.addColorStop(1, 'rgba(40, 60, 255, 0)');
        ctx.fillStyle = g;
        ctx.fillRect(-420, -420, 840, 840);
        ctx.restore();
    }
    drawWord(ctx, t) {
        if (t < T.wordIn)
            return;
        const w = this.m.layers.wordmark;
        const end = w.x + w.w + 110;
        const dimEdge = lerp(w.x, end, ramp(t, T.wordIn - 0.02, T.wordIn + 0.24));
        const fullEdge = lerp(w.x, end, smooth(ramp(t, T.wordIn + 0.06, T.wordFull)));
        if (fullEdge < end)
            this.swept(ctx, 'wordmark', this.derived.wordDim, dimEdge, 110, 1, 'wordDim');
        this.swept(ctx, 'wordmark', this.img.wordmark, fullEdge, 110, 1, 'wordFull');
    }
    drawPad(ctx, t) {
        if (t < T.padIn)
            return;
        const pad = this.m.layers.pad;
        const dim = easeOut(ramp(t, T.padIn, T.padIn + 0.08));
        const full = smooth(ramp(t, T.padIn + 0.08, T.buttons[3]));
        this.layer(ctx, 'pad', dim * (1 - full), this.derived.padDim);
        this.layer(ctx, 'pad', full);
        const names = ['btn-yellow', 'btn-cyan', 'btn-green', 'btn-magenta'];
        names.forEach((nm, i) => {
            const t0 = T.buttons[i];
            const a = easeOut(ramp(t, t0, t0 + 0.05));
            if (a <= 0)
                return;
            this.layer(ctx, nm, a);
            const b = this.m.layers[nm];
            const flash = 1 - ramp(t, t0, t0 + 0.18);
            if (flash > 0) {
                ctx.globalCompositeOperation = 'lighter';
                this.sprite(ctx, i === 1 ? 'cyan' : 'white', b.x + b.w / 2, b.y + b.h / 2, 90, 0.55 * flash * a);
                ctx.globalCompositeOperation = 'source-over';
            }
        });
        // 23: the controller glows (its own picture, added once more, then back to normal for the end)
        const glow = Math.sin(Math.PI * ramp(t, T.padGlow, T.burst + 0.2));
        if (glow > 0.001) {
            ctx.globalCompositeOperation = 'lighter';
            this.layer(ctx, 'pad', 0.45 * glow);
            this.sprite(ctx, 'blue', pad.x + pad.w / 2, pad.y + pad.h / 2, 520, 0.35 * glow);
            ctx.globalCompositeOperation = 'source-over';
        }
    }
    drawBurst(ctx, t, behind) {
        const k = ramp(t, T.burst, T.burst + 0.36);
        if (k <= 0 || k >= 1)
            return;
        ctx.globalCompositeOperation = 'lighter';
        if (behind) {
            // rays from the centre of the logo, behind it
            const r = rng(0x24);
            const cx = CENTER.x, cy = 600;
            ctx.lineCap = 'round';
            for (let i = 0; i < 40; i++) {
                const ang = (i / 40) * Math.PI * 2 + r() * 0.12;
                const r0 = 380 + r() * 120, len = (160 + r() * 260) * easeOut(k);
                const a = (1 - k) * (0.55 + r() * 0.45);
                const x0 = cx + Math.cos(ang) * (r0 + 120 * k), y0 = cy + Math.sin(ang) * (r0 + 120 * k) * 0.82;
                const x1 = cx + Math.cos(ang) * (r0 + 120 * k + len), y1 = cy + Math.sin(ang) * (r0 + 120 * k + len) * 0.82;
                const g = ctx.createLinearGradient(x0, y0, x1, y1);
                const col = i % 3 === 0 ? '70, 220, 255' : '160, 80, 255';
                g.addColorStop(0, `rgba(${col}, 0)`);
                g.addColorStop(0.4, `rgba(${col}, ${a})`);
                g.addColorStop(1, `rgba(${col}, 0)`);
                ctx.strokeStyle = g;
                ctx.lineWidth = 9 + r() * 9;
                ctx.beginPath();
                ctx.moveTo(x0, y0);
                ctx.lineTo(x1, y1);
                ctx.stroke();
            }
        }
        else {
            // flash over the logo
            const f = Math.max(0, 1 - k * 1.6);
            this.sprite(ctx, 'blue', CENTER.x, 600, 1700, 0.65 * f);
            this.sprite(ctx, 'white', CENTER.x, 600, 800, 0.4 * f);
        }
        ctx.globalCompositeOperation = 'source-over';
    }
    /**
     * Draws the intro at time t (seconds since its start) on a w x h CSS-pixel area (the context is already scaled
     * to device pixels). Returns the opacity of the whole intro (1, then 1 -> 0 during the final fade).
     */
    draw(ctx, w, h, t, reducedMotion = false) {
        // the glow of the start screen stays, then fades before the final logo (whose background is plain)
        const glow = 1 - ramp(t, T.burst, T.holdStart + 0.2);
        this.background(ctx, w, h, glow);
        const s = IntroRenderer.fit(w, h);
        // a very slight approach of the camera (3 %), exactly 1 from the end of the animation
        const g = reducedMotion ? 1 : 1 + 0.03 * (1 - easeOut(ramp(t, T.nForm, T.holdStart)));
        ctx.save();
        ctx.translate(w / 2, h * 0.47);
        ctx.scale(s * g, s * g);
        ctx.translate(-CENTER.x, -CENTER.y);
        const f = this.m.final;
        if (reducedMotion) {
            ctx.globalAlpha = smooth(ramp(t, 0.2, 0.9));
            ctx.drawImage(this.finalImg, f.x, f.y, f.w, f.h);
            ctx.globalAlpha = 1;
        }
        else if (t >= T.holdStart + 0.26) {
            // the end: the official logo file itself
            ctx.drawImage(this.finalImg, f.x, f.y, f.w, f.h);
        }
        else {
            this.drawBurst(ctx, t, true);
            this.drawParticles(ctx, t);
            this.drawN(ctx, t);
            this.drawRing(ctx, t);
            this.drawLogoParticles(ctx, t);
            this.drawLightLine(ctx, t);
            this.drawWord(ctx, t);
            this.fromCentre(ctx, 'tagline', easeOut(ramp(t, T.tagline - 0.02, T.tagline + 0.09)), smooth(ramp(t, T.tagline - 0.02, T.tagline + 0.07)));
            this.drawPad(ctx, t);
            this.drawBurst(ctx, t, false);
        }
        ctx.restore();
        return 1 - smooth(ramp(t, T.holdEnd, T.fadeEnd));
    }
}
/** test tools only: draw the logo at this exact scale */
IntroRenderer.forceScale = 0;
