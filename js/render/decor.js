/**
 * Seamless decor fills, shared by every world (0.24.2).
 *
 * The decors used to close their layers with shapes that start on a straight line across the whole screen: the
 * shading under the sea of clouds (a rectangle starting at 55 % opacity), the haze under a skyline, and the ground
 * under a landscape layer (its last row of pixels stretched down to the bottom: every tree trunk, hedge or reflection
 * crossing that row became an endless vertical stripe). Seen on a phone, each of them is a visible cut.
 * Here every full-width band fades in from transparent, and a layer is continued with its own ground colour.
 */
const css = (c, a = c[3]) => `rgba(${c[0]},${c[1]},${c[2]},${+a.toFixed(3)})`;
/**
 * Fills the full width from `y` down to `yEnd` with a vertical gradient `top` → `bottom`. Instead of starting with a
 * hard edge at `y`, it fades in (eased) over `feather` px above it.
 */
export function bandBelow(ctx, w, y, yEnd, feather, top, bottom) {
    const y0 = y - Math.max(1, feather);
    if (yEnd <= y0)
        return;
    const span = yEnd - y0;
    const f = Math.min(1, (y - y0) / span);
    const g = ctx.createLinearGradient(0, y0, 0, yEnd);
    g.addColorStop(0, css(top, 0));
    g.addColorStop(f * 0.5, css(top, top[3] * 0.25)); // eased start: no visible line where the fade begins either
    g.addColorStop(f, css(top));
    g.addColorStop(1, css(bottom));
    ctx.fillStyle = g;
    ctx.fillRect(0, y0, w, span);
}
const groundCache = new WeakMap();
/** the average colour of the last rows of a decor layer (its ground), measured once per layer bitmap */
function groundColour(img) {
    if (groundCache.has(img))
        return groundCache.get(img);
    let out = null;
    try {
        const rows = Math.min(3, img.height);
        const d = img.getContext('2d').getImageData(0, img.height - rows, img.width, rows).data;
        let r = 0, g = 0, b = 0, a = 0;
        for (let i = 0; i < d.length; i += 4) {
            const k = d[i + 3] / 255;
            r += d[i] * k;
            g += d[i + 1] * k;
            b += d[i + 2] * k;
            a += k;
        }
        if (a > 0)
            out = `rgb(${Math.round(r / a)},${Math.round(g / a)},${Math.round(b / a)})`;
    }
    catch { /* unreadable bitmap: no fill below */ }
    groundCache.set(img, out);
    return out;
}
/**
 * Continues a landscape layer below its image, down to the bottom of the screen, with the layer's own ground colour
 * (no hole when the camera is high, no stretched pixels).
 */
export function groundBelow(ctx, img, x, baseY, iw, screenH) {
    if (baseY >= screenH)
        return;
    const col = groundColour(img);
    if (!col)
        return;
    ctx.fillStyle = col;
    ctx.fillRect(x, baseY - 1, iw, screenH - baseY + 1);
}
