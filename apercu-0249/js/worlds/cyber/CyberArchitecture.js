import { hash01 } from '../../gameplay/rng.js';
import { Segmenter, bays, baseFace, glowText, rr } from '../archkit.js';
const MATS = {
    ceramic: [
        { front: ['#f4f7fa', '#d4dde6'], roof: ['#ffffff', '#dfe6ee'], side: ['#ffffff', '#9fb0c2'], edge: '#7ef0ff', tint: '#5ec8e8' },
        { front: ['#eef1ec', '#cfd8d0'], roof: ['#fbfcf8', '#dbe2da'], side: ['#fbfff8', '#9eb0a4'], edge: '#9effc8', tint: '#58d0b4' },
    ],
    glass: [
        { front: ['#9fdcf0', '#3c86b0'], roof: ['#d8f2fa', '#8cc4dc'], side: ['#c6f0ff', '#2a5a7a'], edge: '#e8fbff', tint: '#bff2ff' },
        { front: ['#a8e8dc', '#3a8c8a'], roof: ['#d8f6f0', '#8ccac0'], side: ['#d0fff6', '#2a6a64'], edge: '#e8fffb', tint: '#c4fff2' },
    ],
    garden: [
        { front: ['#eaf0ea', '#c8d4c8'], roof: ['#7cbc5c', '#4e8a3a'], side: ['#f4fff0', '#8aa48a'], edge: '#b4ff9a', tint: '#6cc8e0' },
    ],
    solar: [
        { front: ['#2a4a8a', '#16285a'], roof: ['#e6ecf4', '#b8c4d4'], side: ['#7aa4ff', '#101c40'], edge: '#ffd86a', tint: '#3a64c0' },
    ],
    lattice: [
        { front: ['#cfe8f4', '#8ab4cc'], roof: ['#f0f6fa', '#c4d4e0'], side: ['#ecfaff', '#5a7c94'], edge: '#7ef0ff', tint: '#a8e4f6' },
    ],
};
const ARCHS = ['ceramic', 'glass', 'garden', 'solar', 'lattice'];
export class CyberArchitecture {
    constructor() {
        this.seg = new Segmenter(ARCHS, MATS, 241);
    }
    style(index, kind) {
        if (kind === 'base') {
            return {
                frontTop: '#eef3f8', frontBottom: '#c6d2de', top: '#ffffff', topBack: '#d8e2ec', sideLit: '#ffffff', sideShade: '#8a9cb0',
                trim: '#7ef0ff', trimGlow: 'rgba(126,240,255,0.8)', windowLit: ['#bff2ff', '#9fe4ff'], windowOff: '#5a86a8', accent: '#7ef0ff', glow: 0.5, sidePattern: 'band',
            };
        }
        const { seg, role } = this.seg.of(index);
        const m = seg.mat;
        const st = {
            frontTop: m.front[0], frontBottom: m.front[1], top: m.roof[0], topBack: m.roof[1], sideLit: m.side[0], sideShade: m.side[1],
            trim: m.edge, trimGlow: 'rgba(126,240,255,0.55)', windowLit: [m.tint, '#e8fbff'], windowOff: '#4a7090',
            accent: m.edge, glow: role === 'crown' ? 0.7 : 0.25,
            sidePattern: seg.arch === 'glass' || seg.arch === 'lattice' ? 'grid' : seg.arch === 'solar' ? 'fins' : 'band',
        };
        if (kind === 'milestone')
            return { ...st, trim: '#7ef0ff', trimGlow: 'rgba(126,240,255,1)', accent: '#7ef0ff', glow: 1 };
        if (kind === 'crystal')
            return { ...st, trim: '#b48cff', trimGlow: 'rgba(180,140,255,1)', accent: '#b48cff', glow: 0.85 };
        return st;
    }
    paint(g, pw, ph, index, kind, st, x0, u) {
        baseFace(g, pw, ph, st.frontTop, st.frontBottom, x0, u, 'rgba(255,250,230,0.16)', 'rgba(40,80,130,0.2)');
        if (kind === 'base')
            return this.hub(g, pw, ph, x0, u, true);
        const { seg, role } = this.seg.of(index);
        const c = { g, pw, ph, x0, u, index, mat: seg.mat };
        if (kind === 'milestone')
            return this.holo(c);
        if (role === 'podium')
            this.hub(g, pw, ph, x0, u, false);
        else if (seg.arch === 'ceramic')
            this.ceramic(c);
        else if (seg.arch === 'glass')
            this.glass(c);
        else if (seg.arch === 'garden')
            this.garden(c);
        else if (seg.arch === 'solar')
            this.solar(c);
        else
            this.lattice(c);
        if (role === 'crown')
            this.cap(c);
        if (kind === 'crystal')
            this.core(c);
    }
    B(c, pitch, width, fn) { bays(c.x0, c.pw, c.u, pitch, width, fn); }
    /** a glass pane reflecting the sky (bright top, deeper bottom, a diagonal glint) */
    pane(c, x, y, w, h, k) {
        const { g, index, mat } = c;
        const pg = g.createLinearGradient(x, y, x, y + h);
        pg.addColorStop(0, '#e6f8ff');
        pg.addColorStop(0.45, mat.tint);
        pg.addColorStop(1, '#2c5a7c');
        g.fillStyle = pg;
        g.fillRect(x, y, w, h);
        if (hash01(k, index * 3) < 0.4) {
            g.fillStyle = 'rgba(255,255,255,0.35)';
            g.beginPath();
            g.moveTo(x + w * 0.2, y);
            g.lineTo(x + w * 0.45, y);
            g.lineTo(x + w * 0.15, y + h);
            g.lineTo(x - w * 0.1, y + h);
            g.closePath();
            g.fill();
        }
    }
    ceramic(c) {
        const { g, pw, ph } = c;
        // white panels with rounded ribbon windows and fine joints
        const ry = ph * 0.26, rh = ph * 0.46, r = rh / 2;
        this.B(c, 1600, 1360, (x, w, k) => {
            g.save();
            g.beginPath();
            rr(g, x, ry, w, rh, r);
            g.clip();
            this.pane(c, x, ry, w, rh, k);
            g.restore();
            g.strokeStyle = 'rgba(255,255,255,0.9)';
            g.lineWidth = Math.max(0.8, ph * 0.03);
            g.beginPath();
            rr(g, x, ry, w, rh, r);
            g.stroke();
        });
        g.fillStyle = 'rgba(80,110,140,0.18)';
        this.B(c, 800, 14, (x, w) => g.fillRect(x, 0, Math.max(0.5, w), ry * 0.9));
        g.fillStyle = c.mat.edge;
        g.globalAlpha = 0.55;
        g.fillRect(0, ph * 0.86, pw, Math.max(0.8, ph * 0.025));
        g.globalAlpha = 1;
    }
    glass(c) {
        const { g, pw, ph, u } = c;
        // full curtain wall: sky gradient across, slim white mullions, horizontal spandrel line
        this.pane(c, 0, 0, pw, ph, 0);
        const sk = g.createLinearGradient((-6000 - c.x0) * u, 0, (6000 - c.x0) * u, 0);
        sk.addColorStop(0, 'rgba(255,255,255,0)');
        sk.addColorStop(0.7, 'rgba(255,255,255,0.18)');
        sk.addColorStop(1, 'rgba(255,255,255,0)');
        g.fillStyle = sk;
        g.fillRect(0, 0, pw, ph);
        g.fillStyle = 'rgba(245,252,255,0.85)';
        this.B(c, 500, 22, (x, w) => g.fillRect(x, 0, Math.max(0.6, w), ph));
        g.fillRect(0, ph * 0.08, pw, Math.max(0.8, ph * 0.04));
        g.fillStyle = 'rgba(30,70,100,0.25)';
        g.fillRect(0, ph * 0.12, pw, Math.max(0.5, ph * 0.02));
    }
    garden(c) {
        const { g, pw, ph, index } = c;
        // recessed glazing behind a terrace slab with planters spilling greenery
        this.pane(c, 0, ph * 0.1, pw, ph * 0.55, 1);
        g.fillStyle = 'rgba(255,255,255,0.8)';
        this.B(c, 700, 18, (x, w) => g.fillRect(x, ph * 0.1, Math.max(0.6, w), ph * 0.55));
        g.fillStyle = '#f4f8f4';
        g.fillRect(0, ph * 0.64, pw, ph * 0.36);
        // greenery: blobs along the planter + trailing vines
        this.B(c, 180, 180, (x, w, k) => {
            const hv = hash01(k, index * 7);
            g.fillStyle = hv < 0.33 ? '#4e9a3c' : hv < 0.66 ? '#6cbc4a' : '#3c7e34';
            g.beginPath();
            g.ellipse(x + w / 2, ph * 0.64, w * 0.62, ph * (0.1 + 0.08 * hv), 0, Math.PI, 0);
            g.fill();
            if (hv > 0.55) {
                g.fillRect(x + w * 0.4, ph * 0.64, Math.max(0.8, w * 0.12), ph * (0.15 + 0.2 * hash01(k, index)));
            }
            if (hv > 0.85) {
                g.fillStyle = '#ffd0e8';
                g.beginPath();
                g.arc(x + w * 0.3, ph * 0.58, Math.max(0.8, w * 0.07), 0, Math.PI * 2);
                g.fill();
            }
        });
        g.fillStyle = 'rgba(80,110,90,0.25)';
        g.fillRect(0, ph * 0.94, pw, ph * 0.06);
    }
    solar(c) {
        const { g, ph } = c;
        // photovoltaic skin: deep blue cells in silver frames with a sky sheen
        this.B(c, 320, 290, (x, w, k) => {
            const cg = g.createLinearGradient(x, 0, x + w, ph);
            cg.addColorStop(0, '#3a5cb0');
            cg.addColorStop(0.5, '#1c2e6a');
            cg.addColorStop(1, '#2a4490');
            g.fillStyle = cg;
            g.fillRect(x, ph * 0.08, w, ph * 0.84);
            g.strokeStyle = 'rgba(140,180,255,0.35)';
            g.lineWidth = 0.6;
            g.beginPath();
            for (let i = 1; i < 3; i++) {
                g.moveTo(x + (w * i) / 3, ph * 0.08);
                g.lineTo(x + (w * i) / 3, ph * 0.92);
            }
            g.moveTo(x, ph * 0.5);
            g.lineTo(x + w, ph * 0.5);
            g.stroke();
            if (hash01(k, c.index) < 0.25) {
                g.fillStyle = 'rgba(255,255,255,0.16)';
                g.fillRect(x, ph * 0.08, w, ph * 0.3);
            }
        });
        g.fillStyle = 'rgba(220,230,245,0.9)';
        g.fillRect(0, 0, c.pw, ph * 0.08);
        g.fillRect(0, ph * 0.92, c.pw, ph * 0.08);
    }
    lattice(c) {
        const { g, pw, ph, u } = c;
        this.pane(c, 0, 0, pw, ph, 2);
        // diagrid exoskeleton: white diagonal struts (world-anchored), nodes at the crossings
        const pitch = 1800;
        g.strokeStyle = 'rgba(250,253,255,0.95)';
        g.lineWidth = Math.max(1, 40 * u);
        g.beginPath();
        this.B(c, pitch, pitch, (x, w) => {
            g.moveTo(x, ph);
            g.lineTo(x + w / 2, 0);
            g.lineTo(x + w, ph);
            g.moveTo(x, 0);
            g.lineTo(x + w / 2, ph);
            g.lineTo(x + w, 0);
        });
        g.stroke();
        g.fillStyle = '#ffffff';
        this.B(c, pitch / 2, 1, (x) => { g.beginPath(); g.arc(x, ph / 2, Math.max(1, 70 * u), 0, Math.PI * 2); g.fill(); });
        g.fillRect(0, 0, pw, Math.max(1, ph * 0.06));
        g.fillRect(0, ph * 0.94, pw, Math.max(1, ph * 0.06));
    }
    hub(g, pw, ph, x0, u, isBase) {
        // transit hall: tall glass doors with a light threshold, rounded canopy, pods inside
        const c = { g, pw, ph, x0, u, index: isBase ? 0 : 1, mat: MATS.glass[0] };
        this.pane(c, 0, ph * 0.18, pw, ph * 0.82, 7);
        g.fillStyle = 'rgba(255,255,255,0.85)';
        bays(x0, pw, u, 900, 30, (x, w) => g.fillRect(x, ph * 0.18, Math.max(0.8, w), ph * 0.82));
        g.fillStyle = '#f6f9fc';
        g.beginPath();
        rr(g, 0, 0, pw, ph * 0.2, [0, 0, ph * 0.1, ph * 0.1]);
        g.fill();
        g.fillStyle = '#7ef0ff';
        g.fillRect(0, ph * 0.18, pw, Math.max(1, ph * 0.025));
        // silhouettes of capsule pods waiting inside
        g.fillStyle = 'rgba(40,70,100,0.4)';
        bays(x0, pw, u, 2400, 700, (x, w) => { g.beginPath(); rr(g, x, ph * 0.62, w, ph * 0.28, ph * 0.14); g.fill(); });
        if (isBase) {
            const cx = (0 - x0) * u;
            g.fillStyle = 'rgba(255,255,255,0.92)';
            g.beginPath();
            rr(g, cx - 2400 * u, ph * 0.03, 4800 * u, ph * 0.13, ph * 0.06);
            g.fill();
            glowText(g, 'STACK  TOWER', cx, ph * 0.095, ph * 0.1, '#2a6a8c', '#7ef0ff');
        }
    }
    cap(c) {
        const { g, pw, ph } = c;
        // rounded crown with a glowing ring and landing-pad markers
        g.fillStyle = '#f8fbfd';
        g.beginPath();
        rr(g, 0, 0, pw, ph * 0.34, [ph * 0.17, ph * 0.17, 0, 0]);
        g.fill();
        g.save();
        g.shadowColor = c.mat.edge;
        g.shadowBlur = 8;
        g.fillStyle = c.mat.edge;
        g.fillRect(0, ph * 0.3, pw, Math.max(1, ph * 0.04));
        g.restore();
        g.fillStyle = 'rgba(40,80,110,0.5)';
        this.B(c, 1200, 220, (x, w) => g.fillRect(x, ph * 0.12, w, Math.max(0.8, ph * 0.04)));
    }
    holo(c) {
        const { g, pw, ph, x0, u, index } = c;
        // holographic band: translucent cyan glass, scan lines, the floor number floating in light
        const hg = g.createLinearGradient(0, 0, 0, ph);
        hg.addColorStop(0, '#163a5a');
        hg.addColorStop(1, '#0c2034');
        g.fillStyle = hg;
        g.fillRect(0, 0, pw, ph);
        g.fillStyle = 'rgba(126,240,255,0.12)';
        for (let y = 0; y < ph; y += Math.max(2, ph * 0.08))
            g.fillRect(0, y, pw, Math.max(0.5, ph * 0.02));
        g.fillStyle = 'rgba(126,240,255,0.5)';
        bays(x0, pw, u, 700, 300, (x, w, k) => { g.globalAlpha = 0.25 + 0.4 * hash01(k, index); g.fillRect(x, ph * 0.42, w, Math.max(0.8, ph * 0.05)); });
        g.globalAlpha = 1;
        g.fillStyle = '#7ef0ff';
        g.fillRect(0, 0, pw, Math.max(1, ph * 0.04));
        g.fillRect(0, ph * 0.96, pw, Math.max(1, ph * 0.04));
        const cx = (0 - x0) * u;
        g.fillStyle = 'rgba(10,30,50,0.9)';
        const tw = ph * 1.6;
        g.beginPath();
        rr(g, cx - tw / 2, ph * 0.14, tw, ph * 0.72, ph * 0.2);
        g.fill();
        glowText(g, String(index), cx, ph * 0.52, ph * 0.46, '#d8fbff', '#7ef0ff');
    }
    core(c) {
        const { g, ph, x0, u } = c;
        // energy core: violet sphere in a white ring
        const cx = (0 - x0) * u, cy = ph / 2, r = ph * 0.32;
        g.fillStyle = '#f8fbfd';
        g.beginPath();
        g.arc(cx, cy, r * 1.35, 0, Math.PI * 2);
        g.fill();
        g.save();
        g.shadowColor = '#b48cff';
        g.shadowBlur = 14;
        const cg = g.createRadialGradient(cx - r * 0.3, cy - r * 0.3, 0, cx, cy, r);
        cg.addColorStop(0, '#ffffff');
        cg.addColorStop(0.4, '#c8a8ff');
        cg.addColorStop(1, '#6a3ae0');
        g.fillStyle = cg;
        g.beginPath();
        g.arc(cx, cy, r, 0, Math.PI * 2);
        g.fill();
        g.restore();
    }
}
