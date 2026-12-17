import { Rng } from '../../gameplay/rng.js';
import { Noise2D, makeCanvas, smoothstep } from '../../render/noise.js';
import { bandBelow, groundBelow } from '../../render/decor.js';
import { PrehistoireScenery } from './PrehistoireScenery.js';
import { PrehistoireFx } from './PrehistoireFx.js';
import { PrehistoirePteros } from './PrehistoirePteros.js';
import { PrehistoirePlate } from './PrehistoirePlate.js';
export class DinoBackdrop {
    constructor() {
        this.w = 1;
        this.h = 1;
        this.dpr = 1;
        this.q = 2;
        this.t = 0;
        this.unit = 1;
        this.rng = new Rng(65);
        this.farAt = -1;
        this.farAlt = -1e9;
        this.pteros = [];
        this.nextPtero = 3;
        this.puffs = [];
        this.nextPuff = 0;
        this.meteors = [];
        this.nextMeteor = 3;
        /** volcano crater position in backdrop space (fraction of w, fraction of ranges height) */
        this.crater = { x: 0.2, y: 0 };
        /** the painted decor (0.24.9) */
        this.scenery = new PrehistoireScenery();
        this.fx = new PrehistoireFx(this.scenery);
        this.flyers = new PrehistoirePteros(this.scenery);
        this.plate = new PrehistoirePlate(this.scenery);
        // the smoke's textures and its column are made before the painted decor is shown (never during play)
        this.scenery.onPrepare(() => this.fx.prepareTextures());
        this.scenery.onPrepare(() => this.fx.warmUp());
    }
    resize(w, h, dpr, q) {
        this.w = w;
        this.h = h;
        this.dpr = dpr;
        this.q = q;
        this.unit = Math.min(w, h);
        this.scenery.resize(w, h, q);
        this.fx.setQuality(q);
        this.flyers.setQuality(q);
        this.rng = new Rng(65);
        [this.far, this.farCtx] = makeCanvas(w * 0.5, h * 0.5);
        this.farAt = -1;
        this.ranges = this.buildRanges();
        this.hills = this.buildHills();
        this.forest = this.buildForest();
        this.bank = this.buildClouds(12, w * 1.4, h * 0.34, 0.35, 'bank');
        this.deck = this.buildClouds(27, w * 1.5, h * 0.7, 0.33, 'deck');
        this.stars = this.buildStars();
        this.puffs = [];
    }
    /* ================================================================ builders */
    rangeH() { return Math.min(this.h * 0.4, this.unit * 0.75); }
    /** far blue ranges + the volcano cone */
    buildRanges() {
        const d = Math.min(this.dpr, 2);
        const W = this.w * 1.15, H = this.rangeH();
        const [c, g] = makeCanvas(W * d, H * d);
        g.scale(d, d);
        const n = new Noise2D(19);
        // far range, hazy blue
        g.beginPath();
        g.moveTo(0, H);
        for (let x = 0; x <= W; x += 4)
            g.lineTo(x, H * (0.42 + 0.22 * n.fbm(x / W * 4, 0.3, 4)));
        g.lineTo(W, H);
        g.closePath();
        const fr = g.createLinearGradient(0, H * 0.3, 0, H);
        fr.addColorStop(0, '#8fa6bc');
        fr.addColorStop(1, '#b8c6c4');
        g.fillStyle = fr;
        g.fill();
        // volcano: a broad cone with a notched crater, lit on the right
        const vx = W * 0.2, vw = Math.max(W * 0.42, H * 1.5), top = H * 0.06;
        this.crater = { x: vx / W, y: top / H };
        g.beginPath();
        g.moveTo(vx - vw / 2, H);
        g.quadraticCurveTo(vx - vw * 0.18, H * 0.4, vx - vw * 0.07, top + H * 0.02);
        g.lineTo(vx - vw * 0.035, top);
        g.lineTo(vx, top + H * 0.025);
        g.lineTo(vx + vw * 0.04, top);
        g.lineTo(vx + vw * 0.07, top + H * 0.02);
        g.quadraticCurveTo(vx + vw * 0.2, H * 0.45, vx + vw / 2, H);
        g.closePath();
        const vg = g.createLinearGradient(vx - vw / 2, 0, vx + vw / 2, 0);
        vg.addColorStop(0, '#5e6276');
        vg.addColorStop(0.5, '#6e6c7a');
        vg.addColorStop(0.56, '#9a8a86');
        vg.addColorStop(1, '#a89a90');
        g.fillStyle = vg;
        g.fill();
        g.save();
        g.clip();
        // lava rivulets glowing down the slope
        g.strokeStyle = 'rgba(255,120,40,0.55)';
        g.lineWidth = 1.2;
        const r = new Rng(3);
        for (let i = 0; i < 4; i++) {
            let x = vx + r.range(-vw * 0.05, vw * 0.05), y = top + H * 0.03;
            g.beginPath();
            g.moveTo(x, y);
            while (y < H * 0.62) {
                x += r.range(-3, 3) + (x - vx) * 0.04;
                y += r.range(4, 8);
                g.lineTo(x, y);
            }
            g.stroke();
        }
        // erosion streaks
        g.strokeStyle = 'rgba(40,40,60,0.18)';
        for (let i = 0; i < 26; i++) {
            const sx = vx + r.range(-vw * 0.08, vw * 0.08);
            g.beginPath();
            g.moveTo(sx, top + H * 0.05);
            g.lineTo(sx + (sx - vx) * 4, H);
            g.stroke();
        }
        g.restore();
        // nearer range, blue-green
        g.beginPath();
        g.moveTo(0, H);
        for (let x = 0; x <= W; x += 4)
            g.lineTo(x, H * (0.62 + 0.18 * n.fbm(x / W * 6 + 9, 2.1, 4)));
        g.lineTo(W, H);
        g.closePath();
        const nr = g.createLinearGradient(0, H * 0.55, 0, H);
        nr.addColorStop(0, '#6f8f8a');
        nr.addColorStop(1, '#9cb4a4');
        g.fillStyle = nr;
        g.fill();
        // haze at the base
        const hz = g.createLinearGradient(0, H * 0.5, 0, H);
        hz.addColorStop(0, 'rgba(230,224,200,0)');
        hz.addColorStop(1, 'rgba(236,226,196,0.55)');
        g.globalCompositeOperation = 'source-atop';
        g.fillStyle = hz;
        g.fillRect(0, 0, W, H);
        g.globalCompositeOperation = 'source-over';
        return c;
    }
    /** green rolling hills with a river glint and scattered trees */
    buildHills() {
        const d = Math.min(this.dpr, 2);
        const W = this.w * 1.15, H = Math.min(this.h * 0.3, this.unit * 0.55);
        const [c, g] = makeCanvas(W * d, H * d);
        g.scale(d, d);
        const n = new Noise2D(41);
        g.beginPath();
        g.moveTo(0, H);
        for (let x = 0; x <= W; x += 3)
            g.lineTo(x, H * (0.3 + 0.25 * n.fbm(x / W * 3 + 2, 0.7, 4)));
        g.lineTo(W, H);
        g.closePath();
        const hg = g.createLinearGradient(0, 0, 0, H);
        hg.addColorStop(0, '#7fa35a');
        hg.addColorStop(1, '#4e7a3e');
        g.fillStyle = hg;
        g.fill();
        g.save();
        g.clip();
        // sunlit patches
        for (let i = 0; i < 30; i++) {
            const x = (i / 30) * W + n.value(i, 3) * 30, y = H * (0.4 + 0.5 * n.value(i, 7));
            g.fillStyle = `rgba(230,220,140,${0.08 + 0.1 * n.value(i, 1)})`;
            g.beginPath();
            g.ellipse(x, y, 30 + 30 * n.value(i, 2), 6, 0, 0, Math.PI * 2);
            g.fill();
        }
        // a river winding across
        g.strokeStyle = 'rgba(190,226,236,0.75)';
        g.lineWidth = 2.2;
        g.beginPath();
        for (let x = 0; x <= W; x += 6)
            g.lineTo(x, H * (0.72 + 0.1 * Math.sin(x / W * 9)));
        g.stroke();
        // clumps of trees (round crowns, darker)
        const r = new Rng(17);
        for (let i = 0; i < 40; i++) {
            const x = r.next() * W, y = H * r.range(0.4, 0.95), s = r.range(3, 7);
            g.fillStyle = r.next() < 0.5 ? '#3e6a32' : '#2f5a2c';
            g.beginPath();
            g.arc(x, y - s, s, 0, Math.PI * 2);
            g.fill();
        }
        g.restore();
        const hz = g.createLinearGradient(0, 0, 0, H);
        hz.addColorStop(0, 'rgba(230,226,200,0.35)');
        hz.addColorStop(1, 'rgba(230,226,200,0)');
        g.globalCompositeOperation = 'source-atop';
        g.fillStyle = hz;
        g.fillRect(0, 0, W, H);
        g.globalCompositeOperation = 'source-over';
        return c;
    }
    /** near forest silhouette: tree ferns, cycads, tall conifers */
    buildForest() {
        const d = Math.min(this.dpr, 2);
        const W = this.w * 1.15, H = Math.min(this.h * 0.3, this.unit * 0.56);
        const [c, g] = makeCanvas(W * d, H * d);
        g.scale(d, d);
        const r = new Rng(23);
        const base = '#24402a', lit = '#4c7a3a';
        let x = -10;
        while (x < W + 10) {
            const kind = r.next();
            const th = H * r.range(0.45, 0.95);
            if (kind < 0.35) {
                // tall conifer (araucaria-like tiers)
                g.fillStyle = '#3a2a1c';
                g.fillRect(x - 1, H - th, 2, th);
                for (let k = 0; k < 6; k++) {
                    const y = H - th + (th * k) / 7, s = 6 + k * 2.6;
                    g.fillStyle = k % 2 ? base : lit;
                    g.beginPath();
                    g.ellipse(x, y, s, 2.6, 0, 0, Math.PI * 2);
                    g.fill();
                }
            }
            else if (kind < 0.7) {
                // tree fern: thin trunk, drooping fronds
                g.strokeStyle = '#3a2c1c';
                g.lineWidth = 2;
                g.beginPath();
                g.moveTo(x, H);
                g.quadraticCurveTo(x + 4, H - th * 0.5, x, H - th * 0.7);
                g.stroke();
                const cx = x, cy = H - th * 0.7;
                for (let k = 0; k < 9; k++) {
                    const a = -Math.PI / 2 + (k - 4) * 0.36;
                    const L = th * r.range(0.28, 0.38);
                    g.strokeStyle = k % 2 ? lit : base;
                    g.lineWidth = 2.4;
                    g.beginPath();
                    g.moveTo(cx, cy);
                    g.quadraticCurveTo(cx + Math.cos(a) * L * 0.6, cy + Math.sin(a) * L * 0.6 - 4, cx + Math.cos(a) * L, cy + Math.sin(a) * L * 0.3 + L * 0.35);
                    g.stroke();
                }
            }
            else {
                // cycad / bush mound
                const s = r.range(10, 20);
                g.fillStyle = base;
                g.beginPath();
                g.ellipse(x, H - s * 0.4, s * 1.3, s * 0.8, 0, Math.PI, 0);
                g.fill();
                g.strokeStyle = lit;
                g.lineWidth = 1.6;
                for (let k = 0; k < 7; k++) {
                    const a = Math.PI + (k / 6) * Math.PI;
                    g.beginPath();
                    g.moveTo(x, H - s * 0.4);
                    g.lineTo(x + Math.cos(a) * s * 1.5, H - s * 0.4 + Math.sin(a) * s * 1.1);
                    g.stroke();
                }
            }
            x += r.range(10, 26);
        }
        // soft base
        g.fillStyle = base;
        g.fillRect(0, H - 6, W, 6);
        const hz = g.createLinearGradient(0, 0, 0, H);
        hz.addColorStop(0, 'rgba(200,220,190,0.15)');
        hz.addColorStop(1, 'rgba(20,40,24,0.25)');
        g.globalCompositeOperation = 'source-atop';
        g.fillStyle = hz;
        g.fillRect(0, 0, W, H);
        g.globalCompositeOperation = 'source-over';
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
                let d = smoothstep(0.42, 0.62, f * 0.8 + shape * 0.35);
                if (kind === 'bank')
                    d *= smoothstep(0.05, 0.4, v) * (1 - smoothstep(0.82, 0.98, v));
                // ragged, soft cloud base (no straight cut-off line)
                else
                    d *= smoothstep(0.0, 0.16, 1 - v + (f - 0.5) * 0.35);
                if (kind === 'deck')
                    d *= 1 - smoothstep(0.9, 1, v); // nothing left on the last rows: the edge of the image never shows as a line
                let lit = Math.min(1, Math.max(0, 0.4 + (1 - v) * 0.45 + u * 0.25 + (f - 0.5) * 0.6));
                if (kind === 'deck')
                    lit *= 0.75 + 0.25 * (1 - smoothstep(0.6, 1, v)); // greyer underside
                const i = (y * cw + x) * 4;
                // shadow: soft blue-grey; lit: warm cream
                img.data[i] = 150 + 105 * lit;
                img.data[i + 1] = 158 + 88 * lit;
                img.data[i + 2] = 176 + 50 * lit - 30 * lit * lit;
                img.data[i + 3] = 255 * Math.min(1, d) * 0.95;
            }
        }
        g.putImageData(img, 0, 0);
        return c;
    }
    buildStars() {
        const [c, g] = makeCanvas(this.w, this.h);
        const r = new Rng(9);
        const n = Math.round((this.w * this.h) / 2200);
        for (let i = 0; i < n; i++) {
            const m = Math.pow(r.next(), 3);
            g.fillStyle = r.next() < 0.15 ? `rgba(255,214,170,${(0.3 + 0.6 * m).toFixed(2)})` : `rgba(255,255,255,${(0.2 + 0.7 * m).toFixed(2)})`;
            g.beginPath();
            g.arc(r.next() * this.w, r.next() * this.h, 0.4 + m, 0, Math.PI * 2);
            g.fill();
        }
        return c;
    }
    /* ================================================================ update / draw */
    update(dt, view) {
        this.t += dt;
        if (this.scenery.ready) {
            this.fx.update(dt);
            if (view)
                this.flyers.update(dt, view);
        }
        // pterosaurs
        this.nextPtero -= dt;
        if (this.nextPtero <= 0 && this.pteros.length < (this.q === 0 ? 1 : 3)) {
            const dir = this.rng.next() < 0.5 ? 1 : -1;
            this.pteros.push({ x: dir > 0 ? -50 : this.w + 50, y: this.h * this.rng.range(0.12, 0.45), vx: dir * this.rng.range(18, 34), s: this.rng.range(0.6, 1.2), ph: this.rng.next() * 6, glide: this.rng.range(2, 5) });
            this.nextPtero = this.rng.range(4, 10);
        }
        for (const p of this.pteros) {
            p.x += p.vx * dt;
            p.y += Math.sin(this.t * 0.6 + p.ph) * 4 * dt;
        }
        this.pteros = this.pteros.filter((p) => p.x > -120 && p.x < this.w + 120);
        // volcano smoke
        this.nextPuff -= dt;
        if (this.nextPuff <= 0) {
            this.puffs.push({ x: 0, y: 0, r: 4 + this.rng.next() * 4, a: 0.55, vy: this.rng.range(6, 10), vx: this.rng.range(3, 7), life: 0 });
            this.nextPuff = this.q === 0 ? 0.9 : 0.45;
        }
        for (const p of this.puffs) {
            p.life += dt;
            p.y += p.vy * dt;
            p.x += p.vx * dt;
            p.r += 3.2 * dt;
        }
        this.puffs = this.puffs.filter((p) => p.life < 14);
        // meteors (only visible above the clouds)
        this.nextMeteor -= dt;
        if (this.nextMeteor <= 0 && this.meteors.length < 2) {
            this.meteors.push({ x: this.rng.range(0.1, 0.9) * this.w, y: this.rng.range(0.02, 0.3) * this.h, vx: this.rng.range(-160, -90), vy: this.rng.range(60, 110), life: 0 });
            this.nextMeteor = this.rng.range(2.5, 6);
        }
        for (const m of this.meteors) {
            m.life += dt;
            m.x += m.vx * dt;
            m.y += m.vy * dt;
        }
        this.meteors = this.meteors.filter((m) => m.life < 1.2);
    }
    /** 0 in the bright valley .. 1 in the dusk above the sea of clouds (painted decor) */
    duskAt(view) {
        const altPx = Math.max(0, view.altitude * view.proj.s0);
        return smoothstep(this.h * 1.5, this.h * 2.8, altPx);
    }
    draw(ctx, view) {
        if (this.scenery.ready) {
            this.drawPainted(ctx, view);
            return;
        }
        const { w, h, t } = this;
        const altPx = Math.max(0, view.altitude * view.proj.s0);
        const dusk = smoothstep(h * 1.2, h * 2.4, altPx); // 0 bright valley .. 1 dusk above the clouds
        if (this.t - this.farAt > 0.25 || Math.abs(altPx - this.farAlt) > 1.5) {
            this.farAt = this.t;
            this.farAlt = altPx;
            this.paintFar(altPx, dusk);
        }
        ctx.drawImage(this.far, 0, 0, w, h);
        if (dusk > 0.02) {
            ctx.globalAlpha = dusk * 0.9;
            ctx.drawImage(this.stars, 0, (altPx * 0.02) % h, w, h);
            ctx.drawImage(this.stars, 0, ((altPx * 0.02) % h) - h, w, h);
            ctx.globalAlpha = 1;
            // meteors streaking
            for (const m of this.meteors) {
                const a = Math.sin(Math.PI * Math.min(1, m.life / 1.2)) * dusk;
                const tg = ctx.createLinearGradient(m.x, m.y, m.x - m.vx * 0.25, m.y - m.vy * 0.25);
                tg.addColorStop(0, `rgba(255,236,200,${a.toFixed(3)})`);
                tg.addColorStop(1, 'rgba(255,180,120,0)');
                ctx.strokeStyle = tg;
                ctx.lineWidth = 1.6;
                ctx.beginPath();
                ctx.moveTo(m.x, m.y);
                ctx.lineTo(m.x - m.vx * 0.25, m.y - m.vy * 0.25);
                ctx.stroke();
            }
        }
        // sun, high on the right
        const sx = w * 0.8, sy = h * 0.2 + altPx * 0.2;
        if (sy - this.unit * 0.3 < h) {
            const R = this.unit * 0.05;
            const sg = ctx.createRadialGradient(sx, sy, 0, sx, sy, R * 7);
            sg.addColorStop(0, `rgba(255,248,220,${0.95 - dusk * 0.4})`);
            sg.addColorStop(0.18, `rgba(255,224,160,${0.4 - dusk * 0.15})`);
            sg.addColorStop(1, 'rgba(255,200,140,0)');
            ctx.fillStyle = sg;
            ctx.fillRect(sx - R * 7, sy - R * 7, R * 14, R * 14);
            ctx.fillStyle = dusk > 0.5 ? '#ffc890' : '#fffbea';
            ctx.beginPath();
            ctx.arc(sx, sy, R, 0, Math.PI * 2);
            ctx.fill();
        }
        // horizon layers (parallax)
        const rh = this.rangeH();
        const rBase = h * 0.68 + altPx * 0.3;
        ctx.drawImage(this.bank, -w * 0.2 + Math.sin(t * 0.006) * 15, rBase - rh * 0.75, w * 1.4, h * 0.26);
        this.drawSmoke(ctx, rBase - rh);
        this.drawLayer(ctx, this.ranges, rBase);
        // volcano crater glow pulsing
        const cx = -w * 0.075 + this.crater.x * w * 1.15, cy = rBase - rh + this.crater.y * rh;
        if (cy < h + 20) {
            const pulse = 0.6 + 0.4 * Math.sin(t * 1.3) * Math.sin(t * 0.37 + 1);
            const gg = ctx.createRadialGradient(cx, cy + 2, 0, cx, cy + 2, this.unit * 0.06);
            gg.addColorStop(0, `rgba(255,150,60,${(0.7 * pulse).toFixed(3)})`);
            gg.addColorStop(1, 'rgba(255,90,30,0)');
            ctx.fillStyle = gg;
            ctx.fillRect(cx - this.unit * 0.06, cy - this.unit * 0.06, this.unit * 0.12, this.unit * 0.12);
        }
        const hBase = h * 0.72 + altPx * 0.45;
        this.drawLayer(ctx, this.hills, hBase);
        // pterosaurs glide between the hills and the forest
        for (const p of this.pteros)
            this.drawPtero(ctx, p, altPx);
        const fBase = h * 0.77 + altPx * 0.62;
        this.drawLayer(ctx, this.forest, fBase);
        // the cloud deck we climb through
        const k = altPx / (h * 1.6);
        if (k < 0.85) {
            const base = h * (-0.25 + 0.6 * Math.max(0, k) / 0.85);
            ctx.globalAlpha = smoothstep(0.05, 0.4, k) * 0.95;
            ctx.drawImage(this.deck, -w * 0.25 + Math.sin(t * 0.004) * 25, base - h * 0.7, w * 1.5, h * 0.7);
            ctx.globalAlpha = 1;
        }
        if (k > 0.75 && k < 1.3) {
            const fog = 1 - Math.abs(k - 1) / 0.3;
            const fg = ctx.createLinearGradient(0, 0, 0, h);
            fg.addColorStop(0, `rgba(236,226,214,${(0.15 * fog).toFixed(3)})`);
            fg.addColorStop(1, `rgba(222,212,200,${(0.6 * fog).toFixed(3)})`);
            ctx.fillStyle = fg;
            ctx.fillRect(0, 0, w, h);
        }
        if (k > 1) {
            const top = h * Math.min(0.72, 0.5 + (k - 1) * 0.3);
            const drift = Math.sin(t * 0.004) * 25;
            ctx.drawImage(this.deck, -w * 0.25 + drift, top - h * 0.12, w * 1.5, h * 0.32);
            ctx.drawImage(this.deck, -w * 0.4 - drift, top + h * 0.06, w * 1.8, h * 0.4);
            // shading of the sea of clouds below its first puffs: fades in (no straight line across the screen)
            bandBelow(ctx, w, top + h * 0.12, h, h * 0.1, [176, 140, 170, 0.55], [90, 70, 110, 0.95]);
            ctx.drawImage(this.deck, -w * 0.3 + drift * 0.5, top + h * 0.3, w * 1.6, h * 0.45);
            // the volcano's ash column still rises through the sea of clouds, glowing at its foot
            const vx = w * 0.16, vy = top + h * 0.05;
            for (let i = 0; i < 16; i++) {
                const f = i / 15;
                const px = vx + f * f * w * 0.18 + Math.sin(t * 0.3 + i) * 4, py = vy - f * h * 0.34;
                const r = this.unit * (0.04 + 0.08 * f);
                const pg = ctx.createRadialGradient(px, py, 0, px, py, r);
                pg.addColorStop(0, `rgba(96,80,96,${(0.26 * (1 - f * 0.7)).toFixed(3)})`);
                pg.addColorStop(1, 'rgba(96,80,96,0)');
                ctx.fillStyle = pg;
                ctx.fillRect(px - r, py - r, r * 2, r * 2);
            }
        }
    }
    /** the painted valley (0.24.9), back to front; the ground, the pterosaurs and the lianas: DinoWorld.drawGround */
    drawPainted(ctx, view) {
        const sc = this.scenery, fx = this.fx;
        const f = sc.frame(view, this.t);
        const dusk = this.duskAt(view);
        sc.drawSky(ctx, f, dusk);
        if (dusk > 0.02)
            this.drawStars(ctx, f.altPx, dusk);
        sc.drawSun(ctx, f, dusk);
        sc.drawMountains(ctx, f);
        sc.drawClouds(ctx, f, dusk);
        sc.drawVolcano(ctx, f);
        fx.drawLava(ctx, f);
        fx.drawSmoke(ctx, f, dusk);
        sc.drawCliffs(ctx, f);
        fx.drawFalls(ctx, f);
        sc.drawCanopy(ctx, f);
        sc.drawJungle(ctx, f);
        sc.drawValleyMist(ctx, f);
        sc.drawSea(ctx, f, dusk);
        if (!sc.fullColumn) {
            // the animated layer covers only a column around the tower: the ground and the flyers across the width
            this.flyers.draw(ctx, dusk);
            this.plate.draw(ctx, view, sc.bw, this.t, this.q);
        }
    }
    /** stars and falling meteors in the dusk above the sea of clouds */
    drawStars(ctx, altPx, dusk) {
        const h = this.h, w = this.w;
        ctx.globalAlpha = dusk * 0.9;
        ctx.drawImage(this.stars, 0, (altPx * 0.02) % h, w, h);
        ctx.drawImage(this.stars, 0, ((altPx * 0.02) % h) - h, w, h);
        ctx.globalAlpha = 1;
        for (const m of this.meteors) {
            const a = Math.sin(Math.PI * Math.min(1, m.life / 1.2)) * dusk;
            const tg = ctx.createLinearGradient(m.x, m.y, m.x - m.vx * 0.25, m.y - m.vy * 0.25);
            tg.addColorStop(0, `rgba(255,236,200,${a.toFixed(3)})`);
            tg.addColorStop(1, 'rgba(255,180,120,0)');
            ctx.strokeStyle = tg;
            ctx.lineWidth = 1.6;
            ctx.beginPath();
            ctx.moveTo(m.x, m.y);
            ctx.lineTo(m.x - m.vx * 0.25, m.y - m.vy * 0.25);
            ctx.stroke();
        }
    }
    paintFar(altPx, dusk) {
        const { w, h } = this;
        const f = this.farCtx;
        f.setTransform(0.5, 0, 0, 0.5, 0, 0);
        const mix = (a, b) => `rgb(${a.map((v, i) => Math.round(v + (b[i] - v) * dusk)).join(',')})`;
        const sky = f.createLinearGradient(0, 0, 0, h);
        const hz = 0.86 + Math.min(0.1, altPx / h * 0.05);
        sky.addColorStop(0, mix([46, 120, 178], [26, 18, 56]));
        sky.addColorStop(0.45, mix([110, 176, 206], [88, 50, 110]));
        sky.addColorStop(Math.min(0.97, hz - 0.1), mix([206, 222, 210], [210, 110, 100]));
        sky.addColorStop(1, mix([240, 226, 186], [250, 170, 110]));
        f.fillStyle = sky;
        f.fillRect(0, 0, w, h);
        const g = f.createRadialGradient(w * 0.8, h * 0.2, 0, w * 0.8, h * 0.2, Math.max(w, h) * 0.8);
        g.addColorStop(0, `rgba(255,236,190,${0.35 * (1 - dusk * 0.5)})`);
        g.addColorStop(1, 'rgba(255,236,190,0)');
        f.fillStyle = g;
        f.fillRect(0, 0, w, h);
    }
    drawLayer(ctx, img, baseY) {
        const d = Math.min(this.dpr, 2);
        const iw = img.width / d, ih = img.height / d;
        const top = baseY - ih;
        if (top > this.h)
            return;
        ctx.drawImage(img, -this.w * 0.075, top, iw, ih);
        // the layer continues below its image with its own ground colour (no hole when the camera is high, no stretched pixels)
        groundBelow(ctx, img, -this.w * 0.075, baseY, iw, this.h);
    }
    drawSmoke(ctx, rangesTop) {
        const rh = this.rangeH();
        const cx = -this.w * 0.075 + this.crater.x * this.w * 1.15, cy = rangesTop + this.crater.y * rh;
        if (cy - 300 > this.h)
            return;
        for (const p of this.puffs) {
            const a = p.a * Math.min(1, p.life / 1.2) * (1 - p.life / 14);
            if (a <= 0.01)
                continue;
            const x = cx + p.x + Math.sin(p.life * 0.5 + p.r) * 3, y = cy - p.y;
            const g = ctx.createRadialGradient(x, y, 0, x, y, p.r);
            const warm = Math.max(0, 1 - p.life / 2.5);
            g.addColorStop(0, `rgba(${Math.round(110 + 100 * warm)},${Math.round(100 + 30 * warm)},${Math.round(104 - 20 * warm)},${a.toFixed(3)})`);
            g.addColorStop(1, 'rgba(120,112,118,0)');
            ctx.fillStyle = g;
            ctx.fillRect(x - p.r, y - p.r, p.r * 2, p.r * 2);
        }
    }
    drawPtero(ctx, p, altPx) {
        const y = p.y + altPx * 0.35;
        if (y > this.h + 30)
            return;
        const s = 6 * p.s * Math.max(0.8, this.unit / 520);
        // mostly gliding, with a few slow flaps
        const flapping = Math.sin(this.t * 0.5 + p.ph) > 0.4;
        const f = flapping ? Math.sin(this.t * 6 + p.ph) : 0.15;
        const dir = Math.sign(p.vx);
        ctx.save();
        ctx.translate(p.x, y);
        ctx.scale(dir, 1);
        ctx.fillStyle = 'rgba(60,44,54,0.85)';
        ctx.beginPath();
        ctx.moveTo(-s * 0.2, 0);
        ctx.quadraticCurveTo(-s * 1.4, -s * (0.4 + f * 0.9), -s * 2.6, -s * (0.1 + f * 0.6));
        ctx.quadraticCurveTo(-s * 1.4, -s * 0.05, -s * 0.2, s * 0.2);
        ctx.moveTo(s * 0.2, 0);
        ctx.quadraticCurveTo(s * 1.4, -s * (0.4 + f * 0.9), s * 2.6, -s * (0.1 + f * 0.6));
        ctx.quadraticCurveTo(s * 1.4, -s * 0.05, s * 0.2, s * 0.2);
        ctx.fill();
        ctx.beginPath(); // body, head with a backward crest
        ctx.ellipse(0, s * 0.05, s * 0.5, s * 0.18, 0, 0, Math.PI * 2);
        ctx.moveTo(s * 0.4, -s * 0.05);
        ctx.lineTo(s * 1.2, s * 0.08);
        ctx.lineTo(s * 0.45, s * 0.12);
        ctx.moveTo(s * 0.45, -s * 0.05);
        ctx.lineTo(s * 0.05, -s * 0.38);
        ctx.lineTo(s * 0.3, -s * 0.02);
        ctx.fill();
        ctx.restore();
    }
}
