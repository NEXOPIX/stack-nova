import { hash01 } from '../gameplay/rng.js';
/** Deterministic run of "buildings": each lasts 3–6 floors, consecutive archetypes differ. */
export class Segmenter {
    constructor(archs, mats, salt, podiumRate = 0.3) {
        this.archs = archs;
        this.mats = mats;
        this.salt = salt;
        this.podiumRate = podiumRate;
        this.segs = [];
    }
    of(index) {
        while (!this.segs.length || this.segs[this.segs.length - 1].start + this.segs[this.segs.length - 1].len <= index) {
            const k = this.segs.length;
            const prev = this.segs[k - 1];
            const start = prev ? prev.start + prev.len : 1;
            let arch = this.archs[Math.floor(hash01(k, this.salt) * this.archs.length)];
            if (prev && arch === prev.arch)
                arch = this.archs[(this.archs.indexOf(arch) + 2) % this.archs.length];
            const mats = this.mats[arch];
            this.segs.push({
                start, len: 3 + Math.floor(hash01(k, this.salt + 1) * 4), arch, mat: mats[Math.floor(hash01(k, this.salt + 2) * mats.length)],
                podium: k === 0 || hash01(k, this.salt + 3) < this.podiumRate, k,
            });
        }
        let lo = 0, hi = this.segs.length - 1;
        while (lo < hi) {
            const mid = (lo + hi + 1) >> 1;
            if (this.segs[mid].start <= index)
                lo = mid;
            else
                hi = mid - 1;
        }
        const seg = this.segs[lo];
        const pos = index - seg.start;
        const role = pos === seg.len - 1 ? 'crown' : pos === 0 && seg.podium ? 'podium' : 'body';
        return { seg, role };
    }
}
/** World-anchored repeating bays across a floor bitmap (pitch/width in world units). */
export function bays(x0, pw, u, pitch, width, fn) {
    const k0 = Math.floor(x0 / pitch) - 1, k1 = Math.ceil((x0 + pw / u) / pitch) + 1;
    for (let k = k0; k <= k1; k++) {
        const x = (k * pitch + (pitch - width) / 2 - x0) * u, w = width * u;
        if (x + w < 0 || x > pw)
            continue;
        fn(x, w, k);
    }
}
/** Base gradient + directional key light from the upper right (same as every world). */
export function baseFace(g, pw, ph, top, bottom, x0, u, warm = 'rgba(255,220,170,0.14)', cool = 'rgba(20,40,70,0.24)') {
    const body = g.createLinearGradient(0, 0, 0, ph);
    body.addColorStop(0, top);
    body.addColorStop(1, bottom);
    g.fillStyle = body;
    g.fillRect(0, 0, pw, ph);
    const light = g.createLinearGradient((-7500 - x0) * u, 0, (7500 - x0) * u, 0);
    light.addColorStop(0, cool);
    light.addColorStop(0.55, 'rgba(0,0,0,0)');
    light.addColorStop(1, warm);
    g.fillStyle = light;
    g.fillRect(0, 0, pw, ph);
}
/** Centered label with glow (milestone numbers). */
export function glowText(g, text, cx, cy, size, fill, glow) {
    g.save();
    g.font = `700 ${Math.round(size)}px Outfit, system-ui, sans-serif`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.shadowColor = glow;
    g.shadowBlur = 8;
    g.fillStyle = fill;
    g.fillText(text, cx, cy);
    g.restore();
}
/** Rounded-rect path (own implementation: CanvasRenderingContext2D.roundRect is missing on older Safari). */
export function rr(g, x, y, w, h, r) {
    const [tl, tr, br, bl] = (typeof r === 'number' ? [r, r, r, r] : r).map((v) => Math.max(0, Math.min(v, w / 2, h / 2)));
    g.moveTo(x + tl, y);
    g.lineTo(x + w - tr, y);
    g.arcTo(x + w, y, x + w, y + tr, tr);
    g.lineTo(x + w, y + h - br);
    g.arcTo(x + w, y + h, x + w - br, y + h, br);
    g.lineTo(x + bl, y + h);
    g.arcTo(x, y + h, x, y + h - bl, bl);
    g.lineTo(x, y + tl);
    g.arcTo(x, y, x + tl, y, tl);
    g.closePath();
}
