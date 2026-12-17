import { WorldIds } from '../../core/ids.js';
import { hash01 } from '../../gameplay/rng.js';
import { CastleBackdrop } from './CastleBackdrop.js';
import { CastleArchitecture } from './CastleArchitecture.js';
import { MedievalPlate } from './MedievalPlate.js';
/** MÉDIÉVAL: a castle-town tower in a golden kingdom; rose-gold dusk and a crescent moon above the clouds. */
export class CastleWorld {
    constructor() {
        this.id = WorldIds.MEDIEVAL;
        this.name = 'Médiéval';
        this.audio = {
            root: 196, // G3, as the pre-rendered chimes
            scale: [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24],
            pad: [-12, -5, 0, 4, 7],
            bank: 'medieval',
        };
        this.backdrop = new CastleBackdrop();
        this.arch = new CastleArchitecture();
        this.plate = new MedievalPlate();
        this.styles = new Map();
        this.t = 0;
        this.h = 1;
        this.q = 2;
    }
    resize(w, h, dpr, quality) {
        this.h = h;
        this.q = quality;
        this.backdrop.resize(w, h, dpr, quality);
        this.plate.load();
    }
    update(dt, _view) {
        this.t += dt;
        this.backdrop.update(dt);
    }
    drawBackground(ctx, view) { this.backdrop.draw(ctx, view); }
    drawForeground(_ctx, _view) { }
    floorStyle(index, kind) {
        const key = `${index}:${kind}`;
        let s = this.styles.get(key);
        if (!s) {
            s = this.arch.style(index, kind);
            this.styles.set(key, s);
            if (this.styles.size > 600)
                this.styles.clear();
        }
        return s;
    }
    paintFront(g, w, h, index, kind, st, x0, u) {
        this.arch.paint(g, w, h, index, kind, st, x0, u);
        return true;
    }
    /**
     * The painted wooden platform (MedievalPlate), its deck's front edge on the courtyard's; until it is loaded, the
     * cobbled courtyard: a well, barrels and hay, torches on posts, the moat at the front.
     */
    drawGround(ctx, view, bw, depth) {
        const p = view.proj;
        const x0 = -bw * 1.25, x1 = bw * 1.25;
        const z0 = -3200, z1 = depth + 6000;
        const yTop = 0, yBot = -bw * 0.12;
        if (this.plate.ready) {
            this.plate.draw(ctx, p.sx(x0, z0), p.sx(x1, z0), p.sy(yTop, z0), this.h, this.t, this.q);
            return;
        }
        if (p.sy(yTop, z0) > this.h + 20)
            return;
        const fl = p.sx(x0, z0), fr = p.sx(x1, z0), fy = p.sy(yTop, z0);
        const bl = p.sx(x0, z1), br = p.sx(x1, z1), by = p.sy(yTop, z1);
        const tg = ctx.createLinearGradient(0, fy, 0, by);
        tg.addColorStop(0, '#a89a80');
        tg.addColorStop(1, '#857a66');
        ctx.fillStyle = tg;
        ctx.beginPath();
        ctx.moveTo(fl, fy);
        ctx.lineTo(fr, fy);
        ctx.lineTo(br, by);
        ctx.lineTo(bl, by);
        ctx.closePath();
        ctx.fill();
        // cobbles: staggered rows of small rounded stones (world-anchored)
        const rows = this.q === 0 ? 10 : 18;
        for (let r = 0; r < rows; r++) {
            const z = z0 + ((z1 - z0) * r) / rows;
            const sy = p.sy(yTop, z), k = p.k(z);
            const step = 520;
            ctx.fillStyle = r % 2 ? 'rgba(255,240,210,0.12)' : 'rgba(60,48,36,0.12)';
            for (let x = x0 + (r % 2) * step / 2; x < x1; x += step) {
                ctx.beginPath();
                ctx.ellipse(p.sx(x, z), sy, step * 0.4 * k, Math.max(0.6, 90 * k), 0, 0, Math.PI * 2);
                ctx.fill();
            }
        }
        // warm light at the gate
        const gx = p.sx(0, depth * 0.2), gy = p.sy(yTop, depth * 0.2);
        const flick = 0.85 + 0.15 * Math.sin(this.t * 8.3) * Math.sin(this.t * 5.1 + 1);
        const glow = ctx.createRadialGradient(gx, gy, 0, gx, gy, bw * 0.8 * p.s0);
        glow.addColorStop(0, `rgba(255,190,100,${(0.3 * flick).toFixed(3)})`);
        glow.addColorStop(1, 'rgba(255,190,100,0)');
        ctx.fillStyle = glow;
        ctx.fillRect(gx - bw * p.s0, gy - bw * p.s0, bw * 2 * p.s0, bw * 2 * p.s0);
        // props (back to front)
        const props = [
            [-bw * 0.95, depth + 3200, 'hay'], [bw * 0.95, depth + 3200, 'barrels'],
            [-bw * 0.36, -300, 'torch'], [bw * 0.36, -300, 'torch'],
            [bw * 0.8, -1400, 'well'], [-bw * 0.85, -1500, 'barrels'],
        ];
        for (const [x, z, kind] of props) {
            const sx = p.sx(x, z), sy = p.sy(yTop, z), k = p.k(z);
            const r = 420 * k;
            ctx.fillStyle = 'rgba(30,20,10,0.25)';
            ctx.beginPath();
            ctx.ellipse(sx - r * 0.3, sy, r * 1.0, r * 0.25, 0, 0, Math.PI * 2);
            ctx.fill();
            if (kind === 'well') {
                ctx.fillStyle = '#b8a888';
                ctx.fillRect(sx - r * 0.7, sy - r * 0.7, r * 1.4, r * 0.7);
                ctx.fillStyle = 'rgba(60,48,36,0.35)';
                for (let i = 0; i < 3; i++)
                    ctx.fillRect(sx - r * 0.7, sy - r * 0.7 + i * r * 0.23, r * 1.4, Math.max(0.5, r * 0.03));
                ctx.fillStyle = '#4a3020';
                ctx.fillRect(sx - r * 0.65, sy - r * 1.6, r * 0.1, r * 0.9);
                ctx.fillRect(sx + r * 0.55, sy - r * 1.6, r * 0.1, r * 0.9);
                ctx.fillStyle = '#8a4a34';
                ctx.beginPath();
                ctx.moveTo(sx - r * 0.9, sy - r * 1.5);
                ctx.lineTo(sx, sy - r * 2.1);
                ctx.lineTo(sx + r * 0.9, sy - r * 1.5);
                ctx.closePath();
                ctx.fill();
            }
            else if (kind === 'barrels') {
                for (let i = 0; i < 3; i++) {
                    const bx = sx + (i - 1) * r * 0.7, byy = sy - (i === 1 ? r * 0.9 : 0);
                    ctx.fillStyle = '#7a5232';
                    ctx.beginPath();
                    ctx.ellipse(bx, byy - r * 0.45, r * 0.34, r * 0.45, 0, 0, Math.PI * 2);
                    ctx.fill();
                    ctx.fillStyle = '#3a3030';
                    ctx.fillRect(bx - r * 0.34, byy - r * 0.7, r * 0.68, Math.max(0.6, r * 0.06));
                    ctx.fillRect(bx - r * 0.34, byy - r * 0.25, r * 0.68, Math.max(0.6, r * 0.06));
                }
            }
            else if (kind === 'hay') {
                ctx.fillStyle = '#d8b860';
                ctx.fillRect(sx - r * 0.9, sy - r * 0.6, r * 1.8, r * 0.6);
                ctx.fillStyle = 'rgba(120,90,30,0.4)';
                ctx.fillRect(sx - r * 0.9, sy - r * 0.35, r * 1.8, Math.max(0.6, r * 0.05));
            }
            else {
                ctx.fillStyle = '#4a3020';
                ctx.fillRect(sx - r * 0.05, sy - r * 1.6, r * 0.1, r * 1.6);
                const fh = r * (0.5 + 0.08 * Math.sin(this.t * 11 + x) + 0.05 * Math.sin(this.t * 17));
                const fg = ctx.createLinearGradient(0, sy - r * 1.6, 0, sy - r * 1.6 - fh);
                fg.addColorStop(0, '#ffd27a');
                fg.addColorStop(0.5, '#ff8a2a');
                fg.addColorStop(1, 'rgba(255,80,20,0)');
                ctx.fillStyle = fg;
                ctx.beginPath();
                ctx.moveTo(sx - r * 0.14, sy - r * 1.6);
                ctx.quadraticCurveTo(sx, sy - r * 1.6 - fh * 1.3, sx + r * 0.14, sy - r * 1.6);
                ctx.fill();
                const lg = ctx.createRadialGradient(sx, sy - r * 1.7, 0, sx, sy - r * 1.7, r * 2.5);
                lg.addColorStop(0, `rgba(255,170,80,${(0.3 * flick).toFixed(3)})`);
                lg.addColorStop(1, 'rgba(255,170,80,0)');
                ctx.fillStyle = lg;
                ctx.fillRect(sx - r * 2.5, sy - r * 4.2, r * 5, r * 5);
            }
        }
        // moat at the front: stone lip then dark water with ripples
        const ffy1 = p.sy(yBot, z0);
        const lane = ffy1 - fy;
        ctx.fillStyle = '#c8b898';
        ctx.fillRect(fl, fy, fr - fl, Math.max(1, lane * 0.18));
        const wg = ctx.createLinearGradient(0, fy + lane * 0.18, 0, ffy1);
        wg.addColorStop(0, '#4a6a78');
        wg.addColorStop(1, '#2a3e4a');
        ctx.fillStyle = wg;
        ctx.fillRect(fl, fy + lane * 0.18, fr - fl, lane * 0.82);
        ctx.fillStyle = 'rgba(255,220,170,0.4)';
        const n = this.q === 0 ? 6 : 12;
        for (let i = 0; i < n; i++) {
            const ph = (hash01(i, 21) + this.t * (0.01 + 0.015 * hash01(i, 5))) % 1;
            ctx.fillRect(fl + ph * (fr - fl), fy + lane * (0.35 + 0.5 * hash01(i, 6)), Math.max(2, lane * (0.4 + hash01(i, 7))), Math.max(0.6, lane * 0.04));
        }
        if (ffy1 < this.h) {
            const eh = Math.max(lane * 3, bw * 0.22 * p.k(z0));
            const eg = ctx.createLinearGradient(0, ffy1, 0, ffy1 + eh);
            eg.addColorStop(0, '#6a6050');
            eg.addColorStop(1, 'rgba(70,62,50,0)');
            ctx.fillStyle = eg;
            ctx.fillRect(fl, ffy1, fr - fl, eh);
        }
    }
}
