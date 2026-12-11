import { WorldIds } from '../../core/ids.js';
import { SpaceBackdrop } from './SpaceBackdrop.js';
import { Architecture } from './Facades.js';
/** SPACE CITY: neon orbital metropolis under a ringed planet. */
export class SpaceWorld {
    constructor() {
        this.id = WorldIds.SPACE;
        this.name = 'Space City';
        this.audio = {
            root: 261.63, // C4
            scale: [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24],
            pad: [-12, -5, 0, 4, 7],
            bank: 'space',
        };
        this.backdrop = new SpaceBackdrop();
        this.styles = new Map();
        this.t = 0;
        this.h = 1;
        this.q = 2;
        /* ------------------------------------------------------------ floors */
        this.arch = new Architecture();
    }
    resize(w, h, dpr, quality) {
        this.h = h;
        void w;
        this.q = quality;
        this.backdrop.resize(w, h, dpr, quality);
    }
    update(dt, _view) {
        this.t += dt;
        this.backdrop.update(dt);
    }
    drawBackground(ctx, view) {
        this.backdrop.draw(ctx, view);
    }
    drawForeground(ctx, _view) {
        this.backdrop.drawVignette(ctx);
    }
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
    paintFront(g, w, h, index, kind, st, worldLeft, u) {
        this.arch.paint(g, w, h, index, kind, st, worldLeft, u);
        return true;
    }
    /* ------------------------------------------------------------ ground */
    drawGround(ctx, view, bw, depth) {
        const p = view.proj;
        const x0 = -bw * 1.05, x1 = bw * 1.05;
        const z0 = -2600, z1 = depth + 5200;
        const yTop = 0, yBot = -bw * 0.16;
        const sTop = p.sy(yTop, z0);
        if (sTop > this.h + 20)
            return; // far below the screen
        // support column fading into the haze
        const colTop = p.sy(yBot, z0);
        const cg = ctx.createLinearGradient(0, colTop, 0, colTop + this.h * 0.5);
        cg.addColorStop(0, 'rgba(22,14,44,1)');
        cg.addColorStop(1, 'rgba(22,14,44,0)');
        ctx.fillStyle = cg;
        ctx.fillRect(p.sx(-bw * 0.45, z0), colTop, bw * 0.9 * p.k(z0), this.h * 0.5);
        // deck top
        const fl = p.sx(x0, z0), fr = p.sx(x1, z0), fy = p.sy(yTop, z0);
        const bl = p.sx(x0, z1), br = p.sx(x1, z1), by = p.sy(yTop, z1);
        const tg = ctx.createLinearGradient(0, fy, 0, by);
        tg.addColorStop(0, '#2e2850');
        tg.addColorStop(1, '#16122c');
        ctx.fillStyle = tg;
        ctx.beginPath();
        ctx.moveTo(fl, fy);
        ctx.lineTo(fr, fy);
        ctx.lineTo(br, by);
        ctx.lineTo(bl, by);
        ctx.closePath();
        ctx.fill();
        // deck grid lines (perspective)
        ctx.strokeStyle = 'rgba(203,184,255,0.08)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        for (let x = x0; x <= x1 + 1; x += bw * 0.21) {
            ctx.moveTo(p.sx(x, z0), fy);
            ctx.lineTo(p.sx(x, z1), by);
        }
        for (let i = 1; i < 5; i++) {
            const z = z0 + ((z1 - z0) * i) / 5;
            ctx.moveTo(p.sx(x0, z), p.sy(yTop, z));
            ctx.lineTo(p.sx(x1, z), p.sy(yTop, z));
        }
        ctx.stroke();
        // pulsing landing ring around the foundation
        const pulse = 0.5 + 0.5 * Math.sin(this.t * 2);
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        for (let k = 0; k < 2; k++) {
            const R = bw * (0.78 + k * 0.14 + pulse * 0.03);
            ctx.strokeStyle = k ? `rgba(134,217,230,${0.12 + 0.1 * pulse})` : `rgba(180,160,255,${0.3 + 0.22 * pulse})`;
            ctx.lineWidth = k ? 1 : 2;
            ctx.beginPath();
            for (let i = 0; i <= 48; i++) {
                const a = (i / 48) * Math.PI * 2;
                const x = Math.cos(a) * R;
                const z = depth / 2 + Math.sin(a) * R * 0.75;
                const sx = p.sx(x, z), sy = p.sy(yTop, z);
                if (i === 0)
                    ctx.moveTo(sx, sy);
                else
                    ctx.lineTo(sx, sy);
            }
            ctx.stroke();
        }
        // glow under the tower
        const gx = p.sx(0, depth / 2), gy = p.sy(yTop, depth / 2);
        const glow = ctx.createRadialGradient(gx, gy, 0, gx, gy, bw * 0.8 * p.s0);
        glow.addColorStop(0, 'rgba(255,220,180,0.22)');
        glow.addColorStop(1, 'rgba(255,220,180,0)');
        ctx.fillStyle = glow;
        ctx.fillRect(gx - bw * p.s0, gy - bw * p.s0, bw * 2 * p.s0, bw * 2 * p.s0);
        ctx.restore();
        // deck front face
        const ffy0 = fy, ffy1 = p.sy(yBot, z0);
        const fg = ctx.createLinearGradient(0, ffy0, 0, ffy1);
        fg.addColorStop(0, '#241e42');
        fg.addColorStop(1, '#0e0b1e');
        ctx.fillStyle = fg;
        ctx.fillRect(fl, ffy0, fr - fl, ffy1 - ffy0);
        ctx.fillStyle = 'rgba(220,210,255,0.3)';
        ctx.fillRect(fl, ffy0, fr - fl, 1);
        // chasing runway lights
        const n = this.q === 0 ? 10 : 18;
        for (let i = 0; i < n; i++) {
            const x = fl + ((i + 0.5) / n) * (fr - fl);
            const phase = (this.t * 1.6 - i / n) % 1;
            const on = phase < 0.15 || (phase > 0.5 && phase < 0.65);
            ctx.fillStyle = on ? '#d6caff' : 'rgba(203,184,255,0.14)';
            ctx.fillRect(x - 2, ffy0 + (ffy1 - ffy0) * 0.42, 4, Math.max(2, (ffy1 - ffy0) * 0.16));
        }
    }
}
