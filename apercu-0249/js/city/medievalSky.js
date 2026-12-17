/**
 * Monde Médiéval · Aubefort backdrop: golden-hour sky over a valley — warm horizon, a low sun on the left
 * (the light of the city sprites), soft clouds, two layers of distant hills in aerial perspective and a
 * hazy valley floor. Deterministic for a given seed (drawn once per canvas size, like the other backdrops).
 */
export function medievalSky(w, h, seed = 777) {
    const c = document.createElement('canvas');
    w = Math.max(1, w);
    h = Math.max(1, h);
    c.width = w;
    c.height = h;
    const x = c.getContext('2d');
    let s = seed;
    const rnd = () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
    const hz = h * 0.58;
    const g = x.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, '#5c88c4');
    g.addColorStop(0.32, '#9db6d4');
    g.addColorStop(0.5, '#e9cfa6');
    g.addColorStop(0.58, '#f4d3a0');
    g.addColorStop(0.7, '#cdb38e');
    g.addColorStop(1, '#7d7160');
    x.fillStyle = g;
    x.fillRect(0, 0, w, h);
    const sx = w * 0.12, sy = h * 0.32;
    const sun = x.createRadialGradient(sx, sy, 0, sx, sy, Math.max(w, h) * 0.55);
    sun.addColorStop(0, 'rgba(255,240,200,0.9)');
    sun.addColorStop(0.05, 'rgba(255,220,160,0.55)');
    sun.addColorStop(0.35, 'rgba(255,200,140,0.12)');
    sun.addColorStop(1, 'rgba(255,200,140,0)');
    x.fillStyle = sun;
    x.fillRect(0, 0, w, h);
    // soft clouds
    for (let i = 0; i < 9; i++) {
        const cx = rnd() * w, cy = h * (0.08 + rnd() * 0.3), r = Math.max(w, h) * (0.08 + rnd() * 0.12);
        const cg = x.createRadialGradient(cx, cy, 0, cx, cy, r);
        cg.addColorStop(0, `rgba(255,247,235,${0.25 + rnd() * 0.25})`);
        cg.addColorStop(1, 'rgba(255,247,235,0)');
        x.save();
        x.translate(cx, cy);
        x.scale(1, 0.32);
        x.translate(-cx, -cy);
        x.fillStyle = cg;
        x.fillRect(cx - r, cy - r, r * 2, r * 2);
        x.restore();
    }
    // hills
    const hills = (base, amp, top, foot, f) => {
        const hg = x.createLinearGradient(0, base - amp * h, 0, base + h * 0.2);
        hg.addColorStop(0, top);
        hg.addColorStop(1, foot);
        x.fillStyle = hg;
        x.beginPath();
        x.moveTo(0, h);
        const ph = rnd() * 6;
        for (let i = 0; i <= 80; i++) {
            const px = (i / 80) * w;
            x.lineTo(px, base - h * amp * (0.55 + 0.3 * Math.sin(i * 0.09 * f + ph) + 0.15 * Math.sin(i * 0.31 * f + ph * 2)));
        }
        x.lineTo(w, h);
        x.closePath();
        x.fill();
    };
    hills(hz, 0.07, '#a9b2bd', '#e0cba8', 1.2);
    hills(hz + h * 0.04, 0.05, '#7f9283', '#d8c29c', 2.0);
    const v = x.createLinearGradient(0, hz + h * 0.1, 0, h);
    v.addColorStop(0, 'rgba(230,210,176,0)');
    v.addColorStop(1, 'rgba(110,98,80,0.55)');
    x.fillStyle = v;
    x.fillRect(0, hz + h * 0.1, w, h);
    return c;
}
/**
 * Aubefort by night: indigo sky full of stars, the moon on the left (the moonlight of the night sprites),
 * a faint milky band, dark hills and a valley in the dark. Deterministic for a given seed.
 */
