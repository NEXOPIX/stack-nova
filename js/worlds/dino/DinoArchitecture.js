import { hash01 } from '../../gameplay/rng.js';
const MATS = {
    stone: [
        { front: ['#8e8576', '#655d50'], roof: ['#a39a88', '#746b5c'], side: ['#c9b08a', '#3e382f'], edge: '#d8ccb4' },
        { front: ['#7a7c78', '#53554f'], roof: ['#979890', '#686a63'], side: ['#c0aa88', '#2e302c'], edge: '#cfcfc4' },
    ],
    log: [
        { front: ['#7a5236', '#553722'], roof: ['#8e6a48', '#5e4430'], side: ['#d09a68', '#352214'], edge: '#c79a6a' },
        { front: ['#8a6440', '#5e4228'], roof: ['#9c7a52', '#6a5034'], side: ['#d8aa74', '#3a2818'], edge: '#d4ac78' },
    ],
    thatch: [
        { front: ['#c4a25e', '#94743c'], roof: ['#c8aa6a', '#957a44'], side: ['#ecc888', '#5a4420'], edge: '#e6cc8a' },
    ],
    hide: [
        { front: ['#b08458', '#86603c'], roof: ['#a07a54', '#74583a'], side: ['#e0b080', '#4a3420'], edge: '#5a3e26' },
        { front: ['#9a7a62', '#6e5442'], roof: ['#9a7c66', '#6a5444'], side: ['#d4a888', '#3c2c22'], edge: '#4a3426' },
    ],
    clay: [
        { front: ['#b8774c', '#8a5232'], roof: ['#a8785a', '#7a543c'], side: ['#e8a476', '#4a2a18'], edge: '#e2b48a' },
        { front: ['#c49a6c', '#946c46'], roof: ['#b49470', '#86684c'], side: ['#f0c290', '#56402a'], edge: '#ecd0a4' },
    ],
};
const ARCHS = ['stone', 'log', 'thatch', 'hide', 'clay'];
const FIRE = ['#ffb35a', '#ff9a3c', '#ffd07a'];
const OCHRE = ['#a8401e', '#c8662a', '#3a2a22', '#e8d6b0'];
export class DinoArchitecture {
    constructor() {
        this.segs = [];
    }
    segmentOf(index) {
        while (!this.segs.length || this.segs[this.segs.length - 1].start + this.segs[this.segs.length - 1].len <= index) {
            const k = this.segs.length;
            const prev = this.segs[k - 1];
            const start = prev ? prev.start + prev.len : 1;
            let arch = ARCHS[Math.floor(hash01(k, 141) * ARCHS.length)];
            if (prev && arch === prev.arch)
                arch = ARCHS[(ARCHS.indexOf(arch) + 2) % ARCHS.length];
            const mats = MATS[arch];
            this.segs.push({
                start, len: 3 + Math.floor(hash01(k, 142) * 4), arch, mat: mats[Math.floor(hash01(k, 143) * mats.length)],
                podium: k === 0 || hash01(k, 145) < 0.3,
            });
        }
        let lo = 0, hi = this.segs.length - 1;
        while (lo < hi) {
            const mid = (lo + hi + 1) >> 1;
            if (this.segs[mid].start <= index)
                lo = mid;
            else
                hi = mid - 1;
        }
        const seg = this.segs[lo];
        const pos = index - seg.start;
        const role = pos === seg.len - 1 ? 'crown' : pos === 0 && seg.podium ? 'podium' : 'body';
        return { seg, role };
    }
    style(index, kind) {
        if (kind === 'base') {
            return {
                frontTop: '#6e665a', frontBottom: '#463f36', top: '#8f8676', topBack: '#625a4e', sideLit: '#c4a47c', sideShade: '#2e2a24',
                trim: '#e0d2b4', trimGlow: 'rgba(255,190,110,0.6)', windowLit: FIRE, windowOff: '#2a2018', accent: '#ffb35a', glow: 0.2, sidePattern: 'none',
            };
        }
        const { seg, role } = this.segmentOf(index);
        const m = seg.mat;
        const st = {
            frontTop: m.front[0], frontBottom: m.front[1], top: m.roof[0], topBack: m.roof[1], sideLit: m.side[0], sideShade: m.side[1],
            trim: m.edge, trimGlow: 'rgba(255,190,110,0.55)', windowLit: FIRE, windowOff: '#241a12',
            accent: '#ffb35a', glow: role === 'crown' ? 0.25 : 0,
            sidePattern: seg.arch === 'log' ? 'fins' : seg.arch === 'stone' || seg.arch === 'clay' ? 'grid' : 'none',
        };
        if (kind === 'milestone')
            return { ...st, trim: '#f0c868', trimGlow: 'rgba(240,190,90,0.95)', accent: '#f0c868', glow: 1 };
        if (kind === 'crystal')
            return { ...st, trim: '#ffc45a', trimGlow: 'rgba(255,170,60,1)', accent: '#ffb347', glow: 0.75 };
        return st;
    }
    paint(g, pw, ph, index, kind, st, x0, u) {
        const body = g.createLinearGradient(0, 0, 0, ph);
        body.addColorStop(0, st.frontTop);
        body.addColorStop(1, st.frontBottom);
        g.fillStyle = body;
        g.fillRect(0, 0, pw, ph);
        // warm late-morning sun from the right, cool sky fill on the left
        const light = g.createLinearGradient((-7500 - x0) * u, 0, (7500 - x0) * u, 0);
        light.addColorStop(0, 'rgba(30,50,70,0.26)');
        light.addColorStop(0.55, 'rgba(0,0,0,0)');
        light.addColorStop(1, 'rgba(255,200,130,0.16)');
        g.fillStyle = light;
        g.fillRect(0, 0, pw, ph);
        if (kind === 'base')
            return this.foundation(g, pw, ph, x0, u);
        const { seg, role } = this.segmentOf(index);
        const c = { g, pw, ph, st, x0, u, index, seg };
        if (kind === 'milestone')
            return this.frieze(c);
        if (role === 'podium')
            this.cave(c);
        else if (seg.arch === 'stone')
            this.stone(c);
        else if (seg.arch === 'log')
            this.logs(c);
        else if (seg.arch === 'thatch')
            this.thatch(c);
        else if (seg.arch === 'hide')
            this.hide(c);
        else
            this.clay(c);
        if (role === 'crown')
            this.eave(c);
        if (kind === 'crystal')
            this.amber(c);
    }
    /** world-anchored repeating bays (pitch/width in world units) */
    bays(c, pitch, width, fn) {
        const k0 = Math.floor(c.x0 / pitch) - 1, k1 = Math.ceil((c.x0 + c.pw / c.u) / pitch) + 1;
        for (let k = k0; k <= k1; k++) {
            const x = (k * pitch + (pitch - width) / 2 - c.x0) * c.u, w = width * c.u;
            if (x + w < 0 || x > c.pw)
                continue;
            fn(x, w, k);
        }
    }
    /** an opening: firelit interior (flicker baked per floor) or dark */
    opening(c, x, y, w, h, k, rate, arch = false) {
        const { g, index } = c;
        g.save();
        g.beginPath();
        if (arch) {
            g.moveTo(x, y + h);
            g.lineTo(x, y + w * 0.5);
            g.quadraticCurveTo(x, y, x + w / 2, y);
            g.quadraticCurveTo(x + w, y, x + w, y + w * 0.5);
            g.lineTo(x + w, y + h);
            g.closePath();
        }
        else
            g.rect(x, y, w, h);
        g.fillStyle = 'rgba(20,12,8,0.85)';
        g.fill();
        g.clip();
        if (hash01(index * 619 + 3, k) < rate) {
            const fg = g.createRadialGradient(x + w / 2, y + h, 0, x + w / 2, y + h, Math.max(w, h) * 1.1);
            fg.addColorStop(0, FIRE[Math.floor(hash01(k, index) * FIRE.length)]);
            fg.addColorStop(0.55, 'rgba(200,90,30,0.55)');
            fg.addColorStop(1, 'rgba(40,16,8,0)');
            g.globalAlpha = 0.65 + 0.35 * hash01(index, k * 7);
            g.fillStyle = fg;
            g.fillRect(x, y, w, h);
            g.globalAlpha = 1;
        }
        g.restore();
    }
    stone(c) {
        const { g, pw, ph, u, index } = c;
        // dry-stone courses: irregular blocks, world-anchored, with mortar shadows
        const rows = 3;
        for (let r = 0; r < rows; r++) {
            const y = (ph * r) / rows, h = ph / rows;
            const off = r * 170;
            const k0 = Math.floor((c.x0 - off) / 340) - 1, k1 = Math.ceil((c.x0 + pw / u - off) / 340) + 1;
            for (let k = k0; k <= k1; k++) {
                const wv = 240 + 160 * hash01(k * 3 + r, index * 5);
                const x = (k * 340 + off - c.x0) * u;
                const shade = hash01(k, index * 11 + r);
                g.fillStyle = shade < 0.33 ? 'rgba(255,240,210,0.08)' : shade < 0.66 ? 'rgba(0,0,0,0.08)' : 'rgba(80,90,70,0.1)';
                g.fillRect(x, y + 1, wv * u, h - 2);
                g.fillStyle = 'rgba(30,24,18,0.45)';
                g.fillRect(x + wv * u, y, Math.max(0.7, 22 * u), h);
                g.fillStyle = 'rgba(255,240,210,0.14)';
                g.fillRect(x, y + 1, wv * u, Math.max(0.5, h * 0.08));
            }
            g.fillStyle = 'rgba(30,24,18,0.4)';
            g.fillRect(0, y, pw, Math.max(0.6, ph * 0.02));
        }
        // small arched windows with firelight, a few mossy tufts
        this.bays(c, 1400, 420, (x, w, k) => this.opening(c, x, ph * 0.22, w, ph * 0.62, k, 0.6, true));
        this.bays(c, 900, 140, (x, w, k) => {
            if (hash01(k, index * 13) < 0.35) {
                g.fillStyle = 'rgba(90,120,60,0.7)';
                g.beginPath();
                g.ellipse(x, ph * 0.02, w * 0.7, ph * 0.06, 0, 0, Math.PI);
                g.fill();
            }
        });
    }
    logs(c) {
        const { g, pw, ph, u, index } = c;
        // stacked horizontal logs: rounded shading, bark streaks
        const n = 3;
        for (let i = 0; i < n; i++) {
            const y = (ph * i) / n, h = ph / n;
            const lg = g.createLinearGradient(0, y, 0, y + h);
            lg.addColorStop(0, 'rgba(255,220,170,0.18)');
            lg.addColorStop(0.35, 'rgba(0,0,0,0)');
            lg.addColorStop(1, 'rgba(20,10,4,0.4)');
            g.fillStyle = lg;
            g.fillRect(0, y, pw, h);
            g.fillStyle = 'rgba(40,24,12,0.35)';
            this.bays(c, 260, 160, (x, w, k) => {
                if (hash01(k + i * 31, index) < 0.5)
                    g.fillRect(x, y + h * (0.3 + 0.4 * hash01(k, i)), w, Math.max(0.5, h * 0.06));
            });
        }
        // windows with hide curtains between notched posts
        this.bays(c, 1200, 420, (x, w, k) => {
            this.opening(c, x, ph * 0.18, w, ph * 0.64, k, 0.55);
            if (hash01(k, index * 3) < 0.5) {
                g.fillStyle = 'rgba(170,120,70,0.9)';
                g.beginPath();
                g.moveTo(x, ph * 0.18);
                g.lineTo(x + w * 0.55, ph * 0.18);
                g.quadraticCurveTo(x + w * 0.3, ph * 0.5, x + w * 0.1, ph * 0.82);
                g.lineTo(x, ph * 0.82);
                g.fill();
            }
        });
        // vertical posts with rope lashing
        this.bays(c, 1200, 120, (x, w) => {
            const px = x + 600 * u;
            const pg = g.createLinearGradient(px, 0, px + w, 0);
            pg.addColorStop(0, c.st.sideShade);
            pg.addColorStop(1, c.st.sideLit);
            g.fillStyle = pg;
            g.fillRect(px, 0, w, ph);
            g.fillStyle = 'rgba(220,190,130,0.7)';
            for (const f of [0.3, 0.38])
                g.fillRect(px - w * 0.15, ph * f, w * 1.3, Math.max(0.6, ph * 0.04));
        });
    }
    thatch(c) {
        const { g, pw, ph, u, index } = c;
        // layered straw: short vertical strokes in staggered rows
        for (let r = 0; r < 3; r++) {
            const y = (ph * r) / 3;
            g.fillStyle = 'rgba(60,40,10,0.25)';
            g.fillRect(0, y + ph / 3 - Math.max(0.8, ph * 0.03), pw, Math.max(0.8, ph * 0.03));
            this.bays(c, 60, 14, (x, w, k) => {
                const hv = hash01(k + r * 97, index);
                g.fillStyle = hv < 0.5 ? 'rgba(255,230,160,0.22)' : 'rgba(80,56,20,0.22)';
                g.fillRect(x, y + ph * 0.02, Math.max(0.5, w), ph / 3 * (0.75 + 0.25 * hv));
            });
        }
        void u;
        // round openings framed with twigs
        this.bays(c, 1500, 380, (x, w, k) => {
            const cy = ph * 0.5, r = Math.min(w, ph * 0.7) / 2;
            g.save();
            g.beginPath();
            g.ellipse(x + w / 2, cy, r, r * 0.9, 0, 0, Math.PI * 2);
            g.clip();
            this.opening(c, x + w / 2 - r, cy - r, r * 2, r * 2, k, 0.6);
            g.restore();
            g.strokeStyle = 'rgba(90,60,24,0.85)';
            g.lineWidth = Math.max(0.8, r * 0.16);
            g.beginPath();
            g.ellipse(x + w / 2, cy, r, r * 0.9, 0, 0, Math.PI * 2);
            g.stroke();
        });
    }
    hide(c) {
        const { g, ph, u, index } = c;
        // leather panels stretched between poles, sagging stitches, painted motifs
        this.bays(c, 900, 900, (x, w, k) => {
            const hg = g.createLinearGradient(x, 0, x + w, 0);
            hg.addColorStop(0, 'rgba(0,0,0,0.12)');
            hg.addColorStop(0.5, 'rgba(255,230,190,0.1)');
            hg.addColorStop(1, 'rgba(0,0,0,0.16)');
            g.fillStyle = hg;
            g.fillRect(x, 0, w, ph);
            // stitches along the top edge
            g.strokeStyle = 'rgba(40,24,14,0.6)';
            g.lineWidth = Math.max(0.5, u * 14);
            g.beginPath();
            for (let s = 0; s < 8; s++) {
                const sx = x + (w * (s + 0.5)) / 8;
                g.moveTo(sx, ph * 0.04);
                g.lineTo(sx + w * 0.02, ph * 0.14);
            }
            g.stroke();
            const mot = hash01(k, index * 7);
            g.fillStyle = OCHRE[Math.floor(hash01(k, index * 9) * 3)];
            g.globalAlpha = 0.75;
            const cx = x + w / 2, cy = ph * 0.52, s = Math.min(w * 0.22, ph * 0.3);
            if (mot < 0.33) {
                // concentric spiral of dots
                for (let i = 0; i < 9; i++) {
                    const a = i * 0.9, r = s * (0.2 + i * 0.09);
                    g.beginPath();
                    g.arc(cx + Math.cos(a) * r, cy + Math.sin(a) * r * 0.8, Math.max(0.6, s * 0.09), 0, Math.PI * 2);
                    g.fill();
                }
            }
            else if (mot < 0.66) {
                // zigzag band
                g.beginPath();
                for (let i = 0; i <= 6; i++)
                    g.lineTo(cx - s * 1.5 + i * s * 0.5, cy + (i % 2 ? -s * 0.45 : s * 0.45));
                g.lineWidth = Math.max(0.8, s * 0.16);
                g.strokeStyle = g.fillStyle;
                g.stroke();
            }
            else {
                // sun disc with rays
                g.beginPath();
                g.arc(cx, cy, s * 0.4, 0, Math.PI * 2);
                g.fill();
                g.lineWidth = Math.max(0.6, s * 0.1);
                g.strokeStyle = g.fillStyle;
                g.beginPath();
                for (let i = 0; i < 8; i++) {
                    const a = (i * Math.PI) / 4;
                    g.moveTo(cx + Math.cos(a) * s * 0.55, cy + Math.sin(a) * s * 0.55);
                    g.lineTo(cx + Math.cos(a) * s * 0.85, cy + Math.sin(a) * s * 0.85);
                }
                g.stroke();
            }
            g.globalAlpha = 1;
        });
        // poles
        this.bays(c, 900, 90, (x, w) => {
            const px = x - 450 * u + w / 2;
            g.fillStyle = '#4a321c';
            g.fillRect(px, 0, w, ph);
            g.fillStyle = 'rgba(255,220,170,0.25)';
            g.fillRect(px + w * 0.6, 0, w * 0.3, ph);
        });
    }
    clay(c) {
        const { g, pw, ph, index } = c;
        // smoothed mud plaster with hand-smear texture and an ochre band
        this.bays(c, 300, 300, (x, w, k) => {
            g.fillStyle = hash01(k, index * 5) < 0.5 ? 'rgba(255,230,200,0.06)' : 'rgba(60,30,10,0.07)';
            g.beginPath();
            g.ellipse(x + w / 2, ph * (0.3 + 0.4 * hash01(k, index)), w * 0.6, ph * 0.22, 0.2, 0, Math.PI * 2);
            g.fill();
        });
        g.fillStyle = 'rgba(168,64,30,0.55)';
        g.fillRect(0, ph * 0.84, pw, Math.max(1, ph * 0.06));
        g.fillStyle = 'rgba(232,214,176,0.5)';
        this.bays(c, 160, 40, (x, w) => g.fillRect(x, ph * 0.855, Math.max(0.6, w), Math.max(0.6, ph * 0.03)));
        this.bays(c, 1100, 380, (x, w, k) => {
            this.opening(c, x, ph * 0.16, w, ph * 0.6, k, 0.6, true);
            // painted animals: simple abstract quadrupeds (generic, not any character)
            if (hash01(k, index * 17) < 0.45) {
                const ax = x + w + 140 * c.u, ay = ph * 0.48, s = ph * 0.16;
                g.fillStyle = 'rgba(60,30,18,0.7)';
                g.beginPath();
                g.ellipse(ax + s, ay, s, s * 0.5, 0, 0, Math.PI * 2);
                g.fill();
                g.fillRect(ax + s * 0.3, ay, Math.max(0.6, s * 0.18), s * 0.9);
                g.fillRect(ax + s * 1.5, ay, Math.max(0.6, s * 0.18), s * 0.9);
                g.beginPath();
                g.moveTo(ax + s * 1.8, ay - s * 0.2);
                g.lineTo(ax + s * 2.6, ay - s * 0.9);
                g.lineTo(ax + s * 2.7, ay - s * 0.6);
                g.lineTo(ax + s * 1.9, ay + s * 0.1);
                g.fill();
            }
        });
    }
    cave(c) {
        const { g, pw, ph, index } = c;
        // rough rock with a wide cave mouth and a fire glowing inside
        this.stone(c);
        this.bays(c, 2600, 1300, (x, w, k) => {
            g.save();
            g.beginPath();
            g.moveTo(x, ph);
            g.bezierCurveTo(x, ph * 0.2, x + w * 0.2, ph * 0.04, x + w * 0.5, ph * 0.06);
            g.bezierCurveTo(x + w * 0.85, ph * 0.08, x + w, ph * 0.3, x + w, ph);
            g.closePath();
            const cg = g.createRadialGradient(x + w / 2, ph, 0, x + w / 2, ph, w * 0.6);
            cg.addColorStop(0, '#ffcf7a');
            cg.addColorStop(0.25, '#e07a2a');
            cg.addColorStop(0.7, '#3a1a0c');
            cg.addColorStop(1, '#180c06');
            g.fillStyle = cg;
            g.fill();
            g.clip();
            // silhouettes of hanging tools / drying hides inside
            g.fillStyle = 'rgba(20,10,4,0.55)';
            if (hash01(k, index) < 0.6) {
                g.beginPath();
                g.ellipse(x + w * 0.28, ph * 0.5, w * 0.06, ph * 0.18, 0, 0, Math.PI * 2);
                g.fill();
            }
            g.restore();
            g.strokeStyle = 'rgba(30,22,16,0.7)';
            g.lineWidth = Math.max(1, ph * 0.04);
            g.beginPath();
            g.moveTo(x, ph);
            g.bezierCurveTo(x, ph * 0.2, x + w * 0.2, ph * 0.04, x + w * 0.5, ph * 0.06);
            g.bezierCurveTo(x + w * 0.85, ph * 0.08, x + w, ph * 0.3, x + w, ph);
            g.stroke();
        });
        void pw;
    }
    eave(c) {
        const { g, pw, ph, u, index } = c;
        // thatched overhang at the top + tusks / horns hanging as ornaments
        const eg = g.createLinearGradient(0, 0, 0, ph * 0.24);
        eg.addColorStop(0, '#d8b870');
        eg.addColorStop(1, '#8a6a30');
        g.fillStyle = eg;
        g.fillRect(0, 0, pw, ph * 0.2);
        g.fillStyle = 'rgba(70,46,14,0.45)';
        this.bays(c, 50, 10, (x, w, k) => g.fillRect(x, ph * 0.1, Math.max(0.5, w), ph * (0.1 + 0.05 * hash01(k, index))));
        this.bays(c, 1300, 120, (x, w, k) => {
            if (hash01(k, index * 23) > 0.6)
                return;
            const tx = x + 650 * u;
            g.fillStyle = '#f0e6cc';
            g.beginPath();
            g.moveTo(tx, ph * 0.2);
            g.quadraticCurveTo(tx + w * 1.6, ph * 0.42, tx + w * 0.3, ph * 0.6);
            g.quadraticCurveTo(tx + w * 0.9, ph * 0.4, tx - w * 0.4, ph * 0.22);
            g.fill();
            g.fillStyle = 'rgba(120,100,70,0.5)';
            g.fillRect(tx - w * 0.4, ph * 0.2, w * 0.8, Math.max(0.6, ph * 0.03));
        });
    }
    frieze(c) {
        const { g, pw, ph, u, index } = c;
        // carved stone frieze: relief bands of spirals, gold-ochre paint, the floor number on a slab
        const fg = g.createLinearGradient(0, 0, 0, ph);
        fg.addColorStop(0, '#b0a088');
        fg.addColorStop(1, '#7a6c58');
        g.fillStyle = fg;
        g.fillRect(0, ph * 0.08, pw, ph * 0.84);
        g.strokeStyle = 'rgba(50,38,26,0.55)';
        g.lineWidth = Math.max(0.7, ph * 0.03);
        this.bays(c, 520, 360, (x, w) => {
            const cx = x + w / 2, cy = ph * 0.5, r = Math.min(w, ph) * 0.32;
            g.beginPath();
            for (let a = 0; a < Math.PI * 5; a += 0.25) {
                const rr = r * (a / (Math.PI * 5));
                g.lineTo(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr);
            }
            g.stroke();
        });
        g.fillStyle = 'rgba(240,200,104,0.8)';
        g.fillRect(0, ph * 0.08, pw, Math.max(1, ph * 0.05));
        g.fillRect(0, ph * 0.87, pw, Math.max(1, ph * 0.05));
        const cx = (0 - c.x0) * u;
        const label = String(index);
        g.font = `700 ${Math.round(ph * 0.42)}px Outfit, system-ui, sans-serif`;
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        const tw = g.measureText(label).width + ph * 0.8;
        g.fillStyle = 'rgba(58,40,24,0.92)';
        g.beginPath();
        g.moveTo(cx - tw / 2, ph * 0.16);
        g.lineTo(cx + tw / 2, ph * 0.12);
        g.lineTo(cx + tw / 2 + ph * 0.06, ph * 0.86);
        g.lineTo(cx - tw / 2 - ph * 0.04, ph * 0.88);
        g.closePath();
        g.fill();
        g.save();
        g.shadowColor = '#f0c868';
        g.shadowBlur = 8;
        g.fillStyle = '#ffe2a0';
        g.fillText(label, cx, ph * 0.52);
        g.restore();
    }
    amber(c) {
        const { g, ph, u } = c;
        // a polished block of amber set in stone, glowing from within
        const cx = (0 - c.x0) * u, cy = ph / 2, s = ph * 0.34;
        g.fillStyle = 'rgba(40,28,18,0.85)';
        g.fillRect(cx - s * 1.2, ph * 0.1, s * 2.4, ph * 0.8);
        g.save();
        g.shadowColor = '#ffb347';
        g.shadowBlur = 12;
        const ag = g.createRadialGradient(cx - s * 0.2, cy - s * 0.3, 0, cx, cy, s);
        ag.addColorStop(0, '#fff0b8');
        ag.addColorStop(0.45, '#ffb347');
        ag.addColorStop(1, '#a8501a');
        g.fillStyle = ag;
        g.beginPath();
        g.moveTo(cx - s * 0.5, cy - s * 0.9);
        g.lineTo(cx + s * 0.55, cy - s * 0.8);
        g.lineTo(cx + s * 0.85, cy + s * 0.1);
        g.lineTo(cx + s * 0.3, cy + s * 0.9);
        g.lineTo(cx - s * 0.6, cy + s * 0.75);
        g.lineTo(cx - s * 0.85, cy - s * 0.1);
        g.closePath();
        g.fill();
        g.restore();
        g.fillStyle = 'rgba(255,255,255,0.55)';
        g.beginPath();
        g.ellipse(cx - s * 0.3, cy - s * 0.45, s * 0.18, s * 0.08, -0.5, 0, Math.PI * 2);
        g.fill();
    }
    foundation(g, pw, ph, x0, u) {
        // great boulders with a carved lintel; firelit entrance in the middle
        const k0 = Math.floor(x0 / 900) - 1, k1 = Math.ceil((x0 + pw / u) / 900) + 1;
        for (let k = k0; k <= k1; k++) {
            const x = (k * 900 - x0) * u, w = 900 * u;
            const bg = g.createRadialGradient(x + w * 0.6, ph * 0.3, 0, x + w / 2, ph / 2, w * 0.7);
            bg.addColorStop(0, 'rgba(255,240,210,0.16)');
            bg.addColorStop(1, 'rgba(0,0,0,0.18)');
            g.fillStyle = bg;
            g.beginPath();
            g.ellipse(x + w / 2, ph * 0.58, w * 0.52, ph * 0.48, 0, 0, Math.PI * 2);
            g.fill();
            g.strokeStyle = 'rgba(30,24,18,0.45)';
            g.lineWidth = Math.max(0.8, 18 * u);
            g.stroke();
        }
        const cx = (0 - x0) * u;
        const dw = 1800 * u;
        const dg = g.createRadialGradient(cx, ph, 0, cx, ph, dw * 0.7);
        dg.addColorStop(0, '#ffd07a');
        dg.addColorStop(0.4, '#c8602a');
        dg.addColorStop(1, '#1a0e08');
        g.fillStyle = dg;
        g.beginPath();
        g.moveTo(cx - dw / 2, ph);
        g.quadraticCurveTo(cx - dw / 2, ph * 0.34, cx, ph * 0.3);
        g.quadraticCurveTo(cx + dw / 2, ph * 0.34, cx + dw / 2, ph);
        g.fill();
        g.fillStyle = '#d8ccb4';
        g.fillRect(cx - 2200 * u, ph * 0.06, 4400 * u, Math.max(1.5, ph * 0.16));
        g.font = `700 ${Math.round(ph * 0.12)}px Outfit, system-ui, sans-serif`;
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        g.fillStyle = 'rgba(70,50,30,0.9)';
        g.fillText('STACK  TOWER', cx, ph * 0.14);
    }
}
