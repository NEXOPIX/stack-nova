import { Rng } from '../../gameplay/rng.js';
import { Noise2D, makeCanvas, smoothstep } from '../../render/noise.js';
import { bandBelow } from '../../render/decor.js';
import { ModerneScenery } from './ModerneScenery.js';
export class MetroBackdrop {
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
        this.planes = [];
        this.nextPlane = 4;
        this.flocks = [];
        this.nextFlock = 2;
        this.skyFlocks = [];
        this.nextSkyFlock = 1.5;
        this.aviation = [];
        this.cars = [];
        this.scenery = new ModerneScenery();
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
        this.cirrus = this.buildClouds(3, w * 1.4, h * 0.5, 0.25, 'cirrus');
        this.bank = this.buildClouds(9, w * 1.4, h * 0.34, 0.35, 'bank');
        this.deck = this.buildClouds(21, w * 1.5, h * 0.7, 0.33, 'deck');
        this.stars = this.buildStars();
        this.aviation = [];
        this.skyFar = this.buildSkyline(0);
        this.skyNear = this.buildSkyline(1);
        this.cars = [];
        const n = q === 0 ? 6 : 14;
        for (let i = 0; i < n; i++)
            this.cars.push({ x: this.rng.range(-1, 1), v: this.rng.range(0.05, 0.12) * (i % 2 ? 1 : -1), lane: i % 2, c: i % 2 ? '#ffe6b0' : '#ff5a4a' });
        this.scenery.resize(w, h, q);
    }
    /* ================================================================ builders */
    /** clouds from thresholded fBm, lit from the right and from below by the low sun */
    buildClouds(seed, W, H, scale, kind) {
        const sc = this.q === 0 ? scale * 0.7 : scale;
        const cw = Math.ceil(W * sc), ch = Math.ceil(H * sc);
        const [c, g] = makeCanvas(cw, ch);
        const img = g.createImageData(cw, ch);
        const n = new Noise2D(seed);
        for (let y = 0; y < ch; y++) {
            for (let x = 0; x < cw; x++) {
                const u = x / cw, v = y / ch;
                let d, lit;
                if (kind === 'cirrus') {
                    d = n.fbm(u * 3, v * 18 + n.fbm(u * 2, v * 3, 3) * 2, 4);
                    d = smoothstep(0.55, 0.8, d) * smoothstep(0, 0.3, v) * (1 - smoothstep(0.6, 1, v));
                    lit = 0.6 + 0.4 * u;
                }
                else {
                    // soft cumulus: low-frequency body + gentle detail, flat base, lit from the top and the sun side
                    const f = n.fbm(u * 2.2, v * 1.6, 4) * 0.75 + n.fbm(u * 6, v * 4, 3) * 0.25;
                    const shape = kind === 'deck' ? smoothstep(0.0, 0.5, v) : 1 - Math.abs(v - 0.55) * 1.8;
                    d = smoothstep(0.42, 0.62, f * 0.8 + shape * 0.35);
                    if (kind === 'bank')
                        d *= smoothstep(0.05, 0.4, v) * (1 - smoothstep(0.82, 0.98, v));
                    else
                        d *= smoothstep(0.0, 0.16, 1 - v + (f - 0.5) * 0.35); // soft, ragged base, as in the other worlds
                    if (kind === 'deck')
                        d *= 1 - smoothstep(0.9, 1, v); // nothing left on the last rows: the edge of the image never shows as a line
                    lit = Math.min(1, Math.max(0, 0.35 + (1 - v) * 0.45 + u * 0.3 + (f - 0.5) * 0.6));
                }
                const i = (y * cw + x) * 4;
                // shadowed violet-blue -> sunlit peach/gold
                img.data[i] = 96 + 159 * lit;
                img.data[i + 1] = 92 + 104 * lit;
                img.data[i + 2] = 150 + 10 * lit - 30 * lit * lit;
                img.data[i + 3] = 255 * Math.min(1, d) * (kind === 'cirrus' ? 0.55 : 0.95);
            }
        }
        g.putImageData(img, 0, 0);
        return c;
    }
    buildStars() {
        const [c, g] = makeCanvas(this.w, this.h);
        const r = new Rng(5);
        const n = Math.round((this.w * this.h) / 2400);
        for (let i = 0; i < n; i++) {
            const m = Math.pow(r.next(), 3);
            g.fillStyle = `rgba(255,255,255,${(0.2 + 0.7 * m).toFixed(2)})`;
            g.beginPath();
            g.arc(r.next() * this.w, r.next() * this.h, 0.4 + m, 0, Math.PI * 2);
            g.fill();
        }
        return c;
    }
    /** contemporary skyline: glass towers catching the sunset on their right faces */
    buildSkyline(layer) {
        const d = Math.min(this.dpr, 2);
        const W = this.w * 1.15, H = Math.min(this.h * (layer ? 0.36 : 0.44), this.unit * (layer ? 0.66 : 0.82));
        const [c, g] = makeCanvas(W * d, H * d);
        g.scale(d, d);
        const r = new Rng(layer ? 31 : 62);
        const haze = layer ? 0 : 0.45;
        let x = -6;
        while (x < W) {
            const kind = r.next();
            const bw = r.range(18, 48) * (layer ? 1 : 0.75);
            const bh = H * r.range(0.3, 0.95) * (kind > 0.85 ? 1.05 : 1);
            const top = H - bh;
            // body: blue-grey glass or concrete, lit face toward the sun
            const glass = kind < 0.55;
            const body = g.createLinearGradient(x, 0, x + bw, 0);
            const shade = glass ? (layer ? '#2a3550' : '#5a6488') : (layer ? '#3a3640' : '#6e6a80');
            const lit = glass ? (layer ? '#c98a6a' : '#d9a088') : (layer ? '#a07a68' : '#b8a094');
            body.addColorStop(0, shade);
            body.addColorStop(0.62, shade);
            body.addColorStop(0.64, lit);
            body.addColorStop(1, lit);
            g.fillStyle = body;
            g.beginPath();
            if (kind < 0.2) {
                // slanted crown
                g.moveTo(x, H);
                g.lineTo(x, top + bw * 0.4);
                g.lineTo(x + bw, top);
                g.lineTo(x + bw, H);
            }
            else if (kind < 0.35) {
                // stepped
                g.moveTo(x, H);
                g.lineTo(x, top + bh * 0.15);
                g.lineTo(x + bw * 0.2, top + bh * 0.15);
                g.lineTo(x + bw * 0.2, top);
                g.lineTo(x + bw * 0.8, top);
                g.lineTo(x + bw * 0.8, top + bh * 0.1);
                g.lineTo(x + bw, top + bh * 0.1);
                g.lineTo(x + bw, H);
            }
            else if (kind < 0.45) {
                // tower with spire
                g.moveTo(x, H);
                g.lineTo(x, top);
                g.lineTo(x + bw * 0.45, top);
                g.lineTo(x + bw * 0.5, top - bh * 0.18);
                g.lineTo(x + bw * 0.55, top);
                g.lineTo(x + bw, top);
                g.lineTo(x + bw, H);
                this.aviation.push({ x: x + bw * 0.5, y: top - bh * 0.18, layer, ph: r.next() * 6 });
            }
            else {
                g.rect(x, top, bw, bh);
            }
            g.closePath();
            g.fill();
            // window grid: warm interiors switching on at dusk
            g.save();
            g.clip();
            const rowH = layer ? 5 : 4;
            const cols = Math.max(2, Math.floor(bw / (layer ? 4.5 : 3.6)));
            for (let yy = top + 3; yy < H - 2; yy += rowH) {
                if (glass) {
                    g.fillStyle = 'rgba(255,255,255,0.05)';
                    g.fillRect(x, yy, bw, 0.6);
                }
                for (let k = 0; k < cols; k++) {
                    if (r.next() > (layer ? 0.32 : 0.2))
                        continue;
                    g.fillStyle = r.next() < 0.75 ? '#ffd9a0' : '#e8eeff';
                    g.globalAlpha = r.range(0.35, 0.9) * (layer ? 1 : 0.6);
                    g.fillRect(x + 1 + k * ((bw - 2) / cols), yy + 1, layer ? 1.6 : 1.2, layer ? 2 : 1.5);
                }
                g.globalAlpha = 1;
            }
            // sun glint on the glass
            if (glass && r.next() < 0.5) {
                const gl = g.createLinearGradient(0, top, 0, top + bh * 0.5);
                gl.addColorStop(0, 'rgba(255,214,150,0.5)');
                gl.addColorStop(1, 'rgba(255,214,150,0)');
                g.fillStyle = gl;
                g.fillRect(x + bw * 0.64, top, bw * 0.36, bh * 0.5);
            }
            g.restore();
            if (r.next() < 0.35)
                this.aviation.push({ x: x + bw / 2, y: top - 1, layer, ph: r.next() * 6 });
            x += bw + r.range(-3, layer ? 6 : 4);
        }
        // atmospheric haze at the base (warm) and over the far layer — on the buildings only (source-atop, as in the
        // other worlds): over the whole bitmap it tinted the empty sky too, and the top of the bitmap showed as a
        // straight line across the screen (0.24.2)
        g.globalCompositeOperation = 'source-atop';
        const fog = g.createLinearGradient(0, H * 0.3, 0, H);
        fog.addColorStop(0, `rgba(240,170,140,${haze * 0.2})`);
        fog.addColorStop(1, layer ? 'rgba(60,50,80,0.75)' : 'rgba(230,160,140,0.55)');
        g.fillStyle = fog;
        g.fillRect(0, 0, W, H);
        if (!layer) {
            g.fillStyle = 'rgba(210,150,150,0.25)';
            g.fillRect(0, 0, W, H);
        }
        g.globalCompositeOperation = 'source-over';
        return c;
    }
    /* ================================================================ update / draw */
    update(dt) {
        this.t += dt;
        this.nextPlane -= dt;
        if (this.nextPlane <= 0 && this.planes.length < 2) {
            const dir = this.rng.next() < 0.5 ? 1 : -1;
            this.planes.push({ x: dir > 0 ? -60 : this.w + 60, y: this.h * this.rng.range(0.06, 0.32), vx: dir * this.rng.range(22, 40), s: this.rng.range(0.6, 1), trail: this.rng.next() < 0.7 ? 1 : 0 });
            this.nextPlane = this.rng.range(7, 14);
        }
        for (const p of this.planes)
            p.x += p.vx * dt;
        this.planes = this.planes.filter((p) => p.x > -400 && p.x < this.w + 400);
        this.nextFlock -= dt;
        if (this.nextFlock <= 0 && this.flocks.length < 1 && this.q > 0) {
            const dir = this.rng.next() < 0.5 ? 1 : -1;
            const birds = Array.from({ length: 7 }, (_, i) => ({ dx: -Math.abs(i - 3) * 9 * dir, dy: Math.abs(i - 3) * 5 + this.rng.range(-2, 2), ph: this.rng.next() * 6 }));
            this.flocks.push({ x: dir > 0 ? -60 : this.w + 60, y: this.h * this.rng.range(0.4, 0.6), vx: dir * this.rng.range(28, 40), birds });
            this.nextFlock = this.rng.range(10, 20);
        }
        for (const f of this.flocks)
            f.x += f.vx * dt;
        this.flocks = this.flocks.filter((f) => f.x > -120 && f.x < this.w + 120);
        // the painted decor's flocks: they cross the sky visible on the screen, whatever the height, at three depths
        this.nextSkyFlock -= dt;
        if (this.nextSkyFlock <= 0 && this.skyFlocks.length < (this.q === 0 ? 1 : 3)) {
            const dir = this.rng.next() < 0.5 ? 1 : -1;
            const d = [0.55, 0.8, 1.1][Math.floor(this.rng.next() * 3)];
            this.skyFlocks.push({ x: dir > 0 ? -60 : this.w + 60, y: this.h * this.rng.range(0.08, 0.62), v: dir * this.rng.range(16, 28) * (0.6 + 0.4 * d), n: 5 + Math.floor(this.rng.next() * 5), ph: this.rng.next() * 6, d });
            this.nextSkyFlock = this.rng.range(4, 9);
        }
        for (const f of this.skyFlocks)
            f.x += f.v * dt;
        this.skyFlocks = this.skyFlocks.filter((f) => f.x > -160 && f.x < this.w + 160);
    }
    /** flocks in V formation (the Médiéval world's drawing), scaled and veiled by their distance */
    drawSkyFlocks(ctx, night) {
        const t = this.t;
        for (const f of this.skyFlocks) {
            const dir = Math.sign(f.v), k = f.d;
            ctx.strokeStyle = `rgba(${Math.round(60 - 30 * night)},${Math.round(46 - 20 * night)},${Math.round(64 - 10 * night)},${(0.4 + 0.35 * k).toFixed(3)})`;
            ctx.lineWidth = 1.2 * k;
            for (let i = 0; i < f.n; i++) {
                const row = Math.ceil(i / 2), side = i % 2 ? 1 : -1;
                const bx = f.x - dir * row * 9 * k, by = f.y + side * row * 5 * k;
                const flap = Math.sin(t * 7 + f.ph + i) * 2.5 * k;
                ctx.beginPath();
                ctx.moveTo(bx - 4 * k, by - flap);
                ctx.quadraticCurveTo(bx - 2 * k, by - 2 * k, bx, by);
                ctx.quadraticCurveTo(bx + 2 * k, by - 2 * k, bx + 4 * k, by - flap);
                ctx.stroke();
            }
        }
    }
    draw(ctx, view) {
        const { w, h, t } = this;
        const altPx = Math.max(0, view.altitude * view.proj.s0);
        const night = smoothstep(h * 1.2, h * 2.4, altPx); // 0 golden hour .. 1 night above the clouds
        if (this.scenery.ready) {
            this.scenery.draw(ctx, altPx, night, t, {
                afterSky: () => { this.drawStars(ctx, altPx, night); this.drawPlanes(ctx, altPx); },
                afterFar: () => this.drawSkyFlocks(ctx, night),
            });
            this.drawCloudDeck(ctx, altPx);
            return;
        }
        if (this.t - this.farAt > 0.25 || Math.abs(altPx - this.farAlt) > 1.5) {
            this.farAt = this.t;
            this.farAlt = altPx;
            this.paintFar(altPx, night);
        }
        ctx.drawImage(this.far, 0, 0, w, h);
        this.drawStars(ctx, altPx, night);
        // high cirrus
        ctx.globalAlpha = 0.85 * (1 - night * 0.6);
        ctx.drawImage(this.cirrus, -w * 0.2 + Math.sin(t * 0.01) * 20, h * 0.02 + altPx * 0.05, w * 1.4, h * 0.5);
        ctx.globalAlpha = 1;
        this.drawPlanes(ctx, altPx);
        this.drawProceduralCity(ctx, altPx);
        this.drawCloudDeck(ctx, altPx);
    }
    /** stars fade in above the clouds */
    drawStars(ctx, altPx, night) {
        const { w, h } = this;
        if (night > 0.02) {
            ctx.globalAlpha = night * 0.9;
            ctx.drawImage(this.stars, 0, (altPx * 0.02) % h, w, h);
            ctx.drawImage(this.stars, 0, ((altPx * 0.02) % h) - h, w, h);
            ctx.globalAlpha = 1;
        }
    }
    /** planes with contrails and blinking lights */
    drawPlanes(ctx, altPx) {
        const t = this.t;
        for (const p of this.planes) {
            // painted decor: planes stay in the sky visible at any height (the procedural one keeps its former motion)
            const y = p.y + (this.scenery.ready ? Math.min(altPx * 0.08, this.h * 0.2) : altPx * 0.08);
            if (p.trail) {
                const tg = ctx.createLinearGradient(p.x, y, p.x - Math.sign(p.vx) * 160, y);
                tg.addColorStop(0, 'rgba(255,236,220,0.55)');
                tg.addColorStop(1, 'rgba(255,236,220,0)');
                ctx.strokeStyle = tg;
                ctx.lineWidth = 1.4;
                ctx.beginPath();
                ctx.moveTo(p.x, y);
                ctx.lineTo(p.x - Math.sign(p.vx) * 160, y);
                ctx.stroke();
            }
            ctx.fillStyle = 'rgba(40,40,60,0.9)';
            ctx.fillRect(p.x - 5 * p.s, y - 0.8, 10 * p.s, 1.6);
            ctx.fillRect(p.x - 1.5 * p.s, y - 3 * p.s, 2 * p.s, 6 * p.s);
            if (Math.sin(t * 5 + p.x) > 0.6) {
                ctx.fillStyle = '#ff4a4a';
                ctx.fillRect(p.x, y - 1, 1.6, 1.6);
            }
        }
    }
    /** the procedural horizon: cloud bank, sun, the two skylines and the birds (fallback while the painted decor loads) */
    drawProceduralCity(ctx, altPx) {
        const { w, h, t } = this;
        // cloud bank on the horizon (low) and the cloud deck we climb through
        const horizon = h * 0.9 + altPx * 0.45;
        ctx.drawImage(this.bank, -w * 0.2 + Math.sin(t * 0.006) * 15, horizon - h * 0.36, w * 1.4, h * 0.34);
        // sun, low on the right, partly behind the bank
        const sx = w * 0.84, sy = h * 0.76 + altPx * 0.32;
        if (sy - this.unit * 0.3 < h) {
            const R = this.unit * 0.055;
            const sg = ctx.createRadialGradient(sx, sy, 0, sx, sy, R * 6);
            sg.addColorStop(0, 'rgba(255,240,200,0.9)');
            sg.addColorStop(0.15, 'rgba(255,200,130,0.45)');
            sg.addColorStop(1, 'rgba(255,150,100,0)');
            ctx.fillStyle = sg;
            ctx.fillRect(sx - R * 6, sy - R * 6, R * 12, R * 12);
            ctx.fillStyle = '#fff4d6';
            ctx.beginPath();
            ctx.arc(sx, sy, R, 0, Math.PI * 2);
            ctx.fill();
            // horizontal glare
            const gl = ctx.createLinearGradient(sx - w * 0.5, 0, sx + w * 0.5, 0);
            gl.addColorStop(0, 'rgba(255,220,170,0)');
            gl.addColorStop(0.5, 'rgba(255,220,170,0.35)');
            gl.addColorStop(1, 'rgba(255,220,170,0)');
            ctx.fillStyle = gl;
            ctx.fillRect(sx - w * 0.5, sy - 1, w, 2);
        }
        this.drawSkyline(ctx, this.skyFar, 0, h * 0.9 + altPx * 0.34);
        this.drawBirds(ctx, altPx);
        this.drawSkyline(ctx, this.skyNear, 1, h * 0.99 + altPx * 0.62);
    }
    /** birds over the city */
    drawBirds(ctx, altPx) {
        const t = this.t;
        ctx.strokeStyle = 'rgba(40,30,50,0.8)';
        ctx.lineWidth = 1.2;
        for (const f of this.flocks) {
            for (const b of f.birds) {
                const x = f.x + b.dx, y = f.y + b.dy + altPx * 0.5;
                const flap = Math.sin(t * 9 + b.ph) * 2.5;
                ctx.beginPath();
                ctx.moveTo(x - 4, y - flap);
                ctx.quadraticCurveTo(x - 2, y - 2, x, y);
                ctx.quadraticCurveTo(x + 2, y - 2, x + 4, y - flap);
                ctx.stroke();
            }
        }
    }
    /** the cloud deck crossed during the climb, the fog inside it, then the sea of clouds below */
    drawCloudDeck(ctx, altPx) {
        const { w, h, t } = this;
        // crossing the cloud deck: clouds above -> inside the fog -> a sea of clouds below
        const k = altPx / (h * 1.6); // 1 = we are inside the cloud layer
        if (k < 0.85) {
            const base = h * (-0.25 + 0.6 * Math.max(0, k) / 0.85); // flat cloud base coming down
            ctx.globalAlpha = smoothstep(0.05, 0.4, k) * 0.95;
            ctx.drawImage(this.deck, -w * 0.25 + Math.sin(t * 0.004) * 25, base - h * 0.7, w * 1.5, h * 0.7);
            ctx.globalAlpha = 1;
        }
        if (k > 0.75 && k < 1.3) {
            // inside the cloud: a soft veil, denser low down
            const fog = 1 - Math.abs(k - 1) / 0.3;
            const fg = ctx.createLinearGradient(0, 0, 0, h);
            fg.addColorStop(0, `rgba(232,214,226,${(0.15 * fog).toFixed(3)})`);
            fg.addColorStop(1, `rgba(214,196,220,${(0.6 * fog).toFixed(3)})`);
            ctx.fillStyle = fg;
            ctx.fillRect(0, 0, w, h);
        }
        if (k > 1) {
            // sea of clouds: layered puffs receding to the horizon, lit by the last light. 0.24.8: it rises from the
            // bottom of the screen and fades in as we come out of the cloud layer (it used to appear at once, at
            // mid-screen, at k = 1)
            const rise = smoothstep(1, 1.25, k);
            const top = h * (1.05 + (Math.min(0.72, 0.5 + (k - 1) * 0.3) - 1.05) * rise);
            ctx.globalAlpha = smoothstep(1, 1.15, k);
            const drift = Math.sin(t * 0.004) * 25;
            ctx.drawImage(this.deck, -w * 0.25 + drift, top - h * 0.12, w * 1.5, h * 0.32);
            ctx.drawImage(this.deck, -w * 0.4 - drift, top + h * 0.06, w * 1.8, h * 0.4);
            // shading of the sea of clouds below its first puffs: fades in (no straight line across the screen)
            bandBelow(ctx, w, top + h * 0.12, h, h * 0.1, [150, 140, 196, 0.55], [70, 70, 124, 0.95]);
            ctx.drawImage(this.deck, -w * 0.3 + drift * 0.5, top + h * 0.3, w * 1.6, h * 0.45);
            ctx.globalAlpha = 1;
        }
    }
    paintFar(altPx, night) {
        const { w, h } = this;
        const f = this.farCtx;
        f.setTransform(0.5, 0, 0, 0.5, 0, 0);
        const mix = (a, b) => `rgb(${a.map((v, i) => Math.round(v + (b[i] - v) * night)).join(',')})`;
        const sky = f.createLinearGradient(0, 0, 0, h);
        const hz = 0.9 + Math.min(0.08, altPx / h * 0.05);
        sky.addColorStop(0, mix([28, 40, 96], [6, 9, 28]));
        sky.addColorStop(0.42, mix([78, 88, 158], [14, 22, 62]));
        sky.addColorStop(Math.min(0.97, hz - 0.18), mix([214, 132, 128], [40, 40, 96]));
        sky.addColorStop(Math.min(0.99, hz - 0.06), mix([255, 188, 120], [120, 70, 90]));
        sky.addColorStop(1, mix([255, 214, 160], [150, 90, 90]));
        f.fillStyle = sky;
        f.fillRect(0, 0, w, h);
        // warm glow from the sun side
        const g = f.createRadialGradient(w * 0.9, h * 0.8, 0, w * 0.9, h * 0.8, Math.max(w, h) * 0.9);
        g.addColorStop(0, `rgba(255,190,130,${0.45 * (1 - night)})`);
        g.addColorStop(1, 'rgba(255,190,130,0)');
        f.fillStyle = g;
        f.fillRect(0, 0, w, h);
    }
    drawSkyline(ctx, img, layer, baseY) {
        const d = Math.min(this.dpr, 2);
        const iw = img.width / d, ih = img.height / d;
        const top = baseY - ih;
        if (top > this.h)
            return;
        const x = -this.w * 0.075;
        ctx.drawImage(img, x, top, iw, ih);
        // haze at the foot of the skyline, fading in (no straight line across the screen)
        if (baseY < this.h)
            bandBelow(ctx, this.w, baseY, this.h, this.h * 0.03, layer ? [60, 50, 80, 0.9] : [200, 140, 140, 0.7], layer ? [40, 34, 60, 1] : [120, 90, 110, 0.9]);
        for (const a of this.aviation) {
            if (a.layer !== layer || Math.sin(this.t * 2 + a.ph) < 0.5)
                continue;
            ctx.fillStyle = layer ? '#ff3a3a' : 'rgba(255,90,90,0.7)';
            ctx.fillRect(x + a.x - 0.9, top + a.y - 0.9, 1.8, 1.8);
        }
    }
}
