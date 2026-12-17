import { hash01 } from '../../gameplay/rng.js';
const MATERIALS = [
    { name: 'graphite', front: ['#2d2546', '#1a1530'], roof: ['#5d5486', '#3a3260'], side: ['#463d6e', '#120e22'], slab: '#8f84c4', mullion: 'rgba(10,6,24,0.75)' },
    { name: 'titanium', front: ['#4a4470', '#2e2950'], roof: ['#8d86b8', '#5c5590'], side: ['#6a63a0', '#1c1838'], slab: '#c9c0f0', mullion: 'rgba(20,14,44,0.7)' },
    { name: 'indigo', front: ['#241c58', '#140f36'], roof: ['#5244a0', '#33287a'], side: ['#3d318a', '#0e0a28'], slab: '#9b8af0', mullion: 'rgba(8,4,30,0.8)' },
    { name: 'pearl', front: ['#6d6596', '#4a4372'], roof: ['#b4add8', '#827aae'], side: ['#8e87bf', '#2a2550'], slab: '#ece6ff', mullion: 'rgba(30,24,60,0.6)' },
    { name: 'bronze', front: ['#3b2c40', '#231a2a'], roof: ['#7a6070', '#4e3c50'], side: ['#5a4458', '#160f1a'], slab: '#d8b98e', mullion: 'rgba(16,8,16,0.75)' },
];
const INTERIORS = {
    warm: ['#ffd9a3', '#ffc98a', '#ffe7c2'],
    cool: ['#dbe6ff', '#c3d4ff', '#eef2ff'],
    violet: ['#d3c4ff', '#b8a2ff', '#e8deff'],
};
const ARCHS = ['curtain', 'ribbed', 'residential', 'porthole', 'ribbon', 'lattice'];
export class Architecture {
    constructor() {
        this.segs = [];
    }
    segmentOf(index) {
        while (!this.segs.length || this.segs[this.segs.length - 1].start + this.segs[this.segs.length - 1].len <= index) {
            const k = this.segs.length;
            const prev = this.segs[k - 1];
            const start = prev ? prev.start + prev.len : 1;
            const len = 3 + Math.floor(hash01(k, 11) * 5);
            let arch = ARCHS[Math.floor(hash01(k, 12) * ARCHS.length)];
            if (prev && arch === prev.arch)
                arch = ARCHS[(ARCHS.indexOf(arch) + 1 + k) % ARCHS.length];
            let mat = MATERIALS[Math.floor(hash01(k, 13) * MATERIALS.length)];
            if (prev && mat === prev.mat)
                mat = MATERIALS[(MATERIALS.indexOf(mat) + 2) % MATERIALS.length];
            const interior = arch === 'residential' || mat.name === 'bronze' ? 'warm' : hash01(k, 14) < 0.55 ? 'cool' : 'violet';
            this.segs.push({ id: k, start, len, arch, mat, interior, podium: hash01(k, 15) < 0.55 && len >= 4 });
        }
        // binary search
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
        return { seg, pos, role };
    }
    style(index, kind) {
        if (kind === 'base') {
            return {
                frontTop: '#2a2244', frontBottom: '#151027', top: '#5d5486', topBack: '#3a3260', sideLit: '#463d6e', sideShade: '#100c20',
                trim: '#cbb8ff', trimGlow: 'rgba(155,123,255,0.9)', windowLit: INTERIORS.warm, windowOff: '#130f24',
                accent: '#b8a2ff', glow: 0.6, sidePattern: 'band',
            };
        }
        const { seg, role } = this.segmentOf(index);
        const m = seg.mat;
        const st = {
            frontTop: m.front[0], frontBottom: m.front[1], top: m.roof[0], topBack: m.roof[1], sideLit: m.side[0], sideShade: m.side[1],
            trim: m.slab, trimGlow: 'rgba(170,150,255,0.8)', windowLit: INTERIORS[seg.interior], windowOff: '#0f0b20',
            accent: '#b8a2ff', glow: role === 'crown' ? 0.75 : 0,
            sidePattern: seg.arch === 'curtain' || seg.arch === 'ribbon' ? 'band' : seg.arch === 'ribbed' ? 'fins' : 'grid',
        };
        if (kind === 'milestone') {
            return { ...st, trim: '#e9c47a', trimGlow: 'rgba(233,196,122,0.95)', accent: '#e9c47a', glow: 1, windowLit: ['#ffe2a8', '#f6d08a', '#fff1d0'] };
        }
        if (kind === 'crystal') {
            // keeps the building's material: only the trim and the emblem reveal the energy floor
            return { ...st, trim: '#aee8f2', trimGlow: 'rgba(134,217,230,1)', accent: '#86d9e6', glow: 0.7 };
        }
        return st;
    }
    /* ================================================================ painting */
    paint(g, pw, ph, index, kind, st, x0, u) {
        // material body with soft vertical falloff and world-anchored key light
        const body = g.createLinearGradient(0, 0, 0, ph);
        body.addColorStop(0, st.frontTop);
        body.addColorStop(1, st.frontBottom);
        g.fillStyle = body;
        g.fillRect(0, 0, pw, ph);
        const lx0 = (-7500 - x0) * u, lx1 = (7500 - x0) * u;
        const light = g.createLinearGradient(lx0, 0, lx1, 0);
        light.addColorStop(0, 'rgba(4,2,14,0.32)');
        light.addColorStop(0.55, 'rgba(0,0,0,0)');
        light.addColorStop(1, 'rgba(240,232,255,0.1)');
        g.fillStyle = light;
        g.fillRect(0, 0, pw, ph);
        if (kind === 'base')
            return this.paintLobby(g, pw, ph, st, x0, u);
        const { seg, role } = this.segmentOf(index);
        const ctx = { g, pw, ph, st, x0, u, index, seg };
        if (kind === 'milestone')
            return this.paintSkyLobby(ctx);
        if (role === 'podium' && kind !== 'crystal')
            return this.paintPodium(ctx);
        switch (seg.arch) {
            case 'curtain':
                this.paintCurtain(ctx);
                break;
            case 'ribbed':
                this.paintRibbed(ctx);
                break;
            case 'residential':
                this.paintResidential(ctx);
                break;
            case 'porthole':
                this.paintPorthole(ctx);
                break;
            case 'ribbon':
                this.paintRibbon(ctx);
                break;
            case 'lattice':
                this.paintLattice(ctx);
                break;
        }
        if (role === 'crown')
            this.paintCrown(ctx);
        if (kind === 'crystal')
            this.paintCore(ctx);
    }
    /** world-grid bays covering the bitmap: callback(xPx, widthPx, k) */
    bays(c, pitch, width, fn) {
        const k0 = Math.floor(c.x0 / pitch) - 1, k1 = Math.ceil((c.x0 + c.pw / c.u) / pitch) + 1;
        for (let k = k0; k <= k1; k++) {
            const x = (k * pitch + (pitch - width) / 2 - c.x0) * c.u;
            const w = width * c.u;
            if (x + w < 0 || x > c.pw)
                continue;
            fn(x, w, k);
        }
    }
    /** an interior seen through a window: lit room, blinds, silhouettes, or dark glass reflecting the sky */
    room(c, x, y, w, h, k, litRate) {
        const { g, st, index } = c;
        const r = hash01(index * 977 + 13, k);
        if (r < litRate) {
            const col = st.windowLit[Math.floor(hash01(k, index * 7) * st.windowLit.length)];
            const dim = 0.55 + 0.45 * hash01(index, k * 5);
            const rg = g.createLinearGradient(0, y, 0, y + h);
            rg.addColorStop(0, col);
            rg.addColorStop(1, shade(col, 0.55));
            g.globalAlpha = dim;
            g.fillStyle = rg;
            g.fillRect(x, y, w, h);
            // ceiling light strip
            g.fillStyle = 'rgba(255,255,255,0.55)';
            g.fillRect(x, y, w, Math.max(0.8, h * 0.1));
            const v = hash01(k * 3, index);
            if (v < 0.22) {
                // blinds
                g.fillStyle = 'rgba(40,24,40,0.22)';
                for (let yy = y + h * 0.2; yy < y + h; yy += Math.max(1.6, h * 0.16))
                    g.fillRect(x, yy, w, Math.max(0.6, h * 0.05));
            }
            else if (v < 0.3 && w > 4) {
                // a person or a plant in the room
                g.fillStyle = 'rgba(30,18,40,0.55)';
                const sx = x + w * (0.25 + 0.5 * hash01(k, index + 3));
                g.beginPath();
                g.ellipse(sx, y + h * 0.78, w * 0.12, h * 0.3, 0, 0, Math.PI * 2);
                g.fill();
            }
            g.globalAlpha = 1;
        }
        else {
            // dark glass with the sky reflected diagonally (world-anchored)
            const gl = g.createLinearGradient(x, y, x + w, y + h);
            gl.addColorStop(0, '#221a44');
            gl.addColorStop(1, '#0c0920');
            g.fillStyle = gl;
            g.fillRect(x, y, w, h);
            g.fillStyle = 'rgba(200,185,255,0.12)';
            g.beginPath();
            g.moveTo(x + w * 0.15, y + h);
            g.lineTo(x + w * 0.45, y);
            g.lineTo(x + w * 0.62, y);
            g.lineTo(x + w * 0.32, y + h);
            g.closePath();
            g.fill();
        }
    }
    paintCurtain(c) {
        const { g, pw, ph, u } = c;
        // a continuous glass skin with fine mullions and interiors glowing behind it
        const y = ph * 0.16, h = ph * 0.7;
        const gl = g.createLinearGradient(0, y, 0, y + h);
        gl.addColorStop(0, '#2a2156');
        gl.addColorStop(1, '#120e2c');
        g.fillStyle = gl;
        g.fillRect(0, y, pw, h);
        this.bays(c, 900, 860, (x, w, k) => {
            if (hash01(c.index * 31, k) < 0.55) {
                g.globalAlpha = 0.75;
                this.room(c, x, y + h * 0.08, w, h * 0.9, k, 1);
                g.globalAlpha = 1;
            }
        });
        // glass reflection sweep across the whole facade
        const rx = (-c.x0 * u) % (3000 * u);
        const rf = g.createLinearGradient(rx - 600 * u, y, rx + 600 * u, y + h);
        rf.addColorStop(0, 'rgba(220,210,255,0)');
        rf.addColorStop(0.5, 'rgba(220,210,255,0.16)');
        rf.addColorStop(1, 'rgba(220,210,255,0)');
        g.fillStyle = rf;
        g.fillRect(0, y, pw, h);
        g.fillStyle = c.seg.mat.mullion;
        this.bays(c, 300, 22, (x, w) => g.fillRect(x, y, Math.max(0.7, w), h));
        g.fillRect(0, y + h * 0.5, pw, Math.max(0.6, ph * 0.02));
    }
    paintRibbed(c) {
        const { g, ph } = c;
        // vertical metal fins with narrow lit slits between them
        const y = ph * 0.12, h = ph * 0.78;
        this.bays(c, 440, 170, (x, w, k) => this.room(c, x, y, w, h, k, 0.6));
        this.bays(c, 440, 210, (x, w) => {
            const fx = x + w * 1.05;
            const fg = g.createLinearGradient(fx, 0, fx + w, 0);
            fg.addColorStop(0, c.st.sideShade);
            fg.addColorStop(0.5, c.st.frontTop);
            fg.addColorStop(1, c.st.sideLit);
            g.fillStyle = fg;
            g.fillRect(fx, 0, w, ph);
        });
    }
    paintResidential(c) {
        const { g, ph, u } = c;
        // punched windows with balconies: slab, glass railing, warm interiors
        const y = ph * 0.18, h = ph * 0.56;
        this.bays(c, 1000, 720, (x, w, k) => {
            this.room(c, x, y, w, h, k, 0.68);
            g.fillStyle = 'rgba(0,0,0,0.3)';
            g.fillRect(x - 1, y - 1, w + 2, 1);
        });
        // balcony slab and railing running along the floor
        const by = ph * 0.74;
        g.fillStyle = c.st.trim;
        g.globalAlpha = 0.55;
        g.fillRect(0, by, c.pw, Math.max(1, ph * 0.05));
        g.globalAlpha = 1;
        g.fillStyle = 'rgba(200,190,255,0.14)';
        g.fillRect(0, by - ph * 0.17, c.pw, ph * 0.17);
        g.fillStyle = 'rgba(220,210,255,0.35)';
        g.fillRect(0, by - ph * 0.17, c.pw, Math.max(0.6, u * 18));
        // occasional plants on balconies
        this.bays(c, 1000, 120, (x, w, k) => {
            if (hash01(k, c.index * 11) < 0.25) {
                g.fillStyle = 'rgba(120,180,140,0.7)';
                g.beginPath();
                g.ellipse(x + w * 2.5, by - ph * 0.06, w * 0.7, ph * 0.09, 0, 0, Math.PI * 2);
                g.fill();
            }
        });
    }
    paintPorthole(c) {
        const { g, ph } = c;
        // station-module look: panelled hull with round windows
        g.strokeStyle = 'rgba(0,0,0,0.25)';
        g.lineWidth = 1;
        this.bays(c, 1200, 1200, (x, w) => g.strokeRect(x + 0.5, ph * 0.1, w - 1, ph * 0.8));
        this.bays(c, 600, 300, (x, w, k) => {
            const cx = x + w / 2, cy = ph * 0.48, r = Math.min(w, ph * 0.6) / 2;
            g.save();
            g.beginPath();
            g.arc(cx, cy, r, 0, Math.PI * 2);
            g.clip();
            this.room(c, cx - r, cy - r, r * 2, r * 2, k, 0.62);
            g.restore();
            g.strokeStyle = c.st.trim;
            g.globalAlpha = 0.6;
            g.lineWidth = Math.max(0.8, r * 0.18);
            g.beginPath();
            g.arc(cx, cy, r, 0, Math.PI * 2);
            g.stroke();
            g.globalAlpha = 1;
        });
    }
    paintRibbon(c) {
        const { g, pw, ph } = c;
        // horizontal ribbon window over a solid spandrel
        const y = ph * 0.22, h = ph * 0.42;
        this.bays(c, 760, 760, (x, w, k) => this.room(c, x, y, w, h, k, 0.58));
        g.fillStyle = c.seg.mat.mullion;
        this.bays(c, 760, 24, (x, w) => g.fillRect(x, y, Math.max(0.7, w), h));
        // spandrel with a recessed line
        g.fillStyle = 'rgba(0,0,0,0.18)';
        g.fillRect(0, y + h, pw, ph * 0.06);
        g.fillStyle = 'rgba(230,220,255,0.12)';
        g.fillRect(0, y + h + ph * 0.06, pw, Math.max(0.6, ph * 0.02));
    }
    paintLattice(c) {
        const { g, ph, u } = c;
        // exoskeleton: diagonal bracing in front of the glazing
        const y = ph * 0.14, h = ph * 0.72;
        this.bays(c, 700, 640, (x, w, k) => this.room(c, x, y, w, h, k, 0.55));
        g.strokeStyle = c.st.trim;
        g.globalAlpha = 0.5;
        g.lineWidth = Math.max(1, u * 60);
        this.bays(c, 1400, 1400, (x, w, k) => {
            g.beginPath();
            if ((k + c.index) % 2 === 0) {
                g.moveTo(x, 0);
                g.lineTo(x + w, ph);
            }
            else {
                g.moveTo(x, ph);
                g.lineTo(x + w, 0);
            }
            g.stroke();
        });
        g.globalAlpha = 1;
    }
    paintPodium(c) {
        const { g, pw, ph, u } = c;
        // technical floor: louvres and status lights
        g.fillStyle = 'rgba(0,0,0,0.25)';
        g.fillRect(0, ph * 0.14, pw, ph * 0.72);
        for (let i = 0; i < 6; i++) {
            const yy = ph * (0.18 + i * 0.11);
            g.fillStyle = 'rgba(210,200,255,0.14)';
            g.fillRect(0, yy, pw, Math.max(0.7, ph * 0.035));
        }
        this.bays(c, 2200, 60, (x, w, k) => {
            g.fillStyle = hash01(k, c.index) < 0.5 ? 'rgba(134,217,230,0.85)' : 'rgba(203,184,255,0.85)';
            g.fillRect(x, ph * 0.5, Math.max(1, w), Math.max(1, u * 60));
        });
    }
    paintCrown(c) {
        const { g, pw, ph } = c;
        // the crown of a building: a soft light wash under the roof line
        const cg = g.createLinearGradient(0, 0, 0, ph * 0.45);
        cg.addColorStop(0, 'rgba(203,184,255,0.32)');
        cg.addColorStop(1, 'rgba(203,184,255,0)');
        g.fillStyle = cg;
        g.fillRect(0, 0, pw, ph * 0.45);
    }
    paintSkyLobby(c) {
        const { g, pw, ph, u, index } = c;
        // double-glazed sky lobby with warm gold light and the floor number
        const y = ph * 0.14, h = ph * 0.72;
        const gl = g.createLinearGradient(0, y, 0, y + h);
        gl.addColorStop(0, '#ffe2a8');
        gl.addColorStop(1, '#b8874a');
        g.globalAlpha = 0.55;
        g.fillStyle = gl;
        g.fillRect(0, y, pw, h);
        g.globalAlpha = 1;
        g.fillStyle = 'rgba(40,24,10,0.55)';
        this.bays(c, 500, 30, (x, w) => g.fillRect(x, y, Math.max(0.8, w), h));
        const cx = (0 - c.x0) * u;
        const label = String(index);
        g.font = `700 ${Math.round(ph * 0.42)}px Oxanium, system-ui, sans-serif`;
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        const tw = g.measureText(label).width + ph * 0.7;
        g.fillStyle = 'rgba(24,14,8,0.88)';
        g.fillRect(cx - tw / 2, y, tw, h);
        g.save();
        g.shadowColor = '#e9c47a';
        g.shadowBlur = 8;
        g.fillStyle = '#fff0c8';
        g.fillText(label, cx, ph * 0.52);
        g.restore();
    }
    paintCore(c) {
        const { g, pw, ph, u } = c;
        // energy floor: a thin luminous conduit along the slab and the crystal emblem
        const cy0 = ph * 0.9;
        const cg = g.createLinearGradient(0, cy0 - ph * 0.06, 0, cy0 + ph * 0.06);
        cg.addColorStop(0, 'rgba(134,217,230,0)');
        cg.addColorStop(0.5, 'rgba(174,232,242,0.7)');
        cg.addColorStop(1, 'rgba(134,217,230,0)');
        g.fillStyle = cg;
        g.fillRect(0, cy0 - ph * 0.06, pw, ph * 0.12);
        const plate = ph * 0.52;
        g.fillStyle = 'rgba(8,10,28,0.85)';
        g.fillRect((0 - c.x0) * u - plate * 0.62, ph * 0.18, plate * 1.24, ph * 0.64);
        const cx = (0 - c.x0) * u, cy = ph / 2, s = ph * 0.32;
        g.save();
        g.shadowColor = '#86d9e6';
        g.shadowBlur = 12;
        const gg = g.createLinearGradient(cx, cy - s, cx, cy + s);
        gg.addColorStop(0, '#ffffff');
        gg.addColorStop(1, '#6fcfe0');
        g.fillStyle = gg;
        g.beginPath();
        g.moveTo(cx, cy - s);
        g.lineTo(cx + s * 0.62, cy);
        g.lineTo(cx, cy + s);
        g.lineTo(cx - s * 0.62, cy);
        g.closePath();
        g.fill();
        g.restore();
        void pw;
    }
    paintLobby(g, pw, ph, st, x0, u) {
        // ground-floor lobby: tall glazing, canopy and a warm entrance
        const y = ph * 0.18, h = ph * 0.82;
        const gl = g.createLinearGradient(0, y, 0, y + h);
        gl.addColorStop(0, '#3a2a50');
        gl.addColorStop(1, '#1a1228');
        g.fillStyle = gl;
        g.fillRect(0, y, pw, h);
        const k0 = Math.floor(x0 / 700) - 1, k1 = Math.ceil((x0 + pw / u) / 700) + 1;
        for (let k = k0; k <= k1; k++) {
            const x = (k * 700 - x0) * u;
            if (hash01(k, 3) < 0.6) {
                const wg = g.createLinearGradient(0, y, 0, y + h);
                wg.addColorStop(0, 'rgba(255,217,163,0.75)');
                wg.addColorStop(1, 'rgba(255,190,120,0.25)');
                g.fillStyle = wg;
                g.fillRect(x + 40 * u, y + h * 0.1, 620 * u, h * 0.9);
            }
            g.fillStyle = 'rgba(10,6,20,0.8)';
            g.fillRect(x, y, Math.max(1, 40 * u), h);
        }
        // entrance canopy
        const cx = (0 - x0) * u;
        g.fillStyle = st.trim;
        g.globalAlpha = 0.85;
        g.fillRect(cx - 1300 * u, y - ph * 0.04, 2600 * u, Math.max(1.2, ph * 0.06));
        g.globalAlpha = 1;
        const eg = g.createRadialGradient(cx, ph, 0, cx, ph, 1400 * u);
        eg.addColorStop(0, 'rgba(255,230,190,0.75)');
        eg.addColorStop(1, 'rgba(255,230,190,0)');
        g.fillStyle = eg;
        g.fillRect(cx - 1400 * u, y, 2800 * u, h);
    }
}
function shade(hex, k) {
    const n = parseInt(hex.slice(1), 16);
    const r = ((n >> 16) & 255) * k, g = ((n >> 8) & 255) * k, b = (n & 255) * k;
    return `rgb(${r | 0},${g | 0},${b | 0})`;
}
