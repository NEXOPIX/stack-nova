import { BuildFx, buildFxDuration, buildFxThumb } from './BuildFx.js';
import { BREAK_POP, BreakFx, breakFxBurst, breakFxThumb } from './BreakFx.js';
import { Projection } from '../render/Projection.js';
/**
 * Animated preview of a construction or destruction skin (shop purchase sheet, inventory item sheet):
 * the effect plays in a loop on the top floors of a small tower, in the game's own perspective
 * (destruction: an overhang tips off the roof edge and bursts).
 * The static icon stays underneath until the first frame; the loop stops by itself when the
 * sheet is closed (element detached or hidden).
 */
/** markup: a static icon that mountFxPreviews() turns into a live animation */
export function fxPreviewHtml(id) {
    return `<span class="fxb-live" data-fxlive="${id}"><img class="pv-img fx-thumb" alt="" src="${fxThumb(id)}"></span>`;
}
/** static shop icon of a construction (fxb.*) or destruction (fxx.*) skin */
export function fxThumb(id) {
    return id.startsWith('fxx.') ? breakFxThumb(id) : buildFxThumb(id);
}
export function mountFxPreviews(root) {
    root.querySelectorAll('[data-fxlive]').forEach((host) => {
        if (host.dataset.mounted)
            return;
        host.dataset.mounted = '1';
        const id = host.dataset.fxlive;
        const cv = document.createElement('canvas');
        cv.className = 'fxb-canvas';
        host.appendChild(cv);
        if (id.startsWith('fxx.'))
            playBreak(cv, id);
        else
            play(cv, id);
    });
}
function play(cv, id) {
    const fx = new BuildFx();
    fx.preload(id);
    const p = new Projection();
    const D = 6000, FH = 1450, floors = 6, w = 6500;
    const spot = { x0: -w / 2, w, y: floors * FH, depth: D, tier: 2 };
    const period = buildFxDuration(id) + 0.55;
    let next = 0.25, last = performance.now(), hidden = 0;
    const c = cv.getContext('2d');
    const loop = (now) => {
        if (!cv.isConnected)
            return;
        const dt = Math.min(0.05, (now - last) / 1000);
        last = now;
        const r = cv.getBoundingClientRect();
        if (r.width < 2) {
            hidden += dt;
            if (hidden > 2)
                return;
            requestAnimationFrame(loop);
            return;
        }
        hidden = 0;
        const dpr = Math.min(2, devicePixelRatio || 1);
        const W = r.width, H = r.height;
        if (cv.width !== Math.round(W * dpr)) {
            cv.width = Math.round(W * dpr);
            cv.height = Math.round(H * dpr);
        }
        // same framing as the shop icons: roof at 66 % of the height, eye level above it
        p.s0 = (W * 0.62) / w;
        p.dist = 42000;
        p.cx = W / 2;
        p.camX = 0;
        p.vpY = H * 0.12;
        p.camY = spot.y + (H * 0.66 - H * 0.12) / p.s0;
        next -= dt;
        if (next <= 0) {
            fx.spawn(id, spot);
            next = period;
        }
        fx.update(dt);
        c.setTransform(dpr, 0, 0, dpr, 0, 0);
        c.clearRect(0, 0, W, H);
        fx.draw(c, p, 'back');
        for (let f = floors - 2; f < floors; f++)
            box(c, p, -w / 2, w, D, f * FH, (f + 1) * FH);
        fx.draw(c, p, 'front');
        if (!cv.classList.contains('on')) {
            cv.classList.add('on');
            cv.parentElement?.querySelector('.fx-thumb')?.classList.add('off');
        }
        requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
}
/** the canvas loop shared by both previews: sizes the canvas, stops when detached */
function loopOn(cv, frame) {
    let last = performance.now(), hidden = 0;
    const c = cv.getContext('2d');
    const loop = (now) => {
        if (!cv.isConnected)
            return;
        const dt = Math.min(0.05, (now - last) / 1000);
        last = now;
        const r = cv.getBoundingClientRect();
        if (r.width < 2) {
            hidden += dt;
            if (hidden > 2)
                return;
            requestAnimationFrame(loop);
            return;
        }
        hidden = 0;
        const dpr = Math.min(2, devicePixelRatio || 1);
        if (cv.width !== Math.round(r.width * dpr)) {
            cv.width = Math.round(r.width * dpr);
            cv.height = Math.round(r.height * dpr);
        }
        c.setTransform(dpr, 0, 0, dpr, 0, 0);
        c.clearRect(0, 0, r.width, r.height);
        frame(c, r.width, r.height, dt);
        if (!cv.classList.contains('on')) {
            cv.classList.add('on');
            cv.parentElement?.querySelector('.fx-thumb')?.classList.add('off');
        }
        requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
}
/**
 * Destruction preview: the top floor is placed off-centre, its overhang tips over the edge and falls,
 * then vanishes into the effect (same timing as in the game: BREAK_POP.cut).
 */
export const BREAK_SCENE = { D: 6000, FH: 1450, floors: 5, x0: -3400, w: 5200, cut: 1700 };
function playBreak(cv, id) {
    const fx = new BreakFx();
    fx.preload(id);
    const p = new Projection();
    const period = BREAK_POP.cut + breakFxBurst(id) + 0.6;
    let clock = period - 0.3;
    let inst = null;
    loopOn(cv, (c, W, H, dt) => {
        framePreview(p, W, H);
        clock += dt;
        if (clock >= period) {
            clock = 0;
            inst = fx.spawn(id, breakSpot(0));
        }
        const piece = slabAt(clock);
        if (inst && clock < BREAK_POP.cut)
            fx.track(inst, piece.cx, piece.cy);
        fx.update(dt);
        fx.draw(c, p, 'back');
        drawBreakScene(c, p, clock < BREAK_POP.cut ? clock : -1);
        fx.draw(c, p, 'front');
    });
}
/** camera of the destruction previews and icons (tools/fx/break_thumbs.py uses the same) */
export function framePreview(p, W, H) {
    const S = BREAK_SCENE;
    p.s0 = W / 11000;
    p.dist = 42000;
    p.cx = W / 2;
    p.camX = S.x0 + S.w + S.cut * 0.45;
    p.vpY = H * 0.1;
    p.camY = S.floors * S.FH + (H * 0.56 - H * 0.1) / p.s0;
}
export function breakSpot(t) {
    const S = BREAK_SCENE, s = slabAt(t);
    return { x: s.cx, y: s.cy, z: S.D / 2, w: S.cut, h: S.FH, depth: S.D, dir: 1, big: false, tag: 0, solid: { x0: S.x0, x1: S.x0 + S.w, top: S.floors * S.FH } };
}
/** the overhang tipping over the roof edge (angle grows like the game's pivot phase) */
export function slabAt(t) {
    const S = BREAK_SCENE;
    const ang = 2.2 * t * t + 0.5 * t;
    const px = S.x0 + S.w, py = (S.floors - 1) * S.FH;
    const rx = S.cut / 2, ry = S.FH / 2;
    const cs = Math.cos(ang), sn = Math.sin(ang);
    return { ang, cx: px + rx * cs + ry * sn, cy: py - rx * sn + ry * cs };
}
/** tower floors, plus the overhang while it is still there (slabT < 0: gone) */
export function drawBreakScene(c, p, slabT) {
    const S = BREAK_SCENE;
    for (let f = S.floors - 3; f < S.floors; f++) {
        const top = f === S.floors - 1;
        // the floor below ends where the top floor does: the overhang hangs over the void
        const w = top ? S.w : S.w + 1600 + (S.floors - 2 - f) * 300;
        box(c, p, S.x0 + S.w - w, w, S.D, f * S.FH, (f + 1) * S.FH);
    }
    if (slabT < 0)
        return;
    const { ang } = slabAt(slabT);
    const px = S.x0 + S.w, py = (S.floors - 1) * S.FH;
    const cs = Math.cos(ang), sn = Math.sin(ang);
    const R = (x, y) => { const rx = x - px, ry = y - py; return [px + rx * cs + ry * sn, py - rx * sn + ry * cs]; };
    const fade = Math.min(1, (BREAK_POP.cut - slabT) / 0.07);
    c.globalAlpha = Math.max(0, fade);
    const P = (x, y, z) => { const [a, b] = R(x, y); return [p.sx(a, z), p.sy(b, z)]; };
    const poly = (pts, col) => { c.fillStyle = col; c.beginPath(); pts.forEach((q, i) => (i ? c.lineTo(q[0], q[1]) : c.moveTo(q[0], q[1]))); c.closePath(); c.fill(); };
    const x0 = px, x1 = px + S.cut, y0 = py, y1 = py + S.FH, D = S.D;
    poly([P(x0, y1, 0), P(x1, y1, 0), P(x1, y1, D), P(x0, y1, D)], '#6d68b8');
    poly([P(x1, y0, 0), P(x1, y1, 0), P(x1, y1, D), P(x1, y0, D)], '#2e2a63');
    poly([P(x0, y0, 0), P(x1, y0, 0), P(x1, y1, 0), P(x0, y1, 0)], '#4a4594');
    c.globalAlpha = 1;
}
function box(c, p, x0, w, D, y0, y1) {
    const P = (x, y, z) => [p.sx(x, z), p.sy(y, z)];
    const poly = (pts, col) => { c.fillStyle = col; c.beginPath(); pts.forEach((q, i) => (i ? c.lineTo(q[0], q[1]) : c.moveTo(q[0], q[1]))); c.closePath(); c.fill(); };
    poly([P(x0, y1, 0), P(x0 + w, y1, 0), P(x0 + w, y1, D), P(x0, y1, D)], '#6d68b8');
    poly([P(x0 + w, y0, 0), P(x0 + w, y1, 0), P(x0 + w, y1, D), P(x0 + w, y0, D)], '#2e2a63');
    poly([P(x0 - w * 0.0, y0, 0), P(x0 + w, y0, 0), P(x0 + w, y1, 0), P(x0, y1, 0)], '#4a4594');
    c.fillStyle = '#ffd27a';
    for (let i = 0; i < 5; i++) {
        const [a, b] = P(x0 + w * (0.12 + i * 0.17), y0 + (y1 - y0) * 0.55, 0);
        c.fillRect(a, b - 3, Math.max(2, w * 0.07 * p.s0), 5);
    }
}
