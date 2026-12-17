import { Rng } from '../../gameplay/rng.js';
import { PrehistoireScenery } from './PrehistoireScenery.js';
import { PTEROS } from './prehistoirePteros.data.js';
const DEPTH = [
    { size: 0.11, speed: [16, 24], alpha: 0.62, climb: 0.3 },
    { size: 0.18, speed: [26, 38], alpha: 0.85, climb: 0.5 },
    { size: 0.3, speed: [46, 64], alpha: 1, climb: 0.8 },
];
export class PrehistoirePteros {
    constructor(sc) {
        this.sc = sc;
        this.rng = new Rng(4411);
        this.list = [];
        this.next = 1.2;
        this.t = 0;
        this.q = 2;
        this.altPx = 0;
    }
    setQuality(q) { this.q = q; }
    get count() { return this.list.length; }
    get all() { return this.list; }
    update(dt, view) {
        this.t += dt;
        this.altPx = Math.max(0, view.altitude * view.proj.s0);
        const w = this.sc.w, h = this.sc.h;
        const T = PrehistoireScenery.towerPx(w, h);
        const max = this.q === 0 ? 2 : this.q === 1 ? 3 : 5;
        this.next -= dt;
        if (this.next <= 0 && this.list.length < max) {
            const r = this.rng;
            const u = r.next();
            const depth = u < 0.45 ? 0 : u < 0.8 ? 1 : 2;
            const D = DEPTH[depth];
            const dir = r.next() < 0.5 ? 1 : -1;
            const size = T * D.size * r.range(0.85, 1.15) * (w > h ? 0.9 : 1);
            const k = T / 196;
            // the far and middle ones fly over the sky only (not across the palm trees near the ground)
            const yTop = h * 0.07, yBot = h * (depth === 2 ? 0.42 : 0.28);
            this.list.push({
                kind: Math.floor(r.next() * PTEROS.count), depth, size,
                x: dir > 0 ? -size : w + size, y: r.range(yTop, yBot),
                vx: dir * r.range(D.speed[0], D.speed[1]) * k, alt0: this.altPx,
                phase: r.range(0, 1), flapping: true, until: this.t + r.range(1.2, 2.6), beat: r.range(2.2, 3.0), life: 0, vy: 0,
            });
            this.next = r.range(3, 7.5);
        }
        for (const p of this.list) {
            p.life += dt;
            p.x += p.vx * dt;
            if (this.t > p.until) {
                p.flapping = !p.flapping;
                p.until = this.t + (p.flapping ? this.rng.range(1.0, 2.4) : this.rng.range(1.6, 3.6));
            }
            // gliding loses a little height, beating gains it back
            p.vy += ((p.flapping ? -4 : 5) * (p.size / 60) - p.vy) * Math.min(1, dt * 1.5);
            p.y += p.vy * dt;
            if (p.flapping)
                p.phase = (p.phase + dt * p.beat) % 1;
            else
                p.phase += ((p.phase < 0.5 ? 0 : 1) - p.phase) * Math.min(1, dt * 6);
        }
        this.list = this.list.filter((p) => (p.vx > 0 ? p.x < w + p.size * 1.2 : p.x > -p.size * 1.2));
    }
    draw(ctx, dusk) {
        const im = this.sc.get('pteros');
        const { cw, ch, frames, shoulder } = PTEROS;
        for (const p of this.list) {
            const D = DEPTH[p.depth];
            const y = p.y + (this.altPx - p.alt0) * D.climb;
            if (y > this.sc.h + p.size)
                continue;
            const fr = Math.floor(((p.phase % 1) + 1) % 1 * frames) % frames;
            const s = p.size / cw;
            const bob = p.flapping ? -Math.sin(p.phase * Math.PI * 2) * p.size * 0.035 : 0;
            const [ax, ay] = shoulder[p.kind];
            ctx.save();
            ctx.translate(p.x, y + bob);
            if (p.vx < 0)
                ctx.scale(-1, 1);
            ctx.globalAlpha = D.alpha * Math.min(1, p.life / 0.6) * (1 - dusk * 0.4);
            ctx.drawImage(im, fr * cw, p.kind * ch, cw, ch, -ax * s, -ay * s, cw * s, ch * s);
            ctx.restore();
        }
        ctx.globalAlpha = 1;
    }
}