export function medievalNightSky(w, h, seed = 777) {
    const c = document.createElement('canvas');
    w = Math.max(1, w);
    h = Math.max(1, h);
    c.width = w;
    c.height = h;
    const x = c.getContext('2d');
    let s = seed;
    const rnd = () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
    const hz = h * 0.58, k = Math.max(1, Math.min(w, h) / 600);
    const g = x.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, '#05081a');
    g.addColorStop(0.45, '#101a40');
    g.addColorStop(0.58, '#1c2450');
    g.addColorStop(0.7, '#12152c');
    g.addColorStop(1, '#07070f');
    x.fillStyle = g;
    x.fillRect(0, 0, w, h);
    // a faint milky band across the sky
    x.save();
    x.translate(w * 0.5, hz * 0.4);
    x.rotate(-0.35);
    const mb = x.createLinearGradient(0, -h * 0.08, 0, h * 0.08);
    mb.addColorStop(0, 'rgba(150,160,220,0)');
    mb.addColorStop(0.5, 'rgba(150,160,220,0.08)');
    mb.addColorStop(1, 'rgba(150,160,220,0)');
    x.fillStyle = mb;
    x.fillRect(-w, -h * 0.08, w * 2, h * 0.16);
    x.restore();
    for (let i = 0; i < (w * h) / 2600; i++) {
        const sx = rnd() * w, sy = rnd() * hz * 0.98, big = rnd() < 0.08;
        x.fillStyle = `rgba(230,236,255,${0.25 + rnd() * 0.65})`;
        x.fillRect(sx, sy, k * (big ? 1.7 : 0.9), k * (big ? 1.7 : 0.9));
    }
    const mx = w * 0.14, my = h * 0.3, mr = Math.max(8, Math.min(w, h) * 0.03);
    const halo = x.createRadialGradient(mx, my, 0, mx, my, mr * 8);
    halo.addColorStop(0, 'rgba(190,205,255,0.3)');
    halo.addColorStop(1, 'rgba(190,205,255,0)');
    x.fillStyle = halo;
    x.fillRect(mx - mr * 8, my - mr * 8, mr * 16, mr * 16);
    const mg = x.createRadialGradient(mx - mr * 0.35, my - mr * 0.3, mr * 0.1, mx, my, mr);
    mg.addColorStop(0, '#f4f6ff');
    mg.addColorStop(0.75, '#d6def6');
    mg.addColorStop(1, '#aab8e2');
    x.fillStyle = mg;
    x.beginPath();
    x.arc(mx, my, mr, 0, Math.PI * 2);
    x.fill();
    x.fillStyle = 'rgba(150,160,200,0.35)';
    for (const [dx, dy, rr] of [[0.25, 0.1, 0.22], [-0.3, 0.3, 0.14], [0.05, -0.35, 0.12]]) {
        x.beginPath();
        x.arc(mx + dx * mr, my + dy * mr, rr * mr, 0, Math.PI * 2);
        x.fill();
    }
    const hills = (base, amp, col, f) => {
        x.fillStyle = col;
        x.beginPath();
        x.moveTo(0, h);
        const ph = rnd() * 6;
        for (let i = 0; i <= 80; i++) {
            const px = (i / 80) * w;
            x.lineTo(px, base - h * amp * (0.55 + 0.3 * Math.sin(i * 0.09 * f + ph) + 0.15 * Math.sin(i * 0.31 * f + ph * 2)));
        }
        x.lineTo(w, h);
        x.closePath();
        x.fill();
    };
    hills(hz, 0.07, '#141a36', 1.2);
    hills(hz + h * 0.04, 0.05, '#0c1024', 2.0);
    // a few lit windows of far farms in the valley
    for (let i = 0; i < 14; i++) {
        x.fillStyle = `rgba(255,190,110,${0.35 + rnd() * 0.4})`;
        x.fillRect(rnd() * w, hz + h * (0.05 + rnd() * 0.1), 1.4 * k, 1.2 * k);
    }
    return x.canvas;
}
