import { WorldIds } from '../../core/ids.js';
import { hash01 } from '../../gameplay/rng.js';
import { DinoBackdrop } from './DinoBackdrop.js';
import { DinoArchitecture } from './DinoArchitecture.js';
/** PRÉHISTOIRE: a stone-and-timber tower in a volcanic valley; dusk and meteors above the clouds. */
export class DinoWorld {
    constructor() {
        this.id = WorldIds.DINO;
        this.name = 'Préhistoire';
        this.audio = {
            root: 220, // A3
            scale: [0, 2, 3, 7, 9, 12, 14, 15, 19, 21, 24], // A Dorian colour, as the pre-rendered chimes
            pad: [-12, -9, -5, 0, 3],
            bank: 'dino',
        };
        this.backdrop = new DinoBackdrop();
        this.arch = new DinoArchitecture();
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
    update(dt, view) {
        this.t += dt;
        this.backdrop.update(dt, view);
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
     * the painted meadow by the lake (0.24.9: PrehistoirePlate), with the pterosaurs and the lianas; until the
     * paintings are loaded (or if one fails), a grassy clearing: beaten-earth path, ferns and boulders, a campfire,
     * a stream at the front
     */
    drawGround(ctx, view, bw, depth) {
        const sc = this.backdrop.scenery;
        if (sc.ready) {
            sc.bw = bw;
            // the pterosaurs at the full frame rate when the animated layer covers the whole screen (else: the decor)
            if (sc.fullColumn)
                this.backdrop.flyers.draw(ctx, this.backdrop.duskAt(view));
            this.backdrop.plate.draw(ctx, view, bw, this.t, this.q);
            return;
        }
        const p = view.proj;
        const x0 = -bw * 1.25, x1 = bw * 1.25;
        const z0 = -3200, z1 = depth + 6000;
        const yTop = 0, yBot = -bw * 0.12;
        if (p.sy(yTop, z0) > this.h + 20)
            return;
        const fl = p.sx(x0, z0), fr = p.sx(x1, z0), fy = p.sy(yTop, z0);
        const bl = p.sx(x0, z1), br = p.sx(x1, z1), by = p.sy(yTop, z1);
        // grass
        const tg = ctx.createLinearGradient(0, fy, 0, by);
        tg.addColorStop(0, '#6e9a48');
        tg.addColorStop(1, '#4e7436');
        ctx.fillStyle = tg;
        ctx.beginPath();
        ctx.moveTo(fl, fy);
        ctx.lineTo(fr, fy);
        ctx.lineTo(br, by);
        ctx.lineTo(bl, by);
        ctx.closePath();
        ctx.fill();
        // beaten-earth path from the entrance to the front
        const pw0 = bw * 0.22, pw1 = bw * 0.34;
        const pg = ctx.createLinearGradient(0, fy, 0, by);
        pg.addColorStop(0, '#a88a62');
        pg.addColorStop(1, '#8a7050');
        ctx.fillStyle = pg;
        ctx.beginPath();
        ctx.moveTo(p.sx(-pw1, z0), fy);
        ctx.lineTo(p.sx(pw1, z0), fy);
        ctx.lineTo(p.sx(pw0, 0), p.sy(yTop, 0));
        ctx.lineTo(p.sx(-pw0, 0), p.sy(yTop, 0));
        ctx.closePath();
        ctx.fill();
        // grass tufts (world-anchored, stable)
        ctx.strokeStyle = 'rgba(160,200,100,0.45)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        for (let i = 0; i < 70; i++) {
            const x = x0 + (x1 - x0) * hash01(i, 5), z = z0 + (z1 - z0) * Math.pow(hash01(i, 6), 1.6);
            if (Math.abs(x) < pw1 && z < 0)
                continue;
            const sx = p.sx(x, z), sy = p.sy(yTop, z), k = p.k(z) * 120;
            ctx.moveTo(sx, sy);
            ctx.lineTo(sx - k * 0.3, sy - k);
            ctx.moveTo(sx, sy);
            ctx.lineTo(sx + k * 0.3, sy - k * 0.9);
        }
        ctx.stroke();
        // warm firelight pooling at the entrance
        const gx = p.sx(0, depth * 0.2), gy = p.sy(yTop, depth * 0.2);
        const flick = 0.85 + 0.15 * Math.sin(this.t * 9) * Math.sin(this.t * 5.3 + 1);
        const glow = ctx.createRadialGradient(gx, gy, 0, gx, gy, bw * 0.9 * p.s0);
        glow.addColorStop(0, `rgba(255,180,90,${(0.32 * flick).toFixed(3)})`);
        glow.addColorStop(1, 'rgba(255,180,90,0)');
        ctx.fillStyle = glow;
        ctx.fillRect(gx - bw * p.s0, gy - bw * p.s0, bw * 2 * p.s0, bw * 2 * p.s0);
        // boulders, tree ferns (back to front)
        for (const z of [depth + 3500, -1500]) {
            for (const side of [-1, 1]) {
                for (let i = 0; i < 2; i++) {
                    const x = side * bw * (0.8 + i * 0.3);
                    const sx = p.sx(x, z), sy = p.sy(yTop, z), k = p.k(z);
                    const r = 520 * k;
                    ctx.fillStyle = 'rgba(0,0,0,0.22)';
                    ctx.beginPath();
                    ctx.ellipse(sx - r * 0.3, sy, r * 1.1, r * 0.3, 0, 0, Math.PI * 2);
                    ctx.fill();
                    if ((i + (side > 0 ? 1 : 0)) % 2 === 0) {
                        // tree fern
                        ctx.strokeStyle = '#4a3622';
                        ctx.lineWidth = Math.max(1, r * 0.14);
                        ctx.beginPath();
                        ctx.moveTo(sx, sy);
                        ctx.quadraticCurveTo(sx + r * 0.2, sy - r * 1.2, sx, sy - r * 2.2);
                        ctx.stroke();
                        ctx.lineWidth = Math.max(1, r * 0.12);
                        for (let f = 0; f < 8; f++) {
                            const a = -Math.PI / 2 + (f - 3.5) * 0.42;
                            const L = r * 1.5;
                            ctx.strokeStyle = f % 2 ? '#5e8e3e' : '#3e6a2e';
                            ctx.beginPath();
                            ctx.moveTo(sx, sy - r * 2.2);
                            ctx.quadraticCurveTo(sx + Math.cos(a) * L * 0.6, sy - r * 2.2 + Math.sin(a) * L * 0.6 - r * 0.3, sx + Math.cos(a) * L, sy - r * 2.2 + Math.sin(a) * L * 0.25 + L * 0.4);
                            ctx.stroke();
                        }
                    }
                    else {
                        // mossy boulder
                        const bg = ctx.createRadialGradient(sx + r * 0.3, sy - r * 0.7, r * 0.1, sx, sy - r * 0.4, r);
                        bg.addColorStop(0, '#b4aa96');
                        bg.addColorStop(1, '#5e5648');
                        ctx.fillStyle = bg;
                        ctx.beginPath();
                        ctx.ellipse(sx, sy - r * 0.42, r * 0.9, r * 0.6, 0, 0, Math.PI * 2);
                        ctx.fill();
                        ctx.fillStyle = 'rgba(110,150,70,0.75)';
                        ctx.beginPath();
                        ctx.ellipse(sx - r * 0.2, sy - r * 0.86, r * 0.5, r * 0.16, 0, 0, Math.PI * 2);
                        ctx.fill();
                    }
                }
            }
        }
        // campfire on the front left of the path: stones, logs, flame
        {
            const z = -1100, x = -bw * 0.52;
            const sx = p.sx(x, z), sy = p.sy(yTop, z), k = p.k(z) * 300;
            ctx.fillStyle = '#7a7266';
            for (let i = 0; i < 7; i++) {
                const a = (i / 7) * Math.PI * 2;
                ctx.beginPath();
                ctx.ellipse(sx + Math.cos(a) * k, sy + Math.sin(a) * k * 0.3, k * 0.28, k * 0.16, 0, 0, Math.PI * 2);
                ctx.fill();
            }
            ctx.strokeStyle = '#4a3020';
            ctx.lineWidth = Math.max(1, k * 0.18);
            ctx.beginPath();
            ctx.moveTo(sx - k * 0.6, sy);
            ctx.lineTo(sx + k * 0.5, sy - k * 0.2);
            ctx.moveTo(sx + k * 0.6, sy);
            ctx.lineTo(sx - k * 0.5, sy - k * 0.2);
            ctx.stroke();
            const fh = k * (1.4 + 0.25 * Math.sin(this.t * 11) + 0.15 * Math.sin(this.t * 17 + 2));
            const fg = ctx.createLinearGradient(0, sy, 0, sy - fh);
            fg.addColorStop(0, '#ffd27a');
            fg.addColorStop(0.5, '#ff8a2a');
            fg.addColorStop(1, 'rgba(255,80,20,0)');
            ctx.fillStyle = fg;
            ctx.beginPath();
            ctx.moveTo(sx - k * 0.45, sy - k * 0.1);
            ctx.quadraticCurveTo(sx - k * 0.3, sy - fh * 0.6, sx + Math.sin(this.t * 7) * k * 0.15, sy - fh);
            ctx.quadraticCurveTo(sx + k * 0.3, sy - fh * 0.6, sx + k * 0.45, sy - k * 0.1);
            ctx.fill();
            const lg = ctx.createRadialGradient(sx, sy - k * 0.4, 0, sx, sy - k * 0.4, k * 4);
            lg.addColorStop(0, `rgba(255,170,80,${(0.35 * flick).toFixed(3)})`);
            lg.addColorStop(1, 'rgba(255,170,80,0)');
            ctx.fillStyle = lg;
            ctx.fillRect(sx - k * 4, sy - k * 4.4, k * 8, k * 8);
        }
        // stream at the front, with drifting highlights
        const ffy0 = fy, ffy1 = p.sy(yBot, z0);
        const wg = ctx.createLinearGradient(0, ffy0, 0, ffy1);
        wg.addColorStop(0, '#5e9cae');
        wg.addColorStop(1, '#2e5a6a');
        ctx.fillStyle = wg;
        ctx.fillRect(fl, ffy0, fr - fl, ffy1 - ffy0);
        ctx.fillStyle = 'rgba(80,60,40,0.5)';
        ctx.fillRect(fl, ffy0, fr - fl, Math.max(1, (ffy1 - ffy0) * 0.08));
        const lane = ffy1 - ffy0;
        // earth bank under the clearing, fading out like a diorama cut
        if (ffy1 < this.h) {
            const eh = Math.max(lane * 3, bw * 0.22 * p.k(z0));
            const eg = ctx.createLinearGradient(0, ffy1, 0, ffy1 + eh);
            eg.addColorStop(0, '#6a5038');
            eg.addColorStop(0.5, 'rgba(70,52,36,0.85)');
            eg.addColorStop(1, 'rgba(46,34,24,0)');
            ctx.fillStyle = eg;
            ctx.fillRect(fl, ffy1, fr - fl, eh);
            ctx.fillStyle = 'rgba(40,30,20,0.35)';
            for (let i = 0; i < 6; i++)
                ctx.fillRect(fl, ffy1 + eh * (0.12 + i * 0.12), fr - fl, Math.max(0.6, eh * 0.015));
        }
        ctx.fillStyle = 'rgba(230,248,255,0.55)';
        const n = this.q === 0 ? 8 : 16;
        for (let i = 0; i < n; i++) {
            const ph = (hash01(i, 9) + this.t * (0.02 + 0.02 * hash01(i, 3))) % 1;
            const x = fl + ph * (fr - fl);
            const y = ffy0 + lane * (0.25 + 0.6 * hash01(i, 4));
            ctx.fillRect(x, y, Math.max(2, lane * (0.4 + hash01(i, 8))), Math.max(0.6, lane * 0.05));
        }
    }
}
