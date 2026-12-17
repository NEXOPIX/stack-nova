export const CELL = 128;
export const TAU = Math.PI * 2;
/* ------------------------------------------------------------------ easing */
export const clamp01 = (x) => (x < 0 ? 0 : x > 1 ? 1 : x);
export const easeOut = (x) => 1 - Math.pow(1 - clamp01(x), 3);
export const easeIn = (x) => clamp01(x) ** 2;
/** 0 before a, rises to 1 at b, holds until c, falls to 0 at d */
export const env = (u, a, b, c, d) => (u <= a || u >= d ? 0 : u < b ? (u - a) / (b - a) : u <= c ? 1 : 1 - (u - c) / (d - c));
export const backOut = (x) => { const c = 1.70158; const t = clamp01(x) - 1; return 1 + (c + 1) * t * t * t + c * t * t; };
export function rng(seed) {
    let s = seed >>> 0 || 1;
    return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
}
/* ------------------------------------------------------------------ drawing helpers */
export class Pen {
    constructor(c, p, img, layer, cz) {
        this.c = c;
        this.p = p;
        this.img = img;
        this.layer = layer;
        this.cz = cz;
        /** optional solid block (the tower under the effect): front-layer points inside it are hidden */
        this.solid = null;
    }
    /** keep only what belongs to the layer being drawn */
    mine(z) { return this.layer === 'back' ? z > this.cz : z <= this.cz; }
    /** inside the solid block (only matters for the front layer: the back one is painted over by the tower) */
    inside(x, y, z) {
        const s = this.solid;
        return !!s && this.layer === 'front' && x > s.x0 && x < s.x1 && y < s.top && z > 0 && z < s.d;
    }
    /** a texture cell at a world point; size in world units; sx/sy stretch; rot in radians (screen) */
    sprite(cell, x, y, z, size, alpha, rot = 0, sx = 1, sy = 1) {
        if (!this.img || alpha <= 0.003 || !this.mine(z) || this.inside(x, y, z))
            return;
        const k = this.p.k(z);
        const px = this.p.sx(x, z), py = this.p.sy(y, z);
        const s = size * k;
        if (s < 0.5)
            return;
        const c = this.c;
        c.globalAlpha = Math.min(1, alpha);
        if (rot === 0 && sx === 1 && sy === 1) {
            c.drawImage(this.img, cell * CELL, 0, CELL, CELL, px - s / 2, py - s / 2, s, s);
        }
        else {
            c.save();
            c.translate(px, py);
            if (rot)
                c.rotate(rot);
            c.scale(sx, sy);
            c.drawImage(this.img, cell * CELL, 0, CELL, CELL, -s / 2, -s / 2, s, s);
            c.restore();
        }
    }
    /**
     * glowing ellipse in a (possibly tilted) plane around (x, y, z): rx along x, rz along z.
     * tilt: rotation of the ring plane around the x axis; spin: rotation around the vertical axis.
     */
    ring(x, y, z, rx, rz, color, alpha, width, o = {}) {
        if (alpha <= 0.003)
            return;
        const seg = 56, tilt = o.tilt ?? 0, spin = o.spin ?? 0;
        const a0 = o.a0 ?? 0, a1 = o.a1 ?? TAU;
        const pts = [];
        for (let i = 0; i <= seg; i++) {
            const t = a0 + ((a1 - a0) * i) / seg;
            let lx = Math.cos(t) * rx, ly = 0, lz = Math.sin(t) * rz;
            if (tilt) {
                const yy = -lz * Math.sin(tilt);
                lz = lz * Math.cos(tilt);
                ly = yy;
            }
            if (spin) {
                const cs = Math.cos(spin), sn = Math.sin(spin);
                const nx = lx * cs - lz * sn;
                lz = lx * sn + lz * cs;
                lx = nx;
            }
            pts.push([x + lx, y + ly, z + lz]);
        }
        const c = this.c, k = this.p.k(z);
        for (const [wPx, a] of [[width * 3.2, 0.16], [width * 1.6, 0.38], [width * 0.55, 1]]) {
            c.strokeStyle = color;
            c.globalAlpha = Math.min(1, alpha * a);
            c.lineWidth = Math.max(0.6, wPx * k);
            c.lineCap = 'round';
            c.beginPath();
            let pen = false;
            for (let i = 0; i < pts.length; i++) {
                const [px, py, pz] = pts[i];
                const on = this.mine(pz) && !this.inside(px, py, pz) && (!o.dash || (i % o.dash) < o.dash * 0.6);
                if (!on) {
                    pen = false;
                    continue;
                }
                const sx = this.p.sx(px, pz), sy = this.p.sy(py, pz);
                if (!pen) {
                    c.moveTo(sx, sy);
                    pen = true;
                }
                else
                    c.lineTo(sx, sy);
            }
            c.stroke();
        }
    }
    /** additive light (default) or normal painting (dust, rocks) */
    add() { this.c.globalCompositeOperation = 'lighter'; }
    normal() { this.c.globalCompositeOperation = 'source-over'; }
    /** glowing polyline (lightning, trails) in world space; width in world units */
    bolt(pts, color, alpha, width, core = '#ffffff') {
        if (alpha <= 0.003 || pts.length < 2 || !this.mine(pts[0][2]))
            return;
        const c = this.c, k = this.p.k(pts[0][2]);
        c.lineCap = 'round';
        c.lineJoin = 'round';
        for (const [wPx, a, col] of [[width * 4, 0.18, color], [width * 1.8, 0.5, color], [width * 0.6, 1, core]]) {
            c.strokeStyle = col;
            c.globalAlpha = Math.min(1, alpha * a);
            c.lineWidth = Math.max(0.6, wPx * k);
            c.beginPath();
            let pen = false;
            for (const [x, y, z] of pts) {
                if (this.inside(x, y, z)) {
                    pen = false;
                    continue;
                }
                if (pen)
                    c.lineTo(this.p.sx(x, z), this.p.sy(y, z));
                else {
                    c.moveTo(this.p.sx(x, z), this.p.sy(y, z));
                    pen = true;
                }
            }
            c.stroke();
        }
    }
    /** screen angle between two world points */
    dirAngle(ax, ay, bx, by, z) {
        return Math.atan2(this.p.sy(by, z) - this.p.sy(ay, z), this.p.sx(bx, z) - this.p.sx(ax, z));
    }
    /** screen tangent angle of a ring point (for comets) */
    ringPoint(x, y, z, rx, rz, t, tilt = 0, spin = 0) {
        let lx = Math.cos(t) * rx, ly = 0, lz = Math.sin(t) * rz;
        if (tilt) {
            const yy = -lz * Math.sin(tilt);
            lz = lz * Math.cos(tilt);
            ly = yy;
        }
        if (spin) {
            const cs = Math.cos(spin), sn = Math.sin(spin);
            const nx = lx * cs - lz * sn;
            lz = lx * sn + lz * cs;
            lx = nx;
        }
        return [x + lx, y + ly, z + lz];
    }
    screenAngle(a, b) {
        return Math.atan2(this.p.sy(b[1], b[2]) - this.p.sy(a[1], a[2]), this.p.sx(b[0], b[2]) - this.p.sx(a[0], a[2]));
    }
    /** soft glowing disc lying on the roof */
    roofGlow(x, y, z, rx, rz, color, alpha) {
        if (alpha <= 0.003 || this.layer !== 'front')
            return;
        const p = this.p, c = this.c;
        const cx = p.sx(x, z), cy = p.sy(y, z);
        const ax = rx * p.k(z), az = Math.max(1, Math.abs(p.sy(y, z + rz) - cy));
        c.save();
        c.translate(cx, cy);
        c.scale(1, az / Math.max(1, ax));
        const g = c.createRadialGradient(0, 0, 0, 0, 0, ax);
        g.addColorStop(0, color);
        g.addColorStop(1, 'rgba(0,0,0,0)');
        c.globalAlpha = Math.min(1, alpha);
        c.fillStyle = g;
        c.beginPath();
        c.arc(0, 0, ax, 0, TAU);
        c.fill();
        c.restore();
    }
    /** translucent vertical light panel between two ground points (legendary) */
    panel(x0, z0, x1, z1, y0, y1, color, alpha) {
        if (alpha <= 0.003 || !this.mine((z0 + z1) / 2))
            return;
        const p = this.p, c = this.c;
        const A = [p.sx(x0, z0), p.sy(y0, z0)], B = [p.sx(x1, z1), p.sy(y0, z1)], Cc = [p.sx(x1, z1), p.sy(y1, z1)], D = [p.sx(x0, z0), p.sy(y1, z0)];
        const g = c.createLinearGradient(0, A[1], 0, D[1]);
        g.addColorStop(0, color);
        g.addColorStop(1, 'rgba(0,0,0,0)');
        c.globalAlpha = Math.min(1, alpha);
        c.fillStyle = g;
        c.beginPath();
        c.moveTo(A[0], A[1]);
        c.lineTo(B[0], B[1]);
        c.lineTo(Cc[0], Cc[1]);
        c.lineTo(D[0], D[1]);
        c.closePath();
        c.fill();
    }
}
/** a jagged lightning polyline between two world points (z held), deterministic for a seed */
export function boltPath(ax, ay, bx, by, z, seed, jag, segs = 9) {
    const r = rng(seed);
    const dx = bx - ax, dy = by - ay, len = Math.hypot(dx, dy) || 1;
    const nx = -dy / len, ny = dx / len;
    const out = [[ax, ay, z]];
    for (let i = 1; i < segs; i++) {
        const f = i / segs;
        const off = (r() - 0.5) * 2 * jag * Math.sin(Math.PI * f);
        out.push([ax + dx * f + nx * off, ay + dy * f + ny * off, z]);
    }
    out.push([bx, by, z]);
    return out;
}
