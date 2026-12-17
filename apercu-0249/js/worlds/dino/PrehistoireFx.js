import { Noise2D, makeCanvas } from '../../render/noise.js';
import { Rng } from '../../gameplay/rng.js';
import { PrehistoireScenery } from './PrehistoireScenery.js';
const TEX = 4;
export class PrehistoireFx {
    constructor(sc) {
        this.sc = sc;
        this.rng = new Rng(918);
        this.puffs = [];
        this.embers = [];
        this.nextPuff = 0;
        this.nextEmber = 0;
        this.tex = [];
        this.warm = [];
        this.streaks = null;
        this.off = null;
        this.lavaOff = null;
        this.q = 2;
        this.warmed = false;
    }
    setQuality(q) { this.q = q; }
    build() {
        if (this.tex.length)
            return;
        const N = new Noise2D(7);
        for (let k = 0; k < TEX; k++) {
            for (const warm of [false, true]) {
                const n = 96;
                const [c, g] = makeCanvas(n, n);
                const img = g.createImageData(n, n);
                for (let y = 0; y < n; y++) {
                    for (let x = 0; x < n; x++) {
                        const u = (x - n / 2) / (n / 2), v = (y - n / 2) / (n / 2);
                        const r = Math.hypot(u, v);
                        const lump = N.fbm(x / 22 + k * 5.1, y / 22 + k * 3.7, 4);
                        const edge = 1 - Math.min(1, Math.max(0, (r - 0.35 - lump * 0.45) / 0.35));
                        const a = Math.max(0, edge) * (0.55 + 0.45 * lump);
                        // lit from the upper right, shaded at the lower left
                        const light = Math.max(0, Math.min(1, 0.55 + 0.45 * (u * 0.6 - v * 0.8) + (lump - 0.5) * 0.5));
                        const i = (y * n + x) * 4;
                        if (warm) {
                            img.data[i] = 255;
                            img.data[i + 1] = 150 + 60 * light;
                            img.data[i + 2] = 80 + 40 * light;
                        }
                        else {
                            img.data[i] = 118 + 120 * light;
                            img.data[i + 1] = 108 + 118 * light;
                            img.data[i + 2] = 132 + 104 * light;
                        }
                        img.data[i + 3] = Math.round(255 * a * a);
                    }
                }
                g.putImageData(img, 0, 0);
                (warm ? this.warm : this.tex).push(c);
            }
        }
        // streaks of falling water, repeating downward
        const [s, sg] = makeCanvas(48, 192);
        const r = new Rng(31);
        for (let i = 0; i < 26; i++) {
            const x = r.range(0, 48), w = r.range(0.6, 2.2), y = r.range(0, 192), L = r.range(30, 110);
            const gr = sg.createLinearGradient(0, y, 0, y + L);
            gr.addColorStop(0, 'rgba(255,255,255,0)');
            gr.addColorStop(0.5, `rgba(255,255,255,${r.range(0.35, 0.9).toFixed(2)})`);
            gr.addColorStop(1, 'rgba(255,255,255,0)');
            sg.fillStyle = gr;
            sg.fillRect(x, y, w, L);
            sg.fillRect(x, y - 192, w, L);
        }
        this.streaks = s;
    }
    /** the textures, made once (before the decor is shown: PrehistoireScenery.onPrepare) */
    prepareTextures() { this.build(); }
    /** the column is already there when the decor appears (done once, before it is shown) */
    warmUp() {
        if (this.warmed)
            return;
        this.warmed = true;
        for (let i = 0; i < 240; i++)
            this.step(0.1);
    }
    update(dt) {
        this.build();
        this.warmUp();
        this.step(dt);
    }
    step(dt) {
        const max = this.q === 0 ? 12 : this.q === 1 ? 18 : 26;
        this.nextPuff -= dt;
        if (this.nextPuff <= 0 && this.puffs.length < max) {
            const r = this.rng;
            this.puffs.push({ x: r.range(-6, 6), y: r.range(-4, 2), r: r.range(9, 14), vx: r.range(1, 4), vy: r.range(18, 26), rot: r.range(0, 6.28), vr: r.range(-0.12, 0.12), life: 0, max: r.range(11, 16), tex: Math.floor(r.next() * TEX), a: r.range(0.6, 0.85) });
            this.nextPuff = (this.q === 0 ? 0.95 : this.q === 1 ? 0.65 : 0.48) * this.rng.range(0.7, 1.3);
        }
        for (const p of this.puffs) {
            p.life += dt;
            const k = p.life / p.max;
            p.vy *= Math.exp(-dt * 0.12);
            // the wind grows with height
            p.vx += dt * (1.2 + 2.5 * k);
            p.x += p.vx * dt;
            p.y -= p.vy * dt;
            p.r += dt * (7.5 - 4 * k);
            p.rot += p.vr * dt;
        }
        this.puffs = this.puffs.filter((p) => p.life < p.max);
        this.nextEmber -= dt;
        if (this.nextEmber <= 0 && this.embers.length < (this.q === 0 ? 0 : 6)) {
            const r = this.rng;
            this.embers.push({ x: r.range(-8, 8), y: 0, vx: r.range(-6, 6), vy: r.range(24, 40), life: 0, max: r.range(1.2, 2.4) });
            this.nextEmber = this.rng.range(0.3, 0.9);
        }
        for (const e of this.embers) {
            e.life += dt;
            e.x += e.vx * dt;
            e.y -= e.vy * dt;
            e.vy -= 10 * dt;
        }
        this.embers = this.embers.filter((e) => e.life < e.max);
    }
    /** the crater on the screen, at the volcano's depth */
    crater(f) {
        const c = f.d.crater;
        return [PrehistoireScenery.X(f, c[0], 0.28), PrehistoireScenery.Y(f, c[1], this.sc.farDown(f))];
    }
    drawLava(ctx, f) {
        const L = f.d.layers.lave;
        const im = this.sc.get('lave');
        const down = this.sc.farDown(f);
        const x = PrehistoireScenery.X(f, L.x, 0.28), y = PrehistoireScenery.Y(f, L.y, down);
        const w = L.w * f.S, h = L.h * f.S;
        if (y > f.h)
            return;
        const t = f.t;
        const pulse = 0.5 + 0.5 * Math.sin(t * 1.1) * Math.sin(t * 0.37 + 1.3);
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = 0.1 + 0.22 * pulse;
        ctx.drawImage(im, x, y, w, h);
        // a wave of light running from the crater down the slopes
        if (this.q > 0) {
            const [cx, cy] = this.crater(f);
            const per = 4.5;
            const ph = (t % per) / per;
            const rad = ph * Math.hypot(w, h) * 0.9;
            const ow = Math.ceil(w), oh = Math.ceil(h);
            if (!this.lavaOff || this.lavaOff[0].width !== ow || this.lavaOff[0].height !== oh)
                this.lavaOff = makeCanvas(ow, oh);
            const [oc, og] = this.lavaOff;
            og.globalCompositeOperation = 'source-over';
            og.clearRect(0, 0, ow, oh);
            og.drawImage(im, 0, 0, ow, oh);
            og.globalCompositeOperation = 'destination-in';
            const ring = Math.max(8, h * 0.18);
            const g = og.createRadialGradient(cx - x, cy - y, Math.max(0, rad - ring), cx - x, cy - y, rad + ring);
            g.addColorStop(0, 'rgba(0,0,0,0)');
            g.addColorStop(0.5, 'rgba(0,0,0,1)');
            g.addColorStop(1, 'rgba(0,0,0,0)');
            og.fillStyle = g;
            og.fillRect(0, 0, ow, oh);
            ctx.globalAlpha = 0.65 * Math.sin(Math.PI * ph);
            ctx.drawImage(oc, x, y, w, h);
        }
        // the crater glows
        const [cx, cy] = this.crater(f);
        const R = Math.max(10, 60 * f.S);
        const gg = ctx.createRadialGradient(cx, cy, 0, cx, cy, R);
        gg.addColorStop(0, `rgba(255,190,90,${(0.35 + 0.3 * pulse).toFixed(3)})`);
        gg.addColorStop(1, 'rgba(255,120,40,0)');
        ctx.globalAlpha = 1;
        ctx.fillStyle = gg;
        ctx.fillRect(cx - R, cy - R, R * 2, R * 2);
        // embers
        for (const e of this.embers) {
            const a = Math.sin(Math.PI * e.life / e.max);
            ctx.fillStyle = `rgba(255,${170 + Math.round(60 * a)},90,${(0.9 * a).toFixed(3)})`;
            const s = Math.max(1, 1.6 * f.S * 1.5);
            ctx.fillRect(cx + e.x * f.S - s / 2, cy + e.y * f.S - s / 2, s, s);
        }
        ctx.globalCompositeOperation = 'source-over';
    }
    drawSmoke(ctx, f, dusk) {
        if (!this.tex.length)
            return;
        const [cx, cy] = this.crater(f);
        const S = f.S;
        // the layer's own transform (its pixel ratio), kept: each puff is drawn with it, rotated
        const m = ctx.getTransform();
        const base = [m.a, m.b, m.c, m.d, m.e, m.f];
        for (const p of this.puffs) {
            const k = p.life / p.max;
            const a = p.a * Math.min(1, p.life / 0.9) * (1 - Math.max(0, (k - 0.55) / 0.45)) ** 1.4;
            if (a < 0.01)
                continue;
            const x = cx + p.x * S, y = cy + p.y * S, r = p.r * S;
            if (y + r < 0 || y - r > f.h)
                continue;
            const cr = Math.cos(p.rot), sr = Math.sin(p.rot);
            ctx.setTransform(cr * base[0], sr * base[0], -sr * base[0], cr * base[0], base[4] + x * base[0], base[5] + y * base[0]);
            const warm = Math.max(0, 1 - p.life / 2.2);
            const dim = 1 - dusk * 0.35;
            if (warm < 1) {
                ctx.globalAlpha = a * (1 - warm) * dim;
                ctx.drawImage(this.tex[p.tex], -r, -r, r * 2, r * 2);
            }
            if (warm > 0) {
                ctx.globalAlpha = a * warm;
                ctx.drawImage(this.warm[p.tex], -r, -r, r * 2, r * 2);
            }
        }
        ctx.setTransform(base[0], base[1], base[2], base[3], base[4], base[5]);
        ctx.globalAlpha = 1;
    }
    drawFalls(ctx, f) {
        if (!this.streaks)
            return;
        const L = f.d.layers.cascades;
        const im = this.sc.get('cascades');
        const down = this.sc.cliffsDown(f);
        const x = PrehistoireScenery.X(f, L.x, 0.28), y = PrehistoireScenery.Y(f, L.y, down);
        const w = L.w * f.S, h = L.h * f.S;
        if (y > f.h || y + h < 0)
            return;
        const ow = Math.ceil(w), oh = Math.ceil(h);
        if (!this.off || this.off[0].width !== ow || this.off[0].height !== oh)
            this.off = makeCanvas(ow, oh);
        const [oc, og] = this.off;
        og.globalCompositeOperation = 'source-over';
        og.clearRect(0, 0, ow, oh);
        const sw = 48 * f.S * 1.6, sh = 192 * f.S * 1.6;
        const off = (f.t * 70 * f.S) % sh;
        for (let yy = -sh + off; yy < oh; yy += sh)
            for (let xx = 0; xx < ow; xx += sw)
                og.drawImage(this.streaks, xx, yy, sw, sh);
        og.globalCompositeOperation = 'destination-in';
        og.drawImage(im, 0, 0, ow, oh);
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = 0.32;
        ctx.drawImage(oc, x, y, w, h);
        ctx.globalAlpha = 1;
        ctx.globalCompositeOperation = 'source-over';
        // the mist breathing at the foot of each fall
        for (const [x0, , x1, y1] of f.d.falls) {
            const mx = PrehistoireScenery.X(f, (x0 + x1) / 2, 0.28), my = PrehistoireScenery.Y(f, y1 - 6, down);
            if (my > f.h + 40)
                continue;
            for (let i = 0; i < 3; i++) {
                const R = (x1 - x0) * f.S * (0.6 + 0.25 * i) * (1 + 0.08 * Math.sin(f.t * (0.7 + i * 0.3) + i));
                const g = ctx.createRadialGradient(mx + (i - 1) * R * 0.4, my, 0, mx + (i - 1) * R * 0.4, my, R);
                g.addColorStop(0, `rgba(235,248,255,${(0.16 + 0.06 * Math.sin(f.t * 0.9 + i * 2)).toFixed(3)})`);
                g.addColorStop(1, 'rgba(235,248,255,0)');
                ctx.fillStyle = g;
                ctx.fillRect(mx - R * 2, my - R, R * 4, R * 2);
            }
        }
    }
}
