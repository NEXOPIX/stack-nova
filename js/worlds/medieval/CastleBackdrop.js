import { Rng } from '../../gameplay/rng.js';
import { Noise2D, makeCanvas, smoothstep } from '../../render/noise.js';
import { bandBelow, groundBelow } from '../../render/decor.js';
import { AubefortScenery } from './AubefortScenery.js';
export class CastleBackdrop {
    constructor() {
        this.w = 1;
        this.h = 1;
        this.dpr = 1;
        this.q = 2;
        this.t = 0;
        this.unit = 1;
        this.rng = new Rng(91);
        this.farAt = -1;
        this.farAlt = -1e9;
        this.flocks = [];
        this.nextFlock = 2;
        this.mill = { x: 0.78, y: 0 };
        this.millSize = 5;
        this.scenery = new AubefortScenery();
    }
    resize(w, h, dpr, q) {
        this.w = w;
        this.h = h;
        this.dpr = dpr;
        this.q = q;
        this.unit = Math.min(w, h);
        this.rng = new Rng(91);
        [this.far, this.farCtx] = makeCanvas(w * 0.5, h * 0.5);
        this.farAt = -1;
        this.ridges = this.buildRidges();
        this.fields = this.buildFields();
        this.village = this.buildVillage();
        this.bank = this.buildClouds(16, w * 1.4, h * 0.3, 0.35, 'bank');
        this.deck = this.buildClouds(31, w * 1.5, h * 0.7, 0.33, 'deck');
        this.stars = this.buildStars();
        this.moon = this.buildMoon();
        this.flocks = [];
        this.scenery.resize(w, h, q);
    }
    layerH(f, cap) { return Math.min(this.h * f, this.unit * cap); }
    /* ================================================================ builders */
    buildRidges() {
        const d = Math.min(this.dpr, 2);
        const W = this.w * 1.15, H = this.layerH(0.36, 0.7);
        const [c, g] = makeCanvas(W * d, H * d);
        g.scale(d, d);
        const n = new Noise2D(23);
        const ridge = (y0, amp, fq, off, c0, c1) => {
            g.beginPath();
            g.moveTo(0, H);
            for (let x = 0; x <= W; x += 4)
                g.lineTo(x, H * (y0 + amp * n.fbm(x / W * fq + off, off, 4)));
            g.lineTo(W, H);
            g.closePath();
            const gr = g.createLinearGradient(0, H * y0 - H * amp, 0, H);
            gr.addColorStop(0, c0);
            gr.addColorStop(1, c1);
            g.fillStyle = gr;
            g.fill();
        };
        ridge(0.35, 0.3, 3, 1, '#9a8eb4', '#c8b4b4');
        // hilltop castle silhouette on the far ridge
        const cx = W * 0.3;
        const base = H * (0.35 + 0.3 * n.fbm(cx / W * 3 + 1, 1, 4)) + 2; // sits on the far ridge
        g.fillStyle = '#7e7092';
        const s = Math.max(3.5, Math.min(H * 0.05, W * 0.011));
        g.fillRect(cx - s * 4, base - s * 2, s * 8, s * 2.2);
        for (const [dx, hh, ww] of [[-4, 4.2, 1.4], [-1.2, 5.6, 1.6], [2.4, 3.6, 1.2], [4, 4.6, 1.3]]) {
            g.fillRect(cx + dx * s - ww * s / 2, base - hh * s, ww * s, hh * s);
            g.beginPath();
            g.moveTo(cx + dx * s - ww * s * 0.65, base - hh * s);
            g.lineTo(cx + dx * s, base - hh * s - s * 1.6);
            g.lineTo(cx + dx * s + ww * s * 0.65, base - hh * s);
            g.fill();
        }
        for (let i = -4; i < 4; i++)
            g.fillRect(cx + i * s + s * 0.2, base - s * 2.5, s * 0.5, s * 0.5);
        ridge(0.55, 0.25, 5, 7, '#7e8aa4', '#a8aaa8');
        const hz = g.createLinearGradient(0, H * 0.4, 0, H);
        hz.addColorStop(0, 'rgba(255,214,160,0)');
        hz.addColorStop(1, 'rgba(255,214,160,0.45)');
        g.globalCompositeOperation = 'source-atop';
        g.fillStyle = hz;
        g.fillRect(0, 0, W, H);
        g.globalCompositeOperation = 'source-over';
        return c;
    }
    buildFields() {
        const d = Math.min(this.dpr, 2);
        const W = this.w * 1.15, H = this.layerH(0.26, 0.5);
        const [c, g] = makeCanvas(W * d, H * d);
        g.scale(d, d);
        const n = new Noise2D(43);
        g.beginPath();
        g.moveTo(0, H);
        const top = (x) => H * (0.28 + 0.2 * n.fbm(x / W * 2.5 + 3, 1.3, 4));
        for (let x = 0; x <= W; x += 3)
            g.lineTo(x, top(x));
        g.lineTo(W, H);
        g.closePath();
        g.fillStyle = '#8aa858';
        g.fill();
        g.save();
        g.clip();
        // patchwork of fields (golden wheat, green pasture, brown plough) separated by hedgerows
        const r = new Rng(31);
        const cols = ['#c8b45a', '#9cb85a', '#7e9a48', '#a8884e', '#d4c070', '#8eac60'];
        for (let row = 0; row < 6; row++) {
            const y0 = H * (0.25 + row * 0.13), y1 = y0 + H * 0.13;
            let x = -r.range(0, 40);
            while (x < W) {
                const fw = r.range(40, 110) * (1 + row * 0.25);
                g.fillStyle = cols[Math.floor(r.next() * cols.length)];
                g.beginPath();
                g.moveTo(x, y0);
                g.lineTo(x + fw, y0 + r.range(-3, 3));
                g.lineTo(x + fw + row * 4, y1);
                g.lineTo(x + row * 4, y1);
                g.closePath();
                g.fill();
                g.strokeStyle = 'rgba(60,90,40,0.7)';
                g.lineWidth = 1.4;
                g.stroke();
                x += fw;
            }
        }
        // hedgerow trees
        for (let i = 0; i < 50; i++) {
            const x = r.next() * W, y = H * r.range(0.3, 0.95), s = r.range(2.5, 5);
            g.fillStyle = r.next() < 0.5 ? '#4a6a34' : '#3e5c2e';
            g.beginPath();
            g.arc(x, y - s, s, 0, Math.PI * 2);
            g.fill();
        }
        g.restore();
        // the windmill base position (sails drawn live)
        this.mill = { x: 0.78, y: top(W * 0.78) / H };
        const mx = W * 0.78, my = top(mx);
        const ms = Math.max(4, Math.min(H * 0.07, W * 0.012));
        this.millSize = ms;
        g.fillStyle = '#efe2c8';
        g.beginPath();
        g.moveTo(mx - ms * 0.7, my + 2);
        g.lineTo(mx - ms * 0.45, my - ms * 2.2);
        g.lineTo(mx + ms * 0.45, my - ms * 2.2);
        g.lineTo(mx + ms * 0.7, my + 2);
        g.closePath();
        g.fill();
        g.fillStyle = '#8a4a34';
        g.beginPath();
        g.moveTo(mx - ms * 0.6, my - ms * 2.2);
        g.lineTo(mx, my - ms * 2.9);
        g.lineTo(mx + ms * 0.6, my - ms * 2.2);
        g.closePath();
        g.fill();
        const hz = g.createLinearGradient(0, 0, 0, H);
        hz.addColorStop(0, 'rgba(255,220,170,0.3)');
        hz.addColorStop(1, 'rgba(255,220,170,0)');
        g.globalCompositeOperation = 'source-atop';
        g.fillStyle = hz;
        g.fillRect(0, 0, W, H);
        g.globalCompositeOperation = 'source-over';
        return c;
    }
    buildVillage() {
        const d = Math.min(this.dpr, 2);
        const W = this.w * 1.15, H = this.layerH(0.2, 0.38);
        const [c, g] = makeCanvas(W * d, H * d);
        g.scale(d, d);
        const r = new Rng(37);
        g.fillStyle = '#6e8a44';
        g.fillRect(0, H * 0.78, W, H * 0.22);
        let x = r.range(0, 20);
        while (x < W) {
            if (r.next() < 0.3) {
                // oak / poplar
                const s = r.range(7, 13);
                g.fillStyle = '#4a3a28';
                g.fillRect(x - 0.8, H * 0.78 - s * 1.3, 1.6, s * 1.3);
                g.fillStyle = r.next() < 0.5 ? '#4e7034' : '#5e8240';
                if (r.next() < 0.4) {
                    g.beginPath();
                    g.ellipse(x, H * 0.78 - s * 2, s * 0.5, s * 1.4, 0, 0, Math.PI * 2);
                    g.fill();
                }
                else {
                    g.beginPath();
                    g.arc(x, H * 0.78 - s * 1.6, s, 0, Math.PI * 2);
                    g.fill();
                }
                x += s * 1.6;
                continue;
            }
            // cottage: cream walls, red or slate roof, a lit window
            const hw = r.range(16, 30), hh = r.range(9, 15);
            const yb = H * 0.78;
            g.fillStyle = r.next() < 0.7 ? '#efe2c4' : '#d8c8a4';
            g.fillRect(x, yb - hh, hw, hh);
            g.fillStyle = 'rgba(80,50,30,0.6)';
            g.fillRect(x + hw * 0.2, yb - hh, 1, hh);
            g.fillRect(x + hw * 0.75, yb - hh, 1, hh);
            g.fillStyle = r.next() < 0.7 ? '#a8483a' : '#5e5a66';
            g.beginPath();
            g.moveTo(x - 2, yb - hh);
            g.lineTo(x + hw / 2, yb - hh - hw * 0.5);
            g.lineTo(x + hw + 2, yb - hh);
            g.closePath();
            g.fill();
            g.fillStyle = '#ffcf7a';
            g.fillRect(x + hw * 0.4, yb - hh * 0.6, hw * 0.16, hh * 0.25);
            if (r.next() < 0.4) {
                g.fillStyle = '#7a6a5a';
                g.fillRect(x + hw * 0.7, yb - hh - hw * 0.45, 3, hw * 0.3);
            }
            x += hw + r.range(4, 12);
        }
        return c;
    }
    buildClouds(seed, W, H, scale, kind) {
        const sc = this.q === 0 ? scale * 0.7 : scale;
        const cw = Math.ceil(W * sc), ch = Math.ceil(H * sc);
        const [c, g] = makeCanvas(cw, ch);
        const img = g.createImageData(cw, ch);
        const n = new Noise2D(seed);
        for (let y = 0; y < ch; y++) {
            for (let x = 0; x < cw; x++) {
                const u = x / cw, v = y / ch;
                const f = n.fbm(u * 2.2, v * 1.6, 4) * 0.75 + n.fbm(u * 6, v * 4, 3) * 0.25;
                const shape = kind === 'deck' ? smoothstep(0.0, 0.5, v) : 1 - Math.abs(v - 0.55) * 1.8;
                let d = smoothstep(0.43, 0.63, f * 0.8 + shape * 0.35);
                if (kind === 'bank')
                    d *= smoothstep(0.05, 0.4, v) * (1 - smoothstep(0.82, 0.98, v));
                else
                    d *= smoothstep(0.0, 0.16, 1 - v + (f - 0.5) * 0.35);
                if (kind === 'deck')
                    d *= (1 - smoothstep(0.9, 1, v)) * smoothstep(0, 0.12, v); // nothing on the first and last rows: the edges of the image never show as a line
                const lit = Math.min(1, Math.max(0, 0.4 + (1 - v) * 0.45 + u * 0.25 + (f - 0.5) * 0.6));
                const i = (y * cw + x) * 4;
                // golden-hour: lilac shadows, peach-gold light
                img.data[i] = 170 + 85 * lit;
                img.data[i + 1] = 150 + 70 * lit;
                img.data[i + 2] = 176 - 10 * lit;
                img.data[i + 3] = 255 * Math.min(1, d) * 0.94;
            }
        }
        g.putImageData(img, 0, 0);
        return c;
    }
    /** a crescent cut out on its own canvas (so the sky behind stays untouched) */
    buildMoon() {
        const R = Math.max(8, this.unit * 0.04), S = Math.ceil(R * 4);
        const [c, g] = makeCanvas(S, S);
        g.shadowColor = 'rgba(255,240,200,0.8)';
        g.shadowBlur = R * 0.6;
        g.fillStyle = '#fff4d8';
        g.beginPath();
        g.arc(S / 2, S / 2, R, 0, Math.PI * 2);
        g.fill();
        g.shadowBlur = 0;
        g.globalCompositeOperation = 'destination-out';
        g.beginPath();
        g.arc(S / 2 + R * 0.5, S / 2 - R * 0.25, R * 0.92, 0, Math.PI * 2);
        g.fill();
        return c;
    }
    buildStars() {
        const [c, g] = makeCanvas(this.w, this.h);
        const r = new Rng(13);
        const n = Math.round((this.w * this.h) / 2600);
        for (let i = 0; i < n; i++) {
            const m = Math.pow(r.next(), 3);
            g.fillStyle = `rgba(255,248,230,${(0.2 + 0.7 * m).toFixed(2)})`;
            g.beginPath();
            g.arc(r.next() * this.w, r.next() * this.h * 0.8, 0.4 + m, 0, Math.PI * 2);
            g.fill();
        }
        return c;
    }
    /* ================================================================ update / draw */
    update(dt) {
        this.t += dt;
        this.nextFlock -= dt;
        if (this.nextFlock <= 0 && this.flocks.length < (this.q === 0 ? 1 : 2)) {
            const dir = this.rng.next() < 0.5 ? 1 : -1;
            this.flocks.push({ x: dir > 0 ? -60 : this.w + 60, y: this.h * this.rng.range(0.15, 0.45), v: dir * this.rng.range(16, 28), n: 5 + Math.floor(this.rng.next() * 5), ph: this.rng.next() * 6 });
            this.nextFlock = this.rng.range(6, 12);
        }
        for (const f of this.flocks)
            f.x += f.v * dt;
        this.flocks = this.flocks.filter((f) => f.x > -160 && f.x < this.w + 160);
    }
    draw(ctx, view) {
        const { w, h } = this;
        const altPx = Math.max(0, view.altitude * view.proj.s0);
        const dusk = smoothstep(h * 1.2, h * 2.4, altPx);
        const painted = this.scenery.ready;
        if (painted) {
            this.scenery.draw(ctx, altPx);
            this.drawNight(ctx, dusk);
            this.drawFlocks(ctx, altPx);
            this.drawClouds(ctx, altPx);
            return;
        }
        if (this.t - this.farAt > 0.25 || Math.abs(altPx - this.farAlt) > 1.5) {
            this.farAt = this.t;
            this.farAlt = altPx;
            this.paintFar(dusk);
        }
        ctx.drawImage(this.far, 0, 0, w, h);
        this.drawNight(ctx, dusk);
        this.drawProceduralLand(ctx, altPx, dusk);
    }
    drawNight(ctx, dusk) {
        const { w, h } = this;
        if (dusk > 0.02) {
            ctx.globalAlpha = dusk * 0.85;
            ctx.drawImage(this.stars, 0, 0, w, h);
            ctx.globalAlpha = 1;
            // crescent moon + evening star
            ctx.globalAlpha = dusk;
            ctx.drawImage(this.moon, w * 0.22 - this.moon.width / 2, h * 0.2 - this.moon.height / 2);
            ctx.globalAlpha = 1;
            ctx.fillStyle = `rgba(255,250,235,${dusk.toFixed(2)})`;
            ctx.beginPath();
            ctx.arc(w * 0.34, h * 0.28, 1.8, 0, Math.PI * 2);
            ctx.fill();
        }
    }
    /** the procedural sun, ridges, fields, windmill, birds and village (fallback while the painted decor loads) */
    drawProceduralLand(ctx, altPx, dusk) {
        const { w, h, t } = this;
        // low golden sun on the right
        const sx = w * 0.82, sy = h * 0.34 + altPx * 0.25;
        if (sy - this.unit * 0.3 < h) {
            const R = this.unit * 0.055;
            const sg = ctx.createRadialGradient(sx, sy, 0, sx, sy, R * 7);
            sg.addColorStop(0, `rgba(255,236,180,${0.95 - dusk * 0.3})`);
            sg.addColorStop(0.2, 'rgba(255,190,110,0.4)');
            sg.addColorStop(1, 'rgba(255,170,100,0)');
            ctx.fillStyle = sg;
            ctx.fillRect(sx - R * 7, sy - R * 7, R * 14, R * 14);
            ctx.fillStyle = '#fff0c8';
            ctx.beginPath();
            ctx.arc(sx, sy, R, 0, Math.PI * 2);
            ctx.fill();
        }
        const rBase = h * 0.66 + altPx * 0.3;
        const rH = this.layerH(0.36, 0.7);
        ctx.drawImage(this.bank, -w * 0.2 + Math.sin(t * 0.006) * 15, rBase - rH * 0.85, w * 1.4, h * 0.24);
        this.drawLayer(ctx, this.ridges, rBase);
        const fH = this.layerH(0.26, 0.5);
        const fBase = h * 0.71 + altPx * 0.45;
        this.drawLayer(ctx, this.fields, fBase);
        // windmill sails turning
        const mx = -w * 0.075 + this.mill.x * w * 1.15, my = fBase - fH + this.mill.y * fH;
        if (my < h + 20) {
            const ms = this.millSize;
            const hx = mx, hy = my - ms * 2.3;
            ctx.strokeStyle = '#5a3e26';
            ctx.lineWidth = Math.max(1, ms * 0.12);
            ctx.fillStyle = 'rgba(240,228,200,0.85)';
            for (let i = 0; i < 4; i++) {
                const a = t * 0.6 + (i * Math.PI) / 2;
                const ex = hx + Math.cos(a) * ms * 2.2, ey = hy + Math.sin(a) * ms * 2.2;
                ctx.beginPath();
                ctx.moveTo(hx, hy);
                ctx.lineTo(ex, ey);
                ctx.stroke();
                const px = -Math.sin(a) * ms * 0.35, py = Math.cos(a) * ms * 0.35;
                ctx.beginPath();
                ctx.moveTo(hx + Math.cos(a) * ms * 0.5, hy + Math.sin(a) * ms * 0.5);
                ctx.lineTo(ex, ey);
                ctx.lineTo(ex + px, ey + py);
                ctx.lineTo(hx + Math.cos(a) * ms * 0.5 + px, hy + Math.sin(a) * ms * 0.5 + py);
                ctx.closePath();
                ctx.fill();
            }
        }
        this.drawFlocks(ctx, altPx);
        const vBase = h * 0.76 + altPx * 0.62;
        this.drawLayer(ctx, this.village, vBase);
        this.drawClouds(ctx, altPx);
    }
    /** flocks in V formation */
    drawFlocks(ctx, altPx) {
        const { h, t } = this;
        for (const f of this.flocks) {
            const y = f.y + altPx * 0.35;
            if (y > h + 20)
                continue;
            const dir = Math.sign(f.v);
            ctx.strokeStyle = 'rgba(60,46,54,0.75)';
            ctx.lineWidth = 1.2;
            for (let i = 0; i < f.n; i++) {
                const row = Math.ceil(i / 2), side = i % 2 ? 1 : -1;
                const bx = f.x - dir * row * 9, by = y + side * row * 5;
                const flap = Math.sin(t * 7 + f.ph + i) * 2.5;
                ctx.beginPath();
                ctx.moveTo(bx - 4, by - flap);
                ctx.quadraticCurveTo(bx - 2, by - 2, bx, by);
                ctx.quadraticCurveTo(bx + 2, by - 2, bx + 4, by - flap);
                ctx.stroke();
            }
        }
    }
    /** the cloud deck crossed during the climb, the fog inside it, then the sea of clouds below */
    drawClouds(ctx, altPx) {
        const { w, h, t } = this;
        const k = altPx / (h * 1.6);
        if (k < 0.85) {
            const base = h * (-0.25 + 0.6 * Math.max(0, k) / 0.85);
            ctx.globalAlpha = smoothstep(0.05, 0.4, k) * 0.92;
            ctx.drawImage(this.deck, -w * 0.25 + Math.sin(t * 0.004) * 25, base - h * 0.7, w * 1.5, h * 0.7);
            ctx.globalAlpha = 1;
        }
        if (k > 0.75 && k < 1.3) {
            const fog = 1 - Math.abs(k - 1) / 0.3;
            ctx.fillStyle = `rgba(250,226,206,${(0.45 * fog).toFixed(3)})`;
            ctx.fillRect(0, 0, w, h);
        }
        if (k > 1) {
            const top = h * Math.min(0.72, 0.5 + (k - 1) * 0.3);
            const drift = Math.sin(t * 0.004) * 25;
            ctx.drawImage(this.deck, -w * 0.25 + drift, top - h * 0.12, w * 1.5, h * 0.32);
            ctx.drawImage(this.deck, -w * 0.4 - drift, top + h * 0.06, w * 1.8, h * 0.4);
            // shading of the sea of clouds below its first puffs: fades in (no straight line across the screen)
            bandBelow(ctx, w, top + h * 0.12, h, h * 0.1, [230, 170, 160, 0.55], [140, 100, 130, 0.95]);
            ctx.drawImage(this.deck, -w * 0.3 + drift * 0.5, top + h * 0.3, w * 1.6, h * 0.45);
        }
    }
    paintFar(dusk) {
        const { w, h } = this;
        const f = this.farCtx;
        f.setTransform(0.5, 0, 0, 0.5, 0, 0);
        const mix = (a, b) => `rgb(${a.map((v, i) => Math.round(v + (b[i] - v) * dusk)).join(',')})`;
        const sky = f.createLinearGradient(0, 0, 0, h);
        sky.addColorStop(0, mix([92, 140, 196], [34, 26, 70]));
        sky.addColorStop(0.45, mix([186, 196, 210], [120, 70, 120]));
        sky.addColorStop(0.75, mix([252, 214, 160], [230, 130, 110]));
        sky.addColorStop(1, mix([255, 196, 140], [250, 170, 120]));
        f.fillStyle = sky;
        f.fillRect(0, 0, w, h);
    }
    drawLayer(ctx, img, baseY) {
        const d = Math.min(this.dpr, 2);
        const iw = img.width / d, ih = img.height / d;
        const top = baseY - ih;
        if (top > this.h)
            return;
        ctx.drawImage(img, -this.w * 0.075, top, iw, ih);
        groundBelow(ctx, img, -this.w * 0.075, baseY, iw, this.h); // the layer's ground continues below it (no stretched pixels)
    }
}
