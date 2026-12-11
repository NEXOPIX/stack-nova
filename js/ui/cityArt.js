/**
 * Construction mode illustrations (original SVG, drawn in code).
 *
 * A building is drawn in a 100 × 140 box (ground at y = 140) at one of four stages:
 *   0 ruin        broken stumps, debris, the blueprint of the finished building in dashed cyan
 *   1 rebuilt 45 % solid lower part, scaffolding, a crane, blueprint above
 *   2 rebuilt 80 % almost finished, scaffolding at the top, first lights
 *   3 finished    lit windows, glow, beacon
 * The blueprint ghost always shows what the player is working towards.
 */
let uid = 0;
const HULL_A = '#e6e2fa';
const HULL_B = '#8a84c0';
const DARK = '#55508c';
const CYAN = '#7ff6ff';
const GOLD = '#ffd27a';
const win = (x, y, w, h, lit, on = true) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="0.6" fill="${lit && on ? GOLD : '#4a4578'}" opacity="${lit && on ? 0.95 : 0.7}"/>`;
const SHAPES = {
    dock: {
        body: 'M8 140 V100 Q8 92 16 90 H60 L66 84 H90 Q94 84 94 88 V140 Z',
        detail: (lit) => {
            let s = '<path d="M14 104 H88" stroke="#b8b2e0" stroke-width="1.2"/>';
            for (let i = 0; i < 6; i++)
                s += win(16 + i * 12, 110, 7, 5, lit, i !== 2);
            s += '<rect x="34" y="122" width="26" height="18" rx="1.5" fill="#2a2650"/>';
            s += `<path d="M36 124 H58" stroke="${lit ? CYAN : '#5a5690'}" stroke-width="1.4"/>`;
            s += `<ellipse cx="78" cy="84" rx="12" ry="2.4" fill="none" stroke="${lit ? CYAN : '#6a66a0'}" stroke-width="1.2"/>`;
            s += '<path d="M24 90 V70 M24 70 L30 76" stroke="#b8b2e0" stroke-width="1.6" stroke-linecap="round"/>';
            return s;
        },
        beacon: [24, 68],
        top: 84,
        span: [8, 94],
    },
    dome: {
        body: 'M12 140 V112 H18 Q20 72 50 70 Q80 72 82 112 H88 V140 Z',
        detail: (lit) => {
            let s = '';
            for (const x of [30, 42, 58, 70])
                s += `<path d="M${x} 112 Q${x + (x < 50 ? 4 : -4)} 84 50 71" fill="none" stroke="#b8b2e0" stroke-width="0.9" opacity=".8"/>`;
            s += '<path d="M19 96 Q50 88 81 96" fill="none" stroke="#b8b2e0" stroke-width="0.9" opacity=".8"/>';
            if (lit)
                s += '<g fill="#6fd07a" opacity=".9"><ellipse cx="38" cy="108" rx="7" ry="4"/><ellipse cx="52" cy="104" rx="8" ry="6"/><ellipse cx="66" cy="108" rx="7" ry="4"/></g>';
            for (let i = 0; i < 5; i++)
                s += win(18 + i * 14, 122, 8, 5, lit, i !== 1);
            return s;
        },
        beacon: [50, 68],
        top: 70,
        span: [12, 88],
    },
    observatory: {
        body: 'M34 140 V60 H28 V52 H33 Q34 30 50 30 Q66 30 67 52 H72 V60 H66 V140 Z',
        detail: (lit) => {
            let s = `<path d="M48 31 L46 52 M52 31 L54 52" stroke="${lit ? CYAN : '#5a5690'}" stroke-width="1.6"/>`;
            if (lit)
                s += `<path d="M50 40 L74 18" stroke="${HULL_A}" stroke-width="3" stroke-linecap="round"/><circle cx="74" cy="18" r="2.2" fill="${CYAN}"/>`;
            for (let i = 0; i < 6; i++)
                s += win(45, 68 + i * 11, 10, 5, lit, i !== 3);
            s += '<path d="M34 64 H66 M34 100 H66" stroke="#b8b2e0" stroke-width="1"/>';
            return s;
        },
        beacon: [50, 28],
        top: 30,
        span: [28, 72],
    },
    spire: {
        body: 'M38 140 L44 60 L47 20 H53 L56 60 L62 140 Z',
        detail: (lit) => {
            let s = '';
            for (const [y, rx] of [[104, 22], [76, 17], [48, 12]]) {
                s += `<ellipse cx="50" cy="${y}" rx="${rx}" ry="${rx * 0.22}" fill="none" stroke="${lit ? CYAN : '#6a66a0'}" stroke-width="1.6"/>`;
            }
            s += '<path d="M50 20 V6" stroke="#b8b2e0" stroke-width="1.2"/>';
            for (let i = 0; i < 7; i++)
                s += win(48, 116 - i * 13, 4, 5, lit, i !== 4);
            return s;
        },
        beacon: [50, 5],
        top: 20,
        span: [36, 64],
    },
};
/** built fraction of the height for each stage */
const BUILT = [0.2, 0.45, 0.8, 1];
function scaffold(yTop, yBot, x0, x1) {
    let s = `<g stroke="#c9a46a" stroke-width="0.9" opacity=".9">`;
    for (let x = x0; x <= x1 + 0.1; x += (x1 - x0) / 4)
        s += `<path d="M${x.toFixed(1)} ${yBot} V${yTop}"/>`;
    for (let y = yBot; y >= yTop - 0.1; y -= 9)
        s += `<path d="M${x0} ${y.toFixed(1)} H${x1}"/>`;
    for (let y = yBot; y - 9 >= yTop; y -= 9)
        s += `<path d="M${x0} ${y.toFixed(1)} L${((x0 + x1) / 2).toFixed(1)} ${(y - 9).toFixed(1)}" opacity=".6"/>`;
    return s + '</g>';
}
function crane(xBase, yTop) {
    return `<g stroke="#ffb347" stroke-width="1.4" stroke-linecap="round" fill="none">
    <path d="M${xBase} 140 V${yTop}"/><path d="M${xBase - 6} ${yTop + 3} H${xBase + 28}"/>
    <path d="M${xBase} ${yTop} L${xBase + 22} ${yTop + 3}" stroke-width=".8"/>
    <path d="M${xBase + 24} ${yTop + 3} V${yTop + 16}" stroke-width=".7"/>
  </g><rect x="${xBase + 21}" y="${yTop + 16}" width="6" height="4" fill="#ffb347"/>`;
}
/**
 * One building at a stage. `w`/`h` = rendered size; `anim` adds a gentle appear animation.
 */
export function buildingSvg(b, stage, opts = {}) {
    const id = `b${++uid}`;
    const sh = SHAPES[b.shape ?? 'dock'];
    const st = Math.max(0, Math.min(3, stage));
    const f = BUILT[st];
    const cut = st === 3 ? 0 : 140 - (140 - sh.top) * f;
    // jagged ruin edge for stage 0, straight construction edge otherwise
    const clip = st === 0
        ? `M0 140 V${cut + 6} L12 ${cut} L22 ${cut + 8} L34 ${cut - 2} L46 ${cut + 7} L58 ${cut + 1} L70 ${cut + 9} L82 ${cut} L100 ${cut + 6} V140 Z`
        : `M0 140 V${cut} H100 V140 Z`;
    const lit = st === 3;
    const fill = `url(#${id}g)`;
    // standalone pictures get an inline size (generic `svg` rules of cards/buttons must not shrink them)
    const pos = opts.x !== undefined ? ` x="${opts.x}" y="${opts.y ?? 0}" preserveAspectRatio="xMidYMax meet" overflow="visible"` : ` style="width:${opts.w ?? 100}px;height:${opts.h ?? 140}px"`;
    let s = `<svg class="bld${opts.cls ? ` ${opts.cls}` : ''}" viewBox="0 0 100 140" width="${opts.w ?? 100}" height="${opts.h ?? 140}"${pos} aria-hidden="true">
  <defs>
    <linearGradient id="${id}g" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="${HULL_B}"/><stop offset=".55" stop-color="${HULL_A}"/><stop offset="1" stop-color="#fff"/></linearGradient>
    <clipPath id="${id}c"><path d="${clip}"/></clipPath>
    <radialGradient id="${id}r"><stop offset="0" stop-color="${CYAN}" stop-opacity=".55"/><stop offset="1" stop-color="${CYAN}" stop-opacity="0"/></radialGradient>
  </defs>`;
    if (lit)
        s += `<ellipse cx="50" cy="120" rx="52" ry="40" fill="url(#${id}r)" opacity=".5"/>`;
    // blueprint of the finished building
    if (opts.ghost !== false && st < 3)
        s += `<path d="${sh.body}" fill="rgba(127,246,255,0.05)" stroke="${CYAN}" stroke-width="0.9" stroke-dasharray="3 2.5" opacity=".75"/>`;
    s += `<g clip-path="url(#${id}c)"><path d="${sh.body}" fill="${st === 0 ? DARK : fill}"/>${st === 0 ? '' : sh.detail(lit)}`;
    if (st > 0 && st < 3)
        s += `<path d="${sh.body}" fill="rgba(20,16,40,${st === 1 ? 0.25 : 0.1})"/>`;
    s += '</g>';
    if (st === 0) {
        // debris at the foot
        s += `<g fill="${DARK}"><path d="M6 140 l6 -5 l5 5z"/><path d="M70 140 l4 -7 l7 7z"/><path d="M86 140 l3 -4 l4 4z"/><rect x="40" y="136" width="9" height="4" transform="rotate(-12 44 138)"/></g>`;
    }
    else if (st < 3) {
        const [x0, x1] = sh.span;
        s += scaffold(Math.max(cut - 10, sh.top - 6), Math.min(140, cut + 20), x0 - 2, x1 + 2);
        if (st === 1)
            s += crane(Math.min(90, x1 + 8), Math.max(8, sh.top - 14));
    }
    else {
        const [bx, by] = sh.beacon;
        s += `<circle cx="${bx}" cy="${by}" r="2.4" fill="${CYAN}" class="beacon"/><circle cx="${bx}" cy="${by}" r="6" fill="${CYAN}" opacity=".25" class="beacon-halo"/>`;
    }
    return s + '</svg>';
}
/** The whole city panorama: 4 buildings side by side on the station deck, under a starry sky. */
export function cityPanorama(buildings, stages, active = -1) {
    const id = `p${++uid}`;
    let s = `<svg class="city-pano" viewBox="0 0 400 200" preserveAspectRatio="xMidYMax meet" role="img" aria-label="Ville en reconstruction">
  <defs>
    <linearGradient id="${id}s" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0b0820"/><stop offset=".7" stop-color="#2a1f5e"/><stop offset="1" stop-color="#5a3e9a"/></linearGradient>
    <linearGradient id="${id}d" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#4a4580"/><stop offset="1" stop-color="#1a1638"/></linearGradient>
  </defs>
  <rect width="400" height="200" fill="url(#${id}s)"/>`;
    // stars (deterministic)
    for (let i = 0; i < 40; i++) {
        const x = (i * 97.3) % 400, y = (i * 53.7) % 120, r = (i % 5 === 0) ? 1.2 : 0.6;
        s += `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${r}" fill="#fff" opacity="${(0.3 + (i % 4) * 0.15).toFixed(2)}"/>`;
    }
    s += '<circle cx="335" cy="38" r="16" fill="#c9b8ff" opacity=".25"/><circle cx="335" cy="38" r="10" fill="#e8dcff" opacity=".55"/>';
    const slots = [[8, 96], [104, 96], [200, 96], [296, 96]];
    buildings.forEach((b, i) => {
        const [x, w] = slots[i] ?? [0, 96];
        const h = w * 1.4 * (b.shape === 'spire' ? 1.12 : b.shape === 'dock' ? 0.86 : 1);
        const y = 182 - h;
        s += `<g class="pano-b${i === active ? ' is-active' : ''}" data-b="${i}">${buildingSvg(b, stages[i] ?? 0, { w, h, x, y })}</g>`;
    });
    s += `<path d="M0 180 H400 V200 H0Z" fill="url(#${id}d)"/><path d="M0 180 H400" stroke="${CYAN}" stroke-width="1" opacity=".55"/>`;
    for (let x = 10; x < 400; x += 40)
        s += `<rect x="${x}" y="186" width="18" height="2" rx="1" fill="${CYAN}" opacity=".35"/>`;
    return s + '</svg>';
}
