import { hash01 } from '../../gameplay/rng.js';
import { Segmenter, bays, baseFace, glowText } from '../archkit.js';
const MATS = {
    ashlar: [
        { front: ['#c8b89a', '#9a8a70'], roof: ['#d6c8aa', '#a8987c'], side: ['#f0dcb4', '#5a4e3c'], edge: '#efe2c4' },
        { front: ['#b4aea0', '#86806e'], roof: ['#c8c2b2', '#9a9482'], side: ['#e8dcc0', '#4a463a'], edge: '#e6e0d0' },
    ],
    timber: [
        { front: ['#efe4cc', '#d2c2a0'], roof: ['#8a4a34', '#5e3022'], side: ['#fff0d0', '#6a5a40'], edge: '#5a3a24' },
    ],
    brick: [
        { front: ['#a85a40', '#7a3e2c'], roof: ['#6a5a5e', '#4a3e42'], side: ['#e8a07c', '#3e2218'], edge: '#d8c8a8' },
    ],
    banner: [
        { front: ['#b8aa8c', '#8a7c62'], roof: ['#c8baa0', '#9a8c72'], side: ['#ecd8b0', '#544836'], edge: '#e8d8b4' },
    ],
    chapel: [
        { front: ['#d4c8b0', '#a89c84'], roof: ['#5a6070', '#3a404c'], side: ['#f4e4c4', '#5e5444'], edge: '#f0e4c8' },
    ],
};
const ARCHS = ['ashlar', 'timber', 'brick', 'banner', 'chapel'];
const HERALD = [['#2a4a9a', '#e8c25a'], ['#a8262e', '#f0e6d0'], ['#2a6a3a', '#e8c25a'], ['#5a2a7a', '#f0e6d0'], ['#1e1e24', '#d8b04a']];
const WARM = ['#ffcf7a', '#ffb85a', '#ffe0a0'];
export class CastleArchitecture {
    constructor() {
        this.seg = new Segmenter(ARCHS, MATS, 341);
    }
    style(index, kind) {
        if (kind === 'base') {
            return {
                frontTop: '#b4a688', frontBottom: '#857760', top: '#c8baa0', topBack: '#9a8c72', sideLit: '#ecd8b0', sideShade: '#4a4030',
                trim: '#e8d8b4', trimGlow: 'rgba(255,200,120,0.5)', windowLit: WARM, windowOff: '#3a3024', accent: '#e8c25a', glow: 0.2, sidePattern: 'grid',
            };
        }
        const { seg, role } = this.seg.of(index);
        const m = seg.mat;
        const st = {
            frontTop: m.front[0], frontBottom: m.front[1], top: m.roof[0], topBack: m.roof[1], sideLit: m.side[0], sideShade: m.side[1],
            trim: m.edge, trimGlow: 'rgba(255,210,140,0.45)', windowLit: WARM, windowOff: '#2e261c',
            accent: '#e8c25a', glow: role === 'crown' ? 0.3 : 0,
            sidePattern: seg.arch === 'timber' ? 'fins' : seg.arch === 'chapel' ? 'band' : 'grid',
        };
        if (kind === 'milestone')
            return { ...st, trim: '#f0c860', trimGlow: 'rgba(240,200,96,0.95)', accent: '#f0c860', glow: 1 };
        if (kind === 'crystal')
            return { ...st, trim: '#ff6a8a', trimGlow: 'rgba(255,100,140,1)', accent: '#ff6a8a', glow: 0.8 };
        return st;
    }
    paint(g, pw, ph, index, kind, st, x0, u) {
        // golden late-afternoon sun from the right
        baseFace(g, pw, ph, st.frontTop, st.frontBottom, x0, u, 'rgba(255,200,120,0.2)', 'rgba(40,40,80,0.24)');
        if (kind === 'base')
            return this.gate(g, pw, ph, x0, u, index, true);
        const { seg, role } = this.seg.of(index);
        const c = { g, pw, ph, x0, u, index, mat: seg.mat, k: seg.k };
        if (kind === 'milestone')
            return this.band(c);
        if (role === 'podium')
            this.gate(g, pw, ph, x0, u, index, false);
        else if (seg.arch === 'ashlar')
            this.ashlar(c);
        else if (seg.arch === 'timber')
            this.timber(c);
        else if (seg.arch === 'brick')
            this.brick(c);
        else if (seg.arch === 'banner')
            this.banners(c);
        else
            this.chapel(c);
        if (role === 'crown')
            this.battlements(c);
        if (kind === 'crystal')
            this.gem(c);
    }
    B(c, pitch, width, fn) { bays(c.x0, c.pw, c.u, pitch, width, fn); }
    /** courses of stone blocks, world-anchored, alternating joints */
    courses(c, rows, blockW, tone = 0.1) {
        const { g, pw, ph, u, index } = c;
        for (let r = 0; r < rows; r++) {
            const y = (ph * r) / rows, h = ph / rows;
            const off = (r % 2) * blockW / 2;
            bays(c.x0 - off, pw, u, blockW, blockW, (x, w, k) => {
                const hv = hash01(k * 5 + r, index * 3);
                g.fillStyle = hv < 0.33 ? `rgba(255,240,210,${tone})` : hv < 0.66 ? `rgba(0,0,0,${tone * 0.8})` : 'rgba(0,0,0,0)';
                g.fillRect(x + 1, y + 1, w - 2, h - 2);
                g.fillStyle = 'rgba(60,48,34,0.4)';
                g.fillRect(x + w - Math.max(0.6, 14 * u), y, Math.max(0.6, 14 * u), h);
            });
            g.fillStyle = 'rgba(60,48,34,0.4)';
            g.fillRect(0, y, pw, Math.max(0.6, ph * 0.025));
        }
    }
    /** a window: arched or pointed, warm candlelight (deterministic per bay) or dark, with a sill */
    window(c, x, y, w, h, k, shape, rate = 0.55, leaded = false) {
        const { g, index } = c;
        g.save();
        g.beginPath();
        if (shape === 'rect')
            g.rect(x, y, w, h);
        else {
            g.moveTo(x, y + h);
            g.lineTo(x, y + w * 0.5);
            if (shape === 'arch')
                g.arc(x + w / 2, y + w * 0.5, w / 2, Math.PI, 0);
            else {
                g.quadraticCurveTo(x, y, x + w / 2, y - w * 0.1);
                g.quadraticCurveTo(x + w, y, x + w, y + w * 0.5);
            }
            g.lineTo(x + w, y + h);
            g.closePath();
        }
        const lit = hash01(index * 733 + 5, k) < rate;
        if (lit) {
            const lg = g.createLinearGradient(0, y, 0, y + h);
            lg.addColorStop(0, WARM[Math.floor(hash01(k, index) * WARM.length)]);
            lg.addColorStop(1, '#c87a30');
            g.fillStyle = lg;
        }
        else
            g.fillStyle = '#2a241c';
        g.fill();
        if (leaded) {
            g.clip();
            g.strokeStyle = lit ? 'rgba(90,60,30,0.6)' : 'rgba(120,110,90,0.35)';
            g.lineWidth = 0.6;
            g.beginPath();
            for (let i = -3; i < 6; i++) {
                g.moveTo(x + i * w * 0.3, y);
                g.lineTo(x + i * w * 0.3 + h, y + h);
                g.moveTo(x + i * w * 0.3 + h, y);
                g.lineTo(x + i * w * 0.3, y + h);
            }
            g.stroke();
        }
        g.restore();
        g.fillStyle = 'rgba(240,226,196,0.8)';
        g.fillRect(x - w * 0.12, y + h, w * 1.24, Math.max(0.8, h * 0.08));
    }
    ashlar(c) {
        this.courses(c, 3, 480);
        const { ph } = c;
        this.B(c, 1300, 300, (x, w, k) => this.window(c, x, ph * 0.18, w, ph * 0.6, k, 'arch'));
    }
    timber(c) {
        const { g, pw, ph, u, index } = c;
        // plaster with dark oak frame: posts, rails, braces in alternating directions
        const oak = '#4a2e1c';
        g.fillStyle = 'rgba(120,90,50,0.08)';
        this.B(c, 220, 220, (x, w, k) => { if (hash01(k, index) < 0.4)
            g.fillRect(x, ph * hash01(k, 3) * 0.8, w * 0.6, ph * 0.15); });
        g.fillStyle = oak;
        g.fillRect(0, 0, pw, Math.max(1, ph * 0.08));
        g.fillRect(0, ph * 0.92, pw, Math.max(1, ph * 0.08));
        g.strokeStyle = oak;
        g.lineWidth = Math.max(1, 60 * u);
        g.beginPath();
        this.B(c, 900, 900, (x, w, k) => {
            g.moveTo(x, 0);
            g.lineTo(x, ph);
            if (hash01(k, index * 5) < 0.5) {
                g.moveTo(x, ph);
                g.lineTo(x + w * 0.35, 0);
            }
            else {
                g.moveTo(x + w * 0.35, ph);
                g.lineTo(x, 0);
            }
        });
        g.stroke();
        this.B(c, 900, 280, (x, w, k) => this.window(c, x + 160 * u, ph * 0.22, w, ph * 0.52, k, 'rect', 0.6, true));
        // flower boxes now and then
        this.B(c, 900, 320, (x, w, k) => {
            if (hash01(k, index * 9) < 0.4) {
                const bx = x + 140 * u;
                g.fillStyle = '#5a3a22';
                g.fillRect(bx, ph * 0.76, w, ph * 0.08);
                for (let i = 0; i < 4; i++) {
                    g.fillStyle = i % 2 ? '#d83a4a' : '#4a8a3a';
                    g.beginPath();
                    g.arc(bx + w * (0.15 + i * 0.24), ph * 0.75, Math.max(0.8, w * 0.1), 0, Math.PI * 2);
                    g.fill();
                }
            }
        });
    }
    brick(c) {
        const { g, pw, ph, u, index } = c;
        // running-bond brick + pale stone quoins around pointed windows
        const rows = 6;
        for (let r = 0; r < rows; r++) {
            const y = (ph * r) / rows;
            g.fillStyle = 'rgba(230,200,170,0.35)';
            g.fillRect(0, y, pw, Math.max(0.5, ph * 0.015));
            bays(c.x0 - (r % 2) * 110, pw, u, 220, 220, (x, w, k) => {
                g.fillRect(x, y, Math.max(0.5, 12 * u), ph / rows);
                if (hash01(k + r * 31, index) < 0.2) {
                    g.fillStyle = 'rgba(60,20,10,0.18)';
                    g.fillRect(x, y, w, ph / rows);
                    g.fillStyle = 'rgba(230,200,170,0.35)';
                }
            });
        }
        this.B(c, 1200, 300, (x, w, k) => {
            g.fillStyle = '#e4d6b8';
            for (let i = 0; i < 4; i++) {
                const qy = ph * (0.14 + i * 0.18);
                g.fillRect(x - w * 0.22, qy, w * (i % 2 ? 1.3 : 1.44), ph * 0.12);
            }
            this.window(c, x, ph * 0.2, w, ph * 0.6, k, 'point', 0.55, true);
        });
    }
    banners(c) {
        const { g, ph, u } = c;
        this.courses(c, 3, 520, 0.08);
        // tall hanging banners with generic charges (stripes, chevron, star, crescent)
        this.B(c, 1500, 420, (x, w, k) => {
            const [bg, fg] = HERALD[Math.floor(hash01(k, c.k * 7 + 1) * HERALD.length)];
            g.fillStyle = '#3a2a1a';
            g.fillRect(x - w * 0.1, ph * 0.02, w * 1.2, Math.max(1, ph * 0.05));
            g.fillStyle = bg;
            g.beginPath();
            g.moveTo(x, ph * 0.06);
            g.lineTo(x + w, ph * 0.06);
            g.lineTo(x + w, ph * 0.86);
            g.lineTo(x + w / 2, ph * 0.98);
            g.lineTo(x, ph * 0.86);
            g.closePath();
            g.fill();
            const sh = g.createLinearGradient(x, 0, x + w, 0);
            sh.addColorStop(0, 'rgba(0,0,0,0.25)');
            sh.addColorStop(0.5, 'rgba(255,255,255,0.08)');
            sh.addColorStop(1, 'rgba(0,0,0,0.2)');
            g.fillStyle = sh;
            g.fill();
            g.fillStyle = fg;
            g.strokeStyle = fg;
            const cx = x + w / 2, cy = ph * 0.48, s = Math.min(w, ph) * 0.3;
            const motif = Math.floor(hash01(k, c.k * 7 + 2) * 4);
            if (motif === 0) {
                g.fillRect(x + w * 0.42, ph * 0.06, w * 0.16, ph * 0.8);
            }
            else if (motif === 1) {
                g.lineWidth = Math.max(1, s * 0.3);
                g.beginPath();
                g.moveTo(x + w * 0.1, cy + s * 0.6);
                g.lineTo(cx, cy - s * 0.4);
                g.lineTo(x + w * 0.9, cy + s * 0.6);
                g.stroke();
            }
            else if (motif === 2) {
                g.beginPath();
                for (let i = 0; i < 10; i++) {
                    const a = -Math.PI / 2 + (i * Math.PI) / 5, r = i % 2 ? s * 0.4 : s;
                    g.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r);
                }
                g.closePath();
                g.fill();
            }
            else {
                g.beginPath();
                g.arc(cx, cy, s * 0.8, 0, Math.PI * 2);
                g.fill();
                g.fillStyle = bg;
                g.beginPath();
                g.arc(cx + s * 0.35, cy - s * 0.1, s * 0.7, 0, Math.PI * 2);
                g.fill();
            }
            g.fillStyle = fg;
            g.fillRect(x, ph * 0.06, w, Math.max(0.8, ph * 0.03));
        });
        this.B(c, 1500, 240, (x, w, k) => this.window(c, x + 750 * u, ph * 0.24, w, ph * 0.5, k, 'arch', 0.5));
    }
    chapel(c) {
        const { g, ph, index } = c;
        this.courses(c, 2, 600, 0.06);
        // tall pointed stained-glass windows (jewel colours), with tracery
        const glass = ['#2a5ab0', '#b02a3a', '#e8b030', '#3a8a4a', '#7a3ab0'];
        this.B(c, 1100, 360, (x, w, k) => {
            const y = ph * 0.1, h = ph * 0.78;
            g.save();
            g.beginPath();
            g.moveTo(x, y + h);
            g.lineTo(x, y + w * 0.6);
            g.quadraticCurveTo(x, y, x + w / 2, y - w * 0.15);
            g.quadraticCurveTo(x + w, y, x + w, y + w * 0.6);
            g.lineTo(x + w, y + h);
            g.closePath();
            g.fillStyle = '#1a1a2a';
            g.fill();
            g.clip();
            const n = 5;
            for (let i = 0; i < n * 3; i++) {
                g.fillStyle = glass[Math.floor(hash01(i + k * 17, index) * glass.length)];
                g.globalAlpha = 0.85;
                g.fillRect(x + (w * (i % 3)) / 3, y - w * 0.2 + ((h + w * 0.2) * Math.floor(i / 3)) / n, w / 3, (h + w * 0.2) / n);
            }
            g.globalAlpha = 1;
            g.strokeStyle = 'rgba(40,36,30,0.9)';
            g.lineWidth = Math.max(0.6, w * 0.05);
            g.beginPath();
            g.moveTo(x + w / 2, y - w * 0.15);
            g.lineTo(x + w / 2, y + h);
            for (let i = 1; i < n; i++) {
                const yy = y - w * 0.2 + ((h + w * 0.2) * i) / n;
                g.moveTo(x, yy);
                g.lineTo(x + w, yy);
            }
            g.stroke();
            g.restore();
            g.fillStyle = 'rgba(240,228,200,0.85)';
            g.fillRect(x - w * 0.1, y + h, w * 1.2, Math.max(0.8, ph * 0.05));
        });
    }
    gate(g, pw, ph, x0, u, index, isBase) {
        const c = { g, pw, ph, x0, u, index, mat: MATS.ashlar[0], k: 0 };
        this.courses(c, isBase ? 5 : 3, 560);
        // big arched gateway with portcullis, flanked by torches
        const cx = (0 - x0) * u;
        const one = (gx, gw) => {
            const top = ph * (isBase ? 0.32 : 0.12);
            g.fillStyle = '#e8dcc0';
            g.beginPath();
            g.moveTo(gx - gw * 0.08, ph);
            g.lineTo(gx - gw * 0.08, top + gw * 0.5);
            g.arc(gx + gw / 2, top + gw * 0.5, gw * 0.58, Math.PI, 0);
            g.lineTo(gx + gw * 1.08, ph);
            g.closePath();
            g.fill();
            const ig = g.createLinearGradient(0, top, 0, ph);
            ig.addColorStop(0, '#2a1e14');
            ig.addColorStop(1, '#5a3a20');
            g.fillStyle = ig;
            g.beginPath();
            g.moveTo(gx, ph);
            g.lineTo(gx, top + gw * 0.5);
            g.arc(gx + gw / 2, top + gw * 0.5, gw / 2, Math.PI, 0);
            g.lineTo(gx + gw, ph);
            g.closePath();
            g.fill();
            g.save();
            g.clip();
            // warm courtyard light glowing beyond
            const lg = g.createRadialGradient(gx + gw / 2, ph, 0, gx + gw / 2, ph, gw * 0.7);
            lg.addColorStop(0, 'rgba(255,200,110,0.75)');
            lg.addColorStop(1, 'rgba(255,200,110,0)');
            g.fillStyle = lg;
            g.fillRect(gx, top, gw, ph - top);
            g.strokeStyle = 'rgba(30,24,20,0.9)';
            g.lineWidth = Math.max(0.8, gw * 0.025);
            g.beginPath();
            for (let i = 1; i < 8; i++) {
                g.moveTo(gx + (gw * i) / 8, top);
                g.lineTo(gx + (gw * i) / 8, ph * 0.72);
            }
            for (let i = 0; i < 5; i++) {
                const yy = top + gw * 0.2 + i * (ph * 0.72 - top - gw * 0.2) / 4;
                g.moveTo(gx, yy);
                g.lineTo(gx + gw, yy);
            }
            g.stroke();
            g.restore();
            for (const s of [-1, 1]) {
                const tx = gx + gw / 2 + s * gw * 0.78, ty = ph * 0.45;
                g.fillStyle = '#3a2a1a';
                g.fillRect(tx - gw * 0.02, ty, gw * 0.04, ph * 0.18);
                const fg = g.createRadialGradient(tx, ty, 0, tx, ty, gw * 0.18);
                fg.addColorStop(0, 'rgba(255,210,120,0.95)');
                fg.addColorStop(0.3, 'rgba(255,140,50,0.6)');
                fg.addColorStop(1, 'rgba(255,140,50,0)');
                g.fillStyle = fg;
                g.fillRect(tx - gw * 0.18, ty - gw * 0.18, gw * 0.36, gw * 0.36);
            }
        };
        if (isBase) {
            const gw = Math.min(1900 * u, ph * 0.75);
            one(cx - gw / 2, gw);
        }
        else
            bays(x0, pw, u, 2600, Math.min(1600, (ph / u) * 0.9), (bx, bw) => one(bx, bw));
        if (isBase) {
            g.fillStyle = '#efe2c4';
            g.fillRect(cx - 2300 * u, ph * 0.05, 4600 * u, Math.max(1.5, ph * 0.16));
            glowText(g, 'STACK  TOWER', cx, ph * 0.13, ph * 0.11, '#5a3e22', 'rgba(255,220,150,0.6)');
        }
    }
    battlements(c) {
        const { g, pw, ph } = c;
        // merlons and crenels across the top + a corbel line
        g.fillStyle = 'rgba(40,32,26,0.55)';
        g.fillRect(0, 0, pw, ph * 0.3);
        g.fillStyle = c.mat.front[0];
        this.B(c, 520, 300, (x, w) => {
            g.fillRect(x, 0, w, ph * 0.3);
            g.fillStyle = 'rgba(255,240,210,0.25)';
            g.fillRect(x, 0, w, Math.max(0.8, ph * 0.04));
            g.fillStyle = 'rgba(30,24,18,0.5)';
            g.fillRect(x + w * 0.45, ph * 0.08, Math.max(0.8, w * 0.1), ph * 0.16);
            g.fillStyle = c.mat.front[0];
        });
        g.fillStyle = 'rgba(40,32,26,0.5)';
        this.B(c, 260, 140, (x, w) => g.fillRect(x, ph * 0.3, w, ph * 0.08));
    }
    band(c) {
        const { g, pw, ph, x0, u, index } = c;
        // carved stone band with a gilt line and a shield bearing the floor number
        const bg = g.createLinearGradient(0, 0, 0, ph);
        bg.addColorStop(0, '#d8caa8');
        bg.addColorStop(1, '#a89878');
        g.fillStyle = bg;
        g.fillRect(0, 0, pw, ph);
        g.strokeStyle = 'rgba(80,64,44,0.5)';
        g.lineWidth = Math.max(0.6, ph * 0.03);
        g.beginPath();
        this.B(c, 360, 360, (x, w) => { g.moveTo(x, ph * 0.5); g.quadraticCurveTo(x + w * 0.25, ph * 0.2, x + w * 0.5, ph * 0.5); g.quadraticCurveTo(x + w * 0.75, ph * 0.8, x + w, ph * 0.5); });
        g.stroke();
        g.fillStyle = '#f0c860';
        g.fillRect(0, ph * 0.06, pw, Math.max(1, ph * 0.05));
        g.fillRect(0, ph * 0.89, pw, Math.max(1, ph * 0.05));
        const cx = (0 - x0) * u, s = ph * 0.46;
        const [col] = HERALD[index % HERALD.length];
        g.fillStyle = '#f0c860';
        g.beginPath();
        g.moveTo(cx - s * 1.05, ph * 0.08);
        g.lineTo(cx + s * 1.05, ph * 0.08);
        g.lineTo(cx + s * 1.05, ph * 0.5);
        g.quadraticCurveTo(cx + s, ph * 0.86, cx, ph * 0.96);
        g.quadraticCurveTo(cx - s, ph * 0.86, cx - s * 1.05, ph * 0.5);
        g.closePath();
        g.fill();
        g.fillStyle = col;
        g.beginPath();
        g.moveTo(cx - s * 0.9, ph * 0.14);
        g.lineTo(cx + s * 0.9, ph * 0.14);
        g.lineTo(cx + s * 0.9, ph * 0.5);
        g.quadraticCurveTo(cx + s * 0.86, ph * 0.8, cx, ph * 0.89);
        g.quadraticCurveTo(cx - s * 0.86, ph * 0.8, cx - s * 0.9, ph * 0.5);
        g.closePath();
        g.fill();
        glowText(g, String(index), cx, ph * 0.48, ph * 0.36, '#fff2c8', 'rgba(240,200,96,0.9)');
    }
    gem(c) {
        const { g, ph, x0, u } = c;
        const cx = (0 - x0) * u, cy = ph / 2, s = ph * 0.3;
        g.fillStyle = '#c89a3a';
        g.beginPath();
        g.arc(cx, cy, s * 1.3, 0, Math.PI * 2);
        g.fill();
        g.fillStyle = '#f0d080';
        g.beginPath();
        g.arc(cx, cy, s * 1.12, 0, Math.PI * 2);
        g.fill();
        g.save();
        g.shadowColor = '#ff6a8a';
        g.shadowBlur = 12;
        const gg = g.createRadialGradient(cx - s * 0.3, cy - s * 0.3, 0, cx, cy, s);
        gg.addColorStop(0, '#ffd0dc');
        gg.addColorStop(0.4, '#ff3a64');
        gg.addColorStop(1, '#8a0a2a');
        g.fillStyle = gg;
        g.beginPath();
        for (let i = 0; i < 8; i++) {
            const a = (i * Math.PI) / 4 + Math.PI / 8;
            g.lineTo(cx + Math.cos(a) * s, cy + Math.sin(a) * s);
        }
        g.closePath();
        g.fill();
        g.restore();
        g.strokeStyle = 'rgba(255,220,230,0.6)';
        g.lineWidth = 0.7;
        g.beginPath();
        g.moveTo(cx - s * 0.5, cy);
        g.lineTo(cx, cy - s * 0.5);
        g.lineTo(cx + s * 0.5, cy);
        g.lineTo(cx, cy + s * 0.5);
        g.closePath();
        g.stroke();
    }
}
