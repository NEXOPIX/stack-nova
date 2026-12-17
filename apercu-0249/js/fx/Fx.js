const POOL = 360;
export class Fx {
    constructor() {
        this.ps = [];
        this.ripples = [];
        this.popups = [];
        this.contacts = [];
        this.shake = 0;
        this.flash = 0;
        this.flashColor = '255,255,255';
        this.quality = 2;
        /** extra px above the roof for popups (height of the moving block) */
        this.lift = 30;
        for (let i = 0; i < POOL; i++) {
            this.ps.push({ on: false, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, life: 0, max: 1, size: 1, color: '#fff', drag: 0, grav: 0, streak: false });
        }
    }
    clear() {
        for (const p of this.ps)
            p.on = false;
        this.ripples.length = 0;
        this.popups.length = 0;
        this.contacts.length = 0;
        this.shake = 0;
        this.flash = 0;
    }
    alloc() {
        for (const p of this.ps)
            if (!p.on)
                return p;
        return null;
    }
    burst(x, y, z, n, color, o = {}) {
        const count = Math.round(n * (this.quality === 2 ? 1 : this.quality === 1 ? 0.6 : 0.35));
        const sp = o.speed ?? 3000;
        for (let i = 0; i < count; i++) {
            const p = this.alloc();
            if (!p)
                return;
            const a = Math.random() * Math.PI * 2;
            const s = sp * (0.3 + Math.random() * 0.7);
            p.on = true;
            p.x = x + (Math.random() - 0.5) * (o.spreadX ?? 0);
            p.y = y;
            p.z = z;
            p.vx = Math.cos(a) * s;
            p.vy = Math.abs(Math.sin(a)) * s * 0.6 + (o.up ?? 1500);
            p.vz = (Math.random() - 0.5) * s * 0.6;
            p.max = p.life = (o.life ?? 0.7) * (0.6 + Math.random() * 0.6);
            p.size = (o.size ?? 2.2) * (0.6 + Math.random() * 0.8);
            p.color = color;
            p.drag = 2.2;
            p.grav = o.grav ?? 9000;
            p.streak = o.streak ?? false;
        }
    }
    /** bright seam where two floors meet on landing */
    contact(x0, w, y, color) {
        this.contacts.push({ x0, w, y, age: 0, color });
    }
    /** dust squeezed out of the joint, drifting sideways */
    dust(x0, w, y, depth) {
        const n = this.quality === 0 ? 3 : 7;
        for (const side of [-1, 1]) {
            for (let i = 0; i < n; i++) {
                const p = this.alloc();
                if (!p)
                    return;
                p.on = true;
                p.x = side < 0 ? x0 : x0 + w;
                p.y = y + Math.random() * 120;
                p.z = Math.random() * depth;
                p.vx = side * (700 + Math.random() * 1500);
                p.vy = 150 + Math.random() * 500;
                p.vz = (Math.random() - 0.5) * 800;
                p.max = p.life = 0.45 + Math.random() * 0.35;
                p.size = 1.5 + Math.random() * 1.8;
                p.color = 'rgba(205,195,240,0.55)';
                p.drag = 3.5;
                p.grav = 600;
                p.streak = false;
            }
        }
    }
    ripple(x0, w, y, z0, d, color, strong = false) {
        this.ripples.push({ x0, w, y, z0, d, age: 0, max: strong ? 0.75 : 0.55, color, grow: strong ? 1400 : 900 });
    }
    popup(text, sub, x, y, color, big = false) {
        // one message at a time: the most important one of a drop is pushed last and wins
        this.popups.length = 0;
        this.popups.push({ text, sub, x, y, age: 0, max: big ? 1.1 : 0.85, color, big });
    }
    update(dt) {
        for (const p of this.ps) {
            if (!p.on)
                continue;
            p.life -= dt;
            if (p.life <= 0) {
                p.on = false;
                continue;
            }
            const k = Math.exp(-p.drag * dt);
            p.vx *= k;
            p.vz *= k;
            p.vy = p.vy * k - p.grav * dt;
            p.x += p.vx * dt;
            p.y += p.vy * dt;
            p.z += p.vz * dt;
        }
        for (const c of this.contacts)
            c.age += dt;
        this.contacts = this.contacts.filter((c) => c.age < 0.22);
        for (const r of this.ripples)
            r.age += dt;
        this.ripples = this.ripples.filter((r) => r.age < r.max);
        for (const pp of this.popups)
            pp.age += dt;
        this.popups = this.popups.filter((pp) => pp.age < pp.max);
        this.shake = Math.max(0, this.shake - dt * 3.5);
        this.flash = Math.max(0, this.flash - dt * 2.8);
    }
    draw(ctx, proj) {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        // landing seams
        for (const c of this.contacts) {
            const a = 1 - c.age / 0.22;
            const sx0 = proj.sx(c.x0, 0), sx1 = proj.sx(c.x0 + c.w, 0), sy = proj.sy(c.y, 0);
            const gh = 7 * a + 2;
            const g = ctx.createLinearGradient(0, sy - gh, 0, sy + gh);
            g.addColorStop(0, 'rgba(0,0,0,0)');
            g.addColorStop(0.5, c.color);
            g.addColorStop(1, 'rgba(0,0,0,0)');
            ctx.globalAlpha = a * 0.9;
            ctx.fillStyle = g;
            ctx.fillRect(sx0 - 6 * a, sy - gh, sx1 - sx0 + 12 * a, gh * 2);
        }
        ctx.globalAlpha = 1;
        // ripples: the roof outline expanding outward
        for (const r of this.ripples) {
            const t = r.age / r.max;
            const e = (1 - Math.pow(1 - t, 3)) * r.grow;
            const a = 1 - t;
            const x0 = r.x0 - e, x1 = r.x0 + r.w + e, z0 = r.z0 - e, z1 = r.z0 + r.d + e;
            ctx.strokeStyle = r.color;
            ctx.globalAlpha = a;
            ctx.lineWidth = 2.2 * (1 - t) + 0.6;
            ctx.beginPath();
            ctx.moveTo(proj.sx(x0, z0), proj.sy(r.y, z0));
            ctx.lineTo(proj.sx(x1, z0), proj.sy(r.y, z0));
            ctx.lineTo(proj.sx(x1, z1), proj.sy(r.y, z1));
            ctx.lineTo(proj.sx(x0, z1), proj.sy(r.y, z1));
            ctx.closePath();
            ctx.stroke();
        }
        // particles
        for (const p of this.ps) {
            if (!p.on)
                continue;
            const a = p.life / p.max;
            const sx = proj.sx(p.x, p.z), sy = proj.sy(p.y, p.z);
            ctx.globalAlpha = a;
            ctx.fillStyle = p.color;
            if (p.streak) {
                ctx.strokeStyle = p.color;
                ctx.lineWidth = p.size * 0.6;
                ctx.beginPath();
                ctx.moveTo(sx, sy);
                ctx.lineTo(sx - p.vx * proj.s0 * 0.03, sy + p.vy * proj.s0 * 0.03);
                ctx.stroke();
            }
            else {
                const s = p.size * (0.5 + a * 0.5);
                ctx.fillRect(sx - s / 2, sy - s / 2, s, s);
            }
        }
        ctx.restore();
    }
    drawPopups(ctx, proj) {
        for (const p of this.popups) {
            const t = p.age / p.max;
            const pop = t < 0.15 ? 0.7 + 2 * t : 1;
            const a = t > 0.6 ? 1 - (t - 0.6) / 0.4 : 1;
            const sx = proj.sx(p.x, 0);
            const sy = proj.sy(p.y, 0) - 22 - this.lift - t * 26;
            ctx.save();
            ctx.globalAlpha = a;
            ctx.translate(sx, sy);
            ctx.scale(pop, pop);
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.font = `800 ${p.big ? 24 : 18}px Sora, system-ui, sans-serif`;
            ctx.shadowColor = p.color;
            ctx.shadowBlur = 14;
            ctx.fillStyle = '#ffffff';
            ctx.fillText(p.text, 0, 0);
            if (p.sub) {
                ctx.font = `700 ${p.big ? 15 : 13}px Sora, system-ui, sans-serif`;
                ctx.shadowColor = 'rgba(0,0,20,0.9)';
                ctx.shadowBlur = 6;
                ctx.fillStyle = '#e8fbff';
                ctx.fillText(p.sub, 0, p.big ? 22 : 18);
            }
            ctx.restore();
        }
    }
    drawFlash(ctx, w, h) {
        if (this.flash <= 0)
            return;
        ctx.fillStyle = `rgba(${this.flashColor},${this.flash * 0.22})`;
        ctx.fillRect(0, 0, w, h);
    }
    get active() {
        let n = 0;
        for (const p of this.ps)
            if (p.on)
                n++;
        return n;
    }
}
