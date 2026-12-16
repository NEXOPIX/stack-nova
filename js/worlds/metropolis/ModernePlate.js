/**
 * Ville moderne · the painted building platform (0.24.7): a concrete slab with steel reinforcements, orange
 * barriers and work lights, in place of the granite plaza and the street drawn by code. Its front (concrete
 * ledge, red girders, lights) takes the place of the street.
 *
 * The picture (static/decor/moderne/plateau.webp, 1920 × 819, transparent) is drawn in one piece, never stretched:
 * one uniform scale, chosen so that the front edge of its slab (row 610, columns 15 → 1902: the outer edge of the
 * concrete ledge's top) lies exactly on the front edge of the plaza the engine projects (x = ±1.25 × base width,
 * z = −3200, y = 0). The tower, its floors, the drop and the collisions are untouched: they never depended on the
 * ground. The work lights glow softly. The platform is the roof of a tower: under its front, the tower's body goes
 * down (glass and concrete, a few lit windows) and melts into the haze of the city, so it never floats. Until the picture is loaded (or if it fails), MetroWorld keeps drawing the
 * former plaza and its street.
 */
const SRC = 'decor/moderne/plateau.webp';
/** the slab's front edge in the picture (px) */
const EDGE_Y = 610, EDGE_X0 = 15, EDGE_X1 = 1902;
/** the picture's extent above and below that edge (px): railings and barriers on top, the front below */
const TOP = 168, BOTTOM = 743;
/** the work lights (px): two on the back railing, two on the front */
const LIGHTS = [[712, 240], [1195, 240], [330, 660], [1590, 660]];
/** the tower under the platform: as wide as the bottom of its front (px) */
const BODY_X0 = 42, BODY_X1 = 1876;
export class ModernePlate {
    constructor() {
        this.img = null;
        this.ok = false;
    }
    load() {
        if (this.img || typeof Image === 'undefined')
            return;
        const im = new Image();
        im.decoding = 'async';
        im.onload = () => { this.ok = im.naturalWidth > 0; };
        im.onerror = () => { this.ok = false; };
        im.src = SRC;
        this.img = im;
    }
    get ready() { return this.ok; }
    /** the tower's body under the platform, from its front's bottom down, melting into the haze below */
    drawTower(ctx, x0, x1, top, screenH, s) {
        if (top >= screenH)
            return;
        const fade = Math.max(40, 420 * s); // how far down it stays visible before the haze takes it
        const bottom = Math.min(screenH, top + fade);
        const g = ctx.createLinearGradient(0, top, 0, top + fade);
        g.addColorStop(0, 'rgba(58,50,76,1)');
        g.addColorStop(0.45, 'rgba(96,82,132,0.8)');
        g.addColorStop(1, 'rgba(150,126,200,0)');
        ctx.fillStyle = g;
        ctx.fillRect(x0, top, x1 - x0, bottom - top);
        // its shadow under the slab
        const sh = ctx.createLinearGradient(0, top, 0, top + 40 * s);
        sh.addColorStop(0, 'rgba(10,8,20,0.55)');
        sh.addColorStop(1, 'rgba(10,8,20,0)');
        ctx.fillStyle = sh;
        ctx.fillRect(x0, top, x1 - x0, 40 * s);
        // floors: window bands, some lit (fixed pattern), fading with the body
        const floorH = 46 * s, cols = 26, cw = (x1 - x0) / cols;
        for (let f = 0; top + 18 * s + f * floorH < bottom; f++) {
            const yy = top + 18 * s + f * floorH;
            const a = Math.max(0, 1 - (yy - top) / fade);
            ctx.fillStyle = `rgba(30,26,46,${(0.5 * a).toFixed(3)})`;
            ctx.fillRect(x0, yy + floorH * 0.62, x1 - x0, Math.max(1, floorH * 0.1));
            for (let c = 0; c < cols; c++) {
                const hsh = Math.sin((f * 31 + c * 17) * 12.9898) * 43758.5453;
                const r = hsh - Math.floor(hsh);
                if (r > 0.42)
                    continue;
                ctx.fillStyle = r < 0.12 ? `rgba(255,214,150,${(0.6 * a * a).toFixed(3)})` : `rgba(150,170,230,${(0.22 * a * a).toFixed(3)})`;
                ctx.fillRect(x0 + c * cw + cw * 0.18, yy + floorH * 0.12, cw * 0.64, floorH * 0.42);
            }
        }
    }
    /** Draws the platform whose slab front edge runs from (fl, fy) to (fr, fy) on the screen. */
    draw(ctx, fl, fr, fy, screenH, t, q) {
        const im = this.img;
        const s = (fr - fl) / (EDGE_X1 - EDGE_X0);
        if (fy - (EDGE_Y - TOP) * s > screenH + 2 || fy + (BOTTOM - EDGE_Y) * s < -2)
            return;
        const x = fl - EDGE_X0 * s, y = fy - EDGE_Y * s;
        this.drawTower(ctx, x + BODY_X0 * s, x + BODY_X1 * s, y + (BOTTOM - 6) * s, screenH, s);
        ctx.drawImage(im, x, y, im.naturalWidth * s, im.naturalHeight * s);
        // the work lights: a soft halo, steady with a slight hum
        if (q > 0) {
            const prev = ctx.globalCompositeOperation;
            ctx.globalCompositeOperation = 'lighter';
            for (let i = 0; i < LIGHTS.length; i++) {
                const [lx, ly] = LIGHTS[i];
                const k = 0.9 + 0.1 * Math.sin(t * (2.1 + i * 0.37) + i);
                const cx = x + lx * s, cy = y + ly * s, r = 90 * s;
                const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, r);
                g.addColorStop(0, `rgba(255,200,110,${(0.28 * k).toFixed(3)})`);
                g.addColorStop(1, 'rgba(255,170,70,0)');
                ctx.fillStyle = g;
                ctx.fillRect(cx - r, cy - r, r * 2, r * 2);
            }
            ctx.globalCompositeOperation = prev;
        }
    }
}
