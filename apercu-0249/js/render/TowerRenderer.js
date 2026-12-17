import { hash01 } from '../gameplay/rng.js';
import { skinOf } from './Skins.js';
const LIGHT_SHIFT = 0.07; // cast shadow length, fraction of base width, toward -x
export class TowerRenderer {
    constructor(cfg, world) {
        this.cfg = cfg;
        this.world = world;
        this.cache = new Map();
        this.unitPx = 1;
        this.quality = 2;
        this.skin = skinOf('skin.classic');
        this.styles = new Map();
    }
    setWorld(w) {
        this.world = w;
        this.cache.clear();
        this.styles.clear();
    }
    setSkin(id) {
        if (this.skin.id === id)
            return;
        this.skin = skinOf(id);
        this.cache.clear();
        this.styles.clear();
    }
    get skinId() {
        return this.skin.id;
    }
    /** world style merged with the equipped skin's material palette */
    styleOf(index, kind) {
        const key = `${index}:${kind}`;
        let st = this.styles.get(key);
        if (!st) {
            const base = this.world.floorStyle(index, kind);
            st = this.skin.style ? { ...base, ...this.skin.style } : base;
            // special floors keep their identity colour on top of any material
            if (this.skin.style && (kind === 'milestone' || kind === 'crystal')) {
                st = { ...st, trim: base.trim, trimGlow: base.trimGlow, accent: base.accent, glow: Math.max(base.glow, 0.7) };
            }
            this.styles.set(key, st);
            if (this.styles.size > 800)
                this.styles.clear();
        }
        return st;
    }
    /** Must be called when the base scale or the DPR changes. */
    setScale(s0, dpr) {
        const u = s0 * dpr;
        if (Math.abs(u - this.unitPx) > 1e-9) {
            this.unitPx = u;
            this.cache.clear();
        }
    }
    /* ------------------------------------------------------------ faces */
    frontBitmap(b, style, keyPrefix = 'f') {
        // keyed on the pattern anchor (not the position): the moving floor's facade is painted once, then reused
        const key = `${keyPrefix}:${b.index}:${b.ax ?? b.x0}:${b.w}:${b.kind}`;
        const hit = this.cache.get(key);
        if (hit) {
            // refresh LRU order
            this.cache.delete(key);
            this.cache.set(key, hit);
            return hit;
        }
        const c = this.buildFront(b, style);
        this.cache.set(key, c);
        if (this.cache.size > 90) {
            const first = this.cache.keys().next().value;
            if (first !== undefined)
                this.cache.delete(first);
        }
        return c;
    }
    buildFront(b, st) {
        const u = this.unitPx;
        const ax = b.ax ?? b.x0; // pattern anchor (see BoxSpec.ax)
        const H = this.cfg.floorHeight;
        const pw = Math.max(1, Math.ceil(b.w * u));
        const ph = Math.max(1, Math.ceil(H * u));
        const c = document.createElement('canvas');
        c.width = pw;
        c.height = ph;
        const g = c.getContext('2d');
        const painted = this.world.paintFront?.(g, pw, ph, b.index, b.kind, st, ax, u) ?? false;
        if (!painted) {
            // body
            const body = g.createLinearGradient(0, 0, 0, ph);
            body.addColorStop(0, st.frontTop);
            body.addColorStop(1, st.frontBottom);
            g.fillStyle = body;
            g.fillRect(0, 0, pw, ph);
            // key light from the right, world-anchored so a cut floor keeps its lighting
            const bw = this.cfg.baseWidth;
            const lx0 = (-bw * 0.75 - ax) * u;
            const lx1 = (bw * 0.75 - ax) * u;
            const side = g.createLinearGradient(lx0, 0, lx1, 0);
            side.addColorStop(0, 'rgba(0,0,10,0.28)');
            side.addColorStop(0.55, 'rgba(0,0,0,0)');
            side.addColorStop(1, 'rgba(255,255,255,0.10)');
            g.fillStyle = side;
            g.fillRect(0, 0, pw, ph);
            // windows, on a WORLD grid: slicing a floor slices its windows too
            const sp = 640;
            const ww = 380;
            const wy = ph * 0.3;
            const wh = ph * 0.44;
            const k0 = Math.floor(ax / sp) - 1;
            const k1 = Math.ceil((ax + b.w) / sp) + 1;
            for (let k = k0; k <= k1; k++) {
                const wx = (k * sp + (sp - ww) / 2 - ax) * u;
                const wpx = ww * u;
                if (wx + wpx < 0 || wx > pw)
                    continue;
                const r = hash01(b.index * 131 + 7, k);
                const lit = r < 0.66;
                if (lit) {
                    const col = st.windowLit[Math.floor(hash01(k, b.index) * st.windowLit.length)];
                    g.save();
                    g.shadowColor = col;
                    g.shadowBlur = Math.min(14, wpx * 0.6);
                    g.fillStyle = col;
                    g.globalAlpha = 0.55 + 0.45 * hash01(b.index, k * 3);
                    g.fillRect(wx, wy, wpx, wh);
                    g.restore();
                    // glass sheen
                    const sh = g.createLinearGradient(0, wy, 0, wy + wh);
                    sh.addColorStop(0, 'rgba(255,255,255,0.35)');
                    sh.addColorStop(0.5, 'rgba(255,255,255,0)');
                    g.fillStyle = sh;
                    g.fillRect(wx, wy, wpx, wh);
                }
                else {
                    g.fillStyle = st.windowOff;
                    g.fillRect(wx, wy, wpx, wh);
                    g.fillStyle = 'rgba(255,255,255,0.07)';
                    g.fillRect(wx, wy, wpx, Math.max(1, wh * 0.18));
                }
                // mullion
                g.fillStyle = 'rgba(0,0,0,0.22)';
                g.fillRect(wx + wpx / 2 - 0.5, wy, 1, wh);
            }
            // structural seams every 3 bays
            g.fillStyle = 'rgba(0,0,0,0.16)';
            for (let k = k0; k <= k1; k++) {
                if (k % 3 !== 0)
                    continue;
                const sx = (k * sp - ax) * u;
                if (sx > 0 && sx < pw)
                    g.fillRect(sx - 0.75, 0, 1.5, ph);
            }
        }
        // world specific detailing (emblems, panels...)
        this.world.decorateFront?.(g, pw, ph, b.index, b.kind, st, ax, u);
        // the equipped skin re-materialises the facade, keeping its architectural detail
        this.skin.paint?.(g, pw, ph, { index: b.index, kind: b.kind, x0: ax, u });
        // top trim (light strip) + bottom contact occlusion
        const th = Math.max(1.5, ph * (0.05 + 0.03 * st.glow));
        g.save();
        if (st.glow > 0) {
            g.shadowColor = st.trimGlow;
            g.shadowBlur = th * 3 * st.glow;
        }
        g.fillStyle = st.trim;
        g.fillRect(0, 0, pw, th);
        g.restore();
        g.fillStyle = `rgba(255,255,255,${0.25 + 0.3 * st.glow})`;
        g.fillRect(0, 0, pw, Math.max(1, th * 0.35));
        // bevelled vertical edges: shadow side left, key light on the right
        const bev = Math.max(1, u * 40);
        g.fillStyle = 'rgba(0,0,10,0.35)';
        g.fillRect(0, 0, bev, ph);
        g.fillStyle = 'rgba(235,228,255,0.22)';
        g.fillRect(pw - bev, 0, bev, ph);
        const ao = g.createLinearGradient(0, ph * 0.72, 0, ph);
        ao.addColorStop(0, 'rgba(0,0,0,0)');
        ao.addColorStop(1, 'rgba(0,0,8,0.42)');
        g.fillStyle = ao;
        g.fillRect(0, ph * 0.72, pw, ph * 0.28);
        g.fillStyle = 'rgba(0,0,0,0.5)';
        g.fillRect(0, ph - Math.max(1, u * 25), pw, Math.max(1, u * 25));
        return c;
    }
    /* ------------------------------------------------------------ box */
    /**
     * Draw a floor-sized box. `upper` (optional) is the box resting on it, used
     * for the soft shadow it casts on this box's roof.
     */
    drawBox(ctx, p, b, upper, highlight = 0, highlightColor) {
        const st = this.styleOf(b.index, b.kind);
        const D = this.cfg.depth;
        const H = this.cfg.floorHeight;
        const x1 = b.x0 + b.w;
        const y1 = b.y0 + H;
        // ---- side faces (vertical edges stay vertical)
        if (p.camX < b.x0)
            this.side(ctx, p, b, b.x0, b.y0, y1, D, st, false);
        if (p.camX > x1)
            this.side(ctx, p, b, x1, b.y0, y1, D, st, true);
        // ---- roof
        if (y1 < p.camY) {
            const fl = p.sx(b.x0, 0), fr = p.sx(x1, 0), fy = p.sy(y1, 0);
            const bl = p.sx(b.x0, D), br = p.sx(x1, D), by = p.sy(y1, D);
            const gr = ctx.createLinearGradient(0, fy, 0, by);
            gr.addColorStop(0, st.top);
            gr.addColorStop(1, st.topBack);
            ctx.fillStyle = gr;
            ctx.beginPath();
            ctx.moveTo(fl, fy);
            ctx.lineTo(fr, fy);
            ctx.lineTo(br, by);
            ctx.lineTo(bl, by);
            ctx.closePath();
            ctx.fill();
            // roof details: recessed panel with a lit perimeter
            if (this.quality > 0 && b.w > 900) {
                const ins = Math.min(420, b.w * 0.12);
                const ix0 = b.x0 + ins, ix1 = x1 - ins, iz0 = ins, iz1 = D - ins;
                ctx.beginPath();
                ctx.moveTo(p.sx(ix0, iz0), p.sy(y1, iz0));
                ctx.lineTo(p.sx(ix1, iz0), p.sy(y1, iz0));
                ctx.lineTo(p.sx(ix1, iz1), p.sy(y1, iz1));
                ctx.lineTo(p.sx(ix0, iz1), p.sy(y1, iz1));
                ctx.closePath();
                ctx.fillStyle = 'rgba(10,6,40,0.22)';
                ctx.fill();
                ctx.strokeStyle = st.trim;
                ctx.globalAlpha = 0.35;
                ctx.lineWidth = 1;
                ctx.stroke();
                ctx.globalAlpha = 1;
            }
            // soft shadow cast by the box resting on this roof (light from upper right)
            if (upper) {
                const sl = LIGHT_SHIFT * this.cfg.baseWidth;
                const a = Math.max(b.x0, upper.x0 - sl);
                const z = Math.min(x1, upper.x0);
                if (z > a) {
                    const g2 = ctx.createLinearGradient(p.sx(upper.x0, 0), 0, p.sx(upper.x0 - sl, 0), 0);
                    g2.addColorStop(0, 'rgba(0,0,12,0.5)');
                    g2.addColorStop(1, 'rgba(0,0,12,0)');
                    ctx.fillStyle = g2;
                    ctx.beginPath();
                    ctx.moveTo(p.sx(a, 0), fy);
                    ctx.lineTo(p.sx(z, 0), fy);
                    ctx.lineTo(p.sx(z, D), by);
                    ctx.lineTo(p.sx(a, D), by);
                    ctx.closePath();
                    ctx.fill();
                }
                // thin contact occlusion on the right side
                const r0 = Math.max(b.x0, upper.x0 + upper.w);
                const r1 = Math.min(x1, upper.x0 + upper.w + sl * 0.25);
                if (r1 > r0) {
                    ctx.fillStyle = 'rgba(0,0,12,0.22)';
                    ctx.beginPath();
                    ctx.moveTo(p.sx(r0, 0), fy);
                    ctx.lineTo(p.sx(r1, 0), fy);
                    ctx.lineTo(p.sx(r1, D), by);
                    ctx.lineTo(p.sx(r0, D), by);
                    ctx.closePath();
                    ctx.fill();
                }
            }
            // lit roof edges
            ctx.strokeStyle = 'rgba(255,255,255,0.35)';
            ctx.lineWidth = 1;
            ctx.beginPath();
            ctx.moveTo(bl, by);
            ctx.lineTo(br, by);
            ctx.lineTo(fr, fy);
            ctx.stroke();
        }
        // ---- front face (cached bitmap)
        const fx = p.sx(b.x0, 0);
        const fy0 = p.sy(y1, 0);
        const fw = b.w * p.s0;
        const fh = H * p.s0;
        const bmp = this.frontBitmap(b, st);
        ctx.drawImage(bmp, fx, fy0, fw, fh);
        if (highlight > 0) {
            ctx.save();
            ctx.globalCompositeOperation = 'lighter';
            ctx.globalAlpha = Math.min(1, highlight);
            ctx.fillStyle = highlightColor ?? st.accent;
            ctx.fillRect(fx, fy0, fw, fh);
            // the slab edge flares too
            ctx.fillRect(fx, fy0 - 1, fw, Math.max(1.5, fh * 0.08));
            ctx.restore();
        }
    }
    side(ctx, p, b, xe, y0, y1, D, st, right) {
        const ax = p.sx(xe, 0), bx = p.sx(xe, D);
        const a0 = p.sy(y1, 0), a1 = p.sy(y0, 0), b0 = p.sy(y1, D), b1 = p.sy(y0, D);
        const g = ctx.createLinearGradient(ax, 0, bx, 0);
        // the right faces receive the key light
        g.addColorStop(0, right ? st.sideLit : st.sideShade);
        g.addColorStop(1, right ? st.sideShade : 'rgba(0,0,0,0.85)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.moveTo(ax, a0);
        ctx.lineTo(bx, b0);
        ctx.lineTo(bx, b1);
        ctx.lineTo(ax, a1);
        ctx.closePath();
        ctx.fill();
        if (this.quality > 0 && Math.abs(bx - ax) > 6 && st.sidePattern !== 'none') {
            // windows receding along the depth
            const n = st.sidePattern === 'band' ? 1 : st.sidePattern === 'fins' ? 10 : 6;
            for (let i = 0; i < n; i++) {
                const lit = st.sidePattern === 'band' || hash01(b.index * 17 + (right ? 1 : 2), i) < 0.55;
                const pad = st.sidePattern === 'band' ? 0.06 : st.sidePattern === 'fins' ? 0.35 : 0.22;
                const za = ((i + pad) / n) * D, zb = ((i + 1 - pad) / n) * D;
                const ya = y0 + this.cfg.floorHeight * 0.24, yb = y0 + this.cfg.floorHeight * 0.74;
                ctx.fillStyle = lit ? st.windowLit[(i + b.index) % st.windowLit.length] : st.windowOff;
                ctx.globalAlpha = st.sidePattern === 'band' ? 0.32 : lit ? 0.42 : 0.8;
                ctx.beginPath();
                ctx.moveTo(p.sx(xe, za), p.sy(yb, za));
                ctx.lineTo(p.sx(xe, zb), p.sy(yb, zb));
                ctx.lineTo(p.sx(xe, zb), p.sy(ya, zb));
                ctx.lineTo(p.sx(xe, za), p.sy(ya, za));
                ctx.closePath();
                ctx.fill();
            }
            ctx.globalAlpha = 1;
        }
        // trim on the side
        ctx.strokeStyle = st.trim;
        ctx.globalAlpha = 0.45 + 0.4 * st.glow;
        ctx.lineWidth = Math.max(1, this.cfg.floorHeight * p.s0 * 0.06);
        ctx.beginPath();
        ctx.moveTo(ax, a0);
        ctx.lineTo(bx, b0);
        ctx.stroke();
        ctx.globalAlpha = 1;
        // edge highlight
        ctx.strokeStyle = right ? 'rgba(255,255,255,0.28)' : 'rgba(0,0,0,0.35)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(ax, a0);
        ctx.lineTo(ax, a1);
        ctx.stroke();
    }
    /* ------------------------------------------------------------ tower */
    drawTower(ctx, p, floors, moving, movingX0, viewH, anim) {
        const H = this.cfg.floorHeight;
        let first = 0;
        for (let i = floors.length - 1; i >= 0; i--) {
            const top = p.sy((i + 1) * H, 0);
            if (top > viewH + 4) {
                first = i + 1;
                break;
            }
        }
        const n = floors.length;
        for (let i = first; i < n; i++) {
            const f = floors[i];
            const up = i + 1 < n ? floors[i + 1] : moving ? { x0: movingX0, w: moving.w } : null;
            const dx = anim.sway(i, n);
            const dy = f.index === anim.settleIndex ? anim.settleOffset : 0;
            const shifted = dx !== 0 || dy !== 0;
            if (shifted) {
                ctx.save();
                ctx.translate(dx * p.s0, -dy * p.s0);
            }
            this.drawBox(ctx, p, { index: f.index, kind: f.kind, x0: f.x0, w: f.w, y0: i * H, ax: f.ax }, up, anim.highlight(f.index), anim.highlightColor(f.index));
            if (shifted)
                ctx.restore();
        }
        if (moving) {
            // the incoming floor hovers a little above its landing level
            ctx.save();
            ctx.translate(0, -anim.hover * p.s0);
            // its facade keeps the pattern anchor of the floor below: it is painted once and slides with the block
            const top = n ? floors[n - 1] : null;
            const ax = top ? top.ax ?? top.x0 : undefined;
            this.drawBox(ctx, p, { index: moving.index, kind: moving.kind, x0: movingX0, w: moving.w, y0: n * H, ax }, null, 0);
            ctx.restore();
        }
    }
    /** a floor fading away (Second Life rewind): drawn at `alpha`, tinted cyan by `tint` */
    drawGhost(ctx, p, b, alpha, tint) {
        if (alpha <= 0.01)
            return;
        ctx.save();
        ctx.globalAlpha = alpha;
        this.drawBox(ctx, p, b, null, tint, '#86d9e6');
        ctx.restore();
    }
    drawDebris(ctx, p, d) {
        const H = this.cfg.floorHeight;
        const pivX = p.sx(d.px, 0) + d.ox * p.s0;
        const pivY = p.sy(d.py, 0) - d.oy * p.s0;
        // fade into the haze once it has fallen a few floors
        const fallen = Math.max(0, -d.oy) / (H * 5);
        ctx.save();
        ctx.globalAlpha = Math.max(0, Math.min(1, 1 - fallen, 2.2 - d.age / 0.8, d.vanish !== undefined ? (d.vanish - d.age) / 0.07 : 1));
        if (ctx.globalAlpha > 0.01) {
            ctx.translate(pivX, pivY);
            ctx.rotate(d.angle);
            ctx.translate(-p.sx(d.px, 0), -p.sy(d.py, 0));
            this.drawBox(ctx, p, d, null, 0);
        }
        ctx.restore();
    }
}
