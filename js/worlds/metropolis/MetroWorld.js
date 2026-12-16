import { WorldIds } from '../../core/ids.js';
import { MetroBackdrop } from './MetroBackdrop.js';
import { ModernePlate } from './ModernePlate.js';
import { MetroArchitecture } from './MetroArchitecture.js';
/** VILLE MODERNE: contemporary city at golden hour, night above the clouds. */
export class MetroWorld {
    constructor() {
        this.id = WorldIds.METROPOLIS;
        this.name = 'Ville moderne';
        this.audio = {
            root: 293.66, // D4
            scale: [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24],
            pad: [-12, -8, -5, 0, 4],
            bank: 'metropolis',
        };
        this.backdrop = new MetroBackdrop();
        this.plate = new ModernePlate();
        this.arch = new MetroArchitecture();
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
    drawBackground(ctx, view) {
        this.backdrop.draw(ctx, view);
    }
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
     * The painted building platform (ModernePlate), its slab's front edge on the plaza's; until it is loaded, a granite
     * plaza with trees, lamps and a street with traffic at the front.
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
        // paving
        const tg = ctx.createLinearGradient(0, fy, 0, by);
        tg.addColorStop(0, '#9a9088');
        tg.addColorStop(1, '#6e665e');
        ctx.fillStyle = tg;
        ctx.beginPath();
        ctx.moveTo(fl, fy);
        ctx.lineTo(fr, fy);
        ctx.lineTo(br, by);
        ctx.lineTo(bl, by);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = 'rgba(40,34,30,0.18)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        for (let x = x0; x <= x1 + 1; x += bw * 0.125) {
            ctx.moveTo(p.sx(x, z0), fy);
            ctx.lineTo(p.sx(x, z1), by);
        }
        for (let i = 1; i < 6; i++) {
            const z = z0 + ((z1 - z0) * i) / 6;
            ctx.moveTo(p.sx(x0, z), p.sy(yTop, z));
            ctx.lineTo(p.sx(x1, z), p.sy(yTop, z));
        }
        ctx.stroke();
        // warm light pooling at the lobby
        const gx = p.sx(0, depth * 0.2), gy = p.sy(yTop, depth * 0.2);
        const glow = ctx.createRadialGradient(gx, gy, 0, gx, gy, bw * 0.9 * p.s0);
        glow.addColorStop(0, 'rgba(255,210,150,0.35)');
        glow.addColorStop(1, 'rgba(255,210,150,0)');
        ctx.fillStyle = glow;
        ctx.fillRect(gx - bw * p.s0, gy - bw * p.s0, bw * 2 * p.s0, bw * 2 * p.s0);
        // trees and lamps on both sides (drawn back to front)
        for (const z of [depth + 3500, -1500]) {
            for (const side of [-1, 1]) {
                for (let i = 0; i < 2; i++) {
                    const x = side * bw * (0.78 + i * 0.3);
                    const sx = p.sx(x, z), sy = p.sy(yTop, z), k = p.k(z);
                    const r = 520 * k;
                    ctx.fillStyle = 'rgba(0,0,0,0.25)';
                    ctx.beginPath();
                    ctx.ellipse(sx - r * 0.3, sy, r * 1.1, r * 0.3, 0, 0, Math.PI * 2);
                    ctx.fill();
                    ctx.fillStyle = '#4a3a2a';
                    ctx.fillRect(sx - r * 0.08, sy - r * 1.2, r * 0.16, r * 1.2);
                    const cg = ctx.createRadialGradient(sx + r * 0.3, sy - r * 1.9, r * 0.1, sx, sy - r * 1.6, r);
                    cg.addColorStop(0, '#9aba6a');
                    cg.addColorStop(1, '#2e4a2a');
                    ctx.fillStyle = cg;
                    ctx.beginPath();
                    ctx.arc(sx, sy - r * 1.6, r, 0, Math.PI * 2);
                    ctx.fill();
                    if (i === 0) {
                        const lx = sx + side * r * 1.6;
                        ctx.fillStyle = '#2a2824';
                        ctx.fillRect(lx - 0.6, sy - r * 2.2, 1.2, r * 2.2);
                        ctx.fillStyle = 'rgba(255,224,170,0.95)';
                        ctx.beginPath();
                        ctx.arc(lx, sy - r * 2.2, Math.max(1.2, r * 0.12), 0, Math.PI * 2);
                        ctx.fill();
                    }
                }
            }
        }
        // street at the front with traffic light streaks
        const ffy0 = fy, ffy1 = p.sy(yBot, z0);
        const fg = ctx.createLinearGradient(0, ffy0, 0, ffy1);
        fg.addColorStop(0, '#3a3632');
        fg.addColorStop(1, '#1e1c1a');
        ctx.fillStyle = fg;
        ctx.fillRect(fl, ffy0, fr - fl, ffy1 - ffy0);
        ctx.fillStyle = 'rgba(255,240,210,0.4)';
        ctx.fillRect(fl, ffy0, fr - fl, 1);
        const lane = (ffy1 - ffy0);
        for (const c of this.backdrop.cars) {
            c.x += c.v * 0.016;
            if (c.x > 1.2)
                c.x = -1.2;
            if (c.x < -1.2)
                c.x = 1.2;
            const x = (fl + fr) / 2 + c.x * (fr - fl) * 0.5;
            const y = ffy0 + lane * (c.lane ? 0.35 : 0.7);
            const len = 14 + Math.abs(c.v) * 80;
            const gg = ctx.createLinearGradient(x, 0, x - Math.sign(c.v) * len, 0);
            gg.addColorStop(0, c.c);
            gg.addColorStop(1, 'rgba(0,0,0,0)');
            ctx.fillStyle = gg;
            ctx.fillRect(Math.min(x, x - Math.sign(c.v) * len), y, len, Math.max(1, lane * 0.08));
        }
        void this.q;
    }
}
