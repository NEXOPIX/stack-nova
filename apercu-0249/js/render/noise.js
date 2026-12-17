/** Procedural texture helpers (value noise, fBm, colour ramps). World-agnostic. */
export class Noise2D {
    constructor(seed) {
        this.p = new Uint8Array(512);
        const perm = new Uint8Array(256);
        for (let i = 0; i < 256; i++)
            perm[i] = i;
        let s = seed >>> 0 || 1;
        for (let i = 255; i > 0; i--) {
            s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
            const j = s % (i + 1);
            const t = perm[i];
            perm[i] = perm[j];
            perm[j] = t;
        }
        for (let i = 0; i < 512; i++)
            this.p[i] = perm[i & 255];
    }
    /** value noise in [0,1] */
    value(x, y) {
        const xi = Math.floor(x), yi = Math.floor(y);
        const xf = x - xi, yf = y - yi;
        const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
        const p = this.p;
        const a = p[(p[xi & 255] + yi) & 511], b = p[(p[(xi + 1) & 255] + yi) & 511];
        const c = p[(p[xi & 255] + yi + 1) & 511], d = p[(p[(xi + 1) & 255] + yi + 1) & 511];
        const x1 = a + (b - a) * u, x2 = c + (d - c) * u;
        return (x1 + (x2 - x1) * v) / 255;
    }
    fbm(x, y, oct = 5, lac = 2.03, gain = 0.5) {
        let amp = 0.5, f = 1, sum = 0, norm = 0;
        for (let i = 0; i < oct; i++) {
            sum += amp * this.value(x * f, y * f);
            norm += amp;
            amp *= gain;
            f *= lac;
        }
        return sum / norm;
    }
}
/** Piecewise-linear colour ramp. stops: [t, [r,g,b]] with t ascending, rgb 0..255 */
export function ramp(stops, t, out) {
    if (t <= stops[0][0]) {
        out[0] = stops[0][1][0];
        out[1] = stops[0][1][1];
        out[2] = stops[0][1][2];
        return out;
    }
    for (let i = 1; i < stops.length; i++) {
        if (t <= stops[i][0]) {
            const [t0, c0] = stops[i - 1], [t1, c1] = stops[i];
            const k = (t - t0) / (t1 - t0);
            out[0] = c0[0] + (c1[0] - c0[0]) * k;
            out[1] = c0[1] + (c1[1] - c0[1]) * k;
            out[2] = c0[2] + (c1[2] - c0[2]) * k;
            return out;
        }
    }
    const l = stops[stops.length - 1][1];
    out[0] = l[0];
    out[1] = l[1];
    out[2] = l[2];
    return out;
}
export function smoothstep(a, b, x) {
    const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
    return t * t * (3 - 2 * t);
}
export function makeCanvas(w, h) {
    const c = document.createElement('canvas');
    c.width = Math.max(1, Math.ceil(w));
    c.height = Math.max(1, Math.ceil(h));
    return [c, c.getContext('2d')];
}
