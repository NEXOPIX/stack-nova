/** record celebration variants; `later` schedules delayed bursts */
export function winEffect(id, fx, s, later) {
    const cx = s.x0 + s.w / 2;
    if (id === 'fxw.fireworks') {
        const cols = ['#ff7ae6', '#7ff6ff', '#ffe58a', '#b8a2ff', '#ffffff'];
        for (let i = 0; i < 6; i++) {
            later(i * 220, () => {
                const x = cx + (Math.random() - 0.5) * 9000;
                const y = s.y + 2000 + Math.random() * 6000;
                const col = cols[i % cols.length];
                fx.burst(x, y, s.depth / 2, 36, col, { speed: 6500, up: 0, life: 1.1, grav: 2500, streak: true, size: 2 });
                fx.burst(x, y, s.depth / 2, 12, '#ffffff', { speed: 2500, up: 0, life: 0.6, grav: 1500, size: 2.5 });
            });
        }
    }
    else if (id === 'fxw.goldrain' || id === 'fxw.snow') {
        const snow = id === 'fxw.snow';
        for (let i = 0; i < 8; i++) {
            later(i * 160, () => {
                fx.burst(cx, s.y + 7000, s.depth / 2, 18, snow ? '#ffffff' : (i % 2 ? '#f6dea6' : '#e9c47a'), {
                    speed: snow ? 500 : 900, up: -500, life: snow ? 2.6 : 1.8, spreadX: 14000, grav: snow ? 300 : 1600, size: snow ? 2.6 : 2.2,
                });
            });
        }
    }
}
