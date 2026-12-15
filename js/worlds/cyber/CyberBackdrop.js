import { Rng } from '../../gameplay/rng.js';
import { Noise2D, makeCanvas, smoothstep } from '../../render/noise.js';
import { bandBelow, groundBelow } from '../../render/decor.js';
export class CyberBackdrop {
    constructor() {
        this.w = 1;
        this.h = 1;
        this.dpr = 1;
        this.q = 2;
        this.t = 0;
        this.unit = 1;
        this.rng = new Rng(77);
        this.farAt = -1;
        this.farAlt = -1e9;
        this.pods = [];
        this.trains = [];
        this.sats = [];
        this.tetherX = 0.7;
    }
    resize(w, h, dpr, q) {
        this.w = w;
        this.h = h;
        this.dpr = dpr;
        this.q = q;
        this.unit = Math.min(w, h);
        this.rng = new Rng(77);
        [this.far, this.farCtx] = makeCanvas(w * 0.5, h * 0.5);
        this.farAt = -1;
        this.skyline = this.buildSkyline();
        this.domes = this.buildDomes();
        this.park = this.buildPark();
        this.bank = this.buildClouds(14, w * 1.4, h * 0.3, 0.35, 'bank');
        this.deck = this.buildClouds(29, w * 1.5, h * 0.7, 0.33, 'deck');
        this.stars = this.buildStars();
        this.pods = [];
        const n = q === 0 ? 5 : 10;
        for (let i = 0; i < n; i++)
            this.pods.push(this.newPod(this.rng.next() * w));
        this.trains = [{ x: this.rng.next() * w, v: w * 0.12, len: 0.22 }];
        this.sats = [{ x: w * 0.3, y: h * 0.18, v: 6 }, { x: w * 0.8, y: h * 0.32, v: -4 }];
    }
    newPod(x) {
        const lane = Math.floor(this.rng.next() * 4);
        return { x, lane, v: (lane % 2 ? -1 : 1) * this.rng.range(30, 60) * (this.unit / 500), s: this.rng.range(0.8, 1.2), hue: this.rng.next() };
    }
    /* ================================================================ builders */
    layerH(f, cap) { return Math.min(this.h * f, this.unit * cap); }
    buildSkyline() {
        const d = Math.min(this.dpr, 2);
        const W = this.w * 1.15, H = this.layerH(0.46, 0.85);
        const [c, g] = makeCanvas(W * d, H * d);
        g.scale(d, d);
        const r = new Rng(5);
        const towers = [];
        let x = 0;
        while (x < W) {
            const big = r.next() < 0.12;
            const tw = Math.max(8, W * (big ? r.range(0.035, 0.05) : r.range(0.008, 0.022)));
            const th = H * (big ? r.range(0.55, 0.8) : Math.pow(r.next(), 1.4) * 0.7 + 0.18);
            towers.push([x, tw, th]);
            x += tw + Math.max(3, W * r.range(0.004, 0.03));
        }
        this.tetherX = 0.66;
        for (const [tx, tw, th] of towers) {
            const tg = g.createLinearGradient(tx, 0, tx + tw, 0);
            tg.addColorStop(0, '#c4d4e2');
            tg.addColorStop(0.6, '#eef4fa');
            tg.addColorStop(1, '#ffffff');
            g.fillStyle = tg;
            g.beginPath();
            const top = H - th, rad = tw / 2;
            g.moveTo(tx, H);
            g.lineTo(tx, top + rad);
            g.quadraticCurveTo(tx, top, tx + rad, top);
            g.quadraticCurveTo(tx + tw, top, tx + tw, top + rad);
            g.lineTo(tx + tw, H);
            g.closePath();
            g.fill();
            // glass bands catching the sky
            g.fillStyle = 'rgba(120,190,230,0.35)';
            for (let y = top + rad + 3; y < H; y += 5)
                g.fillRect(tx + 1, y, tw - 2, 1.4);
            if (r.next() < 0.35) {
                g.fillStyle = '#e8f2fa';
                g.fillRect(tx + tw / 2 - 0.5, top - th * 0.12, 1, th * 0.12);
            }
            if (r.next() < 0.3) {
                g.fillStyle = 'rgba(110,190,90,0.7)';
                g.fillRect(tx, top + th * 0.4, tw, 2);
            }
        }
        // sky-bridges between neighbours
        g.fillStyle = 'rgba(255,255,255,0.9)';
        for (let i = 0; i < towers.length - 1; i++) {
            if (r.next() < 0.3) {
                const [ax, aw, ah] = towers[i], [bx, , bh] = towers[i + 1];
                const y = H - Math.min(ah, bh) * r.range(0.4, 0.8);
                g.fillRect(ax + aw, y, bx - ax - aw, 2);
            }
        }
        // the elevator's ground station
        const ex = W * this.tetherX;
        g.fillStyle = '#ffffff';
        g.beginPath();
        g.moveTo(ex - 24, H);
        g.lineTo(ex - 5, H * 0.35);
        g.lineTo(ex + 5, H * 0.35);
        g.lineTo(ex + 24, H);
        g.fill();
        // haze at the base (only on drawn pixels)
        const hz = g.createLinearGradient(0, H * 0.3, 0, H);
        hz.addColorStop(0, 'rgba(220,240,250,0)');
        hz.addColorStop(1, 'rgba(226,244,252,0.6)');
        g.globalCompositeOperation = 'source-atop';
        g.fillStyle = hz;
        g.fillRect(0, 0, W, H);
        g.globalCompositeOperation = 'source-over';
        return c;
    }
    buildDomes() {
        const d = Math.min(this.dpr, 2);
        const W = this.w * 1.15, H = this.layerH(0.24, 0.45);
        const [c, g] = makeCanvas(W * d, H * d);
        g.scale(d, d);
        const r = new Rng(8);
        // low white terraces
        g.fillStyle = '#e4edf4';
        g.fillRect(0, H * 0.7, W, H * 0.3);
        let x = r.range(0, 40);
        while (x < W) {
            const rad = r.range(18, 42);
            const dg = g.createRadialGradient(x - rad * 0.3, H * 0.7 - rad * 0.6, 2, x, H * 0.7, rad);
            dg.addColorStop(0, 'rgba(255,255,255,0.95)');
            dg.addColorStop(0.5, 'rgba(160,220,240,0.75)');
            dg.addColorStop(1, 'rgba(90,160,190,0.8)');
            g.fillStyle = dg;
            g.beginPath();
            g.arc(x, H * 0.7, rad, Math.PI, 0);
            g.fill();
            g.fillStyle = 'rgba(80,150,70,0.65)';
            g.beginPath();
            g.ellipse(x, H * 0.7, rad * 0.8, rad * 0.25, 0, Math.PI, 0);
            g.fill();
            g.strokeStyle = 'rgba(255,255,255,0.7)';
            g.lineWidth = 0.8;
            for (let k = 1; k < 4; k++) {
                g.beginPath();
                g.ellipse(x, H * 0.7, rad * (k / 4), rad, 0, Math.PI, 0);
                g.stroke();
            }
            x += rad * 2 + r.range(30, 90);
        }
        // elevated maglev viaduct (the train runs on top of it at runtime)
        g.fillStyle = '#f6fafc';
        g.fillRect(0, H * 0.38, W, H * 0.05);
        for (let px = 10; px < W; px += 46)
            g.fillRect(px, H * 0.43, 3, H * 0.3);
        g.fillStyle = '#7ef0ff';
        g.fillRect(0, H * 0.43, W, 1);
        return c;
    }
    buildPark() {
        const d = Math.min(this.dpr, 2);
        const W = this.w * 1.15, H = this.layerH(0.2, 0.38);
        const [c, g] = makeCanvas(W * d, H * d);
        g.scale(d, d);
        const r = new Rng(11);
        g.fillStyle = '#8cc46c';
        g.fillRect(0, H * 0.75, W, H * 0.25);
        let x = 0;
        while (x < W) {
            const s = r.range(7, 15);
            if (r.next() < 0.25) {
                // low white pavilion with a green roof
                const pw = r.range(30, 60);
                g.fillStyle = '#f4f8fa';
                g.fillRect(x, H * 0.75 - s * 1.2, pw, s * 1.2);
                g.fillStyle = '#6cb04a';
                g.fillRect(x - 2, H * 0.75 - s * 1.3, pw + 4, s * 0.25);
                g.fillStyle = 'rgba(120,190,230,0.6)';
                g.fillRect(x + 3, H * 0.75 - s * 0.8, pw - 6, s * 0.4);
                x += pw + 6;
                continue;
            }
            g.fillStyle = '#5a4a3a';
            g.fillRect(x - 0.6, H * 0.75 - s * 1.2, 1.2, s * 1.2);
            g.fillStyle = r.next() < 0.5 ? '#4f9e45' : '#68b450';
            g.beginPath();
            g.arc(x, H * 0.75 - s * 1.4, s, 0, Math.PI * 2);
            g.fill();
            g.fillStyle = 'rgba(255,255,220,0.25)';
            g.beginPath();
            g.arc(x + s * 0.3, H * 0.75 - s * 1.7, s * 0.45, 0, Math.PI * 2);
            g.fill();
            x += s * r.range(1.2, 2);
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
                let d = smoothstep(0.45, 0.64, f * 0.8 + shape * 0.35);
                if (kind === 'bank')
                    d *= smoothstep(0.05, 0.4, v) * (1 - smoothstep(0.82, 0.98, v));
                else
                    d *= smoothstep(0.0, 0.16, 1 - v + (f - 0.5) * 0.35);
                if (kind === 'deck')
                    d *= 1 - smoothstep(0.9, 1, v); // nothing left on the last rows: the edge of the image never shows as a line
                const lit = Math.min(1, Math.max(0, 0.55 + (1 - v) * 0.4 + (f - 0.5) * 0.5));
                const i = (y * cw + x) * 4;
                img.data[i] = 190 + 65 * lit;
                img.data[i + 1] = 206 + 49 * lit;
                img.data[i + 2] = 226 + 29 * lit;
                img.data[i + 3] = 255 * Math.min(1, d) * 0.92;
            }
        }
        g.putImageData(img, 0, 0);
        return c;
    }
    buildStars() {
        const [c, g] = makeCanvas(this.w, this.h);
        const r = new Rng(19);
        const n = Math.round((this.w * this.h) / 3000);
        for (let i = 0; i < n; i++) {
            const m = Math.pow(r.next(), 3);
            g.fillStyle = `rgba(230,240,255,${(0.2 + 0.7 * m).toFixed(2)})`;
            g.beginPath();
            g.arc(r.next() * this.w, r.next() * this.h, 0.4 + m * 0.9, 0, Math.PI * 2);
            g.fill();
        }
        return c;
    }
    /* ================================================================ update / draw */
    update(dt) {
        this.t += dt;
        for (const p of this.pods) {
            p.x += p.v * dt;
            if (p.x < -40 || p.x > this.w + 40)
                Object.assign(p, this.newPod(p.v > 0 ? -30 : this.w + 30), { v: p.v });
        }
        for (const tr of this.trains) {
            tr.x += tr.v * dt;
            if (tr.x > this.w * 1.6)
                tr.x = -this.w * 0.5;
        }
        for (const s of this.sats) {
            s.x += s.v * dt;
            if (s.x > this.w + 20)
                s.x = -20;
            if (s.x < -20)
                s.x = this.w + 20;
        }
    }
    draw(ctx, view) {
        const { w, h, t } = this;
        const altPx = Math.max(0, view.altitude * view.proj.s0);
        const strat = smoothstep(h * 1.2, h * 2.6, altPx); // 0 clear day .. 1 stratosphere
        if (this.t - this.farAt > 0.25 || Math.abs(altPx - this.farAlt) > 1.5) {
            this.farAt = this.t;
            this.farAlt = altPx;
            this.paintFar(strat);
        }
        ctx.drawImage(this.far, 0, 0, w, h);
        if (strat > 0.02) {
            ctx.globalAlpha = strat * 0.85;
            ctx.drawImage(this.stars, 0, 0, w, h);
            ctx.globalAlpha = 1;
        }
        // orbital ring: a thin bright ellipse arcing over the city (stronger as the sky darkens)
        const ringY = h * 0.55 + altPx * 0.12;
        if (ringY - h * 0.6 < h) {
            ctx.save();
            ctx.globalAlpha = 0.28 + 0.5 * strat;
            ctx.strokeStyle = '#e8f6ff';
            ctx.lineWidth = Math.max(1.2, this.unit * 0.004);
            ctx.beginPath();
            ctx.ellipse(w * 0.5, ringY, w * 0.95, h * 0.5, -0.08, Math.PI * 1.08, Math.PI * 1.92);
            ctx.stroke();
            ctx.globalAlpha *= 0.5;
            ctx.lineWidth *= 3;
            ctx.strokeStyle = 'rgba(126,240,255,0.5)';
            ctx.stroke();
            ctx.restore();
        }
        for (const s of this.sats) {
            const y = s.y + altPx * 0.08;
            if (y > h)
                continue;
            ctx.fillStyle = `rgba(255,255,255,${(0.3 + 0.6 * strat).toFixed(2)})`;
            ctx.fillRect(s.x - 3, y, 6, 1.5);
            ctx.fillRect(s.x - 0.8, y - 1, 1.6, 3.5);
        }
        // sun
        const sx = w * 0.8, sy = h * 0.18 + altPx * 0.15;
        if (sy - this.unit * 0.3 < h) {
            const R = this.unit * 0.045;
            const sg = ctx.createRadialGradient(sx, sy, 0, sx, sy, R * 8);
            sg.addColorStop(0, 'rgba(255,255,255,0.95)');
            sg.addColorStop(0.15, 'rgba(240,250,255,0.45)');
            sg.addColorStop(1, 'rgba(220,240,255,0)');
            ctx.fillStyle = sg;
            ctx.fillRect(sx - R * 8, sy - R * 8, R * 16, R * 16);
            ctx.fillStyle = '#ffffff';
            ctx.beginPath();
            ctx.arc(sx, sy, R, 0, Math.PI * 2);
            ctx.fill();
        }
        // horizon layers
        const sH = this.layerH(0.46, 0.85);
        const sBase = h * 0.7 + altPx * 0.3;
        ctx.drawImage(this.bank, -w * 0.2 + Math.sin(t * 0.006) * 15, sBase - sH * 0.55, w * 1.4, h * 0.24);
        // space-elevator tether: from the station up to the top of the sky, with a climber gliding on it
        const ex = -w * 0.075 + this.tetherX * w * 1.15;
        const eTop = sBase - sH * 0.65;
        if (eTop > -10) {
            const tg = ctx.createLinearGradient(0, 0, 0, eTop);
            tg.addColorStop(0, 'rgba(255,255,255,0.15)');
            tg.addColorStop(1, 'rgba(255,255,255,0.85)');
            ctx.fillStyle = tg;
            ctx.fillRect(ex - 0.8, 0, 1.6, eTop);
            const cy = ((t * 0.04) % 1) * eTop;
            ctx.fillStyle = '#ffffff';
            ctx.fillRect(ex - 2.5, eTop - cy - 4, 5, 8);
            ctx.fillStyle = 'rgba(126,240,255,0.8)';
            ctx.fillRect(ex - 2.5, eTop - cy + 2, 5, 1.2);
        }
        else {
            ctx.fillStyle = 'rgba(255,255,255,0.5)';
            ctx.fillRect(ex - 0.8, 0, 1.6, h);
        }
        this.drawLayer(ctx, this.skyline, sBase);
        const dH = this.layerH(0.24, 0.45);
        const dBase = h * 0.74 + altPx * 0.45;
        this.drawLayer(ctx, this.domes, dBase);
        // maglev train on the viaduct
        const ty = dBase - dH + dH * 0.38;
        if (ty < h) {
            for (const tr of this.trains) {
                const L = w * tr.len;
                const tg = ctx.createLinearGradient(tr.x - L, 0, tr.x, 0);
                tg.addColorStop(0, 'rgba(255,255,255,0.0)');
                tg.addColorStop(0.15, '#f8fbff');
                tg.addColorStop(1, '#ffffff');
                ctx.fillStyle = tg;
                ctx.beginPath();
                ctx.moveTo(tr.x - L, ty);
                ctx.lineTo(tr.x - 6, ty - dH * 0.06);
                ctx.quadraticCurveTo(tr.x + 4, ty - dH * 0.05, tr.x + 6, ty);
                ctx.closePath();
                ctx.fill();
                ctx.fillStyle = 'rgba(60,140,190,0.8)';
                ctx.fillRect(tr.x - L * 0.85, ty - dH * 0.035, L * 0.8, Math.max(1, dH * 0.012));
            }
        }
        // flying capsules in four lanes
        for (const p of this.pods) {
            const ly = h * (0.3 + p.lane * 0.08) + altPx * (0.35 + p.lane * 0.03);
            if (ly > h + 10)
                continue;
            const s = 4.5 * p.s * Math.max(0.8, this.unit / 520);
            const dir = Math.sign(p.v);
            const trail = ctx.createLinearGradient(p.x - dir * s * 8, 0, p.x, 0);
            trail.addColorStop(0, 'rgba(126,240,255,0)');
            trail.addColorStop(1, p.hue < 0.5 ? 'rgba(126,240,255,0.55)' : 'rgba(255,200,240,0.55)');
            ctx.fillStyle = trail;
            ctx.fillRect(Math.min(p.x, p.x - dir * s * 8), ly - 0.6, s * 8, 1.2);
            ctx.fillStyle = '#ffffff';
            ctx.beginPath();
            ctx.ellipse(p.x, ly, s * 1.4, s * 0.55, 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = 'rgba(80,160,210,0.9)';
            ctx.beginPath();
            ctx.ellipse(p.x + dir * s * 0.4, ly - s * 0.12, s * 0.6, s * 0.28, 0, 0, Math.PI * 2);
            ctx.fill();
        }
        const pBase = h * 0.78 + altPx * 0.62;
        this.drawLayer(ctx, this.park, pBase);
        // the cloud deck we climb through, and the sea of clouds above it
        const k = altPx / (h * 1.6);
        if (k < 0.85) {
            const base = h * (-0.25 + 0.6 * Math.max(0, k) / 0.85);
            ctx.globalAlpha = smoothstep(0.05, 0.4, k) * 0.9;
            ctx.drawImage(this.deck, -w * 0.25 + Math.sin(t * 0.004) * 25, base - h * 0.7, w * 1.5, h * 0.7);
            ctx.globalAlpha = 1;
        }
        if (k > 0.75 && k < 1.3) {
            const fog = 1 - Math.abs(k - 1) / 0.3;
            ctx.fillStyle = `rgba(236,244,252,${(0.45 * fog).toFixed(3)})`;
            ctx.fillRect(0, 0, w, h);
        }
        if (k > 1) {
            const top = h * Math.min(0.74, 0.52 + (k - 1) * 0.3);
            const drift = Math.sin(t * 0.004) * 25;
            // the curvature of the Earth glowing at the edge of the sea of clouds
            const glow = ctx.createLinearGradient(0, top - h * 0.12, 0, top + h * 0.05);
            glow.addColorStop(0, 'rgba(126,200,255,0)');
            glow.addColorStop(0.72, 'rgba(170,225,255,0.55)');
            glow.addColorStop(1, 'rgba(170,225,255,0)'); // fades out at its foot too: no edge between the puffs
            ctx.fillStyle = glow;
            ctx.fillRect(0, top - h * 0.12, w, h * 0.17);
            ctx.drawImage(this.deck, -w * 0.25 + drift, top - h * 0.1, w * 1.5, h * 0.3);
            ctx.drawImage(this.deck, -w * 0.4 - drift, top + h * 0.06, w * 1.8, h * 0.4);
            // shading of the sea of clouds below its first puffs: fades in (no straight line across the screen)
            bandBelow(ctx, w, top + h * 0.12, h, h * 0.1, [200, 222, 240, 0.6], [150, 180, 210, 0.95]);
            ctx.drawImage(this.deck, -w * 0.3 + drift * 0.5, top + h * 0.3, w * 1.6, h * 0.45);
        }
    }
    paintFar(strat) {
        const { w, h } = this;
        const f = this.farCtx;
        f.setTransform(0.5, 0, 0, 0.5, 0, 0);
        const mix = (a, b) => `rgb(${a.map((v, i) => Math.round(v + (b[i] - v) * strat)).join(',')})`;
        const sky = f.createLinearGradient(0, 0, 0, h);
        sky.addColorStop(0, mix([40, 132, 214], [8, 12, 40]));
        sky.addColorStop(0.5, mix([118, 196, 238], [30, 46, 110]));
        sky.addColorStop(0.85, mix([206, 236, 250], [86, 130, 200]));
        sky.addColorStop(1, mix([240, 248, 252], [150, 200, 240]));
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
