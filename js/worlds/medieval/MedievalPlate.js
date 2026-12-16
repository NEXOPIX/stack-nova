/**
 * Médiéval · the painted building platform (0.24.5): the wooden stage the tower is built on, in place of the cobbled
 * courtyard drawn by code.
 *
 * The picture (static/decor/aubefort/plateau.webp, 1774 × 887, transparent) is drawn in one piece, never stretched:
 * one uniform scale, chosen so that the front edge of its deck (row 601, columns 3 → 1771) lies exactly on the front
 * edge of the courtyard the engine projects (x = ±1.25 × base width, z = −3200, y = 0). The tower, its floors, the
 * drop and the collisions are untouched: they never depended on the ground.
 * The two lanterns flicker like the courtyard torches did. Until the picture is loaded (or if it fails),
 * CastleWorld keeps drawing the courtyard.
 */
const SRC = 'decor/aubefort/plateau.webp';
/** the deck's front edge in the picture (px) */
const EDGE_Y = 601, EDGE_X0 = 3, EDGE_X1 = 1771;
/** the picture's extent above and below that edge (px): posts and lanterns on top, the front wall below */
const TOP = 58, BOTTOM = 830;
/** the lanterns' flames (px), to light them */
const LANTERNS = [[245, 188], [1528, 188]];
export class MedievalPlate {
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
    /**
     * Draws the platform whose deck front edge runs from (fl, fy) to (fr, fy) on the screen.
     * Returns false when nothing of it is on screen.
     */
    draw(ctx, fl, fr, fy, screenH, t, q) {
        const im = this.img;
        const s = (fr - fl) / (EDGE_X1 - EDGE_X0);
        if (fy - (EDGE_Y - TOP) * s > screenH + 2)
            return false;
        const x = fl - EDGE_X0 * s, y = fy - EDGE_Y * s;
        ctx.drawImage(im, x, y, im.naturalWidth * s, im.naturalHeight * s);
        // the lanterns glow and flicker (as the torches of the courtyard did)
        if (q > 0) {
            const prev = ctx.globalCompositeOperation;
            ctx.globalCompositeOperation = 'lighter';
            for (let i = 0; i < LANTERNS.length; i++) {
                const [lx, ly] = LANTERNS[i];
                const flick = 0.8 + 0.2 * Math.sin(t * (8.3 + i) + i * 2) * Math.sin(t * 5.1 + 1 + i);
                const cx = x + lx * s, cy = y + ly * s, r = 70 * s;
                const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, r);
                g.addColorStop(0, `rgba(255,190,90,${(0.32 * flick).toFixed(3)})`);
                g.addColorStop(1, 'rgba(255,170,70,0)');
                ctx.fillStyle = g;
                ctx.fillRect(cx - r, cy - r, r * 2, r * 2);
            }
            ctx.globalCompositeOperation = prev;
        }
        return y + BOTTOM * s > 0;
    }
}
