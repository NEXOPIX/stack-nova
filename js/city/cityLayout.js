/** height (city units) above which the floating name is drawn */
export function labelZ(b, state) {
    return state === 0 && b.ruinHeight != null ? b.ruinHeight : b.labelAt ? b.labelAt[2] : b.height;
}
/** city point under the floating name (its bottom centre), before the 0.6 lift */
export function labelAnchor(b, state) {
    const [x, y] = b.labelAt ?? [b.at[0] + b.size[0] / 2, b.at[1] + b.size[1] / 2];
    return [x, y, labelZ(b, state)];
}
const proj = (A, x, y, z = 0) => [x * A.x[0] + y * A.y[0] + z * A.z[0], x * A.x[1] + y * A.y[1] + z * A.z[1]];
/** thickness of the ground slabs below z = 0, seen under the front corners */
const SLAB = 0.5;
/**
 * Projected box of the city while every building is still a ruin, or null when the framing must stay the
 * standard one (a building already started, or a city without ruin heights, such as Space City).
 */
export function ruinBox(buildings, links, states, A) {
    if (!buildings.length || buildings.some((b) => b.ruinHeight == null || (states[b.id] ?? 0) !== 0))
        return null;
    if (links.some((l) => !l.area))
        return null;
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    const add = (p) => { x0 = Math.min(x0, p[0]); y0 = Math.min(y0, p[1]); x1 = Math.max(x1, p[0]); y1 = Math.max(y1, p[1]); };
    const ground = (a, b, c, d) => {
        for (const [x, y] of [[a, b], [c, b], [a, d], [c, d]]) {
            add(proj(A, x, y));
            add(proj(A, x, y, -SLAB));
        }
    };
    for (const b of buildings) {
        ground(b.at[0], b.at[1], b.at[0] + b.size[0], b.at[1] + b.size[1]);
        add(proj(A, b.at[0] + b.size[0] / 2, b.at[1] + b.size[1] / 2, b.ruinHeight));
    }
    for (const l of links)
        ground(...l.area);
    return [x0, y0, x1, y1];
}
/** in portrait, the ruins may slightly overflow the width: only the bare ground tips of the side plots are cut */
export const RUIN_PORTRAIT_PAD = 1.08;
/**
 * scale and offset that fit a projected box in a w × h canvas (the box centre sits at 54 % of the height);
 * `padW` (default `pad`) is the padding applied to the width
 */
export function fitBox(box, w, h, pad, padW = pad) {
    const [x0, y0, x1, y1] = box;
    const s = Math.min((w / (x1 - x0)) * padW, (h / (y1 - y0)) * pad);
    return { s, o: [w / 2 - ((x0 + x1) / 2) * s, h * 0.54 - ((y0 + y1) / 2) * s] };
}
