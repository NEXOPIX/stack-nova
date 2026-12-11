/** cars per arm, loop length (city units) and fade length at the ends of the network */
export const CARS_PER_ARM = 4;
export const LOOP = 30;
export const FADE = 0.8;
function makePath(pieces) {
    const pts = [], tags = [];
    for (const p of pieces)
        for (let i = 0; i < p.pts.length; i++) {
            if (pts.length && i === 0)
                continue; // pieces share their junction point
            pts.push(p.pts[i]);
            tags.push(p.tag);
        }
    const acc = [0];
    for (let i = 1; i < pts.length; i++)
        acc.push(acc[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
    return { pts, acc, len: acc[acc.length - 1], tags };
}
const unit = (a, b) => { const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [(b[0] - a[0]) / l, (b[1] - a[1]) / l]; };
/** smooth path across the crossroads, from the end of an inbound lane to the start of an outbound lane */
export function crossing(from, to, steps = 12) {
    const p0 = from.inbound[1], p3 = to.outbound[0], u = unit(from.inbound[0], from.inbound[1]), v = unit(to.outbound[0], to.outbound[1]);
    const r = Math.abs((p3[0] - p0[0]) * u[0] + (p3[1] - p0[1]) * u[1]);
    const d = r * 0.552;
    const p1 = [p0[0] + u[0] * d, p0[1] + u[1] * d], p2 = [p3[0] - v[0] * d, p3[1] - v[1] * d];
    const out = [];
    for (let i = 0; i <= steps; i++) {
        const t = i / steps, a = (1 - t) ** 3, b = 3 * (1 - t) ** 2 * t, c = 3 * (1 - t) * t * t, e = t ** 3;
        out.push([a * p0[0] + b * p1[0] + c * p2[0] + e * p3[0], a * p0[1] + b * p1[1] + c * p2[1] + e * p3[1]]);
    }
    return out;
}
/** kind of manoeuvre: straight on, or the tight turn (right, in right-hand traffic) / the wide one (left) */
export function turnKind(net, from, to) {
    const u = unit(from.inbound[0], from.inbound[1]), v = unit(to.outbound[0], to.outbound[1]);
    if (u[0] * v[0] + u[1] * v[1] > 0.9)
        return 'straight';
    const p0 = from.inbound[1], p3 = to.outbound[0];
    const r = Math.abs((p3[0] - p0[0]) * u[0] + (p3[1] - p0[1]) * u[1]);
    // keeping to the right, the right turn hugs the near corner: its radius is under half the crossroads
    return r < net.hubSize / 2 ? 'right' : 'left';
}
const WEIGHT = { straight: 5, right: 3, left: 2 };
function hash(a, b, c) {
    let h = (a * 374761393 + b * 668265263 + c * 2147483647) | 0;
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
function at(p, s) {
    let i = 1;
    while (i < p.acc.length - 1 && p.acc[i] < s)
        i++;
    const a = p.pts[i - 1], b = p.pts[i], seg = p.acc[i] - p.acc[i - 1] || 1, f = Math.max(0, Math.min(1, (s - p.acc[i - 1]) / seg));
    const [ux, uy] = unit(a, b);
    return { x: a[0] + (b[0] - a[0]) * f, y: a[1] + (b[1] - a[1]) * f, ux, uy, tag: p.tags[i] };
}
const cache = new WeakMap();
function path(net, key, build) {
    let m = cache.get(net);
    if (!m)
        cache.set(net, (m = new Map()));
    let p = m.get(key);
    if (!p)
        m.set(key, (p = build()));
    return p;
}
/**
 * Cars visible at time `t` (seconds) on the rebuilt part of the network.
 * `built(art)` tells whether an avenue / the crossroads is rebuilt. Each car carries the link it is on,
 * so the view can draw it with that link (correct depth against the buildings).
 */
export function carsAt(net, built, t) {
    const arms = net.arms.map((a, i) => ({ a, i })).filter(({ a }) => built(a.art));
    const hub = built(net.hub);
    const out = [];
    const push = (p, s, id) => {
        if (s < 0 || s > p.len)
            return;
        const q = at(p, s);
        const alpha = Math.min(1, s / FADE, (p.len - s) / FADE);
        if (alpha > 0)
            out.push({ x: q.x, y: q.y, ux: q.ux, uy: q.uy, alpha, link: q.tag, id });
    };
    for (const { a, i } of arms) {
        const exits = hub ? arms.filter((o) => o.a !== a) : [];
        const N = net.perArm ?? CARS_PER_ARM;
        for (let n = 0; n < N; n++) {
            const speed = 1.6 + ((i * 7 + n * 3) % 5) * 0.25;
            if (!exits.length) {
                // dead end: the car fades out at the crossroads edge (inbound), a mirror car fades in on the way out
                const pin = path(net, `in:${a.art}`, () => makePath([{ pts: [...a.inbound], tag: a.art }]));
                const pout = path(net, `out:${a.art}`, () => makePath([{ pts: [...a.outbound], tag: a.art }]));
                const L = pin.len + 2;
                push(pin, (t * speed + (n * L) / N + i * 2.3) % L, `${a.art}:${n}:in`);
                push(pout, (t * speed + (n * L) / N + i * 1.7 + L / 2) % L, `${a.art}:${n}:out`);
                continue;
            }
            const u = t * speed + (n * LOOP) / N + i * 2.3;
            const k = Math.floor(u / LOOP), s = u - k * LOOP;
            // the exit for this trip: weighted pick among the rebuilt arms (straight on is the most frequent)
            const total = exits.reduce((w, o) => w + WEIGHT[turnKind(net, a, o.a)], 0);
            let r = hash(i, n, k) * total, exit = exits[exits.length - 1].a;
            for (const o of exits) {
                r -= WEIGHT[turnKind(net, a, o.a)];
                if (r < 0) {
                    exit = o.a;
                    break;
                }
            }
            const p = path(net, `${a.art}>${exit.art}`, () => makePath([
                { pts: [...a.inbound], tag: a.art },
                { pts: crossing(a, exit), tag: net.hub },
                { pts: [...exit.outbound], tag: exit.art },
            ]));
            push(p, s, `${a.art}:${n}`);
        }
    }
    return out;
}
/** length of a trip from one arm to another (for tests and tuning) */
export function tripLength(net, from, to) {
    return makePath([{ pts: [...from.inbound], tag: '' }, { pts: crossing(from, to), tag: '' }, { pts: [...to.outbound], tag: '' }]).len;
}
