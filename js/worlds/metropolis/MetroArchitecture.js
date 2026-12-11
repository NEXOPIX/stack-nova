import { hash01 } from '../../gameplay/rng.js';
const MATS = {
    glass: [
        { front: ['#3b5378', '#22314c'], roof: ['#9aa0ac', '#6a707e'], side: ['#c08a72', '#1c2840'], slab: '#d9dde6' },
        { front: ['#2f4a52', '#1a2c32'], roof: ['#a4a8ae', '#70757c'], side: ['#b88f70', '#14232a'], slab: '#cfd6d8' },
    ],
    office: [
        { front: ['#bab4ac', '#8f8981'], roof: ['#a9a49d', '#77736d'], side: ['#e0b090', '#5a5650'], slab: '#e8e4de' },
        { front: ['#5a5e68', '#3c4048'], roof: ['#8e9198', '#62656c'], side: ['#c49a80', '#24272e'], slab: '#c8ccd4' },
    ],
    residential: [
        { front: ['#dcd8d2', '#b4aea6'], roof: ['#b0aca6', '#827e78'], side: ['#f0c0a0', '#6a6660'], slab: '#ffffff' },
        { front: ['#cbb59a', '#a08a70'], roof: ['#b8a890', '#8a7a62'], side: ['#f0c49a', '#5e4e3c'], slab: '#f4ead8' },
    ],
    brick: [
        { front: ['#a85a3e', '#7a3e2a'], roof: ['#8a6a5e', '#5e463e'], side: ['#d98a60', '#4a2418'], slab: '#e6d2c0' },
    ],
    metal: [
        { front: ['#3e424c', '#2a2d34'], roof: ['#7a7e88', '#52555e'], side: ['#b08870', '#16181c'], slab: '#b8bcc6' },
        { front: ['#8a8f99', '#646973'], roof: ['#a8acb4', '#7a7e86'], side: ['#d8aa8a', '#34373e'], slab: '#e2e4ea' },
    ],
};
const ARCHS = ['glass', 'office', 'residential', 'brick', 'metal'];
const WARM = ['#ffd9a3', '#ffcf8c', '#fff0d0'];
const COOL = ['#e6eeff', '#d2defa', '#f4f6ff'];
export class MetroArchitecture {
    constructor() {
        this.segs = [];
    }
    segmentOf(index) {
        while (!this.segs.length || this.segs[this.segs.length - 1].start + this.segs[this.segs.length - 1].len <= index) {
            const k = this.segs.length;
            const prev = this.segs[k - 1];
            const start = prev ? prev.start + prev.len : 1;
            let arch = ARCHS[Math.floor(hash01(k, 41) * ARCHS.length)];
            if (prev && arch === prev.arch)
                arch = ARCHS[(ARCHS.indexOf(arch) + 2) % ARCHS.length];
            const mats = MATS[arch];
            this.segs.push({
                start, len: 3 + Math.floor(hash01(k, 42) * 5), arch, mat: mats[Math.floor(hash01(k, 43) * mats.length)],
                warm: arch === 'residential' || arch === 'brick' || hash01(k, 44) < 0.4, podium: k === 0 || hash01(k, 45) < 0.35,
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
                frontTop: '#4a4640', frontBottom: '#2c2a26', top: '#a8a49c', topBack: '#77736b', sideLit: '#d0a080', sideShade: '#24221e',
                trim: '#f2e6d0', trimGlow: 'rgba(255,220,170,0.7)', windowLit: WARM, windowOff: '#2a2622', accent: '#ffcf8c', glow: 0.3, sidePattern: 'band',
            };
        }
        const { seg, role } = this.segmentOf(index);
        const m = seg.mat;
        const st = {
            frontTop: m.front[0], frontBottom: m.front[1], top: m.roof[0], topBack: m.roof[1], sideLit: m.side[0], sideShade: m.side[1],
            trim: m.slab, trimGlow: 'rgba(255,220,170,0.6)', windowLit: seg.warm ? WARM : COOL, windowOff: '#1e2430',
            accent: '#ffcf8c', glow: role === 'crown' ? 0.4 : 0,
            sidePattern: seg.arch === 'glass' ? 'band' : seg.arch === 'metal' ? 'fins' : 'grid',
        };
        if (kind === 'milestone')
            return { ...st, trim: '#e9c47a', trimGlow: 'rgba(233,196,122,0.95)', accent: '#e9c47a', glow: 1 };
        if (kind === 'crystal')
            return { ...st, trim: '#aee8f2', trimGlow: 'rgba(134,217,230,1)', accent: '#86d9e6', glow: 0.7 };
        return st;
    }
    paint(g, pw, ph, index, kind, st, x0, u) {
        const body = g.createLinearGradient(0, 0, 0, ph);
        body.addColorStop(0, st.frontTop);
        body.addColorStop(1, st.frontBottom);
        g.fillStyle = body;
        g.fillRect(0, 0, pw, ph);
        // low sun from the right, warm; shade side cool
        const light = g.createLinearGradient((-7500 - x0) * u, 0, (7500 - x0) * u, 0);
        light.addColorStop(0, 'rgba(20,30,70,0.28)');
        light.addColorStop(0.55, 'rgba(0,0,0,0)');
        light.addColorStop(1, 'rgba(255,190,130,0.16)');
        g.fillStyle = light;
        g.fillRect(0, 0, pw, ph);
        if (kind === 'base')
            return this.lobby(g, pw, ph, x0, u);
        const { seg, role } = this.segmentOf(index);
        const c = { g, pw, ph, st, x0, u, index, seg };
        if (kind === 'milestone')
            return this.skyGarden(c);
        if (role === 'podium')
            this.shops(c);
        else if (seg.arch === 'glass')
            this.glass(c);
        else if (seg.arch === 'office')
            this.office(c);
        else if (seg.arch === 'residential')
            this.residential(c);
        else if (seg.arch === 'brick')
            this.brick(c);
        else
            this.metal(c);
        if (role === 'crown')
            this.terrace(c);
        if (kind === 'crystal')
            this.observatory(c);
    }
    bays(c, pitch, width, fn) {
        const k0 = Math.floor(c.x0 / pitch) - 1, k1 = Math.ceil((c.x0 + c.pw / c.u) / pitch) + 1;
        for (let k = k0; k <= k1; k++) {
            const x = (k * pitch + (pitch - width) / 2 - c.x0) * c.u, w = width * c.u;
            if (x + w < 0 || x > c.pw)
                continue;
            fn(x, w, k);
        }
    }
    room(c, x, y, w, h, k, rate) {
        const { g, st, index } = c;
        if (hash01(index * 613 + 5, k) < rate) {
            const col = st.windowLit[Math.floor(hash01(k, index * 3) * st.windowLit.length)];
            const rg = g.createLinearGradient(0, y, 0, y + h);
            rg.addColorStop(0, col);
            rg.addColorStop(1, 'rgba(120,80,50,0.9)');
            g.globalAlpha = 0.6 + 0.4 * hash01(index, k * 7);
            g.fillStyle = rg;
            g.fillRect(x, y, w, h);
            g.fillStyle = 'rgba(255,255,255,0.5)';
            g.fillRect(x, y, w, Math.max(0.8, h * 0.08));
            const v = hash01(k * 5, index);
            if (v < 0.25) {
                g.fillStyle = 'rgba(60,40,30,0.25)';
                for (let yy = y + h * 0.15; yy < y + h; yy += Math.max(1.5, h * 0.14))
                    g.fillRect(x, yy, w, Math.max(0.6, h * 0.04));
            }
            else if (v < 0.33) {
                g.fillStyle = 'rgba(40,30,30,0.5)';
                g.beginPath();
                g.ellipse(x + w * (0.3 + 0.4 * hash01(k, 2)), y + h * 0.8, w * 0.1, h * 0.28, 0, 0, Math.PI * 2);
                g.fill();
            }
            g.globalAlpha = 1;
        }
        else {
            // glass reflecting the sunset sky
            const gl = g.createLinearGradient(0, y, 0, y + h);
            gl.addColorStop(0, '#e8a080');
            gl.addColorStop(0.5, '#6a6a9a');
            gl.addColorStop(1, '#2a3050');
            g.fillStyle = gl;
            g.fillRect(x, y, w, h);
        }
    }
    glass(c) {
        const { g, pw, ph, u } = c;
        const y = ph * 0.06, h = ph * 0.88;
        // continuous reflective skin: the sunset sky mirrored, with a world-anchored sweep
        const gl = g.createLinearGradient(0, y, 0, y + h);
        gl.addColorStop(0, '#f0a888');
        gl.addColorStop(0.45, '#7a78a8');
        gl.addColorStop(1, '#2a3656');
        g.fillStyle = gl;
        g.globalAlpha = 0.85;
        g.fillRect(0, y, pw, h);
        g.globalAlpha = 1;
        this.bays(c, 900, 860, (x, w, k) => {
            if (hash01(c.index * 17, k) < 0.35) {
                g.globalAlpha = 0.55;
                this.room(c, x, y + h * 0.1, w, h * 0.85, k, 1);
                g.globalAlpha = 1;
            }
        });
        const rx = (-c.x0 * u) % (2600 * u);
        const sw = g.createLinearGradient(rx - 500 * u, y, rx + 500 * u, y + h);
        sw.addColorStop(0, 'rgba(255,240,220,0)');
        sw.addColorStop(0.5, 'rgba(255,240,220,0.3)');
        sw.addColorStop(1, 'rgba(255,240,220,0)');
        g.fillStyle = sw;
        g.fillRect(0, y, pw, h);
        g.fillStyle = 'rgba(20,24,36,0.55)';
        this.bays(c, 450, 18, (x, w) => g.fillRect(x, y, Math.max(0.6, w), h));
    }
    office(c) {
        const { g, pw, ph } = c;
        const y = ph * 0.24, h = ph * 0.48;
        this.bays(c, 800, 800, (x, w, k) => this.room(c, x, y, w, h, k, 0.62));
        g.fillStyle = 'rgba(30,30,36,0.5)';
        this.bays(c, 400, 20, (x, w) => g.fillRect(x, y, Math.max(0.6, w), h));
        // spandrel line + sun-shade blade
        g.fillStyle = 'rgba(255,255,255,0.18)';
        g.fillRect(0, y - ph * 0.06, pw, Math.max(1, ph * 0.04));
        g.fillStyle = 'rgba(0,0,0,0.22)';
        g.fillRect(0, y - ph * 0.02, pw, Math.max(1, ph * 0.03));
    }
    residential(c) {
        const { g, pw, ph, u } = c;
        const y = ph * 0.14, h = ph * 0.56;
        this.bays(c, 1100, 760, (x, w, k) => this.room(c, x, y, w, h, k, 0.7));
        // balcony slab, glass railing, plants and the odd parasol
        const by = ph * 0.72;
        g.fillStyle = c.seg.mat.slab;
        g.fillRect(0, by, pw, Math.max(1.2, ph * 0.07));
        g.fillStyle = 'rgba(0,0,0,0.25)';
        g.fillRect(0, by + ph * 0.07, pw, Math.max(1, ph * 0.03));
        g.fillStyle = 'rgba(200,220,240,0.22)';
        g.fillRect(0, by - ph * 0.2, pw, ph * 0.2);
        g.fillStyle = 'rgba(255,255,255,0.5)';
        g.fillRect(0, by - ph * 0.2, pw, Math.max(0.6, u * 16));
        this.bays(c, 1100, 160, (x, w, k) => {
            const r = hash01(k, c.index * 9);
            if (r < 0.45) {
                g.fillStyle = r < 0.2 ? '#4e7a46' : '#6a9a52';
                g.beginPath();
                g.ellipse(x + w * 3, by - ph * 0.08, w * 0.8, ph * 0.12, 0, 0, Math.PI * 2);
                g.fill();
            }
            else if (r < 0.55) {
                g.fillStyle = hash01(k, 3) < 0.5 ? '#e86a4a' : '#f0d27a';
                g.beginPath();
                g.moveTo(x, by - ph * 0.3);
                g.lineTo(x + w * 2.4, by - ph * 0.42);
                g.lineTo(x + w * 4.8, by - ph * 0.3);
                g.fill();
            }
        });
    }
    brick(c) {
        const { g, pw, ph, u } = c;
        // running bond, world-anchored
        g.fillStyle = 'rgba(40,16,10,0.25)';
        const rows = 6;
        for (let r = 0; r < rows; r++) {
            const yy = (ph * r) / rows;
            g.fillRect(0, yy, pw, Math.max(0.5, ph * 0.012));
            const off = r % 2 ? 110 : 0;
            this.bays(c, 220, 220, (x) => g.fillRect(x + off * u, yy, Math.max(0.5, u * 10), ph / rows));
        }
        const y = ph * 0.2, h = ph * 0.56;
        this.bays(c, 900, 520, (x, w, k) => {
            g.fillStyle = 'rgba(30,20,16,0.6)';
            g.fillRect(x - 1, y - 1, w + 2, h + 2);
            this.room(c, x, y, w, h, k, 0.66);
            g.fillStyle = 'rgba(240,230,220,0.6)';
            g.fillRect(x - 1, y + h, w + 2, Math.max(1, ph * 0.04));
        });
    }
    metal(c) {
        const { g, ph, u } = c;
        const y = ph * 0.16, h = ph * 0.66;
        this.bays(c, 560, 300, (x, w, k) => this.room(c, x, y, w, h, k, 0.55));
        // vertical fins catching the sun on their right edge
        this.bays(c, 560, 120, (x, w) => {
            const fx = x + 280 * u;
            const fg = g.createLinearGradient(fx, 0, fx + w, 0);
            fg.addColorStop(0, c.st.sideShade);
            fg.addColorStop(1, c.st.sideLit);
            g.fillStyle = fg;
            g.fillRect(fx, 0, w, ph);
        });
    }
    shops(c) {
        const { g, pw, ph } = c;
        // retail at the foot of a building: tall glazing, coloured awnings, warm interiors
        const y = ph * 0.12, h = ph * 0.82;
        this.bays(c, 1300, 1200, (x, w, k) => {
            const wg = g.createLinearGradient(0, y, 0, y + h);
            wg.addColorStop(0, 'rgba(255,224,170,0.9)');
            wg.addColorStop(1, 'rgba(200,140,90,0.7)');
            g.fillStyle = wg;
            g.fillRect(x, y + h * 0.3, w, h * 0.7);
            const cols = ['#c0392b', '#2e6f8e', '#d8a03a', '#3e7a4a', '#7a3e8a'];
            g.fillStyle = cols[Math.floor(hash01(k, c.index) * cols.length)];
            g.beginPath();
            g.moveTo(x - 2, y + h * 0.1);
            g.lineTo(x + w + 2, y + h * 0.1);
            g.lineTo(x + w - 4, y + h * 0.32);
            g.lineTo(x + 4, y + h * 0.32);
            g.fill();
            g.fillStyle = 'rgba(255,255,255,0.35)';
            for (let i = 0; i < 6; i++)
                g.fillRect(x + (w * i) / 6, y + h * 0.1, Math.max(0.6, w / 24), h * 0.22);
        });
        g.fillStyle = 'rgba(0,0,0,0.3)';
        g.fillRect(0, ph * 0.06, pw, Math.max(1, ph * 0.04));
    }
    terrace(c) {
        const { g, pw, ph } = c;
        // roof terrace: railing glass, string lights and a warm wash
        const tg = g.createLinearGradient(0, 0, 0, ph * 0.4);
        tg.addColorStop(0, 'rgba(255,214,160,0.3)');
        tg.addColorStop(1, 'rgba(255,214,160,0)');
        g.fillStyle = tg;
        g.fillRect(0, 0, pw, ph * 0.4);
        g.fillStyle = 'rgba(255,236,190,0.95)';
        this.bays(c, 260, 26, (x, w, k) => g.fillRect(x, ph * (0.08 + 0.03 * Math.sin(k)), Math.max(1, w), Math.max(1, w)));
    }
    skyGarden(c) {
        const { g, pw, ph, u, index } = c;
        // double-glazed sky garden: greenery behind glass, warm gold light, floor number
        const y = ph * 0.1, h = ph * 0.8;
        const bg = g.createLinearGradient(0, y, 0, y + h);
        bg.addColorStop(0, 'rgba(255,226,170,0.75)');
        bg.addColorStop(1, 'rgba(180,140,80,0.6)');
        g.fillStyle = bg;
        g.fillRect(0, y, pw, h);
        this.bays(c, 380, 380, (x, w, k) => {
            g.fillStyle = hash01(k, 7) < 0.5 ? '#3e6e3a' : '#5a8a46';
            g.beginPath();
            g.ellipse(x + w / 2, y + h * 0.72, w * 0.55, h * 0.38, 0, 0, Math.PI * 2);
            g.fill();
            g.fillStyle = 'rgba(255,255,255,0.12)';
            g.beginPath();
            g.ellipse(x + w * 0.62, y + h * 0.55, w * 0.25, h * 0.16, 0, 0, Math.PI * 2);
            g.fill();
        });
        g.fillStyle = 'rgba(30,30,30,0.5)';
        this.bays(c, 760, 22, (x, w) => g.fillRect(x, y, Math.max(0.6, w), h));
        const cx = (0 - c.x0) * u;
        const label = String(index);
        g.font = `700 ${Math.round(ph * 0.42)}px Oxanium, system-ui, sans-serif`;
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        const tw = g.measureText(label).width + ph * 0.7;
        g.fillStyle = 'rgba(26,20,14,0.88)';
        g.fillRect(cx - tw / 2, y, tw, h);
        g.save();
        g.shadowColor = '#e9c47a';
        g.shadowBlur = 8;
        g.fillStyle = '#fff0c8';
        g.fillText(label, cx, ph * 0.52);
        g.restore();
    }
    observatory(c) {
        const { g, ph, u } = c;
        // observation deck plate with the diamond emblem
        const cx = (0 - c.x0) * u, cy = ph / 2, s = ph * 0.3;
        g.fillStyle = 'rgba(14,20,34,0.85)';
        g.fillRect(cx - s * 1.1, ph * 0.16, s * 2.2, ph * 0.68);
        g.save();
        g.shadowColor = '#86d9e6';
        g.shadowBlur = 10;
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
    }
    lobby(g, pw, ph, x0, u) {
        const y = ph * 0.16, h = ph * 0.84;
        const k0 = Math.floor(x0 / 800) - 1, k1 = Math.ceil((x0 + pw / u) / 800) + 1;
        for (let k = k0; k <= k1; k++) {
            const x = (k * 800 - x0) * u;
            const wg = g.createLinearGradient(0, y, 0, y + h);
            wg.addColorStop(0, 'rgba(255,224,170,0.85)');
            wg.addColorStop(1, 'rgba(200,150,100,0.45)');
            g.fillStyle = wg;
            g.fillRect(x + 50 * u, y, 700 * u, h);
            g.fillStyle = 'rgba(30,26,22,0.85)';
            g.fillRect(x, y, Math.max(1, 50 * u), h);
        }
        const cx = (0 - x0) * u;
        g.fillStyle = '#f2e6d0';
        g.fillRect(cx - 1600 * u, y - ph * 0.06, 3200 * u, Math.max(1.5, ph * 0.07));
        g.font = `700 ${Math.round(ph * 0.2)}px Oxanium, system-ui, sans-serif`;
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        g.fillStyle = 'rgba(40,30,20,0.9)';
        g.fillText('STACK  TOWER', cx, y - ph * 0.02 + ph * 0.035);
    }
}
