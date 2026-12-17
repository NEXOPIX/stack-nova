import { WorldIds } from '../../core/ids.js';
import { hash01 } from '../../gameplay/rng.js';
import { CyberBackdrop } from './CyberBackdrop.js';
import { CyberArchitecture } from './CyberArchitecture.js';
/** FUTURISTE: a bright city of tomorrow; an orbital ring and the stratosphere above the clouds. */
export class CyberWorld {
    constructor() {
        this.id = WorldIds.CYBER;
        this.name = 'Futuriste';
        this.audio = {
            root: 329.63, // E4, as the pre-rendered chimes
            scale: [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24],
            pad: [-12, -8, -5, 0, 4],
            bank: 'cyber',
        };
        this.backdrop = new CyberBackdrop();
        this.arch = new CyberArchitecture();
        this.styles = new Map();
        this.t = 0;
        this.h = 1;
        this.q = 2;
    }
    resize(w, h, dpr, quality) {
        this.h = h;
        this.q = quality;
        this.backdrop.resize(w, h, dpr, quality);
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
    /** a white plaza: light-strip paving, a reflecting pool with a fountain, trees in planters */
    drawGround(ctx, view, bw, depth) {
        const p = view.proj;
        const x0 = -bw * 1.25, x1 = bw * 1.25;
        const z0 = -3200, z1 = depth + 6000;
        const yTop = 0, yBot = -bw * 0.12;
        if (p.sy(yTop, z0) > this.h + 20)
            return;
        const fl = p.sx(x0, z0), fr = p.sx(x1, z0), fy = p.sy(yTop, z0);
        const bl = p.sx(x0, z1), br = p.sx(x1, z1), by = p.sy(yTop, z1);
        const tg = ctx.createLinearGradient(0, fy, 0, by);
        tg.addColorStop(0, '#eef3f7');
        tg.addColorStop(1, '#d4dee8');
        ctx.fillStyle = tg;
        ctx.beginPath();
        ctx.moveTo(fl, fy);
        ctx.lineTo(fr, fy);
        ctx.lineTo(br, by);
        ctx.lineTo(bl, by);
        ctx.closePath();
        ctx.fill();
        // paving joints + glowing light strips running to the entrance
        ctx.strokeStyle = 'rgba(120,150,180,0.25)';
        ctx.lineWidth = 0.8;
        ctx.beginPath();
        for (let x = x0; x <= x1; x += bw * 0.25) {
            ctx.moveTo(p.sx(x, z0), fy);
            ctx.lineTo(p.sx(x, z1), by);
        }
        for (let z = z0; z <= z1; z += 1600) {
            ctx.moveTo(p.sx(x0, z), p.sy(yTop, z));
            ctx.lineTo(p.sx(x1, z), p.sy(yTop, z));
        }
        ctx.stroke();
        const pulse = 0.6 + 0.4 * Math.sin(this.t * 2);
        ctx.strokeStyle = `rgba(126,240,255,${(0.5 * pulse).toFixed(3)})`;
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        for (const s of [-1, 1]) {
            ctx.moveTo(p.sx(s * bw * 0.3, z0), fy);
            ctx.lineTo(p.sx(s * bw * 0.2, 0), p.sy(yTop, 0));
        }
        ctx.stroke();
        // reflecting pools either side of the path, with a fountain jet
        for (const s of [-1, 1]) {
            const xa = s * bw * 0.45, xb = s * bw * 1.05, za = -2600, zb = -400;
            ctx.fillStyle = 'rgba(90,170,220,0.75)';
            ctx.beginPath();
            ctx.moveTo(p.sx(xa, za), p.sy(yTop, za));
            ctx.lineTo(p.sx(xb, za), p.sy(yTop, za));
            ctx.lineTo(p.sx(xb, zb), p.sy(yTop, zb));
            ctx.lineTo(p.sx(xa, zb), p.sy(yTop, zb));
            ctx.closePath();
            ctx.fill();
            ctx.fillStyle = 'rgba(255,255,255,0.5)';
            for (let i = 0; i < 5; i++) {
                const ph = (hash01(i, s + 3) + this.t * 0.05) % 1;
                const x = xa + (xb - xa) * ph, z = za + (zb - za) * hash01(i, s + 7);
                ctx.fillRect(p.sx(x, z), p.sy(yTop, z), Math.max(2, 200 * p.k(z)), 0.8);
            }
            const cx = (xa + xb) / 2, cz = (za + zb) / 2;
            const jx = p.sx(cx, cz), jy = p.sy(yTop, cz), k = p.k(cz);
            const jh = 900 * k * (0.9 + 0.1 * Math.sin(this.t * 6 + s));
            const jg = ctx.createLinearGradient(0, jy, 0, jy - jh);
            jg.addColorStop(0, 'rgba(230,248,255,0.8)');
            jg.addColorStop(1, 'rgba(230,248,255,0)');
            ctx.fillStyle = jg;
            ctx.beginPath();
            ctx.moveTo(jx - 60 * k, jy);
            ctx.quadraticCurveTo(jx, jy - jh * 1.2, jx + 60 * k, jy);
            ctx.fill();
        }
        // trees in white planters (back and front)
        for (const z of [depth + 3500, 600]) {
            for (const s of [-1, 1]) {
                const x = s * bw * 1.0;
                const sx = p.sx(x, z), sy = p.sy(yTop, z), k = p.k(z);
                const r = 420 * k;
                ctx.fillStyle = 'rgba(60,90,120,0.15)';
                ctx.beginPath();
                ctx.ellipse(sx - r * 0.3, sy, r * 1.1, r * 0.25, 0, 0, Math.PI * 2);
                ctx.fill();
                ctx.fillStyle = '#ffffff';
                ctx.fillRect(sx - r * 0.6, sy - r * 0.5, r * 1.2, r * 0.5);
                ctx.fillStyle = '#5a4a3a';
                ctx.fillRect(sx - r * 0.06, sy - r * 1.6, r * 0.12, r * 1.1);
                ctx.fillStyle = '#5cae48';
                ctx.beginPath();
                ctx.arc(sx, sy - r * 1.9, r * 0.75, 0, Math.PI * 2);
                ctx.fill();
                ctx.fillStyle = 'rgba(255,255,220,0.3)';
                ctx.beginPath();
                ctx.arc(sx + r * 0.25, sy - r * 2.15, r * 0.35, 0, Math.PI * 2);
                ctx.fill();
            }
        }
        // the front edge: a white slab with a light line, fading below like a model cut
        const ffy1 = p.sy(yBot, z0);
        ctx.fillStyle = '#f4f8fb';
        ctx.fillRect(fl, fy, fr - fl, ffy1 - fy);
        ctx.fillStyle = `rgba(126,240,255,${(0.6 * pulse).toFixed(3)})`;
        ctx.fillRect(fl, fy + (ffy1 - fy) * 0.3, fr - fl, Math.max(1, (ffy1 - fy) * 0.08));
        if (ffy1 < this.h) {
            const eh = Math.max((ffy1 - fy) * 3, bw * 0.22 * p.k(z0));
            const eg = ctx.createLinearGradient(0, ffy1, 0, ffy1 + eh);
            eg.addColorStop(0, '#c8d6e2');
            eg.addColorStop(1, 'rgba(200,214,226,0)');
            ctx.fillStyle = eg;
            ctx.fillRect(fl, ffy1, fr - fl, eh);
        }
        void this.q;
    }
}
