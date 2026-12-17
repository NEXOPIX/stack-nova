/** space backdrop shared by the prototype pages: deep gradient, nebulae, stars, planet limb */
export function space(w, h, seed = 12345) {
    const c = document.createElement('canvas');
    w = Math.max(1, w);
    h = Math.max(1, h);
    c.width = w;
    c.height = h;
    const x = c.getContext('2d');
    const g = x.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, '#0b0a24');
    g.addColorStop(0.55, '#141038');
    g.addColorStop(1, '#090818');
    x.fillStyle = g;
    x.fillRect(0, 0, w, h);
    const neb = (cx, cy, r, col) => {
        const n = x.createRadialGradient(cx, cy, 0, cx, cy, r);
        n.addColorStop(0, col);
        n.addColorStop(1, 'rgba(0,0,0,0)');
        x.fillStyle = n;
        x.fillRect(0, 0, w, h);
    };
    neb(w * 0.15, h * 0.25, Math.max(w, h) * 0.55, 'rgba(120,60,200,0.28)');
    neb(w * 0.9, h * 0.75, Math.max(w, h) * 0.5, 'rgba(40,120,220,0.22)');
    neb(w * 0.6, h * 0.1, Math.max(w, h) * 0.35, 'rgba(230,90,160,0.12)');
    let s = seed;
    const rnd = () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
    const k = Math.max(1, Math.min(w, h) / 600);
    for (let i = 0; i < (w * h) / 2600; i++) {
        const sx = rnd() * w, sy = rnd() * h, r = rnd() < 0.08 ? 1.6 : 0.8, a = 0.3 + rnd() * 0.7;
        x.fillStyle = `rgba(${200 + rnd() * 55 | 0},${200 + rnd() * 55 | 0},255,${a})`;
        x.fillRect(sx, sy, r * k, r * k);
    }
    const pr = Math.max(w, h) * 0.55, px = w * 1.02, py = -pr * 0.62;
    const pg = x.createRadialGradient(px - pr * 0.3, py + pr * 0.5, pr * 0.1, px, py, pr);
    pg.addColorStop(0, '#3a6fd8');
    pg.addColorStop(0.7, '#1b2f7a');
    pg.addColorStop(1, '#0c1240');
    x.fillStyle = pg;
    x.beginPath();
    x.arc(px, py, pr, 0, Math.PI * 2);
    x.fill();
    x.strokeStyle = 'rgba(255,190,120,0.55)';
    x.lineWidth = Math.max(2, w / 400);
    x.beginPath();
    x.arc(px, py, pr, Math.PI * 0.52, Math.PI * 0.98);
    x.stroke();
    const atm = x.createRadialGradient(px, py, pr, px, py, pr * 1.08);
    atm.addColorStop(0, 'rgba(110,170,255,0.35)');
    atm.addColorStop(1, 'rgba(110,170,255,0)');
    x.fillStyle = atm;
    x.beginPath();
    x.arc(px, py, pr * 1.08, 0, Math.PI * 2);
    x.fill();
    return c;
}
