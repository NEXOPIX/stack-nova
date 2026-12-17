import { smoothstep } from '../../render/noise.js';
import { PrehistoireScenery } from './PrehistoireScenery.js';
/**
 * PRÉHISTOIRE · the ground of the painted decor (0.24.9): the meadow and the lake the tower stands on, the front
 * (ferns, rocks, the grass edge, the cut of earth) and the lianas, drawn in world space before the tower.
 *
 * The meadow moves exactly with the tower: the painting's row of the tower's front foot is drawn on the projected
 * front foot (z = 0), its column on the tower's axis, at the scale of the projection (it follows the camera's
 * pull-back at the end of a run, never sliding under the tower). The front is nearer than the tower (the plaza's
 * front edge, z = −3200): it goes down a little faster, by the projection's own difference of scale between the
 * two depths. Below the painting, the earth goes on with its own colour. The lianas hang from the top corners: as
 * the climb starts they part to the sides and fade away (gone after about twelve floors).
 * The glints of the lake twinkle. Until the images are loaded (or if one fails), DinoWorld keeps its clearing.
 */
export class PrehistoirePlate {
    constructor(sc) {
        this.sc = sc;
    }
    draw(ctx, view, bw, t, q) {
        const sc = this.sc;
        const p = view.proj;
        const d = PrehistoireScenery.data(sc.fmt);
        const T = PrehistoireScenery.towerPx(sc.w, sc.h);
        // the projection's scale against the one of play (1 while playing; < 1 when the camera pulls back)
        const zoom = (p.s0 * bw) / T;
        const S = sc.scale() * zoom;
        const fx = p.sx(0, 0), fy = p.sy(0, 0);
        const [tc, tr] = d.tower;
        // meadow and lake
        const M = d.layers.prairie;
        const mx = fx + (M.x - tc) * S, my = fy + (M.y - tr) * S;
        ctx.drawImage(sc.get('prairie'), mx, my, M.w * S, M.h * S);
        // glints on the open water
        ctx.fillStyle = '#ffffff';
        const n = q === 0 ? 12 : d.glints.length;
        for (let i = 0; i < n; i++) {
            const [gx, gy] = d.glints[i];
            const a = Math.pow(Math.max(0, Math.sin(t * (0.9 + (i % 5) * 0.23) + i * 2.1)), 10);
            if (a < 0.05)
                continue;
            const x = fx + (gx - tc) * S, y = fy + (gy - tr) * S;
            const r = (1.2 + (i % 3) * 0.5) * Math.max(1, S * 1.4);
            ctx.globalAlpha = a * 0.9;
            ctx.fillRect(x - r * 2, y - 0.5, r * 4, 1);
            ctx.fillRect(x - 0.5, y - r * 1.4, 1, r * 2.8);
            ctx.globalAlpha = a * 0.5;
            ctx.beginPath();
            ctx.arc(x, y, r, 0, Math.PI * 2);
            ctx.fill();
        }
        ctx.globalAlpha = 1;
        // the front: nearer than the tower (the plaza's front edge), it goes down faster by the projection's scale
        // difference between its depth and the tower's
        const F = d.layers.avant;
        const extra = Math.max(0, view.altitude) * (p.k(-3200) - p.k(0));
        const ax = fx + (F.x - tc) * S, ay = fy + (F.y - tr) * S + extra;
        const aw = F.w * S, ah = F.h * S;
        if (ay < sc.h) {
            ctx.drawImage(sc.get('avant'), ax, ay, aw, ah);
            if (ay + ah < sc.h) {
                ctx.fillStyle = `rgb(${d.bottom.join(',')})`;
                ctx.fillRect(ax, ay + ah - 1, aw, sc.h - ay - ah + 1);
            }
        }
        // the lianas: they part to the sides and fade away as the climb starts (never showing their top, cut by the painting)
        const altPx = Math.max(0, view.altitude * p.s0);
        const fade = 1 - smoothstep(0.04 * sc.h, 0.36 * sc.h, altPx);
        if (fade > 0.002) {
            const S0 = sc.scale();
            const part = altPx * 0.55, down = -altPx * 0.12;
            ctx.globalAlpha = fade;
            for (const side of ['g', 'd']) {
                const L = d.layers[`lianes-${side}`];
                const x = p.cx - p.camX * p.s0 * 0.5 + (L.x - tc) * S0 + (side === 'g' ? -part : part);
                const y = fy - altPx + (L.y - tr) * S0 + down;
                ctx.drawImage(sc.get(`lianes-${side}`), x, y, L.w * S0, L.h * S0);
            }
            ctx.globalAlpha = 1;
        }
    }
}
