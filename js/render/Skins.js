import { hash01 } from '../gameplay/rng.js';
/* ------------------------------------------------------------------ helpers */
function fill(g, w, h, color, op, alpha = 1) {
    g.save();
    g.globalCompositeOperation = op;
    g.globalAlpha = alpha;
    g.fillStyle = color;
    g.fillRect(0, 0, w, h);
    g.restore();
}
/** world-anchored loop over vertical "bands" of a given pitch (world units) */
function bands(c, w, pitch, fn) {
    const k0 = Math.floor(c.x0 / pitch) - 1, k1 = Math.ceil((c.x0 + w / c.u) / pitch) + 1;
    for (let k = k0; k <= k1; k++)
        fn((k * pitch - c.x0) * c.u, k);
}
function jagged(g, x, y, len, ang, seed, step) {
    g.beginPath();
    g.moveTo(x, y);
    let a = ang;
    for (let i = 0; i < len; i++) {
        a += (hash01(seed, i) - 0.5) * 1.1;
        x += Math.cos(a) * step;
        y += Math.sin(a) * step;
        g.lineTo(x, y);
    }
    g.stroke();
}
const atop = (g, fn) => {
    g.save();
    g.globalCompositeOperation = 'source-atop';
    fn();
    g.restore();
};
/* ------------------------------------------------------------------ skins */
export const SKINS = {
    'skin.classic': { id: 'skin.classic' },
    'skin.chrome': {
        id: 'skin.chrome',
        style: { top: '#e9ebf3', topBack: '#9aa0b4', sideLit: '#cfd2de', sideShade: '#363946', trim: '#ffffff', trimGlow: 'rgba(230,235,255,0.6)', glow: 0.15, accent: '#e8ecff', windowOff: '#2a2d38' },
        paint(g, w, h, c) {
            fill(g, w, h, '#808080', 'saturation');
            fill(g, w, h, 'rgba(210,214,226,0.55)', 'overlay');
            // polished vertical reflections, anchored to the world so they line up floor to floor
            atop(g, () => bands(c, w, 1100, (x, k) => {
                const bw = (180 + hash01(k, 3) * 260) * c.u;
                const gr = g.createLinearGradient(x, 0, x + bw, 0);
                gr.addColorStop(0, 'rgba(255,255,255,0)');
                gr.addColorStop(0.5, `rgba(255,255,255,${0.25 + hash01(k, 4) * 0.25})`);
                gr.addColorStop(1, 'rgba(255,255,255,0)');
                g.fillStyle = gr;
                g.fillRect(x, 0, bw, h);
                g.fillStyle = 'rgba(20,22,30,0.18)';
                g.fillRect(x + bw * 1.2, 0, bw * 0.4, h);
            }));
        },
    },
    'skin.gold': {
        id: 'skin.gold',
        style: { top: '#f4d68e', topBack: '#a5772a', sideLit: '#e6bb5e', sideShade: '#4e340c', trim: '#fff0c8', trimGlow: 'rgba(255,214,130,0.95)', glow: 0.55, accent: '#e9c47a', windowLit: ['#fff1cf', '#ffe0a0', '#ffffff'], windowOff: '#3a2608' },
        paint(g, w, h, c) {
            fill(g, w, h, '#808080', 'saturation');
            fill(g, w, h, '#c99a34', 'color');
            fill(g, w, h, 'rgba(255,214,140,0.35)', 'overlay');
            atop(g, () => {
                const gr = g.createLinearGradient(0, 0, 0, h);
                gr.addColorStop(0, 'rgba(255,246,210,0.35)');
                gr.addColorStop(0.5, 'rgba(255,246,210,0)');
                g.fillStyle = gr;
                g.fillRect(0, 0, w, h);
                bands(c, w, 1600, (x, k) => {
                    g.fillStyle = `rgba(255,250,225,${0.18 + 0.2 * hash01(k, 9)})`;
                    g.beginPath();
                    g.moveTo(x, h);
                    g.lineTo(x + 120 * c.u, 0);
                    g.lineTo(x + 220 * c.u, 0);
                    g.lineTo(x + 100 * c.u, h);
                    g.fill();
                });
            });
        },
    },
    'skin.marble': {
        id: 'skin.marble',
        style: { top: '#f3f1f7', topBack: '#c8c4d3', sideLit: '#e8e5ef', sideShade: '#7f7a92', trim: '#ffffff', trimGlow: 'rgba(255,255,255,0.4)', glow: 0, accent: '#ffffff', windowOff: '#3a3646' },
        paint(g, w, h, c) {
            fill(g, w, h, '#808080', 'saturation');
            fill(g, w, h, 'rgba(236,233,242,0.82)', 'screen');
            atop(g, () => {
                g.lineCap = 'round';
                g.lineJoin = 'round';
                // irregular, branching veins crossing the slab diagonally (world-anchored)
                bands(c, w, 1400, (x, k) => {
                    const seed = k * 131 + c.index * 7;
                    if (hash01(seed, 9) < 0.35)
                        return;
                    g.strokeStyle = `rgba(86,80,108,${0.22 + hash01(seed, 1) * 0.25})`;
                    g.lineWidth = Math.max(0.5, (0.5 + hash01(seed, 2)) * c.u * 30);
                    const steps = 9;
                    jagged(g, x + hash01(seed, 3) * 900 * c.u, -2, steps, Math.PI * (0.25 + 0.5 * hash01(seed, 4)), seed, (h * 1.4) / steps);
                    g.strokeStyle = 'rgba(120,112,140,0.16)';
                    g.lineWidth = Math.max(0.4, c.u * 12);
                    jagged(g, x + hash01(seed, 5) * 1200 * c.u, h * hash01(seed, 6), 6, Math.PI * (0.1 + 0.3 * hash01(seed, 7)), seed + 3, h * 0.18);
                });
                // soft cloudy variation in the stone
                bands(c, w, 2200, (x, k) => {
                    const rg = g.createRadialGradient(x + 1100 * c.u, h * hash01(k, 8), 0, x + 1100 * c.u, h * hash01(k, 8), 900 * c.u);
                    rg.addColorStop(0, 'rgba(200,196,214,0.25)');
                    rg.addColorStop(1, 'rgba(200,196,214,0)');
                    g.fillStyle = rg;
                    g.fillRect(x, 0, 2200 * c.u, h);
                });
                // polished sheen
                fill(g, w, h * 0.3, 'rgba(255,255,255,0.18)', 'source-atop');
            });
        },
    },
    'skin.wood': {
        id: 'skin.wood',
        style: { top: '#b78a5a', topBack: '#6e4a2a', sideLit: '#9a6a3e', sideShade: '#2e1a0c', trim: '#e0c08a', trimGlow: 'rgba(240,200,140,0.5)', glow: 0, accent: '#e0b070', windowLit: ['#ffd9a3', '#ffc98a'], windowOff: '#24160a' },
        paint(g, w, h, c) {
            fill(g, w, h, '#808080', 'saturation');
            fill(g, w, h, '#8a5a32', 'color');
            fill(g, w, h, 'rgba(120,80,44,0.45)', 'multiply');
            atop(g, () => {
                // planks: horizontal courses with staggered vertical joints
                const rows = 3;
                for (let r = 0; r < rows; r++) {
                    const y = (h * r) / rows;
                    g.fillStyle = 'rgba(30,16,6,0.45)';
                    g.fillRect(0, y, w, Math.max(0.8, h * 0.02));
                    bands(c, w, 1300, (x, k) => {
                        const jx = x + ((r * 430 + hash01(k, r) * 300) * c.u);
                        g.fillRect(jx, y, Math.max(0.8, c.u * 25), h / rows);
                    });
                }
                // grain
                g.strokeStyle = 'rgba(255,220,170,0.12)';
                g.lineWidth = Math.max(0.5, c.u * 14);
                for (let i = 0; i < 9; i++) {
                    const y = h * ((i + 0.5) / 9);
                    g.beginPath();
                    g.moveTo(0, y);
                    for (let x = 0; x <= w; x += Math.max(6, w / 12))
                        g.lineTo(x, y + Math.sin((x / c.u + c.x0) * 0.004 + i) * h * 0.03);
                    g.stroke();
                }
            });
        },
    },
    'skin.ice': {
        id: 'skin.ice',
        style: { top: '#eafaff', topBack: '#9fd4e8', sideLit: '#c4ecf8', sideShade: '#3a6a86', trim: '#ffffff', trimGlow: 'rgba(200,240,255,0.8)', glow: 0.35, accent: '#bfefff', windowLit: ['#e8fbff', '#bfefff'], windowOff: '#2a4a60' },
        paint(g, w, h, c) {
            fill(g, w, h, '#808080', 'saturation');
            fill(g, w, h, '#9fd6ea', 'color');
            fill(g, w, h, 'rgba(190,230,248,0.42)', 'screen');
            atop(g, () => {
                // frost along the slab edges
                const fr = g.createLinearGradient(0, h, 0, h * 0.6);
                fr.addColorStop(0, 'rgba(255,255,255,0.55)');
                fr.addColorStop(1, 'rgba(255,255,255,0)');
                g.fillStyle = fr;
                g.fillRect(0, h * 0.6, w, h * 0.4);
                // frost specks
                g.fillStyle = 'rgba(255,255,255,0.6)';
                bands(c, w, 160, (x, k) => {
                    const s = hash01(k, c.index);
                    if (s < 0.5)
                        g.fillRect(x, h * (0.55 + 0.45 * hash01(k, 77)), Math.max(0.8, c.u * 25), Math.max(0.8, c.u * 25));
                });
                // cracks
                g.strokeStyle = 'rgba(255,255,255,0.55)';
                g.lineWidth = Math.max(0.6, c.u * 16);
                bands(c, w, 2600, (x, k) => {
                    if (hash01(k, c.index * 3) < 0.6)
                        jagged(g, x + 400 * c.u, 0, 6, Math.PI / 2 + 0.3, k * 7 + c.index, h * 0.2);
                });
            });
        },
    },
    'skin.neon': {
        id: 'skin.neon',
        style: { top: '#2a1a48', topBack: '#140c26', sideLit: '#2a1a4a', sideShade: '#08040f', trim: '#ff5adf', trimGlow: 'rgba(255,90,223,1)', glow: 1, accent: '#ff6ad5', windowLit: ['#ff9ae6', '#7ff6ff', '#ffffff'], windowOff: '#0c0618' },
        paint(g, w, h, c) {
            fill(g, w, h, 'rgba(26,14,52,0.78)', 'multiply');
            fill(g, w, h, '#2c1660', 'color');
            atop(g, () => {
                g.save();
                g.globalCompositeOperation = 'lighter';
                // neon strips: cyan and magenta alternating, world-anchored
                bands(c, w, 1500, (x, k) => {
                    const col = k % 2 ? '#7ff6ff' : '#ff5adf';
                    g.shadowColor = col;
                    g.shadowBlur = 8;
                    g.fillStyle = col;
                    g.fillRect(x, h * 0.12, Math.max(1, c.u * 30), h * 0.76);
                });
                g.shadowColor = '#7ff6ff';
                g.shadowBlur = 6;
                g.fillStyle = 'rgba(127,246,255,0.9)';
                g.fillRect(0, h - Math.max(1, h * 0.05), w, Math.max(1, h * 0.03));
                g.restore();
            });
        },
    },
    'skin.cyber': {
        id: 'skin.cyber',
        style: { top: '#16343c', topBack: '#0a1a20', sideLit: '#14323a', sideShade: '#03090c', trim: '#00f0ff', trimGlow: 'rgba(0,240,255,1)', glow: 0.9, accent: '#00f0ff', windowLit: ['#8ff8ff', '#ffe066', '#ff6ad5'], windowOff: '#041014' },
        paint(g, w, h, c) {
            fill(g, w, h, 'rgba(10,32,40,0.8)', 'multiply');
            fill(g, w, h, '#0c3a46', 'color');
            atop(g, () => {
                // tech panel seams
                g.fillStyle = 'rgba(0,0,0,0.35)';
                bands(c, w, 500, (x) => g.fillRect(x, 0, Math.max(0.7, c.u * 14), h));
                g.save();
                g.globalCompositeOperation = 'lighter';
                // hazard light band + signage blocks with glyphs
                g.fillStyle = 'rgba(255,212,0,0.75)';
                g.fillRect(0, h * 0.86, w, Math.max(1, h * 0.04));
                bands(c, w, 2300, (x, k) => {
                    if (hash01(k, c.index) > 0.55)
                        return;
                    const col = hash01(k, 5) < 0.5 ? '#ff4fd8' : '#00f0ff';
                    const bw = 420 * c.u, bh = h * 0.5;
                    g.shadowColor = col;
                    g.shadowBlur = 8;
                    g.fillStyle = col;
                    g.globalAlpha = 0.25;
                    g.fillRect(x + 200 * c.u, h * 0.2, bw, bh);
                    g.globalAlpha = 0.95;
                    for (let i = 0; i < 3; i++) {
                        const gy = h * 0.27 + i * bh * 0.27;
                        g.fillRect(x + 240 * c.u, gy, bw * (0.3 + 0.5 * hash01(k, i)), Math.max(1, bh * 0.08));
                    }
                    g.globalAlpha = 1;
                });
                g.restore();
            });
        },
    },
    'skin.crystal': {
        id: 'skin.crystal',
        style: { top: '#dcfbff', topBack: '#7fcfe0', sideLit: '#a9ecf7', sideShade: '#24607a', trim: '#ffffff', trimGlow: 'rgba(180,245,255,1)', glow: 0.8, accent: '#bff7ff', windowLit: ['#ffffff', '#d9fbff'], windowOff: '#2a6a80' },
        paint(g, w, h, c) {
            fill(g, w, h, '#808080', 'saturation');
            fill(g, w, h, '#7fd3e6', 'color');
            fill(g, w, h, 'rgba(170,232,255,0.38)', 'screen');
            atop(g, () => {
                // facets: crossing diagonals, world-anchored
                g.strokeStyle = 'rgba(255,255,255,0.42)';
                g.lineWidth = Math.max(0.6, c.u * 14);
                bands(c, w, 700, (x, k) => {
                    g.beginPath();
                    g.moveTo(x, 0);
                    g.lineTo(x + 700 * c.u * (0.6 + 0.4 * hash01(k, 2)), h);
                    g.moveTo(x + 700 * c.u, 0);
                    g.lineTo(x + 250 * c.u, h);
                    g.stroke();
                });
                // inner light
                const cx = (0 - c.x0) * c.u;
                const rg = g.createRadialGradient(cx, h / 2, 0, cx, h / 2, 6000 * c.u);
                rg.addColorStop(0, 'rgba(220,255,255,0.4)');
                rg.addColorStop(1, 'rgba(220,255,255,0)');
                g.globalCompositeOperation = 'lighter';
                g.fillStyle = rg;
                g.fillRect(0, 0, w, h);
            });
        },
    },
    'skin.volcanic': {
        id: 'skin.volcanic',
        style: { top: '#3a2a28', topBack: '#1a100e', sideLit: '#2e201e', sideShade: '#080404', trim: '#ff7a1a', trimGlow: 'rgba(255,120,30,1)', glow: 0.9, accent: '#ff9a3a', windowLit: ['#ffb060', '#ff8a2a', '#ffd080'], windowOff: '#0c0605' },
        paint(g, w, h, c) {
            fill(g, w, h, 'rgba(46,24,20,0.88)', 'multiply');
            fill(g, w, h, '#2a1a18', 'color');
            atop(g, () => {
                // basalt texture
                g.fillStyle = 'rgba(255,255,255,0.05)';
                bands(c, w, 220, (x, k) => g.fillRect(x, h * hash01(k, c.index), Math.max(1, 90 * c.u), Math.max(1, 50 * c.u)));
                // glowing lava cracks
                g.save();
                g.globalCompositeOperation = 'lighter';
                g.lineCap = 'round';
                bands(c, w, 1800, (x, k) => {
                    if (hash01(k, c.index * 5) < 0.3)
                        return;
                    const seed = k * 17 + c.index;
                    g.shadowColor = '#ff6a10';
                    g.shadowBlur = 8;
                    g.strokeStyle = 'rgba(255,140,40,0.95)';
                    g.lineWidth = Math.max(0.8, c.u * 28);
                    jagged(g, x + 300 * c.u, hash01(seed, 1) < 0.5 ? 0 : h, 7, hash01(seed, 1) < 0.5 ? Math.PI / 2 : -Math.PI / 2, seed, h * 0.16);
                    g.strokeStyle = 'rgba(255,230,150,0.9)';
                    g.lineWidth = Math.max(0.5, c.u * 10);
                    jagged(g, x + 300 * c.u, hash01(seed, 1) < 0.5 ? 0 : h, 7, hash01(seed, 1) < 0.5 ? Math.PI / 2 : -Math.PI / 2, seed, h * 0.16);
                });
                g.restore();
            });
        },
    },
    'skin.galactic': {
        id: 'skin.galactic',
        style: { top: '#2a1e5a', topBack: '#120a30', sideLit: '#24185a', sideShade: '#05030f', trim: '#cbb8ff', trimGlow: 'rgba(190,170,255,1)', glow: 0.7, accent: '#b8a2ff', windowLit: ['#e8deff', '#b8d8ff', '#ffffff'], windowOff: '#0a0620' },
        paint(g, w, h, c) {
            fill(g, w, h, 'rgba(20,14,50,0.86)', 'multiply');
            fill(g, w, h, '#1c1258', 'color');
            atop(g, () => {
                g.save();
                g.globalCompositeOperation = 'lighter';
                // nebular wisps
                bands(c, w, 2400, (x, k) => {
                    const col = hash01(k, 1) < 0.5 ? '120,80,255' : '60,140,255';
                    const rg = g.createRadialGradient(x + 900 * c.u, h * hash01(k, 2), 0, x + 900 * c.u, h * hash01(k, 2), 1100 * c.u);
                    rg.addColorStop(0, `rgba(${col},0.35)`);
                    rg.addColorStop(1, `rgba(${col},0)`);
                    g.fillStyle = rg;
                    g.fillRect(x, 0, 2400 * c.u, h);
                });
                // stars inside the material
                bands(c, w, 140, (x, k) => {
                    const s = hash01(k, c.index * 13);
                    if (s > 0.55)
                        return;
                    const y = h * hash01(k, c.index * 13 + 1);
                    const r = Math.max(0.6, (s < 0.05 ? 2.2 : 0.9) * c.u * 30);
                    g.fillStyle = s < 0.05 ? '#ffffff' : 'rgba(230,222,255,0.8)';
                    g.fillRect(x, y, r, r);
                    if (s < 0.05) {
                        g.fillRect(x - r * 2, y + r / 2 - 0.3, r * 5, 0.6);
                        g.fillRect(x + r / 2 - 0.3, y - r * 2, 0.6, r * 5);
                    }
                });
                g.restore();
            });
        },
    },
    /* ---------------------------------------------------------- universe skins (v0.11) */
    // Préhistoire — translucent honey amber with trapped bubbles and fossil leaves
    'skin.amber': {
        id: 'skin.amber',
        style: { top: '#f6c060', topBack: '#a8601a', sideLit: '#f0a640', sideShade: '#4a2206', trim: '#ffe2a0', trimGlow: 'rgba(255,190,90,0.9)', glow: 0.5, accent: '#ffb347', windowLit: ['#fff0c0', '#ffd27a', '#ffe8b0'], windowOff: '#5a2e0a' },
        paint(g, w, h, c) {
            fill(g, w, h, '#808080', 'saturation');
            fill(g, w, h, '#b8561a', 'color');
            fill(g, w, h, 'rgba(150,64,10,0.28)', 'multiply');
            fill(g, w, h, 'rgba(255,180,80,0.3)', 'overlay');
            atop(g, () => {
                // inner glow: light comes through the resin from below
                const gl = g.createLinearGradient(0, h, 0, 0);
                gl.addColorStop(0, 'rgba(255,214,130,0.4)');
                gl.addColorStop(0.6, 'rgba(255,214,130,0)');
                g.fillStyle = gl;
                g.fillRect(0, 0, w, h);
                // trapped bubbles
                bands(c, w, 260, (x, k) => {
                    const s = hash01(k, c.index * 5 + 1);
                    if (s > 0.45)
                        return;
                    const r = Math.max(0.7, (8 + 26 * hash01(k, 2)) * c.u);
                    const y = h * (0.15 + 0.7 * hash01(k, c.index + 3));
                    g.strokeStyle = 'rgba(255,240,200,0.55)';
                    g.lineWidth = Math.max(0.4, r * 0.25);
                    g.beginPath();
                    g.arc(x, y, r, 0, Math.PI * 2);
                    g.stroke();
                });
                // fossil fern leaves and small spiral shells, dark and soft
                bands(c, w, 2200, (x, k) => {
                    const s = hash01(k, c.index * 11);
                    if (s > 0.5)
                        return;
                    const cx = x + 600 * c.u, cy = h * (0.3 + 0.4 * hash01(k, 7)), L = Math.min(h * 0.4, 260 * c.u);
                    g.strokeStyle = 'rgba(90,40,6,0.45)';
                    g.lineWidth = Math.max(0.5, c.u * 14);
                    if (s < 0.25) {
                        g.beginPath();
                        g.moveTo(cx - L, cy + L * 0.3);
                        g.quadraticCurveTo(cx, cy - L * 0.2, cx + L, cy - L * 0.1);
                        g.stroke();
                        for (let i = 1; i < 7; i++) {
                            const t = i / 7, px = cx - L + 2 * L * t, py = cy + L * 0.3 - L * 0.4 * t;
                            g.beginPath();
                            g.moveTo(px, py);
                            g.lineTo(px + L * 0.12, py - L * 0.22);
                            g.moveTo(px, py);
                            g.lineTo(px + L * 0.14, py + L * 0.12);
                            g.stroke();
                        }
                    }
                    else {
                        g.beginPath();
                        for (let a = 0; a < Math.PI * 5; a += 0.3) {
                            const rr = (L * 0.4 * a) / (Math.PI * 5);
                            g.lineTo(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr);
                        }
                        g.stroke();
                    }
                });
            });
        },
    },
    // Futuriste — glazed white ceramic, fine seams and an iridescent sheen
    'skin.holo': {
        id: 'skin.holo',
        style: { top: '#ffffff', topBack: '#c8d6e4', sideLit: '#f4f8fc', sideShade: '#7a8ca4', trim: '#9ff4ff', trimGlow: 'rgba(140,240,255,0.9)', glow: 0.55, accent: '#9ff4ff', windowLit: ['#d8faff', '#ffd8f4', '#fff6c8'], windowOff: '#5a7896' },
        paint(g, w, h, c) {
            fill(g, w, h, '#808080', 'saturation');
            fill(g, w, h, 'rgba(240,246,252,0.7)', 'screen');
            atop(g, () => {
                // iridescent diagonal sheen (cyan → pink → yellow), world-anchored
                bands(c, w, 2400, (x, k) => {
                    const bw = 900 * c.u;
                    const gr = g.createLinearGradient(x, 0, x + bw, h);
                    gr.addColorStop(0, 'rgba(127,246,255,0)');
                    gr.addColorStop(0.3, 'rgba(127,246,255,0.22)');
                    gr.addColorStop(0.55, 'rgba(255,122,230,0.18)');
                    gr.addColorStop(0.8, 'rgba(255,229,138,0.18)');
                    gr.addColorStop(1, 'rgba(255,229,138,0)');
                    g.fillStyle = gr;
                    g.beginPath();
                    g.moveTo(x, h);
                    g.lineTo(x + bw * 0.5, 0);
                    g.lineTo(x + bw * 1.1, 0);
                    g.lineTo(x + bw * 0.6, h);
                    g.fill();
                    void k;
                });
                // panel seams + a glowing cyan line every few panels
                bands(c, w, 600, (x, k) => {
                    g.fillStyle = k % 4 === 0 ? 'rgba(127,246,255,0.75)' : 'rgba(110,130,160,0.28)';
                    g.fillRect(x, 0, Math.max(0.6, c.u * (k % 4 === 0 ? 26 : 14)), h);
                });
                g.fillStyle = 'rgba(255,255,255,0.7)';
                g.fillRect(0, 0, w, Math.max(0.8, h * 0.05));
            });
        },
    },
    // Médiéval — parchment and gold leaf: an illuminated-manuscript border with blue and red panels
    'skin.illuminated': {
        id: 'skin.illuminated',
        style: { top: '#f2e2b8', topBack: '#b89a5c', sideLit: '#eedcae', sideShade: '#5a4422', trim: '#f4cc5a', trimGlow: 'rgba(244,204,90,0.95)', glow: 0.6, accent: '#f4cc5a', windowLit: ['#fff2c8', '#ffd890'], windowOff: '#4a3418' },
        paint(g, w, h, c) {
            fill(g, w, h, '#808080', 'saturation');
            fill(g, w, h, 'rgba(240,222,176,0.78)', 'screen');
            fill(g, w, h, 'rgba(200,160,90,0.25)', 'multiply');
            atop(g, () => {
                // gold-leaf bands top and bottom with little dots (filigree)
                for (const [y0, hh] of [[0, 0.14], [0.86, 0.14]]) {
                    const gy = h * y0, gh = h * hh;
                    const gg = g.createLinearGradient(0, gy, 0, gy + gh);
                    gg.addColorStop(0, '#fff0b0');
                    gg.addColorStop(0.5, '#e0b040');
                    gg.addColorStop(1, '#a87818');
                    g.fillStyle = gg;
                    g.fillRect(0, gy, w, gh);
                }
                g.fillStyle = 'rgba(120,70,10,0.6)';
                bands(c, w, 160, (x) => { g.fillRect(x, h * 0.065, Math.max(0.6, c.u * 22), Math.max(0.6, c.u * 22)); g.fillRect(x, h * 0.925, Math.max(0.6, c.u * 22), Math.max(0.6, c.u * 22)); });
                // alternating ultramarine / vermilion panels framed in gold, with a gold vine
                bands(c, w, 1800, (x, k) => {
                    const pw = 700 * c.u, py = h * 0.24, ph = h * 0.52;
                    g.globalAlpha = 0.55;
                    g.fillStyle = k % 2 ? '#2a4aa8' : '#b0302a';
                    g.fillRect(x, py, pw, ph);
                    g.globalAlpha = 1;
                    g.strokeStyle = '#e8bc48';
                    g.lineWidth = Math.max(0.6, c.u * 20);
                    g.strokeRect(x, py, pw, ph);
                    g.beginPath();
                    for (let i = 0; i <= 12; i++) {
                        const t = i / 12;
                        g.lineTo(x + pw * t, py + ph * (0.5 + 0.3 * Math.sin(t * Math.PI * 2 + k)));
                    }
                    g.stroke();
                });
            });
        },
    },
};
export function skinOf(id) {
    return SKINS[id] ?? SKINS['skin.classic'];
}
