import { Rng, hash01 } from '../../gameplay/rng.js';
import { Noise2D, makeCanvas, ramp, smoothstep } from '../../render/noise.js';
import { layoutScale } from '../../render/Projection.js';
import { GalaxyField } from './galaxy/GalaxyField.js';
/**
 * SPACE CITY backdrop — layered, lit from the upper right (same key light as the tower).
 *
 *  far cache (half res, refreshed when needed): sky gradient, star bloom, nebula, vignette
 *  star tile (baked, parallax)                : deep field + galactic band
 *  live                                       : twinkling stars, planets, elevator, ships, skylines, haze, dust
 *
 * Every heavy texture is generated once per resize from noise, so there is no image asset
 * and the scene stays crisp at any resolution.
 */
export const PALETTE = {
    void: '#04030a',
    deep: '#0a0718',
    cosmic: '#24124a',
    violet: '#3d2180',
    luminous: '#9b7bff',
    lilac: '#cbb8ff',
    cyan: '#86d9e6',
    gold: '#e9c47a',
};
/** key light direction (screen space: x right, y down, z toward viewer) */
const LIGHT = norm3(0.72, -0.4, 0.56);
export class SpaceBackdrop {
    constructor() {
        this.w = 1;
        this.h = 1;
        this.dpr = 1;
        this.q = 2;
        this.t = 0;
        this.rng = new Rng(2077);
        this.unit = 1;
        this.farAt = -1;
        this.farFloor = -1e9;
        /** v0.18: the endless sky (galaxies, nebulae, planets, asteroids) behind the Space City elements */
        this.galaxy = new GalaxyField();
        this.slowAt = -1;
        this.slowScroll = -1e9;
        /** px per floor at the play scale */
        this.ppf = 30;
        this.twinkle = [];
        this.planetR = 1;
        this.planetPos = { x: 0, y: 0 };
        this.beacons = [];
        this.traffic = [];
        this.ships = [];
        this.nextShip = 3;
        this.motes = [];
        this.elevatorX = 0;
    }
    resize(w, h, dpr, q) {
        this.w = w;
        this.h = h;
        this.dpr = dpr;
        this.q = q;
        this.unit = Math.min(w, h);
        this.rng = new Rng(2077);
        [this.far, this.farCtx] = makeCanvas(w * 0.5, h * 0.5);
        [this.slow, this.slowCtx] = makeCanvas(w * 0.5, h * 0.5);
        this.slowAt = -1;
        this.farAt = -1;
        this.ppf = layoutScale(w, h, 10000) * 1450;
        this.galaxy.resize(w, h, dpr, q, this.ppf);
        this.nebula = this.buildNebula(17, 1);
        this.nebulaVeil = this.buildNebula(41, 0.55);
        this.starTile = this.buildStarTile();
        this.glare = this.buildGlare();
        this.buildTwinkles();
        this.buildPlanets();
        this.beacons = [];
        this.skyFar = this.buildSkyline(0);
        this.skyNear = this.buildSkyline(1);
        this.elevatorX = w > h ? w * 0.8 : w * 0.86;
        this.traffic = [];
        const lanes = q === 0 ? 4 : q === 1 ? 8 : 12;
        for (let i = 0; i < lanes; i++) {
            this.traffic.push({
                x: this.rng.next() * w, y: this.rng.range(0.15, 0.6),
                v: this.rng.range(14, 34) * (this.rng.next() < 0.5 ? -1 : 1) * (i % 2 ? 1.3 : 0.75),
                c: this.rng.next() < 0.65 ? 'rgba(203,184,255,0.9)' : 'rgba(134,217,230,0.8)', layer: i % 2,
            });
        }
        this.motes = [];
        const nm = q === 0 ? 0 : q === 1 ? 8 : 16;
        for (let i = 0; i < nm; i++) {
            this.motes.push({ x: this.rng.next() * w, y: this.rng.next() * h, vx: this.rng.range(-4, 4), vy: this.rng.range(-6, -1), r: this.rng.range(0.6, 1.6), a: this.rng.range(0.05, 0.16) });
        }
    }
    /* ================================================================ builders */
    buildNebula(seed, strength) {
        const sc = this.q === 0 ? 0.22 : 0.33;
        const W = Math.ceil(this.w * 1.3 * sc), H = Math.ceil(this.h * 1.6 * sc);
        const [c, g] = makeCanvas(W, H);
        const img = g.createImageData(W, H);
        const n = new Noise2D(seed);
        const col = [0, 0, 0];
        const stops = [
            [0, [18, 8, 40]], [0.35, [52, 24, 110]], [0.6, [104, 64, 190]], [0.82, [170, 140, 240]], [1, [226, 214, 255]],
        ];
        const aspect = W / H;
        for (let y = 0; y < H; y++) {
            for (let x = 0; x < W; x++) {
                const u = x / W, v = y / H;
                const px = u * 3.2 * aspect, py = v * 3.2;
                // domain-warped fBm gives filaments instead of round blobs
                const qx = n.fbm(px + 1.7, py + 9.2, 4), qy = n.fbm(px + 8.3, py + 2.8, 4);
                const d = n.fbm(px + 2.2 * qx, py + 2.2 * qy, 5);
                // gather the gas along a soft diagonal arm
                const arm = Math.exp(-Math.pow(v - (0.8 - 0.6 * u) + 0.12 * (qx - 0.5), 2) / 0.07);
                const blob = Math.exp(-(Math.pow(u - 0.7, 2) + Math.pow(v - 0.28, 2)) / 0.03) * 0.6;
                let dens = smoothstep(0.32, 0.74, d) * Math.min(1, arm + blob);
                const dust = smoothstep(0.52, 0.72, n.fbm(px * 2.6 + 30, py * 2.6, 4));
                dens *= 1 - 0.75 * dust * Math.min(1, arm * 1.4);
                ramp(stops, dens, col);
                // a trace of cyan where the gas is thin and hot
                const hot = smoothstep(0.62, 0.8, qy) * dens * 0.5;
                const i = (y * W + x) * 4;
                img.data[i] = col[0] * (1 - hot) + 120 * hot;
                img.data[i + 1] = col[1] * (1 - hot) + 205 * hot;
                img.data[i + 2] = col[2] * (1 - hot) + 222 * hot;
                img.data[i + 3] = Math.min(255, 255 * Math.pow(dens, 0.8) * 0.95 * strength);
            }
        }
        g.putImageData(img, 0, 0);
        return c;
    }
    buildStarTile() {
        const d = Math.min(this.dpr, 2);
        const [c, g] = makeCanvas(this.w * d, this.h * d);
        g.scale(d, d);
        const r = new Rng(909);
        const area = this.w * this.h;
        const n = Math.round((area / (this.q === 0 ? 1500 : 800)));
        const tint = (k) => (k < 0.15 ? [255, 214, 180] : k < 0.35 ? [200, 214, 255] : k < 0.55 ? [226, 214, 255] : [255, 255, 255]);
        for (let i = 0; i < n; i++) {
            let x = r.next() * this.w, y = r.next() * this.h;
            // 45 % of stars concentrate in the galactic band (diagonal, behind the nebula)
            if (r.next() < 0.45) {
                const t = r.next();
                x = t * this.w;
                y = (0.82 - 0.6 * t) * this.h + (r.next() + r.next() + r.next() - 1.5) * this.h * 0.09;
            }
            const m = Math.pow(r.next(), 3.2); // power law: many faint, few bright
            const rad = 0.35 + m * 1.1;
            const [cr, cg, cb] = tint(r.next());
            g.fillStyle = `rgba(${cr},${cg},${cb},${(0.18 + 0.75 * m).toFixed(3)})`;
            g.beginPath();
            g.arc(x, y, rad, 0, Math.PI * 2);
            g.fill();
        }
        return c;
    }
    buildGlare() {
        const s = 40 * this.dpr;
        const [c, g] = makeCanvas(s, s);
        const m = s / 2;
        const rg = g.createRadialGradient(m, m, 0, m, m, m);
        rg.addColorStop(0, 'rgba(255,255,255,1)');
        rg.addColorStop(0.1, 'rgba(230,222,255,0.7)');
        rg.addColorStop(0.32, 'rgba(170,150,255,0.12)');
        rg.addColorStop(1, 'rgba(150,130,255,0)');
        g.fillStyle = rg;
        g.fillRect(0, 0, s, s);
        g.globalCompositeOperation = 'lighter';
        for (const horiz of [true, false]) {
            const lg = horiz ? g.createLinearGradient(0, m, s, m) : g.createLinearGradient(m, 0, m, s);
            lg.addColorStop(0, 'rgba(255,255,255,0)');
            lg.addColorStop(0.5, 'rgba(235,228,255,0.55)');
            lg.addColorStop(1, 'rgba(255,255,255,0)');
            g.fillStyle = lg;
            if (horiz)
                g.fillRect(0, m - 0.5 * this.dpr, s, this.dpr);
            else
                g.fillRect(m - 0.5 * this.dpr, 0, this.dpr, s);
        }
        return c;
    }
    buildTwinkles() {
        const n = this.q === 0 ? 8 : this.q === 1 ? 16 : 26;
        this.twinkle = [];
        for (let i = 0; i < n; i++) {
            this.twinkle.push({
                x: this.rng.next() * this.w, y: this.rng.next() * this.h, r: this.rng.range(0.6, 1),
                ph: this.rng.next() * 6.28, sp: this.rng.range(0.4, 1.6),
                c: this.rng.next() < 0.3 ? '#e8dcff' : '#ffffff',
            });
        }
    }
    /** Planets are rendered per pixel: banded turbulent atmosphere, lambert + wrap light, rim scattering. */
    buildPlanets() {
        const land = this.w > this.h;
        const R = Math.max(90, Math.min(this.unit * (land ? 0.24 : 0.3), this.h * 0.24));
        this.planetR = R;
        this.planetPos = land ? { x: this.w * 0.17, y: this.h * 0.26 } : { x: this.w * 0.02, y: this.h * 0.1 };
        this.planet = this.renderGiant(R);
        this.moon = this.renderRocky(R * 0.15, 77);
        this.ice = this.renderIce(Math.max(7, this.unit * 0.028));
    }
    renderGiant(R) {
        const d = Math.min(this.dpr, 2) * (this.q === 0 ? 0.7 : 1);
        const Rp = R * d;
        const ringOuter = 2.2;
        const S = Math.ceil(Rp * ringOuter * 2 + 8);
        const [c, g] = makeCanvas(S, S);
        const cx = S / 2, cy = S / 2;
        const tilt = -0.38;
        const flat = 0.2;
        const n = new Noise2D(123);
        // ring radial profile with gaps
        const ringProfile = (r) => {
            if (r < 1.34 || r > ringOuter)
                return 0;
            let a = 0.55 + 0.45 * n.value(r * 22, 3.3);
            if (r > 1.66 && r < 1.72)
                a *= 0.08; // main gap
            if (r > 1.96 && r < 1.99)
                a *= 0.25;
            a *= smoothstep(1.34, 1.42, r) * (1 - smoothstep(2.08, ringOuter, r));
            return a;
        };
        const drawRing = (front) => {
            g.save();
            g.translate(cx, cy);
            g.rotate(tilt);
            g.scale(1, flat);
            g.beginPath();
            g.rect(-S, front ? 0 : -S, S * 2, S);
            g.clip();
            const steps = 90;
            for (let i = 0; i < steps; i++) {
                const r = 1.34 + ((ringOuter - 1.34) * (i + 0.5)) / steps;
                const a = ringProfile(r);
                if (a <= 0.01)
                    continue;
                // lit side (right) brighter
                const gr = g.createLinearGradient(-r * Rp, 0, r * Rp, 0);
                gr.addColorStop(0, `rgba(140,120,190,${(a * 0.16).toFixed(3)})`);
                gr.addColorStop(1, `rgba(225,215,250,${(a * 0.42).toFixed(3)})`);
                g.strokeStyle = gr;
                g.lineWidth = ((ringOuter - 1.34) * Rp) / steps + 0.6;
                g.beginPath();
                g.arc(0, 0, r * Rp, 0, Math.PI * 2);
                g.stroke();
            }
            if (!front) {
                // planet shadow on the back of the ring (light from the right -> shadow to the left)
                g.fillStyle = 'rgba(4,2,12,0.82)';
                g.globalCompositeOperation = 'source-atop';
                g.beginPath();
                g.rect(-ringOuter * Rp - 2, -Rp, ringOuter * Rp + 2, 2 * Rp);
                g.fill();
            }
            g.restore();
        };
        drawRing(false);
        // body
        const B = Math.ceil(Rp * 2.5);
        const [bc, bg] = makeCanvas(B, B);
        const img = bg.createImageData(B, B);
        const bcx = B / 2, bcy = B / 2;
        const col = [0, 0, 0];
        const stops = [
            [0, [40, 24, 80]], [0.38, [68, 44, 128]], [0.6, [104, 80, 172]], [0.8, [150, 130, 206]], [1, [200, 188, 236]],
        ];
        const ct = Math.cos(tilt), st = Math.sin(tilt);
        for (let y = 0; y < B; y++) {
            for (let x = 0; x < B; x++) {
                const dx = (x - bcx) / Rp, dy = (y - bcy) / Rp;
                const r2 = dx * dx + dy * dy;
                const i = (y * B + x) * 4;
                if (r2 > 1) {
                    // atmospheric halo outside the disc, stronger on the lit side
                    const r = Math.sqrt(r2);
                    if (r < 1.2) {
                        const lit = Math.max(0, (dx * LIGHT[0] + dy * LIGHT[1]) / r) * 0.8 + 0.2;
                        const a = Math.pow(1 - (r - 1) / 0.2, 2.4) * 0.55 * lit;
                        img.data[i] = 176;
                        img.data[i + 1] = 150;
                        img.data[i + 2] = 255;
                        img.data[i + 3] = 255 * a;
                    }
                    continue;
                }
                const nz = Math.sqrt(1 - r2);
                // rotate into planet frame
                const rx = dx * ct + dy * st, ry = -dx * st + dy * ct;
                const lat = Math.asin(Math.max(-1, Math.min(1, ry)));
                const lon = Math.atan2(rx, nz);
                const warp = n.fbm(lon * 1.8 + 4, lat * 7, 4);
                const bands = Math.sin(lat * 13 + warp * 3.4) * 0.5 + 0.5;
                const fine = n.fbm(lon * 2.6 + warp * 1.5, lat * 24, 4);
                let tv = 0.38 * bands + 0.62 * fine;
                // storm
                const sd = Math.pow((lon - 0.55) / 0.22, 2) + Math.pow((lat + 0.32) / 0.07, 2);
                const storm = Math.exp(-sd * 1.4);
                tv = tv * (1 - storm) + (0.95 - 0.25 * n.value(lon * 30, lat * 30)) * storm;
                ramp(stops, tv, col);
                // lighting
                const diff = Math.max(0, dx * LIGHT[0] + dy * LIGHT[1] + nz * LIGHT[2]);
                const wrap = Math.max(0, (diff + 0.12) / 1.12);
                let shade = 0.045 + 0.955 * Math.pow(wrap, 1.15);
                // ring shadow band across the disc
                const rsh = Math.abs(ry - 0.16 - 0.06 * dx) < 0.035 + 0.02 * Math.abs(dx) ? 0.45 : 1;
                shade *= rsh;
                const fres = Math.pow(1 - nz, 3) * (0.25 + 0.75 * diff);
                img.data[i] = Math.min(255, col[0] * shade + 150 * fres);
                img.data[i + 1] = Math.min(255, col[1] * shade + 130 * fres);
                img.data[i + 2] = Math.min(255, col[2] * shade + 255 * fres);
                // soft anti-aliased edge
                img.data[i + 3] = 255 * Math.min(1, (1 - Math.sqrt(r2)) * Rp * 1.5);
            }
        }
        bg.putImageData(img, 0, 0);
        g.drawImage(bc, cx - B / 2, cy - B / 2);
        drawRing(true);
        return c;
    }
    renderRocky(R, seed) {
        const d = Math.min(this.dpr, 2);
        const Rp = Math.max(4, R * d);
        const S = Math.ceil(Rp * 2.6);
        const [c, g] = makeCanvas(S, S);
        const img = g.createImageData(S, S);
        const n = new Noise2D(seed);
        const m = S / 2;
        for (let y = 0; y < S; y++) {
            for (let x = 0; x < S; x++) {
                const dx = (x - m) / Rp, dy = (y - m) / Rp, r2 = dx * dx + dy * dy;
                const i = (y * S + x) * 4;
                if (r2 > 1)
                    continue;
                const nz = Math.sqrt(1 - r2);
                const tex = n.fbm(dx * 3 + 5, dy * 3 + nz, 5);
                const crater = smoothstep(0.62, 0.7, n.fbm(dx * 6, dy * 6, 3));
                const base = 0.55 + 0.45 * tex - 0.25 * crater;
                const diff = Math.max(0, dx * LIGHT[0] + dy * LIGHT[1] + nz * LIGHT[2]);
                const sh = 0.03 + 0.97 * Math.pow(diff, 1.1);
                img.data[i] = 196 * base * sh + 14;
                img.data[i + 1] = 188 * base * sh + 10;
                img.data[i + 2] = 226 * base * sh + 24;
                img.data[i + 3] = 255 * Math.min(1, (1 - Math.sqrt(r2)) * Rp * 1.5);
            }
        }
        g.putImageData(img, 0, 0);
        return c;
    }
    renderIce(R) {
        const d = Math.min(this.dpr, 2);
        const Rp = R * d;
        const S = Math.ceil(Rp * 3.2);
        const [c, g] = makeCanvas(S, S);
        const img = g.createImageData(S, S);
        const n = new Noise2D(5);
        const m = S / 2;
        for (let y = 0; y < S; y++) {
            for (let x = 0; x < S; x++) {
                const dx = (x - m) / Rp, dy = (y - m) / Rp, r2 = dx * dx + dy * dy;
                const i = (y * S + x) * 4;
                if (r2 > 1) {
                    const r = Math.sqrt(r2);
                    if (r < 1.4) {
                        const a = Math.pow(1 - (r - 1) / 0.4, 2) * 0.35;
                        img.data[i] = 150;
                        img.data[i + 1] = 220;
                        img.data[i + 2] = 240;
                        img.data[i + 3] = 255 * a;
                    }
                    continue;
                }
                const nz = Math.sqrt(1 - r2);
                const b = 0.7 + 0.3 * n.fbm(dx * 2, dy * 9, 3);
                const diff = Math.max(0, dx * LIGHT[0] + dy * LIGHT[1] + nz * LIGHT[2]);
                const sh = 0.04 + 0.96 * diff;
                img.data[i] = 170 * b * sh + 10;
                img.data[i + 1] = 200 * b * sh + 12;
                img.data[i + 2] = 236 * b * sh + 30;
                img.data[i + 3] = 255;
            }
        }
        g.putImageData(img, 0, 0);
        return c;
    }
    /** Detailed skyline with architectural variety, lit from the right, fading into fog at its base. */
    buildSkyline(layer) {
        const d = Math.min(this.dpr, 2);
        const W = this.w * 1.15, H = Math.min(this.h * (layer ? 0.34 : 0.42), this.unit * (layer ? 0.62 : 0.78));
        const [c, g] = makeCanvas(W * d, H * d);
        g.scale(d, d);
        const r = new Rng(layer ? 404 : 808);
        const body = layer ? ['#1a1036', '#0b0719'] : ['#3a2a6e', '#231645'];
        const lit = layer ? 'rgba(170,150,240,0.22)' : 'rgba(200,185,255,0.16)';
        const winCols = layer ? ['#f6dcae', '#d9ccff', '#9fe0ec', '#ffffff'] : ['#c9b8ff', '#aee2ee'];
        const winRate = layer ? 0.3 : 0.18;
        const scale = layer ? 1 : 0.72;
        let x = -8;
        while (x < W) {
            const kind = r.next();
            const bw = r.range(20, 52) * scale * (kind > 0.88 ? 1.8 : 1);
            const bh = H * r.range(0.3, kind > 0.88 ? 0.55 : 0.92);
            const top = H - bh;
            const gr = g.createLinearGradient(0, top, 0, H);
            gr.addColorStop(0, body[0]);
            gr.addColorStop(1, body[1]);
            g.fillStyle = gr;
            g.beginPath();
            let roofY = top;
            if (kind < 0.2) {
                // setback tower
                g.moveTo(x, H);
                g.lineTo(x, top + bh * 0.28);
                g.lineTo(x + bw * 0.14, top + bh * 0.28);
                g.lineTo(x + bw * 0.14, top + bh * 0.1);
                g.lineTo(x + bw * 0.3, top + bh * 0.1);
                g.lineTo(x + bw * 0.3, top);
                g.lineTo(x + bw * 0.72, top);
                g.lineTo(x + bw * 0.72, top + bh * 0.18);
                g.lineTo(x + bw, top + bh * 0.18);
                g.lineTo(x + bw, H);
            }
            else if (kind < 0.36) {
                // spire with antenna
                g.moveTo(x, H);
                g.lineTo(x + bw * 0.1, top + bh * 0.22);
                g.lineTo(x + bw * 0.42, top + bh * 0.04);
                g.lineTo(x + bw * 0.5, top - bh * 0.16);
                g.lineTo(x + bw * 0.58, top + bh * 0.04);
                g.lineTo(x + bw * 0.9, top + bh * 0.22);
                g.lineTo(x + bw, H);
                roofY = top - bh * 0.16;
            }
            else if (kind < 0.52) {
                // cylinder (rounded shading)
                g.moveTo(x, H);
                g.lineTo(x, top + bw * 0.2);
                g.quadraticCurveTo(x + bw / 2, top - bw * 0.1, x + bw, top + bw * 0.2);
                g.lineTo(x + bw, H);
            }
            else if (kind < 0.66) {
                // twin towers with sky bridge
                const tw = bw * 0.38;
                g.rect(x, top, tw, bh);
                g.rect(x + bw - tw, top + bh * 0.08, tw, bh * 0.92);
                g.rect(x + tw - 1, top + bh * 0.32, bw - 2 * tw + 2, bh * 0.05);
            }
            else if (kind < 0.88) {
                // slab
                g.rect(x, top, bw, bh);
            }
            else {
                // arcology dome
                g.moveTo(x, H);
                g.lineTo(x, top + bh * 0.55);
                g.bezierCurveTo(x, top - bh * 0.1, x + bw, top - bh * 0.1, x + bw, top + bh * 0.55);
                g.lineTo(x + bw, H);
            }
            g.closePath();
            g.fill();
            // lit right face
            g.save();
            g.clip();
            const lg = g.createLinearGradient(x + bw * 0.55, 0, x + bw, 0);
            lg.addColorStop(0, 'rgba(0,0,0,0)');
            lg.addColorStop(1, lit);
            g.fillStyle = lg;
            g.fillRect(x, top - bh * 0.2, bw, bh * 1.2);
            if (kind >= 0.88) {
                // dome ribs
                g.strokeStyle = layer ? 'rgba(200,185,255,0.18)' : 'rgba(210,200,255,0.12)';
                g.lineWidth = 0.8;
                for (let k = 1; k < 6; k++) {
                    g.beginPath();
                    g.moveTo(x + (bw * k) / 6, H);
                    g.quadraticCurveTo(x + bw / 2, top - bh * 0.05, x + (bw * k) / 6, H);
                    g.stroke();
                }
            }
            // windows
            const cols = Math.max(1, Math.floor(bw / (layer ? 5.5 : 4.5)));
            const rowH = layer ? 5.5 : 4.5;
            for (let yy = top + bh * 0.12; yy < H - 3; yy += rowH) {
                if (r.next() < 0.12)
                    continue; // dark floors
                for (let cc = 0; cc < cols; cc++) {
                    if (r.next() > winRate)
                        continue;
                    g.fillStyle = winCols[Math.floor(r.next() * winCols.length)];
                    g.globalAlpha = r.range(0.3, 0.9) * (layer ? 1 : 0.6);
                    g.fillRect(x + 1.5 + cc * ((bw - 3) / cols), yy, layer ? 1.8 : 1.3, layer ? 2.2 : 1.6);
                }
            }
            g.globalAlpha = 1;
            if (r.next() < 0.3) {
                // crown light band
                g.fillStyle = layer ? 'rgba(203,184,255,0.55)' : 'rgba(203,184,255,0.35)';
                g.fillRect(x, top + bh * r.range(0.05, 0.25), bw, 1.2);
            }
            g.restore();
            // rim on the lit edge
            g.strokeStyle = layer ? 'rgba(210,195,255,0.3)' : 'rgba(220,210,255,0.2)';
            g.lineWidth = 0.8;
            g.beginPath();
            g.moveTo(x + bw - 0.4, H);
            g.lineTo(x + bw - 0.4, Math.max(top, roofY) + bh * 0.2);
            g.stroke();
            if (r.next() < 0.5)
                this.beacons.push({ x: x + bw / 2, y: roofY - 1.5, layer, ph: r.next() * 6.28 });
            x += bw + r.range(-3, layer ? 9 : 5);
        }
        // fog rising from the base: no hard edge anywhere
        const fog = g.createLinearGradient(0, H * 0.35, 0, H);
        fog.addColorStop(0, 'rgba(36,18,74,0)');
        fog.addColorStop(1, layer ? 'rgba(20,10,44,0.92)' : 'rgba(52,30,104,0.8)');
        g.fillStyle = fog;
        g.fillRect(0, 0, W, H);
        return c;
    }
    /* ================================================================ update */
    update(dt) {
        this.t += dt;
        this.galaxy.update(dt);
        this.nextShip -= dt;
        const maxShips = this.q === 0 ? 1 : 2;
        if (this.nextShip <= 0 && this.ships.length < maxShips) {
            const kind = (this.rng.next() < 0.55 ? 0 : this.rng.next() < 0.7 ? 1 : 2);
            const dir = (this.rng.next() < 0.5 ? 1 : -1);
            const depth = this.rng.range(0.35, 1);
            const s = (kind === 2 ? 1.5 : kind === 1 ? 1 : 0.7) * depth * Math.max(0.8, this.unit / 420);
            const speed = (kind === 0 ? 60 : kind === 1 ? 32 : 11) * depth * Math.max(1, this.unit / 420);
            this.ships.push({ kind, dir, s, depth, ph: this.rng.next() * 6, x: dir === 1 ? -120 : this.w + 120, y: this.h * this.rng.range(0.1, 0.45), vx: speed * dir });
            this.nextShip = this.rng.range(5, 11);
        }
        for (const s of this.ships)
            s.x += s.vx * dt;
        this.ships = this.ships.filter((s) => s.x > -200 && s.x < this.w + 200);
        for (const tr of this.traffic) {
            tr.x += tr.v * dt;
            if (tr.x < -10)
                tr.x += this.w + 20;
            if (tr.x > this.w + 10)
                tr.x -= this.w + 20;
        }
        for (const m of this.motes) {
            m.x += m.vx * dt;
            m.y += m.vy * dt;
            if (m.y < -5) {
                m.y = this.h + 5;
                m.x = Math.random() * this.w;
            }
            if (m.x < -5)
                m.x = this.w + 5;
            if (m.x > this.w + 5)
                m.x = -5;
        }
    }
    /* ================================================================ draw */
    draw(ctx, view) {
        const { w, h, t } = this;
        const altPx = Math.max(0, view.altitude * view.proj.s0);
        const hi = Math.min(1, altPx / (h * 2.5)); // 0 on the ground, 1 in orbit
        // altitude in floors as SEEN (scroll px / px per floor): the end-of-run zoom-out brings the sky back down
        const floor = Math.max(0, altPx / this.ppf);
        // ---- 1. far layer (cached): sky gradient tinted by the region of space, star bloom, vignette
        if (this.t - this.farAt > 0.5 || Math.abs(floor - this.farFloor) > 0.75) {
            this.farAt = this.t;
            this.farFloor = floor;
            this.paintFar(floor, hi);
        }
        // ---- 2. soft sky cache (half resolution, like the former far layer): gradient + nebulae + original nebula
        const scroll = altPx * 0.075;
        if (Math.abs(scroll - this.slowScroll) > 0.75 || this.t - this.slowAt > 0.5) {
            this.slowScroll = scroll;
            this.slowAt = this.t;
            const sc = this.slow.width / w;
            const g = this.slowCtx;
            g.setTransform(sc, 0, 0, sc, 0, 0);
            g.globalAlpha = 1;
            g.globalCompositeOperation = 'source-over';
            g.drawImage(this.far, 0, 0, w, h);
            this.galaxy.drawSoft(g, altPx, floor);
            // the original nebula of Space City: drifts away and thins out as the ascent begins
            const fadeNeb = 1 - smoothstep(18, 60, floor);
            if (fadeNeb > 0.01) {
                const nOff = altPx * 0.06;
                const nx = -w * 0.15 + Math.sin(t * 0.02) * w * 0.02;
                const ny = -h * 0.5 + nOff;
                if (ny < h) {
                    g.globalAlpha = fadeNeb;
                    g.drawImage(this.nebula, nx, ny, w * 1.3, h * 1.6);
                    g.globalCompositeOperation = 'lighter';
                    g.globalAlpha = fadeNeb * (0.35 + 0.2 * Math.sin(t * 0.13));
                    g.drawImage(this.nebulaVeil, nx - w * 0.04 * Math.sin(t * 0.015 + 1), ny + nOff * 0.3, w * 1.3, h * 1.6);
                    g.globalCompositeOperation = 'source-over';
                    g.globalAlpha = 1;
                }
            }
        }
        ctx.drawImage(this.slow, 0, 0, w, h);
        this.galaxy.drawBack(ctx, altPx, floor);
        this.galaxy.drawMid(ctx, altPx, floor);
        // ---- 3. star field (baked) + twinkles, slow parallax
        const so = (altPx * 0.03) % h;
        ctx.globalAlpha = 0.75 + 0.25 * hi;
        ctx.drawImage(this.starTile, 0, so, w, h);
        ctx.drawImage(this.starTile, 0, so - h, w, h);
        ctx.globalAlpha = 1;
        const to = altPx * 0.05;
        for (const s of this.twinkle) {
            const y = mod(s.y + to, h);
            const k = 0.5 + 0.5 * Math.sin(t * s.sp + s.ph);
            const sz = (7 + 9 * k) * s.r;
            ctx.globalAlpha = 0.35 + 0.55 * k;
            ctx.drawImage(this.glare, s.x - sz / 2, y - sz / 2, sz, sz);
        }
        ctx.globalAlpha = 1;
        // ---- celestial bodies of the start: the ringed giant now leaves the screen during the ascent
        const pr = this.planetR;
        const pScale = this.planet.width / (pr * 2.2 * 2 + 8);
        const pw = this.planet.width / pScale;
        const px = this.planetPos.x, py = this.planetPos.y + altPx * 0.2;
        if (py - pw / 2 < h) {
            ctx.drawImage(this.planet, px - pw / 2, py - pw / 2, pw, pw);
            const mw = this.moon.width / Math.min(this.dpr, 2);
            const ma = t * 0.012;
            const mx = px + Math.cos(ma) * pr * 2.6, my = py + pr * 1.25 + Math.sin(ma) * pr * 0.35 + altPx * 0.012;
            ctx.drawImage(this.moon, mx - mw / 2, my - mw / 2, mw, mw);
        }
        const iw = this.ice.width / Math.min(this.dpr, 2);
        const ix = w > h ? w * 0.64 : w * 0.8, iy = h * 0.42 + altPx * 0.2;
        if (iy - iw < h)
            ctx.drawImage(this.ice, ix - iw / 2, iy - iw / 2, iw, iw);
        // ---- near layers of the endless sky: big planets, moons, asteroid belts
        this.galaxy.drawFront(ctx, altPx, floor);
        // ---- 4. space elevator: a tether into orbit with a climbing capsule and a station
        this.drawElevator(ctx, altPx);
        // ---- 5. ships (behind the city, desaturated by distance)
        for (const s of this.ships)
            this.drawShip(ctx, s);
        // ---- 6. horizon glow, skylines and haze
        const horizon = h * 0.92 + altPx * 0.5;
        const hr = Math.max(w, h) * 0.75;
        if (horizon - hr < h) {
            const hg = ctx.createRadialGradient(w * 0.5, horizon, 0, w * 0.5, horizon, hr);
            hg.addColorStop(0, 'rgba(150,110,255,0.32)');
            hg.addColorStop(0.45, 'rgba(90,50,190,0.12)');
            hg.addColorStop(1, 'rgba(60,30,140,0)');
            ctx.fillStyle = hg;
            // the rectangle must contain the whole gradient radius, otherwise its edge shows as a seam
            ctx.fillRect(0, horizon - hr, w, Math.min(hr, h - (horizon - hr)));
        }
        this.drawSkyline(ctx, this.skyFar, 0, h * 0.9 + altPx * 0.32);
        this.drawSkyline(ctx, this.skyNear, 1, h * 0.99 + altPx * 0.6);
        // ---- 7. drifting dust (very faint)
        if (this.motes.length) {
            ctx.fillStyle = '#d9ccff';
            for (const m of this.motes) {
                ctx.globalAlpha = m.a;
                ctx.fillRect(m.x, mod(m.y + altPx * 0.9, h), m.r, m.r);
            }
            ctx.globalAlpha = 1;
        }
    }
    paintFar(floor, hi) {
        const { w, h } = this;
        const f = this.farCtx;
        f.setTransform(0.5, 0, 0, 0.5, 0, 0);
        f.globalAlpha = 1;
        f.globalCompositeOperation = 'source-over';
        // the region of space tints the sky, never at the start (identical home screen)
        const tw = smoothstep(15, 70, floor) * 0.85;
        const tint = this.galaxy.skyTint(floor);
        const tc = (base, i) => mixRgb(base, tint[i], tw);
        const sky = f.createLinearGradient(0, 0, 0, h);
        sky.addColorStop(0, tc(PALETTE.void, 0));
        sky.addColorStop(0.5, tc(mix('#0c0820', '#06040f', hi), 1));
        sky.addColorStop(0.82, tc(mix('#1c0f3e', '#0a0718', hi), 1));
        sky.addColorStop(1, tc(mix('#33195f', '#120a2a', hi), 2));
        f.fillStyle = sky;
        f.fillRect(0, 0, w, h);
        // the star that lights the scene, just off the upper-right corner
        const bx = w * 1.02, by = -h * 0.04;
        const bloom = f.createRadialGradient(bx, by, 0, bx, by, Math.max(w, h) * 0.7);
        bloom.addColorStop(0, 'rgba(255,244,230,0.32)');
        bloom.addColorStop(0.08, 'rgba(220,200,255,0.16)');
        bloom.addColorStop(0.4, 'rgba(120,90,220,0.05)');
        bloom.addColorStop(1, 'rgba(80,50,180,0)');
        f.fillStyle = bloom;
        f.fillRect(0, 0, w, h);
        // vignette (darkens edges only, never the centre column)
        const vg = f.createRadialGradient(w / 2, h * 0.5, Math.min(w, h) * 0.38, w / 2, h * 0.5, Math.max(w, h) * 0.78);
        vg.addColorStop(0, 'rgba(2,1,8,0)');
        vg.addColorStop(1, 'rgba(2,1,8,0.6)');
        f.fillStyle = vg;
        f.fillRect(0, 0, w, h);
    }
    drawElevator(ctx, altPx) {
        const { h, t } = this;
        const x = this.elevatorX;
        const base = h * 0.9 + altPx * 0.32 - h * 0.18;
        const top = Math.min(base, 0);
        const tg = ctx.createLinearGradient(0, base, 0, Math.max(top, base - h * 2));
        tg.addColorStop(0, 'rgba(203,184,255,0.45)');
        tg.addColorStop(1, 'rgba(203,184,255,0.06)');
        ctx.strokeStyle = tg;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(x, base);
        ctx.lineTo(x, -2);
        ctx.stroke();
        // climber capsules travelling up the tether
        for (let k = 0; k < 2; k++) {
            const span = h * 2.2;
            const yy = base - ((t * 14 + k * span * 0.5) % span);
            if (yy < -6 || yy > h + 6)
                continue;
            ctx.fillStyle = 'rgba(240,232,255,0.85)';
            ctx.fillRect(x - 1.5, yy - 3, 3, 6);
            ctx.fillStyle = Math.sin(t * 5 + k) > 0 ? 'rgba(255,110,140,0.9)' : 'rgba(255,110,140,0.2)';
            ctx.fillRect(x - 0.5, yy - 4.5, 1, 1);
        }
        // orbital station ring, revealed as the tower climbs
        const sy = base - h * 0.95;
        if (sy > -40 && sy < h + 40) {
            const R = Math.max(14, this.unit * 0.05);
            ctx.save();
            ctx.translate(x, sy);
            ctx.strokeStyle = 'rgba(203,184,255,0.55)';
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.ellipse(0, 0, R, R * 0.28, 0, 0, Math.PI * 2);
            ctx.stroke();
            ctx.fillStyle = 'rgba(30,20,60,0.9)';
            ctx.fillRect(-R * 0.18, -R * 0.24, R * 0.36, R * 0.48);
            ctx.fillStyle = 'rgba(203,184,255,0.7)';
            ctx.fillRect(R * 0.1, -R * 0.24, R * 0.08, R * 0.48);
            for (let i = 0; i < 6; i++) {
                const a = t * 0.3 + (i / 6) * Math.PI * 2;
                const on = Math.sin(t * 3 + i) > 0;
                ctx.fillStyle = on ? 'rgba(240,232,255,0.9)' : 'rgba(240,232,255,0.25)';
                ctx.fillRect(Math.cos(a) * R - 0.8, Math.sin(a) * R * 0.28 - 0.8, 1.6, 1.6);
            }
            ctx.restore();
        }
    }
    drawSkyline(ctx, img, layer, baseY) {
        const d = Math.min(this.dpr, 2);
        const iw = img.width / d, ih = img.height / d;
        const top = baseY - ih;
        if (top > this.h)
            return;
        const x = -this.w * 0.075 + Math.sin(this.t * 0.008 + layer) * 3;
        ctx.drawImage(img, x, top, iw, ih);
        if (baseY < this.h) {
            // continue the fog below the skyline instead of a flat band
            const fg = ctx.createLinearGradient(0, baseY - 1, 0, this.h);
            fg.addColorStop(0, layer ? 'rgba(20,10,44,0.92)' : 'rgba(52,30,104,0.8)');
            fg.addColorStop(1, layer ? 'rgba(10,6,24,1)' : 'rgba(30,16,64,0.9)');
            ctx.fillStyle = fg;
            ctx.fillRect(0, baseY - 1, this.w, this.h - baseY + 1);
        }
        for (const b of this.beacons) {
            if (b.layer !== layer)
                continue;
            if (Math.sin(this.t * 1.8 + b.ph) < 0.55)
                continue;
            ctx.fillStyle = layer ? 'rgba(255,96,120,0.95)' : 'rgba(255,140,160,0.55)';
            ctx.fillRect(x + b.x - 0.9, top + b.y - 0.9, 1.8, 1.8);
        }
        for (const tr of this.traffic) {
            if (tr.layer !== layer)
                continue;
            const y = top + ih * tr.y;
            const len = Math.abs(tr.v) * 0.25;
            const g = ctx.createLinearGradient(tr.x, 0, tr.x - Math.sign(tr.v) * len, 0);
            g.addColorStop(0, tr.c);
            g.addColorStop(1, 'rgba(0,0,0,0)');
            ctx.fillStyle = g;
            ctx.fillRect(Math.min(tr.x, tr.x - Math.sign(tr.v) * len), y, len, layer ? 1.2 : 0.8);
        }
    }
    drawShip(ctx, s) {
        const y = s.y + Math.sin(this.t * 0.8 + s.ph) * 2;
        ctx.save();
        ctx.translate(s.x, y);
        ctx.scale(s.dir * s.s, s.s);
        const fade = 0.35 + 0.55 * s.depth;
        ctx.globalAlpha = fade;
        const L = s.kind === 2 ? 70 : s.kind === 1 ? 34 : 20;
        // engine glow
        const eg = ctx.createRadialGradient(-L * 0.52, 0, 0, -L * 0.52, 0, L * 0.35);
        eg.addColorStop(0, 'rgba(200,190,255,0.9)');
        eg.addColorStop(1, 'rgba(140,110,255,0)');
        ctx.fillStyle = eg;
        ctx.fillRect(-L * 0.9, -L * 0.35, L * 0.75, L * 0.7);
        // hull lit from the upper right
        const hg = ctx.createLinearGradient(0, -L * 0.18, 0, L * 0.18);
        hg.addColorStop(0, '#8e86b8');
        hg.addColorStop(0.45, '#3e3866');
        hg.addColorStop(1, '#14112a');
        ctx.fillStyle = hg;
        ctx.beginPath();
        if (s.kind === 0) {
            ctx.moveTo(L * 0.5, 0);
            ctx.lineTo(-L * 0.25, -L * 0.12);
            ctx.lineTo(-L * 0.45, -L * 0.3);
            ctx.lineTo(-L * 0.38, 0);
            ctx.lineTo(-L * 0.45, L * 0.3);
            ctx.lineTo(-L * 0.25, L * 0.12);
        }
        else if (s.kind === 1) {
            ctx.moveTo(L * 0.5, L * 0.02);
            ctx.quadraticCurveTo(L * 0.32, -L * 0.17, 0, -L * 0.17);
            ctx.lineTo(-L * 0.5, -L * 0.13);
            ctx.lineTo(-L * 0.5, L * 0.13);
            ctx.lineTo(L * 0.28, L * 0.12);
        }
        else {
            ctx.moveTo(L * 0.5, 0);
            ctx.lineTo(L * 0.4, -L * 0.1);
            ctx.lineTo(-L * 0.5, -L * 0.1);
            ctx.lineTo(-L * 0.5, L * 0.1);
            ctx.lineTo(L * 0.4, L * 0.1);
        }
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = 'rgba(220,210,255,0.35)';
        ctx.lineWidth = 0.6 / s.s;
        ctx.stroke();
        if (s.kind === 2) {
            ctx.fillStyle = 'rgba(203,184,255,0.25)';
            for (let i = 0; i < 6; i++)
                ctx.fillRect(-L * 0.42 + i * L * 0.14, -L * 0.08, L * 0.11, L * 0.16);
        }
        // navigation lights
        const blink = Math.sin(this.t * 4 + s.ph) > 0.4;
        ctx.fillStyle = blink ? 'rgba(255,90,110,1)' : 'rgba(255,90,110,0.25)';
        ctx.fillRect(-L * 0.46, -L * 0.15, 1.6 / s.s, 1.6 / s.s);
        ctx.fillStyle = 'rgba(230,240,255,0.9)';
        ctx.fillRect(L * 0.3, -L * 0.04, 1.4 / s.s, 1.4 / s.s);
        ctx.restore();
    }
    /** The vignette is baked into the far layer. */
    drawVignette(_ctx) { }
}
function mod(a, m) {
    return ((a % m) + m) % m;
}
/** '#rrggbb' or 'rgb(r,g,b)' mixed with an RGB triple */
function mixRgb(a, b, t) {
    let r, g, bl;
    if (a.startsWith('#')) {
        const p = parseInt(a.slice(1), 16);
        r = (p >> 16) & 255;
        g = (p >> 8) & 255;
        bl = p & 255;
    }
    else {
        const m = a.match(/\d+/g).map(Number);
        [r, g, bl] = m;
    }
    return `rgb(${Math.round(r + (b[0] - r) * t)},${Math.round(g + (b[1] - g) * t)},${Math.round(bl + (b[2] - bl) * t)})`;
}
function mix(a, b, t) {
    const pa = parseInt(a.slice(1), 16), pb = parseInt(b.slice(1), 16);
    const r = Math.round(((pa >> 16) & 255) * (1 - t) + ((pb >> 16) & 255) * t);
    const g = Math.round(((pa >> 8) & 255) * (1 - t) + ((pb >> 8) & 255) * t);
    const bl = Math.round((pa & 255) * (1 - t) + (pb & 255) * t);
    return `rgb(${r},${g},${bl})`;
}
function norm3(x, y, z) {
    const l = Math.hypot(x, y, z);
    return [x / l, y / l, z / l];
}
void hash01;
