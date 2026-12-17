/**
 * La Métropole backdrop: dusk sky over a far city — deep blue zenith, violet band, warm glow on the
 * horizon, a few stars, and two layers of distant skyline silhouettes with scattered lit windows.
 * Deterministic for a given seed (drawn once per canvas size, like the Space City backdrop).
 */
export function metroSky(w, h, seed = 777) {
    const c = document.createElement('canvas');
    w = Math.max(1, w);
    h = Math.max(1, h);
    c.width = w;
    c.height = h;
    const x = c.getContext('2d');
    const hz = h * 0.6; // horizon line
    const g = x.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, '#0b1230');
    g.addColorStop(0.35, '#1d2452');
    g.addColorStop(0.52, '#4a3a66');
    g.addColorStop(0.6, '#8a5a62');
    g.addColorStop(0.66, '#2a2238');
    g.addColorStop(1, '#0d0c18');
    x.fillStyle = g;
    x.fillRect(0, 0, w, h);
    let s = seed;
    const rnd = () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
    const k = Math.max(1, Math.min(w, h) / 600);
    // a few stars in the upper sky
    for (let i = 0; i < (w * h) / 9000; i++) {
        const sx = rnd() * w, sy = rnd() * hz * 0.55;
        x.fillStyle = `rgba(230,235,255,${0.25 + rnd() * 0.5})`;
        x.fillRect(sx, sy, k * (rnd() < 0.1 ? 1.5 : 0.8), k * (rnd() < 0.1 ? 1.5 : 0.8));
    }
    // warm glow along the horizon
    const glow = x.createRadialGradient(w * 0.5, hz, 0, w * 0.5, hz, Math.max(w, h) * 0.7);
    glow.addColorStop(0, 'rgba(255,160,100,0.32)');
    glow.addColorStop(0.4, 'rgba(200,100,120,0.12)');
    glow.addColorStop(1, 'rgba(0,0,0,0)');
    x.fillStyle = glow;
    x.fillRect(0, 0, w, h);
    // two layers of skyline: far (pale, hazy), near (dark, with windows)
    const layer = (base, hMin, hMax, col, win) => {
        let px = -rnd() * 40 * k;
        while (px < w) {
            const bw = (14 + rnd() * 46) * k, bh = (hMin + rnd() * (hMax - hMin)) * h;
            x.fillStyle = col;
            x.fillRect(px, base - bh, bw, bh + 2);
            if (rnd() < 0.25)
                x.fillRect(px + bw * 0.4, base - bh - bh * 0.12, bw * 0.2, bh * 0.12); // spire / rooftop
            if (win > 0) {
                for (let wy = base - bh + 4 * k; wy < base - 3 * k; wy += 5 * k)
                    for (let wx = px + 3 * k; wx < px + bw - 3 * k; wx += 5 * k) {
                        if (rnd() < win) {
                            x.fillStyle = rnd() < 0.7 ? 'rgba(255,214,150,0.55)' : 'rgba(190,220,255,0.5)';
                            x.fillRect(wx, wy, 1.6 * k, 2 * k);
                        }
                    }
            }
            px += bw + rnd() * 6 * k;
        }
    };
    layer(hz + 2 * k, 0.05, 0.16, 'rgba(70,60,100,0.55)', 0);
    layer(hz + 6 * k, 0.03, 0.11, '#16142a', 0.16);
    // haze over the skyline foot, ground in the dark
    const fog = x.createLinearGradient(0, hz - h * 0.04, 0, hz + h * 0.08);
    fog.addColorStop(0, 'rgba(140,90,110,0)');
    fog.addColorStop(0.5, 'rgba(120,80,100,0.25)');
    fog.addColorStop(1, 'rgba(13,12,24,0)');
    x.fillStyle = fog;
    x.fillRect(0, hz - h * 0.04, w, h * 0.12);
    return c;
}
